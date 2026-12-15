// 第二轮 UI 验证：表单保存 / 密码生成器 / 分类 / 同步 / 备份 / 删除确认
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const root = path.join(__dirname, '..')
const outDir = path.join(root, '.cache', 'shots2')
fs.mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
const checks = []
let win = null

const run = (code) => win.webContents.executeJavaScript(code, true)

async function shot(name) {
  await sleep(420)
  const img = await win.webContents.capturePage()
  fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG())
}

function fill(selector, value) {
  return run(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)})
    if (!el) return 'missing:' + ${JSON.stringify(selector)}
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)})
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return 'ok'
  })()`)
}

/** 精确文本点击 */
function clickExact(text, index = 0) {
  return run(`(() => {
    const list = [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === ${JSON.stringify(text)})
    if (!list[${index}]) return 'missing:${text}'
    list[${index}].click()
    return 'ok'
  })()`)
}

/** 包含文本点击 */
function clickHas(text, index = 0) {
  return run(`(() => {
    const list = [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').includes(${JSON.stringify(text)}))
    if (!list[${index}]) return 'missing:${text}'
    list[${index}].click()
    return 'ok'
  })()`)
}

const key = (k, mods = {}) =>
  run(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify({ key: k, bubbles: true, ...mods })})); return 'ok' })()`)

const rowTexts = () =>
  run(`[...document.querySelectorAll('[role="option"]')].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`)

app.commandLine.appendSwitch('force-device-scale-factor', '1')

app.whenReady().then(async () => {
  win = new BrowserWindow({
    width: 1180,
    height: 760,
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
  win.setMenuBarVisibility(false)
  win.webContents.on('console-message', (...args) => {
    const e = args[0]
    const level = typeof e === 'object' && e ? e.level : args[1]
    const message = typeof e === 'object' && e ? e.message : args[2]
    if (level === 'error' || level === 3) errors.push(`[${level}] ${message}`)
  })

  await win.loadFile(path.join(root, 'out', 'renderer', 'index.html'))
  await sleep(900)

  // 建库
  await fill('input[placeholder="主密码"]', 'Preview#2024')
  await fill('input[placeholder="确认主密码"]', 'Preview#2024')
  await sleep(220)
  await clickHas('创建账号库')
  await sleep(800)
  checks.push({ step: 'initial rows', rows: (await rowTexts()).length })

  // 新增账号 → 填名称/账号/密码 → 保存
  await clickHas('新增')
  await sleep(400)
  const formInputs = await run(`[...document.querySelectorAll('.panel input, [role="dialog"] input')].length`)
  checks.push({ step: 'form inputs', count: formInputs })
  await fill('[role="dialog"] input[placeholder*="例如"]', '测试站点')
  await fill('[role="dialog"] input[placeholder*="登录账号"]', 'tester@mamba.io')
  await fill('[role="dialog"] input[placeholder*="留空"]', 'Str0ng#Passw0rd')
  await sleep(420)
  await shot('01-form-filled')
  await clickExact('保存')
  await sleep(800)
  const afterCreate = await rowTexts()
  checks.push({ step: 'after create', rows: afterCreate.length, hasNew: afterCreate.some((t) => t.includes('测试站点')) })
  checks.push({
    step: 'selection after create',
    activeId: await run(`document.querySelector('[role="listbox"]')?.getAttribute('aria-activedescendant') || null`),
    rightPanelTitle: await run(`document.querySelector('.panel-title, .detail-title, header h1, h1')?.textContent?.trim() || null`)
  })

  // 密码生成器
  await clickHas('新增')
  await sleep(380)
  await clickExact('生成')
  await sleep(500)
  await shot('02-generator')
  await key('Escape')
  await sleep(300)
  await key('Escape')
  await sleep(400)

  // 设置 → 分类 tab → 新建分类
  await key(',', { ctrlKey: true })
  await sleep(420)
  await clickExact('分类')
  await sleep(240)
  await clickHas('新建分类')
  await sleep(500)
  await shot('03-category')
  await key('Escape')
  await sleep(320)
  await key('Escape')
  await sleep(360)

  // 同步 / 备份
  await clickExact('同步')
  await sleep(480)
  await shot('04-sync')
  await key('Escape')
  await sleep(340)
  await clickExact('备份')
  await sleep(480)
  await shot('05-backup')
  await key('Escape')
  await sleep(340)

  // 删除确认
  await run(`(() => { const rows = [...document.querySelectorAll('[role="option"]')]; rows[0].click(); document.querySelector('[role="listbox"]').focus(); return 'ok' })()`)
  await sleep(300)
  await key('Backspace', { ctrlKey: true })
  await sleep(480)
  await shot('06-confirm-delete')
  await clickExact('删除')
  await sleep(800)
  const afterDelete = await rowTexts()
  checks.push({ step: 'after delete', rows: afterDelete.length, first: afterDelete[0] })

  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ checks, errors }, null, 2))
  app.exit(0)
})

setTimeout(() => {
  console.error('timeout')
  app.exit(2)
}, 90_000)
