'use client';

import * as React from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import {
  extractLiveOutputRecords,
  type LiveOutputRecord,
} from '@/lib/flows/runtime/live-output';

export interface LiveOutputDialogProps {
  open: boolean;
  onClose: () => void;
  /** Registered eKuiper node id for the flow's latest deployment. */
  targetNodeId: string | null;
  /** Deterministic rule id of the flow's latest deployment. */
  ruleId: string | null;
  /** Compiled runtime id of the selected log-sink node. */
  runtimeNodeId: string | null;
  nodeName: string;
}

type Phase = 'starting' | 'running' | 'error' | 'unavailable' | 'stopped';

const MAX_RECORDS = 50;
const MAX_PAYLOAD_CHARS = 4000;
const MAX_PREVIEW_CHARS = 220;
const POLL_INTERVAL_MS = 1500;

// The list keeps its height and scroll position stable while new records
// arrive. useLayoutEffect must not run during SSR; fall back on the server.
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

function engineBase(targetNodeId: string): string {
  return `/api/nodes/${encodeURIComponent(targetNodeId)}/engine`;
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const nested = (payload as Record<string, unknown>).error;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      const message = (nested as Record<string, unknown>).message;
      if (typeof message === 'string' && message.length > 0) return message;
    }
  }
  return fallback;
}

function stringifyRecord(data: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(data) ?? String(data);
  } catch {
    text = String(data);
  }
  return text;
}

function formatRecord(data: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(data, null, 2) ?? String(data);
  } catch {
    text = String(data);
  }
  return text.length > MAX_PAYLOAD_CHARS
    ? `${text.slice(0, MAX_PAYLOAD_CHARS)}\n…`
    : text;
}

/** Collapse one record to a single scannable line for the list summary. */
function formatRecordPreview(data: unknown): string {
  const text = stringifyRecord(data);
  return text.length > MAX_PREVIEW_CHARS
    ? `${text.slice(0, MAX_PREVIEW_CHARS)}…`
    : text;
}

/**
 * Trace-backed live output viewer for a deployed log-sink node.
 *
 * eKuiper's log sink writes to the engine process log, which the REST API
 * does not expose. The rule tracer does expose per-node records, so this
 * dialog enables tracing on the deployed rule (a one-time rule restart when
 * `trace` was off), polls recent trace trees, and shows the records that
 * reached the selected sink runtime id. Closing stops sampling.
 */
