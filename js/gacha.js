'use strict';
/* หน้ากาชา: แถบบน ตู้ ปุ่มสุ่ม การเปิดการ์ด หน้าสรุป ประวัติ แพ็คเกจ แลกเปลี่ยน และภารกิจ
   ผลสุ่มและยอดทั้งหมดมาจาก GachaService (js/account.js) เท่านั้น บันทึกเสร็จก่อนเริ่มภาพเคลื่อนไหว ปิดหน้ากลางคันจึงไม่เสียของ */

/* ---------- ชิ้นส่วนเล็กที่ใช้ร่วมกัน ---------- */
const GachaUI=(()=>{
 const O=Object.assign({fast:false,calm:false},load('gacha-ui')||{});
 /* ไอคอนเงินมีสี ต่างจากไอคอนเมนูที่ใช้สีเดียว */
 const CUR={gem:['เพชร','#4fb4ff','#1c5fd0','#d3f1ff'],ticket:['ตั๋วสุ่ม','#efb43c','#8a5a14','#fff0b8'],token:['เหรียญแลก','#c3ccd6','#5b6674','#ffffff'],cash:['เงิน','#7fc04a','#36601c','#dcf7bd']},url={};
 for(const k in CUR){const c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d'),[,m,d,l]=CUR[k],p=new Path2D(k==='gem'?'M4 2H12L16 7L8 15L0 7Z':ICON[k==='cash'?'coin':k].f);g.imageSmoothingEnabled=false;
  for(const[col,x,y]of[['#0a0d12',0,1],['#0a0d12',2,1],['#0a0d12',1,0],['#0a0d12',1,2],[d,1,1]])g.drawImage(layer(16,col,q=>q.fill(p)),x*2,y*2,32,32);
  g.drawImage(layer(16,m,q=>{q.beginPath();q.rect(0,0,16,k==='gem'?9:12);q.clip();q.fill(p);}),2,2,32,32);g.drawImage(layer(16,l,q=>{q.beginPath();q.rect(0,0,k==='gem'?7:16,k==='gem'?6:5);q.clip();q.fill(p);}),2,2,32,32);url[k]=c.toDataURL();}
 const cur=k=>{const i=el('i','cur');i.style.backgroundImage=`url(${url[k]})`;i.title=CUR[k][0];return i;};
 const fmt=n=>n.toLocaleString('en-US');
 /* ราคาหรือรางวัล เช่น {gem:160, ticket:1} */
 const price=o=>el('span','gprice',...['gem','ticket','token','cash'].filter(k=>o[k]).flatMap(k=>[cur(k),el('b','num',fmt(o[k]))]));
 const cut=(cls,fn,...kids)=>{const b=el('button','gcut '+cls,...kids);b.onclick=fn;return b;};
 const stars=n=>{const s=el('span','gstars',...Array.from({length:n},()=>icon('star')));s.setAttribute('aria-label',`${n} ดาว`);return s;};
 const left=ms=>{const h=Math.max(0,Math.floor(ms/36e5)),d=h/24|0;return d?`${d} วัน ${h%24} ชม.`:h?`${h} ชม.`:'น้อยกว่า 1 ชม.';};
 const saveOpt=()=>store('gacha-ui',O);
 /* เสียงสังเคราะห์ต่อเข้าช่องเสียงประกอบเดิม จึงใช้ปุ่มปิดเสียงและระดับเสียงเดียวกัน */
 function tone(f0,f1,sec,v,type='sine',wait=0){if(!ac||SET.muted)return;const t=ac.currentTime+wait,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+sec);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.06,sec*.3));g.gain.exponentialRampToValueAtTime(.0001,t+sec);o.connect(g).connect(sfxOut);o.start(t);o.stop(t+sec+.02);}
 const chord=(L,sec,v)=>L.forEach((f,i)=>tone(f,f,sec,v,'triangle',i*.07));
 const SOUND={hum:()=>tone(48,72,1.5,.16,'sawtooth'),power:()=>{sfx('switch');tone(180,420,.35,.06);},tick:()=>sfx('metal'),lock:()=>{sfx('rack');sfx('mag_out');},
  card:()=>sfx('place'),result:()=>sfx('confirm')};
 for(let t=1;t<6;t++){SOUND['rise'+t]=()=>tone(120+t*40,320+t*110,.55,.05+t*.01,'sawtooth');SOUND['burst'+t]=()=>{sfx(t>3?'explosion':'reserve');chord([[392],[392,494],[392,494,587],[392,494,587,784],[392,523,659,784,1047]][t-1],.7+t*.22,.07);};}
 return{O,cur,CUR,fmt,price,cut,stars,left,saveOpt,sound:k=>SOUND[k]&&SOUND[k]()};
})();

