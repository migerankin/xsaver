import { readTextFile, writeFile } from './fs-utils'

export const TAGS_FILE = 'tags.json'
export const PREFS_FILE = 'preferences.json'

function parse(text) {
  try {
    return JSON.parse(text)
  } catch (e) {
    return null
  }
}

/** tags.json: { version, updatedAt, tags: [string], posts: { postId: [tag] } } */
export async function readTags(root) {
  let text = ''
  try {
    text = await readTextFile(root, TAGS_FILE)
  } catch (e) {
    return { tags: [], posts: {} }
  }
  const data = parse(text)
  if (!data || typeof data !== 'object') return { tags: [], posts: {} }
  const tags = Array.isArray(data.tags) ? data.tags.filter((tag) => typeof tag === 'string' && tag.trim()) : []
  const posts = {}
  if (data.posts && typeof data.posts === 'object') {
    Object.entries(data.posts).forEach(([postId, list]) => {
      if (Array.isArray(list)) {
        const names = list.filter((tag) => typeof tag === 'string' && tag.trim())
        if (names.length) posts[postId] = names
      }
    })
  }
  return { tags: [...new Set(tags)], posts }
}

export async function writeTags(root, data) {
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    tags: data.tags || [],
    posts: data.posts || {}
  }
  await writeFile(root, TAGS_FILE, JSON.stringify(payload, null, 2))
}

/** preferences.json: { version, updatedAt, scores: { postId: number } } */
export async function readPreferences(root) {
  let text = ''
  try {
    text = await readTextFile(root, PREFS_FILE)
  } catch (e) {
    return { scores: {} }
  }
  const data = parse(text)
  if (!data || typeof data !== 'object') return { scores: {} }
  const scores = {}
  const source = data.scores && typeof data.scores === 'object' ? data.scores : {}
  Object.entries(source).forEach(([postId, value]) => {
    const score = Number(value)
    if (Number.isFinite(score) && score > 0) scores[postId] = score
  })
  return { scores }
}

export async function writePreferences(root, scores) {
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    scores: scores || {}
  }
  await writeFile(root, PREFS_FILE, JSON.stringify(payload, null, 2))
}
