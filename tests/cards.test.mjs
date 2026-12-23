/* รายชื่อทหาร ค่าสถานะ โบนัสทีม และข้อมูลที่การ์ดใช้ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const sim=vm.runInNewContext(read('sim.js')+';({UNITS,ROSTER,CLASSES,PACE,HIT,BLAST,makeUnit,newBattle,tick,ROLE,MIND_ROLE,mindRole,passiveOf})'),g=read('game.js');
const table=(from,to)=>vm.runInNewContext('('+g.slice(g.indexOf(`const ${from}=`)+from.length+7,g.indexOf(to,g.indexOf(`const ${from}=`)))+')');
const TIERS=table('TIERS',';\n/* ระดับที่ยังไม่มีแถว'),KIT=table('KIT',';\n'),GEAR=table('GEAR',';\n'),GUNS=table('GUNS',';\n'),BONUS=table('BONUS',';\n'),ICON=table('ICON',';\nfor(');

test('ทหารทุกคนมีระดับ ทีม บทบาท และความสามารถติดตัวครบ',()=>{
 for(const u of sim.UNITS){
  assert.ok(TIERS[u.tier],`${u.name}: TIERS`);assert.ok(KIT[u.team],`${u.name}: KIT`);assert.ok(BONUS[u.team],`${u.name}: BONUS`);assert.ok(GEAR[u.kind]&&GUNS[u.kind],`${u.name}: GEAR/GUNS`);assert.ok(u.nth<5,`${u.name}: ผ้าพันคอซ้ำ`);
  assert.ok(sim.ROLE[u.role]&&ICON[u.role]&&sim.MIND_ROLE[sim.mindRole(u)],`${u.name}: บทบาท`);
  const p=sim.passiveOf(u);assert.ok(p&&p.n&&!/undefined|NaN/.test(p.d(u)),`${u.name}: PASSIVE`);
 }
 assert.equal(new Set(sim.UNITS.map(u=>u.code)).size,sim.UNITS.length);
});
test('แต่ละระดับมีสี ลายมุมกรอบ และลายพื้นหลังไม่ซ้ำกัน',()=>{
 const T=Object.values(TIERS);for(const f of[t=>t.n,t=>t.c[1],t=>t.orn[0],t=>t.bg])assert.equal(new Set(T.map(f)).size,T.length);
});
/* ตารางตามที่ออกแบบ: tier, HP, ดาเมจ, ความเร็ว, ลดดาเมจ %, ราคา */
const SPEC={'Rifleman':[1,100,10,10,0,100],'Marksman':[1,80,12.5,9,0,100],'Gunner':[1,110,9,8,0,100],'Aidman':[1,90,6,11,0,100],
 'Veteran Rifleman':[2,135,14,10,5,140],'Armored Rifleman':[2,150,12,8,15,140],'Shield Guard':[2,170,9,7,25,140],
 'Combat Medic':[3,150,9,11,10,190],'Commando':[3,170,21,13,10,190],'Grenadier':[3,130,11,9,5,190],
 'Exo Gunner':[4,260,28,8,20,300],'Infiltrator':[3,120,17,16,0,170],'Ghost Sniper':[5,220,75,12,10,420],'Fortress Gunner':[5,420,28,6,35,420]};
test('ทหาร 105 คน ทีมละ 21 คน ชื่อไม่ซ้ำ และค่าตรงกับตาราง',()=>{
 const U=sim.UNITS;assert.equal(U.length,105);assert.equal(new Set(U.map(u=>u.name)).size,105);
 for(const t of['Wolf','Bear','Falcon','Cobra','Rhino'])assert.equal(U.filter(u=>u.team===t).length,21,t);
 for(const u of U)assert.deepEqual([u.tier,u.hp,u.dps,+(u.spd/sim.PACE).toFixed(6),+(u.def*100).toFixed(6),u.cost],SPEC[u.kind],u.name);
 for(const u of U)assert.ok(Math.abs(u.dmg*u.rps*sim.HIT*u.acc-u.dps)<1e-9,u.name);
});
test('โบนัสทีมคิดตามสัดส่วน และมีผลเฉพาะทีมนั้น',()=>{
 const id=n=>sim.UNITS.find(u=>u.name===n).id,mk=(n,...army)=>sim.makeUnit(army.map(id),id(n),'att',0,0,()=>.5);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ${b}`);
 near(mk('Cliff','Cliff').max,110);near(mk('Cliff','Cliff','Ridge').max,105);near(mk('Ridge','Cliff','Ridge').max,100);
 near(mk('Nitro','Nitro').spd,3.6);near(mk('Bruno','Bruno').dps,11.2);near(mk('Nitro','Nitro').dps,11.6);near(mk('Fang','Fang').def,.18);near(mk('Wren','Wren','Ridge').def,.065);
 const w=mk('Ridge','Ridge'),r=sim.UNITS[id('Ridge')];near(w.rng,r.rng*1.05);assert.deepEqual([w.max,w.spd,w.dps,w.dmg,w.def],[r.hp,r.spd,r.dps,r.dmg,r.def]);
});
test('ระเบิดของ Grenadier โดนไม่เกิน 3 เป้าในรัศมี',()=>{
 const id=n=>sim.UNITS.find(u=>u.name===n).id;let most=0;
 for(let seed=1;seed<=30;seed++){
  const G=sim.newBattle('cap',{field:[id('Volt')],reserve:[]},{field:Array(6).fill(id('Pax')),reserve:[]},false,seed);
  G.units[0].x=60;G.units[0].y=60;G.units.slice(1).forEach((u,i)=>{u.x=57+i%3*2;u.y=80+(i/3|0)*2;u.ammo=0;u.reloading=99;});
  for(let k=0;k<200&&!G.over;k++){const hp=G.units.map(u=>u.hp),at=G.units.map(u=>[u.x,u.y]);sim.tick(G,.05);
   const hit=G.units.map((u,i)=>i).filter(i=>i&&G.units[i].hp<hp[i]);most=Math.max(most,hit.length);assert.ok(hit.length<=3);
   /* ทุกคนที่โดนต้องอยู่ในรัศมีจากเป้าหลักคนใดคนหนึ่ง เผื่อระยะที่ขยับในก้าวเดียว */
   if(hit.length)assert.ok(hit.some(c=>hit.every(i=>Math.hypot(at[i][0]-at[c][0],at[i][1]-at[c][1])<=sim.BLAST+1)));}
 }
 assert.equal(most,3);
});
