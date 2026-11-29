<template>
  <div class="lightbox" @click="$emit('close')">
    <button class="lightbox__close" type="button" title="关闭" @click.stop="$emit('close')">✕</button>
    <img class="lightbox__img" :src="src" alt="" @click.stop />
  </div>
</template>

<script setup>
defineProps({
  src: { type: String, required: true }
})
defineEmits(['close'])
</script>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  background: rgba(0, 0, 0, 0.9);
  cursor: zoom-out;
}

.lightbox__img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 12px;
}

.lightbox__close {
  position: absolute;
  top: 16px;
  left: 16px;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  font-size: 16px;
  line-height: 1;
}

.lightbox__close:hover {
  background: rgba(39, 44, 48, 0.9);
}
</style>

