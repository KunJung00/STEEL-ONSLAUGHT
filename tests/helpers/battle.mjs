/* ทดสอบด้วยการรบเต็มรอบบนแผนที่เดียว แยกไฟล์ต่อแผนที่เพื่อให้รันพร้อมกัน */
import test from 'node:test';
import assert from 'node:assert/strict';
import {X,KINDS,long,run} from './maps.mjs';

export function battles(id){
for(const type of KINDS)test(`รบจบในเวลา และไม่มีใครอยู่ในกำแพงหรือในน้ำ: ${id} ${type}`,()=>{
 for(const seed of[11,12]){X.setMap(id,type);const r=X.seeded(seed),G=X.newBattle(type,X.botArmy(r),X.botArmy(r),true,seed);let n=0;
  while(!G.over){X.tick(G,.05);if(++n%20===0)for(const u of G.units)if(!u.dead)assert.ok(!X.s.solid[X.cell(u.x,u.y)],`${id} ${type}`);assert.ok(G.clock<420,`${id} ${type} ไม่จบ`);}}
});
for(const k of KINDS)test(`สนามเปลี่ยนตามเวลา 40 65 และ 80 วินาที: ${id} ${k}`,()=>{
 const G=long(id,5,k),at={};run(G,82,g=>{for(const l of g.evo.log)at[l.k+l.state]??=g.clock;if(g.clock>40.1&&g.clock<64.9)assert.ok(g.evo.cond);if(g.clock>65.1||g.clock<39.9)assert.equal(g.evo.cond,null);});
 for(const[n,t]of Object.entries({'1warn':32,'1on':40,'1off':65,'2warn':72,'2on':80}))assert.ok(Math.abs(at[n]-t)<.11,`${n} ${at[n]}`);
 assert.equal(X.s.STAGE,1);
});
/* ---------- ความเสียหายถาวร ---------- */
for(const k of KINDS)test(`ความเสียหายของฉาก: ไม่ย้อนกลับ ซ้ำได้เมื่อ seed เดิม ตรงกับการกีดขวาง และรอบใหม่เริ่มใหม่: ${id} ${k}`,()=>{
 const play=(id,k)=>{X.setMap(id,k);const r=X.seeded(21),G=X.newBattle(k,X.botArmy(r),X.botArmy(r),false,21),old=new Uint8Array(X.s.PIECES.length);assert.ok(G.world.state.every(v=>v===0));
  for(let n=1;!G.over;n++){X.tick(G,.05);/* ฉากพังจากระเบิดเท่านั้น จึงทิ้งระเบิดเองทุก 5 วินาที */if(n%100===0){const r=X.s.PIECES[n/100*7%X.s.PIECES.length].r;if(r)G.world.blast((r[0]+r[1])/2,(r[2]+r[3])/2,3,G.clock);}G.world.state.forEach((v,i)=>{assert.ok(v>=old[i],'กลับไปสภาพเดิม');old[i]=v;});}
  assert.ok(G.world.log.length<=X.s.PIECES.length*3);
  for(const l of G.world.log){assert.ok(X.DAMAGE.indexOf(l.to)>X.DAMAGE.indexOf(l.from));if(l.to!=='DESTROYED')assert.equal(l.collision,{W:'WALLS',C:'COVER'}[X.s.PIECES[l.i].k]);}
  G.world.state.forEach((v,i)=>{const p=X.s.PIECES[i];if(v===3)assert.ok(p.evo||p.t==='objective');if(p.evo)assert.equal(v===3,X.s.STAGE===1);
   assert.equal(G.world.collision(i),X.s.WALLS.includes(p.r)?'WALLS':X.s.COVER.includes(p.r)?'COVER':X.s.WATER.includes(p.r)?'WATER':null);});
  return JSON.stringify(G.world.log);};
 const a=play(id,k);assert.equal(a,play(id,k));assert.ok(JSON.parse(a).length>2);
});
}
