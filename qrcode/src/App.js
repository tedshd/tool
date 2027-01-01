import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import {
  UploadOutlined,
  DownloadOutlined,
  CopyOutlined,
  SwapOutlined,
  UndoOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  LinkOutlined,
  WifiOutlined,
  ContactsOutlined,
  MailOutlined,
  PhoneOutlined,
  MessageOutlined,
} from '@ant-design/icons';
import {
  ConfigProvider,
  theme,
  Space,
  message,
  Form,
  Button,
  Input,
  Upload,
  Typography,
  InputNumber,
  Tabs,
  Segmented,
  Slider,
  Select,
  Switch,
  Tag,
} from 'antd';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import 'antd/dist/reset.css';
import './App.css';
import guides from './guides.json';
import landingPages from './landingPages.json';
import {
  SAMPLE_QR_TEXT,
  EC_LEVELS,
  buildQrPayload,
  analyzeScanability,
  computeLogoRect,
  buildExportSvg,
  getLandingPageByPath,
} from './utils/qrHelpers';

const { Title } = Typography;
const { TextArea } = Input;
const LazySketchPicker = lazy(() =>
  import('react-color').then((mod) => ({ default: mod.SketchPicker }))
);

// Matches the single-column breakpoint in App.css
const MOBILE_QUERY = '(max-width: 900px)';
const THUMB_SIZE = 112; // 2x the 56px CSS size

