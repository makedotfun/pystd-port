// The campaign's verify_cmd (`node tools/verify.mjs`), run by the desk's trusted stage in the image's own /base: it
// never runs the submission. It reads $MAKEFUN_INPUT_DIR (the desk's /input):
//
//   expect.json        the unit's hidden test: {schema, unit, function, severity, cases: [{id, sha256}]}, the sha256 of
//                      each scored case's outcome record as CPython 3.15.2 gave it (lib.mjs digestOf). The scored cases
//                      are the ones the untrusted stage was handed privately; the public examples are not scored
//   job.json           the desk's job: result_path among it
//   export/<result>    what run.mjs wrote in the untrusted stage
//
// and prints exactly two machine lines on stdout, MANIFEST then VERDICT (each the word, a space and one JSON object),
// exiting 0 ACCEPTED (every scored case's outcome is CPython's), 1 REJECTED (`test_failed`: one or more are not;
// `no_result`: the export holds no result for the unit it can read and compare), 3 FAULT (`expect_invalid`: the expect
// is not one this verifier reads). The export is the submission's, so nothing in it ends the verifier without its
// lines. Its diagnostics go to stderr.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CASE_ID_RE, digestOf, FUNCTION_RE, RESULT_SCHEMA, UNIT_RE } from './lib.mjs';

const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const EXPECT_SCHEMA = 'makefun/pystd-port-expect/v1';
const MANIFEST_SCHEMA = 'makefun/pystd-port-verify/v1';
const SHA_RE = /^[0-9a-f]{64}$/;
/**
 * The deepest a scored case's outcome may nest its arrays and objects (nestsPast): a value two seqs deep nests six. The
 * digest is a JSON.stringify, which on the image's node (22) recurses and throws a RangeError some thousands deep; a
 * record past this is refused before its digest is taken, the same verdict on every node.
 */
const RESULT_MAX_DEPTH = 96;

function finish(outcome, reasonClass, detail, manifest) {
  process.stdout.write(`MANIFEST ${JSON.stringify({ schema: MANIFEST_SCHEMA, ...manifest })}\n`);
  process.stdout.write(`VERDICT ${JSON.stringify({ outcome, reason_class: reasonClass, detail })}\n`);
  process.exitCode = outcome === 'ACCEPTED' ? 0 : outcome === 'REJECTED' ? 1 : 3;
}

function readJson(path) {
  const bytes = readFileSync(path);
  return { value: JSON.parse(bytes.toString('utf8')), sha256: createHash('sha256').update(bytes).digest('hex') };
}

function expectOk(e) {
  return (
    typeof e === 'object' &&
    e !== null &&
    e.schema === EXPECT_SCHEMA &&
    typeof e.unit === 'string' &&
    UNIT_RE.test(e.unit) &&
    typeof e.function === 'string' &&
    FUNCTION_RE.test(e.function) &&
    Array.isArray(e.cases) &&
    e.cases.length > 0 &&
    e.cases.every((c) => typeof c === 'object' && c !== null && typeof c.id === 'string' && CASE_ID_RE.test(c.id) && typeof c.sha256 === 'string' && SHA_RE.test(c.sha256)) &&
    new Set(e.cases.map((c) => c.id)).size === e.cases.length
  );
}

/** Whether a parsed JSON value nests its arrays and objects more than `max` deep (`[]` is one deep), walked with a stack. */
function nestsPast(value, max) {
  const stack = [[value, 1]];
  while (stack.length > 0) {
    const [v, depth] = stack.pop();
    if (typeof v !== 'object' || v === null) continue;
    if (depth > max) return true;
    for (const x of Array.isArray(v) ? v : Object.values(v)) stack.push([x, depth + 1]);
  }
  return false;
}

let expect;
let job;
try {
  expect = readJson(join(IN, 'expect.json'));
  job = readJson(join(IN, 'job.json')).value;
} catch (e) {
  process.stderr.write(`verify: ${e instanceof Error ? e.message : String(e)}\n`);
  finish('FAULT', 'expect_invalid', 'the expect or the job could not be read', { unit: null });
}

if (expect !== undefined && !expectOk(expect.value)) {
  finish('FAULT', 'expect_invalid', `the unit's expect is not ${EXPECT_SCHEMA}`, { unit: null, expect_sha256: expect.sha256 });
} else if (expect !== undefined && job !== undefined) {
  const e = expect.value;
  const base = { unit: e.unit, function: e.function, severity: typeof e.severity === 'string' ? e.severity : null, cases: e.cases.length, expect_sha256: expect.sha256 };
  // Everything below reads the export, the submission's product: whatever it cannot read or compare (no file, not
  // JSON, no entry for the unit, a scored outcome nested past RESULT_MAX_DEPTH, anything that throws) is REJECTED
  // `no_result`, charged to the submission, never a crash (a verifier that exits without its lines is the desk's FAULT
  // `checker_fault`, free).
  let resultSha256 = null;
  let verdict;
  try {
    const bytes = readFileSync(join(IN, 'export', String(job.result_path)));
    resultSha256 = createHash('sha256').update(bytes).digest('hex');
    const value = JSON.parse(bytes.toString('utf8'));
    const entry = value?.schema === RESULT_SCHEMA && typeof value.units === 'object' && value.units !== null && Object.hasOwn(value.units, e.unit) ? value.units[e.unit] : undefined;
    if (typeof entry !== 'object' || entry === null || !Array.isArray(entry.results)) throw new Error(`the result holds no entry for ${e.unit}`);
    const byId = new Map();
    for (const r of entry.results) {
      if (typeof r === 'object' && r !== null && typeof r.id === 'string' && Object.hasOwn(r, 'outcome') && !byId.has(r.id)) byId.set(r.id, r.outcome);
    }
    const failed = e.cases
      .filter((c) => {
        if (!byId.has(c.id)) return true;
        const o = byId.get(c.id);
        if (nestsPast(o, RESULT_MAX_DEPTH)) throw new Error(`the outcome of ${c.id} nests past ${RESULT_MAX_DEPTH} deep`);
        // An outcome off the record's shape ({off}, or anything else) has no digest and equals no CPython outcome.
        return digestOf(o) !== c.sha256;
      })
      .map((c) => c.id);
    const manifest = { ...base, result_sha256: resultSha256, passed: e.cases.length - failed.length, failed };
    verdict =
      failed.length === 0
        ? ['ACCEPTED', null, `${e.function} gave CPython 3.15.2's outcome on all ${e.cases.length} hidden cases`, manifest]
        : ['REJECTED', 'test_failed', `${e.function} differs from CPython 3.15.2 on ${failed.length} of ${e.cases.length} hidden cases: ${failed.slice(0, 20).join(', ')}${failed.length > 20 ? ', ...' : ''}`, manifest];
  } catch (err) {
    process.stderr.write(`verify: ${err instanceof Error ? err.message : String(err)}\n`);
    verdict = ['REJECTED', 'no_result', `the export holds no readable result for ${e.unit}`, { ...base, result_sha256: resultSha256, passed: 0, failed: e.cases.map((c) => c.id) }];
  }
  finish(...verdict);
}
