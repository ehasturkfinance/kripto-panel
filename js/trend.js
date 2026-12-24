// TREND göstergesi: Supertrend (8, 4) + EMA 200. Kurallar: "I Tested Supertrend + EMA200 for 6 Years", Quant Tactics (youtube.com/watch?v=53yqW60SDPk)
// AL: Supertrend yukarı döner ve kapanış EMA200 üstünde. SAT: aşağı döner ve kapanış EMA200 altında.
// Çıkış: Supertrend ters dönünce. Güvenlik stopu: girişten 1,5 ATR(14).
(function () {
  const rma = (a, n) => { const o = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) o[i] = s / n; } else o[i] = (o[i - 1] * (n - 1) + a[i]) / n; } return o; };
  const ema = (a, n) => { const k = 2 / (n + 1), o = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) o[i] = s / n; } else o[i] = a[i] * k + o[i - 1] * (1 - k); } return o; };
  function hesapla(m, kapali = m.length) {
    const n = m.length, tr = m.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - m[i - 1].c), Math.abs(x.l - m[i - 1].c)) : x.h - x.l);
    const A = rma(tr, 8), A14 = rma(tr, 14), e = ema(m.map(x => x.c), 200), tl = Array(n).fill(null), yon = Array(n).fill(0), oklar = [];
    let u, l, acik = null;
    for (let i = 0; i < n; i++) {
      if (A[i] == null) continue;
      const x = m[i], o = (x.h + x.l) / 2, U = o + 4 * A[i], L = o - 4 * A[i];
      if (u === undefined) { u = U; l = L; yon[i] = 1; tl[i] = L; continue; }
      if (L > l || m[i - 1].c < l) l = L;
      if (U < u || m[i - 1].c > u) u = U;
      yon[i] = yon[i - 1] === -1 ? (x.c > u ? 1 : -1) : (x.c < l ? -1 : 1); tl[i] = yon[i] === 1 ? l : u;
      if (i <= 200) continue;
      const dondu = yon[i] !== yon[i - 1] && i < kapali;
      if (acik) {
        const y = acik.yon; let c = null;
        if (y === 1 ? x.l <= acik.stop : x.h >= acik.stop) { c = y === 1 ? Math.min(x.o, acik.stop) : Math.max(x.o, acik.stop); acik.neden = "stop oldu"; }
        else if (dondu) { c = x.c; acik.neden = "trend döndü, kapandı"; }
        if (c != null) { acik.getiri = y * (c - acik.giris) / acik.giris; acik.cikis = c; acik.sonuc = acik.getiri > 0 ? 1 : -1; acik = null; }
      }
      if (!dondu) continue;
      const y = yon[i], s = { i, yon: y, gecerli: y === 1 ? x.c > e[i] : x.c < e[i], giris: x.c, sonuc: 0 };
      if (s.gecerli) { s.stop = x.c - y * 1.5 * A14[i]; acik = s; }
      oklar.push(s);
    }
    return { q: { tl, yon }, ema: e, oklar, acik };
  }
  function istatistik(oklar, kom = 0.001) {
    const b = oklar.filter(s => s.gecerli && s.sonuc); let kaz = 0, k = 0, z = 0;
    for (const s of b) { const r = s.getiri - kom * (1 + s.cikis / s.giris); if (r > 0) { kaz++; k += r; } else z -= r; }
    return { n: b.length, oran: b.length ? kaz / b.length : 0, pf: z ? k / z : null, ort: b.length ? (k - z) / b.length : 0 };
  }
  window.TR = { hesapla, istatistik };
})();
