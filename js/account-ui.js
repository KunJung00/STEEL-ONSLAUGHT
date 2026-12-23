'use strict';
/* หน้าจอบัญชี: ป้ายผู้เล่นบนเมนู เข้าสู่ระบบ โปรไฟล์ ตารางอันดับ และแผงสัญญาจ้าง */
const AccountUI=(()=>{
 const{cur,fmt}=GachaUI;let view='login',code='',busy=false;
 const rank=()=>GachaCore.rankOf(Account.state().pts);
 const btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};

 /* ---------- ป้ายบนเมนูหลัก ---------- */
 function chip(){
  const s=Account.state(),r=rank();
  $('maccount').replaceChildren(icon('star','big'),el('span','',Account.name||'ผู้เล่นแขก',el('small','',`${r.n} · ${fmt(s.pts)} แต้ม`)),el('b','num mcash',cur('cash'),fmt(s.cash)));
  $('maccount').setAttribute('aria-label',`บัญชี ${Account.name||'ผู้เล่นแขก'} ยศ${r.n} ${s.pts} แต้ม เงิน ${s.cash}`);
 }

 /* ---------- ฟอร์ม ---------- */
 function field(label,name,type,auto,hint){const i=el('input','txt');Object.assign(i,{type,name,autocomplete:auto,required:true,maxLength:name==='user'?16:128});i.autocapitalize='off';i.spellcheck=false;return el('label','fld',label,i,hint&&el('small','dim',hint));}
 function form(kids,yes,fn){
  const err=el('p','bad ferr'),go=el('button','btn gold',el('span','',yes)),f=el('form','aform',...kids,err,go);err.setAttribute('role','alert');go.type='submit';
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;const v=Object.fromEntries(new FormData(f));busy=go.disabled=true;err.textContent='';go.firstChild.textContent='กำลังตรวจสอบ…';
   try{await fn(v);sfx('confirm');busy=false;draw();}catch(x){busy=go.disabled=false;go.firstChild.textContent=yes;err.textContent=x.message;sfx('error');}};
  return f;
 }
 const user=()=>field('ชื่อผู้ใช้','user','text','username','ไทย อังกฤษ ตัวเลข หรือ _ ยาว 3–16 ตัว คนอื่นเห็นชื่อนี้ในตารางอันดับ');
 const fresh=()=>[field('รหัสผ่าน','pass','password','new-password','อย่างน้อย 8 ตัว'),field('รหัสผ่านอีกครั้ง','again','password','new-password')];
 function twice(v){if(v.pass.length<8)throw new Error('รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');if(v.pass!==v.again)throw new Error('รหัสผ่านสองช่องไม่ตรงกัน');}
 const VIEW={
  login:()=>[form([field('ชื่อผู้ใช้','user','text','username'),field('รหัสผ่าน','pass','password','current-password')],'เข้าสู่ระบบ',v=>Account.login(v.user,v.pass)),btn('sm','','ลืมรหัสผ่าน',()=>go('recover'))],
  signup:()=>[form([user(),...fresh()],'สมัคร',async v=>{twice(v);code=(await Account.signup(v.user,v.pass)).code;}),el('p','hint','บัญชีใหม่เริ่มต้นใหม่ทั้งหมด ข้อมูลแบบแขกยังอยู่ในเครื่องนี้และกลับมาเล่นต่อได้เมื่อออกจากระบบ')],
  recover:()=>[el('p','hint','ใช้รหัสกู้คืนที่ได้ตอนสมัคร ตั้งรหัสผ่านใหม่แล้วทุกเครื่องจะออกจากระบบ'),form([field('ชื่อผู้ใช้','user','text','username'),field('รหัสกู้คืน','code','text','off'),...fresh()],'ตั้งรหัสผ่านใหม่',async v=>{twice(v);code=(await Account.recover(v.user,v.pass,v.code)).code;}),btn('sm','','กลับไปหน้าเข้าสู่ระบบ',()=>go('login'))]
 };
 const go=v=>{if(busy)return;view=v;sfx('click');draw();};

 /* ---------- โปรไฟล์ ---------- */
 function stats(){
  const s=Account.state(),r=rank(),f=el('i');f.style.width=(r.next?(s.pts-r.at)/(r.next-r.at)*100:100)+'%';
  return el('div','aprof',el('div','arank',icon('star','big'),el('div','',el('b','',r.n),el('small','dim',r.next?`อีก ${fmt(r.next-s.pts)} แต้มเป็น${r.nextName}`:'ยศสูงสุดแล้ว')),el('b','num',fmt(s.pts))),el('div','seg gold',f),
   el('div','awal',...['cash','gem','ticket','token'].map(k=>el('span','',cur(k),el('b','num',fmt(s[k])),el('small','dim',GachaUI.CUR[k][0])))));
 }
 function profile(){
  const out=btn('','exit','ออกจากระบบ',async()=>{if(busy)return;busy=true;try{await Account.logout();view='login';sfx('back');}catch(e){note.textContent=e.message;sfx('error');}busy=false;if(!Account.name)draw();}),note=el('p','bad ferr');note.setAttribute('role','alert');
  const d=el('details','adel',el('summary','dim','ลบบัญชี'),el('p','hint','ลบชื่อ ยอดเงิน แต้ม และทหารทั้งหมดถาวร กู้คืนไม่ได้'),form([field('ยืนยันด้วยรหัสผ่าน','pass','password','current-password')],'ลบบัญชีถาวร',async v=>{await Account.remove(v.pass);view='login';}));d.querySelector('button').classList.replace('gold','armed');
  return[stats(),out,note,d];
 }
 function showCode(){
  const c=el('output','acode num',code),copy=btn('','list','คัดลอก',()=>navigator.clipboard.writeText(code).then(()=>{copy.lastChild.textContent='คัดลอกแล้ว';sfx('confirm');},()=>{getSelection().selectAllChildren(c);}));
  return[el('b','goldt','รหัสกู้คืนของคุณ'),c,el('p','','จดหรือเก็บไว้ในที่ปลอดภัย ถ้าลืมรหัสผ่านต้องใช้รหัสนี้เท่านั้น และจะไม่แสดงอีก'),copy,btn('gold','check','เก็บรหัสแล้ว',()=>{code='';sfx('confirm');draw();})];
 }
 function draw(){
  $('atitle').textContent=Account.name||'บัญชีผู้เล่น';
  $('abody').replaceChildren(...(code?showCode():Account.name?profile():[stats(),...(Account.can?[
   el('div','tabs',...[['login','เข้าสู่ระบบ'],['signup','สมัครบัญชี']].map(([k,n])=>{const b=btn(k===view?'on':'','',n,()=>go(k));b.setAttribute('aria-pressed',k===view);return b;})),...VIEW[view]()]
   :[el('p','hint','เปิดเกมจากเว็บเพื่อสมัครหรือเข้าสู่ระบบ ตอนนี้ยอดเก็บในเครื่องนี้')])]));$('abody').scrollTop=0;
 }

 /* ---------- ตารางอันดับ ---------- */
 async function drawRanks(){
  const box=$('rbody');box.replaceChildren(el('p','dim','กำลังโหลดอันดับ…'));
  if(!Account.can)return box.replaceChildren(el('p','dim','เปิดเกมจากเว็บเพื่อดูตารางอันดับ'));
  let d;try{d=await Account.ranks();}catch(e){return box.replaceChildren(el('p','bad',e.message),btn('','rr','ลองใหม่',drawRanks));}
  const tb=el('table','aranks'),h=tb.insertRow();for(const n of['อันดับ','ชื่อ','ยศ','แต้ม'])h.append(el('th','',n));
  d.top.forEach((p,i)=>{const r=tb.insertRow();if(d.me&&p.name===d.me.name)r.className='on';for(const[v,c]of[[i+1,'num'],[p.name,'who'],[GachaCore.rankOf(p.pts).n,''],[fmt(p.pts),'num']]){const t=r.insertCell();t.className=c;t.textContent=v;}});
  box.replaceChildren(el('p','dim',!d.me?'เข้าสู่ระบบแล้วชนะการรบเพื่อขึ้นตาราง':d.me.place?`คุณอยู่อันดับ ${fmt(d.me.place)} · ${fmt(d.me.pts)} แต้ม`:'ยังไม่มีแต้ม ชนะการรบเพื่อขึ้นตาราง'),d.top.length?tb:el('p','','ยังไม่มีใครขึ้นตาราง'));
 }

 /* ---------- สัญญาจ้าง ---------- */
 /* แผงในหน้าข้อมูลทหาร done = วาดหน้าเดิมใหม่หลังจ่าย */
 function pact(u,done){
  const C=GachaConfig.contract;if(!GachaCore.limited(u))return el('div','pact',icon('list'),el('span','','อาสาสมัคร ลงรบได้ไม่จำกัด'));
  const s=Account.state(),n=GachaCore.matches(s,u),w=GachaCore.wage(u),full=n+C.add>C.max,b=el('button','btn sm'+(full||s.cash<w?'':' gold'),el('span','',full?'สัญญาเต็ม':`จ้างต่อ ${C.add} แมตช์`),!full&&GachaUI.price({cash:w}));
  b.disabled=full||s.cash<w;b.setAttribute('aria-label',`จ่ายเงินเดือน ${w} ให้ ${u.name} เพิ่ม ${C.add} แมตช์`);
  b.onclick=async()=>{b.disabled=true;try{await Account.request('pay',{name:u.name});sfx('confirm');done();}catch(e){sfx('error');msg.textContent=e.message;b.disabled=false;}};
  const msg=el('small','dim',`มีเงิน ${fmt(s.cash)}`);msg.setAttribute('role','status');
  return el('div','pact'+(n?'':' out'),icon('list'),el('span','',n?`สัญญาเหลือ ${n} แมตช์`:'หมดสัญญา ลงรบไม่ได้',msg),b);
 }

 /* ---------- ผลตอบแทนหลังรบ ---------- */
 let turn=0;
 async function reward(send){
  const my=++turn,before=rank().i,box=$('gain'),hint=$('gainhint'),sign=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));box.replaceChildren(el('span','dim','กำลังบันทึกผล…'));hint.textContent='';
  let r;try{r=await send();}catch(e){if(my===turn){box.replaceChildren(el('span','dim',e.wait?'ผลตอบแทนรอส่ง':'รอบนี้ไม่ได้รับผลตอบแทน'));hint.textContent=e.message;}return;}
  if(my!==turn)return;const s=Account.state(),k=rank();
  box.replaceChildren(el('span','',icon('star'),`${sign(r.pts)} แต้ม`),...(r.gem?[el('span','',cur('cash'),sign(r.cash)),el('span','',cur('gem'),sign(r.gem))]:[]));
  hint.textContent=`${k.i>before?`เลื่อนยศเป็น${k.n}! · `:k.i<before?`ลดยศเป็น${k.n} · `:`${k.n} · `}${fmt(s.pts)} แต้ม · เงิน ${fmt(s.cash)}`;
 }

 $('maccount').onclick=()=>{if(!Account.name&&!code)view='login';draw();open_('account');Account.sync();};
 $('mranks').onclick=()=>{open_('ranks');drawRanks();};
 Account.onchange(()=>{chip();GachaScreen.badge();if(nav[nav.length-1]==='account'&&!busy&&!code)draw();});
 chip();Account.sync();
 return{pact,reward,chip};
})();
