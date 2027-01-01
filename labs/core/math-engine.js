/* Shared Exact Mathematical Engine for the Observatory (ES Module + Node testable)
   Pure JavaScript + BigInt — zero external dependencies, ready for ceexp.wasm integration. */

export function combBig(n, k) {
  if (k < 0 || n < k) return 0n;
  if (k === 0 || k === n) return 1n;
  const kk = k > n - k ? n - k : k;
  let res = 1n;
  for (let i = 1; i <= kk; i++) {
    res = (res * BigInt(n - kk + i)) / BigInt(i);
  }
  return res;
}

export function factBig(n) {
  let r = 1n;
  for (let i = 2; i <= n; i++) r *= BigInt(i);
  return r;
}

export function gcdBig(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function fmtBig(b) {
  const s = b.toString();
  const neg = s.startsWith('-');
  const digits = neg ? s.slice(1) : s;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return neg ? '−' + grouped : grouped;
}

/* ---------- Paper C: Exact d-Dimensional Knight Engine (all d >= 3) ---------- */

export const KNIGHT_BASE13 = [
  { id: 1,  x: [0,0,0],   v1: [-2,-1,0],  v2: [2,1,0],   es: 'Ida y vuelta al origen', en: 'Out and back to the origin' },
  { id: 2,  x: [0,0,2],   v1: [-2,0,1],   v2: [2,0,1],   es: 'Cancela ±2 en el eje x₁', en: 'Cancels ±2 along axis x₁' },
  { id: 3,  x: [0,0,4],   v1: [-1,0,2],   v2: [1,0,2],   es: 'Cancela ±1 en el eje x₁', en: 'Cancels ±1 along axis x₁' },
  { id: 4,  x: [0,1,1],   v1: [-2,1,0],   v2: [2,0,1],   es: 'Cancela ±2 en el eje x₁', en: 'Cancels ±2 along axis x₁' },
  { id: 5,  x: [0,1,3],   v1: [0,2,1],    v2: [0,-1,2],  es: 'Contenido en el plano (x₂, x₃)', en: 'Stays in the (x₂, x₃) plane' },
  { id: 6,  x: [0,2,2],   v1: [-1,2,0],   v2: [1,0,2],   es: '¡LA CLAVE 3D! En 2D (2,2) tarda 4 saltos; el eje x₁ cancela ±1', en: 'THE 3D KEY! In 2D (2,2) takes 4 moves; axis x₁ cancels ±1' },
  { id: 7,  x: [0,2,4],   v1: [0,1,2],    v2: [0,1,2],   es: 'Dos saltos idénticos', en: 'Two identical moves' },
  { id: 8,  x: [0,3,3],   v1: [0,2,1],    v2: [0,1,2],   es: 'Simétrico en (x₂, x₃)', en: 'Symmetric in (x₂, x₃)' },
  { id: 9,  x: [1,1,2],   v1: [2,1,0],    v2: [-1,0,2],  es: 'Usa los 3 ejes', en: 'Uses all 3 axes' },
  { id: 10, x: [1,1,4],   v1: [1,0,2],    v2: [0,1,2],   es: 'Tope x₃ = 4 con 2 impares', en: 'Ceiling x₃ = 4 with 2 odd entries' },
  { id: 11, x: [1,2,3],   v1: [0,2,1],    v2: [1,0,2],   es: 'Tres coordenadas distintas', en: 'Three distinct nonzero entries' },
  { id: 12, x: [2,2,2],   v1: [2,1,0],    v2: [0,1,2],   es: 'Diagonal cúbica (2,2,2)', en: 'Cubic diagonal (2,2,2)' },
  { id: 13, x: [1,1,2,2], v1: [1,0,2,0],  v2: [0,1,0,2], es: 'Único caso de soporte 4 (d ≥ 4; proyectado a primeros 3 ejes)', en: 'Sole support-4 orbit (d ≥ 4; first 3 axes shown)' }
];

export const KNIGHT_PD = {
  3: { delta: 14,    poly: '32n³ − 18n² + 30n − 5', P: [1, 20, 111, -78, 56, -14] },
  4: { delta: 80,    poly: '(1/3)(154n⁴ − 108n³ + 290n² − 96n + 27)', P: [1, 43, 467, 177, -392, 600, -360, 80] },
  5: { delta: 672,   poly: '(1/15)(952n⁵ − 810n⁴ + 3140n³ − 1530n² + 948n − 135)', P: [1, 74, 1356, 3164, -2137, -220, 5580, -6810, 3472, -672] },
  6: { delta: 5376,  poly: '(1/15)(964n⁶ − 972n⁵ + 5050n⁴ − 3240n³ + 3376n² − 978n + 195)', P: [1, 113, 3146, 16206, 7793, -30779, 48088, -1540, -62436, 68080, -30912, 5376] },
  7: { delta: 42240, poly: '(1/315)(17440n⁷ − 20412n⁶ + 135100n⁵ − 107730n⁴ + 166600n³ − 72828n² + 31770n − 4095)', P: [1, 160, 6301, 55698, 113387, -139154, -11561, 528038, -657552, -16422, 695088, -660256, 268032, -42240] }
};

export function knightOctSize(d, n) {
  if (n === 0) return 1n;
  let s = 0n;
  for (let j = 0; j <= d - 1; j++) s += combBig(d - 1, j) * combBig(3 * n + d - j, d);
  return s;
}

export function knightTipSize(d, n) {
  if (n === 0) return 0n;
  let s = 0n;
  for (let j = 0; j <= d - 2; j++) s += combBig(d - 2, j) * combBig(n + d - 1 - j, d);
  return s;
}

export function knightESize(d, n) {
  if (n === 0) return 1n;
  return knightOctSize(d, n) - BigInt(2 * d) * knightTipSize(d, n);
}

export function knightDefectTerms(d, n) {
  if (n === 0) return [];
  const out = [];
  const upper = Math.min(d, 3 * n);
  for (let k = n + 2; k <= upper; k += 2) {
    const M = Math.floor((3 * n - k) / 2);
    let inner = 0n;
    for (let j = 0; j <= d - k; j++) inner += combBig(d - k, j) * combBig(M - j + d, d);
    out.push({ k, M, val: (1n << BigInt(k)) * combBig(d, k) * inner });
  }
  return out;
}

export function knightDefectSize(d, n) {
  return knightDefectTerms(d, n).reduce((a, t) => a + t.val, 0n);
}

export function knightFSize(d, n) {
  return knightESize(d, n) - knightDefectSize(d, n);
}

export function knightBSize(d, n) {
  if (n === 0) return 1n;
  if (n === 1) return BigInt(1 + 4 * d * (d - 1));
  if (n === 2) return knightFSize(d, 2) + BigInt(4 * d * (d - 1));
  return knightFSize(d, n) + knightFSize(d, n - 1);
}

function fallingScaled(x, d) {
  let num = 1n;
  for (let r = 0; r < d; r++) num *= BigInt(x - r);
  return num;
}

export function knightPolyBSize(d, n) {
  if (n >= 1) return knightESize(d, n) + knightESize(d, n - 1);
  const df = factBig(d);
  let s1 = 0n, s2 = 0n;
  for (let j = 0; j <= d - 1; j++) s1 += combBig(d - 1, j) * fallingScaled(-3 + d - j, d);
  for (let j = 0; j <= d - 2; j++) s2 += combBig(d - 2, j) * fallingScaled(-1 + d - 1 - j, d);
  return 1n + (s1 - BigInt(2 * d) * s2) / df;
}

export function knightVolExact(d) {
  const num = (1n << BigInt(d)) * (3n ** BigInt(d) - BigInt(d));
  const den = factBig(d);
  const g = gcdBig(num, den);
  return { rn: num / g, rd: den / g, val: Number(num) / Number(den) };
}

export function l1Norm(v) { return v.reduce((a, b) => a + Math.abs(b), 0); }
export function linfNorm(v) { return v.reduce((a, b) => Math.max(a, Math.abs(b)), 0); }
export function oddCount(v) { return v.reduce((a, b) => a + (Math.abs(b) % 2), 0); }

export function knightExactDistance(x) {
  const l1 = l1Norm(x);
  if (l1 === 0) return { dist: 0, m: 0, exc: false };
  if (l1 === 1) return { dist: 3, m: 1, exc: true };
  const linf = linfNorm(x);
  const o = oddCount(x);
  const m = Math.max(Math.ceil(linf / 2), Math.ceil(l1 / 3), o);
  return { dist: (m % 2 === l1 % 2) ? m : m + 1, m, exc: false };
}

export function canonicalTransform(v) {
  const d = v.length;
  const items = v.map((val, idx) => ({ abs: Math.abs(val), sign: val < 0 ? -1 : 1, idx }));
  items.sort((a, b) => a.abs - b.abs);
  return {
    y: items.map(it => it.abs),
    applyInverse(w) {
      const out = new Array(d).fill(0);
      for (let i = 0; i < d; i++) out[items[i].idx] = items[i].sign * w[i];
      return out;
    }
  };
}

export function decomposeKnightBaseN2(x) {
  const d = x.length;
  const { y, applyInverse } = canonicalTransform(x);
  const tail3 = y.slice(d - 3);
  const tail4 = d >= 4 ? y.slice(d - 4) : null;
  for (const row of KNIGHT_BASE13) {
    if (row.x.length === 3 && y.slice(0, d - 3).every(c => c === 0) &&
        row.x.every((c, i) => c === tail3[i])) {
      const pad = new Array(d - 3).fill(0);
      return { row, v1: applyInverse(pad.concat(row.v1)), v2: applyInverse(pad.concat(row.v2)) };
    }
    if (row.x.length === 4 && d >= 4 && y.slice(0, d - 4).every(c => c === 0) &&
        row.x.every((c, i) => c === tail4[i])) {
      const pad = new Array(d - 4).fill(0);
      return { row, v1: applyInverse(pad.concat(row.v1)), v2: applyInverse(pad.concat(row.v2)) };
    }
  }
  return null;
}

export function solveKnightPath(x) {
  const d = x.length;
  const info = knightExactDistance(x);
  if (info.dist === 0) return { ...info, steps: [], base: null, moves: [], verified: true };
  if (info.dist === 1) return { ...info, steps: [], base: null, moves: [x.slice()], verified: true };

  let cur = x.slice();
  let n = info.dist;
  const steps = [];
  const revMoves = [];

  while (n >= 3) {
    const { y, applyInverse } = canonicalTransform(cur);
    const o = oddCount(y);
    const vCanon = new Array(d).fill(0);
    let kind = '';
    if (o <= n - 2) {
      vCanon[d - 2] = 1;
      vCanon[d - 1] = 2;
      kind = 'A';
    } else if (y[d - 1] >= 2) {
      let j = -1;
      for (let i = 0; i < d - 1; i++) if (y[i] % 2 === 1) { j = i; break; }
      vCanon[d - 1] = 2;
      vCanon[j] = 1;
      kind = 'B1';
    } else {
      vCanon[d - 1] = 2;
      vCanon[d - 2] = 1;
      kind = 'B2';
    }
    const v = applyInverse(vCanon);
    const next = cur.map((val, i) => val - v[i]);
    steps.push({ n, cur: cur.slice(), y: y.slice(), kind, o, v, next: next.slice() });
    revMoves.push(v);
    cur = next;
    n--;
  }

  const base = decomposeKnightBaseN2(cur);
  if (base) revMoves.push(base.v2, base.v1);
  const moves = revMoves.slice().reverse();
  const sum = new Array(d).fill(0);
  moves.forEach(mv => mv.forEach((val, i) => { sum[i] += val; }));
  const verified = moves.length === info.dist && sum.every((val, i) => val === x[i]);
  return { ...info, steps, base, moves, verified };
}

/* ---------- Shared Foundations for Wave 1+ (P01..P25): Primes & Expansions ---------- */

export function primesUpTo(limit) {
  const sieve = new Uint8Array(limit + 1);
  const out = [];
  for (let i = 2; i <= limit; i++) {
    if (!sieve[i]) {
      out.push(i);
      for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
    }
  }
  return out;
}

export function engelExactRational(pBig, qBig, maxTerms = 20) {
  // x = 1/a_1 + (1/a_1) x_1, a_1 = ceil(q/p), x_1 = (a_1*p - q)/q
  let p = pBig, q = qBig;
  const terms = [];
  while (p > 0n && terms.length < maxTerms) {
    const a = (q + p - 1n) / p;
    terms.push(a);
    p = p * a - q;
    if (p > 0n) {
      const g = gcdBig(p, q);
      p /= g; q /= g;
    }
  }
  return terms;
}

export function pierceExactRational(pBig, qBig, maxTerms = 20) {
  // x = 1/a_1 - (1/a_1) x_1, a_1 = floor(q/p), x_1 = (q % p)/q
  let p = pBig, q = qBig;
  const terms = [];
  while (p > 0n && terms.length < maxTerms) {
    const a = q / p;
    terms.push(a);
    p = q % p;
    if (p > 0n) {
      const g = gcdBig(p, q);
      p /= g; q /= g;
    }
  }
  return terms;
}
