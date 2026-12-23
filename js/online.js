'use strict';
/* เล่นกับคน: หน้าจับคู่และห้อง การเชื่อมต่อ และการเดินเวลาตามเซิร์ฟเวอร์ (worker/room.js)
   สองเครื่องจำลองการรบเดียวกันจาก seed กองทัพ และรายการคำสั่งชุดเดียวกัน เดินได้ไม่เกินก้าวที่เซิร์ฟเวอร์อนุญาต
   game.js เรียกผ่านตัวแปร net ซึ่งมีค่าเฉพาะตอนอยู่ในรอบที่เล่นกับคน */
const Online=(()=>{
 const now=()=>performance.now(),GIVE_UP=40e3,KEY=SAVE+':room',btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};
 /* view: home (เลือก), make (ตั้งค่าห้อง), wait (รอคู่), ready (จัดทัพเสร็จแล้ว) */
 let view='home',msg='',typed='',busy=false,since=0,finding='';
 /* ห้องที่อยู่ตอนนี้ {code, quick = มาจากคิว, ranked, heard = เซิร์ฟเวอร์ตอบแล้ว} และสายที่ใช้อยู่ */
 let room=null,ws=null,last=0,lostAt=0,again_=0;
 /* รอบปัจจุบัน: ข้อความ prep หรือ battle ล่าสุด บวกสถานะในเครื่อง */
 let M=null;
 const opts={map:'rand',type:'rand',side:'rand'};
 const remember=v=>{try{v?sessionStorage.setItem(KEY,JSON.stringify(v)):sessionStorage.removeItem(KEY);}catch(e){/* เก็บไม่ได้ก็แค่กลับเข้าห้องเองไม่ได้ */}};
 const top_=()=>nav[nav.length-1]==='online';

 /* ---------- การเชื่อมต่อ ---------- */
 function cut(){const w=ws;ws=null;if(w){w.onmessage=w.onclose=w.onerror=null;try{w.close();}catch(e){/* ปิดไปแล้ว */}}}
 const send=m=>{if(!ws||ws.readyState!==1)return false;ws.send(JSON.stringify(m));return true;};
 function connect(){
  cut();const w=ws=new WebSocket(`${location.origin.replace(/^http/,'ws')}/api/room?code=${room.code}&rules=${VERSUS.rules}${room.heard?'&back=1':''}`);last=now();
  w.onmessage=e=>{last=now();if(lostAt){lostAt=0;note();}if(e.data==='pong')return;const m=JSON.parse(e.data);if(room&&m.t!=='bye')room.heard=true;ON[m.t]?.(m);};
  w.onclose=w.onerror=()=>{if(ws===w)drop();};
 }
 /* สายหลุด: ต่อใหม่ทุก 1.5 วินาที จนเกินเวลาที่เซิร์ฟเวอร์รอ */
 function drop(){
  cut();if(!room)return;if(!lostAt)lostAt=now();
  if(M&&M.end)return closed();
  if(now()-lostAt>GIVE_UP)return over('หลุดการเชื่อมต่อนานเกินไป ถ้าการรบเริ่มแล้วจะนับเป็นแพ้');
  note();clearTimeout(again_);again_=setTimeout(()=>room&&!ws&&connect(),1500);
 }
 setInterval(()=>{
  if(!room)return;if(view==='wait'&&!M&&!room.quick&&!top_())return leave(); /* ปิดหน้ารอเพื่อนด้วย Esc ส่วนคิวค้นหาต่อระหว่างดูเมนูอื่น */
  if(ws&&now()-last>(M&&M.setup&&!M.end?7e3:2e4))return drop();if(ws&&ws.readyState===1)ws.send('ping');if(M)note();else if(view==='wait'&&top_())clock();
 },4000);
 setInterval(()=>{if(room&&view==='wait'&&!M)clock();},1000);
 const queued=()=>!!room&&room.quick&&view==='wait'&&!M;
 function leave(){send({t:'quit'});forget();}
 function forget(){clearTimeout(again_);cut();room=M=null;lostAt=0;remember(null);note();if(view==='wait'||view==='ready')view='home';}
 /* จบเพราะห้องปิดหรือต่อไม่ได้: กลับไปหน้าเลือกพร้อมบอกเหตุผล */
 function over(why){const inside=!!M;forget();msg=why;view='home';if(inside){setNet(null);mainMenu();nav.push('mode','online');showNav();sfx('error');Account.sync();}if(top_())draw();Menu.queue();}
 /* อีกฝ่ายออกหลังจบรบ: หน้าสรุปผลยังอยู่ แค่ขอเล่นอีกไม่ได้ */
 function closed(){clearTimeout(again_);cut();room=null;remember(null);if(M&&M.ranked)return;$('again').disabled=true;$('again').lastElementChild.textContent='อีกฝ่ายออกแล้ว';}

 /* ---------- เข้าห้อง ---------- */
 async function find(body){
  if(busy)return;busy=true;msg='';const line=body.mode==='quick'||body.mode==='ranked';finding=line?body.mode:'';draw();Menu.queue();
  try{await Account.sync();const r=await fetch('/api/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules:VERSUS.rules,...body}),signal:AbortSignal.timeout(15000)}).catch(()=>{throw new Error('ต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่');}),d=await r.json();
   if(!r.ok)throw new Error(d.error);busy=false;if(!(line?finding&&phase==='menu':top_()))return;room={code:d.code,quick:line,ranked:body.mode==='ranked',heard:false};if(view!=='wait')since=now();view='wait';connect();}
  catch(e){busy=false;msg=e.message;view=view==='wait'?'home':view;sfx('error');}
  finding='';draw();Menu.queue();
 }
 const quick=()=>find({mode:'quick'}),create=()=>find({mode:'create',...opts}),join=code=>find({mode:'join',code});

 /* ---------- ข้อความจากเซิร์ฟเวอร์ ---------- */
 const enterMatch=m=>{M={...m,log:[],limit:0,sent:!!m.ready,end:null};since=0;remember({code:room.code,quick:room.quick,ranked:room.ranked,who:Account.name});setNet(api);};
 const ON={
  wait(m){room.code=m.code;room.ranked=m.ranked;view='wait';since=Math.min(since||now(),now()-m.waited);draw();Menu.queue();},
  move(m){room={...room,code:m.code,heard:false};connect();},
  prep(m){
   const same=M&&M.round===m.round&&!M.setup,until=now()+m.left;
   if(same){M.until=until;M.foeReady=m.foeReady;if(M.sent&&!m.ready)submit();return;}
   Promotion.quit();GachaScreen.quit();enterMatch(m);Menu.queue();M.until=until;const my=M;withLand(m.type,m.map,()=>{if(M!==my)return;startPrep(m.type,m.side);if(M.sent)showReady();sfx('confirm');note();});
  },
  ready(){if(M){M.sent=true;showReady();}},
  deny(m){if(!M)return;M.sent=false;if(M.late)return leaveWith(m.why);view='home';if(phase==='prep'&&top_())resume();toast(m.why);},
  foe(m){if(!M)return;if(m.ready)M.foeReady=true;if(m.gone!==undefined)M.gone=m.gone?now()+m.gone:0;note();if(view==='ready'&&top_())draw();},
  battle(m){
   const gone=m.gone?now()+m.gone:0;
   if(M&&M.round===m.round&&M.setup){M.log=m.log;M.limit=m.n;M.gone=gone;return note();}
   const cold=!M||M.round!==m.round||phase!=='prep';if(cold)enterMatch(m);Object.assign(M,m,{limit:m.n,gone,end:null});const my=M;
   withLand(m.type,m.map,()=>{if(M!==my)return;if(cold||phase!=='prep')startPrep(m.type,m.side);army=m.setup[me];enemy=m.setup[foe];wager=m.setup.wager;view='home';nav.length=0;showNav();startBattle();Account.sync();note();});
  },
  t(m){if(!M||!M.setup)return;M.log.length=m.i;M.log.push(...m.c);M.limit=m.n;},
  end(m){
   remember(null);const win=m.winner===m.side;
   if(!M||M.round!==m.round||!M.setup){const g=m.gain;forget();if(net)setNet(null);Account.sync();msg=`รอบที่แล้วจบแล้ว ${win?'คุณชนะ':'คุณแพ้'}: ${m.why} (${g.rank?`${g.rank.delta<0?'−':'+'}${Math.abs(g.rank.delta)} RP · `:''}+${g.xp} XP)`;view='home';if(phase!=='menu'){mainMenu();nav.push('mode','online');showNav();}return draw();}
   if(!M.end){M.end=m;note();}if(m.again)ON.again();
  },
  again(){if(M&&M.end&&!M.asked)$('again').lastElementChild.textContent='อีกฝ่ายรออยู่ เล่นอีกครั้ง';},
  bye(m){
   if(M&&M.end)return closed();
   const q=room&&room.quick&&!M;if(q&&(m.code==='full'||m.code==='none')){const mode=room.ranked?'ranked':'quick';cut();room=null;return void find({mode});}
   over(m.why);
  }
 };
 const leaveWith=why=>{send({t:'quit'});over(why);};

 /* ---------- ให้ game.js เรียก ---------- */
 function submit(){return send({t:'ready',army,wager:me==='att'&&wager});}
 function showReady(){view='ready';draw();if(phase==='prep'&&!top_()){nav.length=0;open_('online');}}
 const api={
  get foe(){return M?M.foe:'';},get ranked(){return!!(M&&M.ranked);},get foeRank(){return M&&M.ranked?M.foeRank:null;},left:()=>M?Math.max(0,(M.until-now())/1000):0,
  ready(){if(M.sent)return showReady();if(!submit())return toast('ยังต่อเซิร์ฟเวอร์ไม่ได้ กำลังต่อใหม่');M.sent=true;showReady();},
  /* หมดเวลาจัดทัพ: ส่งเท่าที่วางไว้ */
  timeUp(){if(!M||M.sent||M.late)return;if(!placed())return leaveWith('หมดเวลาโดยไม่ได้วางทหาร ห้องปิดแล้ว ไม่มีใครเสียแต้ม');M.late=true;M.sent=true;submit();showReady();},
  start(){return Versus.start(M.setup);},
  /* เดินการจำลองตามเซิร์ฟเวอร์ ตามหลังมาก (เพิ่งกลับเข้ามา หรือสลับแท็บ) ให้เร่งจนทัน */
  advance(dt){
   const E=M.end;if(!G||G.over)return;
   if(E&&E.quit){end(G,E.winner,E.why);return;}
   const until=E?Math.max(M.limit,E.n):M.limit,go=()=>{Versus.step(G,M.log);if(G.over)settle();};
   if(until-G.n>40){const t=now();while(G.n<until&&!G.over&&now()-t<25)go();acc=0;seenBoom=G.booms.length;seenCall=(G.strikes.called||[]).length;}
   else{acc+=dt*(until-G.n>8?1.3:1);while(acc>=VERSUS.step&&G.n<until&&!G.over){go();acc-=VERSUS.step;}if(G.n>=until)acc=Math.min(acc,VERSUS.step);}
   if(E&&!G.over&&G.n>=E.n)end(G,E.winner,E.why);
  },
  /* รอผลจากเซิร์ฟเวอร์ก่อนขึ้นหน้าสรุป และใช้ผลนั้นเสมอ */
  done(){if(!M||!M.end)return false;G.winner=M.end.winner;G.why=M.end.why;return true;},
  async gain(){const g=M.end.gain;await Account.sync();if(M&&M.end&&(M.end.quit||M.ranked))closed();return g;},
  order(c){if(send({t:'order',c}))return true;toast('ยังต่อเซิร์ฟเวอร์ไม่ได้ กำลังต่อใหม่');return false;},
  again(){if(M&&M.ranked){mainMenu();return ranked();}if(!M||!room||M.asked||!send({t:'again'}))return;M.asked=true;$('again').disabled=true;$('again').lastElementChild.textContent='รออีกฝ่าย…';},
  /* บนจอเล็กแผงข่าวกรองบังแถบเตือน ช่วงจัดทัพจึงแจ้งในแผงนั้นแทน */
  news:()=>text()||'เล่นกับคนไม่มีข่าวกรอง ทั้งสองฝ่ายใช้งบเต็ม',leave
 };
 /* การรบจบในเครื่องนี้ ขอให้เซิร์ฟเวอร์จำลองซ้ำและตัดสิน */
 function settle(){if(!M.end)send({t:'over',n:G.n,hash:Versus.hash(G)});M.asks=now();note();}

 /* แถบเตือนใต้เวลา */
 const text=()=>!M||M.end?'':lostAt?'สายหลุด กำลังต่อใหม่…':G&&G.over?'กำลังรอผลจากเซิร์ฟเวอร์…':M.gone?`${M.foe} หลุด รอกลับมาไม่เกิน ${Math.max(0,Math.ceil((M.gone-now())/1000))} วินาที`:phase==='prep'&&M.foeReady?`${M.foe} จัดทัพเสร็จแล้ว`:'';
 function note(){
  const prep_=phase==='prep',e=$('netnote'),t=prep_?'':text();if(prep_&&net)$('intel').textContent=api.news();
  e.hidden=!t;if(e.textContent!==t)e.textContent=t;
  if(M&&!M.end&&G&&G.over&&M.asks&&now()-M.asks>6e3)settle(); /* รายงานหายระหว่างสายหลุด */
 }

 /* ---------- หน้าจอ ---------- */
 const mmss=s=>`${s/60|0}:${String((s|0)%60).padStart(2,'0')}`;
 function clock(){const e=$('oclock');if(e)e.textContent=mmss((now()-since)/1000);Menu.queue();}
 const pickRow=(title,k,list)=>{const b=el('div','pick'+(list.length===3?' three':''));choices(b,list,()=>opts[k],v=>opts[k]=v);return[el('b','',title),b];};
 function joinForm(){
  const i=el('input','txt'),go=el('button','btn',el('span','','เข้าห้อง')),f=el('form','ojoin',el('label','fld','มีรหัสห้องแล้ว',i),go);Object.assign(i,{maxLength:8,autocomplete:'off',required:true,value:typed,placeholder:'รหัส 5 ตัว'});i.autocapitalize='characters';i.spellcheck=false;go.type='submit';go.disabled=busy;
  i.oninput=()=>typed=i.value;f.onsubmit=e=>{e.preventDefault();join(i.value);};return f;
 }
 const clans=()=>{const fac=el('div','pick three');choices(fac,[['mix','ผสม','all'],...Object.keys(ROSTER).map(k=>[k,k,{Wolf:'range',Bear:'heart',Falcon:'speed',Cobra:'attack',Rhino:'shield'}[k]])],()=>factionPick,v=>{factionPick=v;factionTip();});return[el('b','','เผ่าของคุณ'),fac];};
 function home(){
  if(!Account.can)return[el('p','hint','เปิดเกมจากเว็บเพื่อเล่นกับคน ตอนนี้เล่นกับบอตได้')];
  if(!Account.name)return[el('p','hint','เล่นกับคนต้องมีบัญชี เพื่อเก็บผลและให้อีกฝ่ายเห็นชื่อ'),btn('gold','star','เข้าสู่ระบบหรือสมัคร',()=>AccountUI.open())];
  const q=btn('gold','swords','จับคู่เลย',quick),c=btn('','plus','สร้างห้องชวนเพื่อน',()=>{view='make';msg='';sfx('click');draw();});q.disabled=c.disabled=busy;
  return[...clans(),q,c,joinForm(),el('p','hint','ได้ XP และเงินเท่ากับเล่นกับบอต ใช้สัญญาทหารเหมือนกัน ไม่มีผลต่อแรงค์ ออกหรือหลุดเกิน 30 วินาทีระหว่างรบนับเป็นแพ้')];
 }
 function make(){
  const go=btn('gold','check','สร้างห้อง',create);go.disabled=busy;
  return[...pickRow('แผนที่','map',[...MAPS.map(m=>[m.id,m.th,{desert:'base',city:'grid',forest:'wide',port:'truck'}[m.id]]),['rand','สุ่ม','dice']]),
   ...pickRow('ประเภทภารกิจ','type',[...Object.entries(TYPES).map(([k,n])=>[k,n,{cap:'flag',base:'base',destroy:'attack',escort:'truck'}[k]]),['rand','สุ่ม','dice']]),
   ...pickRow('ฝ่ายของคุณ','side',[['att','ฝ่ายบุก','swords'],['def','ฝ่ายป้องกัน','shield'],['rand','สุ่ม','dice']]),go];
 }
 function waiting(){
  const t=el('span','num',mmss((now()-since)/1000));t.id='oclock';
  if(!room||room.quick){
   const rk=room?room.ranked:finding==='ranked',tip=rk?`ค้นหาคนที่ RP ใกล้กันก่อน แล้วขยายช่วงให้กว้างขึ้นเรื่อยๆ ครบ ${RankConfig.queue.any} วินาทีจับคู่กับทุกคน`:'ถ้ารอนาน แปลว่ายังไม่มีคนอื่นรออยู่ ลองชวนเพื่อนด้วยรหัสห้อง';
   return[el('div','owait'+(rk?' ranked':''),rk&&RankUI.badge(),el('b','','กำลังหาคู่ต่อสู้…'),el('i','sweep'),t,el('p','hint',tip)),...clans(),el('p','hint','เปลี่ยนเผ่าได้จนกว่าจะเจอคู่ ดูเมนูอื่นระหว่างรอได้ เจอคู่แล้วเกมพาไปจัดทัพเอง'),btn('','home','ค้นหาต่อเบื้องหลัง',back),btn('','x','ยกเลิกการค้นหา',stopWait)];
  }
  const link=`${location.origin}/?room=${room.code}`,copy=btn('gold','list','คัดลอกลิงก์ชวนเพื่อน',()=>navigator.clipboard.writeText(link).then(()=>{copy.lastChild.textContent='คัดลอกแล้ว ส่งให้เพื่อนได้เลย';sfx('confirm');},()=>{copy.lastChild.textContent=link;}));
  return[el('div','owait',el('b','','รหัสห้อง'),el('output','acode num ocode',room.code),el('p','','ส่งรหัสหรือลิงก์ให้เพื่อน การรบจะเริ่มเองเมื่อเพื่อนเข้ามา'),t),copy,btn('','x','ปิดห้อง',stopWait)];
 }
 const stopWait=()=>{const line=queued()||!!finding;leave();finding='';if(line&&top_())back();else sfx('back');draw();Menu.queue();};
 const readyView=()=>[el('div','owait',el('b','','จัดทัพเสร็จแล้ว'),el('p','',M&&M.foeReady?'กำลังเริ่มรบ…':`รอ ${M?M.foe:''} จัดทัพ`),el('p','hint','แก้กองทัพไม่ได้แล้ว ออกตอนนี้ไม่เสียอะไร')),btn('','exit','ออกจากห้อง',mainMenu)];
 function draw(){
  const L=(finding&&!room?waiting:{home,make,wait:waiting,ready:readyView}[view])(),e=msg?[el('p','bad',msg)]:[];if(e[0])e[0].setAttribute('role','alert');
  $('otitle').textContent=finding==='ranked'||room&&room.ranked&&view==='wait'?'แมตช์จัดอันดับ':{home:'เล่นกับคน',make:'สร้างห้อง',wait:room&&!room.quick?'รอเพื่อน':'จับคู่',ready:'รอเริ่มรบ'}[view];$('obody').replaceChildren(...e,...L);
 }
 $('oback').onclick=()=>{if(M&&phase==='prep')return mainMenu();if(view==='wait'&&!queued())return stopWait();if(view==='make'){view='home';msg='';sfx('back');return draw();}back();};
 function show(){msg='';if(view!=='wait')view='home';draw();if(!top_())open_('online');}
 /* จัดอันดับ: เข้าคิวทันที กดซ้ำระหว่างค้นหาคือเปิดหน้าสถานะ */
 function ranked(){
  if(!Account.name)return AccountUI.open();const other=room&&!room.ranked&&!M;if(other)leave();show();if(!room&&!busy)find({mode:'ranked'});
 }
 $('mhuman').onclick=show;Account.onchange(()=>{if(nav.includes('online')&&view==='home'&&!busy)draw();});

 /* โหลดหน้าใหม่ระหว่างรอบ: กลับเข้าห้องเดิม  ?room=รหัส มาจากลิงก์ชวนเพื่อน */
 function boot(){
  let p=null;try{p=JSON.parse(sessionStorage.getItem(KEY));}catch(e){/* ใช้ไม่ได้ก็ข้าม */}
  const q=QUERY.get('room');if(q)history.replaceState(null,'',location.pathname);
  if(p&&Account.name&&p.who===Account.name&&typeof p.code==='string'){nav.push('mode','online');showNav();room={code:p.code,quick:!!p.quick,ranked:!!p.ranked,heard:true};view='wait';since=now();connect();draw();$('otitle').textContent='กำลังกลับเข้าห้อง';}
  else if(q&&/^[A-Za-z2-9]{5}$/.test(q)){typed=q.toUpperCase();nav.push('mode','online');showNav();draw();if(Account.name)join(typed);}
 }
 if(GALLERY===null)scriptsReady.then(boot);
 return{show,ranked,
  /* สถานะคิวสำหรับปุ่มบนเมนู */
  get state(){return{on:queued()||!!finding,ranked:room?!!room.ranked:finding==='ranked',secs:room?(now()-since)/1000:0,msg:view==='home'?msg:''};},
  /* เริ่มรบกับบอตหรือฝึกเล่น: ออกจากคิว */
  leaveQueue(){finding='';if(queued())leave();}};
})();
