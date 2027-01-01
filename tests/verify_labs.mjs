// Automated Mathematical, Structural & Hygiene Verification Gate for the Observatory
// Runs in Node.js (zero external dependencies) before every git push!
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import {
  KNIGHT_BASE13, KNIGHT_PD, knightBSize, knightPolyBSize,
  knightVolExact, knightExactDistance, solveKnightPath,
  engelExactRational, pierceExactRational, primesUpTo,
} from '../labs/core/math-engine.js';
import * as w1 from '../labs/core/wave1-engine.js';
import * as w2 from '../labs/core/wave2-engine.js';
import * as w3 from '../labs/core/wave3-engine.js';
import * as w4 from '../labs/core/wave4-engine.js';

// ===== WAVE 0: Paper C & Core =====
for (const row of KNIGHT_BASE13) {
  const d = row.x.length;
  for (const v of [row.v1, row.v2]) {
    const s = v.map(Math.abs).sort((a, b) => a - b);
    assert.deepEqual(s, new Array(d - 2).fill(0).concat([1, 2]), `Invalid move in BASE13 #${row.id}`);
  }
  assert.deepEqual(row.v1.map((a, i) => a + row.v2[i]), row.x, `Sum mismatch in BASE13 #${row.id}`);
}
const expectedBalls = {
  3: [1n, 25n, 225n, 787n, 1875n, 3695n, 6439n, 10299n],
  4: [1n, 49n, 745n, 3889n, 12265n, 29849n, 62049n, 115425n],
  5: [1n, 81n, 1901n, 14731n, 62503n, 188507n, 465447n, 1004267n],
  6: [1n, 121n, 4085n, 45441n, 260501n, 985021n, 2891929n, 7216649n],
  7: [1n, 169n, 7785n, 119603n, 917323n, 4388119n, 15431447n, 44529835n],
};
for (const d of [3, 4, 5, 6, 7]) {
  for (let n = 0; n < 8; n++) assert.equal(knightBSize(d, n), expectedBalls[d][n]);
  assert.equal(knightPolyBSize(d, d - 1) - knightBSize(d, d - 1), BigInt(KNIGHT_PD[d].delta));
  assert.equal(knightPolyBSize(d, d), knightBSize(d, d));
}
assert.equal(knightVolExact(6).rn, 964n);
assert.equal(knightVolExact(6).rd, 15n);
for (let d = 1; d <= 20; d++) if (d !== 6) assert.ok(knightVolExact(d).val < knightVolExact(6).val);
for (const x of [[0,0,0],[0,1,0],[2,-1,0],[0,2,2],[0,2,6],[1,1,1],[1,1,1,3],[1,1,1,1],[1,1,2,2],[-3,5,2,-4,1],[1,1,1,1,1,1,1]]) {
  assert.equal(solveKnightPath(x).verified, true);
}
assert.equal(knightExactDistance([0, 1, 0]).dist, 3);
assert.equal(knightExactDistance([0, 2, 2]).dist, 2);
assert.deepEqual(engelExactRational(3n, 7n), [3n, 4n, 7n]);
assert.deepEqual(pierceExactRational(3n, 7n), [2n, 7n]);
assert.deepEqual(primesUpTo(20), [2, 3, 5, 7, 11, 13, 17, 19]);

// ===== WAVE 1: P01–P08 =====
const ceIv = w1.buildConcatInterval('ce', 10, 120);
assert.deepEqual(w1.certifyIntervalExpansion('engel', ceIv.loNum, ceIv.hiNum, ceIv.den, 20).terms.slice(0, 20).map(Number), w1.OEIS_A403095);
assert.deepEqual(w1.certifyIntervalExpansion('pierce', ceIv.loNum, ceIv.hiNum, ceIv.den, 15).terms.slice(0, 15).map(Number), w1.COPELAND_ERDOS_PIERCE);
assert.equal(w1.champernowneB4Exact(8).b4, 143n);
assert.equal(w1.champernowneB4Exact(10).b4, 18868n);
assert.equal(w1.champernowneB4Exact(1279).aboveSixTwentyFifths, true);
assert.equal(w1.champernowneB4Exact(1280).aboveSixTwentyFifths, false);
assert.equal(w1.mbonacciPierce(3, 18).bottleneck, 14n);
assert.equal(w1.lurothTrapSequence(2, 3).digits[2], 8n);
assert.equal(w1.v2Big(w1.chebyshevEval(3, 5n) - w1.chebyshevEval(3, 1n)), w1.v2Big(5n - 1n));
assert.equal(w1.primeInverseVarianceExact(2).rn, 0n);
assert.equal(w1.primeInverseVarianceExact(6).rn, 1n);
assert.equal(w1.primeInverseVarianceExact(6).rd, 9n);
assert.equal(w1.teichmullerDigits(2, 1093, 3).isWieferich, true);
assert.equal(w1.teichmullerDigits(2, 3511, 3).isWieferich, true);

