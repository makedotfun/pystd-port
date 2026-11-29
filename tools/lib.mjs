// What build.mjs, run.mjs and verify.mjs share: the value mapping of VALUES.md both ways, a case's call, the outcome
// record and its sha256. The house digests CPython's outcomes through these same functions when it writes the units,
// so the hidden expected digests and what verify.mjs computes are one rule.
//
// A value is {t: none | bool | num | str | bytes | seq, v}; an outcome is {ok: <value>} or {raise: <class name>}
// (VALUES.md). A call whose outcome the mapping cannot carry (a returned undefined, object, Map or BigInt, a string
// holding a lone surrogate, an array nested past MAX_DEPTH, a thrown value with no class name) is recorded as
// {off: <why>}: it equals no CPython outcome.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RESULT_SCHEMA = 'pystd-port/result/v1';
/** The canonical NaN: every NaN is written so (VALUES.md, num). */
export const NAN_HEX = '7ff8000000000000';
/** The deepest a value nests its seqs: the campaign's functions return at most two levels. */
export const MAX_DEPTH = 32;
/** A unit key, and so the stem of its src/<key>.mjs and cases/<key>.json. */
export const UNIT_RE = /^[a-z][a-z0-9_]{0,63}$/;
/** A function name a unit exports: a JavaScript identifier made of ASCII letters, digits and underscores. */
export const FUNCTION_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
/** A case id (`example-1`, `edge-empty`, `draw-001`). */
export const CASE_ID_RE = /^[a-z][a-z0-9_-]{0,63}$/;
/** The class name of a raised exception, as an outcome carries it. */
export const CLASS_RE = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/;

const HEX16_RE = /^[0-9a-f]{16}$/;
const BYTES_RE = /^(?:[0-9a-f]{2})*$/;

/** The 16 lowercase hex digits of a number's IEEE-754 binary64, most significant byte first, NaN canonical. */
export function numHex(x) {
  if (Number.isNaN(x)) return NAN_HEX;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  let out = '';
  for (let i = 0; i < 8; i += 1) out += view.getUint8(i).toString(16).padStart(2, '0');
  return out;
}

/** The number 16 hex digits write. */
export function hexNum(h) {
  const view = new DataView(new ArrayBuffer(8));
  for (let i = 0; i < 8; i += 1) view.setUint8(i, Number.parseInt(h.slice(2 * i, 2 * i + 2), 16));
  return view.getFloat64(0);
}

/** Whether a string holds a lone surrogate (one the mapping cannot carry). */
export function hasLoneSurrogate(s) {
  for (let i = 0; i < s.length; i += 1) {
    const u = s.charCodeAt(i);
    if (u >= 0xd800 && u <= 0xdbff) {
      const v = s.charCodeAt(i + 1);
      if (v >= 0xdc00 && v <= 0xdfff) i += 1;
      else return true;
    } else if (u >= 0xdc00 && u <= 0xdfff) return true;
  }
  return false;
}

class OffMapping extends Error {}

/** A JavaScript value in the mapping's encoding; throws OffMapping for anything it cannot carry. */
export function encode(value, depth = 0) {
  if (value === null) return { t: 'none' };
  if (typeof value === 'boolean') return { t: 'bool', v: value };
  if (typeof value === 'number') return { t: 'num', v: numHex(value) };
  if (typeof value === 'string') {
    if (hasLoneSurrogate(value)) throw new OffMapping('a string holding a lone surrogate');
    return { t: 'str', v: value };
  }
  if (value instanceof Uint8Array) return { t: 'bytes', v: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('hex') };
  if (Array.isArray(value)) {
    if (depth >= MAX_DEPTH) throw new OffMapping(`an array nested past ${MAX_DEPTH} deep`);
    const v = [];
    for (let i = 0; i < value.length; i += 1) {
      if (!Object.hasOwn(value, i)) throw new OffMapping('an array with a hole');
      v.push(encode(value[i], depth + 1));
    }
    return { t: 'seq', v };
  }
  const kind = value === undefined ? 'undefined' : typeof value === 'object' ? Object.prototype.toString.call(value) : typeof value;
  throw new OffMapping(`${kind} is off the value mapping`);
}

