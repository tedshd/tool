# QRCode Maker (`qrcode-make.tedshd.io`) 內容與功能待辦清單

> 目標：持續累積原創實用價值、擴大長尾搜尋覆蓋、提升頁面停留與互動度，為後續重新申請 Google AdSense 打好基礎。
> 建議節奏：**每週發布 1–2 篇新指南或互動小工具**（避免同一天集中上架），並同步在 Google Search Console 追蹤索引狀態。

---

## 已完成項目（2026-12-15）

- [x] 首頁雙欄工具重構（頂部導覽、預設範例碼、即時規格列）
- [x] 6 種內容模板（URL/Text、Wi-Fi、Contact MECARD、Email、Phone、SMS）
- [x] 容錯率 L/M/Q/H、Quiet Zone（0–8 模組）、顏色對調／重設、Logo 背景留白底框
- [x] 即時可掃描性診斷（WCAG 對比度、反白偵測、Logo 佔比風險、一鍵修正）
- [x] PNG / SVG 向量匯出與剪貼簿複製
- [x] 新增 `/terms/` 使用條款頁，補齊聯絡 Email（`top9lab@gmail.com`）與 Top9Lab 營運者資訊

---

## 一、互動式計算器／小工具

將互動式計算器嵌入對應指南頁（或做成獨立工具子頁），能顯著拉開與純文字教學頁的差異：

- [x] **列印尺寸與掃描距離計算器（Print Size & Distance Calculator）**
  - 已建立獨立頁 `/tools/print-size-calculator/` 並嵌入 `/guides/qr-code-size-for-print/#calculator`
  - 功能：輸入「預計掃描距離（cm / m / in / ft）」與「字元數／容錯率」及「印刷 DPI（150 / 300 / 600）」，即時計算最小印刷寬度、總寬度（含 4 模組靜區）、QR Version、單一 module 寬度（mm）、PNG/SVG 匯出建議，並支援一鍵帶入首頁產生器。
- [x] **QR Code 容量與密度試算器（Capacity & Version Estimator）**
  - 已建立獨立頁 `/tools/capacity-estimator/`
  - 功能：貼上一段文字或網址，自動偵測 Numeric / Alphanumeric / Byte（UTF-8）編碼模式，即時對比 L / M / Q / H 四種容錯率下的 Version、網格尺寸與容量使用率，並支援一鍵帶入首頁產生器。
- [x] **前景／背景對比度與反白檢查器（Color Contrast Checker for QR）**
  - 已建立獨立頁 `/tools/contrast-checker/`
  - 功能：挑選品牌前景色與背景色，即時顯示 WCAG 對比度比值、反白風險、模擬正常／低光源／微弱模糊預覽，並支援一鍵帶入首頁產生器。
- [x] **Wi-Fi QR 字串預覽與跳脫檢查器**
  - 已建立獨立頁 `/tools/wifi-string-checker/` 並嵌入 `/guides/where-to-use-qr-codes/#wifi-checker`
  - 功能：輸入含 `;`、`:`、`\`、`"`、`,` 的 SSID 與密碼，即時顯示正確跳脫後的 `WIFI:` payload、欄位解析、安全性提醒與一鍵複製／開啟首頁 Wi-Fi 分頁（密碼不經由 URL 傳遞）。

---

## 二、新指南規劃（目標累積 10–15 篇）

> 所有新指南皆建議搭配 `qrcode/scripts/generate-guide-figures.js` 產製原創 SVG 圖解，並加上 `Article` + `BreadcrumbList` JSON-LD 與交叉內連。

### Batch 1：高搜尋意圖、直接呼應現有工具功能（優先）

- [x] **QR Code 掃不出來的 10 個常見原因與排查清單**
  - Slug：`/guides/why-qr-code-wont-scan/`
  - 標題：`Why Won't My QR Code Scan? 10 Common Causes and Fixes`
  - 重點：對比度不足、反白顏色、靜區被裁切、Logo 過大超過容錯率、模組太密印太小、曲面／反光材質、鏡頭對焦距離、連結失效；附可勾選的印刷前檢查清單與 SVG 對照圖。
