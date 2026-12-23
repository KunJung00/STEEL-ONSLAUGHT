'use strict';
/* กติกากาชา: ค่าทั้งหมด การสุ่ม การันตี กระเป๋าเงิน คลัง และภารกิจ ไม่แตะ DOM หรือ Three.js
   หน้าจอสั่งงานผ่าน provider เท่านั้น ไม่มีส่วนไหนของ UI สุ่มผลหรือแก้ยอดเอง */
const GachaConfig={
 /* ของเริ่มต้นของผู้เล่นใหม่ */
 start:{gem:1600,ticket:10,token:0},
 /* จำนวนครั้งที่กดได้ → ราคาเป็นตั๋ว ป้ายส่วนลดคิดจากตัวเลขนี้ */
 cost:{1:1,10:9},
 /* ตั๋วไม่พอใช้เพชรแทนได้ ราคาต่อใบ */
 gemPerTicket:160,
 /* โอกาสต่อครั้งตามระดับ รวมต้องเป็น 1 */
 rates:{1:.5,2:.3,3:.145,4:.045,5:.01},
 /* การันตี: ไม่ได้ระดับ tier ติดกันจนถึงครั้งที่ at จะได้แน่นอน นับแยกตู้ */
 pity:{tier:5,at:90},
 /* กดชุด count ครั้งขึ้นไปได้ระดับ min ขึ้นไปอย่างน้อยหนึ่งใบ */
 batch:{count:10,min:3},
 /* เมื่อได้ระดับที่ตู้มีทหารเด่น โอกาสที่จะเป็นทหารเด่น */
 featuredShare:.5,
 /* ได้คนซ้ำแล้วเปลี่ยนเป็นเหรียญแลก และราคาแลกตามระดับ */
 duplicate:{1:2,2:5,3:15,4:60,5:200},
 exchange:{ticket:40,unit:{1:10,2:25,3:80,4:300,5:900}},
 /* รางวัลหลังรบ ไม่ได้วางทหารไม่ได้รางวัล */
 battle:{win:160,lose:60},
 /* จุดเริ่มนับรอบของทุกตู้ (24 ธ.ค. 2026 เวลาไทย) ครบ days แล้วเปลี่ยนทหารเด่นเอง
    pick: ทหารเด่นของแต่ละรอบ วนตามลำดับ [เผ่า, ประเภท] ใช้ได้ทั้งคู่หรืออย่างเดียว */
 epoch:Date.UTC(2026,11,23,17),
 banners:[
  {id:'recruit',name:['Recruitment','Supply Drop'],d:'เพิ่มโอกาสทหารเด่นทั้งเผ่า เปลี่ยนเผ่าทุก 14 วัน',days:14,tone:'#42cfff',
   pick:['Falcon','Wolf','Bear','Cobra','Rhino'].map(team=>[[team,'Ghost Sniper'],[team,'Fortress Gunner'],[team,'Exo Gunner'],[team,'Combat Medic'],[team,'Commando']])},
  {id:'elite',name:['Elite Forces','Summon'],d:'เพิ่มโอกาสหน่วยหนักและหน่วยระเบิด',days:28,tone:'#e8ad39',
   pick:['Rhino','Falcon'].map(team=>[[team,'Fortress Gunner'],[null,'Exo Gunner'],[null,'Grenadier']])},
  {id:'special',name:['Special Ops','Summon'],d:'เพิ่มโอกาสซุ่มยิง คอมมานโด และหน่วยล้วงหลัง',days:21,tone:'#7ea2ff',
   pick:['Cobra','Bear','Wolf'].map(team=>[[team,'Ghost Sniper'],[null,'Commando'],[null,'Infiltrator']])}
 ],
 /* แพ็คเกจซื้อด้วยเพชรในเกมเท่านั้น ไม่มีการจ่ายเงินจริง daily = รับได้วันละครั้ง */
 packs:[
  {id:'free',n:'เสบียงประจำวัน',d:'รับฟรีวันละครั้ง',gem:0,ticket:1,daily:true},
  {id:'one',n:'ตั๋วเดี่ยว',d:'ตั๋วสุ่ม 1 ใบ',gem:160,ticket:1},
  {id:'five',n:'ลังตั๋ว',d:'ตั๋วสุ่ม 5 ใบ',gem:760,ticket:5},
  {id:'ten',n:'ลังตั๋วใหญ่',d:'ตั๋วสุ่ม 10 ใบ',gem:1440,ticket:10}
 ],
 /* ภารกิจ: key คือตัวนับ  daily นับใหม่ทุกวัน */
 missions:[
  {id:'login',n:'รายงานตัวประจำวัน',key:'login',goal:1,gem:60,daily:true},
  {id:'battle',n:'รบจบ 1 รอบ',key:'battle',goal:1,ticket:1,daily:true},
  {id:'win',n:'ชนะ 2 รอบ',key:'win',goal:2,gem:160,daily:true},
  {id:'pull',n:'สุ่มทหาร 1 ครั้ง',key:'pull',goal:1,gem:40,daily:true},
  {id:'own10',n:'สะสมทหาร 10 คน',key:'owned',goal:10,gem:160},
  {id:'own30',n:'สะสมทหาร 30 คน',key:'owned',goal:30,ticket:3},
  {id:'own60',n:'สะสมทหาร 60 คน',key:'owned',goal:60,ticket:5},
  {id:'ownall',n:'สะสมทหารครบทุกคน',key:'owned',goal:UNITS.length,ticket:20},
  {id:'war10',n:'รบจบ 10 รอบ',key:'battles',goal:10,ticket:2}
 ],
 history:200
};
const GachaCore=(()=>{
 const C=GachaConfig,TIER_IDS=Object.keys(C.rates).map(Number),BY=new Map(UNITS.map(u=>[u.name,u])),DAY=864e5;
 const CUR=['gem','ticket','token'],banner=id=>C.banners.find(b=>b.id===id);
 const ERR={banner:'ไม่พบตู้นี้',count:'จำนวนครั้งไม่ถูกต้อง',ticket:'ตั๋วไม่พอ',gem:'เพชรไม่พอ',token:'เหรียญแลกไม่พอ',item:'ไม่พบรายการนี้',claimed:'รับไปแล้ว',goal:'ยังทำไม่ครบ'};
 const fail=code=>{const e=new Error(ERR[code]||code);e.code=code;throw e;};

 /* ---------- สถานะผู้เล่น: คลังเก็บด้วยชื่อ เพราะรหัส SO- เลื่อนได้เมื่อเพิ่มทหารกลางรายการ ---------- */
 const fresh=()=>({v:1,...C.start,owned:{},unseen:{},pity:{},cycle:{},pulls:0,battles:0,hist:[],once:{},daily:{day:'',n:{},got:{}}});
 const int=(v,d=0)=>Number.isSafeInteger(v)&&v>=0?v:d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 /* ข้อมูลที่อ่านกลับมาอาจเสียหรือมาจากรุ่นอื่น ค่าที่ใช้ไม่ได้กลับเป็นค่าเริ่มต้น */
 function clean(s){
  const o=fresh();if(!s||typeof s!=='object'||s.v!==1)return o;
  for(const k of CUR)o[k]=int(s[k],o[k]);for(const k of['pulls','battles'])o[k]=int(s[k]);
  for(const[k,v]of Object.entries(obj(s.owned)))if(BY.has(k)&&int(v))o.owned[k]=v;
  for(const k in obj(s.unseen))if(o.owned[k])o.unseen[k]=1;
  for(const b of C.banners){o.pity[b.id]=Math.min(int(obj(s.pity)[b.id]),C.pity.at-1);if(Number.isInteger(obj(s.cycle)[b.id]))o.cycle[b.id]=s.cycle[b.id];}
  if(Array.isArray(s.hist))o.hist=s.hist.filter(h=>h&&BY.has(h.n)).slice(0,C.history);
  for(const k in obj(s.once))o.once[k]=1;
  const d=obj(s.daily);o.daily={day:String(d.day||''),n:Object.fromEntries(Object.entries(obj(d.n)).map(([k,v])=>[k,int(v)])),got:{...obj(d.got)}};
  return o;
 }
 const dayOf=now=>{const d=new Date(now);return`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;};
 function today(s,now){const day=dayOf(now);if(s.daily.day!==day)s.daily={day,n:{login:1},got:{}};return s;}
 const count=(s,k,by=1)=>{s.daily.n[k]=(s.daily.n[k]||0)+by;};

 /* ---------- ตู้และรอบ ---------- */
 const cycleOf=(b,now)=>Math.floor((now-C.epoch)/(b.days*DAY));
 const endsAt=(b,now)=>C.epoch+(cycleOf(b,now)+1)*b.days*DAY;
 /* ทหารเด่นของรอบนี้ เรียงจากระดับสูงลงมา */
 function featured(b,now){
  const n=cycleOf(b,now),L=b.pick,rows=L[((n%L.length)+L.length)%L.length],out=[];
  rows.forEach(([team,kind])=>{const m=UNITS.filter(u=>u.kind===kind&&(!team||u.team===team));if(!m.length)return;
   if(team)out.push(...m);else out.push(m[(((n%m.length)+m.length)%m.length)],m[(((n+3)%m.length)+m.length)%m.length]);});
  return[...new Set(out)].sort((a,b)=>b.tier-a.tier);
 }

 /* ---------- การสุ่ม rng คืนค่า 0 ถึงน้อยกว่า 1 ---------- */
 function rollTier(rng,min=1){
  const T=TIER_IDS.filter(t=>t>=min),sum=T.reduce((a,t)=>a+C.rates[t],0);let r=rng()*sum;
  for(const t of T)if((r-=C.rates[t])<0)return t;return T[0];
 }
 function rollUnit(rng,tier,feat){
  const F=feat.filter(u=>u.tier===tier),pool=F.length&&rng()<C.featuredShare?F:UNITS.filter(u=>u.tier===tier);
  return pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))];
 }
 /* ราคาจริงของการกด n ครั้ง: ใช้ตั๋วก่อน ส่วนที่ขาดคิดเป็นเพชร */
 function quote(s,n){const need=C.cost[n];if(!need)fail('count');const ticket=Math.min(need,s.ticket),short=need-ticket;return{need,ticket,short,gem:short*C.gemPerTicket,off:Math.round((1-need/n)*100)};}
 function grant(s,u,unseen=true){const dup=!!s.owned[u.name];s.owned[u.name]=(s.owned[u.name]||0)+1;const token=dup?C.duplicate[u.tier]:0;s.token+=token;if(!dup&&unseen)s.unseen[u.name]=1;return{dup,token};}
 function summon(s,{banner:id,count:n,gems=false},now,rng){
  const b=banner(id);if(!b)fail('banner');if(!Number.isInteger(n)||!Object.hasOwn(C.cost,n))fail('count');
  const q=quote(s,n);if(q.short&&!gems)fail('ticket');if(q.gem>s.gem)fail('gem');
  s.ticket-=q.ticket;s.gem-=q.gem;
  const feat=featured(b,now),P=C.pity,out=[];let best=0;
  for(let i=0;i<n;i++){
   const k=(s.pity[id]||0)+1,forced=k>=P.at;
   const tier=forced?P.tier:rollTier(rng,n>=C.batch.count&&i===n-1&&best<C.batch.min?C.batch.min:1);
   s.pity[id]=tier>=P.tier?0:k;best=Math.max(best,tier);
   const u=rollUnit(rng,tier,feat),g=grant(s,u);
   out.push({unit:u,tier,...g,forced,featured:feat.includes(u)});
   s.hist.unshift({at:now,b:id,n:u.name,dup:g.dup?1:0});
  }
  s.hist.length=Math.min(s.hist.length,C.history);s.pulls+=n;s.cycle[id]=cycleOf(b,now);count(s,'pull',n);
  return{results:out,paid:{ticket:q.ticket,gem:q.gem}};
 }

 /* ---------- แพ็คเกจ แลกเปลี่ยน ภารกิจ ผลการรบ ---------- */
 function buy(s,id){
  const p=C.packs.find(p=>p.id===id);if(!p)fail('item');if(p.daily&&s.daily.got['pack:'+id])fail('claimed');if(p.gem>s.gem)fail('gem');
  s.gem-=p.gem;s.ticket+=p.ticket;if(p.daily)s.daily.got['pack:'+id]=1;return{pack:p};
 }
 function exchange(s,item){
  if(item==='ticket'){if(s.token<C.exchange.ticket)fail('token');s.token-=C.exchange.ticket;s.ticket++;return{ticket:1};}
  const u=BY.get(item);if(!u)fail('item');if(s.owned[u.name])fail('claimed');const cost=C.exchange.unit[u.tier];if(s.token<cost)fail('token');s.token-=cost;return{unit:u,...grant(s,u)};
 }
 const progress=(s,m)=>Math.min(m.goal,m.daily?s.daily.n[m.key]||0:m.key==='owned'?Object.keys(s.owned).length:s[m.key]||0);
 const claimed=(s,m)=>!!(m.daily?s.daily.got[m.id]:s.once[m.id]);
 const claimable=(s,m)=>!claimed(s,m)&&progress(s,m)>=m.goal;
 function claim(s,id){
  const m=C.missions.find(m=>m.id===id);if(!m)fail('item');if(claimed(s,m))fail('claimed');if(progress(s,m)<m.goal)fail('goal');
  (m.daily?s.daily.got:s.once)[m.id]=1;s.gem+=m.gem||0;s.ticket+=m.ticket||0;return{mission:m};
 }
 function battle(s,win){s.battles++;count(s,'battle');if(win)count(s,'win');const gem=C.battle[win?'win':'lose'];s.gem+=gem;return{gem};}
 function seen(s){s.unseen={};return{};}
 const packFree=s=>C.packs.some(p=>p.daily&&!s.daily.got['pack:'+p.id]);

 /* โอกาสเฉลี่ยของระดับการันตีเมื่อรวมการันตีแล้ว = 1 / จำนวนครั้งเฉลี่ยกว่าจะได้ */
 const effective=()=>{const p=C.rates[C.pity.tier];return p/(1-Math.pow(1-p,C.pity.at));};
 const ACTIONS={summon,buy:(s,r)=>buy(s,r.id),exchange:(s,r)=>exchange(s,r.item),claim:(s,r)=>claim(s,r.id),battle:(s,r)=>battle(s,!!r.win),seen};

 /* provider ในเครื่อง: อ่านสถานะล่าสุดทุกครั้ง ทำบนสำเนา บันทึกทั้งก้อนแล้วจึงคืนผล ผิดเงื่อนไขไม่มีอะไรเปลี่ยน
    ถ้าทำโหมดออนไลน์ ให้เขียน provider อีกตัวที่มี state() กับ request(action, data) เหมือนกันแต่ให้เซิร์ฟเวอร์สุ่มและเก็บยอด */
 function localProvider({read,write,now=Date.now,rng}){
  let mem=null,broken=false;
  const get=()=>today(clean(broken?mem:read()||mem),now());
  return{authoritative:false,state:get,
   request(action,data={}){
    if(!Object.hasOwn(ACTIONS,action))fail('item');
    const s=get(),r=ACTIONS[action](s,data,now(),rng);mem=s;if(!write(s))broken=true;return{...r,state:s};}};
 }
 /* เลขสุ่มจากตัวสุ่มของเบราว์เซอร์ที่เดาลำดับไม่ได้ */
 const secureRandom=()=>{const a=new Uint32Array(1);globalThis.crypto.getRandomValues(a);return a[0]/4294967296;};
 return{fresh,clean,today,cycleOf,endsAt,featured,quote,rollTier,progress,claimed,claimable,packFree,effective,localProvider,secureRandom,banner,unit:n=>BY.get(n)};
})();
