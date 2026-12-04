'use client';

import { Loader2, Pause, Play } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type FlowRuntimeControlAction = 'pause' | 'resume';

export interface FlowRuntimeControlProps {
  action: FlowRuntimeControlAction;
  pending?: boolean;
  disabled?: boolean;
  onAction: () => void;
  /** Accessible label; include the flow name when there are multiple rows. */
  label: string;
  /** Optional accessible label while the request is in flight. */
  pendingLabel?: string;
  /** Render the action as a small text button instead of an icon-only button. */
  showLabel?: boolean;
  /** Visible text when showLabel is true; defaults to the accessible label. */
  text?: string;
  title?: string;
  testId?: string;
  className?: string;
}

/**
 * Shared pause/resume control for the flows list and the Flow Studio header.
 * Icon-only so it can sit beside other row/header actions without shifting
 * their layout; the accessible label carries the action and flow name.
 */
export function FlowRuntimeControl({
  action,
  pending = false,
  disabled = false,
  onAction,
  label,
  pendingLabel,
  showLabel = false,
  text,
  title,
  testId,
  className,
}: FlowRuntimeControlProps) {
  const visibleLabel = pending ? (pendingLabel ?? label) : (text ?? label);
  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? 'sm' : 'icon'}
      className={cn('shrink-0', showLabel && 'gap-1.5', className)}
      aria-label={pending ? (pendingLabel ?? label) : label}
      title={title ?? label}
      aria-busy={pending || undefined}
      data-testid={testId}
      data-runtime-action={action}
      disabled={disabled || pending}
      onClick={onAction}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : action === 'pause' ? (
        <Pause className="size-4" aria-hidden="true" />
      ) : (
        <Play className="size-4" aria-hidden="true" />
      )}
      {showLabel ? <span>{visibleLabel}</span> : null}
    </Button>
  );
}
