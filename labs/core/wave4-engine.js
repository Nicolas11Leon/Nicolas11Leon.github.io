/* Wave 4 Exact Mathematical Engine (Paper A, Paper B, P30, P31-CM, P32, P33, ATLAS)
   Pure ES Module + BigInt — zero external dependencies, Node-testable. */

import { gcdBig } from './math-engine.js';

/* ---------- Basic Number Theory Helpers ---------- */

export function isPrimeInt(n) {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  if (n % 3 === 0) return n === 3;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false;
  }
  return true;
}

export function factorizeInt(n) {
  const out = [];
  let x = n;
  for (let p = 2; p * p <= x; p += (p === 2 ? 1 : 2)) {
    if (x % p === 0) {
      let e = 0;
      while (x % p === 0) { x /= p; e++; }
      out.push([p, e]);
    }
  }
  if (x > 1) out.push([x, 1]);
  return out;
}

export function bigOmega(n) {
  return factorizeInt(n).reduce((s, [, e]) => s + e, 0);
}

export function mobiusInt(n) {
  const f = factorizeInt(n);
  for (const [, e] of f) if (e > 1) return 0;
  return (f.length % 2 === 0) ? 1 : -1;
}

export function divisorsInt(n) {
  const small = [], large = [];
  for (let i = 1; i * i <= n; i++) {
    if (n % i === 0) {
      small.push(i);
      if (i * i !== n) large.push(n / i);
    }
  }
  return small.concat(large.reverse());
}

export function modPowBig(base, exp, mod) {
  if (mod === 1n) return 0n;
  let r = 1n, b = ((base % mod) + mod) % mod, e = exp;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return r;
}

export function modInvInt(a, m) {
  let t = 0, newT = 1, r = m, newR = ((a % m) + m) % m;
  while (newR !== 0) {
    const q = Math.floor(r / newR);
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1) return null;
  return t < 0 ? t + m : t;
}

/* ==================== PAPER A: REAL-BASE CARRY SIEVES & POLYTOPES ==================== */

export function floorLogBase(b, n) {
  // Guard exact integer powers to avoid IEEE-754 boundary wobble (e.g. log(8)/log(2)=2.9999999999999996)
  const raw = Math.log(n) / Math.log(b);
  const nearest = Math.round(raw);
  if (Math.abs(raw - nearest) < 1e-11 && Math.abs(Math.pow(b, nearest) - n) <= n * 1e-11) {
    return nearest;
  }
  return Math.floor(raw);
}

export function realCarrySieve(b, N) {
  const L = new Int32Array(N + 1);
  for (let n = 1; n <= N; n++) L[n] = floorLogBase(b, n);
  const inS = new Uint8Array(N + 1);
  const inM = new Uint8Array(N + 1);
  inS.fill(1, 2);
  inM.fill(1, 2);
  for (let d = 2; d * d <= N; d++) {
    for (let q = d; d * q <= N; q++) {
      const n = d * q;
      const sum = L[d] + L[q];
      if (sum < L[n]) inS[n] = 0;
      else if (sum === L[n]) inM[n] = 0;
    }
  }
  const S = [], M = [], Scomp = [], Mcomp = [];
  for (let n = 2; n <= N; n++) {
    const pr = isPrimeInt(n);
    if (inS[n]) { S.push(n); if (!pr) Scomp.push(n); }
    if (inM[n]) { M.push(n); if (!pr) Mcomp.push(n); }
  }
  return { b, N, S, M, Scomp, Mcomp, inS, inM };
}

export function dyadicLadder(b, depth, N) {
  const alive = new Uint8Array(N + 1);
  alive.fill(1, 2);
  const history = [];
  for (let j = 0; j < depth; j++) {
    const bj = Math.pow(b, Math.pow(2, -j));
    const mode = (j % 2 === 0) ? 'S' : 'M';
    const sv = realCarrySieve(bj, N);
    const mask = mode === 'S' ? sv.inS : sv.inM;
    let primes = 0, semis = 0, omega3 = 0;
    const comps = [];
    for (let n = 2; n <= N; n++) {
      if (alive[n] && !mask[n]) alive[n] = 0;
      if (alive[n]) {
        const om = bigOmega(n);
        if (om === 1) primes++;
        else if (om === 2) { semis++; comps.push(n); }
        else { omega3++; comps.push(n); }
      }
    }
    history.push({ d: j + 1, j, mode, base: bj, primes, semis, omega3, comps, purity: primes / (primes + semis + omega3) });
  }
  return history;
}

