import { reactive, watch, computed } from 'vue'

/**
 * 界面偏好：只存 localStorage，不进加密金库。
 * 这样锁屏 / 首次设置阶段也能按用户选择的界面渲染（金库锁定时读不到 settings）。
 */
export type UiMode = 'classic' | 'studio'
export type StudioTheme = 'light' | 'dark' | 'system'
export type StudioLayout = 'grid' | 'list'
export type StudioSort = 'updated' | 'title' | 'created' | 'category'

interface UiPrefs {
  mode: UiMode
  theme: StudioTheme
  layout: StudioLayout
  sort: StudioSort
  /** 工作室：是否显示顶部安全概览 */
  showHealth: boolean
}

const KEY = 'mamba.ui.v1'

const DEFAULTS: UiPrefs = {
  mode: 'classic',
  theme: 'light',
  layout: 'grid',
  sort: 'updated',
  showHealth: true
}

function load(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<UiPrefs>
    return { ...DEFAULTS, ...parsed }
  } catch {
    return { ...DEFAULTS }
  }
}

export const ui = reactive<UiPrefs>(load())

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const systemDark = reactive({ value: media?.matches ?? false })
media?.addEventListener('change', (e) => {
  systemDark.value = e.matches
})

/** 实际生效的明暗：经典界面恒为暗色 */
export const effectiveTheme = computed<'light' | 'dark'>(() => {
  if (ui.mode === 'classic') return 'dark'
  if (ui.theme === 'system') return systemDark.value ? 'dark' : 'light'
  return ui.theme
})

function apply(): void {
  const root = document.documentElement
  root.dataset.ui = ui.mode
  root.dataset.theme = effectiveTheme.value
}

watch(
  () => ({ ...ui }),
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      /* 存储不可用时静默降级 */
    }
  },
  { deep: true }
)
watch(effectiveTheme, apply)
watch(() => ui.mode, apply)
apply()

export function setUiMode(mode: UiMode): void {
  ui.mode = mode
}

/** 工作室顶栏的明暗快捷切换：light ⇄ dark（system 视为当前生效值再取反） */
export function toggleStudioTheme(): void {
  ui.theme = effectiveTheme.value === 'dark' ? 'light' : 'dark'
}
