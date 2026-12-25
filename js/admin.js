'use strict';
/* หน้าผู้ดูแล: ภาพรวม ผู้เล่น ค่าของเกม และประวัติการแก้ไข  แสดงผลอย่างเดียว สิทธิ์และเงื่อนไขทั้งหมดตรวจที่ worker/admin.js
   ข้อความจากผู้เล่นใส่ด้วย textContent เสมอ */
(()=>{
 const $=id=>document.getElementById(id),el=(tag,cls,...kids)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids.filter(k=>k!==null&&k!==undefined&&k!==false&&k!==''));return e;};
 const btn=(text,fn,cls='')=>{const b=el('button','btn '+cls,text);b.type='button';b.onclick=fn;return b;};
 const fmt=n=>Number(n).toLocaleString('en-US'),pc=(a,b)=>b?Math.round(a/b*100)+'%':'-',CUR={gem:'เพชร',ticket:'ตั๋ว',token:'เหรียญแลก',cash:'เงิน'};
 const TZ={timeZone:'Asia/Bangkok'},day=t=>new Date(t).toLocaleDateString('th-TH',{...TZ,day:'numeric',month:'short'}),full=t=>new Date(t).toLocaleDateString('th-TH',{...TZ,day:'numeric',month:'short',year:'numeric'}),time=t=>new Date(t).toLocaleString('th-TH',{...TZ,day:'numeric',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'});
 const seen=d=>{const m=/^(\d+)-(\d+)-(\d+)$/.exec(d||'');return m?full(Date.UTC(m[1],m[2]-1,m[3])):'-';},mapOf=id=>MAPS.find(m=>m.id===id)?.th||id,teamOf=t=>t==='mix'?'ผสมเผ่า':t,mins=s=>`${s/60|0}:${String(Math.round(s)%60).padStart(2,'0')}`;
 let me=null,tab='home',turn=0,dirty=()=>false;

 /* ---------- ติดต่อเซิร์ฟเวอร์ ---------- */
 async function call(path,body){
  let r,d;try{r=await fetch('/api/'+path,{signal:AbortSignal.timeout(15000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});d=await r.json();}
  catch(e){throw new Error('ต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่');}
  if(r.ok)return d;if(r.status===401&&me){me=null;login('หมดเวลาผู้ดูแล กรุณาเข้าสู่ระบบอีกครั้ง');}throw Object.assign(new Error(d.error),{code:d.code});
 }
 let hide=0;function toast(text,err){const t=$('toast');t.textContent=text;t.className=err?'err':'';t.hidden=false;clearTimeout(hide);hide=setTimeout(()=>t.hidden=true,err?7000:3500);}
 /* กล่องยืนยัน run(form) ผิดพลาดแล้วกล่องยังเปิดอยู่ให้แก้ */
 function ask(title,kids,yes,run,cls='gold'){
  const d=$('ask'),err=el('p','bad'),go=el('button','btn '+cls,yes),f=el('form','',el('h2','',title),...kids,err,el('div','row',go,btn('ยกเลิก',()=>d.close())));err.setAttribute('role','alert');go.type='submit';
  f.onsubmit=async e=>{e.preventDefault();if(go.disabled)return;go.disabled=true;err.textContent='';try{await run(f);d.close();}catch(x){err.textContent=x.message;go.disabled=false;if(!me)d.close();}};
  d.replaceChildren(f);d.showModal();
 }
 const input=(name,type='text',more={})=>Object.assign(el('input','in'),{name,type,...more}),field=(label,i,hint)=>el('label','fld',label,i,hint&&el('small','dim',hint));

 /* ---------- ตารางและกราฟ ---------- */
 /* cols = [หัว, ฟังก์ชันอ่านค่า, คลาส] */
 function table(cols,rows,none='ยังไม่มีข้อมูล'){
  if(!rows.length)return el('p','dim',none);const th=c=>{const h=el('th',c[2]||'',c[0]);h.scope='col';return h;};
  return el('div','wrap',el('table','',el('thead','',el('tr','',...cols.map(th))),el('tbody','',...rows.map(r=>el('tr','',...cols.map(c=>el('td',c[2]||'',c[1](r))))))));
 }
 const pager=(d,go)=>d.pages>1&&el('div','row',Object.assign(btn('ก่อนหน้า',()=>go(d.page-1)),{disabled:d.page<1}),el('span','dim',`หน้า ${d.page+1} จาก ${d.pages}`),Object.assign(btn('ถัดไป',()=>go(d.page+1)),{disabled:d.page>=d.pages-1}));
 const card=(title,sub,...kids)=>el('section','card',el('div','',el('h2','',title),sub&&el('small','dim',sub)),...kids);
 function tip(e,text){
  const t=$('tip'),show=()=>{const r=e.getBoundingClientRect();t.textContent=text;t.hidden=false;t.style.left=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+r.width/2-t.offsetWidth/2))+'px';t.style.top=Math.max(8,r.top-t.offsetHeight-6)+'px';},off=()=>t.hidden=true;
  e.tabIndex=0;e.setAttribute('role','img');e.setAttribute('aria-label',text);e.onpointerenter=e.onfocus=show;e.onpointerleave=e.onblur=off;return e;
 }
 function columns(rows,unit){
  const max=Math.max(...rows.map(r=>r.n)),step=10**Math.floor(Math.log10(Math.max(1,max))),top=Math.max(2,[2,4,6,8,10].map(k=>k*step).find(v=>v>=max));
  return el('div','cols',el('div','ax num',...[top,top/2,0].map(v=>el('span','',fmt(v)))),el('div','plot',...rows.map(r=>{const u=el('u');u.style.height=r.n/top*100+'%';return tip(el('i','',u),`${day(r.at)}: ${fmt(r.n)} ${unit}`);})),el('div','days',el('span','',day(rows[0].at)),el('span','',day(rows[rows.length-1].at))));
 }
 /* rows = [ชื่อ, ความยาว, ค่าที่แสดง, คำอธิบายเมื่อชี้]  full = ความยาวเต็ม */
 const bars=(rows,full)=>rows.length?el('div','bars',...rows.map(([n,v,text,more])=>{const u=el('u'),w=el('span','',u);u.style.width=v/(full||Math.max(1,...rows.map(r=>r[1])))*100+'%';if(!v)u.style.minWidth=0;return el('div','',el('span','',n),tip(w,more),el('b','num',text));})):el('p','dim','ยังไม่มีแมตช์จัดอันดับในช่วงนี้');

 /* ---------- ภาพรวม ---------- */
 async function home(){
  const d=await call('admin/overview'),t=d.total,tile=(n,v,s)=>el('div','tile',el('span','',n),el('b','num',v),s&&el('small','',s)),sum=L=>L.reduce((a,r)=>a+r.n,0);
  return[el('div','row',el('h1','grow','ภาพรวม'),el('small','dim','ข้อมูลเมื่อ '+time(d.at)),btn('โหลดใหม่',()=>go('home'))),
   el('div','tiles',tile('ผู้เล่นทั้งหมด',fmt(t.players),`สมัครใหม่ 7 วัน ${fmt(t.fresh)}`),tile('ใช้งานวันนี้',fmt(t.today),`ใน 7 วัน ${fmt(t.week)}`),tile('แมตช์จัดอันดับ 14 วัน',fmt(sum(d.games)),`วันนี้ ${fmt(d.games[13].n)}`),tile('รอบที่เล่นกับคน',fmt(t.battles),'รวมทุกบัญชี สองคนนับสองรอบ'),tile('แชตรอตอบ',fmt(d.waiting),'ดูที่แท็บติดต่อเรา'),tile('รายงานแชต',fmt(d.reports),'รอตรวจ'),tile('ขอกู้บัญชี',fmt(d.rescues),'รอตรวจ'),tile('สุ่มทหารไปแล้ว',fmt(t.pulls),`เฉลี่ยคนละ ${fmt(Math.round(t.pulls/Math.max(1,t.players)))}`),tile('บัญชีที่ระงับ',fmt(t.banned))),
   el('div','two',card('ผู้เล่นสมัครใหม่ต่อวัน','14 วันล่าสุด',columns(d.joined,'คน')),card('แมตช์จัดอันดับต่อวัน','14 วันล่าสุด',columns(d.games,'แมตช์')),
    card('แผนที่ที่เล่น','จำนวนแมตช์จัดอันดับ 30 วันล่าสุด',bars(d.maps.map(m=>[mapOf(m.map),m.n,fmt(m.n),`${mapOf(m.map)}: ${fmt(m.n)} แมตช์ เฉลี่ย ${mins(m.secs)} นาที`]))),
    card('อัตราชนะตามเผ่า','แมตช์จัดอันดับ 30 วันล่าสุด ไม่นับเสมอ',bars(d.teams.map(x=>[teamOf(x.team),x.wins/x.n,pc(x.wins,x.n),`${teamOf(x.team)}: ชนะ ${fmt(x.wins)} จาก ${fmt(x.n)} ครั้งที่ใช้`]),1)),
    card('ผู้เล่นในแต่ละยศ',`ฤดูกาล ${d.season} เฉพาะคนที่จัดอันดับครบแล้ว`,bars(RankConfig.divisions.map((v,i)=>[v.n,d.division[i],fmt(d.division[i]),`${v.th}: ${fmt(d.division[i])} คน`]))),
    card('ของในกระเป๋าผู้เล่น','ยอดคงเหลือรวมทุกบัญชี',table([['ชนิด',k=>CUR[k]],['รวม',k=>fmt(t[k]),'r'],['เฉลี่ยต่อคน',k=>fmt(Math.round(t[k]/Math.max(1,t.players))),'r']],Object.keys(CUR)))),
   el('small','dim','"ใช้งาน" นับบัญชีที่สมัคร สุ่ม ซื้อ รับรางวัล หรือเล่นกับคนในวันนั้น ผู้เล่นแขกและการรบกับบอตไม่ส่งข้อมูลมาที่เซิร์ฟเวอร์ จึงไม่อยู่ในหน้านี้')];
 }

 /* ---------- ผู้เล่น ---------- */
 const ORDER={open:'รอชำระเงิน',paid:'จ่ายแล้ว ยังไม่ส่งเพชร',review:'ยอดไม่ตรง ต้องตรวจ',done:'สำเร็จ',failed:'ไม่สำเร็จ',cancelled:'ยกเลิก',expired:'หมดเวลา',refunded:'คืนเงินแล้ว'};
 const find={q:'',sort:'new',banned:'',page:0};
 const nameOf=p=>{const b=el('button','link',p.name);b.type='button';b.onclick=()=>go('player',p.id);return el('span','',b,p.admin?el('span','tag','ผู้ดูแล'):null,p.banned_at?el('span','tag red','ระงับ'):null);};
 async function players(){
  const d=await call('admin/players?'+new URLSearchParams(find)),q=input('q','search',{value:find.q,placeholder:'ค้นหาชื่อผู้เล่น',maxLength:16}),sort=el('select','in'),only=input('banned','checkbox',{checked:!!find.banned,className:''}),f=el('form','row',el('span','grow',q),el('span','',sort),el('label','row',only,'เฉพาะที่ระงับ'),btn('ค้นหา',null,'gold'));
  q.setAttribute('aria-label','ค้นหาชื่อผู้เล่น');sort.setAttribute('aria-label','เรียงตาม');for(const[v,n]of[['new','สมัครล่าสุด'],['old','สมัครก่อน'],['rp','RP มากสุด'],['battles','เล่นมากสุด'],['gem','เพชรมากสุด'],['cash','เงินมากสุด']])sort.append(Object.assign(el('option','',n),{value:v,selected:v===find.sort}));
  f.lastChild.type='submit';const run=()=>{Object.assign(find,{q:q.value.trim(),sort:sort.value,banned:only.checked?'1':'',page:0});go('players');};f.onsubmit=e=>{e.preventDefault();run();};sort.onchange=only.onchange=run;
  return[el('h1','','ผู้เล่น'),el('section','card',f,el('small','dim',`พบ ${fmt(d.total)} คน`),table([['ชื่อ',nameOf],['เลเวล',p=>fmt(p.lv),'r'],['RP',p=>fmt(p.rp||0),'r'],['รอบที่เล่น',p=>fmt(p.battles||0),'r'],['เพชร',p=>fmt(p.gem||0),'r'],['เงิน',p=>fmt(p.cash||0),'r'],['ใช้งานล่าสุด',p=>seen(p.day),'r'],['สมัคร',p=>full(p.created_at),'r']],d.rows,'ไม่พบผู้เล่นที่ตรงกับคำค้น'),pager(d,n=>{find.page=n;go('players');}))];
 }
 async function player(id){
  const p=await call('admin/player?id='+id),k=p.rank,act=(action,done,extra)=>async f=>{await call('admin/player',{id,action,...(f?extra(f):{})});toast(done);if(tab==='player')go('player',id);};
  const note=(hint)=>field('เหตุผล',input('note','text',{required:true,minLength:3,maxLength:200}),hint);
  const grant=()=>{const s=el('select','in');s.name='cur';for(const c in CUR)s.append(Object.assign(el('option','',`${CUR[c]} (มี ${fmt(p[c])})`),{value:c}));
   ask(`ปรับยอดของ ${p.name}`,[field('ชนิด',s),field('จำนวน',input('amount','number',{required:true,step:1}),'ใส่ค่าติดลบเพื่อหักออก'),note('เก็บในประวัติการแก้ไข ผู้เล่นไม่เห็น')],'บันทึก',act('grant','ปรับยอดแล้ว',f=>({cur:f.elements.cur.value,amount:+f.elements.amount.value,note:f.elements.note.value})));};
  const ban=()=>ask(`ระงับ ${p.name}`,[el('p','','ทุกเครื่องจะออกจากระบบทันที และชื่อจะหายจากตารางอันดับจนกว่าจะยกเลิก'),note('ผู้เล่นเห็นข้อความนี้ตอนเข้าสู่ระบบ')],'ระงับบัญชี',act('ban','ระงับบัญชีแล้ว',f=>({note:f.elements.note.value})),'red');
  const info=L=>el('dl','',...L.flatMap(([a,b])=>[el('dt','',a),el('dd','num',b)]));
  return[el('div','row',btn('กลับไปรายชื่อ',()=>go('players'))),el('div','row',el('h1','grow',p.name,p.admin?el('span','tag','ผู้ดูแล'):null,p.banned_at?el('span','tag red','ระงับ'):null),btn('แชตกับผู้เล่น',()=>go('chat',id)),btn('ปรับยอด',grant,'gold'),btn('ออกจากระบบทุกเครื่อง',()=>ask(`ให้ ${p.name} ออกจากระบบทุกเครื่อง`,[el('p','','ผู้เล่นเข้าสู่ระบบใหม่ได้ด้วยรหัสผ่านเดิม')],'ออกจากระบบ',act('kick','ออกจากระบบทุกเครื่องแล้ว',()=>({})))),
    p.banned_at?btn('ยกเลิกการระงับ',()=>ask(`ยกเลิกการระงับ ${p.name}`,[el('p','','ผู้เล่นจะเข้าสู่ระบบได้ตามปกติ')],'ยกเลิกการระงับ',act('unban','ยกเลิกการระงับแล้ว',()=>({})))):!p.admin&&btn('ระงับบัญชี',ban,'red')),
   p.banned_at?el('p','bad',`ระงับเมื่อ ${time(p.banned_at)} เหตุผล: ${p.ban_note}`):null,
   el('div','two',card('บัญชี','',info([['สมัคร',full(p.created_at)],['ใช้งานล่าสุด',seen(p.day)],['เครื่องที่ล็อกอินอยู่',fmt(p.devices)],['เลเวล',`${p.lv} (${fmt(p.xp)} XP)`],['รอบที่เล่นกับคน',fmt(p.battles)]])),
    card('กระเป๋าและคลัง','',info([...Object.keys(CUR).map(c=>[CUR[c],fmt(p[c])]),['เพชรจากการเติมที่เหลือ',fmt(p.gemPaid)],['ทหารที่สะสม',`${p.owned} / ${UNITS.length}`],['สุ่มไปแล้ว',fmt(p.pulls)]])),
    card('แรงค์ฤดูกาลนี้','',info([['ยศ',k.i<0?`จัดอันดับ ${k.n}/${RankConfig.placement.games}`:RankCore.at(k.i).n],['RP',fmt(k.rp)],['ชนะ / แพ้ / เสมอ',`${k.w} / ${k.l} / ${k.d}`]]))),
   card('แมตช์จัดอันดับล่าสุด','',table([['เวลา',m=>time(m.at)],['ผล',m=>({win:'ชนะ',loss:'แพ้',draw:'เสมอ'})[m.result]],['RP',m=>m.placing?'จัดอันดับ':(m.delta>0?'+':'')+m.delta,'r'],['คู่ต่อสู้',m=>m.foe||'บัญชีที่ลบแล้ว'],['แผนที่',m=>mapOf(m.map)],['เผ่า',m=>teamOf(m.team)],['เวลาที่ใช้',m=>mins(m.secs),'r']],p.games,'ยังไม่เคยเล่นแมตช์จัดอันดับ')),
   card('การเติมเพชร',p.buyer?`เดือนเกิด ${p.buyer.birth}${p.buyer.guardian?' มีรหัสผู้ปกครอง':''}`:'ยังไม่ได้บอกอายุ',el('div','',p.buyer&&btn('ล้างข้อมูลอายุและรหัสผู้ปกครอง',()=>ask(`ล้างข้อมูลอายุของ ${p.name}`,[el('p','','ใช้เมื่อใส่เดือนเกิดผิดหรือผู้ปกครองลืมรหัส ผู้เล่นต้องบอกใหม่ก่อนเติมครั้งต่อไป'),note('เก็บในประวัติการแก้ไข ผู้เล่นไม่เห็น')],'ล้างข้อมูล',act('buyer','ล้างข้อมูลแล้ว',f=>({note:f.elements.note.value})))),
    table([['เวลา',o=>time(o.at)],['เลขรายการ',o=>o.id],['แพ็ก',o=>o.name],['เพชร',o=>`${fmt(o.gem)}${o.bonus?' + '+fmt(o.bonus):''}`,'r'],['ราคา',o=>TopupCore.money(o.amount,o.currency),'r'],['ช่องทาง',o=>o.provider+(o.live?'':' (ทดสอบ)')],['สถานะ',o=>ORDER[o.status]||o.status],['',o=>['open','paid','expired','cancelled','failed'].includes(o.status)?btn('ตรวจซ้ำ',async()=>{try{const r=await call('admin/topup',{id:o.id});toast('สถานะ: '+ORDER[r.status]);if(tab==='player')go('player',id);}catch(e){toast(e.message,true);}}):'']],p.topups,'ยังไม่เคยเติมเพชร'))),
   card('สิ่งที่ผู้ดูแลทำกับบัญชีนี้','',logs(p.log,true))];
 }

 /* ---------- ติดต่อเรา ---------- */
 const CHAT={wait:'รอตอบ',answered:'ตอบแล้ว',closed:'ปิดแล้ว'},topicOf=k=>SupportCore.TOPICS[k]?.n||'ทีมงาน';let all='';
 async function support(page=0){
  const d=await call('admin/support?'+new URLSearchParams({page:page||0,all})),only=input('all','checkbox',{checked:!!all,className:''});only.onchange=()=>{all=only.checked?'1':'';go('support');};
  const open=r=>{const b=el('button','link',r.name);b.type='button';b.onclick=()=>go('chat',r.id);return b;};
  return[el('div','row',el('h1','grow','ติดต่อเรา'),el('label','row',only,'รวมเรื่องที่ตอบหรือปิดแล้ว'),btn('โหลดใหม่',()=>go('support',page))),el('div','row',el('small','dim grow',d.discord?'แจ้งเตือนทาง Discord เปิดอยู่':'ยังไม่ได้ตั้งแจ้งเตือนทาง Discord'),d.discord&&btn('ทดสอบแจ้งเตือน',async()=>{try{await call('admin/notify',{});toast('ส่งแล้ว ดูใน Discord');}catch(e){toast(e.message,true);}})),el('section','card',el('small','dim',`${fmt(d.total)} เรื่อง`),table([['ผู้เล่น',open],['สถานะ',r=>CHAT[r.status]],['หัวข้อ',r=>topicOf(r.topic)],['ข้อความล่าสุด',r=>(r.staff?'ทีมงาน: ':'')+r.text,'w'],['เวลา',r=>time(r.at)]],d.rows,all?'ยังไม่มีข้อความจากผู้เล่น':'ตอบครบทุกเรื่องแล้ว'),pager(d,n=>go('support',n)))];
 }
 async function chat(id){
  const d=await call('admin/chat?id='+id),t=Object.assign(el('textarea','in'),{maxLength:SupportCore.MAX,rows:4}),log=el('div','chat',...d.rows.map(m=>el('div',m.staff?'us':'',el('small','dim',`${m.staff?'ทีมงาน':d.name+' · '+topicOf(m.topic)} · ${time(m.at)}${m.staff&&m.id<=d.seen?' · อ่านแล้ว':''}`),el('p','',m.text),m.order&&el('small','','รายการ '+m.order)))),send=btn('ส่งคำตอบ',()=>act({text:t.value}),'gold');
  const act=async b=>{send.disabled=true;try{await call('admin/chat',{id,last:d.last,...b});dirty=()=>false;toast(b.close?'ปิดเรื่องแล้ว':'ส่งแล้ว');go('chat',id,true);}catch(e){toast(e.message,true);send.disabled=false;}};
  t.setAttribute('aria-label','คำตอบ');t.placeholder='พิมพ์คำตอบ ผู้เล่นเห็นในชื่อ "ทีมงาน"';dirty=()=>!!t.value.trim();requestAnimationFrame(()=>log.scrollTop=log.scrollHeight);
  return[el('div','row',btn('กลับไปรายการ',()=>go('support')),btn('โหลดใหม่',()=>go('chat',id))),el('div','row',el('h1','grow',d.name,d.status&&el('span','tag',CHAT[d.status])),btn('ดูบัญชีและรายการเติม',()=>go('player',id)),d.status&&d.status!=='closed'&&btn('ปิดเรื่อง',()=>act({close:true}))),el('section','card',d.rows.length?log:el('p','dim','ยังไม่มีข้อความ'),t,el('div','row',send,el('small','dim','ห้ามขอรหัสผ่าน รหัสกู้คืน หรือเลขบัตรจากผู้เล่น')))];
 }

 /* ---------- รายงานแชตและคำขอกู้บัญชี ---------- */
 const show={reports:'',rescues:''},who=(id,name)=>{const b=el('button','link',name);b.type='button';b.onclick=()=>go('player',id);return b;};
 const allBox=k=>{const i=input('all','checkbox',{checked:!!show[k],className:''});i.onchange=()=>{show[k]=i.checked?'1':'';go(k);};return el('label','row',i,'รวมเรื่องที่จบแล้ว');};
 async function reports(page=0){
  const d=await call('admin/reports?'+new URLSearchParams({page:page||0,all:show.reports}));
  const close=r=>btn('ตรวจแล้ว ปิดเรื่อง',async()=>{try{await call('admin/report',{id:r.id});toast('ปิดเรื่องแล้ว');go('reports',page,true);}catch(e){toast(e.message,true);}});
  return[el('div','row',el('h1','grow','รายงานแชต'),allBox('reports'),btn('โหลดใหม่',()=>go('reports',page))),el('p','dim','เห็นเฉพาะข้อความล่าสุดของคนที่ถูกรายงาน ต้องการระงับให้กดชื่อเพื่อเปิดหน้าผู้เล่น'),
   ...(d.rows.length?d.rows.map(r=>el('section','card',el('div','row',el('h2','grow',who(r.target_id,r.target),r.banned_at?el('span','tag red','ระงับ'):null),el('small','dim',`${time(r.at)} · รายงานโดย ${r.from||'บัญชีที่ลบแล้ว'} · ถูกรายงานจาก ${fmt(r.people)} คน`)),el('div','chat',...r.text.map(m=>el('div','',el('small','dim',time(m.at)),el('p','',m.text)))),r.closed_at?el('small','dim','ปิดเรื่องเมื่อ '+time(r.closed_at)):close(r))):[el('p','dim','ไม่มีรายงานที่รอตรวจ')]),pager(d,n=>go('reports',n))];
 }
 const RESCUE={wait:'รอตรวจ',approved:'อนุมัติแล้ว',done:'เปลี่ยนรหัสแล้ว',rejected:'ไม่อนุมัติ',cancelled:'เจ้าของยกเลิก',expired:'หมดอายุ'};
 async function rescues(page=0){
  const d=await call('admin/rescues?'+new URLSearchParams({page:page||0,all:show.rescues})),H=SocialCore.RECOVER.HOLD;
  const act=(r,action,title,yes,text,hint,cls)=>btn(yes,()=>ask(`${title} ${r.name}`,[el('p','',text),field('เหตุผล',input('note','text',{required:true,minLength:3,maxLength:200}),hint)],yes,async f=>{await call('admin/rescue',{id:r.id,action,note:f.elements.note.value});toast('บันทึกแล้ว');go('rescues',page,true);},cls),cls);
  return[el('div','row',el('h1','grow','ขอกู้บัญชี'),allBox('rescues'),btn('โหลดใหม่',()=>go('rescues',page))),el('p','dim',`เทียบหลักฐานกับข้อมูลจริงโดยกดชื่อผู้เล่น ชื่อ ยศ และรูปเป็นข้อมูลที่ใครก็เห็นในตารางอันดับ จึงใช้ยืนยันอย่างเดียวไม่ได้ อนุมัติแล้วรอ ${H} ชั่วโมงจึงมีผล`),
   ...(d.rows.length?d.rows.map(r=>el('section','card',el('div','row',el('h2','grow',who(r.player_id,r.name),el('span','tag',RESCUE[r.status])),el('small','dim',time(r.at))),el('small',r.known?'':'dim',r.known?'ส่งจากเครื่องที่ล็อกอินบัญชีนี้อยู่':'ส่งโดยไม่ได้ล็อกอิน'),el('div','chat',el('div','',el('p','',r.proof))),r.status==='approved'&&el('p','','มีผลได้ตั้งแต่ '+time(r.ready_at)),r.note&&el('small','dim','เหตุผล: '+r.note),
     el('div','row',r.status==='wait'&&act(r,'approve','อนุมัติให้','อนุมัติ',`ผู้ขอจะตั้งรหัสผ่านใหม่ได้หลัง ${H} ชั่วโมง และทุกเครื่องจะหลุด`,'เก็บในประวัติการแก้ไข','gold'),(r.status==='wait'||r.status==='approved')&&act(r,'reject','ไม่อนุมัติ','ไม่อนุมัติ','คำขอนี้จะจบทันที','ผู้ขอเห็นข้อความนี้ อย่าบอกว่าข้อมูลข้อไหนถูกหรือผิด','red')))):[el('p','dim','ไม่มีคำขอที่รอตรวจ')]),pager(d,n=>go('rescues',n))];
 }

 /* ---------- ค่าของเกม ---------- */
 const say=(f,v)=>f?f.type==='bool'?v?'เปิด':'ปิด':f.type==='text'?v?`"${v}"`:'(ว่าง)':`${Live.show(f,v)}${f.unit?' '+f.unit:''}`:String(v);
 async function settings(){
  const d=await call('admin/settings');Live.apply(d.rev,d.values);const base=Object.fromEntries(Object.keys(Live.DEF).map(p=>[p,Live.get(p)])),now={...base},R=new Map(),bar=el('div'),msg=el('p'),save=btn('บันทึก',confirm,'gold');bar.id='save';bar.append(msg,btn('ล้างที่แก้ไว้',()=>go('settings',0,true)),save);
  const changed=()=>Object.keys(now).filter(p=>now[p]!==base[p]);
  function draw(){
   const{errors}=Live.check(now),n=changed();for(const[p,r]of R){const e=errors[p]||'',f=Live.field(p);r.box.classList.toggle('on',now[p]!==base[p]);r.i.setAttribute('aria-invalid',!!e);r.hint.className=e?'bad':'dim';r.hint.textContent=e||(now[p]!==Live.DEF[p]?'ค่าเริ่มต้น '+say(f,Live.DEF[p]):'');r.reset.hidden=now[p]===Live.DEF[p];}
   const bad=Object.keys(errors).length;bar.hidden=!n.length;msg.textContent=`แก้ไว้ ${n.length} ค่า`+(bad?` มี ${bad} จุดที่ต้องแก้ก่อนบันทึก`:'');msg.className=bad?'bad':'';save.disabled=!!bad;
  }
  function confirm(){const L=changed();ask('บันทึกค่าของเกม',[el('p','','มีผลกับผู้เล่นทุกคนในราว 30 วินาที'),el('ul','',...L.map(p=>{const f=Live.field(p),g=Live.GROUPS.find(g=>g.f.includes(f));return el('li','',`${g.n} › ${f.n}: ${say(f,base[p])} → ${say(f,now[p])}`);}))],'บันทึกและใช้ทันที',async()=>{await call('admin/settings',{rev:d.rev,values:Live.check(now).values});toast('บันทึกแล้ว');go('settings',0,true);});}
  function row(f){
   const i=f.type==='text'?Object.assign(el('textarea','in'),{maxLength:f.max}):input('','number',{step:'any',min:Live.show(f,f.min),max:Live.show(f,f.max)}),hint=el('small');if(f.type==='bool'){i.type='checkbox';i.className='';}i.id=f.p;hint.id=f.p+'-hint';i.setAttribute('aria-describedby',hint.id);
   const write=()=>{const v=now[f.p];if(f.type==='bool')i.checked=v;else i.value=f.type==='text'?v:Live.show(f,v);},label=Object.assign(el('label','',f.n),{htmlFor:f.p}),reset=btn('ใช้ค่าเริ่มต้น',()=>{now[f.p]=Live.DEF[f.p];write();draw();});reset.className='link';
   i.oninput=()=>{now[f.p]=f.type==='bool'?i.checked:f.type==='text'?i.value:i.value.trim()===''?NaN:f.type==='pct'?+(+i.value/100).toFixed(8):+i.value;draw();};write();
   const box=el('div','set '+f.type,label,el('div','ctl',i,f.unit&&el('span','',f.unit)),hint,reset);R.set(f.p,{box,i,hint,reset});return box;
  }
  dirty=()=>changed().length>0;const out=[el('h1','','ค่าของเกม'),el('p','dim','ค่าทหาร แผนที่ และกติกาการรบแก้จากหน้านี้ไม่ได้ เพราะต้องทดสอบสมดุลและขึ้นเว็บใหม่ทั้งเกมกับเซิร์ฟเวอร์พร้อมกัน'),el('div','two',...Live.GROUPS.map(g=>card(g.n,g.d,el('div','',...g.f.map(row))))),bar];draw();return out;
 }

 /* ---------- ประวัติการแก้ไข ---------- */
 const ACT={report:()=>'ปิดรายงานแชต',rescueok:x=>`อนุมัติการกู้บัญชี เหตุผล: ${x.note}`,rescueno:x=>`ไม่อนุมัติการกู้บัญชี เหตุผล: ${x.note}`,chat:()=>'ตอบแชตของผู้เล่น',chatclose:()=>'ปิดเรื่องในแชต',grant:x=>`ปรับ${CUR[x.cur]} ${x.amount>0?'+':''}${fmt(x.amount)} เหลือ ${fmt(x.left)} เหตุผล: ${x.note}`,ban:x=>`ระงับบัญชี เหตุผล: ${x.note}`,unban:()=>'ยกเลิกการระงับ',kick:()=>'ให้ออกจากระบบทุกเครื่อง',buyer:x=>`ล้างข้อมูลอายุและรหัสผู้ปกครอง เหตุผล: ${x.note}`,settings:x=>Object.entries(x).map(([p,[a,b]])=>{const f=Live.field(p);return`${f?f.n:p}: ${say(f,a)} → ${say(f,b)}`;}).join(', ')};
 const logs=(rows,one)=>table([['เวลา',l=>time(l.at)],['ผู้ดูแล',l=>l.admin||'บัญชีที่ลบแล้ว'],...(one?[]:[['ผู้เล่น',l=>l.target||(l.action==='settings'?'-':'บัญชีที่ลบแล้ว')]]),['สิ่งที่ทำ',l=>(ACT[l.action]||(()=>l.action))(l.detail),'w']],rows,'ยังไม่มีการแก้ไข');
 async function history(page){const d=await call('admin/log?page='+(page||0));return[el('h1','','ประวัติการแก้ไข'),el('section','card',logs(d.rows),pager(d,n=>go('log',n)))];}

 /* ---------- เปลี่ยนหน้า ---------- */
 const PAGES={home,players,player,support,chat,reports,rescues,settings,log:history},TABS=[['home','ภาพรวม'],['players','ผู้เล่น'],['support','ติดต่อเรา'],['reports','รายงานแชต'],['rescues','กู้บัญชี'],['settings','ค่าของเกม'],['log','ประวัติการแก้ไข']];
 const leave=()=>!dirty()||confirm('มีค่าที่แก้ไว้และยังไม่ได้บันทึก ออกจากหน้านี้ไหม');
 async function go(to,arg,force){
  if(!force&&!leave())return;dirty=()=>false;const same=tab===to,n=++turn,main=$('main');tab=to;$('tip').hidden=true;
  $('tabs').replaceChildren(...TABS.map(([k,t])=>{const b=el('button','',t);b.type='button';if(k===to||k==='players'&&to==='player'||k==='support'&&to==='chat')b.setAttribute('aria-current','page');b.onclick=()=>go(k);return b;}));if(!same)main.replaceChildren(el('p','dim','กำลังโหลด…'));
  let out;try{out=await PAGES[to](arg);}catch(e){if(!me)return;out=[el('p','bad',e.message),btn('ลองใหม่',()=>go(to,arg,true))];}
  if(n===turn&&me){main.replaceChildren(...out.filter(Boolean));if(!same)scrollTo(0,0);}
 }
 function enter(d){me=d;$('who').replaceChildren(el('span','name dim',me.name),btn('ออก',async()=>{if(!leave())return;dirty=()=>false;try{await call('admin/logout',{});me=null;login();}catch(e){toast(e.message,true);}}));open_();}
 /* ลิงก์จาก Discord เป็น /admin#chat-เลขผู้เล่น หรือ #player-เลขผู้เล่น */
 function open_(){const m=/^#(chat|player|reports|rescues)-(\d{1,12})$/.exec(location.hash);if(m){window.history.replaceState(null,'',location.pathname);go(m[1],+m[2]);}else go('home',0,true);}
 addEventListener('hashchange',()=>{if(me&&/^#(chat|player|reports|rescues)-\d{1,12}$/.test(location.hash))open_();});
 function login(why=''){
  turn++;dirty=()=>false;if($('ask').open)$('ask').close();$('tabs').replaceChildren();$('who').replaceChildren();
  const err=el('p','bad',why),b=el('button','btn gold','เข้าสู่ระบบ'),f=el('form','',field('ชื่อผู้ใช้',input('user','text',{required:true,maxLength:16,autocomplete:'username'})),field('รหัสผ่าน',input('pass','password',{required:true,maxLength:128,autocomplete:'current-password'})),err,b);err.setAttribute('role','alert');b.type='submit';
  f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;const name=f.elements.user.value.trim();b.disabled=true;err.textContent='';b.textContent='กำลังตรวจสอบ…';try{enter(await call('admin/login',{name,key:await loginKey(name,f.elements.pass.value)}));}catch(x){err.textContent=x.message;b.disabled=false;b.textContent='เข้าสู่ระบบ';}};
  $('main').replaceChildren(el('section','card login',el('h1','','เข้าสู่ระบบผู้ดูแล'),el('p','dim','ใช้บัญชีเกมที่ได้รับสิทธิ์ผู้ดูแล'),f));
 }
 addEventListener('beforeunload',e=>{if(dirty())e.preventDefault();});
 if(location.protocol==='file:')$('main').replaceChildren(el('p','','หน้านี้ต้องเปิดผ่านเว็บ รัน npm run dev แล้วเปิด /admin'));
 else fetch('/api/admin/me').then(async r=>r.ok?enter(await r.json()):login()).catch(()=>login('ต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'));
})();