export const POLYTOPE_LAYERS = {
  2: { total: '1/2', chambers: [1], layers: ['1/2'], coupled: '1/8' },
  3: { total: '1/4', chambers: [1, 1], layers: ['1/6', '1/12'], coupled: '1/96' },
  4: { total: '1/8', chambers: [1, 2, 1], layers: ['1/24', '5/72', '1/72'], coupled: '1/1152' },
  5: { total: '1/16', chambers: [1, 6, 6, 1], layers: ['1/120', '17/576', '13/576', '1/480'], coupled: '1/15360' },
  6: { total: '1/32', chambers: [1, 20, 38, 20, 1], layers: ['1/720', '3769/453600', '28387/1814400', '1459/259200', '1/3600'], coupled: '1/230400' }
};

export function semiprimeSwapExponents(p, q, eMax = 60) {
  // Exact semi-convergent characterization: lambda = log_p(q)
  const lam = Math.log(q) / Math.log(p);
  const frac = x => x - Math.floor(x);
  const pInD = [], pInM = [];
  let minFrac = 1, maxFrac = 0;
  for (let k = 1; k <= eMax; k++) {
    const f = frac(k * lam);
    const tk = Math.floor(k * lam);
    const uk = Math.ceil(k * lam);
    if (f < minFrac) {
      minFrac = f;
      if (k + tk <= eMax) pInD.push(k + tk);
    }
    if (f > maxFrac) {
      maxFrac = f;
      if (k + uk <= eMax) pInM.push(k + uk);
    }
  }
  const a0 = Math.floor(lam);
  const qInD = [1, ...pInM].filter(e => e <= eMax);
  const qInM = [...Array.from({ length: Math.max(0, a0 - 1) }, (_, i) => i + 2), ...pInD].filter(e => e <= eMax);
  return { p, q, b: p * q, a0, pInD, pInM, qInD, qInM };
}

export function giantMirrorCFInfo(r) {
  const tr = (4n ** BigInt(r - 1) - 1n) / 3n;
  const log2a9 = (1 << r) * (2 * r + 1) - (6 * r + 4);
  const decDigits = Math.floor(log2a9 * Math.LOG10E * Math.LN2) + 1;
  return {
    r,
    tr,
    prefix: [0n, 1n, 1n, 4n * tr, 2n, 4n, tr, 7n, 1n],
    log2a9,
    decDigits
  };
}

export function hyperbolicExtinction(C, nMax = 14) {
  const eps = (C + Math.sqrt(C * C - 4)) / 2;
  const rows = [];
  let vPrev = 2n, vCur = BigInt(C);
  for (let n = 1; n <= nMax; n++) {
    const val = n === 1 ? vCur : (BigInt(C) * vCur - vPrev);
    if (n > 1) { vPrev = vCur; vCur = val; }
    const num = Number(val);
    const prime = val <= 9007199254740991n ? isPrimeInt(num) : null;
    rows.push({ n, val, prime, survivesS: prime });
  }
  return { C, eps, rows };
}

/* ==================== PAPER B: MOBIUS-TEICHMULLER, Z[sqrt(2)] KNIGHTS & PENNEY ==================== */

export function residueFb(b, n) {
  if (n <= 1) return 0n;
  return modPowBig(BigInt(b), BigInt(n), BigInt(n));
}

export function mobiusAntiGb(b, n) {
  let sum = 0n;
  for (const d of divisorsInt(n)) {
    const mu = mobiusInt(n / d);
    if (mu !== 0) sum += BigInt(mu) * residueFb(b, d);
  }
  return sum;
}

