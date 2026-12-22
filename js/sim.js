'use strict';
const BUDGET=3000,RES_MAX=750,ZONE_CAP=15;
const UNITS=[
 ['Rifleman','พื้นฐาน','inf',1,100,100,10,0,45,3.0,0, 1.5,40,1,30,3,1],
 ['Marksman','พื้นฐาน','snp',1,100,90,9,0,75,2.8,0, .35,85,2.6,10,3,2.5],
 ['Gunner','พื้นฐาน','hvy',1,100,150,12,.10,55,2.2,0, 4,26,.55,100,7,1.2],
 ['Aidman','พื้นฐาน','med',1,100,90,4,0,30,3.0,6, .8,35,.8,30,3,.8],
 ['Veteran Rifleman','Army','inf',2,160,130,13,.05,48,3.0,0, 1.6,40,1.15,30,2.8,1],
 ['Combat Medic','Army','med',3,250,130,6,.10,35,3.2,12, 1,38,.9,30,2.8,.8],
 ['Commando','Special Forces','inf',3,250,150,20,.15,50,4.0,0, 1.9,42,1.35,30,2.4,1],
 ['Ghost Sniper','Special Forces','snp',5,650,150,35,.20,95,3.5,0, .4,150,3.2,10,3,4],
 ['Armored Rifleman','Mechanized','inf',2,160,150,11,.20,45,2.8,0, 1.5,40,1.05,30,3,1],
 ['Exo Gunner','Mechanized','hvy',4,400,320,28,.30,55,2.4,0, 5,34,.65,200,6,1.3],
 ['Shield Guard','Defense Corps','hvy',2,160,220,8,.35,30,2.0,0, 1,35,.9,17,2,.8],
 ['Fortress Gunner','Defense Corps','hvy',5,650,550,35,.45,60,1.6,0, 6,40,.65,250,7,1.5]
].map((a,i)=>({id:i,name:a[0],fac:a[1],role:a[2],tier:a[3],cost:a[4],hp:a[5],dps:a[6],def:a[7],rng:a[8],spd:a[9],heal:a[10],rps:a[11],dmg:a[12],acc:a[13],mag:a[14],reload:a[15],supp:a[16]}));
const ROLE={inf:'ทหารราบ',snp:'ซุ่มยิง',hvy:'หนัก',med:'แพทย์'};
const ZONES={
 att:[{n:'แนวหน้า',r:[40,80,28,44]},{n:'ปีก',r:[4,32,16,44]},{n:'ที่สูง',r:[88,116,16,44]}],
 def:[{n:'แนวหน้า',r:[40,80,86,102]},{n:'ปีก',r:[4,32,84,104]},{n:'ที่สูง',r:[86,116,96,130]}]};
const HIGH=[86,116,96,130],HIGH_A=[88,116,16,44];
const POINTS=[{n:'A',x:60,y:80},{n:'B',x:60,y:140}];
const WALLS=[[0,8,111,113],[18,52,111,113],[68,86,111,113]];
const COVER=[[46,50,76,79],[70,74,82,85],[50,55,68,71],[46,50,136,139],[70,75,145,148],[64,68,130,133],[28,33,62,66],[90,95,62,66]];
const BLOCK=WALLS.concat(COVER);
const TYPES={cap:'ยึดจุด',base:'บุกฐาน',destroy:'ทำลายเป้าหมาย',escort:'คุ้มกันรถ'};
const inR=(x,y,r,p=0)=>x>=r[0]-p&&x<=r[1]+p&&y>=r[2]-p&&y<=r[3]+p;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

