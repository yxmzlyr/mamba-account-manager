import { existsSync, readFileSync, writeFileSync, renameSync } from 'fs'
import type { VaultData, Account, Category, Settings, AccountInput } from '../shared/types'
import { DEFAULT_SETTINGS, createId } from '../shared/types'
import { encryptVault, decryptVault } from './vault'
import { vaultPath } from './paths'

function defaultCategories(): Category[] {
  const now = Date.now()
  return [
    { id: 'platform', name: '平台账号', icon: 'globe', color: '#4f7cff', builtin: true, order: 0, createdAt: now },
    { id: 'game', name: '游戏账号', icon: 'gamepad', color: '#9b5cff', builtin: true, order: 1, createdAt: now },
    { id: 'other', name: '其他', icon: 'folder', color: '#6b7280', builtin: true, order: 2, createdAt: now }
  ]
}

function defaultVault(): VaultData {
  return {
    version: 1,
    accounts: [],
    categories: defaultCategories(),
    settings: { ...DEFAULT_SETTINGS }
  }
}

class VaultStore {
  private data: VaultData | null = null
  private masterPassword: string | null = null

  isUnlocked(): boolean {
    return this.data !== null
  }

  hasVaultFile(): boolean {
    return existsSync(vaultPath())
  }

  /** 首次设置主密码，创建金库。 */
  setup(password: string): void {
    const data = defaultVault()
    this.data = data
    this.masterPassword = password
    this.persist()
  }

  /** 解锁：解密成功后常驻内存。 */
  unlock(password: string): boolean {
    const raw = readFileSync(vaultPath(), 'utf8')
    const data = decryptVault(raw, password)
    this.data = data
    this.masterPassword = password
    return true
  }

  lock(): void {
    this.data = null
    this.masterPassword = null
  }

  getData(): VaultData {
    if (!this.data) throw new Error('金库未解锁')
    return this.data
  }

  changeMasterPassword(oldPassword: string, newPassword: string): boolean {
    if (!this.data || !this.masterPassword) throw new Error('金库未解锁')
    const raw = readFileSync(vaultPath(), 'utf8')
    // 先校验旧密码
    decryptVault(raw, oldPassword)
    this.masterPassword = newPassword
    this.persist()
    return true
  }

  /** 重新加密并原子写入磁盘。 */
  persist(): void {
    if (!this.data || !this.masterPassword) throw new Error('金库未解锁')
    const raw = encryptVault(this.data, this.masterPassword)
    const target = vaultPath()
    const tmp = `${target}.tmp`
    writeFileSync(tmp, raw, 'utf8')
    renameSync(tmp, target)
  }

  /** 从磁盘重新解密加载金库（用于同步拉取后刷新内存）。 */
  reloadFromDisk(): void {
    if (!this.masterPassword) throw new Error('金库未解锁')
    const raw = readFileSync(vaultPath(), 'utf8')
    this.data = decryptVault(raw, this.masterPassword)
  }

  /** 用当前主密码重新加密某个数据对象，用于导出。 */
  encryptWithMaster(data: VaultData): string {
    if (!this.masterPassword) throw new Error('金库未解锁')
    return encryptVault(data, this.masterPassword)
  }

  /** 用当前主密码解密某段密文。 */
  decryptWithMaster(raw: string): VaultData {
    if (!this.masterPassword) throw new Error('金库未解锁')
    return decryptVault(raw, this.masterPassword)
  }

  // ---------- 账号 ----------

  listAccounts(): Account[] {
    return [...this.getData().accounts].sort((a, b) => b.updatedAt - a.updatedAt)
  }

  getAccount(id: string): Account | null {
    return this.getData().accounts.find((a) => a.id === id) ?? null
  }

  addAccount(input: AccountInput): Account {
    const now = Date.now()
    const account: Account = { ...input, id: createId(), createdAt: now, updatedAt: now }
    this.getData().accounts.push(account)
    this.persist()
    return account
  }

  updateAccount(id: string, input: Partial<AccountInput>): Account {
    const data = this.getData()
    const account = data.accounts.find((a) => a.id === id)
    if (!account) throw new Error('账号不存在')
    Object.assign(account, input, { updatedAt: Date.now() })
    this.persist()
    return account
  }

  deleteAccount(id: string): void {
    const data = this.getData()
    data.accounts = data.accounts.filter((a) => a.id !== id)
    this.persist()
  }

  toggleFavorite(id: string): Account {
    const data = this.getData()
    const account = data.accounts.find((a) => a.id === id)
    if (!account) throw new Error('账号不存在')
    account.favorite = !account.favorite
    account.updatedAt = Date.now()
    this.persist()
    return account
  }

  // ---------- 分类 ----------

  listCategories(): Category[] {
    return [...this.getData().categories].sort((a, b) => a.order - b.order)
  }

  addCategory(name: string, icon: string, color: string): Category {
    const data = this.getData()
    const category: Category = {
      id: createId(),
      name,
      icon,
      color,
      builtin: false,
      order: data.categories.length,
      createdAt: Date.now()
    }
    data.categories.push(category)
    this.persist()
    return category
  }

  updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>): Category {
    const data = this.getData()
    const category = data.categories.find((c) => c.id === id)
    if (!category) throw new Error('分类不存在')
    Object.assign(category, patch)
    this.persist()
    return category
  }

  deleteCategory(id: string): void {
    const data = this.getData()
    const category = data.categories.find((c) => c.id === id)
    if (!category || category.builtin) throw new Error('内置分类不可删除')
    // 该分类下的账号移动到「其他」
    data.accounts.forEach((a) => {
      if (a.categoryId === id) a.categoryId = 'other'
    })
    data.categories = data.categories.filter((c) => c.id !== id)
    this.persist()
  }

  // ---------- 设置 ----------

  getSettings(): Settings {
    // 老金库可能缺少新增字段，用默认值兜底
    return { ...DEFAULT_SETTINGS, ...this.getData().settings }
  }

  updateSettings(patch: Partial<Settings>): Settings {
    const data = this.getData()
    data.settings = { ...data.settings, ...patch }
    this.persist()
    return data.settings
  }
}

// 单例
export const store = new VaultStore()
