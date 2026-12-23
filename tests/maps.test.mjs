/* ทดสอบแผนที่ทั้ง 4 โดยไม่เปิดเบราว์เซอร์: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
const load=()=>{const c=vm.createContext({console});vm.runInContext(code+';this.X={EVO,setStage,evolve,los,UNITS,MAPS,TYPES,LEG,setMap,carAt,field,cell,mid,crosses,waterAt,dist,inR,slotAt,newBattle,tick,release,botArmy,seeded,get s(){return{MAP,FIELD,GW,GH,solid,SPAWN,POINTS,SIDES,HIGHS,WALLS,COVER,WATER,BLOCK,PIECES,STAGE,SMOKE,WEATHER};}};',c);return c.X;};
const X=load(),SIZE={desert:[128,96],city:[96,128],forest:[160,112],port:[192,128]};
const each=(name,fn)=>{for(const id in SIZE)test(`${name}: ${id}`,()=>{X.setMap(id);fn(X.s,id);});};
/* ในตารางขนาด: ตัวแรกคือแนวซ้ายขวาของผัง City วางฐานบนล่าง แผนที่อื่นวางฐานซ้ายขวา */
each('ขนาดตรงกับที่กำหนด',(s,id)=>{const w=s.FIELD.x1-s.FIELD.x0,l=s.FIELD.y1-s.FIELD.y0;assert.deepEqual(id==='city'?[w,l]:[l,w],SIZE[id]);});
each('จุดเกิด จุดยึด และจุดรองเดินถึงกันได้หมด',s=>{
 const f=X.field(X.cell(s.POINTS[0].x,s.POINTS[0].y));
 for(const p of[...s.POINTS,...s.SIDES])assert.ok(f[X.cell(p.x,p.y)]<1e6,p.place);
 for(const side of['att','def'])for(let k=0;k<28;k++){const p=X.slotAt(side,k);assert.ok(X.inR(p.x,p.y,s.SPAWN[side],.01),`${side} ช่อง ${k} อยู่นอกจุดเกิด`);assert.ok(f[X.cell(p.x,p.y)]<1e6,`${side} ช่อง ${k}`);}
});
each('ระยะเดินจากฐานถึงจุด A เท่ากันสองฝ่าย',s=>{
 const f=X.field(X.cell(s.POINTS[0].x,s.POINTS[0].y)),d=k=>{const r=s.SPAWN[k];return f[X.cell((r[0]+r[1])/2,(r[2]+r[3])/2)];};
 assert.ok(Math.abs(d('att')-d('def'))<=d('att')*.05,`${d('att')} กับ ${d('def')}`);
});
each('ยิงข้ามจากจุดเกิดถึงจุดเกิดไม่ได้',s=>{
 const far=Math.max(...X.UNITS.map(u=>u.rng))*1.1; /* ระยะยิงบนที่สูงเพิ่ม 10% */
 for(let i=0;i<21;i++)for(let j=0;j<21;j++){const a=X.slotAt('att',i),b=X.slotAt('def',j);assert.ok(X.dist(a,b)>far||X.crosses(a,b,s.WALLS),`${i}-${j}`);}
});
each('ของในสนามไม่ซ้อนกันและไม่ออกนอกขอบ',s=>{
 const F=s.FIELD,P=s.PIECES;for(const[i,p]of P.entries()){const r=p.r;assert.ok(r[0]>=F.x0-.01&&r[1]<=F.x1+.01&&r[2]>=F.y0-.01&&r[3]<=F.y1+.01,p.skin);
  for(const q of P.slice(i+1))assert.ok(Math.min(r[1],q.r[1])-Math.max(r[0],q.r[0])<.01||Math.min(r[3],q.r[3])-Math.max(r[2],q.r[2])<.01,`${p.skin} ซ้อน ${q.skin}`);}
});
each('รถคุ้มกันไม่วิ่งทะลุสิ่งกีดขวางหรือลงน้ำ และจอดที่ A กับ B',s=>{
 for(let t=0;t<=X.LEG*2;t+=.25){const c=X.carAt(t);assert.ok(!s.BLOCK.some(r=>X.inR(c.x,c.y,r,.8)),`วินาที ${t}`);assert.ok(X.waterAt(c.x,c.y)<=0,`ลงน้ำ วินาที ${t}`);}
 assert.ok(X.dist(X.carAt(X.LEG-.001),s.POINTS[0])<3);assert.ok(X.dist(X.carAt(X.LEG*2),s.POINTS[1])<3);
});
test('ทุกแผนที่ ทุกภารกิจ รบจบในเวลา และไม่มีใครอยู่ในกำแพงหรือในน้ำ',()=>{
 for(const id in SIZE)for(const type of Object.keys(X.TYPES)){X.setMap(id);const r=X.seeded(11),G=X.newBattle(type,X.botArmy(r),X.botArmy(r),true,11);let n=0;
  while(!G.over){X.tick(G,.05);if(++n%20===0)for(const u of G.units)if(!u.dead)assert.ok(!X.s.solid[X.cell(u.x,u.y)],`${id} ${type}`);assert.ok(G.clock<420,`${id} ${type} ไม่จบ`);}}
});

