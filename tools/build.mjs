// The campaign's build_cmd (`node tools/build.mjs`, run in the working tree): every unit file src/<key>.mjs keeps the
// upstream notice and loads.
//
//   1. the header, read as TEXT before anything is imported: each src/<key>.mjs opens with the header lines its stub
//      opens with (cases/<key>.json `header`: the source file and function, CPython's notice, LICENSE-PYTHON.txt and
//      the summary of changes). A file under src/ with no cases/<key>.json is not a unit's file.
//   2. then each module is imported and must export its function (cases/<key>.json `function`).
//
// Exit 0 when every file passes both, 1 (naming which and why on stderr) when one does not. The tools hold no list of
// units: the units are the files under src/ and cases/.

import { readdirSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { loadFunction, loadPublic, opensWithHeader, UNIT_RE } from './lib.mjs';

const root = process.cwd();
const files = readdirSync(join(root, 'src'))
  .filter((f) => f.endsWith('.mjs'))
  .sort();
const units = [];
let failed = 0;
const fail = (msg) => {
  failed += 1;
  writeSync(2, `build: ${msg}\n`);
};

for (const f of files) {
  const unit = f.slice(0, -'.mjs'.length);
  let spec = null;
  try {
    spec = UNIT_RE.test(unit) ? loadPublic(root, unit) : null;
  } catch (e) {
    fail(`cases/${unit}.json: ${e instanceof Error ? e.message : String(e)}`);
    continue;
  }
  if (spec === null) {
    fail(`src/${f} is no unit's file: there is no cases/${unit}.json`);
    continue;
  }
  const text = readFileSync(join(root, 'src', f), 'utf8');
  if (!opensWithHeader(text, spec.header)) {
    fail(`src/${f} does not open with its header (the ${spec.header.length} lines of cases/${unit}.json "header", as its stub does): keep CPython's notice and the summary of changes, unchanged, at the top`);
    continue;
  }
  units.push(spec);
}

if (failed === 0) {
  for (const spec of units) {
    try {
      await loadFunction(root, spec.unit, spec.function);
    } catch (e) {
      fail(`src/${spec.unit}.mjs: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
// An exit of its own: a module that leaves a timer running does not hold the build open.
process.exit(failed === 0 ? 0 : 1);
