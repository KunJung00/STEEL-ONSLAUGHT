/* ทดสอบระบบความคิดของทหารโดยไม่เปิดเบราว์เซอร์: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
const ctx=vm.createContext({console});
vm.runInContext(code+';this.X={newBattle,tick,release,botArmy,seeded,mindOf,UNITS,TYPES,DOWN,THINK,RULE,MIND_ROLE,FORGET,CommandInterpreter,SoldierMemory,SoldierPersonality,SoldierDecisionEngine,mindRole,COMM,STATUS_P,crosses,WALLS,dist};',ctx);
const X=ctx.X,KINDS=Object.keys(X.TYPES);

function battle(type,seed,each,army){
 const r=X.seeded(seed),a=army||X.botArmy(r),d=army||X.botArmy(r),G=X.newBattle(type,a,d,seed%3===0,seed),n={att:a.field.length,def:d.field.length};
 while(!G.over){X.tick(G,.05);if(each)each(G);
  for(const s of['att','def'])if(!G.released[s]&&G.reserve[s].length&&(G.units.filter(u=>!u.dead&&u.side===s).length<n[s]*.45||(s==='def'&&G.idx===1)))X.release(G,s);}
 return G;
}
const ids=(...names)=>names.map(n=>X.UNITS.find(u=>u.name===n).id);
/* ครบทุกประเภทและทุกทีม */
const ALL={field:ids('Ridge','Delta','Sable','Clay','Nero','Ember','Volt','Thorn','Knox','Atlas','Forge','Echo','Jade'),reserve:ids('Ridge','Ember')};

test('seed เดิมให้ผลรบและการตัดสินใจเดิม',()=>{
 const sig=()=>{const log=[];const G=battle('cap',42,g=>{if((g.mind.t*20|0)%40===0)log.push(g.units.map(u=>u.mind.out&&u.mind.out.intent+u.mind.out.reason+u.mind.out.autonomyMode).join());});return JSON.stringify([G.winner,G.clock,G.units.map(u=>[u.x,u.y,u.hp]),log]);};
 assert.equal(sig(),sig());
});

test('ทุกภารกิจ ทุกบทบาท ทุกทีม: การตัดสินใจครบและตรงกับสถานะจริง',()=>{
 const roles=new Set(),facs=new Set(),profiles=new Set(),intents=new Set();
 for(const type of KINDS)battle(type,7,G=>{for(const u of G.units){
  const s=u.mind,d=s.out;assert.ok(d,'ต้องมีการตัดสินใจตั้งแต่ก้าวแรก');roles.add(s.roleKey);facs.add(u.t.team);profiles.add(u.persona.profile);intents.add(d.intent);
  assert.ok(X.RULE[d.intent]&&d.reason&&d.confidence>=0&&d.confidence<=1);
  assert.ok(['ACT','WAIT','REQUEST_CLARIFICATION'].includes(d.cognitiveState));
  assert.equal(d.intent==='DOWN',!!u.dead);assert.equal(d.expectedAnimation==='FALL',!!u.dead);
  if(u.dead)continue;
  assert.equal(d.intent==='SAVE_MATE',!!u.body);
  if(d.intent==='ENGAGE')assert.ok(u.tgt);
  if(d.intent==='TREAT_MATE')assert.ok(u.pat);
  if(d.intent==='RELOAD')assert.ok(u.reloading>0);
 }},ALL);
 assert.equal(roles.size,6);assert.equal(facs.size,5);assert.ok(profiles.size>=4);
 for(const k of['ENGAGE','TREAT_MATE','CONTINUE_ASSIGNED_TASK','TAKE_COVER','WITHDRAW'])assert.ok(intents.has(k),k);
});

test('ความจำเก็บเฉพาะตำแหน่งที่เห็นหรือได้รับแจ้ง จำกัดขนาด และเลือนไป',()=>{
 const m=new X.SoldierMemory('inf',{}),f={x:10,y:20,uid:1};
 assert.equal(m.recall(0),null);
 m.saw(f,0);f.x=99;let c=m.recall(4);assert.equal(c.quality,'PREVIOUS');assert.equal(c.x,10);
 assert.ok(m.recall(10).confidence<c.confidence);assert.equal(m.recall(X.FORGET+1),null);
 m.heard(f,{x:5,y:5,t:30});assert.equal(m.recall(30).quality,'INFERRED');
 for(let i=0;i<50;i++){m.saw({x:i,y:0},31);m.event('E',i);m.bond({uid:i},.1);}
 assert.ok(m.contacts.size<=4&&m.events.length<=8&&m.bonds.size<=6);
});

