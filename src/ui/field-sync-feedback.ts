type SyncInput = { status: string; connectivity: string; pendingCount: number; error: string | null };

export function fieldSyncFeedback({ status, connectivity, pendingCount, error }: SyncInput) {
  if (connectivity === 'offline' || status === 'offline') return { kind: 'offline', text: 'Offline. Perubahan tersimpan di perangkat' } as const;
  if (status === 'retrying') return { kind: 'pending', text: 'Server belum merespons. Akan dicoba lagi otomatis.', action: 'Sinkron' } as const;
  if (status === 'syncing') return { kind: 'syncing', text: 'Menyinkronkan…' } as const;
  if (status === 'error' || error) return { kind: 'error', text: 'Gagal menyinkronkan', action: 'Coba lagi' } as const;
  if (pendingCount) return { kind: 'pending', text: `${pendingCount} perubahan belum terkirim`, action: 'Sinkron' } as const;
  return { kind: 'saved', text: 'Tersimpan' } as const;
}
