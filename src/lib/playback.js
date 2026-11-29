import { ref } from 'vue'

/**
 * 全局同时只允许一个视频处于「已挂载」状态：
 * 某个视频开始播放后，其他视频一律回退为封面图，卸载 <video> 释放解码器。
 */
export const activeVideoKey = ref('')

export function claimVideo(key) {
  activeVideoKey.value = key
}

export function releaseVideo(key) {
  if (activeVideoKey.value === key) activeVideoKey.value = ''
}