test('รู้ตำแหน่งศัตรูแบบ KNOWN เฉพาะตอนมีเป้าหมายในสายตา',()=>{
 battle('cap',11,G=>{for(const u of G.units){const s=u.mind;if(s.thoughts&&s.obs&&s.out.t===G.mind.t)assert.equal(s.obs.foe.quality==='KNOWN',!!u.tgt&&!u.tgt.dead&&u.tgt.hp>0);}});
});

test('งานหนึ่งมีเจ้าของคนเดียว และแพทย์ไม่ชุบคนเดียวกันซ้ำ',()=>{
 let shared=0,heals=0;
 for(const seed of[1,2,3])battle('cap',seed,G=>{for(const side of['att','def']){
  const T=G.mind.teams[side],bodies=G.units.filter(u=>u.side===side&&!u.dead&&u.body).map(u=>u.body);
  /* แพทย์ที่เพิ่งถูกชุบยังถือชื่อคนไข้เก่าได้หนึ่งก้าว ก่อนปล่อยเอง */
  const twice=new Set(bodies).size<bodies.length;assert.ok(!(twice&&T.twice));T.twice=twice;
  for(const k of T.tasks.values()){assert.ok(k.owner&&!k.helpers.includes(k.owner));if(k.kind==='HEAL'){heals++;
   /* นับว่ารุมก็ต่อเมื่อมีคนเจ็บคนอื่นในระยะที่ยังไม่มีใครดูแล */
   if(k.helpers.length&&G.units.some(m=>m.side===side&&!m.dead&&m.hp<m.max&&!T.tasks.has('HEAL:'+m.uid)&&X.dist(m,k.owner)<30))shared++;}}
 }},{field:ids('Ridge','Ridge','Ridge','Ember','Ember','Ember','Ember','Delta','Ridge','Delta','Echo'),reserve:[]});
 assert.ok(heals>0);assert.ok(shared<heals*.25,`ช่วยซ้ำ ${shared}/${heals}`);
});

test('คำสั่งผู้บัญชาการเป็นที่สุด และไม่ถูกทับเงียบๆ',()=>{
 const seen=[],C=new X.CommandInterpreter('att',c=>seen.push(c.id+c.state)),a=C.receive('ATTACK_OBJECTIVE','commander',0);
 assert.equal(a.state,'ACTIVE');
 for(const bad of[C.receive('ATTACK_OBJECTIVE','soldier',1),C.receive('DEFEND_OBJECTIVE','commander',1),C.receive('ATTACK_OBJECTIVE','commander',7),C.receive('DANCE','commander',0)])assert.equal(bad.state,'CANCELLED');
 assert.equal(C.current(),a);
 const b=C.receive('ATTACK_OBJECTIVE','commander',1);assert.equal(a.state,'PAUSED');assert.equal(a.reason,'CONFLICT:'+b.id);assert.ok(seen.includes(a.id+'PAUSED'));
 assert.equal(C.set(b,'COMPLETED'),true);assert.equal(C.set(b,'ACTIVE'),false);
 battle('cap',5,G=>{for(const s of['att','def'])if(!G.over&&!G.mind.done)assert.equal(G.mind.teams[s].commands.current().objective,G.idx);});
});

test('ไม่สลับการตัดสินใจถี่เกินไป และขอความช่วยเหลือไม่วนไม่จบ',()=>{
 let changes=0,life=0;
 const G=battle('escort',9,g=>{for(const u of g.units)if(!u.dead)life+=.05;for(const s of['att','def'])for(const r of g.mind.teams[s].requests.values())assert.ok(r.tries<=3);});
 for(const u of G.units)changes+=u.mind.n;assert.ok(changes/life<2,`เปลี่ยน ${(changes/life).toFixed(2)} ครั้ง/วินาที/คน`);
});

