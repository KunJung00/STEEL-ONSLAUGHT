'use strict';
/* หน้าแรงค์: ภาพรวม ตารางอันดับ ประวัติแมตช์ ของรางวัล และฤดูกาล รวมถึงรูปประจำตัวและแถบ RP ที่หน้าอื่นใช้ร่วมกัน
   RP ทุกตัวมาจากเซิร์ฟเวอร์ หน้านี้แสดงผลและส่งคำขอเท่านั้น */
const RankUI=(()=>{
 const{fmt}=GachaUI,C=RankConfig,TABS=[['view','ภาพรวม','star'],['board','ตารางอันดับ','list'],['games','ประวัติแมตช์','swords'],['gifts','รางวัลแรงค์','gem'],['season','ฤดูกาล','clock']];
 let tab='view',turn=0,scope='global',page=0,place=null;
 const btn=(cls,ic,text,fn)=>{const b=el('button','btn '+cls,ic&&icon(ic),el('span','',text));b.type='button';b.onclick=fn;return b;};
 const mine=()=>Account.state().rank,now=()=>Date.now(),signed=n=>(n>0?'+':n<0?'−':'±')+Math.abs(n);
 const stepOf=r=>RankCore.placed(r)?RankCore.of(r.rp):null;
 const colors=(e,c)=>{c.forEach((v,i)=>e.style.setProperty('--r'+(i+1),v));return e;};
 const day=t=>new Date(t).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'}),mmss=s=>`${s/60|0}:${String(s%60).padStart(2,'0')}`;
 const left=ms=>{const m=Math.max(0,Math.floor(ms/6e4)),d=m/1440|0,h=(m/60|0)%24;return d?`${d} วัน ${h} ชม.`:h?`${h} ชม. ${m%60} นาที`:`${m%60} นาที`;};
 const divIn=id=>{const m=/-(\d+)$/.exec(id||'');return m&&C.divisions[+m[1]]?C.divisions[+m[1]]:null;};

 /* ---------- ชิ้นส่วนที่ใช้ร่วมกัน ---------- */
 /* รูปประจำตัวพร้อมกรอบที่ใส่อยู่ */
 function avatar(look,cls=''){const u=GachaCore.avatarOf(look),d=divIn(look&&look.frame),e=el('span','rava '+cls,portrait(u.id));if(d){colors(e,d.c);e.classList.add('framed');if(+look.frame.slice(6)>=5)e.classList.add('winged');}return e;}
 const glow=(e,look)=>{if(divIn(look&&look.fx))e.classList.add('fx');return e;};
 function emblem(i,cls='',look=null){const e=RankArt.insignia(i,cls);if(i>=0)colors(e,RankCore.at(i).c);return look?glow(e,look):e;}
 /* ตราและชื่อยศปัจจุบัน */
 function badge(){const s=Account.state(),k=stepOf(s.rank);return el('div','rbadge',emblem(k?k.i:-1,'',s.look),el('b','',k?k.n:'ยังไม่จัดอันดับ'),el('span','num',k?`${fmt(s.rank.rp)} RP`:`นัดจัดอันดับ ${s.rank.n}/${C.placement.games}`));}
 /* แถบความคืบหน้าไปขั้นถัดไป หรือจำนวนนัดจัดอันดับ */
 function progress(r){
  const k=stepOf(r),f=el('i'),bar=el('div','seg gold rbar',f);let a,b;
  if(!k){f.style.width=r.n/C.placement.games*100+'%';a='นัดจัดอันดับ';b=`${r.n} / ${C.placement.games}`;}
  else if(k.next===null){f.style.width='100%';a='ยศสูงสุดแล้ว';b=`${fmt(r.rp)} RP`;}
  else{f.style.width=(r.rp-k.floor)/(k.next-k.floor)*100+'%';a='ขั้นถัดไป '+RankCore.at(k.i+1).n;b=`${fmt(r.rp-k.floor)} / ${fmt(k.next-k.floor)}`;}
  if(k){colors(bar,k.c);bar.classList.add('own');}return el('div','rprog',bar,el('div','',el('span','',a),el('b','num',b)));
 }

 /* ---------- สถานะโหลด ผิดพลาด และว่าง ---------- */
 const loading=n=>el('div','rload',...Array.from({length:n},()=>el('i')));
 const failed=(e,again)=>{const p=el('p','bad',e.message);p.setAttribute('role','alert');return el('div','rempty',p,btn('','rr','ลองใหม่',again));};
 const empty=(ic,t,b)=>el('div','rempty',icon(ic,'big'),el('p','',t),b);
 const login=t=>Account.can?empty('lock',t,btn('gold','star','เข้าสู่ระบบหรือสมัคร',()=>AccountUI.open())):empty('lock','เปิดเกมจากเว็บและเข้าสู่ระบบเพื่อเล่นแรงค์');
 /* อ่านจากเซิร์ฟเวอร์แล้ววาด ผลที่มาช้าหลังเปลี่ยนหน้าไปแล้วไม่ใช้ */
 async function fill(box,rows,get,draw){const my=turn;box.replaceChildren(loading(rows));box.setAttribute('aria-busy','true');try{const d=await get();if(my===turn)box.replaceChildren(...draw(d));}catch(e){if(my===turn)box.replaceChildren(failed(e,()=>fill(box,rows,get,draw)));}if(my===turn)box.removeAttribute('aria-busy');}
 const pager=(d,go)=>{if(d.pages<2)return null;const a=btn('sm','prev','ก่อนหน้า',()=>go(d.page-1)),b=btn('sm','play','ถัดไป',()=>go(d.page+1));a.disabled=d.page<=0;b.disabled=d.page>=d.pages-1;return el('div','rpager',a,el('span','num',`${d.page+1} / ${d.pages}`),b);};

 /* ---------- ภาพรวม ---------- */
 const VIEW={
  view(){
   const s=Account.state(),r=s.rank,k=stepOf(r),st=RankCore.stats(r),q=Online.state,p=RankCore.pending(r);
   const find=btn('gold rfind','swords',q.on&&q.ranked?'กำลังค้นหาคู่ · ดูสถานะ':'หาคู่จัดอันดับ',()=>Online.ranked()),cell=(v,n,c='')=>el('div',c,el('b','num',v),el('small','',n));
   const box=[el('div','rhero',emblem(k?k.i:-1,'big',s.look),el('div','rinfo',
     el('small','rth',k?k.th:'ฤดูกาล '+r.season),el('h2','',k?k.n:'ยังไม่จัดอันดับ'),
     el('b','num rrp',k?`${fmt(r.rp)} RP`:`อีก ${C.placement.games-r.n} นัดจะได้ยศ`),progress(r),
     r.shield>0&&el('p','rshield',icon('shield'),`กันตกขั้นอีก ${r.shield} นัด`),
     p&&btn('gold','up','ดูฉากเลื่อนยศ',()=>Promotion.play(p[0],p[1])))),
    el('div','rcells',cell(st.rate===null?'–':st.rate+'%','อัตราชนะ'),cell(fmt(st.all),'แมตช์ทั้งหมด'),cell(fmt(r.w),'ชนะ','good'),cell(fmt(r.l),'แพ้','bad'),cell(fmt(r.streak),'ชนะติดกัน','goldt')),
    Account.name?find:login('แมตช์จัดอันดับต้องมีบัญชี เพื่อให้เซิร์ฟเวอร์เก็บ RP ของคุณ')];
   const P=C.points,d=el('details','rrules',el('summary','','วิธีคิด RP'),el('ul','',
    el('li','',`ชนะ ${signed(P.win)} แพ้ ${signed(P.loss)} เสมอ 0 ปรับตามยศคู่ต่อสู้ขั้นละ ${C.skill.per} RP ไม่เกิน ${C.skill.max}`),
    el('li','',`ฝ่ายบุกที่เดิมพันแล้วเข้าช่วงต่อเวลา ชนะได้เพิ่ม ${P.betWin} แพ้เสียเพิ่ม ${-P.betLoss}`),
    el('li','',`${C.placement.games} นัดแรกของฤดูกาลใช้จัดยศเริ่มต้น ผู้เล่นใหม่เริ่มได้สูงสุดที่ ${RankCore.of(C.placement.table[C.placement.games]).n}`),
    el('li','',`เลื่อนขั้นแล้ว ${C.shield} นัดถัดไป RP จะไม่ต่ำกว่าขั้นใหม่ พ้นจากนั้น RP ต่ำกว่าเกณฑ์จะตกขั้น`),
    el('li','','ออกหรือหลุดเกิน 30 วินาทีระหว่างรบนับเป็นแพ้ เซิร์ฟเวอร์เป็นคนจำลองการรบและคิด RP'),
    el('li','',`RP ได้จากแมตช์จัดอันดับเท่านั้น เจอคนเดิมได้ไม่เกินวันละ ${GachaConfig.repeat.rank} นัด และไม่จับคู่คนที่ใช้เน็ตเดียวกัน`)));
   return[...box,el('h3','','ยศทั้งหมด'),ladder(k?k.i:-1),d];
  },

  /* ---------- ตารางอันดับ ---------- */
  board(){
   if(!Account.can)return[login('')];
   const s=Account.state(),box=el('div','rtable'),tabs=el('div','tabs',...[['global','ทั้งหมด'],['friends','เพื่อน'],['region','ภูมิภาค']].map(([k,n])=>{const b=btn(k===scope?'on':'','',n,()=>{scope=k;page=0;sfx('click');draw();});b.setAttribute('aria-pressed',k===scope);return b;}));
   const out=[tabs];if(scope==='friends'){if(!Account.name)return[tabs,login('เข้าสู่ระบบเพื่อดูอันดับเพื่อน')];out.push(friends());}
   if(scope==='region'){const pick=place||s.look.region||'bkk',sel=el('select','txt',...Object.entries(C.regions).map(([k,n])=>{const o=el('option','',n);o.value=k;return o;}));sel.value=place=pick;sel.setAttribute('aria-label','ภูมิภาค');sel.onchange=()=>{place=sel.value;page=0;draw();};
    const join=btn('sm','flag',s.look.region===pick?'ภูมิภาคของคุณ':'ตั้งเป็นภูมิภาคของฉัน',async()=>{join.disabled=true;try{await Account.request('look',{region:place});sfx('confirm');draw();}catch(e){sfx('error');join.lastChild.textContent=e.message;}});join.disabled=!Account.name||s.look.region===pick;out.push(el('div','rregion',sel,join));}
   const go=n=>{page=n;sfx('click');load();$('rkbody').scrollTop=0;},load=()=>fill(box,8,()=>Account.board({scope,page,...(scope==='region'?{region:place}:{})}),d=>boardRows(d,go));load();return[...out,box];
  },

  /* ---------- ประวัติแมตช์ ---------- */
  games(){
   if(!Account.name)return[login('เข้าสู่ระบบเพื่อดูประวัติแมตช์จัดอันดับ')];const box=el('div','rgames');let n=0;
   const load=()=>fill(box,6,()=>Account.games(n),d=>!d.rows.length?[empty('swords','ยังไม่มีแมตช์จัดอันดับ',btn('gold','swords','หาคู่จัดอันดับ',()=>Online.ranked()))]:[...d.rows.map(game),pager(d,i=>{n=i;load();$('rkbody').scrollTop=0;})].filter(Boolean));load();return[box];
  },

  /* ---------- ของรางวัล ---------- */
  gifts(){
   const s=Account.state(),r=s.rank,out=[el('p','hint','ของตกแต่งโปรไฟล์ ไม่มีผลต่อการรบ ปลดล็อกถาวรตามยศสูงสุดที่เคยถึง แตะเพื่อใส่หรือถอด')],note=el('p','bad ferr');note.setAttribute('role','alert');out.push(note);
   const put=(kind,id)=>async e=>{const b=e.currentTarget;b.disabled=true;try{await Account.request('look',{[kind]:s.look[kind]===id?'':id});sfx('confirm');draw(true);}catch(x){b.disabled=false;note.textContent=x.message;sfx('error');}};
   const card=(x,art,why)=>{const ok=RankCore.has(r,x.id),on=ok&&s.look[x.kind]===x.id,b=colors(el('button','rgift'+(on?' on':'')+(ok?'':' locked'),art,el('b','',x.n),el('small','',ok?on?'ใช้อยู่':'ปลดล็อกแล้ว':icon('lock'),!ok&&why)),C.divisions[x.div]?.c||C.divisions[7].c);b.disabled=!ok;b.setAttribute('aria-pressed',on);b.onclick=put(x.kind,x.id);return b;};
   for(const[kind,n]of C.rewards){const L=RankCore.REWARDS.filter(x=>x.kind===kind);
    out.push(el('h3','',n),el('div','rgifts',...L.map(x=>card(x,kind==='frame'?avatar({...s.look,frame:x.id},'big'):kind==='banner'?strip(x.id,'show'):emblem(x.div*3+2,'mid fx'),`ถึงยศ ${C.divisions[x.div].n}`))));}
   const M=r.past.filter(p=>p.i>=0).map(p=>({id:'medal-'+p.s,kind:'medal',div:p.i/3|0,n:`เหรียญฤดูกาล ${p.s}`,i:p.i}));
   out.push(el('h3','','เหรียญฤดูกาล'),M.length?el('div','rgifts',...M.map(x=>card(x,emblem(x.i,'mid'),''))):el('p','hint',`จบฤดูกาลโดยมียศแล้วจะได้เหรียญของฤดูกาลนั้น ฤดูกาลนี้จบ ${day(RankCore.endsAt(r.season))}`));
   if(r.top>=0)out.push(el('div','row',btn('','film','ดูฉากเลื่อนยศอีกครั้ง',()=>Promotion.play(r.top>2?(r.top/3|0)*3-1:-1,r.top,true))));
   return out;
  },

  /* ---------- ฤดูกาล ---------- */
  season(){
   const r=mine(),n=r.season,a=RankCore.startsAt(n),z=RankCore.endsAt(n),t=now(),f=el('i'),clock=el('b','num rcount',left(z-t));f.style.width=clamp((t-a)/(z-a),0,1)*100+'%';clock.id='rclock';
   const box=el('div','rtable'),k=stepOf(r),out=[el('div','rseasonbox',el('small','',`ฤดูกาลที่ ${n}`),clock,el('div','seg gold rbar',f),el('div','rdates',el('span','',day(a)),el('span','',day(z)))),
    el('ul','rnotes',el('li','',`จบฤดูกาลแล้ว RP ${Math.round(C.season.keep*100)}% เป็นฐานของฤดูกาลถัดไป และต้องเล่นนัดจัดอันดับ ${C.placement.games} นัดใหม่`),el('li','',k?`ถ้าจบตอนนี้ คุณได้เหรียญฤดูกาล ${n} ระดับ ${k.n}`:`จัดอันดับให้ครบก่อนจบฤดูกาล จะได้เหรียญฤดูกาล ${n}`),el('li','','กรอบ ธง และตราที่ปลดล็อกแล้วไม่หายเมื่อเปลี่ยนฤดูกาล')),el('h3','','อันดับต้นของฤดูกาล'),box];
   if(Account.can)fill(box,3,()=>Account.board({scope:'global',page:0}),d=>boardRows({...d,rows:d.rows.slice(0,5),pages:1}));else box.replaceChildren(el('p','hint','เปิดเกมจากเว็บเพื่อดูอันดับ'));
   out.push(el('h3','','ฤดูกาลที่ผ่านมา'),r.past.length?el('div','rpast',...r.past.map(p=>el('div','',emblem(p.i,'sm'),el('span','',el('b','',`ฤดูกาล ${p.s}`),el('small','',p.i<0?'จัดอันดับไม่ครบ':RankCore.at(p.i).n)),el('span','num',`${fmt(p.rp)} RP`),el('small','num',`ชนะ ${p.w} แพ้ ${p.l}`)))):el('p','hint','ยังไม่มี นี่คือฤดูกาลแรกของคุณ'));
   return out;
  }
 };
 /* แถบ 24 ขั้น แยกตามชั้น */
 function ladder(i){return el('div','rladder',...C.divisions.map((d,n)=>{const e=colors(el('div',i>=0&&(i/3|0)===n?'on':i>=0&&n<(i/3|0)?'past':'',emblem(n*3+2,'mid'),el('b','',d.n),el('small','',d.th),el('span','rsubs',...C.subs.map((s,k)=>el('i',i===n*3+k?'on':i>=n*3+k?'past':'',s))),el('small','num',`${fmt(RankCore.FLOOR[n*3])} RP`)),d.c);return e;}));}
 const strip=(id,cls='')=>{const d=divIn(id),e=el('span','rstrip '+cls);if(d){colors(e,d.c);e.append(emblem(+id.split('-')[1]*3,'sm'));}return e;};
 function boardRows(d,go){
  if(place===null&&d.region)place=d.region;
  if(!d.rows.length)return[empty('list',scope==='friends'?'เพื่อนยังไม่มีใครขึ้นตาราง':'ยังไม่มีใครจัดอันดับครบในฤดูกาลนี้')];
  const row=p=>{const k=RankCore.of(p.rp),n=p.wins+p.losses,e=el('div','rrow'+(p.me?' me':'')+(p.place<4?' p'+p.place:''),el('b','num rpl',String(p.place)),avatar(p.look),el('span','rwho',el('b','',p.name),el('small','',k.n)),emblem(k.i,'sm',p.look),el('span','num rpt',fmt(p.rp),el('small','','RP')),el('span','num rwr',n?Math.round(p.wins/n*100)+'%':'–'));if(divIn(p.look&&p.look.banner)){colors(e,divIn(p.look.banner).c);e.classList.add('flagged');}return e;};
  const out=[el('div','rrow head',el('span','','#'),el('span'),el('span','','ผู้เล่น'),el('span'),el('span','','RP'),el('span','','ชนะ')),...d.rows.map(row)];if(go){const p=pager(d,go);if(p)out.push(p);
   if(d.me&&!d.rows.some(x=>x.me))out.unshift(el('div','rmine',`คุณอยู่อันดับ ${fmt(d.me.place)} · ${fmt(d.me.rp)} RP`,btn('sm','select','ไปที่อันดับของฉัน',()=>go(d.me.page))));}
  return out;
 }
 function friends(){
  const i=el('input','txt'),b=btn('','plus','เพิ่ม'),msg=el('small','dim'),list=el('div','chips'),f=el('form','rfriend',i,b);b.type='submit';b.onclick=null;Object.assign(i,{maxLength:16,required:true,placeholder:'ชื่อผู้เล่น',autocomplete:'off'});i.setAttribute('aria-label','ชื่อเพื่อนที่จะเพิ่ม');msg.setAttribute('role','status');
  const my=turn,show=async()=>{try{const d=await Account.friends();if(my!==turn)return;list.replaceChildren(...d.friends.map(n=>{const c=el('button','chip',n,icon('x'));c.setAttribute('aria-label','เอา '+n+' ออกจากเพื่อน');c.onclick=()=>send(n,true);return c;}));}catch(e){msg.textContent=e.message;}};
  const send=async(n,off)=>{b.disabled=true;try{await Account.friend(n,off);sfx('confirm');if(my===turn)draw();}catch(e){sfx('error');msg.textContent=e.message;msg.className='bad';b.disabled=false;}};
  f.onsubmit=e=>{e.preventDefault();send(i.value.trim(),false);};show();return el('div','rfriends',f,msg,list);
 }
 const RESULT={win:['ชนะ','win'],loss:['แพ้','loss'],draw:['เสมอ','draw']};
 function game(g){const[n,c]=RESULT[g.result]||RESULT.draw,m=MAPS.find(m=>m.id===g.map);return el('div','rgame '+c,el('b','rres',n),el('span','rwho',el('b','',g.foe||'ผู้เล่นที่ลบบัญชีแล้ว'),el('small','',`${g.team==='mix'?'ผสม':g.team} · ${m?m.th:'-'} · ${mmss(g.secs)}`)),el('span','num rdelta',g.placing?'จัดอันดับ':`${signed(g.delta)} RP`),el('small','dim',new Date(g.at).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})));}

 /* ---------- หน้าจอ ---------- */
 $('rtabs').replaceChildren(...TABS.map(([k,n,ic])=>{const b=btn('',ic,n,()=>{if(tab===k)return;tab=k;page=0;sfx('click');draw();});b.dataset.k=k;return b;}));
 function draw(keep){turn++;const y=keep===true?$('rkbody').scrollTop:0;for(const b of $('rtabs').children){b.classList.toggle('on',b.dataset.k===tab);b.setAttribute('aria-current',b.dataset.k===tab?'page':'false');}$('rseason').textContent=`ฤดูกาล ${mine().season}`;$('rkbody').replaceChildren(...VIEW[tab]());$('rkbody').scrollTop=y;}
 const active=()=>nav[nav.length-1]==='rank';
 function open(t='view'){tab=t;page=0;draw();open_('rank');Account.sync();}
 Account.onchange(()=>{if(active()&&(tab==='view'||tab==='gifts'))draw(true);});
 setInterval(()=>{if(active()&&tab==='season'&&$('rclock'))$('rclock').textContent=left(RankCore.endsAt(mine().season)-now());},2e4);
 return{open,badge,avatar,emblem,progress,strip,stepOf,colors,left,signed,divIn,queue(){if(active()&&tab==='view')draw(true);}};
})();
