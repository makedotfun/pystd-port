// Ported to JavaScript from CPython 3.15.2 (tag v3.15.2): get_close_matches of Lib/difflib.py.
// Copyright (c) 2001 Python Software Foundation; All Rights Reserved
// CPython's licence: LICENSE-PYTHON.txt. What this repository adapts: NOTICE.md.
// Changes: translated from Python to JavaScript, its values carried by the mapping in VALUES.md.

// The stub: replace the body below with the port. Keep the lines above as they are (tools/build.mjs).
export function get_close_matches(word, possibilities, n = 3, cutoff = 0.6) {
  const error = new Error('difflib.get_close_matches is not ported yet');
  error.name = 'NotPorted';
  throw error;
}
