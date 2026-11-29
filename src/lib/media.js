/**
 * 媒体资源解析 + 下载适配层
 *
 * 解析接口：POST https://savetwitter.net/api/ajaxSearch
 *   入参：帖子地址（p / q，接口当前实际只认 q，这里两个都带）
 *   反参：{ status: 'ok', data: '<html>' }，媒体信息都在 data 这段 HTML 里
 *
 * data 中每个媒体单元是一个 .tw-video 区块（英文/中文模板都兼容）：
 *   视频块：多个「下载 MP4 (1080p)」+ 一个「下载图片」+ .thumbnail img
 *   图片块：形如 .download-items 的条目，「下载图片 / Download Photo」按钮的 href
 * 下载按钮 href 为 dl.snapcdn.app/get?token=<JWT>，JWT payload 里带真实 CDN 地址。
 *
 * 该接口不带 CORS 头，浏览器无法跨域直接调用，因此默认走 dev server 的同源代理
 * （/api/savetwitter，见 vue.config.js），失败时再尝试直连。
 */

const SEARCH_ENDPOINT = 'https://savetwitter.net/api/ajaxSearch'
const SEARCH_PROXY_PATH = '/api/savetwitter'
const MEDIA_PROXY_PATH = '/api/media'

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg']
const VIDEO_EXT = ['mp4', 'm4v', 'mov', 'webm', 'mkv']
const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm'
}

export function statusId(url) {
  const m = String(url || '').match(/\/status\/(\d+)/)
  return m ? m[1] : ''
}

