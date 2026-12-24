/* กติกากาชา: โอกาส การันตี การจ่าย คลัง และการกันคำสั่งที่ผิด */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const {GachaConfig:C,GachaCore:K,UNITS}=vm.runInNewContext(read('sim.js')+read('rank-core.js').replace("'use strict';",'')+read('gacha-core.js').replace("'use strict';",'')+';({GachaConfig,GachaCore,UNITS})',{crypto:globalThis.crypto});
const NOW=C.epoch+36e5,plain=v=>JSON.parse(JSON.stringify(v));
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
function make(patch={},rng=seeded(1),clock={t:NOW}){let disk=plain({...K.fresh(),...patch});return{clock,get disk(){return disk;},edit(f){const s=K.today(K.clean(plain(disk)),clock.t),r=f(s);disk=plain(s);return r;},p:K.localProvider({read:()=>disk&&plain(disk),write:s=>{disk=plain(s);return true;},now:()=>clock.t,rng})};}
const code=(fn,c)=>assert.throws(fn,e=>e.code===c);

test('ค่ากลางครบ โอกาสรวมเป็น 1 และทุกระดับมีทหาร',()=>{
 assert.ok(Math.abs(Object.values(C.rates).reduce((a,b)=>a+b,0)-1)<1e-9);
 for(const t in C.rates){assert.ok(UNITS.some(u=>u.tier===+t));assert.ok(C.duplicate[t]>0&&C.exchange.unit[t]>C.duplicate[t]);}
 for(const b of C.banners)for(let n=-2;n<12;n++){const at=C.epoch+(n+.5)*b.days*864e5,F=K.featured(b,at);assert.ok(F.some(u=>u.tier===5),b.id);assert.ok(F.length>=4,b.id);assert.equal(K.cycleOf(b,at),n);assert.ok(K.endsAt(b,at)>at);}
 assert.equal(new Set(C.missions.map(m=>m.id)).size,C.missions.length);
});
test('สุ่มทีละครั้ง 60,000 ครั้ง สัดส่วนตรงกับที่ประกาศ',()=>{
 const g=make({ticket:200000}),n={1:0,2:0,3:0,4:0,5:0};let feat=0,five=0,run=0,worst=0;
 const s=g.disk,rng=seeded(9);let st=s;const p=K.localProvider({read:()=>st,write:x=>{x.hist=[];st=x;return true;},now:()=>NOW,rng});
 for(let i=0;i<60000;i++){const r=p.request('summon',{banner:'recruit',count:1}).results[0];n[r.tier]++;run++;if(r.tier===5){worst=Math.max(worst,run);run=0;five++;if(r.featured)feat++;}}
 assert.ok(worst<=C.pity.at,`ห่างสุด ${worst}`);
 assert.ok(Math.abs(five/60000-K.effective())<.002,`${five/60000} ${K.effective()}`);
 for(const t of[1,2,3,4])assert.ok(Math.abs(n[t]/60000-C.rates[t])<.012,`T${t} ${n[t]/60000}`);
 /* T5 มี 5 คน เด่น 1 คน = 50% + 50%/5 */
 assert.ok(Math.abs(feat/five-.6)<.06,`${feat/five}`);
});
test('การันตีครบ 90 ครั้งพอดี และนับแยกตู้',()=>{
 const low=()=>0,g=make({ticket:500},low);
 for(let i=1;i<=90;i++){const r=g.p.request('summon',{banner:'elite',count:1}).results[0];assert.equal(r.tier,i===90?5:1,`ครั้งที่ ${i}`);assert.equal(r.forced,i===90);}
 assert.equal(g.disk.pity.elite,0);assert.equal(g.disk.pity.recruit||0,0);
});
test('ชุด 10 ครั้งได้ T3 ขึ้นไปอย่างน้อยหนึ่งใบเสมอ',()=>{
 for(let seed=0;seed<400;seed++){const r=make({},seeded(seed)).p.request('summon',{banner:'special',count:10}).results;assert.equal(r.length,10);assert.ok(r.some(x=>x.tier>=3));}
});
test('จ่ายตั๋วก่อน ใช้เพชรเมื่อยินยอม และไม่พอแล้วไม่มีอะไรเปลี่ยน',()=>{
 let g=make({ticket:10,gem:0});g.p.request('summon',{banner:'recruit',count:10});assert.equal(g.disk.ticket,1);
 g=make({ticket:4,gem:5000});let old=plain(g.disk);code(()=>g.p.request('summon',{banner:'recruit',count:10}),'ticket');assert.deepEqual(g.disk,old);
 g.p.request('summon',{banner:'recruit',count:10,gems:true});assert.deepEqual([g.disk.ticket,g.disk.gem],[0,5000-5*C.gemPerTicket]);
 g=make({ticket:0,gem:159});old=plain(g.disk);code(()=>g.p.request('summon',{banner:'recruit',count:1,gems:true}),'gem');assert.deepEqual(g.disk,old);
});
test('คำสั่งที่แต่งขึ้นถูกปฏิเสธ',()=>{
 const g=make(),old=plain(g.disk);
 for(const count of[0,-1,2,7,1e9,'constructor',undefined,NaN,'10'])code(()=>g.p.request('summon',{banner:'recruit',count}),'count');
 code(()=>g.p.request('summon',{banner:'x',count:1}),'banner');for(const a of['grant','constructor','__proto__'])code(()=>g.p.request(a,{}),'item');
 code(()=>g.p.request('exchange',{item:'toString'}),'item');assert.deepEqual(g.disk,old);
});
test('คนซ้ำได้เพิ่มอีกใบ คนใหม่ติดป้าย และประวัติจำกัดจำนวน',()=>{
 const g=make({ticket:1000}),own={};
 for(let i=0;i<30;i++)for(const r of g.p.request('summon',{banner:'recruit',count:10}).results){assert.equal(r.dup,!!own[r.unit.name]);own[r.unit.name]=(own[r.unit.name]||0)+1;}
 assert.deepEqual(g.disk.owned,own);assert.equal(g.disk.token,0);assert.equal(g.disk.hist.length,C.history);assert.equal(Object.keys(g.disk.unseen).length,Object.keys(own).length);
 g.p.request('seen');assert.deepEqual(g.disk.unseen,{});
});
test('แพ็คเกจ แลกเปลี่ยน และภารกิจ รับซ้ำไม่ได้ และเริ่มใหม่ในวันถัดไป',()=>{
 const g=make({token:1000,gem:0});g.p.request('buy',{id:'free'});code(()=>g.p.request('buy',{id:'free'}),'claimed');code(()=>g.p.request('buy',{id:'ten'}),'gem');
 g.p.request('exchange',{item:'Jade'});assert.equal(g.disk.owned.Jade,1);assert.equal(g.disk.token,100);code(()=>g.p.request('exchange',{item:'Jade'}),'claimed');code(()=>g.p.request('exchange',{item:'Raven'}),'token');
 g.p.request('claim',{id:'login'});code(()=>g.p.request('claim',{id:'login'}),'claimed');code(()=>g.p.request('claim',{id:'win'}),'goal');
 for(let i=0;i<2;i++)g.edit(s=>{K.versus.start(s,{army:['Ridge'],room:'Q'+i},g.clock.t);K.versus.finish(s,{room:'Q'+i,foe:i+1,win:true},g.clock.t);});g.p.request('claim',{id:'win'});assert.equal(g.disk.gem,60+C.battle.win.gem*2+160);assert.equal(g.disk.cash,C.battle.win.cash*2);
 g.clock.t+=864e5;g.p.request('buy',{id:'free'});g.p.request('claim',{id:'login'});code(()=>g.p.request('claim',{id:'win'}),'goal');
});
test('ข้อมูลที่เสียกลับเป็นค่าที่ใช้ได้ และบันทึกไม่ได้ก็ยังเล่นต่อได้',()=>{
 for(const bad of[null,5,'x',[],{v:9},{v:1,gem:-5,ticket:1.5,token:'9',owned:{Nobody:3,Jade:-1},hist:[null,{n:'zz'}],pity:{recruit:9999},daily:7}]){const s=K.clean(bad);assert.ok(s.gem>=0&&Number.isInteger(s.ticket)&&Number.isInteger(s.token));assert.equal(Object.keys(s.owned).length,0);assert.equal(s.hist.length,0);}
 const p=K.localProvider({read:()=>null,write:()=>false,now:()=>NOW,rng:seeded(3)});p.request('summon',{banner:'recruit',count:1});p.request('summon',{banner:'recruit',count:1});assert.equal(p.state().ticket,C.start.ticket-2);assert.equal(p.state().pulls,2);
});
test('ขายได้เฉพาะใบซ้ำ ใบสุดท้ายขายไม่ได้',()=>{
 const g=make({owned:{Jade:3},paid:{}}),tier=UNITS.find(u=>u.name==='Jade').tier;
 g.p.request('sell',{name:'Jade'});g.p.request('sell',{name:'Jade'});assert.deepEqual([g.disk.owned.Jade,g.disk.token],[1,2*C.duplicate[tier]]);
 code(()=>g.p.request('sell',{name:'Jade'}),'spare');code(()=>g.p.request('sell',{name:'Raven'}),'spare');code(()=>g.p.request('sell',{name:'toString'}),'item');
});
test('ใบซ้ำที่ได้เหรียญไปแล้วในข้อมูลรุ่นก่อน ขายซ้ำไม่ได้',()=>{
 const s=K.clean({v:1,owned:{Jade:4}});assert.equal(s.paid.Jade,3);assert.equal(K.spare(s,K.unit('Jade')),0);
 s.owned.Jade++;const again=K.clean(s);assert.equal(again.paid.Jade,3);assert.equal(K.spare(again,K.unit('Jade')),1);
});
