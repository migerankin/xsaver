<template>
  <div class="overlay" @click.self="close">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="dialog__head">
        <h2 class="dialog__title">本地文件夹</h2>
        <button class="icon-btn" type="button" title="重新读取" @click="load">↻</button>
        <button class="icon-btn" type="button" title="关闭" @click="close">✕</button>
      </div>

      <div class="dialog__body">
        <p class="folder-bar">
          <span class="folder-bar__path mono">/{{ folderName }}</span>
          <span class="folder-bar__stat">{{ summary }}</span>
        </p>

        <p v-if="loading" class="dim folder-state">读取中…</p>
        <p v-else-if="error" class="folder-state folder-state--error">{{ error }}</p>

        <ul v-else class="entries">
          <li v-for="entry in entries" :key="entry.name" class="entries__item">
            <button
              v-if="entry.kind === 'file'"
              class="entry"
              :class="{ 'entry--active': previewName === entry.name }"
              type="button"
              @click="togglePreview(entry)"
            >
              <span class="entry__icon">📄</span>
              <span class="entry__name mono">{{ entry.name }}</span>
              <span class="entry__meta">{{ formatSize(entry.size) }}</span>
            </button>
            <div v-else class="entry entry--dir">
              <span class="entry__icon">📁</span>
              <span class="entry__name mono">{{ entry.name }}/</span>
              <span class="entry__meta">{{ entry.files }} 个文件 · {{ formatSize(entry.size) }}</span>
            </div>
          </li>
        </ul>

        <pre v-if="preview" class="preview mono">{{ preview }}</pre>

        <!-- <p class="field-hint">
          受浏览器沙箱限制，网页无法直接调起系统资源管理器，这里展示页面可读写到的目录内容；
          点文件名可预览 JSON。
        </p> -->
      </div>

      <div class="dialog__foot">
        <button class="btn btn--outline btn--small" type="button" @click="close">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'

const props = defineProps({
  root: { type: Object, required: true },
  folderName: { type: String, default: '' }
})
const emit = defineEmits(['close'])

const entries = ref([])
const loading = ref(false)
const error = ref('')
const preview = ref('')
const previewName = ref('')

const summary = computed(() => {
  const files = entries.value.filter((entry) => entry.kind === 'file').length
  const dirs = entries.value.filter((entry) => entry.kind === 'dir').length
  const total = entries.value.reduce((sum, entry) => sum + (entry.size || 0), 0)
  return `${files} 个文件 · ${dirs} 个目录 · ${formatSize(total)}`
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  load()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})

function onKeydown(event) {
  if (event.key === 'Escape') close()
}

function close() {
  emit('close')
}

async function statDirectory(dir, depth = 0) {
  let files = 0
  let size = 0
  for await (const [, handle] of dir.entries()) {
    if (handle.kind === 'file') {
      try {
        const file = await handle.getFile()
        files += 1
        size += file.size
      } catch (e) {
        files += 1
      }
    } else if (depth < 4) {
      const sub = await statDirectory(handle, depth + 1)
      files += sub.files
      size += sub.size
    }
  }
  return { files, size }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const list = []
    for await (const [name, handle] of props.root.entries()) {
      if (handle.kind === 'file') {
        const file = await handle.getFile()
        list.push({ name, kind: 'file', size: file.size, updatedAt: file.lastModified })
      } else {
        const stat = await statDirectory(handle)
        list.push({ name, kind: 'dir', files: stat.files, size: stat.size })
      }
    }
    list.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'file' ? -1 : 1))
    entries.value = list
  } catch (e) {
    error.value = e.message || String(e)
  } finally {
    loading.value = false
  }
}

async function togglePreview(entry) {
  if (previewName.value === entry.name) {
    previewName.value = ''
    preview.value = ''
    return
  }
  if (!/\.json$/i.test(entry.name)) return
  try {
    const handle = await props.root.getFileHandle(entry.name)
    const file = await handle.getFile()
    const text = await file.text()
    let pretty = text
    try {
      pretty = JSON.stringify(JSON.parse(text), null, 2)
    } catch (e) {
      pretty = text
    }
    previewName.value = entry.name
    preview.value = pretty.length > 20000 ? pretty.slice(0, 20000) + '\n…（已截断）' : pretty
  } catch (e) {
    previewName.value = entry.name
    preview.value = e.message || String(e)
  }
}

function formatSize(bytes) {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`
  return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`
}
</script>

<style scoped>
.folder-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
}

.folder-bar__path {
  font-size: 13px;
  font-weight: 700;
  color: var(--x-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-bar__stat {
  flex: none;
  font-size: 12px;
  color: var(--x-text-dim);
}

.folder-state {
  margin: 0;
  padding: 12px 0;
  font-size: 13px;
}

.folder-state--error {
  color: var(--x-danger);
}

.entries {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 46vh;
  overflow-y: auto;
}

.entries__item + .entries__item {
  margin-top: 2px;
}

.entry {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--x-text);
  font-size: 13px;
  text-align: left;
}

button.entry:hover {
  background: var(--x-hover);
}

.entry--active {
  background: rgba(29, 155, 240, 0.12);
}

.entry--dir {
  cursor: default;
}

.entry__icon {
  flex: none;
  font-size: 13px;
  opacity: 0.8;
}

.entry__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry__meta {
  flex: none;
  font-size: 12px;
  color: var(--x-text-dim);
}

.preview {
  margin: 12px 0 0;
  max-height: 220px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--x-border);
  border-radius: 8px;
  background: #0a0a0a;
  color: var(--x-text-dim);
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
