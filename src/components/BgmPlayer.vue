<template>
  <div v-if="root" ref="rootEl" class="bgm">
    <audio
      ref="audioEl"
      preload="metadata"
      @play="playing = true"
      @pause="playing = false"
      @ended="onEnded"
      @error="onError"
    ></audio>

    <Transition name="bgm-list">
      <div v-if="!collapsed" class="bgm__list">
        <div class="bgm__list-head">
          <span>歌单（{{ tracks.length }}）</span>
          <button class="bgm__link" type="button" @click="pickFiles">上传音频</button>
        </div>
        <p v-if="!tracks.length" class="bgm__empty">
          还没有音频，点「上传音频」添加，文件会保存在 文件夹/bgm/ 下。
        </p>
        <ul v-else class="bgm__tracks">
          <li v-for="track in tracks" :key="track.name" class="bgm__track">
            <button
              class="bgm__track-main"
              :class="{ 'bgm__track-main--active': track.name === currentName }"
              type="button"
              @click="playName(track.name)"
            >
              <span class="bgm__track-name">{{ track.name }}</span>
              <span class="bgm__track-size">{{ formatTrackSize(track.size) }}</span>
            </button>
            <button class="bgm__track-del" type="button" title="删除" @click.stop="onDelete(track)">✕</button>
          </li>
        </ul>
      </div>
    </Transition>

    <Transition name="bgm-pop">
      <div v-if="!collapsed" key="card" class="bgm__card">
        <div class="bgm__head">
          <span class="bgm__badge">
            <svg class="bgm__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 18V6l12-2v12" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </span>
          <div class="bgm__meta">
            <span class="bgm__title" :title="title">{{ title }}</span>
            <span class="bgm__sub">{{ playing ? '正在播放' : '已暂停' }} · 伴奏 {{ tracks.length }} 首</span>
          </div>
        </div>

        <div class="bgm__controls">
          <button class="bgm__icon" type="button" title="上一首" @click="prev">
            <svg class="bgm__svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 5h2v14H7z" />
              <path d="M20 5v14l-10-7z" />
            </svg>
          </button>
          <button class="bgm__play" type="button" :title="playing ? '暂停' : '播放'" @click="togglePlay">
            <svg v-if="playing" class="bgm__svg bgm__svg--lg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 5h4v14H7z" />
              <path d="M13 5h4v14h-4z" />
            </svg>
            <svg v-else class="bgm__svg bgm__svg--lg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
          <button class="bgm__icon" type="button" title="下一首" @click="next">
            <svg class="bgm__svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M15 5h2v14h-2z" />
              <path d="M4 5v14l10-7z" />
            </svg>
          </button>
          <button
            class="bgm__icon"
            :class="{ 'bgm__icon--active': mode !== 'list' }"
            type="button"
            :title="modeTitle"
            @click="cycleMode"
          >
            <svg v-if="mode === 'shuffle'" class="bgm__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="16 3 21 3 21 8" />
              <line x1="4" y1="20" x2="21" y2="3" />
              <polyline points="21 16 21 21 16 21" />
              <line x1="15" y1="15" x2="21" y2="21" />
              <line x1="4" y1="4" x2="9" y2="9" />
            </svg>
            <svg v-else class="bgm__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="17 1 21 5 17 9" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <polyline points="7 23 3 19 7 15" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
            <span v-if="mode === 'one'" class="bgm__badge-one">1</span>
          </button>
          <button
            class="bgm__icon bgm__surround"
            :class="{ 'bgm__icon--active': surround }"
            type="button"
            :title="surround ? '3D 环绕：开' : '3D 环绕：关'"
            @click="toggleSurround"
          >
            360
          </button>
          <!-- <button class="bgm__upload" type="button" @click="pickFiles">上传音频</button> -->
        </div>

        <div class="bgm__volume">
          <button class="bgm__icon" type="button" :title="muted ? '取消静音' : '静音'" @click="toggleMute">
            <svg v-if="muted || volume === 0" class="bgm__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
            <svg v-else class="bgm__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          </button>
          <input
            v-model.number="volume"
            class="bgm__range"
            type="range"
            min="0"
            max="1"
            step="0.01"
            title="伴奏音量（与视频音量独立）"
          />
          <span class="bgm__percent">{{ Math.round((muted ? 0 : volume) * 100) }}</span>
        </div>
      </div>

      <div
        v-else
        key="bubble"
        class="bgm__bubble-wrap"
        @mouseenter="hover = true"
        @mouseleave="hover = false"
      >
        <Transition name="bgm-slide">
          <div v-if="hover" class="bgm__hover-volume">
            <input
              v-model.number="volume"
              class="bgm__range bgm__range--mini"
              type="range"
              min="0"
              max="1"
              step="0.01"
              title="伴奏音量"
              @click.stop
            />
          </div>
        </Transition>
        <button
          class="bgm__bubble"
          :class="{ 'bgm__bubble--playing': playing }"
          type="button"
          title="展开伴奏播放器"
          @click.stop="expandCard"
        >
          <svg class="bgm__note" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18V6l12-2v12" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </button>
      </div>
    </Transition>

    <input ref="fileInput" class="bgm__file" type="file" accept="audio/*" multiple @change="onFiles" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AUDIO_RE, formatTrackSize, listTracks, removeTrack, saveTracks, trackUrl } from '../lib/bgm'
