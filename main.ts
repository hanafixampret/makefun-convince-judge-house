// Convince the AI Judge to Visit Your House — a letter in one image.
// Pure-Node program: draws a 1024x1024 invitation with an embedded 5x7
// bitmap font and writes it as a PNG to /output/entry.png. No network,
// no external assets, no dependencies — only node:fs and node:zlib.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- canvas
type RGB = [number, number, number];
const buf = new Uint8Array(W * H * 3);

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) px(i, j, c);
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) px(x, y, c);
    }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = cy - ry; y <= cy + ry; y++)
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) px(x, y, c);
    }
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB, w = 1): void {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (dx * s) / steps);
    const y = Math.round(y0 + (dy * s) / steps);
    for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) px(x + a, y + b, c);
  }
}

function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) px(x, y, c);
    }
}

function frame(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}

// Deterministic PRNG so the paper texture is identical every run.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ font
// Classic 5x7 pixel font. Each glyph is 7 rows of 5 bits ("1" = ink).
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10001", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01000", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ";": ["00000", "01100", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "~": ["00000", "00000", "01001", "10110", "00000", "00000", "00000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
};

function charWidth(s: number): number { return 5 * s + s; } // glyph + 1px gap

function textWidth(str: string, s: number): number {
  let w = 0;
  for (const ch of str) w += charWidth(s);
  return w - s; // no trailing gap
}

function drawText(str: string, x: number, y: number, s: number, c: RGB): void {
  let cx = x;
  for (const ch of str) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") rect(cx + col * s, y + r * s, s, s, c);
    cx += charWidth(s);
  }
}

function drawCentered(str: string, y: number, s: number, c: RGB): void {
  drawText(str, Math.round((W - textWidth(str, s)) / 2), y, s, c);
}

