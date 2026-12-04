/**
 * @jest-environment jsdom
 */

import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { I18nProvider } from '@/lib/i18n';
import { LiveOutputDialog } from '../panels/live-output-dialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

interface FetchCall {
  url: string;
  method: string;
  body: unknown;
}

const mounted: { container: HTMLElement; root: Root }[] = [];
let calls: FetchCall[] = [];
let ruleStatus = 'running';
let ruleTrace = true;
let traceIds: string[] = ['trace-1'];
let originalFetch: typeof fetch;

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as Response;
}

beforeEach(() => {
  calls = [];
  ruleStatus = 'running';
  ruleTrace = true;
  traceIds = ['trace-1'];
  originalFetch = global.fetch;
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    let body: unknown = null;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body) as unknown;
      } catch {
        body = init.body;
      }
    }
    calls.push({ url, method, body });
    if (url.endsWith('/status')) return jsonResponse({ status: ruleStatus });
    if (url.includes('/trace/rule/')) return jsonResponse(traceIds);
    if (url.endsWith('/trace/trace-1')) {
      return jsonResponse({
        name: 'trace',
        ChildSpan: [
          {
            name: 'sink_log_0_transform',
            traceID: 'trace-1',
            startTime: '2026-12-04T10:00:00.000Z',
            attribute: { data: '{"temperature":24,"node":"modbus-sim"}' },
          },
        ],
      });
    }
    if (url.endsWith('/rules/rule-1')) {
      return jsonResponse({ id: 'rule-1', graph: { nodes: {}, topo: {} }, trace: ruleTrace });
    }
    return jsonResponse({});
  }) as unknown as typeof fetch;
});

afterEach(async () => {
  await act(async () => {
    for (const entry of mounted.splice(0)) {
      entry.root.unmount();
      entry.container.remove();
    }
  });
  global.fetch = originalFetch;
  document.body.innerHTML = '';
  jest.restoreAllMocks();
});

async function renderDialog(props: Partial<React.ComponentProps<typeof LiveOutputDialog>> = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  await act(async () => {
    root.render(
      <I18nProvider>
        <LiveOutputDialog
          open={true}
          onClose={() => {}}
          targetNodeId="node-1"
          ruleId="rule-1"
          runtimeNodeId="sink_log"
          nodeName="Log"
          {...props}
        />
      </I18nProvider>,
    );
  });
  return container;
}

async function flushAsyncWork(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

describe('LiveOutputDialog', () => {
  it('asks the user to deploy when the flow has no deployment', async () => {
    await renderDialog({ targetNodeId: null, ruleId: null, runtimeNodeId: null });
    expect(document.body.textContent).toContain('Deploy the flow');
    expect(calls).toHaveLength(0);
  });

  it('explains that a stopped flow must be resumed without starting tracing', async () => {
    ruleStatus = 'stopped';
    await renderDialog();
    await flushAsyncWork();
    expect(document.body.textContent).toContain('not running');
    expect(calls.some((call) => call.url.endsWith('/trace/start'))).toBe(false);
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);
  });

  it('shows records that reach the sink while tracing', async () => {
    await renderDialog();
    await flushAsyncWork();
    const records = document.body.querySelectorAll(
      '[data-testid="flow-live-output-record"]',
    );
    expect(records).toHaveLength(1);
    expect(records[0].textContent).toContain('temperature');
    expect(calls.some((call) => call.url.endsWith('/trace/start'))).toBe(true);
  });

  it('stops sampling on unmount and starts it again for a new viewer', async () => {
    await renderDialog();
    await flushAsyncWork();
    const first = mounted.shift();
    expect(first).toBeDefined();
    await act(async () => {
      first!.root.unmount();
      first!.container.remove();
    });
    expect(calls.at(-1)?.url).toContain('/trace/stop');
    const stopIndex = calls.length - 1;

    await renderDialog();
    await flushAsyncWork();
    expect(
      calls
        .slice(stopIndex + 1)
        .some((call) => call.url.endsWith('/trace/start')),
    ).toBe(true);
    expect(
      document.body.querySelectorAll('[data-testid="flow-live-output-record"]'),
    ).toHaveLength(1);
  });

  it('enables tracing once when the deployed rule does not have it', async () => {
    ruleTrace = false;
    await renderDialog();
    await flushAsyncWork();
    const put = calls.find((call) => call.method === 'PUT');
    expect(put).toBeDefined();
    expect(put?.body).toMatchObject({ id: 'rule-1', trace: true });
    expect(document.body.textContent).toContain('restart');
  });
});
