// Build 後執行：把首頁與 3 個獨立專用工具落地頁的文字內容（頂部導覽、麵包屑、標題、特色、實務建議、相關指南、FAQ、頁尾）
// 寫進對應 build/**/index.html 的 #root，並同步替換每頁專屬 <title>、meta description、canonical、OG/Twitter 與 JSON-LD，
// 讓搜尋引擎與 AdSense 審查爬蟲不需執行 JS 就能看到完整結構與文字。
// React 啟動後 createRoot 會直接取代這段靜態內容，因此不會有 hydration 不一致的問題。
// 文字來源與 App.js 相同（src/locales/en.json、src/guides.json、src/landingPages.json），不需要另外維護一份。
const fs = require('fs');
const path = require('path');

const SITE_ORIGIN = 'https://qrcode-make.tedshd.io';
const root = path.join(__dirname, '..');
const buildDir = path.join(root, 'build');
const htmlPath = path.join(buildDir, 'index.html');
const t = require(path.join(root, 'src', 'locales', 'en.json'));
const guides = require(path.join(root, 'src', 'guides.json'));
const landingPages = require(path.join(root, 'src', 'landingPages.json'));

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const toJsonLdScript = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function replaceRequired(html, regex, replacement, label) {
  if (!regex.test(html)) {
    console.error(`prerender: failed to match ${label}`);
    process.exit(1);
  }
  return html.replace(regex, replacement);
}

const year = new Date().getFullYear();

function buildFooterHtml() {
  return [
    '<footer class="site-footer">',
    `<p>${esc(t.footer_privacy)}</p>`,
    '<nav class="footer-nav" aria-label="Footer navigation">',
    `<a href="/wifi-qr-code-generator/">${esc(t.lp_wifi_nav)}</a> · `,
    `<a href="/vcard-qr-code-generator/">${esc(t.lp_vcard_nav)}</a> · `,
    `<a href="/svg-qr-code-generator/">${esc(t.lp_svg_nav)}</a> · `,
    `<a href="/tools/">${esc(t.nav_tools)}</a> · `,
    `<a href="/guides/">${esc(t.nav_guides)}</a> · `,
    `<a href="/about/">${esc(t.nav_about)}</a> · `,
    `<a href="/privacy/">${esc(t.nav_privacy)}</a> · `,
    `<a href="/terms/">${esc(t.nav_terms)}</a> · `,
    `<a href="/contact/">${esc(t.nav_contact)}</a>`,
    '</nav>',
    `<p>© ${year} QRCode Maker by <a href="https://top9lab.tedshd.io/" target="_blank" rel="noopener noreferrer">Top9Lab</a> · <a href="https://github.com/tedshd/tool" target="_blank" rel="noopener noreferrer">${esc(t.footer_source)}</a></p>`,
    '</footer>',
  ].join('');
}

function buildTopbarHtml(isHome) {
  return [
    '<nav class="site-topbar" aria-label="Main navigation">',
    '<div class="topbar-inner">',
    '<a href="/" class="brand-link"><span>QRCode Maker</span></a>',
    `<div class="topbar-links"><a href="/"${isHome ? ' class="active"' : ''}>${esc(t.nav_generator)}</a><a href="/tools/">${esc(t.nav_tools)}</a><a href="/guides/">${esc(t.nav_guides)}</a><a href="/about/">${esc(t.nav_about)}</a><a href="/contact/">${esc(t.nav_contact)}</a></div>`,
    '</div>',
    '</nav>',
  ].join('');
}

function buildWorkspaceShellHtml() {
  return [
    '<main class="workspace workspace-prerender" aria-hidden="true">',
    '<div class="mobile-bar"></div>',
    '<div class="workspace-controls">',
    '<section class="panel prerender-panel prerender-panel-1">',
    `<div class="panel-header"><span class="step-badge">1</span><p class="prerender-title">${esc(t.section_content)}</p></div>`,
    '<div class="prerender-bar"></div><div class="prerender-bar prerender-bar-lg"></div>',
    '</section>',
    '<section class="panel prerender-panel prerender-panel-2">',
    `<div class="panel-header"><span class="step-badge">2</span><p class="prerender-title">${esc(t.qrcode_setting_title)}</p></div>`,
    '<div class="prerender-bar"></div><div class="prerender-bar"></div><div class="prerender-bar"></div>',
    '</section>',
    '<section class="panel prerender-panel prerender-panel-3">',
    `<div class="panel-header"><span class="step-badge">3</span><p class="prerender-title">${esc(t.add_icon_title)}</p></div>`,
    '<div class="prerender-bar"></div>',
    '</section>',
    '</div>',
    '<aside class="workspace-preview">',
    '<div class="panel preview-panel prerender-panel prerender-preview">',
    `<div class="preview-header"><p class="prerender-title">${esc(t.preview_title)}</p></div>`,
    '<div class="prerender-qr-box"></div><div class="prerender-bar"></div><div class="prerender-bar"></div>',
    '</div>',
    '</aside>',
    '</main>',
  ].join('');
}

