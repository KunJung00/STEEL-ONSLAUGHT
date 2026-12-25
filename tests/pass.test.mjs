/* Battle Pass: ขั้น รางวัลสองสาย การขึ้นรอบใหม่ และเงินจริงที่ต้องไม่กลายเป็นการสุ่ม */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/sim.js';
import '../js/rank-core.js';
import '../js/gacha-core.js';

const{GachaCore:K,GachaConfig:C,UNITS}=globalThis,P=C.pass,T0=C.epoch+36e5,DAY=864e5;
const make=(patch={},now=T0)=>K.today(K.clean({...K.fresh(),...patch}),now),act=(s,a,d,now=T0)=>K.act(s,a,d,now,Math.random),code=(f,c)=>assert.throws(f,e=>e.code===c),of=t=>UNITS.filter(u=>u.tier===t);
const wallet=s=>[s.cash,s.gem,s.ticket,s.token];

test('ค่ากลาง: ครบทุกขั้น และสายพรีเมียมไม่มีของที่ใช้สุ่มได้',()=>{
 assert.deepEqual(P.free.map(([l])=>l),Array.from({length:P.levels},(_,i)=>i+1));assert.equal(P.prem.at(-1)[0],P.levels);for(const[l,g]of P.prem){assert.ok(l<=P.levels);assert.ok(Object.keys(g).every(k=>k==='pick'||k==='look'),JSON.stringify(g));}
});
test('ได้ XP จากการรบกับคนและภารกิจประจำวันเท่านั้น',()=>{
 const s=make();act(s,'claim',{id:'login'});assert.equal(s.pass.xp,P.mission);K.versus.start(s,{army:['Ridge'],room:'Q1',map:'port'},T0);const r=K.versus.finish(s,{room:'Q1',foe:2,win:true},T0);assert.equal(s.pass.xp,P.mission+r.xp);
 const t=make({battles:10});act(t,'claim',{id:'war10'});assert.equal(t.pass.xp,0);for(const a of['passroll','passtake'])code(()=>act(s,a),'item');
});
test('รับรวดเดียวทุกขั้น รับซ้ำไม่ได้ ซื้อทีหลังได้ของพรีเมียมย้อนหลัง',()=>{
 const s=make({pass:{season:1,xp:P.xp*12+3}}),was=wallet(s);code(()=>act(make(),'passclaim'),'nopass');act(s,'passclaim');const sum=k=>P.free.filter(([l])=>l<=12).reduce((a,[,g])=>a+(g[k]||0),0);assert.deepEqual(wallet(s),[was[0]+sum('cash'),was[1]+sum('gem'),was[2]+sum('ticket'),was[3]]);
 code(()=>act(s,'passclaim'),'nopass');assert.deepEqual(s.pass.own,[]);const w=wallet(s);act(s,'passbuy');code(()=>act(s,'passbuy'),'pass');act(s,'passclaim');assert.deepEqual(wallet(s),[w[0],w[1]-P.gem,w[2],w[3]]);
 assert.deepEqual([s.pass.own,s.pass.due],[['frame-p1'],{2:2,3:1}]);act(s,'look',{frame:'frame-p1'});assert.equal(K.clean(s).look.frame,'frame-p1');code(()=>act(s,'look',{banner:'banner-p1'}),'look');code(()=>act(s,'look',{banner:'frame-p1'}),'look');assert.ok(K.passTone('frame-p1'));assert.equal(K.passTone('frame-1'),null);
});
test('เพชรจากการเติมซื้อพาสได้ แต่ของที่ได้แปลงเป็นตั๋วไม่ได้',()=>{
 const u=of(4)[0],s=make({gem:P.gem,gemPaid:P.gem,ticket:0,owned:{[u.name]:1},pass:{season:1,xp:P.xp*30,free:30}}),w=wallet(s);act(s,'passbuy');assert.deepEqual([s.gem,s.gemPaid],[0,0]);act(s,'passclaim');assert.deepEqual(wallet(s),[w[0],0,0,0]);
 const r=act(s,'passpick',{name:u.name});assert.ok(r.dup);assert.equal(s.owned[u.name],2);code(()=>act(s,'sell',{name:u.name}),'spare');code(()=>act(K.clean(s),'sell',{name:u.name}),'spare');
 code(()=>act(s,'passpick',{name:u.name}),'pick');code(()=>act(s,'passpick',{name:of(5)[0].name}),'pick');code(()=>act(s,'passpick',{name:'x'}),'item');for(let i=0;i<4;i++)act(s,'passpick',{name:of(2)[i].name});for(let i=0;i<2;i++)act(s,'passpick',{name:of(3)[i].name});assert.deepEqual(s.pass.due,{});code(()=>act(make({gem:P.gem-1}),'passbuy'),'gem');
});
test('ขึ้นรอบใหม่: ของที่ถึงขั้นแล้วเข้ากระเป๋าเอง ครั้งเดียว และเริ่มพาสใหม่',()=>{
 const next=T0+P.days*DAY,s=make({pass:{season:1,xp:P.xp*6,prem:1}}),w=wallet(s);assert.equal(K.passEnds(1),C.epoch+P.days*DAY);K.today(s,next);const n=wallet(s);assert.ok(n[0]>w[0]&&n[2]>w[2]);assert.deepEqual([s.pass.season,s.pass.xp,s.pass.prem,s.pass.free,s.pass.own,s.pass.due],[2,0,0,0,['frame-p1'],{2:1}]);
 K.today(s,next);assert.deepEqual(wallet(s),n);const old=K.fresh();delete old.pass;const o=K.today(K.clean(old),T0);assert.deepEqual([o.pass.season,o.pass.xp],[1,0]);
});
test('ข้อมูลเสียอ่านได้',()=>{for(const pass of[null,[],'x',{xp:-5,own:['frame-9','<b>',3,'fx-p1'],due:{9:1,2:'x'},free:999}]){const s=make({pass});assert.ok(s.pass.free<=P.levels);assert.ok(s.pass.own.every(v=>v==='fx-p1'));assert.deepEqual(s.pass.due,{});assert.ok(s.pass.xp>=0);}});
