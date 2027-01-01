/* Wave 1 Exact Mathematical Engine (P01–P08)
   Pure ES Module + BigInt — zero external dependencies, Node-testable. */

import { gcdBig, primesUpTo, engelExactRational, pierceExactRational } from './math-engine.js';
import { isPrimeInt, factorizeInt, mobiusInt, divisorsInt, modPowBig, modInvInt, residueFb, mobiusAntiGb } from './wave4-engine.js';

/* ==================== P01 & P05: CERTIFIED INTERVAL EXPANSIONS ==================== */

export const OEIS_A403095 = [
  5, 6, 15, 15, 20, 360, 644, 807, 1508, 3651,
  5342, 5617, 6876, 22401, 43622, 75387, 186209, 326745, 1035628, 2789602
];

export const COPELAND_ERDOS_PIERCE = [
  4, 17, 35, 133, 611, 725, 1005, 1472, 2006, 2839,
  3654, 19524, 30947, 35145, 39189
];

export function lurothExactRational(pBig, qBig, maxTerms = 24) {
  // x in (0, 1): a = ceil(q/p), T(x) = a(a-1)(x - 1/a) = (a-1)(a*p - q)/q
  let p = pBig, q = qBig;
  const out = [];
  while (p > 0n && out.length < maxTerms) {
    const a = (q + p - 1n) / p;
    out.push(a);
    p = (a - 1n) * (a * p - q);
    if (p > 0n) {
      const g = gcdBig(p, q);
      p /= g; q /= g;
    }
  }
  return out;
}

export function cfExactRational(pBig, qBig, maxTerms = 30) {
  let a = pBig, b = qBig;
  const out = [];
  while (b > 0n && out.length < maxTerms) {
    const q = a / b;
    const r = a % b;
    out.push(q);
    a = b;
    b = r;
  }
  return out;
}

export function greedyExactRational(pBig, qBig, maxTerms = 10) {
  let p = pBig, q = qBig;
  const out = [];
  while (p > 0n && out.length < maxTerms) {
    const a = (q + p - 1n) / p;
    out.push(a);
    p = a * p - q;
    q = q * a;
    if (p > 0n) {
      const g = gcdBig(p, q);
      p /= g; q /= g;
    }
  }
  return out;
}

export function buildConcatInterval(kind, base = 10, maxDigits = 80) {
  let digits = '';
  if (kind === 'ce') {
    const ps = primesUpTo(2000);
    for (const p of ps) {
      const s = p.toString(base);
      if (digits.length + s.length > maxDigits) { digits += s.slice(0, maxDigits - digits.length); break; }
      digits += s;
    }
  } else if (kind === 'champ') {
    for (let n = 1; digits.length < maxDigits; n++) {
      const s = n.toString(base);
      if (digits.length + s.length > maxDigits) { digits += s.slice(0, maxDigits - digits.length); break; }
      digits += s;
    }
  } else if (kind === 'fib') {
    let a = 1, b = 1;
    while (digits.length < maxDigits) {
      const s = a.toString(base);
      if (digits.length + s.length > maxDigits) { digits += s.slice(0, maxDigits - digits.length); break; }
      digits += s;
      const c = a + b; a = b; b = c;
    }
  }
  let m = 0n;
  const bBig = BigInt(base);
  for (const ch of digits) m = m * bBig + BigInt(parseInt(ch, base));
  const den = bBig ** BigInt(digits.length);
  return { kind, base, digits, loNum: m, hiNum: m + 1n, den };
}

function ceilDiv(a, b) { return (a + b - 1n) / b; }

