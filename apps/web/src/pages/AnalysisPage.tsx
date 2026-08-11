import { useCallback, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  AudioPlayer,
  type AudioPlayerHandle,
} from '../components/audio/AudioPlayer';
import { AskPanel } from '../components/analysis/AskPanel';
import { AnalysisProgress } from '../components/analysis/AnalysisProgress';
import { CorrectionPanel } from '../components/analysis/CorrectionPanel';
import { EnergyTimeline } from '../components/analysis/EnergyTimeline';
import { EngagementKpisPanel } from '../components/analysis/EngagementKpisPanel';
import { FlowPanel } from '../components/analysis/FlowPanel';
import { InsightPanel } from '../components/analysis/InsightPanel';
import { LyricsPanel } from '../components/analysis/LyricsPanel';
import { NouchiPanel } from '../components/analysis/NouchiPanel';
import { StructurePanel } from '../components/analysis/StructurePanel';
import { TranscriptPanel } from '../components/analysis/TranscriptPanel';
import { LoginRequired } from '../components/LoginRequired';
import { Button } from '../components/ui/Button';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';
import { formatBpm, formatTime } from '../lib/format';
import type { EnergyPoint } from '../lib/types';

export function AnalysisPage() {
  const { id = '' } = useParams();
  const isAuthed = Boolean(useAuthStore((state) => state.tokens?.accessToken));
  const playerRef = useRef<AudioPlayerHandle>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const publicQuery = useQuery({
    queryKey: ['public-analysis', id],
    queryFn: () => api.getPublicAnalysis(id),
    enabled: Boolean(id) && !isAuthed,
  });

  const statusQuery = useQuery({
    queryKey: ['analysis-status', id],
    queryFn: () => api.getAnalysisStatus(id),
    enabled: Boolean(id) && isAuthed,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status) return 2000;
      if (status === 'COMPLETED' || status === 'FAILED' || status === 'CANCELLED') {
        return false;
      }
      return 2000;
    },
  });

  const detailQuery = useQuery({
    queryKey: ['analysis-detail', id],
    queryFn: () => api.getAnalysis(id),
    enabled: Boolean(id) && isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const transcriptQuery = useQuery({
    queryKey: ['analysis-transcript', id],
    queryFn: () => api.getTranscript(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const featuresQuery = useQuery({
    queryKey: ['analysis-audio-features', id],
    queryFn: () => api.getAudioFeatures(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const nouchiQuery = useQuery({
    queryKey: ['analysis-nouchi', id],
    queryFn: () => api.getNouchi(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const flowQuery = useQuery({
    queryKey: ['analysis-flow', id],
    queryFn: () => api.getFlow(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const structureQuery = useQuery({
    queryKey: ['analysis-structure', id],
    queryFn: () => api.getStructure(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const insightQuery = useQuery({
    queryKey: ['analysis-insight', id],
    queryFn: () => api.getInsight(id),
    enabled: isAuthed && statusQuery.data?.status === 'COMPLETED',
  });

  const seekTo = useCallback((seconds: number) => {
    playerRef.current?.seekTo(seconds);
    playerRef.current?.play();
    setCurrentTime(seconds);
  }, []);

  const status = statusQuery.data;
  const features = featuresQuery.data ?? detailQuery.data?.audioFeature;
  const energyPoints: EnergyPoint[] = Array.isArray(features?.energyTimeline)
    ? features.energyTimeline
    : [];

  const title =
    detailQuery.data?.track.title ??
    publicQuery.data?.track.title ??
    'Analyse';
  const artistName =
    detailQuery.data?.track.artist.name ?? publicQuery.data?.track.artist.name;
  const backTo = isAuthed ? '/app/catalogue' : '/catalogue';

  if (!isAuthed) {
    const preview = publicQuery.data;
    const teaser = preview?.teaser;

    return (
      <section className="mx-auto max-w-5xl space-y-6 px-4 pb-16 pt-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-ember)]">
              Catalogue public
            </p>
            <h1 className="mt-2 font-display text-5xl tracking-wide">{title}</h1>
            <p className="mt-2 text-[color:var(--color-fog)]">
              {artistName ? `${artistName} · ` : null}
              Aperçu libre — paroles et lecture réservées aux comptes connectés
            </p>
          </div>
          <Link to={backTo}>
            <Button variant="ghost">Retour au catalogue</Button>
          </Link>
        </div>

        {publicQuery.isLoading ? (
          <p className="text-[color:var(--color-fog)]">Chargement…</p>
        ) : null}
        {publicQuery.error ? (
          <p className="text-[color:var(--color-ember)]">
            {publicQuery.error instanceof Error
              ? publicQuery.error.message
              : 'Analyse introuvable'}
          </p>
        ) : null}

        {preview ? (
          <>
            {teaser ? (
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6 md:grid-cols-4">
                <div>
                  <p className="text-xs text-[color:var(--color-fog)]">BPM</p>
                  <p className="text-2xl font-semibold text-white">
                    {formatBpm(teaser.bpm)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[color:var(--color-fog)]">Énergie</p>
                  <p className="text-2xl font-semibold text-white">
                    {teaser.meanEnergy != null
                      ? `${Math.round(teaser.meanEnergy * 100)}%`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[color:var(--color-fog)]">Tonalité</p>
                  <p className="text-2xl font-semibold text-white">
                    {teaser.keyApproximate ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[color:var(--color-fog)]">Durée</p>
                  <p className="text-2xl font-semibold text-white">
                    {teaser.durationSeconds != null
                      ? formatTime(teaser.durationSeconds)
                      : '—'}
                  </p>
                </div>
              </div>
            ) : null}

            <LoginRequired
              title="Lecture synchronisée"
              description={preview.loginRequiredMessage}
            />
            <LoginRequired title="Paroles synchronisées" />
            <LoginRequired title="Paroles complètes" />
            <LoginRequired title="Analyses détaillées (Nouchi, flow, insight…)" />
          </>
        ) : null}
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl tracking-wide">{title}</h1>
          <p className="mt-2 text-[color:var(--color-fog)]">
            {artistName ? `${artistName} · ` : null}
            Insight ancré, paroles, Ask AI, structure, Nouchi, flow
          </p>
        </div>
        <Link to={backTo}>
          <Button variant="ghost">Retour au catalogue</Button>
        </Link>
      </div>

      {statusQuery.isLoading ? (
        <p className="text-[color:var(--color-fog)]">Chargement du statut…</p>
      ) : null}

      {statusQuery.error ? (
        <p className="text-[color:var(--color-ember)]">
          {statusQuery.error instanceof Error
            ? statusQuery.error.message
            : 'Impossible de charger le statut'}
        </p>
      ) : null}

      <AnalysisProgress
        status={status?.status}
        progress={status?.progress}
        currentStep={status?.currentStep}
        errorMessage={status?.errorMessage}
      />

      {status?.status === 'COMPLETED' ? (
        <>
          <AudioPlayer
            analysisId={id}
            peakStart={features?.peakStart}
            peakEnd={features?.peakEnd}
            onTimeUpdate={setCurrentTime}
            playerRef={playerRef}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-5 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
              <h2 className="font-display text-3xl tracking-wide">
                Vue d’ensemble
              </h2>
              {featuresQuery.isLoading ? (
                <p className="text-[color:var(--color-fog)]">
                  Chargement des caractéristiques audio…
                </p>
              ) : null}
              {featuresQuery.error ? (
                <p className="text-[color:var(--color-ember)]">
                  {featuresQuery.error instanceof Error
                    ? featuresQuery.error.message
                    : 'Caractéristiques indisponibles'}
                </p>
              ) : null}
              {features ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">BPM</p>
                      <p className="text-2xl font-semibold text-white">
                        {formatBpm(features.bpm)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">
                        Énergie
                      </p>
                      <p className="text-2xl font-semibold text-white">
                        {features.engagementKpis
                          ? `${Math.round(features.engagementKpis.energy * 100)}%`
                          : features.meanEnergy != null
                            ? `${Math.round(features.meanEnergy * 100)}%`
                            : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">
                        Tonalité
                      </p>
                      <p className="text-2xl font-semibold text-white">
                        {features.keyApproximate ?? '—'}
                        {features.mode ? (
                          <span className="ml-1 text-sm font-normal text-[color:var(--color-fog)]">
                            {features.mode}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">Peak</p>
                      <p className="text-lg font-semibold text-white">
                        {features.peakStart != null && features.peakEnd != null
                          ? `${formatTime(features.peakStart)}–${formatTime(features.peakEnd)}`
                          : '—'}
                      </p>
                    </div>
                  </div>

                  <EngagementKpisPanel kpis={features.engagementKpis} />

                  <div className="space-y-2">
                    <p className="text-sm text-[color:var(--color-fog)]">
                      Courbe d’énergie
                    </p>
                    <EnergyTimeline
                      points={energyPoints}
                      currentTime={currentTime}
                      peakStart={features.peakStart}
                      peakEnd={features.peakEnd}
                      onSeek={seekTo}
                    />
                  </div>
                </>
              ) : null}
            </div>

            {transcriptQuery.isLoading ? (
              <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
                <p className="text-[color:var(--color-fog)]">
                  Chargement de la transcription…
                </p>
              </div>
            ) : transcriptQuery.error ? (
              <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
                <p className="text-[color:var(--color-ember)]">
                  {transcriptQuery.error instanceof Error
                    ? transcriptQuery.error.message
                    : 'Transcription indisponible'}
                </p>
              </div>
            ) : (
              <TranscriptPanel
                segments={transcriptQuery.data?.segments ?? []}
                language={transcriptQuery.data?.language}
                model={transcriptQuery.data?.model}
                currentTime={currentTime}
                onSeek={seekTo}
                nouchiHits={nouchiQuery.data?.detections ?? []}
              />
            )}
          </div>

          <LyricsPanel
            fullText={transcriptQuery.data?.fullText}
            language={transcriptQuery.data?.language}
            model={transcriptQuery.data?.model}
            loading={transcriptQuery.isLoading}
            error={
              transcriptQuery.error instanceof Error
                ? transcriptQuery.error.message
                : transcriptQuery.error
                  ? 'Paroles indisponibles'
                  : null
            }
          />

          <CorrectionPanel
            analysisId={id}
            fullText={transcriptQuery.data?.fullText}
            enabled={status.status === 'COMPLETED'}
          />

          <InsightPanel
            insight={insightQuery.data}
            loading={insightQuery.isLoading}
            error={
              insightQuery.error instanceof Error
                ? insightQuery.error.message
                : insightQuery.error
                  ? 'Insight indisponible'
                  : null
            }
          />

          <AskPanel analysisId={id} enabled={status.status === 'COMPLETED'} />

          <div className="grid gap-6 lg:grid-cols-2">
            <NouchiPanel
              summary={nouchiQuery.data}
              loading={nouchiQuery.isLoading}
              error={
                nouchiQuery.error instanceof Error
                  ? nouchiQuery.error.message
                  : nouchiQuery.error
                    ? 'Nouchi indisponible'
                    : null
              }
              onSeek={seekTo}
            />
            <FlowPanel
              flow={flowQuery.data}
              loading={flowQuery.isLoading}
              error={
                flowQuery.error instanceof Error
                  ? flowQuery.error.message
                  : flowQuery.error
                    ? 'Flow indisponible'
                    : null
              }
              currentTime={currentTime}
              onSeek={seekTo}
            />
            <StructurePanel
              structure={structureQuery.data}
              loading={structureQuery.isLoading}
              error={
                structureQuery.error instanceof Error
                  ? structureQuery.error.message
                  : structureQuery.error
                    ? 'Structure indisponible'
                    : null
              }
              currentTime={currentTime}
              onSeek={seekTo}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
