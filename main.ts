// Fastest bulk IBAN checksum validator (Node, no dependencies).
//
// One candidate IBAN per input line, one "<CC> VALID|INVALID" verdict per
// output line. Spaces are stripped and letters uppercased on the fly; a
// candidate is valid iff its normalized length is 15..34, it matches
// two letters + two check digits + alphanumerics, and the ISO 13616
// mod-97 checksum of the rearranged string is 1.
//
// Speed notes, from local trials on 100k generated lines:
// - Single byte pass over the raw Buffer; no strings, regex, or BigInt.
// - The four head characters are not fed into the checksum as they are
//   seen. Their combined contribution is folded in once at end of line
//   (head-deferred), because the rearrangement moves them to the end.
// - The body remainder is reduced lazily: it is only taken mod 97 when
//   it grows past a threshold, which also keeps it in int32 range.
// - A line that is already hopeless (bad head, bad byte, overlong) is
//   abandoned immediately and skipped with the native newline search.
// - Verdicts are written byte by byte into a preallocated buffer.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Byte classification. Digits map to 0..9. Letters of either case map to
// 16..41, where code - 6 is the IBAN letter value 10..35. Space and
// carriage return map to 200 (skipped, so CRLF and grouped IBANs work),
// newline to 201, and every other byte to 255 (invalid).
const T = new Uint8Array(256).fill(255);
for (let d = 0; d < 10; d++) T[48 + d] = d;
for (let a = 0; a < 26; a++) {
  T[65 + a] = 16 + a;
  T[97 + a] = 16 + a;
}
T[32] = 200;
T[13] = 200;
T[10] = 201;

function solve(buf) {
  const n = buf.length;
  let out = Buffer.allocUnsafe(n + 64);
  let o = 0;
  let i = 0;
  while (i < n) {
    let p = 0; // normalized characters seen on this line
    let mod = 0; // lazy remainder over the body characters (position 4+)
    let ok = 1;
    let c0 = 88; // 'X', kept unless two leading letters replace it
    let c1 = 88;
    let head = 0; // (v0 * 100 + v1) * 100 + check digits, applied last
    while (i < n) {
      const c = buf[i++];
      const t = T[c];
      if (t < 10) {
        if (p < 4) {
          if (p < 2) { ok = 0; c0 = 88; c1 = 88; break; }
          head += p === 2 ? t * 10 : t;
        } else {
          mod = mod * 10 + t;
          if (mod > 20000000) {
            mod %= 97;
            if (p >= 34) { ok = 0; break; }
          }
        }
        p++;
      } else if (t < 42) {
        if (p < 4) {
          if (p === 0) {
            c0 = c & ~32;
            head = (t - 6) * 10000;
          } else if (p === 1) {
            c1 = c & ~32;
            head += (t - 6) * 100;
          } else {
            ok = 0;
            break;
          }
        } else {
          mod = mod * 100 + (t - 6);
          if (mod > 20000000) {
            mod %= 97;
            if (p >= 34) { ok = 0; break; }
          }
        }
        p++;
      } else if (t === 200) {
        continue;
      } else if (t === 201) {
        break;
      } else {
        ok = 0;
        if (p < 2) { c0 = 88; c1 = 88; }
        break;
      }
    }
    if (!ok) {
      // Hopeless line: jump past its newline with the native search.
      // ok is cleared only on a bad byte or head, never on the newline.
      const j = buf.indexOf(10, i);
      i = j < 0 ? n : j + 1;
    }
    if (p === 1) c0 = 88; // one leading letter is still fewer than two
    const valid = ok === 1 && p >= 15 && p <= 34 &&
      ((mod % 97) * 1000000 + head) % 97 === 1;
    if (o + 11 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
      out.copy(bigger);
      out = bigger;
    }
    out[o++] = c0;
    out[o++] = c1;
    out[o++] = 32;
    if (valid) {
      out[o++] = 86; // V
      out[o++] = 65; // A
      out[o++] = 76; // L
      out[o++] = 73; // I
      out[o++] = 68; // D
    } else {
      out[o++] = 73; // I
      out[o++] = 78; // N
      out[o++] = 86; // V
      out[o++] = 65; // A
      out[o++] = 76; // L
      out[o++] = 73; // I
      out[o++] = 68; // D
    }
    out[o++] = 10;
  }
  return out.subarray(0, o);
}

let names = null;
try {
  names = readdirSync('/input');
} catch {
  names = null;
}
if (names === null) {
  // No /input directory: act as a filter, as in the public sample.
  writeFileSync(1, solve(readFileSync(0)));
} else {
  for (const name of names) {
    if (!name.endsWith('.in')) continue;
    const result = solve(readFileSync('/input/' + name));
    writeFileSync('/output/' + name.slice(0, -3) + '.out', result);
  }
}
