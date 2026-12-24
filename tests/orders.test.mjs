/* คำสั่งระหว่างรบ: บุก ตรึง รวมยิง และคืนให้ AI (orderUnits ใน js/sim.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
const ctx=vm.createContext({console});
vm.runInContext(code+';this.X={CMD,MAPS,TYPES,POINTS,FIELD,setMap,newBattle,tick,release,botArmy,seeded,dist,openNear,canWalk,canHit,trail,orderUnits,orderBlocked,solid:()=>solid,cell,WALLS};',ctx);
const X=ctx.X;
const start=(type='cap',seed=5,map='desert',wager=false)=>{X.setMap(map,type);const r=X.seeded(seed);return X.newBattle(type,X.botArmy(r),X.botArmy(r),wager,seed);};
const tough=G=>{for(const u of G.units)u.def=1;return G;}; /* ไม่มีใครตาย ผลจึงไม่ขึ้นกับการสู้ */
const run=(G,until,each)=>{while(!G.over&&(G.clock||0)<until-1e-6){X.tick(G,.05);if(each)each(G);}};
const side=(G,s)=>G.units.filter(u=>u.side===s&&!u.t.vehicle),nos=L=>L.map(u=>u.no);

test('สั่งได้ทันทีตั้งแต่เริ่ม ไม่มีเวลารอ และคำสั่งล่าสุดมีผลเสมอ',()=>{
 const G=tough(start()),L=side(G,'att'),a=X.openNear(40,40),b=X.openNear(80,45);
 for(const p of[a,b,a,b])assert.ok(X.orderUnits(G,'att','go',nos(L),p.x,p.y));
 assert.ok(L.every(u=>u.cmd.x===b.x&&u.cmd.y===b.y));
 for(let i=0;i<300;i++){const p=X.openNear(30+i*7%60,30+i*11%60);X.orderUnits(G,'att',i%2?'go':'hold',nos(L),p.x,p.y);X.tick(G,.05);}
 X.orderUnits(G,'att','go',nos(L),b.x,b.y);const far=L.map(u=>X.dist(u,b)).reduce((s,v)=>s+v,0);run(G,G.clock+8);
 assert.ok(L.map(u=>X.dist(u,b)).reduce((s,v)=>s+v,0)<far*.8,'สั่งรัวแล้วยังเดิน');
});

test('บุกและตรึง: อยู่ที่จุดจนจบเกม แม้เป้าหมายเปลี่ยน ถอยเพราะเจ็บ หรือถูกชุบ',()=>{
 for(const[map,type]of[['desert','cap'],['city','base'],['forest','destroy'],['port','escort']])for(const s of['att','def']){
  const G=tough(start(type,7,map)),all=side(G,s),L=all.filter(u=>!u.t.heal).slice(0,8),calm=()=>L.forEach(u=>u.supp=0),A=X.POINTS[0],p=X.openNear(A.x+(s==='att'?-14:14),A.y);G.obj.hp=1e12;
  assert.ok(X.orderUnits(G,s,s==='att'?'go':'hold',nos(L),p.x,p.y));run(G,50,calm);
  const near=()=>L.filter(u=>!u.dead).every(u=>X.dist(u,p)<=X.CMD.hold+1);
  assert.ok(near(),`${map} ${s} ถึงจุด`);assert.ok(L.every(u=>u.cmd.k==='hold'));
  G.idx=1;run(G,60,calm);assert.ok(near(),`${map} ${s} หลังเปลี่ยนเป้าหมาย`);
  L[0].hp=L[0].max*.2;L[0].flee=6;L[0].fled=true;L[1].dead=.001;run(G,64,calm);
  Object.assign(L[1],{dead:0,hp:L[1].max*.3,revived:true,x:p.x+12,y:p.y});if(X.solid()[X.cell(L[1].x,L[1].y)])Object.assign(L[1],X.openNear(L[1].x,L[1].y));
  run(G,95,calm);if(!G.over)assert.ok(near(),`${map} ${s} หลังถอยและถูกชุบ`);
 }
});

test('คืนให้ AI มีผลเฉพาะคนที่เลือก คนอื่นทำคำสั่งเดิม',()=>{
 const G=tough(start()),L=side(G,'att'),p=X.openNear(45,40);
 assert.equal(X.orderUnits(G,'att','ai',nos(L)),false,'ไม่มีใครถูกสั่ง');
 X.orderUnits(G,'att','hold',nos(L),p.x,p.y);const out=L.slice(0,3);assert.ok(X.orderUnits(G,'att','ai',nos(out)));
 assert.ok(out.every(u=>!u.cmd));run(G,30);assert.ok(L.slice(3).every(u=>u.cmd&&u.cmd.x===p.x));
});

