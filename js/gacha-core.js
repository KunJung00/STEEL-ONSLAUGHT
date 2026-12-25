'use strict';
/* กติกากาชาและเศรษฐกิจ: การสุ่ม การันตี กระเป๋าเงิน คลัง ภารกิจ สัญญาจ้าง เลเวล และผลรบ ไม่แตะ DOM หรือ Three.js
   แรงค์อยู่ใน js/rank-core.js ซึ่งต้องโหลดก่อนไฟล์นี้
   หน้าจอสั่งงานผ่าน provider เท่านั้น ไม่มีส่วนไหนของ UI สุ่มผลหรือแก้ยอดเอง */
const GachaConfig={
 /* ของเริ่มต้นของผู้เล่นใหม่ */
 start:{gem:1600,ticket:10,token:0,cash:0},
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
 /* ตัวซ้ำเก็บเป็นใบสำรอง duplicate = เหรียญที่ได้เมื่อขายหนึ่งใบ  exchange = ราคาแลกตามระดับ */
 duplicate:{1:2,2:5,3:15,4:60,5:200},
 exchange:{ticket:40,unit:{1:10,2:25,3:80,4:300,5:900}},
 /* จ้างทหารที่ยังไม่มีแบบเลือกคนเอง ราคาเป็นเพชรตามระดับ ไม่มีการสุ่ม เพชรจากการเติมเงินใช้ได้ที่นี่กับสายพรีเมียมของ pass เท่านั้น */
 hire:{1:80,2:250,3:900,4:2200,5:8000},
 /* ย้ายทหารจากโหมดแขกเข้าบัญชีได้ครั้งเดียว ไม่เกินจำนวนนี้ต่อระดับ รวมเท่ากับผลเฉลี่ยของการสุ่ม 20 ครั้งแรก
    ข้อมูลแขกแก้เองได้และเซิร์ฟเวอร์ตรวจไม่ได้ เพดานนี้ทำให้คนที่แก้ได้ไม่มากกว่าคนอื่น */
 move:{1:10,2:6,3:3,4:1},
 /* รางวัลหลังรบ ได้เฉพาะรอบที่เซิร์ฟเวอร์จับคู่ให้และตัดสินเอง (แมตช์จัดอันดับกับจับคู่ทั่วไป) รบกับบอตและห้องเพื่อนไม่ได้อะไร */
 battle:{win:{gem:160,cash:500},lose:{gem:60,cash:200}},
 /* เจอคนเดิมซ้ำในวันเดียวกัน ได้รางวัลไม่เกิน reward รอบ และคิด RP ไม่เกิน rank นัด กันปั๊มด้วยหลายบัญชี */
 repeat:{reward:3,rank:2},
 /* XP ต่อรอบ เงื่อนไขเดียวกับรางวัล  bet = ฝ่ายบุกเดิมพันแล้วเข้าช่วงต่อเวลาหรือหมดเวลา */
 xp:{win:100,lose:40,betWin:150,betLose:0},
 /* เลเวล: เลเวลแรกใช้ base XP เลเวลถัดไปเพิ่มทีละ step */
 level:{base:200,step:50,max:100},
 /* อีเวนต์ประจำสัปดาห์: รบบนแผนที่ของสัปดาห์ได้ XP คูณ xp แผนที่วนตามลำดับใน maps */
 event:{days:7,xp:1.5,maps:['city','port','forest','desert']},
 /* สัญญาจ้าง: ทหารในรายการ wage ลงรบได้จำกัด เริ่มที่ free แมตช์ จ่ายเงินเดือนตามระดับได้เพิ่ม add แมตช์ สะสมไม่เกิน max
    ระดับที่ไม่อยู่ใน wage ลงรบได้ไม่จำกัด ผู้เล่นที่เงินหมดจึงยังจัดทัพได้เสมอ */
 contract:{free:3,add:5,max:20,wage:{2:50,3:100,4:200,5:400}},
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
 /* แพ็คเกจซื้อด้วยเพชรที่ได้จากการเล่นหรือเงินในเกมเท่านั้น daily = รับได้วันละครั้ง */
 packs:[
  {id:'free',n:'เสบียงประจำวัน',d:'รับฟรีวันละครั้ง',gem:0,ticket:1,daily:true},
  {id:'one',n:'ตั๋วเดี่ยว',d:'ตั๋วสุ่ม 1 ใบ',gem:160,ticket:1},
  {id:'five',n:'ลังตั๋ว',d:'ตั๋วสุ่ม 5 ใบ',gem:760,ticket:5},
  {id:'ten',n:'ลังตั๋วใหญ่',d:'ตั๋วสุ่ม 10 ใบ',gem:1440,ticket:10},
  {id:'cash1',n:'ตั๋วจากคลังทัพ',d:'ใช้เงินที่ได้จากการรบ',cash:500,ticket:1},
  {id:'cash10',n:'ลังตั๋วจากคลังทัพ',d:'ใช้เงินที่ได้จากการรบ',cash:4500,ticket:10}
 ],
 /* ภารกิจ: key คือตัวนับ  daily นับใหม่ทุกวัน */
 missions:[
  {id:'login',n:'รายงานตัวประจำวัน',key:'login',goal:1,gem:60,daily:true},
  {id:'battle',n:'เล่นกับคนจบ 1 รอบ',key:'battle',goal:1,ticket:1,daily:true},
  {id:'win',n:'ชนะคน 2 รอบ',key:'win',goal:2,gem:160,daily:true},
  {id:'pull',n:'สุ่มทหาร 1 ครั้ง',key:'pull',goal:1,gem:40,daily:true},
  {id:'own10',n:'สะสมทหาร 10 คน',key:'owned',goal:10,gem:160},
  {id:'own30',n:'สะสมทหาร 30 คน',key:'owned',goal:30,ticket:3},
  {id:'own60',n:'สะสมทหาร 60 คน',key:'owned',goal:60,ticket:5},
  {id:'ownall',n:'สะสมทหารครบทุกคน',key:'owned',goal:UNITS.length,ticket:20},
  {id:'war10',n:'เล่นกับคนจบ 10 รอบ',key:'battles',goal:10,ticket:2}
 ],
 /* Battle Pass: รอบละ days วัน นับจาก epoch  xp = XP ต่อขั้น  mission = XP ของพาสจากภารกิจประจำวันหนึ่งข้อ (รบกับคนได้เท่ากับ XP ของรอบนั้น)
    gem = ราคาสายพรีเมียม ใช้เพชรจากการเติมได้ ของในสายนี้จึงห้ามมีตั๋ว เพชร เงิน หรืออะไรที่แลกเป็นการสุ่มได้
    free, prem = [ขั้น, ของ]  pick = เลือกทหารระดับนั้นเองหนึ่งคน  look = ของตกแต่งประจำรอบ  tones = สีของตกแต่ง วนตามรอบ */
 pass:{days:28,levels:30,xp:250,mission:50,gem:900,
  free:Array.from({length:30},(_,i)=>[i+1,i===29?{ticket:3}:[{cash:200},{gem:60},{cash:300},{cash:200},{ticket:1}][i%5]]),
  prem:[[3,{pick:2}],[6,{look:'frame'}],[9,{pick:2}],[12,{pick:3}],[15,{look:'banner'}],[18,{pick:2}],[21,{pick:3}],[24,{look:'fx'}],[27,{pick:2}],[30,{pick:4}]],
  tones:[['#ffd0b0','#e0562e','#6e1d12'],['#b8fff0','#25b59a','#0c4f49'],['#ffc4e6','#d2468f','#5e1742'],['#d6f0ff','#3f9be0','#143f70']]},
 history:200
};
const GachaCore=(()=>{
 const C=GachaConfig,TIER_IDS=Object.keys(C.rates).map(Number),BY=new Map(UNITS.map(u=>[u.name,u])),DAY=864e5;
 const CUR=['gem','ticket','token','cash'],banner=id=>C.banners.find(b=>b.id===id);
 const ERR={banner:'ไม่พบตู้นี้',count:'จำนวนครั้งไม่ถูกต้อง',ticket:'ตั๋วไม่พอ',gem:'เพชรไม่พอ',topup:'เพชรจากการเติมเงินใช้สุ่มหรือซื้อตั๋วไม่ได้',token:'เหรียญแลกไม่พอ',item:'ไม่พบรายการนี้',claimed:'รับไปแล้ว',goal:'ยังทำไม่ครบ',cash:'เงินไม่พอ',full:'สัญญาเต็มแล้ว',contract:'มีทหารหมดสัญญาในกองทัพ',owned:'มีทหารที่ยังไม่ได้สะสมในกองทัพ',copies:'ใส่ทหารคนเดียวกันเกินจำนวนใบที่มี',spare:'ไม่มีใบซ้ำให้ขาย',army:'กองทัพไม่ถูกต้อง',battle:'รอบนี้บันทึกผลไม่ได้',look:'ยังไม่ปลดล็อกรายการนี้',pass:'ปลดล็อกสายพรีเมียมของรอบนี้แล้ว',nopass:'ยังไม่มีรางวัลให้รับ',pick:'ไม่มีสิทธิ์เลือกทหารระดับนี้',move:'เลือกทหารเกินจำนวนที่ย้ายได้',moved:'บัญชีนี้ย้ายทหารไปแล้ว'};
 const fail=code=>{const e=new Error(ERR[code]||code);e.code=code;throw e;};

 /* ---------- Battle Pass: free, paid = ขั้นสูงสุดที่รับรางวัลแล้วของแต่ละสาย  own = ของตกแต่งที่ได้ถาวร  due = สิทธิ์เลือกทหารที่ยังไม่ได้ใช้ ตามระดับ ---------- */
 const P=C.pass,passFresh=(season=0)=>({season,xp:0,prem:0,free:0,paid:0,own:[],due:{}});
 const passAt=now=>Math.max(1,Math.floor((now-C.epoch)/(P.days*DAY))+1),passEnds=n=>C.epoch+n*P.days*DAY,passLevel=p=>Math.min(P.levels,Math.floor(p.xp/P.xp));
 const PASS_LOOK=/^(frame|banner|fx)-p([1-9]\d{0,3})$/,passTone=id=>{const m=PASS_LOOK.exec(id||'');return m?P.tones[(m[2]-1)%P.tones.length]:null;};
 function passClean(r){
  const o=passFresh();r=obj(r);for(const k of['season','xp'])o[k]=int(r[k]);o.prem=r.prem?1:0;for(const k of['free','paid'])o[k]=Math.min(int(r[k]),P.levels);
  if(Array.isArray(r.own))o.own=[...new Set(r.own.filter(v=>typeof v==='string'&&PASS_LOOK.test(v)))];for(const t of TIER_IDS){const n=int(obj(r.due)[t]);if(n)o.due[t]=n;}return o;
 }
 /* ของที่รับได้ตอนนี้ [สาย, ขั้น, ของ] */
 const passReady=p=>{const lv=passLevel(p);return[...P.free.filter(([l])=>l>p.free&&l<=lv).map(([l,g])=>['free',l,g]),...(p.prem?P.prem.filter(([l])=>l>p.paid&&l<=lv).map(([l,g])=>['prem',l,g]):[])];};
 function passTake(s){
  const p=s.pass,L=passReady(p),lv=passLevel(p);
  for(const[,,g]of L){for(const k of CUR)s[k]+=g[k]||0;if(g.look){const id=`${g.look}-p${p.season}`;if(!p.own.includes(id))p.own.push(id);}if(g.pick)p.due[g.pick]=(p.due[g.pick]||0)+1;}
  p.free=Math.max(p.free,lv);if(p.prem)p.paid=Math.max(p.paid,lv);return L;
 }
 /* ขึ้นรอบใหม่: ของที่ถึงขั้นแล้วแต่ยังไม่ได้กดรับเข้ากระเป๋าให้เอง */
 function passRoll(s,now){const n=passAt(now),p=s.pass;if(p.season>=n)return;if(p.season)passTake(s);s.pass={...passFresh(n),own:p.own,due:p.due};}
 /* ซื้อแล้วรับของพรีเมียมของขั้นที่ผ่านมาแล้วได้ด้วย  ใช้เพชรจากการเติมก่อนเหมือน hire */
 function passBuy(s){const p=s.pass,gem=P.gem;if(p.prem)fail('pass');if(gem>s.gem)fail('gem');s.gem-=gem;s.gemPaid=Math.max(0,s.gemPaid-gem);p.prem=1;return{gem};}
 function passClaim(s){if(!passReady(s.pass).length)fail('nopass');return{got:passTake(s).map(([,,g])=>g)};}
 /* เลือกคนที่มีแล้วได้เพิ่มอีกใบ แต่ใบนั้นขายไม่ได้ (นับใน paid) เพชรจากการเติมจึงกลายเป็นเหรียญแลกตั๋วไม่ได้ */
 function passPick(s,name){
  const u=BY.get(name);if(!u)fail('item');const d=s.pass.due;if(!d[u.tier])fail('pick');if(!--d[u.tier])delete d[u.tier];
  const g=grant(s,u);if(g.dup)s.paid[u.name]=(s.paid[u.name]||0)+1;return{unit:u,...g};
 }

 /* ---------- สถานะผู้เล่น: คลังเก็บด้วยชื่อ เพราะรหัส SO- เลื่อนได้เมื่อเพิ่มทหารกลางรายการ ---------- */
 const fresh=()=>({v:1,...C.start,gemPaid:0,owned:{},paid:{},unseen:{},pity:{},cycle:{},pulls:0,battles:0,xp:0,rank:RankCore.fresh(),look:{avatar:'',frame:'',banner:'',fx:'',medal:'',region:''},contract:{},pass:passFresh(),runs:0,run:null,hist:[],once:{},daily:{day:'',n:{},got:{}}});
 const int=(v,d=0)=>Number.isSafeInteger(v)&&v>=0?v:d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 /* ข้อมูลที่อ่านกลับมาอาจเสียหรือมาจากรุ่นอื่น ค่าที่ใช้ไม่ได้กลับเป็นค่าเริ่มต้น */
 function clean(s){
  const o=fresh();if(!s||typeof s!=='object'||s.v!==1)return o;
  for(const k of CUR)o[k]=int(s[k],o[k]);for(const k of['pulls','battles','runs'])o[k]=int(s[k]);
  /* gemPaid = ส่วนของ gem ที่มาจากการเติมเงิน */
  o.gemPaid=Math.min(int(s.gemPaid),o.gem);
  /* บัญชีรุ่นก่อนมีแรงค์: แต้มเดิมกับจำนวนรอบที่รบกลายเป็น XP */
  o.xp='xp'in s?int(s.xp):int(s.pts)+o.battles*C.xp.lose;o.rank=RankCore.clean(s.rank);
  for(const[k,v]of Object.entries(obj(s.owned)))if(BY.has(k)&&int(v))o.owned[k]=v;
  /* paid = ใบซ้ำที่ได้เหรียญไปแล้วตอนสุ่ม ขายอีกไม่ได้ ข้อมูลรุ่นที่ยังไม่มีช่องนี้ได้เหรียญมาแล้วทุกใบที่ซ้ำ */
  for(const k in o.owned){const n=Math.min(s.paid?int(obj(s.paid)[k]):o.owned[k]-1,o.owned[k]-1);if(n>0)o.paid[k]=n;}
  for(const[k,v]of Object.entries(obj(s.contract)))if(limited(BY.get(k)))o.contract[k]=Math.min(int(v),C.contract.max);
  {const r=obj(s.run);if(int(r.id)&&int(r.at)&&typeof r.room==='string')o.run={id:r.id,at:r.at,bet:!!r.bet,room:r.room,...(typeof r.map==='string'?{map:r.map}:{})};}
  for(const k in obj(s.unseen))if(o.owned[k])o.unseen[k]=1;
  for(const b of C.banners){o.pity[b.id]=Math.min(int(obj(s.pity)[b.id]),C.pity.at-1);if(Number.isInteger(obj(s.cycle)[b.id]))o.cycle[b.id]=s.cycle[b.id];}
  if(Array.isArray(s.hist))o.hist=s.hist.filter(h=>h&&BY.has(h.n)).slice(0,C.history);
  for(const k in obj(s.once))o.once[k]=1;
  o.pass=passClean(s.pass);
  for(const k in o.look){const v=obj(s.look)[k];if(v&&lookOk(o,k,v))o.look[k]=v;}
  const d=obj(s.daily);o.daily={day:String(d.day||''),n:Object.fromEntries(Object.entries(obj(d.n)).map(([k,v])=>[k,int(v)])),got:{...obj(d.got)}};
  return o;
 }
 /* วันใหม่เริ่มเที่ยงคืนเวลาไทยเสมอ เครื่องผู้เล่นกับเซิร์ฟเวอร์จึงนับวันเดียวกัน */
 const dayOf=now=>{const d=new Date(now+7*36e5);return`${d.getUTCFullYear()}-${d.getUTCMonth()+1}-${d.getUTCDate()}`;};
 function today(s,now){const day=dayOf(now);if(s.daily.day!==day)s.daily={day,n:{login:1},got:{}};RankCore.roll(s.rank,now);passRoll(s,now);return s;}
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
 /* ---------- เพชรจากการเติมเงิน อยู่ในยอด gem เดียวกันแต่นับแยกด้วย gemPaid ห้ามใช้กับอะไรที่สุ่ม ---------- */
 const gemFree=s=>s.gem-s.gemPaid;
 const needFree=(s,n)=>{if(n>s.gem)fail('gem');if(n>gemFree(s))fail('topup');};
 /* เรียกจาก worker/topup.js เท่านั้น ไม่อยู่ใน ACTIONS  โบนัสมาพร้อมการจ่ายเงิน จึงนับเป็นเพชรจากการเติมด้วย */
 const topup={
  credit(s,n){s.gem+=n;s.gemPaid+=n;},
  /* คืนเงิน: หักเพชรจากการเติมก่อน ใช้ไปแล้วจึงหักส่วนที่เหลือ ไม่ให้ติดลบ คืนจำนวนที่หักไม่ได้ */
  debit(s,n){const take=Math.min(n,s.gem);s.gem-=take;s.gemPaid=Math.min(Math.max(0,s.gemPaid-n),s.gem);return n-take;}
 };
 function grant(s,u,unseen=true){const dup=!!s.owned[u.name];s.owned[u.name]=(s.owned[u.name]||0)+1;if(!dup&&unseen)s.unseen[u.name]=1;return{dup};}
 function summon(s,{banner:id,count:n,gems=false},now,rng){
  const b=banner(id);if(!b)fail('banner');if(!Number.isInteger(n)||!Object.hasOwn(C.cost,n))fail('count');
  const q=quote(s,n);if(q.short&&!gems)fail('ticket');needFree(s,q.gem);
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
  const p=C.packs.find(p=>p.id===id);if(!p)fail('item');if(p.daily&&s.daily.got['pack:'+id])fail('claimed');needFree(s,p.gem||0);if((p.cash||0)>s.cash)fail('cash');
  s.gem-=p.gem||0;s.cash-=p.cash||0;s.ticket+=p.ticket;if(p.daily)s.daily.got['pack:'+id]=1;return{pack:p};
 }
 function exchange(s,item){
  if(item==='ticket'){if(s.token<C.exchange.ticket)fail('token');s.token-=C.exchange.ticket;s.ticket++;return{ticket:1};}
  const u=BY.get(item);if(!u)fail('item');if(s.owned[u.name])fail('claimed');const cost=C.exchange.unit[u.tier];if(s.token<cost)fail('token');s.token-=cost;return{unit:u,...grant(s,u)};
 }
 /* จ้างทหารที่เลือกเอง ใช้เพชรจากการเติมก่อน เพราะเพชรที่เล่นได้ใช้ได้กว้างกว่า */
 function hire(s,name){
  const u=BY.get(name);if(!u)fail('item');if(s.owned[u.name])fail('claimed');const gem=C.hire[u.tier];if(gem>s.gem)fail('gem');
  s.gem-=gem;s.gemPaid=Math.max(0,s.gemPaid-gem);return{unit:u,gem,...grant(s,u)};
 }
 /* ขายใบซ้ำทีละใบ ใบสุดท้ายขายไม่ได้ คอลเลกชันจึงไม่หาย */
 const spare=(s,u)=>Math.max(0,(s.owned[u.name]||0)-1-(s.paid[u.name]||0));
 function sell(s,name){
  const u=BY.get(name);if(!u)fail('item');if(!spare(s,u))fail('spare');const token=C.duplicate[u.tier];s.owned[u.name]--;s.token+=token;return{unit:u,token};
 }
 /* names = ทหารที่ผู้เล่นเลือกย้ายจากโหมดแขก คนที่บัญชีมีแล้วไม่นับ */
 function move(s,names){
  if(s.once.guest)fail('moved');if(!Array.isArray(names)||names.length>200)fail('item');
  const L=[...new Set(names)].map(n=>BY.get(n)||fail('item')).filter(u=>!s.owned[u.name]),n={};if(!L.length)fail('item');
  for(const u of L)if((n[u.tier]=(n[u.tier]||0)+1)>(C.move[u.tier]||0))fail('move');
  for(const u of L)grant(s,u);s.once.guest=1;return{moved:L.length};
 }
 const progress=(s,m)=>Math.min(m.goal,m.daily?s.daily.n[m.key]||0:m.key==='owned'?Object.keys(s.owned).length:s[m.key]||0);
 const claimed=(s,m)=>!!(m.daily?s.daily.got[m.id]:s.once[m.id]);
 const claimable=(s,m)=>!claimed(s,m)&&progress(s,m)>=m.goal;
 function claim(s,id){
  const m=C.missions.find(m=>m.id===id);if(!m)fail('item');if(claimed(s,m))fail('claimed');if(progress(s,m)<m.goal)fail('goal');
  (m.daily?s.daily.got:s.once)[m.id]=1;s.gem+=m.gem||0;s.ticket+=m.ticket||0;if(m.daily)s.pass.xp+=P.mission;return{mission:m};
 }
 /* ---------- สัญญาจ้าง ---------- */
 const limited=u=>!!u&&Object.hasOwn(C.contract.wage,u.tier),wage=u=>C.contract.wage[u.tier]||0;
 /* ลงรบได้เฉพาะทหารที่สะสมแล้ว ระดับที่ไม่มีสัญญา (T1) ใช้ได้ทุกคนเสมอ */
 const has=(s,u)=>!limited(u)||!!s.owned[u.name];
 /* จำนวนคนที่ใส่ในกองทัพเดียวได้ = จำนวนใบที่มี  T1 ไม่จำกัด */
 const copies=(s,u)=>limited(u)?s.owned[u.name]||0:Infinity;
 /* จำนวนแมตช์ที่เหลือในสัญญา ไม่ดูว่ามีทหารหรือไม่ */
 const matches=(s,u)=>!limited(u)?Infinity:Object.hasOwn(s.contract,u.name)?s.contract[u.name]:C.contract.free;
 /* เหตุผลที่กองทัพนี้ลงรบไม่ได้ '' = ลงได้  free = รอบที่ไม่มีรางวัล ไม่ใช้สัญญา */
 const unfit=(s,names,free)=>{const L=names.map(n=>BY.get(n));const n=new Map();for(const u of L)n.set(u,(n.get(u)||0)+1);
  return L.some(u=>!has(s,u))?'owned':[...n].some(([u,k])=>k>copies(s,u))?'copies':!free&&L.some(u=>!matches(s,u))?'contract':'';};
 function pay(s,name){
  const u=BY.get(name);if(!limited(u))fail('item');if(!has(s,u))fail('owned');const n=matches(s,u)+C.contract.add,cash=wage(u);if(n>C.contract.max)fail('full');if(cash>s.cash)fail('cash');
  s.cash-=cash;s.contract[u.name]=n;return{unit:u,left:n};
 }

 /* ---------- รอบรบที่มีรางวัล: เริ่ม → จบ หรือออกกลางคัน  เรียกได้จาก versus เท่านั้น ---------- */
 const levelOf=xp=>{const L=C.level;let lv=1,need=L.base;while(lv<L.max&&xp>=need){xp-=need;lv++;need+=L.step;}return{lv,at:lv<L.max?xp:0,next:lv<L.max?need:null};};
 const eventAt=now=>{const E=C.event,n=Math.floor((now-C.epoch)/(E.days*DAY)),L=E.maps.length;return{n,map:E.maps[((n%L)+L)%L],ends:C.epoch+(n+1)*E.days*DAY};};
 /* รอบที่ออกกลางคันไม่ได้อะไรเลย สัญญาที่หักไปแล้วไม่คืน */
 const abandon=s=>{const r=s.run;s.run=null;return!!r;};
 /* หักสัญญาคนละหนึ่งแมตช์ไม่ว่าจะส่งกี่คน รอบก่อนที่ยังไม่จบถือว่าออกกลางคัน */
 function start(s,{army,bet,map},now){
  if(!Array.isArray(army)||!army.length||army.length>200)fail('army');const L=[...new Set(army)].map(n=>BY.get(n)||fail('army'));
  const bad=unfit(s,army);if(bad)fail(bad);const quit=abandon(s);
  for(const u of L)if(limited(u))s.contract[u.name]=matches(s,u)-1;
  s.run={id:++s.runs,at:now,bet:!!bet,...(MAPS.some(m=>m.id===map)?{map}:{})};return{id:s.runs,quit};
 }
 function reward(s,{win,late}){
  const r=s.run;win=!!win;s.run=null;
  s.battles++;count(s,'battle');if(win)count(s,'win');const{gem,cash}=C.battle[win?'win':'lose'];s.gem+=gem;s.cash+=cash;
  const base=C.xp[r.bet&&late?win?'betWin':'betLose':win?'win':'lose'],event=!!r.map&&eventAt(r.at).map===r.map,xp=Math.round(base*(event?C.event.xp:1)),lv=levelOf(s.xp).lv;s.xp+=xp;s.pass.xp+=xp;
  return{gem,cash,xp,event,lv:levelOf(s.xp).lv>lv?levelOf(s.xp).lv:0};
 }
 /* ---------- เล่นกับคน: เรียกจาก worker/room.js เท่านั้น ไม่อยู่ใน ACTIONS เบราว์เซอร์จึงสั่งเองไม่ได้ ---------- */
 const NONE={gem:0,cash:0,xp:0};
 /* จำนวนนัดจัดอันดับที่เจอคนนี้วันนี้ และรายชื่อคนที่ครบโควตาแล้ว คิวจะไม่จับคู่ให้อีกจนถึงวันใหม่ */
 const met=(s,foe)=>s.daily.n['rk:'+foe]||0,worn=s=>Object.keys(s.daily.n).filter(k=>k.startsWith('rk:')&&s.daily.n[k]>=C.repeat.rank).map(k=>+k.slice(3));
 /* สำเนาที่ส่งให้เบราว์เซอร์ ตัดตัวนับที่มีเลขผู้เล่นคนอื่นออก */
 const pub=s=>({...s,daily:{...s.daily,n:Object.fromEntries(Object.entries(s.daily.n).filter(([k])=>!k.includes(':')))}});
 const versus={
  start(s,{army,bet,room,map},now){const r=start(s,{army,bet,map},now);s.run.room=room;return r;},
  /* foe = เลขผู้เล่นของคู่ต่อสู้  quit = ยอมแพ้หรือหลุดนาน แพ้และไม่ได้เงิน  รอบที่ปิดไปแล้วไม่ได้อะไรซ้ำ
     rank = {id, foe, bet} เฉพาะห้องจัดอันดับ คิด RP แยกจากรอบรบ หนีไปเริ่มรอบอื่นจึงยังเสีย RP
     capped = เจอคนเดิมครบโควตาของวันแล้ว จึงไม่ได้รางวัลหรือไม่คิด RP */
  finish(s,{room,win,late,quit,rank,foe},now){
   const mine=!!s.run&&s.run.room===room;let out={...NONE};
   if(mine){count(s,'vs:'+foe);if(quit)abandon(s);else if(s.daily.n['vs:'+foe]>C.repeat.reward){abandon(s);out.capped=true;}else out=reward(s,{win,late});}
   if(rank&&s.rank.last!==rank.id){
    if(met(s,foe)>=C.repeat.rank){s.rank.last=rank.id;out.capped=true;}
    else{count(s,'rk:'+foe);out.rank=RankCore.apply(s.rank,{...rank,result:win?'win':'loss',bet:!!rank.bet&&!!(late||quit)},now);}
   }
   return out;
  },
  /* การรบไม่จบตามเวลา: คืนสัญญา นัดจัดอันดับนับเป็นเสมอ */
  draw(s,{army,room,rank},now){versus.undo(s,{army,room});return{...NONE,...(rank&&s.rank.last!==rank.id?{rank:RankCore.apply(s.rank,{...rank,result:'draw'},now)}:{})};},
  /* อีกฝ่ายเริ่มไม่ได้: คืนสัญญา */
  undo(s,{army,room}){if(!s.run||s.run.room!==room)return;s.run=null;for(const n of new Set(army)){const u=BY.get(n);if(limited(u))s.contract[n]=Math.min(C.contract.max,matches(s,u)+1);}}
 };
 /* ---------- โปรไฟล์: ของตกแต่งที่ปลดล็อกแล้วเท่านั้น รูปประจำตัวใช้ทหารระดับ 1 หรือที่สะสมได้ ---------- */
 function lookOk(s,k,v){return typeof v!=='string'?false:k==='region'?Object.hasOwn(RankConfig.regions,v):k==='avatar'?BY.has(v)&&(BY.get(v).tier===1||!!s.owned[v]):v.startsWith(k+'-')&&(RankCore.has(s.rank,v)||s.pass.own.includes(v));}
 function look(s,r){const L=Object.keys(s.look).filter(k=>Object.hasOwn(r,k));if(!L.length||L.some(k=>r[k]!==''&&!lookOk(s,k,r[k])))fail('look');for(const k of L)s.look[k]=r[k];return{};}
 const avatarOf=k=>BY.get(k&&k.avatar)||UNITS.find(u=>u.tier===1);
 function seen(s){s.unseen={};return{};}
 const packFree=s=>C.packs.some(p=>p.daily&&!s.daily.got['pack:'+p.id]);

 /* โอกาสเฉลี่ยของระดับการันตีเมื่อรวมการันตีแล้ว = 1 / จำนวนครั้งเฉลี่ยกว่าจะได้ */
 const effective=()=>{const p=C.rates[C.pity.tier];return p/(1-Math.pow(1-p,C.pity.at));};
 const ACTIONS={summon,buy:(s,r)=>buy(s,r.id),exchange:(s,r)=>exchange(s,r.item),hire:(s,r)=>hire(s,r.name),sell:(s,r)=>sell(s,r.name),claim:(s,r)=>claim(s,r.id),move:(s,r)=>move(s,r.units),pay:(s,r)=>pay(s,r.name),passbuy:passBuy,passclaim:passClaim,passpick:(s,r)=>passPick(s,r.name),seen,look,
  /* ดูฉากเลื่อนยศแล้ว */
  rankseen(s){const p=RankCore.pending(s.rank);if(p)s.rank.seen=p[1];return{};}};

 /* provider ในเครื่อง: อ่านสถานะล่าสุดทุกครั้ง ทำบนสำเนา บันทึกทั้งก้อนแล้วจึงคืนผล ผิดเงื่อนไขไม่มีอะไรเปลี่ยน
    บัญชีออนไลน์ใช้ act() ตัวเดียวกันบนเซิร์ฟเวอร์ (worker/index.js) */
 function act(s,action,data,now,rng){if(!Object.hasOwn(ACTIONS,action))fail('item');return ACTIONS[action](s,data&&typeof data==='object'?data:{},now,rng);}
 function localProvider({read,write,now=Date.now,rng}){
  let mem=null,broken=false;
  const get=()=>today(clean(broken?mem:read()||mem),now());
  return{authoritative:false,state:get,
   request(action,data={}){
    const s=get(),r=act(s,action,data,now(),rng);mem=s;if(!write(s))broken=true;return{...r,state:s};}};
 }
 /* เลขสุ่มจากตัวสุ่มของเบราว์เซอร์ที่เดาลำดับไม่ได้ */
 const secureRandom=()=>{const a=new Uint32Array(1);globalThis.crypto.getRandomValues(a);return a[0]/4294967296;};
 return{fresh,clean,today,dayOf,act,versus,topup,gemFree,worn,pub,limited,wage,has,copies,spare,matches,unfit,why:code=>ERR[code],levelOf,eventAt,avatarOf,cycleOf,endsAt,featured,quote,rollTier,progress,claimed,claimable,packFree,effective,passLevel,passReady,passEnds,passTone,localProvider,secureRandom,banner,unit:n=>BY.get(n)};
})();
/* ให้เซิร์ฟเวอร์ใช้กติกาชุดเดียวกันได้ เพราะที่นั่นแต่ละไฟล์มี scope ของตัวเอง */
globalThis.GachaCore=GachaCore;globalThis.GachaConfig=GachaConfig;
