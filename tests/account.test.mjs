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
test('คำขอข้ามเว็บถูกปฏิเสธ แม้มีคุกกี้',async()=>{const c=await join('Origin');for(const Origin of['https://other.kunjung.workers.dev','null'])assert.equal((await c.call('act',{action:'forfeit'},{Origin})).code,'origin');});
test('ยอดอยู่บนเซิร์ฟเวอร์ ส่งยอดหรือเวลาปลอมไม่มีผล',async()=>{
 const c=await join('Money');let r=await act(c,'summon',{banner:'recruit',count:10,ticket:999});assert.equal(r.result.results.length,10);assert.equal(typeof r.result.results[0].unit,'string');assert.equal(r.state.ticket,1);
 for(const a of['grant','constructor','__proto__',null])assert.equal((await act(c,a,{cash:1e9})).code,'item');assert.equal((await act(c,'summon',null)).status,409);
 r=await act(c,'start',{army:['Ridge','Jade']});assert.equal(r.state.contract.Jade,2);assert.equal((await act(c,'finish',{id:r.result.id,win:true,at:0})).code,'battle');
 await S.db.prepare("UPDATE players SET state=json_set(state,'$.run.at',1) WHERE name='Money'").run();r=await act(c,'finish',{id:r.result.id,win:true});assert.deepEqual([r.result.cash,r.result.pts,r.state.cash],[500,20,500]);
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
test('ตารางอันดับเรียงตามแต้ม และไม่เผยข้อมูลอื่น',async()=>{
 const c=await join('Low');await join('High');await S.db.batch([S.db.prepare("UPDATE players SET pts=5000 WHERE name='High'"),S.db.prepare("UPDATE players SET pts=4000 WHERE name='Low'")]);
 const r=await c.call('ranks');assert.deepEqual(r.top.slice(0,2),[{name:'High',pts:5000},{name:'Low',pts:4000}]);assert.deepEqual(r.me,{name:'Low',pts:4000,place:2});assert.equal((await client().call('ranks')).me,null);
});
test('ลบบัญชีต้องยืนยันรหัสผ่าน และลบหมดจริง',async()=>{
 const c=await join('Gone');assert.equal((await c.call('delete',{key:B})).status,403);assert.equal((await c.call('delete',{key:A})).status,200);
 assert.equal(await S.db.prepare("SELECT 1 FROM players WHERE name='Gone'").first(),null);assert.equal((await client().call('login',{name:'Gone',key:A})).status,401);
});
test('เดารหัสถี่ถูกจำกัด',async()=>{
 const T=await serve({assets:false});try{let n=0;for(let i=0;i<14;i++){const r=await fetch(new URL('/api/login',T.url),{method:'POST',headers:{Origin:T.url.origin},body:JSON.stringify({name:'target',key:B})});if(r.status===429)n++;await r.text();}assert.ok(n>=3,`${n}`);}finally{await T.mf.dispose();}
});
test('รายการไฟล์ขึ้นเว็บ',async()=>{
 const{allowed}=await import('../tools/build.mjs'),fs=await import('node:fs'),ok=allowed(fs.readFileSync(new URL('../.assetsignore',import.meta.url),'utf8'));
 for(const f of['index.html','js','js/sim.js','assets','assets/sfx','assets/logo'])assert.ok(ok(f),f);for(const f of['worker','migrations','.git','.cloudflare','CLAUDE.md','package.json','assets/logo-src','js/.DS_Store','.env'])assert.ok(!ok(f),f);
});
