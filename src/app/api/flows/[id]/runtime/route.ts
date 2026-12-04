import { NextRequest, NextResponse } from 'next/server';
import {
  ApiError,
  apiErrorResponse,
  assertSameOrigin,
  readJsonObject,
  requireUser,
} from '@/lib/api';
import { recordAuditSafely } from '@/lib/audit';
import {
  setFlowRuleState,
  type FlowRuleRuntimeAction,
} from '@/lib/flows/deployments/deploy-flow';
import { getFlowRuntimeStatus } from '@/lib/flows/deployments/runtime-status';

export const dynamic = 'force-dynamic';

/**
 * Read-only runtime desired/actual status for one flow (FS-0099).
 *
 * - Reuses the repository auth (`requireUser`) boundary; unauthenticated
 *   requests are rejected before any lookup. Read-only GET, so no
 *   same-origin mutation guard and no audit row (matching the sibling
 *   flow/deployment GET routes).
 * - Delegates to `getFlowRuntimeStatus`: one deployment lookup plus one
 *   eKuiper rule-status read per request; no streaming or poll scheduler.
 * - A flow with no successful deployment resolves to the
 *   never-deployed/unknown model (HTTP 200), and an unreachable target
 *   resolves to `unknown` with a safe reason; only a missing flow (or an
 *   auth/server failure) becomes an HTTP error.
 * - The payload carries identifiers and normalized states only: no raw
 *   credentials, base URLs, or arbitrary URLs.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireUser(request);
    const { id } = await params;
    const runtime = await getFlowRuntimeStatus(id);
    return NextResponse.json({ runtime });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Maximum accepted runtime-control body: only the action field. */
function readRuntimeAction(body: Record<string, unknown>): FlowRuleRuntimeAction {
  for (const key of Object.keys(body)) {
    if (key !== 'action') {
      throw new ApiError(
        400,
        `Field "${key}" cannot be used for runtime control`,
        'INVALID_RUNTIME_REQUEST',
      );
    }
  }
  const action = body.action;
  if (action !== 'start' && action !== 'stop') {
    throw new ApiError(
      400,
      'Action must be "start" or "stop"',
      'INVALID_RUNTIME_ACTION',
    );
  }
  return action;
}

/**
 * Start or stop the deployed rule for one flow (runtime pause/resume).
 *
 * - Same mutation boundaries as deploy/undeploy: same-origin guard
 *   (`assertSameOrigin`) then repository auth (`requireUser`); only a
 *   registered node is ever contacted, never a caller-supplied URL.
 * - Accepts exactly one body field, `action` (`start` or `stop`). No
 *   compiled rule JSON, target URL, or arbitrary engine path is accepted.
 * - Delegates to `setFlowRuleState`, which derives the deterministic rule
 *   id and resolves the flow's registered target. The flow row, draft,
 *   revisions and deployment history are untouched: pause/resume is a
 *   runtime control, not an undeploy.
 * - Audits the outcome with safe identifiers only (flow id, target node
 *   id, rule id, action). Engine/transport failures propagate as
 *   server-safe HTTP errors through `apiErrorResponse`.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  let action: FlowRuleRuntimeAction | null = null;
  try {
    assertSameOrigin(request);
    const actor = await requireUser(request);
    const { id } = await params;
    const body = await readJsonObject(request);
    action = readRuntimeAction(body);

    let result;
    try {
      result = await setFlowRuleState({ flowId: id, action });
    } catch (serviceError) {
      recordAuditSafely({
        actorId: actor.id,
        action: action === 'start' ? 'flow.runtime.start' : 'flow.runtime.stop',
        resourceType: 'flow',
        resourceId: id,
        success: false,
        metadata: {
          action,
          errorCode:
            serviceError instanceof ApiError ? serviceError.code : 'RUNTIME_CONTROL_FAILED',
        },
      });
      throw serviceError;
    }

    recordAuditSafely({
      actorId: actor.id,
      action: action === 'start' ? 'flow.runtime.start' : 'flow.runtime.stop',
      resourceType: 'flow',
      resourceId: id,
      success: true,
      nodeId: result.targetNodeId,
      metadata: {
        action: result.action,
        targetNodeId: result.targetNodeId,
        ruleId: result.ruleId,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
