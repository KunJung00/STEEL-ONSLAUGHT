/* ความเสียหายของฉาก: ต้องมีระเบิดเท่านั้น */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const c=vm.createContext({console});vm.runInContext(fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8')+';this.X={setMap,newBattle,tick,botArmy,seeded,MAPS,TYPES,MatchWorldState,BLOCK,PIECES,UNITS};',c);const X=c.X;
test('ฉากเสียหายเฉพาะในรัศมีระเบิด ในก้าวที่ระเบิด หรือตอนสนามเปลี่ยน',()=>{
 const P=X.MatchWorldState.prototype,blast=P.blast;let now=[],n=0;P.blast=function(x,y,R,t){now.push([x,y,R]);blast.call(this,x,y,R,t);};
 for(const m of X.MAPS)for(const type of Object.keys(X.TYPES)){
  X.setMap(m.id,type);const r=X.seeded(4),a=X.botArmy(r),d=X.botArmy(r);a.cards=['air','arty','tank'];const G=X.newBattle(type,a,d,false,4);G.bot={att:true,def:true};let seen=0;
  while(!G.over){now=[];X.tick(G,.05);for(;seen<G.world.log.length;seen++){const l=G.world.log[seen];if(l.to==='DESTROYED')continue;n++;const q=X.PIECES[l.i].r;
   assert.ok(now.some(([x,y,R])=>Math.hypot(Math.max(q[0]-x,0,x-q[1]),Math.max(q[2]-y,0,y-q[3]))<=R*1.5),`${l.id} พังโดยไม่มีระเบิด`);assert.equal(l.t,G.clock);}}
 }
 P.blast=blast;assert.ok(n>50);
});
test('ทัพที่ไม่มีระเบิดเลย ฉากไม่เสียหายก่อนสนามเปลี่ยน',()=>{
 const id=k=>X.UNITS.find(u=>u.kind===k).id,f=Array(14).fill(id('Rifleman'));let shots=0;
 for(const m of X.MAPS){X.setMap(m.id,'cap');const G=X.newBattle('cap',{field:f,reserve:[],cards:[]},{field:f,reserve:[],cards:[]},false,2);while(!G.over&&!(G.clock>=79)){X.tick(G,.05);shots+=G.units.filter(u=>u.flash).length;}assert.equal(G.world.log.length,0);}
 assert.ok(shots>100);
});
test('ระเบิดลูกเดียวเห็นผลทันที และยังกีดขวางเท่าเดิม',()=>{
 X.setMap('city','cap');const none={field:[0],reserve:[],cards:[]},W=X.newBattle('cap',none,none,false,1).world,r=X.BLOCK[0],n=X.BLOCK.length,hit=()=>W.blast((r[0]+r[1])/2,(r[2]+r[3])/2,1,1);
 hit();assert.equal(W.state[r.i],1);hit();assert.equal(W.state[r.i],2);hit();assert.equal(W.state[r.i],2);assert.equal(X.BLOCK.length,n);
});
