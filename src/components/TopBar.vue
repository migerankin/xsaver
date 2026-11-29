<template>
  <header class="topbar">
    <div class="topbar__inner">
      <div class="brand">
        <!-- <span class="brand__mark">X</span>
        <span class="brand__name">Saver</span> -->
        <img src="../assets/xsaver.png" class="logo">
      </div>
      <div class="topbar__right">
        <div v-if="connected" class="folder-chip" :title="folderName">
          <span class="folder-chip__dot"></span>
          <button
            class="folder-chip__name"
            type="button"
            :title="`查看本地文件夹：${folderName}`"
            @click="$emit('open-folder')"
          >
            {{ folderName }}
          </button>
          <span class="folder-chip__count">{{ postCount }} 条</span>
          <!-- <button class="folder-chip__action" type="button" title="重新读取" @click="$emit('reload')">↻</button> -->
        </div>
        <button class="btn btn--primary btn--small" type="button" :disabled="!connected" @click="$emit('paste')">
          归档
        </button>
        <button class="icon-btn" type="button" title="设置" @click="$emit('settings')">⚙</button>
      </div>
    </div>
  </header>
</template>

<script setup>
defineProps({
  folderName: { type: String, default: '' },
  connected: { type: Boolean, default: false },
  postCount: { type: Number, default: 0 }
})
defineEmits(['connect', 'paste', 'reload', 'open-folder', 'settings'])
</script>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  backdrop-filter: blur(12px);
  background: rgba(0, 0, 0, 0.72);
  border-bottom: 1px solid var(--x-border);
}

.topbar__inner {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  max-width: 604px;
  margin: 0 auto;
  padding: 8px 12px;
}

.brand {
  display: flex;
  align-items: center;
  min-width: 0;
}

.logo{
  height: 20px;
}

.brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--x-text);
  color: #000;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.5px;
}

.brand__name {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.2px;
}

.topbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  min-width: 0;
}

.folder-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12px;
}

.folder-chip:hover {
  background: var(--x-hover);
}

.folder-chip__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #00ba7c;
  flex: none;
}

.folder-chip__name {
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--x-text);
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-chip__name:hover {
  text-decoration: underline;
}

.folder-chip__count {
  flex: none;
  color: var(--x-text);
  font-weight: 700;
}

.folder-chip__action {
  flex: none;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 13px;
  line-height: 1;
}

.folder-chip__action:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--x-text);
}

@media (max-width: 480px) {
  .brand__name,
  .folder-chip__count {
    display: none;
  }

  .folder-chip {
    max-width: 120px;
  }
}
</style>
