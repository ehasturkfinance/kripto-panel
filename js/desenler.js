(function () {
// "Mumlara Fısıldayan Adam" kuralları: mum formasyonları ve arz/talep bölgeleri
// Girdi m = [{t,o,h,l,c,v,vAl}], g = göstergeler (gostergeler.hepsi)
// Çıktı: [{tur, yon (1 boğa / -1 ayı), i (mum indeksi), kutu:{ust,alt,bas,bit?}, guc (1 en güçlü..3), not, seviye?}]

const yesil = x => x.c > x.o, kirmizi = x => x.c < x.o;
const boy = x => x.h - x.l, govde = x => Math.abs(x.c - x.o);
const ustFitil = x => x.h - Math.max(x.o, x.c), altFitil = x => Math.min(x.o, x.c) - x.l;
const vSat = x => x.v - (x.vAl ?? x.v / 2), vAl = x => x.vAl ?? x.v / 2;

// basit swing tespiti: sol/sağ k mumdan yüksek tepe / düşük dip
function swingler(m, k = 5) {
  const t = [], d = [];
  for (let i = k; i < m.length - k; i++) {
    let tepe = true, dip = true;
    for (let j = i - k; j <= i + k; j++) { if (j === i) continue; if (m[j].h >= m[i].h) tepe = false; if (m[j].l <= m[i].l) dip = false; }
    if (tepe) t.push(i); if (dip) d.push(i);
  }
  return { tepeler: t, dipler: d };
}
// i mumu yerel tepe/dip bölgesinde mi (son n mumun en yükseği/düşüğüne yakın)
function bolge(m, i, n = 12) {
  const a = Math.max(0, i - n), b = Math.min(m.length - 1, i + 2);
  let hi = -Infinity, lo = Infinity; for (let j = a; j <= b; j++) { hi = Math.max(hi, m[j].h); lo = Math.min(lo, m[j].l); }
  const r = hi - lo || 1; return { tepe: (m[i].h - lo) / r > 0.85, dip: (hi - m[i].l) / r > 0.85 };
}

// MOTHER BAR: 1. mum 2. mumu (inside bar) tamamen içine alır (eşit tepe/dip MB değildir)
function motherBarlar(m, g) {
  const out = [];
  for (let i = 1; i < m.length - 1; i++) {
    const mb = m[i], ib = m[i + 1];
    if (!(mb.h > ib.h && mb.l < ib.l)) continue;
    if (boy(mb) < (g.atr[i] ?? 0) * 0.6) continue; // çok küçük MB'leri ele
    const b = bolge(m, i), r = boy(mb);
    const ibKap = (ib.c - mb.l) / r; // IB kapanışı MB aralığında nerede (0..1)
    // IB'den sonraki ilk dışarı KAPANIŞ MB'nin hikayesini belirler (fitiller dışarı çıkabilir, kapanış çıkamaz)
    let onay = 0, onayI = null, likidite = false;
    for (let j = i + 2; j < m.length; j++) {
      if (m[j].c > mb.h) { onay = 1; onayI = j; break; }
      if (m[j].c < mb.l) { onay = -1; onayI = j; break; }
      if (m[j].h > mb.h || m[j].l < mb.l) likidite = true; // fitille likidite alıp içeride kapanış
    }
    // reversal: dipte üstünde / tepede altında ilk kapanış; ters kapanış gelirse devam MB'ye döner
    let tur, yon;
    if (b.dip && onay !== -1) { tur = "Reversal MB (dip)"; yon = 1; }
    else if (b.tepe && onay !== 1) { tur = "Reversal MB (tepe)"; yon = -1; }
    else { yon = onay || (yesil(mb) ? 1 : -1); tur = "Devam MB"; }
    // tercih edilen renk: dipte kırmızı, tepede yeşil MB; devam MB'de trend yönünde
    const renkUygun = tur === "Devam MB" ? (yon === 1 ? yesil(mb) : kirmizi(mb)) : (yon === 1 ? kirmizi(mb) : yesil(mb));
    let notlar = [onay === yon ? (yon === 1 ? "üstünde kapanışla onaylandı" : "altında kapanışla onaylandı") : onay === 0 ? "onay bekliyor (dışarıda kapanış yok)" : "ters kapanış"];
    // sarı çizgi: MB'yi onay yönünde kıran ilk mumun likiditesi = ilk hedef
    const sari = onay === yon && onayI != null ? (yon === 1 ? m[onayI].h : m[onayI].l) : null;
    if (sari != null) notlar.push(`sarı çizgi hedefi ${sari.toLocaleString("tr-TR", { maximumFractionDigits: 4 })}`);
    notlar.push(`IB kapanışı ${ibKap.toFixed(2)}`);
    if (yon === 1 && ibKap < 0.25 && b.dip) notlar.push("IB 0.25 altı: long alınmaz (devam MB gibi çalışabilir)");
    if (yon === -1 && ibKap > 0.75 && b.tepe) notlar.push("IB 0.75 üstü: short alınmaz");
    if (yon === 1 && ibKap > 0.75) notlar.push("IB 0.75 üstü: hızlı yükseliş eğilimi");
    if (yon === -1 && ibKap < 0.25) notlar.push("IB 0.25 altı: hızlı düşüş eğilimi");
    if (renkUygun) notlar.push("renk tercihe uygun");
    if (!renkUygun) notlar.push("renk ters: ek onay ara");
    out.push({ tur: likidite ? tur + ", likiditesi alınmış" : tur, yon, i, guc: likidite ? 1 : onay === -yon ? 3 : 2, kutu: { ust: mb.h, alt: mb.l, bas: i }, fib: fibSeviyeleri(mb, yon), kiran: onayI, sari, not: notlar.join(" • ") });
  }
  return out;
}
// MB üzerinde fibonacci: 0 / 0.25 / 0.5 / 0.75 / 1 ve deviasyon 1.272 / 1.618 (ve ters uçta -0.272)
function fibSeviyeleri(mb, yon) {
  const r = mb.h - mb.l, taban = yon === 1 ? mb.l : mb.h, s = yon === 1 ? 1 : -1;
  return [[-0.272, "-0.272"], [0, "0"], [0.25, "0.25"], [0.5, "0.5"], [0.75, "0.75"], [1, "1"], [1.272, "1.272 dev"], [1.618, "1.618"]]
    .map(([k, ad]) => ({ ad, fiyat: taban + s * r * k }));
}

// MARUBOZU DEMAND / SUPPLY (derslerdeki yöntem):
// boğa marubozu (açılış = dip) -> ilk satıcı mum S -> sonraki alıcı S'nin tepesini (fitil dahil) ihlal eder ->
// S kutusunun ÜSTÜNDE kapanış = demand onaylandı. Kutu = S mumunun tamamı, stop = marubozu dibi.
// Demand oluşmadan marubozunun dibi (likiditesi) alınırsa konsept oluşmaz. Ayı tarafı aynası.
function marubozular(m, g) {
  const out = [];
  for (let i = 1; i < m.length - 2; i++) {
    const x = m[i], a = g.atr[i]; if (!a || boy(x) < a * 0.9) continue;
    const r = boy(x), tol = r * 0.03;
    const boga = yesil(x) && (x.o - x.l) <= tol && govde(x) / r > 0.6;
    const ayi = kirmizi(x) && (x.h - x.o) <= tol && govde(x) / r > 0.6;
    if (!boga && !ayi) continue;
    const yon = boga ? 1 : -1, korunan = boga ? x.l : x.h;
    let s = -1;
    for (let j = i + 1; j < Math.min(m.length, i + 10); j++) {
      if ((yon === 1 && m[j].l < korunan) || (yon === -1 && m[j].h > korunan)) break;
      if (yon === 1 ? kirmizi(m[j]) : yesil(m[j])) { s = j; break; }
    }
    if (s < 0) continue;
    const S = m[s]; let ihlal = -1, onay = -1;
    for (let j = s + 1; j < Math.min(m.length, s + 20); j++) {
      if ((yon === 1 && m[j].l < korunan) || (yon === -1 && m[j].h > korunan)) break; // marubozu likiditesi alındı: iptal
      if (ihlal < 0 && (yon === 1 ? m[j].h > S.h : m[j].l < S.l)) ihlal = j;
      if (ihlal >= 0 && (yon === 1 ? m[j].c > S.h : m[j].c < S.l)) { onay = j; break; }
    }
    if (onay < 0) continue;
    const f = v => v.toLocaleString("tr-TR", { maximumFractionDigits: 4 });
    out.push({ tur: yon === 1 ? "Marubozu demand" : "Marubozu supply", yon, i: onay, guc: 2, kutu: { ust: S.h, alt: S.l, bas: s }, stop: korunan,
      not: `kutu üstünde/altında kapanışla onaylı • stop: marubozu ${yon === 1 ? "dibi" : "tepesi"} ${f(korunan)}` });
  }
  return out;
}

// INDECISION CANDLE (IC / FTR): iki büyük aynı yönlü mum arasında küçük ters renkli mum.
// 1. mum MB olmamalı (küçük mum inside bar ise bu MB'dir). Hacim: en çok 1. mumda, 2. mumda az, 3. < 1.
function kararsizMumlar(m, g) {
  const out = [];
  for (let i = 2; i < m.length; i++) {
    const [a, b, c] = [m[i - 2], m[i - 1], m[i]], at = g.atr[i]; if (!at) continue;
    for (const yon of [1, -1]) {
      const ayni = yon === 1 ? yesil : kirmizi, ters = yon === 1 ? kirmizi : yesil;
      if (!(ayni(a) && ters(b) && ayni(c))) continue;
      if (govde(a) < at * 0.7 || govde(c) < at * 0.7) continue;
      if (govde(b) > 0.4 * Math.min(govde(a), govde(c))) continue;
      if (a.h > b.h && a.l < b.l) continue; // inside bar: IC değil, MB
      const hacim = a.v > b.v && a.v > c.v && b.v < 0.6 * Math.min(a.v, c.v);
      out.push({ tur: yon === 1 ? "IC demand" : "IC supply", yon, i, guc: 2, kutu: { ust: b.h, alt: b.l, bas: i - 1 },
        not: (hacim ? "hacim onaylı" : "hacim onaysız") + " • daha çok TP/SL için kullanılır; 4s IC → 15dk, 1s IC → 5dk giriş" });
    }
  }
  return out;
}

// AT NALI (4 mum): ayı = Y-K-Y-K tepede, boğa = K-Y-K-Y dipte. 2. mum fitili 1.'nin ötesinde (MB olmasın)
function atNallari(m, g) {
  const out = [];
  for (let i = 3; i < m.length; i++) {
    const [a, b, c, d] = [m[i - 3], m[i - 2], m[i - 1], m[i]];
    for (const yon of [-1, 1]) {
      const sira = yon === -1 ? [yesil, kirmizi, yesil, kirmizi] : [kirmizi, yesil, kirmizi, yesil];
      if (![a, b, c, d].every((x, k) => sira[k](x))) continue;
      if (yon === -1 && !(b.h > a.h)) continue; if (yon === 1 && !(b.l < a.l)) continue;
      // orta iki mum, 1. mumun açılışı ve 4. mumun kapanışının ötesine geçmemeli (dağıtım/toplama evresi)
      if (yon === -1 && Math.min(b.l, c.l) < Math.min(a.o, d.c)) continue;
      if (yon === 1 && Math.max(b.h, c.h) > Math.max(a.o, d.c)) continue;
      const bl = bolge(m, i - 1); if (yon === -1 && !bl.tepe) continue; if (yon === 1 && !bl.dip) continue;
      const uc = yon === -1 ? Math.max(a.h, b.h, c.h, d.h) : Math.min(a.l, b.l, c.l, d.l);
      const icSinir = yon === -1 ? Math.min(b.l, c.l) : Math.max(b.h, c.h);
      // hacim: tepede satıcı hacmi > alıcı, dipte tersi
      const sat = [a, b, c, d].reduce((t, x) => t + vSat(x), 0), al = [a, b, c, d].reduce((t, x) => t + vAl(x), 0);
      const hacimOk = yon === -1 ? sat > al : al > sat;
      const sonFitilUc = yon === -1 ? d.h === uc : d.l === uc;
      out.push({ tur: yon === -1 ? "At nalı (supply)" : "At nalı (demand)", yon, i, guc: hacimOk ? 2 : 3, kutu: { ust: yon === -1 ? uc : icSinir, alt: yon === -1 ? icSinir : uc, bas: i - 3 },
        not: [hacimOk ? "hacim onaylı" : "hacim onaysız", sonFitilUc ? "4. mum likidite aldı (en iyi hal)" : ""].filter(Boolean).join(" • ") });
    }
  }
  return out;
}

// FVG + 3 beyaz asker / 3 siyah karga (aynı renk 3 mum, 1. tepe < 3. dip)
function fvgler(m, g) {
  const out = [];
  for (let i = 2; i < m.length; i++) {
    const [a, b, c] = [m[i - 2], m[i - 1], m[i]];
    if (c.l > a.h && (g.atr[i] ?? 0) * 0.15 < c.l - a.h) {
      const asker = yesil(a) && yesil(b) && yesil(c);
      out.push({ tur: asker ? "3 beyaz asker FVG" : "FVG (boğa)", yon: 1, i: i - 1, guc: asker ? 2 : 3, kutu: { ust: c.l, alt: a.h, bas: i - 1 }, not: asker ? "güçlü trend işareti" : "" });
    }
    if (c.h < a.l && (g.atr[i] ?? 0) * 0.15 < a.l - c.h) {
      const karga = kirmizi(a) && kirmizi(b) && kirmizi(c);
      out.push({ tur: karga ? "3 siyah karga FVG" : "FVG (ayı)", yon: -1, i: i - 1, guc: karga ? 2 : 3, kutu: { ust: a.l, alt: c.h, bas: i - 1 }, not: karga ? "güçlü trend işareti" : "" });
    }
  }
  return out;
}

// DOJİ SSL60 üzerinde: küçük gövde, fitiller yaklaşık eşit, SSL60 kanalına temas
function sslDojiler(m, g) {
  const out = [], s = g.ssl60;
  for (let i = 1; i < m.length; i++) {
    const x = m[i], r = boy(x); if (!r || s.ust[i] == null) continue;
    if (govde(x) / r > 0.15) continue;
    const uf = ustFitil(x), af = altFitil(x); if (Math.min(uf, af) / Math.max(uf, af, 1e-9) < 0.6) continue;
    if (x.h < s.alt[i] || x.l > s.ust[i]) continue; // SSL60'a temas etmiyor
    out.push({ tur: "SSL60 doji", yon: 0, i, guc: 2, kutu: { ust: x.h, alt: x.l, bas: i }, not: "hangi yöne kırılırsa o yöne hareket beklenir" });
  }
  return out;
}

// SWING mum yapıları (güç sıralaması): engulf (likidite alınmış/alınmamış), morning/evening star, pinbar, 4'lü mum
function swingMumlari(m, g) {
  const out = [];
  for (let i = 3; i < m.length; i++) {
    const bl = bolge(m, i - 1);
    const p = m[i - 1], x = m[i];
    // likiditesi alınmış engulf (ayı): 2. mum 1.'nin tepesini alır ve 1. mumun dibinin altında kapanır
    if (bl.tepe && yesil(p) && kirmizi(x) && x.h > p.h && x.c < p.l) out.push({ tur: "Likiditesi alınmış engulf", yon: -1, i, guc: 2, kutu: { ust: x.h, alt: p.l, bas: i - 1 } });
    if (bl.dip && kirmizi(p) && yesil(x) && x.l < p.l && x.c > p.h) out.push({ tur: "Likiditesi alınmış engulf", yon: 1, i, guc: 2, kutu: { ust: p.h, alt: x.l, bas: i - 1 } });
    // likiditesi alınmamış engulf: 2. mum 1.'nin tepesini almaz ama dibinin altında kapanır
    if (bl.tepe && yesil(p) && kirmizi(x) && x.h <= p.h && x.c < p.l) out.push({ tur: "Likiditesi alınmamış engulf", yon: -1, i, guc: 3, kutu: { ust: p.h, alt: p.l, bas: i - 1 } });
    if (bl.dip && kirmizi(p) && yesil(x) && x.l >= p.l && x.c > p.h) out.push({ tur: "Likiditesi alınmamış engulf", yon: 1, i, guc: 3, kutu: { ust: p.h, alt: p.l, bas: i - 1 } });
    // morning star (dip): K - (küçük) - Y ; 1. mum 2.'nin altına inmez
    const a = m[i - 2], b = m[i - 1], c = m[i];
    if (bolge(m, i - 1).dip && kirmizi(a) && yesil(c) && govde(b) < govde(a) * 0.5 && a.l >= b.l && c.l >= b.l && c.c > (a.o + a.c) / 2)
      out.push({ tur: "Morning star", yon: 1, i, guc: 3, kutu: { ust: Math.max(a.h, c.h), alt: b.l, bas: i - 2 } });
    if (bolge(m, i - 1).tepe && yesil(a) && kirmizi(c) && govde(b) < govde(a) * 0.5 && a.h <= b.h && c.h <= b.h && c.c < (a.o + a.c) / 2)
      out.push({ tur: "Evening star", yon: -1, i, guc: 3, kutu: { ust: b.h, alt: Math.min(a.l, c.l), bas: i - 2 } });
    // pinbar
    const r = boy(x);
    if (r && bl.tepe && ustFitil(x) > r * 0.6 && ustFitil(x) > altFitil(x) * 2.5) out.push({ tur: "Pinbar", yon: -1, i, guc: 3, kutu: { ust: x.h, alt: Math.max(x.o, x.c), bas: i } });
    if (r && bl.dip && altFitil(x) > r * 0.6 && altFitil(x) > ustFitil(x) * 2.5) out.push({ tur: "Pinbar", yon: 1, i, guc: 3, kutu: { ust: Math.min(x.o, x.c), alt: x.l, bas: i } });
    // 4'lü mum: tepede Y-Y-K-K, dipte K-K-Y-Y; ortadaki iki mum kutulanır
    if (i >= 3) {
      const [q1, q2, q3, q4] = [m[i - 3], m[i - 2], m[i - 1], m[i]];
      if (bolge(m, i - 1).tepe && yesil(q1) && yesil(q2) && kirmizi(q3) && kirmizi(q4) && Math.max(q2.h, q3.h) > q1.h && Math.min(q2.l, q3.l) >= Math.min(q1.l, q4.l))
        out.push({ tur: "Dörtlü mum", yon: -1, i, guc: 1, kutu: { ust: Math.max(q2.h, q3.h), alt: Math.min(q2.l, q3.l), bas: i - 2 } });
      if (bolge(m, i - 1).dip && kirmizi(q1) && kirmizi(q2) && yesil(q3) && yesil(q4) && Math.min(q2.l, q3.l) < q1.l && Math.max(q2.h, q3.h) <= Math.max(q1.h, q4.h))
        out.push({ tur: "Dörtlü mum", yon: 1, i, guc: 1, kutu: { ust: Math.max(q2.h, q3.h), alt: Math.min(q2.l, q3.l), bas: i - 2 } });
    }
  }
  return out;
}

// İndikatörlerin üst üste geldiği bölge: işlem alınmaz uyarısı
function sikisma(m, g, i = m.length - 1) {
  const v = [g.ssl60.orta[i], g.ssl120.orta[i], g.alpha.at[i], g.bulut.ust[i], g.bulut.alt[i]].filter(x => x != null);
  if (v.length < 4) return null;
  const yay = (Math.max(...v) - Math.min(...v)) / m[i].c;
  return { yay, var: yay < 0.006 };
}

function hepsi(m, g) {
  return [...motherBarlar(m, g), ...marubozular(m, g), ...kararsizMumlar(m, g), ...atNallari(m, g), ...fvgler(m, g), ...sslDojiler(m, g), ...swingMumlari(m, g)];
}
window.D = { swingler, motherBarlar, fibSeviyeleri, marubozular, kararsizMumlar, atNallari, fvgler, sslDojiler, swingMumlari, sikisma, hepsi };
})();