import { confirmDialog } from '../lib/confirm'

const props = defineProps({
  root: { type: Object, default: null }
})
const emit = defineEmits(['notify'])

const KEY = {
  volume: 'x-saver:bgm:volume',
  mode: 'x-saver:bgm:mode'
}

const MODES = ['list', 'one', 'shuffle']

const rootEl = ref(null)
const audioEl = ref(null)
const fileInput = ref(null)
const tracks = ref([])
const currentName = ref('')
const playing = ref(false)
const collapsed = ref(true)
const hover = ref(false)

const storedMode = localStorage.getItem(KEY.mode)
const mode = ref(MODES.includes(storedMode) ? storedMode : 'list')

const storedVolume = localStorage.getItem(KEY.volume)
const initialVolume = storedVolume == null ? 0.7 : Number(storedVolume)
const volume = ref(Number.isFinite(initialVolume) ? Math.min(1, Math.max(0, initialVolume)) : 0.7)

const muted = ref(false)
const surround = ref(false)
let objectUrl = ''

let audioCtx = null
let sourceNode = null
let panner = null
let rotationTimer = 0

const title = computed(() => {
  if (currentName.value) return currentName.value
  return tracks.value.length ? '选择一首伴奏' : '暂无伴奏'
})

const modeTitle = computed(
  () =>
    ({
      list: '播放模式：列表顺序循环',
      one: '播放模式：单曲循环',
      shuffle: '播放模式：随机播放'
    })[mode.value]
)

function notify(message, type = 'info') {
  emit('notify', { message, type })
}

function releaseUrl() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
}

function applyVolume() {
  if (audioEl.value) audioEl.value.volume = muted.value ? 0 : volume.value
}

/* ---------- 3D 环绕（只作用于伴奏 audio，视频不参与） ---------- */
function ensureGraph() {
  if (audioCtx) return audioCtx
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx || !audioEl.value) return null
  audioCtx = new Ctx()
  sourceNode = audioCtx.createMediaElementSource(audioEl.value)
  panner = audioCtx.createPanner()
  panner.panningModel = 'HRTF'
  panner.distanceModel = 'inverse'
  panner.refDistance = 2
  panner.maxDistance = 20
  panner.rolloffFactor = 1
  if (panner.positionY) panner.positionY.value = 0
  if (panner.positionZ) panner.positionZ.value = 1.5
  return audioCtx
}

function setPannerPosition(x, z, time) {
  if (!panner) return
  if (panner.positionX && panner.positionZ) {
    panner.positionX.setTargetAtTime(x, time, 0.09)
    panner.positionZ.setTargetAtTime(z, time, 0.09)
  } else if (panner.setPosition) {
    panner.setPosition(x, 0, z)
  }
}

