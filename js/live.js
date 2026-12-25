'use strict';
/* ค่าของเกมที่ผู้ดูแลปรับได้จากหน้า /admin โดยไม่ต้อง deploy ใช้ร่วมกันสามที่: เกม เซิร์ฟเวอร์ และหน้าผู้ดูแล ไม่แตะ DOM
   ค่าเริ่มต้นคือค่าใน GachaConfig, RankConfig และ TopupConfig  ที่นี่บอกว่าปรับอะไรได้และในช่วงไหน แล้วเขียนทับลงในสามก้อนนั้น
   ค่าทหาร แผนที่ และกติกาการรบปรับที่นี่ไม่ได้ เพราะเบราว์เซอร์กับเซิร์ฟเวอร์ต้องจำลองได้ตรงกัน และต้องทดสอบสมดุลก่อน */
const Live=(()=>{
 const site={notice:'',signup:true,quick:true,ranked:true,topup:true},ROOT={site,gacha:GachaConfig,rank:RankConfig,topup:TopupConfig};
 const int=(p,n,min,max,unit)=>({p,n,type:'int',min,max,unit}),pct=(p,n,min=.001,max=1)=>({p,n,type:'pct',min,max,unit:'%'}),num=(p,n,min,max,unit)=>({p,n,type:'num',min,max,unit}),bool=(p,n)=>({p,n,type:'bool'}),TIERS=[1,2,3,4,5];
 const GROUPS=[
  {id:'site',n:'ประกาศและการเปิดปิด',d:'ปิดคิวแล้ว คู่ที่กำลังรบอยู่เล่นต่อจนจบ ห้องชวนเพื่อนยังเปิดได้',f:[{p:'site.notice',n:'ประกาศในกล่องข้อความ',type:'text',max:300},bool('site.signup','เปิดรับสมัครบัญชีใหม่'),bool('site.quick','เปิดจับคู่ทั่วไป'),bool('site.ranked','เปิดแมตช์จัดอันดับ'),bool('site.topup','เปิดเติมเพชร')]},
  {id:'topup',n:'แพ็กเติมเพชร',d:`ราคาเป็นหน่วยย่อยของ ${TopupConfig.currency} เช่น 499 คือ 4.99 รายการที่สั่งซื้อไปแล้วไม่เปลี่ยน`,f:[...TopupConfig.packs.flatMap(p=>[int(`topup.packs.${p.id}.amount`,`${p.n}: ราคา`,50,50000,'หน่วยย่อย'),int(`topup.packs.${p.id}.gem`,`${p.n}: เพชร`,1,100000),int(`topup.packs.${p.id}.bonus`,`${p.n}: โบนัส`,0,100000)]),int('topup.cap.adult','วงเงินสูงสุดต่อเดือน',0,100000,'หน่วยย่อย'),int('topup.cap.minor','วงเงินสูงสุดต่อเดือนของผู้เยาว์',0,100000,'หน่วยย่อย')]},
  {id:'fx',n:'อัตราแลกเปลี่ยนที่แสดง',d:`ใช้แสดงราคาเทียบให้ผู้เล่นเท่านั้น ยอดที่ตัดจริงเป็น ${TopupConfig.currency} เสมอ`,f:Object.entries(TopupConfig.rates).map(([k,x])=>num(`topup.rates.${k}.r`,`1 ${TopupConfig.currency} เป็น${x.n}`,+(x.r/5).toPrecision(3),+(x.r*5).toPrecision(3),k))},
  {id:'reward',n:'รางวัลหลังรบ',d:'ได้เฉพาะแมตช์จัดอันดับและจับคู่ทั่วไป',f:[int('gacha.battle.win.gem','ชนะ: เพชร',0,5000),int('gacha.battle.win.cash','ชนะ: เงิน',0,20000),int('gacha.battle.lose.gem','แพ้: เพชร',0,5000),int('gacha.battle.lose.cash','แพ้: เงิน',0,20000),
   int('gacha.xp.win','ชนะ: XP',0,5000),int('gacha.xp.lose','แพ้: XP',0,5000),int('gacha.xp.betWin','เดิมพันแล้วชนะ: XP',0,5000),int('gacha.xp.betLose','เดิมพันแล้วแพ้: XP',0,5000),num('gacha.event.xp','ตัวคูณ XP ของแผนที่ประจำสัปดาห์',1,5,'เท่า'),int('gacha.repeat.reward','เจอคนเดิมได้รางวัลต่อวัน',1,50,'รอบ')]},
  {id:'mission',n:'รางวัลภารกิจ',d:'มีผลกับภารกิจที่ยังไม่ได้กดรับ',f:GachaConfig.missions.map(m=>int(`gacha.missions.${m.id}.${m.gem?'gem':'ticket'}`,`${m.n}: ${m.gem?'เพชร':'ตั๋ว'}`,1,m.gem?5000:100))},
  {id:'rates',n:'โอกาสสุ่มทหาร',d:'ห้าระดับต้องรวมกันได้ 100% ผู้เล่นเห็นตัวเลขชุดนี้ในหน้ากาชา',f:[...TIERS.map(t=>pct('gacha.rates.'+t,`ระดับ ${t}`)),int('gacha.pity.at','การันตีระดับ 5 ภายใน',2,500,'ครั้ง'),pct('gacha.featuredShare','โอกาสเป็นทหารเด่นเมื่อได้ระดับที่มีทหารเด่น',0)]},
  {id:'price',n:'ราคา',d:'แพ็คเกจตั๋วและราคาแลกในหน้ากาชา',f:[int('gacha.cost.10','สุ่ม 10 ครั้งใช้ตั๋ว',1,10,'ใบ'),int('gacha.gemPerTicket','เพชรที่ใช้แทนตั๋ว 1 ใบ',1,10000),...GachaConfig.packs.filter(p=>!p.daily).map(p=>int(`gacha.packs.${p.id}.${p.gem?'gem':'cash'}`,`${p.n} (${p.ticket} ใบ): ${p.gem?'เพชร':'เงิน'}`,1,100000)),
   int('gacha.exchange.ticket','แลกตั๋ว 1 ใบ: เหรียญ',1,10000),...TIERS.map(t=>int('gacha.exchange.unit.'+t,`แลกทหารระดับ ${t}: เหรียญ`,1,10000)),...TIERS.map(t=>int('gacha.hire.'+t,`จ้างทหารระดับ ${t} แบบเลือกเอง: เพชร`,1,100000)),...TIERS.map(t=>int('gacha.duplicate.'+t,`ขายใบซ้ำระดับ ${t}: เหรียญ`,0,5000))]},
  {id:'contract',n:'สัญญาจ้าง',d:'จำนวนแมตช์ที่ทหารระดับ 2 ขึ้นไปลงรบได้',f:[int('gacha.contract.free','เริ่มต้น',0,100,'แมตช์'),int('gacha.contract.add','จ่ายเงินเดือนได้เพิ่ม',1,100,'แมตช์'),int('gacha.contract.max','สะสมได้ไม่เกิน',1,100,'แมตช์'),...[2,3,4,5].map(t=>int('gacha.contract.wage.'+t,`เงินเดือนระดับ ${t}`,0,20000))]},
  {id:'pass',n:'Battle Pass',d:'มีผลกับรอบปัจจุบันทันที ขั้นที่รับรางวัลไปแล้วไม่เปลี่ยน',f:[int('gacha.pass.gem','ราคาสายพรีเมียม: เพชร',1,100000),int('gacha.pass.xp','XP ต่อขั้น',10,10000),int('gacha.pass.mission','XP จากภารกิจประจำวันหนึ่งข้อ',0,5000)]},
  {id:'start',n:'ของเริ่มต้นของผู้เล่นใหม่',d:'ไม่มีผลกับบัญชีที่สมัครแล้ว',f:[int('gacha.start.gem','เพชร',0,100000),int('gacha.start.ticket','ตั๋ว',0,1000),int('gacha.start.token','เหรียญแลก',0,10000),int('gacha.start.cash','เงิน',0,100000)]},
  {id:'rank',n:'แต้มแรงค์',d:'มีผลกับนัดที่จบหลังบันทึก แต้มที่ได้ไปแล้วไม่เปลี่ยน',f:[int('rank.points.win','ชนะ',1,200,'RP'),int('rank.points.loss','แพ้',-200,-1,'RP'),int('rank.points.draw','เสมอ',-50,50,'RP'),int('rank.points.betWin','เดิมพันแล้วชนะ: เพิ่มอีก',0,200,'RP'),int('rank.points.betLoss','เดิมพันแล้วแพ้: เสียเพิ่ม',-200,0,'RP'),
   int('rank.points.min','ได้หรือเสียอย่างน้อย',1,50,'RP'),int('rank.skill.per','ปรับตามยศที่ต่างกัน ขั้นละ',0,50,'RP'),int('rank.skill.max','ปรับตามยศไม่เกิน',0,100,'RP'),int('rank.shield','นัดที่ RP ไม่ตกขั้นหลังเลื่อนยศ',0,20,'นัด'),int('gacha.repeat.rank','เจอคนเดิมคิด RP ต่อวัน',1,20,'นัด')]}
 ];
 /* ที่อยู่ของค่า เช่น gacha.packs.one.gem  รายการใน array หาด้วย id */
 const spot=p=>{const k=p.split('.'),last=k.pop();let o=ROOT;for(const x of k)o=Array.isArray(o)?o.find(i=>i.id===x):o[x];return[o,last];};
 const get=p=>{const[o,k]=spot(p);return o[k];},put=(p,v)=>{const[o,k]=spot(p);o[k]=v;};
 const FIELDS=new Map(GROUPS.flatMap(g=>g.f).map(f=>[f.p,f])),DEF=Object.fromEntries([...FIELDS.keys()].map(p=>[p,get(p)]));
 /* เงื่อนไขที่ดูหลายค่าพร้อมกัน */
 const RATES=TIERS.map(t=>'gacha.rates.'+t),PACT=['free','add','max'].map(k=>'gacha.contract.'+k);
 const RULES=[
  {p:RATES,bad:v=>{const n=RATES.reduce((a,p)=>a+v(p),0);return Math.abs(n-1)>1e-6&&`โอกาสห้าระดับรวมได้ ${+(n*100).toFixed(3)}% ต้องรวมได้ 100%`;}},
  {p:PACT,bad:v=>(v(PACT[0])>v(PACT[2])||v(PACT[1])>v(PACT[2]))&&'แมตช์เริ่มต้นและแมตช์ที่ได้เพิ่มต้องไม่เกินจำนวนที่สะสมได้'}
 ];
 const show=(f,v)=>f.type==='pct'?+(v*100).toFixed(4):v;
 /* เหตุผลที่ค่านี้ใช้ไม่ได้ '' = ใช้ได้ */
 function why(f,v){
  if(f.type==='bool')return typeof v==='boolean'?'':'ต้องเป็นเปิดหรือปิด';
  if(f.type==='text')return typeof v==='string'&&v.length<=f.max?'':`ยาวได้ไม่เกิน ${f.max} ตัว`;
  if(typeof v!=='number'||!Number.isFinite(v)||v<f.min||v>f.max)return`ใส่ได้ ${show(f,f.min)} ถึง ${show(f,f.max)}`;
  return f.type==='int'&&!Number.isInteger(v)?'ต้องเป็นจำนวนเต็ม':'';
 }
 const own=(o,k)=>Object.hasOwn(o,k),obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 /* ตรวจก่อนบันทึก: values = เฉพาะค่าที่ต่างจากค่าเริ่มต้น  errors = {ที่อยู่: เหตุผล} */
 function check(raw){
  const values={},errors={};
  for(const[p,v]of Object.entries(obj(raw))){const f=FIELDS.get(p),w=f?why(f,v):'ไม่มีค่านี้ให้ปรับ';if(w)errors[p]=w;else if(v!==DEF[p])values[p]=v;}
  for(const r of RULES){const w=!r.p.some(p=>errors[p])&&r.bad(p=>own(values,p)?values[p]:DEF[p]);if(w)errors[r.p[0]]=w;}
  return{values,errors};
 }
 let rev=0,now={};
 /* ใช้ค่าชุดใหม่ทั้งชุด ค่าที่ไม่ได้ปรับกลับเป็นค่าเริ่มต้น  ข้อมูลที่บันทึกจากรุ่นเก่าอาจใช้ไม่ได้แล้ว ตัวที่ผิดใช้ค่าเริ่มต้นแทน */
 function apply(n,raw){
  const{values,errors}=check(raw);
  for(const r of RULES)if(errors[r.p[0]]||r.p.some(p=>errors[p]))for(const p of r.p)delete values[p];
  for(const p of FIELDS.keys())put(p,own(values,p)?values[p]:DEF[p]);rev=Number.isSafeInteger(n)&&n>=0?n:0;now=values;
 }
 return{GROUPS,DEF,site,check,apply,show,get,field:p=>FIELDS.get(p),get rev(){return rev;},get values(){return now;}};
})();
globalThis.Live=Live;
