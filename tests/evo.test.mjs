/* ทดสอบสนามที่เปลี่ยนระหว่างรบ: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import {X,SIZE,KINDS,each,long,run} from './helpers/maps.mjs';

each('สนามช่วงสองไม่ปิดทางเดิม และรอบใหม่กลับเป็นปกติ',(s,id,k)=>{
 const walls=s.WALLS.length,cut=s.PIECES.filter(p=>p.evo),before=s.solid.slice();assert.ok(cut.length);
 X.setStage(1);const a=X.s;assert.equal(a.WALLS.length,walls-cut.length);for(let i=0;i<before.length;i++)assert.ok(before[i]||!a.solid[i]);
 for(let i=0;i<30;i++)for(let j=0;j<30;j++){const p=X.slotAt('att',i),q=X.slotAt('def',j);/* หลังสนามเปลี่ยน มีแค่ซุ่มยิงที่ยิงข้ามถึงจุดเกิดได้ */const far=Math.max(...X.UNITS.filter(u=>u.role!=='snp').map(u=>u.rng))*1.1;assert.ok(X.dist(p,q)>far||X.crosses(p,q,a.WALLS));}
 long(id,5,k);const b=X.s;assert.equal(b.STAGE,0);assert.equal(b.WALLS.length,walls);assert.deepEqual([...b.solid],[...before]);
});
test('สภาพสนามชั่วคราวมีผลตามที่แจ้ง: ระยะยิงและความเร็ว',()=>{
 for(const[id,lim]of[['desert',.75],['port',45]]){const G=long(id);run(G,64,g=>{if(g.clock>40.6)for(const u of g.units)if(u.tgt)assert.ok(X.dist(u,u.tgt)<=(lim<1?u.t.rng*1.1*lim:lim)+4,`${id} ${X.dist(u,u.tgt)}`);});}
 const G=long('city');let old=new Map();run(G,64,g=>{if(g.clock>40.2)for(const u of g.units){const p=old.get(u);if(p&&!u.team)assert.ok(X.dist(u,p)<=u.spd*.8*.05+1.2);}old=new Map(g.units.map(u=>[u,{x:u.x,y:u.y}]));});
});
test('ควันบังสายตา 15 วินาที เกิดรอบละครั้ง ไม่ทำดาเมจ และผูกกับสถานที่เดิมทุกภารกิจ',()=>{
 const near={desert:'wreck',city:'stall',forest:'ford'};
 for(const id in SIZE)for(const k of KINDS){X.setMap(id,k);const m=X.s.MAP;for(const p of m.sites){assert.ok(!near[id]||m.items.some(i=>i.t===near[id]&&X.dist(i,p)<8),`${id} ${k}`);assert.ok(X.inR(p.x,p.y,[X.s.FIELD.x0,X.s.FIELD.x1,X.s.FIELD.y0,X.s.FIELD.y1]));}}
 for(const id of['desert','city','port']){const G=long(id),p=X.s.MAP.sites[0];G.evo.i=X.EVO.length;G.clock=10;const L=G.units.slice(0,2);for(const u of L){u.x=p.x;u.y=p.y;u.tgt=G.units.at(-1);}
  const hp=G.units.map(u=>u.hp);X.evolve(G,L);assert.ok(G.evo.smoke);assert.ok(!X.los({x:p.x,y:p.y-9},{x:p.x,y:p.y+9}));assert.deepEqual(G.units.map(u=>u.hp),hp);
  G.clock=25.1;X.evolve(G,L);assert.equal(G.evo.smoke,null);assert.equal(X.s.SMOKE,null);assert.equal(G.evo.log.filter(l=>l.k===3).length,1);}
});
test('ป่า: กลุ่มอ้อม 3 คนผ่านท่าข้าม อีกฝ่ายส่งคนไปดักข้างนั้น',()=>{
 for(const[side,foe]of[['att','def'],['def','att']]){const G=long('forest'),p=X.s.MAP.sites[0];G.clock=10;for(const u of G.units)u.via=null;const L=G.units.filter(u=>u.side===side).slice(0,3);for(const u of L){u.x=p.x;u.y=p.y;u.via=p;}
  X.evolve(G,G.units);assert.equal(G.evo.hit.side,side);const out=G.units.filter(u=>u.side===foe&&u.via);assert.ok(out.length>=1);assert.ok(out.every(u=>(u.via.x<60)===(p.x<60)));}
});
/* ต่อเวลาโดยมีกำแพงคั่นในจุด: ต้องเดินหากันจนจบ ไม่ยืนนิ่งตลอดไป */
test('ต่อเวลาแล้วรบจบเสมอ แม้มีกำแพงคั่นในจุด',()=>{
 X.setMap('city','cap');const id=X.UNITS.find(u=>u.kind==='Shield Guard').id;
 for(let k=0;k<6;k++){const G=X.newBattle('cap',{field:[id,id],reserve:[]},{field:[id,id],reserve:[]},true,900+k),A=X.s.POINTS[0];
  G.t=.01;G.units.forEach((u,i)=>{u.x=A.x-6+i%2;u.y=A.y+(u.side==='att'?-6:6);});
  let n=0;while(!G.over&&n++<20*180)X.tick(G,.05);assert.ok(G.over,'ค้างในช่วงต่อเวลา');}
});
