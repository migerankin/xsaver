<template>
  <div class="overlay" @click.self="close">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="dialog__head">
        <h2 class="dialog__title">设置</h2>
        <button class="icon-btn" type="button" title="关闭" @click="close">✕</button>
      </div>

      <div class="dialog__body">
        <span class="field-label">xsaver 的推文数据来源于本地文件夹</span>
        <div class="folder-row">
          <span class="folder-row__name mono">{{ folderName || '未连接' }}</span>
          <button class="btn btn--primary btn--small" type="button" @click="$emit('choose')">
            {{ connected ? '重新指定文件夹' : '指定文件夹' }}
          </button>
        </div>
        <p class="field-hint">
          指定文件夹后请勿轻易删改其中文件，移动指定文件夹后需要重新指定
        </p>
      </div>

      <div class="dialog__foot">
        <button class="btn btn--outline btn--small" type="button" @click="close">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

defineProps({
  folderName: { type: String, default: '' },
  connected: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'choose'])

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

function onKeydown(event) {
  if (event.key === 'Escape') close()
}

function close() {
  emit('close')
}
</script>

<style scoped>
.folder-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--x-border);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.02);
}

.folder-row__name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

code {
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--x-bg-input);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  color: var(--x-text);
}
</style>
