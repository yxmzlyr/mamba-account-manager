<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import Icon from './base/Icon.vue'
import BButton from './base/BButton.vue'
import BInput from './base/BInput.vue'
import type { Account } from '../../../shared/types'
import {
  state,
  filteredAccounts,
  viewMeta,
  audit,
  categoryById,
  selectedAccount,
  selectAccount,
  moveSelection,
  selectEdge,
  setFilter
} from '../composables/store'
import { relativeTime } from '../composables/time'
import { copySecret, copyPlain } from '../composables/clipboard'
import { toastSuccess, toastInfo } from '../composables/toast'

const emit = defineEmits<{
  (e: 'add-account'): void
  (e: 'edit', account: Account): void
  (e: 'remove', account: Account): void
}>()

const listEl = ref<HTMLElement | null>(null)
const searchBox = ref<HTMLElement | null>(null)

const searchTerm = computed(() => state.search.trim())
const searching = computed(() => searchTerm.value.length > 0)
const emptyVault = computed(() => state.accounts.length === 0)
const noResult = computed(
  () => !emptyVault.value && searching.value && filteredAccounts.value.length === 0
)
const emptyView = computed(
  () => !emptyVault.value && !searching.value && filteredAccounts.value.length === 0
)

const dupIds = computed(() => new Set(audit.value.duplicate.ids))
const weakIds = computed(() => new Set(audit.value.weak.ids))

type Badge = 'fav' | 'dup' | 'weak'

/** 徽标最多两个：收藏 → 重复 → 弱 */
function badges(a: Account): Badge[] {
  const out: Badge[] = []
  if (a.favorite) out.push('fav')
  if (dupIds.value.has(a.id)) out.push('dup')
  if (weakIds.value.has(a.id)) out.push('weak')
  return out.slice(0, 2)
}

function titleOf(a: Account): string {
  return a.title || '未命名'
}

function subOf(a: Account): string {
  return a.username || a.email || '—'
}

function catIcon(a: Account): string {
  return categoryById(a.categoryId)?.icon || 'folder'
}

function catColor(a: Account): string {
  return categoryById(a.categoryId)?.color || 'var(--text-3)'
}

interface Seg {
  text: string
  hit: boolean
}

/** 命中片段切数组，避免 v-html */
function segments(text: string): Seg[] {
  const q = searchTerm.value
  if (!q || !text) return [{ text, hit: false }]
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const out: Seg[] = []
  let i = 0
  while (i < text.length) {
    const at = lower.indexOf(needle, i)
    if (at === -1) {
      out.push({ text: text.slice(i), hit: false })
      break
    }
    if (at > i) out.push({ text: text.slice(i, at), hit: false })
    out.push({ text: text.slice(at, at + needle.length), hit: true })
    i = at + needle.length
  }
  return out
}

async function copyPassword(a: Account): Promise<void> {
  if (!a.password) {
    toastInfo('该账号未填写密码')
    return
  }
  await copySecret(a.password, '密码')
}

async function copyAccountName(a: Account): Promise<void> {
  const text = a.username || a.email
  if (!text) {
    toastInfo('该账号没有账号或邮箱')
    return
  }
  await copyPlain(text)
  toastSuccess('账号已复制')
}

function onRowClick(a: Account): void {
  selectAccount(a.id)
  listEl.value?.focus()
}

function onKeydown(e: KeyboardEvent): void {
  const mod = e.ctrlKey || e.metaKey
  const a = selectedAccount.value

  if (mod && e.key.toLowerCase() === 'e') {
    if (!a) return
    e.preventDefault()
    emit('edit', a)
    return
  }

  if (mod && e.key === 'Backspace') {
    if (!a) return
    e.preventDefault()
    emit('remove', a)
    return
  }

  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      moveSelection(1)
      break
    case 'ArrowUp':
      e.preventDefault()
      moveSelection(-1)
      break
    case 'Home':
      e.preventDefault()
      selectEdge('first')
      break
    case 'End':
      e.preventDefault()
      selectEdge('last')
      break
    case 'Enter':
      e.preventDefault()
      if (!a) break
      if (e.shiftKey) void copyAccountName(a)
      else void copyPassword(a)
      break
  }
}

function searchInput(): HTMLInputElement | null {
  return searchBox.value?.querySelector('input') ?? null
}

function focusSearch(): void {
  const el = searchInput()
  if (!el) return
  el.focus()
  el.select()
}

function clearSearch(): void {
  state.search = ''
  searchInput()?.focus()
}

function onSearchEsc(e: KeyboardEvent): void {
  if (!state.search) return
  e.preventDefault()
  state.search = ''
  searchInput()?.blur()
}

onMounted(() => window.addEventListener('focus-search', focusSearch))
onUnmounted(() => window.removeEventListener('focus-search', focusSearch))

