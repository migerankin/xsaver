<template>
  <aside class="panel">
    <section class="panel__section">
      <h2 class="panel__title">
        标签
        <span class="panel__count">{{ tags.length }}</span>
      </h2>

      <ul class="tag-list">
        <li v-for="tag in tags" :key="tag.name" class="tag-item">
          <template v-if="editing === tag.name">
            <input
              ref="editInput"
              v-model="draft"
              class="tag-item__input"
              type="text"
              @keydown.enter.prevent="commit(tag.name)"
              @keydown.esc.prevent="cancel"
              @blur="commit(tag.name)"
            />
          </template>
          <template v-else>
            <button
              class="tag-item__main"
              :class="{ 'tag-item__main--active': activeTags.includes(tag.name) }"
              type="button"
              @click="$emit('toggle-tag', tag.name)"
            >
              <span class="tag-item__name">#{{ tag.name }}</span>
              <span class="tag-item__count">{{ tag.count }}</span>
            </button>
            <span class="tag-item__actions">
              <button type="button" title="重命名" @click.stop="startEdit(tag.name)">✎</button>
              <button type="button" title="删除" @click.stop="askDelete(tag.name)">✕</button>
            </span>
          </template>
        </li>
      </ul>

      <p v-if="!tags.length" class="panel__hint">还没有标签，先添加一个。</p>

      <form class="tag-add" @submit.prevent="submitNew">
        <input v-model="newTag" class="tag-add__input" type="text" placeholder="新建标签" />
        <button class="tag-add__btn" type="submit" :disabled="!newTag.trim()">添加</button>
      </form>

      <button v-if="activeTags.length" class="panel__clear" type="button" @click="$emit('clear-tags')">
        清除标签筛选
      </button>
    </section>

    <section class="panel__section">
      <h2 class="panel__title">时间轴</h2>
      <div class="seg">
        <button
          class="seg__btn"
          :class="{ 'seg__btn--active': sortKey === 'added' }"
          type="button"
          @click="$emit('sort-change', 'added')"
        >
          归档时间
        </button>
        <button
          class="seg__btn"
          :class="{ 'seg__btn--active': sortKey === 'time' }"
          type="button"
          @click="$emit('sort-change', 'time')"
        >
          发帖时间
        </button>
      </div>
      <p class="panel__hint">共 {{ postCount }} 条，当前显示 {{ visibleCount }} 条</p>

      <ul v-if="months.length" class="timeline">
        <li v-for="group in months" :key="group.key" class="timeline__item">
          <button
            class="timeline__head"
            type="button"
            :title="`跳到 ${group.label} 的第一条`"
          >
            <span class="timeline__month" @click="$emit('focus-post', group.posts[0].id)">{{ group.label }}</span>

            <div class="timeline__avatars">
              <button
                v-for="post in group.avatarPosts.slice(0, MAX_AVATARS)"
                :key="post.id"
                class="timeline__avatar"
                type="button"
                :title="authorName(post)"
                @click="$emit('focus-post', post.id)"
              >
                <img v-if="avatars[post.id]" :src="avatars[post.id]" alt="" />
                <span v-else>{{ initial(post) }}</span>
              </button>
              <span v-if="group.authorCount > MAX_AVATARS" class="timeline__more">
                +{{ group.authorCount - MAX_AVATARS }}
              </span>
          </div>
          </button>
        </li>
      </ul>
      <p v-else class="panel__hint">暂无推文</p>
    </section>
  </aside>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { confirmDialog } from '../lib/confirm'
import { assetUrl } from '../lib/assets'

const props = defineProps({
  sortKey: { type: String, default: 'added' },
  tags: { type: Array, default: () => [] },
  activeTags: { type: Array, default: () => [] },
  postCount: { type: Number, default: 0 },
  visibleCount: { type: Number, default: 0 },
  months: { type: Array, default: () => [] }
})
const emit = defineEmits([
  'sort-change',
  'toggle-tag',
  'clear-tags',
  'add-tag',
  'rename-tag',
  'delete-tag',
  'focus-post'
])

const MAX_AVATARS = 4
const avatars = ref({})
let avatarSeq = 0

function authorName(post) {
  return (post.author && post.author.name) || '未知用户'
}

function initial(post) {
  return authorName(post).trim().charAt(0).toUpperCase() || 'X'
}

watch(
  () => props.months,
  async () => {
    const seq = (avatarSeq += 1)
    const entries = await Promise.all(
      props.months.flatMap((group) =>
        group.avatarPosts.slice(0, MAX_AVATARS).map(async (post) => {
          const local = post.local && post.local.avatar
          const url = local ? await assetUrl(post.id, local) : ''
          return [post.id, url || (post.author && post.author.avatar) || '']
        })
      )
    )
    if (seq !== avatarSeq) return
    avatars.value = Object.fromEntries(entries.filter(([, url]) => url))
  },
  { immediate: true }
)

