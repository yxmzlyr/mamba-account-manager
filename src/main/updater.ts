import { app } from 'electron'
import type { UpdateStatus } from '../shared/types'
import { BUILTIN_UPDATE_URL } from '../shared/types'

type OnStatus = (status: UpdateStatus) => void

let onStatus: OnStatus | null = null
let cachedUpdater: any = null
let currentFeedUrl = ''

async function getUpdater(): Promise<any | null> {
  if (!app.isPackaged) return null
  if (cachedUpdater) return cachedUpdater
  try {
    const mod = await import('electron-updater')
    cachedUpdater = mod.autoUpdater
    cachedUpdater.autoDownload = false
    cachedUpdater.autoInstallOnAppQuit = true
    cachedUpdater.on('checking-for-update', () => emit({ state: 'checking' }))
    cachedUpdater.on('update-available', (info: any) =>
      emit({ state: 'available', version: info?.version })
    )
    cachedUpdater.on('update-not-available', () => emit({ state: 'not-available' }))
    cachedUpdater.on('download-progress', (p: any) =>
      emit({ state: 'downloading', percent: Math.round(p?.percent ?? 0) })
    )
    cachedUpdater.on('update-downloaded', (info: any) =>
      emit({ state: 'downloaded', version: info?.version })
    )
    cachedUpdater.on('error', (err: Error) =>
      emit({ state: 'error', message: err?.message || String(err) })
    )
    return cachedUpdater
  } catch {
    return null
  }
}

function emit(status: UpdateStatus): void {
  if (onStatus) onStatus(status)
}

export function initUpdater(cb: OnStatus): void {
  onStatus = cb
}

function applyFeedUrl(updater: any, url: string): void {
  if (!url) return
  if (url === currentFeedUrl) return
  updater.setFeedURL({ provider: 'generic', url })
  currentFeedUrl = url
}

export async function checkForUpdates(feedUrl: string): Promise<UpdateStatus> {
  const updater = await getUpdater()
  if (!updater) {
    const s: UpdateStatus = { state: 'error', message: '开发模式下无法检查更新，请使用打包后的版本' }
    emit(s)
    return s
  }
  // 留空时回退到内置更新源，无需手动输入
  const url = (feedUrl || BUILTIN_UPDATE_URL).trim()
  // 只有仍是占位地址时才拦截；真实的 GitHub / 自建地址正常走网络检查
  if (url.includes('example.com')) {
    const s: UpdateStatus = {
      state: 'error',
      message: '更新源仍是占位地址，请在设置里填入实际更新源地址'
    }
    emit(s)
    return s
  }
  try {
    applyFeedUrl(updater, url)
    const result = await updater.checkForUpdates()
    if (result && result.updateInfo && result.updateInfo.version) {
      await updater.downloadUpdate()
      return { state: 'downloading', version: result.updateInfo.version }
    }
    const s: UpdateStatus = { state: 'not-available' }
    emit(s)
    return s
  } catch (err: any) {
    const s: UpdateStatus = { state: 'error', message: err?.message || String(err) }
    emit(s)
    return s
  }
}

export function installUpdate(): void {
  if (!cachedUpdater) return
  cachedUpdater.quitAndInstall(false, true)
}
