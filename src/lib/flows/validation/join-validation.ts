import type { FlowDiagnostic } from '../model/diagnostic';
import {
  FLOW_PORT_INCOMPATIBLE,
  FLOW_PORT_TARGET_MISSING,
} from '../model/diagnostic';
import type { FlowDocument } from '../model/flow-document';
import type { FlowPortKind } from '../registry/node-definition';
import type { NodeRegistry } from '../registry/node-registry';

/**
 * Join-specific semantic validation for v1alpha1 Flow documents.
 *
 * Covers only what the audited eKuiper baseline confirms without inventing
 * engine rules:
 * - `src/lib/ekuiper/formatters.ts` OP_TYPE_MAP confirms a `join` graph
 *   operator, and live-engine measurement (FS-0151, eKuiper 2.4.1) shows it
 *   takes ONE collection input: both streams converge through a shared
 *   window (`leftSource -> window`, `rightSource -> SAME window`,
 *   `window -> join` validates, while any two-input join is rejected with
 *   `join node does not allow multiple stream inputs`). The v1 `join`
 *   definition therefore exposes one `in` input of kind `collection`, and
 *   every v1 `join` node requires exactly one incoming edge on it.
 * - A lookup table is not a second stream: eKuiper's graph planner
 *   recognises a lookup-table source edge by the table's name
 *   (`lookupTableChildren[innode]`, verified on 2.4.2 and 2.4.5), so the
 *   `join` definition also exposes an optional `lookup` input of kind
 *   `table`. At most one lookup table may be connected, and when one is
 *   connected its Flow `table` config must equal the join's `joinName`
 *   prop, otherwise eKuiper would treat the join target as an unrelated
 *   stream.
 * - The joined stream identities are carried by node config (`from`,
 *   `joinName`, `condition`), not by port identity, so this module owns no
 *   cross-port rule beyond those identities.
 *
 * The generic port compatibility check (`canConnect`) accepts `any` on
 * either side, so `any`-kinded upstreams are treated as unknown and never
 * rejected here; only definitively wrong kinds (`stream` on `lookup` or a
 * table on `in`) are reported. No new diagnostic codes are introduced:
 * a missing/wrong-count required input reuses FLOW_PORT_TARGET_MISSING
 * (node-scoped) and a semantically invalid upstream reuses
 * FLOW_PORT_INCOMPATIBLE (node- and edge-scoped). No SQL is generated and
 * no expression is parsed here.
 *
 * Returns every diagnostic in one pass. Never throws for well-typed input
 * and never mutates its input or the registry.
 */
export function validateFlowJoinTopology(
  document: FlowDocument,
  registry: NodeRegistry,
): FlowDiagnostic[] {
  const diagnostics: FlowDiagnostic[] = [];

  const nodes = Array.isArray(document?.spec?.nodes)
    ? document.spec.nodes
    : [];
  const edges = Array.isArray(document?.spec?.edges)
    ? document.spec.edges
    : [];

  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  for (const node of nodes) {
    const definition = registry.get(node.type, node.typeVersion);
    if (definition === undefined) {
      continue;
    }
    if (definition.type !== 'join' || definition.version !== 1) {
      continue;
    }

    const incoming = edges.filter((edge) => edge.targetNodeId === node.id);
    const collectionEdges = incoming.filter(
      (edge) => edge.targetPortId === 'in',
    );
    const lookupEdges = incoming.filter(
      (edge) => edge.targetPortId === 'lookup',
    );

    if (collectionEdges.length !== 1) {
      diagnostics.push({
        code: FLOW_PORT_TARGET_MISSING,
        severity: 'error',
        message: `Flow join node "${node.id}" requires exactly one edge targeting input port "in".`,
        nodeId: node.id,
      });
    }

    for (const edge of collectionEdges) {
      const sourcePort = resolveSourcePort(edge, nodesById, registry);
      if (sourcePort === undefined) {
        continue;
      }
      if (!isAllowedCollectionUpstream(sourcePort)) {
        diagnostics.push({
          code: FLOW_PORT_INCOMPATIBLE,
          severity: 'error',
          message: `Flow edge "${edge.id}" feeds join node "${node.id}" input "in" from source port "${sourcePort.id}" kind "${sourcePort.kind}", which a v1 join cannot consume; expected a windowed collection.`,
          nodeId: node.id,
          edgeId: edge.id,
        });
      }
    }

    if (lookupEdges.length > 1) {
      for (const edge of lookupEdges.slice(1).sort(compareEdgeIds)) {
        diagnostics.push({
          code: FLOW_PORT_INCOMPATIBLE,
          severity: 'error',
          message: `Flow edge "${edge.id}" feeds join node "${node.id}" input "lookup", but a v1 join accepts at most one lookup table.`,
          nodeId: node.id,
          edgeId: edge.id,
        });
      }
    }

    for (const edge of lookupEdges) {
      const sourceNode = nodesById.get(edge.sourceNodeId);
      const sourcePort = resolveSourcePort(edge, nodesById, registry);
      if (sourceNode === undefined || sourcePort === undefined) {
        continue;
      }
      if (!isAllowedLookupUpstream(sourcePort)) {
        diagnostics.push({
          code: FLOW_PORT_INCOMPATIBLE,
          severity: 'error',
          message: `Flow edge "${edge.id}" feeds join node "${node.id}" input "lookup" from source port "${sourcePort.id}" kind "${sourcePort.kind}", which a v1 join cannot consume; expected a lookup table.`,
          nodeId: node.id,
          edgeId: edge.id,
        });
        continue;
      }
      const table = sourceNode.config?.table;
      const joinName = node.config?.joinName;
      if (
        typeof table === 'string' &&
        table.length > 0 &&
        typeof joinName === 'string' &&
        joinName.length > 0 &&
        table !== joinName
      ) {
        diagnostics.push({
          code: FLOW_PORT_INCOMPATIBLE,
          severity: 'error',
          message: `Flow edge "${edge.id}" connects lookup table "${table}" to join node "${node.id}", but its "joinName" property is "${joinName}"; both must name the same table.`,
          nodeId: node.id,
          edgeId: edge.id,
        });
      }
    }
  }

  return diagnostics;
}

type PortDefinition = { id: string; kind: FlowPortKind };

function resolveSourcePort(
  edge: { sourceNodeId: string; sourcePortId: string },
  nodesById: Map<string, FlowDocument['spec']['nodes'][number]>,
  registry: NodeRegistry,
): PortDefinition | undefined {
  const sourceNode = nodesById.get(edge.sourceNodeId);
  if (sourceNode === undefined) {
    return undefined;
  }
  const sourceDefinition = registry.get(
    sourceNode.type,
    sourceNode.typeVersion,
  );
  if (sourceDefinition === undefined) {
    return undefined;
  }
  const port = sourceDefinition.outputs.find(
    (candidate) => candidate.id === edge.sourcePortId,
  );
  return port === undefined ? undefined : { id: port.id, kind: port.kind };
}

function isAllowedCollectionUpstream(sourcePort: PortDefinition): boolean {
  return sourcePort.kind === 'collection' || sourcePort.kind === 'any';
}

function isAllowedLookupUpstream(sourcePort: PortDefinition): boolean {
  return sourcePort.kind === 'table' || sourcePort.kind === 'any';
}

function compareEdgeIds(
  a: { id: string },
  b: { id: string },
): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
