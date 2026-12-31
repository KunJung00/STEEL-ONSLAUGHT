'use strict';
/* จำนวนคนที่เปิดเกมอยู่ตอนนี้ แสดงที่เมนูหลัก หน้าเลือกโหมด และหน้าจับคู่ เปิดจากไฟล์หรือออฟไลน์จะซ่อนไว้ */
(()=>{
 if(!/^https?:$/.test(location.protocol))return;
 const KEY='steel-onslaught:visitor',spots=document.querySelectorAll('.oncount');
 const make=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
 let id,wait=5000;try{id=localStorage.getItem(KEY)||make();localStorage.setItem(KEY,id);}catch(e){id=make();/* โหมดส่วนตัว */}
 const show=n=>{for(const s of spots){s.hidden=!n;if(n)s.textContent=`ออนไลน์ ${n} คน`;}};
 const open=()=>{
  const ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/online?id=${id}`);let beat;
  ws.onopen=()=>beat=setInterval(()=>ws.send('ping'),3e4);
  ws.onmessage=e=>{if(e.data!=='pong'){wait=5000;show(+e.data);}};
  /* ถอยห่างขึ้นเรื่อยๆ ไม่ให้กินโควตาตอนเซิร์ฟเวอร์มีปัญหา */
  ws.onclose=()=>{clearInterval(beat);show(0);setTimeout(open,wait);wait=Math.min(wait*2,3e5);};
 };
 open();
})();
