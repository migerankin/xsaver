import { safeName } from './fs-utils'
import { MEDIA_DIR } from './library'

let rootHandle = null
const cache = new Map()

export function releaseAll() {
  cache.forEach((url) => URL.revokeObjectURL(url))
  cache.clear()
}

export function setAssetRoot(handle) {
  if (handle === rootHandle) return
  releaseAll()
  rootHandle = handle
}

export function hasAssetRoot() {
  return Boolean(rootHandle)
}

/** 释放某条推文的所有 blob URL（删除推文时调用） */
export function releasePostAssets(postId) {
  const prefix = `${safeName(postId)}/`
  Array.from(cache.keys()).forEach((key) => {
    if (!key.startsWith(prefix)) return
    URL.revokeObjectURL(cache.get(key))
    cache.delete(key)
  })
}

/** 读取 media/<postId>/<fileName> 并返回 blob URL */
export async function assetUrl(postId, fileName) {
  if (!rootHandle || !fileName) return null
  const key = `${safeName(postId)}/${fileName}`
  if (cache.has(key)) return cache.get(key)
  try {
    const mediaRoot = await rootHandle.getDirectoryHandle(MEDIA_DIR)
    const dir = await mediaRoot.getDirectoryHandle(safeName(postId))
    const handle = await dir.getFileHandle(fileName)
    const file = await handle.getFile()
    const url = URL.createObjectURL(file)
    cache.set(key, url)
    return url
  } catch (e) {
    return null
  }
}
