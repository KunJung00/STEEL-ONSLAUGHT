'use strict';
/* หน้าจอบัญชี: เข้าสู่ระบบ โปรไฟล์ แผงสัญญาจ้าง และผลตอบแทนหลังรบ */
const AccountUI=(()=>{
 const{cur,fmt}=GachaUI;let view='login',code='',joined=false,busy=false;/* joined = เพิ่งสมัคร */
 const btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};

 /* ---------- ฟอร์ม ---------- */
 function field(label,name,type,auto,hint){const i=el('input','txt');Object.assign(i,{type,name,autocomplete:auto,required:true,maxLength:name==='user'?16:128});i.autocapitalize='off';i.spellcheck=false;return el('label','fld',label,i,hint&&el('small','dim',hint));}
 function form(kids,yes,fn){
  const err=el('p','bad ferr'),go=el('button','btn gold',el('span','',yes)),f=el('form','aform',...kids,err,go);err.setAttribute('role','alert');go.type='submit';
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;const v=Object.fromEntries(new FormData(f));busy=go.disabled=true;err.textContent='';go.firstChild.textContent='กำลังตรวจสอบ…';
   try{await fn(v);sfx('confirm');busy=false;draw();}catch(x){busy=go.disabled=false;go.firstChild.textContent=yes;err.textContent=x.message;sfx('error');}};
  return f;
 }
 const user=()=>field('ชื่อผู้ใช้','user','text','username','ไทย อังกฤษ ตัวเลข หรือ _ ยาว 3–16 ตัว คนอื่นเห็นชื่อนี้ในตารางอันดับ');
 const fresh=(n='รหัสผ่าน')=>[field(n,'pass','password','new-password','อย่างน้อย 8 ตัว'),field(n+'อีกครั้ง','again','password','new-password')];
 function twice(v){if(v.pass.length<8)throw new Error('รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');if(v.pass!==v.again)throw new Error('รหัสผ่านสองช่องไม่ตรงกัน');}
 const VIEW={
  login:()=>[form([field('ชื่อผู้ใช้','user','text','username'),field('รหัสผ่าน','pass','password','current-password')],'เข้าสู่ระบบ',v=>Account.login(v.user,v.pass)),btn('sm','','ลืมรหัสผ่าน',()=>go('recover')),load('rescue')&&btn('sm gold','clock','ติดตามคำขอกู้บัญชี',()=>go('track'))].filter(Boolean),
  signup:()=>[form([user(),...fresh()],'สมัคร',async v=>{twice(v);code=(await Account.signup(v.user,v.pass)).code;joined=true;}),el('p','hint','สมัครแล้วเลือกย้ายทหารจากโหมดแขกเข้าบัญชีได้หนึ่งครั้ง เงิน เพชร ตั๋ว และเลเวลเริ่มใหม่ ข้อมูลแบบแขกยังอยู่ในเครื่องนี้')],
  /* ทำหายทั้งสองรหัส: ทีมงานตรวจหลักฐาน แล้วรอ HOLD ชั่วโมงก่อนรหัสผ่านใหม่มีผล */
  rescue:()=>[el('p','hint',R.about),form([field('ชื่อผู้ใช้','user','text','username'),...fresh('รหัสผ่านใหม่'),proof()],'ส่งคำขอ',v=>R.ask(v.user,v)),...(load('rescue')?[btn('sm','','ติดตามคำขอเดิม',()=>go('track'))]:[]),btn('sm','','กลับไปหน้าเข้าสู่ระบบ',()=>go('login'))],
  track:()=>[...R.track(),btn('sm','','กลับไปหน้าเข้าสู่ระบบ',()=>go('login'))],
  recover:()=>[el('p','hint','ใช้รหัสกู้คืนที่ได้ตอนสมัคร ตั้งรหัสผ่านใหม่แล้วทุกเครื่องจะออกจากระบบ'),form([field('ชื่อผู้ใช้','user','text','username'),field('รหัสกู้คืน','code','text','off'),...fresh('รหัสผ่านใหม่')],'ตั้งรหัสผ่านใหม่',async v=>{twice(v);code=(await Account.recover(v.user,v.pass,v.code)).code;}),btn('sm','','ทำรหัสกู้คืนหายด้วย',()=>go('rescue')),btn('sm','','กลับไปหน้าเข้าสู่ระบบ',()=>go('login'))]
 };
 /* ---------- กู้บัญชีเมื่อทำทั้งรหัสผ่านและรหัสกู้คืนหาย ---------- */
 function proof(){const t=el('textarea','txt');Object.assign(t,{name:'proof',required:true,maxLength:SocialCore.RECOVER.MAX,rows:5});return el('label','fld','ข้อมูลที่ยืนยันว่าเป็นบัญชีของคุณ',t,el('small','dim','เช่น '+SocialCore.ASK.join(', ')));}
 const R=(()=>{
  const C=SocialCore.RECOVER,time=t=>new Date(t).toLocaleString(I18n.locale,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});let open=[],me=null,last=null;
  const about=`ทีมงานตรวจข้อมูลก่อน เมื่ออนุมัติแล้วต้องรออีก ${C.HOLD} ชั่วโมง รหัสผ่านใหม่จึงมีผล ระหว่างนั้นเครื่องที่ยังล็อกอินบัญชีนี้อยู่เห็นคำเตือนและยกเลิกได้ ห้ามใส่รหัสผ่านเดิมหรือเลขบัตร`;
  async function ask(name,v){twice(v);const p=SocialCore.tidy(v.proof),bad=SocialCore.badProof(p);if(bad)throw new Error(bad);store('rescue',await Account.rescue.ask(name,v.pass,p));last={status:'wait'};view='track';refresh();}
  const SAY={wait:['รอทีมงานตรวจ',()=>'กลับมาดูผลที่หน้านี้ได้'],approved:['อนุมัติแล้ว',d=>`รหัสผ่านใหม่มีผลได้ตั้งแต่ ${time(d.ready)} ถึงเวลาแล้วกดตรวจสถานะอีกครั้ง`],rejected:['ไม่อนุมัติ',d=>`เหตุผล: ${d.note} ส่งคำขอใหม่พร้อมข้อมูลเพิ่มได้`],cancelled:['ถูกยกเลิก',()=>'มีคนที่เข้าบัญชีนี้ได้ยกเลิกคำขอ'],expired:['หมดอายุ',()=>'ส่งคำขอใหม่ได้'],done:['เปลี่ยนรหัสผ่านแล้ว',()=>'เข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย']};
  /* เลขติดตามเก็บในเครื่องนี้ ใส่เองได้เมื่อเปลี่ยนเครื่อง */
  function track(){
   const t=load('rescue')||'',i=field('เลขติดตามคำขอ','ticket','text','off','จดเลขนี้ไว้ ห้ามบอกใคร คนที่มีเลขนี้เข้าบัญชีได้เมื่อคำขอผ่าน'),s=last&&SAY[last.status];i.querySelector('input').value=t;i.querySelector('input').maxLength=40;
   return[s&&el('div','pact'+(['rejected','cancelled','expired'].includes(last.status)?' out':''),icon('clock'),el('span','',s[0],el('small','dim',s[1](last)))),form([i],'ตรวจสถานะ',async v=>{const d=await Account.rescue.check(v.ticket);last=d;if(d.state){code=d.code;store('rescue',null);last=null;view='login';}else store('rescue',['wait','approved'].includes(d.status)?v.ticket:null);})].filter(Boolean);
  }
  async function refresh(){const n=Account.name;if(!n){open=[];return;}try{const r=await Account.rescue.open();if(n!==Account.name)return;const old=JSON.stringify(open);open=r.rows;if(JSON.stringify(open)===old)return;Menu.draw();if(nav[nav.length-1]==='account'&&!busy&&!code&&!picking&&!moving)draw();}catch(e){}}
  /* คำเตือนในบัญชีที่ล็อกอินอยู่ */
  function warn(){
   if(!open.length)return null;const a=open.find(r=>r.status==='approved'),mine=load('rescue'),b=btn('sm armed','x','ไม่ใช่ฉัน ยกเลิกคำขอ',null);
   guard(b,async()=>{try{await Account.rescue.cancel();open=[];store('rescue',null);last=null;sfx('confirm');}catch(e){sfx('error');}Menu.draw();draw();});
   return el('div','awarn',el('b','bad','มีคนขอตั้งรหัสผ่านใหม่ของบัญชีนี้'),el('p','',a?`ทีมงานอนุมัติแล้ว รหัสผ่านใหม่มีผลได้ตั้งแต่ ${time(a.ready)}`:'ทีมงานกำลังตรวจคำขอ'),el('p','hint','ถ้าไม่ใช่คุณ ให้ยกเลิกตอนนี้'),b,mine&&el('details','adel',el('summary','dim','คำขอนี้เป็นของฉัน'),...track()));
  }
  Account.onchange(()=>{if(me!==Account.name){me=Account.name;open=[];refresh();}});me=Account.name;addEventListener('load',refresh);setInterval(()=>{if(!document.hidden&&phase==='menu')refresh();},3e5);
  return{about,ask,track,warn,refresh,get open(){return open;}};
 })();
 const alerts=()=>[...(R.open.length?[{ic:'alert',t:'มีคนขอตั้งรหัสผ่านใหม่ของบัญชีนี้',d:'ถ้าไม่ใช่คุณ ให้ยกเลิกคำขอ',a:'ดู',f:()=>open(),hot:true}]:[]),...(!Account.name&&load('rescue')?[{ic:'clock',t:'คำขอกู้บัญชี',d:'ตรวจว่าทีมงานอนุมัติหรือยัง',a:'ดู',f:()=>{open();view='track';draw();},hot:true}]:[])];
 const go=v=>{if(busy)return;view=v;sfx('click');draw();};

 /* ---------- โปรไฟล์ ---------- */