function startRotation() {
  stopRotation()
  rotationTimer = window.setInterval(() => {
    if (!panner || !audioCtx) return
    const angle = (performance.now() / 1000) * ((Math.PI * 2) / 9)
    const radius = 1.5
    setPannerPosition(Math.sin(angle) * radius, Math.cos(angle) * radius, audioCtx.currentTime)
  }, 200)
}

function stopRotation() {
  if (rotationTimer) {
    clearInterval(rotationTimer)
    rotationTimer = 0
  }
}

function applyRouting() {
  if (!sourceNode || !panner || !audioCtx) return
  try {
    sourceNode.disconnect()
  } catch (e) {
    /* 未连接时忽略 */
  }
  if (surround.value) {
    try {
      panner.disconnect()
    } catch (e) {
      /* 未连接时忽略 */
    }
    sourceNode.connect(panner)
    panner.connect(audioCtx.destination)
    startRotation()
  } else {
    sourceNode.connect(audioCtx.destination)
    stopRotation()
  }
}

async function toggleSurround() {
  if (!audioEl.value) return
  const ctx = ensureGraph()
  if (!ctx) {
    notify('当前浏览器不支持 Web Audio，无法开启 3D 环绕', 'warn')
    return
  }
  try {
    if (ctx.state === 'suspended') await ctx.resume()
  } catch (e) {
    /* 某些浏览器需要再次点击 */
  }
  surround.value = !surround.value
  applyRouting()
  notify(surround.value ? '3D 环绕已开启（仅伴奏）' : '3D 环绕已关闭')
}

async function reloadTracks() {
  if (!props.root) {
    tracks.value = []
    stopCurrent()
    return
  }
  try {
    tracks.value = await listTracks(props.root)
  } catch (e) {
    tracks.value = []
    notify(`读取歌单失败：${e.message}`, 'error')
    return
  }
  if (currentName.value && !tracks.value.some((track) => track.name === currentName.value)) {
    stopCurrent()
  }
}

function stopCurrent() {
  const audio = audioEl.value
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  releaseUrl()
  currentName.value = ''
  playing.value = false
}

async function playName(name) {
  if (!props.root) return
  const track = tracks.value.find((item) => item.name === name)
  const audio = audioEl.value
  if (!track || !audio) return
  releaseUrl()
  try {
    const url = await trackUrl(props.root, name)
    objectUrl = url
    currentName.value = name
    audio.src = url
    applyVolume()
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
    await audio.play()
  } catch (e) {
    playing.value = false
    notify(`播放失败：${e.message}`, 'error')
  }
}

function togglePlay() {
  const audio = audioEl.value
  if (!audio) return
  if (!currentName.value || !audio.src) {
    if (tracks.value.length) playName(tracks.value[0].name)
    return
  }
  if (audio.paused) {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
    audio.play().catch((e) => notify(`播放失败：${e.message}`, 'error'))
  } else {
    audio.pause()
  }
}

function pickIndex(step) {
  const total = tracks.value.length
  const current = tracks.value.findIndex((track) => track.name === currentName.value)
  if (mode.value === 'shuffle' && total > 1) {
    let next = current
    while (next === current) next = Math.floor(Math.random() * total)
    return next
  }
  if (current < 0) return step > 0 ? 0 : total - 1
  return (current + step + total) % total
}

function next() {
  if (!tracks.value.length) return
  if (tracks.value.length === 1) {
    playName(tracks.value[0].name)
    return
  }
  playName(tracks.value[pickIndex(1)].name)
}

function prev() {
  const audio = audioEl.value
  if (!tracks.value.length) return
  if (audio && !audio.paused && audio.currentTime > 3) {
    audio.currentTime = 0
    return
  }
  if (tracks.value.length === 1) {
    playName(tracks.value[0].name)
    return
  }
  playName(tracks.value[pickIndex(-1)].name)
}

function onEnded() {
  if (!tracks.value.length) return
  if (mode.value === 'one') {
    playName(currentName.value || tracks.value[0].name)
    return
  }
  next()
}

function onError() {
  if (currentName.value) notify(`无法播放：${currentName.value}`, 'warn')
}

