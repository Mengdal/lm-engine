/**
 * @jest-environment jsdom
 */

import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { I18nProvider, useI18n } from '@/lib/i18n';
import { LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n/config';
import { useFlowEditorStore } from '@/stores/flow-editor-store';
import { FlowCommandPalette } from '../command/flow-command-palette';
import { FlowDeployDialog } from '../deploy/deploy-dialog';
import { RevisionDiff } from '../history/revision-diff';
import { RevisionHistory } from '../history/revision-history';
import { FlowSettingsPanel } from '../inspector/flow-settings-panel';
import { FlowValidationBar } from '../panels/flow-validation-bar';
import { RuntimePanel } from '../panels/runtime-panel';
import { FlowStudioHeader } from '../shell/flow-studio-header';
import { QuickNodePicker } from '../palette/quick-node-picker';

if (typeof globalThis.structuredClone === 'undefined') {
  globalThis.structuredClone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
}
// Load NodeInspector after structuredClone is defined in JSDOM.
const { NodeInspector } = require('../inspector/node-inspector') as typeof import('../inspector/node-inspector');
const { NodePalette } = require('../palette/node-palette') as typeof import('../palette/node-palette');
const { memorySourceDefinition } = require('@/lib/flows/registry/builtins/memory') as typeof import('@/lib/flows/registry/builtins/memory');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// cmdk relies on ResizeObserver and Element.prototype.scrollIntoView in JSDOM.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (typeof window !== 'undefined' && !window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

const mounted: { container: HTMLElement; root: Root }[] = [];

function LocaleHarness({ children }: { children: React.ReactNode }) {
  const { locale, setLocale } = useI18n();
  return (
    <div>
      <button
        type="button"
        data-testid="test-switch-locale"
        onClick={() => setLocale(locale === 'en-US' ? 'zh-CN' : 'en-US')}
      >
        {locale}
      </button>
      {children}
    </div>
  );
}

async function renderWithLocale(
  element: React.ReactElement,
  initialLocale: Locale = 'en-US',
): Promise<HTMLElement> {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, initialLocale);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  await act(async () => {
    root.render(
      <I18nProvider>
        <LocaleHarness>{element}</LocaleHarness>
      </I18nProvider>,
    );
  });
  return container;
}

afterEach(async () => {
  await act(async () => {
    for (const entry of mounted.splice(0)) {
      entry.root.unmount();
      entry.container.remove();
    }
  });
  window.localStorage.removeItem(LOCALE_STORAGE_KEY);
  useFlowEditorStore.setState({ document: null, selectedNodeIds: [], selectedEdgeIds: [] });
  jest.restoreAllMocks();
});

