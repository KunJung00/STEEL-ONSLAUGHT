/* เซิร์ฟเวอร์บัญชีบน workerd จริง ฐานข้อมูลอยู่ในหน่วยความจำ */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';

const A='a'.repeat(64),B='b'.repeat(64);let S;
before(async()=>{S=await serve({assets:false,limits:false});});after(()=>S.mf.dispose());
function client(){let jar='';return{get jar(){return jar;},set jar(v){jar=v;},async call(path,body,headers={}){
 const r=await fetch(new URL('/api/'+path,S.url),{method:body?'POST':'GET',headers:{Cookie:jar,...(body?{Origin:S.url.origin}:{}),...headers},body:body&&(typeof body==='string'?body:JSON.stringify(body))});
 const c=r.headers.get('set-cookie');if(c)jar=c.split(';')[0];return{status:r.status,cookie:c,...await r.json()};}};}
const join=async(name,key=A)=>{const c=client(),r=await c.call('signup',{name,key});assert.equal(r.status,201);return Object.assign(c,{code:r.code});};
const act=(c,action,data)=>c.call('act',{action,data});

test('สมัคร เข้า ออก และเก็บรหัสเป็นแฮชเท่านั้น',async()=>{
 const c=await join('Wolf_ไทย');assert.match(c.code,/^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);assert.equal((await c.call('me')).name,'Wolf_ไทย');
 const dump=JSON.stringify([(await S.db.prepare('SELECT * FROM players').all()).results,(await S.db.prepare('SELECT * FROM sessions').all()).results]);
 for(const secret of[A,c.code,c.code.replaceAll('-',''),c.jar.split('=')[1]])assert.ok(!dump.includes(secret));
 const old=c.jar;await c.call('logout',{});c.jar=old;assert.equal((await c.call('me')).status,401);
 const d=client(),r=await d.call('login',{name:'WOLF_ไทย',key:A});assert.equal(r.status,200);for(const f of['HttpOnly','Secure','SameSite=Strict'])assert.ok(r.cookie.includes(f));
 assert.equal((await d.call('login',{name:'wolf_ไทย',key:B})).status,401);assert.equal((await d.call('login',{name:'nobody',key:B})).code,'login');
});
test('ชื่อซ้ำ ชื่อผิดรูป และคำขอเสียถูกปฏิเสธ',async()=>{
 await join('Same');const c=client();assert.equal((await c.call('signup',{name:'sAME',key:A})).code,'taken');
 for(const name of['ab','a'.repeat(17),'a b c','<b>x','Аdmin',null,{}])assert.ok(['name','taken'].includes((await c.call('signup',{name,key:A})).code),String(name));
 for(const key of['x',null,'A'.repeat(64)])assert.equal((await c.call('signup',{name:'okname',key})).status,400);
 for(const b of['{','null','"x"'])assert.equal((await c.call('login',b)).status,400);assert.equal((await c.call('login','x'.repeat(20000))).status,413);assert.equal((await c.call('nope')).status,404);
});
test('คำขอข้ามเว็บถูกปฏิเสธ แม้มีคุกกี้',async()=>{const c=await join('Origin');for(const Origin of['https://other.kunjung.workers.dev','null'])assert.equal((await c.call('act',{action:'seen'},{Origin})).code,'origin');});
test('ยอดอยู่บนเซิร์ฟเวอร์ ส่งยอดหรือเวลาปลอมไม่มีผล',async()=>{
 const c=await join('Money');let r=await act(c,'summon',{banner:'recruit',count:10,ticket:999});assert.equal(r.result.results.length,10);assert.equal(typeof r.result.results[0].unit,'string');assert.equal(r.state.ticket,1);
 for(const a of['grant','constructor','__proto__',null])assert.equal((await act(c,a,{cash:1e9})).code,'item');assert.equal((await act(c,'summon',null)).status,409);
 /* รอบที่เล่นกับบอตไม่มีทางส่งผลเข้าเซิร์ฟเวอร์ แม้มีรอบค้างอยู่ */
 await S.db.prepare("UPDATE players SET state=json_set(state,'$.run',json('{\"id\":1,\"at\":1,\"room\":\"Q1\"}')) WHERE name='Money'").run();for(const a of['start','finish','quit'])assert.equal((await act(c,a,{id:1,room:'Q1',army:['Ridge'],win:true})).code,'item');r=await c.call('me');assert.deepEqual([r.state.cash,r.state.xp,r.state.battles],[0,0,0]);
 for(const a of['versus','rank','apply'])assert.equal((await act(c,a,{result:'win'})).code,'item');assert.equal((await c.call('me')).state.rank.rp,0);
});
test('คำสั่งพร้อมกันไม่ทำให้ยอดเกินหรือหาย',async()=>{
 const c=await join('Race'),L=await Promise.all(Array.from({length:4},()=>act(c,'buy',{id:'free'})));assert.equal(L.filter(r=>r.status===200).length,1);assert.equal((await c.call('me')).state.ticket,11);
 const M=await Promise.all(Array.from({length:3},()=>act(c,'summon',{banner:'elite',count:1}))),n=M.filter(r=>r.status===200).length,s=(await c.call('me')).state;assert.ok(n>=1);assert.deepEqual([s.ticket,s.pulls],[11-n,n]);
});
test('กู้รหัสผ่านใช้รหัสได้ครั้งเดียว และทุกเครื่องหลุด',async()=>{
 const c=await join('Lost'),d=client();assert.equal((await d.call('recover',{name:'Lost',key:B,code:'AAAAA-AAAAA-AAAAA-AAAAA'})).status,401);
 const r=await d.call('recover',{name:'lost',key:B,code:c.code.toLowerCase()});assert.equal(r.status,200);assert.notEqual(r.code,c.code);assert.equal((await c.call('me')).status,401);assert.equal((await d.call('me')).status,200);
 assert.equal((await client().call('login',{name:'Lost',key:A})).status,401);assert.equal((await client().call('recover',{name:'Lost',key:A,code:c.code})).status,401);
});
test('ออกรหัสกู้คืนใหม่: ต้องล็อกอินและยืนยันรหัสผ่าน รหัสเดิมใช้ไม่ได้',async()=>{
 const c=await join('Recode'),d=client(),use=code=>client().call('recover',{name:'Recode',key:B,code});assert.equal((await d.call('recode',{key:A})).status,401);assert.equal((await d.call('login',{name:'Recode',key:A})).status,200);
 for(const key of[B,null,'x'])assert.equal((await c.call('recode',{key})).status,403);assert.equal((await c.call('recode',{key:A},{Origin:'null'})).code,'origin');
 const L=(await Promise.all([1,2,3].map(()=>c.call('recode',{key:A})))).filter(r=>r.status===200),last=await c.call('recode',{key:A});assert.ok(L.length>=1);assert.match(last.code,/^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
 assert.equal((await d.call('me')).status,200);assert.ok(!JSON.stringify((await S.db.prepare('SELECT * FROM players').all()).results).includes(last.code.replaceAll('-','')));
 for(const old of[c.code,...L.map(r=>r.code)])assert.equal((await use(old)).status,401);assert.equal((await use(last.code)).status,200);assert.equal((await c.call('me')).status,401);
});
test('ลบบัญชีต้องยืนยันรหัสผ่าน และลบหมดจริง',async()=>{
 const c=await join('Gone');assert.equal((await c.call('delete',{key:B})).status,403);assert.equal((await c.call('delete',{key:A})).status,200);
 assert.equal(await S.db.prepare("SELECT 1 FROM players WHERE name='Gone'").first(),null);assert.equal((await client().call('login',{name:'Gone',key:A})).status,401);
});
test('เดารหัสถี่ถูกจำกัด',async()=>{
 const T=await serve({assets:false});try{let n=0;for(let i=0;i<14;i++){const r=await fetch(new URL('/api/login',T.url),{method:'POST',headers:{Origin:T.url.origin},body:JSON.stringify({name:'target',key:B})});if(r.status===429)n++;await r.text();}assert.ok(n>=3,`${n}`);}finally{await T.mf.dispose();}
});
test('จำนวนเครื่องที่ล็อกอินค้างไว้มีเพดาน และคำตอบมีหัวข้อความปลอดภัย',async()=>{
 const c=await join('Many');for(let i=0;i<12;i++)assert.equal((await client().call('login',{name:'Many',key:A})).status,200);assert.equal((await S.db.prepare("SELECT COUNT(*) AS n FROM sessions s JOIN players p ON p.id=s.player_id WHERE p.name='Many'").first()).n,10);assert.equal((await c.call('me')).status,401);
 const r=await fetch(new URL('/api/board',S.url));await r.text();assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);
 /* ไม่บอกขนาดมาก่อนก็ต้องถูกตัด */
 const big=await fetch(new URL('/api/login',S.url),{method:'POST',duplex:'half',headers:{Origin:S.url.origin},body:new ReadableStream({start(x){for(let i=0;i<40;i++)x.enqueue(new Uint8Array(1024).fill(65));x.close();}})});assert.equal(big.status,413);await big.text();
});
test('หน้าเว็บอยู่ใต้ CSP: ไม่มีสคริปต์ฝังในหน้าและไม่โหลดจากโดเมนอื่น',async()=>{
 const fs=await import('node:fs'),read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),L=['index.html','admin.html','about.html','en.html'].map(read);for(const h of L){/* ld+json เป็นข้อมูล เบราว์เซอร์ไม่รัน */assert.ok(!/<script(?! type="application\/ld\+json">)(?![^>]*\ssrc=)|\son[a-z]+=|javascript:/i.test(h));assert.ok(!/(?:src|href)="(?:https?:)?\/\//.test(h.replace(/<link rel="(?:canonical|alternate)"[^>]*>/g,'')));}assert.match(read('_headers'),/script-src 'self';/);
 for(const f of fs.readdirSync(new URL('../js/',import.meta.url)).filter(f=>f!=='three.min.js'))assert.ok(!/\beval\(|new Function\(|innerHTML|insertAdjacentHTML|document\.write/.test(read('js/'+f)),f);
});
test('รายการไฟล์ขึ้นเว็บ',async()=>{
 const{allowed}=await import('../tools/build.mjs'),fs=await import('node:fs'),ok=allowed(fs.readFileSync(new URL('../.assetsignore',import.meta.url),'utf8'));
 for(const f of['index.html','admin.html','js','js/sim.js','_headers','assets','assets/sfx','assets/logo','assets/shots','about.html','en.html','robots.txt','sitemap.xml','llms.txt','google9f62742d294df1a5.html','_redirects'])assert.ok(ok(f),f);for(const f of['worker','migrations','.git','.cloudflare','CLAUDE.md','package.json','assets/logo-src','js/.DS_Store','.env'])assert.ok(!ok(f),f);
});
test('ย้ายทหารจากโหมดแขก: ครั้งเดียว ไม่เกินเพดาน และไม่มีอย่างอื่นตามมา',async()=>{
 await import('../js/sim.js');await import('../js/rank-core.js');await import('../js/gacha-core.js');const C={1:10,2:6,3:3,4:1},of=(t,n)=>globalThis.UNITS.filter(u=>u.tier===t).slice(0,n).map(u=>u.name);
 const c=await join('Mover');for(const units of[of(5,1),of(4,2),of(3,4),of(2,7),of(1,11)])assert.equal((await act(c,'move',{units})).code,'move');for(const units of[null,[],['x'],'Ridge',[{}],Array(201).fill('Ridge')])assert.equal((await act(c,'move',{units})).code,'item');
 assert.deepEqual((await c.call('me')).state.owned,{});const all=[1,2,3,4].flatMap(t=>of(t,C[t])),L=await Promise.all([1,2,3].map(()=>act(c,'move',{units:[...all,...all],cash:1e9,gem:1e9,xp:1e9})));
 assert.equal(L.filter(r=>r.status===200).length,1);const s=(await c.call('me')).state;assert.deepEqual(Object.keys(s.owned).sort(),[...all].sort());assert.deepEqual([s.cash,s.gem,s.ticket,s.token,s.xp,s.pulls],[0,1600,10,0,0,0]);assert.ok(Object.values(s.owned).every(n=>n===1));
 assert.equal((await act(c,'move',{units:of(1,20).slice(12,13)})).code,'moved');
});
