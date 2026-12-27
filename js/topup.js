'use strict';
/* หน้าเติมเพชร 9 ช่วง: KF01 หน้าร้าน → KF02 เลือกแพ็ก → KF03 ยืนยัน → KF04 รอชำระเงิน → KF05 สำเร็จ → KF06 เปิดรางวัล → KF07 ยอดใหม่ → KF08 ประวัติ → KF09 กลับหน้าร้าน
   ราคามาจาก TopupConfig ยอดและสถานะมาจากเซิร์ฟเวอร์ (worker/topup.js) เท่านั้น หน้านี้ไม่เคยแก้ยอดเอง */

/* ---------- คำสั่งซื้อ: ทุกคำขอไปเซิร์ฟเวอร์ และจำรายการที่ค้างไว้ในเครื่อง ---------- */
const TransactionService={
 status:()=>Account.topup(''),history:page=>Account.topup('/history?page='+page),
 buyer:birth=>Account.topup('/buyer',{birth}),guardian:key=>Account.topup('/guardian',{key}),limit:(cap,guard)=>Account.topup('/limit',{cap,guard}),
 /* nonce ผูกกับการกดยืนยันหนึ่งครั้ง เน็ตหลุดแล้วส่งซ้ำจึงได้คำสั่งซื้อเดิม */
 async create(p,nonce,guard){const d=await Account.topup('/create',{pack:p.id,amount:p.amount,total:TopupCore.total(p),nonce,guard});store('topup',{id:d.order.id,who:Account.name});return d;},
 check:id=>Account.topup('/check',{id}),cancel:id=>Account.topup('/cancel',{id}),sandbox:(id,act)=>Account.topup('/sandbox',{id,act}),
 pending(){const p=load('topup');return p&&p.who===Account.name&&/^TX-[A-Z2-9]{16}$/.test(p.id)?p.id:null;},forget:()=>store('topup',null)
};
/* ---------- ยอดเพชร อ่านจากบัญชีเดียวกับทั้งเกม ---------- */
const CurrencyService={
 get(){const s=Account.state();return{gem:s.gem,paid:s.gemPaid,free:GachaCore.gemFree(s),cash:s.cash};},
 hire:name=>Account.request('hire',{name})
};

/* ---------- ภาพเพชร: รูปทรงเจียระไน 3 มิติวาดเป็นหน้าเรียบ ---------- */
const DiamondArt=(()=>{
 const N=8,ring=(r,y,o=0)=>Array.from({length:N},(_,i)=>{const a=(i+o)/N*Math.PI*2;return[Math.cos(a)*r,y,Math.sin(a)*r];}),T=ring(.56,.5),M=ring(.84,.3,.5),G=ring(1,.08),tip=[0,-1,0],F=[T];
 for(let i=0;i<N;i++){const j=(i+1)%N;F.push([T[i],M[i],T[j]],[T[i],G[i],M[i]],[M[i],G[i],G[j]],[M[i],G[j],T[j]],[G[i],tip,G[j]]);}
 const RAMP_=[[14,42,128],[22,74,196],[38,118,240],[86,170,255],[168,218,255],[240,250,255]],mix=t=>{t=Math.max(0,Math.min(.999,t))*(RAMP_.length-1);const i=t|0,k=t-i;return RAMP_[i].map((v,n)=>v+(RAMP_[i+1][n]-v)*k|0);};
 /* yaw หมุนรอบแกนตั้ง tilt เงยเข้าหากล้อง roll เอียงบนจอ */
 function draw(g,x,y,r,yaw=0,tilt=.32,roll=0){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
  const turn=([a,b,c])=>{const X=a*cy+c*sy,Z=c*cy-a*sy,Y=b*ct-Z*st,W=b*st+Z*ct;return[X*cr-Y*sr,X*sr+Y*cr,W];};
  g.lineJoin='round';F.forEach((f,n)=>{
   const P=f.map(turn),[a,b,c]=P,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let k=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...k)||1,m=P[0].map((_,i)=>P.reduce((s,p)=>s+p[i],0)/P.length),out=k[0]*m[0]+k[1]*(m[1]+.1*cr)+k[2]*m[2]<0?-1:1;k=k.map(q=>q/l*out);if(k[2]<=0)return;
   const lit=k[0]*-.45+k[1]*.62+k[2]*.42,glint=Math.pow(Math.max(0,Math.sin(n*2.4+yaw*3)),6)*.35,[R,Gn,B]=mix(.16+lit*.62+glint);
   g.beginPath();P.forEach((p,i)=>g[i?'lineTo':'moveTo'](x+p[0]*r,y-p[1]*r));g.closePath();g.fillStyle=`rgb(${R},${Gn},${B})`;g.fill();g.strokeStyle=`rgba(214,240,255,${.25+Math.max(0,lit)*.4})`;g.lineWidth=Math.max(.6,r*.014);g.stroke();
  });
 }
 /* กองเพชรบนการ์ด ยิ่งแพ็กใหญ่ยิ่งเยอะ */
 const SPOT=[[0,-14,34,.2,.3,0],[-38,16,20,1,.5,.35],[38,16,20,2,.5,-.35],[-16,24,17,.4,.7,.2],[18,25,16,1.7,.7,-.2],[-62,27,14,2.4,.6,.6],[62,27,14,.8,.6,-.6],[-26,-8,18,1.3,.4,.5],[27,-8,18,.1,.4,-.5],[0,30,13,2.8,.8,.1],[-82,32,10,.5,.7,.9],[82,32,10,1.9,.7,-.9]];
 function pile(size,cls='tpile'){const c=el('canvas',cls),k=3;c.width=200*k;c.height=112*k;const g=c.getContext('2d');g.scale(k,k);g.translate(100,56);const q=g.createRadialGradient(0,8,4,0,8,92);q.addColorStop(0,'#3f9dff70');q.addColorStop(1,'#3f9dff00');g.fillStyle=q;g.fillRect(-100,-56,200,112);
  for(const s of SPOT.slice(0,size).sort((a,b)=>(a[1]+a[2]*.5)-(b[1]+b[2]*.5)))draw(g,...s);c.setAttribute('aria-hidden','true');return c;}
 return{draw,pile,size:p=>4+Math.max(0,TopupConfig.packs.indexOf(p))*1.6|0};
})();

