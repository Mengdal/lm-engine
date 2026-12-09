import { getBuiltinConnectorProperties } from '@/lib/ekuiper/connector-catalog';
import { FUNCTION_DESCRIPTIONS_ZH } from '@/lib/ekuiper/function-descriptions.zh';

export type ConnectorCategory = Parameters<typeof getBuiltinConnectorProperties>[0];
import {
  getAllFunctions,
  getAllFunctionsForVersion,
  type EKuiperFunction,
} from '@/lib/ekuiper/functions';
import type { MetadataProperty } from '@/lib/ekuiper/types';
import type { EngineFamily } from './types';

export interface RuntimeFunctionRecord {
  name?: string;
  id?: string;
  signature?: string;
  description?: string;
  example?: string;
  hint?: unknown;
  return?: { type?: string };
  functions?: unknown;
}

function readLocalizedText(value: unknown, locale?: string): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const preferred = locale === 'zh-CN' ? 'zh_CN' : 'en_US';
  for (const key of [preferred, 'en_US', 'zh_CN']) {
    const text = record[key];
    if (typeof text === 'string' && text.trim()) return text.trim();
  }
  return undefined;
}

/**
 * eKuiper returns /metadata/functions as documents that each carry a
 * `functions` array. Accept that shape as well as a flat list of records.
 */
function flattenRuntimeFunctions(raw: unknown): RuntimeFunctionRecord[] {
  if (!Array.isArray(raw)) return [];
  const flat: RuntimeFunctionRecord[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      if (item.trim()) flat.push({ name: item.trim() });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const record = item as RuntimeFunctionRecord;
    if (Array.isArray(record.functions)) {
      for (const entry of record.functions) {
        if (typeof entry === 'string') {
          if (entry.trim()) flat.push({ name: entry.trim() });
        } else if (entry && typeof entry === 'object') {
          flat.push(entry as RuntimeFunctionRecord);
        }
      }
    } else {
      flat.push(record);
    }
  }
  return flat;
}

function normalizeRuntimeFunctions(raw: unknown, locale?: string): EKuiperFunction[] {
  const normalized: EKuiperFunction[] = [];
  for (const rec of flattenRuntimeFunctions(raw)) {
    const name =
      typeof rec.name === 'string'
        ? rec.name.trim()
        : typeof rec.id === 'string'
          ? rec.id.trim()
          : '';
    if (!name) continue;
    const example = typeof rec.example === 'string' ? rec.example.trim() : '';
    const signature =
      typeof rec.signature === 'string' && rec.signature.trim()
        ? rec.signature.trim()
        : example || `${name}(...)`;
    const description =
      readLocalizedText(rec.description, locale) ??
      readLocalizedText(rec.hint, locale) ??
      '';
    normalized.push({
      name,
      signature,
      description,
      examples: example ? [example] : undefined,
      returnType: rec.return?.type?.trim() || undefined,
    });
  }
  return normalized;
}

/**
 * Resolve SQL functions for the active engine profile. The static catalog is
 * version-gated; live engine metadata (including UDF/service functions) is
 * merged in. Matching built-ins are enriched with the node's localized hint
 * and usage example instead of being duplicated.
 */
export function getFunctionsForTarget(input: {
  engineFamily?: EngineFamily | null;
  version?: string | null;
  runtimeFunctions?: unknown;
  query?: string;
  locale?: string;
}): EKuiperFunction[] {
  const baseFunctions =
    input.engineFamily === 'rekuiper'
      ? getAllFunctions()
      : getAllFunctionsForVersion(input.version);
  const localizedBaseFunctions =
    input.locale === 'zh-CN'
      ? baseFunctions.map((fn) => {
          const description = FUNCTION_DESCRIPTIONS_ZH[fn.name];
          return description ? { ...fn, description } : fn;
        })
      : baseFunctions;

  const merged = new Map<string, EKuiperFunction>();
  for (const fn of localizedBaseFunctions) {
    if (!merged.has(fn.name)) merged.set(fn.name, fn);
  }
  for (const fn of normalizeRuntimeFunctions(input.runtimeFunctions, input.locale)) {
    const existing = merged.get(fn.name);
    if (!existing) {
      merged.set(fn.name, fn);
      continue;
    }
    if (fn.description || fn.examples?.length || fn.returnType) {
      merged.set(fn.name, {
        ...existing,
        description: fn.description || existing.description,
        examples: fn.examples?.length ? fn.examples : existing.examples,
        returnType: fn.returnType ?? existing.returnType,
      });
    }
  }

  const lowerQuery = (input.query ?? '').trim().toLowerCase();
  return [...merged.values()].filter(
    (fn) =>
      !lowerQuery ||
      fn.name.toLowerCase().includes(lowerQuery) ||
      fn.signature.toLowerCase().includes(lowerQuery) ||
      fn.description.toLowerCase().includes(lowerQuery),
  );
}

/**
 * Resolve connector properties preferring live engine metadata over static
 * built-in defaults.
 */
export function getConnectorPropertiesForTarget(input: {
  category: ConnectorCategory;
  connectorType: string;
  liveProperties?: MetadataProperty[] | null;
}): MetadataProperty[] {
  if (Array.isArray(input.liveProperties) && input.liveProperties.length > 0) {
    return input.liveProperties;
  }
  return getBuiltinConnectorProperties(input.category, input.connectorType);
}
