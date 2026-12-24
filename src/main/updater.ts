import { app } from 'electron'
import type { UpdateStatus } from '../shared/types'
import { BUILTIN_UPDATE_URL } from '../shared/types'

type OnStatus = (status: UpdateStatus) => void

let onStatus: OnStatus | null = null
let cachedUpdater: any = null
let currentFeedUrl = ''
let lastLoadError = ''
let lastStatus: UpdateStatus = { state: 'idle' }

async function getUpdater(): Promise<any | null> {
  if (!app.isPackaged) {
    lastLoadError = '当前是开发版（未打包），自动更新只在安装版生效'
    return null
  }
  if (cachedUpdater) return cachedUpdater
  try {
    const mod: any = await import('electron-updater')
    // ESM 互操作坑：打包后 autoUpdater 常挂在 default 上，
    // 直接取 mod.autoUpdater 会得到 undefined（曾导致误报"开发模式"）
    const autoUpdater = mod.autoUpdater ?? mod.default?.autoUpdater
    if (!autoUpdater) throw new Error('electron-updater 未导出 autoUpdater')
    cachedUpdater = autoUpdater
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
  } catch (err: any) {
    lastLoadError = '自动更新组件加载失败：' + (err?.message || String(err))
    return null
  }
}

function emit(status: UpdateStatus): void {
  lastStatus = status
  if (onStatus) onStatus(status)
}

export function getUpdateStatus(): UpdateStatus {
  return lastStatus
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

function formatUpdateError(err: any): UpdateStatus {
  const raw = err?.message || String(err)
  const isNetwork =
    /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ERR_INTERNET_DISCONNECTED|net::|getaddrinfo/i.test(
      raw
    )
  return {
    state: 'error',
    message: isNetwork
      ? `连不上更新服务器（多半是网络或代理问题）。浏览器能打开 github.com 后再试一次。原始错误：${raw}`
      : raw
  }
}

export async function checkForUpdates(feedUrl: string): Promise<UpdateStatus> {
  const updater = await getUpdater()
  if (!updater) {
    const s: UpdateStatus = {
      state: 'error',
      message: lastLoadError || '自动更新不可用，请使用安装版'
    }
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
    await updater.checkForUpdates()
    if (lastStatus.state === 'checking') {
      emit({ state: 'not-available' })
    }
    return lastStatus
  } catch (err: any) {
    const s = formatUpdateError(err)
    emit(s)
    return s
  }
}

export async function downloadUpdate(): Promise<UpdateStatus> {
  const updater = await getUpdater()
  if (!updater) {
    const s: UpdateStatus = {
      state: 'error',
      message: lastLoadError || '自动更新不可用，请使用安装版'
    }
    emit(s)
    return s
  }
  try {
    emit({ state: 'downloading', percent: 0, version: lastStatus.version })
    await updater.downloadUpdate()
    return lastStatus
  } catch (err: any) {
    const s = formatUpdateError(err)
    emit(s)
    return s
  }
}

export function installUpdate(): void {
  if (!cachedUpdater) return
  cachedUpdater.quitAndInstall(false, true)
}

/** 诊断用：只验证 autoUpdater 能否加载，不发网络请求。 */
export async function probeUpdater(): Promise<string> {
  const u = await getUpdater()
  return u ? 'OK autoUpdater loaded' : lastLoadError || 'UNKNOWN'
}
