// Escáner visual de cartas: huella de color de la ilustración + búsqueda en el catálogo.
// Debe calcular exactamente lo mismo que tools/scan/desc.py (que genera scan/*.bin).
(function () {
  const ART = [0.08, 0.11, 0.92, 0.53];
  const DIM_IN = 1140, DIM = 128;
  let DB = null;

  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  function lab(r, g, b) {
    r = lin(r); g = lin(g); b = lin(b);
    const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    const Y = r * 0.2126 + g * 0.7152 + b * 0.0722;
    const Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const fx = f(X), fy = f(Y), fz = f(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  // Imagen integral de un ImageData (RGB)
  function integral(img) {
    const W = img.width, H = img.height, d = img.data, I = new Float64Array((W + 1) * (H + 1) * 3);
    for (let y = 1; y <= H; y++) {
      let r = 0, g = 0, b = 0;
      for (let x = 1; x <= W; x++) {
        const p = ((y - 1) * W + (x - 1)) * 4; r += d[p]; g += d[p + 1]; b += d[p + 2];
        const o = (y * (W + 1) + x) * 3, u = ((y - 1) * (W + 1) + x) * 3;
        I[o] = I[u] + r; I[o + 1] = I[u + 1] + g; I[o + 2] = I[u + 2] + b;
      }
    }
    return { I, W, H };
  }
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  // box en fracciones; tf = {sc,dx,dy} desplaza/escala el encuadre
  function part(S, box, gw, gh, tf, out) {
    const { I, W, H } = S, map = (v, d) => clamp01((v - d - (1 - tf.sc) / 2) / tf.sc);
    const x0 = map(box[0], tf.dx), x1 = map(box[2], tf.dx), y0 = map(box[1], tf.dy), y1 = map(box[3], tf.dy);
    const n = gw * gh, L = new Float64Array(n), A = new Float64Array(n), B = new Float64Array(n);
    for (let j = 0; j < gh; j++) {
      const ya = Math.min(H - 1, Math.round(H * (y0 + (y1 - y0) * j / gh)));
      const yb = Math.max(ya + 1, Math.min(H, Math.round(H * (y0 + (y1 - y0) * (j + 1) / gh))));
      for (let i = 0; i < gw; i++) {
        const xa = Math.min(W - 1, Math.round(W * (x0 + (x1 - x0) * i / gw)));
        const xb = Math.max(xa + 1, Math.min(W, Math.round(W * (x0 + (x1 - x0) * (i + 1) / gw))));
        const a = (yb * (W + 1) + xb) * 3, b = (ya * (W + 1) + xb) * 3, c = (yb * (W + 1) + xa) * 3, e = (ya * (W + 1) + xa) * 3;
        const area = (yb - ya) * (xb - xa);
        const lb = lab((I[a] - I[b] - I[c] + I[e]) / area, (I[a + 1] - I[b + 1] - I[c + 1] + I[e + 1]) / area, (I[a + 2] - I[b + 2] - I[c + 2] + I[e + 2]) / area);
        const k = j * gw + i; L[k] = lb[0]; A[k] = lb[1]; B[k] = lb[2];
      }
    }
    for (const [arr, w] of [[L, 1], [A, 0.7], [B, 0.7]]) {
      let m = 0; for (const v of arr) m += v; m /= n;
      let s = 0; for (const v of arr) s += (v - m) * (v - m); s = Math.sqrt(s) + 1e-6;
      for (const v of arr) out.push(w * (v - m) / s);
    }
  }
  function describe(S, tf) {
    const a = [], b = [];
    part(S, ART, 20, 12, tf, a); part(S, [0, 0, 1, 1], 10, 14, tf, b);
    const v = new Float32Array(DIM_IN); let k = 0, s = 0;
    for (const x of a) { v[k++] = x; } for (const x of b) { v[k++] = 0.6 * x; }
    for (const x of v) s += x * x; s = Math.sqrt(s); for (let i = 0; i < v.length; i++) v[i] /= s;
    return v;
  }
  function project(v) {
    const mu = DB.mu, P = DB.P, y = new Float32Array(DIM);
    for (let i = 0; i < DIM_IN; i++) { const x = v[i] - mu[i]; if (!x) continue; const r = i * DIM; for (let j = 0; j < DIM; j++) y[j] += x * P[r + j]; }
    let s = 0; for (const x of y) s += x * x; s = Math.sqrt(s); for (let j = 0; j < DIM; j++) y[j] /= s;
    return y;
  }
  async function load(base, onProgress) {
    if (DB) return DB;
    const get = async (n) => { const r = await fetch(base + n); if (!r.ok) throw new Error("No se pudo descargar " + n); return r.arrayBuffer(); };
    onProgress && onProgress("Descargando datos del escáner…");
    const [p, d, x] = await Promise.all([get("scan/proj.bin"), get("scan/db.bin"), get("scan/idx.bin")]);
    const pf = new Float32Array(p);
    DB = { mu: pf.subarray(0, DIM_IN), P: pf.subarray(DIM_IN), q: new Int8Array(d), idx: new Uint16Array(x) };
    DB.n = DB.idx.length;
    return DB;
  }
  // Ajusta el recorte a los bordes reales de la carta dentro de una región algo mayor
  function refine(img) {
    const W = img.width, H = img.height, d = img.data, g = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    const col = new Float32Array(W), row = new Float32Array(H);
    for (let y = Math.floor(H * 0.2); y < H * 0.8; y++) for (let x = 1; x < W - 1; x++) col[x] += Math.abs(g[y * W + x + 1] - g[y * W + x - 1]);
    for (let x = Math.floor(W * 0.2); x < W * 0.8; x++) for (let y = 1; y < H - 1; y++) row[y] += Math.abs(g[(y + 1) * W + x] - g[(y - 1) * W + x]);
    const arg = (a, from, to) => { let b = from, m = -1; for (let i = Math.max(1, Math.floor(from)); i < Math.min(a.length - 1, to); i++) if (a[i] > m) { m = a[i]; b = i; } return b; };
    const l = arg(col, 0, W * 0.22), r = arg(col, W * 0.78, W), t = arg(row, 0, H * 0.22), b = arg(row, H * 0.78, H);
    const ratio = (r - l) / (b - t);
    if (r - l < W * 0.6 || b - t < H * 0.6 || ratio < 0.64 || ratio > 0.79) return null;
    return { x: l, y: t, w: r - l, h: b - t };
  }
  function search(S, k) {
    const tfs = [];
    for (const sc of [0.94, 1, 1.06]) for (const dx of [-0.04, 0, 0.04]) for (const dy of [-0.04, 0, 0.04]) tfs.push({ sc, dx, dy });
    const Qs = tfs.map(tf => project(describe(S, tf)));
    const q = DB.q, n = DB.n, best = new Float32Array(n).fill(-9);
    for (const Q of Qs) {
      for (let i = 0; i < n; i++) {
        let s = 0; const o = i * DIM;
        for (let j = 0; j < DIM; j++) s += Q[j] * q[o + j];
        if (s > best[i]) best[i] = s;
      }
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => best[b] - best[a]).slice(0, k);
    return order.map(i => ({ cat: DB.idx[i], score: best[i] / 127 }));
  }
  window.CardScan = { load, refine, search, integral, describe, project };
})();
