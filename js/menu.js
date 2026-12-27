'use strict';
/* เมนูหลัก: กระเป๋าเงิน โปรไฟล์ แผงแรงค์ การ์ดแนะนำ ปุ่มแมตช์จัดอันดับ กล่องข้อความ ปฏิทิน และเมนูเพิ่มเติม
   ตัวเลขทุกตัวอ่านจาก Account.state() กับกติกาใน GachaCore และ RankCore ไม่มีค่าที่แต่งขึ้น */
const Menu=(()=>{
 const{cur,fmt}=GachaUI,{left}=RankUI,M=GachaConfig.missions,btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.onclick=fn;return b;};
 const mapOf=id=>MAPS.find(m=>m.id===id),dayEnd=()=>{const d=864e5,t=Date.now()+7*36e5;return(Math.floor(t/d)+1)*d-7*36e5;};
 const banner=()=>{const now=Date.now();return GachaConfig.banners.map(b=>({b,ends:GachaCore.endsAt(b,now),F:GachaCore.featured(b,now)}));};

 /* ---------- โปรไฟล์ กระเป๋าเงิน แรงค์ ---------- */
 function draw(){
  const s=Account.state(),l=GachaCore.levelOf(s.xp),f=el('i'),r=s.rank,k=RankUI.stepOf(r),name=Account.name||'ผู้เล่นแขก';f.style.width=(l.next?l.at/l.next*100:100)+'%';
  for(const[id,c,to]of[['mcash','cash',()=>GachaScreen.open('pack')],['mgem','gem',()=>TopUpShop.open()]]){$(id).replaceChildren(cur(c),el('b','num',fmt(s[c])),el('i','','+'));$(id).setAttribute('aria-label',`${GachaUI.CUR[c][0]} ${s[c]} แตะเพื่อดูวิธีใช้หรือหาเพิ่ม`);$(id).onclick=to;}
  const P=$('mprofile'),d=RankUI.divIn(s.look.banner),medal=s.look.medal&&r.past.find(p=>'medal-'+p.s===s.look.medal);P.className=d?'flagged':'';if(d)RankUI.colors(P,d.c);
  P.replaceChildren(RankUI.avatar(s.look,'big'),el('span','who',el('b','',name,medal&&RankUI.emblem(medal.i,'sm')),el('small','',Account.name?`Lv. ${l.lv}`:`Lv. ${l.lv} · แตะเพื่อเข้าสู่ระบบ`),el('span','xp',el('span','seg gold',f),el('small','num',l.next?`${fmt(l.at)} / ${fmt(l.next)} XP`:'MAX'))));
  P.setAttribute('aria-label',`บัญชี ${name} เลเวล ${l.lv}`);
  $('mpreview').replaceChildren(el('div','face',RankUI.emblem(k?k.i:-1,'big',s.look),el('small','',`ฤดูกาล ${r.season}`),el('h2','',k?k.n:'ยังไม่จัดอันดับ'),el('span','pips',...[0,1,2].map(i=>icon('star',k&&i<=k.sub?'on':''))),el('b','num',k?`${fmt(r.rp)} RP`:`อีก ${RankConfig.placement.games-r.n} นัด`)),RankUI.progress(r),btn('','list','รายละเอียดแรงค์',()=>RankUI.open()));
  $('mrankedart').replaceChildren(RankUI.emblem(k?k.i:-1,'sm'));cards(s);times();queue();
 }
 $('mprofile').onclick=()=>AccountUI.open();$('mrank').onclick=()=>RankUI.open();$('mpreview').onclick=e=>{if(!e.target.closest('.btn'))RankUI.open();};

 /* ---------- การ์ดแนะนำสามใบ ---------- */
 const art=(tone,...L)=>{const c=el('canvas'),g=c.getContext('2d');c.width=420;c.height=200;const q=g.createLinearGradient(0,0,420,200);tone.forEach((v,i)=>q.addColorStop(i/(tone.length-1),v));g.fillStyle=q;g.fillRect(0,0,420,200);
  /* เงาภูเขาพิกเซลหลังทหาร */
  for(let x=0;x<420;x+=4){const h=46+vn(x/70,3,9)*54+vn(x/18,9,30)*12;g.fillStyle='#0a0d1255';g.fillRect(x,200-(h/4|0)*4,4,200);}
  g.imageSmoothingEnabled=false;for(const[u,x,y,sz,an,f,dim]of L){g.filter=dim?`brightness(${dim})`:'none';g.drawImage(spriteHD(u.id,x<210?1:7,an||'idle',f||0),x,y,sz,sz);}g.filter='none';const v=g.createLinearGradient(0,90,0,200);v.addColorStop(0,'#0000');v.addColorStop(1,'#0a0c0fd8');g.fillStyle=v;g.fillRect(0,0,420,200);return c;};
 const SKY={desert:['#e0a64e','#a65a34','#3a2420'],city:['#7d95ab','#59606e','#22262e'],forest:['#8fb56a','#3f6a45','#14261f'],port:['#7cc0d8','#33688a','#12263a']},by=n=>UNITS.find(u=>u.name===n);
 const make=(go)=>{const e=el('button','mcard',el('span','pic'),el('span','inf',el('b'),el('small')),el('i','tag'));e.onclick=()=>go();$('mcards').append(e);return{e,pic:e.children[0],t:e.querySelector('b'),d:e.querySelector('small'),tag:e.children[2],key:''};};
 const K={event:make(()=>{const m=GachaCore.eventAt(Date.now()).map;mapPick=m;[...$('maps').children].forEach((b,i)=>b.classList.toggle('on',i<MAPS.length&&MAPS[i].id===m));$('maphelp').textContent=mapTip();open_('mission');}),
  gacha:make(()=>GachaScreen.open()),mission:make(()=>GachaScreen.open('mission'))};
 const paintCard=(c,key,fn)=>{if(c.key!==key){c.key=key;c.pic.replaceChildren(fn());}};
 function cards(s){
  const E=GachaCore.eventAt(Date.now()),m=mapOf(E.map),B=banner()[0],D=M.filter(m=>m.daily),got=D.filter(m=>GachaCore.claimed(s,m)).length,ready=M.filter(m=>GachaCore.claimable(s,m)).length;
  paintCard(K.event,E.map,()=>art(SKY[E.map],[by('Ridge'),4,-6,150,'aim',0,.7],[by('Nitro'),96,-34,240,'shoot',0]));K.event.t.textContent='อีเวนต์ประจำสัปดาห์';K.event.d.textContent=`เล่นกับคนที่${m.th} XP ×${GachaConfig.event.xp}`;
  paintCard(K.gacha,B.b.id+B.ends,()=>art(['#26507c','#1b2c4a','#0d1420'],...(B.F.length>1?[[B.F[1],10,0,150,'idle',0,.6]]:[]),...(B.F.length>2?[[B.F[2],250,0,150,'idle',0,.6]]:[]),[B.F[0],92,-34,236]));K.gacha.t.textContent='กาชา '+B.b.name.join(' ');K.gacha.d.textContent=GachaCore.packFree(s)?'มีตั๋วฟรีรอรับวันนี้':`ทหารเด่น ${B.F[0].name}`;K.gacha.e.classList.toggle('new',GachaCore.packFree(s));
  paintCard(K.mission,'m',()=>art(['#c98d3a','#6d4a2c','#1f1a18'],[by('Boone'),14,6,146,'device',0,.75],[by('Delta'),120,-26,226,'point',2]));K.mission.t.textContent='ภารกิจประจำวัน';K.mission.d.textContent=ready?`รับรางวัลได้ ${ready} รายการ`:`รับแล้ว ${got} / ${D.length}`;K.mission.e.classList.toggle('new',ready>0);
 }
 function times(){
  const now=Date.now(),s=Account.state(),n=s.rank.season;for(const[c,t]of[[K.event,GachaCore.eventAt(now).ends],[K.gacha,banner()[0].ends],[K.mission,dayEnd()]])c.tag.replaceChildren(icon('clock'),left(t-now));
  $('mseason').replaceChildren(el('small','','RANKED SEASON'),el('b','num',String(n).padStart(2,'0')),el('span','',icon('clock'),left(RankCore.endsAt(n)-now)));$('mseason').setAttribute('aria-label',`ฤดูกาลที่ ${n} เหลือ ${left(RankCore.endsAt(n)-now)}`);$('minbox').classList.toggle('new',mail().some(m=>m.hot));
 }
 $('mseason').onclick=()=>RankUI.open('season');

 /* ---------- ปุ่มแมตช์จัดอันดับ ---------- */
 const mmss=s=>`${s/60|0}:${String((s|0)%60).padStart(2,'0')}`;let was=null;
 function queue(){
  const q=Online.state,b=$('mranked'),st=$('mrankedst'),on=q.on&&q.ranked;b.classList.toggle('find',on);b.classList.toggle('err',!!q.msg&&!on);b.classList.toggle('lock',!Account.name);
  const t=on?`กำลังค้นหาคู่ต่อสู้… ${mmss(q.secs)}`:q.on?'กำลังจับคู่แบบทั่วไปอยู่ กดเพื่อเปลี่ยนเป็นจัดอันดับ':q.msg&&Account.name?q.msg:!Account.can?'เปิดเกมจากเว็บเพื่อเล่นแรงค์':!Account.name?'เข้าสู่ระบบเพื่อเล่นแรงค์':'พร้อมรบ แตะเพื่อหาคู่';if(st.textContent!==t)st.textContent=t;
  if(was!==on){was=on;RankUI.queue();}
 }
 $('mranked').onclick=$('mcomp').onclick=()=>Online.ranked();

 /* ---------- แผ่นย่อย ---------- */
 let sheet='';const sheetOpen=()=>nav[nav.length-1]==='sheet';
 function show(k,ic,title){sheet=k;setIcon($('sheetic'),ic);$('sheett').textContent=title;$('sheetb').replaceChildren(...SHEET[k]());if(!sheetOpen())open_('sheet');}
 const line=(ic,t,d,act,fn,hot)=>{const e=el(fn?'button':'div','mline'+(hot?' hot':''),icon(ic,'big'),el('span','',el('b','',t),el('small','',d)),act&&el('i','',act));if(fn)e.onclick=fn;return e;};
 /* ข้อความสร้างจากสถานะจริง ทำแล้วหายเอง */
 function mail(){
  const s=Account.state(),r=s.rank,L=[],p=RankCore.pending(r),ready=M.filter(m=>GachaCore.claimable(s,m)),news=Object.keys(s.unseen).length,last=r.past[0],note=Live.site.notice;
  if(note)L.push({ic:'info',t:'ประกาศ',d:note,hot:load('notice')!==note});
  if(Support.unread())L.push({ic:'chat',t:'ทีมงานตอบกลับแล้ว',d:`ข้อความใหม่ ${Support.unread()} ข้อความ`,a:'อ่าน',f:()=>Support.open(),hot:true});
  {const f=Social.data;if(f){const n=f.friends.filter(x=>x.unread);if(f.incoming.length)L.push({ic:'plus',t:`คำขอเป็นเพื่อน ${f.incoming.length} คน`,d:f.incoming.slice(0,3).map(x=>x.name).join(', '),a:'ดู',f:()=>Social.open(),hot:true});if(n.length)L.push({ic:'chat',t:'ข้อความใหม่จากเพื่อน',d:n.slice(0,3).map(x=>x.name).join(', '),a:'อ่าน',f:()=>Social.open(n.length===1?n[0].name:''),hot:true});}}
  L.push(...AccountUI.alerts());
  {const n=Pass.waiting(s);if(n)L.push({ic:'star',t:'รางวัล Battle Pass รอรับ',d:`${n} รายการ`,a:'ดู',f:()=>Pass.open(),hot:true});}
  if(p)L.push({ic:'up',t:`เลื่อนเป็น ${RankCore.at(p[1]).n}`,d:'ยังไม่ได้ดูฉากเลื่อนยศ',a:'ดู',f:()=>Promotion.play(p[0],p[1]),hot:true});
  if(GachaCore.packFree(s))L.push({ic:'ticket',t:'เสบียงประจำวันมาถึงแล้ว',d:'ตั๋วสุ่มฟรี 1 ใบ รับได้วันละครั้ง',a:'รับ',f:()=>GachaScreen.open('pack'),hot:true});
  for(const m of ready)L.push({ic:'task',t:'ภารกิจสำเร็จ: '+m.n,d:'รางวัล '+['gem','ticket'].filter(k=>m[k]).map(k=>`${GachaUI.CUR[k][0]} ${m[k]}`).join(' '),a:'รับ',f:()=>GachaScreen.open('mission'),hot:true});
  if(news)L.push({ic:'guard',t:`ทหารใหม่ ${news} คนเข้าคลัง`,d:'ดูการ์ดและความสามารถ',a:'ดู',f:()=>$('mfaction').onclick(),hot:true});
  if(last)L.push({ic:'star',t:`จบฤดูกาล ${last.s} แล้ว`,d:last.i<0?'จัดอันดับไม่ครบ จึงไม่มีเหรียญ':`จบที่ ${RankCore.at(last.i).n} ${fmt(last.rp)} RP ได้เหรียญฤดูกาล`,a:'ดู',f:()=>RankUI.open(last.i<0?'season':'gifts')});
  if(Account.movable().length)L.push({ic:'up',t:'ย้ายทหารจากโหมดแขก',d:'เลือกทหารที่สะสมไว้ในเครื่องนี้เข้าบัญชีได้หนึ่งครั้ง',a:'เลือก',hot:true,f:()=>AccountUI.open()});
  if(!Account.name&&Account.can)L.push({ic:'lock',t:'สมัครบัญชีเพื่อเล่นแรงค์',d:'บัญชีเก็บยอดไว้บนเซิร์ฟเวอร์ เล่นต่อได้ทุกเครื่อง',a:'สมัคร',f:()=>AccountUI.open()});
  return L;
 }
 const SHEET={
  inbox(){const L=mail();return L.length?L.map(m=>line(m.ic,m.t,m.d,m.a,m.f,m.hot)):[el('div','rempty',icon('mail','big'),el('p','','ไม่มีข้อความใหม่'))];},
  cal(){
   const now=Date.now(),E=GachaCore.eventAt(now),n=Account.state().rank.season,when=t=>new Date(t).toLocaleString(I18n.locale,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+` · อีก ${left(t-now)}`;
   return[{t:dayEnd(),ic:'task',n:'ภารกิจประจำวันเริ่มใหม่',f:()=>GachaScreen.open('mission')},{t:E.ends,ic:'map',n:`อีเวนต์ XP ×${GachaConfig.event.xp} ที่${mapOf(E.map).th}จบ ต่อด้วย${mapOf(GachaCore.eventAt(E.ends).map).th}`,f:()=>K.event.e.onclick()},
    ...banner().map(b=>({t:b.ends,ic:'box',n:`ตู้ ${b.b.name.join(' ')} เปลี่ยนทหารเด่น`,f:()=>GachaScreen.open()})),{t:GachaCore.passEnds(Account.state().pass.season),ic:'star',n:'จบรอบ Battle Pass',f:()=>Pass.open()},{t:RankCore.endsAt(n),ic:'star',n:`จบแรงค์ฤดูกาล ${n}`,f:()=>RankUI.open('season')}].sort((a,b)=>a.t-b.t).map(x=>line(x.ic,x.n,when(x.t),'ดู',x.f));
  },
  more:()=>[line('star','บัญชีผู้เล่น',Account.name?`เข้าสู่ระบบเป็น ${Account.name}`:'เข้าสู่ระบบ สมัคร หรือเปลี่ยนรูป','',()=>AccountUI.open()),line('chat','เพื่อนและแชต',Social.count()?`มีเรื่องใหม่ ${Social.count()} รายการ`:'ส่งคำขอเป็นเพื่อนและคุยกัน','',()=>Social.open(),Social.count()>0),line('gem','เติมเพชร','เลือกแพ็ก จ้างทหาร และดูประวัติการซื้อ','',()=>TopUpShop.open()),line('chat','ติดต่อเรา','แจ้งปัญหาหรือเสนอแนะ แล้วรอคำตอบในแชต','',()=>Support.open(),Support.unread()>0),line('cal','ปฏิทินกิจกรรม','ภารกิจ อีเวนต์ ตู้กาชา และฤดูกาล','',()=>show('cal','cal','ปฏิทินกิจกรรม')),line('list','ประวัติการรบ','ทุกโหมดที่เล่นบนเครื่องนี้','',()=>{drawHistory();open_('history');}),line('info','ฝึกเล่น','มีคนพาเล่นทีละขั้น','',()=>Tutorial.start()),line('eye','คู่มือ','กติกา สูตรจัดทัพ และการควบคุม','',()=>openGuide()),
   line(SET.muted?'mute':'sound',SET.muted?'เปิดเสียง':'ปิดเสียง','เสียงทั้งหมดในเกม','',()=>{SET.muted=!SET.muted;save();if(!SET.muted)sfx('switch');show('more','menu','เมนูเพิ่มเติม');})]
 };
 {const b=$('mlang'),k=I18n.lang==='en'?'th':'en',n=k==='en'?'Switch to English':'เปลี่ยนเป็นภาษาไทย';b.textContent=k==='en'?'EN':'ไทย';b.lang=k;b.title=n;b.setAttribute('aria-label',n);b.onclick=()=>I18n.set(k);}
 $('minbox').onclick=()=>{show('inbox','mail','กล่องข้อความ');store('notice',Live.site.notice);times();};$('mchat').onclick=()=>Support.open();$('mfriends').onclick=()=>Social.open();$('mcal').onclick=()=>show('cal','cal','ปฏิทินกิจกรรม');$('mmore').onclick=()=>show('more','menu','เมนูเพิ่มเติม');

 /* แถบทองตามปุ่มที่ชี้หรือโฟกัส */
 for(const b of $('mnav').children)b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')b.focus({preventScroll:true});});
 Account.onchange(()=>{draw();if(sheetOpen()&&sheet==='inbox')show('inbox','mail','กล่องข้อความ');});
 setInterval(()=>{if(phase==='menu')times();},2e4);
 draw();
 return{draw,queue,mail,support(n){$('mchat').classList.toggle('new',n>0);times();},social(n){$('mfriends').classList.toggle('new',n>0);times();}};
})();
