# Fastest Nested JSON Flattener to Dotted CSV

![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/zetinhere/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/zetinhere/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)

Entry for the [make.fun](https://make.fun) bounty
"Fastest Nested JSON Flattener to Dotted CSV"
(`u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce`).

`main.ts` (plain JavaScript, CommonJS `require`, run as `node main.ts`)
reads the JSON array of objects from the single `.in` file in
`MAKEFUN_INPUT_DIR` (fallback `/input`) and writes the flattened CSV
table to the matching `.out` file in `MAKEFUN_OUTPUT_DIR`
(fallback `/output`).

Approach, tuned for least CPU time:

- One `JSON.parse` of the whole input (V8's parser beats a hand scanner).
- Flattening walks a path trie: each distinct key path is a node caching
  its column id and dotted name, so repeated shapes and deep chains
  never rebuild or re-hash dotted names per leaf. A dotted key (`"a.b"`)
  and the nested path `a -> b` unify into one column.
- Leaf cells are converted to their final CSV field text during the
  walk (quote only when the field holds `,`, `"`, LF or CR; inner
  quotes doubled; arrays kept as compact `JSON.stringify` text).
- Columns are sorted with JavaScript's default string sort (UTF-16
  code-unit order), first-seen ids are remapped to header positions,
  and rows are emitted through a reused cell array — or, for very
  sparse rows in wide tables, as direct comma runs.
- Output is written in ~8 KiB chunks with `writeSync`, LF line ends,
  an LF after the last line, no BOM.

Verified byte-for-byte against all five public examples (including the
practice test) and against an independent oracle on randomized inputs.
