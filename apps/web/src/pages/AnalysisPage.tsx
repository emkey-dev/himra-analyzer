import { useCallback, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  AudioPlayer,
  type AudioPlayerHandle,
} from '../components/audio/AudioPlayer';
import { AskPanel } from '../components/analysis/AskPanel';
import { EnergyTimeline } from '../components/analysis/EnergyTimeline';
import { FlowPanel } from '../components/analysis/FlowPanel';
import { InsightPanel } from '../components/analysis/InsightPanel';
import { LyricsPanel } from '../components/analysis/LyricsPanel';
import { NouchiPanel } from '../components/analysis/NouchiPanel';
import { StructurePanel } from '../components/analysis/StructurePanel';
import { TranscriptPanel } from '../components/analysis/TranscriptPanel';
import { Button } from '../components/ui/Button';
import { api } from '../lib/api';
import { formatBpm, formatTime } from '../lib/format';
import type { EnergyPoint } from '../lib/types';

export function AnalysisPage() {
  const { id = '' } = useParams();
  const playerRef = useRef<AudioPlayerHandle>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const statusQuery = useQuery({
    queryKey: ['analysis-status', id],
    queryFn: () => api.getAnalysisStatus(id),
    enabled: Boolean(id),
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
    enabled: Boolean(id) && statusQuery.data?.status === 'COMPLETED',
  });

  const transcriptQuery = useQuery({
    queryKey: ['analysis-transcript', id],
    queryFn: () => api.getTranscript(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
  });

  const featuresQuery = useQuery({
    queryKey: ['analysis-audio-features', id],
    queryFn: () => api.getAudioFeatures(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
  });

  const nouchiQuery = useQuery({
    queryKey: ['analysis-nouchi', id],
    queryFn: () => api.getNouchi(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
  });

  const flowQuery = useQuery({
    queryKey: ['analysis-flow', id],
    queryFn: () => api.getFlow(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
  });

  const structureQuery = useQuery({
    queryKey: ['analysis-structure', id],
    queryFn: () => api.getStructure(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
  });

  const insightQuery = useQuery({
    queryKey: ['analysis-insight', id],
    queryFn: () => api.getInsight(id),
    enabled: statusQuery.data?.status === 'COMPLETED',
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

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl tracking-wide">
            {detailQuery.data?.track.title ?? 'Analysis'}
          </h1>
          <p className="mt-2 text-[color:var(--color-fog)]">
            {detailQuery.data?.track.artist.name
              ? `${detailQuery.data.track.artist.name} · `
              : null}
            Grounded insight, paroles complètes, Ask AI, structure, Nouchi, flow
          </p>
        </div>
        <Link to="/tracks">
          <Button variant="ghost">Back to tracks</Button>
        </Link>
      </div>

      <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6 space-y-4">
        {statusQuery.isLoading ? (
          <p className="text-[color:var(--color-fog)]">Loading status…</p>
        ) : null}

        {statusQuery.error ? (
          <p className="text-[color:var(--color-ember)]">
            {statusQuery.error instanceof Error
              ? statusQuery.error.message
              : 'Failed to load status'}
          </p>
        ) : null}

        {status ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-[color:var(--color-fog)]">Status</p>
                <p className="text-xl font-semibold text-white">{status.status}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-[color:var(--color-fog)]">Progress</p>
                <p className="text-xl font-semibold text-white">{status.progress}%</p>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-[color:var(--color-bordeaux-bright)] transition-all"
                style={{ width: `${status.progress}%` }}
              />
            </div>
            <p className="text-sm text-[color:var(--color-fog)]">
              Step: {status.currentStep ?? '—'}
            </p>
            {status.errorMessage ? (
              <p className="text-sm text-[color:var(--color-ember)]">
                {status.errorMessage}
              </p>
            ) : null}
          </>
        ) : null}
      </div>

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
              <h2 className="font-display text-3xl tracking-wide">Overview</h2>
              {featuresQuery.isLoading ? (
                <p className="text-[color:var(--color-fog)]">Loading audio features…</p>
              ) : null}
              {featuresQuery.error ? (
                <p className="text-[color:var(--color-ember)]">
                  {featuresQuery.error instanceof Error
                    ? featuresQuery.error.message
                    : 'Audio features unavailable'}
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
                      <p className="text-[10px] text-[color:var(--color-fog)]/70">
                        conf{' '}
                        {features.bpmConfidence != null
                          ? `${Math.round(features.bpmConfidence * 100)}%`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">Energy</p>
                      <p className="text-2xl font-semibold text-white">
                        {features.meanEnergy != null
                          ? `${Math.round(features.meanEnergy * 100)}%`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
                      <p className="text-xs text-[color:var(--color-fog)]">Key</p>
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
                      <p className="text-[10px] text-[color:var(--color-fog)]/70">
                        score{' '}
                        {features.peakScore != null
                          ? features.peakScore.toFixed(2)
                          : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm text-[color:var(--color-fog)]">
                      Energy timeline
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
                <p className="text-[color:var(--color-fog)]">Loading transcript…</p>
              </div>
            ) : transcriptQuery.error ? (
              <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
                <p className="text-[color:var(--color-ember)]">
                  {transcriptQuery.error instanceof Error
                    ? transcriptQuery.error.message
                    : 'Transcript unavailable'}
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

          <InsightPanel
            insight={insightQuery.data}
            loading={insightQuery.isLoading}
            error={
              insightQuery.error instanceof Error
                ? insightQuery.error.message
                : insightQuery.error
                  ? 'Insight unavailable'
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
                    ? 'Nouchi unavailable'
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
                    ? 'Flow unavailable'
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
                    ? 'Structure unavailable'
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
