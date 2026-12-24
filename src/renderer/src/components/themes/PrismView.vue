<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import Icon from '../base/Icon.vue'
import WindowControls from '../base/WindowControls.vue'
import StudioPalette from '../studio/StudioPalette.vue'
import PrismBg from './PrismBg.vue'
import {
  state,
  filteredAccounts,
  stats,
  audit,
  AUDIT,
  categoryById,
  selectAccount,
  setFilter
} from '../../composables/store'
import {
  modals,
  addAccount,
  editAccount,
  askRemove,
  toggleFavorite,
  openSync,
  openBackup,
  openSettings,
  lockNow,
  handleGlobalKey,
  isEditable,
  anyModal
} from '../../composables/modals'
import { useDecryptedText } from '../../composables/decryptText'
import { ui, cyclePrismBg, PRISM_BG_LABELS, CARD_SKIN_LABELS, type CardSkin } from '../../composables/ui'
import {
  resolveWallpaperScene,
  hasCustomWallpaper,
  setCustomWallpaper,
  clearCustomWallpaper,
  hasCustomCardArt,
  setCustomCardArt,
  clearCustomCardArt,
  getAccountCardSkin,
  setAccountCardSkin
} from '../../composables/wallpaper'
import { clipboardBar, copySecret, copyPlain } from '../../composables/clipboard'
import { relativeTime } from '../../composables/time'
import { toastSuccess, toastInfo } from '../../composables/toast'
import type { Account } from '../../../../shared/types'

const sortedCategories = computed(() => [...state.categories].sort((a, b) => a.order - b.order))
const activeIdx = ref(0)
const flipped = ref(false)
const revealed = ref(false)
const copiedKey = ref('')
const tilt = ref({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })
const bgPos = ref({ x: 50, y: 40 })

function onRootMove(e: MouseEvent): void {
  const el = e.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  bgPos.value = {
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100
  }
}

function nextBg(): void {
  const next = cyclePrismBg()
  toastSuccess(`背景：${PRISM_BG_LABELS[next]}`)
}

let revealTimer: number | null = null
let copyTimer: number | null = null
let lastWheelAt = 0

const { display: decryptedPw, reveal: runDecrypt, reset: resetDecrypt } = useDecryptedText()

const list = computed(() => filteredAccounts.value)
const current = computed<Account | null>(() => list.value[activeIdx.value] ?? null)
const currentScene = computed(() => resolveWallpaperScene(current.value))
const wpInput = ref<HTMLInputElement | null>(null)
const cardArtInput = ref<HTMLInputElement | null>(null)

const SKIN_SWATCHES: CardSkin[] = ['titanium', 'obsidian-gold', 'frosted-glass', 'carbon', 'pearl']

function sceneOf(a: Account) {
  return resolveWallpaperScene(a)
}

function skinOf(a: Account): CardSkin {
  return getAccountCardSkin(a.id) ?? ui.cardSkin
}

function pickSkin(a: Account, skin: CardSkin): void {
  setAccountCardSkin(a.id, skin)
  toastSuccess(`卡面材质：${CARD_SKIN_LABELS[skin]}`)
}

function resetSkin(a: Account): void {
  setAccountCardSkin(a.id, null)
  toastSuccess('已恢复全局卡面材质')
}

function pickCardArt(): void {
  cardArtInput.value?.click()
}

async function onCardArtFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !current.value) return
  try {
    await setCustomCardArt(current.value.id, file)
    toastSuccess('已为当前账号更换卡面立绘')
  } catch {
    toastInfo('图片读取失败，请换一张')
  }
}

function resetCardArt(a: Account): void {
  clearCustomCardArt(a.id)
  toastSuccess('已恢复智能匹配卡面立绘')
}

function pickWallpaper(): void {
  wpInput.value?.click()
}

async function onWallpaperFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !current.value) return
  try {
    await setCustomWallpaper(current.value.id, file)
    toastSuccess('已为当前账号更换壁纸')
  } catch {
    toastInfo('图片读取失败，请换一张')
  }
}

function resetWallpaper(a: Account): void {
  clearCustomWallpaper(a.id)
  toastSuccess('已恢复智能匹配壁纸')
}

const dupIds = computed(() => new Set(audit.value.duplicate.ids))
const weakIds = computed(() => new Set(audit.value.weak.ids))
const staleIds = computed(() => new Set(audit.value.stale.ids))

const healthScore = computed(() => {
  const total = state.accounts.length
  if (total === 0) return 100
  const dup = audit.value.duplicate.count / total
  const weak = audit.value.weak.count / total
  const stale = audit.value.stale.count / total
  return Math.max(0, Math.round(100 - dup * 45 - weak * 40 - stale * 15))
})

/* ---------- 密码强度 ---------- */
const strength = ref(0)
let strengthSeq = 0
const STRENGTH_COLOR = ['', 'var(--danger)', 'var(--warning)', 'var(--info)', 'var(--success)']

