import { NextRequest } from 'next/server';
import { POST as runtimeControl } from '@/app/api/flows/[id]/runtime/route';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { recordAuditSafely } from '@/lib/audit';
import { query } from '@/lib/db';
import { assertSafeNodeDestination } from '@/lib/network';
import type { FlowRow } from '@/lib/flows/persistence/types';

jest.mock('@/lib/auth/session', () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock('@/lib/audit', () => ({ recordAuditSafely: jest.fn() }));
jest.mock('@/lib/db', () => ({ query: jest.fn(), withTransaction: jest.fn() }));
jest.mock('@/lib/network', () => ({ assertSafeNodeDestination: jest.fn() }));

const mockedGetUser = jest.mocked(getAuthenticatedUser);
const mockedAudit = jest.mocked(recordAuditSafely);
const mockedQuery = jest.mocked(query);
const mockedAssertDestination = jest.mocked(assertSafeNodeDestination);

const actor = {
  id: 'user-1',
  username: 'operator',
  role: 'USER' as const,
  mustChangePassword: false,
};

const FIXED_DATE = new Date('2026-01-03T00:00:00.000Z');
const BASE_URL = 'http://edge-node:9081';

let flowFixture: FlowRow | null;
let nodeFixture: Record<string, unknown> | null;

function buildFlowRow(overrides?: Partial<FlowRow>): FlowRow {
  return {
    id: 'flow-1',
    name: 'Line monitor',
    description: null,
    target_node_id: 'node-1',
    created_by: 'user-1',
    created_at: FIXED_DATE,
    updated_at: FIXED_DATE,
    ...overrides,
  };
}

function buildNodeRow() {
  return {
    id: 'node-1',
    name: 'edge-node',
    base_url: BASE_URL,
    description: null,
    authorization_encrypted: null,
    is_default: true,
    status: 'ONLINE',
    version: '2.4.1',
    capabilities: {},
    last_checked_at: null,
    last_error: null,
    created_at: FIXED_DATE,
    updated_at: FIXED_DATE,
  };
}

const mockFetch = jest.fn();

function controlRequest(
  body: unknown,
  id = 'flow-1',
  origin = 'http://localhost',
  contentType = 'application/json',
) {
  return new NextRequest(`http://localhost/api/flows/${id}/runtime`, {
    method: 'POST',
    headers: { origin, 'content-type': contentType },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function routeParams(id = 'flow-1') {
  return { params: Promise.resolve({ id }) };
}

function auditEvents() {
  return mockedAudit.mock.calls.map((call) => call[0]);
}

beforeEach(() => {
  mockedGetUser.mockReset();
  mockedAudit.mockReset();
  mockedQuery.mockReset();
  mockedAssertDestination.mockReset();
  mockedAssertDestination.mockResolvedValue(undefined);
  mockFetch.mockReset();
  global.fetch = mockFetch as unknown as typeof fetch;

  flowFixture = buildFlowRow();
  nodeFixture = buildNodeRow();

  mockFetch.mockResolvedValue(new Response('ok', { status: 200 }));

  mockedQuery.mockImplementation(async (text) => {
    const sql = String(text);
    if (sql.includes('FROM flows')) {
      return { rows: flowFixture ? [flowFixture] : [] } as unknown as Awaited<
        ReturnType<typeof query>
      >;
    }
    if (sql.includes('FROM managed_nodes')) {
      return { rows: nodeFixture ? [nodeFixture] : [] } as unknown as Awaited<
        ReturnType<typeof query>
      >;
    }
    return { rows: [] } as unknown as Awaited<ReturnType<typeof query>>;
  });
});

describe('POST /api/flows/:id/runtime', () => {
  it('rejects cross-origin requests before authentication', async () => {
    const response = await runtimeControl(
      controlRequest({ action: 'stop' }, 'flow-1', 'https://evil.test'),
      routeParams(),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'ORIGIN_REJECTED', message: 'Request origin is not allowed' },
    });
    expect(mockedGetUser).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockedAudit).not.toHaveBeenCalled();
  });

  it('returns 401 for unauthenticated requests without touching the engine', async () => {
    mockedGetUser.mockResolvedValueOnce(null);

    const response = await runtimeControl(controlRequest({ action: 'stop' }), routeParams());

    expect(response.status).toBe(401);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockedAudit).not.toHaveBeenCalled();
  });

  it('rejects an invalid action without touching the engine', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);

    const response = await runtimeControl(controlRequest({ action: 'pause' }), routeParams());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'INVALID_RUNTIME_ACTION', message: 'Action must be "start" or "stop"' },
    });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockedAudit).not.toHaveBeenCalled();
  });

  it('rejects unknown body fields without touching the engine', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);

    const response = await runtimeControl(
      controlRequest({ action: 'stop', url: 'http://evil.test' }),
      routeParams(),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'INVALID_RUNTIME_REQUEST',
        message: 'Field "url" cannot be used for runtime control',
      },
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns 404 for a missing flow without touching the engine', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    flowFixture = null;

    const response = await runtimeControl(
      controlRequest({ action: 'stop' }, 'missing'),
      routeParams('missing'),
    );

    expect(response.status).toBe(404);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns 409 when the flow has no target node', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    flowFixture = buildFlowRow({ target_node_id: null });

    const response = await runtimeControl(controlRequest({ action: 'start' }), routeParams());

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'NODE_REQUIRED', message: 'Add an eKuiper node first' },
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('stops the deterministic rule and audits safe identifiers', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);

    const response = await runtimeControl(controlRequest({ action: 'stop' }), routeParams());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      action: 'stop',
      targetNodeId: 'node-1',
      ruleId: 'flow-1',
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe(`${BASE_URL}/rules/flow-1/stop`);
    expect(init.method).toBe('POST');
    expect(auditEvents()).toEqual([
      expect.objectContaining({
        action: 'flow.runtime.stop',
        resourceType: 'flow',
        resourceId: 'flow-1',
        success: true,
        nodeId: 'node-1',
        metadata: { action: 'stop', targetNodeId: 'node-1', ruleId: 'flow-1' },
      }),
    ]);
  });

  it('starts the deterministic rule and audits safe identifiers', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);

    const response = await runtimeControl(controlRequest({ action: 'start' }), routeParams());

    expect(response.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0] as [URL];
    expect(String(url)).toBe(`${BASE_URL}/rules/flow-1/start`);
    expect(auditEvents()).toEqual([
      expect.objectContaining({
        action: 'flow.runtime.start',
        success: true,
        metadata: { action: 'start', targetNodeId: 'node-1', ruleId: 'flow-1' },
      }),
    ]);
  });

  it('maps an engine "rule not found" to 404 and audits the failure', async () => {
    mockedGetUser.mockResolvedValueOnce(actor);
    mockFetch.mockResolvedValueOnce(
      new Response('{"error":1000,"message":"Rule flow-1 not found"}', { status: 400 }),
    );

    const response = await runtimeControl(controlRequest({ action: 'stop' }), routeParams());

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'EKRULE_NOT_FOUND', message: 'eKuiper rule was not found' },
    });
    expect(auditEvents()).toEqual([
      expect.objectContaining({
        action: 'flow.runtime.stop',
        success: false,
        metadata: { action: 'stop', errorCode: 'EKRULE_NOT_FOUND' },
      }),
    ]);
  });
});
