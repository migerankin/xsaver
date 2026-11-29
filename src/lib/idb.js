/**
 * 极简 IndexedDB 封装：仅用于持久化 FileSystemDirectoryHandle。
 * 注意：句柄本身可序列化存储，权限需要在用户手势中重新申请。
 */
const DB_NAME = 'x-saver'
const DB_VERSION = 1
const STORE = 'kv'

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function withStore(mode, run) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const store = tx.objectStore(STORE)
        let result
        const request = run(store)
        if (request) request.onsuccess = () => (result = request.result)
        tx.oncomplete = () => resolve(result)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
  )
}

export const idbGet = (key) => withStore('readonly', (s) => s.get(key))
export const idbSet = (key, value) => withStore('readwrite', (s) => s.put(value, key))
export const idbDel = (key) => withStore('readwrite', (s) => s.delete(key))
