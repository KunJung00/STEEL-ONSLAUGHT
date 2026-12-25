'use strict';
/* หน้า Battle Pass: ความคืบหน้า รางวัลสองสาย ซื้อสายพรีเมียม และเลือกทหาร  กติกาและตัวเลขทั้งหมดอยู่ใน GachaConfig.pass กับ GachaCore */
const Pass=(()=>{
 const{cur,fmt}=GachaUI,P=GachaConfig.pass,box=$('psbody'),LOOK={frame:'กรอบโปรไฟล์',banner:'ธงประจำตัว',fx:'ตราเรืองแสง'};
 /* view = list | buy | ระดับทหารที่กำลังเลือก */
 let view='list',busy=false,why='',said='';
 const opened=()=>nav[nav.length-1]==='pass',btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};
 const go=v=>{view=v;why=said='';sfx('click');draw();box.scrollTop=0;if(v==='list')jump();};
 const text=g=>g.pick?`เลือกทหาร T${g.pick}`:g.look?LOOK[g.look]:['cash','gem','ticket'].filter(k=>g[k]).map(k=>`${GachaUI.CUR[k][0]} ${fmt(g[k])}`).join(' ');
 /* รวมของชนิดเดียวกันเป็นรายการเดียว */
 function tally(L){const sum={},n={};for(const g of L)for(const k in g)if(k==='pick'||k==='look'){const t=text(g);n[t]=(n[t]||0)+1;}else sum[k]=(sum[k]||0)+g[k];return[...Object.keys(sum).map(k=>text({[k]:sum[k]})),...Object.entries(n).map(([t,k])=>k>1?`${t} × ${k}`:t)];}
 function art(g,n){
  if(g.pick)return el('span','psic',icon('guard','big'));if(!g.look){const k=['cash','gem','ticket'].find(k=>g[k]);return el('span','psic',cur(k));}
  const s=Account.state(),id=`${g.look}-p${n}`;return el('span','psic',g.look==='frame'?RankUI.avatar({...s.look,frame:id}):g.look==='banner'?RankUI.strip(id):RankUI.emblem(Math.max(0,s.rank.top),'sm',{fx:id}));
 }
 async function run(action,data,done){
  if(busy)return;busy=true;why=said='';draw();
  try{const r=await Account.request(action,data);said=done(r);sfx('confirm');}catch(e){why=e.message;sfx('error');}
  busy=false;draw();
 }
 const off=(b,no)=>{b.disabled=no||busy;return b;};

 function list(s){
  const p=s.pass,lv=GachaCore.passLevel(p),ready=GachaCore.passReady(p),max=lv>=P.levels,f=el('i'),at=max?P.xp:p.xp-lv*P.xp,left=RankUI.left(GachaCore.passEnds(p.season)-Date.now()),due=Object.keys(p.due);f.style.width=at/P.xp*100+'%';
  const cell=(kind,l,g)=>{
   if(!g)return el('div','pscell none');const got=l<=(kind==='free'?p.free:p.paid),can=ready.some(r=>r[0]===kind&&r[1]===l),e=el('div',`pscell ${kind}${got?' got':can?' can':''}`,art(g,p.season),el('span','',text(g)),got?icon('check'):kind==='prem'&&!p.prem?icon('lock'):null);
   e.setAttribute('aria-label',`${kind==='free'?'ฟรี':'พรีเมียม'} ขั้น ${l} ${text(g)} ${got?'รับแล้ว':can?'รับได้':'ยังไม่ปลดล็อก'}`);return e;};
  const free=new Map(P.free),prem=new Map(P.prem);
  return[el('div','pshead',el('div','pslv',el('small','','ขั้น'),el('b','num',String(lv))),el('div','psbar',el('div','',el('b','',`รอบที่ ${p.season}`),el('span','dim',`เหลือ ${left}`)),el('div','seg gold',f),el('small','num',max?'ครบทุกขั้นแล้ว':`${fmt(at)} / ${fmt(P.xp)} XP`))),
   el('div','psact',off(btn(ready.length?'gold':'','check',ready.length?`รับรางวัล ${ready.length} รายการ`:'ยังไม่มีรางวัลให้รับ',()=>run('passclaim',{},r=>'ได้รับ '+tally(r.got).join(', '))),!ready.length),p.prem?el('span','pson',icon('star'),'ปลดล็อกสายพรีเมียมแล้ว'):btn(ready.length?'':'gold','star',`ปลดล็อกพรีเมียม ${fmt(P.gem)} เพชร`,()=>go('buy'))),
   ...due.map(t=>el('div','pact',icon('guard'),el('span','',`เลือกทหาร T${t} ได้ ${p.due[t]} คน`,el('small','dim','เก็บสิทธิ์ไว้ใช้ทีหลังได้ ไม่หมดอายุ')),btn('sm gold','','เลือก',()=>go(+t)))),
   el('p','hint',`ได้ XP จากแมตช์จัดอันดับและจับคู่ทั่วไปเท่ากับ XP ของรอบนั้น และจากภารกิจประจำวันข้อละ ${P.mission} รบกับบอตไม่ได้`),
   el('div','pstrack',el('div','psrow psh',el('span','','ขั้น'),el('span','','ฟรี'),el('span','','พรีเมียม')),...P.free.map(([l])=>{const r=el('div','psrow'+(l<=lv?' on':'')+(l===Math.min(P.levels,lv+1)?' next':''),el('b','num',String(l)),cell('free',l,free.get(l)),cell('prem',l,prem.get(l)));return r;}))];
 }
 function buy(s){
  const p=s.pass,ok=s.gem>=P.gem;
  return[el('h3','',`สายพรีเมียม รอบที่ ${p.season}`),el('ul','pslist',...tally(P.prem.map(([,g])=>g)).map(t=>el('li','',t))),
   el('p','',`ใช้ได้เฉพาะรอบนี้ เหลืออีก ${RankUI.left(GachaCore.passEnds(p.season)-Date.now())} ต้องเล่นให้ถึงขั้นจึงได้ของขั้นนั้น ของในขั้นที่ผ่านมาแล้วรับย้อนหลังได้`),el('p','hint','ใช้เพชรจากการเติมก่อน แล้วจึงใช้เพชรจากการเล่น ซื้อแล้วคืนไม่ได้ ทหารที่เลือกซ้ำกับที่มีได้เพิ่มอีกใบ แต่ใบนั้นขายเป็นเหรียญไม่ได้'),
   el('div','psprice',GachaUI.price({gem:P.gem}),el('small','dim',`มีอยู่ ${fmt(s.gem)}`)),ok?null:btn('','gem','ดูร้านเติมเพชร',()=>TopUpShop.open()),el('div','row',btn('','prev','กลับ',()=>go('list')),off(btn('gold','star',ok?'ยืนยันและปลดล็อก':'เพชรไม่พอ',()=>run('passbuy',{},()=>{view='list';return'ปลดล็อกสายพรีเมียมแล้ว';})),!ok))];
 }
 function pick(s,t){
  const L=UNITS.filter(u=>u.tier===t).sort((a,b)=>!!s.owned[a.name]-!!s.owned[b.name]);
  return[el('h3','',`เลือกทหาร T${t} เหลือสิทธิ์ ${s.pass.due[t]||0} คน`),el('p','hint','กดสองครั้งเพื่อยืนยัน คนที่ยังไม่มีอยู่ด้านบน'),el('div','pspick',...L.map(u=>{const n=s.owned[u.name]||0,b=btn('','',n?`เลือก (มี ${n} ใบ)`:'เลือก',()=>{});guard(b,()=>run('passpick',{name:u.name},r=>{if(!Account.state().pass.due[t])view='list';return`${u.name} เข้าคลังแล้ว`;}));off(b,!s.pass.due[t]);return el('div',n?'have':'',portrait(u.id),el('b','',u.name),el('small','dim',`${u.kind} · ${u.team}`),b);})),btn('','prev','กลับ',()=>go('list'))];
 }
 function draw(){
  const s=Account.state(),top=box.scrollTop,msg=el('p',why?'bad':'good psmsg',why||said);msg.setAttribute('role','status');
  box.replaceChildren(msg,...(view==='buy'&&!s.pass.prem?buy(s):typeof view==='number'?pick(s,view):list(s)).filter(Boolean));box.scrollTop=top;badge();
 }
 const jump=()=>{const e=box.querySelector('.next');if(e&&GachaCore.passLevel(Account.state().pass)>2)e.scrollIntoView({block:'center'});};
 /* จำนวนสิ่งที่รอรับหรือรอเลือก */
 const waiting=s=>GachaCore.passReady(s.pass).length+Object.values(s.pass.due).reduce((a,n)=>a+n,0);
 const badge=()=>$('mpass').classList.toggle('new',waiting(Account.state())>0);
 function open(){view='list';why=said='';open_('pass');draw();box.scrollTop=0;Account.sync();}
 $('mpass').onclick=open;Account.onchange(()=>{badge();if(opened()&&!busy)draw();});badge();
 return{open,waiting};
})();
