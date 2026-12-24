// This Source Code Form is subject to the terms of the Mozilla Public License 2.0 (https://mozilla.org/MPL/2.0/)
// AL-SAT göstergesi. Kaynaklar:
//  - Q-Trend © tarasenko_ (MPL 2.0), tradingview.com/script/2vRdxyjm-q-trend
//  - Klinger Volume Oscillator © 2018 Alex Orekhov / everget (MIT), tradingview.com/script/Qnn7ymRK-Klinger-Volume-Oscillator
//  - Kurallar: "The ONLY 1 Minute Scalping Strategy You Need", Power of Trading (youtube.com/watch?v=FoHZ51OwBsA)
// Ayarlar videodaki gibi: Q-Trend 200 / ATR 32 / çarpan 1 / Type A; Klinger 38 / 60 / EMA 13
(function () {
  const AYAR = { p: 200, atr: 32, carpan: 1, hizli: 38, yavas: 60, sinyal: 13, salinim: 10, oran: 1.5 };
  const ema = (a, n) => { const k = 2 / (n + 1), o = []; let e = null; for (const v of a) { e = e == null ? v : v * k + e * (1 - k); o.push(e); } return o; };

  function qTrend(m, A = AYAR) {
    const n = m.length, tl = Array(n).fill(null), yon = Array(n).fill(0), kes = Array(n).fill(0), guclu = Array(n).fill(false);
    const atr = Array(n).fill(null); let top = 0;
    for (let i = 0; i < n; i++) { // Wilder ATR
      const tr = i ? Math.max(m[i].h - m[i].l, Math.abs(m[i].h - m[i - 1].c), Math.abs(m[i].l - m[i - 1].c)) : m[i].h - m[i].l;
      if (i < A.atr) { top += tr; if (i === A.atr - 1) atr[i] = top / A.atr; } else atr[i] = (atr[i - 1] * (A.atr - 1) + tr) / A.atr;
    }
    const sb = Array(n).fill(false), ss = Array(n).fill(false);
    for (let i = A.p - 1; i < n; i++) {
      let h = -Infinity, l = Infinity; for (let j = i - A.p + 1; j <= i; j++) { if (m[j].c > h) h = m[j].c; if (m[j].c < l) l = m[j].c; }
      const d = h - l, c = m[i].c, o = m[i].o, e = A.carpan * atr[i - 1];
      sb[i] = o < l + d / 8 && o >= l; ss[i] = o > h - d / 8 && o <= h;
      const once = tl[i - 1], t = i > A.p ? once : (h + l) / 2, yukari = c > t + e, asagi = c < t - e;
      tl[i] = (yukari || asagi) && once != null && t !== once ? t : yukari ? t + e : asagi ? t - e : once ?? t;
      yon[i] = yukari ? 1 : asagi ? -1 : yon[i - 1];
      if (yukari && yon[i - 1] !== 1) kes[i] = 1; else if (asagi && yon[i - 1] !== -1) kes[i] = -1;
      if (kes[i]) { const s = kes[i] === 1 ? sb : ss; for (let j = i; j > i - 5 && j >= 0; j--) if (s[j]) guclu[i] = true; }
    }
    return { tl, yon, kes, guclu };
  }

  function klinger(m, A = AYAR) {
    const vf = []; let trend = 0, cm = 0;
    for (let i = 0; i < m.length; i++) {
      const dm = m[i].h - m[i].l;
      if (!i) { vf.push(0); continue; }
      const mom = (m[i].h + m[i].l + m[i].c) - (m[i - 1].h + m[i - 1].l + m[i - 1].c), once = trend;
      trend = mom > 0 ? 1 : mom < 0 ? -1 : trend;
      cm = trend === once ? cm + dm : dm + (m[i - 1].h - m[i - 1].l);
      vf.push(cm !== 0 ? 100 * m[i].v * trend * Math.abs(2 * dm / cm - 1) : 0);
    }
    const a = ema(vf, A.hizli), b = ema(vf, A.yavas), kvo = a.map((x, i) => x - b[i]), s = ema(kvo, A.sinyal);
    return kvo.map((x, i) => x - s[i]);
  }

  // m'nin son mumu henüz kapanmamışsa kapali = m.length - 1 verilir: sinyal sadece kapanmış mumda oluşur
  function hesapla(m, kapali = m.length, A = AYAR) {
    const q = qTrend(m, A), hist = klinger(m, A), oklar = [];
    let acik = null;
    const kapat = i => {
      const x = m[i], y = acik.yon;
      if (y === 1 ? x.l <= acik.stop : x.h >= acik.stop) { acik.sonuc = -1; acik.bitti = i; } // aynı mumda ikisi de varsa stop sayılır
      else if (y === 1 ? x.h >= acik.hedef : x.l <= acik.hedef) { acik.sonuc = 1; acik.bitti = i; }
      if (acik.sonuc) acik = null;
    };
    for (let i = A.p + 1; i < m.length; i++) {
      if (acik && i > acik.i) kapat(i);
      const y = q.kes[i]; if (!y || i >= kapali) continue;
      const x = m[i], hacim = y === 1 ? hist[i] > 0 : hist[i] < 0, mum = y === 1 ? x.c > x.o : x.c < x.o;
      const s = { i, yon: y, guclu: q.guclu[i], hacim, mum, gecerli: hacim && mum, giris: x.c, sonuc: 0 };
      if (s.gecerli) {
        const son = m.slice(Math.max(0, i - A.salinim + 1), i + 1);
        s.stop = y === 1 ? Math.min(...son.map(k => k.l)) : Math.max(...son.map(k => k.h));
        s.hedef = s.giris + (s.giris - s.stop) * A.oran;
        if (acik) s.atlandi = true; else acik = s; // önceki işlem sürerken gelen sinyal istatistiğe girmez
      }
      oklar.push(s);
    }
    return { q, hist, oklar, acik };
  }

  // kom: tek yön komisyon oranı (0.001 = binde 1). Sonuç R cinsinden (1 R = stopta kaybedilen tutar)
  function istatistik(oklar, kom = 0.001) {
    const b = oklar.filter(s => s.gecerli && !s.atlandi && s.sonuc); let kaz = 0, brut = 0, net = 0;
    for (const s of b) {
      const risk = Math.abs(s.giris - s.stop); if (!risk) continue; const r = s.sonuc > 0 ? AYAR.oran : -1, cik = s.sonuc > 0 ? s.hedef : s.stop;
      if (s.sonuc > 0) kaz++; brut += r; net += r - (s.giris + cik) * kom / risk;
    }
    return { n: b.length, kaz, oran: b.length ? kaz / b.length : 0, brut, net };
  }
  window.AS = { AYAR, qTrend, klinger, hesapla, istatistik };
})();