- [x] **Wi-Fi QR Code 完整指南：iPhone / Android 支援度與訪客網路安全**
  - Slug：`/guides/wifi-qr-code-guide/`
  - 標題：`How to Make a Wi-Fi QR Code (and Keep Your Network Safe)`
  - 重點：WPA/WPA2/WPA3 vs WEP vs 開放網路、隱藏 SSID（`H:true`）、特殊字元跳脫規則、iOS 與 Android 實測掃描行為、為何不該印出主網路密碼（訪客網路隔離建議）。
- [x] **SVG vs PNG：印刷與數位用途該選哪種 QR Code 格式？**
  - Slug：`/guides/svg-vs-png-qr-codes/`
  - 標題：`SVG vs. PNG QR Codes: Which Format Should You Use for Print and Web?`
  - 重點：向量與點陣放大差異（附 SVG 銳利 vs PNG 模糊對照圖）、Illustrator / Figma / Canva / Word 匯入建議、300 DPI 與 150 DPI 實務、SVG 內嵌 Logo 時的注意事項。

### Batch 2：名片、色彩與印刷實務深度文

- [x] **名片聯絡人 QR Code：MECARD 與 vCard 差異與手機實測比較**
  - Slug：`/guides/mecard-vs-vcard-qr-codes/`
  - 標題：`MECARD vs. vCard QR Codes for Business Cards: Which Scans Better?`
  - 重點：同樣聯絡資訊在 MECARD 與 vCard 下的字元數與 QR 網格密度對比圖、iPhone / Android 匯入欄位差異、何時該改用個人短網址取代直接寫入名片資料。
- [x] **彩色與品牌化 QR Code 設計規範：對比度、反白與印刷材質**
  - Slug：`/guides/qr-code-color-and-contrast/`
  - 標題：`QR Code Color and Contrast Rules: Designing Branded Codes That Always Scan`
  - 重點：對比度門檻（4.5:1 以上）、為什麼紅／黃／淺灰常失敗、深色海報上如何加白色底框（而不是反白）、霧面 vs 亮面護貝與金屬／玻璃表面反光實測。
- [x] **QR Code 靜區（Quiet Zone）詳解：為什麼切掉白邊就會掃不到？**
  - Slug：`/guides/qr-code-quiet-zone/`
  - 標題：`What Is a QR Code Quiet Zone (and How Much Margin Do You Need)?`
  - 重點：ISO 18004 4-module 規範、掃描器如何辨識三個定位角（Finder Patterns）、在深色背景或照片排版時的安全底框做法（附 SVG 圖解）。

### Batch 3：進階規格、安全與資料容量

- [x] **QR Code 最多能塞多少字？Version 1–40 與四種編碼模式解析**
  - Slug：`/guides/qr-code-data-capacity/`
  - 標題：`How Much Data Fits in a QR Code? Versions, Modes, and Practical Limits`
  - 重點：Numeric / Alphanumeric / Byte / Kanji 四種編碼模式差異、為什麼全大寫網址或純數字更省格數、L/M/Q/H 容量對照表、實務上建議不超過 Version 6–10 的原因。
- [x] **QR Code 安全與防釣魚（Quishing）指南：給製作方與掃描方的建議**
  - Slug：`/guides/qr-code-security-and-phishing/`
  - 標題：`QR Code Safety: How to Spot Fake Codes and Protect Your Customers`
  - 重點：貼紙覆蓋竄改風險、不該在海報放無說明的裸碼、搭配可讀短網址建立信任、公開場合防範 Wi-Fi / 付款碼遭調包的檢查方式。

---

## 三、獨立專用工具落地頁（中長期 SEO 擴展）

> 針對高搜尋量的細分需求，建立獨立靜態入口頁或路由（預設選好對應模板＋該場景專屬說明與 FAQ）：

