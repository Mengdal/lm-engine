import { NextRequest } from 'next/server';
import { GET as runtimeNodesRoute } from '@/app/api/flows/[id]/deployment/runtime-nodes/route';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { query } from '@/lib/db';
import type { FlowRow } from '@/lib/flows/persistence/types';

jest.mock('@/lib/auth/session', () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock('@/lib/db', () => ({ query: jest.fn(), withTransaction: jest.fn() }));

const mockedGetUser = jest.mocked(getAuthenticatedUser);
const mockedQuery = jest.mocked(query);

const actor = {
  id: 'user-1',
  username: 'operator',
  role: 'USER' as const,
  mustChangePassword: false,
};

const FIXED_DATE = new Date('2026-01-03T00:00:00.000Z');

function buildFlowRow(): FlowRow {
  return {
    id: 'flow-1',
    name: 'Line monitor',
    description: null,
    target_node_id: 'node-1',
    created_by: 'user-1',
    created_at: FIXED_DATE,
    updated_at: FIXED_DATE,
  };
}

function buildDeploymentRow() {
  return {
    id: 'deploy-1',
    flow_id: 'flow-1',
    target_node_id: 'node-1',
    semantic_hash: 'hash-1',
    compiler_version: 1,
    rule_id: 'rule_flow-1',
    redacted_compiled_definition: { graph: { nodes: {}, topo: {} } },
    runtime_node_map: { 'sink-log': 'sink_ae16427c40eb' },
    status: 'succeeded',
    error: null,
    created_by: 'user-1',
    created_at: FIXED_DATE,
    revision_id: null,
  };
}

let flowRow: FlowRow | null;
let deploymentRow: ReturnType<typeof buildDeploymentRow> | null;

function request(id = 'flow-1') {
  return new NextRequest(`http://localhost/api/flows/${id}/deployment/runtime-nodes`, {
    method: 'GET',
  });
}

function routeParams(id = 'flow-1') {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  mockedGetUser.mockReset();
  mockedQuery.mockReset();
  flowRow = buildFlowRow();
  deploymentRow = buildDeploymentRow();
  mockedQuery.mockImplementation(async (text) => {
    const sql = String(text);
    if (sql.includes('FROM flows')) {
      return { rows: flowRow ? [flowRow] : [] } as unknown as Awaited<
        ReturnType<typeof query>
      >;
    }
    if (sql.includes('FROM flow_deployments')) {
      return { rows: deploymentRow ? [deploymentRow] : [] } as unknown as Awaited<
        ReturnType<typeof query>
      >;
    }
    return { rows: [] } as unknown as Awaited<ReturnType<typeof query>>;
  });
});

describe('GET /api/flows/:id/deployment/runtime-nodes', () => {
  it('returns 401 for unauthenticated requests', async () => {
    mockedGetUser.mockResolvedValueOnce(null);
    const response = await runtimeNodesRoute(request(), routeParams());
    expect(response.status).toBe(401);
    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('returns 404 for a missing flow', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    flowRow = null;
    const response = await runtimeNodesRoute(request(), routeParams());
    expect(response.status).toBe(404);
  });

  it('returns the deployed runtime node map and ids', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    const response = await runtimeNodesRoute(request(), routeParams());
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      runtimeNodeMap: { 'sink-log': 'sink_ae16427c40eb' },
      ruleId: 'rule_flow-1',
      targetNodeId: 'node-1',
    });
  });

  it('returns an empty map when the flow has no successful deployment', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    deploymentRow = null;
    const response = await runtimeNodesRoute(request(), routeParams());
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      runtimeNodeMap: {},
      ruleId: null,
      targetNodeId: null,
    });
  });
});
