<template>
  <div class="app">
    <TopBar
      :folder-name="folderName"
      :connected="Boolean(root)"
      :post-count="posts.length"
      @connect="connectFolder"
      @paste="showPaste = true"
      @reload="refreshAll"
      @open-folder="showFolder = true"
      @settings="showSettings = true"
    />

    <div class="layout">
      <LeftSidebar
        class="layout__left"
        v-bind="leftSidebarProps"
        @sort-change="sortKey = $event"
        @focus-post="focusPost"
        @toggle-tag="toggleTagFilter"
        @clear-tags="activeTags = []"
        @add-tag="addTag"
        @rename-tag="renameTag"
        @delete-tag="deleteTag"
      />

      <main class="layout__feed">
        <div v-if="unsupported" class="banner banner--warn">
          <div>
            <p class="banner__title">当前浏览器不支持本地文件夹</p>
            <p class="banner__text">请使用 Chrome / Edge 89 及以上版本打开本页面。</p>
          </div>
        </div>

        <div v-if="needPermission" class="banner">
          <div>
            <p class="banner__title">已记住文件夹：{{ folderName }}</p>
            <p class="banner__text">浏览器需要你再次确认读写权限，点击右侧按钮即可继续读取本地数据。</p>
          </div>
          <button class="btn btn--primary btn--small" type="button" @click="restorePermission">重新授权</button>
        </div>

        <div v-if="errorMessage" class="banner banner--error">
          <div>
            <p class="banner__title">读取失败</p>
            <p class="banner__text">{{ errorMessage }}</p>
          </div>
          <button class="btn btn--outline btn--small" type="button" @click="refreshAll">重试</button>
        </div>

        <div v-if="!root && !needPermission && !unsupported" class="empty">
          <p class="empty__title">指定本地文件夹，开始使用</p>
          <ol class="empty__steps">
            <li>选择一个文件夹，用来保存你的内容到本地。</li>
            <li>点击「归档」，添加你想保存的推文。</li>
          </ol>
          <button class="btn btn--primary" type="button" @click="connectFolder">指定文件夹</button>
        </div>

        <div v-else-if="root && loading" class="feed__state">正在读取本地数据</div>

        <div v-else-if="root && !posts.length" class="feed__state">
          还没有推文，从右上角「归档」添加第一条。
        </div>

        <div v-else-if="root && !visiblePosts.length" class="feed__state">
          没有符合当前标签筛选的推文。
        </div>

        <PostCard
          v-for="post in visiblePosts"
          :key="post.id"
          :post="post"
          :tags="postTags[post.id] || []"
          :all-tags="tags"
          @preview="openPreview"
          @interest="bumpInterest"
          @save-tags="onSavePostTags"
          @delete="onDeletePost"
        />
      </main>

      <RightSidebar class="layout__right" v-bind="rightSidebarProps" @select="focusPost" />
    </div>

    <!-- 移动端抽屉：左栏 / 右栏内容 -->
    <Transition name="drawer">
      <div v-if="mobilePanel" class="drawer" @click.self="closeMobile">
        <aside class="drawer__panel" :class="`drawer__panel--${mobilePanel}`">
          <div class="drawer__head">
            <span class="drawer__title">{{ mobilePanel === 'left' ? '标签与时间轴' : '偏好' }}</span>
            <button class="icon-btn" type="button" title="关闭" @click="closeMobile">✕</button>
          </div>
          <div class="drawer__body">
            <LeftSidebar
              v-if="mobilePanel === 'left'"
              v-bind="leftSidebarProps"
              @sort-change="sortKey = $event"
              @focus-post="onDrawerFocusPost"
              @toggle-tag="toggleTagFilter"
              @clear-tags="activeTags = []"
              @add-tag="addTag"
              @rename-tag="renameTag"
              @delete-tag="deleteTag"
            />
            <RightSidebar v-else v-bind="rightSidebarProps" @select="onDrawerFocusPost" />
          </div>
        </aside>
      </div>
    </Transition>

    <!-- 移动端底部导航 -->
    <nav class="mobile-nav">
      <button
        class="mobile-nav__btn"
        :class="{ 'mobile-nav__btn--active': mobilePanel === 'left' }"
        type="button"
        @click="openMobile('left')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="8" y1="3" x2="8" y2="7" />
          <line x1="16" y1="3" x2="16" y2="7" />
        </svg>
        <span>时间轴</span>
      </button>
      <button class="mobile-nav__btn" type="button" @click="scrollFeedTop">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 11l9-8 9 8" />
          <path d="M5 10v10h14V10" />
        </svg>
        <span>推文</span>
      </button>
      <button
        class="mobile-nav__btn"
        :class="{ 'mobile-nav__btn--active': mobilePanel === 'right' }"
        type="button"
        @click="openMobile('right')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 20.5s-7.2-4.7-9.2-9A5 5 0 0 1 12 6.4a5 5 0 0 1 9.2 5.1c-2 4.3-9.2 9-9.2 9z" />
        </svg>
        <span>偏好</span>
      </button>
    </nav>

    <Transition name="dialog">
      <PasteDialog
        v-if="showPaste"
        :existing-tags="tags"
        @close="showPaste = false"
        @save="onSavePosts"
      />
    </Transition>
    <Transition name="dialog">
      <SettingsDialog
        v-if="showSettings"
        :folder-name="folderName"
        :connected="Boolean(root)"
        @close="showSettings = false"
        @choose="chooseFolder"
      />
    </Transition>
    <Transition name="dialog">
      <FolderDialog
        v-if="showFolder && root"
        :root="root"
        :folder-name="folderName"
        @close="showFolder = false"
      />
    </Transition>
    <Transition name="lightbox">
      <ImageLightbox v-if="previewSrc" :src="previewSrc" @close="previewSrc = ''" />
    </Transition>

    <BgmPlayer v-if="root" :root="root" @notify="onNotify" />
    <ConfirmDialog />

    <div v-if="progress.active" class="progress-card">
      <div class="progress-card__head">
        <span class="progress-card__title">{{ progress.title }}</span>
        <span class="progress-card__percent">{{ progressPercent }}%</span>
      </div>
      <div class="progress-card__bar"><span :style="{ width: progressPercent + '%' }"></span></div>
      <p class="progress-card__hint">
        {{ progress.message }}
        <span v-if="progress.total">（{{ Math.min(progress.done, progress.total) }}/{{ progress.total }}）</span>
      </p>
    </div>

    <div class="toasts">
      <div v-for="item in toasts" :key="item.id" class="toast" :class="`toast--${item.type}`">
        {{ item.message }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import TopBar from './components/TopBar.vue'
import LeftSidebar from './components/LeftSidebar.vue'
import RightSidebar from './components/RightSidebar.vue'
import PostCard from './components/PostCard.vue'
import PasteDialog from './components/PasteDialog.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import FolderDialog from './components/FolderDialog.vue'
import ImageLightbox from './components/ImageLightbox.vue'
import BgmPlayer from './components/BgmPlayer.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import { confirmDialog } from './lib/confirm'
import { idbGet, idbSet } from './lib/idb'
import { pickDirectory, safeName, verifyPermission, SUPPORTED } from './lib/fs-utils'
import { MEDIA_DIR, persistAssets, readLibrary, writeLibrary } from './lib/library'
import { resolvePostUnits } from './lib/media'
import { readPreferences, readTags, writePreferences, writeTags } from './lib/collections'
import { releasePostAssets, setAssetRoot } from './lib/assets'

const unsupported = !SUPPORTED
const HANDLE_KEY = 'rootDir'

const root = shallowRef(null)
const folderName = ref('')
const pendingHandle = shallowRef(null)
const needPermission = ref(false)
const posts = ref([])
const tags = ref([])
const postTags = ref({})
const scores = ref({})
const activeTags = ref([])
const sortKey = ref('added')

const loading = ref(false)
const errorMessage = ref('')
const showPaste = ref(false)
const showSettings = ref(false)
const showFolder = ref(false)
const previewSrc = ref('')

const toasts = ref([])
const progress = reactive({ active: false, title: '', message: '', done: 0, total: 0, partial: 0 })

const progressPercent = computed(() => {
  if (!progress.total) return progress.active ? 0 : 100
  const value = (progress.done + progress.partial) / progress.total
  return Math.min(100, Math.round(value * 100))
})

const tagList = computed(() =>
  tags.value.map((name) => ({
    name,
    count: posts.value.filter((post) => (postTags.value[post.id] || []).includes(name)).length
  }))
)

const visiblePosts = computed(() => {
  const selected = activeTags.value
  const list = selected.length
    ? posts.value.filter((post) => selected.every((tag) => (postTags.value[post.id] || []).includes(tag)))
    : posts.value
  const key = sortKey.value === 'time' ? 'time' : 'addedAt'
  return [...list].sort((a, b) => {
    const av = new Date(a[key] || a.time || 0).getTime() || 0
    const bv = new Date(b[key] || b.time || 0).getTime() || 0
    return bv - av
  })
})

const ranking = computed(() =>
  posts.value
    .map((post) => ({ post, score: scores.value[post.id] || 0 }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
)

/** 时间轴：按当前排序字段（加入时间 / 发帖时间）分月；头像按作者去重 */
const timelineMonths = computed(() => {
  const key = sortKey.value === 'time' ? 'time' : 'addedAt'
  const groups = new Map()
  visiblePosts.value.forEach((post) => {
    const date = new Date(post[key] || post.time || 0)
    if (Number.isNaN(date.getTime())) return
    const id = `${date.getFullYear()}-${date.getMonth()}`
    let group = groups.get(id)
    if (!group) {
      group = {
        key: id,
        label: `${date.getFullYear()}年${date.getMonth() + 1}月`,
        count: 0,
        authorCount: 0,
        authorKeys: new Set(),
        posts: [],
        avatarPosts: []
      }
      groups.set(id, group)
    }
    group.count += 1
    group.posts.push(post)

    const authorKey = (post.author && (post.author.id || post.author.name)) || post.id
    if (!group.authorKeys.has(authorKey)) {
      group.authorKeys.add(authorKey)
      group.authorCount += 1
      group.avatarPosts.push(post)
    }
  })
  return Array.from(groups.values()).map((group) => ({
    key: group.key,
    label: group.label,
    count: group.count,
    authorCount: group.authorCount,
    posts: group.posts,
    avatarPosts: group.avatarPosts
  }))
})

/* ---------- 移动端抽屉 ---------- */
const mobilePanel = ref('')

const leftSidebarProps = computed(() => ({
  sortKey: sortKey.value,
  tags: tagList.value,
  activeTags: activeTags.value,
  postCount: posts.value.length,
  visibleCount: visiblePosts.value.length,
  months: timelineMonths.value
}))

const rightSidebarProps = computed(() => ({ items: ranking.value }))

function openMobile(panel) {
  mobilePanel.value = mobilePanel.value === panel ? '' : panel
}

function closeMobile() {
  mobilePanel.value = ''
}

function onDrawerFocusPost(postId) {
  mobilePanel.value = ''
  focusPost(postId)
}

function scrollFeedTop() {
  mobilePanel.value = ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(mobilePanel, (value) => {
  document.body.style.overflow = value ? 'hidden' : ''
})

function onWindowResize() {
  if (window.innerWidth > 880 && mobilePanel.value) closeMobile()
}

function toast(message, type = 'info') {
  const id = Date.now() + Math.random()
  toasts.value.push({ id, message, type })
  setTimeout(() => {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }, type === 'error' ? 6000 : 3500)
}

function onNotify(payload) {
  if (!payload || !payload.message) return
  toast(payload.message, payload.type || 'info')
}

function sameJson(a, b) {
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch (e) {
    return false
  }
}

/**
 * silent=true 时不显示 loading（用于失焦回焦的后台刷新），
 * 并且内容没变化就不替换响应式数据，避免整页重渲染、媒体状态被重置。
 */
async function loadAll({ silent = false } = {}) {
  if (!root.value) return
  if (!silent) loading.value = true
  errorMessage.value = ''
  try {
    const [library, tagData, prefData] = await Promise.all([
      readLibrary(root.value),
      readTags(root.value),
      readPreferences(root.value)
    ])
    if (!sameJson(library.posts, posts.value)) posts.value = library.posts
    if (!sameJson(tagData.tags, tags.value)) tags.value = tagData.tags
    if (!sameJson(tagData.posts, postTags.value)) postTags.value = tagData.posts
    if (!sameJson(prefData.scores, scores.value)) scores.value = prefData.scores
    const keptTags = activeTags.value.filter((tag) => tagData.tags.includes(tag))
    if (keptTags.length !== activeTags.value.length) activeTags.value = keptTags
  } catch (e) {
    errorMessage.value = e.message || String(e)
  } finally {
    if (!silent) loading.value = false
  }
}

function refreshAll() {
  return loadAll({ silent: true })
}

async function attachRoot(handle) {
  root.value = handle
  folderName.value = handle.name || ''
  pendingHandle.value = null
  needPermission.value = false
  setAssetRoot(handle)
  await loadAll()
}

async function connectFolder() {
  try {
    const handle = await pickDirectory()
    const granted = await verifyPermission(handle, { request: true })
    if (!granted) throw new Error('未获得文件夹读写权限')
    await idbSet(HANDLE_KEY, handle)
    await attachRoot(handle)
    toast(`已连接文件夹：${handle.name}`)
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) return
    toast(e.message || '连接文件夹失败', 'error')
  }
}

async function chooseFolder() {
  showSettings.value = false
  await connectFolder()
}

async function restorePermission() {
  try {
    if (!pendingHandle.value) return
    const granted = await verifyPermission(pendingHandle.value, { request: true })
    if (!granted) {
      toast('仍未获得权限', 'error')
      return
    }
    await attachRoot(pendingHandle.value)
    toast('文件夹已重新连接')
  } catch (e) {
    toast(e.message || '恢复授权失败', 'error')
  }
}

function trackAsset(label, part = 1) {
  progress.message = label
  if (part >= 1) {
    progress.done += 1
    progress.partial = 0
  } else {
    progress.partial = part
  }
}

async function persistTags() {
  try {
    await writeTags(root.value, { tags: tags.value, posts: postTags.value })
  } catch (e) {
    toast(`标签写入失败：${e.message}`, 'error')
  }
}

async function onSavePosts({ posts: list, tags: selectedTags }) {
  if (!root.value) {
    toast('请先连接文件夹', 'error')
    return
  }
  const existing = new Set(posts.value.map((post) => String(post.id)))
  const fresh = list.filter((post) => !existing.has(String(post.id)))
  const skipped = list.length - fresh.length
  showPaste.value = false
  if (!fresh.length) {
    toast('这些推文已存在，已跳过')
    return
  }

  const warnings = []
  const saved = []
  const plans = []
  const addedAt = new Date().toISOString()

  Object.assign(progress, {
    active: true,
    title: `解析 0/${fresh.length} 条推文的媒体`,
    message: '准备中…',
    done: 0,
    total: 0,
    partial: 0
  })

  try {
    for (let i = 0; i < fresh.length; i += 1) {
      const post = fresh[i]
      post.addedAt = addedAt
      progress.title = `解析媒体 ${i + 1}/${fresh.length}`
      progress.message = post.url || post.id
      let units = []
      try {
        units = await resolvePostUnits(post.url || `https://x.com/i/status/${post.id}`)
        // 用解析结果回填 media（图片优先用 pbs 原图，视频用真实 CDN 地址）
        post.media = units.map((unit) => (unit.type === 'image' && unit.poster ? unit.poster : unit.url))
      } catch (e) {
        warnings.push(`推文 ${post.id} 媒体解析失败：${e.message}`)
      }
      plans.push({ post, units })
    }

    const totalAssets = plans.reduce((sum, plan) => {
      const avatar = plan.post.author && plan.post.author.avatar ? 1 : 0
      return sum + avatar + plan.units.length
    }, 0)
    progress.total = Math.max(totalAssets, 1)
    progress.done = 0
    progress.partial = 0

    for (let i = 0; i < plans.length; i += 1) {
      const { post, units } = plans[i]
      progress.title = `保存第 ${i + 1}/${plans.length} 条推文`
      try {
        const result = await persistAssets(root.value, post, units, trackAsset)
        post.local = result.local
        warnings.push(...result.warnings)
      } catch (e) {
        warnings.push(`推文 ${post.id} 资源保存失败：${e.message}`)
      }
      saved.push(post)
    }

    progress.message = '写入 posts.json…'
    const merged = [...saved, ...posts.value]
    await writeLibrary(root.value, merged)
    posts.value = merged

    if (selectedTags.length) {
      const nextTags = [...tags.value]
      selectedTags.forEach((tag) => {
        if (!nextTags.includes(tag)) nextTags.push(tag)
      })
      const map = { ...postTags.value }
      saved.forEach((post) => {
        map[post.id] = [...new Set([...(map[post.id] || []), ...selectedTags])]
      })
      tags.value = nextTags
      postTags.value = map
      await persistTags()
    }

    progress.done = progress.total
    progress.partial = 0
    toast(`已保存 ${saved.length} 条推文${skipped ? `，跳过 ${skipped} 条重复` : ''}`)
    if (warnings.length) toast(`${warnings.length} 个资源未保存：${warnings[0]}`, 'warn')
  } catch (e) {
    toast(`写入失败：${e.message || e}`, 'error')
  } finally {
    progress.active = false
  }
}

async function addTag(name) {
  const value = String(name || '').replace(/^#/, '').trim()
  if (!value) return
  if (tags.value.includes(value)) {
    toast('标签已存在', 'warn')
    return
  }
  tags.value = [...tags.value, value]
  await persistTags()
}

async function renameTag({ from, to }) {
  const value = String(to || '').replace(/^#/, '').trim()
  if (!value || value === from) return
  if (tags.value.includes(value)) {
    toast('标签已存在', 'warn')
    return
  }
  tags.value = tags.value.map((tag) => (tag === from ? value : tag))
  const map = {}
  Object.entries(postTags.value).forEach(([postId, list]) => {
    map[postId] = list.map((tag) => (tag === from ? value : tag))
  })
  postTags.value = map
  activeTags.value = activeTags.value.map((tag) => (tag === from ? value : tag))
  await persistTags()
}

async function deleteTag(name) {
  tags.value = tags.value.filter((tag) => tag !== name)
  const map = {}
  Object.entries(postTags.value).forEach(([postId, list]) => {
    const rest = list.filter((tag) => tag !== name)
    if (rest.length) map[postId] = rest
  })
  postTags.value = map
  activeTags.value = activeTags.value.filter((tag) => tag !== name)
  await persistTags()
}

/** 单条推文的标签编辑：新标签会自动补进全局标签列表 */
async function onSavePostTags({ postId, tags: names }) {
  if (!root.value) return
  const clean = [
    ...new Set(
      (names || [])
        .map((name) => String(name).replace(/^#/, '').trim())
        .filter(Boolean)
    )
  ]

  const nextTags = [...tags.value]
  clean.forEach((name) => {
    if (!nextTags.includes(name)) nextTags.push(name)
  })

  const map = { ...postTags.value }
  if (clean.length) map[postId] = clean
  else delete map[postId]

  tags.value = nextTags
  postTags.value = map
  await persistTags()
}

/** 删除推文：帖子、本地媒体目录、标签记录、喜好点一起清掉 */
async function onDeletePost(postId) {
  if (!root.value) return
  const post = posts.value.find((item) => String(item.id) === String(postId))
  if (!post) return

  const author = (post.author && post.author.name) || ''
  const text = String(post.text || '').replace(/\s+/g, ' ').trim()
  const brief = text.length > 40 ? `${text.slice(0, 40)}…` : text
  const ok = await confirmDialog({
    title: '是否删除推文',
    message:
      `${author}${brief ? `：${brief}` : ''}\n\n` +
      `会同时删除本地文件`,
    confirmText: '删除'
  })
  if (!ok) return

  try {
    try {
      const mediaRoot = await root.value.getDirectoryHandle(MEDIA_DIR)
      await mediaRoot.removeEntry(safeName(post.id), { recursive: true })
    } catch (e) {
      /* 目录不存在时忽略 */
    }

    const nextPosts = posts.value.filter((item) => String(item.id) !== String(postId))
    await writeLibrary(root.value, nextPosts)
    posts.value = nextPosts

    const map = { ...postTags.value }
    if (map[post.id]) {
      delete map[post.id]
      postTags.value = map
      await persistTags()
    }

    if (scores.value[post.id]) {
      const nextScores = { ...scores.value }
      delete nextScores[post.id]
      scores.value = nextScores
      await writePreferences(root.value, nextScores)
    }

    // 等卡片卸载后再释放 blob URL，避免图片闪断
    await nextTick()
    releasePostAssets(post.id)
    toast('已删除推文及本地资源')
  } catch (e) {
    toast(`删除失败：${e.message}`, 'error')
  }
}

function toggleTagFilter(name) {
  activeTags.value = activeTags.value.includes(name)
    ? activeTags.value.filter((tag) => tag !== name)
    : [...activeTags.value, name]
}

const recentlyBumped = new Map()

async function bumpInterest(postId) {
  if (!root.value) return
  const now = Date.now()
  if (now - (recentlyBumped.get(postId) || 0) < 1500) return
  recentlyBumped.set(postId, now)
  scores.value = { ...scores.value, [postId]: (scores.value[postId] || 0) + 1 }
  try {
    await writePreferences(root.value, scores.value)
  } catch (e) {
    toast(`喜好点写入失败：${e.message}`, 'error')
  }
}

function openPreview(payload) {
  if (payload && payload.src) previewSrc.value = payload.src
}

async function focusPost(postId) {
  if (activeTags.value.length) {
    activeTags.value = []
    await nextTick()
  }
  const el = document.getElementById('post-' + postId)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('post--flash')
  setTimeout(() => el.classList.remove('post--flash'), 1400)
}

let lastFocusAt = 0

function onWindowFocus() {
  const now = Date.now()
  if (now - lastFocusAt < 3000) return
  lastFocusAt = now
  if (!root.value || progress.active || showPaste.value || showSettings.value || showFolder.value) return
  loadAll({ silent: true })
}

onMounted(async () => {
  window.addEventListener('focus', onWindowFocus)
  window.addEventListener('resize', onWindowResize)
  if (unsupported) return
  let handle = null
  try {
    handle = await idbGet(HANDLE_KEY)
  } catch (e) {
    handle = null
  }
  if (!handle) return
  folderName.value = handle.name || ''
  pendingHandle.value = handle
  const granted = await verifyPermission(handle, { request: false })
  if (granted) await attachRoot(handle)
  else needPermission.value = true
})

onUnmounted(() => {
  window.removeEventListener('focus', onWindowFocus)
  window.removeEventListener('resize', onWindowResize)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.app {
  min-height: 100vh;
  min-width: 1154px;
}

.layout {
  display: grid;
  /* 两侧栏可随视口收缩，保证三栏始终在同一行 */
  grid-template-columns: 258px 604px 292px;
  justify-content: center;
  align-items: start;
}

.layout__left,
.layout__right {
  position: sticky;
  top: 48px;
  max-height: calc(100vh - 160px);
  overflow-y: auto;
}

.layout__left::-webkit-scrollbar,
.layout__right::-webkit-scrollbar {
  width: 0;
}

.layout__feed {
  border-left: 1px solid var(--x-border);
  border-right: 1px solid var(--x-border);
  min-height: calc(100vh - 50px);
  padding-bottom: 50px;
}

.feed__state {
  padding: 32px 16px;
  text-align: center;
  font-size: 15px;
  color: var(--x-text-dim);
  border-bottom: 1px solid var(--x-border);
}

.empty {
  padding: 56px 24px 64px;
  text-align: center;
  border-bottom: 1px solid var(--x-border);
}

.empty__title {
  margin: 0 0 16px;
  font-size: 20px;
  font-weight: 800;
}

.empty__steps {
  max-width: 440px;
  margin: 0 auto 24px;
  padding-left: 20px;
  text-align: left;
  font-size: 14px;
  line-height: 1.9;
  color: var(--x-text-dim);
}

.banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--x-border);
  background: rgba(29, 155, 240, 0.08);
}

.banner--warn {
  background: rgba(255, 212, 0, 0.08);
}

.banner--error {
  background: rgba(244, 33, 46, 0.08);
}

.banner__title {
  margin: 0 0 2px;
  font-size: 14px;
  font-weight: 700;
}

.banner__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--x-text-dim);
}

.banner .btn {
  margin-left: auto;
  flex: none;
}

.progress-card {
  position: fixed;
  right: 20px;
  top: 60px;
  z-index: 70;
  width: 300px;
  padding: 14px 16px;
  border: 1px solid var(--x-border);
  border-radius: 16px;
  background: #0d0f12;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.6);
}

.progress-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.progress-card__title {
  font-size: 13.5px;
  font-weight: 700;
}

.progress-card__percent {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--x-blue);
}

.progress-card__bar {
  height: 4px;
  border-radius: 999px;
  background: var(--x-bg-input);
  overflow: hidden;
}

.progress-card__bar span {
  display: block;
  height: 100%;
  background: var(--x-blue);
  transition: width 0.2s ease;
}

.progress-card__hint {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--x-text-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toasts {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 110;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  pointer-events: none;
}

.toast {
  max-width: 480px;
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--x-blue);
  color: #fff;
  font-size: 13px;
  line-height: 1.5;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
}

.toast--error {
  background: var(--x-danger);
}

.toast--warn {
  background: var(--x-warn);
  color: #0f1419;
}

/* ---------- 移动端抽屉 ---------- */
.drawer {
  position: fixed;
  inset: 0;
  z-index: 75;
  display: flex;
  background: rgba(0, 0, 0, 0.55);
}

.drawer__panel {
  display: flex;
  flex-direction: column;
  width: min(86vw, 340px);
  height: 100%;
  background: var(--x-bg);
  border-right: 1px solid var(--x-border);
  box-shadow: 0 0 32px rgba(0, 0, 0, 0.65);
}

.drawer__panel--right {
  margin-left: auto;
  border-right: none;
  border-left: 1px solid var(--x-border);
}

.drawer__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 10px 16px;
  border-bottom: 1px solid var(--x-border);
}

.drawer__title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drawer__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-bottom: 24px;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-enter-active .drawer__panel,
.drawer-leave-active .drawer__panel {
  transition: transform 0.26s cubic-bezier(0.2, 0.8, 0.3, 1);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .drawer__panel,
.drawer-leave-to .drawer__panel {
  transform: translateX(-100%);
}

.drawer-enter-from .drawer__panel--right,
.drawer-leave-to .drawer__panel--right {
  transform: translateX(100%);
}

/* ---------- 移动端底部导航 ---------- */
.mobile-nav {
  display: none;
}

@media (max-width: 880px) {
  .app {
    min-width: auto;
  }
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }

  /* 移动端不再内联展示两侧栏，改为底部导航 + 抽屉 */
  .layout__left,
  .layout__right {
    display: none;
  }

  .layout__feed {
    border-left: none;
    border-right: none;
    padding-bottom: calc(84px + env(safe-area-inset-bottom));
  }

  .mobile-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 50;
    display: flex;
    align-items: stretch;
    height: calc(54px + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    background: rgba(0, 0, 0, 0.86);
    backdrop-filter: blur(14px);
    border-top: 1px solid var(--x-border);
  }

  .mobile-nav__btn {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border: none;
    background: transparent;
    color: var(--x-text-dim);
    font-size: 10.5px;
    line-height: 1.2;
    transition: color 0.15s ease;
  }

  .mobile-nav__btn:active {
    background: var(--x-hover);
  }

  .mobile-nav__btn--active {
    color: var(--x-blue);
  }

  .mobile-nav__btn svg {
    width: 20px;
    height: 20px;
  }

  .toasts {
    bottom: calc(70px + env(safe-area-inset-bottom));
  }

  .toast {
    max-width: calc(100vw - 32px);
  }

  .banner {
    flex-direction: column;
    align-items: flex-start;
  }

  .banner .btn {
    margin-left: 0;
  }
}
</style>