export function certifyIntervalExpansion(scheme, loNum, hiNum, den, maxTerms = 40) {
  if (scheme === 'cf') return certifyIntervalCF(loNum, hiNum, den, maxTerms);
  // Exact interval cylinder theorem: emit a_k ONLY if d(lo) == d(hi)
  let lp = loNum, lq = den, hp = hiNum, hq = den;
  const terms = [];
  let haltedReason = 'max_terms';
  for (let i = 0; i < maxTerms; i++) {
    if (lp <= 0n || hp <= 0n) { haltedReason = 'zero_hit'; break; }
    if (scheme === 'engel') {
      const aL = ceilDiv(lq, lp), aH = ceilDiv(hq, hp);
      if (aL !== aH) { haltedReason = `boundary (${aH} vs ${aL})`; break; }
      terms.push(aL);
      lp = aL * lp - lq; hp = aL * hp - hq;
    } else if (scheme === 'pierce') {
      const aL = lq / lp, aH = hq / hp;
      if (aL !== aH) { haltedReason = `boundary (${aH} vs ${aL})`; break; }
      terms.push(aL);
      // Decreasing map T(x) = 1 - a*x swaps endpoints!
      const nLp = hq - aL * hp, nLq = hq;
      const nHp = lq - aL * lp, nHq = lq;
      lp = nLp; lq = nLq; hp = nHp; hq = nHq;
    } else if (scheme === 'luroth') {
      const aL = ceilDiv(lq, lp), aH = ceilDiv(hq, hp);
      if (aL !== aH) { haltedReason = `boundary (${aH} vs ${aL})`; break; }
      terms.push(aL);
      lp = (aL - 1n) * (aL * lp - lq);
      hp = (aL - 1n) * (aL * hp - hq);
    } else if (scheme === 'greedy') {
      const aL = ceilDiv(lq, lp), aH = ceilDiv(hq, hp);
      if (aL !== aH) { haltedReason = `boundary (${aH} vs ${aL})`; break; }
      terms.push(aL);
      lp = aL * lp - lq; lq = lq * aL;
      hp = aL * hp - hq; hq = hq * aL;
    }
    if (lp > 0n) { const g = gcdBig(lp, lq); lp /= g; lq /= g; }
    if (hp > 0n) { const g = gcdBig(hp, hq); hp /= g; hq /= g; }
  }
  return { terms, haltedReason };
}

export function certifyIntervalCF(loNum, hiNum, den, maxTerms = 80) {
  let lp = loNum, lq = den, hp = hiNum, hq = den;
  const terms = [];
  let haltedReason = 'max_terms';
  for (let i = 0; i < maxTerms; i++) {
    const aL = lp / lq, aH = hp / hq;
    if (aL !== aH) { haltedReason = `boundary (${aL} vs ${aH})`; break; }
    terms.push(aL);
    const rL = lp - aL * lq, rH = hp - aL * hq;
    if (rL <= 0n || rH <= 0n) { haltedReason = 'exact_stop'; break; }
    const nLp = hq, nLq = rH, nHp = lq, nHq = rL;
    lp = nLp; lq = nLq; hp = nHp; hq = nHq;
  }
  return { terms, haltedReason };
}

export function float64Expansion(scheme, x, maxTerms = 25) {
  const out = [];
  let cur = x;
  for (let i = 0; i < maxTerms; i++) {
    if (!Number.isFinite(cur) || cur <= 1e-15) break;
    if (scheme === 'engel') {
      const a = Math.ceil(1 / cur);
      out.push(a);
      cur = a * cur - 1;
    } else if (scheme === 'pierce') {
      const a = Math.floor(1 / cur);
      out.push(a);
      cur = 1 - a * cur;
    } else if (scheme === 'luroth') {
      const a = Math.ceil(1 / cur);
      out.push(a);
      cur = (a - 1) * (a * cur - 1);
    } else if (scheme === 'cf') {
      const a = Math.floor(cur);
      out.push(a);
      const rem = cur - a;
      if (rem < 1e-14) break;
      cur = 1 / rem;
    }
  }
  return out;
}

