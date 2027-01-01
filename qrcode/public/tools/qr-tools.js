/* Shared interactive calculators and mini-tools for QRCode Maker.
 * Works both in browsers (window.QRTools) and in Node/Jest (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.QRTools = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Exact ISO/IEC 18004 capacity tables verified against node-qrcode (Versions 1..40)
  var CAPACITY = {
    numeric: {
      L: [41,77,127,187,255,322,370,461,552,652,772,883,1022,1101,1250,1408,1548,1725,1903,2061,2232,2409,2620,2812,3057,3283,3517,3669,3909,4158,4417,4686,4965,5253,5529,5836,6153,6479,6743,7089],
      M: [34,63,101,149,202,255,293,365,432,513,604,691,796,871,991,1082,1212,1346,1500,1600,1708,1872,2059,2188,2395,2544,2701,2857,3035,3289,3486,3693,3909,4134,4343,4588,4775,5039,5313,5596],
      Q: [27,48,77,111,144,178,207,259,312,364,427,489,580,621,703,775,876,948,1063,1159,1224,1358,1468,1588,1718,1804,1933,2085,2181,2358,2473,2670,2805,2949,3081,3244,3417,3599,3791,3993],
      H: [17,34,58,82,106,139,154,202,235,288,331,374,427,468,530,602,674,746,813,919,969,1056,1108,1228,1286,1425,1501,1581,1677,1782,1897,2022,2157,2301,2361,2524,2625,2735,2927,3057]
    },
    alphanumeric: {
      L: [25,47,77,114,154,195,224,279,335,395,468,535,619,667,758,854,938,1046,1153,1249,1352,1460,1588,1704,1853,1990,2132,2223,2369,2520,2677,2840,3009,3183,3351,3537,3729,3927,4087,4296],
      M: [20,38,61,90,122,154,178,221,262,311,366,419,483,528,600,656,734,816,909,970,1035,1134,1248,1326,1451,1542,1637,1732,1839,1994,2113,2238,2369,2506,2632,2780,2894,3054,3220,3391],
      Q: [16,29,47,67,87,108,125,157,189,221,259,296,352,376,426,470,531,574,644,702,742,823,890,963,1041,1094,1172,1263,1322,1429,1499,1618,1700,1787,1867,1966,2071,2181,2298,2420],
      H: [10,20,35,50,64,84,93,122,143,174,200,227,259,283,321,365,408,452,493,557,587,640,672,744,779,864,910,958,1016,1080,1150,1226,1307,1394,1431,1530,1591,1658,1774,1852]
    },
    byte: {
      L: [17,32,53,78,106,134,154,192,230,271,321,367,425,458,520,586,644,718,792,858,929,1003,1091,1171,1273,1367,1465,1528,1628,1732,1840,1952,2068,2188,2303,2431,2563,2699,2809,2953],
      M: [14,26,42,62,84,106,122,152,180,213,251,287,331,362,412,450,504,560,624,666,711,779,857,911,997,1059,1125,1190,1264,1370,1452,1538,1628,1722,1809,1911,1989,2099,2213,2331],
      Q: [11,20,32,46,60,74,86,108,130,151,177,203,241,258,292,322,364,394,442,482,509,565,611,661,715,751,805,868,908,982,1030,1112,1168,1228,1283,1351,1423,1499,1579,1663],
      H: [7,14,24,34,44,58,64,84,98,119,137,155,177,194,220,250,280,310,338,382,403,439,461,511,535,593,625,658,698,742,790,842,898,958,983,1051,1093,1139,1219,1273]
    }
  };

  var EC_META = {
    L: { name: 'L (Low)', recoveryPct: 7 },
    M: { name: 'M (Medium)', recoveryPct: 15 },
    Q: { name: 'Q (Quartile)', recoveryPct: 25 },
    H: { name: 'H (High)', recoveryPct: 30 }
  };

  var ALPHANUMERIC_RE = /^[0-9A-Z $%*+\-./:]+$/;
  var NUMERIC_RE = /^[0-9]+$/;

  function utf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    return unescape(encodeURIComponent(str)).length;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---- 1. Capacity & Version Estimator ----

  function detectEncodingMode(text) {
    var value = String(text || '');
    if (!value) {
      return { mode: 'byte', length: 0, charCount: 0 };
    }
    if (NUMERIC_RE.test(value)) {
      return { mode: 'numeric', length: value.length, charCount: value.length };
    }
    if (ALPHANUMERIC_RE.test(value)) {
      return { mode: 'alphanumeric', length: value.length, charCount: value.length };
    }
    return { mode: 'byte', length: utf8ByteLength(value), charCount: value.length };
  }

  function estimateForLength(length, mode, ecLevel) {
    var safeMode = CAPACITY[mode] ? mode : 'byte';
    var safeEc = EC_META[ecLevel] ? ecLevel : 'M';
    var table = CAPACITY[safeMode][safeEc];
    var effectiveLen = Math.max(0, Number(length) || 0);

    if (effectiveLen === 0) {
      return {
        ecLevel: safeEc,
        recoveryPct: EC_META[safeEc].recoveryPct,
        mode: safeMode,
        length: 0,
        version: 1,
        modules: 21,
        capacity: table[0],
        maxCapacity: table[39],
        utilizationPct: 0,
        overflow: false,
        density: 'low'
      };
    }

    for (var i = 0; i < table.length; i++) {
      if (effectiveLen <= table[i]) {
        var ver = i + 1;
        var modules = 21 + (ver - 1) * 4;
        var density = ver <= 3 ? 'low' : ver <= 6 ? 'moderate' : ver <= 10 ? 'dense' : 'very-dense';
        return {
          ecLevel: safeEc,
          recoveryPct: EC_META[safeEc].recoveryPct,
          mode: safeMode,
          length: effectiveLen,
          version: ver,
          modules: modules,
          capacity: table[i],
          maxCapacity: table[39],
          utilizationPct: Math.round((effectiveLen / table[i]) * 100),
          overflow: false,
          density: density
        };
      }
    }

    return {
      ecLevel: safeEc,
      recoveryPct: EC_META[safeEc].recoveryPct,
      mode: safeMode,
      length: effectiveLen,
      version: null,
      modules: null,
      capacity: table[39],
      maxCapacity: table[39],
      utilizationPct: 100,
      overflow: true,
      density: 'overflow'
    };
  }

  function estimateAllLevels(text) {
    var info = detectEncodingMode(text);
    var levels = ['L', 'M', 'Q', 'H'];
    var rows = levels.map(function (ec) {
      return estimateForLength(info.length, info.mode, ec);
    });
    return {
      mode: info.mode,
      length: info.length,
      charCount: info.charCount,
      rows: rows
    };
  }

  // ---- 2. Print Size & Scanning Distance Calculator ----

  function calculatePrintSize(options) {
    var distanceCm = Math.max(5, Number(options && options.distanceCm) || 30);
    var charCount = Math.max(1, Math.min(2953, Number(options && options.charCount) || 32));
    var ecLevel = EC_META[options && options.ecLevel] ? options.ecLevel : 'M';
    var dpi = Math.max(72, Math.min(1200, Number(options && options.dpi) || 300));
    var margin = Math.max(0, Math.min(8, options && options.margin !== undefined ? Number(options.margin) : 4));
    var mode = CAPACITY[options && options.mode] ? options.mode : 'byte';

    var est = estimateForLength(charCount, mode, ecLevel);
    var modules = est.modules || 177;
    var version = est.version || 40;

    // 10:1 distance rule, minimum 2.0 cm for reliable camera close-focus
    var distanceMinCm = Math.max(2.0, distanceCm / 10);

    // Module-size floor: at close range each module should be >= 0.45 mm;
    // at longer range scale gently with distance so dense codes remain legible.
    var minModuleMm = Math.max(0.45, (distanceCm * 10) / 650);
    var densityMinCm = (modules * minModuleMm) / 10;

    var codeWidthCm = Math.max(distanceMinCm, densityMinCm, 2.0);
    var codeWidthIn = codeWidthCm / 2.54;

    var totalModules = modules + margin * 2;
    var totalWidthCm = codeWidthCm * (totalModules / modules);
    var totalWidthIn = totalWidthCm / 2.54;

    var moduleSizeMm = (codeWidthCm * 10) / modules;
    var recommendedPx = Math.ceil(totalWidthIn * dpi);
    // Round up to nearest 16px within generator's 64..1024px PNG range
    var generatorPx = Math.min(1024, Math.max(128, Math.ceil(recommendedPx / 16) * 16));
    var suggestSvg = recommendedPx > 1024 || codeWidthCm >= 8;

    var limitingFactor = densityMinCm > distanceMinCm ? 'density' : 'distance';

    var params = new URLSearchParams({
      size: String(generatorPx),
      ec: ecLevel,
      margin: String(margin)
    });

    return {
      distanceCm: distanceCm,
      charCount: charCount,
      ecLevel: ecLevel,
      dpi: dpi,
      margin: margin,
      version: version,
      modules: modules,
      totalModules: totalModules,
      overflow: est.overflow,
      codeWidthCm: Number(codeWidthCm.toFixed(1)),
      codeWidthIn: Number(codeWidthIn.toFixed(2)),
      totalWidthCm: Number(totalWidthCm.toFixed(1)),
      totalWidthIn: Number(totalWidthIn.toFixed(2)),
      moduleSizeMm: Number(moduleSizeMm.toFixed(2)),
      recommendedPx: recommendedPx,
      generatorPx: generatorPx,
      suggestSvg: suggestSvg,
      limitingFactor: limitingFactor,
      generatorUrl: '/?' + params.toString()
    };
  }

  // ---- 3. Color Contrast & Inversion Checker ----

  function normalizeHex(hex, fallback) {
    var clean = String(hex || '').replace(/^#/, '').trim();
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return '#' + clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return '#' + clean.toLowerCase();
    }
    return fallback || '#000000';
  }

  function parseHex(hex) {
    var norm = normalizeHex(hex, '#000000').slice(1);
    return {
      r: parseInt(norm.slice(0, 2), 16),
      g: parseInt(norm.slice(2, 4), 16),
      b: parseInt(norm.slice(4, 6), 16)
    };
  }

  function relativeLuminance(rgb) {
    function chan(c) {
      var s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * chan(rgb.r) + 0.7152 * chan(rgb.g) + 0.0722 * chan(rgb.b);
  }

  function analyzeContrastColors(fgHex, bgHex) {
    var fg = normalizeHex(fgHex, '#000000');
    var bg = normalizeHex(bgHex, '#ffffff');
    var fgLum = relativeLuminance(parseHex(fg));
    var bgLum = relativeLuminance(parseHex(bg));
    var lighter = Math.max(fgLum, bgLum);
    var darker = Math.min(fgLum, bgLum);
    var ratio = (lighter + 0.05) / (darker + 0.05);
    var inverted = fgLum > bgLum + 0.05;

    var rating = 'excellent';
    var summary = 'High contrast dark-on-light pairing. Reliable across phones, lighting conditions, and print finishes.';
    if (ratio < 3.0) {
      rating = 'fail';
      summary = 'Contrast is too low (' + ratio.toFixed(1) + ':1). Phone cameras will struggle to separate squares from the background.';
    } else if (inverted) {
      rating = 'caution';
      summary = 'Inverted code (light squares on dark background). Modern phones often scan it, but older scanners and glossy prints frequently fail.';
    } else if (ratio < 4.5) {
      rating = 'caution';
      summary = 'Borderline contrast (' + ratio.toFixed(1) + ':1). It may scan on screen but fail in dim lighting or on matte paper. Aim for 4.5:1 or higher.';
    } else if (ratio < 7.0) {
      rating = 'good';
      summary = 'Good contrast (' + ratio.toFixed(1) + ':1). Test a real print under normal room lighting before printing in bulk.';
    }

    var params = new URLSearchParams({
      fg: fg.slice(1),
      bg: bg.slice(1)
    });

    return {
      fg: fg,
      bg: bg,
      ratio: Number(ratio.toFixed(1)),
      inverted: inverted,
      rating: rating,
      summary: summary,
      generatorUrl: '/?' + params.toString()
    };
  }

  // ---- 4. Wi-Fi QR String & Escape Checker ----

  var WIFI_SPECIAL_RE = /([\\;,:"])/g;

  function escapeWifiValue(value) {
    return String(value || '').replace(WIFI_SPECIAL_RE, '\\$1');
  }

  function findSpecialChars(value) {
    var str = String(value || '');
    var found = [];
    var seen = {};
    var match;
    var re = /([\\;,:"])/g;
    while ((match = re.exec(str)) !== null) {
      if (!seen[match[1]]) {
        seen[match[1]] = true;
        found.push(match[1]);
      }
    }
    return found;
  }

  function buildWifiInspection(options) {
    var ssid = String((options && options.ssid) || '');
    var password = String((options && options.password) || '');
    var encryption = (options && options.encryption) || 'WPA';
    var hidden = Boolean(options && options.hidden);

    if (['WPA', 'WEP', 'nopass'].indexOf(encryption) === -1) {
      encryption = 'WPA';
    }

    var escapedSsid = escapeWifiValue(ssid);
    var escapedPassword = encryption === 'nopass' ? '' : escapeWifiValue(password);

    var ssidSpecials = findSpecialChars(ssid);
    var passSpecials = encryption === 'nopass' ? [] : findSpecialChars(password);

    var payload = '';
    if (ssid.trim()) {
      var passPart = encryption === 'nopass' ? '' : 'P:' + escapedPassword + ';';
      var hiddenPart = hidden ? 'H:true;' : '';
      payload = 'WIFI:T:' + encryption + ';S:' + escapedSsid + ';' + passPart + hiddenPart + ';';
    }

    var est = estimateForLength(payload ? utf8ByteLength(payload) : 0, 'byte', 'M');

    var warnings = [];
    if (!ssid.trim()) {
      warnings.push('Enter a network name (SSID) to generate a valid Wi-Fi QR string.');
    }
    if (encryption !== 'nopass' && !password) {
      warnings.push('Security is set to ' + encryption + ' but password is empty. Switch to "nopass" if this is an open network.');
    }
    if (encryption === 'WEP') {
      warnings.push('WEP is an outdated security protocol. Most modern routers use WPA2/WPA3 (encoded as T:WPA).');
    }
    if (ssidSpecials.length > 0 || passSpecials.length > 0) {
      warnings.push('Special characters (' + ssidSpecials.concat(passSpecials).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' ') + ') were escaped with a backslash so scanners do not split fields early.');
    }
    if (hidden) {
      warnings.push('Hidden networks (H:true) are supported inconsistently on some older Android and iOS versions. Test with both platforms.');
    }

    var tokens = [
      { key: 'T', value: encryption, desc: 'Security type (WPA covers WPA/WPA2/WPA3)' },
      { key: 'S', value: escapedSsid || '(empty)', desc: 'Network name (SSID), escaped if needed' }
    ];
    if (encryption !== 'nopass') {
      tokens.push({ key: 'P', value: escapedPassword || '(empty)', desc: 'Network password, escaped if needed' });
    }
    if (hidden) {
      tokens.push({ key: 'H', value: 'true', desc: 'Marks SSID as hidden (not broadcast)' });
    }

    // Never put passwords in URL query params (avoid browser history/referer exposure);
    // only hand off non-sensitive settings (mode, ssid, enc, hidden) to the main generator.
    var params = new URLSearchParams({
      mode: 'wifi',
      enc: encryption
    });
    if (ssid.trim()) params.set('ssid', ssid.trim());
    if (hidden) params.set('hidden', '1');

    return {
      payload: payload,
      escapedSsid: escapedSsid,
      escapedPassword: escapedPassword,
      ssidSpecials: ssidSpecials,
      passSpecials: passSpecials,
      needsEscaping: ssidSpecials.length > 0 || passSpecials.length > 0,
      tokens: tokens,
      qrVersionM: est.version,
      modulesM: est.modules,
      warnings: warnings,
      generatorUrl: '/?' + params.toString()
    };
  }

  // ---- Sample SVG pattern for the Contrast Checker preview (21x21 Version 1 QR structure) ----
  // Real valid Version 1-M QR matrix for "https://qr.io" look-alike pattern with proper finder/timing patterns
  var PREVIEW_MATRIX = [
    '111111101010101111111',
    '100000100110001000001',
    '101110101101101011101',
    '101110100010101011101',
    '101110101011001011101',
    '100000100100101000001',
    '111111101010101111111',
    '000000001101000000000',
    '101101110010110101101',
    '010010001101001010010',
    '110101101011010110101',
    '001010010100101001010',
    '101101101101011010111',
    '000000001010100101001',
    '111111100101011011101',
    '100000101100100100010',
    '101110100011011011011',
    '101110101101001100101',
    '101110100110110010110',
    '100000101001011101001',
    '111111101101001011101'
  ];

  function buildPreviewQrSvg(fg, bg) {
    var margin = 4;
    var size = PREVIEW_MATRIX.length;
    var total = size + margin * 2;
    var paths = [];
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        if (PREVIEW_MATRIX[r][c] === '1') {
          paths.push('M' + (c + margin) + ',' + (r + margin) + 'h1v1h-1z');
        }
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" role="img" aria-label="Color contrast QR preview">' +
      '<rect width="' + total + '" height="' + total + '" fill="' + escapeHtml(bg) + '"/>' +
      '<path fill="' + escapeHtml(fg) + '" d="' + paths.join('') + '"/>' +
      '</svg>'
    );
  }

  // ---- DOM Widget Mount Helpers ----

  function mountPrintCalculator(el) {
    el.classList.add('qr-widget');
    el.innerHTML = [
      '<div class="qrw-header">',
      '  <div><h3>Interactive Print Size &amp; Distance Calculator</h3><p class="qrw-sub">Estimate minimum print width, module size, and PNG/SVG export settings before going to press.</p></div>',
      '  <div class="qrw-presets" role="group" aria-label="Common print presets">',
      '    <button type="button" class="qrw-chip" data-preset="card">Business card</button>',
      '    <button type="button" class="qrw-chip" data-preset="menu">Table menu</button>',
      '    <button type="button" class="qrw-chip" data-preset="poster">Wall poster</button>',
      '    <button type="button" class="qrw-chip" data-preset="banner">Banner (5 m)</button>',
      '  </div>',
      '</div>',
      '<div class="qrw-grid-2">',
      '  <div class="qrw-field">',
      '    <label for="qrw-dist">Scanning distance</label>',
      '    <div class="qrw-input-row">',
      '      <input id="qrw-dist" type="number" min="5" max="2000" step="5" value="40" />',
      '      <select id="qrw-dist-unit" aria-label="Distance unit">',
      '        <option value="cm" selected>cm</option>',
      '        <option value="m">meters</option>',
      '        <option value="in">inches</option>',
      '        <option value="ft">feet</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="qrw-field">',
      '    <label for="qrw-chars">Content length (characters)</label>',
      '    <input id="qrw-chars" type="number" min="1" max="2000" value="38" />',
      '  </div>',
      '  <div class="qrw-field">',
      '    <label for="qrw-ec">Error correction level</label>',
      '    <select id="qrw-ec">',
      '      <option value="L">L — 7% recovery</option>',
      '      <option value="M" selected>M — 15% recovery (default)</option>',
      '      <option value="Q">Q — 25% recovery</option>',
      '      <option value="H">H — 30% recovery (logos)</option>',
      '    </select>',
      '  </div>',
      '  <div class="qrw-field">',
      '    <label for="qrw-dpi">Print resolution (DPI)</label>',
      '    <select id="qrw-dpi">',
      '      <option value="150">150 DPI (banners / large posters)</option>',
      '      <option value="300" selected>300 DPI (cards / flyers / menus)</option>',
      '      <option value="600">600 DPI (fine commercial print)</option>',
      '    </select>',
      '  </div>',
      '</div>',
      '<div class="qrw-results" aria-live="polite"></div>',
      '<div class="qrw-actions">',
      '  <a class="qrw-btn-primary" id="qrw-print-open" href="/">Open these settings in QRCode Maker →</a>',
      '</div>'
    ].join('');

    var distInput = el.querySelector('#qrw-dist');
    var unitSelect = el.querySelector('#qrw-dist-unit');
    var charsInput = el.querySelector('#qrw-chars');
    var ecSelect = el.querySelector('#qrw-ec');
    var dpiSelect = el.querySelector('#qrw-dpi');
    var resultsBox = el.querySelector('.qrw-results');
    var openLink = el.querySelector('#qrw-print-open');

    var PRESETS = {
      card: { dist: 20, unit: 'cm', chars: 32, ec: 'M', dpi: '300' },
      menu: { dist: 45, unit: 'cm', chars: 45, ec: 'M', dpi: '300' },
      poster: { dist: 2, unit: 'm', chars: 40, ec: 'M', dpi: '300' },
      banner: { dist: 5, unit: 'm', chars: 35, ec: 'Q', dpi: '150' }
    };

    function toCm(val, unit) {
      var n = Number(val) || 0;
      if (unit === 'm') return n * 100;
      if (unit === 'in') return n * 2.54;
      if (unit === 'ft') return n * 30.48;
      return n;
    }

    function update() {
      var res = calculatePrintSize({
        distanceCm: toCm(distInput.value, unitSelect.value),
        charCount: Number(charsInput.value) || 1,
        ecLevel: ecSelect.value,
        dpi: Number(dpiSelect.value) || 300,
        margin: 4
      });

      var formatRec = res.suggestSvg
        ? '<strong>SVG vector recommended</strong> (needs ~' + res.recommendedPx + ' px at ' + res.dpi + ' DPI)'
        : '<strong>PNG ' + res.generatorPx + ' × ' + res.generatorPx + ' px</strong> (or SVG vector)';

      var factorNote = res.limitingFactor === 'density'
        ? 'Driven by <strong>data density</strong> (Version ' + res.version + ', ' + res.modules + '×' + res.modules + ' grid) so individual squares stay at least ' + res.moduleSizeMm + ' mm wide.'
        : 'Driven by the <strong>10:1 scanning distance rule</strong> (with a 2.0 cm minimum floor).';

      resultsBox.innerHTML = [
        '<div class="qrw-metrics">',
        '  <div class="qrw-stat"><span class="qrw-stat-label">Min QR pattern width</span><strong class="qrw-stat-val">' + res.codeWidthCm + ' cm</strong><span class="qrw-stat-sub">' + res.codeWidthIn + ' in (excluding margin)</span></div>',
        '  <div class="qrw-stat"><span class="qrw-stat-label">Total width w/ quiet zone</span><strong class="qrw-stat-val">' + res.totalWidthCm + ' cm</strong><span class="qrw-stat-sub">' + res.totalWidthIn + ' in (4-module border)</span></div>',
        '  <div class="qrw-stat"><span class="qrw-stat-label">Grid &amp; module size</span><strong class="qrw-stat-val">V' + res.version + ' (' + res.modules + '×' + res.modules + ')</strong><span class="qrw-stat-sub">~' + res.moduleSizeMm + ' mm per square</span></div>',
        '</div>',
        '<p class="qrw-note">Export recommendation: ' + formatRec + '. ' + factorNote + '</p>'
      ].join('');

      openLink.href = res.generatorUrl;
    }

    el.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = PRESETS[btn.getAttribute('data-preset')];
        if (!p) return;
        distInput.value = p.dist;
        unitSelect.value = p.unit;
        charsInput.value = p.chars;
        ecSelect.value = p.ec;
        dpiSelect.value = p.dpi;
        update();
      });
    });

    [distInput, unitSelect, charsInput, ecSelect, dpiSelect].forEach(function (input) {
      input.addEventListener('input', update);
      input.addEventListener('change', update);
    });

    update();
  }

  function mountCapacityEstimator(el) {
    el.classList.add('qr-widget');
    el.innerHTML = [
      '<div class="qrw-header">',
      '  <div><h3>QR Code Capacity &amp; Version Estimator</h3><p class="qrw-sub">Paste any URL or text to compare Version, grid density, and remaining capacity across L, M, Q, and H error correction.</p></div>',
      '  <div class="qrw-presets" role="group" aria-label="Sample inputs">',
      '    <button type="button" class="qrw-chip" data-sample="short">Short URL</button>',
      '    <button type="button" class="qrw-chip" data-sample="utm">URL + UTM tags</button>',
      '    <button type="button" class="qrw-chip" data-sample="upper">UPPERCASE URL</button>',
      '    <button type="button" class="qrw-chip" data-sample="mecard">MECARD contact</button>',
      '  </div>',
      '</div>',
      '<div class="qrw-field">',
      '  <label for="qrw-cap-text">Text or URL to analyze</label>',
      '  <textarea id="qrw-cap-text" rows="3" placeholder="Paste your URL or text here...">https://qrcode-make.tedshd.io/</textarea>',
      '</div>',
      '<div class="qrw-results" aria-live="polite"></div>',
      '<div class="qrw-actions">',
      '  <a class="qrw-btn-primary" id="qrw-cap-open" href="/">Generate this QR code →</a>',
      '</div>'
    ].join('');

    var textarea = el.querySelector('#qrw-cap-text');
    var resultsBox = el.querySelector('.qrw-results');
    var openLink = el.querySelector('#qrw-cap-open');

    var SAMPLES = {
      short: 'https://example.com/menu',
      utm: 'https://example.com/spring-collection/featured?utm_source=qr&utm_medium=poster&utm_campaign=launch_2026&ref=storefront_west',
      upper: 'HTTPS://EXAMPLE.COM/MENU',
      mecard: 'MECARD:N:Doe,Jane;TEL:+12025550100;EMAIL:jane@example.com;ORG:Acme Studio;URL:https://example.com;;'
    };

    var MODE_LABELS = {
      numeric: 'Numeric (most compact — digits only)',
      alphanumeric: 'Alphanumeric (compact — uppercase A–Z, 0–9, and basic symbols)',
      byte: 'Byte / UTF-8 (standard — lowercase, mixed case, Unicode)'
    };

    function badgeForDensity(d) {
      if (d === 'low') return '<span class="qrw-badge qrw-badge-good">Easy scan</span>';
      if (d === 'moderate') return '<span class="qrw-badge qrw-badge-info">Balanced</span>';
      if (d === 'dense') return '<span class="qrw-badge qrw-badge-warn">Dense</span>';
      if (d === 'very-dense') return '<span class="qrw-badge qrw-badge-bad">Very dense</span>';
      return '<span class="qrw-badge qrw-badge-bad">Exceeds limit</span>';
    }

    function update() {
      var val = textarea.value;
      var est = estimateAllLevels(val);

      var rowsHtml = est.rows.map(function (r) {
        if (r.overflow) {
          return '<tr><td><strong>' + r.ecLevel + '</strong> (' + r.recoveryPct + '%)</td><td colspan="3">Exceeds Version 40 limit (max ' + r.maxCapacity + ')</td><td>' + badgeForDensity('overflow') + '</td></tr>';
        }
        return [
          '<tr>',
          '  <td><strong>' + r.ecLevel + '</strong> (' + r.recoveryPct + '%)</td>',
          '  <td>Version ' + r.version + '</td>',
          '  <td>' + r.modules + ' × ' + r.modules + '</td>',
          '  <td>' + r.length + ' / ' + r.capacity + ' (' + r.utilizationPct + '%)</td>',
          '  <td>' + badgeForDensity(r.density) + '</td>',
          '</tr>'
        ].join('');
      }).join('');

      var unitWord = est.mode === 'byte' ? 'UTF-8 bytes' : 'characters';
      var tip = '';
      if (est.mode === 'byte' && /^[a-z0-9 $%*+\-./:]+$/i.test(val) && /[a-z]/.test(val)) {
        tip = '<p class="qrw-note">Tip: Because this string uses lowercase letters, it encodes in Byte mode. Converting an uppercase-safe URL or code to ALL CAPS switches to Alphanumeric mode and shrinks the grid.</p>';
      } else if (est.rows[1].version && est.rows[1].version >= 7) {
        tip = '<p class="qrw-note">Note: At Version ' + est.rows[1].version + ' (level M), the QR code includes a center alignment pattern and smaller squares. Consider shortening the URL or printing larger.</p>';
      }

      resultsBox.innerHTML = [
        '<div class="qrw-meta-bar">',
        '  <span>Encoding mode: <strong>' + escapeHtml(MODE_LABELS[est.mode]) + '</strong></span>',
        '  <span>Length: <strong>' + est.length + ' ' + unitWord + '</strong></span>',
        '</div>',
        '<div class="qrw-table-wrap"><table><thead><tr><th>EC Level</th><th>Version</th><th>Grid size</th><th>Version capacity</th><th>Scanability</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>',
        tip
      ].join('');

      var trimmed = val.trim();
      openLink.href = trimmed ? '/?text=' + encodeURIComponent(trimmed) : '/';
    }

    el.querySelectorAll('[data-sample]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sample = SAMPLES[btn.getAttribute('data-sample')];
        if (sample) {
          textarea.value = sample;
          update();
        }
      });
    });

    textarea.addEventListener('input', update);
    update();
  }

  function mountContrastChecker(el) {
    el.classList.add('qr-widget');
    el.innerHTML = [
      '<div class="qrw-header">',
      '  <div><h3>QR Code Color Contrast &amp; Inversion Checker</h3><p class="qrw-sub">Test brand colors before printing. Preview how they look in normal light, dim rooms, and slight camera blur.</p></div>',
      '  <div class="qrw-presets" role="group" aria-label="Color presets">',
      '    <button type="button" class="qrw-chip" data-fg="#000000" data-bg="#ffffff">Classic B&amp;W</button>',
      '    <button type="button" class="qrw-chip" data-fg="#1e1b4b" data-bg="#f8fafc">Navy on white</button>',
      '    <button type="button" class="qrw-chip" data-fg="#ffffff" data-bg="#111827">Inverted</button>',
      '    <button type="button" class="qrw-chip" data-fg="#eab308" data-bg="#ffffff">Low contrast</button>',
      '  </div>',
      '</div>',
      '<div class="qrw-contrast-layout">',
      '  <div class="qrw-contrast-controls">',
      '    <div class="qrw-grid-2">',
      '      <div class="qrw-field">',
      '        <label for="qrw-fg-color">Foreground (squares)</label>',
      '        <div class="qrw-color-pair">',
      '          <input id="qrw-fg-color" type="color" value="#1e1b4b" />',
      '          <input id="qrw-fg-hex" type="text" value="#1e1b4b" maxlength="7" aria-label="Foreground hex color" />',
      '        </div>',
      '      </div>',
      '      <div class="qrw-field">',
      '        <label for="qrw-bg-color">Background</label>',
      '        <div class="qrw-color-pair">',
      '          <input id="qrw-bg-color" type="color" value="#ffffff" />',
      '          <input id="qrw-bg-hex" type="text" value="#ffffff" maxlength="7" aria-label="Background hex color" />',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div class="qrw-inline-btns">',
      '      <button type="button" class="qrw-btn-secondary" id="qrw-swap">Swap colors</button>',
      '      <button type="button" class="qrw-btn-secondary" id="qrw-reset-bw">Reset to B&amp;W</button>',
      '    </div>',
      '    <div class="qrw-results" aria-live="polite"></div>',
      '    <div class="qrw-actions">',
      '      <a class="qrw-btn-primary" id="qrw-contrast-open" href="/">Use these colors in QRCode Maker →</a>',
      '    </div>',
      '  </div>',
      '  <div class="qrw-contrast-preview-col">',
      '    <div class="qrw-sim-tabs" role="group" aria-label="Camera condition simulation">',
      '      <button type="button" class="qrw-chip is-active" data-sim="normal">Normal</button>',
      '      <button type="button" class="qrw-chip" data-sim="dim">Dim room</button>',
      '      <button type="button" class="qrw-chip" data-sim="blur">Slight blur</button>',
      '    </div>',
      '    <div class="qrw-preview-frame" id="qrw-contrast-preview"></div>',
      '  </div>',
      '</div>'
    ].join('');

    var fgPicker = el.querySelector('#qrw-fg-color');
    var fgHex = el.querySelector('#qrw-fg-hex');
    var bgPicker = el.querySelector('#qrw-bg-color');
    var bgHex = el.querySelector('#qrw-bg-hex');
    var resultsBox = el.querySelector('.qrw-results');
    var previewBox = el.querySelector('#qrw-contrast-preview');
    var openLink = el.querySelector('#qrw-contrast-open');

    var BADGE_MAP = {
      excellent: '<span class="qrw-badge qrw-badge-good">Excellent</span>',
      good: '<span class="qrw-badge qrw-badge-info">Good</span>',
      caution: '<span class="qrw-badge qrw-badge-warn">Caution</span>',
      fail: '<span class="qrw-badge qrw-badge-bad">Likely to fail</span>'
    };

    function update() {
      var res = analyzeContrastColors(fgHex.value, bgHex.value);
      fgPicker.value = res.fg;
      bgPicker.value = res.bg;

      resultsBox.innerHTML = [
        '<div class="qrw-metrics qrw-metrics-2">',
        '  <div class="qrw-stat"><span class="qrw-stat-label">Contrast ratio</span><strong class="qrw-stat-val">' + res.ratio + ':1</strong><span class="qrw-stat-sub">Target ≥ 4.5:1 (21:1 max)</span></div>',
        '  <div class="qrw-stat"><span class="qrw-stat-label">Scanability rating</span><div class="qrw-stat-badge">' + BADGE_MAP[res.rating] + '</div><span class="qrw-stat-sub">' + (res.inverted ? 'Inverted polarity' : 'Standard dark-on-light') + '</span></div>',
        '</div>',
        '<p class="qrw-note">' + escapeHtml(res.summary) + '</p>'
      ].join('');

      previewBox.innerHTML = buildPreviewQrSvg(res.fg, res.bg);
      openLink.href = res.generatorUrl;
    }

    fgPicker.addEventListener('input', function () { fgHex.value = fgPicker.value; update(); });
    bgPicker.addEventListener('input', function () { bgHex.value = bgPicker.value; update(); });
    fgHex.addEventListener('change', function () { fgHex.value = normalizeHex(fgHex.value, '#000000'); update(); });
    bgHex.addEventListener('change', function () { bgHex.value = normalizeHex(bgHex.value, '#ffffff'); update(); });

    el.querySelector('#qrw-swap').addEventListener('click', function () {
      var tmp = fgHex.value;
      fgHex.value = bgHex.value;
      bgHex.value = tmp;
      update();
    });

    el.querySelector('#qrw-reset-bw').addEventListener('click', function () {
      fgHex.value = '#000000';
      bgHex.value = '#ffffff';
      update();
    });

    el.querySelectorAll('[data-fg]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        fgHex.value = btn.getAttribute('data-fg');
        bgHex.value = btn.getAttribute('data-bg');
        update();
      });
    });

    el.querySelectorAll('[data-sim]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        el.querySelectorAll('[data-sim]').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        previewBox.setAttribute('data-sim-mode', btn.getAttribute('data-sim'));
      });
    });

    update();
  }

  function mountWifiChecker(el) {
    el.classList.add('qr-widget');
    el.innerHTML = [
      '<div class="qrw-header">',
      '  <div><h3>Wi-Fi QR String &amp; Escape Checker</h3><p class="qrw-sub">Test network names and passwords containing special characters (<code>;</code> <code>:</code> <code>,</code> <code>\\</code> <code>"</code>) and inspect the exact <code>WIFI:</code> payload.</p></div>',
      '  <div class="qrw-presets" role="group" aria-label="Wi-Fi examples">',
      '    <button type="button" class="qrw-chip" data-ws="Cafe;Guest:5G" data-wp="Coffee\\2026,OK!" data-we="WPA" data-wh="0">Special chars</button>',
      '    <button type="button" class="qrw-chip" data-ws="LobbyFreeWiFi" data-wp="" data-we="nopass" data-wh="0">Open network</button>',
      '    <button type="button" class="qrw-chip" data-ws="Studio-Internal" data-wp="Secret:Pass;1" data-we="WPA" data-wh="1">Hidden SSID</button>',
      '  </div>',
      '</div>',
      '<div class="qrw-grid-2">',
      '  <div class="qrw-field">',
      '    <label for="qrw-wifi-ssid">Network name (SSID)</label>',
      '    <input id="qrw-wifi-ssid" type="text" value="Cafe;Guest:5G" placeholder="CafeGuest" />',
      '  </div>',
      '  <div class="qrw-field">',
      '    <label for="qrw-wifi-enc">Security type</label>',
      '    <select id="qrw-wifi-enc">',
      '      <option value="WPA" selected>WPA / WPA2 / WPA3</option>',
      '      <option value="WEP">WEP (legacy)</option>',
      '      <option value="nopass">No password (Open)</option>',
      '    </select>',
      '  </div>',
      '  <div class="qrw-field" id="qrw-wifi-pass-wrap">',
      '    <label for="qrw-wifi-pass">Password (stays in your browser)</label>',
      '    <input id="qrw-wifi-pass" type="text" value="Coffee\\2026,OK!" placeholder="Enter password" autocomplete="off" />',
      '  </div>',
      '  <div class="qrw-field qrw-checkbox-field">',
      '    <label><input id="qrw-wifi-hidden" type="checkbox" /> Hidden network (<code>H:true</code>)</label>',
      '  </div>',
      '</div>',
      '<div class="qrw-results" aria-live="polite"></div>',
      '<div class="qrw-actions">',
      '  <button type="button" class="qrw-btn-secondary" id="qrw-wifi-copy">Copy WIFI string</button>',
      '  <a class="qrw-btn-primary" id="qrw-wifi-open" href="/?mode=wifi">Open Wi-Fi tab in QRCode Maker →</a>',
      '</div>'
    ].join('');

    var ssidInput = el.querySelector('#qrw-wifi-ssid');
    var encSelect = el.querySelector('#qrw-wifi-enc');
    var passInput = el.querySelector('#qrw-wifi-pass');
    var passWrap = el.querySelector('#qrw-wifi-pass-wrap');
    var hiddenInput = el.querySelector('#qrw-wifi-hidden');
    var resultsBox = el.querySelector('.qrw-results');
    var copyBtn = el.querySelector('#qrw-wifi-copy');
    var openLink = el.querySelector('#qrw-wifi-open');
    var lastPayload = '';

    function update() {
      var isOpen = encSelect.value === 'nopass';
      passWrap.style.display = isOpen ? 'none' : '';

      var res = buildWifiInspection({
        ssid: ssidInput.value,
        password: passInput.value,
        encryption: encSelect.value,
        hidden: hiddenInput.checked
      });
      lastPayload = res.payload;

      var tokensHtml = res.tokens.map(function (tk) {
        return '<tr><td><code>' + escapeHtml(tk.key) + '</code></td><td><code>' + escapeHtml(tk.value) + '</code></td><td>' + escapeHtml(tk.desc) + '</td></tr>';
      }).join('');

      var warningsHtml = res.warnings.length
        ? '<ul class="qrw-warnings">' + res.warnings.map(function (w) { return '<li>' + escapeHtml(w) + '</li>'; }).join('') + '</ul>'
        : '';

      resultsBox.innerHTML = [
        '<div class="qrw-payload-box">',
        '  <div class="qrw-payload-head"><span>Encoded QR string</span>' + (res.qrVersionM ? '<span>Version ' + res.qrVersionM + ' (' + res.modulesM + '×' + res.modulesM + ' at level M)</span>' : '') + '</div>',
        '  <pre>' + escapeHtml(res.payload || '(Enter an SSID above)') + '</pre>',
        '</div>',
        '<div class="qrw-table-wrap"><table><thead><tr><th>Field</th><th>Encoded value</th><th>Meaning</th></tr></thead><tbody>' + tokensHtml + '</tbody></table></div>',
        warningsHtml
      ].join('');

      openLink.href = res.generatorUrl;
      copyBtn.disabled = !res.payload;
    }

    copyBtn.addEventListener('click', function () {
      if (!lastPayload) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastPayload).then(function () {
          copyBtn.textContent = 'Copied!';
          setTimeout(function () { copyBtn.textContent = 'Copy WIFI string'; }, 1600);
        });
      }
    });

    el.querySelectorAll('[data-ws]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ssidInput.value = btn.getAttribute('data-ws');
        passInput.value = btn.getAttribute('data-wp');
        encSelect.value = btn.getAttribute('data-we');
        hiddenInput.checked = btn.getAttribute('data-wh') === '1';
        update();
      });
    });

    [ssidInput, encSelect, passInput, hiddenInput].forEach(function (input) {
      input.addEventListener('input', update);
      input.addEventListener('change', update);
    });

    update();
  }

  function initWidgets(container) {
    var rootEl = container || (typeof document !== 'undefined' ? document : null);
    if (!rootEl) return;
    var nodes = rootEl.querySelectorAll('[data-qr-tool]');
    nodes.forEach(function (node) {
      if (node.getAttribute('data-qr-mounted') === 'true') return;
      node.setAttribute('data-qr-mounted', 'true');
      var type = node.getAttribute('data-qr-tool');
      if (type === 'print-calculator') mountPrintCalculator(node);
      else if (type === 'capacity-estimator') mountCapacityEstimator(node);
      else if (type === 'contrast-checker') mountContrastChecker(node);
      else if (type === 'wifi-checker') mountWifiChecker(node);
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { initWidgets(); });
    } else {
      initWidgets();
    }
  }

  return {
    CAPACITY: CAPACITY,
    detectEncodingMode: detectEncodingMode,
    estimateForLength: estimateForLength,
    estimateAllLevels: estimateAllLevels,
    calculatePrintSize: calculatePrintSize,
    normalizeHex: normalizeHex,
    analyzeContrastColors: analyzeContrastColors,
    escapeWifiValue: escapeWifiValue,
    buildWifiInspection: buildWifiInspection,
    initWidgets: initWidgets
  };
});
