import { reactive, computed } from 'vue'
import type { Account, Category, Settings } from '../../shared/types'

/** 'all' | 'favorite' | 分类 id | 审计视图 id */
export type ViewFilter = string

export const AUDIT = {
  duplicate: 'audit-duplicate',
  weak: 'audit-weak',
  stale: 'audit-stale'
} as const

export type AuditKey = keyof typeof AUDIT

/** 超过该天数未更新视为「长期未更新」 */
export const STALE_DAYS = 180
/** 短于该长度视为弱密码 */
export const WEAK_LEN = 8

interface AppState {
  ready: boolean
  initialized: boolean
  unlocked: boolean
  accounts: Account[]
  categories: Category[]
  settings: Settings | null
  search: string
  filter: ViewFilter
  selectedId: string | null
  loading: boolean
}

export const state = reactive<AppState>({
  ready: false,
  initialized: false,
  unlocked: false,
  accounts: [],
  categories: [],
  settings: null,
  search: '',
  filter: 'all',
  selectedId: null,
  loading: false
})

export function categoryById(id: string): Category | undefined {
  return state.categories.find((c) => c.id === id)
}

export function accountById(id: string | null): Account | null {
  if (!id) return null
  return state.accounts.find((a) => a.id === id) ?? null
}

function matchSearch(a: Account, q: string): boolean {
  return [a.title, a.username, a.email, a.phone, a.note, a.url, a.tags.join(' ')]
    .join(' ')
    .toLowerCase()
    .includes(q)
}

/** 审计：重复密码 / 弱密码 / 长期未更新。全部由本地数据算出，无需新 IPC。 */
export const audit = computed(() => {
  const now = Date.now()
  const byPassword = new Map<string, string[]>()
  for (const a of state.accounts) {
    if (!a.password) continue
    const bucket = byPassword.get(a.password)
    if (bucket) bucket.push(a.id)
    else byPassword.set(a.password, [a.id])
  }
  const dupGroups = [...byPassword.values()].filter((g) => g.length > 1)
  const dupIds = dupGroups.flat()
  const weakIds = state.accounts
    .filter((a) => a.password.length > 0 && a.password.length < WEAK_LEN)
    .map((a) => a.id)
  const staleIds = state.accounts
    .filter((a) => now - a.updatedAt > STALE_DAYS * 86_400_000)
    .map((a) => a.id)

  return {
    duplicate: { groups: dupGroups.length, count: dupIds.length, ids: dupIds },
    weak: { groups: 0, count: weakIds.length, ids: weakIds },
    stale: { groups: 0, count: staleIds.length, ids: staleIds }
  }
})

export const stats = computed(() => ({
  accounts: state.accounts.length,
  favorites: state.accounts.filter((a) => a.favorite).length,
  categories: state.categories.length
}))

/** 最近改动（全局，不受筛选影响） */
export const recentlyUpdated = computed<Account[]>(() =>
  [...state.accounts].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5)
)

function auditIds(filter: ViewFilter): string[] | null {
  if (filter === AUDIT.duplicate) return audit.value.duplicate.ids
  if (filter === AUDIT.weak) return audit.value.weak.ids
  if (filter === AUDIT.stale) return audit.value.stale.ids
  return null
}

export const filteredAccounts = computed<Account[]>(() => {
  let list = state.accounts
  const auditSet = auditIds(state.filter)
  if (auditSet) {
    const set = new Set(auditSet)
    list = list.filter((a) => set.has(a.id))
  } else if (state.filter === 'favorite') {
    list = list.filter((a) => a.favorite)
  } else if (state.filter !== 'all') {
    list = list.filter((a) => a.categoryId === state.filter)
  }
  const q = state.search.trim().toLowerCase()
  if (q) list = list.filter((a) => matchSearch(a, q))
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt)
})

/** 当前视图的标题与描述 */
export const viewMeta = computed(() => {
  const q = state.search.trim()
  const base = { count: filteredAccounts.value.length, searching: !!q }
  if (state.filter === AUDIT.duplicate) return { ...base, title: '重复密码', hint: `同密码被多个账号复用` }
  if (state.filter === AUDIT.weak) return { ...base, title: '弱密码', hint: `长度短于 ${WEAK_LEN} 位` }
  if (state.filter === AUDIT.stale) return { ...base, title: '长期未更新', hint: `超过 ${STALE_DAYS} 天未修改` }
  if (state.filter === 'favorite') return { ...base, title: '收藏', hint: '标星的账号' }
  if (state.filter === 'all') return { ...base, title: '全部账号', hint: '按最近改动排序' }
  const cat = categoryById(state.filter)
  return { ...base, title: cat?.name ?? '账号', hint: '按最近改动排序' }
})

export const selectedAccount = computed(() => accountById(state.selectedId))

export async function init(): Promise<void> {
  state.initialized = await window.api.hasVault()
  state.ready = true
}

export async function unlock(password: string): Promise<boolean> {
  const ok = await window.api.unlock(password)
  if (ok) {
    await refreshData()
    state.unlocked = true
  }
  return ok
}

export async function lock(): Promise<void> {
  await window.api.lock()
  state.unlocked = false
  state.accounts = []
  state.categories = []
  state.settings = null
  state.selectedId = null
  state.search = ''
  state.filter = 'all'
}

export async function refreshData(): Promise<void> {
  state.loading = true
  try {
    const [accounts, categories, settings] = await Promise.all([
      window.api.listAccounts(),
      window.api.listCategories(),
      window.api.getSettings()
    ])
    state.accounts = accounts
    state.categories = categories
    state.settings = settings
    // 保持选中；被删则退到相邻行
    if (state.selectedId && !accounts.some((a) => a.id === state.selectedId)) {
      const list = filteredAccounts.value
      state.selectedId = list[0]?.id ?? null
    }
  } finally {
    state.loading = false
  }
}

export function selectAccount(id: string | null): void {
  state.selectedId = id
}

export function setFilter(filter: ViewFilter): void {
  state.filter = filter
  if (!filteredAccounts.value.some((a) => a.id === state.selectedId)) {
    state.selectedId = filteredAccounts.value[0]?.id ?? null
  }
}

/** 列表内移动选中项 */
export function moveSelection(delta: number): void {
  const list = filteredAccounts.value
  if (list.length === 0) return
  const idx = list.findIndex((a) => a.id === state.selectedId)
  const next = idx === -1 ? 0 : Math.min(list.length - 1, Math.max(0, idx + delta))
  state.selectedId = list[next].id
}

export function selectEdge(edge: 'first' | 'last'): void {
  const list = filteredAccounts.value
  if (list.length === 0) return
  state.selectedId = edge === 'first' ? list[0].id : list[list.length - 1].id
}

/** 设置某项后的本地同步（避免整库刷新导致闪烁） */
export function patchSettings(patch: Partial<Settings>): void {
  if (state.settings) state.settings = { ...state.settings, ...patch }
}