/* grid pathfinding: one distance field per goal cell */
const C=2,GW=60,GH=90,solid=new Uint8Array(GW*GH),fields=new Map();
for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const x=i*C+1,y=j*C+1;if(BLOCK.some(r=>inR(x,y,r,.4)))solid[j*GW+i]=1;}
const cell=(x,y)=>Math.max(0,Math.min(GH-1,y/C|0))*GW+Math.max(0,Math.min(GW-1,x/C|0));
const NB=[[1,0,10],[-1,0,10],[0,1,10],[0,-1,10],[1,1,14],[1,-1,14],[-1,1,14],[-1,-1,14]];
function field(goal){
 let f=fields.get(goal);if(f)return f;
 f=new Int32Array(GW*GH).fill(1e9);f[goal]=0;const q=[[goal]];
 for(let d=0;d<q.length;d++)for(const c of q[d]||[]){
  if(f[c]<d)continue;const i=c%GW,j=c/GW|0;
  for(const[a,b,w]of NB){const x=i+a,y=j+b;if(x<0||y<0||x>=GW||y>=GH)continue;const n=y*GW+x;
   if(solid[n]||(a&&b&&(solid[j*GW+x]||solid[y*GW+i])))continue;
   if(d+w<f[n]){f[n]=d+w;(q[d+w]||(q[d+w]=[])).push(n);}}
 }
 if(fields.size>400)fields.clear();fields.set(goal,f);return f;
}
function crosses(a,b,list,p=0){
 for(const r0 of list){const r=p?[r0[0]-p,r0[1]+p,r0[2]-p,r0[3]+p]:r0;let t0=0,t1=1,ok=true;
  for(const[p,d,lo,hi]of[[a.x,b.x-a.x,r[0],r[1]],[a.y,b.y-a.y,r[2],r[3]]]){
   if(Math.abs(d)<1e-9){if(p<lo||p>hi){ok=false;break;}continue;}
   let u=(lo-p)/d,v=(hi-p)/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1){ok=false;break;}}
  if(ok)return r0;}
 return null;
}
const los=(a,b)=>!crosses(a,b,WALLS);
/* cover protects only when it stands between shooter and a target close behind it */
let CAR=null; /* the escort vehicle is moving cover */
const covered=(from,to)=>(CAR?COVER.concat([CAR]):COVER).some(r=>inR(to.x,to.y,r,3)&&crosses(from,to,[r],.3));
/* per-round hit chance: ~22% at max range, ~66% up close, before modifiers */
function hitChance(u,f,rng,high){
 const near=Math.max(0,1-dist(u,f)/rng);
 let p=.22*u.t.acc*(1+2*near*near);
 if(u.moving)p*=.75;if(f.moving)p*=.55;if(covered(u,f))p*=.4;
 p*=1-.6*u.supp;if(high)p*=1.15;
 return Math.min(.85,p);
}
function step(u,tx,ty,dt){
 let gx=tx,gy=ty;
 const goal=cell(tx,ty);
 if(!solid[goal]&&cell(u.x,u.y)!==goal){
  const f=field(goal),c=cell(u.x,u.y),i=c%GW,j=c/GW|0;let best=f[c],bn=-1;
  for(const[a,b]of NB){const x=i+a,y=j+b;if(x<0||y<0||x>=GW||y>=GH)continue;const n=y*GW+x;
   if(a&&b&&(solid[j*GW+x]||solid[y*GW+i]))continue;if(f[n]<best){best=f[n];bn=n;}}
  if(bn>=0&&bn!==goal){gx=(bn%GW)*C+1;gy=(bn/GW|0)*C+1;}
 }
 const dx=gx-u.x,dy=gy-u.y,l=Math.hypot(dx,dy);if(l<.3)return;
 const s=Math.min(l,u.spd*(u.supp>.6?.4:1)*dt);u.moving=true;u.x+=dx/l*s;u.y+=dy/l*s;u.dir=Math.atan2(dx,dy);u.walk+=s;
}

