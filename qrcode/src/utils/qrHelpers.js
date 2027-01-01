/**
 * Pure helpers for QR payload generation, WCAG contrast calculation,
 * scanability diagnostics, and SVG export with optional embedded logo.
 */

export const SAMPLE_QR_TEXT = 'https://qrcode-make.tedshd.io/';

export const EC_LEVELS = {
  L: { label: 'L (7%)', recoveryPct: 7, maxLogoWidthPct: 15 },
  M: { label: 'M (15%)', recoveryPct: 15, maxLogoWidthPct: 25 },
  Q: { label: 'Q (25%)', recoveryPct: 25, maxLogoWidthPct: 30 },
  H: { label: 'H (30%)', recoveryPct: 30, maxLogoWidthPct: 35 },
};

function escapeWifiField(value) {
  return String(value || '').replace(/([\\;,:"])/g, '\\$1');
}

function escapeMecardField(value) {
  return String(value || '').replace(/([\\;"])/g, '\\$1');
}

function escapeVcardField(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Resolve a dedicated tool landing page config from a URL pathname.
 */
export function getLandingPageByPath(pathname, pages) {
  if (!pathname || !Array.isArray(pages)) return null;
  const normalized = String(pathname)
    .replace(/\/index\.html$/i, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  if (!normalized) return null;
  return pages.find((p) => p.slug === normalized) || null;
}

/**
 * Build an encoded QR string from structured input fields.
 * Returns an empty string when required fields are empty.
 */
export function buildQrPayload(mode, fields) {
  switch (mode) {
    case 'text':
      return (fields.text || '').trim();

    case 'wifi': {
      const ssid = (fields.wifiSsid || '').trim();
      if (!ssid) return '';
      const encryption = fields.wifiEncryption || 'WPA';
      const password = fields.wifiPassword || '';
      const hidden = fields.wifiHidden ? 'H:true;' : '';
      const passPart = encryption === 'nopass' ? '' : `P:${escapeWifiField(password)};`;
      return `WIFI:T:${encryption};S:${escapeWifiField(ssid)};${passPart}${hidden};`;
    }

    case 'contact': {
      const format = fields.contactFormat === 'vcard' ? 'vcard' : 'mecard';
      const first = (fields.contactFirstName || '').trim();
      const last = (fields.contactLastName || '').trim();
      const phone = (fields.contactPhone || '').trim();
      const email = (fields.contactEmail || '').trim();
      const org = (fields.contactOrg || '').trim();
      const title = (fields.contactTitle || '').trim();
      const url = (fields.contactUrl || '').trim();
      const address = (fields.contactAddress || '').trim();

      if (format === 'vcard') {
        if (!first && !last && !phone && !email && !org && !title && !url && !address) {
          return '';
        }
        const fullName = [first, last].filter(Boolean).join(' ') || org || email || phone;
        const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
        if (last || first) {
          lines.push(`N:${escapeVcardField(last)};${escapeVcardField(first)};;;`);
        }
        if (fullName) {
          lines.push(`FN:${escapeVcardField(fullName)}`);
        }
        if (org) lines.push(`ORG:${escapeVcardField(org)}`);
        if (title) lines.push(`TITLE:${escapeVcardField(title)}`);
        if (phone) lines.push(`TEL;TYPE=CELL:${escapeVcardField(phone)}`);
        if (email) lines.push(`EMAIL:${escapeVcardField(email)}`);
        if (url) lines.push(`URL:${url}`);
        if (address) lines.push(`ADR;TYPE=WORK:;;${escapeVcardField(address)};;;;`);
        lines.push('END:VCARD');
        return lines.join('\n');
      }

      if (!first && !last && !phone && !email && !org && !url) {
        return '';
      }

      const parts = [];
      if (last || first) {
        const nameVal = last && first
          ? `${escapeMecardField(last)},${escapeMecardField(first)}`
          : escapeMecardField(last || first);
        parts.push(`N:${nameVal}`);
      }
      if (phone) parts.push(`TEL:${escapeMecardField(phone)}`);
      if (email) parts.push(`EMAIL:${escapeMecardField(email)}`);
      if (org) parts.push(`ORG:${escapeMecardField(org)}`);
      if (url) parts.push(`URL:${escapeMecardField(url)}`);

      return `MECARD:${parts.join(';')};;`;
    }

    case 'email': {
      const to = (fields.emailTo || '').trim();
      if (!to) return '';
      const params = [];
      if ((fields.emailSubject || '').trim()) {
        params.push(`subject=${encodeURIComponent(fields.emailSubject.trim())}`);
      }
      if ((fields.emailBody || '').trim()) {
        params.push(`body=${encodeURIComponent(fields.emailBody.trim())}`);
      }
      return params.length ? `mailto:${to}?${params.join('&')}` : `mailto:${to}`;
    }

    case 'phone': {
      const phone = (fields.phoneNumber || '').trim();
      if (!phone) return '';
      return `tel:${phone}`;
    }

    case 'sms': {
      const phone = (fields.smsNumber || '').trim();
      if (!phone) return '';
      const body = (fields.smsBody || '').trim();
      return body ? `SMSTO:${phone}:${body}` : `sms:${phone}`;
    }

    default:
      return (fields.text || '').trim();
  }
}

/**
 * Parse a 3- or 6-digit hex color string into { r, g, b }.
 */
export function parseHexColor(hex) {
  const clean = String(hex || '#000000').replace(/^#/, '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length >= 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return { r: 0, g: 0, b: 0 };
}

/**
 * WCAG 2.1 relative luminance for sRGB channels (0..255).
 */
export function getRelativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * WCAG contrast ratio between two hex colors (1.0 .. 21.0).
 */
export function getContrastRatio(fgHex, bgHex) {
  const fgLum = getRelativeLuminance(parseHexColor(fgHex));
  const bgLum = getRelativeLuminance(parseHexColor(bgHex));
  const lighter = Math.max(fgLum, bgLum);
  const darker = Math.min(fgLum, bgLum);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns true if foreground is lighter than background (inverted QR code).
 */
export function isInvertedColors(fgHex, bgHex) {
  const fgLum = getRelativeLuminance(parseHexColor(fgHex));
  const bgLum = getRelativeLuminance(parseHexColor(bgHex));
  return fgLum > bgLum + 0.05;
}

/**
 * Analyze QR code configuration and return real-time scanability diagnostics.
 */
export function analyzeScanability({
  errorCorrectionLevel = 'M',
  margin = 4,
  fgHex = '#000000',
  bgHex = '#ffffff',
  qrSize = 320,
  hasLogo = false,
  logoWidthPct = 20,
  logoPadding = true,
  qrVersion = null,
}) {
  const ec = EC_LEVELS[errorCorrectionLevel] || EC_LEVELS.M;
  const contrastRatio = getContrastRatio(fgHex, bgHex);
  const inverted = isInvertedColors(fgHex, bgHex);
  const effectiveLogoWidthPct = hasLogo
    ? logoWidthPct * (logoPadding ? 1.12 : 1)
    : 0;
  const logoAreaPct = hasLogo
    ? Number(((effectiveLogoWidthPct / 100) * (effectiveLogoWidthPct / 100) * 100).toFixed(1))
    : 0;

  const warnings = [];

  if (inverted) {
    warnings.push({
      level: 'warning',
      code: 'inverted_colors',
      guide: '/guides/qr-code-size-for-print/',
    });
  }

  if (contrastRatio < 3) {
    warnings.push({
      level: 'error',
      code: 'contrast_very_low',
      ratio: contrastRatio.toFixed(1),
      guide: '/guides/qr-code-size-for-print/',
    });
  } else if (contrastRatio < 4.5) {
    warnings.push({
      level: 'warning',
      code: 'contrast_low',
      ratio: contrastRatio.toFixed(1),
      guide: '/guides/qr-code-size-for-print/',
    });
  }

  if (hasLogo) {
    if (logoAreaPct >= ec.recoveryPct * 0.85) {
      warnings.push({
        level: 'error',
        code: 'logo_exceeds_ec',
        areaPct: logoAreaPct,
        ecLevel: errorCorrectionLevel,
        recoveryPct: ec.recoveryPct,
        guide: '/guides/qr-code-logo-error-correction/',
      });
    } else if (logoWidthPct > ec.maxLogoWidthPct) {
      warnings.push({
        level: 'warning',
        code: 'logo_large',
        widthPct: logoWidthPct,
        maxWidthPct: ec.maxLogoWidthPct,
        ecLevel: errorCorrectionLevel,
        guide: '/guides/qr-code-logo-error-correction/',
      });
    }

    if (qrVersion && qrVersion >= 7) {
      warnings.push({
        level: 'info',
        code: 'dense_with_logo',
        version: qrVersion,
        guide: '/guides/qr-code-logo-error-correction/',
      });
    }
  }

  if (margin < 2) {
    warnings.push({
      level: 'warning',
      code: 'small_quiet_zone',
      margin,
      guide: '/guides/qr-code-size-for-print/',
    });
  }

  let status = 'good';
  if (warnings.some((w) => w.level === 'error')) {
    status = 'error';
  } else if (warnings.some((w) => w.level === 'warning')) {
    status = 'warning';
  }

  const printWidthCm300 = Number(((qrSize / 300) * 2.54).toFixed(1));

  return {
    status,
    contrastRatio: Number(contrastRatio.toFixed(1)),
    inverted,
    logoAreaPct,
    recoveryPct: ec.recoveryPct,
    maxLogoWidthPct: ec.maxLogoWidthPct,
    printWidthCm300,
    warnings,
  };
}

/**
 * Compute centered logo geometry preserving original aspect ratio.
 */
export function computeLogoRect({
  canvasSize,
  logoWidthPct,
  imageWidth,
  imageHeight,
}) {
  const targetMaxSide = (canvasSize * logoWidthPct) / 100;
  const safeW = imageWidth > 0 ? imageWidth : 1;
  const safeH = imageHeight > 0 ? imageHeight : 1;
  const scale = targetMaxSide / Math.max(safeW, safeH);
  const w = safeW * scale;
  const h = safeH * scale;
  const x = (canvasSize - w) / 2;
  const y = (canvasSize - h) / 2;
  return { x, y, w, h };
}

/**
 * Enhance a qrcode-generated SVG string with explicit dimensions and an
 * optional centered logo (with optional background padding rectangle).
 */
export function buildExportSvg(rawSvg, {
  qrSize = 320,
  bgHex = '#ffffff',
  logo = null, // { src, width, height }
  logoWidthPct = 20,
  logoPadding = true,
} = {}) {
  if (!rawSvg) return '';

  const viewBoxMatch = rawSvg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const vbSize = viewBoxMatch ? parseFloat(viewBoxMatch[1]) : qrSize;

  let svg = rawSvg.replace(
    /<svg\b([^>]*)>/,
    (match, attrs) => {
      const cleaned = attrs
        .replace(/\swidth="[^"]*"/g, '')
        .replace(/\sheight="[^"]*"/g, '');
      return `<svg${cleaned} width="${qrSize}" height="${qrSize}">`;
    }
  );

  if (logo && logo.src) {
    const { x, y, w, h } = computeLogoRect({
      canvasSize: vbSize,
      logoWidthPct,
      imageWidth: logo.width,
      imageHeight: logo.height,
    });

    const parts = [];
    if (logoPadding) {
      const pad = Math.max(w, h) * 0.1;
      const rx = pad * 0.6;
      parts.push(
        `<rect x="${(x - pad).toFixed(3)}" y="${(y - pad).toFixed(3)}" width="${(w + pad * 2).toFixed(3)}" height="${(h + pad * 2).toFixed(3)}" rx="${rx.toFixed(3)}" fill="${bgHex}"/>`
      );
    }

    const safeHref = logo.src.replace(/"/g, '&quot;');
    parts.push(
      `<image href="${safeHref}" x="${x.toFixed(3)}" y="${y.toFixed(3)}" width="${w.toFixed(3)}" height="${h.toFixed(3)}" preserveAspectRatio="xMidYMid meet"/>`
    );

    svg = svg.replace('</svg>', `${parts.join('')}</svg>`);
  }

  return svg;
}
