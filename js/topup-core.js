'use strict';
/* กติกาการเติมเพชรด้วยเงินจริง: แพ็ก ราคา อายุ และวงเงิน ใช้ร่วมกันระหว่างเกมกับเซิร์ฟเวอร์ ไม่แตะ DOM
   ราคาทุกที่ในหน้าจออ่านจาก TopupConfig  ผู้ดูแลปรับได้จากหน้า /admin (js/live.js) */
const TopupConfig={
 /* รหัสสกุลเงิน ISO ต้องเป็นสกุลที่มีหน่วยย่อย 100 เพราะ amount เก็บเป็นหน่วยย่อย (USD = เซนต์, THB = สตางค์) */
 currency:'USD',
 /* สกุลที่ผู้เล่นเลือกดูราคาเทียบได้ r = จำนวนต่อ 1 USD (เรทวันที่ 24 ธ.ค. 2569) ใช้แสดงผลเท่านั้น ราคา วงเงิน และยอดที่ตัดจริงเป็น currency เสมอ */
 rates:{THB:{n:'บาทไทย',r:34},EUR:{n:'ยูโร',r:.936},GBP:{n:'ปอนด์อังกฤษ',r:.784},JPY:{n:'เยน',r:162},KRW:{n:'วอน',r:1338},TWD:{n:'ดอลลาร์ไต้หวัน',r:33.1},HKD:{n:'ดอลลาร์ฮ่องกง',r:7.84},SGD:{n:'ดอลลาร์สิงคโปร์',r:1.3},MYR:{n:'ริงกิต',r:4.17},IDR:{n:'รูเปียห์',r:18430},PHP:{n:'เปโซฟิลิปปินส์',r:64.2},VND:{n:'ดอง',r:26045},AUD:{n:'ดอลลาร์ออสเตรเลีย',r:1.54},CAD:{n:'ดอลลาร์แคนาดา',r:1.44}},
 /* gem = เพชรที่ซื้อ  bonus = เพชรที่แถม  amount = ราคาเป็นหน่วยย่อย  tag = ป้ายบนการ์ด */
 packs:[
  {id:'starter',n:'Starter Pack',d:'ลองเติมครั้งแรก จำนวนน้อยที่สุด',gem:100,bonus:0,amount:99},
  {id:'small',n:'Small Pack',d:'จุดเริ่มต้นสำหรับเสริมทีม',gem:500,bonus:50,amount:499},
  {id:'medium',n:'Medium Pack',d:'เติมกำลังให้หมู่หลัก',gem:1000,bonus:100,amount:999},
  {id:'large',n:'Large Pack',d:'สำหรับหน่วยระดับสูง',gem:2000,bonus:200,amount:1999},
  {id:'mega',n:'Mega Pack',d:'สำหรับสร้างทีมเฉพาะทาง',gem:5000,bonus:600,amount:4999},
  {id:'commander',n:'Commander Pack',d:'แพ็กใหญ่ที่สุด โบนัสมากที่สุด',gem:10000,bonus:1000,amount:9999}
 ],
 /* ต่ำกว่า min เติมไม่ได้  ต่ำกว่า adult ต้องมีผู้ปกครองอนุมัติทุกครั้ง (บรรลุนิติภาวะตามกฎหมายไทย 20 ปี) */
 age:{min:13,adult:20},
 /* เพดานต่อเดือนปฏิทินเวลาไทย เป็นหน่วยย่อย ผู้เล่นตั้งให้ต่ำกว่านี้ได้ */
 cap:{adult:20000,minor:2000},
 /* ลดวงเงินมีผลทันที เพิ่มวงเงินต้องรอ */
 raiseHours:24,
 /* อายุของหน้าชำระเงิน Stripe รับ 30 นาทีขึ้นไป เผื่อเวลาเดินทางของคำขอ */
 openMinutes:35
};
const TopupCore=(()=>{
 const C=TopupConfig,TH=7*36e5,pack=id=>C.packs.find(p=>p.id===id),total=p=>p.gem+p.bonus;
 const money=(amount,currency=C.currency)=>(amount/100).toLocaleString('en-US',{style:'currency',currency});
 /* ราคาเทียบโดยประมาณในสกุลที่เลือก '' = ไม่ได้เลือกหรือไม่รู้จัก */
 const near=(amount,code)=>{const x=Object.hasOwn(C.rates,code||'')&&C.rates[code];return x?'≈ '+(amount/100*x.r).toLocaleString('en-US',{style:'currency',currency:code,currencyDisplay:'code',...(x.r>=20?{maximumFractionDigits:0,minimumFractionDigits:0}:{})}).replace(/\u00a0/g,' '):'';};
 const thai=now=>{const d=new Date(now+TH);return[d.getUTCFullYear(),d.getUTCMonth()+1];};
 /* เดือนเกิด 'YYYY-MM' ไม่เก็บวัน จึงนับว่าอายุครบเมื่อพ้นเดือนเกิดแล้ว */
 function birthOk(v,now){const m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(v);if(!m)return false;const[y,mo]=thai(now),n=(y-m[1])*12+mo-m[2];return n>=0&&n<120*12;}
 function ageOf(birth,now){const[y,m]=thai(now),[by,bm]=birth.split('-').map(Number);return y-by-(m>bm?0:1);}
 const stage=(birth,now)=>{const a=ageOf(birth,now);return a<C.age.min?'child':a<C.age.adult?'minor':'adult';};
 const monthStart=now=>{const[y,m]=thai(now);return Date.UTC(y,m-1,1)-TH;};
 /* วงเงินที่ใช้ตอนนี้ b = {cap, next_cap, next_at} จากฐานข้อมูล  null = ยังไม่เคยตั้ง */
 const most=st=>st==='adult'?C.cap.adult:st==='minor'?C.cap.minor:0;
 const capOf=(b,st,now)=>{const v=b.next_at&&now>=b.next_at?b.next_cap:b.cap;return Math.min(most(st),v??Infinity);};
 return{pack,total,money,near,birthOk,ageOf,stage,monthStart,most,capOf};
})();
globalThis.TopupConfig=TopupConfig;globalThis.TopupCore=TopupCore;