/* ---------- การ์ดรางวัล ใช้กรอบ สี และลายของ TIERS เดิม ---------- */
function SoldierRewardCard(r,big=false){
 const u=r.unit,T=tierOf(u.tier),cv=el('canvas','px'),S=CELL*HD;cv.width=cv.height=S;const paintAt=f=>{const g=cv.getContext('2d');g.clearRect(0,0,S,S);g.drawImage(spriteHD(u.id,1,'idle',f),0,0);};paintAt(0);
 const e=tierStyle(el('div','gcard t'+u.tier+(big?' big':''),
  el('span','tb',`TIER ${u.tier}`),el('span','art',T.laurel&&laurel(),cv,r.featured&&el('small','feat','เด่น')),GachaUI.stars(u.tier),
  el('strong','',u.name),el('span','gk',icon(roleIcon(u)),u.kind),el('span','gk dim',`เผ่า ${u.team} · ${ROLE[u.role]}`),el('span','rar',T.n),
  r.dup?el('span','gdup','ได้เพิ่มอีกใบ'):el('span','gdup new','ทหารใหม่')),u.tier);
 if(!r.dup)e.append(el('b','gnew','NEW'));
 e.setAttribute('role','img');e.setAttribute('aria-label',`${u.name} ${u.kind} ${T.n} ${u.tier} ดาว เผ่า ${u.team} ${ROLE[u.role]} ${r.dup?'ซ้ำ ได้เพิ่มอีกใบ':'ทหารใหม่'}`);
 e.paintAt=paintAt;return e;
}

/* ---------- แผงเลือกตู้ ---------- */
class BannerSelector{
 constructor(onPick){
  this.id=GachaConfig.banners[0].id;this.box=el('div','gbanners');this.box.setAttribute('role','group');this.box.setAttribute('aria-label','เลือกตู้');
  this.items=GachaConfig.banners.map(b=>{const cv=el('canvas','px'),time=el('span'),dot=el('b','gdot','!'),e=el('button','gbanner',el('span','gin',cv,el('span','gname',...b.name.flatMap((n,i)=>i?[el('br'),n]:[n])),el('small','',icon('clock'),time)),dot);
   e.style.setProperty('--tone',b.tone);e.onclick=()=>{if(this.id===b.id)return;this.id=b.id;sfx('select');onPick();};this.box.append(e);return{b,e,cv,time,dot,cyc:null};});
 }
 get banner(){return GachaCore.banner(this.id);}
 draw(s,now){for(const i of this.items){const on=i.b.id===this.id,n=GachaCore.cycleOf(i.b,now);i.e.classList.toggle('on',on);i.e.setAttribute('aria-pressed',on);i.time.textContent='เหลือเวลา: '+GachaUI.left(GachaCore.endsAt(i.b,now)-now);i.dot.hidden=s.cycle[i.b.id]===n;i.dot.title='รอบใหม่ ยังไม่ได้สุ่ม';
  if(i.cyc!==n){i.cyc=n;const F=GachaCore.featured(i.b,now),g=i.cv.getContext('2d');i.cv.width=132;i.cv.height=58;const q=g.createLinearGradient(0,0,132,58);q.addColorStop(0,i.b.tone);q.addColorStop(.75,'#141a24');g.globalAlpha=.42;g.fillStyle=q;g.fillRect(0,0,132,58);g.globalAlpha=1;
   [[2,34,2],[0,-10,0]].forEach(([k,x,y])=>{const u=F[Math.min(k,F.length-1)];g.filter=k?'brightness(.62)':'none';g.drawImage(spriteHD(u.id,1),x,y);});}}}
}

/* ---------- เปิดการ์ดทีละใบ (KEYFRAME 3 เงา และ 4 เผยหน้า) ---------- */
class RewardReveal{
 constructor(){this.box=el('div','greveal');this.t=0;}
 shade(r){this.card=SoldierRewardCard(r,true);this.card.classList.add('sil');this.box.replaceChildren(this.card);}
 show(r){if(!this.card||this.r!==r&&!this.card.classList.contains('sil'))this.shade(r);this.r=r;const c=this.card;void c.offsetWidth;c.classList.remove('sil');c.classList.add('open');}
 step(dt){if(!this.card)return;this.t+=dt;const f=reduce||GachaUI.O.calm?0:(this.t*3|0)%4;if(f!==this.f){this.f=f;this.card.paintAt(f);}}
 clear(){this.box.replaceChildren();this.card=this.r=null;}
}

