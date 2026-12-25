/* การ์ดเสริม คำสั่งหมู่ หน่วยล้วงหลัง และการเร่งก่อนปะทะ */
import test from 'node:test';
import assert from 'node:assert/strict';
import {code} from './helpers/maps.mjs';
import vm from 'node:vm';

const c=vm.createContext({console});
vm.runInContext(code+';this.X={setMap,newBattle,tick,botArmy,seeded,callSupport,supportBlocked,dist,UNITS,SUPPORT,TEAM_BONUS,ROSTER};',c);
const X=c.X,id=n=>X.UNITS.find(u=>u.name===n).id;
const make=(field,cards=[],foes=['Pax','Pax','Pax'])=>{X.setMap('desert','cap');return X.newBattle('cap',{field:field.map(id),reserve:[],cards},{field:foes.map(id),reserve:[]},false,3);};
const until=(G,fn,max=4000)=>{for(let i=0;i<max&&!G.over&&!fn();i++)X.tick(G,.05);return fn();};

test('การ์ดเสริม: เรียกได้หลังปะทะเท่านั้น ใช้ได้ใบละครั้ง',()=>{
 const G=make(['Ridge','Ridge','Ridge'],['air','tank']);
 assert.equal(X.callSupport(G,'att','air',60,90),false);
 assert.ok(until(G,()=>G.contact));
 assert.equal(X.callSupport(G,'att','arty',60,90),false);
 const n=G.units.length;assert.ok(X.callSupport(G,'att','tank'));assert.equal(G.units.length,n+1);assert.ok(G.units.at(-1).t.vehicle);
 assert.equal(X.callSupport(G,'att','tank'),false);
});
test('คูลดาวน์: เรียกพร้อมกันไม่ได้ แยกฝ่าย และฝ่ายที่เสียเปรียบเดินเร็วขึ้น',()=>{
 const wait=(lost)=>{const G=make(Array(10).fill('Ridge'),['air','arty','tank'],Array(10).fill('Pax'));G.cards.def.tank=true;assert.ok(until(G,()=>G.contact));
  assert.ok(X.callSupport(G,'att','air',60,90));assert.equal(X.callSupport(G,'att','arty',60,90),false);assert.equal(X.callSupport(G,'att','tank'),false);assert.match(X.supportBlocked(G,'att','arty'),/25/);
  assert.equal(X.supportBlocked(G,'def','tank'),'');G.strikes.length=0;const t=G.clock;
  while(G.cool.att>0){for(const u of G.units)u.hp=u.max;G.t=100;G.over=false;Object.assign(G.lost,lost);X.tick(G,.05);}
  assert.equal(X.supportBlocked(G,'att','arty'),'');return G.clock-t;};
 for(const[lost,s]of[[{att:0,def:0},25],[{att:0,def:5},25],[{att:3,def:2},25],[{att:3,def:1},25/1.5],[{att:5,def:2},12.5]])assert.ok(Math.abs(wait(lost)-s)<.11,JSON.stringify(lost));
});
test('ระเบิดจากเครื่องบินทำดาเมจหลังหน่วงเวลา',()=>{
 const G=make(['Ridge','Ridge','Ridge'],['air']);assert.ok(until(G,()=>G.contact));
 const f=G.units.find(u=>u.side==='def'&&!u.dead),hp=f.hp;assert.ok(X.callSupport(G,'att','air',f.x,f.y));
 const t=G.clock;assert.ok(until(G,()=>G.booms.length>0));assert.ok(G.clock-t>=2.9);until(G,()=>!G.strikes.length);assert.ok(f.hp<hp);
});
test('หน่วยล้วงหลังอ้อมออกข้างสนามไปไกลกว่าทหารราบ',()=>{
 const G=make(['Swift','Ridge'],[],['Pax']),[s,r]=G.units,mid=60;let sx=0,rx=0;
 for(let i=0;i<300&&!G.contact;i++){X.tick(G,.05);sx=Math.max(sx,Math.abs(s.x-mid));rx=Math.max(rx,Math.abs(r.x-mid));}
 assert.ok(sx>rx+10,`${sx} ${rx}`);
});
test('บอตเลือกเผ่าเดียวได้ และงบรวมการ์ดเสริมไม่เกิน',()=>{
 for(const team of Object.keys(X.ROSTER))for(let s=1;s<=10;s++){const a=X.botArmy(X.seeded(s),team),all=a.field.concat(a.reserve);
  assert.ok(all.every(i=>X.UNITS[i].team===team));
  assert.ok(all.reduce((n,i)=>n+X.UNITS[i].cost,0)+a.cards.reduce((n,k)=>n+X.SUPPORT[k].cost,0)<=3000);}
});
