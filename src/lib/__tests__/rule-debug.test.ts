import {
  MockPayloadError,
  firstStreamName,
  formatDebugOutput,
  parseMockPayload,
  parseSseBlock,
} from '@/lib/ekuiper/rule-debug';

function codeOf(run: () => unknown): string | undefined {
  try {
    run();
    return undefined;
  } catch (reason) {
    return reason instanceof MockPayloadError ? reason.code : 'other';
  }
}

describe('rule debug helpers', () => {
  describe('parseMockPayload', () => {
    test('accepts a single object, an array, and NDJSON', () => {
      expect(parseMockPayload('{"deviceId":"d1"}')).toEqual([{ deviceId: 'd1' }]);
      expect(parseMockPayload('[{"deviceId":"d1"},{"deviceId":"d2"}]')).toEqual([
        { deviceId: 'd1' },
        { deviceId: 'd2' },
      ]);
      expect(parseMockPayload('{"deviceId":"d1"}\n{"deviceId":"d2"}')).toEqual([
        { deviceId: 'd1' },
        { deviceId: 'd2' },
      ]);
    });

    test('rejects empty, malformed, and non-object input', () => {
      expect(codeOf(() => parseMockPayload('   '))).toBe('empty');
      expect(codeOf(() => parseMockPayload('{"a":'))).toBe('syntax');
      expect(codeOf(() => parseMockPayload('42'))).toBe('shape');
      expect(codeOf(() => parseMockPayload('[1,2]'))).toBe('shape');
    });

    test('reports the offending NDJSON line', () => {
      try {
        parseMockPayload('{"a":1}\nnot json\n{"b":2}');
        throw new Error('expected failure');
      } catch (reason) {
        expect(reason).toBeInstanceOf(MockPayloadError);
        expect((reason as MockPayloadError).line).toBe(2);
      }
    });
  });

  describe('firstStreamName', () => {
    test('finds the source after FROM regardless of case', () => {
      expect(firstStreamName('SELECT * FROM demo')).toBe('demo');
      expect(firstStreamName('select a from Demo_1 where a > 1')).toBe('Demo_1');
      expect(firstStreamName('SELECT * FROM `quoted stream`')).toBe('quoted stream');
      expect(firstStreamName('SELECT * FROM "other"')).toBe('other');
    });

    test('returns empty when the SQL has no FROM clause', () => {
      expect(firstStreamName('')).toBe('');
      expect(firstStreamName('SELECT 1')).toBe('');
    });
  });

  describe('formatDebugOutput', () => {
    test('pretty-prints JSON rows', () => {
      expect(formatDebugOutput('{"a":1}')).toEqual({ kind: 'json', text: '{\n  "a": 1\n}' });
      expect(formatDebugOutput('[1,2]')).toEqual({ kind: 'json', text: '[\n  1,\n  2\n]' });
    });

    test('flags engine errors and keeps plain text verbatim', () => {
      expect(formatDebugOutput('fail to calculate props for a')).toEqual({
        kind: 'error',
        text: 'fail to calculate props for a',
      });
      expect(formatDebugOutput('sink: connection refused').kind).toBe('error');
      expect(formatDebugOutput('plain result').kind).toBe('text');
      expect(formatDebugOutput('42')).toEqual({ kind: 'text', text: '42' });
    });
  });

  describe('parseSseBlock', () => {
    test('joins multi-line data and reads the event name', () => {
      expect(parseSseBlock('event: result\ndata: {"a":1}\ndata: {"b":2}')).toEqual({
        event: 'result',
        data: '{"a":1}\n{"b":2}',
      });
    });

    test('ignores comments and blocks without data', () => {
      expect(parseSseBlock(': keep-alive')).toBeNull();
      expect(parseSseBlock('event: ping')).toBeNull();
      expect(parseSseBlock('data:no-leading-space')).toEqual({ event: '', data: 'no-leading-space' });
    });
  });
});
