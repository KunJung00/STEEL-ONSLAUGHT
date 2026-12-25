'use strict';
/* กติกาของเพื่อน แชต และการกู้บัญชี ใช้ร่วมกันระหว่างเกม เซิร์ฟเวอร์ และหน้าผู้ดูแล ไม่แตะ DOM  โหลดหลัง support-core.js */
const SocialCore=(()=>{
 /* เพื่อน: FRIENDS = จำนวนเพื่อนสูงสุด  PENDING = คำขอที่ส่งค้างไว้ได้  BLOCKS = จำนวนคนที่บล็อกได้ */
 const FRIENDS=100,PENDING=30,BLOCKS=200;
 /* แชต: MAX = ความยาว  MINUTE, DAY = จำนวนที่ส่งได้  SHOW = จำนวนที่แสดง  KEEP = จำนวนวันที่เก็บ  REPORT = จำนวนข้อความที่แนบไปกับรายงาน  REPORTS = รายงานได้ต่อวัน */
 const MAX=300,MINUTE=15,DAY=500,SHOW=100,KEEP=30,REPORT=20,REPORTS=5;
 /* กู้บัญชี: HOLD = ชั่วโมงที่รอหลังอนุมัติ ให้เจ้าของที่ยังล็อกอินอยู่มีเวลายกเลิก  EXPIRE = วันที่คำขอมีอายุ  WAITING = คำขอที่รอตรวจพร้อมกันได้ต่อบัญชี */
 const RECOVER={HOLD:72,EXPIRE:30,WAITING:5,MIN:20,MAX:1000};
 /* คำถามช่วยยืนยันตัวตน ทีมงานเทียบกับข้อมูลจริงในหน้าผู้ดูแล */
 const ASK=['สมัครบัญชีประมาณเดือนไหน','เลเวลและยศล่าสุด','ทหารระดับสูงที่มี','เพื่อนหรือคู่ต่อสู้ที่จำได้','เลขรายการเติมเพชร ถ้าเคยเติม'];
 /* เหตุผลที่ส่งข้อความไม่ได้ '' = ส่งได้ */
 function bad(t){
  if(!t)return'พิมพ์ข้อความก่อนส่ง';if(t.length>MAX)return`ข้อความยาวได้ไม่เกิน ${MAX} ตัว`;
  return SupportCore.bad(t);
 }
 function badProof(t){
  if(t.length<RECOVER.MIN)return`บอกข้อมูลอย่างน้อย ${RECOVER.MIN} ตัว ยิ่งละเอียดยิ่งตรวจได้เร็ว`;if(t.length>RECOVER.MAX)return`ยาวได้ไม่เกิน ${RECOVER.MAX} ตัว`;
  return SupportCore.bad(t);
 }
 return{FRIENDS,PENDING,BLOCKS,MAX,MINUTE,DAY,SHOW,KEEP,REPORT,REPORTS,RECOVER,ASK,tidy:SupportCore.tidy,bad,badProof};
})();
globalThis.SocialCore=SocialCore;
