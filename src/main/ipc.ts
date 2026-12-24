import { ipcMain, dialog, BrowserWindow } from 'electron'
import { store } from './store'
import { copyText, clearClipboardNow } from './clipboard'
import { generatePassword, passwordStrength, passwordAnalysis } from './vault'
import { getSyncStatus, syncNow } from './sync'
import { applyContentProtection } from './privacy'
import {
  exportEncryptedBackup,
  importEncryptedBackup,
  exportPlaintext,
  importPlaintext,
  exportTxtTemplate
} from './backup'
import { checkForUpdates, downloadUpdate, getUpdateStatus, installUpdate } from './updater'
import { vaultPath, defaultBackupDir } from './paths'
import type { AccountInput, PasswordOptions, Settings, UpdateStatus } from '../shared/types'

let lastActivity = Date.now()

export function touch(): void {
  lastActivity = Date.now()
}

export function getLastActivity(): number {
  return lastActivity
}

/** 包装器：统一记录活跃时间并剥离 event。 */
function handle<T>(channel: string, fn: (...args: any[]) => T | Promise<T>): void {
  ipcMain.handle(channel, async (_event, ...args) => {
    touch()
    return fn(...args)
  })
}

export function registerIpc(): void {
  // ---------- 金库生命周期 ----------
  handle('vault:has', () => store.hasVaultFile())
  handle('vault:setup', (password: string) => store.setup(password))
  handle('vault:unlock', (password: string) => {
    try {
      return store.unlock(password)
    } catch {
      return false
    }
  })
  handle('vault:isUnlocked', () => store.isUnlocked())
  handle('vault:lock', () => store.lock())
  handle('vault:changePassword', (oldPwd: string, newPwd: string) => {
    try {
      return store.changeMasterPassword(oldPwd, newPwd)
    } catch {
      return false
    }
  })
  handle('vault:path', () => vaultPath())

  // ---------- 账号 ----------
  handle('accounts:list', () => store.listAccounts())
  handle('accounts:get', (id: string) => store.getAccount(id))
  handle('accounts:add', (input: AccountInput) => store.addAccount(input))
  handle('accounts:update', (id: string, input: Partial<AccountInput>) => store.updateAccount(id, input))
  handle('accounts:delete', (id: string) => store.deleteAccount(id))
  handle('accounts:toggleFavorite', (id: string) => store.toggleFavorite(id))

  // ---------- 分类 ----------
  handle('categories:list', () => store.listCategories())
  handle('categories:add', (name: string, icon: string, color: string) => store.addCategory(name, icon, color))
  handle('categories:update', (id: string, patch: Record<string, string>) => store.updateCategory(id, patch as any))
  handle('categories:delete', (id: string) => store.deleteCategory(id))

  // ---------- 设置 ----------
  handle('settings:get', () => store.getSettings())
  handle('settings:update', (patch: Partial<Settings>) => {
    const next = store.updateSettings(patch)
    // 隐私模式是窗口级能力，改完要立刻作用到现有窗口
    if (typeof patch.privacyMode === 'boolean') applyContentProtection(patch.privacyMode)
    return next
  })

  // ---------- 工具 ----------
  handle('clipboard:copy', (text: string, secret: boolean) => copyText(String(text ?? ''), Boolean(secret)))
  handle('clipboard:clear', () => clearClipboardNow())
  handle('password:generate', (opts: PasswordOptions) => generatePassword(opts))
  handle('password:strength', (pwd: string) => passwordStrength(pwd))
  handle('password:analyze', (pwd: string) => passwordAnalysis(pwd))

  // ---------- 备份 / 导入导出 ----------
  handle('backup:exportEncrypted', (destPath?: string) => exportEncryptedBackup(destPath))
  handle('backup:importEncrypted', (srcPath: string) => {
    importEncryptedBackup(srcPath)
    return true
  })
  handle('backup:exportPlaintext', (destPath: string, format: 'json' | 'csv') => exportPlaintext(destPath, format))
  handle('backup:importPlaintext', (srcPath: string, format: 'json' | 'csv' | 'txt') => importPlaintext(srcPath, format))
  handle('backup:exportTxtTemplate', (destPath: string) => exportTxtTemplate(destPath))

  // ---------- 文件对话框 ----------
  handle('dialog:chooseDir', async () => {
    const win = BrowserWindow.getFocusedWindow() ?? undefined
    const opts = { title: '选择云同步目录（可选云盘同步文件夹）', properties: ['openDirectory', 'createDirectory'] as any[] }
    const r = win ? await dialog.showOpenDialog(win, opts as any) : await dialog.showOpenDialog(opts as any)
    return r.canceled || !r.filePaths.length ? null : r.filePaths[0]
  })

  handle('dialog:chooseSave', async (title: string, defaultName: string, filters: any[]) => {
    const win = BrowserWindow.getFocusedWindow() ?? undefined
    const opts = { title, defaultPath: `${defaultBackupDir()}\\${defaultName}`, filters }
    const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    return r.canceled || !r.filePath ? null : r.filePath
  })

  handle('dialog:chooseOpen', async (title: string, filters: any[]) => {
    const win = BrowserWindow.getFocusedWindow() ?? undefined
    const opts = { title, properties: ['openFile'], filters }
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    return r.canceled || !r.filePaths.length ? null : r.filePaths[0]
  })

  // ---------- 同步 ----------
  handle('sync:status', () => getSyncStatus())
  handle('sync:now', () => syncNow())

  // ---------- 更新 ----------
  handle('updater:check', (feedUrl: string) => checkForUpdates(feedUrl))
  handle('updater:download', () => downloadUpdate())
  handle('updater:status', () => getUpdateStatus())
  handle('updater:install', () => installUpdate())
}

/** 把更新状态推送回渲染层。 */
export function sendUpdateStatus(win: BrowserWindow, status: UpdateStatus): void {
  if (!win.isDestroyed()) win.webContents.send('update:status', status)
}
