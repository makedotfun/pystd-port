// Ported to JavaScript from CPython 3.15.2 (tag v3.15.2): parse_qsl of Lib/urllib/parse.py.
// Copyright (c) 2001 Python Software Foundation; All Rights Reserved
// CPython's licence: LICENSE-PYTHON.txt. What this repository adapts: NOTICE.md.
// Changes: translated from Python to JavaScript, its values carried by the mapping in VALUES.md.

// The stub: replace the body below with the port. Keep the lines above as they are (tools/build.mjs).
export function parse_qsl(qs, keep_blank_values = false, strict_parsing = false, encoding = 'utf-8', errors = 'replace', max_num_fields = null, separator = '&') {
  const error = new Error('urllib.parse.parse_qsl is not ported yet');
  error.name = 'NotPorted';
  throw error;
}
