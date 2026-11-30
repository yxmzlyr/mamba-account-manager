// 量化验收：读取真实渲染后的几何与计算样式
const { app, BrowserWindow } = require('electron')
const path = require('node:path')

const root = path.join(__dirname, '..')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let win = null
const run = (code) => win.webContents.executeJavaScript(code, true)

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
  const out = {}

  await win.loadFile(path.join(root, 'out', 'renderer', 'index.html'))
  await sleep(800)

  await run(`(() => {
    const set = (el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }
    set(document.querySelector('input[placeholder="主密码"]'), 'Preview#2024')
    set(document.querySelector('input[placeholder="确认主密码"]'), 'Preview#2024')
    return 'ok'
  })()`)
  await sleep(200)
  await run(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('创建账号库')).click()`)
  await sleep(700)
  await run(`document.querySelectorAll('[role="option"]')[0].click()`)
  await sleep(200)
  await run(`(() => {
    const list = document.querySelector('[role="listbox"]')
    list.focus()
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    return 'ok'
  })()`)
  await sleep(500)

  out.layout = await run(`(() => {
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) } }
    const rail = document.querySelector('aside')
    const rows = [...document.querySelectorAll('[role="option"]')]
    return {
      rail: rect('aside'),
      list: rect('[role="listbox"]'),
      panel: rect('[data-testid], .detail, .console') || null,
      row: rows[0] ? { h: Math.round(rows[0].getBoundingClientRect().height) } : null,
      rowCount: rows.length,
      docScrollW: document.documentElement.scrollWidth,
      winW: window.innerWidth
    }
  })()`)

  out.clipboard = await run(`(() => {
    const p = document.querySelector('.progress')
    const bar = document.querySelector('.cbar')
    if (!p) return { missing: 'progress' }
    const pr = p.getBoundingClientRect()
    const br = bar.getBoundingClientRect()
    const cs = getComputedStyle(p)
    return {
      progress: { w: Math.round(pr.width), h: pr.height, bottom: Math.round(pr.bottom), y: Math.round(pr.y) },
      bar: { h: Math.round(br.height), y: Math.round(br.y), bottom: Math.round(br.bottom) },
      color: cs.backgroundColor,
      winH: window.innerHeight,
      text: bar.textContent.replace(/\\s+/g, ' ').trim()
    }
  })()`)

  out.styles = await run(`(() => {
    const pick = (sel, props) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const cs = getComputedStyle(el)
      const o = {}
      props.forEach((p) => { o[p] = cs[p] })
      return o
    }
    return {
      body: pick('body', ['fontFamily', 'fontSize', 'backgroundColor', 'color']),
      title: pick('.row .title, .row h3', ['fontSize', 'fontWeight', 'color']),
      count: pick('.count', ['fontSize', 'color']),
      railWidth: pick('aside', ['width', 'backgroundColor']),
      listFocus: document.querySelector('[role="listbox"]').matches(':focus-visible'),
      listOutline: pick('[role="listbox"]', ['outlineWidth', 'outlineColor'])
    }
  })()`)

  out.fontSizes = await run(`(() => {
    const set = new Set()
    document.querySelectorAll('body *').forEach((el) => {
      if (!el.textContent || el.children.length > 0) return
      const fs = getComputedStyle(el).fontSize
      set.add(fs)
    })
    return [...set].sort()
  })()`)

  out.radii = await run(`(() => {
    const set = new Set()
    document.querySelectorAll('body *').forEach((el) => {
      const r = getComputedStyle(el).borderRadius
      if (r && r !== '0px') set.add(r)
    })
    return [...set].sort()
  })()`)

  console.log(JSON.stringify(out, null, 2))
  app.exit(0)
})

setTimeout(() => app.exit(2), 60_000)
