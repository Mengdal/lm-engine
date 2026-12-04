/**
 * Browser event dispatched by a canvas log-sink node when the operator asks
 * to inspect its live output. The page owns the deployment lookup and opens
 * the trace-backed viewer; the node never fetches or mutates engine state.
 */
export const FLOW_LIVE_OUTPUT_OPEN_EVENT = 'flow-studio:open-live-output';

export interface FlowLiveOutputOpenDetail {
  nodeId: string;
}