/* ---------- ฉากเพชร: วงแหวน แสง ประกาย ใช้กับช่วง 4–7  เกมเรียก step ทุกเฟรมแทนการวาดฉาก 3D ---------- */
class DiamondReveal{
 constructor(){this.cv=el('canvas','tfxc');this.g=this.cv.getContext('2d');this.mode='';this.t=0;this.bits=[];}
 set(mode,calm){this.mode=mode;this.calm=calm;this.t=0;this.still=false;this.bits=[];if(mode==='win')for(let i=0;i<90;i++){const a=Math.random()*6.283,v=.15+Math.random()*.95;this.bits.push({a,v,s:1+Math.random()*3,l:.8+Math.random()*1.6,gold:Math.random()<.65});}}
 step(dt){
  if(!this.mode||this.still)return;const c=this.cv,k=Math.min(devicePixelRatio||1,1.5),w=c.clientWidth*k|0,h=c.clientHeight*k|0;if(!w||!h)return;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  if(this.calm){this.t=2.2;this.still=true;}else this.t+=dt;this.paint(w,h);
 }
 paint(w,h){
  const{g,t,mode}=this,win=mode==='win'||mode==='card',m=Math.min(w,h),x=w/2,y=h*(mode==='card'?.46:mode==='done'?.42:.34),pop=win?Math.min(1,t/.45):1,ease=1-Math.pow(1-pop,3);
  g.globalCompositeOperation='source-over';g.globalAlpha=1;const bg=g.createRadialGradient(x,y,0,x,y,Math.max(w,h)*.72);for(const[s,q]of win?[[0,'#7a5518'],[.28,'#33291d'],[.7,'#10141b'],[1,'#080a0e']]:mode==='bad'?[[0,'#3a1f20'],[.45,'#15171c'],[1,'#080a0e']]:[[0,'#14356f'],[.4,'#101c33'],[1,'#080a0e']])bg.addColorStop(s,q);g.fillStyle=bg;g.fillRect(0,0,w,h);
  /* พื้นหลังแผงโลหะ */
  g.globalAlpha=.16;const u=m/9;for(let i=-1;i*u<w;i++)for(let j=0;j*u<h;j++){const n=Math.abs(Math.sin(i*12.9+j*78.2)*43758)%1;if(n<.45)continue;g.fillStyle=n>.72?'#59636f':'#05070a';g.fillRect(i*u+n*u*.4,j*u,u*(.5+n*.4),u*(.35+n*.5));}g.globalAlpha=1;
  g.globalCompositeOperation='lighter';
  if(win){const L=Math.hypot(w,h),n=34;for(let i=0;i<n;i++){const a=i/n*6.283+t*.05,q=.4+.6*Math.abs(Math.sin(i*7.3+t*.8)),z=(.006+.02*Math.abs(Math.sin(i*3.7)))*(mode==='card'?.7:1);const gr=g.createRadialGradient(x,y,m*.06,x,y,L*.62*ease);gr.addColorStop(0,`rgba(255,226,150,${.5*q})`);gr.addColorStop(.5,`rgba(240,160,40,${.2*q})`);gr.addColorStop(1,'rgba(240,150,20,0)');g.fillStyle=gr;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a-z)*L,y+Math.sin(a-z)*L);g.lineTo(x+Math.cos(a+z)*L,y+Math.sin(a+z)*L);g.fill();}}
  const col=win?'255,190,80':mode==='bad'?'230,90,80':'70,160,255',R=m*.25;
  /* วงแหวนนอนใต้เพชร และวงแหวนตั้งระหว่างรอ */
  for(let i=0;i<3;i++){const r=R*(1.05+i*.42)*ease,al=.75-i*.2;g.strokeStyle=`rgba(${col},${al})`;g.lineWidth=m*(.006-i*.0013);g.beginPath();g.ellipse(x,y+R*.75,r*1.25,r*.27,0,t*(i&1?-.9:.7)+i,t*(i&1?-.9:.7)+i+4.6);g.stroke();}
  if(mode==='wait'||mode==='bad')for(let i=0;i<3;i++){const s=t*(i&1?-1.1:.8)+i*2;g.strokeStyle=`rgba(${col},${.55-i*.13})`;g.lineWidth=m*.004;g.beginPath();g.arc(x,y,R*(.95+i*.16),s,s+1.7+i*.5);g.stroke();g.beginPath();g.arc(x,y,R*(.95+i*.16),s+3.1,s+4.2);g.stroke();}
  if(mode!=='done'){const beam=g.createLinearGradient(x-m*.05,0,x+m*.05,0);beam.addColorStop(0,`rgba(${col},0)`);beam.addColorStop(.5,`rgba(${col},.28)`);beam.addColorStop(1,`rgba(${col},0)`);g.fillStyle=beam;g.fillRect(x-m*.05,0,m*.1,h);}
  for(const b of this.bits){const q=t%(b.l*1.8)/b.l;if(q>1)continue;const r=m*(.1+b.v*q*.9),s=b.s*m/700*(1-q*.6);g.globalAlpha=1-q;g.fillStyle=b.gold?'#ffce6a':'#74bcff';g.save();g.translate(x+Math.cos(b.a)*r,y+Math.sin(b.a)*r*.8);g.rotate(b.a);g.fillRect(-s*4,-s,s*8,s*2);g.restore();}
  g.globalAlpha=1;const glow=g.createRadialGradient(x,y,0,x,y,R*1.5);glow.addColorStop(0,win?'rgba(255,236,190,.75)':`rgba(${col},.5)`);glow.addColorStop(1,`rgba(${col},0)`);if(mode!=='done'){g.fillStyle=glow;g.fillRect(x-R*1.5,y-R*1.5,R*3,R*3);}
  g.globalCompositeOperation='source-over';
  if(mode==='wait'||mode==='win')DiamondArt.draw(g,x,y-R*.02+Math.sin(t*1.6)*m*.008,R*(win?.92:.6)*(win?.4+ease*.6+Math.sin(Math.min(1,t/.7)*Math.PI)*.12:1),t*(win?.7:1.1)+.3,.3);
  if(win&&!this.calm&&t<.35){g.globalAlpha=(1-t/.35)*.55;g.fillStyle='#fff3d0';g.fillRect(0,0,w,h);g.globalAlpha=1;}
 }
}