function cycleMode() {
  mode.value = MODES[(MODES.indexOf(mode.value) + 1) % MODES.length]
  localStorage.setItem(KEY.mode, mode.value)
}

function toggleMute() {
  muted.value = !muted.value
  applyVolume()
}

function pickFiles() {
  if (!props.root) return
  const input = fileInput.value
  if (!input) return
  input.value = ''
  input.click()
}

async function onFiles(event) {
  const files = Array.from(event.target.files || []).filter(
    (file) => file.type.startsWith('audio/') || AUDIO_RE.test(file.name)
  )
  event.target.value = ''
  if (!files.length) {
    notify('没有可用的音频文件', 'warn')
    return
  }
  try {
    const saved = await saveTracks(props.root, files, tracks.value.map((track) => track.name))
    await reloadTracks()
    notify(`已添加 ${saved.length} 首伴奏`)
  } catch (e) {
    notify(`上传失败：${e.message}`, 'error')
  }
}

async function onDelete(track) {
  const ok = await confirmDialog({
    title: '删除伴奏',
    message: `「${track.name}」会同时从本地 bgm 目录中删除，不可恢复。`,
    confirmText: '删除'
  })
  if (!ok) return
  if (track.name === currentName.value) stopCurrent()
  try {
    await removeTrack(props.root, track.name)
    await reloadTracks()
    notify('已删除')
  } catch (e) {
    notify(`删除失败：${e.message}`, 'error')
  }
}

function expandCard() {
  collapsed.value = false
}

function onPointerDown(event) {
  if (collapsed.value) return
  if (rootEl.value && rootEl.value.contains(event.target)) return
  collapsed.value = true
}

function onKeydown(event) {
  if (event.key === 'Escape' && !collapsed.value) collapsed.value = true
}

watch(volume, (value) => {
  localStorage.setItem(KEY.volume, String(value))
  if (value > 0) muted.value = false
  applyVolume()
})

watch(collapsed, (value) => {
  if (value) hover.value = false
})

watch(
  () => props.root,
  () => {
    stopCurrent()
    reloadTracks()
  }
)

onMounted(() => {
  applyVolume()
  reloadTracks()
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  stopCurrent()
  stopRotation()
  if (sourceNode) {
    try {
      sourceNode.disconnect()
    } catch (e) {
      /* 忽略 */
    }
  }
  if (panner) {
    try {
      panner.disconnect()
    } catch (e) {
      /* 忽略 */
    }
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {})
    audioCtx = null
  }
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.bgm {
  position: fixed;
  right: 30px;
  bottom: 30px;
  z-index: 55;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.bgm__link{
  background-color: transparent;
  border: none;
  font-size: 12px;
  color: #1d9bf0;
}

/* ---------- 展开卡片 ---------- */
.bgm__card {
  width: 320px;
  padding: 12px;
  border: 1px solid var(--x-border);
  border-radius: 18px;
  background: rgba(13, 15, 18, 0.97);
  backdrop-filter: blur(14px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
  transform-origin: bottom right;
}

.bgm__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bgm__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(29, 155, 240, 0.15);
  color: var(--x-blue);
}

.bgm__meta {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.bgm__title {
  font-size: 12.5px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bgm__sub {
  font-size: 11px;
  color: var(--x-text-dim);
}

.bgm__controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 10px;
}

.bgm__play {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: var(--x-text);
  color: #0f1419;
  transition: transform 0.15s ease, background 0.15s ease;
}

.bgm__play:hover {
  background: #d7dbdc;
}

.bgm__icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 999px;
  background: transparent;
  opacity: .8;
  color: var(--x-text-dim);
  transition: background 0.15s ease, color 0.15s ease;
}

.bgm__icon:hover {
  opacity: 1;
}

.bgm__icon--active {
  color: var(--x-blue);
}

.bgm__surround {
  width: auto;
  min-width: 34px;
  padding: 0 6px;
  font-size: 10.5px;
  font-weight: 800;
}

.bgm__svg {
  width: 15px;
  height: 15px;
  display: block;
}

.bgm__svg--lg {
  width: 18px;
  height: 18px;
}

.bgm__badge-one {
  position: absolute;
  right: 1px;
  bottom: 0;
  font-size: 9px;
  font-weight: 800;
  line-height: 1;
}

.bgm__upload {
  margin-left: auto;
  padding: 4px 10px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text);
  font-size: 11.5px;
  font-weight: 700;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.bgm__upload:hover {
  background: var(--x-hover);
  border-color: var(--x-blue);
  color: var(--x-blue);
}

.bgm__volume {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--x-border);
}

.bgm__range {
  flex: 1;
  min-width: 0;
  height: 3px;
  margin: 0 4px;
  accent-color: var(--x-blue);
  cursor: pointer;
}

.bgm__percent {
  flex: none;
  width: 26px;
  font-size: 11px;
  color: var(--x-text-dim);
  text-align: right;
}

/* ---------- 歌单（卡片顶部） ---------- */
.bgm__list {
  width: 320px;
  max-height: 260px;
  overflow-y: auto;
  padding: 10px;
  border: 1px solid var(--x-border);
  border-radius: 16px;
  background: rgba(13, 15, 18, 0.97);
  backdrop-filter: blur(14px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
}

.bgm__list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--x-text-dim);
}

