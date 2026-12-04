import {
  extractLiveOutputRecords,
  parseTraceData,
} from '@/lib/flows/runtime/live-output';

const SINK = 'sink_ae16427c40eb';

function traceTree() {
  return {
    name: 'source_64e84416aa8e',
    traceID: 'trace-1',
    spanID: 'span-root',
    startTime: '2026-12-04T01:00:00.000Z',
    attribute: {
      data: '{"node":"modbus-sim","temperature":23.5}',
      rule: 'rule-1',
    },
    ChildSpan: [
      {
        name: `${SINK}_0_transform`,
        traceID: 'trace-1',
        startTime: '2026-12-04T01:00:00.100Z',
        attribute: {
          data: '{"node":"modbus-sim","temperature":23.5}',
          rule: 'rule-1',
        },
        ChildSpan: [
          {
            name: `${SINK}_1_encode`,
            traceID: 'trace-1',
            startTime: '2026-12-04T01:00:00.200Z',
            attribute: {
              data: '[{"node":"modbus-sim","temperature":23.5}]',
              rule: 'rule-1',
            },
            ChildSpan: [
              {
                name: SINK,
                traceID: 'trace-1',
                startTime: '2026-12-04T01:00:00.300Z',
                attribute: {
                  data: Buffer.from(
                    '[{"node":"modbus-sim","temperature":23.5}]',
                    'utf8',
                  ).toString('base64'),
                  rule: 'rule-1',
                },
                ChildSpan: [],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('live output trace extraction', () => {
  it('prefers the transform span and returns its record data', () => {
    const records = extractLiveOutputRecords(traceTree(), SINK);
    expect(records).toEqual([
      {
        id: 'trace-1:0',
        traceId: 'trace-1',
        receivedAt: '2026-12-04T01:00:00.100Z',
        data: { node: 'modbus-sim', temperature: 23.5 },
      },
    ]);
  });

  it('decodes base64 sink payloads when no transform span exists', () => {
    const tree = {
      name: SINK,
      traceID: 'trace-2',
      startTime: '2026-12-04T01:00:01.000Z',
      attribute: {
        data: Buffer.from('[{"a":1},{"a":2}]', 'utf8').toString('base64'),
      },
      ChildSpan: [],
    };
    const records = extractLiveOutputRecords(tree, SINK);
    expect(records.map((record) => record.data)).toEqual([{ a: 1 }, { a: 2 }]);
    expect(records.map((record) => record.id)).toEqual(['trace-2:0', 'trace-2:1']);
  });

  it('ignores traces from other sink runtime ids', () => {
    expect(extractLiveOutputRecords(traceTree(), 'sink_other')).toEqual([]);
  });

  it('keeps non-JSON data as text', () => {
    expect(parseTraceData('not-json-and-not-base64!')).toBe(
      'not-json-and-not-base64!',
    );
  });
});
