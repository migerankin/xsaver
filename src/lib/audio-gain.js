/**
 * 视频音量增益：<video>.volume 上限只有 1.0，
 * 超过 100% 的部分用 Web Audio 的 GainNode 放大（最大 2 倍）。
 * 整个页面共用一个 AudioContext，避免触发浏览器数量限制。
 */
let ctx = null
const graphs = new WeakMap()

function getContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!ctx) ctx = new Ctx()
  return ctx
}

/** 是否已经为该视频建立过音频图（一旦建立，音量必须由 gain 控制） */
export function hasGainGraph(videoEl) {
  return Boolean(videoEl) && graphs.has(videoEl)
}

/**
 * 设置实际增益（0~2）。首次调用会自动建立 source -> gain -> destination。
 * 返回是否成功接管音频。
 */
export function setGain(videoEl, level) {
  if (!videoEl) return false
  const context = getContext()
  if (!context) return false

  try {
    let entry = graphs.get(videoEl)
    if (!entry) {
      const source = context.createMediaElementSource(videoEl)
      const gain = context.createGain()
      source.connect(gain)
      gain.connect(context.destination)
      entry = { source, gain }
      graphs.set(videoEl, entry)
      if (context.state === 'suspended') context.resume().catch(() => {})
    }
    entry.gain.gain.value = Math.max(0, Number(level) || 0)
    return true
  } catch (e) {
    return false
  }
}
