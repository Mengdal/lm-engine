'use client';

import * as React from 'react';
import {
  ArrowDown,
  Bug,
  CheckCircle2,
  CircleAlert,
  Braces,
  Copy,
  Database,
  FlaskConical,
  Loader2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ekuiperClient } from '@/lib/ekuiper/client';
import {
  MockPayloadError,
  firstStreamName,
  formatDebugOutput,
  parseMockPayload,
  parseSseBlock,
  type DebugOutputKind,
} from '@/lib/ekuiper/rule-debug';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const SAMPLE_MOCK = `{
  "deviceId": "57369006",
  "tenantId": "t1",
  "messageType": "PROPERTY_REPORT",
  "data": { "temperature": 31 }
}`;

/** Keep the console bounded; older rows scroll out of the DOM. */
const MAX_LINES = 300;
const VALIDATE_RULE_ID = '__rule_debug_probe';
const DEFAULT_TEST_PORT = 10081;
/** Wait this long for SSE headers before starting the rule anyway. */
const STREAM_HEADER_GRACE_MS = 500;
/** Fail the start if the SSE channel still has not opened after the rule starts. */
const STREAM_OPEN_TIMEOUT_MS = 10_000;

interface ValidationState {
  state: 'idle' | 'checking' | 'ok' | 'error';
  message?: string;
}

interface DebugLine {
  id: number;
  time: string;
  kind: DebugOutputKind;
  text: string;
}

function clock(date: Date): string {
  const pad = (value: number, size = 2) => String(value).padStart(size, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (reason) => { window.clearTimeout(timer); reject(reason); },
    );
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function mockValidityOf(text: string): 'empty' | 'ok' | 'invalid' {
  if (!text.trim()) return 'empty';
  try {
    parseMockPayload(text);
    return 'ok';
  } catch {
    return 'invalid';
  }
}

async function responseError(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const parsed = JSON.parse(text) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const nested = typeof parsed.error === 'object' ? parsed.error?.message : parsed.error;
    return nested || parsed.message || text || `HTTP ${response.status}`;
  } catch {
    return text || `HTTP ${response.status}`;
  }
}

