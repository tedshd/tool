const QRCode = require('qrcode');
const QRTools = require('../../public/tools/qr-tools');

describe('QRTools capacity and version estimator', () => {
  test('detects numeric, alphanumeric, and byte modes accurately', () => {
    expect(QRTools.detectEncodingMode('1234567890').mode).toBe('numeric');
    expect(QRTools.detectEncodingMode('HTTPS://EXAMPLE.COM/A1').mode).toBe('alphanumeric');
    expect(QRTools.detectEncodingMode('https://example.com').mode).toBe('byte');
    // UTF-8 multi-byte characters count bytes, not JS UTF-16 code units
    expect(QRTools.detectEncodingMode('台灣').length).toBe(6);
  });

  test('matches node-qrcode versions across sample payloads and EC levels', () => {
    const samples = [
      'https://qrcode-make.tedshd.io/',
      '12345678901234567890',
      'HTTPS://EXAMPLE.COM/MENU',
      'https://example.com/long?utm_source=qr&utm_medium=poster&utm_campaign=launch_2026',
    ];
    for (const text of samples) {
      const est = QRTools.estimateAllLevels(text);
      for (const row of est.rows) {
        const real = QRCode.create(text, { errorCorrectionLevel: row.ecLevel });
        expect(row.version).toBe(real.version);
        expect(row.modules).toBe(real.modules.size);
      }
    }
  });
});

describe('QRTools print size calculator', () => {
  test('enforces 2cm floor for close range and 10:1 rule for long range', () => {
    const card = QRTools.calculatePrintSize({ distanceCm: 15, charCount: 24, ecLevel: 'M', dpi: 300 });
    expect(card.codeWidthCm).toBeGreaterThanOrEqual(2.0);
    expect(card.generatorUrl).toContain('ec=M');

    const poster = QRTools.calculatePrintSize({ distanceCm: 200, charCount: 30, ecLevel: 'M', dpi: 300 });
    expect(poster.codeWidthCm).toBeGreaterThanOrEqual(20.0);
    expect(poster.suggestSvg).toBe(true);
  });

  test('increases recommended width when content density requires larger modules', () => {
    const short = QRTools.calculatePrintSize({ distanceCm: 20, charCount: 20, ecLevel: 'M', dpi: 300 });
    const dense = QRTools.calculatePrintSize({ distanceCm: 20, charCount: 300, ecLevel: 'H', dpi: 300 });
    expect(dense.codeWidthCm).toBeGreaterThan(short.codeWidthCm);
    expect(dense.limitingFactor).toBe('density');
  });
});

describe('QRTools color contrast checker', () => {
  test('rates black on white as excellent and inverted/low-contrast appropriately', () => {
    const bw = QRTools.analyzeContrastColors('#000000', '#ffffff');
    expect(bw.ratio).toBe(21);
    expect(bw.rating).toBe('excellent');
    expect(bw.inverted).toBe(false);

    const inv = QRTools.analyzeContrastColors('#ffffff', '#111827');
    expect(inv.inverted).toBe(true);
    expect(inv.rating).toBe('caution');

    const bad = QRTools.analyzeContrastColors('#facc15', '#ffffff');
    expect(bad.rating).toBe('fail');
  });
});

describe('QRTools Wi-Fi string and escape checker', () => {
  test('escapes special characters and omits password from generator handoff URL', () => {
    const res = QRTools.buildWifiInspection({
      ssid: 'Cafe;Guest:5G',
      password: 'Pass\\Word,1"2',
      encryption: 'WPA',
      hidden: true,
    });
    expect(res.payload).toBe('WIFI:T:WPA;S:Cafe\\;Guest\\:5G;P:Pass\\\\Word\\,1\\"2;H:true;;');
    expect(res.needsEscaping).toBe(true);
    expect(res.generatorUrl).toContain('mode=wifi');
    expect(res.generatorUrl).toContain('ssid=Cafe');
    expect(res.generatorUrl).not.toContain('Pass');
  });

  test('omits password field for open networks', () => {
    const res = QRTools.buildWifiInspection({
      ssid: 'LobbyFree',
      password: 'ignored',
      encryption: 'nopass',
      hidden: false,
    });
    expect(res.payload).toBe('WIFI:T:nopass;S:LobbyFree;;');
  });
});

describe('QRTools DOM widget mounting', () => {
  test('mounts all 4 interactive widgets cleanly', () => {
    const host = document.createElement('div');
    host.innerHTML = [
      '<div data-qr-tool="print-calculator"></div>',
      '<div data-qr-tool="capacity-estimator"></div>',
      '<div data-qr-tool="contrast-checker"></div>',
      '<div data-qr-tool="wifi-checker"></div>',
    ].join('');
    QRTools.initWidgets(host);
    expect(host.querySelector('#qrw-print-open').getAttribute('href')).toContain('/?');
    expect(host.querySelector('#qrw-cap-open').getAttribute('href')).toContain('/?text=');
    expect(host.querySelector('#qrw-contrast-preview svg')).not.toBeNull();
    expect(host.querySelector('#qrw-wifi-open').getAttribute('href')).toContain('mode=wifi');
  });
});
