/* Wave 2 Exact Mathematical Engine (P09–P16)
   Pure ES Module + BigInt — zero external dependencies, Node-testable. */

import { gcdBig, primesUpTo, combBig } from './math-engine.js';
import { isPrimeInt, factorizeInt, bigOmega, modPowBig } from './wave4-engine.js';

/* ==================== P09: SIGMA-DELTA HYPERUNIFORMITY & ROOT POLYGONS ==================== */

export function sigmaDeltaSim(driveKind, b = 1, N = 256, r0 = 0.142857142857) {
  const u = [];
  if (driveKind === 'sqrt_primes') {
    const ps = primesUpTo(2500).slice(0, N);
    ps.forEach(p => u.push(Math.sqrt(p) % 1));
  } else if (driveKind === 'golden') {
    const phi = (Math.sqrt(5) - 1) / 2;
    for (let k = 1; k <= N; k++) u.push((k * phi) % 1);
  } else {
    for (let k = 1; k <= N; k++) u.push(Math.sqrt(k) % 1);
  }
  const c = [], r = [], e = [];
  let rk = r0;
  for (let k = 0; k < u.length; k++) {
    const s = b * rk + u[k];
    const ck = Math.floor(s);
    rk = s - ck;
    c.push(ck);
    r.push(rk);
    e.push(ck - u[k]);
  }
  // Window variance W_L for L = 1..24
  const winVar = [];
  for (let L = 1; L <= 24; L++) {
    const sums = [];
    for (let i = 0; i + L <= e.length; i++) {
      let s = 0;
      for (let j = 0; j < L; j++) s += e[i + j];
      sums.push(s);
    }
    const mean = sums.reduce((a, v) => a + v, 0) / sums.length;
    const v = sums.reduce((a, x) => a + (x - mean) ** 2, 0) / sums.length;
    const theory = ((b - 1) ** 2 / 12) * L + b / 6;
    winVar.push({ L, emp: v, theory });
  }
  // Power spectrum S_e(w) via DFT on e
  const M = Math.min(128, e.length);
  const psd = [];
  for (let k = 1; k <= M / 2; k++) {
    const w = (2 * Math.PI * k) / M;
    let re = 0, im = 0;
    for (let n = 0; n < M; n++) {
      re += e[n] * Math.cos(w * n);
      im -= e[n] * Math.sin(w * n);
    }
    psd.push({ w, emp: (re * re + im * im) / M, theory: (b * b + 1 - 2 * b * Math.cos(w)) / 12 });
  }
  return { b, N: u.length, c, r, e, winVar, psd };
}

export function rootPolygonWalk(d, N = 400) {
  const pts = [[0, 0]];
  let phase = 0, x = 0, y = 0;
  for (let j = 1; j <= N; j++) {
    const rt = Math.pow(j, 1 / d);
    phase += rt - Math.floor(rt);
    const ang = 2 * Math.PI * phase;
    x += Math.cos(ang);
    y += Math.sin(ang);
    pts.push([x, y]);
  }
  const n = d + 1;
  const rad = factorizeInt(n).reduce((a, [p]) => a * p, 1);
  const period = d % 2 === 0 ? 2 * rad : (d % 4 === 1 ? rad / 2 : rad);
  // Check Korselt-Carmichael or prime for even d regularity
  let isRegular = false;
  if (d % 2 === 0) {
    if (isPrimeInt(n)) isRegular = true;
    else {
      const f = factorizeInt(n);
      if (f.every(([, e]) => e === 1) && f.every(([p]) => (n - 1) % (p - 1) === 0)) isRegular = true;
    }
  }
  return { d, n, period, isEven: d % 2 === 0, isRegular, pts };
}

/* ==================== P10: k-ALMOST PRIMES & LCM EXTINCTION ==================== */

export function kAlmostPrimesList(k, maxN = 1200) {
  const out = [];
  for (let n = 2; n <= maxN; n++) {
    if (bigOmega(n) === k) out.push(n);
  }
  return out;
}

export function universalMod2kPrefix(k, b) {
  const M = 1 << k;
  const m = ((b - 2) % M + M) % M;
  const re = ((1 - b) % M + M) % M;
  const b1 = Math.floor((b - 2) / M);
  const b2 = Math.floor((2 * b - 4) / (2 * m + 1));
  const a1 = Math.floor((b + M - 2) / M);
  const a2 = Math.ceil((2 * b - 2) / (2 * re + 1));
  const prefix = [M, 3 * (M >> 1), 9 * (M >> 2), 5 * (M >> 1)];
  return { k, b, M, prefix, pierce: [b1, b2], engel: [a1, a2] };
}

