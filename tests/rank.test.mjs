/* กติกาแรงค์: ยศ RP นัดจัดอันดับ การป้องกัน และฤดูกาล */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8').replace("'use strict';",'');
const{RankConfig:C,RankCore:R,GachaCore:K}=vm.runInNewContext(read('sim.js')+read('rank-core.js')+read('gacha-core.js')+';({RankConfig,RankCore,GachaCore})',{crypto:globalThis.crypto});
const plain=v=>JSON.parse(JSON.stringify(v)),NOW=C.season.epoch+36e5,SEASON=C.season.days*864e5;
let n=0;const make=o=>Object.assign(R.roll(R.fresh(),NOW),o),ranked=(rp,o)=>make({n:C.placement.games,rp,...o}),play=(r,result,o={},now=NOW)=>R.apply(r,{id:'R'+n++,result,...o},now);

test('ยศมี 24 ขั้นเรียงขึ้นตลอด จาก Recruit III ถึง General I',()=>{
 assert.equal(R.FLOOR.length,24);R.FLOOR.reduce((a,b)=>(assert.ok(b>a),b));assert.equal(R.of(0).n,'Recruit III');assert.equal(R.of(1e9).n,'General I');assert.equal(R.of(1e9).next,null);
 R.FLOOR.forEach((f,i)=>{assert.equal(R.of(f).i,i);if(i)assert.equal(R.of(f-1).i,i-1);});assert.equal(new Set(R.FLOOR.map((_,i)=>R.at(i).n)).size,24);
});
test('นัดจัดอันดับ: ครบ 5 นัดจึงได้ยศ ชนะมากได้สูงกว่า เสมอไม่นับ',()=>{
 const got=[0,1,2,3,4,5].map(w=>{const r=make();for(let i=0;i<5;i++){assert.equal(R.placed(r),false);const k=play(r,i<w?'win':'loss');assert.equal(k.delta,0);assert.equal(k.to>=0,i===4);}return r.rp;});
 assert.deepEqual(got,plain(C.placement.table));const r=make();for(let i=0;i<9;i++)play(r,'draw');assert.deepEqual([r.n,r.d,R.placed(r)],[0,9,false]);
});
test('ชนะเลื่อนขั้น แพ้ลดขั้น และ RP ไม่ติดลบ',()=>{
 const f=R.FLOOR[9],r=ranked(f-10);let k=play(r,'win');assert.deepEqual([k.delta,k.from,k.to,r.shield],[25,8,9,C.shield]);
 const d=ranked(f+5);k=play(d,'loss');assert.deepEqual([k.delta,k.from,k.to],[-20,9,8]);const z=ranked(4);assert.equal(play(z,'loss').delta,-4);assert.equal(z.rp,0);
 k=play(ranked(500),'draw');assert.deepEqual([k.delta,k.from,k.to],[0,k.to,k.from]);
});
test('ป้องกันการตกขั้น 3 นัดหลังเลื่อน แล้วจึงตกได้ เสมอไม่ใช้สิทธิ์',()=>{
 const f=R.FLOOR[9],r=ranked(f-10);play(r,'win');play(r,'draw');for(let i=0;i<3;i++){play(r,'loss');assert.equal(r.rp,f);}assert.equal(r.shield,0);assert.equal(play(r,'loss').to,8);
});
test('คู่ต่อสู้ยศสูงกว่าได้มากกว่า เดิมพันเพิ่มทั้งสองทาง และมีเพดาน',()=>{
 assert.equal(R.pointsOf({result:'win',mine:5,foe:8}),31);assert.equal(R.pointsOf({result:'loss',mine:5,foe:8}),-14);assert.equal(R.pointsOf({result:'win',mine:23,foe:0}),15);assert.equal(R.pointsOf({result:'loss',mine:23,foe:0}),-30);
 assert.equal(R.pointsOf({result:'win',mine:3,foe:-1}),25);assert.equal(R.pointsOf({result:'win',mine:3,foe:3,bet:true}),35);assert.equal(R.pointsOf({result:'loss',mine:3,foe:3,bet:true}),-40);assert.equal(R.pointsOf({result:'draw',mine:0,foe:20,bet:true}),0);
});
test('ชนะติดต่อกันนับถูก และหยุดเมื่อไม่ชนะ',()=>{const r=ranked(300);for(const x of['win','win','win','loss','win','draw'])play(r,x);assert.deepEqual([r.streak,r.best,r.w,r.l,r.d],[0,3,4,1,1]);assert.deepEqual(plain(R.stats(r)),{all:6,rate:80});});
test('ฤดูกาลใหม่: เก็บประวัติ ลด RP เป็นฐาน และจัดอันดับใหม่',()=>{
 const r=ranked(1000,{w:10,l:5,top:15});R.roll(r,NOW+SEASON-2*36e5);assert.equal(r.season,1);R.roll(r,NOW+SEASON);assert.deepEqual([r.season,r.seed,r.rp,r.n,r.w,r.top],[2,600,0,0,0,15]);assert.deepEqual(plain(r.past),[{s:1,rp:1000,i:R.of(1000).i,w:10,l:5,d:0}]);
 for(let i=0;i<5;i++)play(r,'win',{},NOW+SEASON);assert.equal(r.rp,725);assert.ok(R.has(r,'medal-1'));assert.ok(!R.has(r,'medal-2'));
 const idle=make();R.roll(idle,NOW+SEASON*3);assert.deepEqual([idle.past.length,idle.season],[0,4]);assert.equal(R.endsAt(1),R.startsAt(2));
});
test('ฉากเลื่อนยศแสดงครั้งเดียวต่อขั้น และแสดงใหม่ถ้าตกแล้วกลับขึ้นมา',()=>{
 const r=ranked(R.FLOOR[9]-10,{seen:8,top:8});assert.equal(R.pending(r),null);play(r,'win');assert.deepEqual(plain(R.pending(r)),[8,9]);r.seen=9;r.shield=0;r.rp=R.FLOOR[9];play(r,'loss');assert.equal(R.pending(r),null);play(r,'win');assert.deepEqual(plain(R.pending(r)),[8,9]);
});
test('ของรางวัลปลดตามชั้นสูงสุดและไม่หายเมื่อตกขั้น',()=>{
 const r=ranked(0,{top:15});assert.ok(R.has(r,'frame-5')&&R.has(r,'fx-5')&&R.has(r,'banner-0'));for(const id of['frame-6','fx-4','frame--1','x','medal-','__proto__'])assert.ok(!R.has(r,id),id);assert.equal(R.rewardsAt(14,15).length,3);assert.equal(R.rewardsAt(15,16).length,0);
});
test('จับคู่กว้างขึ้นตามเวลา',()=>{assert.equal(R.gapAt(0),C.queue.gap);assert.ok(R.gapAt(1e4)>R.gapAt(1e3));assert.equal(R.gapAt(C.queue.any*1000),Infinity);});
test('RP คิดครั้งเดียวต่อห้อง แม้หนีไปเริ่มรอบอื่น และข้อมูลเสียอ่านได้',()=>{
 const s=K.today(K.fresh(),NOW),rank={id:'RX',foe:-1,bet:true};s.rank=ranked(500,{season:1});K.versus.start(s,{army:['Ridge'],room:'RX'},NOW);K.versus.start(s,{army:['Ridge'],room:'RY'},NOW);
 const a=K.versus.finish(s,{room:'RX',win:false,late:false,quit:true,rank},NOW),b=K.versus.finish(s,{room:'RX',win:false,late:false,quit:true,rank},NOW);assert.equal(a.rank.delta,-40);assert.equal(b.rank,undefined);assert.equal(s.rank.rp,460);assert.equal(s.run.room,'RY');
 const c=plain(R.clean({season:'x',rp:-5,n:99,pw:99,seen:77,top:1.5,past:[null,{s:1},{}],last:{}}));assert.deepEqual([c.season,c.rp,c.n,c.pw,c.seen,c.top,c.past.length,c.last],[0,0,5,5,-1,-1,1,'']);
});
