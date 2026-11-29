<template>
  <div class="overlay" @click.self="close">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="dialog__head">
        <h2 class="dialog__title">归档</h2>
        <button class="icon-btn" type="button" title="关闭" @click="close">✕</button>
      </div>

      <div class="dialog__body">
        <label class="field-label" for="paste-input">推文</label>
        <textarea
          id="paste-input"
          ref="inputRef"
          v-model="text"
          class="textarea mono"
          rows="10"
          spellcheck="false"
          placeholder="拷贝使用游览器插件 X - tweetdata&save 复制的推文结构"
        ></textarea>

        <div class="field">
          <label class="field-label" for="tag-input">标签（可选）</label>
          <input
            id="tag-input"
            v-model="tagInput"
            class="input"
            type="text"
            placeholder="新建标签，用空格或逗号分隔"
          />
          <div v-if="existingTags.length" class="tag-picker">
            <button
              v-for="tag in existingTags"
              :key="tag"
              class="tag-chip"
              :class="{ 'tag-chip--active': isSelected(tag) }"
              type="button"
              @click="toggleTag(tag)"
            >
              #{{ tag }}
            </button>
          </div>
        </div>

        <!-- <p class="field-hint">
          保存后头像与媒体将下载到「文件夹/media/推文id/」下，推文列表写入「文件夹/posts.json」，
          标签写入「文件夹/tags.json」。
        </p> -->

        <p v-if="errorMessage" class="paste__error">{{ errorMessage }}</p>
        <p v-if="errors.length" class="paste__warn">
          {{ errors.length }} 条被忽略：{{ errors.slice(0, 3).join('；') }}
        </p>
      </div>

      <div class="dialog__foot">
        <button class="btn btn--outline btn--small" type="button" @click="close">取消</button>
        <button class="btn btn--primary btn--small" type="button" :disabled="!text.trim()" @click="submit">
          保存并下载资源
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { parsePastedPosts } from '../lib/parse'

defineProps({
  existingTags: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'save'])

const text = ref('')
const tagInput = ref('')
const selectedTags = ref([])
const errorMessage = ref('')
const errors = ref([])
const inputRef = ref(null)

const inputTags = computed(() =>
  tagInput.value
    .split(/[\s,，、]+/)
    .map((tag) => tag.replace(/^#/, '').trim())
    .filter(Boolean)
)

onMounted(async () => {
  await nextTick()
  if (inputRef.value) inputRef.value.focus()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})

function onKeydown(event) {
  if (event.key === 'Escape') close()
}

function close() {
  emit('close')
}

function isSelected(tag) {
  return selectedTags.value.includes(tag)
}

function toggleTag(tag) {
  selectedTags.value = isSelected(tag)
    ? selectedTags.value.filter((item) => item !== tag)
    : [...selectedTags.value, tag]
}

function submit() {
  errorMessage.value = ''
  errors.value = []
  try {
    const result = parsePastedPosts(text.value)
    errors.value = result.errors
    const tags = [...new Set([...selectedTags.value, ...inputTags.value])]
    emit('save', { posts: result.posts, tags })
  } catch (e) {
    errorMessage.value = e.message || String(e)
  }
}
</script>

<style scoped>
.paste__error {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--x-danger);
}

.paste__warn {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--x-warn);
}

.field {
  margin-top: 16px;
}

.textarea.mono {
  font-size: 12.5px;
  min-height: 180px;
  resize: none;
}

.tag-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.tag-chip {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--x-border);
  border-radius: 999px;
  background: transparent;
  color: var(--x-text-dim);
  font-size: 12px;
}

.tag-chip:hover {
  background: var(--x-hover);
  color: var(--x-blue);
}

.tag-chip--active {
  border-color: var(--x-blue);
  color: var(--x-blue);
  background: rgba(29, 155, 240, 0.1);
}
</style>