export const KNOWN_BASE2_ZEROS = [
  { p: 89n, q: 233n, k1: [12, 133], k2: [54, 109] },
  { p: 127n, q: 1801n, k1: [57, 428], k2: [119, 388] },
  { p: 73n, q: 48544121n, k1: [3452, 56277], k2: [33664, 42561] },
  { p: 8191n, q: 76859369n, k1: [319801, 593490], k2: [334151, 589358] },
  { p: 524287n, q: 13264529n, k1: [938683, 2013718], k2: [944453, 2011626] },
  { p: 80929n, q: 386507353n, k1: [191766, 5407627], k2: [1235634, 4623823] },
  { p: 127n, q: 269089806001n, k1: [1772807, 4588018], k2: [2602089, 4305598] },
  { p: 367n, q: 9361973132609n, k1: [9020981, 50967354], k2: [33133831, 41909794] }
];

export function coprimeKnightsForNorm(n) {
  // Solve Q(a,b) = b^2 + 2ab - a^2 = n with 1 <= a < b, gcd(a,b)=1, a+b odd
  // Note b = -a + sqrt(2a^2 + n); 1 <= a < b => n = b^2 + 2ab - a^2 > 2a^2 => a < sqrt(n/2)
  const out = [];
  const aMax = Math.floor(Math.sqrt(n / 2));
  for (let a = 1; a <= aMax; a++) {
    const disc = 2 * a * a + n;
    const s = Math.round(Math.sqrt(disc));
    if (s * s === disc) {
      const b = s - a;
      if (b > a && ((a + b) & 1) === 1 && gcdBig(BigInt(a), BigInt(b)) === 1n) {
        out.push([a, b]);
      }
    }
  }
  const fac = factorizeInt(n);
  const allMod8 = n > 1 && (n % 2 === 1) && fac.every(([p]) => p % 8 === 1 || p % 8 === 7);
  const predicted = allMod8 ? (1 << (fac.length - 1)) : 0;
  return { n, knights: out, predicted, omega: fac.length, allMod8 };
}

export function pellKnightLadder(steps = 10) {
  const rows = [];
  let p0 = 0n, p1 = 1n;
  const logEps = Math.log(1 + Math.SQRT2);
  for (let k = 1; k <= steps; k++) {
    const p2 = 2n * p1 + p0;
    const a = p1, b = p2;
    const Q = b * b + 2n * a * b - a * a;
    const logVal = Math.log(Number(Q)) / logEps;
    rows.push({ k, a, b, Q, fracLog: logVal - Math.floor(logVal) });
    p0 = p1; p1 = p2;
  }
  return rows;
}

export function penneyPrimeAnalysis(p) {
  if (!isPrimeInt(p) || p % 4 !== 1) return null;
  // Find p = x^2 + y^2 with x odd, y even; orient primary pi = a + bi === 1 (mod 2+2i)
  let x = 0, y = 0;
  for (let u = 1; u * u < p; u++) {
    const v2 = p - u * u;
    const v = Math.round(Math.sqrt(v2));
    if (v * v === v2) {
      if (u % 2 === 1) { x = u; y = v; } else { x = v; y = u; }
      break;
    }
  }
  // Primary condition in Z[i]: (a - 1) + b i divisible by 2+2i => ((a-1)+b) === 0 (mod 4) and ((a-1)-b) === 0 (mod 4)
  // Actually a + b === 1 (mod 4) with a odd, b even
  let a = x, b = y;
  if (((a + b) % 4 + 4) % 4 !== 1) a = -a;
  const NpE1 = (a - 1) * (a - 1) + b * b;
  const isPow2 = (NpE1 & (NpE1 - 1)) === 0;
  const pow2Exp = isPow2 ? Math.round(Math.log2(NpE1)) : null;
  // Classify Fermat vs Gaussian-Mersenne when nilpotent
  let kind = 'ordinary';
  if (isPow2) {
    const isFermat = ((p - 1) & (p - 2)) === 0;
    kind = isFermat ? 'Fermat (A019434)' : 'Gaussian–Mersenne (A182300)';
  }
  const wieferich = modPowBig(2n, BigInt(p - 1), BigInt(p) * BigInt(p)) === 1n;
  return { p, a, b, NpE1, isPow2, pow2Exp, kind, wieferich };
}

