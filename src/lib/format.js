/** 时间与文本展示格式（对齐 X 的展示习惯） */

export function formatPostTime(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const diff = Date.now() - d.getTime()
  if (diff >= 0 && diff < 60 * 1000) return `${Math.max(1, Math.floor(diff / 1000))}秒`
  if (diff >= 0 && diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}分钟`
  if (diff >= 0 && diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}小时`
  const now = new Date()
  const sameYear = d.getFullYear() === now.getFullYear()
  const md = `${d.getMonth() + 1}月${d.getDate()}日`
  return sameYear ? md : `${d.getFullYear()}年${md}`
}

export function formatFullTime(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const TOKEN_RE = /(https?:\/\/[^\s]+|@[A-Za-z0-9_]{1,15}|#[\p{L}\p{N}_]+)/gu
const TRAILING = /[.,!?;:'")\]，。！？；：、）】》]+$/

export function tokenizeText(text) {
  const source = String(text || '')
  const tokens = []
  let last = 0
  let match
  while ((match = TOKEN_RE.exec(source)) !== null) {
    const value = match[0]
    if (match.index > last) tokens.push({ type: 'text', text: source.slice(last, match.index) })
    if (value.startsWith('http')) {
      const trimmed = value.replace(TRAILING, '')
      const tail = value.slice(trimmed.length)
      tokens.push({ type: 'url', text: trimmed, href: trimmed })
      if (tail) tokens.push({ type: 'text', text: tail })
    } else if (value.startsWith('@')) {
      tokens.push({ type: 'mention', text: value, href: `https://x.com/${value.slice(1)}` })
    } else {
      tokens.push({ type: 'hashtag', text: value, href: `https://x.com/hashtag/${encodeURIComponent(value.slice(1))}` })
    }
    last = match.index + value.length
  }
  if (last < source.length) tokens.push({ type: 'text', text: source.slice(last) })
  return tokens
}
