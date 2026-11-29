# pystd-port

Twenty functions of the CPython 3.15.2 standard library, to port to JavaScript, for make.fun's desk campaign
pystd-port. Each unit asks for one function, ported so it gives CPython 3.15.2's outcome, the same value or an
exception of the same class, on every input the value mapping carries; its statement names the function, its source file at tag `v3.15.2` and its JavaScript signature.

- `src/<unit>.mjs`: the unit's file, a stub that throws an error named `NotPorted`. A port replaces the stub's body
  and keeps its header lines as they are: the source, CPython's notice, `LICENSE-PYTHON.txt` and the summary of
  changes (`NOTICE.md`). `tools/build.mjs` fails a file that does not open with them.
- `cases/<unit>.json`: a few public examples with CPython's outcomes, and the header lines.
- `VALUES.md`: how a case's arguments and its outcome cross between Python and JavaScript, and how a port is called.

Try a port locally with node 22:

```
node tools/build.mjs && node tools/run.mjs
```

`tools/run.mjs` runs every unit on its public examples, says how many give CPython's outcome, and writes each outcome
to `out/result.json` (`$MAKEFUN_OUTPUT_DIR/result.json` on the desk). The examples show the shape of an input; they are
not scored. The scored cases are not here: the desk hands each check its unit's hidden cases (at
`$MAKEFUN_INPUT_DIR/private/cases/<unit>.json`, which `tools/run.mjs` reads, and then runs that unit alone), and its
trusted check holds the digests of CPython's outcomes.