// Larger touch targets
const MOBILE_THEME = {
  token: { controlHeight: 44, controlHeightSM: 36, controlHeightLG: 48 },
  components: {
    Slider: { controlSize: 20, railSize: 6, handleSize: 18, handleSizeHover: 20 },
  },
};

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = (e) => setIsMobile(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

const DEFAULT_FG = {
  hex: '#000000',
  rgb: { r: 0, g: 0, b: 0, a: 1 },
};

const DEFAULT_BG = {
  hex: '#ffffff',
  rgb: { r: 255, g: 255, b: 255, a: 1 },
};

function readImageWithDimensions(file) {
  return new Promise((resolve, reject) => {
    const allowed = ['image/png', 'image/jpg', 'image/jpeg', 'image/svg+xml', 'image/webp'];
    if (!file || !allowed.includes(file.type)) {
      reject(new Error('Unsupported file type'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const src = reader.result;
      const img = new Image();
      img.onload = () => {
        resolve({
          name: file.name,
          src,
          width: img.naturalWidth || img.width || 100,
          height: img.naturalHeight || img.height || 100,
        });
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

const VALID_MODES = ['text', 'wifi', 'contact', 'email', 'phone', 'sms'];
const VALID_EC = ['L', 'M', 'Q', 'H'];

function parseHexParam(raw, fallback) {
  if (!raw) return fallback;
  const clean = String(raw).replace(/^#/, '').trim();
  const full = /^[0-9a-fA-F]{3}$/.test(clean)
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : /^[0-9a-fA-F]{6}$/.test(clean)
      ? clean.toLowerCase()
      : null;
  if (!full) return fallback;
  return {
    hex: `#${full}`,
    rgb: {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    },
  };
}

function readInitialQueryPresets(landingPage) {
  const defaultMode = landingPage?.defaultMode || 'text';
  const defaultContactFormat = landingPage?.defaultContactFormat || 'mecard';
  const defaultSize = landingPage?.defaultSize || 320;
  const defaultFileName = landingPage?.defaultFileName || 'qrcode';

  if (typeof window === 'undefined' || !window.location?.search) {
    return {
      mode: defaultMode,
      contactFormat: defaultContactFormat,
      size: defaultSize,
      fileName: defaultFileName,
    };
  }
  const q = new URLSearchParams(window.location.search);
  const modeParam = q.get('mode');
  const formatParam = (q.get('format') || '').toLowerCase();
  const ecParam = (q.get('ec') || '').toUpperCase();
  const sizeNum = Number(q.get('size'));
  const marginNum = q.has('margin') ? Number(q.get('margin')) : NaN;
  const encParam = q.get('enc');

  return {
    mode: VALID_MODES.includes(modeParam) ? modeParam : defaultMode,
    contactFormat: ['mecard', 'vcard'].includes(formatParam)
      ? formatParam
      : defaultContactFormat,
    text: q.get('text') || '',
    wifiSsid: q.get('ssid') || '',
    wifiEncryption: ['WPA', 'WEP', 'nopass'].includes(encParam) ? encParam : 'WPA',
    wifiHidden: q.get('hidden') === '1' || q.get('hidden') === 'true',
    ec: VALID_EC.includes(ecParam) ? ecParam : 'M',
    size: Number.isFinite(sizeNum) && sizeNum >= 64 && sizeNum <= 1024 ? sizeNum : defaultSize,
    margin: Number.isFinite(marginNum) && marginNum >= 0 && marginNum <= 8 ? marginNum : 4,
    fg: parseHexParam(q.get('fg'), DEFAULT_FG),
    bg: parseHexParam(q.get('bg'), DEFAULT_BG),
    fileName: defaultFileName,
  };
}

function App({ initialPath } = {}) {
  const { t, i18n } = useTranslation();
  const activePathname =
    initialPath !== undefined
      ? initialPath
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '/';
  const landingPage = useMemo(
    () => getLandingPageByPath(activePathname, landingPages),
    [activePathname]
  );
  const initial = useMemo(() => readInitialQueryPresets(landingPage), [landingPage]);

  // Content mode and structured fields
  const [mode, setMode] = useState(initial.mode || 'text');
  const [fields, setFields] = useState({
    text: initial.text || '',
    wifiSsid: initial.wifiSsid || '',
    wifiPassword: '',
    wifiEncryption: initial.wifiEncryption || 'WPA',
    wifiHidden: Boolean(initial.wifiHidden),
    contactFormat: initial.contactFormat || 'mecard',
    contactFirstName: '',
    contactLastName: '',
    contactPhone: '',
    contactEmail: '',
    contactOrg: '',
    contactTitle: '',
    contactUrl: '',
    contactAddress: '',
    emailTo: '',
    emailSubject: '',
    emailBody: '',
    phoneNumber: '',
    smsNumber: '',
    smsBody: '',
  });
  const [inputError, setInputError] = useState('');

  // QR appearance & technical settings
  const [errorCorrectionLevel, setErrorCorrectionLevel] = useState(initial.ec || 'M');
  const [qrSize, setQrSize] = useState(initial.size || 320);
  const [margin, setMargin] = useState(initial.margin !== undefined ? initial.margin : 4);
  const [fgColor, setFgColor] = useState(initial.fg || DEFAULT_FG);
  const [bgColor, setBgColor] = useState(initial.bg || DEFAULT_BG);
  const [openPicker, setOpenPicker] = useState(null); // 'fg' | 'bg' | null

  // Logo settings
  const [logo, setLogo] = useState(null); // { name, src, width, height }
  const [logoWidthPct, setLogoWidthPct] = useState(20);
  const [logoPadding, setLogoPadding] = useState(true);

  // Export settings
  const [fileName, setFileName] = useState(initial.fileName || 'qrcode');

  // Rendered QR metadata & canvas reference
  const canvasContainerRef = useRef(null);
  const previewRef = useRef(null);
  const thumbRef = useRef(null);
  const isMobile = useIsMobile();
  const [qrMeta, setQrMeta] = useState({ version: null, modules: null, error: null });

  const updateField = (key, value) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (inputError) setInputError('');
  };

  // Raw user payload vs effective preview payload
  const userPayload = useMemo(() => buildQrPayload(mode, fields), [mode, fields]);
  const isSample = !userPayload;
  const effectivePayload = userPayload || SAMPLE_QR_TEXT;

  const [debouncedPayload, setDebouncedPayload] = useState(effectivePayload);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPayload(effectivePayload);
    }, 150);
    return () => clearTimeout(timer);
  }, [effectivePayload]);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  useEffect(() => {
    if (landingPage) {
      document.title = landingPage.title;
    }
  }, [landingPage]);

  // Mirror the rendered QR code into the sticky mobile preview bar
  const drawThumb = useCallback((source) => {
    const ctx = thumbRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, THUMB_SIZE, THUMB_SIZE);
    if (source) ctx.drawImage(source, 0, 0, THUMB_SIZE, THUMB_SIZE);
  }, []);

  // Render QR code to canvas and compute QR version/modules metadata
  const renderQR = useCallback(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    try {
      const qrData = QRCode.create(debouncedPayload, { errorCorrectionLevel });
      setQrMeta({
        version: qrData.version,
        modules: qrData.modules.size,
        error: null,
      });
    } catch (err) {
      setQrMeta({
        version: null,
        modules: null,
        error: err.message || 'Content is too long for a QR code.',
      });
      container.innerHTML = '';
      drawThumb(null);
      return;
    }

    const opts = {
      errorCorrectionLevel,
      margin,
      width: qrSize,
      color: {
        dark: fgColor.hex,
        light: bgColor.hex,
      },
    };

    QRCode.toCanvas(debouncedPayload, opts, (err, canvas) => {
      if (err) {
        setQrMeta({ version: null, modules: null, error: err.message });
        container.innerHTML = '';
        return;
      }

      canvas.setAttribute('aria-label', isSample ? 'Sample QR code preview' : 'Generated QR code');
      container.innerHTML = '';
      container.appendChild(canvas);
      drawThumb(canvas);

      if (logo && logo.src) {
        const ctx = canvas.getContext('2d');
        const img = new Image();
        img.onload = () => {
          const { x, y, w, h } = computeLogoRect({
            canvasSize: canvas.width,
            logoWidthPct,
            imageWidth: img.naturalWidth || logo.width,
            imageHeight: img.naturalHeight || logo.height,
          });
          if (logoPadding) {
            const pad = Math.max(w, h) * 0.1;
            ctx.save();
            ctx.fillStyle = bgColor.hex;
            drawRoundedRect(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, pad * 0.6);
            ctx.fill();
            ctx.restore();
          }
          ctx.drawImage(img, x, y, w, h);
          drawThumb(canvas);
        };
        img.src = logo.src;
      }
    });
  }, [
    drawThumb,
    debouncedPayload,
    errorCorrectionLevel,
    margin,
    qrSize,
    fgColor.hex,
    bgColor.hex,
    logo,
    logoWidthPct,
    logoPadding,
    isSample,
  ]);

  // isMobile: the preview bar's canvas mounts when crossing the breakpoint
  useEffect(() => {
    renderQR();
  }, [renderQR, isMobile]);

  const diagnostics = useMemo(
    () =>
      analyzeScanability({
        errorCorrectionLevel,
        margin,
        fgHex: fgColor.hex,
        bgHex: bgColor.hex,
        qrSize,
        hasLogo: Boolean(logo),
        logoWidthPct,
        logoPadding,
        qrVersion: qrMeta.version,
      }),
    [
      errorCorrectionLevel,
      margin,
      fgColor.hex,
      bgColor.hex,
      qrSize,
      logo,
      logoWidthPct,
      logoPadding,
      qrMeta.version,
    ]
  );

  const logoUploadProps = {
    accept: 'image/png,image/jpeg,image/svg+xml,image/webp',
    maxCount: 1,
    showUploadList: false,
    beforeUpload: async (file) => {
      try {
        const loaded = await readImageWithDimensions(file);
        setLogo(loaded);
        if (errorCorrectionLevel === 'L') {
          setErrorCorrectionLevel('M');
          message.info(t('logo_auto_ec'));
        }
      } catch (e) {
        message.error(t('logo_invalid_file'));
      }
      return false;
    },
  };

  const ensureUserContent = () => {
    if (!userPayload) {
      setInputError('error');
      message.warning(t('empty_content_warning'));
      return false;
    }
    if (qrMeta.error) {
      message.error(qrMeta.error);
      return false;
    }
    return true;
  };

  const downloadPng = () => {
    if (!ensureUserContent()) return;
    const canvas = canvasContainerRef.current?.querySelector('canvas');
    if (!canvas) return;
    const safeName = (fileName || 'qrcode').trim();
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${safeName}.png`;
    link.click();
  };

  const downloadSvg = async () => {
    if (!ensureUserContent()) return;
    try {
      const rawSvg = await QRCode.toString(userPayload, {
        type: 'svg',
        errorCorrectionLevel,
        margin,
        color: {
          dark: fgColor.hex,
          light: bgColor.hex,
        },
      });
      const finalSvg = buildExportSvg(rawSvg, {
        qrSize,
        bgHex: bgColor.hex,
        logo,
        logoWidthPct,
        logoPadding,
      });
      const blob = new Blob([finalSvg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const safeName = (fileName || 'qrcode').trim();
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName}.svg`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      message.error(t('svg_export_failed'));
    }
  };

  const copyPng = async () => {
    if (!ensureUserContent()) return;
    const canvas = canvasContainerRef.current?.querySelector('canvas');
    if (!canvas) return;
    if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
      message.warning(t('copy_unsupported'));
      return;
    }
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      message.success(t('copy_success'));
    } catch (err) {
      message.warning(t('copy_unsupported'));
    }
  };

  const swapColors = () => {
    const prevFg = fgColor;
    setFgColor(bgColor);
    setBgColor(prevFg);
  };

  const resetColors = () => {
    setFgColor(DEFAULT_FG);
    setBgColor(DEFAULT_BG);
  };

  const calculatedLogoPx = Math.round((qrSize * logoWidthPct) / 100);

  const renderWarningMessage = (w) => {
    switch (w.code) {
      case 'inverted_colors':
        return {
          text: t('warn_inverted'),
          action: (
            <Button size="small" type="link" onClick={swapColors}>
              {t('fix_swap_colors')}
            </Button>
          ),
        };
      case 'contrast_very_low':
      case 'contrast_low':
        return {
          text: t('warn_low_contrast', { ratio: w.ratio }),
          action: (
            <Button size="small" type="link" onClick={resetColors}>
              {t('fix_reset_colors')}
            </Button>
          ),
        };
      case 'logo_exceeds_ec':
        return {
          text: t('warn_logo_exceeds_ec', {
            area: w.areaPct,
            level: w.ecLevel,
            recovery: w.recoveryPct,
          }),
          action:
            errorCorrectionLevel !== 'H' ? (
              <Button size="small" type="link" onClick={() => setErrorCorrectionLevel('H')}>
                {t('fix_set_ec_h')}
              </Button>
            ) : (
              <Button size="small" type="link" onClick={() => setLogoWidthPct(25)}>
                {t('fix_shrink_logo')}
              </Button>
            ),
        };
      case 'logo_large':
        return {
          text: t('warn_logo_large', {
            width: w.widthPct,
            max: w.maxWidthPct,
            level: w.ecLevel,
          }),
          action:
            errorCorrectionLevel !== 'H' ? (
              <Button size="small" type="link" onClick={() => setErrorCorrectionLevel('H')}>
                {t('fix_set_ec_h')}
              </Button>
            ) : null,
        };
      case 'small_quiet_zone':
        return {
          text: t('warn_small_quiet_zone', { margin: w.margin }),
          action: (
            <Button size="small" type="link" onClick={() => setMargin(4)}>
              {t('fix_set_margin_4')}
            </Button>
          ),
        };
      case 'dense_with_logo':
        return {
          text: t('warn_dense_with_logo', { version: w.version }),
          action: null,
        };
      default:
        return { text: '', action: null };
    }
  };

  const tabItems = [
    {
      key: 'text',
      label: (
        <span>
          <LinkOutlined /> {t('tab_text')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <Form.Item
            label={t('input_title')}
            validateStatus={mode === 'text' ? inputError : ''}
            help={mode === 'text' && inputError ? t('empty_content_warning') : null}
          >
            <TextArea
              rows={3}
              autoSize={{ minRows: 2, maxRows: 5 }}
              placeholder={t('input_placeholder')}
              value={fields.text}
              onChange={(e) => updateField('text', e.target.value)}
              allowClear
            />
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'wifi',
      label: (
        <span>
          <WifiOutlined /> {t('tab_wifi')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <div className="form-grid-2">
            <Form.Item
              label={t('wifi_ssid')}
              validateStatus={mode === 'wifi' ? inputError : ''}
            >
              <Input
                placeholder="CafeGuest"
                value={fields.wifiSsid}
                onChange={(e) => updateField('wifiSsid', e.target.value)}
                allowClear
              />
            </Form.Item>
            <Form.Item label={t('wifi_encryption')}>
              <Select
                value={fields.wifiEncryption}
                onChange={(val) => updateField('wifiEncryption', val)}
                options={[
                  { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
                  { value: 'WEP', label: 'WEP' },
                  { value: 'nopass', label: t('wifi_nopass') },
                ]}
              />
            </Form.Item>
          </div>
          {fields.wifiEncryption !== 'nopass' && (
            <Form.Item label={t('wifi_password')}>
              <Input.Password
                placeholder={t('wifi_password_placeholder')}
                value={fields.wifiPassword}
                onChange={(e) => updateField('wifiPassword', e.target.value)}
              />
            </Form.Item>
          )}
          <div className="inline-toggle">
            <Switch
              size="small"
              checked={fields.wifiHidden}
              onChange={(checked) => updateField('wifiHidden', checked)}
            />
            <span>{t('wifi_hidden')}</span>
          </div>
          <p className="field-hint">{t('wifi_hint')}</p>
        </Form>
      ),
    },
    {
      key: 'contact',
      label: (
        <span>
          <ContactsOutlined /> {t('tab_contact')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <div className="setting-block contact-format-row">
            <div className="setting-label-row">
              <label>{t('contact_format_label')}</label>
            </div>
            <Segmented
              block
              size="small"
              value={fields.contactFormat}
              onChange={(val) => updateField('contactFormat', val)}
              options={[
                { value: 'mecard', label: t('contact_format_mecard') },
                { value: 'vcard', label: t('contact_format_vcard') },
              ]}
            />
          </div>
          <div className="form-grid-2">
            <Form.Item
              label={t('contact_first_name')}
              validateStatus={mode === 'contact' ? inputError : ''}
            >
              <Input
                placeholder="Jane"
                value={fields.contactFirstName}
                onChange={(e) => updateField('contactFirstName', e.target.value)}
              />
            </Form.Item>
            <Form.Item label={t('contact_last_name')}>
              <Input
                placeholder="Doe"
                value={fields.contactLastName}
                onChange={(e) => updateField('contactLastName', e.target.value)}
              />
            </Form.Item>
            <Form.Item label={t('contact_phone')}>
              <Input
                placeholder="+12025550100"
                value={fields.contactPhone}
                onChange={(e) => updateField('contactPhone', e.target.value)}
              />
            </Form.Item>
            <Form.Item label={t('contact_email')}>
              <Input
                placeholder="jane@example.com"
                value={fields.contactEmail}
                onChange={(e) => updateField('contactEmail', e.target.value)}
              />
            </Form.Item>
            <Form.Item label={t('contact_org')}>
              <Input
                placeholder="Acme Studio"
                value={fields.contactOrg}
                onChange={(e) => updateField('contactOrg', e.target.value)}
              />
            </Form.Item>
            <Form.Item label={t('contact_url')}>
              <Input
                placeholder="https://example.com"
                value={fields.contactUrl}
                onChange={(e) => updateField('contactUrl', e.target.value)}
              />
            </Form.Item>
            {fields.contactFormat === 'vcard' && (
              <>
                <Form.Item label={t('contact_title')}>
                  <Input
                    placeholder="Product Designer"
                    value={fields.contactTitle}
                    onChange={(e) => updateField('contactTitle', e.target.value)}
                  />
                </Form.Item>
                <Form.Item label={t('contact_address')}>
                  <Input
                    placeholder="123 Main St, Taipei"
                    value={fields.contactAddress}
                    onChange={(e) => updateField('contactAddress', e.target.value)}
                  />
                </Form.Item>
              </>
            )}
          </div>
          <p className="field-hint">
            {fields.contactFormat === 'vcard' ? t('contact_hint_vcard') : t('contact_hint')}
          </p>
        </Form>
      ),
    },
    {
      key: 'email',
      label: (
        <span>
          <MailOutlined /> {t('tab_email')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <Form.Item
            label={t('email_to')}
            validateStatus={mode === 'email' ? inputError : ''}
          >
            <Input
              placeholder="hello@example.com"
              value={fields.emailTo}
              onChange={(e) => updateField('emailTo', e.target.value)}
            />
          </Form.Item>
          <Form.Item label={t('email_subject')}>
            <Input
              placeholder={t('email_subject_placeholder')}
              value={fields.emailSubject}
              onChange={(e) => updateField('emailSubject', e.target.value)}
            />
          </Form.Item>
          <Form.Item label={t('email_body')}>
            <TextArea
              rows={2}
              placeholder={t('email_body_placeholder')}
              value={fields.emailBody}
              onChange={(e) => updateField('emailBody', e.target.value)}
            />
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'phone',
      label: (
        <span>
          <PhoneOutlined /> {t('tab_phone')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <Form.Item
            label={t('phone_number')}
            validateStatus={mode === 'phone' ? inputError : ''}
          >
            <Input
              placeholder="+12025550100"
              value={fields.phoneNumber}
              onChange={(e) => updateField('phoneNumber', e.target.value)}
            />
          </Form.Item>
          <p className="field-hint">{t('phone_hint')}</p>
        </Form>
      ),
    },
    {
      key: 'sms',
      label: (
        <span>
          <MessageOutlined /> {t('tab_sms')}
        </span>
      ),
      children: (
        <Form layout="vertical">
          <Form.Item
            label={t('phone_number')}
            validateStatus={mode === 'sms' ? inputError : ''}
          >
            <Input
              placeholder="+12025550100"
              value={fields.smsNumber}
              onChange={(e) => updateField('smsNumber', e.target.value)}
            />
          </Form.Item>
          <Form.Item label={t('sms_body')}>
            <TextArea
              rows={2}
              placeholder={t('sms_body_placeholder')}
              value={fields.smsBody}
              onChange={(e) => updateField('smsBody', e.target.value)}
            />
          </Form.Item>
        </Form>
      ),
    },
  ];

  const lpPrefix = landingPage?.i18nPrefix;
  const heroTitle = lpPrefix ? t(`${lpPrefix}_h1`) : t('h1_title');
  const heroSubtitle = lpPrefix ? t(`${lpPrefix}_desc`) : t('desc');
  const heroAbout = lpPrefix ? t(`${lpPrefix}_about`) : t('about_desc');
  const primaryIsSvg = landingPage?.primaryExport === 'svg';

  const highlightItems = lpPrefix
    ? [1, 2, 3].map((i) => ({
        title: t(`${lpPrefix}_h${i}_title`),
        desc: t(`${lpPrefix}_h${i}_desc`),
      }))
    : [1, 2, 3].map((i) => ({
        title: t(`highlight_${i}_title`),
        desc: t(`highlight_${i}_desc`),
      }));

  const tipItems = lpPrefix
    ? Array.from({ length: landingPage.tipCount || 4 }, (_, idx) => ({
        num: idx + 1,
        title: t(`${lpPrefix}_tip${idx + 1}_title`),
        desc: t(`${lpPrefix}_tip${idx + 1}_desc`),
      }))
    : [];

  const howToSteps = landingPage
    ? []
    : [1, 2, 3].map((num) => ({
        num,
        title: t(`howto_step${num}_title`),
        desc: t(`howto_step${num}_desc`),
      }));

  const faqCount = landingPage ? landingPage.faqCount || 6 : 8;
  const faqHeading = lpPrefix ? t(`${lpPrefix}_faq_title`) : t('faq_title');
  const faqItems = Array.from({ length: faqCount }, (_, idx) => {
    const n = idx + 1;
    return {
      q: lpPrefix ? t(`${lpPrefix}_faq_q${n}`) : t(`faq_q${n}`),
      a: lpPrefix ? t(`${lpPrefix}_faq_a${n}`) : t(`faq_a${n}`),
    };
  });

  const displayedGuides = landingPage ? landingPage.relatedGuides : guides;
  const displayedTools = landingPage ? landingPage.relatedTools : [];
  const otherLandingPages = landingPage
    ? landingPages.filter((p) => p.slug !== landingPage.slug)
    : landingPages;

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#7c3aed',
          colorBgContainer: '#1b2030',
          colorBgElevated: '#23293d',
          borderRadius: 8,
          ...(isMobile && MOBILE_THEME.token),
        },
        components: isMobile ? MOBILE_THEME.components : undefined,
      }}
    >
      <div className="App">
        <nav className="site-topbar" aria-label="Main navigation">
          <div className="topbar-inner">
            <a href="/" className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                  <path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm4 0h2v2h-2v-2zm-6 4h2v2h-2v-2zm4 0h4v4h-4v-4zm-4 4h2v-2h-2v2z" />
                </svg>
              </span>
              <span>QRCode Maker</span>
            </a>
            <div className="topbar-links">
              <a
                href="/"
                className={landingPage ? '' : 'active'}
                aria-current={landingPage ? undefined : 'page'}
              >
                {t('nav_generator')}
              </a>
              <a href="/tools/">{t('nav_tools')}</a>
              <a href="/guides/">{t('nav_guides')}</a>
              <a href="/about/">{t('nav_about')}</a>
              <a href="/contact/">{t('nav_contact')}</a>
            </div>
          </div>
        </nav>

        <header className="hero">
          {landingPage && (
            <nav className="hero-breadcrumb" aria-label="Breadcrumb">
              <a href="/">QRCode Maker</a>
              <span aria-hidden="true"> / </span>
              <span>{t(`${lpPrefix}_nav`)}</span>
            </nav>
          )}
          <h1>{heroTitle}</h1>
          <p className="hero-subtitle">{heroSubtitle}</p>
          <p className="about-desc">{heroAbout}</p>
        </header>

        <main className="workspace">
          {isMobile && (
            <div className="mobile-bar">
              <button
                type="button"
                className="mobile-bar-preview"
                onClick={() => previewRef.current?.scrollIntoView({ behavior: 'smooth' })}
              >
                <canvas ref={thumbRef} width={THUMB_SIZE} height={THUMB_SIZE} aria-hidden="true" />
                <span className="mobile-bar-text">
                  <strong>{t('preview_title')}</strong>
                  <span className={`mobile-bar-status status-${qrMeta.error ? 'error' : diagnostics.status}`}>
                    {qrMeta.error || t(`health_${diagnostics.status}`)}
                  </span>
                </span>
              </button>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                disabled={Boolean(qrMeta.error)}
                onClick={primaryIsSvg ? downloadSvg : downloadPng}
              >
                {primaryIsSvg ? 'SVG' : 'PNG'}
              </Button>
            </div>
          )}

          {/* Left column: Input, Style, Logo */}
          <div className="workspace-controls">
            <section className="panel">
              <div className="panel-header">
                <span className="step-badge">1</span>
                <Title level={3} className="panel-title">
                  {t('section_content')}
                </Title>
              </div>
              <Tabs
                className="content-tabs"
                activeKey={mode}
                onChange={(key) => {
                  setMode(key);
                  setInputError('');
                }}
                items={tabItems}
                size="small"
              />
              {mode !== 'text' && userPayload && (
                <div className="encoded-preview">
                  <span className="encoded-label">{t('encoded_preview_label')}</span>
                  <code>{userPayload}</code>
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-header">
                <span className="step-badge">2</span>
                <Title level={3} className="panel-title">
                  {t('qrcode_setting_title')}
                </Title>
              </div>

              <div className="setting-block">
                <div className="setting-label-row">
                  <label>{t('ec_level_label')}</label>
                  <span className="setting-meta">
                    {t('ec_recovery_hint', { pct: EC_LEVELS[errorCorrectionLevel].recoveryPct })}
                  </span>
                </div>
                <Segmented
                  block
                  value={errorCorrectionLevel}
                  onChange={setErrorCorrectionLevel}
                  options={Object.entries(EC_LEVELS).map(([key, info]) => ({
                    value: key,
                    label: info.label,
                  }))}
                />
              </div>

              <div className="setting-grid-2">
                <div className="setting-block">
                  <div className="setting-label-row">
                    <label htmlFor="qr-size-input">{t('qrcode_size')}</label>
                    <InputNumber
                      id="qr-size-input"
                      aria-label={t('qrcode_size')}
                      size="small"
                      min={64}
                      max={1024}
                      step={16}
                      value={qrSize}
                      onChange={(val) => {
                        if (typeof val === 'number') setQrSize(val);
                      }}
                    />
                  </div>
                  <Slider
                    min={128}
                    max={1024}
                    step={16}
                    value={qrSize}
                    onChange={setQrSize}
                  />
                </div>

                <div className="setting-block">
                  <div className="setting-label-row">
                    <label>{t('quiet_zone_label')}</label>
                    <span className="setting-meta">
                      {t('quiet_zone_value', { count: margin })}
                    </span>
                  </div>
                  <Slider min={0} max={8} step={1} value={margin} onChange={setMargin} />
                </div>
              </div>

              <div className="setting-block">
                <div className="setting-label-row">
                  <label>{t('colors_label')}</label>
                  <Space size="small">
                    <Button size="small" icon={<SwapOutlined />} onClick={swapColors}>
                      {t('swap_colors')}
                    </Button>
                    <Button size="small" icon={<UndoOutlined />} onClick={resetColors}>
                      {t('reset_colors')}
                    </Button>
                  </Space>
                </div>
                <div className="color-row">
                  <div className="color-control">
                    <span className="color-name">{t('qrcode_color')}</span>
                    <button
                      type="button"
                      className="swatch-btn"
                      onClick={() => setOpenPicker(openPicker === 'fg' ? null : 'fg')}
                      aria-label={t('qrcode_color')}
                    >
                      <span
                        className="swatch-chip"
                        style={{ backgroundColor: fgColor.hex }}
                      />
                      <span className="swatch-hex">{fgColor.hex.toUpperCase()}</span>
                    </button>
                    {openPicker === 'fg' && (
                      <div className="picker-popover">
                        <div
                          className="picker-cover"
                          onClick={() => setOpenPicker(null)}
                        />
                        <Suspense fallback={<div className="picker-loading">Loading…</div>}>
                          <LazySketchPicker
                            disableAlpha
                            color={fgColor.hex}
                            onChange={(c) => setFgColor(c)}
                          />
                        </Suspense>
                      </div>
                    )}
                  </div>

                  <div className="color-control">
                    <span className="color-name">{t('bg_color')}</span>
                    <button
                      type="button"
                      className="swatch-btn"
                      onClick={() => setOpenPicker(openPicker === 'bg' ? null : 'bg')}
                      aria-label={t('bg_color')}
                    >
                      <span
                        className="swatch-chip"
                        style={{ backgroundColor: bgColor.hex }}
                      />
                      <span className="swatch-hex">{bgColor.hex.toUpperCase()}</span>
                    </button>
                    {openPicker === 'bg' && (
                      <div className="picker-popover">
                        <div
                          className="picker-cover"
                          onClick={() => setOpenPicker(null)}
                        />
                        <Suspense fallback={<div className="picker-loading">Loading…</div>}>
                          <LazySketchPicker
                            disableAlpha
                            color={bgColor.hex}
                            onChange={(c) => setBgColor(c)}
                          />
                        </Suspense>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <span className="step-badge">3</span>
                <Title level={3} className="panel-title">
                  {t('add_icon_title')}
                </Title>
              </div>

              <div className="logo-actions">
                <Upload {...logoUploadProps}>
                  <Button icon={<UploadOutlined />}>
                    {logo ? t('replace_icon_label') : t('add_icon_label')}
                  </Button>
                </Upload>
                {logo && (
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => setLogo(null)}
                  >
                    {t('remove_icon')}
                  </Button>
                )}
                {logo && <span className="logo-filename">{logo.name}</span>}
              </div>

              {logo && (
                <div className="logo-options">
                  <div className="setting-block">
                    <div className="setting-label-row">
                      <label>{t('logo_size_pct')}</label>
                      <span className="setting-meta">
                        {logoWidthPct}% ({calculatedLogoPx} px)
                      </span>
                    </div>
                    <Slider
                      min={10}
                      max={35}
                      step={1}
                      value={logoWidthPct}
                      onChange={setLogoWidthPct}
                    />
                  </div>
                  <div className="inline-toggle">
                    <Switch
                      size="small"
                      checked={logoPadding}
                      onChange={setLogoPadding}
                    />
                    <span>{t('logo_padding_label')}</span>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right column: Sticky Live Preview, Scanability Diagnostics & Export */}
          <aside className="workspace-preview" ref={previewRef}>
            <div className="panel preview-panel">
              <div className="preview-header">
                <Title level={3} className="panel-title">
                  {t('preview_title')}
                </Title>
                {isSample ? (
                  <Tag color="purple">{t('sample_badge')}</Tag>
                ) : (
                  <Tag color="green">{t('live_badge')}</Tag>
                )}
              </div>

              <div className="qr-stage">
                {qrMeta.error ? (
                  <div className="qr-error">{qrMeta.error}</div>
                ) : (
                  <div id="container" ref={canvasContainerRef} />
                )}
              </div>

              {isSample && <p className="sample-note">{t('sample_note')}</p>}

              {qrMeta.version && (
                <div className="specs-strip">
                  <span>
                    <strong>V{qrMeta.version}</strong> ({qrMeta.modules}×{qrMeta.modules})
                  </span>
                  <span>
                    <strong>EC {errorCorrectionLevel}</strong> ({EC_LEVELS[errorCorrectionLevel].recoveryPct}%)
                  </span>
                  <span>
                    <strong>{qrSize}px</strong> (~{diagnostics.printWidthCm300} cm @ 300 DPI)
                  </span>
                </div>
              )}

              {/* Scanability Diagnostics */}
              <div className={`health-box health-${diagnostics.status}`}>
                <div className="health-title">
                  {diagnostics.status === 'good' && (
                    <>
                      <CheckCircleOutlined /> <span>{t('health_good')}</span>
                    </>
                  )}
                  {diagnostics.status === 'warning' && (
                    <>
                      <WarningOutlined /> <span>{t('health_warning')}</span>
                    </>
                  )}
                  {diagnostics.status === 'error' && (
                    <>
                      <ExclamationCircleOutlined /> <span>{t('health_error')}</span>
                    </>
                  )}
                </div>

                <div className="health-metrics">
                  <span>
                    {t('metric_contrast')}: <strong>{diagnostics.contrastRatio}:1</strong>
                  </span>
                  <span>
                    {t('metric_quiet_zone')}: <strong>{margin} mod</strong>
                  </span>
                  {logo && (
                    <span>
                      {t('metric_logo_area')}: <strong>~{diagnostics.logoAreaPct}%</strong>
                    </span>
                  )}
                </div>

                {diagnostics.warnings.length > 0 && (
                  <ul className="health-warnings">
                    {diagnostics.warnings.map((w) => {
                      const { text, action } = renderWarningMessage(w);
                      return (
                        <li key={w.code} className={`warn-${w.level}`}>
                          <span className="warn-icon">
                            {w.level === 'info' ? <InfoCircleOutlined /> : <WarningOutlined />}
                          </span>
                          <span className="warn-body">
                            {text}{' '}
                            {action}
                            {w.guide && (
                              <a href={w.guide} className="warn-guide-link">
                                {t('learn_more')}
                              </a>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Export controls */}
              <div className="export-box">
                <Form layout="vertical">
                  <Form.Item label={t('file_name')} className="filename-item">
                    <Input
                      minLength={1}
                      maxLength={128}
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder={t('input_file_name')}
                    />
                  </Form.Item>
                </Form>
                <div className="export-buttons">
                  {primaryIsSvg ? (
                    <>
                      <Button
                        type="primary"
                        size="large"
                        icon={<DownloadOutlined />}
                        onClick={downloadSvg}
                        block
                      >
                        {t('download_svg')}
                      </Button>
                      <div className="export-secondary">
                        <Button
                          icon={<DownloadOutlined />}
                          onClick={downloadPng}
                          block
                        >
                          {t('download_png')}
                        </Button>
                        <Button
                          icon={<CopyOutlined />}
                          onClick={copyPng}
                          block
                        >
                          {t('copy_png')}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <Button
                        type="primary"
                        size="large"
                        icon={<DownloadOutlined />}
                        onClick={downloadPng}
                        block
                      >
                        {t('download_png')}
                      </Button>
                      <div className="export-secondary">
                        <Button
                          icon={<DownloadOutlined />}
                          onClick={downloadSvg}
                          block
                        >
                          {t('download_svg')}
                        </Button>
                        <Button
                          icon={<CopyOutlined />}
                          onClick={copyPng}
                          block
                        >
                          {t('copy_png')}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </main>

        {/* Key Value Highlights */}
        <section className="highlights">
          {highlightItems.map((item, idx) => (
            <div className="highlight-card" key={idx}>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </div>
          ))}
        </section>

        {/* How-To Steps (Homepage) */}
        {howToSteps.length > 0 && (
          <section className="howto-section">
            <div className="section-head">
              <Title level={2}>{t('howto_title')}</Title>
            </div>
            <ol className="howto-grid">
              {howToSteps.map((step) => (
                <li className="tip-card" key={step.num}>
                  <span className="step-badge">{step.num}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Scenario Best Practices (Dedicated Landing Pages) */}
        {tipItems.length > 0 && (
          <section className="tips-section">
            <div className="section-head">
              <Title level={2}>{t(`${lpPrefix}_tips_title`)}</Title>
            </div>
            <div className="tips-grid">
              {tipItems.map((tip) => (
                <div className="tip-card" key={tip.num}>
                  <span className="step-badge">{tip.num}</span>
                  <div>
                    <h3>{tip.title}</h3>
                    <p>{tip.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dedicated Generators */}
        <section className="dedicated-section">
          <div className="section-head">
            <Title level={2}>{t('dedicated_generators_title')}</Title>
            <a href="/tools/" className="section-link">
              {t('dedicated_generators_view_tools')} →
            </a>
          </div>
          <div className="dedicated-grid">
            {otherLandingPages.map((p) => (
              <a key={p.slug} href={p.path} className="guide-card">
                <h3>{t(`${p.i18nPrefix}_nav`)}</h3>
                <p>{t(`${p.i18nPrefix}_card_desc`)}</p>
              </a>
            ))}
            {landingPage && (
              <a href="/" className="guide-card">
                <h3>{t('lp_all_generators_link')}</h3>
                <p>{t('desc')}</p>
              </a>
            )}
          </div>
        </section>

        {/* Guides & Calculators */}
        <section className="guides">
          <div className="section-head">
            <Title level={2}>
              {landingPage ? t('related_resources_title') : t('guides_title')}
            </Title>
            <a href="/guides/" className="section-link">
              {t('guides_view_all')} →
            </a>
          </div>
          <div className="guide-grid">
            {displayedGuides.map((g) => (
              <a key={g.slug} href={`/guides/${g.slug}/`} className="guide-card">
                <h3>{t(g.key)}</h3>
                <p>{t(`${g.key}_desc`)}</p>
              </a>
            ))}
            {displayedTools.map((tool) => (
              <a key={tool.href} href={tool.href} className="guide-card">
                <h3>{t(tool.key)}</h3>
                <p>{t(`${tool.key}_desc`)}</p>
              </a>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="faq">
          <Title level={2}>{faqHeading}</Title>
          <div className="faq-list">
            {faqItems.map((item, idx) => (
              <div className="faq-item" key={idx}>
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="site-footer">
          <p>{t('footer_privacy')}</p>
          <nav className="footer-nav" aria-label="Footer navigation">
            <a href="/wifi-qr-code-generator/">{t('lp_wifi_nav')}</a> ·{' '}
            <a href="/vcard-qr-code-generator/">{t('lp_vcard_nav')}</a> ·{' '}
            <a href="/svg-qr-code-generator/">{t('lp_svg_nav')}</a> ·{' '}
            <a href="/tools/">{t('nav_tools')}</a> ·{' '}
            <a href="/guides/">{t('nav_guides')}</a> ·{' '}
            <a href="/about/">{t('nav_about')}</a> ·{' '}
            <a href="/privacy/">{t('nav_privacy')}</a> ·{' '}
            <a href="/terms/">{t('nav_terms')}</a> ·{' '}
            <a href="/contact/">{t('nav_contact')}</a>
          </nav>
          <p>
            © {new Date().getFullYear()} QRCode Maker by{' '}
            <a
              href="https://top9lab.tedshd.io/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Top9Lab
            </a>{' '}
            ·{' '}
            <a
              href="https://github.com/tedshd/tool"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('footer_source')}
            </a>
          </p>
        </footer>
      </div>
    </ConfigProvider>
  );
}

export default App;
