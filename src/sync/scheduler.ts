export type SyncOutcome = 'done' | 'retry' | 'blocked';

export function isTransientStatus(status: number): boolean {
  return [0, 408, 500, 502, 503, 504].includes(status);
}

/** One scheduler per signed-in workspace. SQLite remains the source of pending work. */
export function createSyncScheduler(run: () => Promise<SyncOutcome>) {
  let active = false;
  let closed = false;
  let requested = false;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;

  function cancelRetry() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  async function drain() {
    try {
      while (active && requested) {
        requested = false;
        const outcome = await run();
        if (outcome !== 'retry') failures = 0;
        if (outcome === 'blocked') break;
        if (outcome === 'retry' && active && !requested) {
          const delay = Math.min(3000 * 2 ** failures, 60_000);
          failures = Math.min(failures + 1, 5);
          timer = setTimeout(() => { void request(); }, delay);
        }
      }
    } finally {
      running = undefined;
    }
  }

  function request(): Promise<void> {
    if (!active) return Promise.resolve();
    cancelRetry();
    // Camera resume, a local save and reconnect may all arrive during the same upload.
    requested = true;
    return running ??= Promise.resolve().then(drain);
  }

  function setActive(next: boolean) {
    if (closed || active === next) return;
    active = next;
    if (active) void request();
    else {
      requested = false;
      cancelRetry();
    }
  }

  return {
    request,
    setActive,
    dispose() {
      setActive(false);
      closed = true;
    },
  };
}
