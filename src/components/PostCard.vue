<template>
  <article :id="'post-' + post.id" class="post">
    <a class="post__avatar" :href="profileHref" target="_blank" rel="noreferrer noopener">
      <img v-if="avatarSrc" :src="avatarSrc" alt="" @error="onAvatarError" />
      <span v-else class="post__avatar-fallback">{{ initial }}</span>
    </a>

    <div class="post__body">
      <div class="post__head">
        <span class="post__name">{{ authorName }}</span>
        <span v-if="handle" class="post__handle">@{{ handle }}</span>
        <span class="post__dot">·</span>
        <time class="post__time" :datetime="post.time" :title="fullTime">{{ timeText }}</time>
      </div>

      <div v-if="post.text" class="post__text">
        <template v-for="(token, index) in tokens" :key="index">
          <a
            v-if="token.href"
            class="post__textlink"
            :href="token.href"
            target="_blank"
            rel="noreferrer noopener"
            >{{ token.text }}</a
          >
          <template v-else>{{ token.text }}</template>
        </template>
      </div>

      <PostMedia v-if="hasMedia" :post="post" @preview="onPreview" @play="$emit('interest', post.id)" />

      <div class="post__footer">
        <div class="post__tags">
          <span v-for="tag in tags" :key="tag" class="post__tag">#{{ tag }}</span>
          <button
            class="post__tag-edit"
            type="button"
            :title="editingTags ? '收起标签编辑' : '编辑标签'"
            @click="editingTags = !editingTags"
          >
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
            </svg>
            <span>{{ tags.length ? '编辑标签' : '添加标签' }}</span>
          </button>
        </div>
        <div class="post__actions">
          <a class="post__origin" :href="post.url" target="_blank" rel="noreferrer noopener" title="在 X 查看原帖">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
          </a>
          <button class="post__delete" type="button" title="删除这条推文" @click="$emit('delete', post.id)">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="M6 6l1 14h10l1-14" />
              <line x1="10" y1="10" x2="10" y2="17" />
              <line x1="14" y1="10" x2="14" y2="17" />
            </svg>
          </button>
        </div>
      </div>

      <Transition name="tag-editor">
        <div v-if="editingTags" class="tag-editor">
          <div v-if="allTags.length" class="tag-editor__chips">
            <button
              v-for="tag in allTags"
              :key="tag"
              class="tag-editor__chip"
              :class="{ 'tag-editor__chip--active': tags.includes(tag) }"
              type="button"
              @click="toggleTag(tag)"
            >
              #{{ tag }}
            </button>
          </div>
          <div class="tag-editor__row">
            <input
              v-model="newTag"
              class="tag-editor__input"
              type="text"
              placeholder="新标签，回车添加"
              @keydown.enter.prevent="addNewTag"
              @keydown.esc.prevent="editingTags = false"
            />
            <button class="tag-editor__done" type="button" @click="editingTags = false">完成</button>
          </div>
        </div>
      </Transition>
    </div>
  </article>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import PostMedia from './PostMedia.vue'
import { assetUrl } from '../lib/assets'
import { formatFullTime, formatPostTime, tokenizeText } from '../lib/format'

const props = defineProps({
  post: { type: Object, required: true },
  tags: { type: Array, default: () => [] },
  allTags: { type: Array, default: () => [] }
})
const emit = defineEmits(['preview', 'interest', 'save-tags', 'delete'])

const editingTags = ref(false)
const newTag = ref('')

function onPreview(payload) {
  emit('preview', payload)
  emit('interest', props.post.id)
}

function saveTags(list) {
  emit('save-tags', { postId: props.post.id, tags: list })
}

function toggleTag(name) {
  saveTags(
    props.tags.includes(name) ? props.tags.filter((tag) => tag !== name) : [...props.tags, name]
  )
}