test('คนที่ไปจุดเดียวกันไม่ยืนซ้อนกัน แม้สั่งคนละครั้ง',()=>{
 for(const m of X.MAPS){const G=tough(start('cap',9,m.id)),L=side(G,'def'),A=X.openNear(X.POINTS[0].x,X.POINTS[0].y);
  X.orderUnits(G,'def','hold',nos(L.slice(0,6)),A.x,A.y);X.orderUnits(G,'def','go',nos(L.slice(6)),A.x,A.y);
  for(const a of L)for(const b of L)if(a!==b)assert.ok(Math.hypot(a.cmd.sx-b.cmd.sx,a.cmd.sy-b.cmd.sy)>1.3,m.id);
  for(const u of L)assert.ok(!X.solid()[X.cell(u.cmd.sx,u.cmd.sy)]&&Math.hypot(u.cmd.sx-A.x,u.cmd.sy-A.y)<=X.CMD.hold);}
});

test('รวมยิง: ยิงเป้าที่สั่งก่อน เป้าล้มแล้วกลับไปทำคำสั่งเดิม และสั่งก่อนเห็นไม่ได้',()=>{
 const G=tough(start()),L=side(G,'att');assert.equal(X.orderUnits(G,'att','fire',nos(L),1),false,'ยังไม่ปะทะ');
 const p=X.openNear(X.POINTS[0].x,X.POINTS[0].y);X.orderUnits(G,'att','go',nos(L),p.x,p.y);
 let f=null;run(G,60,()=>{if(!f&&G.contact)f=side(G,'def').find(e=>L.filter(u=>X.canHit(u,e)&&u.tgt!==e).length>=2);if(f)G.over=true;});G.over=false;assert.ok(f);
 assert.ok(X.orderUnits(G,'att','fire',nos(L),f.no));const S=L.filter(u=>u.focus===f);assert.ok(S.length>=2);X.tick(G,.05);
 assert.ok(S.filter(u=>u.focus===f&&!u.flee).every(u=>u.tgt===f));f.hp=0;run(G,G.clock+1);assert.ok(L.every(u=>u.focus!==f));assert.ok(L.every(u=>u.cmd&&u.cmd.x===p.x),'จุดเดิมยังอยู่');
});

test('จุดที่เดินไม่ได้ คนของอีกฝ่าย และคนที่ล้ม สั่งไม่ได้',()=>{
 const G=start(),L=side(G,'att'),w=X.WALLS[0],x=(w[0]+w[1])/2,y=(w[2]+w[3])/2;
 assert.equal(X.orderUnits(G,'att','go',nos(L),x,y),false);assert.equal(X.orderUnits(G,'att','go',nos(L),-500,20),false);assert.ok(!L[0].cmd);
 const p=X.openNear(45,40);L[0].dead=1;assert.equal(X.orderUnits(G,'att','go',[L[0].no],p.x,p.y),false);
 assert.ok(X.orderUnits(G,'att','go',nos(L),p.x,p.y));assert.ok(!L[0].cmd&&side(G,'def').every(u=>!u.cmd));
 const t=X.trail(L[1],p.x,p.y);assert.ok(t.length>2);assert.ok(t.every(q=>!X.solid()[X.cell(q.x,q.y)]));
});

test('หน่วยสำรองสั่งได้ทันทีที่ออกมา และเลขทหารไม่ซ้ำ',()=>{
 const G=start('cap',3);G.reserve.att=[0,1,2];const n=side(G,'att').length;X.release(G,'att');const L=side(G,'att');
 assert.equal(L.length,n+3);assert.equal(new Set(nos(L)).size,n+3);const p=X.openNear(45,40);assert.ok(X.orderUnits(G,'att','hold',nos(L.slice(n)),p.x,p.y));assert.ok(L.slice(n).every(u=>u.cmd));
});

test('ผู้เล่นสั่งยึดพื้นที่ทั้งสองฝ่าย ช่วงต่อเวลายังจบ',()=>{
 for(const m of X.MAPS)for(const type of Object.keys(X.TYPES)){
  const G=start(type,13,m.id,true);run(G,400,()=>{if(G.n=(G.n||0)+1,G.n%100===1)for(const s of['att','def']){const P=type==='escort'?G.car:X.POINTS[Math.min(G.idx,1)],p=X.openNear(P.x,P.y);X.orderUnits(G,s,'hold',nos(side(G,s)),p.x,p.y);}});
  assert.ok(G.over,`${m.id} ${type} ไม่จบ`);}
});

test('บอตใช้คำสั่งชุดเดียวกัน และ seed เดิมให้ผลเดิม',()=>{
 let used=0;
 const sig=seed=>{const G=start('cap',seed);G.bot={att:true,def:true};while(!G.over){X.tick(G,.05);if(G.units.some(u=>u.cmd||u.focus))used++;}return JSON.stringify([G.winner,G.clock,G.units.map(u=>[u.x,u.y,u.hp])]);};
 for(const seed of[1,2,3])assert.equal(sig(seed),sig(seed));
 assert.ok(used>0,'ต้องมีบอตสั่งอย่างน้อยหนึ่งครั้ง');
});