export function champernowneB4Exact(b) {
  const B = BigInt(b);
  const b1 = B - 2n;
  const b2 = B * (B - 2n);
  const b3 = (B - 1n) ** 2n;
  const num = (B ** BigInt(b - 3)) * ((B + 1n) ** 2n);
  const den = ((B - 2n) ** 2n) * (B ** 3n + 2n);
  const b4 = num / den;
  // High-precision log of BigInt b4 via leading digits
  const bigLn = (x) => {
    const s = x.toString();
    const head = Number(s.slice(0, 15));
    return Math.log(head) + (s.length - Math.min(15, s.length)) * Math.LN10;
  };
  const eta3 = 1 + bigLn(b4) / bigLn(b1 * b2 * b3);
  const excess = Math.log(b) * (eta3 - (b - 1) / 5);
  return { b, b1, b2, b3, b4, eta3, excess, aboveSixTwentyFifths: excess > 0.24 };
}

/* ==================== P02: M-BONACCI & LUROTH COLLAPSE ==================== */

export function mbonacciPierce(m, b) {
  const B = BigInt(b), M = BigInt(m);
  const Dm = ((B - 2n) * (B ** M) + 1n) / (B - 1n);
  const num = B ** BigInt(m - 1);
  const terms = pierceExactRational(num, Dm, 120);
  const bottleneck = ((M - 2n) * (M ** M) + 1n) / (M - 1n);
  return { m, b, Dm, terms, length: terms.length, bottleneck, maxPossible: Number(bottleneck) + 5 };
}

export function ceLurothCollapseFormula(b) {
  if (b % 2 === 0) {
    const M = Math.floor(Math.log2((b - 3) / 3));
    return { b, parity: 'even', head: [b / 2, 2, 3], runTwos: M };
  }
  const M = Math.floor(Math.log2((b - 4) / 5));
  return { b, parity: 'odd', head: [(b - 1) / 2, 5], runTwos: M };
}

/* ==================== P03: LUROTH TRAPS, 2-ADIC OBSTRUCTION & FH MENUS ==================== */

export function lurothTrapSequence(u0, blocks = 5) {
  const rows = [];
  let u = BigInt(u0);
  const digits = [];
  for (let k = 1; k <= blocks; k++) {
    const d3 = 2n * u * u;
    digits.push(2n, 2n, d3);
    rows.push({ k, u, d3, yApprox: 1 - (Number(u) ** 2 - 1) * ((Number(u) - Math.sqrt(Number(u) ** 2 - 1)) ** 2) });
    u = 2n * u * u - 1n;
  }
  return { u0, rows, digits };
}

export function chebyshevEval(n, x) {
  if (n === 0) return 1n;
  if (n === 1) return x;
  let t0 = 1n, t1 = x;
  for (let k = 2; k <= n; k++) {
    const t2 = 2n * x * t1 - t0;
    t0 = t1; t1 = t2;
  }
  return t1;
}

export function v2Big(n) {
  if (n === 0n) return Infinity;
  let x = n < 0n ? -n : n, c = 0;
  while ((x & 1n) === 0n) { x >>= 1n; c++; }
  return c;
}

export function fhMenuCounts(b) {
  const B = b * b;
  const B4 = BigInt(b) ** 4n;
  const BB1 = BigInt(B) * BigInt(B + 1);
  const pierce = [], engel = [], both = [];
  for (let h = 1; h < B; h++) {
    const H = BigInt(h);
    const isP = (B4 % H === 0n);
    const isE = (BB1 % BigInt(B - h) === 0n);
    if (isP) pierce.push(h);
    if (isE) engel.push(h);
    if (isP && isE) both.push(h);
  }
  return { b, B, pierce, engel, both };
}

/* ==================== P04: RESIDUES, RESONANCES & P_b-ADIC EXTINCTION ==================== */

export function splitBSmooth(b, n) {
  const bPrimes = factorizeInt(b).map(([p]) => p);
  let s = 1, u = n;
  for (const p of bPrimes) {
    while (u % p === 0) { u /= p; s *= p; }
  }
  return { s, u };
}

export function multOrderMod(a, m) {
  if (m <= 1) return 1;
  if (gcdBig(BigInt(a), BigInt(m)) !== 1n) return null;
  let cur = a % m, k = 1;
  while (cur !== 1 && k <= m) { cur = (cur * a) % m; k++; }
  return cur === 1 ? k : null;
}

