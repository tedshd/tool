// 產生教學文章用的示意圖（SVG），輸出到 public/guides/img/。
// 圖中的 QR code 都是用 qrcode 套件產生的真實、可掃描的 QR code（M 級容錯，與工具相同）。
// 修改後執行：node scripts/generate-guide-figures.js
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const outDir = path.join(__dirname, '..', 'public', 'guides', 'img');
fs.mkdirSync(outDir, { recursive: true });

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const INK = '#1f2328';
const MUTED = '#57606a';
const PURPLE = '#722ED1';

function create(text) {
  return QRCode.create(text, { errorCorrectionLevel: 'M' });
}

// 以單一 path 畫出所有深色模組；(x, y) 是 QR code（不含留白）左上角，m 是模組邊長
function modulesPath(qr, x, y, m) {
  const n = qr.modules.size;
  const d = [];
  const f = (v) => +v.toFixed(2);
  for (let r = 0; r < n; r++) {
    // 同一列連續的深色模組合併成一個矩形，縮小檔案
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c)) continue;
      let run = 1;
      while (c + run < n && qr.modules.get(r, c + run)) run++;
      d.push(`M${f(x + c * m)} ${f(y + r * m)}h${f(run * m)}v${f(m)}h${f(-run * m)}z`);
      c += run - 1;
    }
  }
  return `<path d="${d.join('')}" fill="#000" shape-rendering="crispEdges"/>`;
}

function svg(w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">
<title>${title}</title>
<rect width="${w}" height="${h}" fill="#fff"/>
${body}
</svg>
`;
}

function text(x, y, s, opts = {}) {
  const { size = 15, weight = 400, fill = INK, anchor = 'start' } = opts;
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;
}

function write(name, content) {
  fs.writeFileSync(path.join(outDir, name), content);
  console.log(`wrote public/guides/img/${name}`);
}

// ---------- 圖 1：QR code 構造 ----------
function anatomy() {
  const qr = create('https://example.com/menu');
  const n = qr.modules.size; // version 2 → 25
  const m = 12;
  const quiet = 4;
  const ox = 40;
  const oy = 40;
  const qx = ox + quiet * m; // QR 本體左上角
  const qy = oy + quiet * m;
  const full = (n + quiet * 2) * m;
  const colors = {
    finder: '#d1242f',
    align: '#0969da',
    timing: '#1a7f37',
    quiet: '#bf8700',
  };
  const parts = [];

  // 留白區（虛線框 + 淡色）
  parts.push(`<rect x="${ox}" y="${oy}" width="${full}" height="${full}" fill="#fff8e1" stroke="${colors.quiet}" stroke-width="2" stroke-dasharray="6 5"/>`);
  parts.push(`<rect x="${qx}" y="${qy}" width="${n * m}" height="${n * m}" fill="#fff"/>`);
  parts.push(modulesPath(qr, qx, qy, m));

  // 定位方塊（7x7）
  const finders = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ];
  for (const [r, c] of finders) {
    parts.push(`<rect x="${qx + c * m - 3}" y="${qy + r * m - 3}" width="${7 * m + 6}" height="${7 * m + 6}" fill="none" stroke="${colors.finder}" stroke-width="4" rx="3"/>`);
  }
  // 校正方塊（version 2：中心在 (18, 18)，5x5）
  const a = n - 7; // 18
  parts.push(`<rect x="${qx + (a - 2) * m - 3}" y="${qy + (a - 2) * m - 3}" width="${5 * m + 6}" height="${5 * m + 6}" fill="none" stroke="${colors.align}" stroke-width="4" rx="3"/>`);
  // 時序線（第 6 列、第 6 行，介於定位方塊之間）
  parts.push(`<rect x="${qx + 8 * m}" y="${qy + 6 * m}" width="${(n - 16) * m}" height="${m}" fill="${colors.timing}" fill-opacity="0.35" stroke="${colors.timing}" stroke-width="2"/>`);
  parts.push(`<rect x="${qx + 6 * m}" y="${qy + 8 * m}" width="${m}" height="${(n - 16) * m}" fill="${colors.timing}" fill-opacity="0.35" stroke="${colors.timing}" stroke-width="2"/>`);

  // 右側說明
  const lx = ox + full + 70;
  const labels = [
    { y: qy + 3.5 * m, color: colors.finder, title: 'Finder patterns', desc: ['Three corner squares that let the', 'scanner find the code and its angle.'], from: [qx + n * m + 3, qy + 3.5 * m] },
    { y: qy + 6.5 * m + 70, color: colors.timing, title: 'Timing patterns', desc: ['Alternating modules that tell the', 'scanner the size of the grid.'], from: [qx + (n - 8) * m, qy + 6.5 * m] },
    { y: qy + a * m + 0.5 * m, color: colors.align, title: 'Alignment pattern', desc: ['Helps correct for tilt and curved', 'surfaces. Larger codes have more.'], from: [qx + (a + 3) * m + 3, qy + (a + 0.5) * m] },
    { y: oy + full - 30, color: colors.quiet, title: 'Quiet zone', desc: ['Empty border around the code.', 'The standard recommends 4 modules.'], from: [ox + full, oy + full - 2 * m] },
  ];
  for (const l of labels) {
    parts.push(`<path d="M${l.from[0]} ${l.from[1]} L${lx - 12} ${l.y - 5}" stroke="${l.color}" stroke-width="2" fill="none"/>`);
    parts.push(`<circle cx="${l.from[0]}" cy="${l.from[1]}" r="4" fill="${l.color}"/>`);
    parts.push(`<rect x="${lx - 10}" y="${l.y - 14}" width="5" height="${18 + l.desc.length * 19}" fill="${l.color}"/>`);
    parts.push(text(lx + 4, l.y, l.title, { size: 17, weight: 700 }));
    l.desc.forEach((line, i) => parts.push(text(lx + 4, l.y + 21 + i * 19, line, { size: 14, fill: MUTED })));
  }
  // 資料區說明（下方）
  const by = oy + full + 36;
  parts.push(text(ox, by, `Everything else is data and error correction. Each small square is one module:`, { size: 14, fill: MUTED }));
  parts.push(text(ox, by + 20, `this version ${qr.version} code is a ${n} × ${n} grid.`, { size: 14, fill: MUTED }));

  const w = lx + 290;
  const h = by + 44;
  write('qr-code-anatomy.svg', svg(w, h, parts.join('\n'), 'Anatomy of a QR code: finder patterns, timing patterns, alignment pattern, and quiet zone'));
}

// ---------- 圖 2：logo 大小對照 ----------
function logoSizes() {
  const qr = create('https://example.com/spring-sale');
  const n = qr.modules.size;
  const m = 7;
  const margin = 1; // 與工具相同的 1 格留白
  const box = (n + margin * 2) * m;
  const gap = 56;
  const ox = 30;
  const oy = 30;
  const variants = [
    { pct: 0.15, label: '15% of width', note: 'Very safe', color: '#1a7f37' },
    { pct: 0.25, label: '25% of width', note: 'Recommended maximum', color: '#9a6700' },
    { pct: 0.4, label: '40% of width', note: 'Too big for level M', color: '#d1242f' },
  ];
  const parts = [];
  variants.forEach((v, i) => {
    const x = ox + i * (box + gap);
    parts.push(`<rect x="${x}" y="${oy}" width="${box}" height="${box}" fill="#fff" stroke="#d0d7de"/>`);
    parts.push(modulesPath(qr, x + margin * m, oy + margin * m, m));
    // logo：白底方塊 + 紫色圓角標誌，模擬一般 logo 圖檔
    const lw = box * v.pct;
    const lx = x + (box - lw) / 2;
    const ly = oy + (box - lw) / 2;
    const pad = lw * 0.1;
    parts.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lw}" fill="#fff"/>`);
    parts.push(`<rect x="${lx + pad}" y="${ly + pad}" width="${lw - 2 * pad}" height="${lw - 2 * pad}" rx="${lw * 0.18}" fill="${PURPLE}"/>`);
    parts.push(`<circle cx="${lx + lw / 2}" cy="${ly + lw / 2}" r="${lw * 0.2}" fill="#fff"/>`);
    const cx = x + box / 2;
    parts.push(text(cx, oy + box + 30, v.label, { size: 17, weight: 700, anchor: 'middle' }));
    parts.push(text(cx, oy + box + 52, `${Math.round(v.pct * v.pct * 100)}% of the area`, { size: 14, fill: MUTED, anchor: 'middle' }));
    parts.push(`<rect x="${cx - 95}" y="${oy + box + 64}" width="190" height="28" rx="14" fill="${v.color}"/>`);
    parts.push(text(cx, oy + box + 83, v.note, { size: 14, weight: 600, fill: '#fff', anchor: 'middle' }));
  });
  const w = ox * 2 + box * 3 + gap * 2;
  const h = oy + box + 110;
  write('qr-code-logo-sizes.svg', svg(w, h, parts.join('\n'), 'The same QR code with a logo covering 15%, 25%, and 40% of its width'));
  return qr.version;
}

