import { withSurveyWriteLock } from '@/database/survey-write-lock';
import { listSurveyPhotos } from '@/database/repositories/survey-photos';
import { listInstallationPhotos } from '@/database/repositories/installation-photos';
import { cacheServerPhotos } from '@/sync/photo-cache';
import { installationSnapshotRequest } from '@/api/installations';
import { productSnapshotRequest } from '@/api/products';
import { surveySnapshotRequest } from '@/api/surveys';
import { syncBootstrapRequest, syncCheckpointRequest } from '@/api/sync';
import { replaceInstallationSnapshot } from '@/database/repositories/installations';
import { replaceProducts } from '@/database/repositories/products';
import { replaceSurveySnapshot } from '@/database/repositories/surveys';
import { getOrCreateDeviceUuid } from '@/device/identity';
import { getSyncState, setSyncState } from '@/database/repositories/sync-state';
import { processInstallationQueue } from '@/sync/installation-operations';
import { getPendingOperationCount } from '@/sync/queue';
import { processSurveyQueue } from '@/sync/survey-operations';
import type { SurveyConflict } from '@/sync/survey-conflicts';
import type { MobileProfile } from '@/types/api';

export type FieldSyncResult = {
  conflicts: SurveyConflict[];
  serverTime: string;
  pendingCount: number;
  surveySyncEnabled: boolean;
  installationSyncEnabled: boolean;
  surveyCount: number;
  installationCount: number;
  productCount: number;
  assignmentRevision?: string;
  profileChanged: boolean;
  notice: string | null;
};

export function runFieldSync(profile: MobileProfile): Promise<FieldSyncResult> {
  return withSurveyWriteLock(() => runFieldSyncLocked(profile));
}

async function runFieldSyncLocked(profile: MobileProfile): Promise<FieldSyncResult> {
  const bootstrap = await syncBootstrapRequest();
  const deviceUuid = await getOrCreateDeviceUuid();
  const lastSyncedAt = await getSyncState('last_sync_at');

  await setSyncState('sync_protocol_version', String(bootstrap.protocol_version));
  await setSyncState('sync_capabilities', JSON.stringify(bootstrap.capabilities));

  const effectiveProfile: MobileProfile = { ...bootstrap.profile, device: profile.device };

  const profileChanged =
    bootstrap.profile.user.locale !== profile.user.locale ||
    bootstrap.profile.company.display_name !== profile.company.display_name ||
    bootstrap.profile.company.mobile_field_enabled !== profile.company.mobile_field_enabled ||
    JSON.stringify(bootstrap.profile.company.appearance ?? null) !== JSON.stringify(profile.company.appearance ?? null) ||
    JSON.stringify([...bootstrap.profile.workspaces].sort()) !== JSON.stringify([...profile.workspaces].sort()) ||
    JSON.stringify([...bootstrap.profile.permissions].sort()) !== JSON.stringify([...profile.permissions].sort());

  let surveyCount = 0;
  let installationCount = 0;
  let productCount = 0;
  const conflicts: SurveyConflict[] = [];
  const notices: string[] = [];

  if (bootstrap.capabilities.survey_sync && effectiveProfile.workspaces.includes('surveys')) {
    const surveyQueueResult = await processSurveyQueue(effectiveProfile);
    if (surveyQueueResult.notice) notices.push(surveyQueueResult.notice);
    const [surveySnapshot, productSnapshot] = await Promise.all([
      surveySnapshotRequest(),
      productSnapshotRequest(),
    ]);
    const preserve = new Set(surveyQueueResult.conflicts.keys());
    for (const survey of surveySnapshot.surveys) {
      const operation = surveyQueueResult.conflicts.get(survey.id);
      if (operation) {
        conflicts.push({ operation, server: survey });
        continue;
      }
      const local = await listSurveyPhotos(survey.id);
      const photos = (survey.photos ?? []).map(photo => ({ ...photo, local_uri: local.find(cached => (photo.mobile_uuid && cached.mobile_uuid === photo.mobile_uuid) || cached.id === photo.id)?.local_uri ?? null }));
      survey.photos = await cacheServerPhotos(effectiveProfile, 'surveys', survey.id, photos);
    }
    await replaceSurveySnapshot(effectiveProfile, surveySnapshot.surveys, preserve);
    const previews = await cacheServerPhotos(effectiveProfile, 'surveys', 0, productSnapshot.products.map(product => ({ id:product.id, mobile_uuid:`product:${product.id}:${product.updated_at??''}`, url:product.image_url??null })));
    await replaceProducts(effectiveProfile, productSnapshot.products.map(product => ({...product,image_url:previews.find(photo=>photo.id===product.id)?.local_uri??product.image_url??null})));
    surveyCount = surveySnapshot.surveys.length;
    productCount = productSnapshot.products.length;
  }

  if (bootstrap.capabilities.installation_sync && effectiveProfile.workspaces.includes('installations')) {
    const installationQueueResult = await processInstallationQueue(effectiveProfile);
    if (installationQueueResult.notice) notices.push(installationQueueResult.notice);
    const installationSnapshot = await installationSnapshotRequest();
    for (const installation of installationSnapshot.installations) {
      const local = await listInstallationPhotos(installation.id);
      const photos = (installation.photos ?? []).map(photo => ({ ...photo, local_uri: local.find(cached => (photo.mobile_uuid && cached.mobile_uuid === photo.mobile_uuid) || cached.id === photo.id)?.local_uri ?? null }));
      installation.photos = await cacheServerPhotos(effectiveProfile, 'installations', installation.id, photos);
    }
    await replaceInstallationSnapshot(effectiveProfile, installationSnapshot.installations);
    installationCount = installationSnapshot.installations.length;
  }

  const pendingCount = await getPendingOperationCount(effectiveProfile);
  const checkpoint = await syncCheckpointRequest({
    clientId: deviceUuid,
    lastSyncedAt,
    pendingOperationsCount: pendingCount,
  });

  await setSyncState('last_sync_at', checkpoint.server_time);

  return {
    conflicts,
    serverTime: checkpoint.server_time,
    pendingCount,
    surveySyncEnabled: bootstrap.capabilities.survey_sync,
    installationSyncEnabled: bootstrap.capabilities.installation_sync,
    surveyCount,
    installationCount,
    productCount,
    assignmentRevision: bootstrap.assignment_revision,
    profileChanged,
    notice: notices.length > 0 ? notices.join(' ') : null,
  };
}
