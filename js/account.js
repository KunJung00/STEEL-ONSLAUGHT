'use strict';
/* บัญชีผู้เล่น: เลือกว่ายอดเก็บในเครื่อง (แขก) หรือบนเซิร์ฟเวอร์ (ล็อกอินแล้ว)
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
 /* ค่าของเกมที่ผู้ดูแลปรับ ใช้ชุดที่จำไว้ก่อน แล้วถามชุดล่าสุดจากเซิร์ฟเวอร์ ต่อไม่ได้ก็เล่นด้วยชุดเดิม */
 {const v=can&&load('live');if(v)Live.apply(v.rev,v.values);}
 const tune=()=>can?call('live').then(v=>{if(v.rev===Live.rev)return;Live.apply(v.rev,v.values);store('live',v);cache=null;for(const f of watch)f();}).catch(()=>{}):Promise.resolve();
 const enter=async(path,name,pass,more)=>{name=name.trim();const d=await call(path,{...more,name,key:await loginKey(name,pass)});set({name:d.name,state:d.state});return d;};
 /* คำสั่งไปเซิร์ฟเวอร์ทีละรายการตามลำดับ ยอดที่แสดงจึงไม่ย้อนกลับ */
 function queue(fn){const p=line.then(fn);line=p.catch(()=>{});return p;}
 const units=(k,v)=>k==='unit'?GachaCore.unit(v):v;
 function send(action,data){
  const who=me.name;
  return queue(async()=>{if(!me||me.name!==who)throw fail('session','หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
   const d=await call('act',{action,data,live:Live.rev}).catch(async e=>{if(e.code==='live')await tune();throw e;});if(me&&me.name===who)set({name:who,state:d.state});
   return{...JSON.parse(JSON.stringify(d.result),units),state:d.state};});
 }
 const state=()=>me?GachaCore.today(GachaCore.clean(me.state),Date.now()):guest.state();
 /* อ่านสถานะครั้งเดียวต่อการวาดหนึ่งรอบ */
 const peek=()=>{if(!cache){cache=state();queueMicrotask(()=>cache=null);}return cache;};
 async function request(action,data={}){if(me)return send(action,data);const r=guest.request(action,data);cache=null;for(const f of watch)f();return r;}

 /* เติมเพชร (js/topup.js): คำสั่งที่เปลี่ยนข้อมูลต่อคิวเดียวกับคำสั่งอื่น ยอดใช้ชุดที่เซิร์ฟเวอร์ตอบเท่านั้น */
 function topup(path,body){
  const who=me&&me.name,run=async()=>{if(!me||me.name!==who)throw fail('session','หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');const d=await call('topup'+path,body).catch(async e=>{if(e.code==='live')await tune();throw e;});if(d.state&&me&&me.name===who)set({name:who,state:d.state});return d;};
  return queue(run);
 }

 /* ติดต่อเรา (js/support.js) ไม่แตะยอด จึงไม่ต้องเข้าคิว */
 const support=async(path,body)=>{if(!me)throw fail('session','เข้าสู่ระบบก่อนติดต่อทีมงาน');return call('support'+path,body);};

 /* ทหารในโหมดแขกที่ย้ายเข้าบัญชีนี้ได้ ระดับสูงและมีหลายใบมาก่อน ว่าง = ไม่มีอะไรให้ย้ายหรือย้ายไปแล้ว */
 function movable(){
  if(!me)return[];const s=peek(),own=s.once.guest?{}:guest.state().owned;
  return Object.keys(own).filter(n=>!s.owned[n]).map(GachaCore.unit).filter(u=>GachaConfig.move[u.tier]).sort((a,b)=>b.tier-a.tier||own[b.name]-own[a.name]);
 }

 tune();setInterval(tune,3e5);
 return{can,state,request,topup,support,movable,get name(){return me&&me.name;},onchange:f=>watch.push(f),
  /* has = มีทหารคนนี้ให้ใช้  copies = ใส่ในกองทัพเดียวได้กี่คน  matches = จำนวนแมตช์ที่ลงรบได้ ไม่มีทหารคือ 0 */
  has:u=>GachaCore.has(peek(),u),copies:u=>GachaCore.copies(peek(),u),matches:u=>GachaCore.has(peek(),u)?GachaCore.matches(peek(),u):0,
  signup:(n,p)=>enter('signup',n,p),login:(n,p)=>enter('login',n,p),recover:(n,p,code)=>enter('recover',n,p,{code}),
  logout:()=>queue(async()=>{await call('logout',{});set(null);}),
  recode:pass=>queue(async()=>(await call('recode',{key:await loginKey(me.name,pass)})).code),
  remove:pass=>queue(async()=>{await call('delete',{key:await loginKey(me.name,pass)});set(null);}),
  /* แรงค์: ตารางอันดับ ประวัติแมตช์ และเพื่อน อ่านจากเซิร์ฟเวอร์ทุกครั้ง */
  board:q=>call('board?'+new URLSearchParams(q)),games:page=>call('matches?page='+page),
  /* เพื่อนและแชต (js/social.js) */
  friends:()=>call('friends'),friend:(action,name)=>call('friend',{action,name}),dm:(path,body)=>call('dm'+path,body),
  /* กู้บัญชีเมื่อทำทั้งสองรหัสหาย: ask คืนเลขติดตาม  check ครบเวลาแล้วเข้าสู่ระบบให้เลย */
  rescue:{ask:async(name,pass,proof)=>{name=name.trim();return(await call('rescue',{name,key:await loginKey(name,pass),proof})).ticket;},
   check:ticket=>queue(async()=>{const d=await call('rescue/check',{ticket});if(d.state)set({name:d.name,state:d.state});return d;}),open:()=>call('rescue'),cancel:()=>call('rescue/cancel',{})},
  sync:()=>me?queue(async()=>{if(me){const d=await call('me');set({name:d.name,state:d.state});}}).catch(()=>{}):Promise.resolve()
 };
})();
const GachaService=Account;