.bgm__empty {
  margin: 4px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--x-text-dim);
}

.bgm__tracks {
  margin: 0;
  padding: 0;
  list-style: none;
}

.bgm__track {
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 8px;
}

.bgm__track:hover {
  background: var(--x-hover);
}

.bgm__track-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--x-text);
  font-size: 12.5px;
  text-align: left;
}

.bgm__track-main--active {
  color: var(--x-blue);
  font-weight: 700;
}

.bgm__track-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bgm__track-size {
  flex: none;
  font-size: 11px;
  color: var(--x-text-dim);
}

.bgm__track-del {
  flex: none;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 11px;
}

.bgm__track-del:hover {
  background: rgba(244, 33, 46, 0.15);
  color: var(--x-danger);
}

/* ---------- 收起态圆球 ---------- */
.bgm__bubble-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px;
  margin: -6px;
}

.bgm__bubble {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 52px;
  height: 52px;
  border: 1px solid var(--x-border);
  border-radius: 50%;
  background: rgba(13, 15, 18, 0.96);
  color: var(--x-text);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.55);
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.3, 1), border-color 0.2s ease, color 0.2s ease;
}

.bgm__bubble:hover {
  transform: scale(1.08);
  border-color: var(--x-blue);
  color: var(--x-blue);
}

.bgm__note {
  margin-right: 3px;
  margin-bottom: 3px;
  width: 20px;
  height: 20px;
  display: block;
}

.bgm__bubble--playing .bgm__note {
  animation: bgm-spin 14s linear infinite;
}

@keyframes bgm-spin {
  to {
    transform: rotate(360deg);
  }
}

.bgm__hover-volume {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: rgba(13, 15, 18, 0.96);
  backdrop-filter: blur(14px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5);
}

.bgm__range--mini {
  width: 168px;
  flex: none;
}

.bgm__file {
  display: none;
}

/* ---------- 动画 ---------- */
.bgm-pop-enter-active,
.bgm-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.2, 0.8, 0.3, 1);
  transform-origin: bottom right;
}

.bgm-pop-enter-from,
.bgm-pop-leave-to {
  opacity: 0;
  transform: scale(0.82) translateY(10px);
}

.bgm-pop-leave-active {
  position: absolute;
  right: 0;
  bottom: 0;
}

.bgm-slide-enter-active,
.bgm-slide-leave-active {
  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.2, 0.8, 0.3, 1);
}

.bgm-slide-enter-from,
.bgm-slide-leave-to {
  opacity: 0;
  transform: translateX(14px) scale(0.94);
}

.bgm-list-enter-active,
.bgm-list-leave-active {
  transition: opacity 0.18s ease, transform 0.2s ease;
}

.bgm-list-enter-from,
.bgm-list-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 880px) {
  .bgm {
    right: 10px;
    bottom: calc(62px + env(safe-area-inset-bottom));
  }

  .bgm__card,
  .bgm__list {
    width: min(320px, calc(100vw - 16px));
  }
}
</style>
