// TXT 导入模板与解析（纯函数，无 Electron 依赖，便于独立测试）
import type { Account } from '../shared/types'

export const TXT_TEMPLATE = `# 账号库导入模板
# 用法：
#   1. 每个账号一段，第一行用【名称】标记标题（也可用 [名称] 或 ## 名称）；
#   2. 下面每行「字段=值」写内容，支持 = 或 ：或 : 分隔；
#   3. 字段：账号 / 密码 / 网址 / 邮箱 / 手机 / 标签 / 备注 / 分类；
#   4. 文件名（去掉 .txt）会作为默认分类；段内写「分类=xxx」可覆盖单个账号；
#   5. 每段之间用单独一行 --- 分隔（可省略），以 # 开头的行是注释。

【Steam】
账号=your_steam_id
密码=your_password
网址=https://store.steampowered.com
邮箱=
标签=游戏,常用
备注=

---
【网易邮箱】
账号=name@163.com
密码=your_password
网址=https://mail.163.com
分类=平台账号
`

/** TXT 字段别名 → 账号字段 */
const TXT_FIELDS: Record<string, string> = {
  标题: 'title',
  名称: 'title',
  账号名: 'title',
  账号: 'username',
  用户名: 'username',
  密码: 'password',
  网址: 'url',
  链接: 'url',
  邮箱: 'email',
  邮件: 'email',
  手机: 'phone',
  电话: 'phone',
  标签: 'tags',
  备注: 'note',
  说明: 'note',
  分类: 'categoryName'
}

/**
 * 解析 TXT 导入文件（宽松容错）。
 * 块以【标题】/[标题]/## 标题 起始；字段用 键=值 / 键：值 / 键: 值；--- 或空行分隔块。
 * 无法匹配字段的裸行按「备注」追加，避免丢内容。
 */
export function parseTxt(content: string): (Partial<Account> & { categoryName?: string })[] {
  const text = content.replace(/^\ufeff/, '').replace(/\r\n/g, '\n')
  const lines = text.split('\n')
  const result: (Partial<Account> & { categoryName?: string })[] = []
  let cur: Record<string, string> | null = null
  let pendingTitle = ''

  const flush = (): void => {
    if (!cur) return
    // 标题兜底顺序：显式标题字段 → 括号/## 标题行 → 账号字段
    const title = (cur.title || pendingTitle || cur.username || '').trim()
    if (title) {
      cur.title = title
      result.push(cur as Partial<Account> & { categoryName?: string })
    }
    cur = null
    pendingTitle = ''
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    // 注释（## 开头的行是标题，不算注释）
    if (line.startsWith('#') && !/^##\s/.test(line)) continue
    if (/^-{3,}$/.test(line)) {
      flush()
      continue
    }
    // 块标题
    let m = line.match(/^【(.+)】$/)
    if (!m) m = line.match(/^\[(.+)\]$/)
    if (!m) m = line.match(/^##\s*(.+)$/)
    if (m) {
      flush()
      cur = {}
      pendingTitle = m[1].trim()
      continue
    }
    // 字段行：键=值 / 键：值 / 键: 值
    const kv = line.match(/^([^=：:]+)[=：:]\s*(.*)$/)
    if (kv) {
      if (!cur) cur = {}
      const key = kv[1].trim()
      const val = kv[2].trim()
      const field = TXT_FIELDS[key]
      if (field) {
        // 备注可多行，其余字段后写覆盖前写
        cur[field] = field === 'note' && cur[field] ? `${cur[field]}\n${val}` : val
      }
      continue
    }
    // 无法识别的裸行：并入当前块（已有标题则当备注，否则当标题）
    if (!cur) cur = {}
    if (cur.title || pendingTitle) cur.note = cur.note ? `${cur.note}\n${line}` : line
    else pendingTitle = pendingTitle ? `${pendingTitle}\n${line}` : line
  }
  flush()
  return result
}
