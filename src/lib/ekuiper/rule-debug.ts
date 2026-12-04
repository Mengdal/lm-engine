/**
 * Pure helpers for the rule trial-run (debug) workbench.
 *
 * Kept out of the component so the parsing rules — mock payload shapes, SSE
 * framing, output classification — can be unit-tested without a DOM.
 */

export type MockPayloadErrorCode = 'empty' | 'syntax' | 'shape';

/** A mock payload the user typed cannot be turned into source records. */
export class MockPayloadError extends Error {
  readonly code: MockPayloadErrorCode;
  /** 1-based line that failed to parse, when known (NDJSON input). */
  readonly line?: number;

  constructor(code: MockPayloadErrorCode, line?: number) {
    super(code);
    this.name = 'MockPayloadError';
    this.code = code;
    this.line = line;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Parses mock data the way eKuiper's mock source expects it:
 * a single JSON object, an array of objects, or one JSON object per line.
 */
export function parseMockPayload(text: string): Array<Record<string, unknown>> {
  const input = text.trim();
  if (!input) throw new MockPayloadError('empty');

  try {
    const parsed: unknown = JSON.parse(input);
    if (Array.isArray(parsed)) {
      if (!parsed.length || !parsed.every(isRecord)) throw new MockPayloadError('shape');
      return parsed;
    }
    if (isRecord(parsed)) return [parsed];
    throw new MockPayloadError('shape');
  } catch (reason) {
    if (reason instanceof MockPayloadError) throw reason;
    // Not a single JSON document: retry as NDJSON, one object per line.
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) throw new MockPayloadError('empty');
    const records: Array<Record<string, unknown>> = [];
    for (let index = 0; index < lines.length; index += 1) {
      let item: unknown;
      try {
        item = JSON.parse(lines[index]);
      } catch {
        throw new MockPayloadError('syntax', index + 1);
      }
      if (!isRecord(item)) throw new MockPayloadError('shape', index + 1);
      records.push(item);
    }
    return records;
  }
}

/**
 * Reads the stream a rule SQL selects FROM. eKuiper's mock source is keyed by
 * this name, so a test rule cannot be created without it.
 */
export function firstStreamName(sql: string): string {
  const match = /\bfrom\s+(?:`([^`]+)`|"([^"]+)"|([A-Za-z_][A-Za-z0-9_.]*))/i.exec(sql);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? '';
}

export type DebugOutputKind = 'json' | 'text' | 'error';

export interface DebugOutput {
  kind: DebugOutputKind;
  text: string;
}

/** eKuiper reports processing failures as ordinary data lines. */
const ERROR_PREFIX = /^(?:fail to\b|sink:|error\b)/i;

/**
 * Classifies one trial-run result: JSON is pretty-printed (output rows are
 * what the user came to inspect), engine errors are flagged, and anything
 * else stays verbatim.
 */
export function formatDebugOutput(raw: string): DebugOutput {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: 'text', text: raw };
  if (ERROR_PREFIX.test(trimmed)) return { kind: 'error', text: trimmed };
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (isRecord(parsed) || Array.isArray(parsed)) {
      return { kind: 'json', text: JSON.stringify(parsed, null, 2) };
    }
    return { kind: 'text', text: trimmed };
  } catch {
    return { kind: 'text', text: raw };
  }
}

export interface SseEvent {
  event: string;
  data: string;
}

/**
 * Parses one SSE block (`event:`/`data:` lines separated by a blank line).
 * Comment lines and blocks without data (keep-alives) yield null.
 */
export function parseSseBlock(block: string): SseEvent | null {
  const data: string[] = [];
  let event = '';
  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    // SSE spec: strip at most one leading space.
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') event = value.trim();
    else if (field === 'data') data.push(value);
  }
  if (!data.length) return null;
  return { event, data: data.join('\n') };
}
