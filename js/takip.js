// BTC 15 DAKİKA CANLI TAKİP: dört sistemin kâğıt üstü sınavı. Emir göndermez.
// Fonksiyonlar geri test motorundan aynen alınmıştır.
(function () {
  const ema=(a,n)=>{const k=2/(n+1),o=Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){if(i<n){s+=a[i];if(i===n-1)o[i]=s/n}else o[i]=a[i]*k+o[i-1]*(1-k)}return o};
  const rma=(a,n)=>{const o=new Float64Array(a.length).fill(NaN);let s=0;for(let i=0;i<a.length;i++){if(i<n){s+=a[i];if(i===n-1)o[i]=s/n}else o[i]=(o[i-1]*(n-1)+a[i])/n}return o};
  const sma=(a,n)=>{const o=new Float64Array(a.length).fill(NaN);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n}return o};
  const wma=(a,n)=>{const o=new Float64Array(a.length).fill(NaN);for(let i=n-1;i<a.length;i++){let s=0;for(let j=0;j<n;j++)s+=a[i-j]*(n-j);o[i]=s/(n*(n+1)/2)}return o};
  const tr=m=>m.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-m[i-1].c),Math.abs(x.l-m[i-1].c)):x.h-x.l);
  const dmi0=(m,n)=>{const p=[0],q=[0];for(let i=1;i<m.length;i++){const a=m[i].h-m[i-1].h,b=m[i-1].l-m[i].l;p.push(a>b&&a>0?a:0);q.push(b>a&&b>0?b:0)}const T=rma(tr(m),n),P=rma(p,n),Q=rma(q,n),x=rma(Array.from(T,(t,i)=>{const s=P[i]+Q[i];return s>0?100*Math.abs(P[i]-Q[i])/s:0}),n);return{P,Q,x}};
  const macd=(c,a=12,b=26,s=9)=>{const A=ema(c,a),B=ema(c,b),l=c.map((_,i)=>B[i]==null?0:A[i]-B[i]),g=ema(l,s);return l.map((x,i)=>x-(g[i]??0))};
  const rvwap0=(m,n)=>{const P=sma(m.map(x=>(x.h+x.l+x.c)/3*x.v),n),V=sma(m.map(x=>x.v),n);return P.map((p,i)=>p/V[i])};
  const atr=(m,n)=>rma(tr(m),n),dmi=dmi0,rvwap=(m,n)=>rvwap0(m,n),macdM=m=>macd(m.map(x=>x.c));
  const F=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23',day:'numeric'});const kay=new Map();
  const ny=t=>{const h=Math.floor(t/3600000);let k=kay.get(h);if(k===undefined){const x=+F.formatToParts(h*3600000).find(p=>p.type==='hour').value;k=((x-new Date(h*3600000).getUTCHours()+36)%24-12);kay.set(h,k)}const y=t+k*3600000;return{g:Math.floor(y/864e5),d:Math.floor(y%864e5/60000),hg:new Date(y).getUTCDay()}};
  const L=(m,y,stop,R,ek)=>{const f=m.c,r=y*(f-stop);return r>0?{yon:y,stop,hedef:R?f+y*R*r:null,...ek}:null};
  const S={
    'orb':(m,{R=1.5,dk=15,yon=0,hs=1,son=960}={})=>{let g=-1,H,Lo,v=0;const s=m.map((x,i)=>{const k=ny(x.t);if(k.g!==g){g=k.g;H=-1/0;Lo=1/0;v=0}if(hs&&(k.hg===0||k.hg===6)||k.d<570||k.d>=son-60)return null;if(k.d<570+dk){H=Math.max(H,x.h);Lo=Math.min(Lo,x.l);return null}if(v||H<0)return null;const y=x.c>H?1:x.c<Lo?-1:0;if(!y)return null;v=1;return yon&&y!==yon?null:L(x,y,y>0?Lo:H,R,{son:x.t+(son-k.d)*60000})});return{g:i=>s[i]}},
    'vwap-dmi':(m,{n=200,k=2.5,R=3,ax=20}={})=>{const V=rvwap(m,n),D=dmi(m,14),A=atr(m,14);return{g:i=>{const a=m[i-1].c-V[i-1],b=m[i].c-V[i];if(a*b>=0||D.x[i]<ax)return null;const y=b>0?1:-1;return y*(D.P[i]-D.Q[i])>0?L(m[i],y,m[i].c-y*k*A[i],R):null}}},
    'hull-ao-cmf':(m,{n=55,k=1.5,R=1.5}={})=>{const c=m.map(x=>x.c),a=wma(c,n>>1),b=wma(c,n),H=wma(Array.from(a,(x,i)=>i<n?c[i]:2*x-b[i]),Math.round(Math.sqrt(n))),h=m.map(x=>(x.h+x.l)/2),f=sma(h,5),s=sma(h,34),P=sma(m.map(x=>x.h>x.l?((x.c-x.l)-(x.h-x.c))/(x.h-x.l)*x.v:0),20),A=atr(m,14);return{g:i=>{const p=c[i-1]-H[i-1],q=c[i]-H[i];if(p*q>=0)return null;const y=q>0?1:-1;return y*(f[i]-s[i])>0&&y*P[i]>0?L(m[i],y,c[i]-y*k*A[i],R):null}}},
    'vwap-macd':(m,{n=200,k=2.5,R=2}={})=>{const V=rvwap(m,n),h=macdM(m),A=atr(m,14);return{g:i=>{if(h[i]*h[i-1]>=0)return null;const y=h[i]>0?1:-1;return y*(m[i].c-V[i])>0?L(m[i],y,(y>0?m[i].l:m[i].h)-y*k*A[i],R):null}}},
  };
  const BAS = Date.UTC(2026, 11, 24, 22, 25, 48); // 25.12.2026 01:25, takibin başladığı an
  const VERI = Date.UTC(2026, 10, 20);            // hesap hep buradan başlar ki sinyaller değişmesin
  // sinav: geçmiş kazanç/kayıp oranı, vadeli komisyonlu [2018-22, 2023-25 (ayar burada seçildi), 2026]
  const SISTEM = [
    { ad: "VWAP + DMI", kisa: "V+DMI", f: "vwap-dmi", a: { n: 200, k: 8, R: 5, ax: 30, sure: 96 }, sinav: [1.30, 1.38, 0.71] },
    { ad: "Hull", kisa: "Hull", f: "hull-ao-cmf", a: { n: 200, k: 5, R: 5, sure: 96 }, sinav: [1.01, 1.26, 0.77] },
    { ad: "VWAP + MACD", kisa: "V+MACD", f: "vwap-macd", a: { n: 50, k: 4, R: 3, sure: 96 }, sinav: [0.96, 1.10, 0.89] },
    { ad: "ORB (New York açılışı)", kisa: "ORB", f: "orb", a: { R: 3, dk: 60, yon: 0, hs: 1 }, sinav: [0.94, 1.17, 0.62] },
  ];
  // m: yalnız kapanmış mumlar, t = UTC milisaniye. Test motorundan tek fark: son mumda gelen sinyali hemen gösterir, açık işlemi kapatmaz.
  function kos(m, f, a) {
    const s = S[f](m, a), o = [], bar = 9e5, sure = (a.sure || 24) * 36e5; let p = null;
    for (let i = 250; i < m.length; i++) {
      const x = m[i];
      if (p) {
        const y = p.yon; let c = null;
        if (y > 0 ? x.l <= p.stop : x.h >= p.stop) { c = y > 0 ? Math.min(x.o, p.stop) : Math.max(x.o, p.stop); p.neden = "stop oldu"; }
        else if (p.hedef != null && (y > 0 ? x.h >= p.hedef : x.l <= p.hedef)) { c = p.hedef; p.neden = "hedefe ulaştı"; }
        else if (p.son && x.t + bar >= p.son || x.t - p.t >= sure) { c = x.c; p.neden = "süre doldu, kapandı"; }
        if (c != null) { p.cikis = c; p.getiri = y * (c - p.giris) / p.giris; p = null; }
      }
      if (!p) { const g = s.g(i); if (g && Math.abs(x.c - g.stop) / x.c <= 0.05) { p = { ...g, i, t: x.t, giris: x.c, bitis: g.son || x.t + sure + bar }; o.push(p); } }
    }
    return o;
  }
  const hesapla = m => SISTEM.map(s => { const o = kos(m, s.f, s.a), yeni = o.filter(x => x.t + 9e5 >= BAS), b = yeni.filter(x => x.getiri != null); let k = 0, z = 0, w = 0;
    for (const x of b) { const r = x.getiri - 0.001; if (r > 0) { k += r; w++; } else z -= r; }
    return { ...s, hepsi: o, yeni, n: b.length, kazanan: w, pf: z ? k / z : null, net: k - z, acik: o.length && o[o.length - 1].getiri == null ? o[o.length - 1] : null }; });
  window.TK = { hesapla, kos, SISTEM, BAS, VERI, HEDEF_ISLEM: 50 };
})();
