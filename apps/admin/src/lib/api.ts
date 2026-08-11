import type { AdminDashboardMetrics, AuthResponse, NouchiLexiconEntry } from './types';
import { useAuthStore } from './auth-store';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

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
    let message = `Échec de la requête (${response.status})`;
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
      // ignore
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type CorrectionDiffLine = {
  type: 'same' | 'removed' | 'added';
  text: string;
};

export type CorrectionRow = {
  id: string;
  analysisId: string;
  trackId: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  originalFullText: string;
  proposedFullText: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  submittedBy: { id: string; email: string; displayName: string | null };
  reviewedBy?: { id: string; email: string; displayName: string | null } | null;
  track: { id: string; title: string };
  analysis?: { id: string; status: string };
  diff?: CorrectionDiffLine[];
};

export const api = {
  login(input: { email: string; password: string }): Promise<AuthResponse> {
    return request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  me(): Promise<AuthResponse['user']> {
    return request('/api/v1/auth/me', {}, true);
  },

  getAdminDashboard(): Promise<AdminDashboardMetrics> {
    return request('/api/v1/admin/metrics/dashboard', {}, true);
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
    category?: string | null;
    kind?: 'DETECTED' | 'POTENTIAL' | 'UNKNOWN';
  }): Promise<NouchiLexiconEntry> {
    return request(
      '/api/v1/admin/nouchi-lexicon',
      { method: 'POST', body: JSON.stringify(input) },
      true,
    );
  },

  updateNouchiLexicon(
    id: string,
    input: Partial<{ active: boolean }>,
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

  listCorrections(status?: string): Promise<CorrectionRow[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/api/v1/admin/corrections${qs}`, {}, true);
  },

  getCorrection(id: string): Promise<CorrectionRow> {
    return request(`/api/v1/admin/corrections/${id}`, {}, true);
  },

  reviewCorrection(
    id: string,
    input: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string | null },
  ): Promise<CorrectionRow> {
    return request(
      `/api/v1/admin/corrections/${id}/review`,
      { method: 'POST', body: JSON.stringify(input) },
      true,
    );
  },
};
