'use strict';
/* แปลงรหัสผ่านก่อนส่ง รหัสผ่านจริงไม่ออกจากเครื่อง ใช้ร่วมกันระหว่างเกมกับหน้าผู้ดูแล
   เปลี่ยนจำนวนรอบหรือ salt แล้วบัญชีเดิมจะเข้าไม่ได้ */
async function loginKey(name,pass){
 const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(pass.normalize('NFC')),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:e.encode('steel-onslaught:'+name.normalize('NFC').toLowerCase())},k,256);
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
}
