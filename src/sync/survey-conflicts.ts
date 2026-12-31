import { surveyDetailRequest } from '@/api/surveys';
import { withSurveyWriteLock } from '@/database/survey-write-lock';
import { getDatabase } from '@/database/db';
import { deleteSurveyItemLocal, getSurvey, updateSurveyLocal, upsertSurveyItemLocal } from '@/database/repositories/surveys';
import { listQueuedOperations, markOperationFailed, rebaseQueuedOperation, removeOperation, type QueuedOperationRow } from '@/sync/queue';
import { ITEM_CONFLICT } from '@/sync/survey-operations';
import type { MobileProfile, MobileSurvey } from '@/types/api';

export type SurveyConflict = { operation: QueuedOperationRow; server: MobileSurvey };

export function conflictValues({ operation, server }: SurveyConflict) {
  const payload = JSON.parse(operation.payload_json);
  const remote = server.items.find(item => item.mobile_uuid === payload.mobileUuid);
  const local = operation.action === 'survey.item.delete' ? null : {
    product_name: payload.productName, quantity: payload.quantity, notes: payload.notes,
    billing_unit: payload.billingUnit, volume: payload.volume, measurements: payload.measurements,
    group_title: payload.groupTitle, group_code: payload.groupCode,
  };
  return { remote, local };
}

// Only resolve the operation the user reviewed. Never replay another stale edit
// against a newer version just because the first edit was accepted.
export function resolveSurveyConflict(profile: MobileProfile, conflict: SurveyConflict, choice: 'local' | 'server') {
  return withSurveyWriteLock(async () => {
    const { operation, server } = conflict;
    const surveyId = server.id;
    const queue = await listQueuedOperations(profile);
    const index = queue.findIndex(row => row.operation_uuid === operation.operation_uuid);
    const current = queue[index];
    if (!current || current.last_error !== ITEM_CONFLICT ||
        current.idempotency_key !== operation.idempotency_key ||
        !(await getSurvey(profile, surveyId))) return false;

    const payload = JSON.parse(current.payload_json);
    if (payload.surveyId !== surveyId || !payload.mobileUuid) return false;
    const fresh = await surveyDetailRequest(surveyId);
    if (fresh.id !== surveyId || fresh.version !== server.version ||
        fresh.status !== server.status || (choice === 'local' && fresh.status !== 'in_progress')) return false;

    const { remote } = conflictValues({ operation: current, server: fresh });
    const send = choice === 'local' && (current.action !== 'survey.item.delete' || !!remote);
    const rest = queue.slice(index + 1)
      .filter(row => row.action.startsWith('survey.item.') || row.action === 'survey.complete')
      .map(row => ({ row, data: JSON.parse(row.payload_json) }))
      .filter(({ data }) => data.surveyId === surveyId);
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      let version = fresh.version;
      if (send) {
        await rebaseQueuedOperation(current.operation_uuid, { ...payload, version });
        version++;
      } else {
        await removeOperation(current.operation_uuid);
        if (!rest.some(({ data }) => data.mobileUuid === payload.mobileUuid)) {
          if (remote) {
            await upsertSurveyItemLocal({
              surveyId, localUuid: payload.mobileUuid, serverId: remote.id,
              productId: remote.product_id, productName: remote.product_name,
              groupCode: remote.group_code, groupTitle: remote.group_title,
              measurements: remote.measurements, quantity: remote.quantity, notes: remote.notes,
              sortOrder: remote.sort_order, billingUnit: remote.billing_unit, volume: remote.volume,
            });
          } else {
            await deleteSurveyItemLocal(payload.mobileUuid);
          }
        }
      }
      for (const { row, data } of rest) {
        if (row.action === 'survey.complete') {
          await rebaseQueuedOperation(row.operation_uuid, { ...data, version });
        } else {
          await markOperationFailed(row.operation_uuid, ITEM_CONFLICT);
        }
        version++;
      }
      await updateSurveyLocal({ surveyId, version });
    });
    return true;
  });
}
