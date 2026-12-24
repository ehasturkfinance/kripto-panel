// SCALP göstergesi (5 dakikalık): hareketli VWAP (400 mum) + MACD (12, 26, 9)
// Fikir: "Master VWAP & MACD Strategy" videosu (youtube.com/watch?v=kh36Nv59H4Y). Ayarlar kendi testimizle seçildi.
// AL: MACD yukarı keser ve kapanış VWAP üstünde. SAT: aşağı keser ve kapanış VWAP altında.
// Stop: sinyal mumunun dibinden (SAT'ta tepesinden) 8 ATR(14). Hedef: riskin 5 katı. En çok 48 saat tutulur. Stop %5'ten uzaksa işlem yok.
(function () {
  const AYAR = { vwap: 400, atr: 14, stop: 8, hedef: 5, sure: 48 * 3600, risk: 0.05 };
  const rma = (a, n) => { const o = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) o[i] = s / n; } else o[i] = (o[i - 1] * (n - 1) + a[i]) / n; } return o; };
  const ema = (a, n) => { const k = 2 / (n + 1), o = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) o[i] = s / n; } else o[i] = a[i] * k + o[i - 1] * (1 - k); } return o; };
  function hesapla(m, kapali = m.length) {
    const n = m.length, c = m.map(x => x.c), A = rma(m.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - m[i - 1].c), Math.abs(x.l - m[i - 1].c)) : x.h - x.l), AYAR.atr);
    const h = ema(c, 12), y = ema(c, 26), macd = c.map((_, i) => y[i] == null ? 0 : h[i] - y[i]), sin = ema(macd, 9), hist = macd.map((v, i) => v - (sin[i] ?? 0));
    const tl = Array(n).fill(null), yon = Array(n).fill(0), oklar = []; let pv = 0, v = 0, acik = null;
    for (let i = 0; i < n; i++) {
      const x = m[i]; pv += (x.h + x.l + x.c) / 3 * x.v; v += x.v;
      if (i >= AYAR.vwap) { const e = m[i - AYAR.vwap]; pv -= (e.h + e.l + e.c) / 3 * e.v; v -= e.v; }
      if (i < AYAR.vwap - 1 || !(v > 0)) continue;
      tl[i] = pv / v; yon[i] = x.c >= tl[i] ? 1 : -1;
      if (acik) {
        const p = acik.yon; let f = null;
        if (p === 1 ? x.l <= acik.stop : x.h >= acik.stop) { f = p === 1 ? Math.min(x.o, acik.stop) : Math.max(x.o, acik.stop); acik.neden = "stop oldu"; }
        else if (p === 1 ? x.h >= acik.hedef : x.l <= acik.hedef) { f = acik.hedef; acik.neden = "hedefe ulaştı"; }
        else if (i < kapali && x.t - m[acik.i].t >= AYAR.sure) { f = x.c; acik.neden = "48 saat doldu, kapandı"; }
        if (f != null) { acik.getiri = p * (f - acik.giris) / acik.giris; acik.cikis = f; acik.sonuc = acik.getiri > 0 ? 1 : -1; acik = null; }
      }
      if (acik || i >= kapali || !(hist[i] * hist[i - 1] < 0)) continue;
      const s = hist[i] > 0 ? 1 : -1;
      if (!(s * (x.c - tl[i]) > 0)) continue;
      const stop = (s > 0 ? x.l : x.h) - s * AYAR.stop * A[i], r = s * (x.c - stop);
      if (!(r > 0) || r / x.c > AYAR.risk) continue;
      acik = { i, yon: s, gecerli: true, giris: x.c, stop, hedef: x.c + s * AYAR.hedef * r, sonuc: 0 }; oklar.push(acik);
    }
    return { q: { tl, yon }, hist, oklar, acik };
  }
  function istatistik(oklar, kom = 0.0005) {
    const b = oklar.filter(s => s.sonuc); let kaz = 0, k = 0, z = 0;
    for (const s of b) { const r = s.getiri - 2 * kom; if (r > 0) { kaz++; k += r; } else z -= r; }
    return { n: b.length, oran: b.length ? kaz / b.length : 0, pf: z ? k / z : null, ort: b.length ? (k - z) / b.length : 0 };
  }
  window.SK = { hesapla, istatistik, AYAR };
})();
