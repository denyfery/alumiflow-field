// Recovery is a successful sync. Only failed attempts can carry an error.
export type SyncPhase =
  | { status: 'idle'; recovered?: boolean }
  | { status: 'syncing' }
  | { status: 'error' | 'retrying'; error: string };

export function completedSync(result: { notice: string | null }): SyncPhase {
  return { status: 'idle', recovered: Boolean(result.notice) };
}

export function visibleSyncPhase(phase: SyncPhase, offline: boolean, pendingCount: number) {
  return {
    status: offline ? 'offline' as const : phase.status,
    error: 'error' in phase ? phase.error : null,
    recovered: !offline && phase.status === 'idle' && !!phase.recovered && pendingCount === 0,
  };
}