// ---------- 圖 3：資料量與密度 ----------
function density() {
  const short = 'https://example.com/menu';
  const long =
    'https://example.com/products/spring-collection/linen-shirts?utm_source=print&utm_medium=flyer&utm_campaign=spring-2026&utm_content=front-page&ref=store-42&lang=en-US&color=natural&size=medium&gclid=Cj0KCQ';
  const items = [
    { text: short, title: 'Short URL' },
    { text: long, title: 'Long URL with tracking parameters' },
  ];
  const size = 300;
  const gap = 70;
  const ox = 30;
  const oy = 30;
  const parts = [];
  items.forEach((it, i) => {
    const qr = create(it.text);
    const n = qr.modules.size;
    const margin = 1;
    const m = size / (n + margin * 2);
    const x = ox + i * (size + gap);
    parts.push(`<rect x="${x}" y="${oy}" width="${size}" height="${size}" fill="#fff" stroke="#d0d7de"/>`);
    parts.push(modulesPath(qr, x + margin * m, oy + margin * m, m));
    const cx = x + size / 2;
    parts.push(text(cx, oy + size + 30, it.title, { size: 17, weight: 700, anchor: 'middle' }));
    parts.push(text(cx, oy + size + 52, `${it.text.length} characters · version ${qr.version} · ${n} × ${n} modules`, { size: 14, fill: MUTED, anchor: 'middle' }));
    console.log(`density: ${it.title}: ${it.text.length} chars → version ${qr.version}`);
  });
  const w = ox * 2 + size * 2 + gap;
  const h = oy + size + 76;
  write('qr-code-density.svg', svg(w, h, parts.join('\n'), 'A short URL and a long URL encoded at the same size: the long one needs many more, smaller modules'));
}

anatomy();
const v = logoSizes();
console.log(`logo sizes: version ${v}`);
density();
