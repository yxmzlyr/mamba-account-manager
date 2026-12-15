import { app, BrowserWindow, shell, Menu, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { writeFileSync } from 'fs'
import { registerIpc, getLastActivity, sendUpdateStatus } from './ipc'
import { store } from './store'
import { initUpdater, probeUpdater } from './updater'
import { applyContentProtection } from './privacy'

let mainWindow: BrowserWindow | null = null

/** 读隐私模式开关。金库锁定时 getSettings 会抛错，这里必须兜住，否则窗口创建即崩溃。 */
function privacyEnabled(): boolean {
  try {
    return store.getSettings().privacyMode === true
  } catch {
    return false
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1212,
    height: 792,
    minWidth: 972,
    minHeight: 652,
    title: '账号管理器',
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    autoHideMenuBar: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('window:maximized', true)
  })
  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('window:maximized', false)
  })

  // ---------- 隐私模式（防截屏，默认关闭）----------
  // 窗口级能力：开了连你自己都截不了图，所以交给设置项控制，默认不启用。
  applyContentProtection(privacyEnabled())
  mainWindow.on('show', () => {
    // Electron 33/34 存在 hide() 后丢失内容保护的问题，重新显示时补一次
    if (!mainWindow || mainWindow.isDestroyed()) return
    applyContentProtection(privacyEnabled())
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

function registerWindowIpc(): void {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize()
  })
  ipcMain.handle('window:toggleMaximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
    return mainWindow.isMaximized()
  })
  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false)
  ipcMain.handle('window:close', () => {
    mainWindow?.close()
  })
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
  // 未捕获异常写日志，避免"双击没反应"这种无声失败
  process.on('uncaughtException', (err) => {
    try {
      writeFileSync(join(app.getPath('userData'), 'crash.log'), String(err?.stack || err), 'utf8')
    } catch {
      /* ignore */
    }
    dialog.showErrorBox('账号管理器启动异常', String(err?.message || err))
  })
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
    registerWindowIpc()
    registerIpc()
    initUpdater((status) => {
      if (mainWindow && !mainWindow.isDestroyed()) sendUpdateStatus(mainWindow, status)
    })
    startAutoLockTimer()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  }).catch((err) => {
    // 启动阶段抛错时，至少要让用户看见原因，而不是"双击没反应"
    try {
      const msg = String(err?.stack || err)
      writeFileSync(join(app.getPath('userData'), 'crash.log'), msg, 'utf8')
      dialog.showErrorBox('账号管理器启动失败', msg)
    } catch {
      /* ignore */
    }
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
