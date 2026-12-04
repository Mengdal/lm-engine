import { createCatalog } from '@/lib/i18n/translate';
import enUS from '@/locales/en-US';
import zhCN from '@/locales/zh-CN';
import {
  flowCategoryLabel,
  flowNodeDescription,
  flowNodeName,
  flowPortLabel,
  flowPropertyDescription,
  flowPropertyLabel,
  localizeFlowProperties,
} from '@/lib/flows/i18n/node-text';
import { aggregateDefinition } from '@/lib/flows/registry/builtins/aggregate';
import { funcDefinition } from '@/lib/flows/registry/builtins/script';
import { memorySourceDefinition } from '@/lib/flows/registry/builtins/memory';
import { streamSourceDefinition } from '@/lib/flows/registry/builtins/stream-source';

const catalog = createCatalog({ 'en-US': enUS, 'zh-CN': zhCN });
const en = catalog['en-US'];
const zh = catalog['zh-CN'];

describe('flow node catalog localization', () => {
  test('localizes node names and descriptions while keeping English intact', () => {
    expect(flowNodeName(zh, streamSourceDefinition)).toBe('流数据源');
    expect(flowNodeDescription(zh, streamSourceDefinition)).toBe(
      '从已配置的流读取事件。',
    );
    expect(flowNodeName(en, streamSourceDefinition)).toBe('Stream Source');
    expect(flowNodeDescription(en, streamSourceDefinition)).toBe(
      'Read events from an existing configured stream.',
    );
  });

  test('prefers node-specific property labels over the shared wording', () => {
    const aggregateFields = aggregateDefinition.properties[0];
    const funcExpression = funcDefinition.properties[0];
    expect(flowPropertyLabel(zh, 'aggregate', aggregateFields)).toBe('聚合函数');
    expect(flowPropertyLabel(zh, 'func', funcExpression)).toBe('函数调用');
    // Shared label used by every other node type.
    expect(flowPropertyLabel(zh, 'memory-source', memorySourceDefinition.properties[0])).toBe('主题');
  });

  test('localizes property help and keeps definitions untouched', () => {
    const topic = memorySourceDefinition.properties[0];
    expect(flowPropertyDescription(zh, 'memory-source', topic)).toContain('要订阅的内存主题');
    expect(topic.label).toBe('Topic');
    expect(topic.description).toContain('In-memory topic');

    const localized = localizeFlowProperties(zh, 'memory-source', [topic]);
    expect(localized[0].label).toBe('主题');
    expect(localized[0].description).toContain('要订阅的内存主题');
    // The returned copy is new; the registry definition is not mutated.
    expect(localized[0]).not.toBe(topic);
  });

  test('localizes categories and canvas port labels', () => {
    expect(flowCategoryLabel(zh, 'source')).toBe('数据源');
    expect(flowCategoryLabel(zh, 'streaming')).toBe('流处理');
    expect(flowPortLabel(zh, { id: 'a', label: 'Branch 1' })).toBe('分支 1');
    expect(flowPortLabel(zh, { id: 'a', label: 'Collection' })).toBe('集合');
  });

  test('falls back to definition text for unknown node types', () => {
    const custom = {
      type: 'acme-custom',
      displayName: 'Acme Custom',
      description: 'A node contributed by an extension.',
    };
    expect(flowNodeName(zh, custom)).toBe('Acme Custom');
    expect(flowNodeDescription(zh, custom)).toBe('A node contributed by an extension.');
    expect(flowPropertyLabel(zh, 'acme-custom', { key: 'unknown', label: 'Unknown' })).toBe('Unknown');
  });
});
