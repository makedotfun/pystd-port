# The value mapping

One mapping carries values between CPython 3.15.2 and JavaScript. The house's oracle uses it to call the reference,
the checker uses it to call a port, and both write outcomes in it. A value outside it is never a case: the oracle
refuses a case whose outcome it cannot carry, so no hidden case needs one.

## Values

Each value is a JSON object with a type tag `t`.

| Encoded | Python | JavaScript |
| --- | --- | --- |
| `{"t": "none"}` | `None` | `null` |
| `{"t": "bool", "v": true}` | `bool` | `boolean` |
| `{"t": "num", "v": "<16 hex>"}` | `int` or `float` | `number` |
| `{"t": "str", "v": "<text>"}` | `str` | `string` |
| `{"t": "bytes", "v": "<hex>"}` | `bytes` | `Uint8Array` |
| `{"t": "seq", "v": [<value>, ...]}` | `list` or `tuple` | `Array` |

- **num.** `v` is the IEEE-754 binary64 value as 16 lowercase hex digits, most significant byte first (`1` is
  `3ff0000000000000`, `-0.0` is `8000000000000000`). Every NaN is written `7ff8000000000000`. A Python `int` and a
  `float` are one type here: an `int` is carried as the double of the same value, and only when its magnitude is at
  most 2^53; an `int` beyond that is outside the mapping. Going into Python, a num whose value is an integer of
  magnitude at most 2^53, and is not `-0.0`, becomes an `int`; every other num (a fraction, `-0.0`, an infinity, NaN,
  an integral value beyond 2^53) becomes a `float`. Going into JavaScript every num is a `number`.
- **bool.** A Python `bool` is carried as bool, never as num, though Python counts it an `int`.
- **str.** `v` is the string as JSON text. A string is a sequence of Unicode scalar values: a surrogate code point
  (U+D800 to U+DFFF) in a Python `str`, or a lone surrogate in a JavaScript string, is outside the mapping. Two strings
  are equal when their code points are.
- **bytes.** `v` is the bytes as lowercase hex, two digits a byte (`""` for empty). A Python `bytearray` is outside
  the mapping.
- **seq.** `v` is the items in order. A Python `list` and a `tuple` are both seq; going into Python a seq becomes a
  `list`. Going into JavaScript it is an `Array`.

Nothing else is on the mapping: no mapping or `dict`, no `set`, no object of any other class, no JavaScript
`undefined`, plain object, `BigInt`, `Map` or `Set` as a value. No function of this campaign returns one.

## Cases and outcomes

A case is `{"id": "<id>", "args": [<value>, ...], "kwargs": {"<name>": <value>, ...}}`; `kwargs` is absent when the
case passes no keyword argument.

- Python calls `function(*args, **kwargs)`.
- JavaScript calls `fn(...args)` when the case has no `kwargs`, and `fn(...args, kwargs)` when it has, `kwargs` a plain
  object from parameter name to the JavaScript value. No value on the mapping is a plain object, so a trailing plain
  object is always the keyword arguments.

An outcome is one of:

- `{"ok": <value>}`: the call returned that value.
- `{"raise": "<class name>"}`: the call raised. Python's side is `type(exc).__name__` (`ValueError`, `TypeError`,
  `StatisticsError`, `UnicodeEncodeError`, ...); JavaScript's is the thrown value's `name`, so a port throws an `Error`
  whose `name` is the class name of the exception CPython raises. The message is not compared.

Two outcomes are equal when both returned equal values or both raised the same class name. Values are equal when their
encodings are: the same tag and the same `v`, a seq item by item, num by its 16 hex digits (so `0` and `-0.0` differ,
and NaN equals NaN).
