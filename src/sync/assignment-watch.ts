// The marker comes from the start of a successful snapshot, never from a poll.
// A change during download will therefore be detected on the next check.
export function watchAssignments(
  revision: string,
  read: (signal: AbortSignal) => Promise<{ revision: string }>,
  refresh: () => Promise<void>,
) {
  const controller = new AbortController();
  const { signal } = controller;
  let timer: ReturnType<typeof setTimeout>;
  const check = async () => {
    let delay = 8000;
    try {
      const next = await read(signal);
      if (!signal.aborted && next.revision && next.revision !== revision) await refresh();
    } catch (error) {
      if (signal.aborted) return;
      const status = (error as { status?: number })?.status;
      if (status && [401, 402, 403].includes(status)) await refresh();
      delay = status === 429 ? 60000 : 20000;
    }
    if (!signal.aborted) timer = setTimeout(check, delay);
  };
  timer = setTimeout(check, 8000);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
