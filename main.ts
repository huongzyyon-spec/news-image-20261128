// "The World in One Image" — evening edition for Saturday 28 November 2026.
//
// A self-contained Node program (standard library only, no network) that
// draws a dark-navy newspaper front page for one day's world news and writes
// it as a PNG to /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png).
// Everything is rendered from scratch: a hand-rolled PNG encoder (CRC32 +
// zlib), a small rasteriser, and a hand-typed 5x7 bitmap font. The output is
// fully deterministic: same bytes on every run.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// Canvas and palette
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const NAVY: RGB = [10, 17, 34]; // page background
const PANEL: RGB = [19, 30, 56]; // story card fill
const PANEL_LEAD: RGB = [23, 36, 66]; // lead story fill
const PANEL_STRIP: RGB = [16, 26, 48]; // numbers strip fill
const EDGE: RGB = [46, 64, 105]; // card borders
const CREAM: RGB = [243, 236, 213]; // headlines
const BODY: RGB = [196, 205, 224]; // summary text
const GOLD: RGB = [224, 166, 46]; // accents, kickers, numbers
const GOLD_DEEP: RGB = [146, 106, 26]; // thin rules
const INK_ON_GOLD: RGB = [11, 17, 34]; // date text on the gold band
const FAINT: RGB = [126, 138, 165]; // footer

const px = new Uint8Array(W * H * 3);

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      i += 3;
    }
  }
}

function strokeRect(x: number, y: number, w: number, h: number, c: RGB): void {
  fillRect(x, y, w, 1, c);
  fillRect(x, y + h - 1, w, 1, c);
  fillRect(x, y, 1, h, c);
  fillRect(x + w - 1, y, 1, h, c);
}

// ---------------------------------------------------------------------------
// Hand-typed 5x7 bitmap font (uppercase, digits, punctuation)
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     '],
  'A': [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'B': ['#### ', '#   #', '#   #', '#### ', '#   #', '#   #', '#### '],
  'C': [' ####', '#    ', '#    ', '#    ', '#    ', '#    ', ' ####'],
  'D': ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  'E': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
  'F': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '],
  'G': [' ####', '#    ', '#    ', '#  ##', '#   #', '#   #', ' ####'],
  'H': ['#   #', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'I': ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '#####'],
  'J': ['#####', '    #', '    #', '    #', '    #', '#   #', ' ### '],
  'K': ['#   #', '#  # ', '# #  ', '##   ', '# #  ', '#  # ', '#   #'],
  'L': ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'],
  'M': ['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'],
  'N': ['#   #', '#   #', '##  #', '# # #', '#  ##', '#   #', '#   #'],
  'O': [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'P': ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '],
  'Q': [' ### ', '#   #', '#   #', '#   #', '#  # ', '#  # ', ' ## #'],
  'R': ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  'S': [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '],
  'T': ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  'U': ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'V': ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  'W': ['#   #', '#   #', '#   #', '# # #', '# # #', '## ##', '#   #'],
  'X': ['#   #', ' # # ', '  #  ', '  #  ', ' # # ', '#   #', '#   #'],
  'Y': ['#   #', '#   #', ' # # ', '  #  ', '  #  ', '  #  ', '  #  '],
  'Z': ['#####', '    #', '   # ', '  #  ', ' #   ', '#    ', '#####'],
  '0': [' ### ', '#  ##', '# # #', '##  #', '#   #', '#   #', ' ### '],
  '1': ['  #  ', ' ##  ', '# #  ', '  #  ', '  #  ', '  #  ', '#####'],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': ['#####', '   # ', '  #  ', '   # ', '    #', '#   #', ' ### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  '6': [' ### ', '#    ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '    #', ' ### '],
  '.': ['     ', '     ', '     ', '     ', '     ', ' ##  ', ' ##  '],
  ',': ['     ', '     ', '     ', '     ', ' ##  ', ' ##  ', ' #   '],
  ':': ['     ', ' ##  ', ' ##  ', '     ', '     ', ' ##  ', ' ##  '],
  ';': ['     ', ' ##  ', ' ##  ', '     ', ' ##  ', ' ##  ', ' #   '],
  "'": ['  #  ', '  #  ', ' #   ', '     ', '     ', '     ', '     '],
  '-': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '$': ['  #  ', ' ####', '# # #', ' ### ', '  # #', '#### ', '  #  '],
  '%': ['##   #', '##  # ', '    # ', '   #  ', '  #   ', ' #  ##', '#   ##'],
  '+': ['     ', '  #  ', '  #  ', '#####', '  #  ', '  #  ', '     '],
  '/': ['    #', '    #', '   # ', '  #  ', ' #   ', '#    ', '#    '],
  '(': ['    #', '   # ', '  #  ', '  #  ', '  #  ', '   # ', '    #'],
  ')': ['#    ', ' #   ', '  #  ', '  #  ', '  #  ', ' #   ', '#    '],
  '!': ['  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '     ', '  #  '],
  '?': [' ### ', '#   #', '    #', '   # ', '  #  ', '     ', '  #  '],
  '&': [' ##  ', '#  # ', '# #  ', ' #   ', '# # #', '#  # ', ' ## #'],
  '"': [' # # ', ' # # ', ' # # ', '     ', '     ', '     ', '     '],
  '#': [' # # ', ' # # ', '#####', ' # # ', '#####', ' # # ', ' # # '],
  '=': ['     ', '     ', '#####', '     ', '#####', '     ', '     '],
  '·': ['     ', '     ', '     ', ' ##  ', ' ##  ', '     ', '     '],
};

// Normalise text into what the font can draw: uppercase, plain quotes/dashes.
function prep(text: string): string {
  return text
    .toUpperCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^ -~·]/g, ' ');
}

// Horizontal advance per character at a given integer scale.
function adv(scale: number): number {
  return 5 * scale + Math.max(1, scale - 1);
}

function textWidth(text: string, scale: number): number {
  const t = prep(text);
  if (t.length === 0) return 0;
  return t.length * adv(scale) - Math.max(1, scale - 1);
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB, bold = false): void {
  const t = prep(text);
  const shift = bold ? Math.max(1, Math.floor(scale / 2)) : 0;
  let cx = x;
  for (const ch of t) {
    const glyph = FONT[ch] ?? FONT['?'];
    for (let row = 0; row < 7; row++) {
      const line = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (line[col] === '#') {
          fillRect(cx + col * scale, y + row * scale, scale, scale, c);
          if (shift > 0) fillRect(cx + col * scale + shift, y + row * scale, scale, scale, c);
        }
      }
    }
    cx += adv(scale);
  }
}

