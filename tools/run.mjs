// The campaign's run_cmd (`node tools/run.mjs`, run in the working tree after build.mjs): a unit's function on its
// cases, each outcome recorded in <output>/result.json, where <output> is $MAKEFUN_OUTPUT_DIR (the desk's /output) or
// ./out.
//
// Which units: on the desk, the unit the check's scored cases name. They are staged at
// $MAKEFUN_INPUT_DIR/private/cases/<key>.json (the desk's /input: the unit's private inputs, never in this repository),
// so the tools hold no list of units and a later unit needs its files, never new tools. A local run has none staged
// and runs every unit with public examples (cases/*.json).
//
// Which cases: the unit's public examples first (cases/<key>.json, with CPython's outcomes, so a local run says which
// it already gives), then its scored cases. Each case is called as VALUES.md says and its outcome recorded as
// {ok: <value>}, {raise: <class name>} or {off: <why>} (tools/lib.mjs callCase). The run exits 0 once the file is
// written; a module that will not load exits 1.

import { mkdirSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { callCase, digestOf, loadFunction, loadPrivateCases, loadPublic, publicUnits, RESULT_SCHEMA, unitFile } from './lib.mjs';

const root = process.cwd();
const out = process.env.MAKEFUN_OUTPUT_DIR ?? join(root, 'out');
const scored = loadPrivateCases(process.env.MAKEFUN_INPUT_DIR ?? '/input');
const keys = scored.size > 0 ? [...scored.keys()] : publicUnits(root);

const units = {};
const lines = [];
for (const key of keys) {
  const pub = loadPublic(root, key);
  const hidden = scored.get(key);
  const name = hidden?.function ?? pub.function;
  if (pub !== null && pub.function !== name) throw new Error(`cases/${key}.json names ${pub.function}, the scored cases ${name}`);
  const fn = await loadFunction(root, key, name);
  const results = [];
  const differ = [];
  for (const c of pub?.cases ?? []) {
    const outcome = callCase(fn, c);
    if (digestOf(outcome) === null || digestOf(outcome) !== digestOf(c.outcome)) differ.push(c.id);
    results.push({ id: c.id, outcome });
  }
  for (const c of hidden?.cases ?? []) results.push({ id: c.id, outcome: callCase(fn, c) });
  const examples = pub?.cases.length ?? 0;
  units[key] = { file: unitFile(key), function: name, public: { cases: examples, differ }, results };
  lines.push(`${key}: ${examples - differ.length} of ${examples} public examples give CPython's outcome${hidden ? `; ${hidden.cases.length} scored cases run` : ''}`);
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'result.json'), `${JSON.stringify({ schema: RESULT_SCHEMA, units })}\n`);
writeSync(1, `${lines.join('\n')}\n`);
// An exit of its own: a port that leaves a timer running does not hold the run open.
process.exit(0);
