import type { AnalysisDetail } from './analysis-detail';
import { useAuthStore } from './auth-store';
import {
  ApiError,
  type AdminDashboardMetrics,
  type AnalysisStatusPayload,
  type AnalysisSummary,
  type AudioFeaturesPayload,
  type AuthResponse,
  type CatalogEntry,
  type ChatAskResponse,
  type ChatMessage,
  type FlowPayload,
  type InsightPayload,
  type NouchiLexiconEntry,
  type NouchiSummary,
  type PublicAnalysisPreview,
  type StructurePayload,
  type TrackSummary,
  type TranscriptCorrection,
  type TranscriptPayload,
  type UploadTrackResponse,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

async function request<T>(
  path: string,
  init: RequestInit = {},
  auth = false,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = useAuthStore.getState().tokens?.accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as {
        message?: string | string[];
      };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(', ');
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
    } catch {
      // ignore parse errors
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  register(input: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<AuthResponse> {
    return request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }): Promise<AuthResponse> {
    return request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  me(): Promise<AuthResponse['user']> {
    return request('/api/v1/auth/me', {}, true);
  },

  completeOnboarding(input: {
    displayName?: string;
    intent: 'artist' | 'label' | 'fan' | 'researcher';
    focus: 'himra' | 'ivorian_rap' | 'general';
  }): Promise<AuthResponse['user']> {
    return request(
      '/api/v1/auth/onboarding/complete',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      true,
    );
  },

  getAdminDashboard(): Promise<AdminDashboardMetrics> {
    return request('/api/v1/admin/metrics/dashboard', {}, true);
  },

  listTracks(): Promise<TrackSummary[]> {
    return request('/api/v1/tracks', {}, true);
  },

  listCatalog(): Promise<CatalogEntry[]> {
    return request('/api/v1/analyses/catalog', {}, true);
  },

  listPublicCatalog(): Promise<CatalogEntry[]> {
    return request('/api/v1/public/catalog');
  },

  getPublicAnalysis(id: string): Promise<PublicAnalysisPreview> {
    return request(`/api/v1/public/analyses/${id}`);
  },

  uploadTrack(form: FormData): Promise<UploadTrackResponse> {
    return request(
      '/api/v1/tracks/upload',
      {
        method: 'POST',
        body: form,
      },
      true,
    );
  },

  createAnalysis(trackId: string): Promise<AnalysisSummary> {
    return request(
      '/api/v1/analyses',
      {
        method: 'POST',
        body: JSON.stringify({ trackId }),
      },
      true,
    );
  },

  getAnalysis(id: string): Promise<AnalysisDetail> {
    return request(`/api/v1/analyses/${id}`, {}, true);
  },

  getAnalysisStatus(id: string): Promise<AnalysisStatusPayload> {
    return request(`/api/v1/analyses/${id}/status`, {}, true);
  },

  getTranscript(id: string): Promise<TranscriptPayload> {
    return request(`/api/v1/analyses/${id}/transcript`, {}, true);
  },

  getAudioFeatures(id: string): Promise<AudioFeaturesPayload> {
    return request(`/api/v1/analyses/${id}/audio-features`, {}, true);
  },

  getNouchi(id: string): Promise<NouchiSummary> {
    return request(`/api/v1/analyses/${id}/nouchi`, {}, true);
  },

  getFlow(id: string): Promise<FlowPayload> {
    return request(`/api/v1/analyses/${id}/flow`, {}, true);
  },

  getStructure(id: string): Promise<StructurePayload> {
    return request(`/api/v1/analyses/${id}/structure`, {}, true);
  },

  getInsight(id: string): Promise<InsightPayload> {
    return request(`/api/v1/analyses/${id}/insight`, {}, true);
  },

  getChat(id: string): Promise<ChatMessage[]> {
    return request(`/api/v1/analyses/${id}/chat`, {}, true);
  },

  askChat(id: string, message: string): Promise<ChatAskResponse> {
    return request(
      `/api/v1/analyses/${id}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
      true,
    );
  },

  clearChat(id: string): Promise<{ deleted: number }> {
    return request(`/api/v1/analyses/${id}/chat`, { method: 'DELETE' }, true);
  },

  listNouchiLexicon(params?: {
    q?: string;
    active?: boolean;
  }): Promise<NouchiLexiconEntry[]> {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (typeof params?.active === 'boolean') {
      search.set('active', String(params.active));
    }
    const qs = search.toString();
    return request(
      `/api/v1/admin/nouchi-lexicon${qs ? `?${qs}` : ''}`,
      {},
      true,
    );
  },

  createNouchiLexicon(input: {
    term: string;
    aliases?: string[];
    glossFr?: string | null;
    glossEn?: string | null;
    category?: string | null;
    kind?: 'DETECTED' | 'POTENTIAL' | 'UNKNOWN';
    notes?: string | null;
    active?: boolean;
  }): Promise<NouchiLexiconEntry> {
    return request(
      '/api/v1/admin/nouchi-lexicon',
      { method: 'POST', body: JSON.stringify(input) },
      true,
    );
  },

  updateNouchiLexicon(
    id: string,
    input: Partial<{
      term: string;
      aliases: string[];
      glossFr: string | null;
      glossEn: string | null;
      category: string | null;
      kind: 'DETECTED' | 'POTENTIAL' | 'UNKNOWN';
      notes: string | null;
      active: boolean;
    }>,
  ): Promise<NouchiLexiconEntry> {
    return request(
      `/api/v1/admin/nouchi-lexicon/${id}`,
      { method: 'PATCH', body: JSON.stringify(input) },
      true,
    );
  },

  deactivateNouchiLexicon(id: string): Promise<NouchiLexiconEntry> {
    return request(
      `/api/v1/admin/nouchi-lexicon/${id}`,
      { method: 'DELETE' },
      true,
    );
  },

  listCorrections(analysisId: string): Promise<TranscriptCorrection[]> {
    return request(`/api/v1/analyses/${analysisId}/corrections`, {}, true);
  },

  submitCorrection(
    analysisId: string,
    input: {
      proposedFullText: string;
      replacements?: Array<{
        from: string;
        to: string;
        glossFr?: string | null;
      }>;
    },
  ): Promise<TranscriptCorrection> {
    return request(
      `/api/v1/analyses/${analysisId}/corrections`,
      { method: 'POST', body: JSON.stringify(input) },
      true,
    );
  },
};