const newTag = ref('')
const editing = ref('')
const draft = ref('')
const editInput = ref(null)

const normalizedNewTag = computed(() => newTag.value.replace(/^#/, '').trim())

function submitNew() {
  const value = normalizedNewTag.value
  if (!value) return
  emit('add-tag', value)
  newTag.value = ''
}

async function startEdit(name) {
  editing.value = name
  draft.value = name
  await nextTick()
  const input = Array.isArray(editInput.value) ? editInput.value[0] : editInput.value
  if (input) {
    input.focus()
    input.select()
  }
}

function cancel() {
  editing.value = ''
  draft.value = ''
}

function commit(name) {
  if (editing.value !== name) return
  const value = draft.value.replace(/^#/, '').trim()
  editing.value = ''
  draft.value = ''
  if (!value || value === name) return
  emit('rename-tag', { from: name, to: value })
}

async function askDelete(name) {
  const ok = await confirmDialog({
    title: '删除标签',
    message: `「${name}」会从所有推文上移除，并同时从左侧标签列表删除。`,
    confirmText: '删除'
  })
  if (ok) emit('delete-tag', name)
}
</script>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}

.panel__section {
  padding: 14px;
  border: 1px solid var(--x-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.01);
}

.panel__section + .panel__section {
  margin-top: 4px;
}

.panel__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 800;
}

.panel__count {
  font-size: 12px;
  font-weight: 500;
  color: var(--x-text-dim);
}

.panel__hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--x-text-dim);
}

.seg {
  display: flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--x-bg-input);
}

.seg__btn {
  flex: 1;
  height: 28px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12.5px;
  font-weight: 700;
}

.seg__btn--active {
  background: var(--x-text);
  color: #0f1419;
}

.tag-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tag-item {
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 8px;
}

.tag-item:hover {
  background: var(--x-hover);
}

.tag-item__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 7px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--x-text);
  font-size: 13.5px;
  text-align: left;
}

.tag-item__main--active {
  color: var(--x-blue);
  font-weight: 700;
}

.tag-item__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag-item__count {
  flex: none;
  font-size: 12px;
  color: var(--x-text-dim);
}

.tag-item__actions {
  display: none;
  gap: 2px;
  padding-right: 4px;
}

.tag-item:hover .tag-item__actions {
  display: inline-flex;
}

.tag-item__actions button {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12px;
  line-height: 1;
}

.tag-item__actions button:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--x-text);
}

.tag-item__input {
  flex: 1;
  min-width: 0;
  margin: 2px 4px;
  padding: 6px 8px;
  border: 1px solid var(--x-blue);
  border-radius: 8px;
  background: var(--x-bg);
  color: var(--x-text);
  font-size: 13px;
  outline: none;
}

.tag-add {
  display: flex;
  gap: 6px;
  margin-top: 12px;
}

.tag-add__input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: var(--x-bg);
  color: var(--x-text);
  font-size: 13px;
  outline: none;
}

.tag-add__input:focus {
  border-color: var(--x-blue);
}

.tag-add__btn {
  flex: none;
  height: 32px;
  padding: 0 14px;
  border: none;
  border-radius: 999px;
  background: var(--x-text);
  color: #0f1419;
  font-size: 12.5px;
  font-weight: 700;
}

.tag-add__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.panel__clear {
  width: 100%;
  margin-top: 10px;
  padding: 7px 0;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12.5px;
}

.panel__clear:hover {
  background: var(--x-hover);
  color: var(--x-text);
}

/* ---------- 时间轴（按月 + 头像） ---------- */
.timeline {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.timeline__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--x-text);
  font-size: 12.5px;
  font-weight: 700;
  text-align: left;
}

.timeline__month {
  transition: color 0.15s ease;
}

.timeline__month:hover {
  color: var(--x-blue);
  text-decoration: underline;
}

.timeline__count {
  flex: none;
  font-size: 11px;
  font-weight: 500;
  color: var(--x-text-dim);
}

.timeline__avatars {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
  z-index: 1;
  position: relative;
}

.timeline__avatars .timeline__avatar:nth-of-type(n + 2) {
  margin-left: -16px;
  position: relative;
  z-index: 0;
}

.timeline__avatar {
  border: 4px solid #000;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
  overflow: hidden;
  background: var(--x-bg-input);
  color: var(--x-text-dim);
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.timeline__avatar:hover {
  border-color:#1d9bf0;
}

.timeline__avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.timeline__more {
  margin-left: 2px;
  font-size: 10.5px;
  color: var(--x-text-dim);
}
</style>
