/* เล่นออฟไลน์: เก็บไฟล์ทั้งเกมไว้ในเครื่องหลังเปิดเว็บครั้งแรก
   มีเน็ตใช้ไฟล์จากเว็บเสมอ (จึงได้เวอร์ชันล่าสุด) ไม่มีเน็ตจึงใช้ไฟล์ที่เก็บไว้
   เพิ่มหรือลบไฟล์เกมแล้วต้องแก้รายการนี้ npm test ตรวจให้  หน้าผู้ดูแล (admin.*) ไม่เก็บ เพราะต้องใช้ข้อมูลสดเสมอ  หน้าเกี่ยวกับเกม (about, en) ไม่เก็บเช่นกัน */
const CACHE='steel-onslaught';
const SFX=`
 assault1 assault2 assault3 autogun1 autogun2 back battle belt_in belt_out bolt1 bolt2 bolt3 bolt_in bolt_out
 carbine1 carbine2 carbine3 click confirm die1 die2 die3 die4 dirt1 dirt2 drop error explosion fall1 fall2 hmg1
 hmg2 hurt1 hurt2 hurt3 hurt4 hurt5 hurt6 lose mag_in mag_out magnum1 magnum2 metal1 metal2 metal3 mg1 mg2
 music_battle music_menu open pistol1 pistol2 pistol3 pistol_in pistol_out place rack reserve ric1 ric2 rifle1
 rifle2 rifle3 select smg1 smg2 smg3 smg_in smg_out step1 step2 step3 step4 switch tick whiz1 whiz2 win wood1
 wood2 wood3`.trim().split(/\s+/);
const FILES=['./',
 ...['tokens','components','screens','responsive','gacha','account','menu','rank','topup','support','social','pass','tutorial'].map(n=>`css/${n}.css`),
 ...['chakra-500-latin','chakra-500-thai','chakra-700-latin','chakra-700-thai','saira-700-latin'].map(n=>`css/fonts/${n}.woff2`),
 ...['en','i18n','three.min','sim','game','rank-core','gacha-core','topup-core','support-core','social-core','live','login-key','account','gacha-scene','lobby','gacha','rank-art','rank-ui','rank-scene','account-ui','topup','support','social','pass','online','menu','tutorial'].map(n=>`js/${n}.js`),
 ...['logo','favicon','apple-touch-icon'].map(n=>`assets/logo/${n}.png`),
 ...SFX.map(n=>`assets/sfx/${n}.mp3`)];
const KNOWN=new Set(FILES.map(f=>new URL(f,self.location).href));

self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 for(const r of await c.keys())if(!KNOWN.has(r.url))await c.delete(r);
 await self.clients.claim();
})()));

self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);u.search=u.hash='';
 if(e.request.mode==='navigate'&&u.pathname.endsWith('/index.html'))u.pathname=u.pathname.slice(0,-10);
 if(e.request.method==='GET'&&KNOWN.has(u.href))e.respondWith(load(e,u.href));
});
async function load(e,key){
 const c=await caches.open(CACHE);
 try{
  const r=await fetch(e.request);
  if(r.status===200&&!r.redirected){const copy=r.clone();e.waitUntil(keep(c,key,copy).catch(()=>{}));}
  return r;
 }catch(err){
  const r=await c.match(key);if(!r)throw err;
  return part(r,e.request.headers.get('range'));
 }
}
/* ไม่เขียนซ้ำถ้าไฟล์ไม่เปลี่ยน */
async function keep(c,key,r){
 const old=await c.match(key),tag=r.headers.get('etag');
 if(!old||!tag||old.headers.get('etag')!==tag)await c.put(key,r);
}
/* แท็ก audio ขอเพลงทีละช่วง บางเบราว์เซอร์ไม่ยอมเล่นถ้าไม่ได้คำตอบเป็นช่วง */
async function part(r,range){
 const m=/^bytes=(\d+)-(\d*)$/.exec(range||'');if(!m)return r;
 const b=await r.blob(),from=+m[1],to=Math.min(m[2]?+m[2]:b.size-1,b.size-1);
 if(from>to)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${b.size}`}});
 return new Response(b.slice(from,to+1),{status:206,headers:{'Content-Type':r.headers.get('content-type')||'audio/mpeg','Content-Length':to-from+1,'Content-Range':`bytes ${from}-${to}/${b.size}`,'Accept-Ranges':'bytes'}});
}
