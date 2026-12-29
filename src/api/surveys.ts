import { apiRequest } from '@/api/client';
import type { MobileSurvey, SurveySnapshotResponse } from '@/types/api';

export type SurveyCustomerChoice = { id: number; name: string; address: string | null };

export async function searchSurveyCustomers(search: string): Promise<{ customers: SurveyCustomerChoice[] }> {
  return apiRequest(`/surveys/customers?search=${encodeURIComponent(search)}`);
}

export async function createSurveyRequest(
  data: ({ customer_id: number } | { new_customer: { name: string; whatsapp: string | null } }) & { address: string | null; notes: string | null },
  idempotencyKey: string,
): Promise<MobileSurvey> {
  return apiRequest('/surveys', { method: 'POST', idempotencyKey, body: JSON.stringify(data) });
}

export async function surveySnapshotRequest(): Promise<SurveySnapshotResponse> {
  return apiRequest<SurveySnapshotResponse>('/surveys');
}

export async function surveyDetailRequest(id: number): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${id}`);
}

export async function requestSurveyPriceRange(id: number): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${id}/price-range`, { method: 'POST' });
}

export async function startSurveyRequest(id: number, version: number, idempotencyKey: string): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${id}/start`, {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ version }),
  });
}

export async function upsertSurveyItemRequest(input: {
  surveyId: number;
  mobileUuid: string;
  version: number;
  idempotencyKey: string;
  productId: number | null;
  productName?: string | null;
  billingUnit?: string | null;
  volume?: number | null;
  groupCode?: string | null;
  groupTitle?: string | null;
  measurements: Record<string, string | number>;
  quantity: number;
  notes?: string | null;
}): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${input.surveyId}/items/${input.mobileUuid}`, {
    method: 'PUT',
    idempotencyKey: input.idempotencyKey,
    body: JSON.stringify({
      version: input.version,
      product_id: input.productId,
      product_name: input.productName ?? null,
      billing_unit: input.billingUnit ?? null,
      volume: input.volume ?? null,
      group_code: input.groupCode ?? null,
      group_title: input.groupTitle ?? null,
      measurements: input.measurements,
      quantity: input.quantity,
      notes: input.notes ?? null,
    }),
  });
}

export async function deleteSurveyItemRequest(input: {
  surveyId: number;
  mobileUuid: string;
  version: number;
  idempotencyKey: string;
}): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${input.surveyId}/items/${input.mobileUuid}`, {
    method: 'DELETE',
    idempotencyKey: input.idempotencyKey,
    body: JSON.stringify({ version: input.version }),
  });
}

export async function completeSurveyRequest(id: number, version: number, idempotencyKey: string): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${id}/complete`, {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({ version }),
  });
}


export async function uploadSurveyPhotoRequest(input: {
  surveyId: number;
  mobileUuid: string;
  idempotencyKey: string;
  contentBase64: string;
  originalName: string;
  mime: string;
  category?: string | null;
  caption?: string | null;
}): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${input.surveyId}/photos/${input.mobileUuid}`, {
    method: 'PUT',
    idempotencyKey: input.idempotencyKey,
    body: JSON.stringify({
      content_base64: input.contentBase64,
      original_name: input.originalName,
      mime: input.mime,
      category: input.category ?? 'location',
      caption: input.caption ?? null,
    }),
  });
}

export async function uploadSurveyFieldEventRequest(input: {
  surveyId: number;
  mobileUuid: string;
  idempotencyKey: string;
  eventType: 'survey_started' | 'survey_completed';
  locationStatus: 'captured' | 'permission_denied' | 'unavailable' | 'timeout';
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  capturedAt: string;
}): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${input.surveyId}/events/${input.mobileUuid}`, {
    method: 'PUT',
    idempotencyKey: input.idempotencyKey,
    body: JSON.stringify({
      event_type: input.eventType,
      location_status: input.locationStatus,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      captured_at: input.capturedAt,
    }),
  });
}

export async function deleteSurveyPhotoRequest(input: {
  surveyId: number; photoKey: string | number; idempotencyKey: string;
}): Promise<MobileSurvey> {
  return apiRequest<MobileSurvey>(`/surveys/${input.surveyId}/photos/${encodeURIComponent(input.photoKey)}`, {
    method: 'DELETE', idempotencyKey: input.idempotencyKey,
  });
}