export function eulerPhiInt(n) {
  let res = n;
  for (const [p] of factorizeInt(n)) res = (res / p) * (p - 1);
  return res;
}

export function pbAdicRatchetOrbit(b, x0, D = 10, maxSteps = 25) {
  const steps = [];
  let x = x0;
  for (let t = 0; t < maxSteps && x > 0; t++) {
    const { s, u } = splitBSmooth(b, x);
    const next = Number(modPowBig(BigInt(b), BigInt(D), BigInt(x)));
    steps.push({ step: t, x, s, u, next });
    if (next === 0) { steps.push({ step: t + 1, x: 0, s: 0, u: 0, next: 0 }); break; }
    x = next;
  }
  return steps;
}

export function jacobsthalResonance(nMax = 24) {
  const out = [];
  for (let n = 1; n <= nMax; n++) {
    const Jn = ((1n << BigInt(n)) - (n % 2 === 0 ? 1n : -1n)) / 3n;
    const Dn = 1n + BigInt(n * (n - 1) / 2);
    const res = modPowBig(2n, Dn, Jn);
    out.push({ n, Jn, Dn, res, norm: Number(res) / Number(Jn) });
  }
  return out;
}

export function lcmAutocorrPreview(b, N = 28) {
  let L = 1n;
  const rows = [];
  for (let n = 1; n <= N; n++) {
    const nb = BigInt(n);
    L = (L / gcdBig(L, nb)) * nb;
    const bn = BigInt(b) ** nb;
    const wrapped = bn >= L;
    const y = Number(bn % L) / Number(L);
    rows.push({ n, wrapped, y });
  }
  return rows;
}

/* ==================== P06: HYPERBOLIC UNITS & RICHAUD-DEGERT ==================== */

export function hyperbolicUnitFiveMaps(C, kMax = 6) {
  const Cbig = BigInt(C);
  const engel = [Cbig];
  for (let k = 1; k < kMax; k++) engel.push(engel[k - 1] * engel[k - 1] - 2n);
  const D = [Cbig];
  for (let k = 1; k < Math.min(4, kMax); k++) D.push(D[k - 1] ** 3n - 3n * D[k - 1]);
  const pierce = [];
  D.forEach(d => pierce.push(d - 1n, d + 1n));
  const greedy = [];
  let prod = 1n;
  for (let k = 0; k < Math.min(5, kMax); k++) { prod *= engel[k]; greedy.push(prod); }
  const cf = [0, C - 1, 1, C - 2, 1, C - 2];
  const lurothHead = C >= 4 ? [C, C + 1, C, Math.floor(C / 3) + 1] : [3, 4, 2, 322, 323, 322];
  return { C, uApprox: (C - Math.sqrt(C * C - 4)) / 2, cf, engel, pierce, greedy, lurothHead };
}

export function rootCarryChainSim(kind, N = 60, b = 1) {
  const vals = [];
  if (kind === 'primes') {
    const ps = primesUpTo(1000).slice(0, N);
    ps.forEach(p => vals.push({ label: `√${p}`, x: Math.sqrt(p) % 1 }));
  } else if (kind === 'naturals') {
    for (let n = 1; n <= N; n++) vals.push({ label: `√${n}`, x: Math.sqrt(n) % 1 });
  } else if (kind === 'lucas') {
    let a = 2, c = 1;
    for (let k = 1; k <= Math.min(N, 32); k++) {
      vals.push({ label: `√L_${k}`, x: Math.sqrt(c) % 1, k });
      const nxt = a + c; a = c; c = nxt;
    }
  } else if (kind === 'fib') {
    let a = 1, c = 1;
    for (let k = 1; k <= Math.min(N, 36); k++) {
      vals.push({ label: `√F_${k}`, x: Math.sqrt(a) % 1, k });
      const nxt = a + c; a = c; c = nxt;
    }
  }
  let r = 0;
  const carries = [], rems = [];
  for (const item of vals) {
    const s = b * r + item.x;
    const c = Math.floor(s);
    r = s - c;
    carries.push(c);
    rems.push(r);
  }
  const meanC = carries.reduce((a, v) => a + v, 0) / carries.length;
  return { kind, b, vals, carries, rems, meanC };
}

