// UI 预览 harness：加载构建产物 → 用 mock IPC 驱动 → 逐屏截图
// 用法：env -u ELECTRON_RUN_AS_NODE ./node_modules/electron/dist/electron.exe scripts/preview.cjs
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const root = path.join(__dirname, '..')
const emptyMode = process.env.PREVIEW_EMPTY === '1'
const outDir = path.join(root, '.cache', emptyMode ? 'shots-empty' : 'shots')
fs.mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
const log = []
let win = null

const run = (code) => win.webContents.executeJavaScript(code, true)

async function shot(name) {
  await sleep(420)
  const img = await win.webContents.capturePage()
  const file = path.join(outDir, name + '.png')
  fs.writeFileSync(file, img.toPNG())
  log.push(name)
}

/** 写入受控输入框（触发 Vue 的 input 监听） */
function fill(selector, value) {
  return run(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)})
    if (!el) return 'missing:' + ${JSON.stringify(selector)}
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(el, ${JSON.stringify(value)})
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return 'ok'
  })()`)
}

function clickText(reSource, index = 0) {
  return run(`(() => {
    const re = new RegExp(${JSON.stringify(reSource)})
    const btns = [...document.querySelectorAll('button')].filter((b) => re.test(b.textContent || ''))
    if (!btns[${index}]) return 'missing:' + ${JSON.stringify(reSource)}
    btns[${index}].click()
    return 'ok:' + (btns[${index}].textContent || '').trim()
  })()`)
}

function key(key, mods = {}) {
  const init = JSON.stringify({ key, bubbles: true, ...mods })
  return run(`(() => {
    const target = window
    target.dispatchEvent(new KeyboardEvent('keydown', ${init}))
    return 'ok'
  })()`)
}

app.commandLine.appendSwitch('force-device-scale-factor', '1')

app.whenReady().then(async () => {
  win = new BrowserWindow({
    width: 1212,
    height: 792,
    useContentSize: true,
    show: true,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preview-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  win.setMenuBarVisibility(false)

  win.webContents.on('console-message', (...args) => {
    const e = args[0]
    const level = typeof e === 'object' && e ? e.level : args[1]
    const message = typeof e === 'object' && e ? e.message : args[2]
    if (level === 'error' || level === 3 || level === 'warning' || level === 2) {
      errors.push(`[${level}] ${message}`)
    }
  })

  await win.loadFile(path.join(root, 'out', 'renderer', 'index.html'))
  await run(`localStorage.removeItem('mamba.ui.v1')`)
  await win.reload()
  await sleep(900)

  const result = {}
  result.setup = await shot('01-setup')

  // 设置主密码 → 进入主界面
  result.fillPw = await fill('input[placeholder="主密码"]', 'Preview#2024')
  result.fillConfirm = await fill('input[placeholder="确认主密码"]', 'Preview#2024')
  await sleep(260)
  result.create = await clickText('创建账号库')
  await sleep(700)
  await shot('02-main-status')

  // 选中第一条 → 详情
  result.row = await run(`(() => {
    const rows = [...document.querySelectorAll('[role="option"]')]
    if (!rows.length) return 'no-rows'
    rows[0].click()
    return 'rows:' + rows.length
  })()`)
  await shot('03-detail')

  // 搜索无结果
  result.search = await fill('input[placeholder*="搜索"]', 'steamx')
  await shot('04-search-empty')
  result.clearSearch = await fill('input[placeholder*="搜索"]', '')
  await sleep(200)

  // 新增表单
  result.newBtn = await clickText('新增')
  await shot('05-form')

  // 展开「更多信息」
  result.more = await clickText('更多信息')
  await shot('06-form-more')

  // 关表单 → 复制密码 → 安全条
  await key('Escape')
  await sleep(320)
  result.copy = await run(`(() => {
    const rows = [...document.querySelectorAll('[role="option"]')]
    if (!rows.length) return 'no-rows'
    rows[0].click()
    const list = document.querySelector('[role="listbox"]')
    if (list) list.focus()
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    return 'ok'
  })()`)
  await shot('07-clipboard')

  // 设置
  await key(',', { ctrlKey: true })
  await sleep(360)
  await shot('08-settings')
  await key('Escape')
  await sleep(300)

  // 侧栏智能视图：重复密码
  result.audit = await clickText('重复密码')
  await shot('09-audit')

  // 锁定
  await key('l', { ctrlKey: true })
  await sleep(700)
  await shot('10-lock')

  // 重新解锁 → 最小窗口尺寸检查
  result.unlockFill = await fill('input[placeholder="主密码"]', 'Preview#2024')
  await sleep(200)
  result.unlock = await clickText('解锁')
  await sleep(800)
  win.setContentSize(972, 652)
  await sleep(600)
  await shot('11-narrow')
  win.setContentSize(1212, 792)
  await sleep(400)

  // 切换到工作室界面（浅色）
  await key(',', { ctrlKey: true })
  await sleep(360)
  await clickText('界面')
  await sleep(240)
  await clickText('工作室')
  await sleep(300)
  await key('Escape')
  await sleep(400)
  await shot('12-studio-light')

  // 打开抽屉查看态 & 原地编辑态
  await run(`(() => { const c = document.querySelector('.card'); if (c) c.click(); return 'ok' })()`)
  await sleep(400)
  await shot('13-studio-drawer')
  await run(`(() => { const b = document.querySelector('button[title="原地编辑"]'); if (b) b.click(); return 'ok' })()`)
  await sleep(360)
  await shot('14-studio-edit')
  await key('Escape')
  await sleep(240)
  await key('Escape')
  await sleep(300)

  // 打开命令面板
  await key('k', { ctrlKey: true })
  await sleep(360)
  await shot('15-studio-palette')
  await key('Escape')
  await sleep(280)

  // 切换工作室暗色 & 锁屏
  await run(`(() => { const b = document.querySelector('button[aria-label="切换明暗主题"]'); if (b) b.click(); return 'ok' })()`)
  await sleep(360)
  await shot('16-studio-dark')

  await key('l', { ctrlKey: true })
  await sleep(600)
  await shot('17-studio-lock')

  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ result, log, errors }, null, 2))
  app.exit(0)
})

setTimeout(() => {
  console.error('timeout')
  app.exit(2)
}, 60_000)
