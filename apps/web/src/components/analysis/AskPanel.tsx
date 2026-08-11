import { FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { ChatMessage, ClaimKind } from '../../lib/types';
import { Button } from '../ui/Button';

interface AskPanelProps {
  analysisId: string;
  enabled: boolean;
}

function kindClass(kind: ClaimKind | null): string {
  switch (kind) {
    case 'FACT':
      return 'text-emerald-300';
    case 'INTERPRETATION':
      return 'text-[color:var(--color-ember)]';
    case 'UNCERTAIN':
      return 'text-amber-300';
    default:
      return 'text-[color:var(--color-fog)]';
  }
}

export function AskPanel({ analysisId, enabled }: AskPanelProps) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const chatQuery = useQuery({
    queryKey: ['analysis-chat', analysisId],
    queryFn: () => api.getChat(analysisId),
    enabled: enabled && Boolean(analysisId),
  });

  const askMutation = useMutation({
    mutationFn: (message: string) => api.askChat(analysisId, message),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['analysis-chat', analysisId],
      });
      setDraft('');
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => api.clearChat(analysisId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['analysis-chat', analysisId],
      });
    },
  });

  const messages: ChatMessage[] = chatQuery.data ?? [];

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    // Keep chat pinned to bottom without scrolling the page.
    list.scrollTop = list.scrollHeight;
  }, [messages.length, askMutation.isPending]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || askMutation.isPending) return;
    askMutation.mutate(message);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-wide">Ask AI</h2>
          <p className="mt-1 text-sm text-[color:var(--color-fog)]">
            Grounded Q&amp;A on this analysis only (template without LLM key)
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          disabled={clearMutation.isPending || messages.length === 0}
          onClick={() => clearMutation.mutate()}
        >
          Clear
        </Button>
      </div>

      <div
        ref={listRef}
        className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3"
      >        {chatQuery.isLoading ? (
          <p className="text-sm text-[color:var(--color-fog)]">Loading chat…</p>
        ) : null}
        {chatQuery.error ? (
          <p className="text-sm text-[color:var(--color-ember)]">
            {chatQuery.error instanceof Error
              ? chatQuery.error.message
              : 'Chat unavailable'}
          </p>
        ) : null}
        {!chatQuery.isLoading && messages.length === 0 ? (
          <p className="text-sm text-[color:var(--color-fog)]">
            Try: “Quel est le BPM ?”, “Où est le peak ?”, “Nouchi ?”, “Flow ?”
          </p>
        ) : null}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`rounded-xl px-3 py-2 ${
              message.role === 'USER'
                ? 'ml-8 border border-[color:var(--color-bordeaux)]/40 bg-[color:var(--color-bordeaux)]/20'
                : 'mr-8 border border-[color:var(--color-line)] bg-black/30'
            }`}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wide text-[color:var(--color-fog)]">
                {message.role === 'USER' ? 'Vous' : 'Analyse Mon Son'}
              </span>
              {message.role === 'ASSISTANT' && message.claimKind ? (
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${kindClass(message.claimKind)}`}
                >
                  {message.claimKind}
                </span>
              ) : null}
            </div>
            <p className="whitespace-pre-wrap text-sm text-white">
              {message.content}
            </p>
            {message.role === 'ASSISTANT' && message.provider ? (
              <p className="mt-1 text-[10px] text-[color:var(--color-fog)]">
                {message.provider}
                {message.model ? ` · ${message.model}` : ''}
                {message.promptVersion ? ` · ${message.promptVersion}` : ''}
              </p>
            ) : null}
          </div>
        ))}
        {askMutation.isPending ? (
          <p className="text-sm text-[color:var(--color-fog)]">Thinking…</p>
        ) : null}
      </div>

      {askMutation.error ? (
        <p className="text-sm text-[color:var(--color-ember)]">
          {askMutation.error instanceof Error
            ? askMutation.error.message
            : 'Failed to send'}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={500}
          placeholder="Ask about BPM, peak, Nouchi, flow…"
          className="min-w-0 flex-1 rounded-full border border-[color:var(--color-line)] bg-black/30 px-4 py-2.5 text-sm text-white outline-none placeholder:text-[color:var(--color-fog)] focus:border-[color:var(--color-ember)]"
        />
        <Button type="submit" disabled={!draft.trim() || askMutation.isPending}>
          Ask
        </Button>
      </form>
    </div>
  );
}
