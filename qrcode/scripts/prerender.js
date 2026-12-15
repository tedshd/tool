// Build 後執行：把首頁的文字內容（頂部導覽、標題、特色、教學卡片、FAQ、頁尾）寫進 build/index.html 的 #root，
// 讓搜尋引擎與 AdSense 審查爬蟲不需執行 JS 就能看到完整結構與文字。
// React 啟動後 createRoot 會直接取代這段靜態內容，因此不會有 hydration 不一致的問題。
// 文字來源與 App.js 相同（src/locales/en.json），不需要另外維護一份。
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const htmlPath = path.join(root, 'build', 'index.html');
const t = require(path.join(root, 'src', 'locales', 'en.json'));
const guides = require(path.join(root, 'src', 'guides.json'));

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const faqItems = [];
const faqEntities = [];
for (let i = 1; t[`faq_q${i}`]; i++) {
  faqItems.push(
    `<div class="faq-item"><h3>${esc(t[`faq_q${i}`])}</h3><p>${esc(t[`faq_a${i}`])}</p></div>`
  );
  faqEntities.push({
    '@type': 'Question',
    name: t[`faq_q${i}`],
    acceptedAnswer: { '@type': 'Answer', text: t[`faq_a${i}`] },
  });
}

// FAQPage 結構化資料，與頁面上顯示的 FAQ 同一來源。
// 把 < 轉成 \u003c，避免內容出現 </script> 時提前結束 script 標籤。
const faqJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqEntities,
}).replace(/</g, '\\u003c');

const year = new Date().getFullYear();
const markup = [
  '<div class="App">',
  '<nav class="site-topbar" aria-label="Main navigation">',
  '<div class="topbar-inner">',
  '<a href="/" class="brand-link"><span>QRCode Maker</span></a>',
  `<div class="topbar-links"><a href="/" class="active">${esc(t.nav_generator)}</a><a href="/tools/">${esc(t.nav_tools)}</a><a href="/guides/">${esc(t.nav_guides)}</a><a href="/about/">${esc(t.nav_about)}</a><a href="/contact/">${esc(t.nav_contact)}</a></div>`,
  '</div>',
  '</nav>',
  '<header class="hero">',
  `<h1>${esc(t.h1_title)}</h1>`,
  `<p class="hero-subtitle">${esc(t.desc)}</p>`,
  `<p class="about-desc">${esc(t.about_desc)}</p>`,
  '</header>',
  '<section class="highlights">',
  `<div class="highlight-card"><h3>${esc(t.highlight_1_title)}</h3><p>${esc(t.highlight_1_desc)}</p></div>`,
  `<div class="highlight-card"><h3>${esc(t.highlight_2_title)}</h3><p>${esc(t.highlight_2_desc)}</p></div>`,
  `<div class="highlight-card"><h3>${esc(t.highlight_3_title)}</h3><p>${esc(t.highlight_3_desc)}</p></div>`,
  '</section>',
  '<section class="guides">',
  `<div class="section-head"><h2>${esc(t.guides_title)}</h2><a href="/guides/" class="section-link">${esc(t.guides_view_all)} →</a></div>`,
  '<div class="guide-grid">',
  ...guides.map(
    (g) =>
      `<a href="/guides/${g.slug}/" class="guide-card"><h3>${esc(t[g.key])}</h3><p>${esc(t[`${g.key}_desc`] || '')}</p></a>`
  ),
  '</div>',
  '</section>',
  '<section class="faq">',
  `<h2>${esc(t.faq_title)}</h2>`,
  '<div class="faq-list">',
  ...faqItems,
  '</div>',
  '</section>',
  '<footer class="site-footer">',
  `<p>${esc(t.footer_privacy)}</p>`,
  `<nav class="footer-nav" aria-label="Footer navigation"><a href="/tools/">${esc(t.nav_tools)}</a> · <a href="/guides/">${esc(t.nav_guides)}</a> · <a href="/about/">${esc(t.nav_about)}</a> · <a href="/privacy/">${esc(t.nav_privacy)}</a> · <a href="/terms/">${esc(t.nav_terms)}</a> · <a href="/contact/">${esc(t.nav_contact)}</a></nav>`,
  `<p>© ${year} QRCode Maker by <a href="https://top9lab.tedshd.io/" target="_blank" rel="noopener noreferrer">Top9Lab</a> · <a href="https://github.com/tedshd/tool" target="_blank" rel="noopener noreferrer">${esc(t.footer_source)}</a></p>`,
  '</footer>',
  '</div>',
].join('');

const html = fs.readFileSync(htmlPath, 'utf8');
const placeholder = '<div id="root"></div>';
if (!html.includes(placeholder)) {
  console.error('prerender: <div id="root"></div> not found in build/index.html');
  process.exit(1);
}
if (!html.includes('</head>')) {
  console.error('prerender: </head> not found in build/index.html');
  process.exit(1);
}
const out = html
  .replace('</head>', `<script type="application/ld+json">${faqJsonLd}</script></head>`)
  .replace(placeholder, `<div id="root">${markup}</div>`);
fs.writeFileSync(htmlPath, out);
console.log(`prerender: injected static content and FAQPage JSON-LD (${faqItems.length} FAQ items) into build/index.html`);