export function LiveOutputDialog({
  open,
  onClose,
  targetNodeId,
  ruleId,
  runtimeNodeId,
  nodeName,
}: LiveOutputDialogProps) {
  const t = useT();
  const [phase, setPhase] = React.useState<Phase>('starting');
  const [records, setRecords] = React.useState<LiveOutputRecord[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [restarted, setRestarted] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const listRef = React.useRef<HTMLUListElement | null>(null);
  // Scroll geometry captured after the previous render. New records are
  // prepended, so without compensation the content under the pointer jumps
  // down by one row on every poll while the user reads older output.
  const listLayoutRef = React.useRef({ scrollTop: 0, scrollHeight: 0 });
  // New trace records are buffered while the user is actively scrolling so
  // the list DOM does not change mid-gesture (which showed up as flicker).
  const pendingRecordsRef = React.useRef<LiveOutputRecord[]>([]);
  const scrollingRef = React.useRef(false);
  const scrollEndTimerRef = React.useRef<number | null>(null);
  // React Strict Mode mounts effects twice in development. Each run takes a
  // session lease; a stale run must not start tracing after the newer run did.
  const sessionRef = React.useRef(0);

  useIsomorphicLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const previous = listLayoutRef.current;
    if (previous.scrollTop > 8) {
      // Keep the row the user is reading in place when rows are prepended.
      list.scrollTop =
        previous.scrollTop + (list.scrollHeight - previous.scrollHeight);
    } else {
      list.scrollTop = 0;
    }
    listLayoutRef.current = {
      scrollTop: list.scrollTop,
      scrollHeight: list.scrollHeight,
    };
  }, [records]);

  // Capture the user's live scroll position before the next prepend, so the
  // layout effect above can compensate against what they are actually
  // reading (not the position from the last record update). New records are
  // held back until the gesture ends, so a scroll frame never races a list
  // update.
  const handleListScroll = React.useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    listLayoutRef.current = {
      scrollTop: list.scrollTop,
      scrollHeight: list.scrollHeight,
    };
    scrollingRef.current = true;
    if (scrollEndTimerRef.current !== null) {
      window.clearTimeout(scrollEndTimerRef.current);
    }
    scrollEndTimerRef.current = window.setTimeout(() => {
      scrollEndTimerRef.current = null;
      scrollingRef.current = false;
      const pending = pendingRecordsRef.current;
      if (pending.length === 0) return;
      pendingRecordsRef.current = [];
      setRecords((previous) => [...pending, ...previous].slice(0, MAX_RECORDS));
    }, 300);
  }, []);

  React.useEffect(
    () => () => {
      if (scrollEndTimerRef.current !== null) {
        window.clearTimeout(scrollEndTimerRef.current);
      }
    },
    [],
  );

  React.useEffect(() => {
    if (!open) return;
    if (targetNodeId === null || ruleId === null || runtimeNodeId === null) {
      setPhase('unavailable');
      return;
    }

    const session = ++sessionRef.current;
    let cancelled = false;
    let timer: number | null = null;
    let polling = false;
    const isCurrent = () => !cancelled && sessionRef.current === session;
    const seen = new Set<string>();
    const base = engineBase(targetNodeId);
    const ruleUrl = `${base}/rules/${encodeURIComponent(ruleId)}`;
    const listUrl = `${base}/trace/rule/${encodeURIComponent(ruleId)}?limit=20`;

    setPhase('starting');
    setRecords([]);
    setError(null);
    setRestarted(false);
    pendingRecordsRef.current = [];
    scrollingRef.current = false;
    if (scrollEndTimerRef.current !== null) {
      window.clearTimeout(scrollEndTimerRef.current);
      scrollEndTimerRef.current = null;
    }

    const stopTrace = () => {
      void fetch(`${ruleUrl}/trace/stop`, { method: 'POST' }).catch(() => {});
    };

    const poll = async () => {
      if (!isCurrent() || polling) return;
      polling = true;
      try {
        const listResponse = await fetch(listUrl, { cache: 'no-store' });
        if (!isCurrent() || !listResponse.ok) return;
        const ids: unknown = await listResponse.json().catch(() => null);
        if (!Array.isArray(ids)) return;
        const fresh = ids
          .filter((id): id is string => typeof id === 'string' && !seen.has(id))
          .slice(0, 8);
        const collected: LiveOutputRecord[] = [];
        for (const traceId of fresh) {
          const traceResponse = await fetch(
            `${base}/trace/${encodeURIComponent(traceId)}`,
            { cache: 'no-store' },
          );
          if (!traceResponse.ok) continue;
          seen.add(traceId);
          const tree: unknown = await traceResponse.json().catch(() => null);
          collected.push(...extractLiveOutputRecords(tree, runtimeNodeId));
        }
        if (!isCurrent() || collected.length === 0) return;
        const incoming = collected.reverse();
        if (scrollingRef.current) {
          pendingRecordsRef.current = [
            ...incoming,
            ...pendingRecordsRef.current,
          ].slice(0, MAX_RECORDS);
          return;
        }
        setRecords((previous) =>
          [...incoming, ...previous].slice(0, MAX_RECORDS),
        );
      } finally {
        polling = false;
      }
    };

    const start = async () => {
      try {
        const statusResponse = await fetch(`${ruleUrl}/status`, {
          cache: 'no-store',
        });
        if (!isCurrent()) return;
        if (statusResponse.ok) {
          const statusPayload: unknown = await statusResponse
            .json()
            .catch(() => null);
          const status =
            statusPayload &&
            typeof statusPayload === 'object' &&
            !Array.isArray(statusPayload)
              ? (statusPayload as Record<string, unknown>).status
              : null;
          if (typeof status === 'string' && status.startsWith('stopped')) {
            setPhase('stopped');
            return;
          }
        }
        const ruleResponse = await fetch(ruleUrl, { cache: 'no-store' });
        if (!isCurrent()) return;
        if (!ruleResponse.ok) {
          throw new Error(
            await readErrorMessage(ruleResponse, t('flow.liveOutputFailed')),
          );
        }
        const rule: unknown = await ruleResponse.json().catch(() => null);
        if (
          !rule ||
          typeof rule !== 'object' ||
          Array.isArray(rule) ||
          typeof (rule as Record<string, unknown>).graph !== 'object'
        ) {
          throw new Error(t('flow.liveOutputFailed'));
        }
        const ruleRecord = rule as Record<string, unknown>;
        if (!isCurrent()) return;
        if (ruleRecord.trace !== true) {
          setRestarted(true);
          const putResponse = await fetch(ruleUrl, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              id: ruleId,
              graph: ruleRecord.graph,
              ...(ruleRecord.options === undefined
                ? {}
                : { options: ruleRecord.options }),
              trace: true,
            }),
          });
          if (!putResponse.ok) {
            throw new Error(
              await readErrorMessage(putResponse, t('flow.liveOutputFailed')),
            );
          }
          if (!isCurrent()) return;
        }
        const startResponse = await fetch(`${ruleUrl}/trace/start`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ strategy: 'always' }),
        });
        if (!startResponse.ok) {
          throw new Error(
            await readErrorMessage(startResponse, t('flow.liveOutputFailed')),
          );
        }
        if (!isCurrent()) return;
        setPhase('running');
        void poll();
        timer = window.setInterval(() => {
          void poll();
        }, POLL_INTERVAL_MS);
      } catch (reason) {
        if (cancelled) return;
        setPhase('error');
        setError(
          reason instanceof Error && reason.message.length > 0
            ? reason.message
            : t('flow.liveOutputFailed'),
        );
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (sessionRef.current === session) {
        sessionRef.current += 1;
        stopTrace();
      }
      if (timer !== null) window.clearInterval(timer);
    };
  }, [open, targetNodeId, ruleId, runtimeNodeId, attempt, t]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        className="max-w-3xl bg-background backdrop-blur-none"
        data-testid="flow-live-output-dialog"
        overlayClassName="backdrop-blur-none"
      >
        <DialogHeader>
          <DialogTitle>
            {t('flow.liveOutputTitle', { name: nodeName })}
          </DialogTitle>
          <DialogDescription>
            {restarted
              ? t('flow.liveOutputRestartNotice')
              : t('flow.liveOutputDescription')}
          </DialogDescription>
        </DialogHeader>

        {phase === 'starting' ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t('flow.liveOutputStarting')}
          </div>
        ) : null}

        {phase === 'unavailable' ? (
          <Alert>
            <AlertDescription>{t('flow.liveOutputDeployFirst')}</AlertDescription>
          </Alert>
        ) : null}

        {phase === 'stopped' ? (
          <Alert>
            <AlertDescription>{t('flow.liveOutputStopped')}</AlertDescription>
          </Alert>
        ) : null}

        {phase === 'error' ? (
          <div className="flex flex-col gap-3">
            <Alert variant="destructive">
              <AlertDescription>
                {error ?? t('flow.liveOutputFailed')}
              </AlertDescription>
            </Alert>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttempt((value) => value + 1)}
              >
                {t('flow.liveOutputRetry')}
              </Button>
            </div>
          </div>
        ) : null}

        {phase === 'running' ? (
          <div className="flex min-h-0 flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {records.length === 0
                  ? t('flow.liveOutputWaiting')
                  : t('flow.liveOutputRecords', { count: records.length })}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={records.length === 0}
                onClick={() => setRecords([])}
              >
                {t('flow.liveOutputClear')}
              </Button>
            </div>
            <ul
              ref={listRef}
              aria-live="polite"
              aria-relevant="additions"
              className="m-0 h-[55vh] max-h-[32rem] list-none divide-y divide-border/60 overflow-y-auto overscroll-contain rounded-lg border bg-background/60 p-0 [overflow-anchor:none] [scrollbar-gutter:stable]"
              data-testid="flow-live-output-list"
              onScroll={handleListScroll}
              onWheel={handleListScroll}
              role="log"
            >
              {records.length === 0 ? (
                <li className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  {t('flow.liveOutputWaiting')}
                </li>
              ) : null}
              {records.map((record) => (
                  <li
                    key={record.id}
                    data-testid="flow-live-output-record"
                    className="transition-colors hover:bg-muted/40"
                  >
                    <details className="group">
                      <summary className="grid cursor-pointer list-none grid-cols-[14px_68px_minmax(0,1fr)] items-start gap-2 px-3 py-2 outline-none focus-visible:bg-muted/50 [&::-webkit-details-marker]:hidden">
                        <ChevronRight
                          aria-hidden="true"
                          className="mt-0.5 size-3.5 text-muted-foreground transition-transform group-open:rotate-90"
                        />
                        <time className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {record.receivedAt
                            ? new Date(record.receivedAt).toLocaleTimeString([], {
                                hour12: false,
                              })
                            : '—'}
                        </time>
                        <span
                          className="min-w-0 truncate font-mono text-xs leading-5 text-foreground/80"
                          title={formatRecordPreview(record.data)}
                        >
                          {formatRecordPreview(record.data)}
                        </span>
                      </summary>
                      <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all border-t border-border/40 bg-muted/20 px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground/90">
                        {formatRecord(record.data)}
                      </pre>
                    </details>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('flow.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
