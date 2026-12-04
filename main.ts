// news-image-20261204: draws one 1024x1024 front page for Friday 4 December 2026.
// Node 22 standard library only, no network, deterministic output.
// Run locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------- tiny RGB canvas ----------
const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 3);

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}
function borderRect(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c); fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c); fillRect(x + w - t, y, t, h, c);
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPx(x, y, c);
}
function ringCircle(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d <= r && d >= r - t) setPx(x, y, c);
    }
}
function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    fillRect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}
function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (area === 0) return;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const a = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area;
    const b = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area;
    const d = 1 - a - b;
    if (a >= 0 && b >= 0 && d >= 0) setPx(x, y, c);
  }
}

// ---------- 5x7 bitmap font (drawn for this entry) ----------
// Each glyph: 7 rows, 5 columns. '#' is ink.
const GLYPH: Record<string, string[]> = {
  'A': [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'B': ['#### ', '#   #', '#   #', '#### ', '#   #', '#   #', '#### '],
  'C': [' ####', '#    ', '#    ', '#    ', '#    ', '#    ', ' ####'],
  'D': ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  'E': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
  'F': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '],
  'G': [' ####', '#    ', '#    ', '#  ##', '#   #', '#   #', ' ### '],
  'H': ['#   #', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'I': ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '#####'],
  'J': ['#####', '    #', '    #', '    #', '    #', '#   #', ' ### '],
  'K': ['#   #', '#  # ', '# #  ', '##   ', '# #  ', '#  # ', '#   #'],
  'L': ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'],
  'M': ['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'],
  'N': ['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'],
  'O': [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'P': ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '],
  'Q': [' ### ', '#   #', '#   #', '#   #', '# # #', '#  # ', ' ## #'],
  'R': ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  'S': [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '],
  'T': ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  'U': ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'V': ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  'W': ['#   #', '#   #', '#   #', '# # #', '# # #', '## ##', '#   #'],
  'X': ['#   #', ' # # ', '  #  ', '  #  ', '  #  ', ' # # ', '#   #'],
  'Y': ['#   #', '#   #', ' # # ', '  #  ', '  #  ', '  #  ', '  #  '],
  'Z': ['#####', '    #', '   # ', '  #  ', ' #   ', '#    ', '#####'],
  '0': [' ### ', '#  ##', '# # #', '##  #', '#   #', '#   #', ' ### '],
  '1': ['  #  ', ' ##  ', '# #  ', '  #  ', '  #  ', '  #  ', '#####'],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': ['#####', '   # ', '  #  ', '   # ', '    #', '#   #', ' ### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  '6': [' ### ', '#    ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '  #  ', '  #  ', '  #  ', '  #  '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '    #', ' ### '],
  ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     '],
  '-': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '.': ['     ', '     ', '     ', '     ', '     ', '     ', '  #  '],
  ',': ['     ', '     ', '     ', '     ', '     ', '  #  ', ' #   '],
  ':': ['     ', '  #  ', '     ', '     ', '     ', '  #  ', '     '],
  '/': ['    #', '    #', '   # ', '  #  ', ' #   ', '#    ', '#    '],
  '$': ['  #  ', ' ####', '# #  ', ' ### ', '  # #', '#### ', '  #  '],
  '%': ['##  #', '## # ', '   # ', '  #  ', ' #   ', '# ## ', '#  ##'],
  '(': ['   # ', '  #  ', ' #   ', ' #   ', ' #   ', '  #  ', '   # '],
  ')': [' #   ', '  #  ', '   # ', '   # ', '   # ', '  #  ', ' #   '],
  "'": ['  #  ', '  #  ', ' #   ', '     ', '     ', '     ', '     '],
  '!': ['  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '     ', '  #  '],
  '+': ['     ', '  #  ', '  #  ', '#####', '  #  ', '  #  ', '     '],
  '&': [' ### ', '#   #', '#  # ', ' # # ', '#  # ', '#   #', ' ### '],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = GLYPH[ch] ?? GLYPH[' '];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === '#') fillRect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function drawCentered(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.round(cx - textWidth(s, scale) / 2), y, s, scale, c);
}

// ---------- PNG encoder (CRC32 + zlib, deterministic) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let v = n;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    t[n] = v >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let v = 0xffffffff;
  for (const b of buf) v = CRC_TABLE[(v ^ b) & 0xff] ^ (v >>> 8);
  return (v ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- palette ----------
const PAPER: RGB = [247, 243, 232];
const INK: RGB = [18, 18, 18];
const NAVY: RGB = [14, 32, 66];
const RED: RGB = [190, 30, 45];
const GOLD: RGB = [245, 180, 40];
const TEAL: RGB = [0, 128, 128];
const SKY: RGB = [120, 180, 230];
const GREEN: RGB = [30, 140, 70];
const ORANGE: RGB = [240, 120, 30];
const GREY: RGB = [90, 90, 90];
const WHITE: RGB = [255, 255, 255];
const BROWN: RGB = [120, 75, 40];

// ---------- panel frame ----------
function panel(x: number, y: number, w: number, h: number, accent: RGB): void {
  fillRect(x, y, w, h, WHITE);
  borderRect(x, y, w, h, 4, INK);
  fillRect(x, y, w, 10, accent);
}

// ---------- icons (simple, bold, readable small) ----------
function iconIndia(cx: number, cy: number): void {
  // tricolor flag
  fillRect(cx - 70, cy - 55, 140, 22, ORANGE);
  fillRect(cx - 70, cy - 33, 140, 22, WHITE);
  fillRect(cx - 70, cy - 11, 140, 22, GREEN);
  borderRect(cx - 70, cy - 55, 140, 66, 3, INK);
  ringCircle(cx, cy - 22, 10, 3, NAVY);
  fillCircle(cx, cy - 22, 3, NAVY);
  // parliament dome + pillars
  fillCircle(cx, cy + 38, 26, NAVY);
  fillRect(cx - 26, cy + 38, 52, 6, NAVY);
  fillRect(cx - 70, cy + 46, 140, 8, NAVY);
  for (let i = 0; i < 5; i++) fillRect(cx - 62 + i * 30, cy + 54, 10, 34, NAVY);
  fillRect(cx - 70, cy + 88, 140, 8, NAVY);
}
function iconUN(cx: number, cy: number): void {
  // empty bowl under a globe ring
  ringCircle(cx, cy - 38, 34, 6, SKY);
  thickLine(cx - 34, cy - 38, cx + 34, cy - 38, 4, SKY);
  thickLine(cx, cy - 72, cx, cy - 4, 4, SKY);
  fillTriangle(cx - 75, cy + 18, cx + 75, cy + 18, cx + 45, cy + 62, BROWN);
  fillTriangle(cx - 75, cy + 18, cx + 45, cy + 62, cx - 45, cy + 62, BROWN);
  fillRect(cx - 80, cy + 12, 160, 10, INK);
  fillRect(cx - 30, cy + 66, 60, 10, BROWN);
}
function iconQuake(cx: number, cy: number): void {
  // seismograph trace
  fillRect(cx - 85, cy - 60, 170, 90, [230, 240, 250]);
  borderRect(cx - 85, cy - 60, 170, 90, 3, INK);
  const pts: [number, number][] = [[-80, 0], [-55, 0], [-42, -28], [-30, 24], [-18, -38], [-6, 30], [6, -12], [20, 0], [80, 0]];
  for (let i = 0; i + 1 < pts.length; i++)
    thickLine(cx + pts[i][0], cy - 15 + pts[i][1], cx + pts[i + 1][0], cy - 15 + pts[i + 1][1], 5, RED);
  // cracked ground
  fillRect(cx - 85, cy + 44, 170, 42, BROWN);
  thickLine(cx - 20, cy + 44, cx - 8, cy + 62, 4, INK);
  thickLine(cx - 8, cy + 62, cx - 22, cy + 84, 4, INK);
  thickLine(cx - 8, cy + 62, cx + 16, cy + 70, 4, INK);
}
function iconBali(cx: number, cy: number): void {
  fillCircle(cx + 55, cy - 48, 22, GOLD);
  fillTriangle(cx - 85, cy + 70, cx - 10, cy - 55, cx + 65, cy + 70, GREEN);
  fillTriangle(cx - 30, cy - 55, cx - 10, cy - 55, cx - 18, cy - 28, WHITE);
  // split gate (candi bentar)
  fillTriangle(cx - 62, cy + 88, cx - 62, cy + 20, cx - 38, cy + 88, [70, 70, 70]);
  fillTriangle(cx + 38, cy + 88, cx + 62, cy + 20, cx + 62, cy + 88, [70, 70, 70]);
  fillRect(cx - 85, cy + 86, 170, 8, INK);
}
function iconChess(cx: number, cy: number): void {
  // board
  const s = 20;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++)
    fillRect(cx - 80 + c * s, cy + 30 + r * s, s, s, (r + c) % 2 ? INK : WHITE);
  borderRect(cx - 80, cy + 30, 160, 80, 3, INK);
  // two pawns facing off
  for (const dx of [-42, 42]) {
    fillCircle(cx + dx, cy - 52, 16, dx < 0 ? INK : WHITE);
    ringCircle(cx + dx, cy - 52, 16, 3, INK);
    fillTriangle(cx + dx - 20, cy + 28, cx + dx, cy - 36, cx + dx + 20, cy + 28, dx < 0 ? INK : WHITE);
    thickLine(cx + dx - 20, cy + 28, cx + dx, cy - 36, 3, INK);
    thickLine(cx + dx + 20, cy + 28, cx + dx, cy - 36, 3, INK);
    fillRect(cx + dx - 24, cy + 24, 48, 8, INK);
  }
}

// ---------- compose the front page ----------
fillRect(0, 0, W, H, PAPER);
borderRect(8, 8, W - 16, H - 16, 6, INK);

// masthead
fillRect(20, 20, W - 40, 168, NAVY);
drawCentered(W / 2, 38, 'THE WORLD TODAY', 5, GOLD);
drawCentered(W / 2, 84, '4 DECEMBER 2026', 9, WHITE);
drawCentered(W / 2, 152, 'FRIDAY - WORLD NEWS IN ONE IMAGE', 3, SKY);
fillRect(20, 196, W - 40, 8, RED);

// grid: two rows of two panels, then a wide chess panel, then a ticker
const px0 = 20, pw = 482, gap = 20;
const rowY = [216, 508], ph = 272;
const colX = [px0, px0 + pw + gap];

// INDIA
panel(colX[0], rowY[0], pw, ph, ORANGE);
iconIndia(colX[0] + pw / 2, rowY[0] + 84);
drawCentered(colX[0] + pw / 2, rowY[0] + 190, 'INDIA: WOMEN', 4, INK);
drawCentered(colX[0] + pw / 2, rowY[0] + 226, 'BILLS PASS 177-65', 4, RED);
// UN
panel(colX[1], rowY[0], pw, ph, SKY);
iconUN(colX[1] + pw / 2, rowY[0] + 84);
drawCentered(colX[1] + pw / 2, rowY[0] + 190, 'UN: $2.8B APPEAL', 4, INK);
drawCentered(colX[1] + pw / 2, rowY[0] + 226, 'HORN OF AFRICA HUNGER', 3, NAVY);
// TURKEY
panel(colX[0], rowY[1], pw, ph, RED);
iconQuake(colX[0] + pw / 2, rowY[1] + 84);
drawCentered(colX[0] + pw / 2, rowY[1] + 190, 'TURKEY: M5.5 QUAKE', 4, INK);
drawCentered(colX[0] + pw / 2, rowY[1] + 226, 'CORUM PROVINCE', 4, GREY);
// BALI
panel(colX[1], rowY[1], pw, ph, TEAL);
iconBali(colX[1] + pw / 2, rowY[1] + 84);
drawCentered(colX[1] + pw / 2, rowY[1] + 190, 'BALI: ASIA FORUM', 4, INK);
drawCentered(colX[1] + pw / 2, rowY[1] + 226, 'GATEWAY TO NEW ASIA', 4, TEAL);

// CHESS (wide)
const cy0 = 792, ch = 150;
panel(20, cy0, W - 40, ch, GOLD);
iconChess(150, cy0 + 78);
drawText(300, cy0 + 26, 'CHESS: GUKESH DRAWS', 6, INK);
drawText(300, cy0 + 72, 'GAME 7 VS SINDAROV', 6, INK);
drawText(300, cy0 + 114, 'WORLD TITLE - GENEVA', 4, NAVY);

// ticker: two more of the day's stories
const ty = 954;
fillRect(20, ty, W - 40, 48, INK);
drawCentered(W / 2, ty + 12, 'ALSO: UAE LEAVES SUDAN QUAD  +  ACEH FLAG DAY', 3, GOLD);

// ---------- write out ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
