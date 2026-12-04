import { NextRequest, NextResponse } from 'next/server';
import { ApiError, apiErrorResponse, requireUser } from '@/lib/api';
import { getLatestSuccessfulDeployment } from '@/lib/flows/deployments/deployment-repository';
import { getFlow } from '@/lib/flows/persistence/flow-repository';

export const dynamic = 'force-dynamic';

/**
 * Read-only runtime id map for one flow's latest successful deployment.
 *
 * The live-output viewer needs the compiled runtime id of the selected
 * log-sink node to pick its trace spans. The deployment summary
 * (`/deployment`) deliberately carries only user-facing identifiers, so
 * this dedicated route exposes the map (authoring node id -> runtime id)
 * for the deployed rule. It is read-only and exposes no compiled config,
 * credentials, base URLs, or arbitrary engine paths.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireUser(request);
    const { id } = await params;
    const flow = await getFlow(id);
    if (!flow) {
      throw new ApiError(404, 'Flow not found', 'FLOW_NOT_FOUND');
    }
    const deployment = await getLatestSuccessfulDeployment(flow.id, flow.targetNodeId);
    return NextResponse.json({
      runtimeNodeMap: deployment?.runtimeNodeMap ?? {},
      ruleId: deployment?.ruleId ?? null,
      targetNodeId: deployment?.targetNodeId ?? null,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
