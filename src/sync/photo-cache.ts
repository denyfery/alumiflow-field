import * as FileSystem from 'expo-file-system/legacy';
import { resolveServerAssetUrl } from '@/api/assets';
import type { MobileProfile } from '@/types/api';

type Photo = { id: number | null; mobile_uuid?: string | null; url: string | null; local_uri?: string | null };

// Durable previews are scoped to the signed-in workspace and user, never shared across accounts.
export async function cacheServerPhotos<T extends Photo>(profile: MobileProfile, kind: 'surveys' | 'installations', resourceId: number, photos: T[]): Promise<(T & {local_uri:string|null})[]> {
  const directory = `${FileSystem.documentDirectory}alumiflow/previews/${profile.company.id}/${profile.user.id}/${kind}/${resourceId}/`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const result: (T & {local_uri:string|null})[] = [];
  for (const photo of photos) {
    const remote = resolveServerAssetUrl(photo.url);
    const key = encodeURIComponent(String(photo.mobile_uuid ?? photo.id));
    const target = `${directory}${key}.jpg`;
    let local = photo.local_uri ?? null;
    if (local && !(await FileSystem.getInfoAsync(local)).exists) local = null;
    if (!local && (await FileSystem.getInfoAsync(target)).exists) local = target;
    if (!local && remote) {
      try {
        const download = await FileSystem.downloadAsync(remote, target);
        if (download.status >= 200 && download.status < 300) local = download.uri;
        else await FileSystem.deleteAsync(target, { idempotent: true });
      } catch {
        // A preview failure must not invalidate a successfully uploaded photo or task sync.
        await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => undefined);
      }
    }
    result.push({ ...photo, url: remote, local_uri: local });
  }
  return result;
}
