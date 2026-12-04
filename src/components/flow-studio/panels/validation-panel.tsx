"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FlowDiagnostic } from "@/lib/flows/model/diagnostic";

import { useT } from '@/lib/i18n';
import { flowDiagnosticText } from '@/lib/flows/i18n/diagnostic-text';
import type { Translate } from '@/lib/i18n';
export interface ValidationPanelProps {
  flowId: string;
  clientDiagnostics: FlowDiagnostic[];
  className?: string;
}

interface ServerValidationState {
  valid: boolean | null;
  diagnostics: FlowDiagnostic[];
}

function isFlowDiagnostic(value: unknown): value is FlowDiagnostic {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record["code"] === "string" &&
    (record["severity"] === "error" ||
      record["severity"] === "warning" ||
      record["severity"] === "info") &&
    typeof record["message"] === "string"
  );
}

function readErrorMessage(payload: unknown): string | null {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    const nested = record["error"];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const message = (nested as Record<string, unknown>)["message"];
      if (typeof message === "string" && message.length > 0) return message;
    }
  }
  return null;
}

function formatNodeReference(diagnostic: FlowDiagnostic, t: Translate): string | null {
  const parts: string[] = [];
  if (diagnostic.nodeId) parts.push(t('flow.nodeRef', { id: diagnostic.nodeId }));
  if (diagnostic.edgeId) parts.push(t('flow.edgeRef', { id: diagnostic.edgeId }));
  if (diagnostic.propertyPath) parts.push(diagnostic.propertyPath);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function DiagnosticList({
  diagnostics,
  testId,
}: {
  diagnostics: FlowDiagnostic[];
  testId: string;
}) {
  const t = useT();
  if (diagnostics.length === 0) {
    return (
      <p className="text-xs text-muted-foreground" data-testid={`${testId}-empty`}>{t('flow.noIssuesFound')}</p>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {diagnostics.map((diagnostic) => {
        const reference = formatNodeReference(diagnostic, t);
        return (
          <li
            key={`${diagnostic.code}|${diagnostic.nodeId ?? ""}|${diagnostic.edgeId ?? ""}|${diagnostic.propertyPath ?? ""}|${flowDiagnosticText(t, diagnostic)}`}
            className={cn(
              "rounded-md border px-2.5 py-1.5 text-xs",
              diagnostic.severity === "error"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : diagnostic.severity === "warning"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                  : "border-muted bg-muted/40 text-muted-foreground",
            )}
            data-testid={testId}
            data-severity={diagnostic.severity}
            role={diagnostic.severity === "error" ? "alert" : "status"}
          >
            <span className="font-medium">{diagnostic.code}</span>
            {": "}
            {flowDiagnosticText(t, diagnostic)}
            {reference ? (
              <span className="mt-0.5 block truncate opacity-80" title={reference}>
                {reference}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * FS-0083 validation tab: renders the current client diagnostics passed
 * from the page and triggers authoritative server validation manually.
 * Server validation is on demand only (button click), never on mount.
 */
export function ValidationPanel({
  flowId,
  clientDiagnostics,
  className,
}: ValidationPanelProps) {
  const t = useT();
  const [server, setServer] = React.useState<ServerValidationState>({
    valid: null,
    diagnostics: [],
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const errorCount = clientDiagnostics.filter(
    (diagnostic) => diagnostic.severity === "error",
  ).length;

  const handleServerValidation = React.useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const response = await fetch(
          `/api/flows/${encodeURIComponent(flowId)}/validate`,
          { method: "POST", cache: "no-store" },
        );
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (!response.ok) {
          setError(
            readErrorMessage(payload) ??
              t('flow.requestFailedStatus', { status: response.status }),
          );
          return;
        }
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          setError(t('flow.unexpectedValidation'));
          return;
        }
        const record = payload as Record<string, unknown>;
        const valid = record["valid"];
        const diagnostics = record["diagnostics"];
        if (typeof valid !== "boolean" || !Array.isArray(diagnostics)) {
          setError(t('flow.unexpectedValidation'));
          return;
        }
        setServer({
          valid,
          diagnostics: diagnostics.filter(isFlowDiagnostic),
        });
      } catch (requestError) {
        if (cancelled) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : t('flow.validationFailed'),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [flowId, t]);

  return (
    <div
      className={cn("flex min-h-0 flex-col gap-3", className)}
      data-testid="flow-validation-panel"
    >
      <div className="flex flex-wrap items-center gap-2">
        {clientDiagnostics.length > 0 ? (
          <p
            className="text-xs text-muted-foreground"
            data-testid="flow-validation-client-summary"
          >
            {t('flow.clientChecksSummary', {
              errors: errorCount,
              total: clientDiagnostics.length,
            })}
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleServerValidation}
          disabled={loading}
          data-testid="flow-validation-server-button"
        >
          {loading ? t('flow.validating') : t('flow.runServerValidation')}
        </Button>
        {server.valid !== null ? (
          <span
            className={cn(
              "text-xs font-medium",
              server.valid ? "text-green-700" : "text-destructive",
            )}
            data-testid="flow-validation-server-summary"
          >
            {server.valid ? t('flow.serverValid') : t('flow.serverInvalid')}
          </span>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
          data-testid="flow-validation-server-error"
        >
          {error}
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto md:grid-cols-2">
        <section aria-label={t('flow.clientDiagnostics')}>
          <h4 className="mb-1.5 text-xs font-semibold">{t('flow.clientChecks')}</h4>
          <DiagnosticList
            diagnostics={clientDiagnostics}
            testId="flow-validation-client-diagnostic"
          />
        </section>
        <section aria-label={t('flow.serverDiagnostics')}>
          <h4 className="mb-1.5 text-xs font-semibold">{t('flow.serverValidation')}</h4>
          {server.valid === null && !error ? (
            <p
              className="text-xs text-muted-foreground"
              data-testid="flow-validation-server-empty"
            >
              {t('flow.serverValidationNotRun')}
            </p>
          ) : (
            <DiagnosticList
              diagnostics={server.diagnostics}
              testId="flow-validation-server-diagnostic"
            />
          )}
        </section>
      </div>
    </div>
  );
}
