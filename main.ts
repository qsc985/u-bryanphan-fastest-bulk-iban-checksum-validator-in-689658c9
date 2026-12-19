// Fastest Bulk IBAN Checksum Validator in Node (make.fun program/v1).
//
// One pass over the input bytes. A 256-entry table maps each byte to:
//   0..9   digit, value as-is
//   10..35 letter A-Z / a-z, its IBAN value (upper-case code = value + 55)
//   -1     space (skipped)
//   -2     LF (end of line)
//   -3     anything else (punctuation, bytes >= 128, ...): never valid
//
// The mod-97 accumulator runs over the body (characters from position 4 on)
// as the bytes arrive, reduced whenever it passes 10^7 so the next step
// (x100 + 35) stays inside exact small-integer range. At end of line the
// first four characters, expanded to 6 digits, are appended arithmetically:
// final = acc * 10^6 + ((v0*100 + v1)*10 + d2)*10 + d3, valid iff % 97 == 1.
//
// As soon as a line is doomed (bad leading letters, a letter among the
// check digits, an invalid character, or a 35th character) its answer is
// already known -- CC INVALID, or XX INVALID when either leading character
// is not an ASCII letter -- so the rest of the line is skipped by scanning
// straight to the LF. Non-ASCII letters are multi-byte UTF-8: every byte is
// >= 128, hence "invalid", and a leading one leaves c0/c1 unset, giving XX.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const T = new Int32Array(256).fill(-3);
for (let b = 48; b <= 57; b++) T[b] = b - 48; // 0-9
for (let b = 65; b <= 90; b++) T[b] = b - 55; // A-Z -> 10..35
for (let b = 97; b <= 122; b++) T[b] = b - 87; // a-z -> 10..35
T[32] = -1; // space
T[10] = -2; // LF

let inPath = process.argv[2];
let outPath = process.argv[3];
if (!inPath) {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const name = readdirSync(inDir)[0];
  inPath = (inDir.endsWith('/') ? inDir : inDir + '/') + name;
  if (!outPath) {
    const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
    const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
    outPath = (outDir.endsWith('/') ? outDir : outDir + '/') + outName;
  }
}

const buf = readFileSync(inPath);
const n = buf.length;
// Answers are at most 11 bytes; typical lines shrink, so input size is a
// generous first allocation. Grow (rarely) for many empty/short lines.
let out = Buffer.allocUnsafe(n + 64);
let o = 0;
let i = 0;

while (i < n) {
  let pos = 0; // normalized characters seen on this line
  let c0 = 0; // upper-case code of 1st char if it is a letter, else 0
  let c1 = 0; // upper-case code of 2nd char if it is a letter, else 0
  let v0 = 0; // IBAN value of 1st letter (10..35)
  let v1 = 0; // IBAN value of 2nd letter (10..35)
  let d2 = 0; // first check digit
  let d3 = 0; // second check digit
  let acc = 0; // body number so far, kept <= 10^7 between characters
  let bad = 0;

  for (;;) {
    if (i >= n) break;
    const t = T[buf[i++]];
    if (t >= 0) {
      if (pos >= 4) {
        if (pos < 34) {
          acc = t < 10 ? acc * 10 + t : acc * 100 + t;
          if (acc > 10000000) acc %= 97;
        } else {
          bad = 1; // 35th character: too long whatever follows
          break;
        }
      } else if (pos === 0) {
        if (t < 10) { bad = 1; break; }
        c0 = t + 55;
        v0 = t;
      } else if (pos === 1) {
        if (t < 10) { bad = 1; break; }
        c1 = t + 55;
        v1 = t;
      } else if (pos === 2) {
        if (t >= 10) { bad = 1; break; }
        d2 = t;
      } else {
        if (t >= 10) { bad = 1; break; }
        d3 = t;
      }
      pos++;
    } else if (t === -1) {
      // space: removed
    } else if (t === -2) {
      break; // LF: line complete
    } else {
      bad = 1; // punctuation / non-ASCII byte
      break;
    }
  }

  if (bad) {
    // Answer already decided; skip the rest of the line with the native
    // memchr instead of walking it byte by byte in JS.
    const eol = buf.indexOf(10, i);
    i = eol === -1 ? n : eol + 1;
  }

  const valid =
    !bad &&
    pos >= 15 &&
    (acc * 1000000 + ((v0 * 100 + v1) * 10 + d2) * 10 + d3) % 97 === 1;

  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }
  if (c0 && c1) {
    out[o] = c0;
    out[o + 1] = c1;
  } else {
    out[o] = 88; // X
    out[o + 1] = 88; // X
  }
  out[o + 2] = 32; // space
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10; // LF
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10; // LF
    o += 11;
  }
}

writeFileSync(outPath, out.subarray(0, o));
