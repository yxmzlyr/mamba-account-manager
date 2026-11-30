// 独立验证 TXT 解析器（真实代码，非复制）。运行：node --experimental-strip-types scripts/test-txt.mts
import { parseTxt, TXT_TEMPLATE } from '../src/main/txtParse.ts'

let failed = 0
let passed = 0
function ok(name: string, cond: boolean, detail?: unknown): void {
  if (cond) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.error(`  ✗ ${name}`, detail === undefined ? '' : JSON.stringify(detail))
  }
}

console.log('1) 模板自解析')
{
  const r = parseTxt(TXT_TEMPLATE)
  ok('解析出 2 条', r.length === 2, r)
  ok('第一条标题 = Steam', r[0]?.title === 'Steam', r[0]?.title)
  ok('第一条账号 = your_steam_id', r[0]?.username === 'your_steam_id')
  ok('第一条标签 = 游戏,常用', r[0]?.tags === '游戏,常用')
  ok('第二条标题 = 网易邮箱', r[1]?.title === '网易邮箱')
  ok('第二条分类覆盖 = 平台账号', r[1]?.categoryName === '平台账号')
}

console.log('2) 三种标题形式 + 中文/英文冒号/等号分隔')
{
  const r = parseTxt('【甲】\n账号=aaa\n\n[乙]\n账号：bbb\n\n## 丙\n账号: ccc')
  ok('解析出 3 条', r.length === 3, r.map((x) => x.title))
  ok('甲 username', r[0].username === 'aaa')
  ok('乙 username', r[1].username === 'bbb')
  ok('丙 username', r[2].username === 'ccc')
}

console.log('3) 无标题块：账号字段兜底为标题')
{
  const r = parseTxt('账号=only_user\n密码=123')
  ok('解析出 1 条', r.length === 1, r)
  ok('标题=账号值 only_user', r[0].title === 'only_user')
  ok('username=only_user', r[0].username === 'only_user')
}

console.log('4) 裸行与多行备注')
{
  const r = parseTxt('【X】\n密码=123\n第一行备注\n第二行备注')
  ok('解析出 1 条', r.length === 1)
  ok('备注两行合并', r[0].note === '第一行备注\n第二行备注', r[0].note)
}

console.log('5) 空块/无标题被跳过')
{
  const r = parseTxt('密码=123\n\n---\n账号=\n密码=1')
  ok('无有效标题全部跳过 → 0 条', r.length === 0, r)
}

console.log('6) BOM 与 CRLF')
{
  const r = parseTxt('\ufeff【A】\r\n账号=x\r\n密码=y')
  ok('解析出 1 条', r.length === 1)
  ok('标题无 BOM', r[0].title === 'A', r[0].title)
}

console.log('7) 注释与分隔符')
{
  const r = parseTxt('# 注释行\n【A】\n账号=1\n---\n【B】\n账号=2')
  ok('注释忽略，2 条', r.length === 2)
}

console.log(`\n结果：${passed} 通过，${failed} 失败`)
process.exit(failed ? 1 : 0)
