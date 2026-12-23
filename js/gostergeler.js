(function () {
// "NFT sistemi" göstergeleri: SSL (HMA 60/120), AlphaTrend, EMA200 bulutu, RSI
// Hepsi mum dizisi üzerinde çalışır: m = [{t,o,h,l,c,v,vAl}] (vAl = alıcı (taker buy) hacmi)

function sma(a, n) { const r = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) r[i] = s / n; } return r; }
function ema(a, n) { const r = Array(a.length).fill(null), k = 2 / (n + 1); let e = null; for (let i = 0; i < a.length; i++) { if (a[i] == null) continue; e = e == null ? a[i] : a[i] * k + e * (1 - k); r[i] = i >= n - 1 ? e : null; } return r; }
function wma(a, n) {
  const r = Array(a.length).fill(null), b = n * (n + 1) / 2;
  for (let i = n - 1; i < a.length; i++) { let s = 0, ok = true; for (let j = 0; j < n; j++) { const v = a[i - j]; if (v == null) { ok = false; break; } s += v * (n - j); } if (ok) r[i] = s / b; }
  return r;
}
function hma(a, n) {
  const w1 = wma(a, Math.floor(n / 2)), w2 = wma(a, n);
  const d = a.map((_, i) => (w1[i] == null || w2[i] == null) ? null : 2 * w1[i] - w2[i]);
  return wma(d, Math.floor(Math.sqrt(n)));
}
function rsi(a, n = 14) {
  const r = Array(a.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < a.length; i++) {
    const d = a[i] - a[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; r[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; r[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  }
  return r;
}
function atr(m, n = 14) { const tr = m.map((x, i) => i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - m[i - 1].c), Math.abs(x.l - m[i - 1].c))); return { tr, atr: sma(tr, n) }; }
function mfi(m, n = 14) {
  const tp = m.map(x => (x.h + x.l + x.c) / 3), r = Array(m.length).fill(null);
  for (let i = n; i < m.length; i++) { let p = 0, q = 0; for (let j = i - n + 1; j <= i; j++) { const f = tp[j] * m[j].v; if (tp[j] > tp[j - 1]) p += f; else if (tp[j] < tp[j - 1]) q += f; } r[i] = q === 0 ? 100 : 100 - 100 / (1 + p / q); }
  return r;
}

// SSL kanalı (HMA tabanlı): üst = HMA(high), alt = HMA(low); yön, kapanış kanalın dışına çıkınca değişir
function ssl(m, n) {
  const hh = hma(m.map(x => x.h), n), ll = hma(m.map(x => x.l), n);
  const yon = Array(m.length).fill(0), up = Array(m.length).fill(null), dn = Array(m.length).fill(null), orta = Array(m.length).fill(null);
  let h = 0;
  for (let i = 0; i < m.length; i++) {
    if (hh[i] == null) continue;
    if (m[i].c > hh[i]) h = 1; else if (m[i].c < ll[i]) h = -1;
    yon[i] = h; up[i] = h < 0 ? ll[i] : hh[i]; dn[i] = h < 0 ? hh[i] : ll[i]; orta[i] = (hh[i] + ll[i]) / 2;
  }
  return { ust: hh, alt: ll, orta, yon, up, dn };
}

// AlphaTrend (KivancOzbilgic, açık kaynak formül): ATR(14)×1, MFI(14) >= 50 ise yükselen iz sürer
function alphaTrend(m, ap = 14, coeff = 1) {
  const { tr } = atr(m, ap), a = sma(tr, ap), f = mfi(m, ap), at = Array(m.length).fill(null);
  for (let i = 0; i < m.length; i++) {
    if (a[i] == null || f[i] == null) continue;
    const upT = m[i].l - a[i] * coeff, downT = m[i].h + a[i] * coeff, p = at[i - 1] ?? (f[i] >= 50 ? upT : downT);
    at[i] = f[i] >= 50 ? (upT < p ? p : upT) : (downT > p ? p : downT);
  }
  const at2 = at.map((_, i) => i >= 2 ? at[i - 2] : null);
  const yon = at.map((v, i) => v == null || at2[i] == null ? 0 : v > at2[i] ? 1 : v < at2[i] ? -1 : 0);
  // al/sat kesişimleri (AlphaTrend ile 2 mum gecikmeli kopyası)
  const kes = at.map((v, i) => i < 3 || v == null || at2[i] == null || at[i - 1] == null || at2[i - 1] == null ? 0 : (at[i - 1] <= at2[i - 1] && v > at2[i]) ? 1 : (at[i - 1] >= at2[i - 1] && v < at2[i]) ? -1 : 0);
  return { at, at2, yon, kes };
}

// EMA bulutu: EMA200(high) ve EMA200(low)
function bulut(m, n = 200) { return { ust: ema(m.map(x => x.h), n), alt: ema(m.map(x => x.l), n) }; }

function hepsi(m) {
  return { ssl60: ssl(m, 60), ssl120: ssl(m, 120), alpha: alphaTrend(m), bulut: bulut(m), rsi: rsi(m.map(x => x.c), 14), atr: atr(m, 14).atr };
}
window.G = { sma, ema, wma, hma, rsi, atr, mfi, ssl, alphaTrend, bulut, hepsi };
})();