export function lcmGrowthRatioCurve(k, count = 80) {
  const seq = kAlmostPrimesList(k, k <= 2 ? 2500 : (k === 3 ? 6000 : 14000)).slice(0, count);
  let L = 1n;
  const rows = [];
  for (let i = 0; i < seq.length; i++) {
    const a = BigInt(seq[i]);
    L = (L / gcdBig(L, a)) * a;
    const s = L.toString();
    const lnL = Math.log(Number(s.slice(0, 15))) + (s.length - Math.min(15, s.length)) * Math.LN10;
    const n = i + 1;
    rows.push({ n, a: seq[i], lnLOverN: lnL / n });
  }
  return rows;
}

/* ==================== P11: MULTIPLICATIVE FIBONACCI CONCATENATIONS ==================== */

export function multFibAnalysis(m1, m2, b, K = 10) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rho = (phi * Math.log(m1) + phi * phi * Math.log(m2)) / Math.log(b);
  const bFacs = factorizeInt(b);
  const valP = (n, p) => { let v = 0, x = n; while (x % p === 0) { x /= p; v++; } return v; };
  let cD = 0;
  const lambdas = bFacs.map(([r, e]) => {
    const lam = e - (valP(m1, r) / phi + valP(m2, r)) / rho;
    if (lam > 0) cD += (lam * Math.log(r)) / Math.log(b);
    return { r, e, lam };
  });
  const threshold = 3 / (2 * Math.sqrt(5));
  const muMinus1 = 3 / (Math.sqrt(5) * cD);
  const mu0 = 3 / (2 * cD);
  const rothTranscendental = cD < threshold;
  const ridoutTranscendental = cD < 1 - 1e-12;

  // First K multiplicative Fibonacci blocks (arbitrary base b >= 2)
  const baseDigitsLen = (val, base) => {
    const B = BigInt(base);
    let x = val, d = 0;
    const headDigs = [];
    while (x > 0n) { headDigs.push(Number(x % B)); x /= B; d++; }
    headDigs.reverse();
    const headStr = base <= 36
      ? headDigs.slice(0, 18).map(v => v.toString(base)).join('')
      : headDigs.slice(0, 8).map(v => `[${v}]`).join('');
    return { d: Math.max(1, d), head: headStr + (d > (base <= 36 ? 18 : 8) ? '…' : '') };
  };
  const blocks = [];
  let a = BigInt(m1), c = BigInt(m2), S = 0;
  for (let k = 1; k <= K; k++) {
    const mk = k === 1 ? a : (k === 2 ? c : a * c);
    if (k >= 3) { a = c; c = mk; }
    const { d, head } = baseDigitsLen(mk, b);
    S += d;
    blocks.push({ k, digits: d, cumDigits: S, head });
  }
  return { m1, m2, b, rho, cD, threshold, muMinus1, mu0, rothTranscendental, ridoutTranscendental, lambdas, blocks };
}

/* ==================== P12: VANDERMONDE CONSERVATION & MATRIX FERMAT ==================== */

export function matrixFermatAnalysis(P, Q, p) {
  // M = [[P, -Q], [1, 0]], Delta = P^2 - 4Q
  const p2 = BigInt(p) * BigInt(p);
  const pB = BigInt(p);
  const delta = P * P - 4 * Q;
  const leg = Number(modPowBig(BigInt(((delta % p) + p) % p), BigInt((p - 1) >> 1), pB));
  const eps = leg === 1 ? 1 : (leg === p - 1 ? -1 : 0);
  const exp = p - eps;

  const matMul = (A, B, mod) => [
    [((A[0][0] * B[0][0] + A[0][1] * B[1][0]) % mod + mod) % mod, ((A[0][0] * B[0][1] + A[0][1] * B[1][1]) % mod + mod) % mod],
    [((A[1][0] * B[0][0] + A[1][1] * B[1][0]) % mod + mod) % mod, ((A[1][0] * B[0][1] + A[1][1] * B[1][1]) % mod + mod) % mod]
  ];
  let res = [[1n, 0n], [0n, 1n]];
  let base = [[((BigInt(P) % p2) + p2) % p2, ((-BigInt(Q) % p2) + p2) % p2], [1n, 0n]];
  let e = exp;
  while (e > 0) {
    if (e & 1) res = matMul(res, base, p2);
    base = matMul(base, base, p2);
    e >>= 1;
  }
  const lam = eps === 1 ? 1n : (((BigInt(Q) % p2) + p2) % p2);
  // Q_p(M) = (M^{p-eps} - lam*I) / p mod p
  const q00 = (((res[0][0] - lam) % p2 + p2) % p2) / pB;
  const q01 = (res[0][1] % p2) / pB;
  const q10 = (res[1][0] % p2) / pB;
  const q11 = (((res[1][1] - lam) % p2 + p2) % p2) / pB;
  const traceModP = Number((q00 + q11) % pB);
  const cp = Number(q10 % pB);
  const detModP = Number((((q00 * q11 - q01 * q10) % pB) + pB) % pB);
  const rankFp = (q00 === 0n && q01 === 0n && q10 === 0n && q11 === 0n) ? 0 : (detModP === 0 ? 1 : 2);
  return { P, Q, p, delta, eps, exp, Qp: [[Number(q00), Number(q01)], [Number(q10), Number(q11)]], traceModP, cp, rankFp, isLucasWieferich: cp === 0 };
}

