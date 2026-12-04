import type { FlowDiagnostic } from '../model/diagnostic';
import type { Translate } from '@/lib/i18n';

/**
 * Localized human text for a Flow validation diagnostic.
 *
 * Validation runs on both the client and the server, where the viewer's UI
 * locale is unknown, so diagnostics keep a stable code plus their English
 * fallback message. The UI renders the localized sentence from the code and
 * the structured reference fields already present on the diagnostic, and
 * falls back to the original message for codes this table does not cover.
 */
export function flowDiagnosticText(
  t: Translate,
  diagnostic: FlowDiagnostic,
): string {
  const node = diagnostic.nodeId;
  const edge = diagnostic.edgeId;
  const property = diagnostic.propertyPath?.replace(/^config\./, '');

  switch (diagnostic.code) {
    case 'FLOW_DUPLICATE_NODE_ID':
      return node
        ? t('flow.diagDuplicateNodeId', { node })
        : diagnostic.message;
    case 'FLOW_DUPLICATE_EDGE_ID':
      return edge
        ? t('flow.diagDuplicateEdgeId', { edge })
        : diagnostic.message;
    case 'FLOW_EDGE_SOURCE_MISSING':
      return edge && node
        ? t('flow.diagEdgeSourceMissing', { edge, node })
        : diagnostic.message;
    case 'FLOW_EDGE_TARGET_MISSING':
      return edge && node
        ? t('flow.diagEdgeTargetMissing', { edge, node })
        : diagnostic.message;
    case 'FLOW_SELF_EDGE_UNSUPPORTED':
      return edge && node
        ? t('flow.diagSelfEdge', { edge, node })
        : diagnostic.message;
    case 'FLOW_CYCLE_UNSUPPORTED':
      return t('flow.diagCycle');
    case 'FLOW_UNKNOWN_NODE_TYPE':
      if (!node) return diagnostic.message;
      // The compiler reuses this code for three different failures; keep the
      // precise one visible instead of flattening everything to "unknown type".
      if (diagnostic.message.includes('outside the supported shape')) {
        return t('flow.diagNodeShapeUnsupported', { node });
      }
      if (diagnostic.message.includes('cannot map to an eKuiper graph node')) {
        return t('flow.diagNodeOperationUnsupported', { node });
      }
      return t('flow.diagUnknownNodeType', { node });
    case 'FLOW_PORT_SOURCE_MISSING':
      return edge
        ? t('flow.diagPortSourceMissing', { edge })
        : diagnostic.message;
    case 'FLOW_PORT_TARGET_MISSING':
      if (edge) return t('flow.diagPortTargetMissingEdge', { edge });
      return node
        ? t('flow.diagPortTargetMissingNode', { node })
        : diagnostic.message;
    case 'FLOW_PORT_INCOMPATIBLE':
      return edge
        ? t('flow.diagPortIncompatible', { edge })
        : diagnostic.message;
    case 'FLOW_REQUIRED_PROPERTY_MISSING':
      return node && property
        ? t('flow.diagRequiredPropertyMissing', { node, property })
        : diagnostic.message;
    case 'FLOW_INVALID_PROPERTY_VALUE':
      return node && property
        ? t('flow.diagInvalidPropertyValue', { node, property })
        : diagnostic.message;
    case 'FLOW_CAPABILITY_UNAVAILABLE':
      return node
        ? t('flow.diagCapabilityUnavailable', { node })
        : diagnostic.message;
    case 'FLOW_NO_SOURCE':
      return t('flow.diagNoSource');
    case 'FLOW_NO_SINK':
      return t('flow.diagNoSink');
    case 'FLOW_AGGREGATE_REQUIRES_GROUP_BY':
      return node
        ? t('flow.diagAggregateRequiresGroupBy', { node })
        : diagnostic.message;
    case 'FLOW_EXPRESSION_NOT_A_CALL':
      return node
        ? t('flow.diagExpressionNotACall', { node })
        : diagnostic.message;
    case 'FLOW_SOURCENAME_DECODE_WARNING':
      return t('flow.diagSourceNameDecodeWarning');
    default:
      return diagnostic.message;
  }
}
