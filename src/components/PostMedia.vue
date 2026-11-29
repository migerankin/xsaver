<template>
  <div v-if="items.length" class="media">
    <div v-for="(item, index) in items" :key="index" class="media__cell">
      <img
        v-if="item.type === 'image' && item.src"
        class="media__img"
        :src="item.src"
        alt=""
        loading="lazy"
        @click="$emit('preview', { src: item.src })"
      />

      <template v-else-if="item.type === 'video' && item.src">
        <!-- 正在播放/已激活：挂载 video，其余视频只保留封面 -->
        <template v-if="isActive(index)">
          <video
            :ref="(el) => setVideoRef(index, el)"
            class="media__img"
            :src="item.src"
            :poster="item.poster || undefined"
            playsinline
            preload="metadata"
            @play="onPlay(index, item, $event)"
            @pause="onPause(item)"
            @ended="onPause(item)"
            @timeupdate="onTimeUpdate(item, $event)"
            @loadedmetadata="onMeta(item, $event)"
            @durationchange="onMeta(item, $event)"
            @click="togglePlay(index)"
          ></video>

          <div class="media__controls" :class="{ 'media__controls--visible': !item.playing }" @click.stop>
            <button class="media__ctl" type="button" :title="item.playing ? '暂停' : '播放'" @click.stop="togglePlay(index)">
              <svg v-if="item.playing" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 5h4v14H7z" />
                <path d="M13 5h4v14h-4z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>

            <input
              class="media__progress"
              type="range"
              min="0"
              :max="item.duration || 0"
              step="0.01"
              :value="item.currentTime"
              :style="{ '--progress': progressPercent(item) + '%' }"
              aria-label="播放进度"
              @input="onSeek(index, item, $event)"
            />

            <div class="media__volume">
              <button
                class="media__ctl"
                type="button"
                :title="item.muted ? '取消静音' : '静音'"
                @click.stop="toggleMute(index, item)"
              >
                <svg
                  v-if="item.muted || item.volume === 0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18.5 5.5a9 9 0 0 1 0 13" />
                </svg>
              </button>

              <div class="media__volume-panel" @click.stop>
                <input
                  class="media__volume-range"
                  type="range"
                  min="0"
                  :max="MAX_VOLUME"
                  step="0.01"
                  :value="item.muted ? 0 : item.volume"
                  :style="{ '--vol': volumePercent(item) + '%' }"
                  :title="`音量 ${Math.round(volumePercent(item))}%`"
                  aria-label="音量"
                  @input="onVolume(index, item, $event)"
                />
              </div>
            </div>

            <button class="media__ctl" type="button" title="全屏" @click.stop="toggleFullscreen(index)">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M4 9V4h5" />
                <path d="M20 9V4h-5" />
                <path d="M4 15v5h5" />
                <path d="M20 15v5h-5" />
              </svg>
            </button>
          </div>
        </template>

        <!-- 未激活：只显示保存下来的封面 -->
        <div v-else class="media__shell" @click="startVideo(index)">
          <img v-if="item.poster" class="media__img" :src="item.poster" alt="" loading="lazy" />
          <div v-else class="media__shell-empty"></div>
          <button class="media__play" type="button" title="播放" @click.stop="startVideo(index)">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>
      </template>

      <a v-else class="media__fallback" :href="item.remote" target="_blank" rel="noreferrer noopener">
        <span class="media__fallback-label">{{ item.type === 'video' ? '视频未保存' : '图片未保存' }}</span>
        <span class="media__fallback-tip">在 X 上查看</span>
      </a>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { assetUrl } from '../lib/assets'
import { guessType } from '../lib/media'
import { activeVideoKey, claimVideo, releaseVideo } from '../lib/playback'
import { hasGainGraph, setGain } from '../lib/audio-gain'

/** 滑杆上限：100% 为原生音量，100%~300% 走 Web Audio 增益 */
const MAX_VOLUME = 3

const props = defineProps({
  post: { type: Object, required: true }
})
const emit = defineEmits(['preview', 'play'])

const items = ref([])
const videoEls = new Map()

function keyOf(index) {
  return `${props.post.id}:${index}`
}

function isActive(index) {
  return activeVideoKey.value === keyOf(index)
}

function setVideoRef(index, el) {
  if (el) videoEls.set(index, el)
  else videoEls.delete(index)
}

/** 点击封面：抢占全局播放位，挂载 video 后立即播放 */
function startVideo(index) {
  const item = items.value[index]
  if (!item) return
  claimVideo(keyOf(index))
  nextTick(() => {
    const video = videoEls.get(index)
    if (!video) return
    applyVolume(index, item)
    video.play().catch(() => {})
  })
}

function onPlay(index, item, event) {
  item.playing = true
  const video = event.target
  // 只有从 0 秒开始播放（首次播放 / 重播）才计一次喜好
  if (!video || video.currentTime > 0.3) return
  emit('play')
}

