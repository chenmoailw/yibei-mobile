'use strict';
/* 程序化生成应用图标（192/512 PNG），不依赖任何图像库，仓库里也不用存二进制 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');

/* ---------- 几何 ---------- */
function rr(x, y, cx, cy, hw, hh, r) {
  const dx = Math.abs(x - cx) - (hw - r);
  const dy = Math.abs(y - cy) - (hh - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
}
/* 1px 抗锯齿覆盖率 */
function cover(d) { return Math.min(Math.max(0.5 - d, 0), 1); }
function mix(a, b, t) { return a + (b - a) * t; }
/* 直通道 over 合成：dst 在下，src 在上 */
function over(dst, src, sa) {
  const da = dst[3];
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return [0, 0, 0, 0];
  const f = (i) => (src[i] * sa + dst[i] * da * (1 - sa)) / oa;
  return [f(0), f(1), f(2), oa];
}

const TEAL_TOP = [0x26, 0x6a, 0x5c];
const TEAL_BOT = [0x0f, 0x33, 0x2e];
const CREAM = [0xf8, 0xf2, 0xe4];
const INK = [0x2b, 0x3b, 0x38];
const TERRA = [0xbe, 0x5c, 0x3c];

function shade(px, py) {
  let c = [0, 0, 0, 0];

  // 背景：圆角方 + 竖向渐变 + 左上柔光
  const bA = cover(rr(px, py, 256, 256, 240, 240, 116));
  if (bA > 0) {
    const t = Math.min(Math.max((px * 0.3 + py * 0.7) / 512, 0), 1);
    const glow = Math.max(0, 1 - Math.hypot(px - 122, py - 82) / 300) ** 2;
    c = over(c, [
      mix(TEAL_TOP[0], TEAL_BOT[0], t) + 30 * glow,
      mix(TEAL_TOP[1], TEAL_BOT[1], t) + 34 * glow,
      mix(TEAL_TOP[2], TEAL_BOT[2], t) + 28 * glow,
    ], bA);
  }

  // 卡片投影（只有落在背景上才画）
  const dSh = rr(px, py, 258, 276, 168, 136, 32);
  const shA = Math.max(0, 1 - Math.max(dSh, 0) / 24) * 0.28 * cover(dSh);
  if (shA > 0) c = over(c, [0, 0, 0], shA * c[3]);

  // 奶白卡片
  c = over(c, CREAM, cover(rr(px, py, 256, 264, 160, 128, 30)));

  // 文字条（三条墨色，最后一条换成赭色“挖空”下划线）
  c = over(c, INK, cover(rr(px, py, 256, 208, 104, 11, 11)) * 0.82);
  c = over(c, INK, cover(rr(px, py, 232, 256, 80, 11, 11)) * 0.58);
  c = over(c, INK, cover(rr(px, py, 244, 304, 92, 11, 11)) * 0.42);
  c = over(c, TERRA, cover(rr(px, py, 232, 350, 62, 7, 7)) * 0.95);

  // 右上角进度小圆点
  c = over(c, TERRA, cover(Math.hypot(px - 386, py - 154) - 16) * 0.95);

  return c;
}

function render(size) {
  const SS = 3; // 3×3 超采样
  const buf = Buffer.alloc(size * size * 4);
  const k = 512 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) * k;
          const py = (y + (sy + 0.5) / SS) * k;
          const p = shade(px, py);
          r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3];
        }
      }
      const n = SS * SS;
      const i = (y * size + x) * 4;
      const av = a / n;
      buf[i] = Math.max(0, Math.min(255, Math.round(r / n / (av || 1))));
      buf[i + 1] = Math.max(0, Math.min(255, Math.round(g / n / (av || 1))));
      buf[i + 2] = Math.max(0, Math.min(255, Math.round(b / n / (av || 1))));
      buf[i + 3] = Math.max(0, Math.min(255, Math.round(av * 255)));
    }
  }
  return buf;
}

/* ---------- PNG 编码 ---------- */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  const file = path.join(ROOT, 'icon-' + size + '.png');
  fs.writeFileSync(file, png(size, render(size)));
  console.log('icon-' + size + '.png ' + fs.statSync(file).size + 'B');
}
