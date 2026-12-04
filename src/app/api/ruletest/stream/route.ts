import { NextRequest, NextResponse } from 'next/server';
import { ApiError, apiErrorResponse, requireUser } from '@/lib/api';
import { assertSafeNodeDestination } from '@/lib/network';
import { getNodeWithAuthorization, NODE_COOKIE } from '@/lib/nodes';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 转发 eKuiper 试运行（rule test）的 SSE 输出。
 *
 * eKuiper 把试运行结果放在**独立端口**（POST /ruletest 返回的 port，默认 10081）的
 * /test/{id} 上，和 REST 的 9081 不是同一个端口，所以不能复用通用代理
 * （通用代理固定打到 node.baseUrl 且带 30s 超时，长连接会被截断）。
 *
 * 浏览器用 EventSource 同源访问本路由，cookie 鉴权即可。
 */
export async function GET(request: NextRequest) {
  try {
    await requireUser(request);

    const id = request.nextUrl.searchParams.get('id') ?? '';
    const port = Number(request.nextUrl.searchParams.get('port') ?? 0);

    if (!/^[A-Za-z0-9_-]{1,96}$/.test(id)) {
      throw new ApiError(400, 'Invalid rule test id', 'INVALID_TEST_ID');
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ApiError(400, 'Invalid rule test port', 'INVALID_TEST_PORT');
    }

    const selectedNodeId = request.cookies.get(NODE_COOKIE)?.value;
    const { node, authorization } = await getNodeWithAuthorization(selectedNodeId);

    const base = new URL(node.baseUrl);
    const target = new URL(`/test/${encodeURIComponent(id)}`, `${base.protocol}//${base.hostname}:${port}`);
    await assertSafeNodeDestination(target);

    const headers = new Headers({ accept: 'text/event-stream' });
    if (authorization) headers.set('authorization', authorization);

    const upstream = await fetch(target, {
      headers,
      cache: 'no-store',
      signal: request.signal,
      redirect: 'manual',
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      throw new ApiError(502, 'Unexpected redirect from eKuiper test stream', 'UPSTREAM_REDIRECT');
    }
    if (!upstream.ok || !upstream.body) {
      throw new ApiError(502, `eKuiper test stream failed (${upstream.status})`, 'RULE_TEST_STREAM_FAILED');
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