watch(
  () => [current.value?.id, current.value?.password] as const,
  async ([, pw]) => {
    const seq = ++strengthSeq
    if (!pw) {
      strength.value = 0
      return
    }
    const s = await window.api.passwordStrength(pw).catch(() => 0)
    if (seq === strengthSeq) strength.value = Math.max(1, Math.min(4, s))
  },
  { immediate: true }
)

function hideSecret(): void {
  if (revealTimer !== null) {
    clearTimeout(revealTimer)
    revealTimer = null
  }
  revealed.value = false
  resetDecrypt()
}

watch(list, (arr) => {
  if (activeIdx.value >= arr.length) activeIdx.value = Math.max(0, arr.length - 1)
  flipped.value = false
  hideSecret()
})

watch(current, (a) => {
  if (a) selectAccount(a.id)
  flipped.value = false
  hideSecret()
  copiedKey.value = ''
})

function catOf(id: string): { name: string; color: string } {
  const c = categoryById(id)
  return { name: c?.name ?? '其他', color: c?.color ?? 'var(--copper)' }
}

function go(delta: number): void {
  if (!list.value.length) return
  activeIdx.value = (activeIdx.value + delta + list.value.length) % list.value.length
}

function onWheel(e: WheelEvent): void {
  if (Math.abs(e.deltaY) < 8 && Math.abs(e.deltaX) < 8) return
  const now = Date.now()
  if (now - lastWheelAt < 140) return
  lastWheelAt = now
  const dir = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  go(dir > 0 ? 1 : -1)
}

function pick(idx: number): void {
  if (idx === activeIdx.value) {
    flipped.value = !flipped.value
    return
  }
  activeIdx.value = idx
}

function onTilt(e: MouseEvent): void {
  if (flipped.value) return
  const el = e.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  const px = (e.clientX - rect.left) / rect.width
  const py = (e.clientY - rect.top) / rect.height
  tilt.value = {
    rx: (0.5 - py) * 16,
    ry: (px - 0.5) * 20,
    gx: px * 100,
    gy: py * 100,
    hovering: true
  }
}

function resetTilt(): void {
  tilt.value = { rx: 0, ry: 0, gx: 50, gy: 50, hovering: false }
}

function toggleReveal(a: Account): void {
  if (!a.password) return
  if (revealed.value) {
    hideSecret()
    return
  }
  revealed.value = true
  runDecrypt(a.password)
  revealTimer = window.setTimeout(hideSecret, 8000)
}

function flashCopied(key: string): void {
  copiedKey.value = key
  if (copyTimer !== null) clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => {
    copiedKey.value = ''
    copyTimer = null
  }, 1500)
}

async function copyPw(a: Account): Promise<void> {
  if (!a.password) {
    toastInfo('未填写密码')
    return
  }
  await copySecret(a.password, '密码')
  flashCopied(a.id + '-pw')
}

async function copyUser(a: Account): Promise<void> {
  const t = a.username || a.email
  if (!t) {
    toastInfo('无账号或邮箱')
    return
  }
  await copyPlain(t)
  toastSuccess('已复制账号')
  flashCopied(a.id + '-id')
}

async function copyAny(val: string, key: string): Promise<void> {
  if (!val) return
  await copyPlain(val)
  toastSuccess('已复制')
  flashCopied(key)
}

