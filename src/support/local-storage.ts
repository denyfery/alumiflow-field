import * as FileSystem from 'expo-file-system/legacy';
import { defaultDatabaseDirectory } from 'expo-sqlite';

/** Managed data on this device, excluding the installed APK and OS keystore. */
export async function getLocalStorageBytes(cancelled: () => boolean = () => false): Promise<number> {
  const candidates = [FileSystem.documentDirectory, FileSystem.cacheDirectory, defaultDatabaseDirectory]
    .filter((uri): uri is string => typeof uri === 'string' && uri.length > 0)
    .map(uri => uri.replace(/\/+$/, ''))
    .sort((a, b) => a.length - b.length);
  // SQLite commonly lives inside documents. Count overlapping roots only once.
  const roots: string[] = [];
  for (const uri of candidates) {
    if (!roots.some(parent => uri === parent || uri.startsWith(`${parent}/`))) roots.push(uri);
  }
  if (!roots.length) throw new Error('Local storage is unavailable on this device.');
  const visited = new Set<string>();
  const pending = [...roots];
  let total = 0;
  while (pending.length) {
    if (cancelled()) throw new Error('Storage measurement cancelled.');
    const uri = pending.pop()!;
    if (visited.has(uri)) continue;
    visited.add(uri);
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) continue;
    if (info.isDirectory) {
      const entries = await FileSystem.readDirectoryAsync(uri);
      for (const entry of entries) pending.push(`${uri}/${entry}`);
    } else {
      if (!Number.isFinite(info.size) || info.size < 0) throw new Error('File size is unavailable.');
      total += info.size;
    }
  }
  return total;
}

export function formatStorageBytes(bytes: number, locale: string): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unit = bytes > 0 ? Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), units.length - 1) : 0;
  const amount = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(bytes / 1000 ** unit);
  return `${amount} ${units[unit]}`;
}
