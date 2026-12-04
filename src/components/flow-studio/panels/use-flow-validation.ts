"use client";

import * as React from "react";

import type { FlowDiagnostic } from "@/lib/flows/model/diagnostic";
import { useT, type Translate } from "@/lib/i18n";

export type FlowValidationPhase = "idle" | "loading" | "valid" | "invalid" | "error";

export interface FlowValidationSnapshot {
  phase: FlowValidationPhase;
  diagnostics: FlowDiagnostic[];
  error: string | null;
}

export interface FlowValidationController extends FlowValidationSnapshot {
  run: () => void;
}

const INITIAL_VALIDATION: FlowValidationSnapshot = {
  phase: "idle",
  diagnostics: [],
  error: null,
};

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

function readErrorMessage(payload: unknown, status: number, t: Translate): string {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    const nested = record["error"];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const message = (nested as Record<string, unknown>)["message"];
      if (typeof message === "string" && message.length > 0) return message;
    }
  }
  return t("flow.requestFailedStatus", { status });
}

/**
 * FS-0083: authoritative server validation for the saved draft. Validation
 * runs only when the user asks for it; nothing here mutates the draft or
 * deployment state. Late responses are ignored after a newer run or a flow
 * switch so a stale result never lands on the current flow.
 */
export function useFlowValidation(flowId: string): FlowValidationController {
  const t = useT();
  const [snapshot, setSnapshot] =
    React.useState<FlowValidationSnapshot>(INITIAL_VALIDATION);
  const epochRef = React.useRef(0);

  React.useEffect(() => {
    epochRef.current += 1;
    setSnapshot(INITIAL_VALIDATION);
    return () => {
      epochRef.current += 1;
    };
  }, [flowId]);

  const run = React.useCallback(() => {
    epochRef.current += 1;
    const epoch = epochRef.current;
    setSnapshot({ phase: "loading", diagnostics: [], error: null });
    void (async () => {
      try {
        const response = await fetch(
          `/api/flows/${encodeURIComponent(flowId)}/validate`,
          { method: "POST", cache: "no-store" },
        );
        const payload: unknown = await response.json().catch(() => null);
        if (epoch !== epochRef.current) return;
        if (!response.ok) {
          setSnapshot({
            phase: "error",
            diagnostics: [],
            error: readErrorMessage(payload, response.status, t),
          });
          return;
        }
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          setSnapshot({
            phase: "error",
            diagnostics: [],
            error: t("flow.unexpectedValidation"),
          });
          return;
        }
        const record = payload as Record<string, unknown>;
        const valid = record["valid"];
        const diagnostics = record["diagnostics"];
        if (typeof valid !== "boolean" || !Array.isArray(diagnostics)) {
          setSnapshot({
            phase: "error",
            diagnostics: [],
            error: t("flow.unexpectedValidation"),
          });
          return;
        }
        setSnapshot({
          phase: valid ? "valid" : "invalid",
          diagnostics: diagnostics.filter(isFlowDiagnostic),
          error: null,
        });
      } catch (requestError) {
        if (epoch !== epochRef.current) return;
        setSnapshot({
          phase: "error",
          diagnostics: [],
          error:
            requestError instanceof Error
              ? requestError.message
              : t("flow.validationFailed"),
        });
      }
    })();
  }, [flowId, t]);

  return { ...snapshot, run };
}
