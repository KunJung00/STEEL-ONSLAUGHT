'use strict';
/* ติดต่อเรา: หน้าแชตแจ้งปัญหา  บอตถามหัวข้อและแนะนำเบื้องต้นด้วยข้อความที่เขียนไว้ คำตอบจริงมาจากทีมงานผ่านหน้า /admin */
const Support=(()=>{
 const C=SupportCore,root=$('helpdesk'),log=$('hlog'),chips=$('hchips'),form=$('hform'),input=$('htext'),send=$('hsend'),note=$('hnote');
 /* d = ข้อมูลล่าสุดจากเซิร์ฟเวอร์  talk = บทสนทนากับบอตรอบนี้ ไม่ส่งไปเซิร์ฟเวอร์ */
 let d=null,topic='',order=null,orders=null,talk=[],busy=false,why='',nonce='',drawn='',who=null;
 let end=false;const opened=()=>nav[nav.length-1]==='helpdesk',when=t=>new Date(t).toLocaleString(I18n.locale,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const bubble=(side,name,text,foot)=>el('div','hmsg '+side,el('small','',name),el('p',side==='bot'?'':'raw',text),foot&&el('small','dim',foot));
 const chip=(text,fn,on)=>{const b=el('button','btn sm'+(on?' on':''),text);b.type='button';b.onclick=()=>{sfx('click');fn();};return b;};
 const bot=text=>talk.push(['bot',text]),mine=text=>talk.push(['me',text]);

 function hello(){topic='';order=null;talk=[];bot('สวัสดี เราเป็นผู้ช่วยอัตโนมัติ เลือกเรื่องที่ต้องการแจ้งได้เลย แล้วทีมงานจะเป็นคนตอบ');}
 function choose(k,id=null){topic=k;order=id;mine(C.TOPICS[k].n);if(id)bot(`แนบรายการ ${id} ให้แล้ว พิมพ์บอกว่าเกิดอะไรขึ้นได้เลย`);else bot(C.TOPICS[k].help);if(k==='topup'&&!id)loadOrders();draw();input.focus({preventScroll:true});}
 async function loadOrders(){orders=null;try{orders=(await TransactionService.history(0)).rows.slice(0,5);}catch(e){orders=[];}if(topic==='topup')draw();}

 function draw(){
  const on=!!Account.name;form.hidden=!on;chips.replaceChildren();note.textContent=why;note.className=why?'bad':'hint';
  if(!on){log.replaceChildren(bubble('bot','ผู้ช่วยอัตโนมัติ',Account.can?'เข้าสู่ระบบก่อน เพื่อให้ทีมงานตอบกลับในแชตนี้ได้':'เปิดเกมจากเว็บเพื่อติดต่อทีมงาน'));if(Account.can)chips.append(chip('เข้าสู่ระบบหรือสมัคร',()=>AccountUI.open()));return;}
  const rows=d?d.rows:[],key=JSON.stringify([rows.length&&rows[rows.length-1].id,talk.length,d&&d.status,!!d]);
  if(key!==drawn){
   drawn=key;end=true;const tail={wait:'ส่งถึงทีมงานแล้ว ปิดหน้านี้ได้ คำตอบจะอยู่ในแชตนี้และขึ้นในกล่องข้อความ',closed:'ทีมงานปิดเรื่องนี้แล้ว ถ้ายังมีปัญหาพิมพ์ต่อได้เลย'}[d&&d.status];
   log.replaceChildren(...rows.map(m=>bubble(m.staff?'staff':'me',m.staff?'ทีมงาน':C.TOPICS[m.topic]?.n||'คุณ',m.text,when(m.at)+(m.order?` · ${m.order}`:''))),...(tail&&!topic?[bubble('bot','ผู้ช่วยอัตโนมัติ',tail)]:[]),...(d&&(!rows.length||topic)?talk.map(([s,t])=>bubble(s,s==='bot'?'ผู้ช่วยอัตโนมัติ':'คุณ',t)):[]),...(d||why?[]:[el('p','hint','กำลังโหลด…')]));
  }
  if(d&&!topic)chips.append(...Object.entries(C.TOPICS).map(([k,t])=>chip(t.n,()=>choose(k))));
  else if(topic==='topup'&&orders)chips.append(...orders.map(o=>chip(`${o.name} ${TopupCore.money(o.amount,o.currency)} · ${when(o.at)}`,()=>{order=order===o.id?null:o.id;draw();},order===o.id)));
  if(topic)chips.append(chip('เปลี่ยนหัวข้อ',()=>{hello();drawn='';draw();}));
  if(why&&!d)chips.append(chip('ลองใหม่',()=>refresh()));
  send.disabled=busy||!d||!input.value.trim();$('hcount').textContent=input.value.length>C.MAX*.8?`${input.value.length} / ${C.MAX}`:'';
  /* เลื่อนหลังวาดปุ่มครบ ความสูงของช่องข้อความจึงนิ่งแล้ว */
  if(end){end=false;log.scrollTop=log.scrollHeight;}
 }
 function take(x){d=x;why='';if(opened()&&d.unread){const id=d.rows[d.rows.length-1].id;d.unread=0;Account.support('/seen',{id}).catch(()=>{});}}
 async function refresh(){
  if(!Account.name){d=null;return;}const me=Account.name;
  try{const had=d?d.unread:0,x=await Account.support('');if(me!==Account.name)return;take(x);if(d.unread>had&&!opened())sfx('switch');}catch(e){if(opened()&&!d)why=e.message;}
  if(opened())draw();Menu.support(unread());
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!d)return;const text=C.tidy(input.value);why=C.bad(text);if(why){sfx('error');return draw();}
  busy=true;nonce=nonce||crypto.randomUUID();draw();const last=d.rows.filter(m=>!m.staff).pop();
  try{take(await Account.support('',{text,topic:topic||last?.topic||'other',order:order||undefined,nonce}));input.value='';nonce='';topic='';order=null;talk=[];sfx('confirm');}catch(x){why=x.message;sfx('error');}
  busy=false;draw();if(!matchMedia('(pointer:coarse)').matches)input.focus({preventScroll:true});
 };
 /* แก้ข้อความแล้วถือเป็นข้อความใหม่ */
 input.oninput=()=>{nonce='';why='';draw();};input.maxLength=C.MAX;
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();form.requestSubmit();}};

 const unread=()=>d&&Account.name?d.unread:0;
 function open(k,id){if(!opened())open_('helpdesk');hello();why='';drawn='';if(k&&Account.name)choose(k,id);else draw();refresh();}
 Account.onchange(()=>{if(who===Account.name)return;who=Account.name;d=null;input.value='';nonce='';drawn='';hello();refresh();if(opened())draw();});
 /* เปิดหน้าอยู่ถามทุก 15 วินาที ปกติทุก 5 นาที */
 let tick=0;setInterval(()=>{if(document.hidden)return;tick++;if(opened()||tick%20===0)refresh();},15e3);
 who=Account.name;hello();addEventListener('load',()=>refresh());
 return{open,unread};
})();