/* ==================== P30: ELLIPTIC DIVISIBILITY CASCADES & TUNNELL ==================== */

function ratNorm(num, den) {
  if (den < 0n) { num = -num; den = -den; }
  if (num === 0n) return [0n, 1n];
  const g = gcdBig(num, den);
  return [num / g, den / g];
}
function ratAdd([a, b], [c, d]) { return ratNorm(a * d + c * b, b * d); }
function ratSub([a, b], [c, d]) { return ratNorm(a * d - c * b, b * d); }
function ratMul([a, b], [c, d]) { return ratNorm(a * c, b * d); }
function ratDiv([a, b], [c, d]) { return ratNorm(a * d, b * c); }

export function ecAddQ(P, Q, aBig) {
  if (!P) return Q;
  if (!Q) return P;
  const [x1, y1] = P, [x2, y2] = Q;
  let lam;
  if (x1[0] === x2[0] && x1[1] === x2[1]) {
    if (y1[0] === -y2[0] && y1[1] === y2[1]) return null;
    const num = ratAdd(ratMul([3n, 1n], ratMul(x1, x1)), [aBig, 1n]);
    const den = ratMul([2n, 1n], y1);
    lam = ratDiv(num, den);
  } else {
    lam = ratDiv(ratSub(y2, y1), ratSub(x2, x1));
  }
  const x3 = ratSub(ratSub(ratMul(lam, lam), x1), x2);
  const y3 = ratSub(ratMul(lam, ratSub(x1, x3)), y1);
  return [x3, y3];
}

export function edsDenominators(aBig, x0, y0, maxN = 12) {
  const P1 = [[BigInt(x0), 1n], [BigInt(y0), 1n]];
  let cur = null;
  const D = [0n];
  for (let n = 1; n <= maxN; n++) {
    cur = ecAddQ(cur, P1, aBig);
    const den = cur ? cur[0][1] : 1n;
    // den = D_n^2
    let lo = 1n, hi = den;
    while (lo < hi) {
      const mid = (lo + hi) >> 1n;
      if (mid * mid < den) lo = mid + 1n; else hi = mid;
    }
    D.push(lo);
  }
  return D; // D[1..maxN]
}

export function tunnellCounts(n) {
  // Exact Tunnell quadratic-form counts for congruent-number curve E_n
  const countSolutions = (c1, c2, c3, target) => {
    let total = 0;
    const xm = Math.floor(Math.sqrt(target / c1));
    for (let x = -xm; x <= xm; x++) {
      const r1 = target - c1 * x * x;
      const ym = Math.floor(Math.sqrt(r1 / c2));
      for (let y = -ym; y <= ym; y++) {
        const r2 = r1 - c2 * y * y;
        if (r2 >= 0 && r2 % c3 === 0) {
          const z2 = r2 / c3;
          const z = Math.round(Math.sqrt(z2));
          if (z * z === z2) total += (z === 0 ? 1 : 2);
        }
      }
    }
    return total;
  };
  if (n % 2 === 1) {
    const A = countSolutions(2, 1, 8, n);
    const B = countSolutions(2, 1, 32, n);
    return { n, odd: true, A, B, diff: A - 2 * B, lNorm: ((A - 2 * B) ** 2) / 32, predictsCongruent: A === 2 * B };
  }
  const m = n / 2;
  const C = countSolutions(4, 1, 8, m);
  const D = countSolutions(4, 1, 32, m);
  return { n, odd: false, C, D, diff: C - 2 * D, lNorm: ((C - 2 * D) ** 2) / 16, predictsCongruent: C === 2 * D };
}

/* ==================== P31-CM: COMPLEX-MULTIPLICATION KNIGHTS ON E_n(F_p) ==================== */

