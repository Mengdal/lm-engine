'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Pause, Play, Plus, RefreshCw, Search, Trash2, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout';
import { ConfirmDialog } from '@/components/common';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  fetchFlowRuntime,
  type FlowRuntimeSnapshot,
} from '@/components/flow-studio/panels/runtime-panel';

interface FlowListRecord {
  id: string;
  name: string;
  description: string | null;
  targetNodeId: string | null;
  updatedAt: string;
}

function formatUpdated(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export default function FlowsPage() {
  const t = useT();
  const router = useRouter();
  const [flows, setFlows] = React.useState<FlowListRecord[]>([]);
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createName, setCreateName] = React.useState('');
  const [createError, setCreateError] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<FlowListRecord | null>(null);
  // Per-flow live runtime snapshot for the row pause/resume control. A null
  // entry means the status read failed; a missing entry means it is still
  // loading. Runtime reads are independent of the flow list itself.
  const [runtimeById, setRuntimeById] = React.useState<
    Record<string, FlowRuntimeSnapshot | null>
  >({});
  const [runtimeBusyId, setRuntimeBusyId] = React.useState<string | null>(null);
  const runtimeRequestRef = React.useRef(0);

  const loadRuntime = React.useCallback(async (ids: string[]) => {
    const requestId = ++runtimeRequestRef.current;
    const results = await Promise.allSettled(ids.map((id) => fetchFlowRuntime(id)));
    if (requestId !== runtimeRequestRef.current) return;
    setRuntimeById((previous) => {
      const next: Record<string, FlowRuntimeSnapshot | null> = { ...previous };
      results.forEach((result, index) => {
        next[ids[index]] = result.status === 'fulfilled' ? result.value : null;
      });
      return next;
    });
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/flows', { cache: 'no-store' });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const message =
          payload && typeof payload === 'object' && 'error' in payload
            ? String((payload as { error: { message?: string } }).error?.message ?? 'Failed to load flows')
            : 'Failed to load flows';
        throw new Error(message);
      }
      const payload = (await response.json()) as { flows: FlowListRecord[] };
      const nextFlows = Array.isArray(payload.flows) ? payload.flows : [];
      setFlows(nextFlows);
      void loadRuntime(nextFlows.map((flow) => flow.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load flows');
    } finally {
      setLoading(false);
    }
  }, [loadRuntime]);

  React.useEffect(() => {
    void load();
  }, [load]);

  // Pause or resume one deployed rule from the list. On success only that
  // flow's runtime snapshot is re-read; the row control reflects the new
  // state without reloading the whole list.
  const runRuntimeAction = React.useCallback(
    async (flow: FlowListRecord, action: 'start' | 'stop') => {
      if (runtimeBusyId !== null) return;
      setRuntimeBusyId(flow.id);
      try {
        const response = await fetch(
          `/api/flows/${encodeURIComponent(flow.id)}/runtime`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action }),
          },
        );
        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          const message =
            payload && typeof payload === 'object' && 'error' in payload
              ? String(
                  (payload as { error: { message?: string } }).error?.message ??
                    (action === 'stop'
                      ? t('flow.pauseRequestFailed')
                      : t('flow.resumeRequestFailed')),
                )
              : action === 'stop'
                ? t('flow.pauseRequestFailed')
                : t('flow.resumeRequestFailed');
          toast.error(message);
          return;
        }
        toast.success(
          t(action === 'stop' ? 'flow.flowPausedToast' : 'flow.flowResumedToast'),
        );
        const snapshot = await fetchFlowRuntime(flow.id).catch(() => null);
        setRuntimeById((previous) => ({ ...previous, [flow.id]: snapshot }));
      } catch (reason) {
        toast.error(
          reason instanceof Error
            ? reason.message
            : action === 'stop'
              ? t('flow.pauseRequestFailed')
              : t('flow.resumeRequestFailed'),
        );
      } finally {
        setRuntimeBusyId(null);
      }
    },
    [runtimeBusyId, t],
  );

  const create = async () => {
    const name = createName.trim();
    if (name.length === 0) {
      setCreateError('Flow name is required');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const response = await fetch('/api/flows', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const message =
          payload && typeof payload === 'object' && 'error' in payload
            ? String((payload as { error: { message?: string } }).error?.message ?? 'Failed to create flow')
            : 'Failed to create flow';
        throw new Error(message);
      }
      const payload = (await response.json()) as { flow: FlowListRecord };
      toast.success(`Created flow ${payload.flow.name}`);
      setCreateOpen(false);
      setCreateName('');
      router.push(`/flows/${encodeURIComponent(payload.flow.id)}`);
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : 'Failed to create flow');
    } finally {
      setCreating(false);
    }
  };

  const removeFlow = async () => {
    if (!deleteTarget) return;
    const response = await fetch(`/api/flows/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      const message =
        payload && typeof payload === 'object' && 'error' in payload
          ? String((payload as { error: { message?: string } }).error?.message ?? 'Failed to delete flow')
          : 'Failed to delete flow';
      toast.error(message);
      throw new Error(message);
    }
    toast.success(`Deleted flow ${deleteTarget.name}`);
    setFlows((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    setRuntimeById((previous) => {
      const next = { ...previous };
      delete next[deleteTarget.id];
      return next;
    });
    setDeleteTarget(null);
  };

  const visible = flows.filter((flow) =>
    `${flow.name} ${flow.targetNodeId ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AppLayout title={t('nav.flows')}>
      <div className="mx-auto max-w-7xl flex flex-col gap-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{t('flow.flowsTitle')}</h2>
            <p className="mt-1 text-muted-foreground">{t('flow.flowsHint')}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />{t('flow.refresh')}</Button>
            <Button onClick={() => { setCreateName(''); setCreateError(''); setCreateOpen(true); }}>
              <Plus className="mr-2 size-4" aria-hidden="true" />{t('flow.newFlow')}</Button>
          </div>
        </div>
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('flow.searchFlows')}
            aria-label={t('flow.searchFlows')}
            className="pl-9"
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {loading ? (
          <Card>
            <CardContent className="divide-y p-0">
              {[1, 2, 3].map((n) => (
                <div key={n} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="size-5 rounded shrink-0" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : !visible.length ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center py-14 text-center">
              <Workflow className="mb-4 size-10 text-muted-foreground" aria-hidden="true" />
              <h3 className="font-semibold">{search ? t('flow.noMatchingFlows') : t('flow.noFlowsYet')}</h3>
              {!search && (
                <Button className="mt-5" onClick={() => { setCreateName(''); setCreateError(''); setCreateOpen(true); }}>{t('flow.createFirstFlow')}</Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="divide-y p-0">
              {visible.map((flow) => {
                const runtime = runtimeById[flow.id];
                const deployedState = runtime?.deployed ? runtime.actualState : null;
                const showPause = deployedState === 'running';
                const showResume = deployedState === 'stopped';
                return (
                  <div key={flow.id} className="flex items-center gap-3 px-6 py-4">
                    <Workflow className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <Link href={`/flows/${encodeURIComponent(flow.id)}`} className="min-w-0 flex-1">
                      <span className="block truncate font-medium hover:text-primary" title={flow.name}>{flow.name}</span>
                      <span className="block truncate text-xs text-muted-foreground" title={`Target: ${flow.targetNodeId ?? '—'} · Updated: ${formatUpdated(flow.updatedAt)}`}>
                        Target: {flow.targetNodeId ?? '—'} · Updated: {formatUpdated(flow.updatedAt)}
                      </span>
                    </Link>
                    {runtime ? (
                      <span
                        data-testid={`flow-runtime-badge-${flow.id}`}
                        data-runtime-state={deployedState ?? 'not-deployed'}
                        className={cn(
                          'shrink-0 text-xs font-medium',
                          deployedState === 'running' && 'text-green-700',
                          deployedState === 'stopped' && 'text-amber-700',
                          deployedState === 'error' && 'text-destructive',
                          (deployedState === null || deployedState === 'unknown') &&
                            'text-muted-foreground',
                        )}
                      >
                        {deployedState === 'running'
                          ? t('flow.runtimeBadgeRunning')
                          : deployedState === 'stopped'
                            ? t('flow.runtimeBadgeStopped')
                            : deployedState === 'error'
                              ? t('flow.runtimeBadgeError')
                              : deployedState === 'unknown'
                                ? t('flow.runtimeBadgeUnknown')
                                : t('flow.runtimeBadgeNotDeployed')}
                      </span>
                    ) : null}
                    {showPause || showResume ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="shrink-0"
                        aria-label={`${showPause ? t('flow.pauseFlow') : t('flow.resumeFlow')} ${flow.name}`}
                        title={`${showPause ? t('flow.pauseFlow') : t('flow.resumeFlow')} ${flow.name}`}
                        data-testid={`flow-runtime-control-${flow.id}`}
                        data-runtime-action={showPause ? 'pause' : 'resume'}
                        disabled={runtimeBusyId !== null}
                        onClick={() => void runRuntimeAction(flow, showPause ? 'stop' : 'start')}
                      >
                        {runtimeBusyId === flow.id ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : showPause ? (
                          <Pause className="size-4" aria-hidden="true" />
                        ) : (
                          <Play className="size-4" aria-hidden="true" />
                        )}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Delete flow ${flow.name}`}
                      onClick={() => setDeleteTarget(flow)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!open) {
            setCreateOpen(false);
            setCreateError('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('flow.newFlow')}</DialogTitle>
            <DialogDescription>{t('flow.createFlowHint')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-2">
            <Label htmlFor="new-flow-name">{t('flow.flowName')}</Label>
            <Input
              id="new-flow-name"
              value={createName}
              onChange={(event) => {
                setCreateName(event.target.value);
                setCreateError('');
              }}
              autoFocus
            />
            {createError && (
              <Alert variant="destructive">
                <AlertDescription>{createError}</AlertDescription>
              </Alert>
            )}
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating} className="touch-manipulation">{t('common.cancel')}</Button>
            <Button onClick={() => void create()} disabled={creating || !createName.trim()} className="touch-manipulation">
              {creating && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
              {creating ? 'Creating…' : 'Create flow'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete flow"
        description={`Delete flow "${deleteTarget?.name ?? ''}"? Any deployed rule on the target node will be undeployed first.`}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={removeFlow}
      />
    </AppLayout>
  );
}
