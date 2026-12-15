<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount } from 'vue'
import Icon from '../base/Icon.vue'
import BButton from '../base/BButton.vue'
import WindowControls from '../base/WindowControls.vue'
import ClipboardBar from '../ClipboardBar.vue'
import ModalHost from '../ModalHost.vue'
import StudioDrawer from './StudioDrawer.vue'
import StudioPalette from './StudioPalette.vue'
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
import { ui, effectiveTheme, toggleStudioTheme, type StudioSort } from '../../composables/ui'
import {
  modals,
  addAccount,
  addCategory,
  toggleFavorite,
  openSync,
  openBackup,
  openSettings,
  lockNow,
  handleGlobalKey
} from '../../composables/modals'
import { clipboardBar, copySecret, copyPlain } from '../../composables/clipboard'
import { relativeTime } from '../../composables/time'
import { toastSuccess, toastInfo } from '../../composables/toast'
import type { Account } from '../../../../shared/types'

const sortedCategories = computed(() => [...state.categories].sort((a, b) => a.order - b.order))

const SORT_LABELS: Record<StudioSort, string> = {
  updated: '最近更新',
  title: '名称',
  created: '创建时间',
  category: '分类'
}
const SORT_ORDER: StudioSort[] = ['updated', 'title', 'created', 'category']

function cycleSort(): void {
  const idx = SORT_ORDER.indexOf(ui.sort)
  ui.sort = SORT_ORDER[(idx + 1) % SORT_ORDER.length]
}

const sortedAccounts = computed<Account[]>(() => {
  const list = [...filteredAccounts.value]
  switch (ui.sort) {
    case 'title':
      return list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'zh-CN'))
    case 'created':
      return list.sort((a, b) => b.createdAt - a.createdAt)
    case 'category':
      return list.sort(
        (a, b) => a.categoryId.localeCompare(b.categoryId) || b.updatedAt - a.updatedAt
      )
    default:
      return list
  }
})

/* ---------- 安全评分（0-100） ---------- */
const healthScore = computed(() => {
  const total = state.accounts.length
  if (total === 0) return 100
  const dup = audit.value.duplicate.count / total
  const weak = audit.value.weak.count / total
  const stale = audit.value.stale.count / total
  return Math.max(0, Math.round(100 - dup * 45 - weak * 40 - stale * 15))
})

const scoreColor = computed(() => {
  if (healthScore.value >= 85) return 'var(--success)'
  if (healthScore.value >= 60) return 'var(--warning)'
  return 'var(--danger)'
})

const RING_R = 16
const RING_C = 2 * Math.PI * RING_R
const ringOffset = computed(() => RING_C * (1 - healthScore.value / 100))

function toggleAudit(id: string): void {
  setFilter(state.filter === id ? 'all' : id)
}

/* ---------- 头像与徽标 ---------- */
const dupIds = computed(() => new Set(audit.value.duplicate.ids))
const weakIds = computed(() => new Set(audit.value.weak.ids))

function catOf(id: string): { name: string; color: string; icon: string } {
  const c = categoryById(id)
  return { name: c?.name ?? '其他', color: c?.color ?? 'var(--copper)', icon: c?.icon ?? 'folder' }
}

function avatarChar(a: Account): string {
  const raw = (a.title || a.url || a.username || '?').trim()
  const clean = raw.replace(/^https?:\/\/(www\.)?/i, '')
  return (clean[0] || '?').toUpperCase()
}

function catCount(id: string): number {
  return state.accounts.filter((a) => a.categoryId === id).length
}

/* ---------- 快捷操作 ---------- */
async function quickCopyPassword(a: Account): Promise<void> {
  if (!a.password) {
    toastInfo('该账号未填写密码')
    return
  }
  await copySecret(a.password, '密码')
}

async function quickCopyUser(a: Account): Promise<void> {
  const text = a.username || a.email
  if (!text) {
    toastInfo('该账号没有账号或邮箱')
    return
  }
  await copyPlain(text)
  toastSuccess('账号已复制')
}