export function isPowerful(n) {
  if (n < 1) return false;
  return factorizeInt(n).every(([, e]) => e >= 2);
}

export function isAchilles(n) {
  if (n < 2) return false;
  const f = factorizeInt(n);
  if (!f.every(([, e]) => e >= 2)) return false;
  let g = BigInt(f[0][1]);
  for (let i = 1; i < f.length; i++) g = gcdBig(g, BigInt(f[i][1]));
  return g === 1n;
}

export function checkPowerInvariance(b, n, k = 2) {
  const N = BigInt(n), B = BigInt(b);
  const r1 = modPowBig(B, N, N);
  const rk = modPowBig(B, N ** BigInt(k), N);
  return { b, n, k, r1: Number(r1), rk: Number(rk), invariant: r1 === rk };
}

/* ==================== P13: PRIME-PRODUCT PHASE-LOCKING & POWERFUL/ACHILLES ==================== */

export function primeProductPhaseSlips(N = 400) {
  const ps = primesUpTo(5000).slice(0, N + 1);
  let r = 0, sumEps = 0, W2 = 0, slips = 0;
  const series = [];
  for (let k = 0; k < N; k++) {
    const p1 = ps[k], p2 = ps[k + 1];
    const rt = Math.sqrt(p1 * p2);
    const x = rt - Math.floor(rt);
    const eps = 1 - x;
    sumEps += eps;
    if (k >= 1) W2 += ((p2 - p1) ** 2) / (8 * p1);
    const s = r + x;
    const c = Math.floor(s);
    r = s - c;
    if (c === 0) slips++;
    if (k < 25 || (k + 1) % 10 === 0 || k === N - 1) {
      series.push({ k: k + 1, p1, p2, c, slips, ceilSumEps: Math.ceil(sumEps), W2 });
    }
  }
  return { N, slips, sumEps, W2, series };
}

export function powerfulVsAchillesSim(limit = 3000) {
  const pow = [], ach = [];
  for (let n = 1; n <= limit; n++) {
    if (isPowerful(n)) pow.push(n);
    if (isAchilles(n)) ach.push(n);
  }
  const runChain = (arr) => {
    let r = 0, ones = 0, maxSqRun = 0, curSqRun = 0;
    for (const a of arr) {
      const rt = Math.sqrt(a);
      const frac = rt - Math.floor(rt);
      if (frac < 1e-12) { curSqRun++; if (curSqRun > maxSqRun) maxSqRun = curSqRun; }
      else curSqRun = 0;
      const s = r + frac;
      const c = Math.floor(s);
      r = s - c;
      ones += c;
    }
    return { count: arr.length, carryRate: ones / arr.length, maxSqRun };
  };
  return { limit, powerful: runChain(pow), achilles: runChain(ach), samplePow: pow.slice(0, 16), sampleAch: ach.slice(0, 12) };
}

/* ==================== P14: BORWEIN INTEGRALS, F2 POLYTOPES & ETERNAL POLYGONS ==================== */

