import { app, BrowserWindow, shell, Menu } from 'electron'
import { join } from 'path'
import { writeFileSync } from 'fs'
import { registerIpc, getLastActivity, sendUpdateStatus } from './ipc'
import { store } from './store'
import { initUpdater, probeUpdater } from './updater'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 940,
    minHeight: 620,
    title: '账号管理器',
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#131417',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())

  // ---------- 安全加固：防截屏 / 防录屏 / 最小化即锁 ----------
  // 系统级内容保护：截图、录屏、远程桌面抓到的是空白或黑块。
  mainWindow.setContentProtection(true)
  if (process.platform === 'win32') {
    // 任务栏悬停预览也一并遮住（NodeSnook 同款做法）
    try {
      mainWindow.setThumbnailClip({ x: 0, y: 0, width: 1, height: 1 })
    } catch {
      /* 旧版系统不支持时忽略 */
    }
  }
  mainWindow.on('show', () => {
    // Electron 33/34 存在 hide() 后丢失内容保护的问题，重新显示时补一次
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setContentProtection(true)
  })
  // 最小化即锁定：防止窗口缩到任务栏后，别人重新点开就能看到明文
  mainWindow.on('minimize', () => {
    if (!store.isUnlocked()) return
    store.lock()
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('app:locked')
  })

  // 外部链接用系统浏览器打开，不在应用内导航
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') && !url.startsWith('http://localhost')) {
      e.preventDefault()
      shell.openExternal(url)
    }
  })

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[账号管理器] 渲染进程异常退出:', JSON.stringify(details))
  })

  if (!app.isPackaged) {
    mainWindow.webContents.on('did-finish-load', () => {
      console.log('[账号管理器] 渲染层加载完成')
    })
    mainWindow.webContents.on('console-message', (event: any) => {
      if (event && (event.level === 'error' || event.level === 2 || event.level === 3)) {
        console.error('[账号管理器][renderer]', event.message)
      }
    })
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && rendererUrl) {
    mainWindow.loadURL(rendererUrl)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function startAutoLockTimer(): void {
  setInterval(() => {
    if (!store.isUnlocked()) return
    const minutes = store.getSettings().autoLockMinutes
    if (minutes <= 0) return
    const idle = Date.now() - getLastActivity()
    if (idle >= minutes * 60 * 1000) {
      store.lock()
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app:locked')
      }
    }
  }, 30 * 1000)
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.mamba.accountmanager')
    Menu.setApplicationMenu(null)

    // 诊断钩子：AMB_UPDATE_PROBE=1 时只验证自动更新组件能否加载，不开窗口直接退出
    if (process.env.AMB_UPDATE_PROBE === '1') {
      const msg = await probeUpdater()
      try {
        writeFileSync(
          process.env.AMB_UPDATE_PROBE_OUT || join(app.getPath('userData'), 'updater-probe.txt'),
          msg,
          'utf8'
        )
      } catch {
        /* 写不进去就算了 */
      }
      app.exit(msg.startsWith('OK') ? 0 : 1)
      return
    }

    createWindow()
    registerIpc()
    initUpdater((status) => {
      if (mainWindow && !mainWindow.isDestroyed()) sendUpdateStatus(mainWindow, status)
    })
    startAutoLockTimer()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
