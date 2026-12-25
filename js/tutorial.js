'use strict';
/* ฝึกเล่น: พาเล่นจริงบนแผนที่แรกทีละขั้น ตั้งแต่จัดทัพจนจบการรบ
   game.js เรียกผ่านตัวแปร drill ซึ่งมีค่าเฉพาะตอนฝึก เวลาหยุดรอผู้เล่นทุกขั้น ยกเว้นขั้นที่ live
   รอบฝึกไม่แตะบัญชี ประวัติ เงิน XP หรือสัญญา */
const Tutorial=(()=>{
 const rifle=UNITS.findIndex(u=>u.kind==='Rifleman'),q=s=>document.querySelector(s);
 let i=-1,pop=null,ok=false,quiet=false,seen=new Set(),t0=0,oldPick=null,mark=null,opened=false,key='',tipAt=0;

 /* ---------- ชิ้นส่วนบนจอ ---------- */
 const spot=el('div'),no=el('span','num'),title=el('b'),text=el('p'),skip=el('button','btn sm',el('span','','ข้ามขั้นนี้')),next=el('button','btn gold sm',el('span','','ถัดไป')),talk=el('div','',title,text),
  box=el('section','panel',el('div','chead',icon('info'),el('span','','ฝึกเล่น'),no),talk,el('div','row end',skip,next));
 spot.id='spot';box.id='coach';box.setAttribute('aria-label','ฝึกเล่น');talk.setAttribute('aria-live','polite');spot.hidden=box.hidden=true;document.body.append(spot,box);

 /* ---------- ตำแหน่งที่ชี้ ---------- */
 const rectOf=e=>{if(!e||e.closest('[hidden]'))return null;const r=e.getBoundingClientRect();return r.width?{l:r.left,t:r.top,r:r.right,b:r.bottom}:null;};
 /* จุดในสนามเป็นกรอบสี่เหลี่ยมบนจอ */
 const ground=(p,R)=>{if(!p)return null;const v=W(p.x,p.y,groundH(p.x,p.y)+1).project(camera);if(v.z>1)return null;const x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;return{l:x-R,t:y-R,r:x+R,b:y+R,soft:true};};
 /* กลุ่มศัตรูที่หนาแน่นที่สุดและไม่ติดพวกเรา */
 function crowd(){
  const near=(L,u,d)=>L.filter(o=>dist(o,u)<d).length,F=alive(foe),M=alive(me);let best=null,b=-1e9;
  for(const u of F){const s=near(F,u,9)-2*near(M,u,14);if(s>b){b=s;best=u;}}return best&&{x:best.x,y:best.y};
 }
 const look=(p,d)=>{follow=false;if(p)goTo(p.x,p.y,d);};
 /* มือถือแนวนอนไม่มีปุ่มข้อมูลบนการ์ด */
 const infoBtn=()=>[...document.querySelectorAll('.card .inf')].find(e=>rectOf(e));
 const posted=()=>alive(me).some(u=>u.cmd||u.focus),after=s=>()=>G.clock>=t0+s;

 /* ---------- บทฝึก ----------
    at = สิ่งที่ชี้, allow = ปุ่มที่กดได้, keys = คีย์ลัดที่ใช้ได้, click = กดปุ่มนี้แล้วผ่าน, done = เงื่อนไขผ่าน
    ไม่มี click และ done คือขั้นอ่าน กดถัดไปเอง  live = เวลาเดิน, wait = รอเหตุการณ์ ข้ามไม่ได้
    when = ข้ามขั้นนี้ถ้าไม่จริง, back = ถอยหนึ่งขั้นเมื่อเป็นจริง, clear = ไม่หรี่ฉาก, skip = ทำแทนผู้เล่นเมื่อกดข้าม */
 const PREP=[
  {t:'ยินดีต้อนรับ ผู้บัญชาการ',d:'เราจะเล่นจริงหนึ่งรอบไปด้วยกัน คุณเป็นฝ่ายบุก ต้องยึดจุด A แล้วต่อด้วยจุด B รอบนี้เวลาหยุดรอคุณ และไม่ใช้เงินหรือสัญญาทหาร',at:()=>q('#versus')},
  {t:'ส่งทหารคนแรก',d:'แตะการ์ดทหารสองครั้ง หรือลากการ์ดไปวางในสนาม ทหารจะไปยืนที่จุดเกิด',at:()=>q('#cards'),allow:'#roster',done:()=>army.field.length>0,skip:()=>place(rifle)},
  {t:'ดูข้อมูลทหาร',d:()=>opened?'ดูบทบาท พลังชีวิต ระยะยิง และความสามารถได้ที่นี่ ดูเสร็จแล้วกดปิดที่มุมแผง':`แตะทหารที่เพิ่งวางในสนาม${infoBtn()?' หรือปุ่ม i บนการ์ด':''} เพื่อเปิดข้อมูล`,
   at:()=>rectOf($('info'))||rectOf(infoBtn())||ground(preview&&preview.units[0],40),allow:'#roster',in:()=>{opened=false;closeInfo();$('cards').scrollTo(0,0);},done:()=>{if(!$('info').hidden)opened=true;return opened&&$('info').hidden;},skip:()=>closeInfo()},
  {t:'งบกองทัพ',d:`ทุกอย่างซื้อด้วยงบเดียวกัน ${BUDGET.toLocaleString()} ทั้งทหาร หน่วยสำรอง การ์ดเสริม และข่าวกรอง ได้ทหารราว 15–20 คน`,at:()=>q('#deploy')},
  {t:'กันหน่วยสำรอง',d:'แตะปุ่ม "สำรอง" แล้วแตะการ์ดทหารสองครั้ง หน่วยสำรองจะรอนอกสนามให้คุณปล่อยกลางศึก',at:()=>q(toReserve?'#cards':'#dest'),allow:'#roster',done:()=>army.reserve.length>0,skip:()=>{toReserve=true;place(rifle);}},
  {t:'ซื้อการ์ดเสริม',d:`ซื้อ "${SUPPORT.arty.n}" (${SUPPORT.arty.cost}) ใช้ได้ครั้งเดียวระหว่างรบ อีกสองใบคือเครื่องบินทิ้งระเบิดและรถถัง`,in:()=>{toReserve=false;refresh();},at:()=>$('supbuy').children[Object.keys(SUPPORT).indexOf('arty')],allow:'#supbuy,#clear',done:()=>army.cards.includes('arty'),
   skip:()=>{army={field:[],reserve:[],cards:['arty']};refresh();}},
  {t:'ซื้อข่าวกรอง',d:'ข่าว Lv1 บอกจำนวนศัตรูโดยประมาณ Lv2 บอกบทบาทและตำแหน่ง Lv3 บอกจำนวนจริง ลองซื้อ Lv1',at:()=>q('#intelbox'),allow:'#buyintel,#clear',done:()=>intel>0},
  {t:'เดิมพันต่อเวลา',d:'ฝ่ายบุกเดิมพันได้ ถ้าหมดเวลาแต่ยังมีคนในพื้นที่เป้าหมาย การรบจะต่อเวลา เล่นกับคนชนะได้ XP เพิ่ม แต่แพ้จะไม่ได้ XP ในแมตช์จัดอันดับมีผลกับ RP ด้วย รอบฝึกนี้ไม่ใช้',at:()=>q('#wagerbox')},
  {t:'ให้เกมจัดทัพให้',d:'กดจัดอัตโนมัติ เกมจะใช้งบที่เหลือจัดใหม่ทั้งทัพแบบสมดุล ในรอบจริงใช้แล้วแก้ต่อเองได้',at:()=>q('#auto'),allow:'#auto',click:'#auto'},
  {t:'ทัพที่ดีมีอะไรบ้าง',d:'แนวหน้า (ทหารราบ หนัก ระเบิด) ราวครึ่งทัพ แพทย์ 2–3 คนไว้ชุบคนล้ม ซุ่มยิงไว้ยิงไกล และหน่วยล้วงหลังไว้อ้อมไปเก็บซุ่มยิงกับแพทย์ศัตรู แผงนี้คอยบอกว่ายังขาดอะไร',at:()=>q('#deploy')},
  {t:'พร้อมแล้ว เริ่มรบ',d:'ในรอบจริงมีเวลาจัดทัพ 60 วินาที ครบแล้วรบเอง ตอนนี้กดเริ่มรบได้เลย',at:()=>q('#go'),allow:'#go',click:'#go'}
 ];
 const BATTLE=[
  {t:'ทหารสู้เอง คุณเป็นคนสั่ง',d:'แถบบนบอกเวลาที่เหลือ จำนวนทหารสองฝ่าย และความคืบหน้าของการยึด ก่อนปะทะจะยังไม่เห็นศัตรู จำนวนจึงเป็น ?',at:()=>q('#versus')},
  {t:'ขยับกล้อง',d:touch?'ลากนิ้วเดียวเพื่อเลื่อน สองนิ้วเพื่อซูม ลองแล้วกดปุ่มธงเพื่อพากล้องไปจุดที่ต้องยึด':'ลากปุ่มขวาเพื่อเลื่อน ล้อเมาส์เพื่อซูม ลองแล้วกดปุ่มธงเพื่อพากล้องไปจุดที่ต้องยึด',at:()=>q('#cobj'),click:'#cobj'},
  {t:'เลือกทหาร',d:touch?'กดปุ่มเลือกทหาร แล้วลากนิ้วคลุมทหารเรา หรือกดเลือกทั้งหมด':'ลากปุ่มซ้ายคลุมทหารเรา หรือกดเลือกทั้งหมด กด Shift ค้างเพื่อเลือกเพิ่ม',in:()=>{const u=alive(me)[0];look(u,130);},at:()=>q('#selbar'),done:()=>picks.size>0,skip:()=>q('#selall').click()},
  {t:'กดคำสั่ง',d:'บุกคือไปที่จุดและยิงระหว่างทาง ตรึงคือรักษาพื้นที่รอบจุด รวมยิงคือเลือกเป้าศัตรู ตอนนี้กดบุก',at:()=>orderBtns[0],allow:'#orders',keys:/^(Digit1|KeyW)$/,done:()=>!!armed&&armed.order==='go',back:()=>!picks.size,skip:()=>giveOrder('go')},
  {t:'แตะจุดหมาย',d:'แตะในสนามหรือแผนที่ย่อ เส้นและวงจะบอกทางก่อนยืนยัน ลองส่งไปที่จุด A',in:()=>look(POINTS[0],150),at:()=>ground(POINTS[0],60),allow:'#orders',done:posted,back:()=>!armed||armed.order!=='go',skip:()=>fire(POINTS[0])},
  {t:'กำลังไปตามคำสั่ง',d:'ไอคอนเหนือหัวบอกคำสั่งของแต่ละคน ทหารจะอยู่ที่จุดนั้นจนจบเกม หรือจนกว่าจะสั่งใหม่ สั่งได้ไม่จำกัดครั้ง',live:true,wait:true,done:after(3)},
  {t:'คืนให้ AI',d:'เลือกทหารที่สั่งไว้ แล้วกดคืนให้ AI เฉพาะคนที่เลือกจะกลับไปคิดเอง คนอื่นยังทำตามคำสั่งเดิม',when:posted,at:()=>picks.size?orderBtns[3]:q('#selbar'),allow:'#orders',keys:/^(Digit4|KeyA)$/,done:()=>!posted(),skip:()=>{q('#selall').click();giveOrder('ai');}},
  {t:'เข้าใกล้แนวศัตรู',d:'ก่อนปะทะทุกคนวิ่งเร็วกว่าปกติ เมื่อมีใครเจอกันจะเห็นศัตรูทั้งสนาม',live:true,wait:true,in:()=>overview(),done:()=>G.contact},
  {t:'ปะทะแล้ว ดูทหารรายคน',d:'แตะทหารในสนามเพื่อดูพลังชีวิตและสิ่งที่กำลังทำ ปุ่มรูปกล้องจะให้กล้องตามคนนั้น',at:()=>ground(mark,45),in:()=>{select(null);mark=alive(me)[0];look(mark,110);},done:()=>!!picked,skip:()=>cycle(1)},
  {t:'เรียกปืนใหญ่',d:'การ์ดเสริมเรียกได้เมื่อปะทะกันแล้ว แตะการ์ดปืนใหญ่ก่อน',when:()=>G.cards[me].arty,at:()=>q('#support'),allow:'#support',keys:/^Digit[890]$/,done:()=>!!armed&&!!armed.card,skip:()=>armCard('arty')},
  {t:'แตะเป้าหมาย',d:'แตะกลุ่มศัตรู กระสุนจะตกหลังเรียก 3 วินาที และโดนพวกเดียวกันด้วย อย่ายิงใกล้ทหารเรา',when:()=>G.cards[me].arty,in:()=>{mark=crowd();look(mark,130);},at:()=>ground(mark,60),allow:'#support',done:()=>!G.cards[me].arty,back:()=>!armed,skip:()=>mark&&fire(mark)},
  {t:'ระวังหัว!',d:'กระสุนกำลังจะตก วงในสนามและบนแผนที่ย่อบอกจุดที่จะโดน',live:true,wait:true,done:after(5)},
  {t:'ปล่อยหน่วยสำรอง',d:touch?'กดปุ่มค้างไว้หนึ่งวินาที หน่วยสำรองจะออกจากจุดเกิด ปล่อยได้ครั้งเดียว รอบจริงควรเก็บไว้ตอนแนวหน้าเริ่มบาง':'กดปุ่มหรือ Spacebar ค้างไว้หนึ่งวินาที หน่วยสำรองจะออกจากจุดเกิด ปล่อยได้ครั้งเดียว รอบจริงควรเก็บไว้ตอนแนวหน้าเริ่มบาง',when:()=>G.reserve[me].length,at:()=>q('#release'),allow:'#release',keys:/^Space$/,done:()=>!!G.released[me],skip:()=>{hold=performance.now()-1000;}},
  {t:'กล้องภาพยนตร์',d:'อยากดูการรบใกล้ๆ กดภาพยนตร์ เกมจะจัดมุมให้เอง',at:()=>q('#mcin'),allow:'#cammode',keys:/^KeyC$/,done:()=>cine.on,skip:()=>{}},
  {t:'กลับไปบัญชาการ',d:'ดูจนพอใจแล้วกดบัญชาการเพื่อกลับมาสั่งงานต่อ',when:()=>cine.on,live:true,clear:true,at:()=>q('#mtac'),allow:'#cammode',keys:/^KeyC$/,done:()=>!cine.on,skip:()=>cine.on&&cine.toggle()},
  {t:'ที่เหลือเป็นของคุณ',d:'ยึดจุด A แล้วต่อด้วยจุด B ให้ได้ก่อนหมดเวลา ใช้ทุกปุ่มได้ตามใจ มีเรื่องใหม่เมื่อไรจะหยุดเวลามาบอก',free:true,live:true,ok:'ลุยเลย',in:()=>overview()}
 ];
 /* เหตุการณ์ที่สอนเมื่อเกิดจริงช่วงเล่นเอง เรื่องละครั้ง */
 let hurt=null;
 const TIPS=[
  {id:'point',when:()=>G.idx===1,t:'ยึดจุด A ได้แล้ว',d:'ได้เวลาเพิ่ม 60 วินาที เป้าหมายย้ายไปจุด B คนที่คุณสั่งไว้จะอยู่ที่เดิม ต้องสั่งใหม่หรือคืนให้ AI จึงจะตามไป ระวังศัตรูกลับมายึดจุด A คืน',at:()=>q('#versus')},
  {id:'evo',when:()=>!$('evo').hidden,t:'สนามกำลังเปลี่ยน',d:'ทุกแผนที่เปลี่ยนสองครั้ง ที่วินาทีที่ 40 และ 80 แถบนี้เตือนล่วงหน้าและบอกผล มีผลกับสองฝ่ายเท่ากัน',at:()=>q('#evo')},
  {id:'down',when:()=>(hurt=G.units.find(u=>u.side===me&&u.dead>0&&u.dead<DOWN-5&&!u.revived&&!u.t.vehicle))&&alive(me).some(u=>u.t.heal),t:'มีคนล้ม',d:`แพทย์ชุบคนล้มได้ภายใน ${DOWN} วินาที คนละครั้งเดียว แพทย์จะไปเองถ้าไม่มีศัตรูอยู่ใกล้`,in:()=>look(hurt,110),at:()=>ground(hurt,45)},
  {id:'over',when:()=>G.overtime,t:'ต่อเวลา',d:'หมดเวลาแล้วแต่ยังแย่งพื้นที่กันอยู่ ยังสั่งได้ตามปกติ พาทหารเข้าไปในวงและอย่าให้หลุดจากพื้นที่',at:()=>q('#clock')}
 ];

 /* ---------- เดินบท ---------- */
 const list=()=>phase==='battle'?BATTLE:PREP,cur=()=>pop||list()[i],acts=s=>!!(s.done||s.click);
 function show(s){
  ok=false;key='';$('toast').hidden=true;if(phase==='battle')t0=G.clock||0;if(s.in)s.in();
  title.textContent=s.t;no.textContent=pop?'':`${i+1+(phase==='battle'?PREP.length:0)} / ${PREP.length+BATTLE.length}`;
  skip.hidden=!acts(s)||!!s.wait;next.hidden=acts(s);next.firstChild.textContent=s.ok||(pop?'เข้าใจแล้ว':'ถัดไป');
  draw();if(!next.hidden)next.focus({preventScroll:true});
 }
 function go(n){const L=list();while(L[n]&&L[n].when&&!L[n].when())n++;i=Math.min(n,L.length-1);show(L[i]);}
 function forward(){
  const s=cur();if(!s)return;
  if(pop){pop=null;quiet=true;tipAt=G.clock+3;return draw();}
  if(s.free){quiet=true;tipAt=G.clock+1;return draw();}
  if(i+1<list().length)go(i+1);
 }
 next.onclick=()=>{sfx('click');forward();};
 skip.onclick=()=>{const s=cur();sfx('click');if(!s||!acts(s))return;const p=phase;if(s.click){q(s.click).click();ok=true;}else if(s.skip)s.skip();else if(s.allow){const b=q(s.allow);if(b)b.click();}
  /* การเริ่มรบเปลี่ยนบทเอง และปุ่มค้างต้องรอเฟรมถัดไป */
  if(phase===p&&!(s.done&&s.done())&&hold===null||s.click&&phase===p)forward();else step();};
 /* เรียกทุก 0.1 วินาทีจาก game.js */
 function step(){
  if(!drill)return;if(phase!=='prep'&&phase!=='battle')return draw();
  if(nav.length)return draw();
  const s=cur();if(!s)return;
  if(quiet){const t=!G.over&&G.clock>=tipAt&&TIPS.find(t=>!seen.has(t.id)&&t.when());if(t){seen.add(t.id);armed=null;pop=t;quiet=false;return show(t);}return draw();}
  if(s.click?ok:s.done&&s.done())return forward();
  if(s.back&&s.back()){go(i-1);return;}
  draw();
 }

 /* ---------- วางกรอบชี้และกล่องข้อความให้ไม่ทับกัน ---------- */
 const area=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
 function draw(){
  const s=cur(),on=!!drill&&!!s&&!quiet&&!nav.length&&(phase==='prep'||phase==='battle');box.hidden=!on;if(!on){spot.hidden=true;return;}
  const d=typeof s.d==='function'?s.d():s.d;if(text.textContent!==d)text.textContent=d;
  let r=s.at?s.at():null;if(r instanceof Element)r=rectOf(r);
  const w=box.offsetWidth,h=box.offsetHeight,vw=innerWidth,vh=innerHeight;
  if(r){const g=r.soft?0:4;r={soft:r.soft,l:clamp(r.l-g,2,vw-30),t:clamp(r.t-g,2,vh-30),r:clamp(r.r+g,30,vw-2),b:clamp(r.b+g,30,vh-2)};}
  spot.hidden=!r;if(r){spot.classList.toggle('soft',!!r.soft);spot.classList.toggle('clear',!!s.clear);spot.style.cssText=`left:${r.l}px;top:${r.t}px;width:${r.r-r.l}px;height:${r.b-r.t}px`;}
  const k=[i,s.t,w,h,vw,vh,...(r?[r.l,r.t,r.r,r.b].map(v=>Math.round(v/12)):[])].join();if(k===key)return;key=k;
  const m=8,gap=12,X=x=>clamp(x,m,Math.max(m,vw-w-m)),Y=y=>clamp(y,m,Math.max(m,vh-h-m)),C=[[X((vw-w)/2),Y(vh*.62-h/2)],[X((vw-w)/2),Y(vh*.3)],[X((vw-w)/2),Y(vh)],[X(0),Y((vh-h)/2)],[X(vw),Y((vh-h)/2)],[X(0),Y(vh)],[X(vw),Y(vh)],[X(0),Y(0)],[X(vw),Y(0)]];
  if(r){const cx=(r.l+r.r-w)/2,cy=(r.t+r.b-h)/2;C.unshift([X(r.r+gap),Y(cy)],[X(r.l-w-gap),Y(cy)],[X(cx),Y(r.b+gap)],[X(cx),Y(r.t-h-gap)]);}
  const others=['versus','pausebtn','side','roster','deploy','actions','rdock','selbar','sel','orders','cammode','cine'].map(id=>rectOf($(id))).filter(Boolean);
  const shut=rectOf(q('#info .x'));let best=null,bs=1e18;C.forEach(([x,y],n)=>{const b={l:x,t:y,r:x+w,b:y+h},v=(r?area(b,r)*30:0)+(shut?area(b,shut)*1e5:0)+others.reduce((a,o)=>a+area(b,o),0)+n*50+(r?Math.hypot((b.l+b.r-r.l-r.r)/2,(b.t+b.b-r.t-r.b)/2)*8:0);if(v<bs){bs=v;best=[x,y];}});
  box.style.left=best[0]+'px';box.style.top=best[1]+'px';
 }

 /* ---------- กันกดนอกบท ปุ่มกล้อง แผนที่ และเมนูพักใช้ได้เสมอ ---------- */
 const FREE='#coach,.screen,#info,#pausebtn,#cam,#map,#alert,#cine,#cstick,#clift,#sel,#selbar,#view';
 const busy=()=>!!drill&&!nav.length&&!quiet&&(phase==='prep'||phase==='battle')&&!!cur()&&!cur().free;
 function nudge(){box.classList.remove('nudge');void box.offsetWidth;box.classList.add('nudge');}
 function stop(e){e.preventDefault();e.stopImmediatePropagation();if(e.type!=='click')nudge();}
 const open=t=>{const s=cur();return!(t instanceof Element)||!t.closest('button,input,select,label,[role=button]')||!!t.closest(FREE)||!!s.allow&&!!t.closest(s.allow);};
 addEventListener('pointerdown',e=>{if(busy()&&!open(e.target))stop(e);},true);
 addEventListener('click',e=>{if(!busy())return;if(!open(e.target))return stop(e);const s=cur();if(s.click&&e.target.closest(s.click))ok=true;},true);
 addEventListener('keydown',e=>{
  if(!busy())return;const k=e.code,s=cur();
  if((/^(Digit\d|KeyC)$/.test(k)||phase==='battle'&&!cine.on&&/^Key[WASD]$/.test(k)||k==='Space'&&phase==='battle'&&!(e.target.closest&&e.target.closest('button')))&&!(s.keys&&s.keys.test(k)))return stop(e);
  if((e.key==='Enter'||e.key===' ')&&!open(e.target))stop(e);
 },true);

 /* ---------- ให้ game.js เรียก ---------- */
 const api={
  /* เวลาในสนามเดินหรือไม่ */
  get live(){if(quiet)return true;const s=cur();return!!s&&!!s.live;},
  enemy:drillArmy,step,
  prep(){i=-1;pop=null;quiet=false;seen=new Set();toReserve=false;go(0);},
  battle(){pop=null;quiet=false;go(0);},
  leave(){drill=null;quiet=false;pop=null;i=-1;box.hidden=spot.hidden=true;document.body.classList.remove('drill');if(oldPick!==null)factionPick=oldPick;oldPick=null;},
  /* หน้าสรุปผล: บอกว่ารอบจริงได้อะไร แทนผลตอบแทน */
  report(win){
   const B=GachaConfig.battle,P=GachaConfig.xp,C=GachaConfig.contract;box.hidden=spot.hidden=true;
   $('sub').textContent=win?'ฝึกจบแล้ว พร้อมรบจริง':'ยังไม่ผ่าน ลองฝึกอีกครั้งได้';
   $('gain').replaceChildren(el('span','dim','รอบฝึกไม่มีผลต่อ XP เงิน หรือสัญญา'));
   $('gainhint').textContent=`แมตช์จัดอันดับและจับคู่กับคน ชนะได้เงิน ${B.win.cash} กับ ${P.win} XP แพ้ได้เงิน ${B.lose.cash} กับ ${P.lose} XP รบกับบอตไว้ทดสอบทีม ไม่มีรางวัล · เงินใช้ซื้อตั๋วสุ่มทหารและจ่ายเงินเดือน ทหาร T2 ขึ้นไปมีสัญญาคนละ ${C.free} แมตช์`;
  }
 };
 function start(){
  if(net)return;if(!drill)oldPick=factionPick;drill=api;factionPick='mix';document.body.classList.add('drill');store('guided',true);sfx('confirm');
  beginPrep('cap','att',MAPS[0].id);
 }
 $('mdrill').onclick=start;
 return{start};
})();
