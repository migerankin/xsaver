<template>
  <Transition name="dialog">
    <div v-if="state.visible" class="overlay" @click.self="cancel">
      <div class="dialog dialog--confirm" role="dialog" aria-modal="true">
        <div class="dialog__head">
          <h2 class="dialog__title">{{ state.title }}</h2>
        </div>

        <div class="dialog__body">
          <p class="confirm__message">{{ state.message }}</p>
        </div>

        <div class="dialog__foot">
          <button ref="cancelBtn" class="btn btn--outline btn--small" type="button" @click="cancel">
            {{ state.cancelText }}
          </button>
          <button
            class="btn btn--small"
            :class="state.danger ? 'btn--danger' : 'btn--primary'"
            type="button"
            @click="accept"
          >
            {{ state.confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { confirmState as state, resolveConfirm } from '../lib/confirm'

const cancelBtn = ref(null)

function cancel() {
  resolveConfirm(false)
}

function accept() {
  resolveConfirm(true)
}

function onKeydown(event) {
  if (!state.visible) return
  if (event.key === 'Escape') cancel()
}

// 每次打开把焦点放在「取消」上，避免误触删除
watch(
  () => state.visible,
  async (visible) => {
    if (!visible) return
    await nextTick()
    if (cancelBtn.value) cancelBtn.value.focus()
  },
  { immediate: true }
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.dialog--confirm {
  max-width: 420px;
}

.confirm__message {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--x-text-dim);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