function drawCentered(y: number, text: string, scale: number, c: RGB, bold = false): void {
  drawText(Math.round((W - textWidth(text, scale)) / 2), y, text, scale, c, bold);
}

// Greedy word wrap: returns the lines that fit maxWidth at the given scale.
function wrap(text: string, scale: number, maxWidth: number): string[] {
  const words = prep(text).split(' ').filter((s) => s.length > 0);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const trial = cur === '' ? word : cur + ' ' + word;
    if (cur !== '' && textWidth(trial, scale) > maxWidth) {
      lines.push(cur);
      cur = word;
    } else {
      cur = trial;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function drawWrapped(
  x: number, y: number, text: string, scale: number, c: RGB,
  maxWidth: number, lineHeight: number, bold = false,
): number {
  const lines = wrap(text, scale, maxWidth);
  lines.forEach((line, i) => drawText(x, y + i * lineHeight, line, scale, c, bold));
  return lines.length;
}

// ---------------------------------------------------------------------------
// Page composition
// ---------------------------------------------------------------------------

const MARGIN = 28;
const CONTENT_W = W - MARGIN * 2; // 968

function masthead(): void {
  fillRect(0, 0, W, H, NAVY);
  // Double gold rule over the title.
  fillRect(MARGIN, 20, CONTENT_W, 3, GOLD);
  fillRect(MARGIN, 27, CONTENT_W, 1, GOLD_DEEP);
  drawCentered(36, 'THE WORLD IN ONE IMAGE', 7, CREAM);
  // Gold date band.
  fillRect(MARGIN, 94, CONTENT_W, 38, GOLD);
  drawCentered(99, 'SATURDAY 28 NOVEMBER 2026', 4, INK_ON_GOLD, true);
}

function leadStory(): void {
  const y = 144;
  const h = 222;
  fillRect(MARGIN, y, CONTENT_W, h, PANEL_LEAD);
  strokeRect(MARGIN, y, CONTENT_W, h, EDGE);
  fillRect(MARGIN, y, 6, h, GOLD); // gold spine
  const x = MARGIN + 26;
  const w = CONTENT_W - 26 - 22;
  drawText(x, y + 14, 'LEAD STORY · CALIFORNIA, UNITED STATES', 2, GOLD, true);
  drawText(x, y + 42, '5.0 QUAKE ROCKS', 6, CREAM);
  drawText(x, y + 90, 'SOUTHERN CALIFORNIA', 6, CREAM);
  fillRect(x, y + 142, w, 2, GOLD_DEEP);
  drawWrapped(
    x, y + 152,
    'Twin shocks and dozens of aftershocks off Manhattan Beach shatter glass at LAX; a Delta jet aborts its landing.',
    3, BODY, w, 24,
  );
}

interface Story {
  kicker: string;
  head: string;
  body: string;
}

function card(x: number, y: number, w: number, h: number, s: Story, wide = false): void {
  fillRect(x, y, w, h, PANEL);
  strokeRect(x, y, w, h, EDGE);
  const tx = x + 11;
  const tw = w - 22;
  drawText(tx, y + 9, s.kicker, 2, GOLD, true);
  if (wide) {
    const used = drawWrapped(tx, y + 29, s.head, 3, CREAM, tw, 24, true);
    fillRect(tx, y + 33 + used * 24, tw, 1, GOLD_DEEP);
    drawWrapped(tx, y + 45 + used * 24, s.body, 2, BODY, tw, 15);
  } else {
    const used = drawWrapped(tx, y + 27, s.head, 2, CREAM, tw, 17, true);
    drawWrapped(tx, y + 31 + used * 17, s.body, 2, BODY, tw, 15);
  }
}

function grid(): void {
  const colW = 314;
  const gap = 12;
  const x1 = MARGIN;
  const x2 = MARGIN + colW + gap;
  const x3 = MARGIN + (colW + gap) * 2;
  const cardH = 126;
  const rowGap = 8;
  const r1 = 378;
  const r2 = r1 + cardH + rowGap;
  const r3 = r2 + cardH + rowGap;
  const r4 = r3 + cardH + rowGap;

  card(x1, r1, colW, cardH, {
    kicker: 'ISRAEL',
    head: 'NETANYAHU OFFERS RIVAL FIRST TURN AS PM',
    body: 'Unity rotation offer to Eisenkot as coalition pressure builds.',
  });
  card(x2, r1, colW, cardH, {
    kicker: 'GAZA',
    head: 'EIGHT KILLED, MSF CLINIC GUARDS AMONG DEAD',
    body: 'Doctors Without Borders mourns staff after overnight fire west of Gaza City.',
  });
  card(x3, r1, colW, cardH, {
    kicker: 'TAIWAN',
    head: 'OPPOSITION KEEPS TAIPEI IN LOCAL VOTE',
    body: 'Local elections watched closely across the strait.',
  });

  card(x1, r2, colW * 2 + gap, cardH, {
    kicker: 'UKRAINE',
    head: '162 DRONES INBOUND OVERNIGHT',
    body: 'Strikes hit Dnipro and Kremenchuk; Nizhyn death toll reaches seven. Kyiv marks Holodomor remembrance.',
  }, true);
  card(x3, r2, colW, cardH, {
    kicker: 'CRYPTO',
    head: 'TRUMP-BACKED TOKEN HALVES OVERNIGHT',
    body: 'World Liberty Financial token falls about 50% in a night.',
  });

  card(x1, r3, colW, cardH, {
    kicker: 'US ECONOMY',
    head: 'BLACK FRIDAY ONLINE SPENDING HITS $13.1B',
    body: 'Up 11% to a record as shoppers hunt toys and AI gadgets.',
  });
  card(x2, r3, colW, cardH, {
    kicker: 'BRITAIN',
    head: 'CYBERATTACK DISRUPTS WELFARE SERVICES',
    body: 'Benefit and pension services forced offline, officials confirm.',
  });
  card(x3, r3, colW, cardH, {
    kicker: 'ALBANIA',
    head: 'PROTESTS OVERSHADOW INDEPENDENCE DAY',
    body: 'Thousands in Tirana demand Prime Minister Rama resign.',
  });

  card(x1, r4, colW, cardH, {
    kicker: 'SOUTH ATLANTIC',
    head: 'TRIBUNAL REJECTS ARGENTINA ON FALKLANDS OIL',
    body: 'Bid to halt drilling near the islands fails.',
  });
  card(x2, r4, colW, cardH, {
    kicker: 'FOOTBALL',
    head: 'UNITED ROUTED 4-0 BY BRENTFORD',
    body: "Pochettino's home debut turns sour at Old Trafford.",
  });
  card(x3, r4, colW, cardH, {
    kicker: 'NEW YORK',
    head: "MACY'S PARADE MARCHES AT LAST",
    body: "100th parade held two days late after the nor'easter; power restored to hundreds of thousands.",
  });
}

function numbersStrip(): void {
  const y = 910;
  const h = 80;
  fillRect(MARGIN, y, CONTENT_W, h, PANEL_STRIP);
  strokeRect(MARGIN, y, CONTENT_W, h, EDGE);
  drawText(MARGIN + 14, y + 6, 'BY THE NUMBERS', 2, GOLD, true);
  const stats: Array<[string, string]> = [
    ['$13.1B', 'BLACK FRIDAY ONLINE RECORD'],
    ['162', 'DRONES OVER UKRAINE IN ONE NIGHT'],
    ['5.0', 'QUAKE OFF MANHATTAN BEACH'],
    ['-50%', 'WORLD LIBERTY TOKEN OVERNIGHT'],
  ];
  const colW = CONTENT_W / 4;
  stats.forEach(([value, caption], i) => {
    const x = MARGIN + i * colW + 14;
    if (i > 0) fillRect(MARGIN + i * colW, y + 26, 1, 46, EDGE);
    drawText(x, y + 23, value, 3, GOLD, true);
    drawWrapped(x, y + 47, caption, 2, BODY, colW - 24, 15);
  });
}

function footer(): void {
  drawCentered(998, 'ONE DAY - ONE IMAGE - SOURCES: WORLD WIRES, 28 NOV 2026', 2, FAINT);
}

// ---------------------------------------------------------------------------
// PNG encoder: CRC32, chunk framing, per-row adaptive filters, zlib deflate
// ---------------------------------------------------------------------------

const CRC_TABLE = ((): Int32Array => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) crcData[i] = type.charCodeAt(i);
  crcData.set(data, 4);
  view.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

// Pick, per scanline, the filter whose signed bytes have the smallest
// absolute sum (a fixed rule, so the encoding is deterministic).
function filteredData(): Uint8Array {
  const bpp = 3;
  const stride = W * bpp;
  const out = new Uint8Array((stride + 1) * H);
  const prev = new Uint8Array(stride);
  const cand = new Uint8Array(stride);
  for (let y = 0; y < H; y++) {
    const row = px.subarray(y * stride, (y + 1) * stride);
    let bestType = 0;
    let bestScore = Infinity;
    let best: Uint8Array | null = null;
    for (let type = 0; type <= 4; type++) {
      let score = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? row[i - bpp] : 0;
        const b = prev[i];
        const c = i >= bpp ? prev[i - bpp] : 0;
        let pred = 0;
        if (type === 1) pred = a;
        else if (type === 2) pred = b;
        else if (type === 3) pred = (a + b) >> 1;
        else if (type === 4) pred = paeth(a, b, c);
        const v = (row[i] - pred) & 0xff;
        cand[i] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) {
        bestScore = score;
        bestType = type;
        best = cand.slice();
      }
    }
    const o = y * (stride + 1);
    out[o] = bestType;
    out.set(best as Uint8Array, o + 1);
    prev.set(row);
  }
  return out;
}

function encodePNG(): Uint8Array {
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, W);
  hv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const idat = deflateSync(filteredData(), { level: 9 });
  const parts = [
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(idat)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Build the page and write the file
// ---------------------------------------------------------------------------

masthead();
leadStory();
grid();
numbersStrip();
footer();

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