// ===== WAVE 2: P09–P16 =====
assert.equal(w2.rootPolygonWalk(2, 50).isRegular, true);
assert.equal(w2.rootPolygonWalk(560, 10).isRegular, true);
assert.deepEqual(w2.universalMod2kPrefix(2, 10).prefix, [4, 6, 9, 10]);
assert.equal(w2.multFibAnalysis(2, 3, 60).rothTranscendental, true);
assert.equal(w2.checkPowerInvariance(2, 392, 2).invariant, false);
assert.equal(w2.matrixFermatAnalysis(2, -1, 13).isLucasWieferich, true);
assert.equal(w2.borweinSequenceAudit('primes').breakVal, 5);
assert.equal(w2.borweinSequenceAudit('achilles').eternal, true);
assert.deepEqual(w2.polygonPhaseLockSim('odd_primes', 30).slipsAt, [3, 11]);
assert.deepEqual(w2.polygonPhaseLockSim('integers', 30).slipsAt, [3, 5, 18]);
assert.equal(w2.radicalPhiB(6, 10).digitStr.startsWith('0.2300'), true);
assert.deepEqual(w2.tauRRecords(2, 200).map(x => x.n), [4, 12, 30, 60, 180]);

// ===== WAVE 3: P17–P25 =====
assert.deepEqual(w3.stretchedPowerEngel(10, 2, 'linear', 4).rows.map(x => x.ek), [5n, 500n, 5000n, 500000n]);
assert.equal(w3.sieveDk(10, 2).elems.length, 36);
assert.equal(w3.sieveDk(2, 6).elems.length, 25);
assert.equal(w3.primePurityThresholds(10).theta.num, 11);
assert.equal(w3.primePurityThresholds(10).theta.den, 16);
assert.equal(w3.primePurityThresholds(10).Theta.num, 3);
assert.equal(w3.primePurityThresholds(10).Theta.den, 2);
assert.equal(w3.upperWallWk(70, 1).attained, false);
assert.equal(w3.upperWallWk(102, 1).attained, true);
assert.equal(w3.bilateralNearUnitBarrier(10, 4).mMinus, 9801);
assert.equal(w3.bilateralNearUnitBarrier(10, 4).mPlus, 10201);
assert.equal(w3.checkReciprocalSemiprimeZero(2, 89, 233).isZero, true);
assert.equal(w3.checkReciprocalSemiprimeZero(10, 31, 457).isZero, true);
assert.equal(w3.apollonianCurvatures(200).allMod24, true);
assert.equal(w3.soddy3DCurvatures(100).omissions, 0);
assert.equal(w3.pythagoreanR21Brick(2, 1).checks, true);
assert.equal(w3.hcnCarmichaelLaw(2520, 10).match, true);
assert.equal(w3.hcnCarmichaelLaw(5040, 10).divides, true);

// ===== WAVE 4: Paper A, Paper B, P30, P31-CM, P32, P33, ATLAS =====
assert.equal(w4.dyadicLadder(Math.E, 3, 400)[2].omega3, 0);
assert.deepEqual(w4.semiprimeSwapExponents(2, 3, 35).pInD, [2, 5, 18, 31]);
assert.equal(w4.giantMirrorCFInfo(3).log2a9, 34);
assert.deepEqual(w4.coprimeKnightsForNorm(89 * 233).knights, [[12, 133], [54, 109]]);
assert.equal(w4.penneyPrimeAnalysis(1093).wieferich, true);
assert.equal(w4.penneyPrimeAnalysis(17).kind, 'Fermat (A019434)');
assert.equal(w4.penneyPrimeAnalysis(41).kind, 'Gaussian–Mersenne (A182300)');
assert.deepEqual(w4.edsDenominators(-36n, -3, 9, 5).slice(1), [1n, 2n, 37n, 140n, 40573n]);
assert.equal(w4.tunnellCounts(34).predictsCongruent, true);
assert.equal(w4.tunnellCounts(41).predictsCongruent, true);
assert.equal(w4.cmKnightGraph(5, 1009).diam, 12);
assert.equal(w4.sturmianBreakdownFromCF([0, 1, 1, 1, 2, 3, 8, 1, 16]).N, 7);
assert.equal(w4.repunitAnalysis(3, 5).gb, 0n);

// ===== DYNAMIC HTML, JS MODULE, EXPORTS & HYGIENE GATE =====
const forbidden = /\b(claude|anthropic|co-authored-by|A402710|A402968|A402969)\b/i;
const labHtmlFiles = fs.readdirSync('labs').filter(f => f.endsWith('.html')).sort().map(f => path.join('labs', f));
const allHtml = ['index.html', 'papers/d-dimensional-knight-balls.html', ...labHtmlFiles];
const coreFiles = fs.readdirSync('labs/core').map(f => path.join('labs/core', f));

for (const f of [...allHtml, ...coreFiles, 'OBSERVATORY_BACKLOG.md']) {
  if (fs.existsSync(f)) {
    const txt = fs.readFileSync(f, 'utf8');
    const m = txt.match(forbidden);
    assert.equal(m, null, `Hygiene fail in ${f}: found "${m?.[0]}"`);
  }
}

for (const file of allHtml) {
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
  // Every paper lab page (except index.html & labs/index.html) must have bilingual data-es/data-en & Scholar metadata
  if (file.startsWith('labs/') && file !== 'labs/index.html') {
    assert.ok(html.includes('data-es=') && html.includes('data-en='), `${file} missing bilingual ES/EN markup`);
    assert.ok(html.includes('btn-lang') && html.includes('btn-theme'), `${file} missing lang/theme controls`);
    assert.ok(html.includes('citation_title') || file === 'labs/atlas.html', `${file} missing Google Scholar citation_title`);
  }
}

console.log(`ALL OBSERVATORY VERIFICATION TESTS PASSED (0 errors · ${labHtmlFiles.length} lab HTML pages verified).`);
