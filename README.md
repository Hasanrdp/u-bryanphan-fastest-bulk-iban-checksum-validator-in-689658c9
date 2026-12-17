# Head-deferred lazy mod-97 byte scan, native hopeless-line skip

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Hasanrdp/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Hasanrdp/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the make.fun bounty
[Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9).

`main.mjs` reads one candidate IBAN per line from `/input/<id>.in` and
writes `<CC> VALID` or `<CC> INVALID` per line to `/output/<id>.out`
(`XX INVALID` when fewer than two leading ASCII letters remain after
stripping spaces and uppercasing). With no `/input` directory it acts as a
stdin/stdout filter, matching the public sample.

A candidate is valid iff its normalized length is 15..34, it matches
`^[A-Z]{2}\d{2}[A-Z0-9]+$`, and the ISO 13616 mod-97 checksum of the
rearranged string is congruent to 1.

## Why it is fast

- One byte pass over the raw input `Buffer`: no per-line strings, no
  regex, no `BigInt`.
- A 256-entry classification table turns each byte into a digit value, a
  letter value, a skip, a newline, or an invalid marker in one lookup.
- The four head characters are folded into the checksum once at end of
  line instead of being processed in rearranged order up front.
- The body remainder is reduced mod 97 lazily, only when it grows past a
  threshold that keeps it in int32 range.
- Lines that are already hopeless (bad head, bad byte, overlong) are
  abandoned at once and skipped with the native newline search.
- Verdicts are written byte by byte into a preallocated output buffer.

## Local checks

- Public sample: `GB VALID`, `DE INVALID`, `XX INVALID` as expected.
- 8,000 generated lines (valid IBANs, broken checksums, lowercase,
  space-grouped, truncated, overlong, and random junk) match a Python
  oracle exactly.
- On 100,000 generated lines (2.4 MB) the solve pass takes roughly
  15-17 ms locally, excluding Node startup.

## License

MIT. See `LICENSE`.