function openUrl(url: string): void {
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`
  window.open(withProto, '_blank')
}

function toggleAudit(id: string): void {
  setFilter(state.filter === id ? 'all' : id)
}

function cardStyle(idx: number) {
  const offset = idx - activeIdx.value
  const abs = Math.abs(offset)
  if (idx === activeIdx.value) {
    return {
      zIndex: 20,
      opacity: 1,
      transform: `translate(-50%, -50%) perspective(1100px) rotateX(${tilt.value.rx}deg) rotateY(${tilt.value.ry}deg)`
    }
  }
  const dir = offset > 0 ? 1 : -1
  return {
    zIndex: 15 - abs,
    opacity: abs > 2 ? 0 : Math.max(0.28, 1 - abs * 0.36),
    pointerEvents: abs > 2 ? ('none' as const) : ('auto' as const),
    transform: `translate(calc(-50% + ${offset * 265}px), -50%) perspective(1100px) translateZ(${-abs * 160}px) rotateY(${-dir * 34}deg) scale(${Math.max(0.74, 1 - abs * 0.12)})`
  }
}

function onKeydown(e: KeyboardEvent): void {
  if (!isEditable(e.target) && !anyModal.value) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
      return
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(1)
      return
    }
    if (e.key === ' ') {
      e.preventDefault()
      flipped.value = !flipped.value
      return
    }
    if (e.key === 'Enter' && current.value) {
      e.preventDefault()
      if (e.shiftKey) void copyUser(current.value)
      else void copyPw(current.value)
      return
    }
  }
  handleGlobalKey(e, {
    onSearch: () => {
      modals.palette = true
    },
    onEscape: () => {
      if (flipped.value) {
        flipped.value = false
        return true
      }
      return false
    }
  })
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  hideSecret()
  if (copyTimer !== null) clearTimeout(copyTimer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    class="prism"
    :class="{ 'with-bar': clipboardBar.visible }"
    :style="{ '--scene-a': currentScene.accent, '--scene-b': currentScene.accent2 }"
    @mousemove="onRootMove"
  >
    <PrismBg
      :mx="bgPos.x"
      :my="bgPos.y"
      :wallpaper="currentScene.url"
      :accent="currentScene.accent"
      :accent2="currentScene.accent2"
    />
    <input ref="wpInput" type="file" accept="image/*" class="sr-only" @change="onWallpaperFile" />
    <input ref="cardArtInput" type="file" accept="image/*" class="sr-only" @change="onCardArtFile" />

    <header class="topbar">
      <div class="brand">
        <Icon name="logo" :size="16" class="b-ic" />
        <span class="b-txt">PRISM // 3D VAULT</span>
      </div>

      <div class="top-tools">
        <button class="tpill primary" type="button" @click="addAccount">
          <Icon name="plus" :size="13" />
          新增通行证
        </button>
        <button class="tpill" type="button" @click="modals.palette = true">
          <Icon name="search" :size="13" />
          <span v-if="state.search" class="ellipsis" style="max-width: 110px">{{ state.search }}</span>
          <span v-else>Ctrl K</span>
        </button>
        <button class="ticon" type="button" title="切换背景氛围" @click="nextBg"><Icon name="sparkles" :size="15" /></button>
        <button class="ticon" type="button" title="同步" @click="openSync"><Icon name="sync" :size="15" /></button>
        <button class="ticon" type="button" title="备份" @click="openBackup"><Icon name="download" :size="15" /></button>
        <button class="ticon" type="button" title="设置" @click="openSettings"><Icon name="settings" :size="15" /></button>
        <button class="ticon" type="button" title="锁定" @click="lockNow"><Icon name="lock" :size="15" /></button>
        <WindowControls />
      </div>
    </header>

    <!-- 3D CoverFlow 空间舞台 -->
    <main class="stage" @wheel.passive="onWheel">
      <div v-if="!list.length" class="empty">
        <p>没有匹配的通行证</p>
        <button class="tpill primary" type="button" @click="state.search = ''; setFilter('all')">重置筛选</button>
      </div>

      <div v-else class="carousel">
        <div
          v-for="(a, idx) in list"
          :key="a.id"
          class="slot"
          :style="cardStyle(idx)"
          @mousemove="idx === activeIdx ? onTilt($event) : undefined"
          @mouseleave="idx === activeIdx ? resetTilt() : undefined"
          @click="pick(idx)"
        >
          <div
            v-if="idx === activeIdx"
            class="slot-shadow"
            :style="{
              transform: `translate3d(${-tilt.ry * 0.9}px, ${24 + tilt.rx * 0.9}px, -40px) scale(0.94)`
            }"
          />
          <div class="flipper" :class="{ flipped: idx === activeIdx && flipped }">
            <!-- 正面：Stripe Metal × Apple Titanium 3D 金属视差通行证 -->
            <div
              :class="['face', 'front', `skin-${skinOf(a)}`]"
              :style="{
                '--gx': `${idx === activeIdx ? tilt.gx : 50}%`,
                '--gy': `${idx === activeIdx ? tilt.gy : 50}%`,
                '--gxn': idx === activeIdx ? tilt.gx : 50,
                '--gyn': idx === activeIdx ? tilt.gy : 50,
                '--card-a': sceneOf(a).accent,
                '--card-b': sceneOf(a).accent2,
                '--holo-op': idx === activeIdx && tilt.hovering ? 0.95 : 0.55
              }"
            >
              <div class="card-surface" aria-hidden="true">
                <div class="metal-tint" />
                <div
                  v-if="sceneOf(a).cardArt"
                  class="card-art"
                  :style="{ backgroundImage: `url(${sceneOf(a).cardArt})` }"
                />
                <div v-if="sceneOf(a).cardArt" class="card-art-scrim" />
                <svg v-else class="card-emblem" viewBox="0 0 120 120" fill="none" stroke="currentColor">
                  <template v-if="sceneOf(a).emblem === 'star'">
                    <circle cx="60" cy="60" r="44" stroke-width="0.9" stroke-dasharray="3 4" />
                    <circle cx="60" cy="60" r="28" stroke-width="0.8" />
                    <path d="M60 10 L65 55 L110 60 L65 65 L60 110 L55 65 L10 60 L55 55 Z" stroke-width="1.1" />
                    <circle cx="60" cy="60" r="4" stroke-width="1" />
                  </template>
                  <template v-else-if="sceneOf(a).emblem === 'orbit'">
                    <circle cx="60" cy="60" r="42" stroke-width="0.9" />
                    <circle cx="60" cy="60" r="26" stroke-width="0.9" stroke-dasharray="4 4" />
                    <ellipse cx="60" cy="60" rx="48" ry="18" transform="rotate(-26 60 60)" stroke-width="1" />
                    <circle cx="96" cy="40" r="3.5" stroke-width="1.1" />
                    <circle cx="60" cy="60" r="5" stroke-width="1.1" />
                  </template>
                  <template v-else-if="sceneOf(a).emblem === 'frame'">
                    <rect x="18" y="30" width="84" height="60" rx="4" stroke-width="1" />
                    <rect x="28" y="38" width="64" height="44" rx="2" stroke-width="0.8" stroke-dasharray="3 3" />
                    <circle cx="60" cy="60" r="14" stroke-width="1" />
                    <polygon points="56,53 68,60 56,67" stroke-width="1" />
                  </template>
                  <template v-else-if="sceneOf(a).emblem === 'mail'">
                    <rect x="20" y="34" width="80" height="52" rx="6" stroke-width="1" />
                    <path d="M22 38 L60 64 L98 38" stroke-width="1" />
                    <circle cx="60" cy="60" r="42" stroke-width="0.7" stroke-dasharray="2 5" />
                  </template>
                  <template v-else>
                    <polygon points="60,16 98,38 98,82 60,104 22,82 22,38" stroke-width="1" />
                    <polygon points="60,32 84,46 84,74 60,88 36,74 36,46" stroke-width="0.8" />
                    <path d="M60 16 V104 M22 38 L98 82 M98 38 L22 82" stroke-width="0.7" opacity="0.7" />
                  </template>
                </svg>
                <div class="metal-sheen" />
                <div class="metal-glare" />
                <div class="metal-rim" />
              </div>

              <div class="f-head">
                <div class="f-head-l">
                  <span class="f-cat">
                    <i class="f-dot" :style="{ background: catOf(a.categoryId).color }" />
                    {{ catOf(a.categoryId).name }}
                  </span>
                  <span class="holo-chip" aria-hidden="true" />
                </div>

                <div class="f-badges">
                  <span v-if="dupIds.has(a.id)" class="rbadge warn">重复</span>
                  <span v-if="weakIds.has(a.id)" class="rbadge danger">弱</span>
                  <span v-else-if="staleIds.has(a.id)" class="rbadge warn">久未更</span>
                  <button class="f-star" :class="{ on: a.favorite }" type="button" @click.stop="toggleFavorite(a)">
                    <Icon :name="a.favorite ? 'star-filled' : 'star'" :size="15" />
                  </button>
                </div>
              </div>

              <div class="f-center">
                <div class="f-mono mono">
                  <i class="f-mono-dot" />
                  PASSKEY // {{ String(idx + 1).padStart(2, '0') }} · {{ relativeTime(a.updatedAt) }}
                </div>
                <h2 class="f-title ellipsis">{{ a.title || '未命名' }}</h2>
                <div class="f-sub mono ellipsis">{{ a.username || a.email || '—' }}</div>
              </div>

              <div class="f-foot" @click.stop>
                <div class="f-quick">
                  <button
                    class="qpill"
                    :class="{ done: copiedKey === a.id + '-pw' }"
                    type="button"
                    title="复制密码 (Enter)"
                    @click="copyPw(a)"
                  >
                    <Icon :name="copiedKey === a.id + '-pw' ? 'check' : 'key'" :size="12" />
                    <span>{{ copiedKey === a.id + '-pw' ? '已复制' : '密码' }}</span>
                  </button>
                  <button
                    class="qpill"
                    :class="{ done: copiedKey === a.id + '-id' }"
                    type="button"
                    title="复制账号 (⇧Enter)"
                    @click="copyUser(a)"
                  >
                    <Icon :name="copiedKey === a.id + '-id' ? 'check' : 'copy'" :size="12" />
                    <span>{{ copiedKey === a.id + '-id' ? '已复制' : '账号' }}</span>
                  </button>
                  <button v-if="a.url" class="qpill" type="button" title="打开网址" @click="openUrl(a.url)">
                    <Icon name="external" :size="12" />
                  </button>
                </div>

                <button class="f-hint" type="button" @click="flipped = true">翻转 180° ↻</button>
              </div>
            </div>

            <!-- 背面：完整解密控制面 -->
            <div class="face back" @click.stop @wheel.stop>
              <div class="b-head">
                <span class="b-title ellipsis">{{ a.title || '未命名' }}</span>
                <button class="b-close" type="button" @click="flipped = false">翻回正面 ↺</button>
              </div>

              <div class="b-scroll">
                <div class="b-fields">
                  <div class="bf">
                    <span class="bl">账号</span>
                    <span class="bv mono ellipsis">{{ a.username || '—' }}</span>
                    <button v-if="a.username" class="bb" type="button" @click="copyUser(a)">
                      {{ copiedKey === a.id + '-id' ? '✓' : '复制' }}
                    </button>
                  </div>
                  <div class="bf">
                    <span class="bl">密码</span>
                    <span class="bv mono ellipsis secret">
                      {{ a.password ? (revealed ? decryptedPw : '••••••••••••') : '—' }}
                    </span>
                    <button v-if="a.password" class="bb" type="button" @click="toggleReveal(a)">
                      {{ revealed ? '隐藏' : '解密' }}
                    </button>
                    <button v-if="a.password" class="bb accent" type="button" @click="copyPw(a)">
                      {{ copiedKey === a.id + '-pw' ? '✓' : '复制' }}
                    </button>
                  </div>

                  <div v-if="a.password" class="b-strength">
                    <span
                      v-for="i in 4"
                      :key="i"
                      class="bs-bar"
                      :style="{ background: i <= strength ? STRENGTH_COLOR[strength] : 'rgba(255,255,255,0.1)' }"
                    />
                  </div>

                  <div v-if="a.url" class="bf">
                    <span class="bl">网址</span>
                    <span class="bv ellipsis">{{ a.url }}</span>
                    <button class="bb" type="button" @click="openUrl(a.url)">打开</button>
                  </div>
                  <div v-if="a.email" class="bf">
                    <span class="bl">邮箱</span>
                    <span class="bv ellipsis">{{ a.email }}</span>
                    <button class="bb" type="button" @click="copyAny(a.email, a.id + '-em')">
                      {{ copiedKey === a.id + '-em' ? '✓' : '复制' }}
                    </button>
                  </div>
                  <div v-if="a.phone" class="bf">
                    <span class="bl">手机</span>
                    <span class="bv mono ellipsis">{{ a.phone }}</span>
                    <button class="bb" type="button" @click="copyAny(a.phone, a.id + '-ph')">
                      {{ copiedKey === a.id + '-ph' ? '✓' : '复制' }}
                    </button>
                  </div>
                  <div v-if="a.note" class="b-note">{{ a.note }}</div>
                </div>
              </div>

              <div class="b-skins">
                <span class="bs-label">卡面</span>
                <div class="bs-dots">
                  <button
                    v-for="s in SKIN_SWATCHES"
                    :key="s"
                    :class="['bs-dot', `sw-${s}`, { active: skinOf(a) === s }]"
                    type="button"
                    :title="CARD_SKIN_LABELS[s]"
                    @click="pickSkin(a, s)"
                  />
                  <button v-if="getAccountCardSkin(a.id)" class="bs-reset" type="button" @click="resetSkin(a)">
                    默认
                  </button>
                </div>
              </div>

              <div class="b-actions">
                <button class="ba" type="button" @click="pickCardArt">换卡图</button>
                <button v-if="hasCustomCardArt(a.id)" class="ba" type="button" @click="resetCardArt(a)">
                  还原卡图
                </button>
                <button class="ba" type="button" @click="pickWallpaper">换壁纸</button>
                <button v-if="hasCustomWallpaper(a.id)" class="ba" type="button" @click="resetWallpaper(a)">
                  恢复默认
                </button>
                <button class="ba" type="button" @click="editAccount(a)">编辑详情</button>
                <button class="ba danger" type="button" @click="askRemove(a)">删除</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button v-if="list.length > 1" class="nav-arrow left" type="button" @click="go(-1)">
        <Icon name="chevron-left" :size="20" />
      </button>
      <button v-if="list.length > 1" class="nav-arrow right" type="button" @click="go(1)">
        <Icon name="chevron-right" :size="20" />
      </button>

      <!-- 交互式卡位刻度条 -->
      <div v-if="list.length > 1" class="scrubber" aria-label="卡片进度">
        <button
          v-for="(a, idx) in list"
          :key="a.id"
          class="tick"
          :class="{ active: idx === activeIdx }"
          type="button"
          :title="a.title || '未命名'"
          @click="activeIdx = idx"
        />
      </div>
    </main>

    <!-- 底部导航与安全胶囊 -->
    <footer class="dock">
      <div class="cats">
        <button class="cchip" :class="{ active: state.filter === 'all' }" type="button" @click="setFilter('all')">
          全部 {{ stats.accounts }}
        </button>
        <button class="cchip" :class="{ active: state.filter === 'favorite' }" type="button" @click="setFilter('favorite')">
          收藏 {{ stats.favorites }}
        </button>
        <button
          v-for="c in sortedCategories"
          :key="c.id"
          class="cchip"
          :class="{ active: state.filter === c.id }"
          type="button"
          @click="setFilter(c.id)"
        >
          {{ c.name }}
        </button>
      </div>

      <div class="audit-bar">
        <span class="score-pill mono">安全 {{ healthScore }}</span>
        <button
          class="achip"
          :class="{ active: state.filter === AUDIT.duplicate, warn: audit.duplicate.count > 0 }"
          type="button"
          @click="toggleAudit(AUDIT.duplicate)"
        >
          重复 {{ audit.duplicate.count }}
        </button>
        <button
          class="achip"
          :class="{ active: state.filter === AUDIT.weak, warn: audit.weak.count > 0 }"
          type="button"
          @click="toggleAudit(AUDIT.weak)"
        >
          弱 {{ audit.weak.count }}
        </button>
        <button
          class="achip"
          :class="{ active: state.filter === AUDIT.stale, warn: audit.stale.count > 0 }"
          type="button"
          @click="toggleAudit(AUDIT.stale)"
        >
          久未更 {{ audit.stale.count }}
        </button>
      </div>
    </footer>

    <StudioPalette v-if="modals.palette" @close="modals.palette = false" />
  </div>
</template>

<style scoped>
.prism {
  position: relative;
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  overflow: hidden;
}
.prism.with-bar {
  padding-bottom: 36px;
}

.topbar {
  position: relative;
  z-index: 10;
  height: 50px;
  flex: none;
  padding: 0 4px 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  -webkit-app-region: drag;
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
}
.b-ic {
  color: var(--copper);
}
.b-txt {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--text-2);
}
.top-tools {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  -webkit-app-region: no-drag;
}
.tpill {
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--bg-surface);
  border: 1px solid var(--line-strong);
  font-size: 11px;
  color: var(--text-2);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.tpill.primary {
  background: var(--copper);
  border-color: var(--copper);
  color: var(--text-invert);
  font-weight: 600;
}
.ticon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
}
.ticon:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

/* 3D 空间舞台 */
.stage {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.carousel {
  position: relative;
  width: 100%;
  height: 330px;
}
.slot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 420px;
  height: 292px;
  cursor: pointer;
  transform-style: preserve-3d;
  transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease;
}
.slot-shadow {
  position: absolute;
  inset: 14px 18px;
  border-radius: 22px;
  background: rgba(0, 0, 0, 0.78);
  filter: blur(28px);
  pointer-events: none;
  transition: transform 180ms ease-out;
}
.flipper {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
}
.flipper.flipped {
  transform: rotateY(180deg);
}
.face {
  position: absolute;
  inset: 0;
  border-radius: 18px;
  padding: 22px 24px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -1px 0 rgba(255, 255, 255, 0.06),
    0 24px 60px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.front {
  transform-style: preserve-3d;
  transform: translateZ(2px);
  background:
    repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.016) 0 1px, transparent 1px 2px),
    linear-gradient(148deg, #1a1c23 0%, #111318 52%, #0a0b0f 100%);
}
/* 5 套物理材质卡片皮肤 */
.front.skin-obsidian-gold {
  background:
    repeating-linear-gradient(0deg, rgba(230, 197, 135, 0.018) 0 1px, transparent 1px 2px),
    linear-gradient(148deg, #181612 0%, #100e0c 52%, #080706 100%);
}
.front.skin-obsidian-gold .card-emblem {
  color: #e6c587;
  opacity: 0.14;
}
.front.skin-obsidian-gold .metal-sheen {
  background: linear-gradient(
    115deg,
    transparent 22%,
    rgba(230, 197, 135, 0.06) 38%,
    rgba(245, 219, 167, 0.24) 49%,
    rgba(230, 197, 135, 0.08) 56%,
    transparent 72%
  );
  background-size: 240% 240%;
  background-position: var(--gx, 50%) var(--gy, 50%);
}
.front.skin-obsidian-gold .metal-rim {
  background: radial-gradient(
    260px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(245, 224, 178, 0.72) 0%,
    rgba(214, 183, 132, 0.28) 44%,
    rgba(214, 183, 132, 0.09) 100%
  );
}
.front.skin-obsidian-gold .holo-chip {
  border-color: rgba(230, 197, 135, 0.34);
  background: linear-gradient(135deg, rgba(245, 224, 178, 0.34), rgba(180, 146, 88, 0.14) 55%, rgba(214, 183, 132, 0.24));
}

.front.skin-frosted-glass {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.08));
  backdrop-filter: blur(26px) saturate(1.35);
}
.front.skin-frosted-glass .card-emblem {
  opacity: 0.11;
}
.front.skin-frosted-glass .metal-rim {
  background: radial-gradient(
    260px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(255, 255, 255, 0.88) 0%,
    rgba(226, 238, 255, 0.28) 45%,
    rgba(255, 255, 255, 0.12) 100%
  );
}

.front.skin-carbon {
  background:
    repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.028) 0 2px, transparent 2px 6px),
    repeating-linear-gradient(-45deg, rgba(0, 0, 0, 0.38) 0 2px, transparent 2px 6px),
    linear-gradient(148deg, #17191e 0%, #101216 55%, #090a0d 100%);
}
.front.skin-carbon .metal-tint {
  background:
    linear-gradient(to bottom, var(--card-a, #94a3b8) 0, var(--card-a, #94a3b8) 2px, transparent 2px),
    radial-gradient(280px circle at 88% 18%, color-mix(in srgb, var(--card-a, #94a3b8) 14%, transparent), transparent 70%);
}
.front.skin-carbon .metal-sheen {
  background: linear-gradient(
    115deg,
    transparent 24%,
    rgba(255, 255, 255, 0.03) 40%,
    rgba(203, 213, 225, 0.16) 50%,
    transparent 70%
  );
  background-size: 240% 240%;
  background-position: var(--gx, 50%) var(--gy, 50%);
}

.front.skin-pearl {
  background:
    repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.015) 0 1px, transparent 1px 2px),
    linear-gradient(148deg, #1e212e 0%, #13151f 52%, #0c0d14 100%);
}
.front.skin-pearl .metal-sheen {
  background: linear-gradient(
    118deg,
    transparent 18%,
    rgba(186, 230, 253, 0.16) 36%,
    rgba(221, 214, 254, 0.24) 48%,
    rgba(253, 230, 138, 0.16) 60%,
    transparent 76%
  );
  background-size: 250% 250%;
  background-position: var(--gx, 50%) var(--gy, 50%);
  opacity: calc(var(--holo-op, 0.55) * 0.65);
}
.front.skin-pearl .metal-rim {
  background: radial-gradient(
    260px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(255, 255, 255, 0.8) 0%,
    rgba(196, 181, 253, 0.28) 42%,
    rgba(186, 230, 253, 0.14) 70%,
    rgba(255, 255, 255, 0.08) 100%
  );
}
.card-surface {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
}
.metal-tint {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    280px circle at 88% 18%,
    color-mix(in srgb, var(--card-a, #94a3b8) 16%, transparent),
    transparent 70%
  );
}
.card-emblem {
  position: absolute;
  right: 14px;
  top: 50%;
  width: 170px;
  height: 170px;
  transform: translate3d(
      calc((50 - var(--gxn, 50)) * 0.1px),
      calc(-50% + (50 - var(--gyn, 50)) * 0.08px),
      0
    );
  color: #ffffff;
  opacity: 0.085;
  transition: transform 200ms ease-out;
}
.card-art {
  position: absolute;
  inset: -4%;
  background-size: cover;
  background-position: center right;
  filter: saturate(1.08) contrast(1.04) brightness(0.92);
  mask-image: linear-gradient(100deg, transparent 8%, rgba(0, 0, 0, 0.32) 34%, rgba(0, 0, 0, 0.92) 64%, #000 100%);
  transform: translate3d(
      calc((50 - var(--gxn, 50)) * 0.16px),
      calc((50 - var(--gyn, 50)) * 0.12px),
      0
    )
    scale(1.06);
  transition: transform 180ms ease-out;
}
.card-art-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      95deg,
      rgba(10, 11, 15, 0.88) 0%,
      rgba(10, 11, 15, 0.56) 44%,
      rgba(10, 11, 15, 0.1) 78%,
      transparent 100%
    ),
    linear-gradient(to top, rgba(10, 11, 15, 0.72) 0%, transparent 40%);
}
.metal-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    115deg,
    transparent 22%,
    rgba(255, 255, 255, 0.04) 38%,
    rgba(255, 255, 255, 0.2) 49%,
    rgba(226, 232, 240, 0.07) 56%,
    transparent 72%
  );
  background-repeat: no-repeat;
  background-size: 240% 240%;
  background-position: var(--gx, 50%) var(--gy, 50%);
  mix-blend-mode: color-dodge;
  opacity: var(--holo-op, 0.55);
  transition: opacity 220ms ease;
}
.metal-glare {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    210px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(255, 255, 255, 0.22) 0%,
    rgba(255, 255, 255, 0.05) 38%,
    transparent 72%
  );
  mix-blend-mode: overlay;
}
.metal-rim {
  position: absolute;
  inset: 0;
  padding: 1px;
  border-radius: inherit;
  background: radial-gradient(
    260px circle at var(--gx, 50%) var(--gy, 50%),
    rgba(255, 255, 255, 0.68) 0%,
    rgba(255, 255, 255, 0.18) 42%,
    rgba(255, 255, 255, 0.06) 100%
  );
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
}
.back {
  transform: rotateY(180deg) translateZ(2px);
  background: linear-gradient(145deg, rgba(16, 20, 36, 0.92), rgba(8, 10, 18, 0.96));
  backdrop-filter: blur(22px);
  gap: 10px;
}

.f-head {
  transform: translateZ(24px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.f-head-l {
  display: flex;
  align-items: center;
  gap: 8px;
}
.holo-chip {
  position: relative;
  width: 24px;
  height: 18px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05) 55%, rgba(255, 255, 255, 0.12));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 2px 6px rgba(0, 0, 0, 0.35);
}
.holo-chip::before,
.holo-chip::after {
  content: '';
  position: absolute;
  border-color: rgba(255, 255, 255, 0.22);
  border-style: solid;
}
.holo-chip::before {
  inset: 3px 6px;
  border-width: 0 1px;
}
.holo-chip::after {
  inset: 6px 2px;
  border-width: 1px 0;
}
.f-center {
  transform: translateZ(44px);
  max-width: 68%;
}
.f-foot {
  transform: translateZ(30px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.f-cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  font-size: 11px;
  color: var(--text-2);
}
.f-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.f-badges {
  display: flex;
  align-items: center;
  gap: 6px;
}
.rbadge {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10px;
}
.rbadge.warn {
  background: var(--warning-soft);
  color: var(--warning);
}
.rbadge.danger {
  background: var(--danger-soft);
  color: var(--danger);
}
.f-star {
  color: var(--text-4);
}
.f-star.on {
  color: var(--warning);
}
.f-mono {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: rgba(255, 255, 255, 0.46);
}
.f-mono-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--card-a, #94a3b8);
}
.f-title {
  margin-top: 6px;
  font-size: 27px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: #f4f5f8;
  text-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
}
.f-sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-2);
}
.f-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.f-quick {
  display: flex;
  gap: 6px;
}
.qpill {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  background: rgba(10, 12, 22, 0.56);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--text-1);
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: background-color 120ms ease, color 120ms ease;
}
.qpill:hover {
  background: var(--copper-soft);
  border-color: var(--copper-line);
  color: var(--copper-text);
}
.qpill.done {
  background: var(--success-soft);
  border-color: var(--success-line);
  color: var(--success);
}
.f-hint {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.58);
  transition: color 150ms ease;
}
.f-hint:hover {
  color: #ffffff;
}

.b-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.b-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.b-close {
  font-size: 11px;
  color: var(--copper-text);
}
.b-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 2px;
}
.b-fields {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.bf {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  gap: 8px;
}
.bl {
  font-size: 11px;
  color: var(--text-3);
  width: 30px;
  flex: none;
}
.bv {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--text-1);
  user-select: text;
}
.bv.secret {
  color: var(--copper-text);
}
.bb {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-1);
  flex: none;
}
.bb.accent {
  background: var(--copper);
  color: var(--text-invert);
}
.b-strength {
  display: flex;
  gap: 4px;
  padding: 0 2px;
}
.bs-bar {
  flex: 1;
  height: 3px;
  border-radius: 999px;
}
.b-note {
  padding: 7px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  font-size: 11px;
  color: var(--text-2);
  white-space: pre-wrap;
}
.b-skins {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}
.bs-label {
  font-size: 10px;
  color: var(--text-3);
  letter-spacing: 0.06em;
}
.bs-dots {
  display: flex;
  align-items: center;
  gap: 6px;
}
.bs-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
  transition: transform 140ms ease, box-shadow 140ms ease;
}
.bs-dot:hover {
  transform: scale(1.12);
}
.bs-dot.active {
  box-shadow: 0 0 0 2px #0d101c, 0 0 0 3.5px #e2e8f0;
}
.sw-titanium {
  background: linear-gradient(135deg, #333744, #14161d);
}
.sw-obsidian-gold {
  background: linear-gradient(135deg, #e6c587, #2b2316 65%);
}
.sw-frosted-glass {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.68), rgba(148, 163, 184, 0.25));
}
.sw-carbon {
  background: repeating-linear-gradient(45deg, #272b33 0 2px, #111317 2px 4px);
}
.sw-pearl {
  background: linear-gradient(135deg, #bae6fd, #ddd6fe 50%, #fde68a);
}
.bs-reset {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10px;
  color: var(--text-2);
  background: rgba(255, 255, 255, 0.08);
}
.bs-reset:hover {
  color: var(--text-1);
  background: rgba(255, 255, 255, 0.14);
}
.b-actions {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.ba {
  padding: 5px 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  font-size: 11px;
  color: var(--text-1);
}
.ba.danger {
  color: var(--danger);
}

.nav-arrow {
  position: absolute;
  top: 47%;
  transform: translateY(-50%);
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line);
  color: var(--text-2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  z-index: 30;
}
.nav-arrow:hover {
  background: var(--copper-soft);
  color: var(--copper-text);
}
.nav-arrow.left {
  left: 24px;
}
.nav-arrow.right {
  right: 24px;
}

.scrubber {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.tick {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  transition: width 240ms cubic-bezier(0.34, 1.4, 0.64, 1), background-color 180ms ease;
}
.tick.active {
  width: 24px;
  background: var(--copper);
  box-shadow: 0 0 10px rgba(125, 211, 252, 0.5);
}

.dock {
  position: relative;
  z-index: 10;
  padding: 10px 20px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-top: 1px solid var(--line);
}
.cats,
.audit-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
}
.cchip,
.achip {
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--bg-surface);
  border: 1px solid var(--line);
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}
.cchip.active,
.achip.active {
  background: var(--copper-soft);
  border-color: var(--copper-line);
  color: var(--copper-text);
}
.achip.warn {
  color: var(--warning);
}
.score-pill {
  font-size: 11px;
  color: var(--text-2);
  margin-right: 4px;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--text-3);
}
</style>
