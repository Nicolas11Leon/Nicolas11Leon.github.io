/* Wave 3 Exact Mathematical Engine (P17–P25)
   Pure ES Module + BigInt — zero external dependencies, Node-testable. */

import { gcdBig, primesUpTo } from './math-engine.js';
import { isPrimeInt, factorizeInt, bigOmega, divisorsInt, modPowBig, residueFb, mobiusAntiGb } from './wave4-engine.js';

/* ==================== P17: ZERO-PADDING ENGEL CASCADES & THERMOMETER ==================== */

export function stretchedPowerEngel(b, r, gapMode = 'linear', terms = 8) {
  // b = c * r -> e_1 = b/r, e_k = (b/r) * b^(g(k) + L_k - 1)
  const c = BigInt(b / r);
  const bBig = BigInt(b);
  const rows = [];
  let rk = 1n;
  for (let k = 1; k <= terms; k++) {
    rk *= BigInt(r);
    const Lk = rk.toString(b).length;
    const gk = k === 1 ? 0 : (gapMode === 'zero' ? 0 : gapMode === 'one' ? 1 : gapMode === 'linear' ? k : k * k);
    const ek = k === 1 ? c : c * (bBig ** BigInt(gk + Lk - 1));
    rows.push({ k, rk, Lk, gk, ek });
  }
  return { b, r, gapMode, rows };
}

export function modularThermometerStats(family, b = 10, count = 80) {
  const seq = [];
  if (family === 'pow2') { for (let k = 1; k <= Math.min(count, 40); k++) seq.push(2 ** Math.min(k, 30)); }
  else if (family === 'primes') seq.push(...primesUpTo(1000).slice(0, count));
  else if (family === 'semiprimes') { for (let n = 4; seq.length < count; n++) if (bigOmega(n) === 2) seq.push(n); }
  else if (family === 'squares') { for (let k = 2; seq.length < count; k++) seq.push(k * k); }
  else if (family === 'hcn') seq.push(...HCN_LIST.slice(1, Math.min(count + 1, HCN_LIST.length)));
  let sum = 0, zeros = 0;
  const vals = seq.map(n => {
    const f = Number(residueFb(b, n));
    if (f === 0) zeros++;
    const norm = f / n;
    sum += norm;
    return { n, f, norm };
  });
  return { family, b, count: seq.length, mean: sum / seq.length, zeros, vals };
}

/* ==================== P18, P22, P23, P24: BOUNDED-PRECISION IRREDUCIBLES D_k^(b) & M_k^(b) ==================== */

export function isInDk(m, b, k) {
  const B = b ** k;
  if (m < 1 || m >= B) return false;
  const prod = BigInt(m) * BigInt(B);
  const bBig = BigInt(B);
  const mBig = BigInt(m);
  // Check if there exists a | m*B with m < a < B
  // Equivalent: factor m*B using divisors of m and divisors of B
  const dm = divisorsInt(m);
  const dB = divisorsInt(B);
  for (const x of dm) {
    for (const y of dB) {
      const a = BigInt(x) * BigInt(y);
      if (a > mBig && a < bBig && prod % a === 0n) return false;
    }
  }
  return true;
}

export function isInMk(m, b, k) {
  const B = b ** k;
  if (m <= B || m % b === 0) return false;
  const prod = BigInt(m) * BigInt(B);
  const bBig = BigInt(B);
  const mBig = BigInt(m);
  const dm = divisorsInt(m);
  const dB = divisorsInt(B);
  for (const x of dm) {
    for (const y of dB) {
      const a = BigInt(x) * BigInt(y);
      if (a > bBig && a < mBig && prod % a === 0n) return false;
    }
  }
  return true;
}

export function sieveDk(b, k) {
  const B = b ** k;
  const p1 = factorizeInt(b)[0][0];
  const minBarrier = Math.ceil(B / p1);
  const elems = [], primes = [], comps = [], coprimeComps = [];
  for (let m = minBarrier; m < B; m++) {
    if (isInDk(m, b, k)) {
      elems.push(m);
      if (isPrimeInt(m)) primes.push(m);
      else {
        comps.push(m);
        if (gcdBig(BigInt(m), BigInt(b)) === 1n) coprimeComps.push(m);
      }
    }
  }
  return { b, k, B, p1, minBarrier, elems, primes, comps, coprimeComps, mImp: coprimeComps[0] ?? B };
}