describe('Flow Studio localized visible labels and controls', () => {
  it('renders visible Deploy button text (not just aria-label) in both locales and updates when switching locale', async () => {
    const container = await renderWithLocale(
      <FlowStudioHeader
        flowName="Demo Flow"
        saveState="Saved"
        deployDisabled={true}
      />,
      'en-US',
    );

    const header = container.querySelector('[data-testid="flow-studio-header"]')!;
    const deployBtn = header.querySelector('button') as HTMLButtonElement;
    expect(deployBtn).not.toBeNull();
    expect(deployBtn.disabled).toBe(true);
    expect(deployBtn.getAttribute('aria-label')).toBe('Deploy flow');
    expect(deployBtn.textContent?.trim()).toBe('Deploy');

    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    expect(deployBtn.getAttribute('aria-label')).toBe('部署流程');
    expect(deployBtn.textContent?.trim()).toBe('部署');
  });

  it('closes the quick node picker on Escape even after focus leaves the search input', async () => {
    const onClose = jest.fn();
    const container = await renderWithLocale(
      <QuickNodePicker
        definitions={[memorySourceDefinition]}
        position={{ x: 40, y: 40 }}
        onSelect={() => {}}
        onClose={onClose}
      />,
      'en-US',
    );
    expect(container.querySelector('[data-testid="quick-node-picker"]')).not.toBeNull();
    const search = container.querySelector(
      '[data-testid="quick-node-picker-search"]',
    ) as HTMLInputElement | null;
    expect(search).not.toBeNull();
    await act(async () => {
      search!.blur();
    });
    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes the quick node picker on an outside pointer-down but keeps inside clicks', async () => {
    const onClose = jest.fn();
    const container = await renderWithLocale(
      <QuickNodePicker
        definitions={[memorySourceDefinition]}
        position={{ x: 40, y: 40 }}
        onSelect={() => {}}
        onClose={onClose}
      />,
      'en-US',
    );
    const picker = container.querySelector('[data-testid="quick-node-picker"]')!;
    await act(async () => {
      picker.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders a localized Back to flows control and calls onBack', async () => {
    const onBack = jest.fn();
    const enContainer = await renderWithLocale(
      <FlowStudioHeader
        flowName="Demo Flow"
        saveState="Saved"
        deployDisabled={false}
        onBack={onBack}
      />,
      'en-US',
    );
    const backBtn = enContainer.querySelector(
      '[data-testid="flow-back-button"]',
    ) as HTMLButtonElement | null;
    expect(backBtn).not.toBeNull();
    expect(backBtn?.getAttribute('aria-label')).toBe('Back to flows');
    await act(async () => {
      backBtn!.click();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    const zhContainer = await renderWithLocale(
      <FlowStudioHeader
        flowName="Demo Flow"
        saveState="已保存"
        deployDisabled={false}
        onBack={() => {}}
      />,
      'zh-CN',
    );
    expect(
      zhContainer
        .querySelector('[data-testid="flow-back-button"]')
        ?.getAttribute('aria-label'),
    ).toBe('返回流程列表');
  });

  it('renders Pause/Resume runtime controls and calls the matching handler', async () => {
    const onPause = jest.fn();
    const pauseContainer = await renderWithLocale(
      <FlowStudioHeader
        flowName="Demo Flow"
        saveState="Saved"
        deployDisabled={false}
        runtimeState="running"
        runtimeLabel="Runtime: running"
        onPause={onPause}
      />,
      'en-US',
    );

    const pauseBtn = pauseContainer.querySelector(
      '[data-testid="flow-runtime-control"]',
    ) as HTMLButtonElement | null;
    expect(pauseBtn).not.toBeNull();
    expect(pauseBtn?.getAttribute('aria-label')).toBe('Pause flow');
    expect(pauseBtn?.textContent?.trim()).toBe('Pause');
    expect(pauseBtn?.getAttribute('data-runtime-action')).toBe('pause');
    await act(async () => {
      pauseBtn!.click();
    });
    expect(onPause).toHaveBeenCalledTimes(1);

    const onResume = jest.fn();
    const resumeContainer = await renderWithLocale(
      <FlowStudioHeader
        flowName="Demo Flow"
        saveState="Saved"
        deployDisabled={false}
        runtimeState="stopped"
        runtimeLabel="运行状态：已停止"
        onResume={onResume}
      />,
      'zh-CN',
    );

    const resumeBtn = resumeContainer.querySelector(
      '[data-testid="flow-runtime-control"]',
    ) as HTMLButtonElement | null;
    expect(resumeBtn).not.toBeNull();
    expect(resumeBtn?.getAttribute('aria-label')).toBe('恢复流程');
    expect(resumeBtn?.textContent?.trim()).toBe('恢复');
    expect(resumeBtn?.getAttribute('data-runtime-action')).toBe('resume');
    await act(async () => {
      resumeBtn!.click();
    });
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('renders the validation action bar in both locales and runs validation on click', async () => {
    const onValidate = jest.fn();
    const container = await renderWithLocale(
      <FlowValidationBar
        clientDiagnostics={[]}
        validation={{ phase: 'idle', diagnostics: [], error: null }}
        onValidate={onValidate}
      />,
      'en-US',
    );

    const runBtn = container.querySelector('[data-testid="flow-validation-run"]') as HTMLButtonElement;
    expect(runBtn.textContent?.trim()).toBe('Validation');
    await act(async () => {
      runBtn.click();
    });
    expect(onValidate).toHaveBeenCalledTimes(1);

    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    expect(runBtn.textContent?.trim()).toBe('校验');
  });

  it('shows the running state while validation is in flight', async () => {
    const container = await renderWithLocale(
      <FlowValidationBar
        clientDiagnostics={[]}
        validation={{ phase: 'loading', diagnostics: [], error: null }}
        onValidate={() => {}}
      />,
      'en-US',
    );

    const runBtn = container.querySelector('[data-testid="flow-validation-run"]') as HTMLButtonElement;
    expect(runBtn.disabled).toBe(true);
    expect(
      container.querySelector('[data-testid="flow-validation-status"]')?.textContent,
    ).toBe('Validating…');
  });

  it('renders inline server validation status and diagnostic details in both locales', async () => {
    const diagnostic = {
      code: 'FLOW_TEST',
      severity: 'error' as const,
      message: 'Broken flow',
    };
    const container = await renderWithLocale(
      <FlowValidationBar
        clientDiagnostics={[]}
        validation={{ phase: 'invalid', diagnostics: [diagnostic], error: null }}
        onValidate={() => {}}
      />,
      'en-US',
    );

    const status = container.querySelector('[data-testid="flow-validation-status"]');
    expect(status?.textContent).toBe('Server: invalid (1)');
    expect(status?.getAttribute('title')).toContain('FLOW_TEST: Broken flow');

    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    expect(
      container.querySelector('[data-testid="flow-validation-status"]')?.textContent,
    ).toBe('服务端：未通过 (1)');
  });

  it('renders NodeInspector headings, field labels, and delete button in both locales while preserving state', async () => {
    useFlowEditorStore.getState().loadDocument({
      apiVersion: 'flow.ekuiper-manager.io/v1alpha1',
      metadata: {
        id: 'flow-1',
        name: 'Flow 1',
      },
      spec: {
        nodes: [
          {
            id: 'node-1',
            type: 'memory-source',
            typeVersion: 1,
            name: 'Source A',
            config: { topic: 'events/raw' },
          },
        ],
        edges: [],
      },
      layout: {
        nodes: { 'node-1': { x: 10, y: 20 } },
      },
    });
    useFlowEditorStore.getState().setSelection({ nodeIds: ['node-1'], edgeIds: [] });

    const container = await renderWithLocale(<NodeInspector />, 'en-US');
    const inspector = container.querySelector('[data-testid="node-inspector"]')!;
    const deleteBtn = container.querySelector('[data-testid="node-inspector-delete"]')!;
    const nameInput = container.querySelector('[data-testid="node-inspector-name-input"]') as HTMLInputElement;

    expect(inspector.querySelector('h2')?.textContent?.trim()).toBe('Inspector');
    expect(inspector.textContent).toContain('Display name');
    expect(inspector.textContent).toContain('Memory Source');
    expect(inspector.textContent).toContain('Topic');
    expect(deleteBtn.textContent?.trim()).toBe('Delete node');
    expect(nameInput.value).toBe('Source A');

    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    expect(inspector.querySelector('h2')?.textContent?.trim()).toBe('检查器');
    expect(inspector.textContent).toContain('显示名称');
    expect(inspector.textContent).toContain('内存源');
    expect(inspector.textContent).toContain('主题');
    expect(deleteBtn.textContent?.trim()).toBe('删除节点');
    expect(nameInput.value).toBe('Source A');
  });

  it('hides the deprecated MQTT connection alias while keeping current fields editable', async () => {
    useFlowEditorStore.getState().loadDocument({
      apiVersion: 'flow.ekuiper-manager.io/v1alpha1',
      metadata: { id: 'flow-1', name: 'Flow 1' },
      spec: {
        nodes: [
          {
            id: 'node-mqtt',
            type: 'mqtt-source',
            typeVersion: 1,
            name: 'MQTT A',
            config: { topic: 'events/#', confKey: 'shared', connectionSelector: 'legacy-conn' },
          },
        ],
        edges: [],
      },
      layout: { nodes: { 'node-mqtt': { x: 0, y: 0 } } },
    });
    useFlowEditorStore.getState().setSelection({ nodeIds: ['node-mqtt'], edgeIds: [] });

    // Dynamic select providers fetch option lists; JSDOM has no fetch.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [],
    })) as unknown as typeof fetch;
    try {
      const container = await renderWithLocale(<NodeInspector />, 'en-US');
      expect(container.textContent).not.toContain('Legacy shared connection');
      expect(container.textContent).toContain('Connection name');
      expect(container.textContent).toContain('Topic');
      // The saved alias is preserved for the compiler fallback; only its editor is hidden.
      expect(useFlowEditorStore.getState().document?.spec.nodes[0].config).toMatchObject({
        connectionSelector: 'legacy-conn',
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('localizes palette categories, node names, and node descriptions', async () => {
    const container = await renderWithLocale(
      <NodePalette definitions={[memorySourceDefinition]} />,
      'en-US',
    );
    expect(container.textContent).toContain('Sources');
    expect(container.textContent).toContain('Memory Source');
    expect(container.textContent).toContain('Read events from an in-memory topic.');

    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    expect(container.textContent).toContain('数据源');
    expect(container.textContent).toContain('内存源');
    expect(container.textContent).toContain('从内存主题读取事件。');
  });

  it('renders FlowDeployDialog headings and summary labels in both locales', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ valid: true, diagnostics: [] }),
    }) as unknown as typeof fetch;

    try {
      await renderWithLocale(
        <FlowDeployDialog
          open={true}
          flowId="flow-1"
          flowName="Telemetry Flow"
          targetName="Edge-01"
          targetNodeId="node-1"
          semanticHash="abcdef1234567890"
          semanticDirty={false}
          layoutDirty={false}
          onClose={() => {}}
        />,
        'zh-CN',
      );

      const dialog = document.body.querySelector('[data-testid="flow-deploy-dialog"]')!;
      expect(dialog).not.toBeNull();
      expect(dialog.textContent).toContain('部署流程');
      expect(dialog.textContent).toContain('目标');
      expect(dialog.textContent).toContain('语义哈希');
      expect(dialog.textContent).toContain('语义');
      expect(dialog.textContent).toContain('布局');
      expect(dialog.textContent).toContain('仅布局变更不会影响已部署的运行时。');
      expect(dialog.textContent).toContain('服务端校验');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('renders RuntimePanel empty, error, and no-message states in both locales', async () => {
    const emptyContainer = await renderWithLocale(
      <RuntimePanel runtime={null} hasDeployment={false} isLoading={false} isError={false} />,
      'en-US',
    );
    expect(emptyContainer.querySelector('h3')?.textContent?.trim()).toBe('Runtime');
    expect(
      emptyContainer.querySelector('[data-testid="flow-runtime-panel-empty"]')?.textContent?.trim(),
    ).toBe('Deploy the flow to see live runtime status.');

    const errorContainer = await renderWithLocale(
      <RuntimePanel runtime={null} hasDeployment={true} isLoading={false} isError={true} />,
      'zh-CN',
    );
    expect(errorContainer.querySelector('h3')?.textContent?.trim()).toBe('运行状态');
    expect(
      errorContainer.querySelector('[data-testid="flow-runtime-panel-error"]')?.textContent?.trim(),
    ).toBe('无法读取运行状态。');

    const noMsgContainer = await renderWithLocale(
      <RuntimePanel
        runtime={{
          flowId: 'flow-1',
          targetNodeId: 'node-1',
          ruleId: 'rule-1',
          deploymentId: 'dep-1',
          deployed: true,
          desiredState: 'running',
          actualState: 'running',
          message: null,
          messageKey: null,
          checkedAt: '2026-01-01T00:00:00Z',
        }}
        hasDeployment={true}
        isLoading={false}
        isError={false}
      />,
      'zh-CN',
    );
    expect(
      noMsgContainer.querySelector('[data-testid="flow-runtime-panel-message-empty"]')?.textContent?.trim(),
    ).toBe('没有运行消息。');
  });

  it('allows searching and invoking the Deploy command in both English and Chinese in FlowCommandPalette', async () => {
    const onDeploy = jest.fn();
    const onOpenChange = jest.fn();
    const container = await renderWithLocale(
      <FlowCommandPalette
        open={true}
        onOpenChange={onOpenChange}
        canAddNode={true}
        onAddNode={() => {}}
        canDeploy={true}
        onDeploy={onDeploy}
        panelsAvailable={true}
        onShowValidation={() => {}}
        historyOpen={false}
        onToggleHistory={() => {}}
        canFitView={true}
        onFitView={() => {}}
      />,
      'en-US',
    );

    const input = document.body.querySelector(
      '[data-testid="flow-command-palette-input"]',
    ) as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'Deploy flow');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const deployItemEn = document.body.querySelector(
      '[data-testid="flow-command-deploy"]',
    ) as HTMLElement | null;
    expect(deployItemEn).not.toBeNull();
    expect(deployItemEn?.textContent?.trim()).toBe('Deploy flow');

    // Switch to zh-CN and search by Chinese label
    const switchBtn = container.querySelector('[data-testid="test-switch-locale"]') as HTMLButtonElement;
    await act(async () => {
      switchBtn.click();
    });

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '部署流程');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const deployItemZh = document.body.querySelector(
      '[data-testid="flow-command-deploy"]',
    ) as HTMLElement | null;
    expect(deployItemZh).not.toBeNull();
    expect(deployItemZh?.textContent?.trim()).toBe('部署流程');

    await act(async () => {
      deployItemZh!.click();
    });
    expect(onDeploy).toHaveBeenCalledTimes(1);
  });

  it('renders RevisionDiff and FlowSettingsPanel labels in both locales', async () => {
    const container = await renderWithLocale(
      <div>
        <FlowSettingsPanel />
        <RevisionDiff
          changes={[
            {
              kind: 'options-changed',
              changes: [
                {
                  path: 'qos',
                  before: 0,
                  after: 'x'.repeat(120),
                },
              ],
            },
          ]}
        />
      </div>,
      'zh-CN',
    );

    expect(container.textContent).toContain('流程设置');
    expect(container.textContent).toContain('未加载流程。');
    expect(container.textContent).toContain('流程规则选项已变更');
    expect(container.textContent).toContain('显示完整值');
  });

  it('renders FLOW_SOURCENAME_DECODE_WARNING as non-blocking amber warning across NodeInspector and FlowDeployDialog', async () => {
    const warning = {
      code: 'FLOW_SOURCENAME_DECODE_WARNING',
      severity: 'warning' as const,
      nodeId: 'node-source-1',
      propertyPath: 'stream',
      message: 'eKuiper 2.4.2 graph rules referencing saved streams via sourceName may emit empty objects `{}`.',
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/flows/options/')) {
        return {
          ok: true,
          json: async () => ({ options: [] }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ valid: true, diagnostics: [warning] }),
      } as Response;
    }) as unknown as typeof fetch;

    try {
      useFlowEditorStore.getState().loadDocument({
        apiVersion: 'flow.ekuiper-manager.io/v1alpha1',
        metadata: { id: 'flow-warn', name: 'Warn Flow' },
        spec: {
          nodes: [
            {
              id: 'node-source-1',
              type: 'stream-source',
              typeVersion: 1,
              name: 'Saved Stream',
              config: { stream: 'telemetry_stream', connector: 'memory' },
            },
          ],
          edges: [],
        },
        layout: { nodes: { 'node-source-1': { x: 0, y: 0 } } },
      });
      useFlowEditorStore.getState().setSelection({ nodeIds: ['node-source-1'], edgeIds: [] });

      const inspectorContainer = await renderWithLocale(<NodeInspector diagnostics={[warning]} />, 'en-US');
      const inspectorDiag = inspectorContainer.querySelector('[data-testid="node-inspector-diagnostic"]');
      expect(inspectorDiag?.getAttribute('data-severity')).toBe('warning');
      expect(inspectorDiag?.className).toContain('amber');
      expect(inspectorDiag?.textContent).toContain('FLOW_SOURCENAME_DECODE_WARNING');

      await renderWithLocale(
        <FlowDeployDialog
          open={true}
          flowId="flow-warn"
          flowName="Warn Flow"
          targetName="Edge-242"
          targetNodeId="node-1"
          semanticHash="abcdef1234567890"
          semanticDirty={false}
          layoutDirty={false}
          onClose={() => {}}
        />,
        'en-US',
      );
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      const deployDiag = document.body.querySelector('[data-testid="flow-deploy-validation-diagnostic"]');
      expect(deployDiag?.getAttribute('data-severity')).toBe('warning');
      expect(deployDiag?.className).toContain('amber');
      const confirmBtn = document.body.querySelector('[data-testid="flow-deploy-confirm"]') as HTMLButtonElement | null;
      expect(confirmBtn?.disabled).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('localizes revision history content and its empty-state labels', async () => {
    const originalFetch = globalThis.fetch;
    const responses: Record<string, unknown> = {
      '/api/flows/flow-history/revisions': {
        revisions: [
          {
            revisionNumber: 1,
            semanticHash: 'semantic-1',
            layoutHash: 'layout-1',
            createdAt: '2026-01-02T03:04:05Z',
            message: null,
          },
        ],
      },
      '/api/flows/flow-history/revisions/1': {
        revision: {
          revisionNumber: 1,
          semanticDocument: { nodes: [], edges: [] },
        },
      },
    };
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      const body = responses[url];
      return {
        ok: body !== undefined,
        status: body !== undefined ? 200 : 404,
        json: async () => body ?? { error: { message: 'not found' } },
      } as Response;
    }) as typeof fetch;
    try {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const container = await renderWithLocale(
        <QueryClientProvider client={queryClient}>
          <RevisionHistory
            flowId="flow-history"
            currentSpec={{ nodes: [], edges: [] } as never}
          />
        </QueryClientProvider>,
        'zh-CN',
      );
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(container.querySelector('h3')?.textContent).toBe('历史');
      expect(container.textContent).toContain('修订 1');
      expect(container.textContent).toContain('当前草稿');
      expect(container.textContent).toContain('显示从 修订 1 到 当前草稿 的语义变更');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });


  it('renames the flow by clicking the header name', async () => {
    const onRenameFlow = jest.fn().mockResolvedValue(undefined);
    const container = await renderWithLocale(
      <FlowStudioHeader
        flowName="Old name"
        onRenameFlow={onRenameFlow}
        saveState="Saved"
        deployDisabled={false}
      />,
      'zh-CN',
    );

    const nameButton = container.querySelector(
      '[data-testid="flow-name-button"]',
    ) as HTMLButtonElement | null;
    expect(nameButton).not.toBeNull();
    await act(async () => {
      nameButton!.click();
    });

    const input = container.querySelector(
      '[data-testid="flow-name-input"]',
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(input, '新名称');
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      input!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
        }),
      );
      await Promise.resolve();
    });

    expect(onRenameFlow).toHaveBeenCalledWith('新名称');
  });

});
