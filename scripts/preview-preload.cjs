// 预览专用 preload：用内存 mock 替代真实 IPC，便于在不动真实账号库的前提下逐屏截图验证 UI
const { contextBridge } = require('electron')

const now = Date.now()
const HOUR = 3600_000
const DAY = 86400_000

const categories = [
  { id: 'platform', name: '平台账号', icon: 'globe', color: '#5a94d6', builtin: true, order: 0, createdAt: now },
  { id: 'game', name: '游戏账号', icon: 'gamepad', color: '#a884d6', builtin: true, order: 1, createdAt: now },
  { id: 'other', name: '其他', icon: 'folder', color: '#7b828c', builtin: true, order: 2, createdAt: now },
  { id: 'media', name: '影音订阅', icon: 'tag', color: '#4aa87c', builtin: false, order: 3, createdAt: now }
]

let accounts = [
  {
    id: 'a1', categoryId: 'platform', title: '网易邮箱', username: 'mamba163@mail.com',
    password: 'dup-pass-123', url: 'https://mail.163.com', email: 'mamba163@mail.com',
    phone: '', note: '', tags: ['邮箱', '主账号'], favorite: true,
    createdAt: now - 90 * DAY, updatedAt: now - 2 * HOUR
  },
  {
    id: 'a2', categoryId: 'game', title: 'Steam', username: 'mamba_steam',
    password: 'dup-pass-123', url: 'https://store.steampowered.com', email: '', phone: '',
    note: '', tags: ['游戏'], favorite: false,
    createdAt: now - 400 * DAY, updatedAt: now - 3 * DAY
  },
  {
    id: 'a3', categoryId: 'game', title: '原神', username: '800123456',
    password: 'ys123', url: '', email: '', phone: '13800001234',
    note: '', tags: [], favorite: false,
    createdAt: now - 200 * DAY, updatedAt: now - 26 * HOUR
  },
  {
    id: 'a4', categoryId: 'platform', title: 'GitHub', username: 'mamba-dev',
    password: 'Xk9#vLm2Qw7!eR', url: 'https://github.com/mamba-dev', email: 'dev@mamba.io', phone: '',
    note: '开启了两步验证，恢复码在离线备份里。', tags: ['开发', '代码托管'], favorite: true,
    createdAt: now - 700 * DAY, updatedAt: now - 210 * DAY
  },
  {
    id: 'a5', categoryId: 'other', title: '路由器管理后台', username: 'admin',
    password: 'admin12345', url: 'http://192.168.1.1', email: '', phone: '',
    note: '光猫桥接后需要先拨号。', tags: ['内网'], favorite: false,
    createdAt: now - 300 * DAY, updatedAt: now - 5 * DAY
  },
  {
    id: 'a6', categoryId: 'media', title: 'Netflix', username: 'family@mamba.io',
    password: 'nf-2024-share', url: 'https://www.netflix.com', email: 'family@mamba.io', phone: '',
    note: '', tags: ['订阅'], favorite: false,
    createdAt: now - 150 * DAY, updatedAt: now - 40 * DAY
  },
  {
    id: 'a7', categoryId: 'platform', title: '阿里云控制台',
    username: 'mamba_cloud', password: 'Cloud@2024#ops', url: 'https://ecs.console.aliyun.com',
    email: 'ops@mamba.io', phone: '', note: '', tags: ['云服务', '账单'],
    favorite: false, createdAt: now - 260 * DAY, updatedAt: now - 12 * DAY
  }
]

if (process.env.PREVIEW_EMPTY === '1') accounts = []

let settings = {
  autoLockMinutes: 5,
  clipboardClearSeconds: 15,
  syncEnabled: false,
  syncDir: '',
  autoSync: false,
  updateAutoCheck: false,
  updateFeedUrl: ''
}

let initialized = false
let unlocked = false
const lockCbs = []

function clone(v) {
  return JSON.parse(JSON.stringify(v))
}

