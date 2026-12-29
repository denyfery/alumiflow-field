import { env } from '@/config/env';

export function resolveServerAssetUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const base = new URL(env.apiBaseUrl);
    const url = new URL(value, base.origin);
    const localHosts = ['localhost', '127.0.0.1', '10.0.2.2', '[::1]'];
    // APP_URL may use localhost, which points at Android itself on an emulator.
    if (localHosts.includes(base.hostname) && localHosts.includes(url.hostname)) {
      url.protocol = base.protocol;
      url.host = base.host;
    }
    return url.toString();
  } catch { return value; }
}
