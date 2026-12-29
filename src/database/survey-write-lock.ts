/** Serialize survey mutations with the complete queue/snapshot cycle, including camera resume. */
let tail: Promise<void> = Promise.resolve();

export function withSurveyWriteLock<T>(work: () => Promise<T>): Promise<T> {
  const result = tail.then(work);
  tail = result.then(() => undefined, () => undefined);
  return result;
}
