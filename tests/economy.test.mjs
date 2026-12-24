/* เงิน สัญญาจ้าง เลเวล และรอบรบ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const {GachaConfig:C,GachaCore:K,UNITS,MAPS}=vm.runInNewContext(read('sim.js')+read('rank-core.js').replace("'use strict';",'')+read('gacha-core.js').replace("'use strict';",'')+';({GachaConfig,GachaCore,UNITS,MAPS})',{crypto:globalThis.crypto});
const NOW=C.epoch+36e5,plain=v=>JSON.parse(JSON.stringify(v)),T=t=>UNITS.find(u=>u.tier===t);
function make(patch={}){let disk=plain({...K.fresh(),...patch});const clock={t:NOW};return{clock,get disk(){return disk;},edit(f){const s=K.today(K.clean(plain(disk)),clock.t),r=f(s);disk=plain(s);return r;},p:K.localProvider({read:()=>plain(disk),write:s=>{disk=plain(s);return true;},now:()=>clock.t,rng:()=>.5})};}
const code=(fn,c)=>assert.throws(fn,e=>e.code===c);
/* จบหนึ่งรอบแบบที่ worker/room.js ทำ คู่ต่อสู้ไม่ซ้ำหน้า นอกจากระบุ foe */
let room=0;
const start=(g,o)=>g.edit(s=>K.versus.start(s,{room:o.room,army:o.army||[T(1).name],bet:o.bet,map:o.map},g.clock.t));
const fight=(g,win,o={})=>{o={room:'Q'+(++room),foe:1000+room,...o};start(g,o);g.clock.t+=1000;return g.edit(s=>K.versus.finish(s,{room:o.room,foe:o.foe,win,late:o.late,quit:o.quit,rank:o.rank},g.clock.t));};

