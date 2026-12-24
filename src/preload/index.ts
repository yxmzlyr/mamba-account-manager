import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Api } from '../shared/api'

const api: Api = {
  hasVault: () => ipcRenderer.invoke('vault:has'),
  setupVault: (password) => ipcRenderer.invoke('vault:setup', password),
  unlock: (password) => ipcRenderer.invoke('vault:unlock', password),
  lock: () => ipcRenderer.invoke('vault:lock'),
  isUnlocked: () => ipcRenderer.invoke('vault:isUnlocked'),
  changePassword: (oldPwd, newPwd) => ipcRenderer.invoke('vault:changePassword', oldPwd, newPwd),
  getVaultPath: () => ipcRenderer.invoke('vault:path'),

  listAccounts: () => ipcRenderer.invoke('accounts:list'),
  getAccount: (id) => ipcRenderer.invoke('accounts:get', id),
  addAccount: (input) => ipcRenderer.invoke('accounts:add', input),
  updateAccount: (id, input) => ipcRenderer.invoke('accounts:update', id, input),
  deleteAccount: (id) => ipcRenderer.invoke('accounts:delete', id),
  toggleFavorite: (id) => ipcRenderer.invoke('accounts:toggleFavorite', id),

  listCategories: () => ipcRenderer.invoke('categories:list'),
  addCategory: (name, icon, color) => ipcRenderer.invoke('categories:add', name, icon, color),
  updateCategory: (id, patch) => ipcRenderer.invoke('categories:update', id, patch),
  deleteCategory: (id) => ipcRenderer.invoke('categories:delete', id),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),

  copy: (text, secret) => ipcRenderer.invoke('clipboard:copy', text, secret),
  clearClipboard: () => ipcRenderer.invoke('clipboard:clear'),
  generatePassword: (opts) => ipcRenderer.invoke('password:generate', opts),
  passwordStrength: (pwd) => ipcRenderer.invoke('password:strength', pwd),
  passwordAnalysis: (pwd) => ipcRenderer.invoke('password:analyze', pwd),

  exportEncrypted: (destPath) => ipcRenderer.invoke('backup:exportEncrypted', destPath),
  importEncrypted: (srcPath) => ipcRenderer.invoke('backup:importEncrypted', srcPath),
  exportPlaintext: (destPath, format) => ipcRenderer.invoke('backup:exportPlaintext', destPath, format),
  importPlaintext: (srcPath, format) => ipcRenderer.invoke('backup:importPlaintext', srcPath, format),
  exportTxtTemplate: (destPath) => ipcRenderer.invoke('backup:exportTxtTemplate', destPath),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  chooseDir: () => ipcRenderer.invoke('dialog:chooseDir'),
  chooseSave: (title, defaultName, filters) => ipcRenderer.invoke('dialog:chooseSave', title, defaultName, filters),
  chooseOpen: (title, filters) => ipcRenderer.invoke('dialog:chooseOpen', title, filters),

  syncStatus: () => ipcRenderer.invoke('sync:status'),
  syncNow: () => ipcRenderer.invoke('sync:now'),

  checkUpdate: (feedUrl) => ipcRenderer.invoke('updater:check', feedUrl),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  getUpdateStatus: () => ipcRenderer.invoke('updater:status'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),

  onUpdateStatus: (cb) => {
    const handler = (_e: unknown, s: never) => cb(s)
    ipcRenderer.on('update:status', handler)
    return () => ipcRenderer.removeListener('update:status', handler)
  },
  onLock: (cb) => {
    const handler = () => cb()
    ipcRenderer.on('app:locked', handler)
    return () => ipcRenderer.removeListener('app:locked', handler)
  },

  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
  windowIsMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  onWindowMaximized: (cb) => {
    const handler = (_e: unknown, maximized: boolean) => cb(maximized)
    ipcRenderer.on('window:maximized', handler)
    return () => ipcRenderer.removeListener('window:maximized', handler)
  }
}

contextBridge.exposeInMainWorld('api', api)
