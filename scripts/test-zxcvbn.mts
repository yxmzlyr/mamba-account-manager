// 验证 zxcvbn 强度评估真实生效：node --experimental-strip-types scripts/test-zxcvbn.mts
import { passwordAnalysis } from '../src/main/vault.ts'

const cases = [
  '123456',
  'password123',
  'qwertyuiop',
  'aaaa1111',
  'Zhang1990',
  'Bazinga!2024',
  'correct-horse-battery-staple-9x'
]

let failed = 0
for (const p of cases) {
  const r = passwordAnalysis(p)
  const ok = typeof r.score === 'number' && r.score >= 0 && r.score <= 4
  if (!ok) failed++
  console.log(
    `${ok ? '✓' : '✗'} ${p.padEnd(32)} score=${r.score}  ${r.suggestions.join(' / ') || '（无建议）'}`
  )
}

// 断言：经典弱口令必须是 0 分，长随机词组必须 >= 3
const weak = passwordAnalysis('123456')
const strong = passwordAnalysis('correct-horse-battery-staple-9x')
if (weak.score !== 0) {
  console.error('✗ 123456 应为 0 分，实际', weak.score)
  failed++
}
if (strong.score < 3) {
  console.error('✗ 长词组强度应 >= 3，实际', strong.score)
  failed++
}

console.log(failed ? `\n${failed} 项失败` : '\n全部通过')
process.exit(failed ? 1 : 0)