export function borweinSequenceAudit(kind) {
  let seq = [], eternal = false;
  if (kind === 'primes') seq = primesUpTo(30);
  else if (kind === 'odd_primes') seq = primesUpTo(50).slice(1);
  else if (kind === 'semiprimes') {
    for (let n = 4; seq.length < 18; n++) if (bigOmega(n) === 2) seq.push(n);
  } else if (kind === 'mult_fib') seq = [2, 3, 6, 18, 108];
  else if (kind === 'squares') { for (let n = 2; n <= 16; n++) seq.push(n * n); eternal = true; }
  else if (kind === 'factorials') { let f = 1; for (let n = 2; n <= 10; n++) { f *= n; seq.push(f); } eternal = true; }
  else if (kind === 'achilles') { for (let n = 2; seq.length < 12; n++) if (isAchilles(n)) seq.push(n); eternal = true; }

  let sum = 0;
  let breakIdx = -1;
  const steps = [];
  for (let i = 0; i < seq.length; i++) {
    sum += 1 / seq[i];
    if (breakIdx === -1 && sum > 1) breakIdx = i;
    steps.push({ idx: i + 1, a: seq[i], sum, broken: sum > 1 });
  }
  let dropDeficit = 0;
  if (breakIdx >= 0) {
    const n = breakIdx + 1;
    let prod = 1, fact = 1;
    for (let i = 0; i < n; i++) { prod *= seq[i]; fact *= (i + 1); }
    dropDeficit = (prod / (Math.pow(2, n - 1) * fact)) * Math.pow(sum - 1, n);
  }
  return { kind, eternal, breakIdx: breakIdx >= 0 ? breakIdx + 1 : null, breakVal: breakIdx >= 0 ? seq[breakIdx] : null, finalSum: sum, dropDeficit, steps };
}

export function polygonPhaseLockSim(kind, count = 40) {
  let seq = [];
  if (kind === 'odd_primes') seq = primesUpTo(300).slice(1, count + 1);
  else if (kind === 'integers') for (let n = 3; n < 3 + count; n++) seq.push(n);
  else if (kind === 'squares') for (let k = 2; k < 2 + count; k++) seq.push(k * k);
  else { for (let n = 4; seq.length < count; n++) if (bigOmega(n) === 2) seq.push(n); }

  let r = 0, delta = 0;
  const slipsAt = [];
  const rows = [];
  for (const n of seq) {
    const a = (n / (2 * Math.PI)) * Math.sin((2 * Math.PI) / n);
    delta += (1 - a);
    const s = r + a;
    const c = Math.floor(s);
    r = s - c;
    if (c === 0) slipsAt.push(n);
    rows.push({ n, a, c, delta });
  }
  return { kind, slipsAt, slipCount: slipsAt.length, delta, rows };
}

/* ==================== P15: CARRY-FREE RADICAL MAP PHI_b(n) ==================== */

export function radicalPhiB(n, b = 10) {
  const ps = primesUpTo(200);
  const facs = factorizeInt(n);
  const facSet = new Set(facs.map(([p]) => p));
  let S = 0, val = 0;
  const bands = [];
  let maxPrime = facs.length ? facs[facs.length - 1][0] : 2;
  for (const p of ps) {
    const L = p.toString(b).length;
    S += L;
    const active = facSet.has(p);
    if (active) val += p * Math.pow(b, -S);
    if (p <= Math.max(maxPrime, 13)) {
      bands.push({ p, L, S, active, slot: active ? p.toString(b) : '0'.repeat(L) });
    }
    if (p > Math.max(maxPrime, 13)) break;
  }
  const digitStr = '0.' + bands.map(x => x.slot).join('');
  return { n, b, rad: facs.reduce((a, [p]) => a * p, 1), val, digitStr, bands };
}

export function staircaseGb(primesSelected) {
  const ps = primesUpTo(100);
  const set = new Set(primesSelected);
  let prob = 1, cdf = 0;
  for (const p of ps) {
    if (set.has(p)) {
      cdf += (1 - 1 / p) * prob;
      prob *= (1 / p);
    } else {
      prob *= (1 - 1 / p);
    }
    if (prob < 1e-12) break;
  }
  return cdf;
}

/* ==================== P16: TAU_r RECORDS & DOUBLE-PRIMORIAL THEOREM ==================== */

export function tauRCount(n, r) {
  const facs = factorizeInt(n);
  let poly = new Array(r + 1).fill(0);
  poly[0] = 1;
  for (const [, e] of facs) {
    const next = new Array(r + 1).fill(0);
    for (let deg = 0; deg <= r; deg++) {
      for (let f = 0; f <= e && deg + f <= r; f++) next[deg + f] += poly[deg];
    }
    poly = next;
  }
  return poly[r];
}

export function tauRRecords(r = 2, limit = 5000, coprimeTo = 1) {
  const out = [];
  let best = 0;
  for (let n = 2; n <= limit; n++) {
    if (coprimeTo > 1 && gcdBig(BigInt(n), BigInt(coprimeTo)) !== 1n) continue;
    const t = tauRCount(n, r);
    if (t > best) {
      best = t;
      const facs = factorizeInt(n);
      const maxExp = Math.max(...facs.map(([, e]) => e));
      out.push({ n, tauR: t, facs, maxExp, isRFree: maxExp <= r });
    }
  }
  return out;
}
