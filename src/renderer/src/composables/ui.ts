import { reactive, watch } from 'vue'

/**
 * Prism 背景与卡片材质偏好：存 localStorage，锁屏与建库页也可即时生效。
 */
export type PrismBgMode = 'nebula' | 'aurora' | 'rays' | 'topo' | 'mesh'
export type CardSkin = 'titanium' | 'obsidian-gold' | 'frosted-glass' | 'carbon' | 'pearl'

export const PRISM_BG_LABELS: Record<PrismBgMode, string> = {
  nebula: '影棚点阵',
  aurora: '丝绸暗幕',
  rays: '美术馆光束',
  topo: '等高线地形',
  mesh: '建筑经纬网'
}

export const CARD_SKIN_LABELS: Record<CardSkin, string> = {
  titanium: '曜石钛金',
  'obsidian-gold': '黑金锻造',
  'frosted-glass': '冰川磨砂',
  carbon: '碳纤编织',
  pearl: '珠光镀铬'
}

interface UiPrefs {
  bg: PrismBgMode
  cardSkin: CardSkin
}

const KEY = 'mamba.prism.ui.v1'
const BG_ORDER: PrismBgMode[] = ['nebula', 'aurora', 'rays', 'topo', 'mesh']
const SKIN_ORDER: CardSkin[] = ['titanium', 'obsidian-gold', 'frosted-glass', 'carbon', 'pearl']

function load(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { bg: 'nebula', cardSkin: 'titanium' }
    const parsed = JSON.parse(raw) as Partial<UiPrefs>
    return {
      bg: parsed.bg && BG_ORDER.includes(parsed.bg) ? parsed.bg : 'nebula',
      cardSkin: parsed.cardSkin && SKIN_ORDER.includes(parsed.cardSkin) ? parsed.cardSkin : 'titanium'
    }
  } catch {
    return { bg: 'nebula', cardSkin: 'titanium' }
  }
}

export const ui = reactive<UiPrefs>(load())

watch(
  () => ({ ...ui }),
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      /* 存储不可用时静默降级 */
    }
  },
  { deep: true }
)

export function setPrismBg(bg: PrismBgMode): void {
  ui.bg = bg
}

export function cyclePrismBg(): PrismBgMode {
  const idx = BG_ORDER.indexOf(ui.bg)
  const next = BG_ORDER[(idx + 1) % BG_ORDER.length]
  ui.bg = next
  return next
}

export function setCardSkin(skin: CardSkin): void {
  ui.cardSkin = skin
}

export function cycleCardSkin(): CardSkin {
  const idx = SKIN_ORDER.indexOf(ui.cardSkin)
  const next = SKIN_ORDER[(idx + 1) % SKIN_ORDER.length]
  ui.cardSkin = next
  return next
}
