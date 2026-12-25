/* กู้บัญชีเมื่อทำทั้งรหัสผ่านและรหัสกู้คืนหาย บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';
import {bind} from './helpers/room.mjs';
import '../js/support-core.js';
import '../js/social-core.js';

const C=globalThis.SocialCore.RECOVER,A='a'.repeat(64),B='b'.repeat(64),D='d'.repeat(64),proof='สมัครเดือนธันวาคม เลเวล 3 มี Ridge กับ Nitro';let S,H,boss;
before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);boss=await H.player('Boss');await S.db.prepare("UPDATE players SET admin=1 WHERE name='Boss'").run();await H.post(boss,'admin/login',{name:'Boss',key:A});});after(()=>S.mf.dispose());
const anon=()=>({jar:''}),ask=(c,name,key=B,more={})=>H.post(c,'rescue',{name,key,proof,...more}),check=(ticket,c=anon())=>H.post(c,'rescue/check',{ticket}),login=(name,key)=>H.post(anon(),'login',{name,key});
const rows=async()=>(await H.get(boss,'admin/rescues')).rows,rule=async(name,action='approve')=>H.post(boss,'admin/rescue',{id:(await rows()).find(r=>r.name===name).id,action,note:'ข้อมูลตรงกัน'}),ripe=name=>S.db.prepare("UPDATE recoveries SET ready_at=? WHERE status='approved' AND player_id=(SELECT id FROM players WHERE name=?)").bind(Date.now()-1,name).run();

test('ยื่น อนุมัติ รอครบเวลา แล้วรหัสใหม่มีผลครั้งเดียว ทุกเครื่องหลุด',async()=>{
 const c=await H.player('Lost'),{ticket,status}=await ask(anon(),'lost');assert.equal(status,201);assert.equal((await check(ticket)).status,'wait');
 const L=(await rows()).find(r=>r.name==='Lost');assert.deepEqual([L.proof,L.known,L.status],[proof,0,'wait']);assert.ok(!JSON.stringify(await H.get(boss,'admin/rescues')).includes(B));assert.ok(!JSON.stringify((await S.db.prepare('SELECT * FROM recoveries').all()).results).includes(ticket.replaceAll('-','')));
 assert.equal((await H.get(c,'rescue')).rows[0].status,'wait');assert.equal((await rule('Lost')).status,200);const w=await check(ticket);assert.equal(w.status,'approved');assert.ok(w.ready>Date.now()+(C.HOLD-1)*36e5);assert.equal((await login('Lost',B)).status,401);assert.equal((await login('Lost',A)).status,200);
 await ripe('Lost');const n=anon(),L2=await Promise.all([check(ticket,n),check(ticket)]),ok=L2.filter(r=>r.code&&r.state);assert.equal(ok.length,1);assert.match(ok[0].code,/^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
 assert.equal((await H.get(c,'me')).status,401);assert.equal((await login('Lost',A)).status,401);assert.equal((await login('Lost',B)).status,200);assert.equal((await H.post(anon(),'recover',{name:'Lost',key:D,code:ok[0].code})).status,200);
 const again=await check(ticket);assert.deepEqual([again.status,again.state],['done',undefined]);assert.equal((await login('Lost',D)).status,200);
});
test('เจ้าของที่ยังล็อกอินอยู่ยกเลิกได้ และมีรหัสอยู่แล้วคำขอตกไปเอง',async()=>{
 const c=await H.player('Owner');let t=(await ask(anon(),'Owner')).ticket;await rule('Owner');await ripe('Owner');assert.equal((await H.post(c,'rescue/cancel',{})).status,200);assert.equal((await check(t)).status,'cancelled');assert.equal((await login('Owner',A)).status,200);
 t=(await ask(anon(),'Owner')).ticket;await rule('Owner');const code=(await H.post(c,'recode',{key:A})).code;assert.equal((await check(t)).status,'cancelled');
 t=(await ask(anon(),'Owner')).ticket;await rule('Owner');await H.post(anon(),'recover',{name:'Owner',key:D,code});assert.equal((await check(t)).status,'cancelled');assert.equal((await H.post(anon(),'rescue/cancel',{})).status,401);
});
test('ปฏิเสธพร้อมเหตุผล ปฏิเสธได้แม้อนุมัติแล้ว และอนุมัติซ้อนกันไม่ได้',async()=>{
 await H.player('Nope');const t=(await ask(anon(),'Nope')).ticket;await rule('Nope');await ask(anon(),'Nope');const two=(await rows()).filter(r=>r.name==='Nope');assert.equal(two.length,2);
 assert.equal((await H.post(boss,'admin/rescue',{id:two.find(r=>r.status==='wait').id,action:'approve',note:'ซ้ำ'})).status,409);assert.equal((await H.post(boss,'admin/rescue',{id:two.find(r=>r.status==='approved').id,action:'reject',note:'ข้อมูลไม่ตรง'})).status,200);
 const r=await check(t);assert.deepEqual([r.status,r.note],['rejected','ข้อมูลไม่ตรง']);assert.deepEqual((await H.get(boss,'admin/log')).rows.slice(0,2).map(x=>x.action),['rescueno','rescueok']);
});
test('คำขอถมไม่ได้ เครื่องที่ล็อกอินอยู่ยื่นได้เสมอ และคำขอเก่าหมดอายุ',async()=>{
 const c=await H.player('Flood'),R=await Promise.all(Array.from({length:C.WAITING+3},()=>ask(anon(),'Flood')));assert.equal(R.filter(r=>r.status===201).length,C.WAITING);const k=await ask(c,'Flood');assert.equal(k.status,201);assert.equal((await rows()).filter(r=>r.name==='Flood'&&r.known).length,1);
 await S.db.prepare('UPDATE recoveries SET at=? WHERE status=?').bind(Date.now()-(C.EXPIRE+1)*864e5,'wait').run();assert.equal((await check(k.ticket)).status,'expired');assert.ok(!(await rows()).some(r=>r.name==='Flood'));assert.ok((await H.get(boss,'admin/rescues?all=1')).rows.some(r=>r.status==='expired'));
});
test('คำขอผิดรูป บัญชีผู้ดูแล บัญชีที่ระงับ และคนไม่มีสิทธิ์',async()=>{
 const c=await H.player('Plain');assert.equal((await ask(anon(),'Nobody')).status,404);assert.equal((await ask(anon(),'Boss')).status,403);assert.equal((await ask(anon(),'Plain','x')).status,400);
 for(const p of['สั้น','x'.repeat(C.MAX+1),'รหัสของฉันคือ ABCDE-FGHJK-LMNPQ-RSTUV นะ'])assert.equal((await ask(anon(),'Plain',B,{proof:p})).status,400);assert.equal((await check('AAAAA-AAAAA-AAAAA-AAAAA')).status,404);
 const t=(await ask(anon(),'Plain')).ticket;for(const p of['admin/rescues'])assert.equal((await H.get(c,p)).status,401);assert.equal((await H.post(c,'admin/rescue',{id:1,action:'approve',note:'abc'})).status,401);
 await rule('Plain');await ripe('Plain');await S.db.prepare("UPDATE players SET banned_at=1 WHERE name='Plain'").run();assert.equal((await check(t)).status,403);
});
