// NFT Sistem Paneli: canlı Binance verisi + göstergeleri ve formasyonları
(function () {
  const TFLER = ["1m", "5m", "15m", "1h", "4h", "1d", "1w"];
  const MTF = ["1w", "1d", "4h", "1h", "15m"];
  const UST_TF = { "1m": "1h", "5m": "1h", "15m": "4h", "1h": "4h", "4h": "1d", "1d": "1w", "1w": "1w" };
  const REST = ["https://data-api.binance.vision", "https://api.binance.com"];
  const WS = ["wss://data-stream.binance.vision/ws/", "wss://stream.binance.com:9443/ws/"];
  const TZ = -new Date().getTimezoneOffset() * 60; // grafikte yerel saat
  const RENK = { yesil: "#22c55e", kirmizi: "#ef4444", mavi: "#3b82f6", cam: "#22d3ee", pembe: "#f472b6", gri: "#9ca3af" };

  const S = {
    sembol: (new URLSearchParams(location.search).get("sembol") || oku("sembol", "BTCUSDT")).toUpperCase(),
    tf: TFLER.includes(new URLSearchParams(location.search).get("tf")) ? new URLSearchParams(location.search).get("tf") : oku("tf", "15m"),
    m: [], g: null, desen: [], ws: null, wsSira: 0, mtf: {}, son: 0, hesapZamani: 0,
    mod: ["takip", "nft", "alsat", "trend", "scalp"].find(x => x === new URLSearchParams(location.search).get("mod")) || "takip", // panel hep canlı takiple açılır
    katman: Object.assign({ ssl60: true, ssl120: true, bulut: true, alpha: true, kutular: true, kirilan: false, fib: !matchMedia("(max-width: 900px)").matches, isaret: !matchMedia("(max-width: 900px)").matches }, okuJson("katman", {})),
  };
  if (S.mod === "takip") { S.onceTf = S.tf; S.onceSembol = S.sembol; S.sembol = "BTCUSDT"; S.tf = "15m"; }
  function oku(k, v) { try { return localStorage.getItem("nft." + k) || v; } catch { return v; } }
  function yaz(k, v) { try { localStorage.setItem("nft." + k, v); } catch {} }
  function okuJson(k, v) { try { return JSON.parse(localStorage.getItem("nft." + k)) || v; } catch { return v; } }

  // ---------- grafik ----------
  const kap = document.getElementById("grafik");
  const chart = LightweightCharts.createChart(kap, {
    autoSize: true,
    layout: { background: { color: "#0b0d10" }, textColor: "#8b939e", fontFamily: "system-ui, Segoe UI, sans-serif" },
    grid: { vertLines: { color: "#161a20" }, horzLines: { color: "#161a20" } },
    rightPriceScale: { borderColor: "#262b33", scaleMargins: { top: 0.06, bottom: 0.24 } },
    timeScale: { borderColor: "#262b33", timeVisible: true, secondsVisible: false, rightOffset: 12 },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
  });
  const mum = chart.addCandlestickSeries({ upColor: RENK.yesil, downColor: RENK.kirmizi, borderVisible: false, wickUpColor: RENK.yesil, wickDownColor: RENK.kirmizi });
  const at1 = chart.addLineSeries({ color: RENK.mavi, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
  const at2 = chart.addLineSeries({ color: RENK.kirmizi, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
  const rsiS = chart.addLineSeries({ color: "#e5e7eb", lineWidth: 1, priceScaleId: "rsi", priceLineVisible: false, lastValueVisible: true });
  chart.priceScale("rsi").applyOptions({ scaleMargins: { top: 0.8, bottom: 0.02 } });
  rsiS.createPriceLine({ price: 70, color: "#4b5563", lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
  rsiS.createPriceLine({ price: 30, color: "#4b5563", lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
  let fibCizgiler = [];
  // AL-SAT görünümü: Q-Trend çizgisi + Klinger histogramı
  const qS = chart.addLineSeries({ lineWidth: 3, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: false });
  const kvoS = chart.addHistogramSeries({ priceScaleId: "kvo", priceLineVisible: false, lastValueVisible: false, visible: false, priceFormat: { type: "volume" } });
  chart.priceScale("kvo").applyOptions({ scaleMargins: { top: 0.8, bottom: 0.02 } });
  const emaS = chart.addLineSeries({ color: "#e5e7eb", lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: false });
  let asCizgiler = [];

  const cv = document.getElementById("katman"), ctx = cv.getContext("2d");

  // ---------- veri ----------
  async function getir(yol) {
    let son;
    for (const b of REST) {
      try { const r = await fetch(b + yol, { signal: AbortSignal.timeout(25000) }); if (r.ok) return await r.json(); son = new Error(r.status + " " + (await r.text()).slice(0, 120)); } catch (e) { son = e; }
    }
    throw son;
  }
  const cevir = k => ({ t: k[0] / 1000 + TZ, o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], vAl: +k[9] });
  async function mumlar(sembol, tf, limit = 1000) { return (await getir(`/api/v3/klines?symbol=${sembol}&interval=${tf}&limit=${limit}`)).map(cevir); }

  async function yukle() {
    if (S.mod === "takip" && (S.sembol !== "BTCUSDT" || S.tf !== "15m")) takipDisi();
    durum("yükleniyor…");
    const no = S.yukNo = (S.yukNo || 0) + 1; // hızlı geçişte eski istek yeniyi ezmesin
    if (S.ws) { S.ws.onclose = S.ws.onmessage = S.ws.onopen = null; S.ws.close(); S.ws = null; }
    S.gun24 = null; gun24Yenile(); S.secili = null;
    try {
      const gelen = await mumlar(S.sembol, S.tf);
      if (no !== S.yukNo) return;
      S.m = gelen;
      hesapla(true);
      chart.timeScale().setVisibleLogicalRange({ from: S.m.length - (innerWidth < 600 ? 80 : 160), to: S.m.length + (innerWidth < 600 ? 5 : 8) });
      canliBaglan();
      if (S.mod !== "nft") await uzunYukle(); // sinyal geçmişi yön tablosundan önce insin
    } catch (e) { if (no === S.yukNo) { durum("veri alınamadı, yeniden deneniyor: " + e.message); setTimeout(() => { if (no === S.yukNo) yukle(); }, 5000); } return; }
    mtfYenile();
  }

  function canliBaglan() {
    if (S.ws) { S.ws.onclose = S.ws.onmessage = S.ws.onopen = null; S.ws.close(); }
    const url = WS[S.wsSira % WS.length] + S.sembol.toLowerCase() + "@kline_" + S.tf;
    const ws = new WebSocket(url); S.ws = ws; S.sonVeri = Date.now();
    ws.onopen = () => { durum("canlı", true); tazele(ws); };
    ws.onmessage = ev => {
      const k = JSON.parse(ev.data).k; if (!k) return;
      S.sonVeri = Date.now();
      const x = { t: k.t / 1000 + TZ, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v, vAl: +k.V };
      const s = S.m[S.m.length - 1];
      if (s && x.t < s.t) return;
      if (s && s.t === x.t) S.m[S.m.length - 1] = x; else if (!s || x.t > s.t) { S.m.push(x); if (S.m.length > 1500) { const e = S.m.shift(); if (S.uzunYer && S.uzunYer.startsWith(S.sembol + S.tf)) S.uzun.push(e); } }
      mum.update({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c });
      const simdi = Date.now();
      if (k.x || simdi - S.hesapZamani > 3000) hesapla(false);
      else fiyatKart();
    };
    ws.onclose = () => { durum("bağlantı koptu, yeniden deneniyor…"); S.wsSira++; setTimeout(() => { if (S.ws === ws) canliBaglan(); }, 3000); };
  }

  // bağlantı açılınca kopukluk sırasında kaçan mumları tamamla
  async function tazele(ws) {
    try {
      const m = await mumlar(S.sembol, S.tf);
      if (S.ws !== ws || !m.length || (S.m.length && m[m.length - 1].t < S.m[S.m.length - 1].t)) return;
      if (S.uzunYer && S.uzunYer.startsWith(S.sembol + S.tf)) { // eldeki geçmişi yeni pencerenin başına kadar koru
        const eski = S.uzun.concat(S.m); S.uzun = eski.filter(x => x.t < m[0].t);
        if (eski[eski.length - 1].t < m[0].t) S.uzunYer = null; // arada boşluk kaldı: baştan yükle
      }
      S.m = m; hesapla(true);
    } catch { }
  }
  // gerçek 24 saatlik açılış fiyatı (her zaman diliminde aynı sonuç)
  async function gun24Yenile() {
    const sembol = S.sembol;
    try { const t = await getir("/api/v3/ticker/24hr?symbol=" + sembol); if (sembol === S.sembol) S.gun24 = +t.openPrice; } catch { }
  }
  setInterval(gun24Yenile, 60000);
  // bekçi: bağlantı açık görünüp veri gelmiyorsa yeniden bağlan
  setInterval(() => {
    if (!S.ws) return;
    const sn = Math.round((Date.now() - S.sonVeri) / 1000);
    if (sn >= 30) { durum("veri durdu, yeniden bağlanıyor…"); S.wsSira++; canliBaglan(); }
    else if (S.ws.readyState === 1) durum(sn >= 10 ? `son veri ${sn} sn önce` : "canlı", sn < 10);
  }, 2000);

  function durum(t, canli) { const e = document.getElementById("baglanti"); e.textContent = t; e.classList.toggle("canli", !!canli); }

  // ---------- hesap ----------
  function hesapla(ilk) {
    const m = S.m; if (m.length < 50) return;
    S.hesapZamani = Date.now();
    S.g = G.hepsi(m);
    // aynı kutuyu gösteren tekrarları teke indir (iki marubozu aynı bölgeyi doğurabiliyor; sonuncusu kalır)
    S.desen = [...new Map(D.hepsi(m, S.g).filter(d => d.kutu).map(d => [[d.i, d.kutu.bas, d.yon, d.tur.split(",")[0]].join("|"), d])).values()];
    // kutunun bitişi: kapanış kutuyu ters yönde kırınca biter
    for (const d of S.desen) {
      d.bit = null;
      for (let j = d.i + 1; j < m.length; j++) {
        const c = m[j].c;
        if ((d.yon >= 0 && c < d.kutu.alt) || (d.yon <= 0 && c > d.kutu.ust)) { d.bit = j; break; }
      }
    }
    if (ilk) mum.setData(m.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
    const cizgi = (a) => m.map((x, i) => a[i] == null ? { time: x.t } : { time: x.t, value: a[i] });
    // AlphaTrend: hocanın kullandığı gibi tek çizgi; mavi = alıcılar baskın, kırmızı = satıcılar
    const al = S.g.alpha;
    at1.setData(m.map((x, i) => al.at[i] == null ? { time: x.t } : { time: x.t, value: al.at[i], color: al.at2[i] == null || al.at[i] >= al.at2[i] ? RENK.mavi : RENK.kirmizi }));
    rsiS.setData(cizgi(S.g.rsi));
    at1.applyOptions({ visible: S.katman.alpha && S.mod === "nft" }); rsiS.applyOptions({ visible: S.mod === "nft" }); at2.applyOptions({ visible: false });
    if (S.mod !== "nft") alsatCiz(); else { isaretler(); lejant(); }
    fibCiz(); fiyatKart(); uyarilar(); desenListe(); mtfTablo();
  }

  function isaretler() {
    if (!S.katman.isaret) { mum.setMarkers([]); return; }
    const m = S.m, g = S.g, out = [], bas = Math.max(1, m.length - 600);
    for (let i = bas; i < m.length; i++) {
      const k = g.alpha.kes[i];
      if (k === 1) out.push({ time: m[i].t, position: "belowBar", color: RENK.mavi, shape: "arrowUp", text: "AT" });
      if (k === -1) out.push({ time: m[i].t, position: "aboveBar", color: RENK.kirmizi, shape: "arrowDown", text: "AT" });
      const a0 = g.ssl60.orta[i - 1], b0 = g.ssl120.orta[i - 1], a1 = g.ssl60.orta[i], b1 = g.ssl120.orta[i];
      if (a0 != null && b0 != null && a1 != null && b1 != null) {
        if (a0 <= b0 && a1 > b1) out.push({ time: m[i].t, position: "belowBar", color: RENK.cam, shape: "circle", text: "SSL ↑" });
        if (a0 >= b0 && a1 < b1) out.push({ time: m[i].t, position: "aboveBar", color: RENK.pembe, shape: "circle", text: "SSL ↓" });
      }
    }
    mum.setMarkers(out);
  }

  function fibCiz() {
    fibCizgiler.forEach(p => mum.removePriceLine(p)); fibCizgiler = [];
    if (!S.katman.fib || S.mod !== "nft") return;
    const mb = S.desen.filter(d => d.fib && d.bit == null).sort((a, b) => b.i - a.i)[0]
      || S.desen.filter(d => d.fib).sort((a, b) => b.i - a.i)[0];
    if (!mb) return;
    for (const f of mb.fib) {
      const ana = f.ad === "0" || f.ad === "1";
      fibCizgiler.push(mum.createPriceLine({ price: f.fiyat, color: ana ? "#e5e7eb" : f.ad.startsWith("1.") || f.ad.startsWith("-") ? "#fb923c" : "#6b7280", lineWidth: 1, lineStyle: ana ? 0 : 2, axisLabelVisible: true, title: "MB " + f.ad }));
    }
  }

  // ---------- katman çizimi (SSL bantları, bulut, kutular) ----------
  function ciz() { try { ciz2(); } catch (e) { if (!window.__h) { window.__h = 1; console.error("CIZ " + e.stack); } } }
  function ciz2() {
    requestAnimationFrame(ciz);
    const w = kap.clientWidth, h = kap.clientHeight, dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px"; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const m = S.m, g = S.g; if (!g || !m.length || S.mod !== "nft") return;
    const pw = w - chart.priceScale("right").width(), ph = h - chart.timeScale().height();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pw, ph); ctx.clip();
    const ar = chart.timeScale().getVisibleLogicalRange(); if (!ar) { ctx.restore(); return; }
    const a = Math.max(1, Math.floor(ar.from) - 1), b = Math.min(m.length - 1, Math.ceil(ar.to) + 1);
    const X = i => chart.timeScale().logicalToCoordinate(i), Y = p => mum.priceToCoordinate(p);

    const bant = (ust, alt, renkFn, kenar) => {
      for (let i = a; i < b; i++) {
        if (ust[i] == null || ust[i + 1] == null) continue;
        const x0 = X(i), x1 = X(i + 1); if (x0 == null || x1 == null) continue;
        const r = renkFn(i + 1);
        ctx.fillStyle = r.dolgu; ctx.beginPath();
        ctx.moveTo(x0, Y(ust[i])); ctx.lineTo(x1, Y(ust[i + 1])); ctx.lineTo(x1, Y(alt[i + 1])); ctx.lineTo(x0, Y(alt[i])); ctx.closePath(); ctx.fill();
        if (kenar) {
          ctx.strokeStyle = r.kenar; ctx.lineWidth = kenar; ctx.beginPath();
          ctx.moveTo(x0, Y(ust[i])); ctx.lineTo(x1, Y(ust[i + 1])); ctx.moveTo(x0, Y(alt[i])); ctx.lineTo(x1, Y(alt[i + 1])); ctx.stroke();
        }
      }
    };
    if (S.katman.bulut) bant(g.bulut.ust, g.bulut.alt, () => ({ dolgu: "rgba(229,231,235,0.07)", kenar: "rgba(156,163,175,0.55)" }), 1);
    if (S.katman.ssl120) bant(g.ssl120.ust, g.ssl120.alt, i => g.ssl120.yon[i] >= 0 ? { dolgu: "rgba(34,211,238,0.03)", kenar: "rgba(34,211,238,0.9)" } : { dolgu: "rgba(244,114,182,0.03)", kenar: "rgba(244,114,182,0.9)" }, 2);
    if (S.katman.ssl60) bant(g.ssl60.ust, g.ssl60.alt, i => g.ssl60.yon[i] >= 0 ? { dolgu: "rgba(34,211,238,0.22)", kenar: "rgba(34,211,238,0.5)" } : { dolgu: "rgba(244,114,182,0.22)", kenar: "rgba(244,114,182,0.5)" }, 1);

    const sec = seciliDesen();
    if (S.katman.kutular) {
      if (sec) ctx.globalAlpha = 0.2; // seçili varken diğerleri geri planda
      ctx.font = "11px system-ui, Segoe UI, sans-serif";
      // kalabalığı önle: son 250 mum, güç 1-2 (3. grup sadece son 30 mumda), en yeni 8 bölge
      const liste = S.desen
        .filter(d => d.i >= m.length - 250 && (d.guc <= 2 || d.i >= m.length - 30) && (d.bit == null || S.katman.kirilan))
        .sort((p, q) => q.i - p.i).slice(0, S.katman.kirilan ? 25 : 8);
      for (const d of liste) {
        if (d === sec) continue;
        const son = d.bit != null ? d.bit : b + 50;
        if (son < a || d.kutu.bas > b) continue;
        const x0 = X(d.kutu.bas) - 3, x1 = d.bit != null ? X(d.bit) : pw, y0 = Y(d.kutu.ust), y1 = Y(d.kutu.alt);
        if (x0 == null || y0 == null || y1 == null) continue;
        const renk = d.yon > 0 ? "34,197,94" : d.yon < 0 ? "239,68,68" : "229,231,235";
        const kirik = d.bit != null;
        ctx.fillStyle = `rgba(${renk},${kirik ? 0.05 : 0.12})`; ctx.fillRect(x0, y0, (x1 ?? pw) - x0, y1 - y0);
        ctx.strokeStyle = `rgba(${renk},${kirik ? 0.3 : 0.85})`; ctx.lineWidth = d.guc === 1 ? 2 : 1;
        ctx.setLineDash(d.guc === 3 ? [4, 3] : []); ctx.strokeRect(x0, y0, (x1 ?? pw) - x0, y1 - y0); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(${renk},${kirik ? 0.5 : 1})`;
        ctx.fillText(`${d.tur}${d.guc ? " · " + d.guc : ""}`, x0 + 3, Math.min(y0, y1) - 3);
      }
      ctx.globalAlpha = 1;
    }
    if (sec) seciliCiz(sec, X, Y, pw, ph);
    ctx.restore();
  }
  requestAnimationFrame(ciz);

  // listeden tıklanan formasyon: mumları sütun olarak, kutusu kalın çerçeveyle gösterilir
  const ayniDesen = (d, s) => !!s && S.m[d.i].t === s.t && S.m[d.kutu.bas].t === s.bas && d.yon === s.yon && d.tur.split(",")[0] === s.tur;
  function seciliDesen() { return S.secili ? S.desen.find(d => ayniDesen(d, S.secili)) : null; }
  // formasyonu oluşturan bütün mumlar (kutu bazen sadece bir kısmını kapsar)
  function desenMumlari(d) {
    let a = Math.min(d.kutu.bas, d.i), b = Math.max(d.kutu.bas, d.i);
    if (/FVG/.test(d.tur)) { a = d.i - 1; b = d.i + 1; }
    else if (/MB/.test(d.tur)) b = d.i + 1;
    else if (/^IC /.test(d.tur)) a = d.i - 2;
    else if (/^Dörtlü/.test(d.tur)) a = d.i - 3;
    return [Math.max(0, a), Math.min(S.m.length - 1, b)];
  }
  function seciliCiz(d, X, Y, pw, ph) {
    const renk = d.yon > 0 ? "34,197,94" : d.yon < 0 ? "239,68,68" : "229,231,235";
    const adim = X(1) - X(0), [ilk, son] = desenMumlari(d);
    const s0 = X(ilk) - adim / 2, s1 = X(son) + adim / 2;
    ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fillRect(s0, 0, s1 - s0, ph);
    const x0 = X(d.kutu.bas) - adim / 2, x1 = d.bit != null ? Math.max(X(d.bit), s1) : pw + 10;
    const y0 = Y(d.kutu.ust), y1 = Y(d.kutu.alt); if (y0 == null || y1 == null) return;
    ctx.fillStyle = `rgba(${renk},0.25)`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = `rgb(${renk})`; ctx.lineWidth = 4; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    const yazi = d.tur + (d.bit != null ? " (kırıldı)" : "");
    ctx.font = "bold 14px system-ui, Segoe UI, sans-serif";
    const g = ctx.measureText(yazi).width + 16, ex = Math.max(4, Math.min(x0 - 2, pw - g - 4)), 
      tepe = Math.min(y0, Y(Math.max(...S.m.slice(Math.max(0, ilk - 1), son + Math.ceil(g / adim) + 1).map(x => x.h)))),
      dip = Math.max(y1, Y(Math.min(...S.m.slice(Math.max(0, ilk - 1), son + Math.ceil(g / adim) + 1).map(x => x.l)))),
      ey = tepe - 34 > 30 ? tepe - 34 : Math.min(dip + 10, ph - 28); // yazı mumları kapatmasın
    ctx.fillStyle = `rgb(${renk})`; ctx.fillRect(ex, ey, g, 24);
    ctx.fillStyle = d.yon < 0 ? "#fff" : "#000"; ctx.fillText(yazi, ex + 8, ey + 17);
  }

  // ---------- yan panel ----------
  const yonIsaret = v => v > 0 ? '<span class="art">▲</span>' : v < 0 ? '<span class="eks">▼</span>' : '<span class="notr">◆</span>';
  function yonler(m, g, i = m.length - 1) {
    const c = m[i].c;
    const bulut = g.bulut.ust[i] == null ? 0 : c > g.bulut.ust[i] ? 1 : c < g.bulut.alt[i] ? -1 : 0;
    const r = { ssl60: g.ssl60.yon[i], ssl120: g.ssl120.yon[i], bulut, alpha: g.alpha.yon[i] || (g.alpha.at[i] > g.alpha.at2[i] ? 1 : -1), rsi: g.rsi[i] };
    const t = r.ssl60 + r.ssl120 + r.bulut + r.alpha;
    r.genel = t >= 3 ? 1 : t <= -3 ? -1 : 0;
    return r;
  }

  // ---------- AL-SAT indikatörü ----------
  // Geçmiş test (24.12.2026, BTC ve ETH): tek yön binde 1 komisyonla net sonuç R cinsinden
  const TEST = { "1m": ["60 gün", 3423, 39.6, -33, -3882], "5m": ["180 gün", 1784, 40.1, 6, -993], "15m": ["1 yıl", 1227, 40.6, 18, -294], "1h": ["3 yıl", 957, 40.6, 15.5, -96], "4h": ["4 yıl", 286, 38.1, -13.5, -29] };
  const SANIYE = { "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 };
  // Q-Trend sonucu hesabın başladığı muma bağlı. Sinyaller sayfa yenilenince ya da başka cihazda değişmesin diye
  // hesap hep sabit bir takvim noktasından başlar (UTC): 1m dün, 5m geçen hafta, 15m geçen ay, 1h geçen çeyrek, 4h geçen yıl.
  function baslangic(tf) {
    if (S.mod === "takip" && tf === "15m") return TK.VERI;
    const d = new Date(), Y = d.getUTCFullYear(), A = d.getUTCMonth(), G = d.getUTCDate();
    if (tf === "1m") return Date.UTC(Y, A, G - 1);
    if (tf === "5m") return Date.UTC(Y, A, G - ((d.getUTCDay() + 6) % 7) - 7);
    if (tf === "15m") return Date.UTC(Y, A - 1, 1);
    if (tf === "1h") return Date.UTC(Y, A - (A % 3) - 3, 1);
    if (tf === "4h") return Date.UTC(Y - 1, 0, 1);
    return Date.UTC(2017, 0, 1);
  }
  async function uzunYukle() {
    const yer = S.sembol + S.tf, bas = baslangic(S.tf), anahtar = yer + bas;
    if (S.uzunYer === anahtar || S.uzunIstek === anahtar || !S.m.length) return;
    S.uzunIstek = anahtar;
    try {
      const adim = 1000 * SANIYE[S.tf] * 1000, son = (S.m[0].t - TZ) * 1000, p = [];
      for (let t = bas; t < son; t += adim) p.push(t);
      // kapanmış mumlar değişmez: tarayıcıda sakla, sonraki açılışta sadece eksik kısmı indir
      const ad = "uzun." + S.tf, sak = okuJson(ad, null); let eski = [];
      if (sak && sak.yer === anahtar) {
        eski = sak.m.map(k => ({ t: k[0], o: k[1], h: k[2], l: k[3], c: k[4], v: k[5], vAl: k[6] })).filter(x => (x.t - TZ) * 1000 < son);
        const kal = eski.length ? (eski[eski.length - 1].t - TZ + SANIYE[S.tf]) * 1000 : bas; p.length = 0;
        for (let t = kal; t < son; t += adim) p.push(t);
      }
      const g = await Promise.all(p.map(t => getir(`/api/v3/klines?symbol=${S.sembol}&interval=${S.tf}&limit=1000&startTime=${t}&endTime=${Math.min(t + adim, son) - 1}`)));
      if (S.sembol + S.tf !== yer) return;
      S.uzun = eski.concat(g.flat().map(cevir)).filter(x => x.t < S.m[0].t); S.uzunYer = anahtar;
      yaz(ad, JSON.stringify({ yer: anahtar, m: S.uzun.map(x => [x.t, x.o, x.h, x.l, x.c, x.v, x.vAl]) }));
      if (S.mod !== "nft") hesapla(false);
    } catch (e) { if (S.mod !== "nft") document.getElementById("asDurum").innerHTML = '<h2>Geçmiş veri alınamadı</h2><p class="kucuk">Birazdan yeniden denenecek.</p>'; }
    finally { if (S.uzunIstek === anahtar) S.uzunIstek = null; }
  }
  setInterval(() => { if (S.mod !== "nft") uzunYukle(); }, 20000);
  function alsatCiz() {
    if (S.mod === "takip" && (S.sembol !== "BTCUSDT" || S.tf !== "15m")) return takipDisi();
    const m = S.m, n = m.length, bitis = m[n - 1].t - TZ + SANIYE[S.tf];
    if (!S.uzunYer || !S.uzunYer.startsWith(S.sembol + S.tf + baslangic(S.tf))) {
      uzunYukle();
      if (!S.uzunYer || !S.uzunYer.startsWith(S.sembol + S.tf)) { mum.setMarkers([]); qS.setData([]); kvoS.setData([]); emaS.setData([]); asCizgiler.forEach(p => mum.removePriceLine(p)); asCizgiler = []; document.getElementById("asDurum").innerHTML = "<h2>Hesaplanıyor…</h2>"; document.getElementById("asListe").innerHTML = document.getElementById("asIstat").innerHTML = ""; return; }
    }
    const hepsi = S.uzun.concat(m), k = S.uzun.length;
    if (S.mod === "takip") return takipCiz(hepsi, k, bitis);
    const T = S.mod === "trend", SC = S.mod === "scalp", h = (T ? TR : SC ? SK : AS).hesapla(hepsi, Date.now() / 1000 < bitis ? k + n - 1 : k + n);
    h.oklar.forEach(s => { s.t = hepsi[s.i].t; s.i -= k; });
    const r = S.as = { q: { tl: h.q.tl.slice(k), yon: h.q.yon.slice(k) }, hist: T ? null : h.hist.slice(k), ema: T ? h.ema.slice(k) : null, oklar: h.oklar.filter(s => s.i >= 0), hepsi: SC ? h.oklar : null, acik: h.acik };
    qS.setData(m.map((x, i) => r.q.tl[i] == null ? { time: x.t } : { time: x.t, value: r.q.tl[i], color: r.q.yon[i] >= 0 ? RENK.yesil : RENK.kirmizi }));
    if (T) emaS.setData(m.map((x, i) => r.ema[i] == null ? { time: x.t } : { time: x.t, value: r.ema[i] }));
    else kvoS.setData(m.map((x, i) => ({ time: x.t, value: r.hist[i], color: r.hist[i] >= 0 ? "rgba(34,197,94,.75)" : "rgba(239,68,68,.75)" })));
    mum.setMarkers(r.oklar.map(s => ({ time: m[s.i].t, position: s.yon > 0 ? "belowBar" : "aboveBar", shape: s.yon > 0 ? "arrowUp" : "arrowDown", size: s.gecerli ? 2 : 0.6,
      color: s.gecerli ? (s.yon > 0 ? RENK.yesil : RENK.kirmizi) : "#6b7280", text: s.gecerli ? (s.yon > 0 ? "AL" : "SAT") + (s.guclu ? " (güçlü)" : "") : "" })));
    asCizgiler.forEach(p => mum.removePriceLine(p)); asCizgiler = [];
    const a = r.acik;
    if (a) for (const [ad, f, renk] of [["Giriş", a.giris, "#e5e7eb"], ["Stop", a.stop, RENK.kirmizi], ["Hedef", a.hedef, RENK.yesil]].filter(z => z[1] != null))
      asCizgiler.push(mum.createPriceLine({ price: f, color: renk, lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: ad }));
    const sonK = m[n - 1].c, i = n - 1, yonAd = r.q.yon[i] > 0 ? '<span class="art">yukarı</span>' : '<span class="eks">aşağı</span>';
    document.getElementById("lejant").innerHTML = SC ? `<span><b>${S.sembol} · ${S.tf} · SCALP</b></span><span>VWAP 400 ${r.q.tl[i] == null ? "–" : bicim(r.q.tl[i])} · fiyat ${r.q.yon[i] > 0 ? '<span class="art">üstünde</span>' : '<span class="eks">altında</span>'}</span><span>MACD ${r.hist[i] >= 0 ? '<span class="art">yeşil</span>' : '<span class="eks">kırmızı</span>'}</span>`
      : T ? `<span><b>${S.sembol} · ${S.tf} · TREND</b></span><span>Supertrend ${yonAd}</span><span><i style="background:#e5e7eb"></i>EMA 200 ${r.ema[i] == null ? "–" : bicim(r.ema[i])} · fiyat ${sonK > r.ema[i] ? '<span class="art">üstünde</span>' : '<span class="eks">altında</span>'}</span>`
      : `<span><b>${S.sembol} · ${S.tf} · AL-SAT</b></span><span>Q-Trend ${yonAd}</span><span>Klinger hacmi ${r.hist[i] >= 0 ? '<span class="art">yeşil</span>' : '<span class="eks">kırmızı</span>'}</span>`;
    asPanel(r); asUyar(r);
  }
  const yuzde = v => `<span class="${v >= 0 ? "art" : "eks"}">${v > 0 ? "+" : ""}${(v * 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}%</span>`;
  const asSonuc = s => S.mod === "scalp" ? (s.sonuc ? `${s.neden} (${yuzde(s.getiri)})` : "sürüyor") : S.mod === "trend" ? (!s.gecerli ? `onaysız: fiyat EMA 200'ün ${s.yon > 0 ? "altında" : "üstünde"}` : s.sonuc ? `${s.neden} (${yuzde(s.getiri)})` : "sürüyor") : !s.gecerli ? "onaysız: " + [!s.hacim && "hacim tutmadı", !s.mum && "mum rengi ters"].filter(Boolean).join(", ") : s.sonuc > 0 ? "hedefe ulaştı" : s.sonuc < 0 ? "stop oldu" : s.atlandi ? "önceki işlem açıkken geldi" : "sürüyor";
  function asPanel(r) {
    const m = S.m, son = (r.hepsi || r.oklar).filter(s => s.gecerli).pop(), a = r.acik, zaman = s => new Date((s.t - TZ) * 1000).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const etiket = s => `<span class="as-etiket ${s.yon > 0 ? "al" : "sat"}">${s.yon > 0 ? "AL" : "SAT"}</span>`;
    document.getElementById("asDurum").innerHTML = a
      ? `<h2>Açık sinyal</h2>${etiket(a)} <span class="kucuk">${zaman(a)} · ${m.length - 1 - a.i} mum önce</span><table class="as-tablo"><tr><td>Giriş</td><td>${bicim(a.giris)}</td></tr><tr><td>Stop</td><td class="eks">${bicim(a.stop)}</td></tr>${a.hedef != null ? `<tr><td>Hedef</td><td class="art">${bicim(a.hedef)}</td></tr>${S.mod === "scalp" ? `<tr><td>Şu an</td><td>${yuzde(a.yon * (m[m.length - 1].c - a.giris) / a.giris)}</td></tr><tr><td>En geç kapanış</td><td>${zaman({ t: a.t + SK.AYAR.sure })}</td></tr>` : ""}` : `<tr><td>Çıkış</td><td>Supertrend dönünce</td></tr><tr><td>Şu an</td><td>${yuzde(a.yon * (m[m.length - 1].c - a.giris) / a.giris)}</td></tr>`}</table>`
      : `<h2>Açık sinyal yok</h2><p class="kucuk">${son ? `Son sinyal: ${son.yon > 0 ? "AL" : "SAT"}, ${zaman(son)}, ${asSonuc(son)}. ` : ""}Yeni ok bekleniyor.</p>`;
    document.getElementById("asListe").innerHTML = (r.hepsi || r.oklar).slice(-14).reverse().map(s =>
      `<li ${s.i >= 0 ? `data-as="${s.i}"` : 'style="cursor:default" title="Grafikte yüklü mumlardan daha eski"'} class="${s.gecerli ? "" : "as-soluk"}"><span class="guc" style="background:${s.yon > 0 ? RENK.yesil : RENK.kirmizi}">${s.yon > 0 ? "▲" : "▼"}</span><span>${s.yon > 0 ? "AL" : "SAT"} · ${bicim(s.giris)}<span class="not">${asSonuc(s)}</span></span><span class="zaman">${zaman(s)}</span></li>`).join("") || '<li style="cursor:default">Henüz sinyal yok.</li>';
    if (S.mod === "trend") return trendIstat(r);
    if (S.mod === "scalp") return scalpIstat(r);
    const t = AS.istatistik(r.oklar), T = TEST[S.tf], art = v => `<span class="${v >= 0 ? "art" : "eks"}">${v > 0 ? "+" : ""}${v.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} R</span>`;
    document.getElementById("asIstat").innerHTML = `<table class="as-tablo"><tr><th></th><th>Ekrandaki</th><th>${T ? T[0] + " test" : ""}</th></tr>
      <tr><td>İşlem</td><td>${t.n}</td><td>${T ? T[1].toLocaleString("tr-TR") : ""}</td></tr><tr><td>Kazanma</td><td>%${(t.oran * 100).toFixed(0)}</td><td>${T ? "%" + T[2].toLocaleString("tr-TR") : ""}</td></tr>
      <tr><td>Komisyonsuz</td><td>${art(t.brut)}</td><td>${T ? art(T[3]) : ""}</td></tr><tr><td>Komisyonlu</td><td>${art(t.net)}</td><td>${T ? art(T[4]) : ""}</td></tr></table>
      <p class="kucuk">Başa baş için kazanma %40 olmalı; sistem geçmişte tam oralarda kaldı, komisyonla zarar yazdı. 1 R = stopta kaybedilen tutar. Komisyon: alışta ve satışta binde 1. Uzun test BTC ve ETH toplamıdır. Q-Trend hesabın başladığı muma duyarlıdır, bu yüzden TradingView'da oklar farklı çıkabilir.</p>`;
  }
  // Geçmiş test (24.12.2026): 8 coin, tek yön binde 1 komisyon düşülmüş. [2025 öncesi, 2025 ve sonrası] = [işlem, kazanma %, kazanç/kayıp oranı, işlem başı ort. %]
  const TREND_TEST = { "15m": [[663, 17, 0.78, -0.17], [2673, 19, 0.81, -0.12]], "1h": [[1579, 19, 1.05, 0.06], [1334, 21, 0.95, -0.06]], "4h": [[799, 28, 2.15, 3.24], [310, 28, 1.31, 0.69]], "1d": [[141, 27, 7.51, 48.88], [44, 39, 1.12, 0.7]] };
  function trendIstat(r) {
    const t = TR.istatistik(r.oklar), [a, b] = TREND_TEST[S.tf] || [], sayi = v => v.toLocaleString("tr-TR", { maximumFractionDigits: 2 }), renkli = (v, s) => `<span class="${v >= s ? "art" : "eks"}">${sayi(v)}</span>`;
    const uyari = S.tf === "4h" ? "" : `<p class="as-kural eks"><b>Bu sistem 4 saatlik için.</b> ${a ? (S.tf === "1d" ? "Günlükte 2025 sonrası işlem sayısı az, sonuç güvenilir değil." : "Bu zaman diliminde yakın dönem testi zarar yazdı.") : "Bu zaman diliminde test edilmedi."}</p>`;
    document.getElementById("asIstat").innerHTML = `${uyari}<table class="as-tablo"><tr><th></th><th>Ekrandaki</th><th>${a ? "2025 öncesi" : ""}</th><th>${b ? "2025 sonrası" : ""}</th></tr>
      <tr><td>İşlem</td><td>${t.n}</td><td>${a ? a[0] : ""}</td><td>${b ? b[0] : ""}</td></tr><tr><td>Kazanma</td><td>%${(t.oran * 100).toFixed(0)}</td><td>${a ? "%" + a[1] : ""}</td><td>${b ? "%" + b[1] : ""}</td></tr>
      <tr><td>Kazanç / kayıp</td><td>${t.pf == null ? "–" : renkli(t.pf, 1)}</td><td>${a ? renkli(a[2], 1) : ""}</td><td>${b ? renkli(b[2], 1) : ""}</td></tr><tr><td>İşlem başı</td><td>${yuzde(t.ort)}</td><td>${a ? yuzde(a[3] / 100) : ""}</td><td>${b ? yuzde(b[3] / 100) : ""}</td></tr></table>
      <p class="kucuk">Komisyon düşülmüştür, 8 coinin toplamıdır. Kazanç/kayıp 1'in üstündeyse kârlı. Dört işlemden yaklaşık üçü küçük zararla kapanır; kâr az sayıda büyük trendden gelir (4 saatlikte 2025 sonrası en iyi 10 işlem çıkarılınca zarara dönüyor). Bitcoin'de üst üste 16 kayıp görüldü. 2025 sonrası kâr SAT yönünden geldi, AL yönü hafif zararda. Vadeli işlem fonlama ücreti hesaba katılmadı.</p><p class="as-kural eks"><b>Ek sınav (25.12.2026):</b> hiç görülmemiş 12 coinde 2025 öncesi 1,62, 2025 sonrası 0,83 çıktı, yani son iki yılda zararda. Sonuç coin seçimine çok bağlı.</p>`;
  }
  // Geçmiş test (25.12.2026): 8 coin, 5 dakikalık. [dönem, işlem, kazanma %, vadeli kazanç/kayıp, spot kazanç/kayıp, vadelide işlem başı ort. %]
  const SCALP_TEST = [["2022-24", 4434, 33, 0.94, 0.88], ["2024-25", 3355, 36, 1.14, 1.07], ["2026", 2191, 35, 1.03, 0.95]];
  function scalpIstat(r) {
    const t = SK.istatistik(r.hepsi), sp = SK.istatistik(r.hepsi, 0.001), renkli = v => v == null ? "–" : `<span class="${v >= 1 ? "art" : "eks"}">${v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
    const uyari = S.tf === "5m" ? "" : '<p class="as-kural eks"><b>Bu sistem 5 dakikalık için.</b> Bu zaman diliminde kârı kanıtlanmadı.</p>';
    document.getElementById("asIstat").innerHTML = `${uyari}<table class="as-tablo"><tr><th></th><th>İşlem</th><th>Kazanma</th><th>Vadeli</th><th>Spot</th></tr>
      ${SCALP_TEST.map(x => `<tr><td>${x[0]}</td><td>${x[1].toLocaleString("tr-TR")}</td><td>%${x[2]}</td><td>${renkli(x[3])}</td><td>${renkli(x[4])}</td></tr>`).join("")}
      <tr><td>Listedeki</td><td>${t.n}</td><td>%${(t.oran * 100).toFixed(0)}</td><td>${renkli(t.pf)}</td><td>${renkli(sp.pf)}</td></tr></table>
      <p class="as-kural eks"><b>Kârlılığı kanıtlanmadı.</b> Tek başına işlem sebebi yapma, takip ve deneme için kullan.</p><p class="kucuk">Vadeli ve Spot sütunları komisyon düşülmüş kazanç / kayıp oranıdır; 1'in üstü kârlı. Ayarlar 2024 ortası-2025 verisiyle seçildi, diğer iki dönem sınavdı: 2026 başa baş, 2022-24 zararda. 8 coinin toplamıdır. Komisyon tek yön vadelide on binde 5, spotta binde 1; fonlama ücreti ve kayma dahil değil. İşlemler çoğunlukla bir gün civarı sürer; daha kısa süreli aday iki sınavda da zarar etti.</p>`;
  }
  // ---------- BTC 15 dakika canlı takip ----------
  function takipTemizle() { mum.setMarkers([]); asCizgiler.forEach(p => mum.removePriceLine(p)); asCizgiler = []; }
  function takipDisi() {
    document.body.classList.add("takip-disi");
    takipTemizle(); document.getElementById("lejant").innerHTML = `<span><b>${S.sembol} · ${S.tf}</b></span>`;
    document.getElementById("asDurum").innerHTML = '<h2>Takip burada çalışmıyor</h2><p class="kucuk">Canlı takip yalnız Bitcoin 15 dakikalık içindir.</p><button id="takipDon" class="takip-don">BTC 15 dakikaya dön</button>';
    document.getElementById("takipDon").onclick = () => takipGit();
    document.getElementById("asListe").innerHTML = document.getElementById("asIstat").innerHTML = "";
  }
  function takipGit() { S.sembol = sem.value = "BTCUSDT"; S.mtf = {}; tfKutu.querySelector('[data-tf="15m"]').click(); }
  function takipCiz(hepsi, k, bitis) {
    document.body.classList.remove("takip-disi");
    const m = S.m, kapali = Date.now() / 1000 < bitis ? hepsi.length - 1 : hepsi.length, son = m[m.length - 1].c;
    const h = TK.hesapla(hepsi.slice(0, kapali).map(x => ({ t: (x.t - TZ) * 1000, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v })));
    const zaman = t => new Date(t).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const etiket = y => `<span class="as-etiket takip-etiket ${y > 0 ? "al" : "sat"}">${y > 0 ? "AL" : "SAT"}</span>`;
    const sayi = v => v == null ? "–" : `<span class="${v >= 1 ? "art" : "eks"}">${v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
    const tum = h.flatMap(s => s.hepsi.map(x => ({ ...x, s, yeni: x.t + 9e5 >= TK.BAS, x: x.i - k }))).sort((a, b) => a.t - b.t);
    takipTemizle();
    mum.setMarkers(tum.filter(x => x.x >= 0 && (x.yeni || x.getiri == null)).map(x => ({ time: m[x.x].t, position: x.yon > 0 ? "belowBar" : "aboveBar", shape: x.yon > 0 ? "arrowUp" : "arrowDown", size: 2, color: x.yon > 0 ? RENK.yesil : RENK.kirmizi, text: x.s.kisa + (x.yon > 0 ? " AL" : " SAT") })));
    document.getElementById("lejant").innerHTML = "<span><b>BTCUSDT · 15m · CANLI TAKİP</b></span><span>4 sistem, kâğıt üstü, emir göndermez</span>";
    document.getElementById("asDurum").innerHTML = "<h2>Şu an açık olanlar</h2>" + h.map(s => { const a = s.acik; return `<div class="takip-satir"><b>${s.ad}</b>${a ? `${etiket(a.yon)}<span class="takip-sag">${yuzde(a.yon * (son - a.giris) / a.giris - 0.001)}</span><span class="kucuk">${zaman(a.t + 9e5)} giriş ${bicim(a.giris)} · stop ${bicim(a.stop)}${a.hedef != null ? " · hedef " + bicim(a.hedef) : ""} · en geç ${zaman(a.bitis)}</span>` : '<span class="kucuk">sinyal bekliyor</span>'}</div>`; }).join("");
    const yeniler = tum.filter(x => x.yeni);
    document.getElementById("asListe").innerHTML = yeniler.slice(-14).reverse().map(x => `<li ${x.x >= 0 ? `data-as="${x.x}"` : 'style="cursor:default" title="Grafikte yüklü mumlardan daha eski"'}><span class="guc" style="background:${x.yon > 0 ? RENK.yesil : RENK.kirmizi}">${x.yon > 0 ? "▲" : "▼"}</span><span>${x.s.ad} ${x.yon > 0 ? "AL" : "SAT"} · ${bicim(x.giris)}<span class="not">${x.getiri == null ? "sürüyor" : `${x.neden} (${yuzde(x.getiri - 0.001)})`}</span></span><span class="zaman">${zaman(x.t + 9e5)}</span></li>`).join("") || '<li style="cursor:default">Takip başladığından beri sinyal yok.</li>';
    document.getElementById("asIstat").innerHTML = `<table class="as-tablo"><tr><th>Canlı takip</th><th>Biten</th><th>Kazanan</th><th>K/K</th><th>Net</th></tr>${h.map(s => `<tr><td>${s.ad.split(" (")[0]}</td><td>${s.n}/${TK.HEDEF_ISLEM}</td><td>${s.kazanan}</td><td>${sayi(s.pf)}</td><td>${s.n ? yuzde(s.net) : "–"}</td></tr>`).join("")}</table>
      <p class="as-kural eks"><b>Hiçbiri kanıtlanmadı.</b> Dördü de geçmiş sınavını geçemedi; bu ekran canlıda ne yapacaklarını görmek için.</p>
      <table class="as-tablo"><tr><th>Geçmiş K/K</th><th>2018-22</th><th>2023-25</th><th>2026</th></tr>${h.map(s => `<tr><td>${s.ad.split(" (")[0]}</td>${s.sinav.map(v => `<td>${sayi(v)}</td>`).join("")}</tr>`).join("")}</table>
      <p class="kucuk">K/K: kazanç / kayıp oranı, 1'in üstü kârlı. Net: işlem yüzdelerinin toplamı. Hepsinde vadeli komisyon (gidiş dönüş binde 1) düşülmüştür, fonlama ücreti dahil değildir. Ayarlar 2023-25 verisiyle seçildi. Takip 25.12.2026 01:25'te başladı; sayfa kapalıyken geçen süre açılışta geçmiş veriden tamamlanır. Bir sistem 50 işleme ulaşmadan sonuç çıkarma.</p>`;
    const sn = yeniler[yeniler.length - 1]; asUyar({ hepsi: sn ? [{ t: sn.t, yon: sn.yon, gecerli: true }] : [] });
  }
  // yeni kapanan mumda onaylı sinyal gelirse uyar
  function asUyar(r) {
    const s = (r.hepsi || r.oklar).filter(x => x.gecerli).pop(), yer = S.mod + S.sembol + S.tf, anahtar = s ? s.t : 0;
    const yeni = S.asYer === yer && anahtar > (S.asSon || 0); S.asYer = yer; S.asSon = anahtar;
    if (!yeni) return;
    const e = document.getElementById("asDurum"); e.classList.remove("as-yeni"); void e.offsetWidth; e.classList.add("as-yeni");
    if (document.getElementById("asSes").checked) bip(s.yon);
  }
  let sesC = null;
  function bip(yon) {
    try {
      sesC = sesC || new AudioContext(); sesC.resume();
      (yon > 0 ? [660, 880] : [660, 440]).forEach((f, k) => { const o = sesC.createOscillator(), g = sesC.createGain(), t = sesC.currentTime + k * 0.22; o.frequency.value = f; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(sesC.destination); o.start(t); o.stop(t + 0.21); });
    } catch { }
  }
  document.getElementById("asSes").addEventListener("change", e => { if (e.target.checked) bip(1); });
  document.getElementById("asListe").addEventListener("click", e => { const li = e.target.closest("li[data-as]"); if (li) chart.timeScale().setVisibleLogicalRange({ from: +li.dataset.as - 45, to: +li.dataset.as + 35 }); });
  function modAyarla(mod) {
    S.mod = mod; yaz("mod", mod); const as = mod !== "nft";
    document.body.classList.toggle("alsat", as); document.body.classList.toggle("trend", mod === "trend"); document.body.classList.toggle("scalp", mod === "scalp"); document.body.classList.toggle("takip", mod === "takip");
    qS.applyOptions({ visible: as && mod !== "takip" }); kvoS.applyOptions({ visible: mod === "alsat" || mod === "scalp" }); emaS.applyOptions({ visible: mod === "trend" });
    document.querySelectorAll("#modlar button").forEach(b => b.classList.toggle("aktif", b.dataset.mod === mod));
    if (!as) { asCizgiler.forEach(p => mum.removePriceLine(p)); asCizgiler = []; } else S.secili = null;
    if (S.g) hesapla(false);
  }
  document.getElementById("modlar").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.dataset.mod === S.mod) return;
    const onceki = S.mod; modAyarla(b.dataset.mod);
    // trend 4 saatlikte, scalp 5 dakikalıkta çalışır: girince oraya geç, çıkınca önceki zaman dilimine dön
    const OZEL = { trend: "4h", scalp: "5m", takip: "15m" }, eskiSembol = S.sembol;
    if (S.mod === "takip") { S.onceSembol = S.sembol; S.sembol = "BTCUSDT"; } else if (onceki === "takip" && S.onceSembol && S.sembol === "BTCUSDT") S.sembol = S.onceSembol;
    sem.value = S.sembol; if (S.sembol !== eskiSembol) S.mtf = {};
    if (OZEL[S.mod] && !OZEL[onceki]) S.onceTf = S.tf;
    const git = OZEL[S.mod] || (OZEL[onceki] ? S.onceTf : null);
    if (git && git !== S.tf) tfKutu.querySelector(`[data-tf="${git}"]`).click(); else if (S.sembol !== eskiSembol) yukle();
  });

  function lejant() {
    const m = S.m, g = S.g, i = m.length - 1, f = v => v == null ? "–" : bicim(v);
    document.getElementById("lejant").innerHTML =
      `<span><b>${S.sembol} · ${S.tf}</b></span>` +
      `<span><i style="background:${g.ssl60.yon[i] >= 0 ? RENK.cam : RENK.pembe}"></i>SSL60 ${f(g.ssl60.orta[i])}</span>` +
      `<span><i style="background:transparent;border:2px solid ${g.ssl120.yon[i] >= 0 ? RENK.cam : RENK.pembe}"></i>SSL120 ${f(g.ssl120.orta[i])}</span>` +
      `<span><i style="background:#4b5563"></i>Bulut ${f(g.bulut.alt[i])}–${f(g.bulut.ust[i])}</span>` +
      `<span><i style="background:${RENK.mavi}"></i>AlphaTrend ${f(g.alpha.at[i])}</span>` +
      `<span>RSI <b>${g.rsi[i] == null ? "–" : g.rsi[i].toFixed(1)}</b></span>`;
  }
  function bicim(v) { const a = Math.abs(v); return v.toLocaleString("tr-TR", { maximumFractionDigits: a >= 1000 ? 1 : a >= 1 ? 3 : 6 }); }

  function fiyatKart() {
    const m = S.m; if (!m.length) return;
    const x = m[m.length - 1], ilk = S.gun24 ?? m[Math.max(0, m.length - 1 - barSayisi24())].o, d = (x.c - ilk) / ilk * 100;
    document.getElementById("fiyatKart").innerHTML =
      `<div class="kucuk">${S.sembol} · son fiyat</div><div><span class="fiyat">${bicim(x.c)}</span><span class="degisim ${d >= 0 ? "art" : "eks"}">${d >= 0 ? "+" : ""}${d.toFixed(2)}% (24s)</span></div>`;
    document.title = `${bicim(x.c)} · ${S.sembol} · NFT Panel`;
  }
  function barSayisi24() { return Math.round(86400 / ({ "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 }[S.tf])); }

  async function mtfYenile() {
    const sembol = S.sembol;
    await Promise.all(MTF.map(async tf => {
      try { const m = await mumlar(sembol, tf, 600); if (sembol !== S.sembol) return; S.mtf[tf] = yonler(m, G.hepsi(m)); if (tf === "15m") S.m15 = m; } catch { }
    }));
    mtfTablo(); uyarilar();
  }
  setInterval(mtfYenile, 60000);

  function mtfTablo() {
    const satir = tf => {
      const r = tf === S.tf && S.g ? yonler(S.m, S.g) : S.mtf[tf];
      if (!r) return `<tr><td>${tf}</td><td colspan="6" class="notr">yükleniyor…</td></tr>`;
      const rsi = r.rsi == null ? "–" : `<span class="${r.rsi >= 70 ? "eks" : r.rsi <= 30 ? "art" : "notr"}">${r.rsi.toFixed(0)}</span>`;
      return `<tr class="${tf === S.tf ? "secili" : ""}"><td>${tf}</td><td>${yonIsaret(r.ssl60)}</td><td>${yonIsaret(r.ssl120)}</td><td>${yonIsaret(r.bulut)}</td><td>${yonIsaret(r.alpha)}</td><td>${rsi}</td><td class="genel">${yonIsaret(r.genel)}</td></tr>`;
    };
    document.getElementById("mtf").innerHTML = `<tr><th></th><th>SSL60</th><th>SSL120</th><th>Bulut</th><th>Alpha</th><th>RSI</th><th>Genel</th></tr>` + MTF.map(satir).join("");
  }

  function uyarilar() {
    const m = S.m, g = S.g; if (!g) return;
    const i = m.length - 1, x = m[i], u = [];
    const ekle = (sinif, baslik, acik) => u.push(`<li class="${sinif}"><b>${baslik}</b>${acik}</li>`);
    const sk = D.sikisma(m, g, i);
    if (sk && sk.var) ekle("dur", "İndikatörler üst üste: işlem alınmaz", "Market yön tayin etmiyor; bir yöne sert hareket gelebilir.");
    const bu = g.bulut.ust[i], ba = g.bulut.alt[i];
    if (bu != null && x.c <= bu && x.c >= ba) ekle("dikkat", "Fiyat bulutun içinde", "Bulut destek/direnç; kırılım ve retest beklenir.");
    const ust = UST_TF[S.tf], uy = S.mtf[ust];
    if (["1m", "5m", "15m"].includes(S.tf)) {
      if (!uy) ekle("dikkat", `Üst zaman dilimi (${ust}) yükleniyor`, "");
      else if (uy.genel === 0) ekle("dur", `${ust} yönü (bias) net değil`, "15 dakika ve altı giriş içindir; önce üst zaman diliminde yön netleşmeli.");
      else ekle("iyi", `${ust} yönü: ${uy.genel > 0 ? "yukarı" : "aşağı"}`, `Bu zaman diliminde ${uy.genel > 0 ? "long" : "short"} yönlü kurulumlar akışla uyumlu.`);
    }
    const y = yonler(m, g);
    if (y.ssl60 > 0 && x.c < g.ssl60.alt[i]) ekle("dikkat", "SSL60 altında kapanış (yükseliş trendinde)", "Trende aykırı kapanış; ardından trend sürerse manipülasyon habercisi olabilir.");
    if (y.ssl60 < 0 && x.c > g.ssl60.ust[i]) ekle("dikkat", "SSL60 üstünde kapanış (düşüş trendinde)", "Trende aykırı kapanış; ardından trend sürerse manipülasyon habercisi olabilir.");
    const r = g.rsi[i];
    if (r != null && r >= 70) ekle("dikkat", `RSI aşırı alımda (${r.toFixed(0)})`, "Spot stratejisi: önce RSI aşırılığı, sonra SSL 60/120 kesişimi beklenir.");
    if (r != null && r <= 30) ekle("dikkat", `RSI aşırı satımda (${r.toFixed(0)})`, "Spot stratejisi: önce RSI aşırılığı, sonra SSL 60/120 kesişimi beklenir.");
    // iç içe / sive bölge: SSL'ler üst üste ya da AlphaTrend sürekli renk değiştiriyor
    const atrS = g.atr[i] || 0, fark = Math.abs(g.ssl60.orta[i] - g.ssl120.orta[i]);
    let degisim = 0; for (let j = i - 19; j <= i; j++) if (j > 0 && g.alpha.kes[j]) degisim++;
    if (atrS && fark < atrS * 0.5) ekle("dur", "SSL 60 ve 120 üst üste (gri bölge)", "Flow yok; kesişim netleşip SSL'ler ayrışana kadar bekle.");
    if (degisim >= 3) ekle("dur", "AlphaTrend sık renk değiştiriyor (sive bölge)", `Son 20 mumda ${degisim} kesişim: trend yok, manipülasyon alanı.`);
    const k = sslKurulum(m, g); if (k) ekle(k.sinif, k.baslik, k.acik);
    const sp = spotSinyal(m, g); if (sp) ekle(sp.sinif, sp.baslik, sp.acik);
    const bb = biasBulut(x.c); if (bb) ekle("", bb.baslik, bb.acik);
    for (let j = i; j > i - 6 && j > 0; j--) {
      if (g.alpha.kes[j]) { ekle("", `AlphaTrend ${g.alpha.kes[j] > 0 ? "al" : "sat"} kesişimi (${i - j} mum önce)`, "SSL + AlphaTrend retesti giriş bölgesini belirler; tek başına sinyal değil, ek onaydır."); break; }
    }
    const kiran = S.desen.find(d => d.fib && d.kiran === i);
    if (kiran) ekle("dikkat", "Son mum bir mother bar'ı kırdı", "Kıran mumda işleme girilmez; en erken bir sonraki mum beklenir.");
    const yakin = S.desen.filter(d => d.bit == null && d.i < i - 2 && x.l <= d.kutu.ust && x.h >= d.kutu.alt && d.guc <= 2);
    for (const d of yakin.slice(-2)) ekle("iyi", `Fiyat aktif bir bölgede: ${d.tur}`, `${d.yon > 0 ? "Talep (demand)" : d.yon < 0 ? "Arz (supply)" : "Nötr"} bölgesi; ek onayla tepki aranır.`);
    if (!u.length) ekle("", "Özel bir uyarı yok", "Kontrol listesini yine de geç.");
    document.getElementById("uyarilar").innerHTML = u.join("");
    document.getElementById("uyariTf").textContent = S.tf;
  }

  // ---------- derslerdeki ana kurulum: SSL 60/120 kesişimi + SSL 120 ilk testi ----------
  // long: SSL60 SSL120'yi yukarı keser, fiyat SSL120'ye ilk kez döner, iki SSL de yukarı eğimli,
  // SSL120 yatay değil, kesişim öncesi dip kırılmadı (yeni low yok). Stop: dip; TP: bulut. Short aynası.
  function sonKesisim(g, i, geri = 120) {
    const a = g.ssl60.orta, b = g.ssl120.orta;
    for (let j = i; j > i - geri && j > 1; j--) {
      if ([a[j - 1], b[j - 1], a[j], b[j]].some(v => v == null)) return null;
      if ((a[j - 1] - b[j - 1]) * (a[j] - b[j]) < 0) return { j, yon: a[j] > b[j] ? 1 : -1 };
    }
    return null;
  }
  function sslKurulum(m, g) {
    const i = m.length - 1, ks = sonKesisim(g, i); if (!ks) return null;
    const { j: kI, yon } = ks, o60 = g.ssl60.orta, o120 = g.ssl120.orta, atrS = g.atr[i] || 0;
    const e60 = Math.sign(o60[i] - o60[i - 5]), e120 = Math.sign(o120[i] - o120[i - 5]);
    const yatay = Math.abs(o120[i] - o120[i - 10]) < atrS * 0.3;
    const once = m.slice(Math.max(0, kI - 30), kI + 1), sonra = m.slice(kI + 1, i + 1);
    const dip = Math.min(...once.map(x => x.l)), tepe = Math.max(...once.map(x => x.h));
    const yeniUc = yon === 1 ? sonra.some(x => x.l < dip) : sonra.some(x => x.h > tepe);
    let temas = -1;
    for (let j = kI + 1; j <= i; j++) {
      const u = Math.max(g.ssl120.ust[j], g.ssl120.alt[j]), a = Math.min(g.ssl120.ust[j], g.ssl120.alt[j]);
      if (yon === 1 ? m[j].l <= u : m[j].h >= a) { temas = j; break; }
    }
    const ad = yon === 1 ? "long" : "short", yonAd = yon === 1 ? "yukarı" : "aşağı";
    const eksik = [];
    if (e60 !== yon || e120 !== yon) eksik.push("iki SSL aynı yönde eğimli değil");
    if (yatay) eksik.push("SSL 120 yatay (kırılmaya yatkın)");
    if (yeniUc) eksik.push(yon === 1 ? "kesişimden sonra yeni low yapıldı" : "kesişimden sonra yeni high yapıldı");
    const bu = g.bulut.ust[i], ba = g.bulut.alt[i], hedef = bu == null ? "" : ` TP: bulut (${bicim(yon === 1 ? ba : bu)}).`;
    const stop = ` Stop: ${yon === 1 ? "dip " + bicim(dip) : "tepe " + bicim(tepe)}.`;
    if (temas === -1) return { sinif: "", baslik: `SSL kesişimi ${yonAd} (${i - kI} mum önce)`, acik: `SSL 120 testi bekleniyor (${ad} adayı).${eksik.length ? " Şimdilik eksik: " + eksik.join(", ") + "." : ""}` };
    if (i - temas <= 2) {
      if (!eksik.length) return { sinif: "iyi", baslik: `Kurulum adayı: SSL 120 ilk testi (${ad})`, acik: `Kesişim ${i - kI} mum önce. Hızlı tepki gelirse giriş bölgesi.${stop}${hedef} Kontrol listesini geç.` };
      return { sinif: "dikkat", baslik: `SSL 120 testi var ama şartlar eksik (${ad})`, acik: eksik.join(", ") + ". Derslere göre bu testten işlem alınmaz." };
    }
    return { sinif: "", baslik: `SSL kesişimi ${yonAd}, SSL 120 testi ${i - temas} mum önce yapıldı`, acik: eksik.length ? eksik.join(", ") + "." : "Yeni test için akış takip edilir." };
  }

  // spot stratejisi: kesişimden hemen önce RSI 30 altı (mal toplama) / 70 üstü (mal boşaltma) + SSL 60/120 kesişimi -> hedef bulut
  function spotSinyal(m, g) {
    const i = m.length - 1, ks = sonKesisim(g, i, 8); if (!ks) return null;
    const pencere = g.rsi.slice(Math.max(0, ks.j - 15), ks.j + 1).filter(v => v != null);
    const asiri = ks.yon === 1 ? Math.min(...pencere) <= 30 : Math.max(...pencere) >= 70;
    if (!asiri) return null;
    const htf = ["4h", "1d", "1w"].includes(S.tf);
    return { sinif: htf ? "iyi" : "", baslik: `Spot sinyali: RSI ${ks.yon === 1 ? "30 altı" : "70 üstü"} + SSL kesişimi ${ks.yon === 1 ? "yukarı" : "aşağı"}`,
      acik: `Hedef bulut; giriş için kesişim sonrası SSL 120 retesti daha iyi fiyat verir.${htf ? "" : " Not: hoca bu stratejiyi günlük/HTF'de kullanıyor, LTF'de RSI'ya bakmıyor."}` };
  }

  // Bias bulut: 15 dakikalık EMA 96 (24 saat), high ve close'tan; üstünde long, altında short bias
  function biasBulut(fiyat) {
    const m = S.m15; if (!m || m.length < 120) return null;
    const eh = G.ema(m.map(x => x.h), 96), ec = G.ema(m.map(x => x.c), 96), n = m.length - 1;
    const ust = Math.max(eh[n], ec[n]), alt = Math.min(eh[n], ec[n]);
    const durum = fiyat > ust ? "üstünde: long bias" : fiyat < alt ? "altında: short bias" : "içinde: kararsız";
    return { baslik: `15dk bias bulutu: fiyat ${durum}`, acik: `Bulut ${bicim(alt)}–${bicim(ust)}. Bulutun tersine alınan işlem reversal sayılır; ilk hedef bulut.` };
  }

  function desenListe() {
    const m = S.m, liste = S.desen.filter(d => d.i >= m.length - 300).sort((a, b) => b.i - a.i).slice(0, 14);
    const sec = seciliDesen(); if (sec && !liste.includes(sec)) liste.push(sec); // seçili satır yeni formasyon gelince listeden düşmesin
    const zaman = t => { const d = new Date((t - TZ) * 1000); return d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
    const renk = d => d.yon > 0 ? RENK.yesil : d.yon < 0 ? RENK.kirmizi : "#e5e7eb";
    document.getElementById("desenler").innerHTML = liste.length ? liste.map((d, n) =>
      `<li data-i="${d.i}" data-n="${n}" class="${ayniDesen(d, S.secili) ? "secili" : ""}"><span class="guc" style="background:${renk(d)}">${d.guc ?? ""}</span><span>${d.tur}${d.bit != null ? ' <span class="notr">(kırıldı)</span>' : ""}<span class="not">${d.not || ""}</span></span><span class="zaman">${zaman(m[d.i].t)}</span></li>`).join("")
      : '<li style="cursor:default">Son 300 mumda formasyon yok.</li>';
    S.liste = liste;
    // liste birkaç saniyede bir yenilenir; açık açıklama aynı formasyonda kalsın
    if (ipucuD) {
      const n = liste.findIndex(d => m[d.i].t === ipucuT && m[d.kutu.bas].t === ipucuBas && d.tur.split(",")[0] === ipucuD.tur.split(",")[0] && d.yon === ipucuD.yon);
      const li = n >= 0 && document.querySelector(`#desenler li[data-n="${n}"]`);
      if (li) ipucuAc(li); else ipucuKapat();
    }
  }
  // formasyonun üzerine gelince açıklama
  const ipucu = document.createElement("div"); ipucu.className = "ipucu"; ipucu.hidden = true; document.body.appendChild(ipucu); ipucu.addEventListener("click", ipucuKapat);
  let ipucuD = null, ipucuT = 0, ipucuBas = 0;
  function ipucuKapat() { ipucuD = null; ipucu.hidden = true; }
  function ipucuAc(li) {
    const d = S.liste && S.liste[+li.dataset.n]; if (!d) return ipucuKapat();
    const h = A.html(d, bicim); if (!h) return ipucuKapat();
    ipucuD = d; ipucuT = S.m[d.i].t; ipucuBas = S.m[d.kutu.bas].t; ipucu.innerHTML = h; ipucu.hidden = false;
    const r = li.getBoundingClientRect(), w = ipucu.offsetWidth, y = ipucu.offsetHeight;
    const yanda = r.left - w - 10 >= 8;
    ipucu.style.left = (yanda ? r.left - w - 10 : 8) + "px";
    const ust = yanda ? r.top - 20 : r.bottom + 6 + y <= innerHeight ? r.bottom + 6 : r.top - y - 6;
    ipucu.style.top = Math.max(8, Math.min(ust, innerHeight - y - 8)) + "px";
  }
  const telefon = matchMedia("(max-width: 900px)"); // telefonda açıklama dokununca alttan açılır, "Kapat" ile kapanır
  document.getElementById("desenler").addEventListener("mouseover", e => { if (telefon.matches) return; const li = e.target.closest("li[data-n]"); if (li) ipucuAc(li); });
  document.getElementById("desenler").addEventListener("mouseleave", () => { if (!telefon.matches) ipucuKapat(); });
  // kayınca (uyarılar uzayıp kısalınca da olur) farenin altında hangi satır kaldıysa onu göster
  let fareX = -1, fareY = -1;
  document.addEventListener("mousemove", e => { fareX = e.clientX; fareY = e.clientY; });
  document.addEventListener("scroll", () => {
    if (telefon.matches) return;
    const e = document.elementFromPoint(fareX, fareY), li = e && e.closest("#desenler li[data-n]");
    if (li) ipucuAc(li); else ipucuKapat();
  }, true);
  document.getElementById("desenler").addEventListener("click", e => {
    const li = e.target.closest("li[data-i]"); if (!li) return;
    const d = S.liste[+li.dataset.n]; if (!d) return;
    if (ayniDesen(d, S.secili)) S.secili = null; // ikinci tıklama vurguyu kaldırır
    else {
      S.secili = { t: S.m[d.i].t, bas: S.m[d.kutu.bas].t, yon: d.yon, tur: d.tur.split(",")[0] };
      chart.priceScale("right").applyOptions({ autoScale: true });
      chart.timeScale().setVisibleLogicalRange({ from: Math.min(d.kutu.bas, d.i) - 25, to: d.i + 28 });
    }
    desenListe();
    if (telefon.matches) { if (S.secili) ipucuAc(li); else ipucuKapat(); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && S.secili) { S.secili = null; desenListe(); } });

  // ---------- kontrol listesi ----------
  const KONTROL = [
    ["Üst zaman diliminde yön (bias) net", "15m ve altı sadece giriş içindir; önce HTF."],
    ["İşlem akış (flow) yönünde", "Bearish/bullish akışla birlikte hareket edilir."],
    ["İndikatörler üst üste değil", "Üst üste geldiği bölgede işlem alınmaz."],
    ["SSL + AlphaTrend retesti var", "Giriş bölgesini bu retestler belirler."],
    ["İki SSL aynı yönde eğimli, SSL 120 yatay değil", "Yatay SSL 120 testi kırılmaya yatkın."],
    ["Short için yeni high, long için yeni low yapılmadı", "Yeni high yapılan yerden SSL 120 short'u alınmaz."],
    ["Formasyon güç sıralamasında 1. ya da 2. grupta", "3. grup için ek onay ara."],
    ["Tepede kırmızı / dipte yeşil mum uyumu", "Ters renkte daha fazla onay gerekir."],
    ["MB'ı kıran mum değil, sonraki mum bekleniyor", "En erken bir sonraki mumda girilir."],
    ["Hacim onayı var", "Hacimsiz parite ve saatlerde formasyonlar zayıf çalışır."],
    ["Stop belli", "Formasyon / MB / marubozu ötesi; kapanışla stop daha sağlıklı."],
    ["TP belli", "Bulut, ilk karşı arz-talep bölgesi ya da likidite hedefi."],
    ["Pozisyon açılınca TP/SL buluta göre taşınacak", ""],
  ];
  function kontrolCiz() {
    const s = okuJson("kontrol", {});
    document.getElementById("kontrol").innerHTML = KONTROL.map(([b, a], k) =>
      `<li><label><input type="checkbox" data-k="${k}" ${s[k] ? "checked" : ""}><span>${b}${a ? `<span class="acik">${a}</span>` : ""}</span></label></li>`).join("");
  }
  document.getElementById("kontrol").addEventListener("change", e => {
    const s = okuJson("kontrol", {}); s[e.target.dataset.k] = e.target.checked; yaz("kontrol", JSON.stringify(s));
  });
  document.getElementById("sifirla").addEventListener("click", () => { yaz("kontrol", "{}"); kontrolCiz(); });
  kontrolCiz();

  // ---------- kontroller ----------
  const tfKutu = document.getElementById("tfler");
  tfKutu.innerHTML = TFLER.map(t => `<button data-tf="${t}" class="${t === S.tf ? "aktif" : ""}">${t}</button>`).join("");
  tfKutu.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    S.tf = b.dataset.tf; yaz("tf", S.tf);
    tfKutu.querySelectorAll("button").forEach(x => x.classList.toggle("aktif", x === b));
    yukle();
  });
  const sem = document.getElementById("sembol"); sem.value = S.sembol;
  sem.addEventListener("change", () => { S.sembol = sem.value.trim().toUpperCase() || "BTCUSDT"; sem.value = S.sembol; yaz("sembol", S.sembol); S.mtf = {}; yukle(); });
  document.querySelectorAll("#katmanSecim input").forEach(inp => {
    inp.checked = !!S.katman[inp.dataset.k];
    inp.addEventListener("change", () => { S.katman[inp.dataset.k] = inp.checked; yaz("katman", JSON.stringify(S.katman)); if (S.g) hesapla(false); });
  });

  modAyarla(S.mod);
  yukle();
})();
