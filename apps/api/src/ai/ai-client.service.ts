import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration';

export interface AiAudioObjectRequest {
  analysis_id: string;
  bucket: string;
  object_key: string;
  language?: string | null;
}

export interface AiTranscriptSegment {
  index: number;
  start: number;
  end: number;
  text: string;
  confidence: number | null;
}

export interface AiTranscribeResponse {
  analysis_id: string;
  language: string | null;
  language_probability: number | null;
  full_text: string;
  model: string;
  duration_seconds: number | null;
  sample_rate: number;
  segments: AiTranscriptSegment[];
}

export interface AiEnergyPoint {
  t: number;
  energy: number;
}

export interface AiIntensityPeak {
  start: number;
  end: number;
  score: number;
}

export interface AiEngagementKpis {
  energy: number;
  tonus: number;
  appeal: number;
  replayability: number;
  popularity?: number;
  version?: string;
  claim_kind?: string;
}

export interface AiAudioFeaturesResponse {
  analysis_id: string;
  duration_seconds: number;
  sample_rate: number;
  bpm: number | null;
  bpm_confidence: number | null;
  key_approximate: string | null;
  mode: string | null;
  mean_rms: number;
  mean_energy: number;
  energy_timeline: AiEnergyPoint[];
  peak: AiIntensityPeak | null;
  spectral_centroid_mean: number | null;
  spectral_bandwidth_mean: number | null;
  zero_crossing_rate_mean: number | null;
  engagement?: AiEngagementKpis | null;
  notes: string[];
}

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);

  constructor(private readonly config: ConfigService<AppConfig, true>) {}

  async transcribe(
    payload: AiAudioObjectRequest,
  ): Promise<AiTranscribeResponse> {
    return this.postJson<AiTranscribeResponse>(
      '/internal/v1/transcribe',
      payload,
      `Calling AI transcribe for analysis ${payload.analysis_id}`,
    );
  }

  async extractAudioFeatures(
    payload: AiAudioObjectRequest,
  ): Promise<AiAudioFeaturesResponse> {
    return this.postJson<AiAudioFeaturesResponse>(
      '/internal/v1/audio-features',
      {
        analysis_id: payload.analysis_id,
        bucket: payload.bucket,
        object_key: payload.object_key,
      },
      `Calling AI audio-features for analysis ${payload.analysis_id}`,
    );
  }

  async health(): Promise<boolean> {
    const ai = this.config.get('ai', { infer: true });
    try {
      const response = await fetch(`${ai.baseUrl.replace(/\/$/, '')}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }

  async fingerprintBuffer(
    buffer: Buffer,
    filename: string,
  ): Promise<{
    duration: number;
    fingerprint: string;
    fingerprint_raw: number[];
  }> {
    const ai = this.config.get('ai', { infer: true });
    const url = `${ai.baseUrl.replace(/\/$/, '')}/internal/v1/fingerprint`;
    this.logger.log(`Calling AI fingerprint for ${filename}`);

    const form = new FormData();
    const bytes = new Uint8Array(buffer);
    form.append('file', new Blob([bytes], { type: 'application/octet-stream' }), filename);
    form.append('length_seconds', '120');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-Internal-Token': ai.internalToken,
      },
      body: form,
    });

    if (!response.ok) {
      let detail = `AI fingerprint error (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          detail = body.detail;
        }
      } catch {
        // ignore
      }
      throw new Error(detail);
    }

    return (await response.json()) as {
      duration: number;
      fingerprint: string;
      fingerprint_raw: number[];
    };
  }

  async compareFingerprints(input: {
    durationA: number;
    fingerprintA: string;
    fingerprintRawA: string;
    durationB: number;
    fingerprintB: string;
    fingerprintRawB: string;
  }): Promise<{ matched: boolean; score: number }> {
    return this.postJson<{ matched: boolean; score: number }>(
      '/internal/v1/fingerprint/compare',
      {
        duration_a: input.durationA,
        fingerprint_a: input.fingerprintA,
        fingerprint_raw_a: input.fingerprintRawA,
        duration_b: input.durationB,
        fingerprint_b: input.fingerprintB,
        fingerprint_raw_b: input.fingerprintRawB,
        threshold: 0.55,
      },
      'Comparing audio fingerprints',
    );
  }

  private async postJson<T>(
    path: string,
    payload: unknown,
    logMessage: string,
  ): Promise<T> {
    const ai = this.config.get('ai', { infer: true });
    const url = `${ai.baseUrl.replace(/\/$/, '')}${path}`;
    this.logger.log(logMessage);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': ai.internalToken,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let detail = `AI service error (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string') {
          detail = body.detail;
        }
      } catch {
        // ignore
      }
      throw new Error(detail);
    }

    return (await response.json()) as T;
  }
}
