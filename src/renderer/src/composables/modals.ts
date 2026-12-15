import { reactive, computed } from 'vue'
import { state, filteredAccounts, refreshData, lock, selectAccount } from './store'
import type { Account, Category } from '../../../shared/types'

/**
 * 两套界面共享的弹窗状态与动作。
 * 经典 MainView 与工作室 StudioView 都通过 <ModalHost /> 渲染同一组弹窗。
 */
interface ModalState {
  form: boolean
  editing: Account | null
  category: boolean
  categoryEditing: Category | null
  sync: boolean
  backup: boolean
  settings: boolean
  pendingDelete: Account | null
  /** 工作室专属：命令面板 */
  palette: boolean
}

export const modals = reactive<ModalState>({
  form: false,
  editing: null,
  category: false,
  categoryEditing: null,
  sync: false,
  backup: false,
  settings: false,
  pendingDelete: null,
  palette: false
})

export const anyModal = computed(
  () =>
    modals.form ||
    modals.category ||
    modals.sync ||
    modals.backup ||
    modals.settings ||
    modals.palette ||
    !!modals.pendingDelete
)

export function addAccount(): void {
  modals.editing = null
  modals.form = true
}

export function editAccount(a: Account): void {
  modals.editing = a
  modals.form = true
}

export function addCategory(): void {
  modals.categoryEditing = null
  modals.category = true
}

export function askRemove(a: Account): void {
  modals.pendingDelete = a
}

export function openSettings(): void {
  modals.settings = true
}

export function openSync(): void {
  modals.sync = true
}

export function openBackup(): void {
  modals.backup = true
}

export async function toggleFavorite(a: Account): Promise<void> {
  await window.api.toggleFavorite(a.id)
  await refreshData()
}

export async function doDelete(): Promise<void> {
  const a = modals.pendingDelete
  if (!a) return
  const list = filteredAccounts.value
  const idx = list.findIndex((x) => x.id === a.id)
  const wasSelected = state.selectedId === a.id
  const neighbor = wasSelected ? (list[idx + 1] ?? list[idx - 1] ?? null) : null

  await window.api.deleteAccount(a.id)
  modals.pendingDelete = null
  if (wasSelected) state.selectedId = null
  await refreshData()
  if (neighbor && state.accounts.some((x) => x.id === neighbor.id)) selectAccount(neighbor.id)
}

export async function lockNow(): Promise<void> {
  closeAll()
  await lock()
}

export function closeAll(): void {
  modals.form = false
  modals.category = false
  modals.sync = false
  modals.backup = false
  modals.settings = false
  modals.palette = false
  modals.pendingDelete = null
}

/** 逐层关闭最上层弹窗，返回是否关掉了东西 */
export function closeTop(): boolean {
  if (modals.pendingDelete) {
    modals.pendingDelete = null
    return true
  }
  if (modals.palette) {
    modals.palette = false
    return true
  }
  if (modals.form) {
    modals.form = false
    return true
  }
  if (modals.category) {
    modals.category = false
    return true
  }
  if (modals.sync) {
    modals.sync = false
    return true
  }
  if (modals.backup) {
    modals.backup = false
    return true
  }
  if (modals.settings) {
    modals.settings = false
    return true
  }
  return false
}

export function isEditable(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

interface GlobalKeyOptions {
  /** Ctrl K 的行为：经典 = 聚焦搜索框；工作室 = 打开命令面板 */
  onSearch: () => void
  /** 没有弹窗可关时 Esc 的兜底行为 */
  onEscape?: () => boolean
}

/** 两套界面共用的全局快捷键 */
export function handleGlobalKey(e: KeyboardEvent, opts: GlobalKeyOptions): void {
  const mod = e.metaKey || e.ctrlKey
  const key = e.key.toLowerCase()

  // 输入容器自行处理键盘：搜索框的 Esc 由各自组件清空，弹窗的 Esc / Ctrl Enter 由 BModal 处理
  if (isEditable(e.target)) return

  if (e.key === 'Escape') {
    if (closeTop()) return
    if (opts.onEscape?.()) return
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
    opts.onSearch()
    return
  }

  const selected = state.accounts.find((x) => x.id === state.selectedId)
  if (key === 'n') {
    e.preventDefault()
    addAccount()
  } else if (key === 'e') {
    e.preventDefault()
    if (selected) editAccount(selected)
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault()
    if (selected) askRemove(selected)
  } else if (key === 'l') {
    e.preventDefault()
    void lockNow()
  } else if (e.key === ',') {
    e.preventDefault()
    openSettings()
  }
}
