// PWA 아이콘 생성 스크립트 (외부 패키지 없이 PNG 직접 생성)
// 실행: npm run icons
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const idat = deflateSync(raw, { level: 9 })
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

const TOES = [
  [28, 42, 9.5],
  [42.5, 27, 10.5],
  [59, 27, 10.5],
  [73.5, 42, 9.5],
]
const PAD = { cx: 50.8, cy: 63, rx: 22, ry: 17 }

function inPaw(x, y, k) {
  const u = 50.5 + (x - 50.8) * k
  const v = 50 + (y - 49.2) * k
  for (const [cx, cy, r] of TOES) {
    const dx = u - cx
    const dy = v - cy
    if (dx * dx + dy * dy <= r * r) return true
  }
  const ex = (u - PAD.cx) / PAD.rx
  const ey = (v - PAD.cy) / PAD.ry
  return ex * ex + ey * ey <= 1
}

function inRoundedRect(x, y, r) {
  if (r <= 0) return true
  const qx = Math.abs(x - 0.5) - (0.5 - r)
  const qy = Math.abs(y - 0.5) - (0.5 - r)
  const ax = Math.max(qx, 0)
  const ay = Math.max(qy, 0)
  const d = Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(qx, qy), 0) - r
  return d <= 0
}

const BG_FROM = [16, 185, 129] // emerald-500
const BG_TO = [4, 120, 87] // emerald-700

function renderIcon(size, { radius, pawScale }) {
  const buf = Buffer.alloc(size * size * 4)
  const SS = 3
  const samples = SS * SS
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size
          const y = (py + (sy + 0.5) / SS) / size
          if (!inRoundedRect(x, y, radius)) continue
          a += 1
          const t = Math.min(1, Math.max(0, (x * 0.55 + y * 0.45)))
          let cr = BG_FROM[0] + (BG_TO[0] - BG_FROM[0]) * t
          let cg = BG_FROM[1] + (BG_TO[1] - BG_FROM[1]) * t
          let cb = BG_FROM[2] + (BG_TO[2] - BG_FROM[2]) * t
          if (inPaw(x * 100, y * 100, pawScale)) {
            cr = 255
            cg = 255
            cb = 255
          }
          r += cr
          g += cg
          b += cb
        }
      }
      const i = (py * size + px) * 4
      if (a > 0) {
        buf[i] = Math.round(r / a)
        buf[i + 1] = Math.round(g / a)
        buf[i + 2] = Math.round(b / a)
        buf[i + 3] = Math.round((a / samples) * 255)
      }
    }
  }
  return encodePng(size, size, buf)
}

function write(relPath, data) {
  const full = resolve(root, relPath)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, data)
  console.log('wrote', relPath, data.length, 'bytes')
}

write('public/icons/icon-192.png', renderIcon(192, { radius: 0.22, pawScale: 1.15 }))
write('public/icons/icon-512.png', renderIcon(512, { radius: 0.22, pawScale: 1.15 }))
write('public/icons/icon-maskable-512.png', renderIcon(512, { radius: 0, pawScale: 0.84 }))
write('src/app/icon.png', renderIcon(64, { radius: 0.22, pawScale: 1.2 }))
write('src/app/apple-icon.png', renderIcon(180, { radius: 0, pawScale: 1.08 }))