/** An encoded value as JavaScript (VALUES.md, going into JavaScript); throws for an encoding off the mapping. */
export function decode(value, depth = 0) {
  const v = canonicalValue(value, depth);
  if (v === null) throw new Error('a value off the mapping');
  return decodeCanonical(v);
}

function decodeCanonical(v) {
  switch (v.t) {
    case 'none':
      return null;
    case 'bool':
      return v.v;
    case 'num':
      return hexNum(v.v);
    case 'str':
      return v.v;
    case 'bytes':
      return new Uint8Array(Buffer.from(v.v, 'hex'));
    default:
      return v.v.map(decodeCanonical);
  }
}

/**
 * An encoded value rebuilt with its members in one order ({t, v}), or null when it is off the mapping's shape: an
 * unknown tag, a num that is not 16 lowercase hex digits or a NaN that is not canonical, bytes that are not lowercase
 * hex, a str holding a lone surrogate, a seq past MAX_DEPTH. Never recurses past MAX_DEPTH.
 */
export function canonicalValue(value, depth = 0) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  const t = value.t;
  if (t === 'none') return keys.length === 1 ? { t: 'none' } : null;
  if (keys.length !== 2 || !Object.hasOwn(value, 'v')) return null;
  const v = value.v;
  switch (t) {
    case 'bool':
      return typeof v === 'boolean' ? { t, v } : null;
    case 'num':
      if (typeof v !== 'string' || !HEX16_RE.test(v)) return null;
      return Number.isNaN(hexNum(v)) && v !== NAN_HEX ? null : { t, v };
    case 'str':
      return typeof v === 'string' && !hasLoneSurrogate(v) ? { t, v } : null;
    case 'bytes':
      return typeof v === 'string' && BYTES_RE.test(v) ? { t, v } : null;
    case 'seq': {
      if (!Array.isArray(v) || depth >= MAX_DEPTH) return null;
      const items = [];
      for (const x of v) {
        const c = canonicalValue(x, depth + 1);
        if (c === null) return null;
        items.push(c);
      }
      return { t, v: items };
    }
    default:
      return null;
  }
}

/** An outcome rebuilt in one order, {ok: <value>} or {raise: <class name>}, or null for anything else ({off} included). */
export function canonicalOutcome(outcome) {
  if (typeof outcome !== 'object' || outcome === null || Array.isArray(outcome)) return null;
  const keys = Object.keys(outcome);
  if (keys.length !== 1) return null;
  if (keys[0] === 'ok') {
    const v = canonicalValue(outcome.ok);
    return v === null ? null : { ok: v };
  }
  if (keys[0] === 'raise') return typeof outcome.raise === 'string' && CLASS_RE.test(outcome.raise) ? { raise: outcome.raise } : null;
  return null;
}

/** sha256 of an outcome record's JSON ({ok: <value>} or {raise: <class name>}, canonical), or null when it is neither. */
export function digestOf(outcome) {
  const c = canonicalOutcome(outcome);
  return c === null ? null : createHash('sha256').update(JSON.stringify(c)).digest('hex');
}

/** The class name a thrown value carries (its `name`), or null when it has none an outcome can hold. */
function raisedName(e) {
  try {
    if ((typeof e === 'object' && e !== null) || typeof e === 'function') {
      const name = e.name;
      if (typeof name === 'string' && CLASS_RE.test(name)) return name;
    }
  } catch {}
  return null;
}

/**
 * One case's outcome: `fn(...args)`, or `fn(...args, kwargs)` when the case passes keyword arguments (a plain object
 * from parameter name to value), each argument decoded fresh for this call. {ok: <value>}, {raise: <class name>}, or
 * {off: <why>} when the mapping cannot carry what came back.
 */
export function callCase(fn, c) {
  const args = c.args.map((a) => decode(a));
  if (c.kwargs !== undefined) args.push(Object.fromEntries(Object.entries(c.kwargs).map(([k, v]) => [k, decode(v)])));
  let value;
  try {
    value = fn(...args);
  } catch (e) {
    const name = raisedName(e);
    return name === null ? { off: 'a thrown value with no class name' } : { raise: name };
  }
  try {
    return { ok: encode(value) };
  } catch (e) {
    return { off: e instanceof OffMapping ? e.message : 'the value could not be encoded' };
  }
}