function addNewTag() {
  const value = newTag.value.replace(/^#/, '').trim()
  if (!value) return
  if (!props.tags.includes(value)) saveTags([...props.tags, value])
  newTag.value = ''
}

const avatarSrc = ref('')

watch(
  () => [props.post.id, props.post.local],
  async () => {
    const local = props.post.local
    if (local && local.avatar) {
      const url = await assetUrl(props.post.id, local.avatar)
      if (url) {
        avatarSrc.value = url
        return
      }
    }
    avatarSrc.value = (props.post.author && props.post.author.avatar) || ''
  },
  { immediate: true, deep: true }
)

function onAvatarError() {
  avatarSrc.value = ''
}

const authorName = computed(() => (props.post.author && props.post.author.name) || '未知用户')
const handle = computed(() => {
  const value = (props.post.author && props.post.author.handle) || ''
  return String(value).replace(/^@/, '')
})
const initial = computed(() => authorName.value.trim().charAt(0).toUpperCase() || 'X')
const timeText = computed(() => formatPostTime(props.post.time))
const fullTime = computed(() => formatFullTime(props.post.time))
const tokens = computed(() => tokenizeText(props.post.text))
const hasMedia = computed(() => {
  const local = props.post.local && Array.isArray(props.post.local.media) ? props.post.local.media : []
  const remote = Array.isArray(props.post.media) ? props.post.media : []
  return local.length > 0 || remote.length > 0
})
const profileHref = computed(() =>
  handle.value ? `https://x.com/${handle.value}` : props.post.url || '#'
)
</script>

<style scoped>
.post {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--x-border);
  cursor: default;
  transition: background 0.15s ease;
}

.post:hover {
  background: var(--x-hover);
}

.post__avatar {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  background: #16181c;
  display: block;
}

.post__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.post__avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 17px;
  font-weight: 700;
  color: var(--x-text-dim);
}

.post__body {
  flex: 1;
  min-width: 0;
}

.post__head {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
  line-height: 20px;
  min-width: 0;
}

.post__name {
  font-weight: 700;
  color: var(--x-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 60%;
}

.post__name:hover {
  text-decoration: underline;
}

.post__handle {
  color: var(--x-text-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 35%;
}

.post__dot {
  color: var(--x-text-dim);
}

.post__time {
  color: var(--x-text-dim);
  white-space: nowrap;
}

.post__time:hover {
  text-decoration: underline;
}

.post__actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.post__origin {
  display: inline-flex;
  align-items: center;
  color: var(--x-text-dim);
  opacity: 0;
  transition: opacity 0.15s ease, color 0.15s ease;
}

.post:hover .post__origin,
.post:hover .post__delete {
  opacity: 1;
}

.post__origin:hover {
  color: var(--x-blue);
}

.post__delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  opacity: 0;
  cursor: pointer;
  transition: opacity 0.15s ease, color 0.15s ease, background 0.15s ease;
}

.post__delete:hover {
  color: var(--x-danger);
}

.post__text {
  margin-top: 2px;
  font-size: 15px;
  line-height: 20px;
  color: var(--x-text);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.post__textlink {
  color: var(--x-blue);
}

.post__textlink:hover {
  text-decoration: underline;
}

.post__footer{
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-top: 8px;
}

.post__tags {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.post__tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--x-bg-input);
  color: var(--x-text-dim);
  font-size: 12px;
  line-height: 18px;
}

.post__tag-edit {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  border: 1px dashed var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12px;
  line-height: 18px;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.post__tag-edit:hover {
  color: var(--x-blue);
  border-color: var(--x-blue);
}

.tag-editor {
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--x-border);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.02);
}

.tag-editor__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.tag-editor__chip {
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12px;
  transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.tag-editor__chip:hover {
  background: var(--x-hover);
  color: var(--x-text);
}

.tag-editor__chip--active {
  border-color: var(--x-blue);
  color: var(--x-blue);
  background: rgba(29, 155, 240, 0.12);
}

.tag-editor__row {
  display: flex;
  gap: 8px;
}

.tag-editor__input {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--x-border);
  border-radius: 8px;
  background: var(--x-bg);
  color: var(--x-text);
  font-size: 12.5px;
  outline: none;
}

.tag-editor__input:focus {
  border-color: var(--x-blue);
}

.tag-editor__done {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border: none;
  border-radius: 999px;
  background: var(--x-text);
  color: #0f1419;
  font-size: 12px;
  font-weight: 700;
}

.tag-editor__done:hover {
  background: #d7dbdc;
}

.tag-editor-enter-active,
.tag-editor-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.tag-editor-enter-from,
.tag-editor-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
