/* ทหารทุกแบบต้องมีข้อมูลที่การ์ดใช้ครบ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const sim=vm.runInNewContext(read('sim.js')+';({UNITS,ROLE,MIND_ROLE,mindRole,passiveOf})'),g=read('game.js');
const table=(from,to)=>vm.runInNewContext('('+g.slice(g.indexOf(`const ${from}=`)+from.length+7,g.indexOf(to,g.indexOf(`const ${from}=`)))+')');
const TIERS=table('TIERS',';\n/* ระดับที่ยังไม่มีแถว'),KIT=table('KIT',';\n'),BONUS=table('BONUS',';\n'),ICON=table('ICON',';\nfor(');

test('ทหารทุกแบบมีระดับ สังกัด บทบาท และความสามารถติดตัวครบ',()=>{
 for(const u of sim.UNITS){
  assert.ok(TIERS[u.tier],`${u.name}: TIERS`);assert.ok(KIT[u.fac],`${u.name}: KIT`);assert.ok(BONUS[u.fac],`${u.name}: BONUS`);
  assert.ok(sim.ROLE[u.role]&&ICON[u.role]&&sim.MIND_ROLE[sim.mindRole(u)],`${u.name}: บทบาท`);
  const p=sim.passiveOf(u);assert.ok(p&&p.n&&!/undefined|NaN/.test(p.d(u)),`${u.name}: PASSIVE`);
 }
 assert.equal(new Set(sim.UNITS.map(u=>u.code)).size,sim.UNITS.length);
});
test('แต่ละระดับมีสี ลายมุมกรอบ และลายพื้นหลังไม่ซ้ำกัน',()=>{
 const T=Object.values(TIERS);for(const f of[t=>t.n,t=>t.c[1],t=>t.orn[0],t=>t.bg])assert.equal(new Set(T.map(f)).size,T.length);
});
