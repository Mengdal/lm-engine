import type { MessageKey, Translate } from '@/lib/i18n';
import type {
  FlowNodeCategory,
  FlowNodeDefinition,
  FlowPortDefinition,
} from '@/lib/flows/registry/node-definition';

/**
 * Locale lookup for Flow Studio's node catalog.
 *
 * Node definitions are static editor metadata (type, displayName, property
 * labels), not translatable objects, so translations live in the `flowNode`
 * namespace keyed by node type. Every lookup falls back to the definition's
 * English text when a key is missing, which keeps extension nodes readable
 * without forcing them to ship translations.
 */

type NodeText = Pick<FlowNodeDefinition, 'type' | 'displayName' | 'description'>;
type PropertyText = Pick<FlowNodeDefinition['properties'][number], 'key' | 'label' | 'description'>;

function keyFor(type: string, suffix: string): string {
  return `flowNode.${type.replace(/[^A-Za-z0-9]+/g, '_')}_${suffix}`;
}

function lookup(t: Translate, key: string, fallback: string): string {
  const value = t(key as MessageKey);
  // createTranslator returns the key itself when it is not in the catalog.
  return value === key ? fallback : value;
}

export function flowNodeName(t: Translate, definition: Pick<NodeText, 'type' | 'displayName'>): string {
  return lookup(t, keyFor(definition.type, 'name'), definition.displayName);
}

export function flowNodeDescription(
  t: Translate,
  definition: Pick<NodeText, 'type' | 'description'>,
): string {
  const fallback = definition.description ?? '';
  if (!fallback) return '';
  return lookup(t, keyFor(definition.type, 'description'), fallback);
}

export function flowPropertyLabel(
  t: Translate,
  type: string,
  property: Pick<PropertyText, 'key' | 'label'>,
): string {
  const specific = lookup(t, keyFor(type, `prop_${property.key}_label`), '');
  if (specific) return specific;
  return lookup(t, `flowNode.prop_${property.key}_label`, property.label);
}

export function flowPropertyDescription(
  t: Translate,
  type: string,
  property: Pick<PropertyText, 'key' | 'description'>,
): string {
  const fallback = property.description ?? '';
  if (!fallback) return '';
  const specific = lookup(t, keyFor(type, `prop_${property.key}_description`), '');
  if (specific) return specific;
  return lookup(t, `flowNode.prop_${property.key}_description`, fallback);
}

/** Returns property copies with localized label/help text for the inspector. */
export function localizeFlowProperties<T extends PropertyText>(
  t: Translate,
  type: string,
  properties: readonly T[],
): T[] {
  return properties.map((property) => ({
    ...property,
    label: flowPropertyLabel(t, type, property),
    ...(property.description === undefined
      ? {}
      : { description: flowPropertyDescription(t, type, property) }),
  }));
}

export function flowCategoryLabel(t: Translate, category: FlowNodeCategory): string {
  return lookup(t, `flowNode.category_${category}`, category);
}

export function flowPortLabel(t: Translate, port: Pick<FlowPortDefinition, 'label' | 'id'>): string {
  const fallback = port.label ?? port.id;
  if (!port.label) return fallback;
  const slug = port.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return lookup(t, `flowNode.port_${slug}`, port.label);
}

/** Search text for palette/quick-picker filtering in the current locale. */
export function flowNodeSearchText(t: Translate, definition: NodeText): { name: string; description: string } {
  return {
    name: flowNodeName(t, definition),
    description: flowNodeDescription(t, definition),
  };
}
