export const PRODUCTION_API_URL = 'https://nelorehub.vercel.app';

export function normalizeApiUrl(configured: string | undefined, development: boolean): string {
  try {
    const url = new URL(configured?.trim() || PRODUCTION_API_URL);
    const local = /^(localhost\.?$|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|0\.0\.0\.0$)/i.test(url.hostname);
    if ((!development && local) || (url.protocol !== 'https:' && !(development && local && url.protocol === 'http:'))) return PRODUCTION_API_URL;
    return url.origin + url.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
  } catch { return PRODUCTION_API_URL; }
}

export function resolveApiUrl(): string {
  return normalizeApiUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__);
}