export function urlExtension(url) {
  const source = String(url || '')
  const format = source.match(/[?&]format=(jpe?g|png|gif|webp|avif)\b/i)
  if (format) return format[1].toLowerCase()
  const path = source.split(/[?#]/)[0].toLowerCase()
  const seg = path.split('/').pop() || ''
  return seg.includes('.') ? seg.split('.').pop() : ''
}

export function isDirectAsset(url) {
  const ext = urlExtension(url)
  return IMAGE_EXT.includes(ext) || VIDEO_EXT.includes(ext)
}

export function guessType(url, hint) {
  if (hint === 'video' || hint === 'image') return hint
  const source = String(url || '')
  if (/\/video\/\d+/i.test(source)) return 'video'
  if (/\/photo\/\d+/i.test(source)) return 'image'
  return VIDEO_EXT.includes(urlExtension(source)) ? 'video' : 'image'
}

export function extFor(type, url, blob) {
  const ext = urlExtension(url)
  if (ext && [...IMAGE_EXT, ...VIDEO_EXT].includes(ext)) return ext === 'jpeg' ? 'jpg' : ext
  const mime = blob && blob.type ? blob.type.split(';')[0] : ''
  return MIME_EXT[mime] || (type === 'video' ? 'mp4' : 'jpg')
}

/**
 * 下载按钮是 dl.snapcdn.app/get?token=<JWT>，payload 里带真实 CDN 地址。
 * 只读取 payload.url，不校验签名。
 */
export function directFromLink(href) {
  try {
    const token = new URL(String(href), 'https://placeholder.local').searchParams.get('token')
    if (!token) return ''
    const parts = token.split('.')
    if (parts.length < 2) return ''
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    b64 += '='.repeat((4 - (b64.length % 4)) % 4)
    const payload = JSON.parse(atob(b64))
    return payload && typeof payload.url === 'string' ? payload.url : ''
  } catch (e) {
    return ''
  }
}

const BLOCK_RE = /<div[^>]*class="(?:tw-video|download-items)"[^>]*>/gi
const ANCHOR_RE = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi

function labelOf(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isImageLabel(label) {
  return /下载图片|download\s*photo|download\s*image|^图片$/i.test(label)
}

function findImageHref(segment) {
  const re = new RegExp(ANCHOR_RE.source, 'gi')
  let match
  while ((match = re.exec(segment)) !== null) {
    const href = match[1]
    if (!/^https?:\/\//i.test(href)) continue
    if (isImageLabel(labelOf(match[2]))) return href
  }
  return ''
}

/** 目标清晰度：下载最接近 1280p 的档位（距离相同则取更高的一档） */
const TARGET_QUALITY = 1280

function pickClosestQuality(videos, target) {
  return videos.slice().sort((a, b) => {
    const diff = Math.abs(a.quality - target) - Math.abs(b.quality - target)
    return diff !== 0 ? diff : b.quality - a.quality
  })[0]
}

/** 视频块：取最接近 1280p 的 MP4；没有则退化为图片块 */
function parseVideoBlock(segment) {
  const posterMatch = segment.match(/<img[^>]+src="([^"]+)"/i)
  const poster = posterMatch ? posterMatch[1] : ''
  const videos = []
  const re = new RegExp(ANCHOR_RE.source, 'gi')
  let match
  while ((match = re.exec(segment)) !== null) {
    const href = match[1]
    if (!/^https?:\/\//i.test(href)) continue
    const label = labelOf(match[2])
    if (!/mp4|视频/i.test(label)) continue
    if (/mp3|audio|音频/i.test(label)) continue
    const quality = Number((label.match(/(\d{2,4})\s*p/i) || [])[1] || 0)
    if (!quality) continue
    videos.push({ url: directFromLink(href) || href, href, quality })
  }
  if (videos.length) {
    const best = pickClosestQuality(videos, TARGET_QUALITY)
    // 下载顺序：先走 dl.snapcdn.app 网关（多数网络下可达），再退回真实 CDN 地址
    const sources = [best.href, best.url].filter((item, index, list) => item && list.indexOf(item) === index)
    return {
      type: 'video',
      url: best.url || best.href,
      quality: best.quality,
      poster,
      sources,
      alternates: sources.slice(1)
    }
  }
  const image = findImageHref(segment)
  if (image) {
    const sources = [image, poster].filter((item, index, list) => item && list.indexOf(item) === index)
    return { type: 'image', url: image, poster, sources, alternates: sources.slice(1) }
  }
  return null
}

/** 图片块：用「下载图片」按钮的 href，缩略图仅作封面 */
function parsePhotoBlock(segment) {
  const posterMatch = segment.match(/<img[^>]+src="([^"]+)"/i)
  const poster = posterMatch ? posterMatch[1] : ''
  const url = findImageHref(segment) || poster
  if (!url) return null
  const sources = [url, poster].filter((item, index, list) => item && list.indexOf(item) === index)
  return { type: 'image', url, poster, sources, alternates: sources.slice(1) }
}

/**
 * 把 data 里的 HTML 解析成按出现顺序排列的媒体单元：
 * [{ type: 'video', url, quality, poster } | { type: 'image', url, poster }]
 */
export function parseSearchHtml(html) {
  const source = String(html || '')
  const marks = []
  const re = new RegExp(BLOCK_RE.source, 'gi')
  let match
  while ((match = re.exec(source)) !== null) {
    marks.push({ index: match.index, kind: /download-items/i.test(match[0]) ? 'photo' : 'video' })
  }

  const units = []
  const seen = new Set()
  marks.forEach((mark, index) => {
    const end = index + 1 < marks.length ? marks[index + 1].index : source.length
    const segment = source.slice(mark.index, end)
    const unit = mark.kind === 'photo' ? parsePhotoBlock(segment) : parseVideoBlock(segment)
    if (!unit || !unit.url || seen.has(unit.url)) return
    seen.add(unit.url)
    units.push(unit)
  })
  return units
}

function readJson(text) {
  try {
    return JSON.parse(text)
  } catch (e) {
    return null
  }
}

async function requestSearchHtml(endpoint, postUrl) {
  const useProxy = endpoint.startsWith('/')
  const url = useProxy
    ? endpoint + (endpoint.includes('?') ? '&' : '?') + 'url=' + encodeURIComponent(postUrl)
    : endpoint
  // 接口实际只认 q，按文档同时带上 p
  const body = useProxy ? undefined : new URLSearchParams({ p: postUrl, q: postUrl }).toString()

  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      credentials: 'omit',
      headers: useProxy
        ? undefined
        : {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-Requested-With': 'XMLHttpRequest'
          },
      body
    })
  } catch (e) {
    throw new Error('解析接口请求失败（跨域被拦截，请使用开发代理）')
  }

  const text = await res.text()
  const payload = readJson(text)
  if (!payload) {
    throw new Error(res.ok ? '解析接口返回的不是 JSON' : `解析接口返回 HTTP ${res.status}`)
  }
  if (payload.status && payload.status !== 'ok') {
    throw new Error(payload.msg || '解析接口返回失败')
  }
  const data = typeof payload.data === 'string' ? payload.data : ''
  if (!data.trim()) throw new Error(payload.msg || '未解析到媒体数据')
  return data
}

/** 依次尝试：开发代理 -> 直连接口，返回按顺序排列的媒体单元 */
export async function resolvePostUnits(postUrl) {
  const target = String(postUrl || '').trim()
  if (!/^https?:\/\//i.test(target)) throw new Error('帖子地址无效')

  let lastError = ''
  for (const endpoint of [SEARCH_PROXY_PATH, SEARCH_ENDPOINT]) {
    try {
      const html = await requestSearchHtml(endpoint, target)
      const units = parseSearchHtml(html)
      if (!units.length) throw new Error('解析结果中没有可下载的媒体')
      return units
    } catch (e) {
      lastError = e.message || String(e)
    }
  }
  throw new Error(lastError || '解析失败')
}

const CHUNK_SIZE = 4 * 1024 * 1024
// 浏览器对同一源(HTTP/1.1)最多 6 个并发连接，取满即可
const MAX_PARALLEL = 6

// 这些域名不返回 CORS 头，浏览器直连必然失败，直接走代理省一次往返
const PROXY_ONLY_HOSTS = [/^video\.twimg\.com$/i, /(^|\.)snapcdn\.app$/i]

function isMediaType(type) {
  return Boolean(type) && !/text\/html|application\/json/i.test(type)
}

function proxyEndpoint(url) {
  return MEDIA_PROXY_PATH + '?url=' + encodeURIComponent(url)
}

function requiresProxy(url) {
  try {
    const host = new URL(url).hostname
    return PROXY_ONLY_HOSTS.some((re) => re.test(host))
  } catch (e) {
    return true
  }
}

/** 读完一个响应体并上报进度 */
async function readResponseBlob(res, onProgress) {
  const type = res.headers.get('content-type') || ''
  if (!isMediaType(type)) throw new Error('返回的不是媒体资源')

  const total = Number(res.headers.get('content-length') || 0)
  if (res.body && total > 0 && onProgress) {
    const reader = res.body.getReader()
    const chunks = []
    let loaded = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.length
      onProgress(Math.min(0.99, loaded / total))
    }
    const blob = new Blob(chunks, { type: type.split(';')[0] || 'application/octet-stream' })
    if (!blob.size) throw new Error('资源为空')
    return blob
  }

  const blob = await res.blob()
  if (!blob.size) throw new Error('资源为空')
  return blob
}