test('ชนะและแพ้ได้เงิน เพชร และ XP ตามตาราง ไม่กระทบแรงค์',()=>{
 const g=make();let r=fight(g,true);assert.deepEqual([r.cash,r.gem,r.xp],[500,160,100]);r=fight(g,false);assert.deepEqual([r.cash,r.gem,r.xp],[200,60,40]);
 assert.deepEqual([g.disk.xp,g.disk.cash,g.disk.battles],[140,700,2]);assert.deepEqual([g.disk.rank.rp,g.disk.rank.w,g.disk.rank.l],[0,0,0]);
 const b=make();assert.equal(fight(b,true,{bet:true,late:true}).xp,150);assert.equal(fight(b,true,{bet:true}).xp,100);assert.equal(fight(b,false,{bet:true}).xp,40);assert.equal(fight(b,false,{bet:true,late:true}).xp,0);assert.equal(fight(b,false,{late:true}).xp,40);
});
test('อีเวนต์ประจำสัปดาห์ให้ XP เพิ่มเฉพาะแผนที่นั้น และเลเวลขึ้นตาม XP',()=>{
 const e=K.eventAt(NOW).map,g=make();assert.ok(MAPS.some(m=>m.id===e));assert.equal(fight(g,true,{map:e}).xp,150);assert.equal(fight(g,true,{map:MAPS.find(m=>m.id!==e).id}).xp,100);assert.equal(fight(g,true,{map:'nope'}).xp,100);
 assert.deepEqual(plain(C.event.maps).sort(),plain(MAPS.map(m=>m.id)).sort());assert.notEqual(K.eventAt(NOW+7*864e5).map,e);
 assert.deepEqual(plain(K.levelOf(0)),{lv:1,at:0,next:200});assert.deepEqual(plain(K.levelOf(200)),{lv:2,at:0,next:250});assert.deepEqual(plain(K.levelOf(1e9)),{lv:100,at:0,next:null});const h=make({xp:190});assert.equal(fight(h,true).lv,2);
});
test('เบราว์เซอร์สั่งเริ่มหรือจบรอบเองไม่ได้ รบกับบอตจึงไม่ได้อะไรเลย',()=>{
 const g=make(),old=plain(g.disk);for(const a of['start','finish','quit','reward','versus'])code(()=>g.p.request(a,{army:['Ridge'],id:1,win:true}),'item');assert.deepEqual(g.disk,old);
});
test('ผลรบใช้ได้ครั้งเดียว และต้องเป็นรอบที่เริ่มไว้',()=>{
 const g=make(),end=room=>g.edit(s=>K.versus.finish(s,{room,foe:5,win:true},g.clock.t));assert.equal(end('Q1').cash,0);start(g,{room:'Q1'});assert.equal(end('Q2').cash,0);assert.equal(end('Q1').cash,500);assert.equal(end('Q1').cash,0);assert.equal(g.disk.cash,500);
});
test('เจอคนเดิมซ้ำ: รางวัลไม่เกิน 3 รอบ RP ไม่เกิน 2 นัดต่อวัน วันใหม่นับใหม่ และเลขผู้เล่นไม่ออกไปถึงเบราว์เซอร์',()=>{
 const g=make({rank:{...K.fresh().rank,season:1,n:5,rp:330}}),one=n=>fight(g,true,{foe:7,rank:{id:'R'+n,foe:6}}),L=[1,2,3,4].map(one);
 assert.deepEqual(L.map(r=>r.cash),[500,500,500,0]);assert.deepEqual(L.map(r=>!!r.rank),[true,true,false,false]);assert.deepEqual(L.map(r=>!!r.capped),[false,false,true,true]);assert.equal(g.disk.rank.w,2);assert.equal(g.disk.battles,3);
 assert.deepEqual(plain(K.worn(g.disk)),[7]);assert.ok(fight(g,true,{foe:8,rank:{id:'R9',foe:6}}).rank);const seen=K.pub(g.disk);assert.ok(!Object.keys(seen.daily.n).some(k=>k.includes(':')));assert.equal(seen.daily.n.win,4);
 g.clock.t+=864e5;assert.ok(one(10).rank);
});
test('ออกกลางคันไม่ได้อะไร และปิดรอบนั้นเลย',()=>{const g=make();assert.equal(fight(g,false,{quit:true}).cash,0);assert.deepEqual([g.disk.cash,g.disk.xp,g.disk.battles,g.disk.run],[0,0,0,null]);});
test('สัญญาลดคนละหนึ่งต่อรอบ หมดแล้วลงรบไม่ได้ จ่ายเงินเดือนแล้วลงได้',()=>{
 const u=T(3),g=make({cash:C.contract.wage[3],owned:{[u.name]:2}});for(let i=C.contract.free;i>0;i--){assert.equal(K.matches(g.disk,u),i);fight(g,false,{army:[u.name,u.name,T(1).name]});}
 assert.equal(K.matches(g.disk,u),0);const old=plain(g.disk);code(()=>start(g,{room:'Qx',army:[u.name]}),'contract');assert.equal(K.unfit(g.disk,[u.name]),'contract');assert.equal(K.unfit(g.disk,[u.name],true),'');assert.deepEqual(g.disk,old);
 assert.equal(g.p.request('pay',{name:u.name}).left,C.contract.add);assert.equal(old.cash-g.disk.cash,C.contract.wage[3]);fight(g,true,{army:[u.name]});assert.equal(K.matches(g.disk,u),C.contract.add-1);
});
test('จ่ายเงินเดือนต้องมีเงินพอ ไม่เกินเพดาน และระดับ 1 ไม่จำกัด',()=>{
 const g=make({cash:0,owned:{[T(5).name]:1}});code(()=>g.p.request('pay',{name:T(5).name}),'cash');for(const name of[T(1).name,'constructor',undefined])code(()=>g.p.request('pay',{name}),'item');
 const r=make({cash:1e6,owned:{[T(2).name]:1}});for(;;){try{r.p.request('pay',{name:T(2).name});}catch(e){assert.equal(e.code,'full');break;}}assert.ok(K.matches(r.disk,T(2))<=C.contract.max);
 assert.equal(K.matches(g.disk,T(1)),Infinity);for(let i=0;i<30;i++)fight(g,false);
});
test('ลงรบได้เฉพาะทหารที่มี T1 ใช้ได้เสมอ',()=>{
 for(const t of[2,3,4,5]){const u=T(t),g=make({cash:1e6,contract:{[u.name]:9}}),old=plain(g.disk);for(const army of[[u.name],[T(1).name,u.name]]){code(()=>start(g,{room:'Qx',army}),'owned');assert.equal(K.unfit(g.disk,army,true),'owned');};code(()=>g.p.request('pay',{name:u.name}),'owned');assert.deepEqual(g.disk,old);
  const h=make({owned:{[u.name]:1}});fight(h,true,{army:[u.name]});assert.equal(K.matches(h.disk,u),C.contract.free-1);}
 for(const u of UNITS.filter(u=>u.tier===1))fight(make(),true,{army:[u.name]});
});
test('กองทัพที่แต่งขึ้นถูกปฏิเสธ',()=>{const g=make();for(const army of[undefined,[],'Ridge',['Nobody'],[null],Array(201).fill('Ridge')])code(()=>g.edit(s=>K.versus.start(s,{army,room:'Qx'},NOW)),'army');});
test('ซื้อตั๋วด้วยเงิน',()=>{const g=make({cash:4999});g.p.request('buy',{id:'cash10'});assert.deepEqual([g.disk.cash,g.disk.ticket],[499,20]);const gem=g.disk.gem;code(()=>g.p.request('buy',{id:'cash1'}),'cash');assert.equal(g.disk.gem,gem);});
test('ข้อมูลรุ่นก่อนมีแรงค์: แต้มกลายเป็น XP และข้อมูลเสียใช้ต่อได้',()=>{
 const old=K.fresh();for(const k of['cash','xp','rank','look','contract','runs','run'])delete old[k];const s=K.clean({...plain(old),gem:7,pts:300,battles:10,contract:{Nobody:5,Ridge:9,[T(4).name]:999},run:{id:'x'}});
 assert.deepEqual([s.gem,s.cash,s.xp,s.run,s.rank.rp,s.look.avatar],[7,0,700,null,0,'']);assert.deepEqual(plain(s.contract),{[T(4).name]:C.contract.max});assert.equal(K.clean(plain(s)).xp,700);
});
test('โปรไฟล์ใช้ได้เฉพาะของที่ปลดล็อกแล้ว',()=>{
 const u=T(4).name,g=make();g.p.request('look',{avatar:T(1).name,region:'north'});assert.deepEqual([g.disk.look.avatar,g.disk.look.region],[T(1).name,'north']);
 for(const r of[{avatar:u},{frame:'frame-0'},{banner:'frame-0'},{region:'mars'},{region:'constructor'},{region:['north']},{frame:5},{x:1},{}])code(()=>g.p.request('look',r),'look');
 const h=make({owned:{[u]:1},rank:{...K.fresh().rank,season:1,top:15}});h.p.request('look',{avatar:u,frame:'frame-5',fx:'fx-5'});code(()=>h.p.request('look',{frame:'frame-6'}),'look');code(()=>h.p.request('look',{medal:'medal-1'}),'look');h.p.request('look',{frame:''});assert.equal(h.disk.look.frame,'');
});
test('ทหารระดับ 2 ขึ้นไปใส่ได้เท่าจำนวนใบ ระดับ 1 ไม่จำกัด',()=>{
 for(const n of[2,3,4,5]){const u=T(n),g=make({owned:{[u.name]:2}});assert.equal(K.unfit(g.disk,[u.name,u.name]),'');for(const free of[false,true])assert.equal(K.unfit(g.disk,[u.name,u.name,u.name],free),'copies');code(()=>start(g,{room:'Qx',army:[u.name,u.name,u.name]}),'copies');}
 assert.equal(K.unfit(make().disk,Array(50).fill(T(1).name)),'');
});
