import type {
  Account,
  AccountInput,
  Category,
  Settings,
  PasswordOptions,
  SyncStatus,
  SyncResult,
  ImportResult,
  UpdateStatus
} from './types'

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface Api {
  hasVault(): Promise<boolean>
  setupVault(password: string): Promise<void>
  unlock(password: string): Promise<boolean>
  lock(): Promise<void>
  isUnlocked(): Promise<boolean>
  changePassword(oldPwd: string, newPwd: string): Promise<boolean>
  getVaultPath(): Promise<string>

  listAccounts(): Promise<Account[]>
  getAccount(id: string): Promise<Account | null>
  addAccount(input: AccountInput): Promise<Account>
  updateAccount(id: string, input: Partial<AccountInput>): Promise<Account>
  deleteAccount(id: string): Promise<void>
  toggleFavorite(id: string): Promise<Account>

  listCategories(): Promise<Category[]>
  addCategory(name: string, icon: string, color: string): Promise<Category>
  updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>): Promise<Category>
  deleteCategory(id: string): Promise<void>

  getSettings(): Promise<Settings>
  updateSettings(patch: Partial<Settings>): Promise<Settings>

  copy(text: string, secret?: boolean): Promise<number>
  clearClipboard(): Promise<boolean>
  generatePassword(opts: PasswordOptions): Promise<string>
  passwordStrength(pwd: string): Promise<number>
  passwordAnalysis(pwd: string): Promise<{ score: number; suggestions: string[] }>

  exportEncrypted(destPath?: string): Promise<string>
  importEncrypted(srcPath: string): Promise<boolean>
  exportPlaintext(destPath: string, format: 'json' | 'csv'): Promise<string>
  importPlaintext(srcPath: string, format: 'json' | 'csv' | 'txt'): Promise<ImportResult>
  exportTxtTemplate(destPath: string): Promise<string>
  getPathForFile(file: File): string
  chooseDir(): Promise<string | null>
  chooseSave(title: string, defaultName: string, filters: FileFilter[]): Promise<string | null>
  chooseOpen(title: string, filters: FileFilter[]): Promise<string | null>

  syncStatus(): Promise<SyncStatus>
  syncNow(): Promise<SyncResult>

  checkUpdate(feedUrl: string): Promise<UpdateStatus>
  downloadUpdate(): Promise<UpdateStatus>
  getUpdateStatus(): Promise<UpdateStatus>
  installUpdate(): Promise<void>
  onUpdateStatus(cb: (s: UpdateStatus) => void): () => void
  onLock(cb: () => void): () => void

  windowMinimize(): Promise<void>
  windowToggleMaximize(): Promise<boolean>
  windowIsMaximized(): Promise<boolean>
  windowClose(): Promise<void>
  onWindowMaximized(cb: (maximized: boolean) => void): () => void
}