function ecFpAdd(P, Q, aMod, p) {
  if (!P) return Q;
  if (!Q) return P;
  const [x1, y1] = P, [x2, y2] = Q;
  let lam;
  if (x1 === x2) {
    if ((y1 + y2) % p === 0) return null;
    const inv = modInvInt((2 * y1) % p, p);
    lam = (((3 * x1 * x1 + aMod) % p + p) % p) * inv % p;
  } else {
    const inv = modInvInt(((x2 - x1) % p + p) % p, p);
    lam = (((y2 - y1) % p + p) % p) * inv % p;
  }
  const x3 = ((lam * lam - x1 - x2) % p + p) % p;
  const y3 = ((lam * (x1 - x3) - y1) % p + p) % p;
  return [x3, y3];
}

function ecFpNeg(P, p) { return P ? [P[0], (p - P[1]) % p] : null; }

function ecFpMul(k, P, aMod, p) {
  let R = null, Q = k < 0 ? ecFpNeg(P, p) : P, m = Math.abs(k);
  while (m > 0) {
    if (m & 1) R = ecFpAdd(R, Q, aMod, p);
    Q = ecFpAdd(Q, Q, aMod, p);
    m >>= 1;
  }
  return R;
}

function sqrtModP(a, p) {
  a = ((a % p) + p) % p;
  if (a === 0) return 0;
  if (modPowBig(BigInt(a), BigInt((p - 1) >> 1), BigInt(p)) !== 1n) return null;
  if (p % 4 === 3) return Number(modPowBig(BigInt(a), BigInt((p + 1) >> 2), BigInt(p)));
  // Tonelli-Shanks
  let q = p - 1, s = 0;
  while ((q & 1) === 0) { q >>= 1; s++; }
  let z = 2;
  while (modPowBig(BigInt(z), BigInt((p - 1) >> 1), BigInt(p)) !== BigInt(p - 1)) z++;
  let m = s, c = Number(modPowBig(BigInt(z), BigInt(q), BigInt(p)));
  let t = Number(modPowBig(BigInt(a), BigInt(q), BigInt(p)));
  let r = Number(modPowBig(BigInt(a), BigInt((q + 1) >> 1), BigInt(p)));
  while (t !== 1) {
    let i = 1, tt = (t * t) % p;
    while (tt !== 1) { tt = (tt * tt) % p; i++; }
    const b = Number(modPowBig(BigInt(c), BigInt(1 << (m - i - 1)), BigInt(p)));
    m = i; c = (b * b) % p; t = (t * c) % p; r = (r * b) % p;
  }
  return r;
}

