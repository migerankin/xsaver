import { ensureDir, writeFile, readTextFile, safeName } from './fs-utils'
import { downloadBlob, extFor } from './media'

export const POSTS_FILE = 'posts.json'
export const MEDIA_DIR = 'media'

export async function readLibrary(root) {
  let text
  try {
    text = await readTextFile(root, POSTS_FILE)
  } catch (e) {
    if (e && (e.name === 'NotFoundError' || e.code === 8)) return { posts: [] }
    throw e
  }
  if (!text || !text.trim()) return { posts: [] }
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    throw new Error(`${POSTS_FILE} 解析失败，文件内容不是合法 JSON`)
  }
  const list = Array.isArray(data) ? data : Array.isArray(data && data.posts) ? data.posts : []
  return { posts: list.filter((p) => p && p.id != null) }
}

export async function writeLibrary(root, posts) {
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    posts
  }
  await writeFile(root, POSTS_FILE, JSON.stringify(payload, null, 2))
}

async function findExisting(dir, prefix) {
  for await (const name of dir.keys()) {
    if (name.startsWith(prefix + '.')) return name
  }
  return null
}

async function downloadToFile(dir, prefix, url, type, onProgress, alternates = []) {
  const existing = await findExisting(dir, prefix)
  if (existing) return existing
  const blob = await downloadBlob(url, onProgress, alternates)
  const name = `${prefix}.${extFor(type, url, blob)}`
  await writeFile(dir, name, blob)
  return name
}

/**
 * 按解析出的媒体单元下载到 media/<postId>/ 下。
 * units 来自 resolvePostUnits(post.url)，顺序即 HTML 中媒体出现顺序。
 * onAsset(label, progress)：progress=1 表示该资源结束。
 */
export async function persistAssets(root, post, units = [], onAsset = () => {}) {
  const mediaRoot = await ensureDir(root, MEDIA_DIR)
  const dir = await ensureDir(mediaRoot, safeName(post.id))
  const local = { avatar: null, media: [] }
  const warnings = []

  const authorName = (post.author && post.author.name) || post.id
  const avatarUrl = post.author && post.author.avatar
  if (avatarUrl) {
    const label = `头像 · ${authorName}`
    try {
      local.avatar = await downloadToFile(dir, 'avatar', avatarUrl, 'image', (p) =>
        onAsset(label, Math.min(0.99, p))
      )
    } catch (e) {
      warnings.push(`头像下载失败：${e.message}`)
    } finally {
      onAsset(label, 1)
    }
  }

  const list = Array.isArray(units) ? units : []
  for (let i = 0; i < list.length; i += 1) {
    const unit = list[i]
    const label = `媒体 ${i + 1}/${list.length} · ${authorName}`
    const slot = { type: unit.type, quality: unit.quality || 0, file: null, poster: null }
    const sources = (
      Array.isArray(unit.sources) && unit.sources.length
        ? unit.sources
        : [unit.url, ...(unit.alternates || [])]
    ).filter(Boolean)
    try {
      slot.file = await downloadToFile(
        dir,
        `media-${i + 1}`,
        sources[0],
        unit.type,
        (p) => onAsset(label, Math.min(0.99, p)),
        sources.slice(1)
      )
      if (unit.type === 'video' && unit.poster) {
        try {
          slot.poster = await downloadToFile(dir, `media-${i + 1}-poster`, unit.poster, 'image')
        } catch (e) {
          slot.poster = null
        }
      }
    } catch (e) {
      slot.error = e.message
      warnings.push(`媒体 ${i + 1} 失败：${e.message}`)
    } finally {
      onAsset(label, 1)
    }
    local.media.push(slot)
  }

  return { local, warnings }
}
