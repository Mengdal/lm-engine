/**
 * Live-output trace parsing for the Flow Studio log viewer.
 *
 * eKuiper does not expose the log sink's written lines over REST. Its rule
 * tracer does expose the record data that reaches each graph node, so the
 * viewer enables tracing on the deployed rule, reads recent trace spans and
 * extracts the spans owned by the selected sink runtime id.
 *
 * The shapes below are the measured eKuiper 2.4.2 responses
 * (`GET /trace/{id}`): lowercase `attribute.data` / `startTime` with a
 * recursive `ChildSpan` tree. Older/newer field spellings are accepted
 * defensively. This module is pure: no fetch, no React, no engine calls.
 */

export interface LiveOutputRecord {
  /** Stable per-record key: trace id plus payload index. */
  id: string;
  traceId: string;
  /** Span start time as reported by the engine, when present. */
  receivedAt: string | null;
  data: unknown;
}

interface SpanLike {
  name?: unknown;
  traceID?: unknown;
  traceId?: unknown;
  startTime?: unknown;
  attribute?: unknown;
  Attribute?: unknown;
  ChildSpan?: unknown;
  childSpan?: unknown;
  childSpans?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' ? value : null;
}

function readChildren(span: SpanLike): unknown[] {
  const record = span as Record<string, unknown>;
  for (const key of ['ChildSpan', 'childSpan', 'childSpans']) {
    const value = record[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}

function readAttribute(span: SpanLike): Record<string, unknown> | null {
  const record = span as Record<string, unknown>;
  for (const key of ['attribute', 'Attribute']) {
    const value = record[key];
    if (isRecord(value)) return value;
  }
  return null;
}

function collectSpans(value: unknown, out: SpanLike[]): void {
  if (!isRecord(value)) return;
  const span = value as SpanLike;
  out.push(span);
  for (const child of readChildren(span)) collectSpans(child, out);
}

/** Try plain JSON first, then base64-encoded JSON (the sink span encodes it). */
export function parseTraceData(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return raw;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    // Fall through to base64.
  }
  try {
    const decoded = globalThis.atob(trimmed);
    return JSON.parse(decoded) as unknown;
  } catch {
    return raw;
  }
}

function spanScore(span: SpanLike, runtimeNodeId: string): number {
  const name = typeof span.name === 'string' ? span.name : '';
  if (name === runtimeNodeId) return 3;
  if (!name.startsWith(`${runtimeNodeId}_`)) return 0;
  if (name.includes('transform')) return 5;
  if (name.includes('encode')) return 4;
  return 2;
}

/**
 * Extract the record that reached one sink runtime node from one trace
 * tree. Transform spans carry the decoded record JSON and are preferred over
 * the encoded sink span. One trace tree is one sink write: a collection
 * payload (a tumbling/hopping window's event array) stays one record with
 * its entries inside, so windowed output does not explode into one row per
 * event (which looked like duplicate rows sharing the window's time).
 */
export function extractLiveOutputRecords(
  spanTree: unknown,
  runtimeNodeId: string,
): LiveOutputRecord[] {
  if (typeof runtimeNodeId !== 'string' || runtimeNodeId.trim().length === 0) {
    return [];
  }
  const spans: SpanLike[] = [];
  collectSpans(spanTree, spans);

  let best: { span: SpanLike; score: number } | null = null;
  for (const span of spans) {
    const score = spanScore(span, runtimeNodeId);
    if (score > 0 && (best === null || score > best.score)) {
      best = { span, score };
    }
  }
  if (best === null) return [];

  const span = best.span;
  const attribute = readAttribute(span);
  if (attribute === null) return [];
  const rawData = attribute['data'] ?? attribute['Data'];
  if (rawData === undefined) return [];

  const traceId =
    readString(span as Record<string, unknown>, 'traceID') ??
    readString(span as Record<string, unknown>, 'traceId') ??
    '';
  const receivedAt =
    readString(span as Record<string, unknown>, 'startTime') ??
    readString(span as Record<string, unknown>, 'StartTime');

  const parsed = parseTraceData(rawData);
  return [
    {
      id: `${traceId}:0`,
      traceId,
      receivedAt,
      data: parsed,
    },
  ];
}
