// Ported to JavaScript from CPython 3.15.2 (tag v3.15.2): wrap of Lib/textwrap.py.
// Copyright (c) 2001 Python Software Foundation; All Rights Reserved
// Copyright (C) 1999-2001 Gregory P. Ward.
// Copyright (C) 2002 Python Software Foundation.
// Written by Greg Ward <gward@python.net>
// CPython's licence: LICENSE-PYTHON.txt. What this repository adapts: NOTICE.md.
// Changes: translated from Python to JavaScript, its values carried by the mapping in VALUES.md.

// The stub: replace the body below with the port. Keep the lines above as they are (tools/build.mjs).
export function wrap(text, width = 70, kwargs = {}) {
  const error = new Error('textwrap.wrap is not ported yet');
  error.name = 'NotPorted';
  throw error;
}
