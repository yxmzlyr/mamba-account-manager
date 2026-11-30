// 只截「设置 → 安全」区，确认隐私模式开关的默认状态与文案
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const root = path.join(__dirname, '..')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let win

app.commandLine.appendSwitch('force-device-scale-factor', '1')

app.whenReady().then(async () => {
  win = new BrowserWindow({
    width: 1180,
    height: 900,
    useContentSize: true,
    show: true,
    backgroundColor: '#131417',
    webPreferences: {
      preload: path.join(__dirname, 'preview-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  await win.loadFile(path.join(root, 'out', 'renderer', 'index.html'))
  await sleep(800)

  const set = (sel, v) =>
    win.webContents.executeJavaScript(`(() => {
      const el = document.querySelector(${JSON.stringify(sel)})
      if (!el) return 'no-el'
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(v)})
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return 'ok'
    })()`)

  await set('input[placeholder="主密码"]', 'Preview#2024')
  await set('input[placeholder="确认主密码"]', 'Preview#2024')
  await sleep(200)
  await win.webContents.executeJavaScript(
    `[...document.querySelectorAll('button')].find(b => b.textContent.includes('创建账号库')).click()`
  )
  await sleep(700)

  await win.webContents.executeJavaScript(
    `[...document.querySelectorAll('button, a')].find(b => (b.textContent||'').trim() === '设置').click()`
  )
  await sleep(700)

  const img = await win.webContents.capturePage()
  fs.writeFileSync(path.join(root, '.cache', 'shots', 'privacy-toggle.png'), img.toPNG())
  console.log('captured')
  app.exit(0)
})
setTimeout(() => app.exit(2), 40_000)
