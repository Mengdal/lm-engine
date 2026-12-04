import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Pause, Pencil, Play } from "lucide-react";

import { useT } from '@/lib/i18n';
export type FlowStudioSaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export type FlowDeploymentStatus = 'deployed' | 'undeployed' | 'never-deployed';

export type FlowRuntimeHeaderState = 'running' | 'stopped' | 'error' | 'unknown';

export interface FlowStudioHeaderProps {
  flowName: string;
  /** Return to the flow list. Rendered as a leading back control in the header. */
  onBack?: () => void;
  /** Called when the operator commits a new flow name (Enter or blur). */
  onRenameFlow?: (name: string) => Promise<void>;
  saveState: string;
  saveStatus?: FlowStudioSaveStatus;
  deployDisabled: boolean;
  onDeploy?: () => void;
  /** Pause the deployed rule. Runtime-only: the deployment is kept. */
  onPause?: () => void;
  /** Resume a paused deployed rule. */
  onResume?: () => void;
  /** True while a pause/resume request is in flight. */
  runtimeActionPending?: boolean;
  deploymentLabel?: string;
  deploymentStatus?: FlowDeploymentStatus;
  runtimeLabel?: string;
  runtimeState?: FlowRuntimeHeaderState;
  className?: string;
}

export function FlowStudioHeader({
  flowName,
  onBack,
  onRenameFlow,
  saveState,
  saveStatus,
  deployDisabled,
  onDeploy,
  onPause,
  onResume,
  runtimeActionPending = false,
  deploymentLabel,
  deploymentStatus,
  runtimeLabel,
  runtimeState,
  className,
}: FlowStudioHeaderProps) {
  const t = useT();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(flowName);
  const [saving, setSaving] = React.useState(false);
  const committingRef = React.useRef(false);
  const cancelledRef = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!editing) setDraft(flowName);
  }, [flowName, editing]);

  const startEditing = () => {
    if (!onRenameFlow) return;
    cancelledRef.current = false;
    setDraft(flowName);
    setEditing(true);
    // Focus/selection after the input mounts.
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  };

  const commit = async () => {
    if (committingRef.current) return;
    if (cancelledRef.current) {
      setEditing(false);
      return;
    }
    const next = draft.trim();
    if (!next || next === flowName) {
      setEditing(false);
      return;
    }
    committingRef.current = true;
    setSaving(true);
    try {
      await onRenameFlow?.(next);
      setEditing(false);
    } catch {
      // Keep the editor open so the operator can retry; the page toasts.
    } finally {
      committingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div
      className={cn("flex min-w-0 flex-1 items-center gap-3", className)}
      data-testid="flow-studio-header"
    >
      {onBack ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-ml-2 shrink-0"
          aria-label={t('flow.backToFlows')}
          title={t('flow.backToFlows')}
          data-testid="flow-back-button"
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
      <div className="min-w-0 flex-1">
        {editing ? (
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              if (!cancelledRef.current) void commit();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void commit();
              } else if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                cancelledRef.current = true;
                setEditing(false);
              }
            }}
            disabled={saving}
            maxLength={128}
            aria-label={t('flow.flowName')}
            data-testid="flow-name-input"
            className="h-7 max-w-72 text-sm font-semibold"
          />
        ) : onRenameFlow ? (
          <button
            type="button"
            onClick={startEditing}
            title={t('flow.renameFlow')}
            aria-label={t('flow.renameFlow')}
            data-testid="flow-name-button"
            className="group -mx-1 flex max-w-full cursor-text items-center gap-1.5 rounded px-1 text-left hover:bg-accent/60"
          >
            <span
              className="truncate text-sm font-semibold leading-tight"
              title={flowName}
            >
              {flowName}
            </span>
            <Pencil
              className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            />
          </button>
        ) : (
          <span
            className="block truncate text-sm font-semibold leading-tight"
            title={flowName}
          >
            {flowName}
          </span>
        )}
        {/* Statuses share one row: stacking them pushed the last lines out of
            the 56px studio header, so deployment/runtime state was clipped. */}
        <div
          aria-live="polite"
          className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden text-xs"
        >
          <span
            data-save-status={saveStatus}
            title={saveState}
            className={cn(
              'min-w-0 truncate',
              saveStatus === 'error' ? 'font-medium text-destructive' : 'text-muted-foreground',
            )}
          >
            {saveState}
          </span>
          {deploymentLabel ? (
            <>
              <span aria-hidden="true" className="shrink-0 text-muted-foreground/50">·</span>
              <span
                data-testid="flow-deployment-status"
                data-deployment-status={deploymentStatus}
                title={deploymentLabel}
                className={cn(
                  'min-w-0 truncate',
                  deploymentStatus === 'deployed' && 'font-medium text-green-700',
                  deploymentStatus === 'undeployed' && 'font-medium text-amber-700',
                  deploymentStatus === 'never-deployed' && 'text-muted-foreground',
                )}
              >
                {deploymentLabel}
              </span>
            </>
          ) : null}
          {runtimeLabel ? (
            <>
              <span aria-hidden="true" className="shrink-0 text-muted-foreground/50">·</span>
              <span
                data-testid="flow-runtime-status"
                data-runtime-state={runtimeState}
                title={runtimeLabel}
                className={cn(
                  'min-w-0 truncate',
                  runtimeState === 'running' && 'font-medium text-green-700',
                  runtimeState === 'error' && 'font-medium text-destructive',
                  runtimeState === 'stopped' && 'font-medium text-amber-700',
                  runtimeState === 'unknown' && 'text-muted-foreground',
                )}
              >
                {runtimeLabel}
              </span>
            </>
          ) : null}
        </div>
      </div>

      {runtimeState === 'running' && onPause ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t('flow.pauseFlow')}
          aria-busy={runtimeActionPending || undefined}
          data-testid="flow-runtime-control"
          data-runtime-action="pause"
          disabled={runtimeActionPending}
          onClick={onPause}
        >
          <Pause className="size-3.5" aria-hidden="true" />
          {runtimeActionPending ? t('flow.pausing') : t('flow.pause')}
        </Button>
      ) : runtimeState === 'stopped' && onResume ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t('flow.resumeFlow')}
          aria-busy={runtimeActionPending || undefined}
          data-testid="flow-runtime-control"
          data-runtime-action="resume"
          disabled={runtimeActionPending}
          onClick={onResume}
        >
          <Play className="size-3.5" aria-hidden="true" />
          {runtimeActionPending ? t('flow.resuming') : t('flow.resume')}
        </Button>
      ) : null}

      <Button
        type="button"
        aria-label={t('flow.deployFlow')}
        disabled={deployDisabled}
        onClick={onDeploy}
        size="sm"
      >{t('flow.deploy')}</Button>
    </div>
  );
}
