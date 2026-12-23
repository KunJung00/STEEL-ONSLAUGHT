/* เงิน สัญญาจ้าง แต้มยศ และรอบรบ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const {GachaConfig:C,GachaCore:K,UNITS}=vm.runInNewContext(read('sim.js')+read('gacha-core.js').replace("'use strict';",'')+';({GachaConfig,GachaCore,UNITS})',{crypto:globalThis.crypto});
const NOW=C.epoch+36e5,plain=v=>JSON.parse(JSON.stringify(v)),T=t=>UNITS.find(u=>u.tier===t);
function make(patch={}){let disk=plain({...K.fresh(),...patch});const clock={t:NOW};return{clock,get disk(){return disk;},p:K.localProvider({read:()=>plain(disk),write:s=>{disk=plain(s);return true;},now:()=>clock.t,rng:()=>.5})};}
const code=(fn,c)=>assert.throws(fn,e=>e.code===c);
const fight=(g,win,o={})=>{const{id}=g.p.request('start',{army:o.army||[T(1).name],bet:o.bet});g.clock.t+=6e4;return g.p.request('finish',{id,win,late:o.late});};

test('ชนะและแพ้ได้เงิน เพชร และแต้มตามตาราง แต้มไม่ติดลบ',()=>{
 const g=make();let r=fight(g,true);assert.deepEqual([r.cash,r.gem,r.pts],[500,160,20]);r=fight(g,false);assert.deepEqual([r.cash,r.gem,r.pts],[200,60,-20]);
 assert.equal(fight(g,false).pts,0);assert.deepEqual([g.disk.pts,g.disk.cash,g.disk.battles],[0,900,3]);
 const b=make({pts:200});assert.equal(fight(b,true,{bet:true,late:true}).pts,30);assert.equal(fight(b,true,{bet:true}).pts,20);assert.equal(fight(b,false,{bet:true}).pts,-20);assert.equal(fight(b,false,{bet:true,late:true}).pts,-40);assert.equal(fight(b,false,{late:true}).pts,-20);
});
test('ผลรบใช้ได้ครั้งเดียว ต้องเป็นรอบที่เริ่มไว้ และไม่เร็วผิดปกติ',()=>{
 const g=make();code(()=>g.p.request('finish',{id:1,win:true}),'battle');const{id}=g.p.request('start',{army:['Ridge']});
 code(()=>g.p.request('finish',{id,win:true}),'battle');g.clock.t+=6e4;code(()=>g.p.request('finish',{id:id+1,win:true}),'battle');g.p.request('finish',{id,win:true});code(()=>g.p.request('finish',{id,win:true}),'battle');assert.equal(g.disk.cash,500);
});
test('ออกกลางคันเสียแต้มครั้งเดียว ทั้งกดออกและปิดหน้าไป',()=>{
 const g=make({pts:100});g.p.request('start',{army:['Ridge']});assert.equal(g.p.request('quit').pts,-20);assert.equal(g.p.request('quit').pts,0);
 g.p.request('start',{army:['Ridge'],bet:true});assert.equal(g.p.request('start',{army:['Ridge']}).quit,-40);assert.equal(g.disk.pts,40);assert.equal(g.p.request('forfeit').pts,0-20);assert.equal(g.disk.cash,0);
});
test('สัญญาลดคนละหนึ่งต่อรอบ หมดแล้วลงรบไม่ได้ จ่ายเงินเดือนแล้วลงได้',()=>{
 const u=T(3),g=make({cash:C.contract.wage[3]});for(let i=C.contract.free;i>0;i--){assert.equal(K.matches(g.disk,u),i);fight(g,false,{army:[u.name,u.name,T(1).name]});}
 assert.equal(K.matches(g.disk,u),0);const old=plain(g.disk);code(()=>g.p.request('start',{army:[u.name]}),'contract');assert.deepEqual(g.disk,old);
 assert.equal(g.p.request('pay',{name:u.name}).left,C.contract.add);assert.equal(old.cash-g.disk.cash,C.contract.wage[3]);fight(g,true,{army:[u.name]});assert.equal(K.matches(g.disk,u),C.contract.add-1);
});
test('จ่ายเงินเดือนต้องมีเงินพอ ไม่เกินเพดาน และระดับ 1 ไม่จำกัด',()=>{
 const g=make({cash:0});code(()=>g.p.request('pay',{name:T(5).name}),'cash');for(const name of[T(1).name,'constructor',undefined])code(()=>g.p.request('pay',{name}),'item');
 const r=make({cash:1e6});for(;;){try{r.p.request('pay',{name:T(2).name});}catch(e){assert.equal(e.code,'full');break;}}assert.ok(K.matches(r.disk,T(2))<=C.contract.max);
 assert.equal(K.matches(g.disk,T(1)),Infinity);for(let i=0;i<30;i++)fight(g,false);
});
test('กองทัพที่แต่งขึ้นถูกปฏิเสธ',()=>{const g=make();for(const army of[undefined,[],'Ridge',['Nobody'],[null],Array(201).fill('Ridge')])code(()=>g.p.request('start',{army}),'army');});
test('ซื้อตั๋วด้วยเงิน',()=>{const g=make({cash:4999});g.p.request('buy',{id:'cash10'});assert.deepEqual([g.disk.cash,g.disk.ticket],[499,20]);const gem=g.disk.gem;code(()=>g.p.request('buy',{id:'cash1'}),'cash');assert.equal(g.disk.gem,gem);});
test('ยศเรียงตามแต้ม และข้อมูลรุ่นเก่าหรือเสียใช้ต่อได้',()=>{
 assert.equal(C.ranks[0][0],0);C.ranks.reduce((a,b)=>(assert.ok(b[0]>a[0]),b));assert.equal(K.rankOf(59).i,0);assert.equal(K.rankOf(60).i,1);assert.equal(K.rankOf(1e9).next,null);
 const old=K.fresh();for(const k of['cash','pts','contract','runs','run'])delete old[k];const s=K.clean({...plain(old),gem:7,contract:{Nobody:5,Ridge:9,[T(4).name]:999},run:{id:'x'}});
 assert.deepEqual([s.gem,s.cash,s.pts,s.run],[7,0,0,null]);assert.deepEqual(plain(s.contract),{[T(4).name]:C.contract.max});
});
