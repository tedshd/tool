import { render, screen, fireEvent } from '@testing-library/react';
import './i18n';
import App from './App';

jest.mock('qrcode', () => {
  const actual = jest.requireActual('qrcode');
  return {
    ...actual,
    toCanvas: (text, opts, cb) => {
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = opts?.width || 320;
      canvas.height = opts?.width || 320;
      cb(null, canvas);
    },
  };
});

beforeAll(() => {
  // jsdom has no canvas implementation
  HTMLCanvasElement.prototype.getContext = () => null;
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });

  if (typeof window.ResizeObserver === 'undefined') {
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

test('renders QRCode Maker hero, navigation, tabs, how-to steps, FAQ, and export buttons', () => {
  render(<App />);
  expect(
    screen.getByRole('heading', { level: 1, name: /Free Online QR Code Generator/i })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 2, name: /How to Create a Free QR Code Online/i })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 3, name: /Do free QR codes created here expire\?/i })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('heading', {
      level: 3,
      name: /Can I use these QR codes for commercial print and business use\?/i,
    })
  ).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: /Main navigation/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Download PNG/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Download SVG/i })).toBeInTheDocument();
  expect(screen.getByText(/Ready to scan/i)).toBeInTheDocument();
  expect(screen.getByText('Sample')).toBeInTheDocument();
});

test('switches to Wi-Fi tab and updates encoded payload preview', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('tab', { name: /Wi-Fi/i }));
  fireEvent.change(screen.getByPlaceholderText('CafeGuest'), {
    target: { value: 'OfficeGuest' },
  });
  expect(screen.getByText(/WIFI:T:WPA;S:OfficeGuest;P:;;/)).toBeInTheDocument();
});

test('renders dedicated Wi-Fi landing page with Wi-Fi tab pre-selected', () => {
  render(<App initialPath="/wifi-qr-code-generator/" />);
  expect(
    screen.getByRole('heading', { level: 1, name: /Free Wi-Fi QR Code Generator/i })
  ).toBeInTheDocument();
  expect(screen.getByPlaceholderText('CafeGuest')).toBeInTheDocument();
  expect(screen.getByDisplayValue('wifi-qrcode')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 2, name: /Wi-Fi QR Code FAQ/i })
  ).toBeInTheDocument();
});

test('renders dedicated vCard landing page with vCard 3.0 format pre-selected', () => {
  render(<App initialPath="/vcard-qr-code-generator/" />);
  expect(
    screen.getByRole('heading', { level: 1, name: /Free vCard & Business Card QR Code Generator/i })
  ).toBeInTheDocument();
  expect(screen.getByDisplayValue('vcard-qrcode')).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('Jane'), { target: { value: 'Jane' } });
  fireEvent.change(screen.getByPlaceholderText('Product Designer'), {
    target: { value: 'Staff Engineer' },
  });
  expect(screen.getByText(/VERSION:3\.0/)).toBeInTheDocument();
  expect(screen.getByText(/TITLE:Staff Engineer/)).toBeInTheDocument();
});

test('renders dedicated SVG landing page with SVG as primary download action', () => {
  render(<App initialPath="/svg-qr-code-generator/" />);
  expect(
    screen.getByRole('heading', { level: 1, name: /Free SVG QR Code Generator for Print/i })
  ).toBeInTheDocument();
  expect(screen.getByDisplayValue('print-qrcode')).toBeInTheDocument();
  const svgBtn = screen.getByRole('button', { name: /Download SVG/i });
  expect(svgBtn.className).toContain('ant-btn-primary');
});

test('shows the sticky preview bar with a download button on mobile only', () => {
  const original = window.matchMedia;
  const { container, unmount } = render(<App />);
  expect(container.querySelector('.mobile-bar')).toBeNull();
  unmount();

  window.matchMedia = (query) => ({ ...original(query), matches: query === '(max-width: 900px)' });
  try {
    const mobile = render(<App />).container.querySelector('.mobile-bar');
    expect(mobile).toHaveTextContent('Live Preview');
    expect(mobile).toHaveTextContent('Ready to scan');
    expect(mobile.querySelector('.ant-btn-primary')).toHaveTextContent('PNG');
  } finally {
    window.matchMedia = original;
  }
});