/* ---------- สนามที่เปลี่ยนระหว่างรบ ---------- */
/* ทหารไม่เสียเลือด การรบจึงยาวพอให้ครบทุกช่วง */
const long=(id,seed=5)=>{X.setMap(id);const r=X.seeded(seed),G=X.newBattle('cap',X.botArmy(r),X.botArmy(r),false,seed);for(const u of G.units)u.def=1;return G;};
const run=(G,t,fn)=>{while(G.clock<t||!G.clock){G.idx=0;G.prog=0;X.tick(G,.05);if(fn)fn(G);assert.ok(!G.over);}};
each('สนามเปลี่ยนตามเวลา 40 65 และ 80 วินาที',(s,id)=>{
 const G=long(id),at={};run(G,82,g=>{for(const l of g.evo.log)at[l.k+l.state]??=g.clock;if(g.clock>40.1&&g.clock<64.9)assert.ok(g.evo.cond);if(g.clock>65.1||g.clock<39.9)assert.equal(g.evo.cond,null);});
 for(const[k,t]of Object.entries({'1warn':32,'1on':40,'1off':65,'2warn':72,'2on':80}))assert.ok(Math.abs(at[k]-t)<.11,`${k} ${at[k]}`);
 assert.equal(X.s.STAGE,1);
});
each('สนามช่วงสองสมมาตร ไม่ปิดทางเดิม และรอบใหม่กลับเป็นปกติ',s=>{
 const walls=s.WALLS.length,cut=s.PIECES.filter(p=>p.evo),turn=s.MAP.id==='forest',before=s.solid.slice();
 assert.ok(cut.length);for(const p of cut){const r=p.r,m=[...(turn?[120-r[1],120-r[0]]:[r[0],r[1]]),180-r[3],180-r[2]];assert.ok(cut.some(q=>q.r.every((v,i)=>Math.abs(v-m[i])<.01)),'ไม่มีคู่อีกฝั่ง');}
 X.setStage(1);const a=X.s;assert.equal(a.WALLS.length,walls-cut.length);for(let i=0;i<before.length;i++)assert.ok(before[i]||!a.solid[i]);
 for(let t=0;t<=X.LEG*2;t+=.5){const c=X.carAt(t);assert.ok(!a.BLOCK.some(r=>X.inR(c.x,c.y,r,.8)));}
 for(let i=0;i<21;i++)for(let j=0;j<21;j++){const p=X.slotAt('att',i),q=X.slotAt('def',j);/* หลังสนามเปลี่ยน มีแค่ซุ่มยิงที่ยิงข้ามถึงจุดเกิดได้ */const far=Math.max(...X.UNITS.filter(u=>u.role!=='snp').map(u=>u.rng))*1.1;assert.ok(X.dist(p,q)>far||X.crosses(p,q,a.WALLS));}
 long(s.MAP.id);const b=X.s;assert.equal(b.STAGE,0);assert.equal(b.WALLS.length,walls);assert.deepEqual([...b.solid],[...before]);
});
test('สภาพสนามชั่วคราวมีผลตามที่แจ้ง: ระยะยิงและความเร็ว',()=>{
 for(const[id,lim]of[['desert',.75],['port',45]]){const G=long(id);run(G,64,g=>{if(g.clock>40.6)for(const u of g.units)if(u.tgt)assert.ok(X.dist(u,u.tgt)<=(lim<1?u.t.rng*1.1*lim:lim)+4,`${id} ${X.dist(u,u.tgt)}`);});}
 const G=long('city');let old=new Map();run(G,64,g=>{if(g.clock>40.2)for(const u of g.units){const p=old.get(u);if(p&&!u.team)assert.ok(X.dist(u,p)<=u.spd*.8*.05+1.2);}old=new Map(g.units.map(u=>[u,{x:u.x,y:u.y}]));});
});
test('ควันบังสายตา 15 วินาที เกิดรอบละครั้ง และไม่ทำดาเมจ',()=>{
 for(const id of['desert','city','port']){const G=long(id),p=X.s.MAP.sites[0];G.evo.i=X.EVO.length;G.clock=10;const L=G.units.slice(0,2);for(const u of L){u.x=p.x;u.y=p.y;u.tgt=G.units.at(-1);}
  const hp=G.units.map(u=>u.hp);X.evolve(G,L);assert.ok(G.evo.smoke);assert.ok(!X.los({x:p.x,y:p.y-9},{x:p.x,y:p.y+9}));assert.deepEqual(G.units.map(u=>u.hp),hp);
  G.clock=25.1;X.evolve(G,L);assert.equal(G.evo.smoke,null);assert.equal(X.s.SMOKE,null);assert.equal(G.evo.log.filter(l=>l.k===3).length,1);}
});
test('ป่า: กลุ่มอ้อม 3 คนผ่านดงไม้ อีกฝ่ายส่งคนไปดักข้างนั้น',()=>{
 for(const[side,foe]of[['att','def'],['def','att']]){const G=long('forest'),p=X.s.MAP.sites[0];G.clock=10;for(const u of G.units)u.via=null;const L=G.units.filter(u=>u.side===side).slice(0,3);for(const u of L){u.x=p.x;u.y=p.y;u.via=p;}
  X.evolve(G,G.units);assert.equal(G.evo.hit.side,side);const out=G.units.filter(u=>u.side===foe&&u.via);assert.ok(out.length>=1);assert.ok(out.every(u=>(u.via.x<60)===(p.x<60)));}
});
/* ต่อเวลาโดยมีกำแพงคั่นในจุด: ต้องเดินหากันจนจบ ไม่ยืนนิ่งตลอดไป */
test('ต่อเวลาแล้วรบจบเสมอ แม้มีกำแพงคั่นในจุด',()=>{
 X.setMap('city');const id=X.UNITS.find(u=>u.kind==='Shield Guard').id;
 for(let k=0;k<6;k++){const G=X.newBattle('cap',{field:[id,id],reserve:[]},{field:[id,id],reserve:[]},true,900+k),A=X.s.POINTS[0];
  G.t=.01;G.units.forEach((u,i)=>{u.x=A.x-6+i%2;u.y=A.y+(u.side==='att'?-6:6);});
  let n=0;while(!G.over&&n++<20*180)X.tick(G,.05);assert.ok(G.over,'ค้างในช่วงต่อเวลา');}
});