export function cmKnightGraph(n, p) {
  const aMod = ((-(n * n)) % p + p) % p;
  const points = [null];
  for (let x = 0; x < p; x++) {
    const rhs = ((x * x % p) * x + aMod * x) % p;
    const y = sqrtModP(rhs, p);
    if (y !== null) {
      points.push([x, y]);
      if (y !== 0) points.push([x, p - y]);
    }
  }
  const Np = points.length;
  const ordinary = (p % 4 === 1);
  const keyOf = P => P ? `${P[0]},${P[1]}` : 'O';

  // Pick a high-order point P1 (preferring full Z[i]-orbit when ordinary)
  let bestOrd = 1;
  const candidates = [];
  const sampleStep = Math.max(1, Math.floor(points.length / 60));
  for (let idx = 1; idx < points.length; idx += sampleStep) {
    const pt = points[idx];
    let ord = Np;
    for (const [q] of factorizeInt(Np)) {
      while (ord % q === 0 && ecFpMul(ord / q, pt, aMod, p) === null) ord /= q;
    }
    if (ord > bestOrd) { bestOrd = ord; candidates.length = 0; candidates.push(pt); }
    else if (ord === bestOrd && candidates.length < 8) candidates.push(pt);
  }

  function runBFSForPoint(P1) {
    let steps = [];
    if (ordinary) {
      const iMod = sqrtModP(p - 1, p);
      const iP = [((p - P1[0]) % p), (iMod * P1[1]) % p];
      const P2 = ecFpMul(2, P1, aMod, p);
      const iP2 = ecFpMul(2, iP, aMod, p);
      steps = [
        ecFpAdd(P2, iP, aMod, p), ecFpAdd(P2, ecFpNeg(iP, p), aMod, p),
        ecFpAdd(ecFpNeg(P2, p), iP, aMod, p), ecFpAdd(ecFpNeg(P2, p), ecFpNeg(iP, p), aMod, p),
        ecFpAdd(P1, iP2, aMod, p), ecFpAdd(P1, ecFpNeg(iP2, p), aMod, p),
        ecFpAdd(ecFpNeg(P1, p), iP2, aMod, p), ecFpAdd(ecFpNeg(P1, p), ecFpNeg(iP2, p), aMod, p)
      ];
    } else {
      const sub = new Set();
      let cur = null;
      for (let k = 0; k < bestOrd; k++) { sub.add(keyOf(cur)); cur = ecFpAdd(cur, P1, aMod, p); }
      const P2gen = points.find(pt => pt && !sub.has(keyOf(pt))) || ecFpMul(2, P1, aMod, p);
      const A2 = ecFpMul(2, P1, aMod, p), B2 = ecFpMul(2, P2gen, aMod, p);
      steps = [
        ecFpAdd(A2, P2gen, aMod, p), ecFpAdd(A2, ecFpNeg(P2gen, p), aMod, p),
        ecFpAdd(ecFpNeg(A2, p), P2gen, aMod, p), ecFpAdd(ecFpNeg(A2, p), ecFpNeg(P2gen, p), aMod, p),
        ecFpAdd(P1, B2, aMod, p), ecFpAdd(P1, ecFpNeg(B2, p), aMod, p),
        ecFpAdd(ecFpNeg(P1, p), B2, aMod, p), ecFpAdd(ecFpNeg(P1, p), ecFpNeg(B2, p), aMod, p)
      ];
    }
    const dist = new Map([['O', 0]]);
    const layers = [1];
    const queue = [null];
    let head = 0, diam = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const du = dist.get(keyOf(u));
      for (const s of steps) {
        const v = ecFpAdd(u, s, aMod, p);
        const kv = keyOf(v);
        if (!dist.has(kv)) {
          const dv = du + 1;
          dist.set(kv, dv);
          if (dv > diam) diam = dv;
          layers[dv] = (layers[dv] || 0) + 1;
          queue.push(v);
        }
      }
    }
    return { reached: dist.size, diam, layers };
  }

  let bestRes = runBFSForPoint(candidates[0]);
  for (let i = 1; i < candidates.length && bestRes.reached < Np; i++) {
    const res = runBFSForPoint(candidates[i]);
    if (res.reached > bestRes.reached) bestRes = res;
  }
  const { reached, diam, layers } = bestRes;
  return { n, p, Np, ordinary, ap: p + 1 - Np, ordP: bestOrd, reached, index: Np / reached, diam, ratio: diam / Math.sqrt(reached), layers };
}

/* ==================== P32: CARRY-FREE POWER CONCATENATIONS & EULER PHASES ==================== */

export function powerConcatHead(b, m) {
  const half = b / 2;
  const e1 = BigInt(half) ** BigInt(m);
  const a1 = e1 - 1n;
  const e2Pred = Math.ceil(Math.pow((2 * b) / 3, m) - Math.pow(10 / 9, m));
  return { b, m, e1, a1, e2Pred };
}

export function buildPowerSlots(seq, b, m, count = 8) {
  const slots = [];
  let D = 0;
  let approxSum = 0;
  let prodAngle = 0;
  let sumRe = 0, sumIm = 0;
  for (let i = 0; i < Math.min(count, seq.length); i++) {
    const s = seq[i];
    const dig = s.toString(b).length;
    D += dig;
    const width = m * dig;
    const val = BigInt(s) ** BigInt(m);
    const padded = val.toString(b).padStart(width, '0');
    const x1 = s * Math.pow(b, -D);
    const xm = Math.pow(x1, m);
    approxSum += xm;
    prodAngle += Math.PI * x1;
    sumRe += Math.cos(Math.PI * x1) - 1;
    sumIm += Math.sin(Math.PI * x1);
    slots.push({ n: i + 1, s, dig, width, val, padded, carryFree: val < (BigInt(b) ** BigInt(width)) });
  }
  return { slots, approxSum, prodAngle, sumRe, sumIm };
}

