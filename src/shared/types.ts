// 共享数据契约：主进程与渲染层共同遵守的类型定义

/** 内置分类 id */
export const BUILTIN_CATEGORY_IDS = ['platform', 'game', 'other'] as const
export type BuiltinCategoryId = (typeof BUILTIN_CATEGORY_IDS)[number]

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  builtin: boolean
  order: number
  createdAt: number
}

export interface Account {
  id: string
  categoryId: string
  title: string
  username: string
  password: string
  url: string
  email: string
  phone: string
  note: string
  tags: string[]
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export interface Settings {
  autoLockMinutes: number
  clipboardClearSeconds: number
  /** 隐私模式：开启后窗口禁止被截图/录屏（默认关闭，否则自己也截不了图） */
  privacyMode: boolean
  syncEnabled: boolean
  syncDir: string
  autoSync: boolean
  updateAutoCheck: boolean
  updateFeedUrl: string
}

export interface VaultData {
  version: number
  accounts: Account[]
  categories: Category[]
  settings: Settings
}

export type AccountInput = Omit<Account, 'id' | 'createdAt' | 'updatedAt'>

export interface CategoryInput {
  name: string
  icon: string
  color: string
}

export interface PasswordOptions {
  length: number
  upper: boolean
  lower: boolean
  digits: boolean
  symbols: boolean
}

export interface SyncStatus {
  enabled: boolean
  dir: string
  state: 'idle' | 'syncing' | 'synced' | 'error' | 'conflict' | 'disabled'
  message: string
  lastSyncAt: number | null
}

export interface SyncResult {
  ok: boolean
  action: 'pushed' | 'pulled' | 'up-to-date' | 'conflict' | 'error' | 'disabled'
  message: string
}

export interface ImportResult {
  imported: number
  skipped: number
}

export interface UpdateStatus {
  state: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  percent?: number
  message?: string
}

/**
 * 内置更新源地址（单点配置）。
 * 指向 GitHub Releases 的 latest/download 目录，发布时把 latest.yml + 安装包 + blockmap
 * 作为 Release 资产上传即可，无需手动填写地址。
 * 换仓库时只改这一处（electron-builder.yml 的 publish.url 同步）。
 */
export const BUILTIN_UPDATE_URL =
  'https://github.com/yxmzlyr/mamba-account-manager/releases/latest/download/'

export const DEFAULT_SETTINGS: Settings = {
  autoLockMinutes: 5,
  clipboardClearSeconds: 15,
  privacyMode: false,
  syncEnabled: false,
  syncDir: '',
  autoSync: false,
  updateAutoCheck: false,
  updateFeedUrl: BUILTIN_UPDATE_URL
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