const TopUpShop=(()=>{
 const{cur,fmt,cut,O}=GachaUI,C=TopupConfig,T=TopupCore,root=$('topup'),calm=()=>reduce||O.calm;
 const STATUS={open:['รอชำระเงิน','wait'],paid:['กำลังส่งเพชร','wait'],review:['กำลังตรวจสอบ','wait'],done:['สำเร็จ','good'],failed:['ไม่สำเร็จ','bad'],cancelled:['ยกเลิกแล้ว','bad'],expired:['หมดเวลาชำระ','bad'],refunded:['คืนเงินแล้ว','dim']};
 const PROVIDER={stripe:'Stripe',sandbox:'ระบบจำลอง'};
 /* info = ข้อมูลร้านจากเซิร์ฟเวอร์  null = ยังไม่ได้ถามหรือถามไม่ได้ */
 let tab='home',info=null,why='',pick=C.packs[0],page=0,rows=null,tier=5,run=0,flow='',busy=false,before=null,dlgBack=null,hint=0;
 const btn=(cls,text,fn,ic)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};
 const when=t=>new Date(t).toLocaleString(I18n.locale,{day:'numeric',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'});

 /* ---------- แถบบน ---------- */
 const CurrencyHeader=(()=>{
  const gem=el('b','num'),split=el('small'),cash=el('b','num'),logo=el('img');logo.src='assets/logo/logo.png';logo.alt='';
  const home=cut('ghome',()=>leave(),icon('home'));home.setAttribute('aria-label','กลับเมนูหลัก');
  const g=el('button','twal',cur('gem'),el('span','',gem,split),el('i','','+'));g.onclick=()=>go('packs');g.setAttribute('aria-label','เพชร แตะเพื่อเลือกแพ็ก');
  const e=el('header','ttop',el('div','tbrand',logo,el('div','logo','STEEL',el('em','','ONSLAUGHT'))),el('div','twallet',g,el('div','twal',cur('cash'),el('span','',cash))),home);
  return{e,draw(){const w=CurrencyService.get();gem.textContent=fmt(w.gem);split.textContent=w.paid?`เล่นได้ ${fmt(w.free)} · เติม ${fmt(w.paid)}`:'';cash.textContent=fmt(w.cash);}};
 })();

 /* ---------- เมนูซ้าย ---------- */
 const TABS=[['home','เติมเพชร','gem'],['hire','จ้างทหาร','guard'],['gacha','แพ็คเกจตั๋ว','ticket'],['history','ประวัติการซื้อ','list'],['limits','วงเงินและผู้ปกครอง','lock']];
 const side=el('nav','tside');side.setAttribute('aria-label','เมนูร้าน');const main=el('main','tmain scroll');
 for(const[k,n,ic]of TABS){const b=el('button','tnav',icon(ic,'big'),el('span','',n),icon('play'));b.k=k;b.onclick=()=>k==='gacha'?(sfx('click'),GachaScreen.open('pack')):go(k);side.append(b);}
 {const b=el('button','tnav',icon('chat','big'),el('span','','ติดต่อเรา'),icon('play'));b.onclick=()=>{sfx('click');Support.open(Account.name?'topup':undefined);};side.append(b);}
 const motion=el('input'),motionL=el('label','tog tcalm',motion,'ลดการเคลื่อนไหว');motion.type='checkbox';motion.onchange=()=>{O.calm=motion.checked;GachaUI.saveOpt();calmClass();sfx('switch');};side.append(motionL);
 const calmClass=()=>{motion.checked=O.calm;root.classList.toggle('calm',O.calm);};

 /* ---------- KF01 หน้าร้าน ---------- */
 function hero(){
  const art=el('canvas','px thero'),g=art.getContext('2d');art.width=520;art.height=300;g.imageSmoothingEnabled=false;art.setAttribute('aria-hidden','true');
  const by=n=>UNITS.find(u=>u.name===n).id;for(const[n,d,x,y,s,a,f]of[['Delta',1,8,96,196,'idle',0],['Ridge',7,96,104,188,'idle',1],['Boone',1,196,-16,300,'aim',0],['Nitro',7,268,-10,290,'idle',0]])g.drawImage(spriteHD(by(n),d,a,f),x,y,s,s);
  g.imageSmoothingEnabled=true;for(const p of[[486,150,30,.4,.5,-.3],[210,238,34,1.2,.5,.3],[446,206,44,.2,.35,-.15],[500,232,34,2,.5,-.5],[252,262,26,.6,.6,-.2],[390,262,28,1.5,.6,.2]])DiamondArt.draw(g,...p);
  return[note(),el('div','therobox',art,el('div','therot',el('h2','','เติมเพชร'),el('p','','เลือกทหารที่อยากได้ แล้วจ้างเข้าทีมได้เลย'),cut('gold tgo',()=>go('packs'),el('span','','เลือกแพ็ก'),icon('play'))))];
 }
 /* แถบสถานะของร้าน: โหมดทดสอบ รายการค้าง หรือเหตุผลที่ยังเติมไม่ได้ */
 function note(){
  if(!Account.can)return el('p','tnote','เปิดเกมจากเว็บเพื่อเติมเพชร');
  if(!Account.name)return el('div','tnote',el('span','','เติมเพชรต้องมีบัญชี เพื่อเก็บเพชรและประวัติไว้บนเซิร์ฟเวอร์'),btn('sm gold','เข้าสู่ระบบหรือสมัคร',()=>AccountUI.open()));
  if(why)return el('div','tnote bad',el('span','',why),btn('sm','ลองใหม่',()=>refresh()));if(!info)return el('p','tnote dim','กำลังโหลดข้อมูลร้าน…');
  const a=info.active;if(a){const o=a.status==='open';return el('div','tnote hot',icon('clock'),el('span','',`${a.name} ${T.money(a.amount,a.currency)}: ${STATUS[a.status][0]}`),btn('sm gold',o?'ดูรายการ':'ตรวจอีกครั้ง',()=>verify(a.id,{quick:true})));}
  if(!info.open)return el('p','tnote','ตอนนี้ยังไม่เปิดให้เติมเพชร ดูแพ็กและราคาได้ตามปกติ');
  return info.test?el('p','tnote','โหมดทดสอบ: ไม่มีการตัดเงินจริง'):null;
 }

 /* ---------- KF02 เลือกแพ็ก ---------- */
 /* สกุลที่ผู้เล่นเลือกดูเป็นราคาเทียบ จำไว้ในเครื่อง ไม่ส่งไปเซิร์ฟเวอร์ ยอดที่ตัดจริงไม่เปลี่ยน */
 const near=amount=>T.near(amount,O.money);
 function MoneyPicker(){
  const s=el('select','txt');s.append(...[['',`${C.currency} อย่างเดียว`],...Object.entries(C.rates).map(([k,x])=>[k,`${k} ${x.n}`])].map(([v,n])=>{const o=el('option','',n);o.value=v;o.selected=v===(O.money||'');return o;}));
  s.onchange=()=>{O.money=s.value;GachaUI.saveOpt();sfx('select');draw();main.querySelector('.tmoney select')?.focus({preventScroll:true});};return el('label','tmoney','ราคาเทียบ',s);
 }
 function PackageCard(p){
  const b=el('button','tpack'+(p===pick?' on':''),p.tag&&el('b','ttag',p.tag),DiamondArt.pile(DiamondArt.size(p)),el('span','tname',p.n),el('span','tqty',cur('gem'),el('b','num',fmt(T.total(p)))),el('small','tbonus',p.bonus?`${fmt(p.gem)} + โบนัส ${fmt(p.bonus)}`:`${fmt(p.gem)} ไม่มีโบนัส`),el('span','tprice num',T.money(p.amount),el('small','',near(p.amount))));
  b.setAttribute('aria-pressed',p===pick);b.setAttribute('aria-label',`${p.n} ${fmt(T.total(p))} เพชร ราคา ${T.money(p.amount)} ${near(p.amount)}`);
  b.onclick=()=>{pick=p;sfx('select');draw();main.querySelector('.tpack.on')?.focus({preventScroll:true});};return b;
 }
 /* จ้างทหารระดับสูงสุดได้กี่คนด้วยแพ็กนี้ คิดจากราคาจริง */
 function worth(p){const t=[5,4,3,2,1].find(t=>GachaConfig.hire[t]<=T.total(p));return t?`พอจ้างทหาร ${t} ดาวที่เลือกเองได้ ${Math.floor(T.total(p)/GachaConfig.hire[t])} คน`:'';}
 const line=(n,...v)=>el('div','tline',el('span','',n),el('b',/[ก-๙]/.test(v[0])?'':'num',...v));
 function PackageSelection(){
  const p=pick,ok=info&&info.open&&!info.active,b=cut('gold tbuy',()=>ask(),el('span','',`ซื้อ ${T.money(p.amount)}`));b.disabled=Account.name?!ok:!Account.can;
  return[note(),el('div','tpickh',el('h2','tsec','เลือกแพ็กเพชร'),MoneyPicker()),el('div','tpick',el('div','tgrid',...C.packs.map(PackageCard)),el('aside','tdetail',DiamondArt.pile(DiamondArt.size(p)),el('div','',el('h3','',p.n),el('p','dim',[p.d,worth(p)].filter(Boolean).join(' · '))),
   el('div','tlines',line('เพชรที่ซื้อ',fmt(p.gem)),line('โบนัส','+'+fmt(p.bonus)),line('ได้ทั้งหมด',cur('gem'),fmt(T.total(p)))),b)),
   el('p','hint','เพชรจากการเติมรวมโบนัส ใช้จ้างทหารที่เลือกเองหรือปลดล็อก Battle Pass พรีเมียมได้ ใช้สุ่มกาชาหรือซื้อตั๋วไม่ได้')];
 }

 /* ---------- จ้างทหารด้วยเพชร ไม่มีการสุ่ม ---------- */
 function hirePage(){
  const s=Account.state(),price=GachaConfig.hire[tier],L=UNITS.filter(u=>u.tier===tier).sort((a,b)=>!!s.owned[a.name]-!!s.owned[b.name]||a.id-b.id);
  const card=u=>{const own=s.owned[u.name],b=el('button','btn sm'+(!own&&s.gem>=price?' gold':''),own?`มีแล้ว ×${own}`:GachaUI.price({gem:price}));b.disabled=!!own||s.gem<price;b.setAttribute('aria-label',own?`${u.name} มีแล้ว`:`จ้าง ${u.name} ใช้ ${price} เพชร`);
   b.onclick=()=>modal('จ้างทหาร',[el('div','tconf',el('div','tart',portrait(u.id,true)),el('div','tlines',line('ชื่อ',u.name),line('ประเภท',u.kind),line('ใช้เพชร',cur('gem'),fmt(price)),line('เหลือ',cur('gem'),fmt(s.gem-price)))),el('p','hint','ใช้เพชรจากการเติมก่อน แล้วจึงใช้เพชรที่ได้จากการเล่น')],'จ้าง',async()=>{await CurrencyService.hire(u.name);sfx('confirm');shut();draw();toastS(`${u.name} เข้าคลังทหารแล้ว`);});
   return tierStyle(el('div','gitem unit'+(own?' off':''),el('span','art',portrait(u.id,true)),el('strong','',u.name),el('small','dim',`${u.kind} · ${u.team}`),b),u.tier);};
  return[el('h2','tsec','จ้างทหาร'),el('p','dim','เลือกคนที่ต้องการได้เลย ไม่มีการสุ่ม ใช้ได้ทั้งเพชรจากการเติมและเพชรที่ได้จากการเล่น'),el('div','tabs',...[5,4,3,2,1].map(n=>{const b=el('button','btn'+(n===tier?' on':''),GachaUI.stars(n));b.setAttribute('aria-pressed',n===tier);b.onclick=()=>{tier=n;sfx('click');draw();};return b;})),el('div','ggrid units',...L.map(card))];
 }

 /* ---------- KF08 ประวัติ ---------- */
 function PurchaseHistory(){
  const top=el('h2','tsec','ประวัติการซื้อ');if(!Account.name)return[top,note()];if(!rows)return[top,el('p','dim',why||'กำลังโหลด…')];if(!rows.rows.length)return[top,el('p','dim','ยังไม่เคยเติมเพชร รายการทั้งหมดจะอยู่ที่นี่')];
  const row=o=>{const[n,c]=STATUS[o.status],w=c==='wait';return el('div','trow',el('span','tq',cur('gem'),el('b','num',fmt(o.gem+o.bonus)),o.bonus?el('small','dim',`รวมโบนัส ${fmt(o.bonus)}`):null),el('span','',el('b','',o.name),el('small','dim',o.id)),el('span','',el('b','num',T.money(o.amount,o.currency)),el('small','dim',PROVIDER[o.provider]||o.provider)),el('span','dim',when(o.at)),el('span','tst '+c,n,w&&btn('sm','ตรวจ',()=>verify(o.id,{quick:true}))));};
  const turn=(d,ic,n)=>{const b=el('button','btn sq',icon(ic));b.disabled=page+d<0||page+d>=rows.pages;b.setAttribute('aria-label',n);b.onclick=()=>{page+=d;sfx('click');history_();};return b;};
  return[top,el('div','thist',...rows.rows.map(row)),el('div','tpager',turn(-1,'prev','หน้าก่อน'),el('span','num',`${page+1} / ${Math.max(1,rows.pages)}`),turn(1,'play','หน้าถัดไป'))];
 }
 async function history_(){if(!Account.name)return draw();const p=page;why='';try{const d=await TransactionService.history(p);if(p===page)rows=d;}catch(e){rows=null;why=e.message;}if(tab==='history')draw();}

 /* ---------- วงเงินและผู้ปกครอง ---------- */
 function limitsPage(){
  const top=el('h2','tsec','วงเงินและผู้ปกครอง');if(!Account.name||!info)return[top,note()];const b=info.buyer;
  if(!b)return[top,el('p','','บอกเดือนเกิดก่อนเติมครั้งแรก เพื่อกำหนดวงเงินที่เหมาะกับอายุ'),btn('gold','บอกเดือนเกิด',()=>askBirth(()=>{}))];
  if(b.stage==='child')return[top,el('p','',`ผู้เล่นอายุต่ำกว่า ${C.age.min} ปีเติมเพชรไม่ได้ เล่นเกมส่วนอื่นได้ตามปกติ`)];
  const f=el('i');f.style.width=(b.cap?Math.min(100,b.spent/b.cap*100):100)+'%';const minor=b.stage==='minor';
  return[top,el('div','tlines',line('ใช้ไปเดือนนี้',T.money(b.spent)),line('วงเงินต่อเดือน',T.money(b.cap)),b.next&&line('วงเงินใหม่',`${T.money(b.next.cap)} เริ่ม ${when(b.next.at)}`),line('ผู้ปกครอง',minor?b.guardian?'ต้องใส่รหัสทุกครั้ง':'ยังไม่ได้ตั้งรหัส':'ไม่ต้องใช้')),el('div','seg gold',f),
   el('div','row',btn('gold','เปลี่ยนวงเงิน',askLimit),minor&&!b.guardian&&btn('','ให้ผู้ปกครองตั้งรหัส',()=>askGuardian(()=>{}))),el('p','hint',`ลดวงเงินมีผลทันที เพิ่มวงเงินมีผลหลัง ${C.raiseHours} ชั่วโมง ตั้งเป็น 0 เพื่อหยุดเติม วงเงินเริ่มใหม่ทุกต้นเดือน`)];
 }

 /* ---------- หน้าต่างย่อย ---------- */
 const dlg=el('div','tdlg');dlg.hidden=true;dlg.onclick=e=>{if(e.target===dlg&&!busy)shut();};
 function shut(){dlg.hidden=true;dlg.replaceChildren();if(dlgBack?.isConnected)dlgBack.focus({preventScroll:true});}
 /* fn(form) ผิดพลาดแล้วข้อความขึ้นในหน้าต่างเดิม คืนฟังก์ชันได้ถ้ามีขั้นต่อไป */
 function modal(title,kids,yes,fn){
  if(dlg.hidden)dlgBack=document.activeElement;const x=el('button','x',icon('x')),err=el('p','bad ferr'),no=cut('tno',()=>{sfx('back');shut();},el('span','','ยกเลิก')),ok=cut('gold',null,el('span','',yes)),f=el('form','tbox',el('div','thead',el('h3','',title),x),el('div','scroll tbody',...kids,err),el('div','tfoot',no,ok));
  x.type=no.type='button';ok.type='submit';ok.onclick=null;x.setAttribute('aria-label','ปิด');x.onclick=no.onclick;err.setAttribute('role','alert');f.setAttribute('role','dialog');f.setAttribute('aria-modal','true');f.setAttribute('aria-label',title);
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;ok.disabled=no.disabled=x.disabled=true;err.textContent='';let then=null;try{then=await fn(f);busy=false;}catch(z){busy=false;err.textContent=z.message;sfx('error');if(z.code==='live')info=null;}ok.disabled=no.disabled=x.disabled=false;if(typeof then==='function')then();};
  dlg.replaceChildren(f);dlg.hidden=false;(f.querySelector('input,select')||ok).focus({preventScroll:true});sfx('open');
 }
 const pin=(label,hint_)=>{const i=el('input','txt');Object.assign(i,{type:'password',inputMode:'numeric',pattern:'[0-9]{6}',maxLength:6,required:true,autocomplete:'off',title:'ตัวเลข 6 หลัก'});i.setAttribute('aria-label',label);return{i,e:el('label','fld',label,i,hint_&&el('small','dim',hint_))};};
 const pinKey=v=>loginKey('guardian:'+Account.name,v);
 function askBirth(next){
  const y=new Date().getFullYear(),sel=(n,L)=>{const s=el('select','txt',el('option','',n));s.firstChild.value='';s.required=true;for(const[v,t]of L)s.append(Object.assign(el('option','',t),{value:v}));s.setAttribute('aria-label',n);return s;},
   m=sel('เดือน',Array.from({length:12},(_,i)=>[String(i+1).padStart(2,'0'),new Date(2000,i,1).toLocaleDateString(I18n.locale,{month:'long'})])),yy=sel('ปี พ.ศ.',Array.from({length:100},(_,i)=>[y-i,String(I18n.lang==='en'?y-i:y-i+543)]));
  modal('เดือนเกิดของผู้เล่น',[el('p','','ใช้กำหนดวงเงินและการอนุมัติของผู้ปกครองเท่านั้น บอกได้ครั้งเดียว แก้ภายหลังต้องแจ้งทีมงานที่ปุ่มติดต่อเรา'),el('div','ttwo',m,yy)],'บันทึก',async()=>{await TransactionService.buyer(`${yy.value}-${m.value}`);shut();await refresh();return info?.buyer?.stage==='child'?()=>go('limits'):next;});
 }
 function askGuardian(next){
  const a=pin('รหัสผู้ปกครอง 6 หลัก'),b=pin('ใส่รหัสอีกครั้ง');
  modal('ให้ผู้ปกครองตั้งรหัส',[el('p','',`ผู้เล่นอายุต่ำกว่า ${C.age.adult} ปี ผู้ปกครองต้องอนุมัติการซื้อทุกครั้ง ส่งเครื่องให้ผู้ปกครองตั้งรหัสนี้เอง และอย่าบอกรหัสกับผู้เล่น`),el('p','hint',`วงเงินไม่เกิน ${T.money(C.cap.minor)} ต่อเดือน ผู้ปกครองลดได้ในหน้าวงเงิน`),a.e,b.e],'ตั้งรหัส',async()=>{if(a.i.value!==b.i.value)throw new Error('รหัสสองช่องไม่ตรงกัน');await TransactionService.guardian(await pinKey(a.i.value));shut();await refresh();return next;});
 }
 function askLimit(){
  const b=info.buyer,i=el('input','txt'),g=b.stage==='minor'&&pin('รหัสผู้ปกครอง');Object.assign(i,{type:'number',min:0,max:b.most/100,step:.01,required:true,value:b.cap/100});if(g&&!b.guardian)return askGuardian(askLimit);
  modal('เปลี่ยนวงเงินต่อเดือน',[el('label','fld',`วงเงินต่อเดือน (${C.currency})`,i,el('small','dim',`ตั้งได้ 0 ถึง ${T.money(b.most)}`)),g&&g.e],'บันทึก',async()=>{await TransactionService.limit(Math.round(+i.value*100),g?await pinKey(g.i.value):undefined);shut();sfx('confirm');await refresh();});
 }

 /* ---------- KF03 ยืนยัน ---------- */
 function ask(){
  if(!Account.name)return AccountUI.open();if(!info||!info.open||info.active)return;const b=info.buyer;if(!b)return askBirth(ask);if(b.stage==='child')return go('limits');if(b.stage==='minor'&&!b.guardian)return askGuardian(ask);PurchaseConfirmation(pick,b);
 }
 function PurchaseConfirmation(p,b){
  const g=b.stage==='minor'&&pin('รหัสผู้ปกครอง','ให้ผู้ปกครองเป็นคนใส่'),nonce=crypto.randomUUID(),amount=p.amount,seen={...p};
  modal('ยืนยันการซื้อ',[el('div','tconf',el('div','tart',DiamondArt.pile(DiamondArt.size(p)),el('span','tqty',cur('gem'),el('b','num',fmt(T.total(p))))),
    el('div','tlines',line('แพ็ก',p.n),line('เพชรที่ซื้อ',fmt(p.gem)),line('โบนัส','+'+fmt(p.bonus)),line('ราคารวม',T.money(amount)),near(amount)&&line('ราคาเทียบ',near(amount)),line('ชำระผ่าน',PROVIDER[info.provider]),line('วงเงินเหลือหลังซื้อ',T.money(Math.max(0,b.cap-b.spent-amount))))),g&&g.e,
   el('details','tterms',el('summary','','เงื่อนไขการซื้อ'),el('ul','',...['จ่ายครั้งเดียว ไม่ต่ออายุอัตโนมัติ และไม่มีค่าใช้จ่ายอื่นจากเกม',`ตัดเงินเป็น ${C.currency} ราคาเทียบสกุลอื่นเป็นค่าประมาณ ธนาคารของคุณเป็นผู้กำหนดอัตราแลกเปลี่ยนและค่าธรรมเนียม`,'เพชรเข้าบัญชีหลังเซิร์ฟเวอร์ยืนยันการชำระเงินกับผู้ให้บริการแล้ว','เพชรจากการเติมรวมโบนัส ใช้จ้างทหารที่เลือกเองหรือปลดล็อก Battle Pass พรีเมียมได้ ใช้สุ่มกาชาหรือซื้อตั๋วไม่ได้','เพชรแลกกลับเป็นเงินหรือโอนให้ผู้เล่นอื่นไม่ได้ และหายไปเมื่อลบบัญชี','ถ้ามีการคืนเงิน เพชรของรายการนั้นจะถูกหักออกจากบัญชี'].map(t=>el('li','',t)))),el('p','hint',`ตัดเงินเป็น ${C.currency} `+'กดยืนยันแล้วถือว่ายอมรับเงื่อนไขการซื้อ')],
   'ยืนยันและชำระเงิน',async()=>{const guard=g?await pinKey(g.i.value):undefined;let d;try{d=await TransactionService.create(seen,nonce,guard);}catch(e){if(e.code==='live'||e.code==='open')refresh();throw e;}shut();
    if(d.again&&d.order.status!=='open')return PaymentResult('duplicate',d.order);PaymentProcessor(d.order);});
 }

 /* ---------- KF04–KF07 ฉากเต็มจอ ---------- */
 const reveal=new DiamondReveal(),panel=el('div','tstage'),skip=cut('mini tskip',()=>{sfx('click');updated();},icon('fast'),el('span','','ข้าม')),fx_=el('div','tfx',reveal.cv,panel,skip);fx_.hidden=true;panel.setAttribute('aria-live','polite');let order=null;
 function stage(k,mode,...kids){flow=k;root.dataset.kf=k;fx_.hidden=false;skip.hidden=!['win','card'].includes(k);reveal.set(mode,calm());panel.className='tstage k-'+k;panel.replaceChildren(...kids.filter(Boolean));panel.querySelector('.gcut.gold,.btn.gold')?.focus({preventScroll:true});}
 const act=(...b)=>el('div','tacts',...b),gold=(t,f)=>cut('gold',()=>{sfx('click');f();},el('span','',t)),plain=(t,f)=>cut('',()=>{sfx('click');f();},el('span','',t));
 function PaymentProcessor(o){
  order=o;before=CurrencyService.get().gem;const my=++run;stage('wait','wait',el('h2','','กำลังดำเนินการชำระเงิน…'),el('p','',info?.test&&!o.url?'':'กำลังพาไปหน้าชำระเงินที่ปลอดภัย'));GachaUI.sound('hum');
  if(o.url){Online.leaveQueue();setTimeout(()=>{if(my===run)location.assign(o.url);},calm()?300:1100);return;}
  /* หน้าจ่ายเงินจำลองในเครื่อง เซิร์ฟเวอร์จริงไม่มีคำสั่งนี้ */
  const pay=a=>async()=>{try{if(a==='cancel')return cancel(o.id);await TransactionService.sandbox(o.id,a);}catch(e){return PaymentResult(e.code==='offline'?'offline':'verify',o,e.message);}verify(o.id);};
  panel.append(el('div','tsand',el('b','','หน้าชำระเงินจำลอง'),el('p','hint',`${o.name} ${T.money(o.amount,o.currency)} ไม่มีการตัดเงินจริง เลือกผลที่ต้องการทดสอบ`),act(btn('gold','จ่ายสำเร็จ',pay('paid')),btn('','จ่ายแล้วแต่เกมไม่ได้รับแจ้ง',pay('lost')),btn('','บัตรถูกปฏิเสธ',pay('declined')),btn('','ยังไม่จ่าย',pay('none')),btn('','ยกเลิก',pay('cancel')))));
 }
 /* ถามเซิร์ฟเวอร์จนกว่าจะรู้ผล เซิร์ฟเวอร์ไปถามผู้ให้บริการเองทุกครั้ง  quick = ถามครั้งเดียว */
 async function verify(id,{quick}={}){
  const my=++run;if(!order||order.id!==id){order={id};before=null;}if(before===null)before=CurrencyService.get().gem;stage('wait','wait',el('h2','','กำลังตรวจสอบการชำระเงิน…'),el('p','','รอสักครู่ เพชรจะเข้าเมื่อยืนยันแล้วเท่านั้น'));
  let bad=0;for(let i=0;i<(quick?1:8);i++){
   if(i)await new Promise(r=>setTimeout(r,1800));if(my!==run)return;
   try{const d=await TransactionService.check(id);if(my!==run)return;order=d.order;bad=0;if(d.order.status!=='open'&&d.order.status!=='paid')return ended(d.order);}
   catch(e){if(my!==run)return;if(['session','order'].includes(e.code)){if(e.code==='order')TransactionService.forget();return PaymentResult('verify',order,e.message);}if(++bad>2||quick)return PaymentResult(e.code==='offline'?'offline':'verify',order,e.message);}
  }
  PaymentResult(order.status==='paid'?'delivery':'pending',order);
 }
 async function cancel(id){const my=++run;stage('wait','wait',el('h2','','กำลังยกเลิก…'));try{const d=await TransactionService.cancel(id);if(my!==run)return;order=d.order;ended(d.order);}catch(e){if(my===run)PaymentResult(e.code==='offline'?'offline':e.code==='bank'?'pending':'verify',order||{id},e.message);}}
 function ended(o){if(o.status!=='review')TransactionService.forget();if(o.status==='done')return success(o);PaymentResult(o.status,o);}

 const END={cancelled:['x','ยกเลิกการชำระเงินแล้ว','ไม่มีการตัดเงิน และไม่มีเพชรเข้าบัญชี'],failed:['x','การชำระเงินถูกปฏิเสธ','ธนาคารหรือผู้ให้บริการไม่อนุมัติรายการนี้ ลองวิธีชำระเงินอื่น'],expired:['clock','หมดเวลาชำระเงิน','รายการนี้ปิดแล้วและไม่มีการตัดเงิน สั่งซื้อใหม่ได้เลย'],offline:['cloud','เน็ตหลุดระหว่างตรวจสอบ','ถ้าจ่ายไปแล้วเพชรไม่หาย ระบบตรวจให้อีกครั้งเมื่อกลับมาออนไลน์'],verify:['info','ยังยืนยันการชำระเงินไม่ได้','ถ้าจ่ายไปแล้วไม่ต้องจ่ายซ้ำ กดตรวจอีกครั้งในอีกสักครู่'],
  duplicate:['list','รายการนี้ทำไปแล้ว','ระบบไม่ได้คิดเงินซ้ำ ดูผลได้ในประวัติการซื้อ'],delivery:['box','ชำระเงินแล้ว กำลังส่งเพชร','ระบบส่งเพชรให้เองเมื่อพร้อม ปิดหน้านี้ได้ ไม่ต้องจ่ายซ้ำ'],pending:['clock','ยังไม่ได้รับการยืนยัน','ถ้าจ่ายแล้วให้รอสักครู่ ถ้ายังไม่ได้จ่าย จ่ายต่อหรือยกเลิกรายการได้'],review:['info','รายการนี้ต้องตรวจสอบ','ยอดที่จ่ายไม่ตรงกับคำสั่งซื้อ เพชรยังไม่เข้า กดติดต่อเราเพื่อแจ้งทีมงาน'],refunded:['swap','รายการนี้คืนเงินแล้ว','เพชรของรายการนี้ถูกหักออกจากบัญชีแล้ว']};
 function PaymentResult(k,o,msg){
  run++;sfx('error');const[ic,t,d]=END[k],again=['offline','verify','delivery','pending'].includes(k),sand=k==='pending'&&info?.test&&o.status==='open'&&!o.url;
  stage('end',again||k==='review'?'hold':'bad',el('div','tmark '+(again?'':'bad'),icon(ic,'big')),el('h2','',t),el('p','',msg&&k!=='pending'?`${msg} ${again?d:''}`:msg||d),o?.id&&el('p','num dim',o.id),
   act(again?gold('ตรวจอีกครั้ง',()=>verify(o.id)):gold('กลับไปที่ร้าน',finish),k==='pending'&&o.url&&plain('จ่ายต่อ',()=>PaymentProcessor(o)),sand&&plain('จ่ายต่อ',()=>PaymentProcessor(o)),k==='pending'&&o.status==='open'&&plain('ยกเลิกรายการ',()=>cancel(o.id)),k==='duplicate'&&plain('ประวัติการซื้อ',()=>{finish();go('history');}),again&&plain('กลับไปที่ร้าน',finish),(again||k==='review')&&k!=='offline'&&plain('ติดต่อเรา',()=>{const id=o.id;finish();Support.open('topup',id);})));
 }
 /* KF05 → KF06 → KF07 */
 function success(o){order=o;CurrencyHeader.draw();stage('win','win',el('h2','tbig','เติมเพชรสำเร็จ!'),el('p','tgot',cur('gem'),`+${fmt(o.gem+o.bonus)} เพชร`),act(gold('ตกลง',received)));sfx('win');GachaUI.sound('burst4');}
 function received(){const o=order,tile=(n,t,c)=>el('div','tile '+c,DiamondArt.pile(1,'tgem'),el('b','num','×'+fmt(n)),el('small','',t));stage('card','card',el('h2','tbig','ได้รับ'),el('div','tiles',tile(o.gem,'เพชรที่ซื้อ',''),o.bonus?tile(o.bonus,'โบนัส','bonus'):null),act(gold('ตกลง',updated)));GachaUI.sound('card');}
 function updated(){
  const o=order,to=CurrencyService.get().gem,from=before!==null&&before<to?before:Math.max(0,to-o.gem-o.bonus),n=el('b','num',fmt(to));stage('done','done',el('div','tmark good',icon('check','big')),el('h2','','ยอดเพชรอัปเดตแล้ว'),el('p','tgot',cur('gem'),n),el('p','dim',`เดิม ${fmt(from)} เพิ่ม ${fmt(o.gem+o.bonus)}`),act(gold('ยืนยัน',finish),plain('ประวัติการซื้อ',()=>{finish();go('history');})));GachaUI.sound('result');
  if(calm())return;const my=run,t0=performance.now(),tick=()=>{if(my!==run||flow!=='done')return;const k=Math.min(1,(performance.now()-t0)/900);n.textContent=fmt(Math.round(from+(to-from)*(1-Math.pow(1-k,3))));if(k<1)requestAnimationFrame(tick);};tick();
 }
 /* KF09 */
 function finish(){run++;flow='';order=null;before=null;fx_.hidden=true;reveal.set('');panel.replaceChildren();tab='home';sfx('confirm');draw();refresh();Menu.draw();}

 /* ---------- หน้าจอหลัก ---------- */
 const toastE=el('div','gnote');toastE.setAttribute('role','status');toastE.hidden=true;function toastS(t){toastE.textContent=t;toastE.hidden=false;clearTimeout(hint);hint=setTimeout(()=>toastE.hidden=true,2400);}
 root.append(CurrencyHeader.e,side,main,dlg,fx_,toastE);
 const VIEW={home:hero,packs:PackageSelection,hire:hirePage,history:PurchaseHistory,limits:limitsPage};
 function draw(){
  CurrencyHeader.draw();const y=main.scrollTop,same=main.dataset.tab===tab;root.dataset.tab=main.dataset.tab=tab;if(!flow)root.dataset.kf=tab;
  for(const b of side.children)if(b.k){const on=b.k===tab||b.k==='home'&&tab==='packs';b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false');}
  main.replaceChildren(el('div','tin'+(same?'':' fresh'),...VIEW[tab]().filter(Boolean)));main.scrollTop=same?y:0;
 }
 async function refresh(){
  if(!Account.can||!Account.name){info=null;why='';return draw();}
  try{const d=await TransactionService.status();info=d;why='';}catch(e){info=null;why=e.message;}if(!flow&&dlg.hidden)draw();
 }
 function go(k){if(busy||flow)return;if(k!==tab){tab=k;sfx('click');}if(k==='history'){page=0;rows=null;history_();}draw();}
 const active=()=>nav[nav.length-1]==='topup';
 function open(k='home'){if(flow&&!active()){flow='';fx_.hidden=true;run++;}tab=k;if(!C.packs.includes(pick))pick=C.packs[0];calmClass();shut();draw();open_('topup');refresh();if(k==='history')history_();}
 function leave(){shut();back();Menu.draw();}
 /* เข้าหรือออกจากระบบระหว่างเปิดร้าน ข้อมูลร้านเป็นของคนเดิม ต้องถามใหม่ */
 let who=Account.name;
 Account.onchange(()=>{CurrencyHeader.draw();if(who!==Account.name){who=Account.name;info=rows=null;why='';if(nav.includes('topup'))refresh();}if(active()&&!flow&&dlg.hidden&&!busy)draw();});

 /* ---------- กลับมาจากหน้าชำระเงิน หรือเปิดเกมใหม่หลังหลุดกลางทาง ---------- */
 async function boot(){
  const id=QUERY.get('topup'),stop=QUERY.has('cancel');if(id)history.replaceState(null,'',location.pathname);
  if(id&&/^TX-[A-Z2-9]{16}$/.test(id)){open();if(!Account.name)return;return stop?cancel(id):verify(id);}
  const p=Account.name&&TransactionService.pending();if(!p)return;
  /* มีรายการค้าง: ถามเงียบๆ แสดงฉากเฉพาะเมื่อเพชรเข้าแล้วและผู้เล่นยังอยู่หน้าเมนู */
  const was=CurrencyService.get().gem;try{const d=await TransactionService.check(p);if(!['open','paid','review'].includes(d.order.status))TransactionService.forget();if(d.order.status==='done'&&phase==='menu'&&nav.length===1){open();before=was;success(d.order);}}catch(e){if(e.code==='order')TransactionService.forget();}
 }
 if(GALLERY===null)scriptsReady.then(boot);
 /* กดย้อนกลับจากหน้าชำระเงินแล้วเบราว์เซอร์คืนหน้าเดิมมาทั้งหน้า */
 addEventListener('pageshow',e=>{if(e.persisted&&flow==='wait'&&order)verify(order.id,{quick:true});});
 addEventListener('online',()=>{if(flow==='end'&&order&&TransactionService.pending()===order.id)verify(order.id);});

 return{open,go,
  /* ฉากเต็มจอบังเกมทั้งหมด จึงไม่ต้องวาด 3D ข้างหลัง */
  busy:()=>!!flow&&active(),frame:dt=>reveal.step(dt),
  /* เจอคู่ระหว่างเปิดหน้านี้: รายการที่ค้างอยู่บนเซิร์ฟเวอร์ กลับมาดูต่อได้ */
  quit(){if(!nav.includes('topup'))return;run++;flow='';fx_.hidden=true;busy=false;shut();},
  escape(){if(!active())return false;if(busy)return true;if(!dlg.hidden){sfx('back');shut();}else if(flow==='win'||flow==='card')updated();else if(flow==='done')finish();else if(flow==='end')finish();else if(flow)return true;else if(tab!=='home')go('home');else leave();return true;}};
})();
