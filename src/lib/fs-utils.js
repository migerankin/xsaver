/** File System Access API 的常用操作封装 */

export const SUPPORTED = typeof window !== 'undefined' && 'showDirectoryPicker' in window

export async function pickDirectory() {
  if (!SUPPORTED) throw new Error('当前浏览器不支持文件夹句柄（请使用 Chrome / Edge 89+）')
  return window.showDirectoryPicker({ id: 'x-saver-library', mode: 'readwrite' })
}

export async function verifyPermission(handle, { request = false } = {}) {
  if (!handle) return false
  const opts = { mode: 'readwrite' }
  if ((await handle.queryPermission(opts)) === 'granted') return true
  if (!request) return false
  return (await handle.requestPermission(opts)) === 'granted'
}

export async function ensureDir(parent, name) {
  return parent.getDirectoryHandle(name, { create: true })
}

export async function getDir(parent, name) {
  return parent.getDirectoryHandle(name)
}

export async function writeFile(parent, name, data) {
  const handle = await parent.getFileHandle(name, { create: true })
  const writable = await handle.createWritable()
  try {
    await writable.write(data)
  } finally {
    await writable.close()
  }
}

export async function readTextFile(parent, name) {
  const handle = await parent.getFileHandle(name)
  const file = await handle.getFile()
  return file.text()
}

export async function readFile(parent, name) {
  const handle = await parent.getFileHandle(name)
  return handle.getFile()
}

export async function fileExists(parent, name) {
  try {
    await parent.getFileHandle(name)
    return true
  } catch (e) {
    return false
  }
}

export async function dirExists(parent, name) {
  try {
    await parent.getDirectoryHandle(name)
    return true
  } catch (e) {
    return false
  }
}

/** 把任意字符串转成安全的文件/目录名 */
export function safeName(input) {
  const name = String(input == null ? '' : input)
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 80)
  return name || 'unknown'
}
