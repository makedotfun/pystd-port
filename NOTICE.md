# Notice

Every file under `src/` is a translation of one function of the CPython 3.15.2 standard library (tag `v3.15.2`,
commit `5e58eaad7c58df58dfa8ea549c87996e01dd1077`) from Python to JavaScript, its values carried between the two
languages by the mapping in `VALUES.md`. Each names, in its header, the source file and function it translates.

CPython's licence is `LICENSE-PYTHON.txt` beside this file: CPython's `LICENSE` at tag `v3.15.2`, byte for byte
(sha256 `b0e25a78cffb43f4d92de8b61ccfa1f1f98ecbc22330b54b5251e7b6ba010231`). PSF's notice of copyright, in that file's
own spelling, is retained in every file under `src/`:

```
Copyright (c) 2001 Python Software Foundation; All Rights Reserved
```

The three files translated from `Lib/textwrap.py` (`src/textwrap_dedent.mjs`, `src/textwrap_indent.mjs` and
`src/textwrap_wrap.mjs`) also retain the lines `Lib/textwrap.py:4-6` carries:

```
# Copyright (C) 1999-2001 Gregory P. Ward.
# Copyright (C) 2002 Python Software Foundation.
# Written by Greg Ward <gward@python.net>
```

Summary of the changes: each function is translated from Python to JavaScript, its values carried by the mapping in
`VALUES.md`.

## The rest of this repository

Everything outside `src/` (the tools, the cases, `VALUES.md` and these documents) is make.fun's own work, under the
MIT License in `LICENSE`. The files under `src/` are the translations described above and keep CPython's licence and
notices.
