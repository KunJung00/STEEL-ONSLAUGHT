/* รอบฝึกเล่น: ทัพจากสูตรสมดุลต้องชนะคู่ซ้อม และการรบต้องยาวพอให้สอนครบ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8'),game=read('game.js');
const i=game.indexOf('const PRESETS={'),presets=game.slice(i,game.indexOf('\n};',i)+3)+game.match(/const STAND_IN=.*;/)[0];
const c=vm.createContext({console});vm.runInContext(read('sim.js')+presets+';this.X={UNITS,CLASSES,BUDGET,SUPPORT,PRESETS,STAND_IN,MAPS,ofKind,setMap,newBattle,tick,release,drillArmy,Versus};',c);const X=c.X;
/* รอบฝึกจัดด้วย T1 ล้วน เหมือน preset() ใน game.js */
function balanced(){
 const a={field:[],reserve:[],cards:['arty']},n={},seq=X.PRESETS.even[2];let money=X.BUDGET-X.SUPPORT.arty.cost-50,miss=0;
 const take=k=>{if(X.CLASSES[k][1]>1)k=X.STAND_IN[X.CLASSES[k][0]];const L=X.ofKind(k),p=X.CLASSES[k][2];if(p>money)return null;money-=p;n[k]=(n[k]??-1)+1;return L[n[k]%L.length].id;};
 for(const k of['Veteran Rifleman','Rifleman','Rifleman','Aidman'])a.reserve.push(take(k));
 for(let j=0;miss<seq.length;j++){const u=take(seq[j%seq.length]);if(u===null)miss++;else{a.field.push(u);miss=0;}}
 return a;
}
test('คู่ซ้อมเป็นกองทัพที่ถูกกติกา ใช้ T1 ล้วน',()=>{const a=X.drillArmy();assert.ok(X.Versus.army(a));assert.ok(a.field.every(k=>X.UNITS[k].tier===1));});
test('ทัพสมดุลชนะคู่ซ้อม และหลังปะทะเหลือเวลาพอสอน',()=>{
 let win=0;const N=20;
 for(let s=1;s<=N;s++){X.setMap(X.MAPS[0].id,'cap');const G=X.newBattle('cap',balanced(),X.drillArmy(),false,s*77);G.bot.def=true;let met=0;
  while(!G.over){X.tick(G,.05);if(G.contact&&!met)met=G.clock;if(met&&G.clock>met+8&&!G.released.att)X.release(G,'att');}
  if(G.winner==='att')win++;assert.ok(met>8.5,`ปะทะเร็วไป ${met}`);assert.ok(G.clock-met>20,`จบเร็วไป ${G.clock-met}`);}
 assert.ok(win>=N-1,`ชนะ ${win}/${N}`);
});
