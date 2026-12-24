// Prism 动态账号壁纸 + 真 3D 立体卡片实机截图验证
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const root = path.join(__dirname, '..')
const outDir = path.join(root, '.cache', 'shots-prism')
fs.mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
let win = null

const run = (code) => win.webContents.executeJavaScript(code, true)

async function shot(name) {
  await sleep(680)
  const img = await win.webContents.capturePage()
  fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG())
}

function fill(selector, value) {
  return run(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)})
    if (!el) return 'missing'
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)})
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return 'ok'
  })()`)
}

function clickText(reSource) {
  return run(`(() => {
    const re = new RegExp(${JSON.stringify(reSource)})
    const btn = [...document.querySelectorAll('button')].find((b) => re.test((b.textContent || '').trim()))
    if (!btn) return 'missing:' + ${JSON.stringify(reSource)}
    btn.click()
    return 'ok'
  })()`)
}

const key = (k, mods = {}) =>
  run(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify({ key: k, bubbles: true, ...mods })})); return 'ok' })()`)

async function jumpTo(title) {
  await run(`(() => {
    const ticks = [...document.querySelectorAll('.tick')]
    const t = ticks.find((el) => el.getAttribute('title') === ${JSON.stringify(title)})
    if (t) t.click()
  })()`)
  await sleep(550)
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
    if (level === 'error' || level === 3) errors.push(message)
  })

  await win.loadFile(path.join(root, 'out', 'renderer', 'index.html'))
  await run(`localStorage.removeItem('mamba.prism.ui.v1')`)
  await win.reload()
  await sleep(700)

  await fill('input[placeholder="主密码"]', 'Preview#2024')
  await fill('input[placeholder="确认主密码"]', 'Preview#2024')
  await sleep(220)
  await clickText('创建账号库')
  await sleep(700)

  async function hoverTilt(rx = 0.82, ry = 0.22) {
    await run(`(() => {
      const slots = [...document.querySelectorAll('.slot')]
      const active = slots.find((s) => s.style.zIndex === '20') || slots[0]
      if (active) {
        const r = active.getBoundingClientRect()
        active.dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + r.width * ${rx}, clientY: r.top + r.height * ${ry}, bubbles: true }))
      }
    })()`)
  }

  async function setUiPrefs(bg, cardSkin) {
    await run(`(() => {
      localStorage.setItem('mamba.prism.ui.v1', JSON.stringify({ bg: ${JSON.stringify(bg)}, cardSkin: ${JSON.stringify(cardSkin)} }))
    })()`)
    // 直接通过点击/快捷键或刷新偏好让界面实时应用：最稳妥的方式是通过设置页或直接更新 DOM 前触发事件
  }

  // 1. 原神：黑金锻造 + 等高线地形背景
  await jumpTo('原神')
  await key(' ')
  await sleep(480)
  await run(`(() => {
    const btn = document.querySelector('.sw-obsidian-gold')
    if (btn) btn.click()
  })()`)
  await key(' ')
  await sleep(480)
  // 切到等高线地形背景 (nebula -> aurora -> rays -> topo)
  await run(`(() => {
    const btn = document.querySelector('button[title="切换背景氛围"]')
    if (btn) { btn.click(); btn.click(); btn.click(); }
  })()`)
  await hoverTilt(0.82, 0.22)
  await shot('preview-prism-genshin')

  // 2. Steam：碳纤编织 + 建筑经纬网背景
  await jumpTo('Steam')
  await key(' ')
  await sleep(480)
  await run(`(() => {
    const btn = document.querySelector('.sw-carbon')
    if (btn) btn.click()
  })()`)
  await key(' ')
  await sleep(480)
  // topo -> mesh
  await run(`(() => {
    const btn = document.querySelector('button[title="切换背景氛围"]')
    if (btn) btn.click()
  })()`)
  await hoverTilt(0.76, 0.28)
  await shot('preview-prism-steam')

  // 3. Netflix：冰川磨砂 + 丝绸暗幕背景
  await jumpTo('Netflix')
  await key(' ')
  await sleep(480)
  await run(`(() => {
    const btn = document.querySelector('.sw-frosted-glass')
    if (btn) btn.click()
  })()`)
  await key(' ')
  await sleep(480)
  // mesh -> nebula -> aurora
  await run(`(() => {
    const btn = document.querySelector('button[title="切换背景氛围"]')
    if (btn) { btn.click(); btn.click(); }
  })()`)
  await hoverTilt(0.24, 0.26)
  await shot('preview-prism-netflix')

  // 4. 回到原神翻转背面（展示 5 色卡面材质切换器 + 换卡图 / 换壁纸）
  await jumpTo('原神')
  await key(' ')
  await sleep(560)
  await clickText('^解密$')
  await shot('preview-prism-back')

  // 5. 设置页 -> 界面选项卡（展示 5 套背景皮肤 + 5 套卡片材质皮肤）
  await key('Escape')
  await sleep(300)
  await run(`(() => {
    const btn = document.querySelector('button[title="设置"]')
    if (btn) btn.click()
  })()`)
  await sleep(320)
  await clickText('^界面$')
  await sleep(320)
  await shot('preview-prism-settings')

  // 6. 锁屏页（影棚点阵背景）
  await key('Escape')
  await sleep(250)
  await run(`(() => {
    const btn = document.querySelector('button[title="切换背景氛围"]')
    if (btn) { btn.click(); btn.click(); btn.click(); btn.click(); }
  })()`)
  await key('l', { ctrlKey: true })
  await shot('preview-prism-lock')

  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ errors }, null, 2))
  app.exit(0)
})

setTimeout(() => app.exit(2), 90_000)
