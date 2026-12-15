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

test('renders QRCode Maker hero, navigation, tabs, and export buttons', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: /Free QR Code Generator/i })).toBeInTheDocument();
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