export function sieveMk(b, k, limitFactor = 2.5) {
  const B = b ** k;
  const W = upperWallWk(b, k);
  const cap = Math.min(Math.ceil(Math.max(W.val, limitFactor) * B), B + 2500);
  const elems = [], primes = [], comps = [], coprimeComps = [];
  for (let m = B + 1; m <= cap; m++) {
    if (m % b === 0) continue;
    if (isInMk(m, b, k)) {
      elems.push(m);
      if (isPrimeInt(m)) primes.push(m);
      else {
        comps.push(m);
        if (gcdBig(BigInt(m), BigInt(b)) === 1n) coprimeComps.push(m);
      }
    }
  }
  return { b, k, B, W, cap, elems, primes, comps, coprimeComps, mMaxCoprime: coprimeComps[coprimeComps.length - 1] ?? B };
}

export function upperWallWk(b, k) {
  const facs = factorizeInt(b);
  let H = 1;
  let bestVal = 0, bestNum = 1, bestDen = 1, bestIdx = 0;
  for (let i = 0; i < facs.length; i++) {
    const [p, e] = facs[i];
    const ratio = p / H;
    if (ratio > bestVal) { bestVal = ratio; bestNum = p; bestDen = H; bestIdx = i + 1; }
    H *= p ** (k * e);
  }
  const g = Number(gcdBig(BigInt(bestNum), BigInt(bestDen)));
  return { num: bestNum / g, den: bestDen / g, val: bestVal, attained: facs.length >= 2 && bestIdx === facs.length };
}

export function primePurityThresholds(b) {
  // Exact theta*(b) = min_{p nmid b} p / next_S(p) and Theta*(b) = max_{p nmid b} p / prev_S(p)
  const bPrimes = factorizeInt(b).map(([p]) => p);
  if (bPrimes.length === 1) {
    const p = bPrimes[0];
    return { b, omega: 1, theta: { num: 1, den: p, val: 1 / p }, Theta: { num: p, den: 1, val: p }, pStar: null, rStar: null };
  }
  // Generate b-smooth numbers up to 40000
  let smooth = [1];
  const CAP = 40000;
  for (const p of bPrimes) {
    const next = [];
    for (const s of smooth) {
      let cur = s;
      while (cur <= CAP) { next.push(cur); cur *= p; }
    }
    smooth = next;
  }
  smooth.sort((a, c) => a - c);
  const ps = primesUpTo(500).filter(p => b % p !== 0);
  let bestMin = 2, minNum = 1, minDen = 1, pStar = 0;
  let bestMax = 0, maxNum = 1, maxDen = 1, rStar = 0;
  for (const p of ps) {
    // find prev and next smooth
    let lo = 0, hi = smooth.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (smooth[mid] <= p) lo = mid + 1; else hi = mid; }
    const nxt = smooth[lo];
    const prv = smooth[lo - 1];
    if (p / nxt < bestMin) { bestMin = p / nxt; minNum = p; minDen = nxt; pStar = p; }
    if (p / prv > bestMax) { bestMax = p / prv; maxNum = p; maxDen = prv; rStar = p; }
  }
  return {
    b, omega: bPrimes.length,
    theta: { num: minNum, den: minDen, val: bestMin },
    Theta: { num: maxNum, den: maxDen, val: bestMax },
    pStar, rStar
  };
}

export function hereditaryTreeCounts(b, maxK = 5) {
  let layer = [];
  for (let d = 1; d < b; d++) if (isInDk(d, b, 1)) layer.push(d);
  const levels = [{ k: 1, count: layer.length, sample: layer.slice(0, 10) }];
  for (let k = 2; k <= maxK; k++) {
    const next = [];
    for (const prefix of layer) {
      for (let d = 0; d < b; d++) {
        const m = prefix * b + d;
        if (isInDk(m, b, k)) next.push(m);
      }
    }
    layer = next;
    levels.push({ k, count: layer.length, sample: layer.slice(0, 10) });
    if (layer.length > 1500) break;
  }
  return { b, levels };
}

