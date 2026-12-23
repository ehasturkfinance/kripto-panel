// "Son formasyonlar" satırlarının üzerine gelince açılan sade açıklamalar
(function () {
  const sec = (yon, yukari, asagi) => yon > 0 ? yukari : asagi;
  // [ad eşleşmesi, ne demek, ne anlatıyor, nasıl kullanılır]
  const SOZLUK = [
    [/^Reversal MB/, y => [
      `MB, "mother bar" yani anne mum demek. Büyük bir mum, kendinden sonraki küçük mumu fitilleriyle birlikte tamamen içine almış. "Reversal" ise dönüş demek: bu yapı bir ${sec(y, "dipte", "tepede")} oluşmuş.`,
      `Fiyat bu aralıkta sıkışmış, karar bekliyor. ${sec(y, "Düşüşün bitip yukarı dönme", "Yükselişin bitip aşağı dönme")} ihtimaline işaret eder.`,
      `Kutunun ${sec(y, "üstünde", "altında")} mum kapanışı dönüşü onaylar. Kıran mumda girilmez, en erken bir sonraki mum beklenir. Ters tarafta kapanış gelirse dönüş fikri biter.`]],
    [/^Devam MB/, y => [
      `MB, "mother bar" yani anne mum demek. Büyük bir mum, kendinden sonraki küçük mumu fitilleriyle birlikte tamamen içine almış. "Devam" ise dönüş değil, gidişin sürmesi demek.`,
      `Fiyat yolda kısa bir mola vermiş. Beklenen yön: ${sec(y, "yukarı", "aşağı")}. Kutu, ${sec(y, "alıcıların savunduğu destek", "satıcıların savunduğu direnç")} bölgesi gibi okunur.`,
      `Kutunun ${sec(y, "altında", "üstünde")} kapanış gelmedikçe bu yön geçerli sayılır. Kıran mumda girilmez, bir sonraki mum beklenir.`]],
    [/^Marubozu/, y => [
      `Marubozu, ${sec(y, "alt", "üst")} tarafında neredeyse hiç fitil olmayan güçlü bir ${sec(y, "yeşil", "kırmızı")} mumdur. ${sec(y, '"Demand" talep, yani alıcı', '"Supply" arz, yani satıcı')} bölgesi demek.`,
      `${sec(y, "Alıcılar", "Satıcılar")} mumun başından itibaren baskın gelmiş. Kutu, ardından gelen ilk ters renkli mumdur ve fiyat onun ${sec(y, "üstünde", "altında")} kapatınca bölge onaylanmıştır.`,
      `Fiyat kutuya geri dönünce ${sec(y, "yukarı", "aşağı")} tepki aranır. Marubozunun ${sec(y, "dibi", "tepesi")} geçilirse fikir iptal olur.`]],
    [/^IC /, y => [
      `IC, "indecision candle" yani kararsızlık mumu demek. İki büyük ${sec(y, "yeşil", "kırmızı")} mumun arasında kalmış küçük, ters renkli mumdur.`,
      `Piyasa kısa süre duraksamış, sonra aynı yönde devam etmiş. Kutu bir ${sec(y, "talep (alıcı)", "arz (satıcı)")} bölgesi sayılır.`,
      "Derslerde girişten çok kâr alma ve stop yeri belirlemek için kullanılıyor."]],
    [/^At nalı/, y => [
      `Renkleri sırayla değişen dört mum: ${sec(y, "kırmızı, yeşil, kırmızı, yeşil. Dipte", "yeşil, kırmızı, yeşil, kırmızı. Tepede")} oluşur ve at nalına benzer.`,
      `${sec(y, "Dipte mal toplandığını, yukarı", "Tepede mal dağıtıldığını, aşağı")} dönüş olabileceğini anlatır.`,
      `Fiyat kutuya dönünce ${sec(y, "yukarı", "aşağı")} tepki aranır. Hacim onayı yoksa zayıf sayılır.`]],
    [/^3 (beyaz|siyah)/, y => [
      `Arka arkaya üç ${sec(y, "yeşil", "kırmızı")} mum. FVG, "fair value gap" demek: hızlı hareket yüzünden 1. ve 3. mumun fitilleri arasında kalan boşluk.`,
      `${sec(y, "Alıcılar", "Satıcılar")} çok güçlü, trend sert. Buna ters işlem almakta acele edilmez.`,
      `Fiyat boşluğa geri dönerse ${sec(y, "yukarı", "aşağı")} tepki aranır. Stop, ilk mumun ötesidir.`]],
    [/^FVG/, y => [
      `FVG, "fair value gap" demek. Fiyat o kadar hızlı ${sec(y, "yükselmiş", "düşmüş")} ki 1. ve 3. mumun fitilleri arasında boşluk kalmış.`,
      `Hareketin aceleyle yapıldığını gösterir. Fiyat bazen bu boşluğu doldurmak için geri gelir.`,
      `Boşluğa dönüşte ${sec(y, "yukarı", "aşağı")} tepki aranır. Tek başına zayıftır, ek onay ister.`]],
    [/^SSL60 doji/, () => [
      "Doji, açılışı ile kapanışı neredeyse aynı olan, artı işaretine benzeyen mumdur. Burada SSL 60 bandının üzerinde oluşmuş.",
      "Alıcı ile satıcı eşit, piyasa kararsız. Kendi başına yön söylemez.",
      "Dojinin üstünde ilk kapanış yukarı, altında ilk kapanış aşağı yön verir. Stop, dojinin karşı ucudur."]],
    [/^Likiditesi alınmış engulf/, y => [
      `Engulf, yutan mum demek. İkinci mum önce ilk mumun ${sec(y, "dibinin altına", "tepesinin üstüne")} sarkmış, sonra tamamen ters tarafta kapatmış.`,
      `${sec(y, "Dipteki", "Tepedeki")} stoplar patlatılmış, ardından fiyat sertçe dönmüş. Güçlü bir ${sec(y, "yukarı", "aşağı")} dönüş işaretidir.`,
      `Kutuya dönüşte ${sec(y, "yukarı", "aşağı")} tepki aranır. Kutunun ${sec(y, "altında", "üstünde")} kapanış fikri bozar.`]],
    [/^Likiditesi alınmamış engulf/, y => [
      `Engulf, yutan mum demek. İkinci mum ilk mumun ${sec(y, "tepesinin üstünde", "dibinin altında")} kapatmış, ama öncesinde ${sec(y, "dibini", "tepesini")} almamış.`,
      `${sec(y, "Yukarı", "Aşağı")} dönüş işaretidir ama zayıf olanıdır: ${sec(y, "alttaki", "üstteki")} stoplar hâlâ duruyor, fiyat onları almaya gelebilir.`,
      "Tek başına yetmez, ek onay aranır."]],
    [/^Morning star/, () => [
      "Sabah yıldızı. Dipte üç mum: büyük kırmızı, küçük kararsız mum, sonra güçlü yeşil.",
      "Satıcılar yorulmuş, alıcılar devreye girmiş. Yukarı dönüş ihtimalini anlatır.",
      "3. güç grubundadır, ek onay ister. Kutunun altında kapanış fikri bozar."]],
    [/^Evening star/, () => [
      "Akşam yıldızı. Tepede üç mum: büyük yeşil, küçük kararsız mum, sonra güçlü kırmızı.",
      "Alıcılar yorulmuş, satıcılar devreye girmiş. Aşağı dönüş ihtimalini anlatır.",
      "3. güç grubundadır, ek onay ister. Kutunun üstünde kapanış fikri bozar."]],
    [/^Pinbar/, y => [
      `Uzun ${sec(y, "alt", "üst")} fitilli, küçük gövdeli mum.`,
      `Fiyat ${sec(y, "aşağı", "yukarı")} gitmeyi denemiş ama sertçe geri itilmiş. ${sec(y, "Yukarı", "Aşağı")} dönüş ihtimalini anlatır.`,
      `3. güç grubundadır, ek onay ister. Fitilin ${sec(y, "altında", "üstünde")} kapanış fikri bozar.`]],
    [/^Dörtlü mum/, y => [
      `${sec(y, "Dipte iki kırmızı mumun ardından iki yeşil", "Tepede iki yeşil mumun ardından iki kırmızı")} mum. Ortadaki iki mum kutulanır.`,
      `Yön net biçimde el değiştirmiş. Derslerde en güçlü ${sec(y, "yukarı", "aşağı")} dönüş yapılarından biri sayılıyor.`,
      `Kutuya dönüşte ${sec(y, "yukarı", "aşağı")} tepki aranır. Kutunun ${sec(y, "altında", "üstünde")} kapanış fikri bozar.`]],
  ];
  // satırın altındaki kısa notların açılımı
  const NOTLAR = [
    [/^(üstünde|altında) kapanışla onaylandı/, a => `Fiyat kutunun ${a[1]} kapattı, yani beklenen yön onaylandı.`],
    [/^onay bekliyor/, () => "Fiyat hâlâ kutunun içinde kapatıyor, yön henüz belli değil."],
    [/^ters kapanış/, () => "Fiyat beklenen yönün tersine kapattı, bu işaret zayıfladı."],
    [/^sarı çizgi hedefi (.+)/, a => `Sarı çizgi ${a[1]}: kutuyu kıran ilk mumun ucu. Derslerde ilk hedef kabul edilir.`],
    [/^IB kapanışı (.+)/, a => `IB, içerideki küçük mumdur. Büyük mumun ${a[1]} seviyesinde kapatmış (0 en alt, 0.5 orta, 1 en üst).`],
    [/^IB 0.25 altı: long/, () => "Küçük mum çok aşağıda kapattığı için derslere göre buradan long alınmaz."],
    [/^IB 0.75 üstü: short/, () => "Küçük mum çok yukarıda kapattığı için derslere göre buradan short alınmaz."],
    [/^IB 0.75 üstü: hızlı/, () => "Küçük mum yukarıda kapatmış, yükseliş hızlı olabilir."],
    [/^IB 0.25 altı: hızlı/, () => "Küçük mum aşağıda kapatmış, düşüş hızlı olabilir."],
    [/^renk tercihe uygun/, () => "Büyük mumun rengi kurala uygun, bu bir artı."],
    [/^renk ters/, () => "Büyük mumun rengi kurala ters, daha fazla onay gerekir."],
    [/^kutu üstünde/, () => "Bölge mum kapanışıyla onaylanmış."],
    [/^stop: (.+)/, a => `Fikrin bozulduğu yer: ${a[1]}.`],
    [/^hacim onaylı/, () => "İşlem hacmi yapıyı destekliyor."],
    [/^hacim onaysız/, () => "İşlem hacmi yapıyı desteklemiyor, güveni düşürür."],
    [/^4. mum likidite/, () => "Son mum önce uçtaki stopları almış, bu yapının en iyi hali."],
    [/^daha çok TP/, () => "4 saatlikte oluştuysa 15 dakikada, 1 saatlikte oluştuysa 5 dakikada giriş aranır."],
  ];
  const GUC = { 1: "1. grup, en güçlü", 2: "2. grup, orta güçte", 3: "3. grup, zayıf; ek onay şart" };

  function html(d, bicim) {
    const s = SOZLUK.find(([r]) => r.test(d.tur)); if (!s) return "";
    const [ne, anlam, kullan] = s[1](d.yon), detay = [];
    if (/likiditesi alınmış$/.test(d.tur)) detay.push("Likiditesi alınmış: fitil kutunun dışına çıkıp stopları toplamış, sonra fiyat içeri dönmüş. Bu, yapıyı güçlendirir.");
    for (const p of (d.not || "").split(" • ")) for (const [r, f] of NOTLAR) { const a = p.match(r); if (a) { detay.push(f(a)); break; } }
    if (d.bit != null) detay.push(d.yon === 0 ? "Kırıldı: fiyat dojinin dışında kapattı, kararsızlık bitti." : "Kırıldı: fiyat kutunun ters tarafında kapattı, bölge artık geçerli sayılmaz.");
    const yon = d.yon > 0 ? '<span class="art">▲ yukarı beklentisi</span>' : d.yon < 0 ? '<span class="eks">▼ aşağı beklentisi</span>' : '<span class="notr">◆ yön belirsiz</span>';
    return `<h3>${d.tur}</h3><div class="ust">${yon} · ${GUC[d.guc] || ""}</div>` +
      `<b>Ne demek?</b><p>${ne}</p><b>Ne anlatıyor?</b><p>${anlam}</p><b>Nasıl kullanılır?</b><p>${kullan}</p>` +
      `<b>Bu mumdaki durum</b><ul><li>Kutu: ${bicim(d.kutu.alt)} ile ${bicim(d.kutu.ust)} arası.</li>${detay.map(x => `<li>${x}</li>`).join("")}</ul>`;
  }
  window.A = { html };
})();
