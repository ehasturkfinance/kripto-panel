// Telefon görünümü: üst çubuk + menü + sekmeler. Bilgisayarda hiçbir şeyi değiştirmez (900 pikselin altı).
(function () {
  const $ = q => document.querySelector(q), g = document.body, dar = matchMedia("(max-width: 900px)");
  const tf = $("#tfler"), katman = $("#katmanSecim"), kont = $(".kontroller"), alan = $(".grafik-alani"), sem = $("#sembol"), bag = $("#baglanti");
  // zaman dilimleri grafiğin üstüne, katman seçimi menüye taşınır; geniş ekranda geri döner
  function yerlestir() {
    if (dar.matches) { $("#mZaman").append(tf); $("#mKatman").append(katman); }
    else { kont.insertBefore(tf, bag); alan.append(katman); menu(false); g.classList.remove("grafik-buyuk"); }
  }
  function menu(ac) { g.classList.toggle("menu-acik", ac); $("#mMenu").setAttribute("aria-expanded", ac); }
  $("#mMenu").addEventListener("click", () => menu(!g.classList.contains("menu-acik")));
  $("#mPerde").addEventListener("click", () => menu(false));
  addEventListener("keydown", e => { if (e.key === "Escape") menu(false); });
  $("#modlar").addEventListener("click", e => { if (e.target.closest("button")) { sekme(1); menu(false); } });
  // hazır coinler
  $("#mCoin").innerHTML = ["BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "AVAX"].map(c => `<button data-c="${c}USDT">${c}</button>`).join("");
  $("#mCoin").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (sem.value !== b.dataset.c) { sem.value = b.dataset.c; sem.dispatchEvent(new Event("change")); } menu(false); });
  sem.addEventListener("change", () => { if (dar.matches) { sem.blur(); menu(false); } esitle(); });
  // sekmeler
  function sekme(n) { const ip = $(".ipucu"); if (ip && !ip.hidden) ip.click(); g.dataset.sekme = n; document.querySelectorAll("#mSekme button").forEach(b => { b.classList.toggle("aktif", +b.dataset.n === n); b.setAttribute("aria-selected", +b.dataset.n === n); }); $("aside").scrollTop = 0; }
  $("#mSekme").addEventListener("click", e => { const b = e.target.closest("button"); if (b) sekme(+b.dataset.n); });
  $("#mBuyut").addEventListener("click", () => { const b = g.classList.toggle("grafik-buyuk"); $("#mBuyut").textContent = b ? "Küçült" : "Büyüt"; });
  // üst çubuktaki ad ve fiyat, asıl panelden okunur
  function esitle() {
    const b = $("#modlar .aktif"), ad = b ? b.querySelector("span").textContent : "", f = $("#fiyatKart .fiyat"), d = $("#fiyatKart .degisim");
    if ($("#mAd").textContent !== ad) $("#mAd").textContent = ad;
    $("#mSembol").textContent = sem.value.replace(/USDT$/, ""); $("#mFiyat").innerHTML = f ? (f.firstChild.nodeType === 3 ? f.firstChild.textContent : f.textContent) : "–";
    const y = $("#mDegisim"); y.textContent = d ? d.textContent.replace(/\s*\(.*\)/, "") : ""; y.className = d ? d.className.replace("degisim", "") : "";
    $("#mSekme [data-n='2']").textContent = b && b.dataset.mod === "nft" ? "Formasyonlar" : "Sinyaller";
    document.querySelectorAll("#mCoin button").forEach(x => x.classList.toggle("aktif", x.dataset.c === sem.value));
    $("#mMenu").classList.toggle("canli", bag.classList.contains("canli"));
  }
  const goz = new MutationObserver(esitle);
  goz.observe($("#fiyatKart"), { childList: true, subtree: true, characterData: true }); goz.observe($("#modlar"), { attributes: true, subtree: true }); goz.observe(bag, { attributes: true });
  dar.addEventListener("change", yerlestir); yerlestir(); sekme(1); esitle();
})();
