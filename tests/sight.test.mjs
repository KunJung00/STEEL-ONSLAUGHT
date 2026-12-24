/* การมองเห็น: เซิร์ฟเวอร์จำลองคนเดียว ผู้เล่นแต่ละฝ่ายได้เฉพาะสิ่งที่มีสิทธิ์เห็น (Duel กับ Replica ใน js/sim.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
/* แต่ละเครื่องมีค่าของแผนที่เป็นของตัวเอง */
const load=()=>{const c=vm.createContext({console});vm.runInContext(code+';this.X={Versus,Duel,Replica,UNITS,MAPS,TYPES,botArmy,seeded,VERSUS};',c);return c.X;};
const S=load(),wire=v=>JSON.parse(JSON.stringify(v)),LOG=[[120,'att',['go',[1,2,3,4,5],55,60]],[120,'def',['hold',[1,2,3],60,100]],[400,'def',['reserve']],[500,'att',['fire',[1,2,3,4,5,6,7,8],2]],[600,'att',['card','air',60,90]],[600,'att',['card','arty',60,90]]];
const setup=(map,type,seed)=>{const r=S.seeded(seed),f=k=>{const a=S.botArmy(r);a.cards=k;return a;};return{map,type,seed,att:f(['air','arty']),def:f(['tank']),wager:true};};
const seat=(X,s,side,first)=>X.Replica.open({map:s.map,type:s.type,side,army:wire(s[side]),wager:side==='att'&&s.wager,s:wire(first)});

