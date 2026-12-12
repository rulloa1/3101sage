const STORAGE_KEY = 'oyo_90631_qr_base_url';

export function getDefaultQrBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://oyo.theroyeffect.com';
}

export function normalizeBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return getDefaultQrBaseUrl();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return getDefaultQrBaseUrl();
}

export function isDevPreviewUrl(url: string): boolean {
  return /ais-dev-/i.test(url) || /localhost|127\.0\.0\.1/i.test(url);
}

export function getStoredQrBaseUrl(): string {
  if (typeof window === 'undefined') return getDefaultQrBaseUrl();
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && /^https?:\/\/.+/.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage errors
  }
  return getDefaultQrBaseUrl();
}

export function saveQrBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    try {
      if (trimmed) {
        window.localStorage.setItem(STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return trimmed || getDefaultQrBaseUrl();
}

export function buildSuiteQrUrl(suiteId: number | 'arrival', baseUrl?: string): string {
  const base = normalizeBaseUrl(baseUrl || getStoredQrBaseUrl());
  if (suiteId === 'arrival' || suiteId === 0) {
    return `${base}/arrival`;
  }
  const safeSuite = Math.max(1, Math.min(999, Math.trunc(suiteId)));
  return `${base}/suite/${safeSuite}`;
}

export function parseGuestRouteFromLocation(): {
  isStandaloneGuest: boolean;
  suiteId: number;
  channel: 'room_qr' | 'door_qr';
} {
  if (typeof window === 'undefined') {
    return { isStandaloneGuest: false, suiteId: 9, channel: 'room_qr' };
  }

  const path = window.location.pathname.replace(/\/+$/, '');
  const hashPath = window.location.hash.replace(/^#/, '').replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);

  for (const candidate of [path, hashPath]) {
    const suiteMatch = candidate.match(/^\/suite\/(\d{1,3})$/i);
    if (suiteMatch) {
      return {
        isStandaloneGuest: true,
        suiteId: Number(suiteMatch[1]),
        channel: 'room_qr',
      };
    }
    if (candidate.toLowerCase() === '/arrival') {
      return {
        isStandaloneGuest: true,
        suiteId: 0,
        channel: 'door_qr',
      };
    }
  }

  const suiteParam = params.get('suite');
  if (suiteParam && /^\d{1,3}$/.test(suiteParam)) {
    return {
      isStandaloneGuest: true,
      suiteId: Number(suiteParam),
      channel: 'room_qr',
    };
  }

  if (params.has('arrival') || params.has('door')) {
    return {
      isStandaloneGuest: true,
      suiteId: 0,
      channel: 'door_qr',
    };
  }

  return { isStandaloneGuest: false, suiteId: 9, channel: 'room_qr' };
}