function onPause(item) {
  item.playing = false
}

function onMeta(item, event) {
  const duration = event.target.duration
  if (Number.isFinite(duration) && duration > 0) item.duration = duration
}

function onTimeUpdate(item, event) {
  const video = event.target
  item.currentTime = video.currentTime || 0
  if (!item.duration) onMeta(item, event)
}

function togglePlay(index) {
  const video = videoEls.get(index)
  if (!video) return
  if (video.paused) {
    if (video.ended) video.currentTime = 0
    video.play().catch(() => {})
  } else {
    video.pause()
  }
}

function onSeek(index, item, event) {
  const video = videoEls.get(index)
  const value = Number(event.target.value) || 0
  if (video) video.currentTime = value
  item.currentTime = value
}

function progressPercent(item) {
  if (!item.duration) return 0
  return Math.min(100, Math.max(0, (item.currentTime / item.duration) * 100))
}

function toggleMute(index, item) {
  // 音量被拖到 0 时，点喇叭直接恢复到满音量
  if (!item.muted && item.volume === 0) {
    item.volume = 1
    item.muted = false
    applyVolume(index, item)
    return
  }
  item.muted = !item.muted
  applyVolume(index, item)
}

/** 竖向滑杆：0~100% 走原生音量，100%~300% 走 Web Audio 增益 */
function onVolume(index, item, event) {
  const value = Math.min(MAX_VOLUME, Math.max(0, Number(event.target.value) || 0))
  item.volume = value
  if (value > 0) item.muted = false
  applyVolume(index, item)
}

function volumePercent(item) {
  const level = item.muted ? 0 : item.volume
  return Math.min(100, Math.max(0, (level / MAX_VOLUME) * 100))
}

/** 把 item 的音量/静音状态应用到 video 元素（>100% 时用增益） */
function applyVolume(index, item) {
  const video = videoEls.get(index)
  if (!video) return
  const level = item.muted ? 0 : Math.min(MAX_VOLUME, Math.max(0, Number(item.volume) || 0))

  if (hasGainGraph(video)) {
    video.volume = 1
    video.muted = false
    setGain(video, level)
    return
  }

  if (level > 1) {
    if (setGain(video, level)) {
      video.volume = 1
      video.muted = false
    } else {
      video.volume = 1
      video.muted = false
    }
    return
  }

  video.volume = Math.min(1, level)
  video.muted = Boolean(item.muted)
}

let savedPageScroll = 0
let savedStripScroll = 0
let fullscreenCell = null

/** 退出全屏后把页面/横向滚动还原，避免浏览器重排导致页面往上跳 */
function onFullscreenChange() {
  if (document.fullscreenElement) return
  if (!fullscreenCell) return
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur()
      }
      window.scrollTo(window.scrollX, savedPageScroll)
      const strip = fullscreenCell && fullscreenCell.parentElement
      if (strip) strip.scrollLeft = savedStripScroll
      fullscreenCell = null
    })
  })
}

function toggleFullscreen(index) {
  const video = videoEls.get(index)
  const cell = video && video.closest('.media__cell')
  if (!cell) return

  if (document.fullscreenElement) {
    document.exitFullscreen()
    return
  }

  const request = cell.requestFullscreen || cell.webkitRequestFullscreen
  if (!request) return

  savedPageScroll = window.scrollY
  savedStripScroll = cell.parentElement ? cell.parentElement.scrollLeft : 0
  fullscreenCell = cell

  const result = request.call(cell)
  if (result && typeof result.catch === 'function') {
    result.catch(() => {
      fullscreenCell = null
    })
  }
}

/**
 * 复用同一 src 的旧 item（播放进度、静音等），
 * 避免后台刷新数据时正在播放的视频被打回初始状态。
 */
function reuseItem(previous, base) {
  if (base.src) {
    const existing = previous.get(base.src)
    if (existing) {
      existing.remote = base.remote || existing.remote
      existing.error = base.error || ''
      if (base.poster) existing.poster = base.poster
      return existing
    }
  }
  return {
    ...base,
    playing: false,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1
  }
}

async function load() {
  const post = props.post
  const local = (post.local && post.local.media) || []
  const remote = Array.isArray(post.media) ? post.media : []

  const previous = new Map()
  items.value.forEach((item) => {
    if (item.src) previous.set(item.src, item)
  })

  const next = []

  if (local.length) {
    for (const entry of local) {
      const src = entry.file ? await assetUrl(post.id, entry.file) : ''
      const poster = entry.poster ? await assetUrl(post.id, entry.poster) : ''
      next.push(
        reuseItem(previous, {
          type: entry.type || 'image',
          src: src || '',
          poster,
          remote: post.url || '',
          error: entry.error || ''
        })
      )
    }
  } else {
    for (const url of remote) {
      const type = guessType(url)
      next.push(
        reuseItem(previous, {
          type,
          src: type === 'image' ? url : '',
          poster: '',
          remote: url,
          error: ''
        })
      )
    }
  }

  items.value = next
}

