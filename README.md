[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) [![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/qsc985/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) [![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/qsc985/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator in Node

A make.fun program/v1 entry: reads the only file in `/input` (one candidate
IBAN per line), writes `<CC> VALID` / `<CC> INVALID` (or `XX INVALID` when
the first two non-space characters are not both ASCII letters) per line to
`/output/<id>.out`. A line is valid iff, after removing spaces and
upper-casing, it is 15–34 characters, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`,
and the ISO 13616 mod-97 check (first four characters moved to the end,
letters replaced by 10–35) is congruent to 1 mod 97. No country list is
checked, so `XX` can be valid and check digits `00`/`01`/`99` are allowed.

## Approach

One pass over the input bytes, standard library only:

- A 256-entry table maps each byte to its IBAN value (digits 0–9, letters
  10–35), or marks it as space, LF, or invalid (punctuation and every
  non-ASCII byte). Spaces are skipped and lower case is folded by the table.
- The mod-97 accumulator runs over the body (characters from position 4 on)
  as bytes arrive, reduced whenever it passes 10^7 so the next step stays in
  exact small-integer range — no BigInt, no per-line strings or regex. At end
  of line the first four characters, expanded to six digits, are appended
  arithmetically (`acc * 10^6 + ...`) and checked against 1 mod 97.
- As soon as a line is doomed (bad leading letters, a letter among the check
  digits, an invalid character, or a 35th character) its answer is already
  known, so the rest of the line is skipped with the native `Buffer.indexOf`
  memchr instead of being walked byte by byte.
- Answers are written as bytes into a preallocated output buffer (grown only
  if many short/empty lines overflow it) and flushed with one `writeFileSync`.

## Run

```sh
node main.ts            # graded mode: /input/<id>.in -> /output/<id>.out
                        # (MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR honored)
node main.ts in.txt out.txt   # local testing with explicit paths
```

Requires Node.js 22+ (runs `main.ts` directly; it is plain JavaScript).