- [x] `/wifi-qr-code-generator/` — Wi-Fi QR Code 專用產生頁（預設 Wi-Fi 模板、特殊字元自動跳脫、專屬安全建議與 6 題 FAQ、預渲染 HTML + `WebApplication`/`BreadcrumbList`/`FAQPage` JSON-LD）
- [x] `/vcard-qr-code-generator/` — 名片聯絡人 QR Code 專用產生頁（預設聯絡人模板＋新增 vCard 3.0 / MECARD 格式切換與職稱／地址欄位、專屬設計建議與 6 題 FAQ、預渲染 HTML + JSON-LD）
- [x] `/svg-qr-code-generator/` — 印刷用 SVG QR Code 專用產生頁（主按鈕優先匯出 SVG、預設 512px、印刷 100% K 與靜區工作流程清單＋6 題 FAQ、預渲染 HTML + JSON-LD）

---

## 四、每次發布新內容的同步檢查清單

- [x] 新增頁面／文章 HTML（含 `canonical`、`meta description`、`WebApplication`/`Article` JSON-LD、`BreadcrumbList` JSON-LD、`FAQPage` JSON-LD、`AdSense` script、完整 footer 含 `Terms`）
- [x] 若為原創圖解，透過 `qrcode/scripts/generate-guide-figures.js` 產生 SVG 並放進 `qrcode/public/guides/img/`（本次為工具落地頁，無需新增圖解；既有 12 篇指南圖解已就緒）
- [x] 更新 `qrcode/public/guides/index.html`、`qrcode/public/tools/index.html` 與相關指南（Wi-Fi / MECARD vs. vCard / SVG vs. PNG）的交叉內連與 CTA
- [x] 同步更新首頁曝光 `qrcode/src/guides.json`、`qrcode/src/landingPages.json`、`qrcode/src/locales/en.json`、`qrcode/src/locales/zh-TW.json`
- [x] 更新 `qrcode/public/sitemap.xml`（加入 3 個新 URL 與 `2026-12-20` `lastmod`，共 26 頁全部驗證存在於 `build/`）與 `qrcode/public/llms.txt`
- [x] 執行 `cd qrcode && CI=true npm test && npm run build`（✅ 24/24 測試與 build/prerender 已通過）並推送至 `master` 由 GitHub Actions（`firebase-hosting-merge.yml`）自動部署至 Firebase Hosting
- [ ] 到 Google Search Console 提交 `sitemap.xml` 並手動要求索引新頁面

---

## 五、AdSense 重新送審前檢查

- [ ] 確認 Google Search Console 中首頁、`/guides/`、所有指南頁與 `/about/`、`/privacy/`、`/terms/`、`/contact/` 皆已「已建立索引」
- [ ] 至少累積 8–12 篇高品質原創指南（含自製圖解與至少 1–2 個互動計算器），且發佈時間自然分散在數週內
- [ ] 觀察 GSC 已開始出現穩定的自然搜尋曝光與點擊（建議至少間隔 2–4 週再重送審查）
- [x] 綁定自有網域 `qrcode-make.tedshd.io` 至 Firebase Hosting，取代免費 `*.web.app` 子網域，並將 canonical / og:url / JSON-LD / sitemap / robots / llms.txt 改為新網域（2027-01-01）
- [ ] 在 AdSense 後台「隱私權與訊息」→「歐洲法規」建立並**發布**同意訊息（最晚須在廣告開始顯示前完成；`/privacy/` 已載明 EEA／英國／瑞士使用者會先被詢問同意）
  - 設定：網站 `tedshd.io`、隱私權政策網址 `https://qrcode-make.tedshd.io/privacy/`、採「同意／不同意／管理選項」三按鈕版本、適用地區含 EEA／英國／瑞士
  - 測試：無痕視窗並關閉廣告封鎖器，開啟 `https://qrcode-make.tedshd.io/?fc=alwaysshow&fctype=gdpr`，確認視窗出現且三個按鈕可用
  - 確認選擇後仍有可重新修改同意的入口（通常由 Google 自動加在頁面底部）；若沒有，再於頁尾補「Privacy settings」連結（呼叫 `googlefc.showRevocationMessage()`）
