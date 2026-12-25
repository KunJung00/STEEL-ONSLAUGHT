/* เพื่อนสองฝ่าย แชต บล็อก และรายงาน บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {serve} from '../tools/dev.mjs';
import {bind} from './helpers/room.mjs';
import '../js/support-core.js';
import '../js/social-core.js';

const C=globalThis.SocialCore,key='a'.repeat(64);let S,H,boss;
before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);boss=await H.player('Boss');await S.db.prepare("UPDATE players SET admin=1 WHERE name='Boss'").run();await H.post(boss,'admin/login',{name:'Boss',key});});after(()=>S.mf.dispose());
const idOf=async c=>(await S.db.prepare('SELECT id FROM players WHERE name=?').bind(c.name).first()).id;
const do_=(c,action,d)=>H.post(c,'friend',{action,name:d.name}),say=(c,d,text,nonce=randomUUID())=>H.post(c,'dm',{name:d.name,text,nonce}),read=(c,d)=>H.get(c,'dm?name='+d.name),count=async(t,w='1')=>(await S.db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${w}`).first()).n;
const pals=async(a,b)=>{await do_(a,'add',b);assert.equal((await do_(b,'accept',a)).result,'friend');};
const pair=async n=>{const L=[await H.player(n+'A'),await H.player(n+'B')];await pals(...L);return L;};

test('เป็นเพื่อนเมื่อทั้งสองฝ่ายตกลงเท่านั้น',async()=>{
 const a=await H.player('AskA'),b=await H.player('AskB'),r=await do_(a,'add',b);assert.deepEqual([r.result,r.outgoing,r.friends],['sent',['AskB'],[]]);assert.equal((await say(a,b,'hi')).code,'friend');
 assert.deepEqual((await H.get(b,'friends')).incoming.map(p=>p.name),['AskA']);assert.equal((await do_(a,'accept',b)).code,'gone');
 await do_(b,'decline',a);assert.deepEqual((await H.get(a,'friends')).outgoing,[]);await do_(a,'add',b);await do_(a,'cancel',b);assert.equal((await do_(b,'accept',a)).code,'gone');
 await do_(a,'add',b);assert.equal((await do_(b,'add',a)).result,'friend');for(const c of[a,b])assert.equal((await H.get(c,'friends')).friends.length,1);assert.equal(await count('friend_requests',`from_id=${await idOf(a)} OR to_id=${await idOf(a)}`),0);
 await do_(b,'remove',a);assert.equal((await H.get(a,'friends')).friends.length,0);assert.equal((await say(a,b,'hi')).status,403);
 assert.equal((await do_(a,'add',a)).status,400);assert.equal((await do_(a,'add',{name:'Nobody1'})).status,404);for(const x of['constructor','__proto__',null])assert.equal((await do_(a,x,b)).status,400);assert.equal((await H.get({jar:''},'friends')).status,401);
});
test('ส่ง อ่าน นับข้อความใหม่ ส่งซ้ำได้ข้อความเดียว และคนนอกอ่านไม่ได้',async()=>{
 const[a,b]=await pair('Talk'),x=await H.player('TalkX'),n=randomUUID();await Promise.all([1,2,3].map(()=>say(a,b,' สวัสดี\r\nครับ ',n)));
 const r=await read(b,a);assert.deepEqual(r.rows.map(m=>[m.mine,m.text]),[[0,'สวัสดี\nครับ']]);assert.equal((await H.get(b,'friends')).friends[0].unread,1);assert.equal((await H.get(a,'friends')).friends[0].unread,0);
 await H.post(b,'dm/seen',{name:a.name,id:9e9});assert.equal((await H.get(b,'friends')).friends[0].unread,0);await say(a,b,'อีก');assert.equal((await H.get(b,'friends')).friends[0].unread,1);
 assert.equal((await read(x,a)).status,403);await pals(x,a);assert.deepEqual((await read(x,a)).rows,[]);
 for(const t of['','x'.repeat(C.MAX+1),'4242 4242 4242 4242','ABCDE-FGHJK-LMNPQ-RSTUV'])assert.equal((await say(a,b,t)).status,400);assert.equal((await say(a,b,'ok','x')).status,400);
});
test('จำกัดจำนวน แม้ส่งพร้อมกัน และข้อความเก่าหายไป',async()=>{
 const[a,b]=await pair('Spam'),R=await Promise.all(Array.from({length:C.MINUTE+5},(_,i)=>say(a,b,'m'+i)));assert.equal(R.filter(r=>r.status===201).length,C.MINUTE);assert.equal(R.filter(r=>r.status===429).length,5);
 await S.db.prepare('UPDATE messages SET at=1 WHERE from_id=?').bind(await idOf(a)).run();assert.deepEqual((await read(b,a)).rows,[]);await say(a,b,'ใหม่');await new Promise(r=>setTimeout(r,200));assert.equal(await count('messages','at=1'),0);
});
test('บล็อก: เลิกเป็นเพื่อน คำขอใหม่ไม่ถึง และผู้ส่งไม่รู้',async()=>{
 const[a,b]=await pair('Block');assert.deepEqual((await do_(b,'block',a)).blocks,['BlockA']);assert.equal((await say(a,b,'hi')).status,403);assert.equal((await do_(a,'add',b)).result,'sent');assert.deepEqual((await H.get(b,'friends')).incoming,[]);
 assert.equal((await do_(b,'accept',a)).status,409);assert.equal((await do_(b,'add',a)).code,'blocked');await do_(b,'unblock',a);assert.equal((await do_(b,'add',a)).result,'friend');
});
test('เพดานเพื่อนและคำขอ ไม่เหลือเพื่อนฝ่ายเดียว',async()=>{
 const a=await H.player('FullA'),b=await H.player('FullB'),c=await H.player('FullC'),A=await idOf(a),ids=[];for(let i=0;i<C.FRIENDS;i++)ids.push((await S.db.prepare("INSERT INTO players (name,name_key,salt,pass,recovery,state,created_at) VALUES (?1,?1,'','','','{}',0) RETURNING id").bind('bulk'+i).first()).id);
 await S.db.batch(ids.slice(1).flatMap(i=>[S.db.prepare('INSERT INTO friends VALUES (?,?)').bind(A,i),S.db.prepare('INSERT INTO friends VALUES (?,?)').bind(i,A)]));
 for(const d of[b,c])await do_(d,'add',a);const R=await Promise.all([b,c].map(d=>do_(a,'accept',d)));assert.deepEqual(R.map(r=>r.status).sort(),[200,409]);assert.equal(await count('friends','player_id='+A),C.FRIENDS);assert.equal(await count('friends f','NOT EXISTS (SELECT 1 FROM friends b WHERE b.player_id=f.friend_id AND b.friend_id=f.player_id)'),0);
 const B=await idOf(b);await S.db.batch(ids.slice(0,C.PENDING).map(i=>S.db.prepare('INSERT INTO friend_requests VALUES (?,?,0)').bind(B,i)));assert.equal((await do_(b,'add',boss)).code,'pending');
});
test('รายงาน: แนบข้อความจริงของอีกฝ่าย บล็อกให้ และผู้ดูแลเห็นเฉพาะส่วนนั้น',async()=>{
 const[a,b]=await pair('Rep');assert.equal((await H.post(b,'dm/report',{name:a.name})).code,'empty');await say(a,b,'คำหยาบ');await say(b,a,'ของฉันเอง');const r=await H.post(b,'dm/report',{name:a.name,text:'แต่งเอง'});assert.deepEqual([r.status,r.blocks],[200,['RepA']]);
 await H.post(b,'dm/report',{name:a.name});const L=await H.get(boss,'admin/reports');assert.deepEqual([L.total,L.rows[0].target,L.rows[0].from,L.rows[0].text.map(m=>m.text)],[1,'RepA','RepB',['คำหยาบ']]);assert.equal((await H.get(boss,'admin/overview')).reports,1);assert.equal((await H.get(b,'admin/reports')).status,401);
 assert.equal((await H.post(boss,'admin/report',{id:L.rows[0].id})).status,200);assert.equal((await H.post(boss,'admin/report',{id:L.rows[0].id})).status,409);assert.equal((await H.get(boss,'admin/reports')).total,0);assert.equal((await H.get(boss,'admin/reports?all=1')).total,1);
});
test('ลบบัญชีแล้วเพื่อน แชต และรายงานหายไปด้วย',async()=>{
 const[a,b]=await pair('Del');await say(a,b,'ลาก่อน');await H.post(b,'dm/seen',{name:a.name,id:9e9});await H.post(b,'dm/report',{name:a.name});const id=await idOf(a);assert.equal((await H.post(a,'delete',{key})).status,200);
 for(const[t,w]of[['messages',`from_id=${id} OR to_id=${id}`],['chat_reads',`player_id=${id} OR friend_id=${id}`],['blocks',`target_id=${id}`],['reports',`target_id=${id}`],['friends',`player_id=${id} OR friend_id=${id}`]])assert.equal(await count(t,w),0,t);assert.equal((await H.get(b,'friends')).status,200);
});
test('ย้ายข้อมูลเดิม: เพิ่มฝ่ายเดียวกลายเป็นคำขอ เพิ่มกันสองฝ่ายเป็นเพื่อนต่อ',()=>{
 const db=new DatabaseSync(':memory:'),dir=new URL('../migrations/',import.meta.url),F=fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort();for(const f of F.filter(f=>f<'0006'))db.exec(fs.readFileSync(new URL(f,dir),'utf8'));
 for(let i=1;i<5;i++)db.prepare("INSERT INTO players (id,name,name_key,salt,pass,recovery,state,created_at) VALUES (?,?,?,'','','','{}',0)").run(i,'p'+i,'p'+i);db.exec('INSERT INTO friends VALUES (1,2),(2,1),(1,3),(4,1)');db.exec(fs.readFileSync(new URL('0006_social.sql',dir),'utf8'));
 const all=q=>db.prepare(q).all().map(r=>Object.values(r));assert.deepEqual(all('SELECT player_id,friend_id FROM friends ORDER BY 1'),[[1,2],[2,1]]);assert.deepEqual(all('SELECT from_id,to_id FROM friend_requests ORDER BY 1'),[[1,3],[4,1]]);
});
