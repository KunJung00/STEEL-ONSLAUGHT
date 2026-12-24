'use strict';
/* บัญชีผู้เล่นและรอบรบ: เลือกว่ายอดเก็บในเครื่อง (แขก) หรือบนเซิร์ฟเวอร์ (ล็อกอินแล้ว)
   ทั้งสองแบบใช้กติกาเดียวกันใน GachaCore หน้าจออ่านยอดจาก GachaService.state() และสั่งผ่าน request() เท่านั้น */
const Account=(()=>{
 const fail=(code,msg)=>Object.assign(new Error(msg),{code});
 /* เปิดจากไฟล์โดยตรงไม่มีเซิร์ฟเวอร์ให้ล็อกอิน เล่นแบบแขกได้อย่างเดียว */
 const can=location.protocol!=='file:'&&!!(globalThis.crypto&&crypto.subtle);
 const guest=GachaCore.localProvider({rng:GachaCore.secureRandom,read:()=>load('gacha'),write:s=>{try{localStorage.setItem(SAVE+':gacha',JSON.stringify(s));return true;}catch(e){return false;}}});
 /* สำเนายอดล่าสุดจากเซิร์ฟเวอร์ ใช้แสดงผลเท่านั้น ตัวตนจริงอยู่ในคุกกี้ที่สคริปต์อ่านไม่ได้ */
 let me=can?load('account'):null,line=Promise.resolve(),cache=null;const watch=[];
 if(!me||typeof me.name!=='string'||!me.state)me=null;
 function set(v){me=v;cache=null;store('account',v);for(const f of watch)f();}
 async function call(path,body){
  let r,d;try{r=await fetch('/api/'+path,{signal:AbortSignal.timeout(15000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});d=await r.json();}
  catch(e){throw fail('offline','ต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่');}
  if(r.ok)return d;if(d.code==='session'&&me)set(null);throw fail(d.code,d.error);
 }
 /* รหัสผ่านไม่ออกจากเครื่อง ส่งเฉพาะค่าที่แปลงแล้ว เปลี่ยนจำนวนรอบหรือ salt แล้วบัญชีเดิมจะเข้าไม่ได้ */
 async function keyOf(name,pass){
  const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(pass.normalize('NFC')),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:e.encode('steel-onslaught:'+name.normalize('NFC').toLowerCase())},k,256);
  return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 }
 const enter=async(path,name,pass,more)=>{name=name.trim();const d=await call(path,{...more,name,key:await keyOf(name,pass)});set({name:d.name,state:d.state});queue(flush).catch(()=>{});return d;};
 /* คำสั่งไปเซิร์ฟเวอร์ทีละรายการตามลำดับ ยอดที่แสดงจึงไม่ย้อนกลับ */
 function queue(fn){const p=line.then(fn);line=p.catch(()=>{});return p;}
 /* ผลรบที่ส่งไม่สำเร็จเพราะเน็ตหลุด ส่งใหม่ก่อนคำสั่งถัดไป ทิ้งเมื่อเซิร์ฟเวอร์ตอบว่าใช้ไม่ได้แล้วเท่านั้น */
 async function flush(){
  const p=load('pending');if(!p||!me||p.name!==me.name)return;
  try{const d=await call('act',{action:'finish',data:p.data});set({name:p.name,state:d.state});}catch(e){if(e.code!=='battle')throw e;}
  store('pending',null);
 }
 const units=(k,v)=>k==='unit'?GachaCore.unit(v):v;
 function send(action,data){
  const who=me.name;
  return queue(async()=>{if(!me||me.name!==who)throw fail('session','หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
   if(action!=='finish')await flush();const d=await call('act',{action,data});if(me&&me.name===who)set({name:who,state:d.state});
   return{...JSON.parse(JSON.stringify(d.result),units),state:d.state};});
 }
 const state=()=>me?GachaCore.today(GachaCore.clean(me.state),Date.now()):guest.state();
 /* อ่านสถานะครั้งเดียวต่อการวาดหนึ่งรอบ */
 const peek=()=>{if(!cache){cache=state();queueMicrotask(()=>cache=null);}return cache;};
 async function request(action,data={}){if(me)return send(action,data);const r=guest.request(action,data);cache=null;for(const f of watch)f();return r;}

 /* ---------- รอบรบ ---------- */
 let run=null;
 return{can,state,request,get name(){return me&&me.name;},onchange:f=>watch.push(f),
  /* has = มีทหารคนนี้ให้ใช้  matches = จำนวนแมตช์ที่ลงรบได้ ไม่มีทหารคือ 0 */
  has:u=>GachaCore.has(peek(),u),matches:u=>GachaCore.has(peek(),u)?GachaCore.matches(peek(),u):0,
  signup:(n,p)=>enter('signup',n,p),login:(n,p)=>enter('login',n,p),recover:(n,p,code)=>enter('recover',n,p,{code}),
  logout:()=>queue(async()=>{await call('logout',{});set(null);}),
  remove:pass=>queue(async()=>{await call('delete',{key:await keyOf(me.name,pass)});set(null);}),
  /* แรงค์: ตารางอันดับ ประวัติแมตช์ และเพื่อน อ่านจากเซิร์ฟเวอร์ทุกครั้ง */
  board:q=>call('board?'+new URLSearchParams(q)),games:page=>call('matches?page='+page),friends:()=>call('friends'),friend:(name,remove)=>call('friend',{name,...(remove?{remove}:{})}),
  sync:()=>me?queue(async()=>{await flush();if(me){const d=await call('me');set({name:d.name,state:d.state});}}).catch(()=>{}):Promise.resolve(),
  begin(army,bet,map){const r=run={who:me&&me.name,p:request('start',{army,bet,map})};r.p.catch(()=>{});return r.p;},
  async settle(win,late){
   const r=run;run=null;if(!r)throw fail('battle','รอบนี้ไม่ได้บันทึก');const{id}=await r.p,data={id,win,late};
   try{return await request('finish',data);}catch(e){if(r.who&&e.code!=='battle'){store('pending',{name:r.who,data});e.message='ส่งผลไม่สำเร็จ จะส่งใหม่เองเมื่อเชื่อมต่อได้';e.wait=true;}throw e;}
  },
  async quit(){const r=run;run=null;if(!r)return;try{await r.p;await request('quit');}catch(e){/* รอบที่ค้างปิดเองเมื่อเริ่มรอบถัดไป */}}
 };
})();
const GachaService=Account;
