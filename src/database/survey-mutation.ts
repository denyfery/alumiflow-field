import { getDatabase } from '@/database/db';
import { withSurveyWriteLock } from '@/database/survey-write-lock';

/** Local data and its replay operation either both persist or both roll back. */
export function withSurveyMutation<T>(work: () => Promise<T>): Promise<T> {
  return withSurveyWriteLock(async () => {
    const db = await getDatabase();
    let result!: T;
    await db.withTransactionAsync(async () => { result = await work(); });
    return result;
  });
}