/* เลเวลและแรงค์ แตะรูปเพื่อเปลี่ยนรูปประจำตัว */
 let picking=false;
 function stats(){
  const s=Account.state(),l=GachaCore.levelOf(s.xp),k=RankUI.stepOf(s.rank),f=el('i'),pick=el('button','aface',RankUI.avatar(s.look,'big'),el('small','','เปลี่ยนรูป'));f.style.width=(l.next?l.at/l.next*100:100)+'%';
  pick.setAttribute('aria-expanded',picking);pick.onclick=()=>{picking=!picking;sfx('click');draw();};
  const rank=el('button','arank',RankUI.emblem(k?k.i:-1,'sm',s.look),el('span','',el('b','',k?k.n:'ยังไม่จัดอันดับ'),el('small','dim',k?`${fmt(s.rank.rp)} RP`:`นัดจัดอันดับ ${s.rank.n}/${RankConfig.placement.games}`)),icon('play'));rank.onclick=()=>RankUI.open();
  return el('div','aprof',el('div','ahead',pick,el('div','',el('b','',Account.name||'ผู้เล่นแขก'),el('span','num',`เลเวล ${l.lv}`),el('div','seg gold',f),el('small','dim',l.next?`${fmt(l.at)} / ${fmt(l.next)} XP`:'เลเวลสูงสุดแล้ว'))),picking&&faces(s),rank,
   el('div','awal',...['cash','gem','ticket','token'].map(k=>el('span','',cur(k),el('b','num',fmt(s[k])),el('small','dim',GachaUI.CUR[k][0])))));
 }
 function faces(s){const L=UNITS.filter(u=>u.tier===1||s.owned[u.name]),now=GachaCore.avatarOf(s.look);
  return el('div','',el('small','dim','ใช้ทหารระดับ 1 หรือทหารที่สะสมจากกาชาได้'),el('div','afaces scroll',...L.map(u=>{const b=el('button',u===now?'on':'',portrait(u.id));b.setAttribute('aria-label',u.name);b.title=u.name;b.onclick=async()=>{b.disabled=true;try{await Account.request('look',{avatar:u.name});picking=false;sfx('confirm');draw();}catch(e){b.disabled=false;sfx('error');}};return b;})));}
 /* ---------- ย้ายทหารจากโหมดแขก ---------- */
 /* chosen = ชื่อทหารที่เลือก เลือกให้เต็มเพดานก่อน แตะเพื่อเปลี่ยน */
 let moving=false,chosen=null;
 function startMove(){const n={};chosen=new Set(Account.movable().filter(u=>(n[u.tier]=(n[u.tier]||0)+1)<=GachaConfig.move[u.tier]).map(u=>u.name));moving=true;}
 function mover(L){
  const C=GachaConfig.move,err=el('p','bad ferr'),yes=btn('gold','check',`ย้าย ${chosen.size} คน`,async()=>{
   if(busy)return;busy=yes.disabled=no.disabled=true;err.textContent='';
   try{await Account.request('move',{units:[...chosen]});moving=busy=false;sfx('confirm');draw();}catch(e){busy=no.disabled=false;yes.disabled=!chosen.size;err.textContent=e.message;sfx('error');}});
  const no=btn('','','ไว้ทีหลัง',()=>{moving=false;sfx('click');draw();});err.setAttribute('role','alert');yes.disabled=!chosen.size;
  const group=t=>{const U=L.filter(u=>u.tier===t),on=U.filter(u=>chosen.has(u.name));
   return el('div','amove',el('b','',`ระดับ ${t}`,el('span','num dim',` เลือก ${on.length} / ${Math.min(C[t],U.length)}`)),el('div','afaces',...U.map(u=>{
    const have=chosen.has(u.name),b=el('button',have?'on':'',portrait(u.id),el('small','',u.name));b.type='button';b.setAttribute('aria-pressed',have);b.title=u.name;
    b.onclick=()=>{if(busy)return;const top=$('abody').scrollTop;if(have)chosen.delete(u.name);else{if(on.length>=C[t])chosen.delete(on[on.length-1].name);chosen.add(u.name);}sfx('click');draw();$('abody').scrollTop=top;[...$('abody').querySelectorAll('.amove button')].find(x=>x.title===u.name)?.focus();};return b;})));};
  return[el('b','goldt','ย้ายทหารจากโหมดแขก'),el('p','hint','ย้ายได้ครั้งเดียวต่อบัญชี แตะเพื่อเลือกหรือเอาออก ทหารระดับ 5 เงิน เพชร ตั๋ว และเลเวลย้ายไม่ได้ ข้อมูลแบบแขกในเครื่องนี้ไม่หาย'),
   ...[4,3,2,1].filter(t=>L.some(u=>u.tier===t)).map(group),err,yes,no];
 }
 function offer(){const n=Account.movable().length;if(!n)return null;return el('div','pact',icon('up'),el('span','','มีทหารในโหมดแขก',el('small','dim','ย้ายเข้าบัญชีนี้ได้หนึ่งครั้ง')),btn('sm gold','','เลือกทหาร',()=>{startMove();sfx('click');draw();}));}
 function profile(){
  if(moving){const L=Account.movable();if(L.length)return mover(L);moving=false;}
  const out=btn('','exit','ออกจากระบบ',async()=>{if(busy)return;busy=true;try{await Account.logout();view='login';sfx('back');}catch(e){note.textContent=e.message;sfx('error');}busy=false;if(!Account.name)draw();}),note=el('p','bad ferr');note.setAttribute('role','alert');
  const d=el('details','adel',el('summary','dim','ลบบัญชี'),el('p','hint','ลบชื่อ ยอดเงิน แรงค์ ประวัติ และทหารทั้งหมดถาวร กู้คืนไม่ได้'),form([field('ยืนยันด้วยรหัสผ่าน','pass','password','current-password')],'ลบบัญชีถาวร',async v=>{await Account.remove(v.pass);view='login';}));d.querySelector('button').classList.replace('gold','armed');
  const r=el('details','adel',el('summary','dim','ออกรหัสกู้คืนใหม่'),el('p','hint','ใช้เมื่อทำรหัสกู้คืนหายหรือคิดว่ามีคนเห็น รหัสเดิมจะใช้ไม่ได้ทันที'),form([field('ยืนยันด้วยรหัสผ่าน','pass','password','current-password')],'ออกรหัสใหม่',async v=>{code=await Account.recode(v.pass);}));
  const w=el('details','adel',el('summary','dim','ลืมทั้งรหัสผ่านและรหัสกู้คืน'),el('p','hint',R.about),form([...fresh('รหัสผ่านใหม่'),proof()],'ส่งคำขอ',v=>R.ask(Account.name,v)));
  return[R.warn(),stats(),offer(),out,note,r,!R.open.length&&w,d].filter(Boolean);
 }
 function showCode(){
  const c=el('output','acode num',code),copy=btn('','list','คัดลอก',()=>navigator.clipboard.writeText(code).then(()=>{copy.lastChild.textContent='คัดลอกแล้ว';sfx('confirm');},()=>{getSelection().selectAllChildren(c);}));
  return[el('b','goldt','รหัสกู้คืนของคุณ'),c,el('p','','จดหรือเก็บไว้ในที่ปลอดภัย ลืมรหัสผ่านแล้วใช้รหัสนี้ตั้งใหม่ได้ทันที ถ้าหายทั้งคู่ต้องรอทีมงานตรวจหลายวัน รหัสนี้จะไม่แสดงอีก'),copy,btn('gold','check','เก็บรหัสแล้ว',()=>{code='';if(joined&&Account.movable().length)startMove();joined=false;sfx('confirm');draw();})];
 }
 function draw(){
  $('atitle').textContent=Account.name||'บัญชีผู้เล่น';
  $('abody').replaceChildren(...(code?showCode():Account.name?profile():[stats(),...(Account.can?[
   el('div','tabs',...[['login','เข้าสู่ระบบ'],['signup','สมัครบัญชี']].map(([k,n])=>{const b=btn(k===view?'on':'','',n,()=>go(k));b.setAttribute('aria-pressed',k===view);return b;})),...VIEW[view]()]
   :[el('p','hint','เปิดเกมจากเว็บเพื่อสมัครหรือเข้าสู่ระบบ ตอนนี้ยอดเก็บในเครื่องนี้')])]));$('abody').scrollTop=0;
 }

 /* ---------- สัญญาจ้าง ---------- */
 /* แผงในหน้าข้อมูลทหาร done = วาดหน้าเดิมใหม่หลังจ่าย */
 function pact(u,done){
  const C=GachaConfig.contract;if(!GachaCore.limited(u))return el('div','pact',icon('list'),el('span','','อาสาสมัคร ลงรบได้ไม่จำกัด'));
  if(!Account.has(u))return el('div','pact out',icon('lock'),el('span','','ยังไม่มีทหารคนนี้ ลงรบไม่ได้',el('small','dim','สุ่มจากกาชาหรือใช้เหรียญแลกเพื่อปลดล็อก')));
  const s=Account.state(),n=GachaCore.matches(s,u),w=GachaCore.wage(u),full=n+C.add>C.max,b=el('button','btn sm'+(full||s.cash<w?'':' gold'),el('span','',full?'สัญญาเต็ม':`จ้างต่อ ${C.add} แมตช์`),!full&&GachaUI.price({cash:w}));
  b.disabled=full||s.cash<w;b.setAttribute('aria-label',`จ่ายเงินเดือน ${w} ให้ ${u.name} เพิ่ม ${C.add} แมตช์`);
  b.onclick=async()=>{b.disabled=true;try{await Account.request('pay',{name:u.name});sfx('confirm');done();}catch(e){sfx('error');msg.textContent=e.message;b.disabled=false;}};
  const msg=el('small','dim',`มีเงิน ${fmt(s.cash)}`);msg.setAttribute('role','status');
  return el('div','pact'+(n?'':' out'),icon('list'),el('span','',n?`สัญญาเหลือ ${n} แมตช์`:'หมดสัญญา ลงได้เฉพาะรบกับบอตและห้องเพื่อน',msg),b);
 }

 /* ---------- ผลตอบแทนหลังรบ ---------- */
 let turn=0;
 /* send = null คือรบกับบอต ซึ่งเป็นการทดสอบทีม */
 async function reward(send){
  const my=++turn,box=$('gain'),hint=$('gainhint'),rk=$('rankgain');rk.hidden=true;
  const none=(t,h)=>{box.replaceChildren(el('span','dim',t));hint.textContent=h;};if(!send)return none('ทดสอบทีมกับบอต','ไม่มีรางวัลและไม่ใช้สัญญาทหาร เล่นแมตช์จัดอันดับหรือจับคู่กับคนเพื่อรับ XP เงิน และเพชร');
  box.replaceChildren(el('span','dim','กำลังบันทึกผล…'));hint.textContent='';
  let r;try{r=await send();}catch(e){if(my===turn){box.replaceChildren(el('span','dim','รอบนี้ไม่ได้รับผลตอบแทน'));hint.textContent=e.message;}return;}
  if(my!==turn)return;if(r.free)return none('เล่นกับเพื่อน','ไม่มีรางวัลและไม่ใช้สัญญาทหาร');
  const s=Account.state(),l=GachaCore.levelOf(s.xp),add=(ic,n)=>el('span','',ic,'+'+fmt(n));
  box.replaceChildren(...(r.gem||r.cash||r.xp?[add(icon('up'),r.xp),el('span','dim','XP'),add(cur('cash'),r.cash),add(cur('gem'),r.gem)]:[el('span','dim','รอบนี้ไม่มีรางวัล')]));
  hint.textContent=[r.capped&&`วันนี้เจอคนนี้ครบโควตาแล้ว (รางวัล ${GachaConfig.repeat.reward} รอบ RP ${GachaConfig.repeat.rank} นัด)`,r.lv&&`เลเวลอัป! ถึงเลเวล ${r.lv}`,r.event&&`แผนที่อีเวนต์ XP ×${GachaConfig.event.xp}`,!r.lv&&`เลเวล ${l.lv}`,`Battle Pass ขั้น ${GachaCore.passLevel(s.pass)}`,`เงิน ${fmt(s.cash)}`].filter(Boolean).join(' · ');
  if(r.rank)ranked(r.rank,my);
 }
 /* ผลแมตช์จัดอันดับ: ตรา RP ที่เปลี่ยน แล้วต่อด้วยฉากเลื่อนยศถ้าได้ขั้นใหม่ */
 function ranked(g,my){
  const s=Account.state(),box=$('rankgain'),k=g.to>=0?RankCore.at(g.to):null,up=g.to>g.from,down=g.to<g.from;
  box.replaceChildren(RankUI.emblem(g.to,'mid',s.look),el('div','',el('b','',k?k.n:'นัดจัดอันดับ'),el('span','num '+(g.delta>0?'good':g.delta<0?'bad':'dim'),k&&g.from>=0?`${RankUI.signed(g.delta)} RP`:k?`${fmt(g.rp)} RP`:`${g.n} / ${RankConfig.placement.games}`),
   el('small','',up?g.from<0?'จัดอันดับครบแล้ว':'เลื่อนขั้น!':down?`ตกขั้นจาก ${RankCore.at(g.from).n}`:g.shield?`กันตกขั้นอีก ${g.shield} นัด`:''),RankUI.progress(s.rank)));box.hidden=false;
  const p=RankCore.pending(s.rank);if(up&&p)setTimeout(()=>{if(my===turn&&phase==='end'&&nav[nav.length-1]==='report')Promotion.play(p[0],p[1]);},reduce?600:1900);
 }

 function open(){if(!Account.name&&!code)view='login';picking=moving=false;draw();open_('account');Account.sync();R.refresh();}
 Account.onchange(()=>{GachaScreen.badge();if(nav[nav.length-1]==='account'&&!busy&&!code)draw();});
 Account.sync();
 return{pact,reward,open,alerts};
})();
