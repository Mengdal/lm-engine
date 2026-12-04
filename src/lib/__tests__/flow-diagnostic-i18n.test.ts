import { createTranslator } from '@/lib/i18n';
import enUS from '@/locales/en-US';
import zhCN from '@/locales/zh-CN';
import { flowDiagnosticText } from '@/lib/flows/i18n/diagnostic-text';

const t = createTranslator(zhCN, enUS);

describe('flowDiagnosticText', () => {
  it('localizes a required-property diagnostic from its structured fields', () => {
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_REQUIRED_PROPERTY_MISSING',
        severity: 'error',
        message:
          'Flow node "f87da490-42bc-4522-b25d-5a4bd9869819" is missing required property "url".',
        nodeId: 'f87da490-42bc-4522-b25d-5a4bd9869819',
        propertyPath: 'config.url',
      }),
    ).toBe('节点 “f87da490-42bc-4522-b25d-5a4bd9869819” 缺少必填属性 “url”。');
  });

  it('localizes structural and cycle diagnostics', () => {
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_SELF_EDGE_UNSUPPORTED',
        severity: 'error',
        message: 'self edge',
        nodeId: 'n1',
        edgeId: 'e1',
      }),
    ).toBe('边 “e1” 是节点 “n1” 的自环，不支持。');
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_CYCLE_UNSUPPORTED',
        severity: 'error',
        message: 'cycle',
      }),
    ).toBe('流程存在环，不支持。');
  });

  it('falls back to the server message for unmapped codes and missing fields', () => {
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_SOMETHING_NEW',
        severity: 'error',
        message: 'raw server text',
      }),
    ).toBe('raw server text');
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_REQUIRED_PROPERTY_MISSING',
        severity: 'error',
        message: 'raw server text',
      }),
    ).toBe('raw server text');
  });

  it('keeps the precise compiler shape failure instead of saying unknown type', () => {
    expect(
      flowDiagnosticText(t, {
        code: 'FLOW_UNKNOWN_NODE_TYPE',
        severity: 'error',
        message:
          'Flow node "pick-fields" is outside the supported shape: only switch nodes may fan out and only window nodes may fan in, so this operator needs exactly one input and one output.',
        nodeId: 'pick-fields',
      }),
    ).toBe(
      '节点 “pick-fields” 的连接形状不受支持：只有 switch 节点可以分叉、window 节点可以合流，其他算子必须恰好一个输入和一个输出。',
    );
  });

});
