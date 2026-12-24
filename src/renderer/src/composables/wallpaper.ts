import { reactive } from 'vue'
import type { Account } from '../../../shared/types'
import type { CardSkin } from './ui'

const STORE_KEY = 'mamba.prism.wallpapers.v1'
const CARD_STORE_KEY = 'mamba.prism.cardart.v1'
const CARD_SKIN_KEY = 'mamba.prism.cardskin.v1'

function loadStore(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

const customMap = reactive<Record<string, string>>(loadStore(STORE_KEY))
const customCardMap = reactive<Record<string, string>>(loadStore(CARD_STORE_KEY))
const customSkinMap = reactive<Record<string, CardSkin>>(loadStore(CARD_SKIN_KEY) as Record<string, CardSkin>)

function persistStore(key: string, map: Record<string, string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    /* 存储空间不足时静默降级 */
  }
}

export function getAccountCardSkin(accountId: string): CardSkin | null {
  return customSkinMap[accountId] ?? null
}

export function setAccountCardSkin(accountId: string, skin: CardSkin | null): void {
  if (skin === null) {
    delete customSkinMap[accountId]
  } else {
    customSkinMap[accountId] = skin
  }
  persistStore(CARD_SKIN_KEY, customSkinMap)
}

export function hasCustomWallpaper(accountId: string): boolean {
  return Boolean(customMap[accountId])
}

export function hasCustomCardArt(accountId: string): boolean {
  return Boolean(customCardMap[accountId])
}

export type EmblemKind = 'star' | 'orbit' | 'frame' | 'grid' | 'mail'

export interface WallpaperScene {
  url: string
  cardArt: string
  label: string
  accent: string
  accent2: string
  emblem: EmblemKind
}

function matchPresetScene(account: Account | null): WallpaperScene {
  if (!account) {
    return {
      url: '',
      cardArt: '',
      label: '曜石极简',
      accent: '#94a3b8',
      accent2: '#64748b',
      emblem: 'grid'
    }
  }

  const hay = `${account.title} ${account.url} ${account.tags.join(' ')}`.toLowerCase()
  if (/原神|genshin|米哈游|mihoyo|崩坏|星穹|绝区零/.test(hay)) {
    return {
      url: '',
      cardArt: '',
      label: '星辉流金',
      accent: '#d6b784',
      accent2: '#60a5fa',
      emblem: 'star'
    }
  }
  if (/steam|epic|xbox|psn|riot|valorant|switch|游戏/.test(hay)) {
    return {
      url: '',
      cardArt: '',
      label: '钢蓝引擎',
      accent: '#66c0f4',
      accent2: '#3b82f6',
      emblem: 'orbit'
    }
  }
  if (/netflix|spotify|youtube|bilibili|b站|爱奇艺|腾讯视频|优酷|disney|影音/.test(hay)) {
    return {
      url: '',
      cardArt: '',
      label: '影院暗红',
      accent: '#e11d48',
      accent2: '#f59e0b',
      emblem: 'frame'
    }
  }
  if (/github|gitlab|aliyun|阿里云|aws|cloudflare|openai|chatgpt|deepseek|claude|路由器|控制台|api|dev/.test(hay)) {
    return {
      url: '',
      cardArt: '',
      label: '曜石极简',
      accent: '#34d399',
      accent2: '#94a3b8',
      emblem: 'grid'
    }
  }
  if (/mail|邮箱|gmail|outlook|163|qq|微信|支付宝/.test(hay)) {
    return {
      url: '',
      cardArt: '',
      label: '钛灰静谧',
      accent: '#818cf8',
      accent2: '#94a3b8',
      emblem: 'mail'
    }
  }

  if (account.categoryId === 'game') {
    return {
      url: '',
      cardArt: '',
      label: '钢蓝引擎',
      accent: '#66c0f4',
      accent2: '#3b82f6',
      emblem: 'orbit'
    }
  }
  if (account.categoryId === 'platform') {
    return {
      url: '',
      cardArt: '',
      label: '钛灰静谧',
      accent: '#818cf8',
      accent2: '#94a3b8',
      emblem: 'mail'
    }
  }
  return {
    url: '',
    cardArt: '',
    label: '曜石极简',
    accent: '#34d399',
    accent2: '#94a3b8',
    emblem: 'grid'
  }
}

/** 按账号名称 / 网址 / 标签 / 分类匹配克制的品牌氛围色与几何徽记，优先使用用户上传图片 */
export function resolveWallpaperScene(account: Account | null): WallpaperScene {
  const base = matchPresetScene(account)
  if (!account) return base

  const hasWp = Boolean(customMap[account.id])
  const hasCard = Boolean(customCardMap[account.id])
  return {
    ...base,
    url: hasWp ? customMap[account.id] : '',
    cardArt: hasCard ? customCardMap[account.id] : ''
  }
}

export function resolveWallpaper(account: Account | null): string {
  return resolveWallpaperScene(account).url
}

async function compressImage(file: File, maxW: number): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('图片读取失败'))
      el.src = url
    })
    const scale = img.width > maxW ? maxW / img.width : 1
    const w = Math.max(1, Math.round(img.width * scale))
    const h = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('画布初始化失败')
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 将用户选择的本地图片压缩为 ≤1600px JPEG 并绑定为账号背景壁纸 */
export async function setCustomWallpaper(accountId: string, file: File): Promise<void> {
  customMap[accountId] = await compressImage(file, 1600)
  persistStore(STORE_KEY, customMap)
}

export function clearCustomWallpaper(accountId: string): void {
  delete customMap[accountId]
  persistStore(STORE_KEY, customMap)
}

/** 将用户选择的本地图片压缩为 ≤960px JPEG 并绑定为账号卡片封面 */
export async function setCustomCardArt(accountId: string, file: File): Promise<void> {
  customCardMap[accountId] = await compressImage(file, 960)
  persistStore(CARD_STORE_KEY, customCardMap)
}

export function clearCustomCardArt(accountId: string): void {
  delete customCardMap[accountId]
  persistStore(CARD_STORE_KEY, customCardMap)
}
