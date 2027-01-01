// Automated Mathematical Verification Gate for the Observatory
// Runs in Node.js (zero dependencies) before every git push!
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  KNIGHT_BASE13,
  KNIGHT_PD,
  knightBSize,
  knightPolyBSize,
  knightVolExact,
  knightExactDistance,
  solveKnightPath,
  engelExactRational,
  pierceExactRational,
  primesUpTo,
} from '../labs/core/math-engine.js';

// 1. Verify all 13 base-case decompositions of Paper C
for (const row of KNIGHT_BASE13) {
  const d = row.x.length;
  for (const v of [row.v1, row.v2]) {
    const s = v.map(Math.abs).sort((a, b) => a - b);
    assert.deepEqual(s, new Array(d - 2).fill(0).concat([1, 2]), `Invalid move in BASE13 #${row.id}`);
  }
  const sum = row.v1.map((a, i) => a + row.v2[i]);
  assert.deepEqual(sum, row.x, `Sum mismatch in BASE13 #${row.id}`);
}

// 2. Verify Paper C Tables 2-3 exact BigInt values for d = 3..7, n = 0..7 + shortfalls
const expectedBalls = {
  3: [1n, 25n, 225n, 787n, 1875n, 3695n, 6439n, 10299n],
  4: [1n, 49n, 745n, 3889n, 12265n, 29849n, 62049n, 115425n],
  5: [1n, 81n, 1901n, 14731n, 62503n, 188507n, 465447n, 1004267n],
  6: [1n, 121n, 4085n, 45441n, 260501n, 985021n, 2891929n, 7216649n],
  7: [1n, 169n, 7785n, 119603n, 917323n, 4388119n, 15431447n, 44529835n],
};

for (const d of [3, 4, 5, 6, 7]) {
  for (let n = 0; n < 8; n++) {
    assert.equal(knightBSize(d, n), expectedBalls[d][n], `B_${d}(${n}) mismatch`);
  }
  const sf = knightPolyBSize(d, d - 1) - knightBSize(d, d - 1);
  assert.equal(sf, BigInt(KNIGHT_PD[d].delta), `Delta_${d} mismatch`);
  assert.equal(knightPolyBSize(d, d), knightBSize(d, d), `Onset n0(${d})=${d} mismatch`);
}

// 3. Verify V_d exact fractions and unique maximum at d = 6
assert.equal(knightVolExact(6).rn, 964n);
assert.equal(knightVolExact(6).rd, 15n);
assert.equal(knightVolExact(7).rn, 3488n);
assert.equal(knightVolExact(7).rd, 63n);
for (let d = 1; d <= 20; d++) {
  if (d !== 6) assert.ok(knightVolExact(d).val < knightVolExact(6).val, `V_${d} not < V_6`);
}

// 4. Verify constructive induction path builder across d = 3..7 (all cases A, B1, B2, +/-e_i)
const testVectors = [
  [0, 0, 0], [0, 1, 0], [2, -1, 0], [0, 2, 2], [0, 2, 6], [1, 1, 1],
  [1, 1, 1, 3], [1, 1, 1, 1], [1, 1, 2, 2], [-3, 5, 2, -4, 1],
  [0, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1]
];
for (const x of testVectors) {
  const res = solveKnightPath(x);
  assert.equal(res.verified, true, `Path solver failed for ${JSON.stringify(x)}`);
}
assert.equal(knightExactDistance([0, 1, 0]).dist, 3);
assert.equal(knightExactDistance([0, 2, 2]).dist, 2);

// 5. Verify Engel & Pierce exact rational helpers (for upcoming P01)
assert.deepEqual(engelExactRational(3n, 7n), [3n, 4n, 7n]);
assert.deepEqual(pierceExactRational(3n, 7n), [2n, 7n]);
assert.deepEqual(primesUpTo(20), [2, 3, 5, 7, 11, 13, 17, 19]);

// 6. Hygiene check on all public observatory HTML/JS/MD files
const forbidden = /\b(claude|anthropic|co-authored-by|A402710|A402968|A402969)\b/i;
for (const f of ['index.html', 'papers/d-dimensional-knight-balls.html', 'labs/index.html', 'labs/paper-c.html', 'labs/core/math-engine.js', 'labs/core/lab-shell.js', 'OBSERVATORY_BACKLOG.md']) {
  if (fs.existsSync(f)) {
    const txt = fs.readFileSync(f, 'utf8');
    const m = txt.match(forbidden);
    assert.equal(m, null, `Hygiene fail in ${f}: found "${m?.[0]}"`);
  }
}

// 7. HTML relative links, inline JS module syntax, and named export checks
for (const file of ['index.html', 'papers/d-dimensional-knight-balls.html', 'labs/index.html', 'labs/paper-c.html']) {
  const html = fs.readFileSync(file, 'utf8');
  const dir = path.dirname(file);
  const stripped = html.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const [, h] of stripped.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|#)/.test(h)) continue;
    const p = path.resolve(dir, h);
    assert.ok(fs.existsSync(p), `Broken relative link in ${file}: ${h}`);
  }
  for (const [idx, match] of [...html.matchAll(/<script[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)].entries()) {
    const raw = match[1];
    for (const imp of raw.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["']/g)) {
      const names = imp[1].split(',').map(s => s.trim()).filter(Boolean);
      const mod = await import('file://' + path.resolve(dir, imp[2]));
      for (const n of names) {
        assert.ok(n in mod, `Missing export "${n}" in ${imp[2]} imported by ${file}`);
      }
    }
    const code = raw.replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?/gm, '');
    new vm.Script(code, { filename: `${file}#module-${idx}` });
  }
}

console.log('ALL OBSERVATORY VERIFICATION TESTS PASSED (0 errors).');
