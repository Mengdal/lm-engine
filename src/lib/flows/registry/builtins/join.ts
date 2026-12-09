import type { FlowNodeDefinition } from '../node-definition';

/**
 * Join streaming editor-semantic definition (v1, single-collection-input form).
 *
 * Audited repository metadata:
 * - `src/lib/ekuiper/formatters.ts` OP_TYPE_MAP confirms the eKuiper graph
 *   operator name `join` (displayed as Join), with icon heuristics for
 *   `join`/`lookup`.
 * - `src/lib/ekuiper/types.ts` Table/KIND (`scan` | `lookup`) and
 *   `src/components/resources/sql-resource.tsx` (`KIND="lookup"`
 *   placeholder) confirm lookup tables exist as a joinable concept.
 * - `src/lib/ekuiper/rule-designer.ts` QueryDraft confirms filter, project,
 *   group-by, and sort expression concepts, but no join condition property
 *   shape; the exact eKuiper graph `join` node property shape was not
 *   confirmed in the audited metadata.
 * - `public/ekuiper-openapi.json` (eKuiper 2.4.1) proves the graph envelope
 *   (`RuleGraph` nodes/topo, `RuleTopology` sources/edges) with free-form
 *   node `props`; engine join prop semantics below are measured, not
 *   schema-proven.
 *
 * Live-engine correction (FS-0151, eKuiper 2.4.1, measured via
 * `POST /rules/validate`):
 * - leftSource -> join plus rightSource -> window -> join (one side
 *   windowed) is rejected `422 join node ... does not allow multiple
 *   stream inputs`.
 * - leftSource -> window plus rightSource -> SAME window, window -> join
 *   validates `200 {"sources":[...],"valid":true}`.
 * So eKuiper's join takes ONE collection input: both streams converge
 * through a shared window, and the joined stream identities are carried by
 * the join props (`from` and `joins[].name`), NOT by separate input ports.
 * The FS-0060 two-port (`left`/`right`) model could not produce a
 * deployable graph and is replaced here: the windowed collection input
 * (`in`, kind `collection`) plus an optional lookup-table input (`lookup`,
 * kind `table`) and one stream output. A stream fed to `in` or a table fed
 * to `in` is rejected by `src/lib/flows/validation/join-validation.ts`
 * with an existing diagnostic code; no `FlowPortKind` is widened and no
 * new diagnostic code is introduced. When a table source is connected on
 * `lookup`, the compiler emits that table source under the table name so
 * eKuiper recognises the edge as a lookup input rather than a second
 * stream. The required `from` and `joinName`
  * selects name the joined stream/table and compile verbatim to the eKuiper
  * `from` and `joins[0].name` props (`from` offers the live `streams`
  * provider names, `joinName` the live `tables` provider names, matching
  * the stream-table enrichment pattern); the required opaque `condition`
 * expression compiles verbatim to `joins[0].on`. All three are stored as
 * text and never parsed here. The join type stays pinned to `inner` in the
 * compiler (the SQL default); no join-type control is exposed. Compiler
 * mapping (`runtimeKind`/`operation`) is intentionally omitted and lives in
 * the compiler overlay; no SQL join compiler lives here and nothing is
 * executed in Manager or the browser.
 */
export const joinDefinition: FlowNodeDefinition = {
  type: 'join',
  version: 1,
  displayName: 'Join',
  description: 'Combine a windowed stream with an optional lookup table, identified by config.',
  category: 'streaming',
  icon: 'join',
  accent: 'streaming',
  subtitleKey: 'from',
  inputs: [
    { id: 'in', label: 'Collection', kind: 'collection' },
    { id: 'lookup', label: 'Lookup table', kind: 'table' },
  ],
  outputs: [{ id: 'out', label: 'Stream', kind: 'stream' }],
  properties: [
    {
      key: 'from',
      label: 'From stream',
      type: 'select',
      required: true,
      description:
        'Left stream identity for the eKuiper join `from` prop. Offers the live stream names from the selected node; stored as opaque text and copied verbatim by the compiler, never parsed here.',
      optionsProvider: 'streams',
    },
    {
      key: 'joinName',
      label: 'Join stream',
      type: 'select',
      required: true,
      description:
        'Right relation identity for the eKuiper join `joins[0].name` prop. Offers the live table names from the selected node; stored as opaque text and copied verbatim by the compiler, never parsed here.',
      optionsProvider: 'tables',
    },
    {
      key: 'condition',
      label: 'Condition',
      type: 'expression',
      required: true,
      description:
        'Join predicate for the eKuiper join `joins[0].on` prop. Stored as opaque text and never parsed here.',
    },
  ],
};