/** 浏览器可跨域的资源（如 pbs.twimg.com 图片）直连，速度最快 */
async function downloadDirect(url, onProgress) {
  const res = await fetch(url, { credentials: 'omit' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return readResponseBlob(res, onProgress)
}

/**
 * 走同源代理下载。
 * 第一个分片请求兼作探测：直接请求 bytes=0-(CHUNK-1)，从 Content-Range
 * 拿到文件总大小后再并发拉其余分片，省掉单独的一次探测往返。
 */
async function downloadViaProxy(url, onProgress) {
  const endpoint = proxyEndpoint(url)
  const first = await fetch(endpoint, {
    credentials: 'omit',
    headers: { Range: `bytes=0-${CHUNK_SIZE - 1}` }
  })

  if (first.status !== 206) {
    if (!first.ok) throw new Error(`HTTP ${first.status}`)
    // 上游不支持 Range，退化成整体下载
    return readResponseBlob(first, onProgress)
  }

  const type = first.headers.get('content-type') || ''
  if (!isMediaType(type)) throw new Error('返回的不是媒体资源')

  const total = Number((first.headers.get('content-range') || '').split('/').pop() || 0)
  const firstBuffer = await first.arrayBuffer()
  if (!firstBuffer.byteLength) throw new Error('资源为空')

  if (!total || total <= firstBuffer.byteLength) {
    if (total && total === firstBuffer.byteLength) {
      return new Blob([firstBuffer], { type: type.split(';')[0] || 'application/octet-stream' })
    }
    // 大小未知，放弃分片，重新整体下载
    const res = await fetch(endpoint, { credentials: 'omit' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return readResponseBlob(res, onProgress)
  }

  const count = Math.ceil(total / CHUNK_SIZE)
  const parts = new Array(count)
  const queue = []

  let loaded = 0
  if (count === 1 || firstBuffer.byteLength >= CHUNK_SIZE) {
    parts[0] = firstBuffer
    loaded = firstBuffer.byteLength
    for (let index = 1; index < count; index += 1) queue.push(index)
  } else {
    // 第一片不完整，全部重新拉
    for (let index = 0; index < count; index += 1) queue.push(index)
  }
  if (onProgress) onProgress(Math.min(0.99, loaded / total))

  const worker = async () => {
    while (queue.length) {
      const index = queue.shift()
      const start = index * CHUNK_SIZE
      const end = Math.min(total - 1, start + CHUNK_SIZE - 1)
      const res = await fetch(endpoint, {
        credentials: 'omit',
        headers: { Range: `bytes=${start}-${end}` }
      })
      if (!res.ok) throw new Error(`分片 HTTP ${res.status}`)
      const buffer = await res.arrayBuffer()
      parts[index] = buffer
      loaded += buffer.byteLength
      if (onProgress) onProgress(Math.min(0.99, loaded / total))
    }
  }

  try {
    await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL, queue.length) }, worker))
    const blob = new Blob(parts, { type: type.split(';')[0] || 'application/octet-stream' })
    if (blob.size !== total) throw new Error('分片下载不完整')
    return blob
  } catch (e) {
    // 分片失败时退回单流下载
    const res = await fetch(endpoint, { credentials: 'omit' })
    if (!res.ok) throw e
    return readResponseBlob(res, onProgress)
  }
}

/**
 * 下载资源：先试直连（仅 CORS 友好的域名），再走同源代理（分片并行）。
 * 遇到返回 HTML（广告页/代理未生效）会跳过，避免把网页存成资源。
 * onProgress 收到 0~1 的下载进度。
 */
export async function downloadBlob(url, onProgress, alternates = []) {
  const sources = [url, ...alternates].filter((item) => typeof item === 'string' && item)

  let lastError = null
  for (const source of sources) {
    if (requiresProxy(source)) continue
    try {
      return await downloadDirect(source, onProgress)
    } catch (e) {
      lastError = e
    }
  }

  for (const source of sources) {
    try {
      return await downloadViaProxy(source, onProgress)
    } catch (e) {
      lastError = e
    }
  }

  throw lastError || new Error('下载失败')
}
