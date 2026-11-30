import { reactive } from 'vue'

interface ClipboardBarState {
  /** 安全条是否可见 */
  visible: boolean
  /** 复制内容的类型标签，如「密码」 */
  label: string
  /** 总秒数 */
  total: number
  /** 剩余秒数 */
  remaining: number
  /** 倒计时已归零 */
  cleared: boolean
  /** 用户点了「立即清空」但剪贴板已被新内容覆盖 */
  overlapped: boolean
}

export const clipboardBar = reactive<ClipboardBarState>({
  visible: false,
  label: '',
  total: 0,
  remaining: 0,
  cleared: false,
  overlapped: false
})

let tick: number | null = null
let hide: number | null = null

function stopTimers(): void {
  if (tick !== null) {
    clearInterval(tick)
    tick = null
  }
  if (hide !== null) {
    clearTimeout(hide)
    hide = null
  }
}

/**
 * 复制敏感内容并启动安全条倒计时。
 * 主进程已负责真正的定时清空，这里只做可视化与「立即清空」入口。
 */
export async function copySecret(text: string, label = '密码'): Promise<number> {
  stopTimers()
  const seconds = await window.api.copy(text, true)
  if (!seconds) {
    clipboardBar.visible = false
    return 0
  }
  clipboardBar.label = label
  clipboardBar.total = seconds
  clipboardBar.remaining = seconds
  clipboardBar.cleared = false
  clipboardBar.overlapped = false
  clipboardBar.visible = true
  tick = window.setInterval(() => {
    clipboardBar.remaining = Math.max(0, clipboardBar.remaining - 1)
    if (clipboardBar.remaining === 0) {
      stopTimers()
      clipboardBar.cleared = true
      hide = window.setTimeout(dismissClipboardBar, 2000)
    }
  }, 1000)
  return seconds
}

/** 复制非敏感内容（账号名、网址等），不启动倒计时 */
export async function copyPlain(text: string): Promise<void> {
  await window.api.copy(text, false)
}

export async function clearClipboardNow(): Promise<void> {
  const ok = await window.api.clearClipboard()
  stopTimers()
  if (ok) {
    clipboardBar.cleared = true
    clipboardBar.remaining = 0
    hide = window.setTimeout(dismissClipboardBar, 2000)
  } else {
    clipboardBar.overlapped = true
    clipboardBar.cleared = true
    clipboardBar.remaining = 0
    hide = window.setTimeout(dismissClipboardBar, 2600)
  }
}

export function dismissClipboardBar(): void {
  stopTimers()
  clipboardBar.visible = false
  clipboardBar.cleared = false
  clipboardBar.overlapped = false
}

/** 锁定账号库时清掉残留状态 */
export function resetClipboardBar(): void {
  dismissClipboardBar()
}
