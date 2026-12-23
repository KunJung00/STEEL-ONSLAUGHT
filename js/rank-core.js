'use strict';
/* กติกาแรงค์: ยศ 24 ขั้น แต้ม RP นัดจัดอันดับ ฤดูกาล และของรางวัลตกแต่ง ใช้ร่วมกับเซิร์ฟเวอร์ ไม่แตะ DOM หรือ Three.js
   RP เปลี่ยนได้ทางเดียวคือ GachaCore.versus ซึ่ง worker/room.js เรียกหลังจำลองการรบซ้ำแล้ว เบราว์เซอร์สั่งเองไม่ได้ */
const RankConfig={
 /* 8 ชั้นจากต่ำไปสูง ชั้นละ 3 ขั้น  step = RP ต่อหนึ่งขั้น  c = สี [สว่าง, หลัก, เข้ม] */
 divisions:[
  {id:'recruit',n:'Recruit',th:'พลทหารใหม่',step:50,c:['#cfd6dc','#8b949c','#474e55']},
  {id:'private',n:'Private',th:'พลทหาร',step:60,c:['#c9cfa6','#7f8a55','#3f4729']},
  {id:'corporal',n:'Corporal',th:'สิบโท',step:70,c:['#b9f29a','#55a83e','#22521c']},
  {id:'sergeant',n:'Sergeant',th:'จ่าสิบเอก',step:90,c:['#c4e4fb','#4c8fc4','#1d456b']},
  {id:'lieutenant',n:'Lieutenant',th:'ร้อยโท',step:110,c:['#c9caff','#5c5fd6','#292b7a']},
  {id:'captain',n:'Captain',th:'ร้อยเอก',step:140,c:['#ecd6ff','#9a55dc','#492172']},
  {id:'major',n:'Major',th:'พันตรี',step:180,c:['#ffd9a0','#c9803a','#6b3a14']},
  {id:'general',n:'General',th:'พลเอก',step:240,c:['#fff2b8','#f0b62e','#8a5a0c']}
 ],
 subs:['III','II','I'],
 /* RP ต่อนัด  betWin/betLoss = ส่วนเพิ่มเมื่อฝ่ายบุกเดิมพันแล้วเข้าช่วงต่อเวลาหรือหมดเวลา  ชนะได้และแพ้เสียอย่างน้อย min */
 points:{win:25,loss:-20,draw:0,betWin:10,betLoss:-20,min:5},
 /* คู่ต่อสู้ยศสูงกว่าได้มากกว่าและเสียน้อยกว่า ขั้นละ per RP ไม่เกิน max */
 skill:{per:2,max:10},
 /* นัดจัดอันดับต้นฤดูกาล: ครบ games นัดจึงได้ยศ table[จำนวนที่ชนะ] = RP เริ่มต้น */
 placement:{games:5,table:[0,50,150,240,330,540]},
 /* หลังเลื่อนยศ RP จะไม่ต่ำกว่าขั้นใหม่ไปอีก shield นัด */
 shield:3,
 /* ฤดูกาลเริ่ม 24 ธ.ค. 2026 เวลาไทย ครบ days เริ่มฤดูกาลใหม่เอง  keep = สัดส่วน RP ที่ใช้เป็นฐานของฤดูกาลถัดไป  past = จำนวนฤดูกาลเก่าที่เก็บ */
 season:{epoch:Date.UTC(2026,11,23,17),days:84,keep:.6,past:12},
 /* จับคู่: เริ่มจากต่างกันไม่เกิน gap RP กว้างขึ้นวินาทีละ grow และไม่จำกัดเมื่อรอเกิน any วินาที */
 queue:{gap:150,grow:15,any:45},
 /* ของรางวัลตกแต่งตามชั้นสูงสุดที่เคยถึง ไม่มีผลต่อการรบ */
 rewards:[['frame','กรอบโปรไฟล์',0],['banner','ธงประจำตัว',0],['fx','ตราเรืองแสง',5]],
 regions:{bkk:'กรุงเทพฯ และปริมณฑล',central:'ภาคกลาง',north:'ภาคเหนือ',isan:'ภาคอีสาน',east:'ภาคตะวันออก',west:'ภาคตะวันตก',south:'ภาคใต้',abroad:'ต่างประเทศ'}
};
const RankCore=(()=>{
 const C=RankConfig,D=C.divisions,DAY=864e5,int=(v,d=0)=>Number.isSafeInteger(v)&&v>=0?v:d;
 /* RP ขั้นต่ำของแต่ละขั้น 0–23 */
 const FLOOR=[];D.reduce((rp,d)=>{for(let i=0;i<C.subs.length;i++){FLOOR.push(rp);rp+=d.step;}return rp;},0);
 const LAST=FLOOR.length-1;
 const at=i=>{const div=i/C.subs.length|0,sub=i%C.subs.length,d=D[div];return{i,div,sub,id:d.id,n:`${d.n} ${C.subs[sub]}`,th:`${d.th} ${C.subs[sub]}`,c:d.c,floor:FLOOR[i],next:i<LAST?FLOOR[i+1]:null};};
 const of=rp=>at(Math.max(0,FLOOR.findLastIndex(f=>rp>=f)));

 /* ---------- ฤดูกาล ---------- */
 const S=C.season,seasonAt=now=>Math.max(1,Math.floor((now-S.epoch)/(S.days*DAY))+1);
 const startsAt=n=>S.epoch+(n-1)*S.days*DAY,endsAt=n=>startsAt(n+1);

 /* ---------- สถานะแรงค์ของผู้เล่น ----------
    n/pw = นัดจัดอันดับที่เล่น/ชนะ  seed = ฐานจากฤดูกาลก่อน  top = ขั้นสูงสุดตลอดกาล  seen = ขั้นที่ดูฉากเลื่อนยศแล้ว (-1 = ยังไม่เคย)
    last = ห้องล่าสุดที่คิดผลแล้ว กันคิดซ้ำ */
 const blank=season=>({season,rp:0,seed:0,n:0,pw:0,w:0,l:0,d:0,streak:0,best:0,shield:0,seen:-1});
 const fresh=()=>({...blank(0),top:-1,last:'',past:[]});
 const idx=v=>Number.isInteger(v)&&v>=-1&&v<=LAST?v:-1;
 function clean(r){
  const o=fresh();if(!r||typeof r!=='object')return o;for(const k of['season','rp','seed','w','l','d','streak','best','shield'])o[k]=int(r[k]);
  o.n=Math.min(int(r.n),C.placement.games);o.pw=Math.min(int(r.pw),o.n);o.seen=idx(r.seen);o.top=idx(r.top);o.last=typeof r.last==='string'?r.last:'';
  if(Array.isArray(r.past))o.past=r.past.filter(p=>p&&int(p.s)).slice(0,S.past).map(p=>({s:p.s,rp:int(p.rp),i:idx(p.i),w:int(p.w),l:int(p.l),d:int(p.d)}));return o;
 }
 const placed=r=>r.n>=C.placement.games;
 /* ขึ้นฤดูกาลใหม่: เก็บผลเดิมเข้าประวัติ แล้วจัดอันดับใหม่จากฐานที่ลดลง */
 function roll(r,now){
  const cur=seasonAt(now);if(r.season>=cur)return r;
  if(r.w+r.l+r.d){r.past.unshift({s:r.season,rp:r.rp,i:placed(r)?of(r.rp).i:-1,w:r.w,l:r.l,d:r.d});r.past.length=Math.min(r.past.length,S.past);}
  const seed=r.season?Math.round((placed(r)?r.rp:r.seed)*S.keep):0;return Object.assign(r,blank(cur),{seed});
 }
 /* ฝีมือโดยประมาณ ใช้จับคู่ ผู้เล่นที่ยังไม่ได้ยศประมาณจากฐานเดิมกับผลที่เล่นไป */
 const rating=r=>placed(r)?r.rp:Math.max(r.seed,C.placement.table[1])+r.pw*C.points.win*2;
 const gapAt=ms=>ms>=C.queue.any*1000?Infinity:C.queue.gap+C.queue.grow*ms/1000;

 /* RP ที่ได้หรือเสีย  mine, foe = ขั้นของสองฝ่าย (-1 = ยังไม่มียศ ไม่ปรับ) */
 function pointsOf({result,mine=-1,foe=-1,bet=false}){
  const P=C.points;if(result==='draw')return P.draw;const win=result==='win',k=mine<0||foe<0?0:Math.max(-C.skill.max,Math.min(C.skill.max,(foe-mine)*C.skill.per));
  const v=(win?P.win:P.loss)+k+(bet?win?P.betWin:P.betLoss:0);return win?Math.max(P.min,v):Math.min(-P.min,v);
 }
 /* คิดผลหนึ่งนัด คืนการเปลี่ยนแปลงทั้งหมดให้หน้าจอและฐานข้อมูล */
 function apply(r,{id,result,foe=-1,bet=false},now){
  roll(r,now);r.last=id;const was=placed(r),from=was?of(r.rp).i:-1,old=r.rp,win=result==='win';
  if(result==='draw')r.d++;else if(win){r.w++;r.best=Math.max(r.best,++r.streak);}else r.l++;if(!win)r.streak=0;
  if(!was){
   if(result!=='draw'){r.n++;if(win)r.pw++;if(placed(r))r.rp=Math.max(0,C.placement.table[r.pw],r.seed+r.pw*C.points.win+(r.n-r.pw)*C.points.loss);}
  }else{
   const v=pointsOf({result,mine:from,foe,bet});r.rp=Math.max(0,old+v);
   if(r.shield&&result!=='draw'){r.shield--;r.rp=Math.max(r.rp,FLOOR[from]);}
  }
  const to=placed(r)?of(r.rp).i:-1,up=to>from,down=to<from;if(up)r.shield=C.shield;if(down)r.seen=Math.min(r.seen,to);r.top=Math.max(r.top,to);
  return{result,delta:was?r.rp-old:0,rp:r.rp,from,to,season:r.season,n:r.n,shield:r.shield};
 }
 /* ฉากเลื่อนยศที่ยังไม่ได้ดู: [จากขั้น, ถึงขั้น] หรือ null */
 const pending=r=>{const i=placed(r)?of(r.rp).i:-1;return i>r.seen?[r.seen,i]:null;};

 /* ---------- ของรางวัลตกแต่ง: รหัสเช่น frame-3 = กรอบของชั้นที่ 3, medal-2 = เหรียญฤดูกาล 2 ---------- */
 const divOf=i=>i<0?-1:i/C.subs.length|0;
 const REWARDS=C.rewards.flatMap(([kind,n,min])=>D.map((d,div)=>({id:`${kind}-${div}`,kind,div,n:`${n} ${d.n}`})).filter(x=>x.div>=min));
 const has=(r,id)=>{const m=/^medal-(\d+)$/.exec(id);if(m)return r.past.some(p=>p.s===+m[1]&&p.i>=0);const x=REWARDS.find(x=>x.id===id);return!!x&&x.div<=divOf(r.top);};
 const rewardsAt=(from,to)=>REWARDS.filter(x=>x.div>divOf(from)&&x.div<=divOf(to));
 const stats=r=>({all:r.w+r.l+r.d,rate:r.w+r.l?Math.round(r.w/(r.w+r.l)*100):null});
 return{FLOOR,LAST,REWARDS,at,of,seasonAt,startsAt,endsAt,fresh,clean,placed,roll,rating,gapAt,pointsOf,apply,pending,divOf,has,rewardsAt,stats};
})();
globalThis.RankCore=RankCore;globalThis.RankConfig=RankConfig;
