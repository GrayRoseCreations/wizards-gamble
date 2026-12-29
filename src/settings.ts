export interface Settings {
  fontSize: 'small' | 'normal' | 'large';
  fontColor: string;
  pageColor: string;
  /** Shown to other players online. Empty until they choose one. */
  name: string;
}

export const DEFAULT_SETTINGS: Settings = { fontSize: 'normal', fontColor: '#f5eee6', pageColor: '#14111c', name: '' };

const STORAGE_KEY = 'wizards-gamble-settings';
const FONT_SIZES: Record<Settings['fontSize'], string> = { small: '14px', normal: '16px', large: '19px' };
const isColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function parseSettings(text: string | null): Settings {
  let saved: Partial<Record<keyof Settings, unknown>> = {};
  try {
    saved = JSON.parse(text ?? '{}') ?? {};
  } catch {
    // Damaged settings fall back to the defaults.
  }
  const size = saved.fontSize;
  return {
    fontSize: size === 'small' || size === 'normal' || size === 'large' ? size : DEFAULT_SETTINGS.fontSize,
    fontColor: isColor(saved.fontColor) ? saved.fontColor : DEFAULT_SETTINGS.fontColor,
    pageColor: isColor(saved.pageColor) ? saved.pageColor : DEFAULT_SETTINGS.pageColor,
    name: typeof saved.name === 'string' ? saved.name.slice(0, 24) : DEFAULT_SETTINGS.name
  };
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage. The settings still apply until the page closes.
  }
}

export function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.style.fontSize = FONT_SIZES[settings.fontSize];
  root.style.setProperty('--ink', settings.fontColor);
  root.style.setProperty('--page', settings.pageColor);
  const light = luminance(settings.pageColor) > 0.3;
  root.style.setProperty('--accent-text', light ? '#6b4a00' : '#ffd27a');
  root.style.colorScheme = light ? 'light' : 'dark';
}

function luminance(hex: string): number {
  const channel = (start: number) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Contrast between two colors, from 1 (identical) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