export function bilateralNearUnitBarrier(b, k) {
  const N = b ** k;
  if (isPrimeInt(N)) return { b, k, N, prime: true, mMinus: 0, mPlus: 2 * (N + 1), u: 1, v: N };
  let u = Math.floor(Math.sqrt(N));
  while (u > 1 && N % u !== 0) u--;
  const v = N / u;
  return { b, k, N, prime: false, u, v, mMinus: (u - 1) * (v - 1), mPlus: (u + 1) * (v + 1) };
}

/* ==================== P19: RECIPROCAL SEMIPRIME ZEROS g_b(pq) = 0 ==================== */

export function checkReciprocalSemiprimeZero(b, p, q) {
  const bB = BigInt(b), pB = BigInt(p), qB = BigInt(q);
  const c1 = modPowBig(bB, qB - 1n, pB);
  const c2 = modPowBig(bB, pB - 1n, qB);
  const isZero = (c1 === 2n % pB) && (c2 === 2n % qB);
  const mod8ok = (p % 8 === 1 || p % 8 === 7) && (q % 8 === 1 || q % 8 === 7);
  return { b, p, q, bPowQ1ModP: Number(c1), bPowP1ModQ: Number(c2), isZero, mod8ok };
}

export const P19_MULTIBASE_ZEROS = [
  { b: 2, p: 89, q: 233, note: 'n₁ = 20,737 = 4·72² + 1 (Landau)' },
  { b: 2, p: 127, q: 1801, note: 'n₂ = 228,727 (p=M₇ fiber)' },
  { b: 2, p: 73, q: 48544121, note: 'n₃ = 3,543,720,833 (≤ 10¹⁰)' },
  { b: 4, p: 89, q: 601, note: 'b = 4 square base' },
  { b: 5, p: 7, q: 17, note: '119 = 7·17' },
  { b: 7, p: 31, q: 919, note: '28,489 = 31·919' },
  { b: 10, p: 31, q: 457, note: '14,167 = 31·457 (base 10!)' },
  { b: 14, p: 17, q: 47, note: '799 = 17·47' },
  { b: 20, p: 31, q: 439, note: '13,609 = 31·439' }
];

/* ==================== P20: APOLLONIAN, SODDY 3D & R^{2,1} EULER BRICKS ==================== */

export function apollonianCurvatures(maxK = 250) {
  const seenQ = new Set();
  const curvs = new Set([0, 1, 4]);
  const queue = [[0, 1, 1, 4]];
  seenQ.add('0,1,1,4');
  let head = 0;
  while (head < queue.length && queue.length < 4000) {
    const q = queue[head++];
    const sum = q[0] + q[1] + q[2] + q[3];
    for (let i = 0; i < 4; i++) {
      const kn = 2 * (sum - q[i]) - q[i];
      if (kn > 0 && kn <= maxK) {
        curvs.add(kn);
        const nxt = q.slice(); nxt[i] = kn; nxt.sort((a, b) => a - b);
        const key = nxt.join(',');
        if (!seenQ.has(key)) { seenQ.add(key); queue.push(nxt); }
      }
    }
  }
  const sorted = [...curvs].filter(k => k > 0).sort((a, b) => a - b);
  const allowed24 = new Set([0, 1, 4, 9, 12, 16]);
  const allMod24 = sorted.every(k => allowed24.has(k % 24));
  const primes = sorted.filter(isPrimeInt);
  return { maxK, count: sorted.length, curvs: sorted, allMod24, primes };
}

export function soddy3DCurvatures(maxK = 120) {
  const seen = new Set(['0,0,1,1,1']);
  const curvs = new Set([1]);
  const queue = [[0, 0, 1, 1, 1]];
  let head = 0;
  while (head < queue.length && queue.length < 5000) {
    const q = queue[head++];
    const sum = q[0] + q[1] + q[2] + q[3] + q[4];
    for (let i = 0; i < 5; i++) {
      const kn = (sum - q[i]) - q[i];
      if (kn > 0 && kn <= maxK) {
        curvs.add(kn);
        const nxt = q.slice(); nxt[i] = kn; nxt.sort((a, b) => a - b);
        const key = nxt.join(',');
        if (!seen.has(key)) { seen.add(key); queue.push(nxt); }
      }
    }
  }
  const sorted = [...curvs].sort((a, b) => a - b);
  const allMod3 = sorted.every(k => k % 3 !== 2);
  let omissions = 0;
  for (let k = 1; k <= maxK; k++) if (k % 3 !== 2 && !curvs.has(k)) omissions++;
  return { maxK, count: sorted.length, allMod3, omissions, curvs: sorted };
}

