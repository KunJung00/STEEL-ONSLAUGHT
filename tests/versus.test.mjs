/* เล่นกับคน: กติกาที่สองเครื่องกับเซิร์ฟเวอร์ใช้ร่วมกัน (Versus ใน js/sim.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8');
const load=(before='')=>{const c=vm.createContext({console});vm.runInContext(before+code+';this.X={VERSUS,Versus,UNITS,MAPS,TYPES,botArmy,seeded,BUDGET};',c);return c.X;};
const X=load(),V=X.Versus,ids=(...n)=>n.map(a=>X.UNITS.find(u=>u.name===a).id),army=(field,reserve=[],cards=[])=>({field:ids(...field),reserve:ids(...reserve),cards});
const LOG=[[120,'att',['go',[1,2,3,4,5],55,60]],[120,'def',['hold',[1,2,3],60,100]],[400,'def',['reserve']],[500,'att',['fire',[1,2,3,4,5,6,7,8],2]],[600,'att',['card','air',60,90]],[600,'att',['card','arty',60,90]],[700,'def',['ai',[1,2]]]];
const setup=(X,map,type,seed)=>{const r=X.seeded(seed);return{map,type,seed,att:X.botArmy(r),def:X.botArmy(r),wager:true};};
const sums=X=>X.MAPS.flatMap(m=>Object.keys(X.TYPES).map(k=>X.Versus.replay(setup(X,m.id,k,7),LOG,1e5).hash));

const BASE=sums(X);
/* ถ้าข้อนี้ไม่ผ่านแปลว่าผลรบเปลี่ยน ให้เพิ่ม VERSUS.rules หนึ่งเลขแล้วแก้คู่ค่านี้ เกมรุ่นเก่ากับรุ่นใหม่จะได้ไม่เข้าห้องเดียวกัน */
const GOLD=[4,4129668212];
test('ผลรบเปลี่ยนแล้วต้องเพิ่ม VERSUS.rules',()=>{const h=BASE.reduce((a,v)=>Math.imul(a^v,16777619)>>>0,2166136261);assert.deepEqual([X.VERSUS.rules,h],GOLD);});
test('ผลรบไม่ขึ้นกับการปัดเศษ Math ของแต่ละเบราว์เซอร์',()=>{
 const odd=load("for(const k of['sin','cos','tan','atan2','hypot','exp','pow','log','cbrt']){const f=Math[k];Math[k]=(...a)=>f(...a)*(1+3e-15);}");assert.deepEqual([...sums(odd)],[...BASE]);
});
test('เดินทีละก้าวพร้อมรับคำสั่งทีหลัง ได้ผลเท่ากับจำลองรวดเดียว',()=>{
 const s=setup(X,'port','destroy',5),all=V.replay(s,LOG,1e5),G=V.start(s),log=[];for(let n=0;!G.over;n+=4){log.push(...LOG.filter(l=>l[0]===n));while(G.n<n+4&&!G.over)V.step(G,log);}
 assert.deepEqual({...V.result(G)},{...all});assert.equal(V.replay(s,LOG,100),null);
});
test('กองทัพและคำสั่งที่ผิดกติกาไม่ผ่าน',()=>{
 assert.ok(V.army(army(['Ridge','Lynx'],['Spike'],['air'])));
 for(const a of[null,{},army([]),{field:[-1],reserve:[],cards:[]},{field:[1.5],reserve:[],cards:[]},{field:['0'],reserve:[],cards:[]},{field:[9999],reserve:[],cards:[]},army(['Ridge'],[],['air','air']),army(['Ridge'],[],['constructor']),army(Array(31).fill('Ridge')),army(['Ridge'],Array(8).fill('Ridge')),army(Array(25).fill('Ridge'),[],['tank'])])assert.equal(V.army(a),null,JSON.stringify(a));
 for(const c of[null,{},[],['constructor',[1],1,1],['go'],['go',[],1,1],['go','1',1,1],['go',[0],1,1],['go',[1.5],1,1],['go',Array(61).fill(1),1,1],['go',[1],'1',2],['hold',[1],NaN,2],['fire',[1],-1],['fire',[1]],['ai',null],['card','air'],['card','toString',1,1],['tick']])assert.equal(V.order(c),null,JSON.stringify(c));
 assert.deepEqual([...V.order(['reserve',1,2,3])],['reserve']);assert.deepEqual([...V.order(['card','tank'])],['card','tank']);assert.equal(JSON.stringify(V.order(['go',[2,2,1],5,6,7])),'["go",[2,1],5,6]');assert.equal(JSON.stringify(V.order(['ai',[3],1])),'["ai",[3]]');
});