// 别的视频抢占了播放位：本组件内未激活的项清空播放状态（video 元素随之卸载）
watch(activeVideoKey, (key) => {
  const activeIndex = items.value.findIndex((item, index) => keyOf(index) === key)
  items.value.forEach((item, index) => {
    if (index !== activeIndex) {
      item.playing = false
      item.currentTime = 0
    }
  })
})

watch(() => [props.post.id, props.post.local], load, { immediate: true, deep: true })

onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange)
  document.addEventListener('webkitfullscreenchange', onFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  document.removeEventListener('webkitfullscreenchange', onFullscreenChange)
  items.value.forEach((item, index) => releaseVideo(keyOf(index)))
})
</script>

<style scoped>
.media {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: 12px;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x proximity;
  overscroll-behavior-x: contain;
}

.media__cell {
  position: relative;
  border: 1px solid var(--x-border);
  overflow: hidden;
  border-radius: 16px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 90%;
  max-height: 500px;
  min-width: 0;
  background: #000;
  scroll-snap-align: center;
}

.media__img {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 500px;
  object-fit: contain;
  cursor: pointer;
  border: none;
  background: #000;
}

.media__shell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
  cursor: pointer;
}

.media__shell-empty {
  width: 240px;
  height: 160px;
  background: #0a0a0a;
}

.media__play {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  cursor: pointer;
  backdrop-filter: blur(2px);
  transition: 0.3s;
}

.media__play:hover {
  opacity: 0.8;
}

.media__play svg {
  width: 26px;
  height: 26px;
}

/* ---------- 自定义视频控件 ---------- */
.media__controls {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 10px 8px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.8), rgba(0, 0, 0, 0));
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}

.media__cell:hover .media__controls,
.media__controls--visible {
  opacity: 1;
  pointer-events: auto;
}

.media__ctl {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #fff;
  cursor: pointer;
  transition: background 0.15s ease;
}

.media__ctl:hover {
  background: rgba(255, 255, 255, 0.15);
}

.media__ctl svg {
  width: 16px;
  height: 16px;
}

/* ---------- 竖向音量条（hover 喇叭出现） ---------- */
.media__volume {
  position: relative;
  display: flex;
  align-items: center;
}

/* 按钮与竖向滑杆之间的透明桥接区，保证鼠标移动过程中 hover 不断开 */
.media__volume::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 34px;
  height: 16px;
  transform: translateX(-50%);
}

.media__volume-panel {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  width: 24px;
  height: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(4px);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateX(-50%) translateY(4px);
  transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s ease;
}

.media__volume:hover .media__volume-panel {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateX(-50%) translateY(0);
}

/* 100% 音量刻度线（中间位置，往上为增益区） */
.media__volume-panel::before {
  content: '';
  position: absolute;
  left: 7px;
  right: 7px;
  top: 50%;
  height: 1px;
  background: rgba(255, 255, 255, 0.28);
}

.media__volume-range {
  -webkit-appearance: none;
  appearance: none;
  width: 80px;
  height: 3px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--x-blue) 0%,
    var(--x-blue) var(--vol, 100%),
    rgba(255, 255, 255, 0.35) var(--vol, 100%),
    rgba(255, 255, 255, 0.35) 100%
  );
  transform: rotate(-90deg);
  cursor: pointer;
  outline: none;
}

.media__volume-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.media__volume-range::-moz-range-thumb {
  width: 11px;
  height: 11px;
  border: none;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.media__progress {
  -webkit-appearance: none;
  appearance: none;
  flex: 1;
  min-width: 0;
  height: 3px;
  margin: 0 4px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--x-blue) 0%,
    var(--x-blue) var(--progress, 0%),
    rgba(255, 255, 255, 0.35) var(--progress, 0%),
    rgba(255, 255, 255, 0.35) 100%
  );
  cursor: pointer;
  outline: none;
}

.media__progress::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.media__progress::-moz-range-thumb {
  width: 10px;
  height: 10px;
  border: none;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

/* 全屏：让容器占满，视频保持 contain 不裁切 */
.media__cell:fullscreen {
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  border: none;
  border-radius: 0;
  background: #000;
}

.media__cell:fullscreen .media__img {
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
}

.media__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 240px;
  min-height: 160px;
  padding: 16px;
  color: var(--x-text-dim);
  background: var(--x-bg-elevated);
  text-align: center;
}

.media__fallback-label {
  font-size: 14px;
  font-weight: 700;
  color: var(--x-text);
}

.media__fallback-tip {
  font-size: 13px;
  color: var(--x-blue);
}
</style>