test('ก่อนปะทะ ข้อความที่ส่งไม่มีร่องรอยของศัตรู และไม่ขึ้นกับทัพศัตรูเลย',()=>{
 /* เปลี่ยนทัพศัตรูทั้งกอง ภาพแรกของเราต้องเหมือนเดิมทุกตัวอักษร */
 for(const side of['att','def']){
  const foe=side==='att'?'def':'att',a=setup('desert','cap',7),b={...a,[foe]:{field:a[foe].field.slice(0,2),reserve:[],cards:[]},wager:side==='att'},A=new S.Duel(a,[]).look(side),B=new S.Duel(b,[]).look(side);
  const still=o=>wire(o).a.map(([k,id,stat])=>[k,id,stat]);assert.deepEqual(still(A),still(B));assert.ok(A.a.every(([k])=>k>0));assert.equal(A.a.length,a[side].field.length);
  for(const w of['seed','wager','reserve','army'])assert.ok(!JSON.stringify(A).includes(w),w);
 }
 for(const m of S.MAPS)for(const side of['att','def']){
  const s=setup(m.id,'cap',11),D=new S.Duel(s,[]);D.look(side);let n=0;
  while(!D.G.contact&&!D.G.over){D.run(D.G.n+4);if(D.G.contact)break;const o=D.share()[side];n++;
   assert.ok(!o.a&&(o.u||[]).every(([k,e])=>k>0&&!e.g)&&o.e.flat().every(([k,t])=>k>0&&(t===0||t==='P'))&&!o.called&&(!o.g||!o.g.lost),JSON.stringify(o));}
  assert.ok(n>5);
 }
});
test('หลังปะทะเห็นทหารในสนาม แต่ไม่รู้สำรอง การ์ด แผน และคำสั่งหมู่ของอีกฝ่าย',()=>{
 const s=setup('city','cap',3),D=new S.Duel(s,[]);D.look('att');const all=[];while(!D.G.contact){D.run(D.G.n+4);all.push(D.share().att);}
 const add=all.at(-1).a;assert.equal(add.length,s.def.field.length);assert.ok(add.every(([k,,,zone])=>k<0));
 D.run(D.G.n+4);const o=JSON.stringify(D.share().att);assert.ok(!o.includes('tank')&&!o.includes('via')&&!o.includes('zone'));
});
test('ภาพที่ผู้เล่นเห็นตรงกับเซิร์ฟเวอร์ตลอดการรบ และกลับเข้ามากลางคันได้',()=>{
 let bytes=0,secs=0;
 for(const[map,type,seed]of[['desert','cap',7],['port','escort',5],['forest','destroy',9],['city','base',2]]){
  const s=setup(map,type,seed),D=new S.Duel(s,LOG),P={att:load(),def:load()},G={};for(const k in P)G[k]=seat(P[k],s,k,D.look(k));let shots=0;
  while(!D.G.over){
   D.run(D.G.n+4);const f=D.share();for(const k in P){const w=JSON.stringify(f[k]);if(k==='att')bytes+=w.length;G[k].queue.push(JSON.parse(w));while(P[k].Replica.play(G[k]));for(const u of G[k].units)if(u.flash){shots++;u.flash=null;}}
   if(D.G.n===800)P.def.Replica.sync(G.def,wire(D.look('def')));
   for(const k in P){const g=G[k],R=D.G;assert.equal(g.n,R.n);assert.deepEqual([g.contact,g.idx,g.overtime],[R.contact,R.idx,R.overtime]);assert.ok(Math.abs(g.t-R.t)<.02);
    const seen=R.units.filter(u=>u.side===k||R.contact);assert.equal(g.units.length,seen.length);
    for(const u of seen){const v=g.refs.get(u.side===k?u.no:-u.no);assert.ok(Math.abs(u.x-v.x)<.011&&Math.abs(u.y-v.y)<.011&&Math.abs(u.hp-v.hp)<.06&&!u.dead===!v.dead&&v.t.id===u.t.id&&!u.tgt===!v.tgt&&u.pin===v.pin,`${k} ${R.n} ${u.t.name} ${[u.x-v.x,u.y-v.y,u.hp,v.hp,u.dead,v.dead,!!u.tgt,!!v.tgt,u.tgt?.t.name,u.tgt?.no,u.pin,v.pin]}`);}
    assert.deepEqual(wire(Array.from(g.world.state)),wire(Array.from(R.world.state)));assert.equal(g.evo.stage,R.evo.stage);assert.equal(!!g.evo.smoke,!!R.evo.smoke);for(const u of seen){const v=g.refs.get(u.side===k?u.no:-u.no),c=o=>o?[o.k,Math.round(o.x*10),Math.round(o.y*10)]:null;if(u.side===k){assert.deepEqual(c(v.cmd),c(u.cmd));assert.equal(v.focus?v.focus.no:0,u.focus?u.focus.no:0);}else assert.ok(!v.cmd&&!v.focus,'เห็นคำสั่งของศัตรู');}assert.equal(g.booms.length,R.booms.length);}
  }
  assert.ok(shots>50);secs+=D.G.clock;for(const k in P)assert.ok(G[k].mind.soldiers.some(q=>q.memory.decisions.length>1));
 }
 console.log(`# ขนาดข้อมูล ${(bytes/secs/1024).toFixed(1)} KB ต่อวินาที`);assert.ok(bytes/secs<16e3);
});
test('หลายห้องสลับกันเดินบนเซิร์ฟเวอร์เดียว ได้ผลเท่ากับเดินห้องเดียว และสร้างซ้ำกลางคันได้ผลเดิม',()=>{
 const L=[['desert','cap',7],['port','destroy',5],['port','cap',5],['city','escort',4],['desert','cap',8]].map(a=>setup(...a)),D=L.map(s=>new S.Duel(s,LOG)),X=load(),want=L.map(s=>X.Versus.replay(wire(s),LOG,1e5).hash);
 for(let go=true;go;){go=false;D.forEach((d,i)=>{if(d.G.over)return;go=true;if(d.G.n===600)d=D[i]=new S.Duel(L[i],LOG),d.run(600);d.run(d.G.n+4);});}
 assert.deepEqual(D.map(d=>d.run(1e5).hash),want);
});
