import {
  buildQrPayload,
  getContrastRatio,
  isInvertedColors,
  analyzeScanability,
  computeLogoRect,
  buildExportSvg,
  getLandingPageByPath,
} from './qrHelpers';
import landingPages from '../landingPages.json';

describe('buildQrPayload', () => {
  test('builds plain text/URL payload', () => {
    expect(buildQrPayload('text', { text: '  https://example.com  ' })).toBe('https://example.com');
    expect(buildQrPayload('text', { text: '   ' })).toBe('');
  });

  test('builds Wi-Fi payload with escaped special characters', () => {
    expect(
      buildQrPayload('wifi', {
        wifiSsid: 'Cafe;Guest:1',
        wifiEncryption: 'WPA',
        wifiPassword: 'pass\\word,1',
        wifiHidden: true,
      })
    ).toBe('WIFI:T:WPA;S:Cafe\\;Guest\\:1;P:pass\\\\word\\,1;H:true;;');

    expect(
      buildQrPayload('wifi', {
        wifiSsid: 'OpenNet',
        wifiEncryption: 'nopass',
        wifiPassword: 'ignored',
        wifiHidden: false,
      })
    ).toBe('WIFI:T:nopass;S:OpenNet;;');

    expect(buildQrPayload('wifi', { wifiSsid: '' })).toBe('');
  });

  test('builds compact MECARD contact payload', () => {
    expect(
      buildQrPayload('contact', {
        contactFirstName: 'Jane',
        contactLastName: 'Doe',
        contactPhone: '+12025550100',
        contactEmail: 'jane@example.com',
        contactOrg: 'Acme',
        contactUrl: 'https://example.com',
      })
    ).toBe('MECARD:N:Doe,Jane;TEL:+12025550100;EMAIL:jane@example.com;ORG:Acme;URL:https://example.com;;');

    expect(buildQrPayload('contact', {})).toBe('');
  });

  test('builds vCard 3.0 contact payload with escaping and optional fields', () => {
    const vcard = buildQrPayload('contact', {
      contactFormat: 'vcard',
      contactFirstName: 'Jane',
      contactLastName: 'Doe',
      contactPhone: '+12025550100',
      contactEmail: 'jane@example.com',
      contactOrg: 'Acme; Studio, Inc.',
      contactTitle: 'Lead Designer',
      contactUrl: 'https://example.com',
      contactAddress: '123 Main St, Taipei',
    });
    expect(vcard).toContain('BEGIN:VCARD\nVERSION:3.0');
    expect(vcard).toContain('N:Doe;Jane;;;');
    expect(vcard).toContain('FN:Jane Doe');
    expect(vcard).toContain('ORG:Acme\\; Studio\\, Inc.');
    expect(vcard).toContain('TITLE:Lead Designer');
    expect(vcard).toContain('TEL;TYPE=CELL:+12025550100');
    expect(vcard).toContain('EMAIL:jane@example.com');
    expect(vcard).toContain('URL:https://example.com');
    expect(vcard).toContain('ADR;TYPE=WORK:;;123 Main St\\, Taipei;;;;');
    expect(vcard.endsWith('END:VCARD')).toBe(true);

    expect(buildQrPayload('contact', { contactFormat: 'vcard' })).toBe('');
  });

  test('builds email, phone, and SMS payloads', () => {
    expect(
      buildQrPayload('email', {
        emailTo: 'hi@example.com',
        emailSubject: 'Order inquiry',
        emailBody: 'Hello!',
      })
    ).toBe('mailto:hi@example.com?subject=Order%20inquiry&body=Hello!');

    expect(buildQrPayload('phone', { phoneNumber: '+886912345678' })).toBe('tel:+886912345678');
    expect(buildQrPayload('sms', { smsNumber: '+12025550100', smsBody: '' })).toBe('sms:+12025550100');
    expect(buildQrPayload('sms', { smsNumber: '+12025550100', smsBody: 'Hi' })).toBe('SMSTO:+12025550100:Hi');
  });
});

describe('contrast and scanability analysis', () => {
  test('computes WCAG contrast ratio accurately', () => {
    expect(getContrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(getContrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 1);
    expect(isInvertedColors('#ffffff', '#000000')).toBe(true);
    expect(isInvertedColors('#000000', '#ffffff')).toBe(false);
  });

  test('returns good status for standard high-contrast config', () => {
    const res = analyzeScanability({
      errorCorrectionLevel: 'M',
      margin: 4,
      fgHex: '#000000',
      bgHex: '#ffffff',
      qrSize: 320,
      hasLogo: false,
    });
    expect(res.status).toBe('good');
    expect(res.warnings).toHaveLength(0);
    expect(res.contrastRatio).toBe(21);
  });

  test('flags inverted colors, low contrast, small quiet zone, and oversized logo', () => {
    const res = analyzeScanability({
      errorCorrectionLevel: 'L',
      margin: 1,
      fgHex: '#cccccc',
      bgHex: '#999999',
      qrSize: 320,
      hasLogo: true,
      logoWidthPct: 30,
      logoPadding: true,
      qrVersion: 8,
    });
    expect(res.status).toBe('error');
    const codes = res.warnings.map((w) => w.code);
    expect(codes).toContain('inverted_colors');
    expect(codes).toContain('contrast_very_low');
    expect(codes).toContain('logo_exceeds_ec');
    expect(codes).toContain('small_quiet_zone');
    expect(codes).toContain('dense_with_logo');
  });
});

describe('logo geometry and SVG export', () => {
  test('preserves aspect ratio when centering logo', () => {
    const rect = computeLogoRect({
      canvasSize: 200,
      logoWidthPct: 25,
      imageWidth: 200,
      imageHeight: 100,
    });
    expect(rect.w).toBeCloseTo(50);
    expect(rect.h).toBeCloseTo(25);
    expect(rect.x).toBeCloseTo(75);
    expect(rect.y).toBeCloseTo(87.5);
  });

  test('injects dimensions, background padding, and logo image into SVG', () => {
    const raw = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37"><path d="M0 0h37v37H0z"/></svg>';
    const out = buildExportSvg(raw, {
      qrSize: 400,
      bgHex: '#ffffff',
      logo: { src: 'data:image/png;base64,AAAA', width: 100, height: 100 },
      logoWidthPct: 20,
      logoPadding: true,
    });
    expect(out).toContain('width="400" height="400"');
    expect(out).toContain('<rect ');
    expect(out).toContain('<image href="data:image/png;base64,AAAA"');
  });
});

describe('landing page route matching', () => {
  test('matches dedicated landing page paths with or without trailing slash', () => {
    expect(getLandingPageByPath('/wifi-qr-code-generator/', landingPages)?.slug).toBe(
      'wifi-qr-code-generator'
    );
    expect(getLandingPageByPath('/vcard-qr-code-generator', landingPages)?.slug).toBe(
      'vcard-qr-code-generator'
    );
    expect(getLandingPageByPath('/svg-qr-code-generator/index.html', landingPages)?.slug).toBe(
      'svg-qr-code-generator'
    );
    expect(getLandingPageByPath('/', landingPages)).toBeNull();
    expect(getLandingPageByPath('/unknown/', landingPages)).toBeNull();
  });
});
