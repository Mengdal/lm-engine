"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FlowDiagnostic } from "@/lib/flows/model/diagnostic";

import { useT } from '@/lib/i18n';
import type { FlowValidationSnapshot } from './use-flow-validation';

export interface FlowValidationBarProps {
  clientDiagnostics: FlowDiagnostic[];
  validation: FlowValidationSnapshot;
  onValidate: () => void;
  /**
   * FS-0096: command-palette and history toggles live in this existing row
   * rather than in a row of their own, so the canvas keeps its height.
   */
  historyToggle?: React.ReactNode;
  className?: string;
}

/**
 * FS-0083: bottom action bar. The validation button runs the authoritative
 * server validation immediately, and execution status appears inline to its
 * right. Diagnostic details stay available through the status tooltip.
 */
export function FlowValidationBar({
  clientDiagnostics,
  validation,
  onValidate,
  historyToggle,
  className,
}: FlowValidationBarProps) {
  const t = useT();
  const loading = validation.phase === "loading";
  const errorCount = clientDiagnostics.filter(
    (diagnostic) => diagnostic.severity === "error",
  ).length;
  const label = `${t('flow.validation')}${errorCount > 0 ? ` (${errorCount})` : ''}`;

  const serverErrorCount = validation.diagnostics.filter(
    (diagnostic) => diagnostic.severity === "error",
  ).length;

  const status =
    validation.phase === "loading"
      ? { text: t('flow.validating'), tone: 'text-muted-foreground', detail: undefined }
      : validation.phase === "valid"
        ? { text: t('flow.serverValid'), tone: 'text-green-700 dark:text-green-400', detail: undefined }
        : validation.phase === "invalid"
          ? {
              text: `${t('flow.serverInvalid')}${serverErrorCount > 0 ? ` (${serverErrorCount})` : ''}`,
              tone: 'text-destructive',
              detail: validation.diagnostics
                .map((diagnostic) => `${diagnostic.code}: ${diagnostic.message}`)
                .join('\n') || undefined,
            }
          : validation.phase === "error"
            ? {
                text: validation.error ?? t('flow.validationFailed'),
                tone: 'text-destructive',
                detail: validation.error ?? undefined,
              }
            : null;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-2 border-t bg-background px-3 py-1.5",
        className,
      )}
      data-testid="flow-validation-bar"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onValidate}
        disabled={loading}
        aria-label={t('flow.runServerValidation')}
        data-testid="flow-validation-run"
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        {label}
      </Button>
      {status ? (
        <span
          className={cn("min-w-0 truncate text-xs font-medium", status.tone)}
          title={status.detail}
          data-testid="flow-validation-status"
        >{status.text}</span>
      ) : null}
      {historyToggle ? <div className="ml-auto">{historyToggle}</div> : null}
    </div>
  );
}