/* ---------- สรุปผล (KEYFRAME 5) ---------- */
class SummonResultPanel{
 constructor({onDone,onAgain}){
  this.cards=el('div','gcards scroll');this.sum=el('p','gsum');this.sum.setAttribute('role','status');this.again=GachaUI.cut('steel',onAgain,el('span','','สุ่มอีกครั้ง'));this.ok=GachaUI.cut('gold',onDone,el('span','','ยืนยัน'));
  this.box=el('div','gresult',el('h2','','ผลการสุ่ม'),this.cards,this.sum,el('div','grow2',this.again,this.ok));this.box.hidden=true;
 }
 show(list){
  const best=Math.max(...list.map(r=>r.tier)),L=list.slice().sort((a,b)=>b.tier-a.tier||a.dup-b.dup),news=list.filter(r=>!r.dup).length;
  this.cards.className='gcards scroll'+(list.length===1?' one':'');
  this.cards.replaceChildren(...L.map((r,i)=>{const c=SoldierRewardCard(r,list.length===1);c.style.setProperty('--n',i);if(i===0&&(best>=3||list.length===1))c.classList.add('best');return c;}));
  this.sum.replaceChildren(`ได้ทหาร ${list.length} ใบ · ใหม่ ${news}`,news<list.length?` · ซ้ำ ${list.length-news}`:'');
  this.box.hidden=false;this.cards.scrollTop=0;this.ok.focus({preventScroll:true});
 }
 hide(){this.box.hidden=true;this.cards.replaceChildren();}
}

/* ---------- ประวัติการสุ่ม ---------- */
function SummonHistory(s){
 if(!s.hist.length)return[el('p','dim','ยังไม่เคยสุ่ม ผลทุกครั้งจะบันทึกไว้ที่นี่')];
 const tb=el('table','ghist'),h=tb.insertRow();for(const n of['ทหาร','ระดับ','ตู้','เมื่อ'])h.append(el('th','',n));
 for(const x of s.hist){const u=GachaCore.unit(x.n),b=GachaCore.banner(x.b),r=tb.insertRow(),c=v=>{const d=r.insertCell();d.append(v);return d;};tierStyle(r,u.tier);delete r.dataset.bg;delete r.dataset.fx;
  c(el('b','',u.name)).append(el('small','',`${u.kind}${x.dup?' · ซ้ำ':' · ใหม่'}`));c(GachaUI.stars(u.tier));c(b?b.name[0]:'-');c(new Date(x.at).toLocaleString(I18n.locale,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})).className='dim';}
 return[el('p','dim',`สุ่มทั้งหมด ${GachaUI.fmt(s.pulls)} ครั้ง แสดง ${s.hist.length} ครั้งล่าสุด`),tb];
}

/* ---------- ควบคุมการสุ่ม: ตรวจยอด ขอผล แล้วสั่งลำดับภาพ ---------- */
class SummonController{
 constructor(ui){this.ui=ui;this.id=0;this.busy=false;this.timer=0;}
 async ask(count){
  if(this.busy)return;const s=GachaService.state(),q=GachaCore.quote(s,count);
  if(!q.short)return this.start(count,false);
  if(q.gem<=s.gem)return this.ui.confirm('ตั๋วไม่พอ',[el('p','',`ใช้ตั๋ว ${q.ticket} ใบ และใช้เพชรแทนตั๋วที่ขาด ${q.short} ใบ`),GachaUI.price({ticket:q.ticket,gem:q.gem})],'ใช้เพชรและสุ่ม',()=>this.start(count,true));
  sfx('error');this.ui.confirm('ตั๋วและเพชรไม่พอ',[el('p','',`การสุ่ม ${count} ครั้งใช้ตั๋ว ${q.need} ใบ หรือเพชรใบละ ${GachaConfig.gemPerTicket}`),el('p','dim','ได้เพชรจากการเล่นกับคนและภารกิจ และรับตั๋วฟรีได้ทุกวันในหน้าแพ็คเกจ')],'ไปหน้าภารกิจ',()=>this.ui.go('mission'));
 }
 async start(count,gems){
  if(this.busy)return;this.busy=true;const my=++this.id;let r;
  try{r=await GachaService.request('summon',{banner:this.ui.banners.id,count,gems});}catch(e){this.busy=false;toastG(e.message);return this.ui.refresh();}
  if(my!==this.id)return;this.count=count;this.list=r.results;this.i=-1;this.ui.mode('play');this.ui.result.hide();
  const calm=reduce||GachaUI.O.calm;GachaStage.calm=calm;if(calm)return this.finish();
  const live=f=>()=>{if(my===this.id&&this.busy)f();};
  GachaStage.summon({tier:Math.max(...this.list.map(x=>x.tier)),speed:GachaUI.O.fast?2.4:1,sound:GachaUI.sound,
   onShade:live(()=>{if(!GachaUI.O.fast||count===1)this.ui.reveal.shade(this.list[0]);}),onReveal:live(()=>GachaUI.O.fast?this.finish():this.next())});
 }
 /* แตะหนึ่งครั้ง: ระหว่างเปิดกล่องข้ามไปหน้าการ์ด ระหว่างการ์ดไปใบถัดไป */
 tap(){if(!this.busy||this.done)return;if(this.i<0){GachaStage.stop();return;}this.next();}
 next(){
  clearTimeout(this.timer);if(++this.i>=this.list.length)return this.finish();
  const r=this.list[this.i],n=this.list.length;this.ui.reveal.show(r);GachaStage.tint(r.tier,true);if(this.i||n===1)GachaUI.sound('card');if(this.i&&r.tier>3)GachaUI.sound('burst'+r.tier);
  this.ui.count.textContent=n>1?`${this.i+1} / ${n}`:'';this.timer=setTimeout(()=>this.next(),n===1?1300:[0,850,900,1100,1700,2300][r.tier]);
 }
 finish(){
  if(this.done||!this.busy)return;clearTimeout(this.timer);this.done=true;this.id++;GachaStage.stop();this.ui.reveal.clear();this.ui.count.textContent='';this.ui.mode('result');GachaStage.tint(Math.max(...this.list.map(x=>x.tier)),false);GachaStage.calmDown();if(GachaStage.calm)GachaStage.stop();GachaUI.sound('result');this.ui.result.show(this.list);this.ui.refresh();
 }
 close(){this.id++;clearTimeout(this.timer);this.busy=this.done=false;this.ui.result.hide();this.ui.reveal.clear();this.ui.mode('idle');GachaStage.home();if(reduce||GachaUI.O.calm)GachaStage.stop();this.ui.refresh();}
 again(){const n=this.count;const s=GachaService.state(),q=GachaCore.quote(s,n);if(q.short){this.close();return this.ask(n);}this.busy=this.done=false;this.start(n,false);}
}
let toastGT=0;function toastG(t){const e=GachaScreen.note;e.textContent=t;e.hidden=false;clearTimeout(toastGT);toastGT=setTimeout(()=>e.hidden=true,2200);sfx('error');}

