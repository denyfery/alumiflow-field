import { t, type FieldLocale } from '@/i18n';

type SyncInput = {
  status: string;
  connectivity: string;
  pendingCount: number;
  error: string | null;
  recovered?: boolean;
};

export function unsentChanges(locale: FieldLocale, count: number) {
  return count === 1 ? t(locale, '1 unsent change') : t(locale, '{count} unsent changes', { count });
}

export function fieldSyncFeedback({ status, connectivity, pendingCount, error, recovered }: SyncInput, locale: FieldLocale) {
  if (connectivity === 'offline' || status === 'offline') {
    return { kind: 'offline', text: t(locale, 'Offline. Changes saved on this device') } as const;
  }
  if (status === 'retrying') {
    return { kind: 'pending', text: t(locale, 'Server not responding. Retrying automatically.'), action: t(locale, 'Sync') } as const;
  }
  if (status === 'syncing') return { kind: 'syncing', text: t(locale, 'Syncing…') } as const;
  if (status === 'error' || error) {
    return { kind: 'error', text: t(locale, 'Sync failed'), action: t(locale, 'Try again') } as const;
  }
  if (pendingCount) return { kind: 'pending', text: unsentChanges(locale, pendingCount), action: t(locale, 'Sync') } as const;
  return { kind: 'saved', text: t(locale, recovered ? 'Synced with server changes' : 'Saved') } as const;
}
