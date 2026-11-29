/** 粘贴内容解析：支持单个对象、数组、以及多个对象连续粘贴 */

function parseJson(text) {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    return { ok: false }
  }
}

export function extractJsonBlocks(text) {
  const blocks = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      if (depth > 0) inString = true
      continue
    }
    if (ch === '{' || ch === '[') {
      if (depth === 0) start = i
      depth += 1
      continue
    }
    if (ch === '}' || ch === ']') {
      if (depth === 0) continue
      depth -= 1
      if (depth === 0 && start >= 0) {
        blocks.push(text.slice(start, i + 1))
        start = -1
      }
    }
  }
  return blocks
}

function normalizePost(raw, index) {
  const label = `第 ${index + 1} 个对象`
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${label}不是 JSON 对象`)
  if (raw.id == null || raw.id === '') throw new Error(`${label}缺少 id`)
  const author = raw.author
  if (!author || typeof author !== 'object') throw new Error(`${label}缺少 author`)
  if (!author.name && !author.id) throw new Error(`${label}的 author 缺少 name/id`)
  const time = raw.time
  const ts = Date.parse(time)
  if (!time || Number.isNaN(ts)) throw new Error(`${label}的 time 不是有效时间`)

  let media = raw.media == null ? [] : raw.media
  if (!Array.isArray(media)) media = [media]
  media = media.filter((m) => typeof m === 'string' && m.trim()).map((m) => m.trim())

  const id = String(raw.id)
  return {
    ...raw,
    id,
    author: {
      ...author,
      id: author.id != null ? String(author.id) : '',
      name: author.name || '',
      handle: author.handle || author.username || '',
      avatar: author.avatar || ''
    },
    time: new Date(ts).toISOString(),
    text: typeof raw.text === 'string' ? raw.text : '',
    media,
    url: raw.url || `https://x.com/i/status/${id}`
  }
}

export function parsePastedPosts(input) {
  const text = String(input || '').trim()
  if (!text) throw new Error('粘贴内容为空')

  let candidates = []
  const whole = parseJson(text)
  if (whole.ok) {
    candidates = Array.isArray(whole.value) ? whole.value : [whole.value]
  } else {
    extractJsonBlocks(text).forEach((block) => {
      const parsed = parseJson(block)
      if (!parsed.ok) return
      if (Array.isArray(parsed.value)) candidates.push(...parsed.value)
      else candidates.push(parsed.value)
    })
  }
  if (!candidates.length) throw new Error('没有解析到合法的 JSON 对象')

  const posts = []
  const errors = []
  const seen = new Set()
  candidates.forEach((item, index) => {
    try {
      const post = normalizePost(item, index)
      if (seen.has(post.id)) return
      seen.add(post.id)
      posts.push(post)
    } catch (e) {
      errors.push(e.message)
    }
  })
  if (!posts.length) throw new Error(errors[0] || '没有可保存的推文')
  return { posts, errors }
}