function buildFaqData(prefix, count) {
  const faqItemsHtml = [];
  const faqEntities = [];
  for (let i = 1; i <= count; i++) {
    const qKey = prefix ? `${prefix}_faq_q${i}` : `faq_q${i}`;
    const aKey = prefix ? `${prefix}_faq_a${i}` : `faq_a${i}`;
    if (!t[qKey]) break;
    faqItemsHtml.push(
      `<div class="faq-item"><h3>${esc(t[qKey])}</h3><p>${esc(t[aKey])}</p></div>`
    );
    faqEntities.push({
      '@type': 'Question',
      name: t[qKey],
      acceptedAnswer: { '@type': 'Answer', text: t[aKey] },
    });
  }
  return {
    faqItemsHtml,
    faqSchema: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqEntities,
    },
  };
}

function renderHome(templateHtml) {
  const { faqItemsHtml, faqSchema } = buildFaqData('', 8);
  const howToItemsHtml = [1, 2, 3].map(
    (num) =>
      `<li class="tip-card"><span class="step-badge">${num}</span><div><h3>${esc(t[`howto_step${num}_title`])}</h3><p>${esc(t[`howto_step${num}_desc`])}</p></div></li>`
  );
  const markup = [
    '<div class="App">',
    buildTopbarHtml(true),
    '<header class="hero">',
    `<h1>${esc(t.h1_title)}</h1>`,
    `<p class="hero-subtitle">${esc(t.desc)}</p>`,
    `<p class="about-desc">${esc(t.about_desc)}</p>`,
    '</header>',
    buildWorkspaceShellHtml(),
    '<section class="highlights">',
    `<div class="highlight-card"><h3>${esc(t.highlight_1_title)}</h3><p>${esc(t.highlight_1_desc)}</p></div>`,
    `<div class="highlight-card"><h3>${esc(t.highlight_2_title)}</h3><p>${esc(t.highlight_2_desc)}</p></div>`,
    `<div class="highlight-card"><h3>${esc(t.highlight_3_title)}</h3><p>${esc(t.highlight_3_desc)}</p></div>`,
    '</section>',
    '<section class="howto-section">',
    `<div class="section-head"><h2>${esc(t.howto_title)}</h2></div>`,
    '<ol class="howto-grid">',
    ...howToItemsHtml,
    '</ol>',
    '</section>',
    '<section class="dedicated-section">',
    `<div class="section-head"><h2>${esc(t.dedicated_generators_title)}</h2><a href="/tools/" class="section-link">${esc(t.dedicated_generators_view_tools)} →</a></div>`,
    '<div class="dedicated-grid">',
    ...landingPages.map(
      (p) =>
        `<a href="${p.path}" class="guide-card"><h3>${esc(t[`${p.i18nPrefix}_nav`])}</h3><p>${esc(t[`${p.i18nPrefix}_card_desc`])}</p></a>`
    ),
    '</div>',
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
    ...faqItemsHtml,
    '</div>',
    '</section>',
    buildFooterHtml(),
    '</div>',
  ].join('');

  const out = templateHtml
    .replace('</head>', `${toJsonLdScript(faqSchema)}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);

  fs.writeFileSync(htmlPath, out);
  console.log(
    `prerender: injected static content and FAQPage JSON-LD (${faqItemsHtml.length} FAQ items) into build/index.html`
  );
}

function renderLandingPage(templateHtml, page) {
  const p = page.i18nPrefix;
  const pageUrl = `${SITE_ORIGIN}${page.path}`;
  const { faqItemsHtml, faqSchema } = buildFaqData(p, page.faqCount || 6);

  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: page.appName,
    url: pageUrl,
    description: page.metaDescription,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any (Web Browser)',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'QRCode Maker',
        item: `${SITE_ORIGIN}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: page.breadcrumbName,
        item: pageUrl,
      },
    ],
  };

  const tipCardsHtml = [];
  for (let i = 1; i <= (page.tipCount || 4); i++) {
    tipCardsHtml.push(
      `<div class="tip-card"><span class="step-badge">${i}</span><div><h3>${esc(t[`${p}_tip${i}_title`])}</h3><p>${esc(t[`${p}_tip${i}_desc`])}</p></div></div>`
    );
  }

  const otherPages = landingPages.filter((item) => item.slug !== page.slug);

  const markup = [
    '<div class="App">',
    buildTopbarHtml(false),
    '<header class="hero">',
    `<nav class="hero-breadcrumb" aria-label="Breadcrumb"><a href="/">QRCode Maker</a><span> / </span><span>${esc(t[`${p}_nav`])}</span></nav>`,
    `<h1>${esc(t[`${p}_h1`])}</h1>`,
    `<p class="hero-subtitle">${esc(t[`${p}_desc`])}</p>`,
    `<p class="about-desc">${esc(t[`${p}_about`])}</p>`,
    '</header>',
    buildWorkspaceShellHtml(),
    '<section class="highlights">',
    `<div class="highlight-card"><h3>${esc(t[`${p}_h1_title`])}</h3><p>${esc(t[`${p}_h1_desc`])}</p></div>`,
    `<div class="highlight-card"><h3>${esc(t[`${p}_h2_title`])}</h3><p>${esc(t[`${p}_h2_desc`])}</p></div>`,
    `<div class="highlight-card"><h3>${esc(t[`${p}_h3_title`])}</h3><p>${esc(t[`${p}_h3_desc`])}</p></div>`,
    '</section>',
    '<section class="tips-section">',
    `<div class="section-head"><h2>${esc(t[`${p}_tips_title`])}</h2></div>`,
    '<div class="tips-grid">',
    ...tipCardsHtml,
    '</div>',
    '</section>',
    '<section class="dedicated-section">',
    `<div class="section-head"><h2>${esc(t.dedicated_generators_title)}</h2><a href="/tools/" class="section-link">${esc(t.dedicated_generators_view_tools)} →</a></div>`,
    '<div class="dedicated-grid">',
    ...otherPages.map(
      (item) =>
        `<a href="${item.path}" class="guide-card"><h3>${esc(t[`${item.i18nPrefix}_nav`])}</h3><p>${esc(t[`${item.i18nPrefix}_card_desc`])}</p></a>`
    ),
    `<a href="/" class="guide-card"><h3>${esc(t.lp_all_generators_link)}</h3><p>${esc(t.desc)}</p></a>`,
    '</div>',
    '</section>',
    '<section class="guides">',
    `<div class="section-head"><h2>${esc(t.related_resources_title)}</h2><a href="/guides/" class="section-link">${esc(t.guides_view_all)} →</a></div>`,
    '<div class="guide-grid">',
    ...page.relatedGuides.map(
      (g) =>
        `<a href="/guides/${g.slug}/" class="guide-card"><h3>${esc(t[g.key])}</h3><p>${esc(t[`${g.key}_desc`] || '')}</p></a>`
    ),
    ...page.relatedTools.map(
      (tool) =>
        `<a href="${tool.href}" class="guide-card"><h3>${esc(t[tool.key])}</h3><p>${esc(t[`${tool.key}_desc`] || '')}</p></a>`
    ),
    '</div>',
    '</section>',
    '<section class="faq">',
    `<h2>${esc(t[`${p}_faq_title`])}</h2>`,
    '<div class="faq-list">',
    ...faqItemsHtml,
    '</div>',
    '</section>',
    buildFooterHtml(),
    '</div>',
  ].join('');

  let out = templateHtml;
  out = replaceRequired(out, /<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`, `${page.slug} title`);
  out = replaceRequired(
    out,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${esc(page.metaDescription)}"/>`,
    `${page.slug} meta description`
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${esc(pageUrl)}"/>`,
    `${page.slug} og:url`
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${esc(page.ogTitle)}"/>`,
    `${page.slug} og:title`
  );
  out = replaceRequired(
    out,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${esc(page.ogDescription)}"/>`,
    `${page.slug} og:description`
  );
  out = replaceRequired(
    out,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${esc(page.ogTitle)}"/>`,
    `${page.slug} twitter:title`
  );
  out = replaceRequired(
    out,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${esc(page.ogDescription)}"/>`,
    `${page.slug} twitter:description`
  );
  out = replaceRequired(
    out,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${esc(pageUrl)}"/>`,
    `${page.slug} canonical`
  );
  out = replaceRequired(
    out,
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
    toJsonLdScript(webAppSchema),
    `${page.slug} WebApplication JSON-LD`
  );

  out = out
    .replace('</head>', `${toJsonLdScript(breadcrumbSchema)}${toJsonLdScript(faqSchema)}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);

  const targetDir = path.join(buildDir, page.slug);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), out);
  console.log(
    `prerender: generated build/${page.slug}/index.html (${faqItemsHtml.length} FAQ items, BreadcrumbList + WebApplication + FAQPage JSON-LD)`
  );
}

const templateHtml = fs.readFileSync(htmlPath, 'utf8');
const placeholder = '<div id="root"></div>';
if (!templateHtml.includes(placeholder)) {
  console.error('prerender: <div id="root"></div> not found in build/index.html');
  process.exit(1);
}
if (!templateHtml.includes('</head>')) {
  console.error('prerender: </head> not found in build/index.html');
  process.exit(1);
}

renderHome(templateHtml);
for (const page of landingPages) {
  renderLandingPage(templateHtml, page);
}
