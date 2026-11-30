import { clipboard } from 'electron'
import { store } from './store'

let timer: NodeJS.Timeout | null = null
let lastSecret: string | null = null

/** 复制文本到剪贴板；若为敏感内容，则按设置延时自动清空。返回自动清空的秒数（0 表示不自动清空）。 */
export function copyText(text: string, secret = false): number {
  clipboard.writeText(text)
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (!secret) {
    lastSecret = null
    return 0
  }
  lastSecret = text
  const seconds = store.getSettings().clipboardClearSeconds
  if (seconds <= 0) return 0
  timer = setTimeout(() => {
    // 仅当剪贴板仍是被复制的内容时才清空，避免误清用户之后复制的内容
    try {
      if (clipboard.readText() === text) clipboard.writeText('')
    } catch {
      clipboard.writeText('')
    }
    timer = null
    lastSecret = null
  }, seconds * 1000)
  return seconds
}

/**
 * 立即清空剪贴板。
 * 返回 true = 已清空；false = 剪贴板已被新内容覆盖，未做任何修改。
 */
export function clearClipboardNow(): boolean {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  let cleared = false
  try {
    if (lastSecret === null || clipboard.readText() === lastSecret) {
      clipboard.writeText('')
      cleared = true
    }
  } catch {
    clipboard.writeText('')
    cleared = true
  }
  lastSecret = null
  return cleared
}