/* ---------- หน้าจอหลัก ---------- */
const GachaScreen=(()=>{
 const{cur,fmt,price,cut,O}=GachaUI,root=$('gacha'),C=GachaConfig,TABS=[['summon','กาชา','box'],['pack','แพ็คเกจ','coin'],['swap','แลกเปลี่ยน','swap'],['hire','จ้างทหาร','guard'],['mission','ภารกิจ','task']];
 const ui={};let tab='summon',entry='summon',fresh_=new Set(),tick_=9,swapTier=5,hireTier=5,dlgBack=null;
 ui.banners=new BannerSelector(()=>{stageCast();refresh();});ui.reveal=new RewardReveal();ui.ctl=new SummonController(ui);ui.result=new SummonResultPanel({onDone:()=>{sfx('click');ui.ctl.close();},onAgain:()=>ui.ctl.again()});
 /* แถบบน */
 const nums={},wallet=['cash','gem','ticket','token'].map(k=>{nums[k]=el('b','num');const b=el('button','gwal '+k,cur(k),nums[k],k!=='token'&&el('i','gplus','+'));b.setAttribute('aria-label',GachaUI.CUR[k][0]);b.title=GachaUI.CUR[k][0];b.onclick=()=>go(k==='token'?'swap':k==='gem'?'mission':'pack');return b;});
 const tabs=TABS.map(([k,n,ic])=>{const b=cut('gtab',()=>go(k),icon(ic,'big'),el('span','',n));const w=el('div','gtabw',b,el('b','gdot','!'));w.lastChild.hidden=true;w.k=k;w.b=b;return w;});
 const homeBtn=cut('ghome',()=>leave(),icon('home'));homeBtn.setAttribute('aria-label','กลับเมนูหลัก');
 const logo=el('img');logo.src='assets/logo/logo.png';logo.alt='';
 const nav_=el('nav','gnav',...tabs);nav_.setAttribute('aria-label','เมนูกาชา');
 const top_=el('header','gtop',el('div','gbrand',logo,el('div','glogo','STEEL',el('br'),'ONSLAUGHT')),nav_,el('div','gwallet',...wallet),homeBtn);
 /* พาดหัวและทหารเด่น */
 const pity=el('span','gpity'),feat=el('div','gfeat'),bname=el('span','gbn');
 const head=el('div','ghead2',bname,el('h2','',el('span','','การันตี ได้รับ ',icon('star'),el('em','',String(C.pity.tier))),el('span','','ภายใน ',el('em','big',String(C.pity.at)),' ครั้ง!')),pity,feat);
 /* ปุ่มสุ่ม */
 const sound=cut('mini sq',()=>{SET.muted=!SET.muted;save();soundIcon();if(!SET.muted)sfx('switch');},icon('sound')),soundIcon=()=>{setIcon(sound.firstChild,SET.muted?'mute':'sound');sound.setAttribute('aria-label',SET.muted?'เปิดเสียง':'ปิดเสียง');sound.setAttribute('aria-pressed',SET.muted);};
 const optB=cut('mini sq',()=>options(),icon('gear'));optB.setAttribute('aria-label','ตั้งค่าภาพเคลื่อนไหว');
 const pull=(n,cls)=>{const p=el('span','gcost'),b=cut('pull '+cls,()=>ui.ctl.ask(n),el('span','',I18n.lang==='en'?'Pull ':'สุ่ม ',el('em','',String(n)),I18n.lang==='en'?'×':' ครั้ง'),p),off=Math.round((1-C.cost[n]/n)*100),w=el('div','gpullw',b,off>0&&el('b','goff',`ลด ${off}%`));w.n=n;w.p=p;return w;};
 const pulls=[pull(1,'steel'),pull(10,'gold')];
 const act=el('div','gact',el('div','gsub',sound,optB,cut('mini',()=>dialog('ประวัติการสุ่ม',SummonHistory(GachaService.state())),icon('list'),el('span','','ประวัติ')),cut('mini',()=>details(),icon('search'),el('span','','ดูรายละเอียด'))),el('div','gpulls',...pulls));
 const page=el('section','gpage scroll');
 /* ชั้นเปิดการ์ด */
 ui.count=el('span','gcount num');const skip=cut('mini gskip',e=>{e.stopPropagation();ui.ctl.finish();},icon('fast'),el('span','','ข้าม')),hint=el('p','ghint','แตะเพื่อไปต่อ');
 const layerE=el('div','gplay',ui.reveal.box,ui.count,hint,skip);layerE.onclick=()=>ui.ctl.tap();
 const dlg=el('div','gdlg');dlg.hidden=true;dlg.onclick=e=>{if(e.target===dlg)closeDlg();};
 const note=el('div','gnote');note.setAttribute('role','status');note.hidden=true;
 root.append(top_,ui.banners.box,head,act,page,layerE,ui.result.box,dlg,note);

 /* ---------- หน้าต่างย่อย ---------- */
 function dialog(title,kids,foot){
  dlgBack=document.activeElement;const x=el('button','x',icon('x'));x.setAttribute('aria-label','ปิด');x.onclick=closeDlg;
  const p=el('div','panel gbox',el('div','phead',icon('box'),el('span','',title),x),el('div','scroll',...kids),foot&&el('div','row end',...foot));p.setAttribute('role','dialog');p.setAttribute('aria-modal','true');p.setAttribute('aria-label',title);
  dlg.replaceChildren(p);dlg.hidden=false;(p.querySelector('.btn.gold')||x).focus({preventScroll:true});
 }
 function closeDlg(){dlg.hidden=true;dlg.replaceChildren();if(dlgBack&&dlgBack.isConnected)dlgBack.focus({preventScroll:true});sfx('back');}
 ui.confirm=(title,kids,yes,fn)=>{const no=el('button','btn','ยกเลิก'),ok=el('button','btn gold',yes);no.onclick=closeDlg;ok.onclick=()=>{closeDlg();fn();};dialog(title,kids,[no,ok]);};
 function options(){
  const row=(k,n,d)=>{const i=el('input');i.type='checkbox';i.checked=O[k];i.onchange=()=>{O[k]=i.checked;GachaUI.saveOpt();calmClass();sfx('switch');};return el('label','tog gtog',i,el('span','',n,el('small','',d)));};
  const s=el('input');s.type='checkbox';s.checked=!SET.muted;s.onchange=()=>{SET.muted=!s.checked;save();soundIcon();sfx('switch');};
  dialog('ตั้งค่าภาพเคลื่อนไหว',[row('fast','เปิดเร็ว','ย่อช่วงเปิดกล่องและไปหน้าสรุปทันที'),row('calm','ลดการเคลื่อนไหว','ไม่มีกล้องเคลื่อน แสงวาบ และการสั่น แสดงผลทันที'),el('label','tog gtog',s,el('span','','เสียง',el('small','','ใช้ร่วมกับทั้งเกม')))]);
 }
 function details(){
  const b=ui.banners.banner,now=Date.now(),F=GachaCore.featured(b,now),pc=v=>+(v*100).toFixed(2)+'%',tb=el('table','grate'),h=tb.insertRow();for(const n of['ระดับ','โอกาสต่อครั้ง','จำนวนทหาร'])h.append(el('th','',n));
  for(const t of Object.keys(C.rates).map(Number).reverse()){const r=tb.insertRow();tierStyle(r,t);delete r.dataset.bg;delete r.dataset.fx;const a=r.insertCell();a.append(GachaUI.stars(t),el('small','',tierOf(t).n));r.insertCell().textContent=pc(C.rates[t]);r.insertCell().textContent=`${UNITS.filter(u=>u.tier===t).length} คน`;}
  dialog(b.name.join(' '),[el('p','',b.d),tb,el('b','goldt','ทหารเด่นรอบนี้'),chips(F,true),el('ul','grules',
   el('li','',`ได้ ${C.pity.tier} ดาวแน่นอนภายใน ${C.pity.at} ครั้ง เฉลี่ยรวมการันตีแล้ว ${pc(GachaCore.effective())} ต่อครั้ง ได้แล้วเริ่มนับใหม่`),
   el('li','','จำนวนครั้งนับแยกตู้ และไม่หายเมื่อเปลี่ยนรอบ'),
   el('li','',`สุ่ม ${C.batch.count} ครั้งได้ ${C.batch.min} ดาวขึ้นไปอย่างน้อย 1 ใบ`),
   el('li','',`เมื่อได้ระดับที่มีทหารเด่น มีโอกาส ${pc(C.featuredShare)} ที่จะสุ่มจากกลุ่มทหารเด่น ที่เหลือสุ่มจากทหารทุกคนในระดับนั้นเท่ากัน`),
   el('li','','ได้คนซ้ำจะได้เพิ่มอีกใบ ขายใบซ้ำได้ที่หน้าแลกเปลี่ยน ได้เหรียญแลก: '+Object.entries(C.duplicate).map(([t,v])=>`${t} ดาว ${v}`).join(', ')),
   el('li','','ทหาร 2 ดาวขึ้นไป มีกี่ใบใส่ในกองทัพได้กี่คน ทหาร 1 ดาวไม่จำกัด'),
   el('li','',(Account.name?'เซิร์ฟเวอร์สุ่มผลและเก็บยอดในบัญชีของคุณ':'ยอดและผลสุ่มเก็บในเครื่องนี้เท่านั้น ล้างข้อมูลเบราว์เซอร์แล้วจะหาย')))]);
 }
 const chips=(F,all)=>el('div','gchips',...F.slice(0,all?99:4).map(u=>{const c=tierStyle(el('span','gchip',portrait(u.id),el('span','',u.name,el('small','',all?`${u.kind} · ${u.team}`:u.kind)),all&&GachaUI.stars(u.tier)),u.tier);delete c.dataset.bg;delete c.dataset.fx;return c;}));

 /* ---------- แพ็คเกจ แลกเปลี่ยน ภารกิจ ---------- */
 let sending=false;
 async function run(action,data,msg){if(sending)return;sending=true;try{const r=await GachaService.request(action,data);sfx('confirm');refresh();note.textContent=msg(r);note.hidden=false;clearTimeout(toastGT);toastGT=setTimeout(()=>note.hidden=true,2200);}catch(e){toastG(e.message);refresh();}finally{sending=false;}}
 const item=(cls,off,...kids)=>el('div','gitem '+cls+(off?' off':''),...kids);
 const PAGES={
  pack(s){return[el('h2','','แพ็คเกจ'),el('p','dim','ซื้อด้วยเพชรหรือเงินที่ได้จากการเล่น'),el('div','ggrid',...C.packs.map(p=>{const got=p.daily&&s.daily.got['pack:'+p.id],one=p.cash?C.packs.find(x=>x.cash&&x.ticket===1).cash:C.gemPerTicket,off=p.daily?0:Math.round((1-(p.cash||p.gem)/(p.ticket*one))*100),short=(p.gem||0)>s.gem||(p.cash||0)>s.cash;const b=el('button','btn'+(got||short?'':' gold'),got?'รับแล้ววันนี้':p.daily?'รับฟรี':price(p.cash?{cash:p.cash}:{gem:p.gem}));b.disabled=!!got||short;b.onclick=()=>run('buy',{id:p.id},()=>`ได้รับตั๋วสุ่ม ${p.ticket} ใบ`);
   return item('',got,off>0&&el('b','goff',`ลด ${off}%`),cur('ticket'),el('b','num gbig','×'+p.ticket),el('strong','',p.n),el('small','dim',p.d),b);}))];},
  swap(s){const L=UNITS.filter(u=>u.tier===swapTier).sort((a,b)=>!!GachaCore.spare(s,b)-!!GachaCore.spare(s,a)||!!s.owned[a.name]-!!s.owned[b.name]||a.id-b.id),X=C.exchange,t=el('button','btn'+(s.token>=X.ticket?' gold':''),price({token:X.ticket}));t.disabled=s.token<X.ticket;t.onclick=()=>run('exchange',{item:'ticket'},()=>'ได้รับตั๋วสุ่ม 1 ใบ');
   return[el('h2','','แลกเปลี่ยน'),el('p','dim','ขายการ์ดใบซ้ำเป็นเหรียญแลก ใช้แลกตั๋วหรือทหารที่ยังไม่มี ใบสุดท้ายขายไม่ได้'),el('div','grow3',cur('ticket'),el('span','','ตั๋วสุ่ม 1 ใบ'),t),
    el('div','tabs',...[5,4,3,2,1].map(n=>{const b=el('button','btn'+(n===swapTier?' on':''),GachaUI.stars(n));b.setAttribute('aria-pressed',n===swapTier);b.onclick=()=>{swapTier=n;sfx('click');drawPage();};return b;})),
    el('div','ggrid units',...L.map(u=>{const own=s.owned[u.name],c=X.unit[u.tier],v=C.duplicate[u.tier],spare=GachaCore.spare(s,u),b=el('button','btn sm'+(spare||!own&&s.token>=c?' gold':''),...(spare?[el('span','','ขาย 1'),price({token:v})]:[own?`มีแล้ว ×${own}`:price({token:c})]));b.disabled=spare?false:!!own||s.token<c;b.setAttribute('aria-label',spare?`ขาย ${u.name} 1 ใบ ได้ ${v} เหรียญ`:own?`${u.name} มีแล้ว`:`แลก ${u.name} ใช้ ${c} เหรียญ`);b.onclick=()=>spare?run('sell',{name:u.name},()=>`ขาย ${u.name} 1 ใบ ได้เหรียญแลก ${v}`):run('exchange',{item:u.name},()=>`ได้รับ ${u.name}`);
     return tierStyle(item('unit',own&&!spare,el('span','art',portrait(u.id,true)),el('strong','',u.name),el('small','dim',`${u.kind} · ${u.team}${own?` · ×${own}`:''}`),b),u.tier);}))];},
  hire(s){const price_=C.hire[hireTier],L=UNITS.filter(u=>u.tier===hireTier).sort((a,b)=>!!s.owned[a.name]-!!s.owned[b.name]||a.id-b.id);
   return[el('h2','','จ้างทหาร'),el('p','dim','ใช้เพชรจ้างคนที่ต้องการได้เลย ไม่มีการสุ่ม'),
    el('div','tabs',...[5,4,3,2,1].map(n=>{const b=el('button','btn'+(n===hireTier?' on':''),GachaUI.stars(n));b.setAttribute('aria-pressed',n===hireTier);b.onclick=()=>{hireTier=n;sfx('click');drawPage();};return b;})),
    el('div','ggrid units',...L.map(u=>{const own=s.owned[u.name],b=el('button','btn sm'+(!own&&s.gem>=price_?' gold':''),own?`มีแล้ว ×${own}`:price({gem:price_}));b.disabled=!!own||s.gem<price_;b.setAttribute('aria-label',own?`${u.name} มีแล้ว`:`จ้าง ${u.name} ใช้ ${price_} เพชร`);
     b.onclick=()=>ui.confirm('จ้างทหาร',[el('p','',`จ้าง ${u.name} ${u.kind}`),price({gem:price_})],'จ้าง',()=>run('hire',{name:u.name},()=>`${u.name} เข้าคลังทหารแล้ว`));
     return tierStyle(item('unit',own,el('span','art',portrait(u.id,true)),el('strong','',u.name),el('small','dim',`${u.kind} · ${u.team}`),b),u.tier);}))];},
  mission(s){const row=m=>{const p=GachaCore.progress(s,m),got=GachaCore.claimed(s,m),ok=!got&&p>=m.goal,b=el('button','btn sm'+(ok?' gold':''),got?'รับแล้ว':ok?'รับรางวัล':'ยังไม่ครบ');b.disabled=!ok;b.onclick=()=>run('claim',{id:m.id},()=>'รับรางวัลแล้ว');const f=el('i');f.style.width=p/m.goal*100+'%';return el('div','gmis'+(got?' off':''),el('div','',el('b','',m.n),el('div','seg gold',f)),el('span','num',`${p}/${m.goal}`),price(m),b);};
   return[el('h2','','ภารกิจ'),el('p','dim',`แมตช์จัดอันดับและจับคู่กับคน ชนะได้ ${C.battle.win.gem} เพชร กับเงิน ${C.battle.win.cash} แพ้ได้ ${C.battle.lose.gem} เพชร กับเงิน ${C.battle.lose.cash}`),el('b','goldt','ประจำวัน'),...C.missions.filter(m=>m.daily).map(row),el('b','goldt','สะสม'),...C.missions.filter(m=>!m.daily).map(row)];}
 };
 function drawPage(){const y=page.scrollTop;page.replaceChildren(el('div','gin2',...PAGES[tab](GachaService.state())));page.scrollTop=y;}
 function go(k){if(ui.ctl.busy)return;if(k!==tab){tab=k;sfx('click');page.scrollTop=0;}refresh();}
 ui.go=go;ui.mode=m=>{root.dataset.mode=m;page.hidden=m!=='idle'||tab==='summon';};

 /* ---------- อัปเดตหน้าจอ ---------- */
 function stageCast(){GachaStage.setCast(castOf(ui.banners.banner));}
 /* ตัวเอกคือระดับสูงสุด แล้วเลือกคนละบทบาทให้ภาพหลากหลาย */
 function castOf(b){const F=GachaCore.featured(b,Date.now()),out=[F[0]];for(const u of F)if(out.length<4&&!out.some(o=>o.kind===u.kind))out.push(u);for(const u of F)if(out.length<4&&!out.includes(u))out.push(u);return out;}
 function dots(s){const f={pack:GachaCore.packFree(s),mission:C.missions.some(m=>GachaCore.claimable(s,m))};for(const w of tabs)w.lastChild.hidden=!f[w.k];return f;}
 function refresh(){
  const s=GachaService.state(),now=Date.now(),b=ui.banners.banner;root.dataset.tab=tab;for(const w of tabs){w.b.classList.toggle('on',w.k===tab);w.b.setAttribute('aria-current',w.k===tab?'page':'false');}
  for(const k in nums)nums[k].textContent=fmt(s[k]);dots(s);ui.banners.draw(s,now);bname.textContent=b.name.join(' ');const n=C.pity.at-(s.pity[b.id]||0);pity.replaceChildren('อีกไม่เกิน ',el('b','num',String(n)),` ครั้งได้ ${C.pity.tier} ดาวแน่นอน`);
  feat.replaceChildren(el('small','','ทหารเด่นรอบนี้'),chips(castOf(b),false));
  for(const w of pulls){const q=GachaCore.quote(s,w.n);w.p.replaceChildren(cur('ticket'),...off(w.n),el('b','num','x'+q.need));w.firstChild.classList.toggle('short',q.short>0);w.firstChild.setAttribute('aria-label',`สุ่ม ${w.n} ครั้ง ใช้ตั๋ว ${q.need} ใบ`);}
  page.hidden=tab==='summon'||root.dataset.mode!=='idle';if(!page.hidden)drawPage();
 }
 const off=n=>C.cost[n]<n?[el('s','num','x'+n)]:[];
 ui.refresh=refresh;
 function calmClass(){root.classList.toggle('calm',O.calm);GachaStage.calm=O.calm;}
 function open(to='summon'){tab=entry=typeof to==='string'?to:'summon';ui.mode('idle');soundIcon();calmClass();stageCast();refresh();open_('gacha');GachaStage.layout();}
 function leave(){if(ui.ctl.busy)ui.ctl.close();GachaStage.stop();back();badge();}
 /* จุดแจ้งบนเมนูหลัก: มีของฟรีหรือภารกิจรอรับ */
 const mark=el('b','gdot','!');mark.title='มีของรอรับ';$('mgacha').append(mark);const mark3=mark.cloneNode(true);mark3.title='มีรางวัลรอรับ';$('mmissions').append(mark3);const mark2=el('b','gdot','!');mark2.title='มีทหารใหม่';$('mfaction').append(mark2);
 function badge(){const s=GachaService.state();const f=dots(s);mark.hidden=!f.pack;mark3.hidden=!f.mission;mark2.hidden=!Object.keys(s.unseen).length;}
 $('mgacha').onclick=()=>open();$('mmissions').onclick=()=>open('mission');$('mfaction').onclick=()=>{fresh_=new Set(Object.keys(GachaService.state().unseen));drawFaction(false);open_('faction');if(fresh_.size)GachaService.request('seen').catch(()=>{});badge();};
 badge();
 let owned_=null;
 return{note,open,badge,active:()=>nav[nav.length-1]==='gacha',
  /* เจอคู่ระหว่างเปิดหน้านี้: ปิดภาพที่ค้างก่อนไปจัดทัพ */
  quit(){if(nav[nav.length-1]!=='gacha')return;if(!dlg.hidden)closeDlg();if(ui.ctl.busy)ui.ctl.close();GachaStage.stop();},
  frame(dt){GachaStage.render(dt);ui.reveal.step(dt);if((tick_+=dt)>20){tick_=0;if(!ui.ctl.busy)refresh();}},
  escape(){if(nav[nav.length-1]!=='gacha')return false;if(!dlg.hidden)closeDlg();else if(ui.ctl.done)ui.ctl.close();else if(ui.ctl.busy)ui.ctl.finish();else if(tab!==entry)go(entry);else leave();return true;},
  /* คลังในหน้าการ์ดทหาร อ่านครั้งเดียวต่อการวาดหนึ่งรอบ */
  ownedTag(t){if(!owned_){owned_=GachaService.state().owned;queueMicrotask(()=>owned_=null);}const n=owned_[t.name];return n?el('b','gown'+(fresh_.has(t.name)?' new':''),fresh_.has(t.name)?'ใหม่':`มีแล้ว ×${n}`):null;},
  owned:()=>GachaService.state().owned,
  ui};
})();
addEventListener('keydown',e=>{if(!GachaScreen.active()||e.repeat||e.key!==' '&&e.key!=='Enter')return;const c=GachaScreen.ui.ctl;if(c.busy&&!c.done&&!(e.target.closest&&e.target.closest('.gskip'))){e.preventDefault();c.tap();}});