/* ==================== P07: INVERSE, VECTORIAL & TORSION OPERATORS ==================== */

export function primeInverseVarianceExact(b) {
  const fac = factorizeInt(b);
  const rad = fac.reduce((a, [p]) => a * p, 1);
  const sign = (fac.length % 2 === 0) ? 1 : -1;
  // 1/12 + sign * rad / (6 * b^2) = (b^2 + 2*sign*rad) / (12*b^2)
  const num = BigInt(b * b + 2 * sign * rad);
  const den = BigInt(12 * b * b);
  const g = gcdBig(num, den);
  return { b, rad, omega: fac.length, rn: num / g, rd: den / g, val: Number(num) / Number(den) };
}

export function vectorialLegendreAudit(bases, pLimit = 2000) {
  const ps = primesUpTo(pLimit).filter(p => p > 2 && bases.every(b => p % b !== 0));
  const counts = new Map();
  for (const p of ps) {
    const bits = bases.map(b => (modPowBig(BigInt(b), BigInt((p - 1) >> 1), BigInt(p)) === 1n ? '0' : '1')).join('');
    counts.set(bits, (counts.get(bits) || 0) + 1);
  }
  return { bases, totalPrimes: ps.length, corners: [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0])) };
}

export function vectorialInverseCRT(b1, b2, pLimit = 3000) {
  const ps = primesUpTo(pLimit).filter(p => gcdBig(BigInt(p), BigInt(b1 * b2)) === 1n);
  const pts = new Map();
  for (const p of ps) {
    const c1 = modInvInt((-p % b1 + b1) % b1, b1);
    const c2 = modInvInt((-p % b2 + b2) % b2, b2);
    const key = `${c1}/${b1},${c2}/${b2}`;
    pts.set(key, { x: c1 / b1, y: c2 / b2, c1, c2, count: (pts.get(key)?.count || 0) + 1 });
  }
  const arr = [...pts.values()];
  const g = Number(gcdBig(BigInt(b1), BigInt(b2)));
  return { b1, b2, gcd: g, fullProduct: g <= 2, distinctPoints: arr.length, maxProduct: eulerPhiInt(b1) * eulerPhiInt(b2), points: arr };
}

/* ==================== P08: MOBIUS-TEICHMULLER & WIEFERICH ==================== */

export function teichmullerDigits(b, p, R = 8) {
  // Exact Teichmuller lift omega_p(b) mod p^R via f_b(p^r) = b^(p^r) mod p^r
  const digits = [];
  const rows = [];
  let prevF = 0n;
  let pPow = 1n;
  for (let r = 1; r <= R; r++) {
    const nextPow = pPow * BigInt(p);
    const fr = modPowBig(BigInt(b), nextPow, nextPow);
    const gr = fr - prevF; // = d_{r-1} * p^{r-1}
    const d = gr / pPow;
    digits.push(Number(d));
    rows.push({ r, pPow, fr, gr, d: Number(d) });
    prevF = fr;
    pPow = nextPow;
  }
  const isWieferich = R >= 2 ? (digits[1] === 0 && (b % p !== 0)) : (modPowBig(BigInt(b), BigInt(p - 1), BigInt(p * p)) === 1n);
  // Real constant Theta_{b,p} = sum d_j p^{-(j+1)}
  let theta = 0;
  let inv = 1 / p;
  for (const d of digits) { theta += d * inv; inv /= p; }
  return { b, p, R, digits, rows, isWieferich, theta };
}

export const WIEFERICH_WITNESSES = [
  { b: 2, primes: [1093, 3511] },
  { b: 3, primes: [11] },
  { b: 5, primes: [2, 20771] },
  { b: 7, primes: [5] },
  { b: 10, primes: [3, 487] }
];