/** Whether `c` is a case: {id, args: [<value>...], kwargs?: {<name>: <value>}}, every value on the mapping. */
export function caseOk(c) {
  if (typeof c !== 'object' || c === null || typeof c.id !== 'string' || !CASE_ID_RE.test(c.id) || !Array.isArray(c.args)) return false;
  if (!c.args.every((a) => canonicalValue(a) !== null)) return false;
  if (c.kwargs === undefined) return true;
  return typeof c.kwargs === 'object' && c.kwargs !== null && !Array.isArray(c.kwargs) && Object.values(c.kwargs).every((v) => canonicalValue(v) !== null);
}

/** A unit's file under the repository root: src/<key>.mjs. */
export const unitFile = (unit) => `src/${unit}.mjs`;

/**
 * A unit's public examples, cases/<key>.json: {unit, function, module, source, signature, header, cases: [{id, args,
 * kwargs?, outcome}]}, each outcome CPython 3.15.2's. Null when the repository has none for the unit.
 */
export function loadPublic(root, unit) {
  const path = join(root, 'cases', `${unit}.json`);
  if (!existsSync(path)) return null;
  const spec = JSON.parse(readFileSync(path, 'utf8'));
  if (spec.unit !== unit || typeof spec.function !== 'string' || !FUNCTION_RE.test(spec.function)) throw new Error(`cases/${unit}.json does not name unit ${unit} and its function`);
  if (!Array.isArray(spec.header) || !spec.header.every((l) => typeof l === 'string')) throw new Error(`cases/${unit}.json carries no header`);
  if (!Array.isArray(spec.cases) || !spec.cases.every((c) => caseOk(c) && canonicalOutcome(c.outcome) !== null)) throw new Error(`cases/${unit}.json holds a case off the mapping`);
  return spec;
}

/** Every unit key with public examples in the repository (cases/*.json), sorted. */
export function publicUnits(root) {
  return readdirSync(join(root, 'cases'))
    .filter((f) => f.endsWith('.json') && UNIT_RE.test(f.slice(0, -'.json'.length)))
    .map((f) => f.slice(0, -'.json'.length))
    .sort();
}

/**
 * The scored cases the desk hands one check: <inputDir>/private/cases/<key>.json ({unit, function, module, cases}), the
 * unit's private inputs, staged beside the submission and never in this repository. A map by unit key, empty when none
 * are staged (a local run).
 */
export function loadPrivateCases(inputDir) {
  const dir = join(inputDir, 'private', 'cases');
  if (!existsSync(dir)) return new Map();
  const out = new Map();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    const unit = f.slice(0, -'.json'.length);
    const spec = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!UNIT_RE.test(unit) || spec.unit !== unit || typeof spec.function !== 'string' || !FUNCTION_RE.test(spec.function) || !Array.isArray(spec.cases) || !spec.cases.every(caseOk)) {
      throw new Error(`private cases ${f} are not {unit: ${unit}, function, cases} on the value mapping`);
    }
    out.set(unit, spec);
  }
  return out;
}

/** The function a unit's module exports, imported from src/<key>.mjs under `root`; throws when it cannot be loaded. */
export async function loadFunction(root, unit, name) {
  const mod = await import(pathToFileURL(join(root, unitFile(unit))).href);
  const fn = mod[name];
  if (typeof fn !== 'function') throw new Error(`${unitFile(unit)} exports no function ${name}`);
  return fn;
}

/** Whether a file's text opens with the header lines (an LF or CRLF after each). */
export function opensWithHeader(text, header) {
  let at = 0;
  for (const line of header) {
    if (!text.startsWith(line, at)) return false;
    at += line.length;
    if (text.startsWith('\r\n', at)) at += 2;
    else if (text.startsWith('\n', at)) at += 1;
    else return false;
  }
  return true;
}
