import { copyFileSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { join, basename } from 'path'
import { store } from './store'
import { vaultPath, defaultBackupDir } from './paths'
import { parseTxt, TXT_TEMPLATE } from './txtParse'
import type { ImportResult, Account } from '../shared/types'
import { createId } from '../shared/types'

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-')
}

function csvEscape(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`
  return v
}

// ---------- 加密备份 ----------

export function exportEncryptedBackup(destPath?: string): string {
  if (!store.isUnlocked()) throw new Error('金库未解锁')
  const dir = destPath ? dirOf(destPath) : defaultBackupDir()
  mkdirSync(dir, { recursive: true })
  const target = destPath || join(dir, `账号管理器备份-${timestamp()}.mbb`)
  copyFileSync(vaultPath(), target)
  return target
}

export function importEncryptedBackup(srcPath: string): void {
  if (!store.isUnlocked()) throw new Error('金库未解锁')
  if (!existsSync(srcPath)) throw new Error('备份文件不存在')
  const content = readFileSync(srcPath, 'utf8')
  // 用当前主密码尝试解密，确认匹配
  try {
    store.decryptWithMaster(content)
  } catch {
    throw new Error('该备份文件与当前主密码不匹配，无法导入')
  }
  copyFileSync(srcPath, vaultPath())
  store.reloadFromDisk()
}

// ---------- 明文导出 ----------

export function exportPlaintext(destPath: string, format: 'json' | 'csv'): string {
  if (!store.isUnlocked()) throw new Error('金库未解锁')
  const data = store.getData()
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? '其他'

  if (format === 'json') {
    const payload = {
      exportedAt: new Date().toISOString(),
      categories: data.categories,
      accounts: data.accounts.map((a) => ({ ...a, categoryName: catName(a.categoryId) }))
    }
    writeFileSync(destPath, JSON.stringify(payload, null, 2), 'utf8')
  } else {
    const header = ['分类', '名称', '账号', '密码', '网址', '邮箱', '手机', '备注', '标签', '收藏']
    const rows = [header.join(',')]
    for (const a of data.accounts) {
      rows.push(
        [
          catName(a.categoryId),
          a.title,
          a.username,
          a.password,
          a.url,
          a.email,
          a.phone,
          a.note,
          a.tags.join(' '),
          a.favorite ? '是' : '否'
        ]
          .map((v) => csvEscape(String(v)))
          .join(',')
      )
    }
    writeFileSync(destPath, '\ufeff' + rows.join('\r\n'), 'utf8')
  }
  return destPath
}

// ---------- 明文导入 ----------

export function importPlaintext(srcPath: string, format: 'json' | 'csv' | 'txt'): ImportResult {
  if (!store.isUnlocked()) throw new Error('金库未解锁')
  const content = readFileSync(srcPath, 'utf8')
  const accounts: (Partial<Account> & { categoryName?: string })[] = []
  // 文件名作为默认分类（仅 txt 生效）：例如「游戏账号.txt」→ 默认归入「游戏账号」
  const fileNameCategory = format === 'txt' ? basename(srcPath).replace(/\.txt$/i, '') : ''

  if (format === 'json') {
    const parsed = JSON.parse(content)
    const list = Array.isArray(parsed) ? parsed : parsed.accounts
    if (!Array.isArray(list)) throw new Error('JSON 格式不正确')
    accounts.push(...list)
  } else if (format === 'csv') {
    accounts.push(...parseCsv(content))
  } else {
    accounts.push(...parseTxt(content))
  }

  const data = store.getData()
  const now = Date.now()
  let imported = 0
  let skipped = 0

  for (const item of accounts) {
    const title = String(item.title ?? '').trim()
    if (!title) {
      skipped++
      continue
    }
    const categoryId = resolveCategory(item, fileNameCategory || undefined)
    data.accounts.push({
      id: createId(),
      categoryId,
      title,
      username: String(item.username ?? ''),
      password: String(item.password ?? ''),
      url: String(item.url ?? ''),
      email: String(item.email ?? ''),
      phone: String(item.phone ?? ''),
      note: String(item.note ?? ''),
      tags: normalizeTags(item.tags),
      favorite: Boolean(item.favorite),
      createdAt: now,
      updatedAt: now
    })
    imported++
  }
  store.persist()
  return { imported, skipped }
}

function resolveCategory(
  item: Partial<Account> & { categoryName?: string },
  defaultName?: string
): string {
  const data = store.getData()
  const name = item.categoryName || defaultName
  if (!name) return item.categoryId || 'other'
  const found = data.categories.find((c) => c.name === name)
  if (found) return found.id
  // 自动创建同名分类
  return store.addCategory(String(name), 'tag', '#64748b').id
}

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean)
  if (typeof tags === 'string') {
    return tags
      .split(/[\s,，、;；]+/)
      .map((t) => t.trim())
      .filter(Boolean)
  }
  return []
}

function parseCsv(content: string): Partial<Account>[] {
  // 去除 BOM
  const text = content.replace(/^\ufeff/, '').replace(/\r\n/g, '\n')
  const lines = text.split('\n').filter((l) => l.trim())
  if (lines.length < 2) return []
  const header = splitCsvLine(lines[0])
  const colIndex: Record<string, number> = {}
  header.forEach((h, i) => (colIndex[h.trim()] = i))

  const result: Partial<Account>[] = []
  const map: Record<string, string> = {
    分类: 'categoryName',
    名称: 'title',
    账号: 'username',
    密码: 'password',
    网址: 'url',
    邮箱: 'email',
    手机: 'phone',
    备注: 'note',
    标签: 'tags',
    收藏: 'favorite'
  }
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i])
    const row: Record<string, unknown> = {}
    for (const [cn, en] of Object.entries(map)) {
      const idx = colIndex[cn]
      if (idx === undefined) continue
      const val = cells[idx] ?? ''
      row[en] = en === 'favorite' ? (val.trim() === '是' || val.trim().toLowerCase() === 'true') : val
    }
    result.push(row)
  }
  return result
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let cur = ''
  let inQuote = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuote) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuote = false
        }
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuote = true
    } else if (ch === ',') {
      cells.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur)
  return cells
}

function dirOf(p: string): string {
  const idx = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'))
  return idx > 0 ? p.slice(0, idx) : p
}

// ---------- TXT 导入模板 ----------

export function exportTxtTemplate(destPath: string): string {
  writeFileSync(destPath, TXT_TEMPLATE, 'utf8')
  return destPath
}
