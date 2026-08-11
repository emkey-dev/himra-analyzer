import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import WaveSurfer from 'wavesurfer.js';
import { Pause, Play, Volume2 } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { formatTime } from '../../lib/format';
import { Button } from '../ui/Button';

export interface AudioPlayerHandle {
  seekTo: (seconds: number) => void;
  play: () => void;
  getCurrentTime: () => number;
}

interface AudioPlayerProps {
  analysisId: string;
  peakStart?: number | null;
  peakEnd?: number | null;
  onTimeUpdate?: (time: number) => void;
  onReady?: (duration: number) => void;
  playerRef?: Ref<AudioPlayerHandle>;
}

export function AudioPlayer({
  analysisId,
  peakStart,
  peakEnd,
  onTimeUpdate,
  onReady,
  playerRef,
}: AudioPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onReadyRef = useRef(onReady);
  const token = useAuthStore((state) => state.tokens?.accessToken);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useImperativeHandle(
    playerRef,
    () => ({
      seekTo: (seconds: number) => {
        const ws = wavesurferRef.current;
        if (!ws) return;
        const total = ws.getDuration() || duration;
        ws.setTime(Math.max(0, Math.min(seconds, total || seconds)));
      },
      play: () => {
        void wavesurferRef.current?.play();
      },
      getCurrentTime: () => wavesurferRef.current?.getCurrentTime() ?? 0,
    }),
    [duration],
  );

  useEffect(() => {
    if (!containerRef.current || !token) return;

    let cancelled = false;
    const ws = WaveSurfer.create({
      container: containerRef.current,
      height: 96,
      waveColor: '#5c1822',
      progressColor: '#e4572e',
      cursorColor: '#f5f0ea',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
    });
    wavesurferRef.current = ws;

    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('timeupdate', (time: number) => {
      setCurrentTime(time);
      onTimeUpdateRef.current?.(time);
    });
    ws.on('ready', () => {
      const d = ws.getDuration();
      setDuration(d);
      setLoading(false);
      onReadyRef.current?.(d);
    });
    ws.on('error', (err) => {
      setError(err instanceof Error ? err.message : 'Audio failed to load');
      setLoading(false);
    });

    void (async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`/api/v1/analyses/${analysisId}/audio`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          throw new Error(`Audio request failed (${response.status})`);
        }
        const blob = await response.blob();
        if (cancelled) return;
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        const objectUrl = URL.createObjectURL(blob);
        objectUrlRef.current = objectUrl;
        await ws.load(objectUrl);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load audio');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      ws.destroy();
      wavesurferRef.current = null;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [analysisId, token]);

  const peakLeft =
    peakStart != null && duration > 0 ? (peakStart / duration) * 100 : null;
  const peakWidth =
    peakStart != null && peakEnd != null && duration > 0
      ? ((peakEnd - peakStart) / duration) * 100
      : null;

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-[color:var(--color-fog)]" />
          <p className="font-display text-2xl tracking-wide">Player</p>
        </div>
        <p className="text-sm text-[color:var(--color-fog)]">
          {formatTime(currentTime)} / {formatTime(duration)}
        </p>
      </div>

      <div className="relative">
        {peakLeft != null && peakWidth != null ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-10 rounded-sm bg-[color:var(--color-ember)]/20"
            style={{ left: `${peakLeft}%`, width: `${Math.max(peakWidth, 1)}%` }}
          />
        ) : null}
        <div ref={containerRef} className="relative z-0 w-full" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={loading || Boolean(error)}
          onClick={() => {
            void wavesurferRef.current?.playPause();
          }}
        >
          {isPlaying ? (
            <span className="inline-flex items-center gap-2">
              <Pause className="h-4 w-4" /> Pause
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <Play className="h-4 w-4" /> Play
            </span>
          )}
        </Button>

        {peakStart != null ? (
          <Button
            type="button"
            variant="ghost"
            disabled={loading || Boolean(error)}
            onClick={() => {
              const ws = wavesurferRef.current;
              if (!ws) return;
              ws.setTime(peakStart);
              void ws.play();
            }}
          >
            Listen to peak energy
          </Button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-sm text-[color:var(--color-fog)]">Loading waveform…</p>
      ) : null}
      {error ? (
        <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
      ) : null}
    </div>
  );
}