export const CHAMPERNOWNE_POWER_GIANTS = [
  { m: 1, digits: 166, index: 18, formula: 166 },
  { m: 2, digits: 324, index: 46, formula: 324 },
  { m: 3, digits: 474, index: 84, formula: 474 },
  { m: 4, digits: 616, index: 130, formula: 616 },
  { m: 5, digits: 749, index: 174, formula: 750 },
  { m: 6, digits: 876, index: 240, formula: 876 },
  { m: 7, digits: 994, index: 318, formula: 994 },
  { m: 8, digits: 1103, index: 382, formula: 1104 },
  { m: 9, digits: 1208, index: 464, formula: 1206 },
  { m: 10, digits: 1300, index: 556, formula: 1300 }
];

/* ==================== P33: MUSICAL STURMIAN CONSTANTS & p-LIMIT WINDOWS ==================== */

export function cfOfNumber(x, maxTerms = 14) {
  const d = [];
  let cur = x;
  for (let i = 0; i < maxTerms; i++) {
    const a = Math.floor(cur);
    d.push(a);
    const rem = cur - a;
    if (rem < 1e-11) break;
    cur = 1 / rem;
  }
  return d;
}

export function sturmianBreakdownFromCF(dSeq) {
  // dSeq = [0, d1, d2, d3, ...]
  const q = [1, dSeq[1]];
  let N = Infinity;
  for (let k = 2; k < dSeq.length; k++) {
    const qk = dSeq[k] * q[k - 1] + q[k - 2];
    q.push(qk);
    if (k >= 3 && N === Infinity && (dSeq[k] % q[k - 2] !== 0)) {
      N = k;
    }
  }
  return { dSeq, q, N };
}

export function sturmianWord(alpha, len = 48) {
  const bits = [];
  let disc = [];
  let sum = 0;
  for (let n = 1; n <= len; n++) {
    const c = Math.floor((n + 1) * alpha) - Math.floor(n * alpha);
    bits.push(c);
    sum += c - alpha;
    disc.push(sum);
  }
  return { bits, disc };
}

export function repunitAnalysis(b, q) {
  const bBig = BigInt(b), qBig = BigInt(q);
  const Rq = (bBig ** qBig - 1n) / (bBig - 1n);
  const cong1 = (b % q === 1);
  const fermatMod = modPowBig(bBig, Rq, Rq);
  const eulerMod = modPowBig(bBig, (Rq - 1n) / 2n, Rq);
  const isSmall = Rq <= 1000000n;
  const gb = isSmall ? mobiusAntiGb(b, Number(Rq)) : null;
  const mu = isSmall ? mobiusInt(Number(Rq)) : null;
  return { b, q, Rq, cong1, fermatMod, eulerMod, gb, mu, eulerJacobiPass: cong1 ? null : (eulerMod === 1n) };
}

export const PLIMIT_WINDOWS = [
  { b: 12, limit: '3-limit', low: '37/48', high: '47/36', cents: 912.2 },
  { b: 30, limit: '5-limit', low: '13/15', high: '7/6', cents: 514.6 },
  { b: 210, limit: '7-limit', low: '11/12', high: '11/10', cents: 315.6 },
  { b: 2310, limit: '11-limit', low: '37/40', high: '13/12', cents: 273.5 },
  { b: 30030, limit: '13-limit', low: '17/18', high: '17/16', cents: 203.9 }
];

export const BILATERAL_EDO_ATLAS = [
  { interval: 'Fifth (3/2)', b: 6, flat: [1, 2, 7, 12, 53, 359, 665], sharp: [1, 3, 5, 17, 29, 41, 94, 147, 200, 253] },
  { interval: 'Major Third (5/4)', b: 10, flat: [1, 4, 7, 10, 13, 16, 19, 22, 25, 28], sharp: [1, 2, 3, 31, 59, 205, 351, 497, 643] },
  { interval: 'Harmonic Seventh (7/4)', b: 14, flat: [31, 57, 83, 109, 680], sharp: [6, 11, 16, 21, 26, 135, 244, 353, 462] },
  { interval: 'Major Sixth (5/3)', b: 15, flat: [7, 9, 11, 13, 28, 71, 114], sharp: [15, 43, 200, 357, 514] }
];

