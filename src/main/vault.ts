import {
  scryptSync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  randomInt,
  timingSafeEqual
} from 'crypto'
import { ZxcvbnFactory } from '@zxcvbn-ts/core'
import * as zxcvbnCommon from '@zxcvbn-ts/language-common'
import type { VaultData, PasswordOptions } from '../shared/types'

const KEY_LEN = 32
const IV_LEN = 12
const TAG_LEN = 16
const SCRYPT_N = 32768
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_MAXMEM = 64 * 1024 * 1024

export const VAULT_FORMAT = 'MBB_VAULT'
export const VAULT_VERSION = 1

interface KdfParams {
  algo: string
  N: number
  r: number
  p: number
  salt: string
}

interface VaultEnvelope {
  format: string
  version: number
  kdf: KdfParams
  cipher: string
  data: string
}

export function deriveKey(
  password: string,
  salt: Buffer,
  N = SCRYPT_N,
  r = SCRYPT_R,
  p = SCRYPT_P
): Buffer {
  return scryptSync(password, salt, KEY_LEN, { N, r, p, maxmem: SCRYPT_MAXMEM })
}

export function encryptVault(data: VaultData, password: string): string {
  const salt = randomBytes(16)
  const key = deriveKey(password, salt)
  const iv = randomBytes(IV_LEN)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8')
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  const blob = Buffer.concat([iv, tag, encrypted])
  const envelope: VaultEnvelope = {
    format: VAULT_FORMAT,
    version: VAULT_VERSION,
    kdf: { algo: 'scrypt', N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, salt: salt.toString('base64') },
    cipher: 'aes-256-gcm',
    data: blob.toString('base64')
  }
  return JSON.stringify(envelope)
}

export function decryptVault(raw: string, password: string): VaultData {
  let envelope: VaultEnvelope
  try {
    envelope = JSON.parse(raw)
  } catch {
    throw new Error('金库文件损坏或格式不正确')
  }
  if (envelope.format !== VAULT_FORMAT || envelope.cipher !== 'aes-256-gcm') {
    throw new Error('不支持的金库格式')
  }
  const salt = Buffer.from(envelope.kdf.salt, 'base64')
  const kdf = envelope.kdf
  const N = typeof kdf.N === 'number' && kdf.N > 0 ? kdf.N : SCRYPT_N
  const r = typeof kdf.r === 'number' && kdf.r > 0 ? kdf.r : SCRYPT_R
  const p = typeof kdf.p === 'number' && kdf.p > 0 ? kdf.p : SCRYPT_P
  const key = deriveKey(password, salt, N, r, p)
  const blob = Buffer.from(envelope.data, 'base64')
  if (blob.length < IV_LEN + TAG_LEN) {
    throw new Error('金库数据不完整')
  }
  const iv = blob.subarray(0, IV_LEN)
  const tag = blob.subarray(IV_LEN, IV_LEN + TAG_LEN)
  const encrypted = blob.subarray(IV_LEN + TAG_LEN)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plaintext = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return JSON.parse(plaintext.toString('utf8')) as VaultData
}

/** 校验主密码是否正确：能成功解密即正确。 */
export function verifyPassword(raw: string, password: string): boolean {
  try {
    decryptVault(raw, password)
    return true
  } catch {
    return false
  }
}

/**
 * 密码强度评估（zxcvbn，Dropbox 同款算法），返回 0-4 级。
 * 与"长度打分"相比，它能识别常见密码、键盘连键、重复、日期、l33t 变体等真实破解模式。
 */
export function passwordStrength(password: string): number {
  return passwordAnalysis(password).score
}

let zxFactory: ZxcvbnFactory | null = null

function ensureZxcvbn(): ZxcvbnFactory {
  if (!zxFactory) {
    zxFactory = new ZxcvbnFactory({
      dictionary: zxcvbnCommon.dictionary,
      graphs: zxcvbnCommon.adjacencyGraphs
    })
  }
  return zxFactory
}

/** 强度 + 中文改进建议（最多 2 条），供表单/设置页展示。 */
export function passwordAnalysis(password: string): { score: number; suggestions: string[] } {
  if (!password) return { score: 0, suggestions: [] }
  const r = ensureZxcvbn().check(password)
  const score = r.score
  const seq = (r.sequence ?? []) as Array<Record<string, any>>
  const patterns = new Set(seq.map((m) => String(m.pattern ?? '')))
  // v4 的词典名形如 passwords-common / userInputs，用包含判断兜住版本差异
  const hitPasswordDict = seq.some(
    (m) => m.pattern === 'dictionary' && /password/i.test(String(m.dictionaryName ?? ''))
  )
  const hitUserInput = seq.some(
    (m) => m.pattern === 'dictionary' && /user/i.test(String(m.dictionaryName ?? ''))
  )

  // 强密码就只给正反馈，不必再挑刺
  if (score >= 3) {
    return {
      score,
      suggestions: [password.length >= 16 ? '很结实，可以放心用' : '还不错，再加一两个随机单词会更稳']
    }
  }

  const tips: string[] = []
  if (hitPasswordDict) tips.push('这是常见泄露密码，务必换一个')
  if (hitUserInput) tips.push('别把名字、邮箱、生日拼进密码')
  if (patterns.has('spatial')) tips.push('避免 qwerty 这类键盘连键')
  if (patterns.has('sequence')) tips.push('避免 abcd、1234 这类连续字符')
  if (patterns.has('repeat')) tips.push('避免 aaa、111 这类重复字符')
  if (patterns.has('date') && !hitPasswordDict) tips.push('避免生日或年份')
  if (password.length < 12) tips.push('长度至少 12 位，四个随机单词的词组更安全')
  if (!tips.length) tips.push('太容易被猜到了，换成随机词组')

  return { score, suggestions: tips.slice(0, 2) }
}

const LOWER = 'abcdefghijkmnpqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?'

/** 使用加密安全随机源生成密码。 */
export function generatePassword(opts: PasswordOptions): string {
  let pool = ''
  if (opts.lower) pool += LOWER
  if (opts.upper) pool += UPPER
  if (opts.digits) pool += DIGITS
  if (opts.symbols) pool += SYMBOLS
  if (!pool) pool = LOWER + UPPER + DIGITS + SYMBOLS

  const length = Math.max(4, Math.min(opts.length || 16, 128))
  const chars: string[] = []
  // 尽量保证每个勾选的字符集都至少出现一次
  const sets: string[] = []
  if (opts.lower) sets.push(LOWER)
  if (opts.upper) sets.push(UPPER)
  if (opts.digits) sets.push(DIGITS)
  if (opts.symbols) sets.push(SYMBOLS)
  for (const s of sets) {
    if (chars.length >= length) break
    chars.push(s[randomInt(s.length)])
  }
  while (chars.length < length) {
    chars.push(pool[randomInt(pool.length)])
  }
  // Fisher-Yates 洗牌
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}
