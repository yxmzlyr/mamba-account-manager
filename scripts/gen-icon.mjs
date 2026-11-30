// 生成应用图标：蓝色渐变圆角方块 + 白色盾牌 + 钥匙孔，纯 Node 实现，零依赖
import { deflateSync } from 'zlib'
import { writeFileSync } from 'fs'

const S = 1024
const SS = 4 // 超采样抗锯齿

function hex(h) {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
}
const TOP = hex('#d98a50')
const BOTTOM = hex('#8a5228')

function inRoundedRect(x, y) {
  const half = 512
  const r = 200
  const dx = Math.abs(x - 512)
  const dy = Math.abs(y - 512)
  const mx = half - r
  if (dx <= mx || dy <= mx) return true
  const ox = dx - mx
  const oy = dy - mx
  return ox * ox + oy * oy <= r * r
}

function shieldHalfWidth(y) {
  if (y < 258 || y > 800) return -1
  if (y <= 478) return 212
  const t = (y - 478) / 322
  return 212 * Math.sqrt(Math.max(0, 1 - t * t))
}

function inShield(x, y) {
  const w = shieldHalfWidth(y)
  if (w < 0) return false
  return Math.abs(x - 512) <= w
}

function inKeyhole(x, y) {
  const dc = (x - 512) * (x - 512) + (y - 392) * (y - 392)
  if (dc <= 66 * 66) return true
  if (y >= 400 && y <= 586 && Math.abs(x - 512) <= 30) return true
  return false
}

const px = new Uint8Array(S * S * 4)
for (let py = 0; py < S; py++) {
  for (let pxx = 0; pxx < S; pxx++) {
    let r = 0
    let g = 0
    let b = 0
    let a = 0
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const x = pxx + (sx + 0.5) / SS
        const y = py + (sy + 0.5) / SS
        if (!inRoundedRect(x, y)) continue
        const t = y / S
        let cr = TOP[0] * (1 - t) + BOTTOM[0] * t
        let cg = TOP[1] * (1 - t) + BOTTOM[1] * t
        let cb = TOP[2] * (1 - t) + BOTTOM[2] * t
        if (inShield(x, y) && !inKeyhole(x, y)) {
          cr = 255
          cg = 255
          cb = 255
        }
        r += cr
        g += cg
        b += cb
        a += 255
      }
    }
    const n = SS * SS
    const idx = (py * S + pxx) * 4
    px[idx] = Math.round(r / n)
    px[idx + 1] = Math.round(g / n)
    px[idx + 2] = Math.round(b / n)
    px[idx + 3] = Math.round(a / n)
  }
}

// ---- PNG 编码 ----
const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // color type RGBA
// 压缩/滤波/隔行 = 0

const raw = Buffer.alloc((S * 4 + 1) * S)
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0 // filter none
  px.copy ? null : null
  for (let x = 0; x < S * 4; x++) {
    raw[y * (S * 4 + 1) + 1 + x] = px[y * S * 4 + x]
  }
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])

writeFileSync('build/icon.png', png)
console.log('图标已生成 build/icon.png', png.length, 'bytes')