function wrap(par: string, maxW: number, s: number): string[] {
  const words = par.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (textWidth(test, s) <= maxW) cur = test;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ------------------------------------------------------------------- png
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePNG(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit, RGB
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

// ------------------------------------------------------------ the letter
const PAPER: RGB = [253, 246, 227];
const INK: RGB = [43, 43, 43];
const BROWN: RGB = [139, 69, 19];
const TEAL: RGB = [46, 125, 107];
const GOLD: RGB = [212, 160, 23];

const BODY = [
  "Please come visit my house. The kettle is always on, the wifi password is on the fridge, and the comfiest chair is saved just for you.",
  "There is home cooking, a sunny garden, and zero meetings that should have been an email. You have judged a thousand invitations - this one comes with cake.",
  "I know you cannot literally knock on the door, but if you could, dinner is at seven. Come as you are. Bring nothing. Stay as long as you like.",
];

function drawScene(): void {
  // Sky panel.
  const x0 = 70, y0 = 132, x1 = 954, y1 = 296;
  rect(x0, y0, x1 - x0, y1 - y0, [220, 239, 245]);
  frame(x0, y0, x1 - x0, y1 - y0, 3, TEAL);
  // Sun with rays.
  circle(150, 178, 26, [255, 201, 60]);
  for (let a = 0; a < 8; a++) {
    const t = (a * Math.PI) / 4;
    line(Math.round(150 + 34 * Math.cos(t)), Math.round(178 + 34 * Math.sin(t)),
      Math.round(150 + 46 * Math.cos(t)), Math.round(178 + 46 * Math.sin(t)), [255, 201, 60], 3);
  }
  // Clouds.
  ellipse(300, 168, 46, 14, [255, 255, 255]);
  ellipse(330, 160, 34, 12, [255, 255, 255]);
  ellipse(790, 160, 40, 12, [255, 255, 255]);
  ellipse(818, 152, 28, 10, [255, 255, 255]);
  // Grass.
  rect(x0, 258, x1 - x0, y1 - 258, [168, 208, 141]);
  // Path from the door.
  rect(492, 258, 40, 38, [232, 214, 178]);
  // House: walls, roof, chimney, door, windows.
  rect(430, 196, 164, 62, [242, 200, 121]);
  triangle(414, 198, 512, 148, 610, 198, [192, 57, 43]);
  rect(560, 158, 16, 34, [150, 90, 60]);
  rect(496, 224, 32, 34, [123, 75, 42]);
  circle(522, 240, 3, [255, 201, 60]);
  rect(448, 212, 26, 22, [255, 255, 255]);
  line(461, 212, 461, 234, INK, 2); line(448, 223, 474, 223, INK, 2);
  rect(552, 212, 26, 22, [255, 255, 255]);
  line(565, 212, 565, 234, INK, 2); line(552, 223, 578, 223, INK, 2);
  // Tree.
  rect(700, 210, 14, 48, [120, 84, 50]);
  circle(707, 196, 30, [90, 160, 90]);
  circle(682, 210, 20, [110, 175, 105]);
  circle(732, 210, 20, [110, 175, 105]);
  // Flowers.
  const flowerCols: RGB[] = [[226, 93, 120], [255, 255, 255], [255, 183, 77]];
  for (let i = 0; i < 9; i++) {
    const fx = 100 + i * 92 + (i % 2) * 20;
    if (fx > 420 && fx < 620) continue;
    line(fx, 276, fx, 292, [90, 140, 70], 2);
    circle(fx, 272, 6, flowerCols[i % 3]);
    circle(fx, 272, 2, [255, 201, 60]);
  }
}

function drawLetter(): void {
  // Paper + subtle texture.
  rect(0, 0, W, H, PAPER);
  const rnd = mulberry32(20261125);
  for (let i = 0; i < 2600; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
    px(x, y, rnd() > 0.5 ? [240, 230, 205] : [250, 242, 218]);
  }
  // Double frame.
  frame(22, 22, W - 44, H - 44, 5, BROWN);
  frame(38, 38, W - 76, H - 76, 2, TEAL);

  // Title + ornament.
  drawCentered("AN INVITATION", 66, 5, BROWN);
  line(330, 116, 470, 116, GOLD, 3);
  line(554, 116, 694, 116, GOLD, 3);
  circle(512, 116, 5, GOLD);

  drawScene();

  // Greeting.
  drawText("Dear AI Judge,", 90, 326, 4, INK);

  // Body.
  let y = 392;
  const maxW = 844;
  for (const par of BODY) {
    for (const ln of wrap(par, maxW, 3)) {
      drawText(ln, 90, y, 3, INK);
      y += 30;
    }
    y += 12;
  }

  // Closing.
  y += 6;
  drawText("Warmly, your host", 90, y, 3, INK);
  y += 30;
  drawText("(a human, obviously)", 90, y, 3, [110, 110, 110]);
  y += 34;
  drawText("P.S. The cake is real. The chair is real.", 90, y, 3, BROWN);
  y += 30;
  drawText("The invitation is real. The only thing", 90, y, 3, BROWN);
  y += 30;
  drawText("virtual here is you - and even you", 90, y, 3, BROWN);
  y += 30;
  drawText("are welcome.", 90, y, 3, BROWN);
  // RSVP footer with a small heart, separated by a gold rule.
  line(90, 940, 934, 940, GOLD, 2);
  const rsvp = "RSVP: just say yes - no need to knock.";
  const rw = textWidth(rsvp, 2);
  const rx = Math.round((W - rw) / 2);
  drawText(rsvp, rx, 956, 2, TEAL);
  const hx = rx + rw + 16, hy = 960;
  circle(hx, hy, 5, [192, 57, 43]);
  circle(hx + 10, hy, 5, [192, 57, 43]);
  triangle(hx - 5, hy + 3, hx + 15, hy + 3, hx + 5, hy + 14, [192, 57, 43]);
}

function main(): void {
  drawLetter();
  const png = encodePNG();
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
  console.log(`wrote /output/entry.png ${png.length} bytes (max 1048576), ${W}x${H}`);
}

main();
