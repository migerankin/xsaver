const { defineConfig } = require('@vue/cli-service')
const http = require('http')
const https = require('https')
const { URL } = require('url')

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// 复用连接，避免分片下载时反复 TLS 握手
const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 32 })
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 32 })

/** 建立连接（含 DNS/TLS）的最长等待，超时快速失败以便换源 */
const CONNECT_TIMEOUT = 8000
/** 传输阶段的空闲超时 */
const IDLE_TIMEOUT = 40000

/** 简单的上游请求，返回 IncomingMessage */
function forward(targetUrl, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(targetUrl)
    const lib = url.protocol === 'http:' ? http : https
    let connectTimer = null
    const req = lib.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || undefined,
        path: url.pathname + url.search,
        method,
        agent: url.protocol === 'http:' ? httpAgent : httpsAgent,
        headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Encoding': 'identity', ...headers }
      },
      (res) => {
        if (connectTimer) clearTimeout(connectTimer)
        resolve(res)
      }
    )
    connectTimer = setTimeout(() => req.destroy(new Error('上游连接超时')), CONNECT_TIMEOUT)
    req.setTimeout(IDLE_TIMEOUT, () => req.destroy(new Error('上游请求超时')))
    req.on('error', (err) => {
      if (connectTimer) clearTimeout(connectTimer)
      reject(err)
    })
    if (body) req.write(body)
    req.end()
  })
}

/** 跟随重定向（dl.snapcdn.app 会 302 到 twimg，最多 5 跳） */
async function forwardFollowing(targetUrl, options = {}, hops = 0) {
  const upstream = await forward(targetUrl, options)
  const status = upstream.statusCode || 0
  const location = upstream.headers.location
  if ([301, 302, 303, 307, 308].includes(status) && location && hops < 5) {
    upstream.resume()
    const nextUrl = new URL(location, targetUrl).toString()
    const nextOptions = status === 303 ? { ...options, method: 'GET', body: undefined } : options
    return forwardFollowing(nextUrl, nextOptions, hops + 1)
  }
  return upstream
}

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

module.exports = defineConfig({
  transpileDependencies: true,
  devServer: {
    // 开发环境代理：savetwitter 接口无 CORS 头，媒体 CDN 部分域名也没有 CORS，需要同源转发
    setupMiddlewares(middlewares, devServer) {
      const app = devServer.app

      app.use('/api/savetwitter', async (req, res) => {
        const postUrl = new URL(req.url, 'http://localhost').searchParams.get('url') || ''
        if (!postUrl) return sendJson(res, 400, { status: 'error', msg: '缺少 url 参数' })
        // 传帖子地址，接口当前实际只认 q，同时带上 p
        const body = new URLSearchParams({ p: postUrl, q: postUrl }).toString()
        try {
          const upstream = await forward('https://savetwitter.net/api/ajaxSearch', {
            method: 'POST',
            body,
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'Content-Length': Buffer.byteLength(body),
              'X-Requested-With': 'XMLHttpRequest',
              Origin: 'https://savetwitter.net',
              Referer: 'https://savetwitter.net/'
            }
          })
          const chunks = []
          upstream.on('data', (chunk) => chunks.push(chunk))
          upstream.on('end', () => {
            res.statusCode = upstream.statusCode || 502
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(Buffer.concat(chunks))
          })
        } catch (e) {
          sendJson(res, 502, { status: 'error', msg: e.message })
        }
      })

      app.use('/api/media', async (req, res) => {
        const target = new URL(req.url, 'http://localhost').searchParams.get('url') || ''
        if (!/^https?:\/\//i.test(target)) {
          res.statusCode = 400
          return res.end('bad url')
        }
        try {
          const host = new URL(target).hostname
          // 透传 Range，支持前端并行分片下载
          const range = req.headers.range
          const upstream = await forwardFollowing(target, {
            headers: {
              ...(range ? { Range: range } : {}),
              ...(host.endsWith('twimg.com') ? { Referer: 'https://x.com/' } : {})
            }
          })
          res.statusCode = upstream.statusCode || 502
          res.setHeader('Content-Type', upstream.headers['content-type'] || 'application/octet-stream')
          if (upstream.headers['content-length']) {
            res.setHeader('Content-Length', upstream.headers['content-length'])
          }
          if (upstream.headers['content-range']) {
            res.setHeader('Content-Range', upstream.headers['content-range'])
          }
          if (upstream.headers['accept-ranges']) {
            res.setHeader('Accept-Ranges', upstream.headers['accept-ranges'])
          }
          res.setHeader('Access-Control-Allow-Origin', '*')
          upstream.pipe(res)
          upstream.on('error', () => res.end())
        } catch (e) {
          res.statusCode = 502
          res.end(String(e.message))
        }
      })

      return middlewares
    }
  }
})
