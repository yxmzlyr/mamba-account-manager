<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import Sidebar from './Sidebar.vue'
import AccountList from './AccountList.vue'
import AccountDetail from './AccountDetail.vue'
import ClipboardBar from './ClipboardBar.vue'
import AccountFormModal from './AccountFormModal.vue'
import CategoryModal from './CategoryModal.vue'
import SyncModal from './SyncModal.vue'
import BackupModal from './BackupModal.vue'
import SettingsModal from './SettingsModal.vue'
import ConfirmModal from './ConfirmModal.vue'
import {
  state,
  filteredAccounts,
  refreshData,
  lock,
  selectAccount
} from '../composables/store'
import { clipboardBar } from '../composables/clipboard'
import { useTxtDrop } from '../composables/txtImport'
import type { Account, Category } from '../../shared/types'

const { dragging } = useTxtDrop()

const formOpen = ref(false)
const editing = ref<Account | null>(null)
const categoryOpen = ref(false)
const categoryEditing = ref<Category | null>(null)
const syncOpen = ref(false)
const backupOpen = ref(false)
const settingsOpen = ref(false)
const pendingDelete = ref<Account | null>(null)

const anyModal = computed(
  () => formOpen.value || categoryOpen.value || syncOpen.value || backupOpen.value || settingsOpen.value || !!pendingDelete.value
)

const deleteMessage = computed(
  () => `删除后无法恢复，确定删除「${pendingDelete.value?.title || '未命名'}」？`
)

function addAccount(): void {
  editing.value = null
  formOpen.value = true
}

function editAccount(a: Account): void {
  editing.value = a
  formOpen.value = true
}

function addCategory(): void {
  categoryEditing.value = null
  categoryOpen.value = true
}

function askRemove(a: Account): void {
  pendingDelete.value = a
}

async function toggleFavorite(a: Account): Promise<void> {
  await window.api.toggleFavorite(a.id)
  await refreshData()
}

async function doDelete(): Promise<void> {
  const a = pendingDelete.value
  if (!a) return
  const list = filteredAccounts.value
  const idx = list.findIndex((x) => x.id === a.id)
  const wasSelected = state.selectedId === a.id
  const neighbor = wasSelected ? (list[idx + 1] ?? list[idx - 1] ?? null) : null

  await window.api.deleteAccount(a.id)
  pendingDelete.value = null
  if (wasSelected) state.selectedId = null
  await refreshData()
  if (neighbor && state.accounts.some((x) => x.id === neighbor.id)) selectAccount(neighbor.id)
}

async function onLock(): Promise<void> {
  await lock()
}

function closeTop(): boolean {
  if (pendingDelete.value) {
    pendingDelete.value = null
    return true
  }
  if (formOpen.value) {
    formOpen.value = false
    return true
  }
  if (categoryOpen.value) {
    categoryOpen.value = false
    return true
  }
  if (syncOpen.value) {
    syncOpen.value = false
    return true
  }
  if (backupOpen.value) {
    backupOpen.value = false
    return true
  }
  if (settingsOpen.value) {
    settingsOpen.value = false
    return true
  }
  return false
}

function isEditable(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function onKeydown(e: KeyboardEvent): void {
  const mod = e.metaKey || e.ctrlKey
  const key = e.key.toLowerCase()

  // 输入容器自行处理键盘：搜索框的 Esc 由列表清空，弹窗的 Esc / Ctrl Enter 由 BModal 处理
  if (isEditable(e.target)) return

  if (e.key === 'Escape') {
    if (closeTop()) return
    if (state.search) {
      state.search = ''
      return
    }
    if (state.selectedId) selectAccount(null)
    return
  }

  if (!mod) return
  if (anyModal.value) return

  if (key === 'k') {
    e.preventDefault()
    window.dispatchEvent(new CustomEvent('focus-search'))
    return
  }

  if (key === 'n') {
    e.preventDefault()
    addAccount()
  } else if (key === 'e') {
    e.preventDefault()
    const a = state.accounts.find((x) => x.id === state.selectedId)
    if (a) editAccount(a)
  } else if (e.key === 'Backspace') {
    // 焦点不在列表时（如刚保存完弹窗）也要能删除选中项
    e.preventDefault()
    const a = state.accounts.find((x) => x.id === state.selectedId)
    if (a) askRemove(a)
  } else if (key === 'l') {
    e.preventDefault()
    onLock()
  } else if (e.key === ',') {
    e.preventDefault()
    settingsOpen.value = true
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="view">
    <div class="main" :class="{ 'with-bar': clipboardBar.visible }">
      <Sidebar
        @add-account="addAccount"
        @add-category="addCategory"
        @open-sync="syncOpen = true"
        @open-backup="backupOpen = true"
        @open-settings="settingsOpen = true"
        @lock="onLock"
      />
      <AccountList @add-account="addAccount" @edit="editAccount" @remove="askRemove" />
      <AccountDetail
        @add-account="addAccount"
        @edit="editAccount"
        @remove="askRemove"
        @toggle-favorite="toggleFavorite"
      />
    </div>

    <ClipboardBar />

    <Transition name="fade">
      <div v-if="dragging" class="drop-mask">
        <span class="drop-tag">松开以导入 TXT 账号文件</span>
        <span class="drop-sub">文件名将作为分类名 · 支持【标题】+ 字段=值</span>
      </div>
    </Transition>

    <AccountFormModal v-if="formOpen" :editing="editing" @close="formOpen = false" />
    <CategoryModal v-if="categoryOpen" :editing="categoryEditing" @close="categoryOpen = false" />
    <SyncModal v-if="syncOpen" @close="syncOpen = false" />
    <BackupModal v-if="backupOpen" @close="backupOpen = false" />
    <SettingsModal v-if="settingsOpen" @close="settingsOpen = false" />

    <ConfirmModal
      v-if="pendingDelete"
      title="删除账号"
      :message="deleteMessage"
      confirm-text="删除"
      @confirm="doDelete"
      @close="pendingDelete = null"
    />
  </div>
</template>

<style scoped>
.view {
  height: 100%;
  width: 100%;
}
.main {
  position: relative;
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: var(--bg-app);
}
.main.with-bar {
  padding-bottom: 36px;
}
.drop-mask {
  position: fixed;
  inset: 0;
  z-index: 1500;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(11, 12, 14, 0.82);
  pointer-events: none;
}
.drop-mask::before {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px dashed var(--copper-line);
  border-radius: var(--r-md);
}
.drop-tag {
  font-size: var(--fs-lg);
  font-weight: 500;
  color: var(--text-1);
}
.drop-sub {
  font-size: var(--fs-meta);
  color: var(--text-3);
}
</style>
