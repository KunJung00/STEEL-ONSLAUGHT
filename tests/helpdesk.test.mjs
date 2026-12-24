/* ติดต่อเรา: แชตของผู้เล่น คำตอบของทีมงาน สิทธิ์ โควตา และข้อมูลที่ห้ามส่ง บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {serve} from '../tools/dev.mjs';
import {bind} from './helpers/room.mjs';
import '../js/support-core.js';

const C=globalThis.SupportCore,key='a'.repeat(64);let S,H,boss,fake,sent=[],code=204;
before(async()=>{fake=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{sent.push(JSON.parse(b));r.writeHead(code);r.end();});});await new Promise(r=>fake.listen(0,'127.0.0.1',r));S=await serve({assets:false,limits:false,vars:{DISCORD_WEBHOOK:`http://127.0.0.1:${fake.address().port}/hook`}});H=bind(S);boss=await H.player('Boss');await S.db.prepare("UPDATE players SET admin=1 WHERE name='Boss'").run();assert.equal((await H.post(boss,'admin/login',{name:'Boss',key})).status,200);});after(async()=>{await S.mf.dispose();fake.close();});
const say=(c,text,more={})=>H.post(c,'support',{text,topic:'bug',nonce:randomUUID(),...more}),idOf=async c=>(await S.db.prepare('SELECT id FROM players WHERE name=?').bind(c.name).first()).id;
const chat=async c=>H.get(boss,'admin/chat?id='+await idOf(c)),answer=async(c,b)=>H.post(boss,'admin/chat',{id:await idOf(c),last:(await chat(c)).last,...b});

test('ผู้เล่นส่ง ทีมงานตอบ ผู้เล่นอ่าน แล้วปิดเรื่อง',async()=>{
 const c=await H.player('Asker');assert.deepEqual((({status,rows,unread})=>[rows,unread])(await H.get(c,'support')),[[],0]);
 const r=await say(c,'  เกมค้าง\r\nตอนเริ่มรบ  ');assert.equal(r.rows[0].text,'เกมค้าง\nตอนเริ่มรบ');assert.equal(r.rows[0].staff,0);
 let L=await H.get(boss,'admin/support');assert.deepEqual([L.total,L.rows[0].name,L.rows[0].status],[1,'Asker','wait']);assert.equal((await H.get(boss,'admin/overview')).waiting,1);
 assert.equal((await answer(c,{text:'แก้แล้ว ลองใหม่ได้เลย'})).status,200);const v=await H.get(c,'support');assert.deepEqual([v.unread,v.rows.at(-1).staff,v.rows.at(-1).text],[1,1,'แก้แล้ว ลองใหม่ได้เลย']);
 assert.equal((await H.get(boss,'admin/support')).total,0);assert.equal((await H.get(boss,'admin/support?all=1')).total,1);
 await H.post(c,'support/seen',{id:9e9});assert.equal((await H.get(c,'support')).unread,0);assert.equal((await chat(c)).seen,v.rows.at(-1).id);
 assert.equal((await answer(c,{close:true})).status,200);assert.equal((await chat(c)).status,'closed');await say(c,'ยังไม่หาย');assert.equal((await chat(c)).status,'wait');
 const log=(await H.get(boss,'admin/log')).rows.map(x=>x.action);assert.deepEqual(log.slice(0,2),['chatclose','chat']);
});
test('ตอบหรือปิดทับข้อความที่ยังไม่ได้อ่านไม่ได้',async()=>{
 const c=await H.player('Racer');await say(c,'หนึ่ง');const old=(await chat(c)).last,id=await idOf(c);await say(c,'สอง');
 for(const b of[{text:'ตอบ'},{close:true}])assert.equal((await H.post(boss,'admin/chat',{id,last:old,...b})).status,409);assert.deepEqual([(await chat(c)).status,(await chat(c)).rows.length],['wait',2]);
});
test('ส่งซ้ำได้ข้อความเดียว และเห็นเฉพาะแชตของตัวเอง',async()=>{
 const a=await H.player('Twice'),b=await H.player('Other'),nonce=randomUUID();await Promise.all([1,2,3].map(()=>say(a,'ครั้งเดียว',{nonce})));
 assert.equal((await H.get(a,'support')).rows.length,1);assert.equal((await H.get(b,'support')).rows.length,0);
 for(const p of['admin/support','admin/chat?id=1'])assert.equal((await H.get(b,p)).status,401);assert.equal((await H.post(b,'admin/chat',{id:1,last:0,text:'x'})).status,401);assert.equal((await H.get({jar:''},'support')).status,401);
});
test('แนบได้เฉพาะรายการเติมเพชรของตัวเอง',async()=>{
 const a=await H.player('Payer'),b=await H.player('Thief');await H.post(a,'topup/buyer',{birth:'1990-01'});const o=(await H.post(a,'topup/create',{pack:'starter',amount:99,total:100,nonce:randomUUID()})).order.id;
 assert.equal((await say(b,'ของฉัน',{topic:'topup',order:o})).status,404);const r=await say(a,'เพชรไม่เข้า',{topic:'topup',order:o});assert.equal(r.rows[0].order,o);assert.equal((await chat(a)).rows[0].order,o);
});
test('จำกัดจำนวน แม้ส่งพร้อมกัน',async()=>{
 const c=await H.player('Spam'),R=await Promise.all(Array.from({length:10},(_,i)=>say(c,'m'+i)));assert.equal(R.filter(r=>r.status==='wait').length,C.MINUTE);assert.equal(R.filter(r=>r.status===429).length,10-C.MINUTE);
});
test('ไม่รับเลขบัตร รหัสกู้คืน ข้อความว่างหรือยาวเกิน และหัวข้อแปลก',async()=>{
 const c=await H.player('Leaky');for(const t of['','  \n ','x'.repeat(C.MAX+1),'บัตร 4242 4242 4242 4242','4242-4242-4242-4242','รหัส ABCDE-FGHJK-LMNPQ-RSTUV'])assert.equal((await say(c,t)).status,400,t.slice(0,30));
 for(const topic of['nope','__proto__',undefined])assert.equal((await say(c,'ok',{topic})).status,400);assert.equal((await say(c,'ok',{nonce:'x'})).status,400);
 for(const t of['TX-ABCDEFGHJKLMNPQR','เบอร์ 0812345678','เลขอ้างอิง 1234567890123456','ราคา 1,000 2,000 3,000'])assert.equal(C.bad(t),'',t);
});
test('ลบบัญชีแล้วแชตหายไปด้วย',async()=>{
 const c=await H.player('Leaver');await say(c,'ลาก่อน');const id=await idOf(c);assert.equal((await H.post(c,'delete',{key})).status,200);
 for(const t of['support','support_messages'])assert.equal((await S.db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE player_id=?`).bind(id).first()).n,0);
});
test('แจ้ง Discord ครั้งเดียวต่อเรื่อง ไม่มีชื่อหรือเนื้อหา และ Discord ล่มแชตยังส่งได้',async()=>{
 const wait=async n=>{for(let i=0;i<60&&sent.length<n;i++)await new Promise(r=>setTimeout(r,25));await new Promise(r=>setTimeout(r,150));return sent.length;};await wait(1e3);
 const c=await H.player('SecretName');sent=[];await say(c,'ความลับ @everyone');await say(c,'พิมพ์ต่อ');assert.equal(await wait(1),1);
 assert.equal(sent[0].content,'🟡 เกมมีปัญหา');const e=sent[0].embeds[0];assert.match(e.description,/\/admin#chat-\d+\)$/);assert.equal(e.fields[0].value,'`SecretName`');assert.ok(!/ความลับ|พิมพ์ต่อ|everyone/.test(JSON.stringify(sent)));assert.deepEqual(sent[0].allowed_mentions,{parse:[]});
 await say(c,'เรื่องเงิน',{topic:'topup'});assert.equal(await wait(2),2);assert.match(sent[1].content,/^🔴 ด่วน/);await say(c,'อีกที',{topic:'topup'});assert.equal(await wait(2),2);sent.pop();
 await answer(c,{text:'ตอบ'});await say(c,'กลับมาอีก');assert.equal(await wait(2),2);
 code=500;const d=await H.player('Down');assert.equal((await say(d,'ยังส่งได้')).rows.length,1);assert.equal((await H.post(boss,'admin/notify',{})).code,'discord');code=204;assert.equal((await H.post(boss,'admin/notify',{})).status,200);
 assert.equal((await H.post(c,'admin/notify',{})).status,401);
});
test('เว็บจริงรับเฉพาะ URL ของ Discord',async()=>{
 const{canNotify:ok}=await import('../worker/notify.js');for(const u of['https://discord.com/api/webhooks/123/ab-C_d','https://discordapp.com/api/webhooks/1/x'])assert.ok(ok({DISCORD_WEBHOOK:u}));
 for(const u of[undefined,'','http://127.0.0.1:1/x','https://discord.com.evil.test/api/webhooks/1/x','https://evil.test/?https://discord.com/api/webhooks/1/x'])assert.ok(!ok({DISCORD_WEBHOOK:u}));
});