export function pythagoreanR21Brick(m, n) {
  const x = m * m - n * n, y = 2 * m * n, z = m * m + n * n;
  const a = x * z, b = y * z, c = x * y;
  const u = x * x, v = y * y, f = z * z;
  const d2 = BigInt(a) ** 2n + BigInt(b) ** 2n - BigInt(c) ** 2n;
  return { x, y, z, a, b, c, u, v, f, d2, checks: a * a - c * c === u * u && b * b - c * c === v * v && a * a + b * b === f * f };
}

/* ==================== P21 & P25: POWER-TOWERS, HCN CARMICHAEL & FERMAT TRAP ==================== */

export const HCN_LIST = [
  1, 2, 4, 6, 12, 24, 36, 48, 60, 120, 180, 240, 360, 720, 840, 1260,
  1680, 2520, 5040, 7560, 10080, 15120, 20160, 25200, 27720, 45360, 50400, 55440
];

export const HCN_SEVEN_DOUBLINGS = [
  [1, 2], [2, 4], [6, 12], [12, 24], [60, 120], [360, 720], [2520, 5040]
];

export const HCN_FOUR_MERSENNE_PEAKS = [
  { hk: 2, index: 3, formula: '2^4 − 1', digits: 2, value: '15' },
  { hk: 12, index: 25, formula: '2^24 − 1', digits: 8, value: '16,777,215' },
  { hk: 360, index: 1799, formula: '2^720 − 1', digits: 217, value: '5515652263...777813247' },
  { hk: 2520, index: 16361, formula: '2^5040 − 1', digits: 1518, value: '6206069878...932211199' }
];

export function carmichaelLambda(n) {
  if (n <= 1) return 1;
  let lam = 1n;
  for (const [p, e] of factorizeInt(n)) {
    let lp;
    if (p === 2) lp = e === 1 ? 1n : (e === 2 ? 2n : (1n << BigInt(e - 2)));
    else lp = BigInt(p - 1) * (BigInt(p) ** BigInt(e - 1));
    lam = (lam / gcdBig(lam, lp)) * lp;
  }
  return Number(lam);
}

export function hcnCarmichaelLaw(n, b = 10) {
  const lam = carmichaelLambda(n);
  const divides = n % lam === 0;
  // Split n = s_b(n) * m_b(n)
  const bPrimes = factorizeInt(b).map(([p]) => p);
  let s = 1, m = n;
  for (const p of bPrimes) while (m % p === 0) { m /= p; s *= p; }
  const nbActual = Number(residueFb(b, n)) / n;
  let nbFormula = 0;
  if (m > 1 && s > 1) {
    // (-m^{-1} mod s)/s + 1/n
    let inv = 1;
    for (let x = 1; x < s; x++) if ((x * m) % s === 1) { inv = x; break; }
    const c = ((s - inv) % s);
    nbFormula = c / s + 1 / n;
  } else if (m === 1) {
    nbFormula = 0;
  } else {
    nbFormula = 1 / n;
  }
  return { n, b, lam, divides, s, m, nbActual, nbFormula, match: Math.abs(nbActual - nbFormula) < 1e-12 };
}

export function zeroRunMetallicGain(k, g = 2) {
  // Metallic mean sigma_k = (k + sqrt(k^2 + 4))/2, frac part = sigma_k - k
  const frac = (Math.sqrt(k * k + 4) - k) / 2;
  const digits = [];
  let cur = frac;
  for (let i = 0; i < 14; i++) {
    cur *= 10;
    const d = Math.floor(cur);
    digits.push(d);
    cur -= d;
  }
  const padded = digits.join('0'.repeat(g));
  return { k, g, frac, digits: digits.join(''), padded: '0.' + padded.slice(0, 28) };
}