test('ส่วนต่างคะแนนเล็กน้อยไม่ทำให้เปลี่ยนงาน แต่เรื่องด่วนขัดได้ทันที',()=>{
 const E=X.SoldierDecisionEngine,o={self:{},work:{target:true,patient:true},gear:{},foe:{confidence:0},team:{},objective:{}},p={patience:1,discipline:1,adaptability:0},now={rule:X.RULE.ENGAGE,t:0};
 assert.equal(E.choose(o,X.MIND_ROLE.med,p,'GUIDED',now,.2).rule.intent,'ENGAGE');
 assert.equal(E.choose(o,X.MIND_ROLE.med,p,'GUIDED',now,5).rule.intent,'TREAT_MATE');
 o.self.pinned=true;assert.equal(E.choose(o,X.MIND_ROLE.med,p,'GUIDED',now,.2).rule.intent,'TAKE_COVER');
});

test('นิสัยอยู่ในช่วง 0–1 และคงเดิมเมื่อคีย์เดิม',()=>{
 for(let i=0;i<200;i++){const a=X.SoldierPersonality.make('att',i),b=X.SoldierPersonality.make('att',i);assert.deepEqual({...a},{...b});for(const k in a)if(k!=='profile')assert.ok(a[k]>=0&&a[k]<=1);}
});

test('ข้อความทุกชิ้นตรงกับสถานะจริง ไม่ซ้ำเรื่อง และหมดอายุเอง',()=>{
 const keys=new Set();
 for(const[type,seed]of[['cap',3],['escort',8],['destroy',5]])battle(type,seed,G=>{for(const side of['att','def']){
  const T=G.mind.teams[side],t=G.mind.t,topics=new Set();
  for(const u of T.units){const s=u.mind,now=T.comm.current(u);assert.ok(s.inbox.length<=4);
   if(u.dead)assert.equal(s.inbox.length,0);
   if(s.status&&s.status.key==='DOWN')assert.ok(u.dead);if(s.status&&s.status.key==='RELOAD')assert.ok(u.reloading>0||t-s.out.t<1.2);
   for(const m of s.inbox){keys.add(m.key);assert.equal(m.from,u);assert.equal(m.state,'ACTIVE');assert.ok(m.hold||t<m.until);if(m.to)assert.equal(m.to.side,side);
    assert.ok(!topics.has(m.topic),'ซ้ำ '+m.topic);topics.add(m.topic);
    if(m.key==='ASK_AID')assert.ok(T.requests.has(u)&&T.requests.get(u).status!=='ACCEPTED');}
   if(now)assert.ok(now.from===u);}
  for(const[u,r]of T.requests)if(r.tries&&r.status!=='ACCEPTED'&&!u.dead)assert.ok(u.mind.inbox.some(m=>m.key==='ASK_AID'),'คำขอที่ค้างต้องยังแสดง');
 }});
 for(const k of['ASK_AID','CONTACT','ACK','NEW_ORDER'])assert.ok(keys.has(k),k);
});

test('คำขอกำลังเสริมค้างจนปล่อยสำรอง แล้วหน่วยสำรองรายงานตัว',()=>{
 const G=X.newBattle('cap',{field:[0,0,0],reserve:[0,0]},{field:[0],reserve:[]},false,4),T=X.mindOf(G).teams.att;
 for(let i=0;i<10;i++)X.tick(G,.05);
 const u=T.units[0];T.needReserve=true;const a=T.comm.post('ASK_SUPPORT',u,{topic:'support'});assert.ok(a);assert.equal(T.comm.post('ASK_SUPPORT',T.units[1],{topic:'support'}),null);
 X.release(G,'att');for(let i=0;i<3;i++)X.tick(G,.05);
 assert.equal(a.state,'RESOLVED');assert.ok(T.comm.log.some(m=>m.key==='SUPPORT_HERE'));
});

test('ทุกรหัสข้อความมีคำพูดและไอคอนใน game.js',()=>{
 const g=fs.readFileSync(new URL('../js/game.js',import.meta.url),'utf8'),a=g.indexOf('const EMO_C='),b=g.indexOf('const speechText='),{EMO,EMO_C,SPEECH}=vm.runInNewContext(g.slice(a,b)+';({EMO,EMO_C,SPEECH})');
 for(const k of[...Object.keys(X.COMM),...Object.keys(X.STATUS_P)]){assert.ok(SPEECH[k]&&SPEECH[k].s,k);assert.ok(EMO[SPEECH[k].i],'ไอคอน '+k);}
 for(const k in EMO){assert.equal(EMO[k].length,12,k);for(const l of EMO[k]){assert.equal(l.length,12,k);for(const c of l)assert.ok(c==='.'||EMO_C[c],k+c);}}
});
