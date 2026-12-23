/* ทดสอบคำสั่งของผู้บัญชาการ: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
const ctx=vm.createContext({console});
vm.runInContext(code+';this.X={newBattle,tick,botArmy,seeded,ORDER,SIDES};',ctx);
const X=ctx.X;
const start=(type='cap',seed=5)=>{const r=X.seeded(seed),G=X.newBattle(type,X.botArmy(r),X.botArmy(r),false,seed);for(const u of G.units)u.def=1;return G;}; /* ไม่มีใครตาย ผลจึงไม่ขึ้นกับการสู้ */
const run=(G,until)=>{while(!G.over&&(G.clock||0)<until-1e-6)X.tick(G,.05);};

test('สั่งได้หลังวินาทีที่ 5 มีผลหลังรับคำสั่ง ล็อก 20 วินาที และติดคูลดาวน์ 30 วินาที',()=>{
 const G=start('destroy'),C=G.plan.att;G.obj.hp=1e12; /* เป้าหมายไม่เปลี่ยนจุดระหว่างทดสอบ */
 run(G,2);assert.ok(C.blocked('left'));assert.equal(C.order('left'),false);
 run(G,6);const t=G.clock;assert.equal(C.order('left'),true);assert.ok(C.locked());assert.ok(C.blocked('main'),'คูลดาวน์ใช้ร่วมกันทุกปุ่ม');
 run(G,t+X.ORDER.delay+.1);assert.equal(C.name,'อ้อมทางซ้าย');assert.equal(C.queued,null);
 run(G,t+X.ORDER.delay+X.ORDER.lock-.5);assert.ok(C.locked());assert.equal(C.name,'อ้อมทางซ้าย');
 run(G,t+X.ORDER.delay+X.ORDER.lock+.2);assert.equal(C.locked(),false);
 run(G,t+X.ORDER.cool+.1);assert.equal(C.blocked('main'),'');
});

test('ซ้ายขวานับจากมุมของฝ่ายที่สั่ง',()=>{
 const G=start();run(G,6);for(const s of['att','def'])G.plan[s].order('right');run(G,8);
 const right=X.SIDES[0].x>X.SIDES[1].x?0:1;
 assert.equal(G.plan.att.wing,right);assert.equal(G.plan.def.wing,1-right);
});

test('ระหว่างล็อก AI ไม่เปลี่ยนแผนทับคำสั่ง',()=>{
 const G=start(),C=G.plan.def;run(G,6);C.order('left');run(G,8);
 const wing=C.wing;C.alert(1-wing);C.react('main');assert.equal(C.wing,wing);assert.equal(C.name,'ดักทางซ้าย');
});

test('ภารกิจคุ้มกันรถสั่งไม่ได้ทั้งสองฝ่าย ฝ่ายป้องกันสั่งไม่ได้ที่จุด B และช่วงต่อเวลาสั่งไม่ได้',()=>{
 const E=start('escort');run(E,6);for(const s of['att','def']){assert.ok(E.plan[s].blocked('main'));assert.equal(E.plan[s].order('left'),false);}
 const G=start();run(G,6);G.idx=1;assert.ok(G.plan.def.blocked('main'));G.idx=0;G.overtime=true;assert.ok(G.plan.att.blocked('main'));
});

test('เป้าหมายเปลี่ยนจุด: ยกเลิกคำสั่งและรีเซ็ตคูลดาวน์',()=>{
 const G=start();run(G,6);const C=G.plan.att;C.order('left');run(G,8);G.idx=1;run(G,9.2);
 assert.equal(C.locked(),false);assert.equal(C.ready,0);
});

test('บอตใช้คำสั่งได้ และ seed เดิมให้ผลเดิม',()=>{
 let used=0;
 const sig=seed=>{const r=X.seeded(seed),G=X.newBattle('cap',X.botArmy(r),X.botArmy(r),false,seed);G.bot={att:true,def:true};while(!G.over){X.tick(G,.05);if(G.plan.att.ready||G.plan.def.ready)used++;}return JSON.stringify([G.winner,G.clock,G.units.map(u=>[u.x,u.y,u.hp])]);};
 for(const seed of[1,2,3,4,5,6])assert.equal(sig(seed),sig(seed));
 assert.ok(used>0,'ต้องมีบอตสั่งอย่างน้อยหนึ่งครั้ง');
});
