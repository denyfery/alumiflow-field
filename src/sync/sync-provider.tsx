import { assignmentRevisionRequest } from '@/api/sync';
import { watchAssignments } from '@/sync/assignment-watch';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import { getSyncState } from '@/database/repositories/sync-state';
import { useSession } from '@/auth/session-provider';
import { useConnectivity, type ConnectivityState } from '@/hooks/use-connectivity';
import { runFieldSync } from '@/sync/engine';
import { getPendingOperationCount } from '@/sync/queue';
import { createSyncScheduler, isTransientStatus, type SyncOutcome } from '@/sync/scheduler';

type SyncStatus = 'retrying' | 'idle' | 'syncing' | 'offline' | 'error';

type SyncContextValue = {
  status: SyncStatus;
  connectivity: ConnectivityState;
  lastSyncAt: string | null;
  revision: number;
  pendingCount: number;
  error: string | null;
  syncNow: () => Promise<void>;
};

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { status: sessionStatus, profile, offlineSession, invalidateSession, refreshProfile } = useSession();
  const connectivity = useConnectivity();
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [revision, setRevision] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const assignmentRevision = useRef<string | undefined>(undefined);
  const scheduler = useRef<ReturnType<typeof createSyncScheduler> | null>(null);
  const sessionKey = sessionStatus === 'authenticated' && profile
    ? profile.company.id + ':' + profile.user.id
    : null;
  const syncNow = useCallback(() => scheduler.current?.request() ?? Promise.resolve(), []);

  const run = async (current: () => boolean): Promise<SyncOutcome> => {
    if (!profile || !current()) return 'blocked';
    setStatus('syncing');
    setError(null);
    try {
      const result = await runFieldSync(profile);
      if (!current()) return 'blocked';
      assignmentRevision.current = result.assignmentRevision;
      setLastSyncAt(result.serverTime);
      setRevision(value => value + 1);
      setPendingCount(result.pendingCount);
      if (result.profileChanged || offlineSession) await refreshProfile();
      if (!current()) return 'blocked';
      setError(result.notice);
      setStatus('idle');
      return 'done';
    } catch (failure) {
      if (!current()) return 'blocked';
      if (failure instanceof ApiError && [401, 402, 403].includes(failure.status)) {
        await invalidateSession(failure.message);
        return 'blocked';
      }
      const retry = failure instanceof ApiError && isTransientStatus(failure.status);
      setStatus(retry ? 'retrying' : 'error');
      setError(failure instanceof Error ? failure.message : 'Sinkronisasi gagal.');
      const count = await getPendingOperationCount(profile).catch(() => null);
      if (current() && count !== null) setPendingCount(count);
      return retry ? 'retry' : 'blocked';
    }
  };

  const latestRun = useRef(run);
  useEffect(() => { latestRun.current = run; });

  useEffect(() => {
    assignmentRevision.current = undefined;
    setLastSyncAt(null);
    setPendingCount(0);
    setStatus('idle');
    setError(null);
    if (!sessionKey) return;
    let mounted = true;
    const current = () => mounted;
    const worker = createSyncScheduler(async () => {
      try {
        return await latestRun.current(current);
      } catch (failure) {
        if (mounted) {
          setError(failure instanceof Error ? failure.message : 'Sinkronisasi gagal.');
          setStatus('error');
        }
        return 'blocked';
      }
    });
    scheduler.current = worker;
    return () => {
      mounted = false;
      worker.dispose();
      scheduler.current = null;
    };
  }, [sessionKey]);

  useEffect(() => {
    if (!profile || !sessionKey || status === 'syncing') return;
    let mounted = true;
    Promise.all([getSyncState('last_sync_at'), getPendingOperationCount(profile)])
      .then(([time, count]) => {
        if (!mounted) return;
        setLastSyncAt(time);
        setPendingCount(count);
      }).catch(() => undefined);
    return () => { mounted = false; };
  }, [profile, sessionKey, connectivity, status]);

  useEffect(() => {
    const worker = scheduler.current;
    if (!worker) return;
    const update = (foreground: boolean) => worker.setActive(foreground && connectivity !== 'offline');
    update(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', state => update(state === 'active'));
    return () => subscription.remove();
  }, [sessionKey, connectivity]);

  useEffect(() => {
    const baseline = assignmentRevision.current;
    if (!sessionKey || !baseline || status !== 'idle' || connectivity === 'offline') return;
    let stop: (() => void) | undefined;
    const update = (state: string) => {
      stop?.();
      stop = state === 'active' ? watchAssignments(baseline, assignmentRevisionRequest, syncNow) : undefined;
    };
    update(AppState.currentState);
    const subscription = AppState.addEventListener('change', update);
    return () => {
      subscription.remove();
      stop?.();
    };
  }, [sessionKey, revision, status, connectivity, syncNow]);

  const visibleStatus = connectivity === 'offline' ? 'offline' : status;
  const value = useMemo<SyncContextValue>(
    () => ({ status: visibleStatus, connectivity, lastSyncAt, revision, pendingCount, error, syncNow }),
    [visibleStatus, connectivity, lastSyncAt, revision, pendingCount, error, syncNow],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used inside SyncProvider');
  return context;
}