/* ==================== ATLAS: VERIFIED 33-NODE RESEARCH GRAPH ==================== */

export const ATLAS_EDGES = [
  ['P01', 'P02', 'Engel/Pierce → Formal Laurent & Lüroth'],
  ['P01', 'P05', 'Copeland–Erdős A403095 & ceexp core'],
  ['P01', 'P17', 'Zero-padding Engel cascades'],
  ['P01', 'P32', 'Power concatenations & head laws'],
  ['P02', 'P03', 'Lüroth invariant trap & Laurent duality'],
  ['P03', 'P33', 'Pierce reflection proved via octave complement'],
  ['P04', 'P07', 'f_b(n)=b^n mod n → inverse & iterated orbits'],
  ['P04', 'P08', 'Residue dynamics → Möbius–Teichmüller g_b'],
  ['P05', 'Paper A', 'ceexp interval certification of real-base C_b'],
  ['P05', 'P30', 'ceexp certification of EDS Engel/Pierce cascades'],
  ['P05', 'P33', 'ceexp certification of musical Sturmian constants'],
  ['P06', 'P33', 'Richaud–Degert √(m²±r) breakdown N=4,5'],
  ['P07', 'P08', 'Inverse operators → p-adic Teichmüller digits'],
  ['P08', 'P19', 'g_b(n) → reciprocal semiprime zeros g_b(pq)=0'],
  ['P08', 'Paper B', 'Sub-base closure, twin-prime impossibility & Penney'],
  ['P08', 'P33', 'Repunit collapse g_b(R_q) = -μ(R_q)b'],
  ['P09', 'P13', 'Root carry chains → prime-product phase locking'],
  ['P09', 'P15', 'Class-I hyperuniformity & DFT spectrum'],
  ['P09', 'P33', 'Sturmian bounded discrepancy variance 1/12'],
  ['P10', 'P16', 'k-almost primes → τ_r-records & Double Primorial'],
  ['P11', 'P21', 'Liouville / Roth transcendence & giant CFs'],
  ['P12', 'Paper B', 'Companion matrix Fermat lift mod p²'],
  ['P14', 'Paper C', 'Lattice polytope volumes → V_6 = 964/15 peak'],
  ['P15', 'P32', 'Carry-free slots & Copeland–Erdős scale'],
  ['P16', 'P25', 'τ_r-records vs HCN Carmichael law λ(n)|n'],
  ['P18', 'P22', 'D_k^(b) birth → prime-purity windows & collapse'],
  ['P19', 'Paper B', '8 base-2 zeros → Z[√2] knights 2^(ω-1) law'],
  ['P20', 'P31-CM', 'Arithmetic dynamics → CM knights on E_n(F_p)'],
  ['P21', 'P30', 'Super-exponential cascades → elliptic Roth threshold'],
  ['P22', 'P23', 'Sub-unit D_k^(b) ↔ super-unit mirror M_k^(b)'],
  ['P23', 'P24', 'Mirror barriers → hereditary truncatable trees'],
  ['P23', 'Paper A', 'Discrete D_k/M_k → real-base carry sieve S_b/M_b'],
  ['P24', 'Paper A', 'Mirror binary C(M_{2r}^{(2)}) → giant CF a_9'],
  ['P25', 'Paper B', 'HCN Carmichael law → hereditary zero fiber'],
  ['Paper A', 'P33', 'Semiprime swap duality → bilateral EDO atlas & b*'],
  ['Paper B', 'P30', 'Congruent-number E_n(F_p) & Penney [-1+i]'],
  ['P30', 'P31-CM', 'E_n(F_p) Frobenius traces → ordinary vs supersingular CM knights'],
  ['P31-CM', 'Paper C', 'Generalized knights → exact d-D balls in Z^d (∀d≥3)']
];