function makeUnit(army,uid,side,x,y){
 const t=UNITS[uid],share=army.filter(a=>UNITS[a].fac===t.fac).length/army.length,b=1+.1*share;
 const u={t,side,x,y,hp:t.hp,spd:t.spd,dps:t.dps,def:t.def,dir:side==='att'?0:Math.PI,walk:0,tgt:null,think:Math.random()*.3,shot:0,dead:0,dmg:t.dmg,supp:0,ammo:t.mag,cool:0,moving:false,team:0,ox:(Math.random()-.5)*12,oy:(Math.random()-.5)*10};
 if(t.fac==='Army')u.hp*=b;if(t.fac==='Special Forces')u.spd*=b;if(t.fac==='Mechanized'){u.dps*=b;u.dmg*=b;}if(t.fac==='Defense Corps')u.def*=b;
 u.max=u.hp;return u;
}
/* armies: {zones:[[ids],[ids],[ids]], reserve:[ids]} */
function newBattle(type,att,def,wager){
 const G={type,t:180,idx:0,prog:0,back:0,bonus:false,wager,over:false,overtime:false,winner:null,why:'',units:[],
  reserve:{att:att.reserve.slice(),def:def.reserve.slice()},released:{},army:{},lost:{att:0,def:0},
  obj:{hp:1000},car:{x:60,y:20}};
 for(const[side,a]of[['att',att],['def',def]]){
  const all=a.zones.flat().concat(a.reserve);G.army[side]=all;
  a.zones.forEach((z,zi)=>z.forEach((id,k)=>{const r=ZONES[side][zi].r;
   const u=makeUnit(all,id,side,r[0]+3+(k%5)*(r[1]-r[0]-6)/4,side==='att'?r[3]-3-(k/5|0)*4:r[2]+3+(k/5|0)*4);
   u.zone=zi;G.units.push(u);}));
 }
 return G;
}
function release(G,side){
 if(G.over||G.released[side]||!G.reserve[side].length)return false;
 G.released[side]=true;
 G.reserve[side].forEach((id,k)=>G.units.push(makeUnit(G.army[side],id,side,48+(k%8)*3.4,side==='att'?6+(k/8|0)*3:170-(k/8|0)*3)));
 G.reserve[side]=[];return true;
}
const point=(G)=>G.type==='escort'?G.car:POINTS[Math.min(G.idx,1)];
const radius=(G)=>G.type==='base'?20:G.type==='escort'?8:10;
function end(G,w,why){G.over=true;G.winner=w;G.why=why;}
function advance(G){
 G.prog=0;G.back=0;G.idx++;
 if(G.idx>=2)return end(G,'att','ฝ่ายบุกทำภารกิจครบทั้งสองจุด');
 G.obj.hp=1000;if(!G.bonus){G.bonus=true;G.t+=60;}
}
/* revive: within 10s of falling, 3s of work, back at 30% HP, once per soldier */
const DOWN=15,REVIVE=4,BOUND=5;
const stats={revive:0,drag:0,retreat:0,cover:0,squad:0,retake:0,shots:0,hits:0,pinned:0};
/* a spot behind nearby cover, away from the threat, still able to shoot it */
function coverSpot(u,f,rng,P,R){
 let best=null,bd=8;
 for(const r of COVER){
  const cx=(r[0]+r[1])/2,cy=(r[2]+r[3])/2,dx=cx-f.x,dy=cy-f.y,l=Math.hypot(dx,dy)||1,h=Math.max(r[1]-r[0],r[3]-r[2])/2+1.4;
  const q={x:cx+dx/l*h,y:cy+dy/l*h},d=dist(u,q);
  if(d>=bd||solid[cell(q.x,q.y)]||dist(q,f)>rng||!los(q,f)||!covered(f,q))continue;
  if(dist(u,P)<=R&&dist(q,P)>R)continue;
  best=q;bd=d;
 }
 return best;
}
function tick(G,dt){
 if(G.over)return;
 const live=G.units.filter(u=>!u.dead),P=point(G),R=radius(G);
 const sides={att:live.filter(u=>u.side==='att'),def:live.filter(u=>u.side==='def')};
 for(const u of G.units)if(u.dead){u.dead+=dt;if(u.claim&&(u.claim.dead||u.claim.body!==u))u.claim=null;}
 const aim=new Map();for(const u of live)if(u.tgt)aim.set(u.tgt,(aim.get(u.tgt)||0)+1);
 G.clock=(G.clock||0)+dt;
 CAR=G.type==='escort'?[G.car.x-2,G.car.x+2,G.car.y-3.5,G.car.y+3.5]:null;
 /* movement of the previous step decides this step's accuracy */
 for(const u of live){u.wasMoving=u.moving;u.moving=false;u.supp=Math.max(0,u.supp-.35*dt);const pin=u.supp>.6;if(pin&&!u.pin)stats.pinned++;u.pin=pin;}
 for(const u of live){u.moving=u.wasMoving;}
 let n=0;for(const u of live)u.team=n++%2;
 for(const u of live){
  if(u.hp<=0)continue;
  const foes=sides[u.side==='att'?'def':'att'],mates=sides[u.side];
  const high=(u.side==='def'&&inR(u.x,u.y,HIGH))||(u.side==='att'&&inR(u.x,u.y,HIGH_A));
  const rng=u.t.rng*(high?1.1:1);
  u.think-=dt;u.shot=Math.max(0,u.shot-dt);
  if(u.think<=0||(u.tgt&&(u.tgt.dead||u.tgt.hp<=0))){
   u.think=.3+Math.random()*.1;const old=u.tgt;u.tgt=null;let best=1e9;
   for(const f of foes){const d=dist(u,f);if(f.hp<=0||d>rng||!los(u,f))continue;
    /* focus fire: prefer wounded and already targeted; Heavy keeps nearest */
    let s=u.t.role==='hvy'?d:d-12*(1-f.hp/f.max)-3*Math.min(4,aim.get(f)||0);
    if(u.t.role==='snp'&&f.t.role==='med')s-=1000;if(s<best){best=s;u.tgt=f;}}
   /* reaction and aiming time on a new target */
   if(u.tgt&&u.tgt!==old)u.ready=u.t.role==='snp'?1.5+Math.random():.4+Math.random()*.6;
   u.pat=null;
   if(u.t.heal){let worst=1;for(const m of mates)if(m!==u&&m.hp<m.max&&m.hp/m.max<worst&&dist(u,m)<30){worst=m.hp/m.max;u.pat=m;}}
  }
  /* medic: pick up a fallen mate when no enemy is close */
  if(u.t.heal){
   if(u.body&&(!u.body.dead||u.body.claim!==u)){u.body=null;u.work=0;}
   const danger=u.supp>.6||foes.some(f=>f.hp>0&&dist(u,f)<8&&los(u,f));
   if(!u.body&&!danger)for(const m of G.units)if(m.side===u.side&&m.dead&&m.dead<DOWN&&!m.revived&&!m.claim&&dist(u,m)<20){u.body=m;m.claim=u;u.work=0;break;}
   if(u.body&&danger){u.body.claim=null;u.body=null;u.work=0;}
   if(u.body){
    const m=u.body;
    let threat=null,td=1e9;for(const f of foes){const d=dist(m,f);if(f.hp>0&&d<td&&los(f,m)){td=d;threat=f;}}
    const safe=threat&&!covered(threat,m)&&coverSpot(m,threat,1e3,P,0);
    if(dist(u,m)>3)step(u,m.x,m.y,dt);
    else if(safe&&dist(m,safe)>1&&u.work===0){
     if(!m.dragged){m.dragged=true;stats.drag++;}
     const x=u.x,y=u.y;u.supp=Math.min(u.supp,.6);step(u,safe.x,safe.y,dt*.5);m.x+=u.x-x;m.y+=u.y-y;}
    else if((u.work+=dt)>=REVIVE){m.dead=0;m.hp=m.max*.3;m.revived=true;m.claim=null;m.tgt=m.pat=null;m.fled=false;m.supp=0;u.body=null;u.work=0;G.lost[m.side]--;stats.revive++;}
    continue;
   }
  }
  /* retreat when badly hurt (once until healed), fight back if cornered */
  if(u.hp>u.max*.6)u.fled=false;
  if(!u.fled&&!u.t.heal&&u.hp<u.max*.3&&u.tgt){u.fled=true;u.flee=6;stats.retreat++;}
  if(u.flee>0){
   u.flee-=dt;
   let near=null,nd=1e9;for(const f of foes){const d=dist(u,f);if(f.hp>0&&d<nd&&los(u,f)){nd=d;near=f;}}
   if(!near||nd<10||u.hp>u.max*.5)u.flee=0;
   else{
    let doc=null,md=30;for(const m of mates)if(m.t.heal&&m.hp>0&&dist(u,m)<md){md=dist(u,m);doc=m;}
    if(doc){if(md>4)step(u,doc.x,doc.y,dt);}
    else step(u,Math.max(2,Math.min(118,u.x*2-near.x)),Math.max(2,Math.min(178,u.y*2-near.y)),dt);
    continue;
   }
  }
  let firing=false;
  if(u.pat&&!u.pat.dead){
   if(dist(u,u.pat)<6)u.pat.hp=Math.min(u.pat.max,u.pat.hp+u.t.heal*dt);else step(u,u.pat.x,u.pat.y,dt);
  }
  if(u.reloading>0){u.reloading-=dt;if(u.reloading<=0)u.ammo=u.t.mag;}
  if(u.tgt){
   const f=u.tgt;firing=true;u.dir=Math.atan2(f.x-u.x,f.y-u.y);u.ready-=dt;u.cool-=dt;
   if(u.ready<=0&&u.cool<=0&&!(u.reloading>0)){
    u.cool=(.8+Math.random()*.4)/u.t.rps;stats.shots++;u.flash=f;
    if(Math.random()<hitChance(u,f,rng,high)){f.hp-=u.dmg*(1-f.def);stats.hits++;}
    /* rounds passing close suppress the target and whoever is beside it */
    for(const o of foes){const d=dist(o,f);if(d<3)o.supp=Math.min(1,o.supp+.07*u.t.supp*(o===f?1:.5));}
    if(--u.ammo<=0)u.reloading=u.t.reload;
   }
  }
  const shootGoal=G.type==='destroy'&&u.side==='att'&&!firing&&!u.t.heal&&dist(u,P)<=R+2&&!sides.def.some(d=>dist(d,P)<=R);
  if(shootGoal){G.obj.hp-=u.dps*dt;u.dir=Math.atan2(P.x-u.x,P.y-u.y);if(u.shot<=0){u.shot=.4;u.flash=P;}continue;}
  if(u.pat)continue;
  if(u.t.role==='snp'&&u.tgt&&dist(u,u.tgt)<12){step(u,u.x*2-u.tgt.x,u.y*2-u.tgt.y,dt);continue;}
  const inZone=dist(u,P)<=R*.9;
  /* attackers in contact move by halves: one half covers while the other bounds */
  const bounding=firing&&u.side==='att'&&!inZone&&!u.pin&&(u.t.role==='inf'||u.t.role==='hvy')&&((G.clock/BOUND|0)%2===u.team);
  if(!bounding){
   /* otherwise shoot from cover; pinned soldiers crawl to it */
   if((firing||u.pin)&&(u.side==='def'||u.pin||u.hp<u.max*.6)&&!(u.tgt&&covered(u.tgt,u))){
    const threat=u.tgt||foes.find(f=>f.hp>0&&los(u,f));
    const q=threat&&coverSpot(u,threat,u.tgt?rng:1e3,P,R);
    if(q){if(!u.hiding){u.hiding=true;stats.cover++;}step(u,q.x,q.y,dt);continue;}
   }else u.hiding=false;
   if(u.pin||(firing&&!(u.side==='att'&&!inZone&&(u.t.role==='inf'||u.t.role==='hvy')&&dist(u,u.tgt)>rng*.5)))continue;
  }
  const k=R/10*(u.t.role==='snp'?1.8:u.t.role==='med'?1.2:.8);
  let gx=P.x+u.ox*(G.type==='escort'?.6:k),gy=P.y+u.oy*(G.type==='escort'?.6:k);
  if(u.side==='def'&&u.retake&&G.idx===1){gx=POINTS[0].x+u.ox*.6;gy=POINTS[0].y+u.oy*.6;}
  else if(u.side==='def'){
   if(G.type==='escort'){gx=POINTS[Math.min(G.idx,1)].x+u.ox;gy=POINTS[Math.min(G.idx,1)].y+u.oy*.6;}
   if(u.t.role==='snp'&&u.zone===2&&G.idx===0)continue;
   gy+=u.t.role==='snp'?12:u.t.role==='med'?6:2;
  }else{
   if(u.zone===1&&G.idx===1&&G.type!=='escort'&&u.y<125){gx=13;gy=u.y<105?108:130;if(u.y>=105&&u.x>25)gx=P.x;}
   if(G.type==='escort'&&u.t.role!=='snp'){gx=P.x+u.ox*.5;gy=P.y-5+u.oy*.3;}
  }
  if(Math.hypot(gx-u.x,gy-u.y)>1.2)step(u,gx,gy,dt);
 }
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
  if(d2<2.6&&d2>1e-6){const d=Math.sqrt(d2),p=(1.6-d)*.25/d,move=(u,s)=>{const x=u.x+dx*p*s,y=u.y+dy*p*s;if(!solid[cell(x,y)]){u.x=x;u.y=y;}};move(a,-1);move(b,1);}
 }
 for(const u of live)if(u.hp<=0){u.dead=.001;G.lost[u.side]++;}
 const alive={att:0,def:0},on={att:0,def:0},Q=point(G);
 for(const u of G.units)if(!u.dead){alive[u.side]++;if(dist(u,Q)<=R)on[u.side]++;}
 if(!alive.att)return end(G,'def','กำลังพลฝ่ายบุกในสนามหมด');
 if(!alive.def)return end(G,'att','กำลังพลฝ่ายป้องกันในสนามหมด');
 const clear=on.att>0&&on.def===0;
 if(G.type==='escort'){
  if(clear){G.car.y+=1*dt;
   if(G.idx===0&&G.car.y>=80){G.car.y=80;advance(G);}else if(G.idx===1&&G.car.y>=140)advance(G);}
 }else if(G.type==='destroy'){
  if(G.obj.hp<=0)advance(G);
 }else{
  if(clear){G.prog+=dt;if(G.prog>=10)advance(G);}
  if(G.idx===1){
   const A=POINTS[0],near=s=>G.units.some(u=>!u.dead&&u.side===s&&dist(u,A)<=R);
   if(near('def')&&!near('att')){G.back+=dt;if(G.back>=10){stats.retake++;G.idx=0;G.prog=0;G.back=0;}}
  }
 }
 if(G.over)return;
 /* defenders send a third back to retake point A when they are not outnumbered */
 if((G.type==='cap'||G.type==='base')&&G.idx===1){
  if(!G.squad&&alive.def>=alive.att&&!G.units.some(u=>!u.dead&&u.side==='att'&&dist(u,POINTS[0])<=R)){
   G.squad=true;stats.squad++;G.units.filter(u=>!u.dead&&u.side==='def').forEach((u,i)=>{u.retake=i%3===0;});}
 }else if(G.squad){G.squad=false;for(const u of G.units)u.retake=false;}
 G.t-=dt;
 if(G.t<=0){G.t=0;
  if(G.wager&&G.units.some(u=>!u.dead&&u.side==='att'&&dist(u,point(G))<=R))G.overtime=true;
  else end(G,'def',G.overtime?'ฝ่ายบุกหลุดจากพื้นที่ช่วงต่อเวลา':'หมดเวลา');
 }
}
function botArmy(){
 const zones=[[],[],[]],reserve=[];let money=BUDGET,res=0;
 const pick=(max)=>{const c=UNITS.filter(u=>u.cost<=max);return c.length?c[Math.random()*Math.min(c.length,c.length)|0]:null;};
 while(res<400){const u=pick(Math.min(250,RES_MAX-res,money));if(!u)break;reserve.push(u.id);res+=u.cost;money-=u.cost;}
 for(let k=0;;k++){const u=Math.random()<.5?UNITS[[0,0,1,2,3][Math.random()*5|0]]:pick(money);
  if(!u||u.cost>money){if(money<100)break;continue;}
  const z=u.role==='snp'?2:[0,0,0,1,2][Math.random()*5|0];if(zones[z].length>=ZONE_CAP)continue;zones[z].push(u.id);money-=u.cost;}
 return {zones,reserve};
}