function openUrl(url: string): void {
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`
  window.open(withProto, '_blank')
}

function clearAllFilters(): void {
  state.search = ''
  setFilter('all')
}

function onKeydown(e: KeyboardEvent): void {
  handleGlobalKey(e, {
    onSearch: () => {
      modals.palette = true
    },
    onEscape: () => {
      if (state.selectedId) {
        selectAccount(null)
        return true
      }
      return false
    }
  })
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="studio" :class="{ 'with-bar': clipboardBar.visible }">
    <!-- 顶栏 -->
    <header class="topbar">
      <div class="brand">
        <span class="brand-badge"><Icon name="logo" :size="18" /></span>
        <span class="brand-name">账号管理器</span>
      </div>

      <button class="cmd-trigger" type="button" @click="modals.palette = true">
        <Icon name="search" :size="14" class="cmd-ic" />
        <span v-if="state.search" class="cmd-val ellipsis">{{ state.search }}</span>
        <span v-else class="cmd-ph ellipsis">搜索账号或输入命令…</span>
        <span
          v-if="state.search"
          class="cmd-clear"
          role="button"
          tabindex="-1"
          aria-label="清空搜索"
          @click.stop="state.search = ''"
        >
          <Icon name="close" :size="12" />
        </span>
        <kbd v-else class="cmd-kbd mono">Ctrl K</kbd>
      </button>

      <div class="top-actions">
        <BButton variant="primary" size="sm" @click="addAccount">
          <Icon name="plus" :size="14" />
          新增
        </BButton>
        <button class="icon-tool" type="button" title="云同步" aria-label="云同步" @click="openSync">
          <Icon name="sync" :size="16" />
        </button>
        <button class="icon-tool" type="button" title="备份与导入" aria-label="备份与导入" @click="openBackup">
          <Icon name="download" :size="16" />
        </button>
        <button
          class="icon-tool"
          type="button"
          :title="effectiveTheme === 'dark' ? '切换浅色' : '切换暗色'"
          aria-label="切换明暗主题"
          @click="toggleStudioTheme"
        >
          <Icon :name="effectiveTheme === 'dark' ? 'sun' : 'moon'" :size="16" />
        </button>
        <button class="icon-tool" type="button" title="设置（Ctrl ,）" aria-label="设置" @click="openSettings">
          <Icon name="settings" :size="16" />
        </button>
        <button class="icon-tool" type="button" title="锁定（Ctrl L）" aria-label="锁定" @click="lockNow">
          <Icon name="lock" :size="16" />
        </button>
        <span class="win-sep" aria-hidden="true" />
        <WindowControls />
      </div>
    </header>

    <!-- 分类标签条 -->
    <div class="toolbar">
      <div class="tabs" role="tablist" aria-label="分类筛选">
        <button
          class="tab"
          :class="{ active: state.filter === 'all' }"
          type="button"
          @click="setFilter('all')"
        >
          <span>全部</span>
          <span class="tab-count mono">{{ stats.accounts }}</span>
        </button>
        <button
          class="tab"
          :class="{ active: state.filter === 'favorite' }"
          type="button"
          @click="setFilter('favorite')"
        >
          <Icon name="star-filled" :size="12" class="fav-ic" />
          <span>收藏</span>
          <span class="tab-count mono">{{ stats.favorites }}</span>
        </button>
        <button
          v-for="c in sortedCategories"
          :key="c.id"
          class="tab"
          :class="{ active: state.filter === c.id }"
          type="button"
          @click="setFilter(c.id)"
        >
          <span class="tab-dot" :style="{ background: c.color }" />
          <span>{{ c.name }}</span>
          <span class="tab-count mono">{{ catCount(c.id) }}</span>
        </button>
        <button class="tab-add" type="button" title="新建分类" aria-label="新建分类" @click="addCategory">
          <Icon name="plus" :size="13" />
        </button>
      </div>

      <div class="controls">
        <button class="ctrl-btn" type="button" title="切换排序" @click="cycleSort">
          <Icon name="sort" :size="14" />
          <span>{{ SORT_LABELS[ui.sort] }}</span>
        </button>

        <div class="seg" role="group" aria-label="视图模式">
          <button
            class="seg-btn"
            :class="{ active: ui.layout === 'grid' }"
            type="button"
            title="卡片网格"
            aria-label="卡片网格"
            @click="ui.layout = 'grid'"
          >
            <Icon name="grid" :size="14" />
          </button>
          <button
            class="seg-btn"
            :class="{ active: ui.layout === 'list' }"
            type="button"
            title="紧凑列表"
            aria-label="紧凑列表"
            @click="ui.layout = 'list'"
          >
            <Icon name="list" :size="14" />
          </button>
        </div>

        <button
          class="ctrl-btn"
          :class="{ active: ui.showHealth }"
          type="button"
          title="显示/隐藏安全概览"
          @click="ui.showHealth = !ui.showHealth"
        >
          <Icon name="shield" :size="14" />
        </button>
      </div>
    </div>

    <!-- 主内容区 -->
    <main class="content">
      <!-- 安全评分概览条 -->
      <section v-if="ui.showHealth && state.accounts.length > 0" class="health-bar">
        <div class="score-wrap">
          <svg class="ring" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" :r="RING_R" fill="none" stroke="var(--line)" stroke-width="3.5" />
            <circle
              cx="20"
              cy="20"
              :r="RING_R"
              fill="none"
              :stroke="scoreColor"
              stroke-width="3.5"
              stroke-linecap="round"
              :stroke-dasharray="RING_C"
              :stroke-dashoffset="ringOffset"
              transform="rotate(-90 20 20)"
            />
          </svg>
          <div>
            <div class="score-num mono">{{ healthScore }}</div>
            <div class="score-lbl">安全评分</div>
          </div>
        </div>

        <div class="health-metrics">
          <button
            class="hmetric"
            :class="{ active: state.filter === AUDIT.duplicate, warn: audit.duplicate.count > 0 }"
            type="button"
            @click="toggleAudit(AUDIT.duplicate)"
          >
            <span class="hdot" />
            <span>重复密码</span>
            <strong class="mono">{{ audit.duplicate.count }}</strong>
          </button>
          <button
            class="hmetric"
            :class="{ active: state.filter === AUDIT.weak, warn: audit.weak.count > 0 }"
            type="button"
            @click="toggleAudit(AUDIT.weak)"
          >
            <span class="hdot" />
            <span>短密码</span>
            <strong class="mono">{{ audit.weak.count }}</strong>
          </button>
          <button
            class="hmetric"
            :class="{ active: state.filter === AUDIT.stale, warn: audit.stale.count > 0 }"
            type="button"
            @click="toggleAudit(AUDIT.stale)"
          >
            <span class="hdot" />
            <span>长期未更新</span>
            <strong class="mono">{{ audit.stale.count }}</strong>
          </button>
        </div>
      </section>

      <!-- 空态 -->
      <div v-if="state.accounts.length === 0" class="empty-box">
        <Icon name="shield" :size="28" class="empty-ic" />
        <h2 class="empty-title">还没有任何账号</h2>
        <p class="empty-desc">新增你的第一个账号，或直接把导出的 TXT 文件拖进窗口。</p>
        <BButton variant="primary" size="md" @click="addAccount">
          <Icon name="plus" :size="14" />
          新增第一个账号
        </BButton>
      </div>

      <div v-else-if="sortedAccounts.length === 0" class="empty-box">
        <Icon name="search" :size="24" class="empty-ic" />
        <h2 class="empty-title">没有匹配的账号</h2>
        <p class="empty-desc">可以调整搜索关键词或切换其他分类查看。</p>
        <BButton variant="secondary" size="sm" @click="clearAllFilters">清空筛选</BButton>
      </div>

      <!-- 卡片网格 -->
      <div v-else-if="ui.layout === 'grid'" class="grid" role="listbox" aria-label="账号列表">
        <div
          v-for="a in sortedAccounts"
          :id="a.id"
          :key="a.id"
          class="card"
          :class="{ selected: state.selectedId === a.id }"
          role="option"
          :aria-selected="state.selectedId === a.id"
          tabindex="0"
          @click="selectAccount(a.id)"
          @keydown.enter.prevent="selectAccount(a.id)"
        >
          <div class="card-top">
            <span class="avatar" :style="{ background: catOf(a.categoryId).color }">
              {{ avatarChar(a) }}
            </span>
            <div class="card-titles">
              <div class="card-title ellipsis">{{ a.title || '未命名' }}</div>
              <div class="card-sub mono ellipsis">{{ a.username || a.email || '—' }}</div>
            </div>
            <button
              class="fav-btn"
              :class="{ on: a.favorite }"
              type="button"
              :title="a.favorite ? '取消收藏' : '收藏'"
              @click.stop="toggleFavorite(a)"
            >
              <Icon :name="a.favorite ? 'star-filled' : 'star'" :size="14" />
            </button>
          </div>

          <div class="card-tags">
            <span class="cat-pill">
              <span class="tab-dot" :style="{ background: catOf(a.categoryId).color }" />
              {{ catOf(a.categoryId).name }}
            </span>
            <span v-if="dupIds.has(a.id)" class="badge warn">重复</span>
            <span v-if="weakIds.has(a.id)" class="badge danger">弱</span>
            <span class="card-time mono">{{ relativeTime(a.updatedAt) }}</span>
          </div>

          <div class="card-actions">
            <button class="qact" type="button" title="复制密码" @click.stop="quickCopyPassword(a)">
              <Icon name="key" :size="13" />
              <span>密码</span>
            </button>
            <button class="qact" type="button" title="复制账号" @click.stop="quickCopyUser(a)">
              <Icon name="copy" :size="13" />
              <span>账号</span>
            </button>
            <button v-if="a.url" class="qact" type="button" title="打开网址" @click.stop="openUrl(a.url)">
              <Icon name="external" :size="13" />
              <span>打开</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 紧凑列表 -->
      <div v-else class="list-box" role="listbox" aria-label="账号列表">
        <div
          v-for="a in sortedAccounts"
          :id="a.id"
          :key="a.id"
          class="lrow"
          :class="{ selected: state.selectedId === a.id }"
          role="option"
          :aria-selected="state.selectedId === a.id"
          tabindex="0"
          @click="selectAccount(a.id)"
          @keydown.enter.prevent="selectAccount(a.id)"
        >
          <span class="avatar sm" :style="{ background: catOf(a.categoryId).color }">
            {{ avatarChar(a) }}
          </span>
          <span class="ltitle ellipsis">{{ a.title || '未命名' }}</span>
          <span class="lsub mono ellipsis">{{ a.username || a.email || '—' }}</span>
          <span class="cat-pill">
            <span class="tab-dot" :style="{ background: catOf(a.categoryId).color }" />
            {{ catOf(a.categoryId).name }}
          </span>
          <span v-if="dupIds.has(a.id)" class="badge warn">重复</span>
          <span v-if="weakIds.has(a.id)" class="badge danger">弱</span>
          <span class="ltime mono">{{ relativeTime(a.updatedAt) }}</span>
          <div class="lacts">
            <button class="qicon" type="button" title="复制密码" @click.stop="quickCopyPassword(a)">
              <Icon name="key" :size="13" />
            </button>
            <button class="qicon" type="button" title="复制账号" @click.stop="quickCopyUser(a)">
              <Icon name="copy" :size="13" />
            </button>
          </div>
        </div>
      </div>
    </main>

    <StudioDrawer />
    <StudioPalette v-if="modals.palette" @close="modals.palette = false" />
    <ClipboardBar />
    <ModalHost />
  </div>
</template>

<style scoped>
.studio {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  overflow: hidden;
}
.studio.with-bar {
  padding-bottom: 36px;
}

/* 顶栏 */
.topbar {
  height: 56px;
  flex: none;
  padding: 0 4px 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--line);
  -webkit-app-region: drag;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}
.brand-badge {
  width: 30px;
  height: 30px;
  border-radius: var(--r-sm);
  background: var(--copper-soft);
  color: var(--copper);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.brand-name {
  font-size: var(--fs-lg);
  font-weight: 600;
  color: var(--text-1);
}

.cmd-trigger {
  flex: 1;
  max-width: 440px;
  height: 36px;
  padding: 0 10px 0 12px;
  border-radius: var(--r-sm);
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-3);
  -webkit-app-region: no-drag;
  transition: border-color var(--dur-1) var(--ease-out);
}
.cmd-trigger:hover {
  border-color: var(--line-emphasis);
}
.cmd-ic {
  flex: none;
}
.cmd-ph,
.cmd-val {
  flex: 1;
  min-width: 0;
  text-align: left;
  font-size: var(--fs-sm);
}
.cmd-val {
  color: var(--text-1);
}
.cmd-clear {
  width: 20px;
  height: 20px;
  border-radius: var(--r-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.cmd-clear:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.cmd-kbd {
  flex: none;
  padding: 2px 6px;
  border-radius: var(--r-xs);
  background: var(--bg-surface);
  border: 1px solid var(--line);
  font-size: var(--fs-micro);
  color: var(--text-3);
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 100%;
  flex: none;
  -webkit-app-region: no-drag;
}
.win-sep {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: var(--line-strong);
}
.icon-tool {
  width: 32px;
  height: 32px;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  transition: color var(--dur-1) var(--ease-out);
}
.icon-tool:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

/* 分类标签条 */
.toolbar {
  flex: none;
  padding: 10px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--line);
}
.tabs {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
}
.tabs::-webkit-scrollbar {
  height: 0;
}
.tab {
  height: 30px;
  padding: 0 11px;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: var(--fs-sm);
  color: var(--text-2);
  background: transparent;
  transition: color var(--dur-1) var(--ease-out);
}
.tab:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.tab.active {
  background: var(--copper-soft);
  color: var(--copper-text);
  font-weight: 500;
}
.tab-count {
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.tab.active .tab-count {
  color: var(--copper-text);
}
.tab-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}
.fav-ic {
  color: var(--warning);
}
.tab-add {
  width: 28px;
  height: 28px;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: var(--text-3);
  border: 1px dashed var(--line-strong);
}
.tab-add:hover {
  color: var(--text-1);
  border-color: var(--line-emphasis);
}

.controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.ctrl-btn {
  height: 30px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-meta);
  color: var(--text-2);
  border: 1px solid var(--line-strong);
  background: var(--bg-surface);
}
.ctrl-btn:hover {
  border-color: var(--line-emphasis);
  color: var(--text-1);
}
.ctrl-btn.active {
  border-color: var(--copper-line);
  background: var(--copper-soft);
  color: var(--copper-text);
}
.seg {
  display: inline-flex;
  padding: 2px;
  border-radius: var(--r-sm);
  background: var(--bg-input);
  border: 1px solid var(--line);
}
.seg-btn {
  width: 28px;
  height: 24px;
  border-radius: var(--r-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.seg-btn.active {
  background: var(--bg-surface);
  color: var(--text-1);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* 主内容区 */
.content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 安全评分条 */
.health-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 16px;
  border-radius: var(--r-md);
  background: var(--bg-surface);
  box-shadow: var(--shadow-card);
  flex: none;
}
.score-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ring {
  flex: none;
}
.score-num {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--text-1);
}
.score-lbl {
  font-size: var(--fs-micro);
  color: var(--text-3);
}
.health-metrics {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.hmetric {
  height: 32px;
  padding: 0 12px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line);
  background: var(--bg-input);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-meta);
  color: var(--text-2);
  transition: border-color var(--dur-1) var(--ease-out);
}
.hmetric:hover {
  border-color: var(--line-emphasis);
  color: var(--text-1);
}
.hmetric.active {
  border-color: var(--copper);
  background: var(--copper-soft);
  color: var(--copper-text);
}
.hdot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--success);
}
.hmetric.warn .hdot {
  background: var(--warning);
}
.hmetric strong {
  color: var(--text-1);
  font-weight: 600;
}

/* 卡片网格 */
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(252px, 1fr));
  gap: 12px;
}
.card {
  padding: 14px;
  border-radius: var(--r-md);
  background: var(--bg-surface);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 12px;
  cursor: pointer;
  transition: box-shadow var(--dur-1) var(--ease-out);
}
.card:hover {
  box-shadow: var(--shadow-card-hover);
}
.card.selected {
  background: var(--bg-selected);
  box-shadow: 0 0 0 1.5px var(--copper);
}
.card-top {
  display: flex;
  align-items: center;
  gap: 11px;
}
.avatar {
  width: 36px;
  height: 36px;
  border-radius: var(--r-sm);
  color: #ffffff;
  font-weight: 600;
  font-size: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.avatar.sm {
  width: 28px;
  height: 28px;
  font-size: 12px;
}
.card-titles {
  flex: 1;
  min-width: 0;
}
.card-title {
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--text-1);
}
.card-sub {
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.fav-btn {
  width: 26px;
  height: 26px;
  border-radius: var(--r-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-4);
  flex: none;
}
.fav-btn:hover {
  background: var(--bg-hover);
  color: var(--warning);
}
.fav-btn.on {
  color: var(--warning);
}

.card-tags {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: var(--r-xs);
  background: var(--bg-input);
  font-size: var(--fs-micro);
  color: var(--text-2);
  white-space: nowrap;
}
.badge {
  padding: 2px 6px;
  border-radius: var(--r-xs);
  font-size: var(--fs-micro);
  line-height: 1.2;
}
.badge.warn {
  background: var(--warning-soft);
  color: var(--warning);
}
.badge.danger {
  background: var(--danger-soft);
  color: var(--danger);
}
.card-time {
  margin-left: auto;
  font-size: var(--fs-micro);
  color: var(--text-4);
  white-space: nowrap;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.qact {
  flex: 1;
  height: 28px;
  border-radius: var(--r-xs);
  background: var(--bg-input);
  color: var(--text-2);
  font-size: var(--fs-meta);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  transition: color var(--dur-1) var(--ease-out);
}
.qact:hover {
  background: var(--copper-soft);
  color: var(--copper-text);
}

/* 紧凑列表 */
.list-box {
  border-radius: var(--r-md);
  background: var(--bg-surface);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}
.lrow {
  height: 48px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  box-shadow: inset 0 -1px 0 var(--line);
}
.lrow:last-child {
  box-shadow: none;
}
.lrow:hover {
  background: var(--bg-hover);
}
.lrow.selected {
  background: var(--bg-selected);
}
.ltitle {
  width: 200px;
  font-size: var(--fs-base);
  font-weight: 500;
  color: var(--text-1);
}
.lsub {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.ltime {
  font-size: var(--fs-micro);
  color: var(--text-4);
  flex: none;
}
.lacts {
  display: flex;
  gap: 4px;
  flex: none;
}
.qicon {
  width: 26px;
  height: 26px;
  border-radius: var(--r-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.qicon:hover {
  background: var(--copper-soft);
  color: var(--copper-text);
}

/* 空态 */
.empty-box {
  margin: auto;
  padding: 40px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}
.empty-ic {
  color: var(--text-4);
}
.empty-title {
  font-size: var(--fs-lg);
  font-weight: 600;
  color: var(--text-1);
}
.empty-desc {
  max-width: 300px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
</style>