const api = {
  hasVault: async () => initialized,
  setupVault: async () => {
    initialized = true
    unlocked = true
  },
  unlock: async () => {
    unlocked = true
    return true
  },
  lock: async () => {
    unlocked = false
  },
  isUnlocked: async () => unlocked,
  changePassword: async () => true,
  getVaultPath: async () => 'C:\\Users\\Preview\\AppData\\Roaming\\账号管理器\\vault.mbb',

  listAccounts: async () => clone(accounts),
  getAccount: async (id) => clone(accounts.find((a) => a.id === id) || null),
  addAccount: async (input) => {
    const a = { ...input, id: 'n' + Date.now(), favorite: false, createdAt: Date.now(), updatedAt: Date.now() }
    accounts.unshift(a)
    return clone(a)
  },
  updateAccount: async (id, patch) => {
    accounts = accounts.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: Date.now() } : a))
    return clone(accounts.find((a) => a.id === id))
  },
  deleteAccount: async (id) => {
    accounts = accounts.filter((a) => a.id !== id)
  },
  toggleFavorite: async (id) => {
    accounts = accounts.map((a) => (a.id === id ? { ...a, favorite: !a.favorite } : a))
    return clone(accounts.find((a) => a.id === id))
  },

  listCategories: async () => clone(categories),
  addCategory: async (name, icon, color) => {
    const c = { id: 'c' + Date.now(), name, icon, color, builtin: false, order: categories.length, createdAt: Date.now() }
    categories.push(c)
    return clone(c)
  },
  updateCategory: async (id, patch) => {
    const i = categories.findIndex((c) => c.id === id)
    categories[i] = { ...categories[i], ...patch }
    return clone(categories[i])
  },
  deleteCategory: async (id) => {
    const i = categories.findIndex((c) => c.id === id)
    if (i >= 0 && !categories[i].builtin) categories.splice(i, 1)
  },

  getSettings: async () => clone(settings),
  updateSettings: async (patch) => {
    settings = { ...settings, ...patch }
    return clone(settings)
  },

  copy: async (_text, secret) => (secret ? settings.clipboardClearSeconds : 0),
  clearClipboard: async () => true,
  generatePassword: async (opts) => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
    const lower = 'abcdefghijkmnopqrstuvwxyz'
    const digits = '23456789'
    const symbols = '!@#$%^&*-_=+'
    let pool = ''
    if (opts.uppercase !== false) pool += upper
    if (opts.lowercase !== false) pool += lower
    if (opts.digits !== false) pool += digits
    if (opts.symbols) pool += symbols
    if (!pool) pool = lower
    let out = ''
    for (let i = 0; i < (opts.length || 20); i += 1) out += pool[Math.floor(Math.random() * pool.length)]
    return out
  },
  passwordAnalysis: async (pwd) => {
    if (!pwd) return { score: 0, suggestions: [] }
    const weak = ['123456', 'password', 'qwerty'].includes(pwd.toLowerCase())
    const score = weak ? 0 : pwd.length >= 16 ? 4 : pwd.length >= 12 ? 3 : 2
    return {
      score,
      suggestions: weak ? ['这是常见泄露密码，务必换一个'] : score >= 3 ? ['很结实，可以放心用'] : ['长度至少 12 位，四个随机单词的词组更安全']
    }
  },
  passwordStrength: async (pwd) => {
    if (!pwd) return 0
    let score = 0
    if (pwd.length >= 8) score += 1
    if (pwd.length >= 12) score += 1
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1
    if (/[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1
    return Math.min(4, score)
  },

  exportEncrypted: async () => 'C:\\Users\\Preview\\Desktop\\backup.mbb',
  importEncrypted: async () => true,
  exportPlaintext: async (dest) => dest,
  importPlaintext: async () => ({ imported: 2, skipped: 0 }),
  exportTxtTemplate: async (dest) => dest,
  getPathForFile: (file) => (file && file.name ? `C:\\Users\\Preview\\Desktop\\${file.name}` : ''),
  chooseDir: async () => 'D:\\同步\\账号库',
  chooseSave: async () => 'C:\\Users\\Preview\\Desktop\\backup.mbb',
  chooseOpen: async () => 'C:\\Users\\Preview\\Desktop\\backup.mbb',

  syncStatus: async () => ({ enabled: false, lastSyncAt: 0, state: 'idle', message: '' }),
  syncNow: async () => ({ ok: true, action: 'up-to-date', message: '已是最新' }),

  checkUpdate: async () => ({ state: 'not-available' }),
  downloadUpdate: async () => ({ state: 'idle' }),
  getUpdateStatus: async () => ({ state: 'idle' }),
  installUpdate: async () => undefined,
  onUpdateStatus: () => () => undefined,
  onLock: (cb) => {
    lockCbs.push(cb)
    return () => {
      const i = lockCbs.indexOf(cb)
      if (i >= 0) lockCbs.splice(i, 1)
    }
  },

  windowMinimize: async () => undefined,
  windowToggleMaximize: async () => false,
  windowIsMaximized: async () => false,
  windowClose: async () => undefined,
  onWindowMaximized: () => () => undefined
}

contextBridge.exposeInMainWorld('api', api)
