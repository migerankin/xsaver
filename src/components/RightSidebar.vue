<template>
  <aside class="panel">
    <section class="panel__section">
      <h2 class="panel__title">个人喜好排行</h2>
      <p v-if="!items.length" class="panel__hint">
        查看推文的图文、媒体会给该推文累计喜好点
      </p>
      <ol v-else class="rank">
        <li v-for="(item, index) in items" :key="item.post.id" class="rank__item">
          <button class="rank__button" type="button" :title="'查看该推文'" @click="$emit('select', item.post.id)">
            <span class="rank__no">{{ index + 1 }}</span>
            <span class="rank__avatar">
              <img v-if="avatars[item.post.id]" :src="avatars[item.post.id]" alt="" />
              <span v-else>{{ initial(item.post) }}</span>
            </span>
            <span class="rank__body">
              <span class="rank__name">{{ authorName(item.post) }}</span>
              <span class="rank__text">{{ snippet(item.post) }}</span>
            </span>
            <span class="rank__score">{{ item.score }}</span>
          </button>
        </li>
      </ol>
    </section>
  </aside>
</template>

<script setup>
import { ref, watch } from 'vue'
import { assetUrl } from '../lib/assets'

const props = defineProps({
  items: { type: Array, default: () => [] }
})
defineEmits(['select'])

const avatars = ref({})

watch(
  () => props.items.map((item) => item.post.id).join(','),
  async () => {
    const next = {}
    for (const item of props.items) {
      const post = item.post
      const local = post.local && post.local.avatar
      if (local) {
        const url = await assetUrl(post.id, local)
        if (url) {
          next[post.id] = url
          continue
        }
      }
      if (post.author && post.author.avatar) next[post.id] = post.author.avatar
    }
    avatars.value = next
  },
  { immediate: true }
)

function authorName(post) {
  return (post.author && post.author.name) || '未知用户'
}

function initial(post) {
  return authorName(post).trim().charAt(0).toUpperCase() || 'X'
}

function snippet(post) {
  const text = String(post.text || '').replace(/\s+/g, ' ').trim()
  if (!text) return '（无文字）'
  return text.length > 40 ? text.slice(0, 40) + '…' : text
}
</script>

<style scoped>
.panel {
  padding: 12px;
}

.panel__section {
  padding: 14px;
  border: 1px solid var(--x-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.01);
}

.panel__title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 800;
}

.panel__hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--x-text-dim);
}

.rank {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.rank__button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 6px 6px 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--x-text);
  text-align: left;
}

.rank__button:hover {
  background: var(--x-hover);
}

.rank__no {
  flex: none;
  width: 16px;
  font-size: 12px;
  font-weight: 800;
  color: var(--x-text-dim);
  text-align: left;
}

.rank__item:first-child .rank__no {
  color: var(--x-blue);
}

.rank__avatar {
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--x-bg-input);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--x-text-dim);
}

.rank__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.rank__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.rank__name {
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank__text {
  font-size: 11.5px;
  color: var(--x-text-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank__score {
  flex: none;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(29, 155, 240, 0.15);
  color: var(--x-blue);
  font-size: 12px;
  font-weight: 800;
  line-height: 22px;
  text-align: center;
}
</style>
