'use strict';
/* เพื่อนและแชต: รายชื่อ คำขอ บล็อก และหน้าแชตสองคน  ข้อความจากผู้เล่นใส่ด้วย textContent เสมอ (el() ทำให้) */
const Social=(()=>{
 const C=SocialCore,box=$('sobody'),log=$('solog'),form=$('soform'),input=$('sotext'),send=$('sosend'),note=$('sonote'),tools=$('sotools');
 /* d = รายชื่อล่าสุดจากเซิร์ฟเวอร์  pal = ชื่อเพื่อนที่เปิดแชตอยู่ '' คือหน้ารายชื่อ  rows = ข้อความของแชตนี้ */
 let d=null,pal='',rows=null,busy=false,why='',said='',nonce='',drawn='',who=null,turn=0;
 const opened=()=>nav[nav.length-1]==='social',when=t=>new Date(t).toLocaleString(I18n.locale,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const btn=(cls,ic,text,fn)=>{const b=el('button','btn sm '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=()=>{sfx('click');fn();};return b;};
 const sure=(cls,ic,text,fn)=>{const b=btn(cls,ic,text,()=>{});guard(b,fn);return b;};
 const count=()=>d&&Account.name?d.incoming.length+d.friends.reduce((n,f)=>n+f.unread,0):0;

 /* ---------- รายชื่อ ---------- */
 const name=el('input','txt'),add=el('button','btn',icon('plus'),el('span','','ส่งคำขอ')),adder=el('form','rfriend',name,add);
 Object.assign(name,{maxLength:16,required:true,placeholder:'ชื่อผู้เล่น',autocomplete:'off'});name.setAttribute('aria-label','ชื่อผู้เล่นที่จะส่งคำขอเป็นเพื่อน');add.type='submit';
 const row=(p,sub,...kids)=>el('div','sorow',RankUI.avatar(p.look||{}),el('span','',el('b','raw',p.name),sub&&el('small','',sub)),...kids);
 const group=(title,list)=>list.length?[el('h3','',title),...list]:[];
 function list(){
  if(!Account.name)return[el('div','rempty',icon('chat','big'),el('p','',Account.can?'เข้าสู่ระบบเพื่อเพิ่มเพื่อนและแชต':'เปิดเกมจากเว็บเพื่อเพิ่มเพื่อนและแชต'),Account.can&&btn('gold','star','เข้าสู่ระบบหรือสมัคร',()=>AccountUI.open()))];
  const msg=el('p',why?'bad':'hint',why||said);msg.setAttribute('role','status');if(!d)return[adder,msg,why?btn('','rr','ลองใหม่',refresh):el('p','hint','กำลังโหลด…')];
  return[adder,msg,
   ...group(`คำขอเป็นเพื่อน ${d.incoming.length}`,d.incoming.map(p=>row(p,'อยากเป็นเพื่อนกับคุณ',btn('gold','check','รับ',()=>act('accept',p.name)),btn('','x','ไม่รับ',()=>act('decline',p.name))))),
   ...group(`เพื่อน ${d.friends.length} / ${C.FRIENDS}`,d.friends.map(p=>{const b=el('button','sorow'+(p.unread?' hot':''),RankUI.avatar(p.look),el('span','',el('b','raw',p.name),el('small','',p.unread?`ข้อความใหม่ ${p.unread}`:'แตะเพื่อแชต')),icon('chat'));b.type='button';b.onclick=()=>chat(p.name);return b;})),
   ...(d.friends.length||d.incoming.length?[]:[el('div','rempty',icon('chat','big'),el('p','','ยังไม่มีเพื่อน ใส่ชื่อผู้เล่นด้านบนเพื่อส่งคำขอ อีกฝ่ายกดรับแล้วจึงแชตกันได้'))]),
   ...group('คำขอที่ส่งไป รออีกฝ่ายรับ',d.outgoing.map(n=>row({name:n},'',btn('','x','ยกเลิก',()=>act('cancel',n))))),
   ...group('คนที่บล็อก',d.blocks.map(n=>row({name:n},'',btn('','','ยกเลิกบล็อก',()=>act('unblock',n)))))];
 }
 const SAID={sent:n=>`ส่งคำขอถึง ${n} แล้ว`,friend:n=>`เป็นเพื่อนกับ ${n} แล้ว`,blocked:n=>`บล็อก ${n} แล้ว`};
 async function act(action,n){
  if(busy)return false;busy=true;why=said='';let ok=false;
  try{const r=await Account.friend(action,n);d=r;said=SAID[r.result]?.(r.name)||'';ok=true;sfx('confirm');}catch(e){why=e.message;sfx('error');}
  busy=false;if(opened()&&!pal)draw();badge();return ok;
 }
 adder.onsubmit=async e=>{e.preventDefault();const n=name.value.trim();if(n&&await act('add',n))name.value='';};

 /* ---------- แชต ---------- */
 function chat(n){pal=n;rows=null;why=said=drawn=nonce='';input.value='';turn++;sfx('click');draw();load_();if(!matchMedia('(pointer:coarse)').matches)input.focus({preventScroll:true});}
 function home(){pal='';rows=null;why='';turn++;draw();refresh();}
 function take(x){
  rows=x.rows;why='';const last=rows.filter(m=>!m.mine).pop(),f=d&&d.friends.find(f=>f.name===pal);
  if(last&&(!f||f.unread)){if(f)f.unread=0;Account.dm('/seen',{name:pal,id:last.id}).catch(()=>{});badge();}
 }
 async function load_(){
  const my=turn,n=pal;try{const x=await Account.dm('?name='+encodeURIComponent(n));if(my!==turn||!opened())return;take(x);}
  catch(e){if(my!==turn)return;if(e.code==='friend'||e.code==='name'){pal='';turn++;await refresh();why='ไม่ได้เป็นเพื่อนกันแล้ว';}else if(!rows)why=e.message;}
  if(opened())draw();
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!rows)return;const text=C.tidy(input.value),my=turn;why=C.bad(text);if(why){sfx('error');return draw();}
  busy=true;nonce=nonce||crypto.randomUUID();draw();
  try{const x=await Account.dm('',{name:pal,text,nonce});if(my===turn){take(x);input.value='';nonce='';sfx('confirm');}}catch(x){if(my===turn){why=x.message;sfx('error');}}
  busy=false;if(opened())draw();
 };
 /* แก้ข้อความแล้วถือเป็นข้อความใหม่ */
 input.oninput=()=>{nonce='';why='';draw();};input.maxLength=C.MAX;
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();form.requestSubmit();}};
 /* จบแล้วกลับหน้ารายชื่อ */
 async function leave(fn){if(busy)return;const n=pal;busy=true;try{await fn(n);busy=false;home();said='';}catch(e){busy=false;why=e.message;sfx('error');draw();}}
 function drawTools(){
  tools.replaceChildren(btn('','prev','เพื่อนทั้งหมด',home),el('details','somore',el('summary','btn sm','ตัวเลือก'),el('div','',
   sure('','x','เลิกเป็นเพื่อน',()=>leave(n=>Account.friend('remove',n))),sure('','lock','บล็อก',()=>leave(n=>Account.friend('block',n))),sure('','alert','รายงานและบล็อก',()=>leave(n=>Account.dm('/report',{name:n}))),
   el('small','dim',`รายงานแล้วทีมงานเห็นข้อความล่าสุดของอีกฝ่ายไม่เกิน ${C.REPORT} ข้อความ`))));
 }

 function draw(){
  const on=!!pal&&!!Account.name;$('sotitle').translate=!on;$('sotitle').textContent=on?pal:'เพื่อน';for(const e of[log,form,$('sofoot'),tools])e.hidden=!on;box.hidden=on;
  if(!on){drawn='';const top=box.scrollTop,typing=document.activeElement===name;box.replaceChildren(...list().filter(Boolean));box.scrollTop=top;if(typing)name.focus({preventScroll:true});return;}
  const key=pal+JSON.stringify([rows&&rows.length,rows&&rows.length&&rows[rows.length-1].id,!!why]);
  if(key!==drawn){
   if(!drawn)drawTools();drawn=key;log.replaceChildren(...(rows?rows.length?rows.map(m=>el('div','hmsg '+(m.mine?'me':'bot'),el('small','',m.mine?'คุณ':pal),el('p','raw',m.text),el('small','dim',when(m.at)))):[el('p','hint',`ยังไม่มีข้อความ เริ่มคุยกับ ${pal} ได้เลย`)]:why?[btn('','rr','ลองใหม่',load_)]:[el('p','hint','กำลังโหลด…')]));log.scrollTop=log.scrollHeight;
  }
  note.textContent=why;note.className=why?'bad':'hint';send.disabled=busy||!rows||!input.value.trim();$('socount').textContent=input.value.length>C.MAX*.8?`${input.value.length} / ${C.MAX}`:'';
 }
 const badge=()=>Menu.social(count());
 async function refresh(){
  if(!Account.name){d=null;badge();return;}const me=Account.name,was=count();
  try{const x=await Account.friends();if(me!==Account.name||busy)return;d=x;why='';if(count()>was&&!opened())sfx('switch');}catch(e){if(!d)why=e.message;}
  if(opened()&&!pal)draw();badge();
 }
 function open(n=''){pal='';why=said='';if(!opened())open_('social');if(n)chat(n);else{draw();refresh();}}
 Account.onchange(()=>{if(who===Account.name)return;who=Account.name;d=null;pal='';rows=null;turn++;input.value=name.value='';if(opened())draw();refresh();});
 /* แชตที่เปิดอยู่ถามทุก 5 วินาที รายชื่อที่เปิดอยู่ 15 วินาที นอกนั้นทุกนาทีเฉพาะตอนอยู่เมนู */
 let tick=0;setInterval(()=>{if(document.hidden||!Account.name||busy)return;tick++;if(opened()&&pal)load_();if(tick%(opened()?3:12)===0&&(opened()||phase==='menu'))refresh();},5e3);
 who=Account.name;addEventListener('load',()=>refresh());
 return{open,count,get data(){return Account.name?d:null;}};
})();