export function RuleDebugPanel({ sql, sinkProps }: { sql: string; sinkProps?: Record<string, unknown> }) {
  const t = useT();

  const inheritedTemplate = typeof sinkProps?.dataTemplate === 'string' ? sinkProps.dataTemplate : '';
  // Mock data is off until the user turns it on in the mock dialog: debug
  // defaults to the live stream, like the platform's rule debugger.
  const [mockEnabled, setMockEnabled] = React.useState(false);
  const [mockText, setMockText] = React.useState(SAMPLE_MOCK);
  const [intervalMs, setIntervalMs] = React.useState(1000);
  const [loop, setLoop] = React.useState(true);
  const [template, setTemplate] = React.useState(inheritedTemplate);
  const [mockOpen, setMockOpen] = React.useState(false);
  const [draftMockEnabled, setDraftMockEnabled] = React.useState(false);
  const [draftMockText, setDraftMockText] = React.useState(SAMPLE_MOCK);
  const [draftIntervalMs, setDraftIntervalMs] = React.useState(1000);
  const [draftLoop, setDraftLoop] = React.useState(true);
  const [templateOpen, setTemplateOpen] = React.useState(false);
  const [draftTemplate, setDraftTemplate] = React.useState(inheritedTemplate);
  const [running, setRunning] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [lines, setLines] = React.useState<DebugLine[]>([]);
  const [count, setCount] = React.useState(0);
  const [lastAt, setLastAt] = React.useState('');
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [error, setError] = React.useState('');
  const [validation, setValidation] = React.useState<ValidationState>({ state: 'idle' });

  const testIdRef = React.useRef('');
  const abortRef = React.useRef<AbortController | null>(null);
  const startedAtRef = React.useRef(0);
  const lineIdRef = React.useRef(0);
  const disposedRef = React.useRef(false);
  const outputRef = React.useRef<HTMLDivElement>(null);

  const source = React.useMemo(() => firstStreamName(sql), [sql]);
  const canStart = Boolean(sql.trim() && source);

  // Sink props drive the trial rule's test sink: sendSingle keeps one row per
  // message and the optional data template mirrors what the real action does.
  const effectiveSinkProps = React.useMemo<Record<string, unknown>>(() => {
    const props: Record<string, unknown> = { sendSingle: true, ...(sinkProps ?? {}) };
    if (template.trim()) props.dataTemplate = template;
    else delete props.dataTemplate;
    return props;
  }, [sinkProps, template]);

  const draftValidity = React.useMemo(() => mockValidityOf(draftMockText), [draftMockText]);

  const mockErrorMessage = React.useCallback((reason: unknown): string => {
    if (reason instanceof MockPayloadError) {
      if (reason.code === 'empty') return t('rule.debugMockEmpty');
      if (reason.code === 'syntax') {
        return reason.line
          ? t('rule.debugMockSyntaxLine', { line: reason.line })
          : t('rule.debugMockSyntax');
      }
    }
    return t('rule.debugInvalidJson');
  }, [t]);

  React.useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setElapsed(Date.now() - startedAtRef.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  React.useEffect(() => {
    if (!autoScroll) return;
    const element = outputRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [autoScroll, lines]);

  const appendLine = React.useCallback((raw: string) => {
    const formatted = formatDebugOutput(raw);
    const now = new Date();
    const line: DebugLine = { id: lineIdRef.current, time: clock(now), ...formatted };
    lineIdRef.current += 1;
    setLastAt(line.time);
    setCount((current) => current + 1);
    setLines((previous) => {
      const next = previous.length >= MAX_LINES
        ? previous.slice(previous.length - MAX_LINES + 1).concat(line)
        : previous.concat(line);
      return next;
    });
  }, []);

  const stopRun = React.useCallback(async (silent = false) => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setElapsed(0);
    const id = testIdRef.current;
    testIdRef.current = '';
    if (!id) return;
    try {
      await ekuiperClient.deleteRuleTest(id);
    } catch (reason) {
      if (!silent) setError(reason instanceof Error ? reason.message : t('rule.debugFailed'));
    }
  }, [t]);

  const consume = React.useCallback(async (response: Response, controller: AbortController) => {
    if (!response.body) {
      setError(t('rule.debugStreamFailed'));
      return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const handleBlock = (block: string) => {
      const event = parseSseBlock(block);
      if (event) appendLine(event.data);
    };
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? '';
        for (const block of blocks) handleBlock(block);
      }
      if (buffer.trim()) handleBlock(buffer);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : t('rule.debugStreamFailed'));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setRunning(false);
        const id = testIdRef.current;
        testIdRef.current = '';
        if (id) void ekuiperClient.deleteRuleTest(id).catch(() => {});
      }
    }
  }, [appendLine, t]);

  const start = React.useCallback(async () => {
    setError('');
    const trimmed = sql.trim();
    if (!trimmed) {
      setError(t('rule.debugNoSql'));
      return;
    }
    const stream = firstStreamName(trimmed);
    if (!stream) {
      setError(t('rule.debugNoSource'));
      return;
    }
    let data: Array<Record<string, unknown>> = [];
    if (mockEnabled) {
      try {
        data = parseMockPayload(mockText);
      } catch (reason) {
        setError(mockErrorMessage(reason));
        return;
      }
    }

    setStarting(true);
    setValidation({ state: 'checking' });
    try {
      // Validate the SQL before creating a trial rule, the way the platform's
      // own debugger does: a bad query fails here instead of as a silent stream.
      const validated = await ekuiperClient.validateRule({
        id: VALIDATE_RULE_ID,
        sql: trimmed,
        actions: [{ log: {} }],
      });
      if (!validated.valid) {
        setValidation({
          state: 'error',
          message: validated.error || validated.message || t('rule.debugValidateFailed'),
        });
        return;
      }
      setValidation({ state: 'ok' });

      await stopRun(true);
      const id = `test_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const created = await ekuiperClient.createRuleTest({
        id,
        sql: trimmed,
        ...(mockEnabled
          ? { mockSource: { [stream]: { data, interval: Math.max(100, intervalMs), loop } } }
          : {}),
        sinkProps: effectiveSinkProps,
      });
      const testId = created.id || id;
      if (disposedRef.current) {
        void ekuiperClient.deleteRuleTest(testId).catch(() => {});
        return;
      }
      testIdRef.current = testId;

      // Open the SSE channel before starting the rule, so the first batch of
      // rows is not dropped. The request must be in flight, but we cannot block
      // startup until its headers arrive: through the Next route those headers
      // may not be flushed until the first row is produced, which only happens
      // after the rule starts. Wait briefly for a fast error, then start anyway.
      const controller = new AbortController();
      abortRef.current = controller;
      const port = created.port || DEFAULT_TEST_PORT;
      const responsePromise = fetch(
        `/api/ruletest/stream?id=${encodeURIComponent(testId)}&port=${port}`,
        {
          headers: { accept: 'text/event-stream' },
          signal: controller.signal,
          cache: 'no-store',
        },
      ).then(async (response) => {
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('text/event-stream')) {
          throw new Error(await responseError(response));
        }
        return response;
      });
      const settled: { response?: Response; error?: unknown } = {};
      void responsePromise.then(
        (value) => { settled.response = value; },
        (reason) => { settled.error = reason; },
      );
      await Promise.race([responsePromise.catch(() => undefined), delay(STREAM_HEADER_GRACE_MS)]);
      if (settled.error) throw settled.error;
      await ekuiperClient.startRuleTest(testId);
      const response = settled.response
        ?? await withTimeout(responsePromise, STREAM_OPEN_TIMEOUT_MS, t('rule.debugStreamTimeout'));

      setLines([]);
      setCount(0);
      setLastAt('');
      setAutoScroll(true);
      setElapsed(0);
      startedAtRef.current = Date.now();
      setRunning(true);
      void consume(response, controller);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('rule.debugFailed'));
      await stopRun(true);
    } finally {
      setStarting(false);
    }
  }, [effectiveSinkProps, intervalMs, loop, mockErrorMessage, mockEnabled, mockText, sql, stopRun, t, consume]);

  const copyOutput = React.useCallback(async () => {
    if (!lines.length) {
      toast.info(t('rule.debugCopyEmpty'));
      return;
    }
    try {
      await navigator.clipboard.writeText(lines.map((line) => line.text).join('\n'));
      toast.success(t('rule.debugCopied'));
    } catch {
      toast.error(t('rule.debugCopyFailed'));
    }
  }, [lines, t]);

  const openMockDialog = React.useCallback(() => {
    setDraftMockText(mockText);
    setDraftMockEnabled(mockEnabled);
    setDraftIntervalMs(intervalMs);
    setDraftLoop(loop);
    setMockOpen(true);
  }, [intervalMs, loop, mockEnabled, mockText]);

  const applyMockDialog = React.useCallback(() => {
    setMockText(draftMockText);
    setMockEnabled(draftMockEnabled);
    setIntervalMs(draftIntervalMs);
    setLoop(draftLoop);
    setMockOpen(false);
  }, [draftIntervalMs, draftLoop, draftMockEnabled, draftMockText]);

  const formatDraftMock = React.useCallback(() => {
    try {
      const parsed: unknown = JSON.parse(draftMockText);
      setDraftMockText(JSON.stringify(parsed, null, 2));
    } catch {
      toast.error(t('rule.debugMockSyntax'));
    }
  }, [draftMockText, t]);

  const openTemplateDialog = React.useCallback(() => {
    setDraftTemplate(template);
    setTemplateOpen(true);
  }, [template]);

  const applyTemplateDialog = React.useCallback(() => {
    setTemplate(draftTemplate);
    setTemplateOpen(false);
  }, [draftTemplate]);

  // The sheet unmounts this panel on close: release the trial rule even if the
  // user closes mid-start (the start path re-checks disposedRef after create).
  React.useEffect(() => () => {
    disposedRef.current = true;
    abortRef.current?.abort();
    const id = testIdRef.current;
    testIdRef.current = '';
    if (id) void ekuiperClient.deleteRuleTest(id).catch(() => {});
  }, []);

  const duration = formatDuration(elapsed);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-3 border-b border-border/60 px-6 pb-4 pt-6 pr-16">
        <div className="flex flex-col gap-1">
          <SheetTitle className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            <Bug className="size-5 text-primary" aria-hidden="true" />
            {t('rule.sectionDebug')}
            <Badge variant={running ? 'success' : 'secondary'} className="text-[10px]">
              {running ? t('rule.debugRunning') : t('rule.debugIdle')}
            </Badge>
          </SheetTitle>
          <SheetDescription>{t('rule.debugHint')}</SheetDescription>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {running && <span className="tabular-nums">{t('rule.debugElapsed', { time: duration })}</span>}
          <span>{t('rule.debugCount', { count })}</span>
          {lastAt && <span className="tabular-nums">{t('rule.debugLast', { time: lastAt })}</span>}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1 sm:inline-flex">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {t('rule.debugNotExecutingActions')}
            </span>
            {running ? (
              <Button size="sm" variant="destructive" onClick={() => void stopRun()} className="touch-manipulation">
                <Square className="mr-2 size-4" aria-hidden="true" />
                {t('rule.debugStop')}
              </Button>
            ) : (
              <Button size="sm" onClick={() => void start()} disabled={!canStart || starting} className="touch-manipulation">
                {starting
                  ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
                  : <Play className="mr-2 size-4" aria-hidden="true" />}
                {starting ? t('rule.debugStarting') : t('rule.debugStart')}
              </Button>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mx-6 mt-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0"
            aria-label={t('rule.debugDismiss')}
            onClick={() => setError('')}
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-6 lg:min-h-0 lg:overflow-hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openMockDialog}
            className={cn('touch-manipulation', !mockEnabled && 'text-muted-foreground')}
            title={mockEnabled ? t('rule.debugModeMockHint') : t('rule.debugModeRealHint')}
          >
            <span
              className={cn(
                'mr-2 size-1.5 rounded-full',
                mockEnabled ? 'bg-emerald-500' : 'bg-muted-foreground/50',
              )}
              aria-hidden="true"
            />
            <FlaskConical className="mr-1.5 size-3.5" aria-hidden="true" />
            {t('rule.debugMockSource')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={openTemplateDialog} className="touch-manipulation">
            <Braces className="mr-1.5 size-3.5" aria-hidden="true" />
            {t('rule.debugTemplate')}
            {template.trim() && template !== inheritedTemplate && (
              <span className="ml-1.5 size-1.5 rounded-full bg-primary" aria-hidden="true" />
            )}
          </Button>
          <span className={cn('ml-1 flex items-center gap-1.5 text-xs', source ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400')}>
            <Database className="size-3.5" aria-hidden="true" />
            {source
              ? t('rule.debugSource', { name: source })
              : t('rule.debugSourceUnknown')}
          </span>
        </div>

        {validation.state !== 'idle' && (
          <div
            role="status"
            className={cn(
              'flex items-start gap-2 rounded-lg border p-2.5 text-xs',
              validation.state === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : validation.state === 'error'
                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                  : 'border-border/60 bg-muted/40 text-muted-foreground',
            )}
          >
            {validation.state === 'checking'
              ? <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin" aria-hidden="true" />
              : validation.state === 'ok'
                ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                : <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
            <span className="min-w-0 break-words">
              {validation.message
                ?? (validation.state === 'checking' ? t('rule.debugValidateChecking') : t('rule.debugValidateOk'))}
            </span>
          </div>
        )}

        <div className="flex min-h-[320px] flex-1 flex-col lg:min-h-0">
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-muted/20">
            <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-background/60 px-3 py-2">
              <span className={cn('size-2 rounded-full', running ? 'bg-emerald-500' : 'bg-muted-foreground/40')} aria-hidden="true" />
              <span className="text-sm font-medium">{t('rule.debugOutput')}</span>
              <span className="text-xs text-muted-foreground">{t('rule.debugCount', { count })}</span>
              <div className="ml-auto flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={autoScroll ? t('rule.debugPauseScroll') : t('rule.debugResumeScroll')}
                  title={autoScroll ? t('rule.debugPauseScroll') : t('rule.debugResumeScroll')}
                  onClick={() => setAutoScroll((value) => !value)}
                  disabled={!lines.length}
                >
                  {autoScroll
                    ? <Pause className="size-4" aria-hidden="true" />
                    : <ArrowDown className="size-4" aria-hidden="true" />}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={t('rule.debugCopy')}
                  title={t('rule.debugCopy')}
                  onClick={() => void copyOutput()}
                  disabled={!lines.length}
                >
                  <Copy className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={t('rule.debugClear')}
                  title={t('rule.debugClear')}
                  onClick={() => {
                    setLines([]);
                    setCount(0);
                    setLastAt('');
                  }}
                  disabled={!lines.length}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div ref={outputRef} role="log" aria-relevant="additions" className="flex-1 overflow-y-auto">
              {lines.length === 0 ? (
                <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 px-6 text-center text-xs text-muted-foreground">
                  <Bug className="size-6 opacity-60" aria-hidden="true" />
                  <span>{t('rule.debugEmpty')}</span>
                </div>
              ) : (
                lines.map((line) => (
                  <div
                    key={line.id}
                    className={cn(
                      'flex gap-3 border-b border-border/40 px-3 py-1.5 font-mono text-xs',
                      line.kind === 'error' && 'bg-destructive/5',
                    )}
                  >
                    <span className="shrink-0 tabular-nums text-muted-foreground/70">{line.time}</span>
                    <pre className={cn(
                      'min-w-0 flex-1 whitespace-pre-wrap break-words font-mono',
                      line.kind === 'error' ? 'text-destructive' : 'text-foreground',
                    )}>
                      {line.text}
                    </pre>
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border/60 bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground">
              <span>{running ? t('rule.debugRunning') : t('rule.debugIdle')}</span>
              <span className="tabular-nums">{t('rule.debugCount', { count })}</span>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={mockOpen} onOpenChange={setMockOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('rule.debugMockSource')}</DialogTitle>
            <DialogDescription>{t('rule.debugMockHint')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="rule-debug-mock" className="text-xs font-medium">
                {t('rule.debugPayload')}
              </Label>
              <div className="flex items-center gap-1">
                {draftValidity !== 'empty' && (
                  <span className={cn(
                    'mr-1 inline-flex items-center gap-1 text-[11px]',
                    draftValidity === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-destructive',
                  )}>
                    {draftValidity === 'ok'
                      ? <CheckCircle2 className="size-3" aria-hidden="true" />
                      : <CircleAlert className="size-3" aria-hidden="true" />}
                    {draftValidity === 'ok' ? t('rule.debugJsonOk') : t('rule.debugJsonInvalid')}
                  </span>
                )}
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setDraftMockText(SAMPLE_MOCK)}>
                  {t('rule.debugInsertSample')}
                </Button>
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={formatDraftMock}>
                  {t('rule.debugFormat')}
                </Button>
              </div>
            </div>
            {!draftMockEnabled && (
              <p className="text-xs text-muted-foreground">{t('rule.debugMockDisabledNote')}</p>
            )}
            <Textarea
              id="rule-debug-mock"
              value={draftMockText}
              onChange={(event) => setDraftMockText(event.target.value)}
              disabled={!draftMockEnabled}
              spellCheck={false}
              rows={12}
              className="min-h-[220px] resize-y font-mono text-xs leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <Label htmlFor="rule-debug-interval" className="text-xs text-muted-foreground">
                  {t('rule.debugInterval')}
                </Label>
                <Input
                  id="rule-debug-interval"
                  type="number"
                  min={100}
                  max={10000}
                  step={100}
                  value={draftIntervalMs}
                  disabled={!draftMockEnabled}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    setDraftIntervalMs(Number.isFinite(next) ? Math.min(10000, Math.max(100, next)) : 1000);
                  }}
                  className="h-8 w-24 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={draftLoop} disabled={!draftMockEnabled} onCheckedChange={setDraftLoop} />
                {t('rule.debugLoop')}
              </label>
              <label className="ml-auto flex items-center gap-2 text-xs font-medium">
                <Switch checked={draftMockEnabled} onCheckedChange={setDraftMockEnabled} />
                {t('rule.debugEnableMock')}
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMockOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={applyMockDialog}>{t('common.confirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('rule.debugTemplate')}</DialogTitle>
            <DialogDescription>{t('rule.debugTemplateHint')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="rule-debug-template" className="text-xs font-medium">
                {t('rule.debugTemplate')}
              </Label>
              {inheritedTemplate && draftTemplate !== inheritedTemplate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setDraftTemplate(inheritedTemplate)}
                >
                  <RotateCcw className="mr-1 size-3" aria-hidden="true" />
                  {t('rule.debugTemplateReset')}
                </Button>
              )}
            </div>
            <Textarea
              id="rule-debug-template"
              value={draftTemplate}
              onChange={(event) => setDraftTemplate(event.target.value)}
              spellCheck={false}
              rows={10}
              placeholder="{{json .}}"
              className="min-h-[200px] resize-y font-mono text-xs"
            />
            {inheritedTemplate && draftTemplate === inheritedTemplate && (
              <p className="text-[11px] text-muted-foreground/80">{t('rule.debugTemplateInherit')}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTemplateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={applyTemplateDialog}>{t('common.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
