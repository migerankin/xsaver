import { ensureDir, writeFile, fileExists } from './fs-utils'

export const BGM_DIR = 'bgm'
export const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|weba)$/i

/** 读取 bgm/ 下的音频文件列表 */
export async function listTracks(root) {
  const dir = await ensureDir(root, BGM_DIR)
  const tracks = []
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind !== 'file' || !AUDIO_RE.test(name)) continue
    let size = 0
    try {
      size = (await handle.getFile()).size
    } catch (e) {
      size = 0
    }
    tracks.push({ name, size })
  }
  tracks.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  return tracks
}

function sanitize(name) {
  return String(name || 'audio').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'audio'
}

async function uniqueName(dir, name, taken) {
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  let candidate = name
  let index = 2
  while (taken.has(candidate) || (await fileExists(dir, candidate))) {
    candidate = `${base} (${index})${ext}`
    index += 1
  }
  return candidate
}

/** 保存上传的音频到 bgm/，返回保存后的文件名 */
export async function saveTracks(root, files, existingNames = []) {
  const dir = await ensureDir(root, BGM_DIR)
  const taken = new Set(existingNames)
  const saved = []
  for (const file of files) {
    const name = await uniqueName(dir, sanitize(file.name), taken)
    await writeFile(dir, name, file)
    taken.add(name)
    saved.push(name)
  }
  return saved
}

export async function removeTrack(root, name) {
  const dir = await ensureDir(root, BGM_DIR)
  await dir.removeEntry(name)
}

export async function trackUrl(root, name) {
  const dir = await ensureDir(root, BGM_DIR)
  const handle = await dir.getFileHandle(name)
  const file = await handle.getFile()
  return URL.createObjectURL(file)
}

export function formatTrackSize(bytes) {
  const value = Number(bytes) || 0
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}