watch(
  () => state.selectedId,
  async (id) => {
    if (!id) return
    await nextTick()
    listEl.value?.querySelector<HTMLElement>(`[id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
  }
)
</script>

<template>
  <aside class="col" aria-label="账号列表">
    <header class="head">
      <div class="heading">
        <span class="head-title">{{ viewMeta.title }}</span>
        <span class="head-count">{{ viewMeta.count }}</span>
      </div>
      <button class="head-add" type="button" title="新增账号（Ctrl N）" @click="emit('add-account')">
        <Icon name="plus" :size="15" />
        <span class="sr-only">新增账号</span>
      </button>
    </header>

    <div class="subhead">
      <div ref="searchBox" class="search-wrap" @keydown.esc="onSearchEsc">
        <BInput v-model="state.search" icon="search" placeholder="搜索账号、邮箱、网址…（Ctrl K）" />
        <button v-if="state.search" class="clear" type="button" aria-label="清空搜索" @click="clearSearch">
          <Icon name="close" :size="13" />
        </button>
      </div>
      <div class="meta">
        <span class="meta-left">
          <template v-if="searching">搜索「{{ searchTerm }}」· {{ viewMeta.count }} 个结果</template>
          <template v-else>{{ viewMeta.hint }}</template>
        </span>
        <button v-if="searching" class="meta-clear" type="button" @click="clearSearch">Esc 清空</button>
      </div>
    </div>

    <div
      ref="listEl"
      class="list"
      role="listbox"
      aria-label="账号"
      tabindex="0"
      :aria-activedescendant="state.selectedId ?? undefined"
      @keydown="onKeydown"
    >
      <div v-if="emptyVault" class="empty">
        <div class="empty-eyebrow">空账号库</div>
        <p class="empty-desc">还没有任何账号。新增后可按分类检索，并用 Ctrl K 快速搜索。</p>
        <BButton class="empty-btn" variant="primary" size="md" @click="emit('add-account')">
          <Icon name="plus" :size="13" />
          新增第一个账号
        </BButton>
      </div>

      <template v-else>
        <div v-if="noResult" class="norow">
          <span class="norow-text">没有匹配「{{ searchTerm }}」的账号</span>
          <BButton class="norow-btn" variant="ghost" size="sm" @click="emit('add-account')">
            以此名称新建
          </BButton>
        </div>

        <div v-else-if="emptyView" class="norow">
          <span class="norow-text">{{ viewMeta.title }} · 0 个账号</span>
          <BButton class="norow-btn" variant="ghost" size="sm" @click="setFilter('all')">
            查看全部账号
          </BButton>
        </div>

        <div
          v-for="a in filteredAccounts"
          :id="a.id"
          :key="a.id"
          class="row"
          :class="{ selected: state.selectedId === a.id }"
          role="option"
          :aria-selected="state.selectedId === a.id"
          @click="onRowClick(a)"
          @dblclick="emit('edit', a)"
        >
          <Icon class="row-icon" :name="catIcon(a)" :size="18" :style="{ color: catColor(a) }" />
          <div class="body">
            <div class="line1">
              <span class="title ellipsis">
                <span v-for="(s, i) in segments(titleOf(a))" :key="i" :class="{ hit: s.hit }">{{ s.text }}</span>
              </span>
              <span class="badges">
                <template v-for="b in badges(a)" :key="b">
                  <Icon v-if="b === 'fav'" class="fav" name="star-filled" :size="14" />
                  <span v-else-if="b === 'dup'" class="badge badge-warn">重复</span>
                  <span v-else class="badge badge-danger">弱</span>
                </template>
              </span>
            </div>
            <div class="line2">
              <span class="sub">
                <span v-for="(s, i) in segments(subOf(a))" :key="i" :class="{ hit: s.hit }">{{ s.text }}</span>
              </span>
              <span class="sep">·</span>
              <span class="time">{{ relativeTime(a.updatedAt) }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <footer class="hints">
      <span v-if="selectedAccount">
        <kbd>Enter</kbd> 复制密码 · <kbd>⇧Enter</kbd> 复制账号 · <kbd>Ctrl E</kbd> 编辑 · <kbd>Ctrl ⌫</kbd> 删除
      </span>
      <span v-else><kbd>↑↓</kbd> 选择 · <kbd>Ctrl K</kbd> 搜索 · <kbd>Ctrl N</kbd> 新增</span>
    </footer>
  </aside>
</template>

<style scoped>
.col {
  flex: 1;
  min-width: 320px;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  overflow: hidden;
}

/* ---------- 顶部 ---------- */
.head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  padding: 16px 18px 10px;
}
.heading { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.head-title {
  font-size: var(--fs-lg);
  font-weight: 500;
  color: var(--text-1);
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.head-count {
  flex: none;
  font-family: var(--font-mono);
  font-size: var(--fs-micro);
  font-weight: 450;
  font-variant-numeric: tabular-nums;
  color: var(--text-4);
}

/* ---------- 搜索 ---------- */
.head-add {
  flex: none;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-sm);
  color: var(--text-2);
  border: 1px solid var(--line-strong);
  transition: color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out);
}
.head-add:hover { color: var(--text-1); border-color: var(--line-emphasis); background: var(--bg-hover); }
.subhead { flex: none; padding: 0 18px 10px; }
.search-wrap { position: relative; }
.search-wrap :deep(input) { padding-right: 24px; }
.clear {
  position: absolute;
  top: 50%;
  right: 5px;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform: translateY(-50%);
  border-radius: var(--r-xs);
  color: var(--text-3);
  transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out);
}
.clear:hover { color: var(--text-1); background: var(--bg-raised); }
.meta {
  display: flex; align-items: center; justify-content: space-between;
  gap: var(--s-5); height: 18px; margin-top: var(--s-3);
  font-family: var(--font-mono); font-size: var(--fs-micro); color: var(--text-3);
}
.meta-left { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.meta-clear {
  flex: none;
  font: inherit;
  color: var(--text-4);
  transition: color var(--dur-1) var(--ease-out);
}
.meta-clear:hover { color: var(--copper-text); }

/* ---------- 列表 ---------- */
.list { flex: 1; min-height: 0; overflow-y: auto; padding-bottom: 8px; }
/* 容器本身不画框：选中行左侧 2px 铜条已承担焦点指示（ARIA listbox 惯例）。
   键盘进入时只把选中行底色加深一档，避免整列被围一圈线。 */
.list:focus,
.list:focus-visible { outline: none; box-shadow: none; }
.list:focus-visible .row.selected { background: var(--bg-active); }

.row {
  height: 52px; padding: 0 16px 0 18px;
  display: flex; align-items: center; gap: 12px;
  border-radius: 0; background: transparent;
  box-shadow: inset 0 -1px 0 var(--line);
  transition: background-color var(--dur-1) var(--ease-out);
  cursor: default;
}
.row:hover { background: var(--bg-hover); }
.row.selected {
  background: var(--bg-selected);
  box-shadow: inset 2px 0 0 var(--copper), inset 0 -1px 0 var(--line);
}
.row-icon { flex: none; opacity: 0.8; }
.body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.line1 { display: flex; align-items: center; gap: 8px; min-width: 0; }
.title {
  flex: 1; min-width: 0;
  font-size: var(--fs-base); font-weight: 400; color: var(--text-1);
}
.row.selected .title { font-weight: 500; }
.badges { flex: none; display: flex; align-items: center; gap: var(--s-3); }
.fav { display: inline-flex; color: var(--copper); }
.badge {
  font-size: var(--fs-micro); line-height: 1;
  letter-spacing: 0.02em; white-space: nowrap;
}
.badge-warn { color: var(--warning); }
.badge-danger { color: var(--danger); }
.line2 {
  display: flex; align-items: center; gap: 5px; min-width: 0;
  font-size: var(--fs-meta); color: var(--text-3);
}
.sub {
  min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  font-family: var(--font-mono); font-variant-numeric: tabular-nums;
}
.sep { flex: none; color: var(--text-4); }
.time { flex: none; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.hit { background: var(--copper-soft); color: var(--copper-text); border-radius: 2px; }

/* ---------- 空态 / 内联提示 ---------- */
.empty { padding: 24px; display: flex; flex-direction: column; align-items: flex-start; }
.empty-eyebrow {
  font-size: var(--fs-micro); font-weight: 500; line-height: 1;
  letter-spacing: var(--tracking-label); color: var(--text-4);
}
.empty-desc {
  margin-top: 10px; max-width: 248px;
  font-size: var(--fs-sm); line-height: 1.62; color: var(--text-2);
}
.empty-btn { margin-top: 16px; }

.norow {
  height: 52px; padding: 0 16px 0 18px;
  display: flex; align-items: center; justify-content: space-between; gap: var(--s-5);
  box-shadow: inset 0 -1px 0 var(--line);
}
.norow-text {
  min-width: 0; font-size: var(--fs-sm); color: var(--text-2);
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.norow .norow-btn { flex: none; color: var(--copper-text); }
.norow .norow-btn:hover { color: var(--copper-text); background: var(--copper-soft); }

/* ---------- 底部提示条 ---------- */
.hints {
  flex: none; height: 26px; padding: 0 18px;
  display: flex; align-items: center;
  border-top: 1px solid var(--line);
  font-family: var(--font-mono); font-size: var(--fs-micro); letter-spacing: 0.01em;
  color: var(--text-3);
  white-space: nowrap; overflow: hidden;
}
.hints kbd { font: inherit; color: var(--text-2); letter-spacing: 0; }
</style>
