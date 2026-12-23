'use strict';
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function fatal(msg){$('boot').hidden=true;$('fatalmsg').textContent=msg;$('fatal').hidden=false;throw new Error(msg);}
if(typeof THREE==='undefined')fatal('โหลดเอนจิน 3D ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่');
function el(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids.filter(k=>k!==null&&k!==undefined&&k!==false));return e;}

/* ================= การตั้งค่าและการบันทึก ================= */
const SAVE='steel-onslaught';
const small=Math.min(screen.width,screen.height)<600;
const PRESET={low:{shadows:true,bloom:true,ao:false,dof:false},med:{shadows:true,bloom:true,ao:true,dof:true},high:{shadows:true,bloom:true,ao:true,dof:true}};
const SET={quality:small?'med':'high',res:'auto',...PRESET[small?'med':'high'],
 master:80,music:35,sfx:80,muted:false,pan:100,spin:100,zoom:100,autofollow:false,
 scale:100,hpbar:'hurt',rings:true,map:!small,mapfoe:true};
let hist=[],autoQ=true;
function load(k){try{return JSON.parse(localStorage.getItem(SAVE+':'+k));}catch(e){return null;}}
function store(k,v){try{localStorage.setItem(SAVE+':'+k,JSON.stringify(v));}catch(e){/* โหมดส่วนตัวอาจบันทึกไม่ได้ เกมยังเล่นต่อได้ */}}
{const s=load('settings');if(s)autoQ=false;if(s)for(const k in SET)if(typeof s[k]===typeof SET[k])SET[k]=s[k];const h=load('history');if(Array.isArray(h))hist=h;}

/* ================= งานพิกเซล: ไอคอน ตรา และตัวทหาร ================= */
/* วาดเวกเตอร์ลงกริดเล็กแล้วตัดขอบเบลอทิ้ง ได้พิกเซลคมความหนาแน่นเท่ากันทุกชิ้น */
function layer(n,color,fn){
 const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle=g.strokeStyle=color;fn(g);
 const d=g.getImageData(0,0,n,n),a=d.data,[r,gr,b]=new THREE.Color(color).toArray().map(v=>Math.round(v*255));
 for(let i=0;i<a.length;i+=4){const on=a[i+3]>115;a[i]=r;a[i+1]=gr;a[i+2]=b;a[i+3]=on?255:0;}
 g.putImageData(d,0,0);return c;
}
/* f = พื้นทึบ, s = เส้น, w = ความหนาเส้น บนกริด 16×16 */
const ICON={
 inf:{f:'M0 6H6V5H16V7H11V9H9L10 13H7L6 9H4L0 12Z'},
 snp:{f:'M0 9H5V8H16V10H7V13H5V11L0 13ZM4 4H11V6H4ZM6 6H7V8H6ZM9 6H10V8H9Z'},
 med:{f:'M6 1H10V6H15V10H10V15H6V10H1V6H6Z'},
 hvy:{f:'M0 4H10V5H16V8H10V9H8L11 14H9L7 10L4 14H2L4 9H0Z'},
 guard:{f:'M3 1H13V11L8 15L3 11ZM5 4V6H11V4Z'},
 shield:{f:'M8 1L14 3V8C14 12 11 14 8 15C5 14 2 12 2 8V3Z'},
 all:{f:'M2 2H7V7H2ZM9 2H14V7H9ZM2 9H7V14H2ZM9 9H14V14H9Z'},
 grid:{f:'M1 1H5V5H1ZM6 1H10V5H6ZM11 1H15V5H11ZM1 6H5V10H1ZM11 6H15V10H11ZM1 11H5V15H1ZM6 11H10V15H6ZM11 11H15V15H11Z'},
 attack:{s:'M8 3A5 5 0 1 0 8 13A5 5 0 1 0 8 3M8 0V6M8 10V16M0 8H6M10 8H16',w:1.6},
 swords:{s:'M2 2L13 13M14 2L3 13M10 14L14 10M2 10L6 14',w:2},
 heart:{f:'M8 14L2 8C0 5 2 2 5 2C7 2 8 4 8 4C8 4 9 2 11 2C14 2 16 5 14 8Z'},
 ammo:{f:'M1 6L3 1L5 6V14H1ZM6 6L8 1L10 6V14H6ZM11 6L13 1L15 6V14H11Z'},
 range:{f:'M0 7L4 3V6H12V3L16 7V9L12 13V10H4V13L0 9Z'},
 speed:{f:'M1 2L7 8L1 14V10L3 8L1 6ZM8 2L14 8L8 14V10L10 8L8 6Z'},
 rate:{f:'M9 0L3 9H7L6 16L13 6H9Z'},
 deploy:{f:'M6 0H10V5H14L8 11L2 5H6ZM1 13H15V15H1Z'},
 reserve:{f:'M8 1L15 7V11L8 5L1 11V7ZM8 7L15 13V16H14L8 11L2 16H1V13Z'},
 map:{f:'M0 3L5 1V13L0 15ZM6 1L10 3V15L6 13ZM11 3L16 1V13L11 15Z'},
 gear:{f:'M7 0H9V3H7ZM7 13H9V16H7ZM0 7H3V9H0ZM13 7H16V9H13ZM8 3A5 5 0 0 1 8 13A5 5 0 0 1 8 3ZM8 6A2 2 0 0 0 8 10A2 2 0 0 0 8 6Z',s:'M3 3L4.5 4.5M13 3L11.5 4.5M3 13L4.5 11.5M13 13L11.5 11.5',w:2.4},
 list:{f:'M2 1H14V15H2ZM4 4V6H12V4ZM4 7V9H12V7ZM4 10V12H9V10Z'},
 flag:{f:'M2 0H4V16H2ZM5 1H15L12 5L15 9H5Z'},
 exit:{f:'M1 1H9V4H7V3H3V13H7V12H9V15H1ZM6 7H11V4L15 8L11 12V9H6Z'},
 home:{f:'M8 1L16 8H14V15H10V10H6V15H2V8H0Z'},
 play:{f:'M4 1L14 8L4 15Z'},prev:{f:'M12 1L2 8L12 15Z'},
 pause:{f:'M3 2H7V14H3ZM9 2H13V14H9Z'},
 rl:{s:'M4 5A5.5 5.5 0 1 1 3 10',w:2,f:'M1 1V8H8Z'},rr:{s:'M12 5A5.5 5.5 0 1 0 13 10',w:2,f:'M15 1V8H8Z'},
 plus:{f:'M7 2H9V7H14V9H9V14H7V9H2V7H7Z'},minus:{f:'M2 7H14V9H2Z'},
 sound:{f:'M1 5H4L8 2V14L4 11H1Z',s:'M10.5 5V11M13.5 3V13',w:1.6},mute:{f:'M1 5H4L8 2V14L4 11H1Z',s:'M10 5L15 11M15 5L10 11',w:1.8},
 x:{s:'M3 3L13 13M13 3L3 13',w:2.4},check:{s:'M2 8L6 12L14 3',w:2.8},info:{f:'M6 1H10V4H6ZM5 6H10V13H12V15H4V13H6V8H5Z'},
 eye:{s:'M1 8C4 3 12 3 15 8C12 13 4 13 1 8Z',w:1.5,f:'M6 6H10V10H6Z'},
 select:{f:'M1 1H6V3H3V6H1ZM10 1H15V6H13V3H10ZM1 10H3V13H6V15H1ZM13 10H15V15H10V13H13ZM6 6H10V10H6Z'},
 camera:{f:'M1 4H10V12H1ZM11 7L15 4V12L11 9Z'},
 wide:{f:'M0 1H5V3H2V6H0ZM11 1H16V6H14V3H11ZM0 10H2V13H5V15H0ZM14 10H16V15H11V13H14ZM4 6H12V10H4Z'},
 trash:{f:'M6 0H10V2H14V4H2V2H6ZM3 5H13L12 16H4Z'},
 star:{f:'M8 0L10.3 5.3L16 5.9L11.7 9.7L13 15.5L8 12.5L3 15.5L4.3 9.7L0 5.9L5.7 5.3Z'},
 coin:{f:'M8 1A7 7 0 0 1 8 15A7 7 0 0 1 8 1ZM6 4V12H10V4Z'},
 truck:{f:'M0 4H9V11H0ZM10 6H13L16 9V11H10Z',s:'M2 13H5M11 13H14',w:3},
 base:{f:'M1 2H4V4H6V2H10V4H12V2H15V15H10V10H6V15H1Z'},
 dice:{f:'M1 1H15V15H1ZM3 3V6H6V3ZM10 3V6H13V3ZM6.5 6.5V9.5H9.5V6.5ZM3 10V13H6V10ZM10 10V13H13V10Z'},
 skull:{f:'M3 1H13L15 4V10L12 11V15H4V11L1 10V4ZM4 5V9H7V5ZM9 5V9H12V5Z'},
 clock:{s:'M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2M8 4V8H11',w:1.7}
};
for(const k in ICON){
 const c=layer(16,'#ffffff',g=>{const i=ICON[k];if(i.f)g.fill(new Path2D(i.f));if(i.s){g.lineWidth=i.w;g.stroke(new Path2D(i.s));}});
 const b=document.createElement('canvas');b.width=b.height=64;const g=b.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(c,0,0,64,64);ICON[k].url=b.toDataURL();
}
function icon(name,cls=''){const i=el('i','ic '+cls);setIcon(i,name);return i;}
function setIcon(i,name){i.style.setProperty('--i',`url(${ICON[name].url})`);}
document.querySelectorAll('[data-ic]').forEach(i=>setIcon(i,i.dataset.ic));

const STAR='M16 5L18.4 11.2L25 11.6L19.9 15.8L21.6 22L16 18.6L10.4 22L12.1 15.8L7 11.6L13.6 11.2Z';
const WING='M11 14L0 8V11L10 18ZM10 18L2 14V17L11 21ZM11 21L5 19V22L13 24Z';
function emblem(kind){
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');
 const add=(col,d,o={})=>g.drawImage(layer(32,col,q=>{const go=()=>{if(o.w){q.lineWidth=o.w;q.stroke(new Path2D(d));}else q.fill(new Path2D(d));};q.translate(o.x||0,o.y||0);go();if(o.m){q.setTransform(-1,0,0,1,32-(o.x||0),o.y||0);go();}}),0,0);
 if(kind==='gold'){
  add('#6b4812',WING,{m:1,y:1});add('#e9d6af',WING,{m:1});add('#6b4812',STAR,{y:1});add('#d8a441',STAR);add('#fff0c4','M16 8L17 12.5H15Z');add('#d8a441','M12 25H20L16 29Z');return c;}
 const S='M16 0L30 4V17C30 25 22 29 16 32C10 29 2 25 2 17V4Z',S2='M16 2L28 5.5V17C28 24 21 27.5 16 30C11 27.5 4 24 4 17V5.5Z',S3='M16 4L26 7V17C26 22.5 20 26 16 28C12 26 6 22.5 6 17V7Z';
 const [e,m,d,l]=kind==='ally'?['#8fdcf7','#1c5f86','#123c5c','#e8f8ff']:['#f29a8e','#8c2522','#5c1516','#ffe9e2'];
 add('#08090b',S);add(e,S2);add(m,S3);add(d,'M16 4V28C12 26 6 22.5 6 17V7Z');
 if(kind==='ally'){add(l,'M13 15L6.5 10V13L12 18ZM12 18L8 16V19L13 21Z',{m:1});add(d,'M16 7L17.9 12.2L23 12.6L19 16L20.4 21L16 18.2L11.6 21L13 16L9 12.6L14.1 12.2Z',{w:2.6});add(l,'M16 7L17.9 12.2L23 12.6L19 16L20.4 21L16 18.2L11.6 21L13 16L9 12.6L14.1 12.2Z');}
 else{add(l,'M9 9L22 23M9 20L13 24',{m:1,w:2});add('#ffcf7a','M16 7L17.6 11L21.5 11.3L18.5 14L19.5 18L16 15.8L12.5 18L13.5 14L10.5 11.3L14.4 11Z');}
 return c;
}
const EM={gold:emblem('gold'),ally:emblem('ally'),foe:emblem('foe')};
function putEmblem(cv,k){cv.width=cv.height=32;cv.getContext('2d').drawImage(EM[k],0,0);}
document.querySelectorAll('[data-em]').forEach(c=>putEmblem(c,c.dataset.em));

/* ภาพทั้งหมดวาดด้วยโค้ดตอนโหลด ใช้ตัวสุ่มที่มี seed ให้ฉากเหมือนเดิมทุกครั้ง */
const PX=8; /* จำนวนพิกเซลต่อ 1 หน่วยของแผนที่ ใช้เท่ากันทั้งตัวละครและฉาก */
let seed=7;
const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+rnd()*(b-a),ri=(a,b)=>Math.floor(rr(a,b+1)),pick=a=>a[rnd()*a.length|0];
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
/* ---------- ตัวละครพิกเซล: โครงกระดูก 3D ย่อลงช่อง 48×48 แบ่งเฉดเป็น 4 โทน ---------- */
const CELL=48,FEET=43,COLS=85;
const FR={idle:[0,2],walk:[2,6],run:[8,6],aim:[14,1],shoot:[15,1],reload:[16,3],caim:[19,1],cshoot:[20,1],cover:[21,1],heal:[22,2],revive:[24,2],fall:[26,3]},FRAMES=29;
/* โทนสี: เงาออกเย็น แสงออกอุ่น */
const RAMP={
 khaki:['#4d4030','#80693f','#b0935a','#dcc487'],khakiD:['#3a2f26','#5f4d33','#846c45','#a88d5e'],
 green:['#23321f','#3d5529','#5f7b38','#93a955'],greenD:['#1b2619','#2f4223','#48602e','#6a8040'],
 black:['#15151d','#282a35','#41444f','#6b6f7a'],blackD:['#0e0e14','#1c1d26','#2f313b','#4b4e59'],
 grey:['#3c444e','#66717b','#97a2a8','#d3dad8'],greyD:['#2a3038','#474f59','#6b757e','#98a2a7'],
 brown:['#3b221a','#653c26','#935c37','#c48a55'],brownD:['#2a1914','#482b1e','#6b422a','#94613c'],
 skin:['#8a4f38','#bd7b52','#e5aa78','#ffd6a4'],boot:['#17120f','#2b211b','#43342a','#614d3d'],
 gun:['#101116','#23262d','#40454e','#79818a'],wood:['#3a2114','#64391e','#8f562c','#bb7c44'],
 white:['#8d9399','#c3c6c4','#e9e6da','#fffdf2'],red:['#7a1a1c','#b52a26','#e04a38','#ff7d5c'],
 shield:['#4a3c26','#7b683f','#b09a60','#e2cf92'],gold:['#8a5a14','#d09a24','#ffd34d','#fff0a0']
};
for(const k in RAMP)RAMP[k]=RAMP[k].map(rgb);
const KIT={'พื้นฐาน':['khaki','khakiD','cap'],Army:['green','greenD','helm'],'Special Forces':['black','blackD','mask'],Mechanized:['grey','greyD','visor'],'Defense Corps':['brown','brownD','riot']};
function raster(out,ox,oy,W_,prims,yaw,fall){
 const N=CELL*CELL,zb=new Float32Array(N).fill(-1e9),tone=new Int8Array(N).fill(-1),grp=new Int8Array(N),cols=new Array(N);
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(.3),sp=Math.sin(.3),cf=Math.cos(fall),sf=Math.sin(fall);
 const V=(p,dir)=>{let[x,y,z]=p;if(fall){const y0=y;y=y0*cf+z*sf+(dir?0:3*sf);z=-y0*sf+z*cf+(dir?0:19*sf);}
  const X=x*ca+z*sa,Z=-x*sa+z*ca;return[X,y*cp-Z*sp,y*sp+Z*cp];};
 const put=(i,z,nx,ny,nz,c,g,b=0)=>{if(z<=zb[i])return;zb[i]=z;grp[i]=g;cols[i]=c;const l=nx*-.52+ny*.66+nz*.54+b;tone[i]=l<.08?0:l<.5?1:l<.86?2:3;};
 for(const q of prims){
  const g=q.g||0;
  if(q.k==='c'){
   const a=V(q.a),b=V(q.b),R=Math.max(q.r,q.s),dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1e-6;
   const x0=Math.floor(24+Math.min(a[0],b[0])-R),x1=Math.ceil(24+Math.max(a[0],b[0])+R),y0=Math.floor(FEET-Math.max(a[1],b[1])-R),y1=Math.ceil(FEET-Math.min(a[1],b[1])+R);
   for(let y=Math.max(1,y0);y<=Math.min(46,y1);y++)for(let x=Math.max(1,x0);x<=Math.min(46,x1);x++){
    const X=x+.5-24,Y=FEET-y-.5,t=clamp(((X-a[0])*dx+(Y-a[1])*dy)/L,0,1),r=mix(q.r,q.s,t),ex=X-a[0]-dx*t,ey=Y-a[1]-dy*t,d=ex*ex+ey*ey;
    if(d>r*r)continue;const h=Math.sqrt(r*r-d);put(y*CELL+x,mix(a[2],b[2],t)+h,ex/r,ey/r,h/r,q.c,g,q.l);}
  }else if(q.k==='d'){ /* จุดรายละเอียด 1–2 พิกเซล เช่น ตา ไฟแว่น */
   const n=V(q.n,1);if(n[2]<.12)continue;const p=V(q.a),X=Math.round(24+p[0]-q.w/2),Y=Math.round(FEET-p[1]-q.h/2);
   for(let y=Y;y<Y+q.h;y++)for(let x=X;x<X+q.w;x++)if(x>0&&y>0&&x<47&&y<47){const i=y*CELL+x;if(p[2]>zb[i]-1.6){zb[i]=Math.max(zb[i],p[2]);cols[i]=q.c;tone[i]=q.t;grp[i]=g;}}
  }else{ /* e = ทรงรี, b = กล่อง หมุนตามแกน q.m */
   const c=V(q.a),m=(q.m||[[1,0,0],[0,1,0],[0,0,1]]).map(v=>V(v,1)),h=q.r;
   const ex=q.k==='e'?Math.hypot(m[0][0]*h[0],m[1][0]*h[1],m[2][0]*h[2]):Math.abs(m[0][0]*h[0])+Math.abs(m[1][0]*h[1])+Math.abs(m[2][0]*h[2]);
   const ey=q.k==='e'?Math.hypot(m[0][1]*h[0],m[1][1]*h[1],m[2][1]*h[2]):Math.abs(m[0][1]*h[0])+Math.abs(m[1][1]*h[1])+Math.abs(m[2][1]*h[2]);
   for(let y=Math.max(1,Math.floor(FEET-c[1]-ey));y<=Math.min(46,Math.ceil(FEET-c[1]+ey));y++)for(let x=Math.max(1,Math.floor(24+c[0]-ex));x<=Math.min(46,Math.ceil(24+c[0]+ex));x++){
    const X=x+.5-24-c[0],Y=FEET-y-.5-c[1];
    if(q.k==='e'){
     let A=0,B_=0,C_=-1;const o=[],d=[];for(let i=0;i<3;i++){o[i]=(m[i][0]*X+m[i][1]*Y)/h[i];d[i]=m[i][2]/h[i];A+=d[i]*d[i];B_+=o[i]*d[i];C_+=o[i]*o[i];}
     const D=B_*B_-A*C_;if(D<0)continue;const t=(-B_+Math.sqrt(D))/A;let n=[0,0,0];
     for(let i=0;i<3;i++){const v=(o[i]+d[i]*t)/h[i];for(let j=0;j<3;j++)n[j]+=m[i][j]*v;}
     if(q.cut!==undefined&&(o[1]+d[1]*t)*h[1]<q.cut)continue;
     const l=Math.hypot(...n);put(y*CELL+x,c[2]+t,n[0]/l,n[1]/l,n[2]/l,q.c,g,q.l);
    }else{
     let lo=-1e9,hi=1e9,ax=0,ok=true;for(let i=0;i<3;i++){const o=m[i][0]*X+m[i][1]*Y,d=m[i][2];if(Math.abs(d)<1e-5){if(Math.abs(o)>h[i]){ok=false;break;}continue;}
      let u=(-h[i]-o)/d,v=(h[i]-o)/d;if(u>v)[u,v]=[v,u];if(v<hi){hi=v;ax=i;}lo=Math.max(lo,u);if(lo>hi){ok=false;break;}}
     if(!ok)continue;const s=Math.sign(m[ax][2]);put(y*CELL+x,c[2]+hi,m[ax][0]*s,m[ax][1]*s,m[ax][2]*s,q.c,g,q.l);
    }
   }
  }
 }
 /* เส้นขอบมืดด้านนอก และเส้นคั่นชิ้นส่วนด้านใน */
 for(let y=0;y<CELL;y++)for(let x=0;x<CELL;x++){
  const i=y*CELL+x,o=((oy+y)*W_+ox+x)*4,nb=[x>0?i-1:-1,x<47?i+1:-1,y>0?i-CELL:-1,y<47?i+CELL:-1];
  if(tone[i]<0){let c=null;for(const j of nb)if(j>=0&&tone[j]>=0){c=cols[j];break;}
   if(c){out[o]=c[0][0]*.3+6;out[o+1]=c[0][1]*.28+4;out[o+2]=c[0][2]*.34+8;out[o+3]=255;}continue;}
  let t=tone[i];for(const j of nb)if(j>=0&&tone[j]>=0&&grp[j]!==grp[i]&&zb[j]-zb[i]>1.4){t=Math.max(0,t-2);break;}
  const c=cols[i][t];out[o]=c[0];out[o+1]=c[1];out[o+2]=c[2];out[o+3]=255;
 }
}
function pose(t,f){
 const kit=KIT[t.fac],B=RAMP[kit[0]],D=RAMP[kit[1]],hat=kit[2],hvy=t.role==='hvy',P=[],bulk=hvy?(t.tier>=4?1.22:1.12):1;
 const cap=(a,b,r,s,c,g,l)=>P.push({k:'c',a,b,r,s,c,g,l}),ell=(a,r,c,g,o)=>P.push({k:'e',a,r,c,g,...o}),bx=(a,r,c,g,m,l)=>P.push({k:'b',a,r,c,g,m,l}),dot=(a,n,w,h,c,tn,g)=>P.push({k:'d',a,n,w,h,c,t:tn,g});
 let st='idle',k=0;for(const n in FR)if(f>=FR[n][0]&&f<FR[n][0]+FR[n][1]){st=n;k=f-FR[n][0];}
 let hy=13,lean=0,fL=[2.8,1.5,.6],fR=[-2.8,1.5,-.8],bob=0,fall=0,gun='low',kick=0;
 if(st==='idle')bob=k*.6;
 if(st==='walk'||st==='run'){
  const r=st==='run',p=k/6*Math.PI*2,A=r?7:4.6,H=r?4.6:2.4,leg=q=>[Math.max(0,Math.cos(q))*H,Math.sin(q)*A];
  const l=leg(p),q=leg(p+Math.PI);fL=[2.4,1.5+l[0],l[1]];fR=[-2.4,1.5+q[0],q[1]];bob=Math.abs(Math.cos(p))*(r?1.6:.9);lean=r?2.8:.8;if(r)hy=12.4;
 }
 if(st==='aim'||st==='shoot'){gun='aim';fL=[3,1.5,2.6];fR=[-3.2,1.5,-2.6];hy=12.3;lean=.8;if(st==='shoot')kick=1.6;}
 if(st==='caim'||st==='cshoot'){gun='aim';hy=7;fL=[3.2,1.5,4];fR=[-3,1.5,-3.6];lean=1.2;if(st==='cshoot')kick=1.6;}
 if(st==='cover'){gun='tuck';hy=5.4;fL=[3.2,1.5,3.4];fR=[-3.2,1.5,1];lean=3.4;}
 if(st==='reload'){gun='reload';fL=[3,1.5,1.6];fR=[-3,1.5,-1.4];hy=12.4;}
 if(st==='heal'){gun='heal';fL=[3,1.5,2];fR=[-3,1.5,-1.5];lean=1.6;}
 if(st==='revive'){gun='revive';hy=6.6;fL=[3.2,1.5,4];fR=[-3,1.5,-3.6];lean=4.4;}
 if(st==='fall'){gun='drop';fall=[.35,1,1.5][k];hy=12.5;fL=[4,1.6,1.2];fR=[-3,1.6,k?2.5:-1];}
 const hip=[0,hy+bob,0],ch=[0,hy+8+bob,lean],hd=[0,hy+16.6+bob+(st==='cover'?-2:0),lean*1.55+.4],wd=5.1*bulk;
 /* ขาและรองเท้า */
 for(const[s,ft]of[[1,fL],[-1,fR]]){
  const h=[s*2.5*bulk,hip[1],0],kn=[s*3.1*bulk,(h[1]+ft[1])/2+.8,(h[2]+ft[2])/2+2.2+Math.max(0,(13-hy)*.45)];
  cap(h,kn,2.7*bulk,2.4*bulk,D,s>0?1:2);cap(kn,[ft[0],ft[1]+1.6,ft[2]],2.3*bulk,1.9*bulk,D,s>0?1:2);cap([ft[0],ft[1],ft[2]-.3],[ft[0],ft[1]-.1,ft[2]+2.3],1.8*bulk,1.6*bulk,RAMP.boot,s>0?1:2);
  if(hat==='visor')bx([kn[0],kn[1],kn[2]+2],[1.6,1.8,.7],RAMP.grey,s>0?1:2);
 }
 /* ลำตัว เสื้อเกราะ เข็มขัด */
 ell([0,hip[1]+1,hip[2]+.2],[4.3*bulk,3.2,3.5*bulk],D,3);ell([0,ch[1]-1,ch[2]*.8],[wd,6.4,3.9*bulk],B,3);
 bx([0,hip[1]+2.4,ch[2]*.35],[4.4*bulk,.9,3.8*bulk],RAMP.boot,3);
 if(hat!=='cap'){bx([0,ch[1]-.6,ch[2]*.8+.2],[4*bulk,4,3.9*bulk],hat==='visor'||hat==='riot'?B:D,4,null,.04);for(const s of[-2.6,0,2.6])bx([s*bulk,ch[1]-3,ch[2]*.7+4.1*bulk],[1,1.5,.7],hat==='mask'?RAMP.gun:B,4);}
 else{cap([3.6,ch[1]+4,ch[2]+2.6],[-3.4,ch[1]-4,ch[2]+3.2],.9,.9,RAMP.wood,4);}
 if(hat==='visor')for(const s of[1,-1])ell([s*6.4*bulk,ch[1]+3.4,ch[2]],[2.8*bulk,2.6,3],RAMP.grey,5,{l:.1});
 if(hat==='riot')for(const s of[1,-1])bx([s*6*bulk,ch[1]+3.4,ch[2]],[2.1*bulk,1.7,2.8],RAMP.shield,5);
 /* เป้หลัง บอกบทบาท */
 if(t.role==='med'){bx([0,ch[1]-.4,ch[2]-5.4],[4,4.6,2.2],RAMP.white,6);const n=[0,0,-1];dot([0,ch[1]-.4,ch[2]-7.7],n,5,2,RAMP.red,2,6);dot([0,ch[1]-.4,ch[2]-7.7],n,2,5,RAMP.red,2,6);}
 else if(hvy)bx([0,ch[1]-.6,ch[2]-5.2*bulk],[3.8*bulk,4.6,2],t.tier>=4?RAMP.greyD:RAMP.greenD,6);
 else if(t.role==='snp')cap([-4,ch[1]+4,ch[2]-4.6],[3.6,ch[1]-4,ch[2]-4.6],1.7,1.7,D,6);
 else bx([0,ch[1],ch[2]-4.6],[3.1,3.3,1.4],D,6);
 /* หัว หน้า หมวก */
 const H=hd;ell(H,[4.9,5.1,4.8],hat==='mask'?B:RAMP.skin,7);
 if(hat!=='mask'&&hat!=='visor'){for(const s of[1,-1])dot([H[0]+s*1.9,H[1]-.6,H[2]+4.6],[s*.35,0,1],1,2,RAMP.boot,0,7);ell([0,H[1]-.4,H[2]-1.7],[4.7,4.5,3.9],RAMP.wood,7,{l:-.25});}
 if(hat==='cap'){ell([0,H[1]+1.2,H[2]-.2],[5.4,4.9,5.3],B,8,{cut:.4,l:.05});bx([0,H[1]+1.6,H[2]+5.6],[3.7,.55,2],D,8);if(t.role==='snp')ell([0,H[1]+1.8,H[2]],[7,.9,6.8],D,8);bx([0,H[1]+2.2,H[2]],[5.5,.6,5.4],D,8);}
 if(hat==='helm'){ell([0,H[1]+.8,H[2]-.3],[6.2,5.7,6.1],B,8,{cut:-.4});ell([0,H[1]+.7,H[2]-.2],[6.5,1,6.5],D,8);bx([0,H[1]+4.6,H[2]+3.6],[1.3,1,1.2],RAMP.greenD,8);cap([4.4,H[1]-1,H[2]+1],[2.4,H[1]-4.6,H[2]+2.4],.6,.6,D,8);}
 if(hat==='mask'){ell([0,H[1]+1,H[2]-.3],[5.6,5,5.4],RAMP.blackD,8,{cut:0});if(t.role==='snp'){ell([0,H[1]+.3,H[2]-1.2],[6.4,6,5.8],RAMP.greyD,8,{cut:-4,l:-.15});ell([0,H[1]-5,H[2]-.4],[5.8,2,4.8],RAMP.greyD,8);}
  bx([0,H[1]+.6,H[2]+4.4],[4.3,1.5,1.2],RAMP.gun,9);for(const s of[1.9,-1.9]){cap([s,H[1]+.6,H[2]+5],[s,H[1]+.6,H[2]+6.8],1.4,1.3,RAMP.gun,9);dot([s,H[1]+.6,H[2]+8],[0,0,1],2,2,[0,0,[92,255,150],[92,255,150]],2,9);}}
 if(hat==='visor'){ell([0,H[1]+.5,H[2]-.2],[5.9,5.9,5.8],RAMP.grey,8);bx([0,H[1]+.3,H[2]+4.9],[4.4,1.5,1.2],RAMP.gun,8);dot([0,H[1]+.3,H[2]+6.2],[0,0,1],7,2,RAMP.gold,2,9);for(const s of[1,-1])dot([s*5.8,H[1]+.3,H[2]+2],[s,0,.2],2,2,RAMP.gold,1,9);bx([0,H[1]+5.2,H[2]-1],[.8,1,4],RAMP.greyD,8);}
 if(hat==='riot'){ell([0,H[1]+.6,H[2]-.4],[6.8,6.2,6.6],B,8,{cut:-1});ell([0,H[1]-.6,H[2]-.8],[7.3,1.4,7.1],D,8);bx([0,H[1]+2.4,H[2]+5.6],[4.6,1.1,1],RAMP.shield,8);bx([0,H[1]-3.6,H[2]-4.6],[4.8,2.4,1],D,8);}
 if(t.tier>=4)for(const s of[1,-1])dot([s*6.4*bulk,ch[1]+4,ch[2]+2.4],[s*.6,0,.6],2,2,RAMP.gold,2,5);
 /* อาวุธ */
 const med=t.role==='med',snp=t.role==='snp',len=snp?25:hvy?(t.tier>=4?21:19):med?11:17;let a,b,hL,hR;
 if(gun==='aim'){const y=ch[1]+(hvy?0:3.4);a=[-2.6,y,ch[2]-1-kick];b=[-1.4,y+(kick?.6:0),ch[2]-1+len-kick];hR=[-2.4,y-1.2,ch[2]+3-kick];hL=[-.8,y-.8,ch[2]+(hvy?7:8.4)-kick];}
 if(gun==='low'){a=[-4,ch[1]-4.6,ch[2]+3];b=[-4+len*.55,ch[1]-2+len*.12,ch[2]+3.4+len*.62];hR=[-3.2,ch[1]-4.6,ch[2]+4.8];hL=[1.6,ch[1]-2.8,ch[2]+7.2];}
 if(gun==='tuck'){a=[-2,ch[1]-5,ch[2]+3.6];b=[1,ch[1]-5+len*.8,ch[2]+4.4];hR=[-2,ch[1]-3,ch[2]+4.6];hL=[1.6,ch[1]+1,ch[2]+5];}
 if(gun==='reload'){a=[-3.4,ch[1]-2,ch[2]+2.4];b=[-1,ch[1]+len*.42,ch[2]+2.4+len*.75];hR=[-3,ch[1]-2.4,ch[2]+3.8];hL=[[.6,ch[1]-1.4,ch[2]+6],[3.4,ch[1]-6,ch[2]+3],[.4,ch[1]-3.6,ch[2]+5.6]][k];if(k)bx([hL[0],hL[1]-1,hL[2]+.6],[.9,1.7,.9],RAMP.gun,11);}
 if(gun==='heal'||gun==='revive'){a=[5,ch[1]-6,ch[2]-4];b=[-3,ch[1]+2.6,ch[2]-7.8];const d=gun==='revive';hR=[-2+k*.5,d?ch[1]-9+k*2:ch[1]+1+k,ch[2]+(d?6.5:8)];hL=[2.2,d?ch[1]-8.4+k*1.6:ch[1]-1-k*.8,ch[2]+(d?6.8:7.6)];if(!d)bx([hL[0],hL[1]+.6,hL[2]+1.6],[2.2,1.7,1],RAMP.white,11),dot([hL[0],hL[1]+.6,hL[2]+2.8],[0,0,1],2,2,RAMP.red,2,11);}
 if(gun==='drop'){a=[-9,3,-4];b=[-9,5,-4+len*.8];hR=[-8,ch[1]-2,1.5];hL=[8,ch[1]+1,1];}
 {
  const ax=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...ax),z=ax.map(v=>v/L);let x=[z[2],0,-z[0]];const xl=Math.hypot(...x)||1;x=x.map(v=>v/xl);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],m=[x,y,z];
  const at=(k_,u=0)=>[a[0]+z[0]*L*k_+y[0]*u,a[1]+z[1]*L*k_+y[1]*u,a[2]+z[2]*L*k_+y[2]*u],G=RAMP.gun;
  if(hvy){const big=t.tier>=4;bx(at(.3),[1.7,2.1,L*.3],G,10,m);bx(at(.78),[1.1,1.1,L*.24],G,10,m,.12);bx(at(.36,-2.9),[1.9,1.7,1.9],RAMP.greenD,10,m);if(big){bx(at(.8,1.5),[.7,.7,L*.18],G,10,m);bx(at(.1),[1.8,2.1,1.8],RAMP.greyD,10,m);}
   if(t.name==='Fortress Gunner')bx(at(.56,.4),[4.4,3.7,.6],RAMP.shield,12,m);}
  else if(snp){bx(at(.16),[.95,1.4,L*.17],RAMP[hat==='mask'?'gun':'wood'],10,m);bx(at(.46),[.85,1,L*.16],G,10,m);bx(at(.8),[.55,.55,L*.21],G,10,m,.15);bx(at(.44,2.1),[.7,.8,2.4],G,10,m,.1);dot(at(.6,2.1),[0,0,1],1,1,[0,0,[140,220,255],[140,220,255]],2,10);}
  else{bx(at(.14),[.85,1.4,L*.15],RAMP[hat==='cap'?'wood':'gun'],10,m);bx(at(.46),[.95,1.25,L*.2],G,10,m);bx(at(.84),[.6,.6,L*.17],G,10,m,.12);bx(at(.5,-2.3),[.7,1.6,.9],G,10,m);if(!med)bx(at(.46,1.8),[.6,.6,1.1],G,10,m);}
 }
 /* แขน */
 for(const[s,h]of[[1,hL],[-1,hR]]){const sh=[s*(wd+.5),ch[1]+3.4,ch[2]],el=[(sh[0]+h[0])/2+s*2.2,(sh[1]+h[1])/2-2.2,(sh[2]+h[2])/2-1],g=s>0?13:14;
  cap(sh,el,2.2*bulk,1.9*bulk,B,g);cap(el,h,1.9*bulk,1.5*bulk,B,g);ell(h,[1.6,1.6,1.6],hat==='cap'||hat==='riot'?RAMP.skin:RAMP.gun,g);
  if(med){dot([el[0]+s*1.4,(sh[1]+el[1])/2,(sh[2]+el[2])/2+1],[s,0,.5],3,3,RAMP.white,2,g);dot([el[0]+s*1.4,(sh[1]+el[1])/2,(sh[2]+el[2])/2+1],[s,0,.5],1,3,RAMP.red,2,g);}}
 if(t.name==='Shield Guard'){const low=gun==='drop',c=low?[7,ch[1]-4,3]:[2.6,hy+(st==='cover'?5:4.5)+bob,ch[2]+8.4];bx(c,[5.6,8.6,.9],RAMP.shield,12);bx([c[0],c[1]+4.6,c[2]+1],[3.6,1,.5],RAMP.gun,12);bx([c[0],c[1]-2,c[2]+1.1],[4.2,.7,.4],RAMP.brown,12);bx([c[0],c[1]-5.6,c[2]+1.1],[4.2,.7,.4],RAMP.brown,12);}
 return{P,fall};
}
const cellOf=(id,d,f)=>(id*8+d)*FRAMES+f;
const SHEET=(()=>{const w=COLS*CELL,h=Math.ceil(UNITS.length*8*FRAMES/COLS)*CELL,out=new Uint8Array(w*h*4);
 for(const t of UNITS)for(let f=0;f<FRAMES;f++){const{P,fall}=pose(t,f);for(let d=0;d<8;d++){const c=cellOf(t.id,d,f);raster(out,c%COLS*CELL,(c/COLS|0)*CELL,w,P,d*Math.PI/4,fall);}}
 return{w,h,out};})();
/* ช่องภาพทหารสำหรับหน้าจอ UI ดึงจากแผ่นเดียวกับที่ใช้ในสนาม */
const SP=CELL,cells=new Map();
function sprite(id,d,f){const n=cellOf(id,d,f);let c=cells.get(n);if(c)return c;
 c=document.createElement('canvas');c.width=c.height=CELL;const x=c.getContext('2d'),im=x.createImageData(CELL,CELL),X=n%COLS*CELL,Y=(n/COLS|0)*CELL;
 for(let y=0;y<CELL;y++)im.data.set(SHEET.out.subarray(((Y+y)*SHEET.w+X)*4,((Y+y)*SHEET.w+X+CELL)*4),y*CELL*4);x.putImageData(im,0,0);cells.set(n,c);return c;}
function paint(cv,src,sx=0,sy=0,sw=SP,sh=SP){cv.width=sw;cv.height=sh;const g=cv.getContext('2d');g.clearRect(0,0,sw,sh);g.drawImage(src,-sx,-sy);}
function portrait(id,full){const c=el('canvas','px');if(full)paint(c,sprite(id,1,0));else paint(c,sprite(id,1,0),12,2,24,24);return c;}
const roleIcon=t=>t.name==='Shield Guard'?'guard':t.role;
/* ---------- พื้นผิวพิกเซลวาดมือ ---------- */
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;};
/* noise ที่ต่อขอบได้เมื่อวนทุก P ช่อง */
function vn(x,y,P){const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=a=>((a%P)+P)%P;
 const a=h2(w(i),w(j)),b=h2(w(i+1),w(j)),c=h2(w(i),w(j+1)),d=h2(w(i+1),w(j+1));return mix(mix(a,b,u),mix(c,d,u),v);}
const T=256;
/* ผืนพิกเซลที่วาดเลยขอบแล้ววนกลับได้ */
class Pix{
 constructor(w=T,h=T){this.w=w;this.h=h;this.d=new Uint8ClampedArray(w*h*4);}
 set(x,y,c,a=255){x=((x|0)%this.w+this.w)%this.w;y=((y|0)%this.h+this.h)%this.h;const i=(y*this.w+x)*4;this.d[i]=c[0];this.d[i+1]=c[1];this.d[i+2]=c[2];this.d[i+3]=a;}
 mul(x,y,k){x=((x|0)%this.w+this.w)%this.w;y=((y|0)%this.h+this.h)%this.h;const i=(y*this.w+x)*4;this.d[i]*=k;this.d[i+1]*=k;this.d[i+2]*=k;}
 rect(x,y,w,h,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.set(x+i,y+j,c,a);}
 shade(x,y,w,h,k){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.mul(x+i,y+j,k);}
 fill(f){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const c=f(x,y);if(c)this.set(x,y,c,c[3]===undefined?255:c[3]);}return this;}
 crack(x,y,n,c,dx=1,dy=1){for(let i=0;i<n;i++){this.set(x,y,c);if(rnd()<.5)this.mul(x,y+1,1.12);if(rnd()<.62)x+=dx;if(rnd()<.62)y+=dy;if(rnd()<.12)dx=-dx;if(rnd()<.04&&n>12)this.crack(x,y,n>>2,c,-dx,dy);}}
 canvas(){const c=document.createElement('canvas');c.width=this.w;c.height=this.h;c.getContext('2d').putImageData(new ImageData(this.d,this.w,this.h),0,0);return c;}
}
const R_=a=>a.map(rgb);
const PAL={
 sand:R_(['#a08068','#b19177','#c0a287','#cdb298','#dac3aa','#e8d6bf']),
 dirt:R_(['#7d6354','#8c7161','#9b806e','#aa8f7b','#b9a08a']),
 pave:R_(['#6d6660','#817970','#958c80','#a89e8f','#bbb1a0','#cfc5b1']),gap:R_(['#4a3b34','#5b493d']),
 conc:R_(['#6c7075','#80848500'.slice(0,7),'#94978f','#a7a89d','#bab9ab','#cfcdbd']),
 adobe:R_(['#8f6449','#a87957','#be8f68','#d0a57b','#e0ba90','#efd0a8']),
 brick:R_(['#6e3f30','#85503a','#9c6246','#b37755']),
 stone:R_(['#5c5450','#726862','#8a7e74','#a09387','#b7aa9b','#cdc1af']),
 rock:R_(['#5b4744','#76594f','#91705f','#aa8872','#c1a088','#d8baa0','#ecd5bc']),
 roof:R_(['#5c2a26','#7a3a2e','#984c37','#b56243','#cf7d55','#e59d72']),
 metal:R_(['#5f676b','#7f888a','#a2a9a8','#bfc4bf','#d9dbd2','#f2f1e4']),
 rust:R_(['#4e2a20','#71402a','#935735','#b17143']),
 wood:R_(['#3f2a22','#5a3d2c','#775339','#936b48','#af855b','#c9a274']),
 cloth:R_(['#77786a','#8d8d7b','#a4a38d','#b9b79f','#cdcab1','#e0dcc3']),
 leaf:R_(['#22392b','#33552f','#4c7636','#6f9a41','#9cbd55','#c8d97e']),
 dry:R_(['#6b5130','#8f7040','#b39352','#d3b66f','#ecd798'])
};
const q=(p,v)=>p[clamp(Math.floor(v*p.length),0,p.length-1)];
/* โทนจาก noise ผสมจุดสลับแบบพิกเซล */
const grain=(x,y,s,P)=>vn(x/s,y/s,P)*.62+vn(x/(s/4),y/(s/4),P*4)*.26+h2(x,y)*.16-.02;
function pebbles(p,n,pal){for(let i=0;i<n;i++){const x=ri(0,T),y=ri(0,T),w=ri(1,3),h=ri(1,2),c=pick(pal);p.rect(x,y+1,w+1,h,p_dark);p.rect(x,y,w,h,c);p.set(x,y,pal[pal.length-1]);}}
const p_dark=rgb('#806a5a');
const cellsOf=(size,jit)=>{const n=T/size|0,pt=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)pt.push([(i+.5+(rnd()-.5)*jit)*size,(j+.5+(rnd()-.5)*jit)*size,rnd()]);
 return(x,y)=>{let a=1e9,b=1e9,id=0;const ci=x/size|0,cj=y/size|0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const I=(ci+i+n)%n,J=(cj+j+n)%n,q_=pt[J*n+I];let dx=Math.abs(q_[0]-x),dy=Math.abs(q_[1]-y);if(dx>T/2)dx=T-dx;if(dy>T/2)dy=T-dy;const d=Math.max(dx,dy)*.55+Math.hypot(dx,dy)*.5;if(d<a){b=a;a=d;id=q_[2];}else if(d<b)b=d;}return[b-a,id];};};
const TILE={};
TILE.sand=new Pix().fill((x,y)=>q(PAL.sand,.12+grain(x,y,42,T/42|0||1)*.74));
for(let i=0;i<60;i++){const x=ri(0,T),y=ri(0,T),n=ri(6,20);for(let k=0;k<n;k++){const yy=y+Math.round(Math.sin(k*.5+i)*1);TILE.sand.set(x+k,yy,PAL.sand[5]);TILE.sand.set(x+k,yy+1,PAL.sand[1]);}}
pebbles(TILE.sand,110,PAL.pave.slice(2));
TILE.dirt=new Pix().fill((x,y)=>q(PAL.dirt,.08+grain(x+31,y+7,32,8)*.86));pebbles(TILE.dirt,170,PAL.stone.slice(2));
{const v=cellsOf(16,.75);TILE.pave=new Pix().fill((x,y)=>{const[e,id]=v(x,y);if(e<1.5)return h2(x,y)<.3?PAL.dirt[1]:PAL.gap[h2(y,x)<.5?0:1];const up=v(x,(y+T-1)%T)[0]<1.5||v((x+T-1)%T,y)[0]<1.5,dn=v(x,(y+1)%T)[0]<1.5;
  return q(PAL.pave,.14+id*.42+grain(x,y,16,16)*.34+(up?.3:0)-(dn?.24:0));});for(let i=0;i<14;i++)TILE.pave.crack(ri(0,T),ri(0,T),ri(8,20),PAL.gap[1]);}
TILE.conc=new Pix().fill((x,y)=>{const jx=x%64,jy=y%64;if(jx===0||jy===0)return PAL.conc[0];return q(PAL.conc,.2+h2(x>>6,y>>6)*.12+grain(x,y,36,7)*.56+(jx===1||jy===1?.2:0)-(jx===63||jy===63?.12:0));});
for(let i=0;i<16;i++)TILE.conc.crack(ri(0,T),ri(0,T),ri(20,60),PAL.conc[0],rnd()<.5?1:-1,1);
for(let i=0;i<40;i++){const x=ri(0,T),y=ri(0,T);TILE.conc.shade(x,y,ri(2,5),ri(1,3),.82);}
TILE.adobe=new Pix().fill((x,y)=>{const row=y>>3,bx=(x+(row&1)*8)&15,by=y&7,m=vn(x/22,y/22,T/22|0),mm=m+h2(x>>1,y>>1)*.09;
 if(mm>.735){if(by===7||bx===15)return PAL.brick[0];return q(PAL.brick,.2+h2((x+(row&1)*8)>>4,row)*.55+(by===0?.3:0));}
 if(mm>.71)return PAL.adobe[0];return q(PAL.adobe,.2+grain(x,y,48,5)*.62+(vn(x/3,y/40,64)-.5)*.16);});
for(let i=0;i<12;i++)TILE.adobe.crack(ri(0,T),ri(0,T),ri(10,30),PAL.adobe[0],rnd()<.5?1:-1,1);
{/* กำแพงหินเรียงแถว */const rows=[];let y=0;while(y<T){let h=pick([10,12,14,16]);if(T-y-h<10)h=T-y;const r=[];let x=0;while(x<T){let w=ri(14,30);if(T-x-w<14)w=T-x;r.push([x,w,rnd()]);x+=w;}rows.push([y,h,r]);y+=h;}
 TILE.stone=new Pix();for(const[Y,h,r]of rows)for(const[X,w,v]of r)for(let j=0;j<h;j++)for(let i=0;i<w;i++){const e=i===0||j===h-1||((i<2||i>w-2)&&(j<1||j>h-3));TILE.stone.set(X+i,Y+j,e?PAL.gap[0]:q(PAL.stone,.16+v*.36+grain(X+i,Y+j,18,14)*.38+(j===0?.32:j===1?.14:0)+(i===1?.12:0)-(j===h-2?.2:0)));}
 for(let i=0;i<10;i++)TILE.stone.crack(ri(0,T),ri(0,T),ri(8,18),PAL.gap[1]);}
TILE.corr=new Pix().fill((x,y)=>{const k=[.98,.8,.62,.4,.2,.44,.66,.82][x&7],s=y%64,r=vn(x/20,y/34,12)+h2(x,y)*.1+(s<8?.1:0);if(s===0)return PAL.rust[0];if(r>.8)return q(PAL.rust,k*.95);return q(PAL.metal,k*.86+grain(x,y,30,8)*.18-.04-(s===63?.2:0)+(s===1?.14:0));});
TILE.roof=new Pix().fill((x,y)=>{const row=y>>3,xx=x+(row&1)*4,i=xx&7,j=y&7,id=h2((xx&255)>>3,row);if(j===7&&(i<1||i>6)||j===0&&i===0)return PAL.roof[0];return q(PAL.roof,[.3,.62,.86,.74,.6,.46,.32,.12][i]*.78+id*.26-(j===0?.34:0)+(j>=6?.22:0)-.02);});
TILE.wood=new Pix().fill((x,y)=>{const b=y/8|0,j=y&7,id=h2(b,3),cut=(x+(id*200|0))%(70+(id*50|0));if(j===7||cut===0)return PAL.wood[0];return q(PAL.wood,.18+id*.36+vn(x/14,y*.9+b*9,99)*.4+(j===0?.22:0)-(j===6?.12:0));});
for(let i=0;i<90;i++)TILE.wood.set(ri(0,T),ri(0,31)*8+pick([2,5]),PAL.wood[0]);
TILE.metal=new Pix().fill((x,y)=>{const i=x&31,j=y&31;if(i===0||j===0)return PAL.metal[0];const r=vn(x/16,y/16,16)+h2(x,y)*.12;if(r>.87)return q(PAL.rust,.4+h2(x,y)*.6);if((i===3||i===29)&&(j===3||j===29))return PAL.metal[5];if((i===3||i===29)&&(j===4||j===30))return PAL.metal[0];return q(PAL.metal,.42+grain(x,y,44,5)*.36+(i===1||j===1?.24:0)-(j===31||i===31?.2:0));});
TILE.cloth=new Pix().fill((x,y)=>{const s=x%48;if(s===0)return PAL.cloth[0];return q(PAL.cloth,.3+vn(x/9,y/60,28)*.4+vn(x/40,y/22,6)*.22+((x+y)&3?0:.05)+(s===1?.14:0)-(s===47?.12:0));});
for(let i=0;i<9;i++){const x=ri(0,T),y=ri(0,T),w=ri(8,14),h=ri(7,12);TILE.cloth.shade(x,y,w,h,.86);for(let k=0;k<w;k+=2){TILE.cloth.set(x+k,y,PAL.cloth[5]);TILE.cloth.set(x+k,y+h-1,PAL.cloth[0]);}}
{/* หน้าผา: ก้อนหินแตกเป็นชั้น ขอบบนรับแสง ร่องมืด */const v=cellsOf(32,.85),w=(x,y)=>v((x+Math.round(vn(x/9,y/9,28)*5)+T)%T,(((y+Math.round(vn(x/14,y/20,18)*6))*2)%T+T)%T);
 TILE.rock=new Pix().fill((x,y)=>{const[e,id]=w(x,y);if(e<2)return PAL.rock[h2(x,y)<.6?0:1];const up=w(x,(y+T-2)%T)[0]<2,dn=w(x,(y+2)%T)[0]<2,lf=w((x+T-2)%T,y)[0]<2;return q(PAL.rock,.2+id*.26+vn(x/40,y/16,6)*.14+grain(x,y,12,21)*.3+(up?.26:0)+(lf?.1:0)-(dn?.22:0));});
 for(let i=0;i<26;i++)TILE.rock.crack(ri(0,T),ri(0,T),ri(8,26),PAL.rock[0],rnd()<.5?1:-1,1);}
/* แผ่นรวมชิ้นเล็ก: หน้าต่าง ประตู ลัง ป้าย ใบไม้ ตาข่าย (มีส่วนโปร่งใส) */
const AT=new Pix(1024,256),REG={};let ax=2,ay=2,ah=0;
function det(name,w,h,fn){if(ax+w+4>1024){ax=2;ay+=ah+4;ah=0;}const o={x:ax,y:ay,w,h};REG[name]=o;ax+=w+4;ah=Math.max(ah,h);
 const s=(x,y,c,a)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<w&&y<h)AT.set(o.x+x,o.y+y,typeof c==='string'?rgb(c):c,a);},r=(x,y,ww,hh,c,a)=>{for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)s(x+i,y+j,c,a);};fn(s,r,w,h);
 /* ขยายสีขอบออกไปกันรอยต่อ */
 for(let k=-2;k<w+2;k++)for(const[a,b]of[[-1,0],[-2,0],[h,h-1],[h+1,h-1]]){const i=clamp(k,0,w-1),S=((o.y+b)*1024+o.x+i)*4,D=((o.y+a)*1024+o.x+k)*4;for(let c=0;c<4;c++)AT.d[D+c]=AT.d[S+c];}
 for(let j=0;j<h;j++)for(const[a,b]of[[-1,0],[-2,0],[w,w-1],[w+1,w-1]]){const S=((o.y+j)*1024+o.x+b)*4,D=((o.y+j)*1024+o.x+a)*4;for(let c=0;c<4;c++)AT.d[D+c]=AT.d[S+c];}}
const noisy=(s,pal,x,y,w,h,k=.5,a=.4)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)s(x+i,y+j,q(pal,k+(h2(x+i+ax,y+j)-.5)*a+(j===0||i===0?.24:0)-(j===h-1||i===w-1?.26:0)));};
const W3=R_(['#241b1c','#3c2c27','#5a4233','#7a5b42']),TEAL=R_(['#1f3f45','#2f5d60','#44807c','#68a598','#9accb6']),OLV=R_(['#2f3a25','#46532f','#61703e','#828f55','#a9b178']),RED=R_(['#5e2323','#8a3128','#b64a35','#db7350']),YEL=R_(['#8a5e1f','#c08a2c','#e5b545','#fbdd7e']),INK=R_(['#1c1b22','#2c2c35','#44454f']);
det('window',14,16,(s,r)=>{noisy(s,W3,0,0,14,16,.7);r(2,2,10,11,'#1d2c38');for(let y=2;y<13;y++)for(let x=2;x<12;x++)if((x+y)%9<3)s(x,y,'#3f6478');r(6,2,2,11,'#6b4c38');r(2,7,10,1,'#6b4c38');r(0,14,14,2,'#d8bd97');r(0,15,14,1,'#7a5b42');});
det('lit',14,16,(s,r)=>{noisy(s,W3,0,0,14,16,.7);for(let y=2;y<13;y++)for(let x=2;x<12;x++)s(x,y,y<5?'#ffdf94':h2(x,y)<.3?'#ffc765':'#ffb04a');r(6,2,2,11,'#7a4a2c');r(2,7,10,1,'#7a4a2c');r(0,14,14,2,'#d8bd97');});
det('shutter',7,16,(s,r)=>{noisy(s,TEAL,0,0,7,16,.5,.2);for(let y=2;y<14;y+=2)r(1,y,5,1,TEAL[0]);for(let y=3;y<14;y+=2)r(1,y,5,1,TEAL[3]);});
det('door',16,26,(s,r)=>{noisy(s,W3,0,0,16,26,.6);noisy(s,TEAL,2,2,12,24,.45,.3);r(4,5,8,6,TEAL[0]);r(5,6,6,4,'#28475a');r(4,14,8,8,TEAL[1]);r(4,14,8,1,TEAL[4]);r(11,13,2,2,'#ffd98a');});
det('gate',64,40,(s,r)=>{for(let y=0;y<40;y++)for(let x=0;x<64;x++)s(x,y,q(OLV,[.9,.7,.5,.2][x&3]*.7+h2(x,y)*.2+(y%10===0?-.4:0)));r(31,0,2,40,'#1c1b22');r(0,0,64,2,OLV[4]);for(let x=0;x<64;x++)for(let y=34;y<40;y++)s(x,y,(x+y)%8<4?YEL[2]:INK[1]);r(6,8,14,7,'#1d2c38');r(44,8,14,7,'#1d2c38');r(7,9,5,2,'#6f9bab');r(45,9,5,2,'#6f9bab');});
const crate=(p,mark)=>(s,r)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)s(x,y,q(p,.32+h2(y>>2,ax)*.3+h2(x,y)*.18+(y%4===0?.22:0)-(y%4===3?.3:0)));for(const v of[0,13]){r(v,0,3,16,p[2]);r(v,0,1,16,p[p.length-1]);r(v+2,0,1,16,p[0]);}r(0,0,16,2,p[3]);r(0,0,16,1,p[p.length-1]);r(0,14,16,1,p[2]);r(0,15,16,1,p[0]);for(const x of[1,14])for(const y of[1,14])s(x,y,'#e8dcb8');if(mark)mark(s,r);};
det('crate',16,16,crate(PAL.wood.slice(1)));det('crateX',16,16,crate(PAL.wood.slice(1),s=>{for(let i=3;i<13;i++){s(i,i,PAL.wood[5]);s(i,i+1,PAL.wood[0]);}}));
det('ammo',16,16,crate(OLV,(s,r)=>{r(5,6,6,4,YEL[2]);r(6,7,1,2,OLV[0]);r(8,7,1,2,OLV[0]);}));det('ammo2',16,16,crate(OLV,(s,r)=>{r(4,5,8,1,'#e8dcb8');r(4,9,8,1,'#e8dcb8');}));det('blue',16,16,crate(TEAL,(s,r)=>r(5,6,6,4,'#e6f0d8')));
const barrel=(p,b)=>(s,r,w)=>{for(let y=0;y<16;y++)for(let x=0;x<w;x++){const u=Math.sin((x%16+.5)/16*Math.PI);s(x,y,q(p,.12+u*.6+h2(x,y)*.18+(y===0||y===5||y===10?.26:0)-(y===6||y===11||y===15?.3:0)));}if(b)for(let x=0;x<w;x++)for(let y=7;y<10;y++)s(x,y,b);};
det('barrelR',32,16,barrel(RED,YEL[2]));det('barrelT',32,16,barrel(TEAL));det('barrelO',32,16,barrel(OLV,rgb('#d8cfa8')));det('barrelY',32,16,barrel(PAL.rust.concat([YEL[2]])));
det('lid',16,16,(s,r)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=Math.hypot(x-7.5,y-7.5);s(x,y,d>6.6?'#e4dfcb':d>5.6?'#4a4a4c':q(PAL.metal,.3+h2(x,y)*.3));}r(9,4,3,3,INK[1]);});
det('can',10,14,(s,r)=>{noisy(s,OLV,0,0,10,14,.5,.2);for(let i=2;i<8;i++){s(i,i+3,OLV[4]);s(9-i,i+3,OLV[0]);}r(2,0,6,2,INK[0]);r(3,1,4,1,OLV[3]);});
det('bag',16,8,(s,r)=>{for(let y=0;y<8;y++)for(let x=0;x<16;x++)s(x,y,q(PAL.adobe,.72-y*.075+((x*3+y*5)%7<2?-.09:0)+h2(x,y)*.12-(x<1||x>14?.2:0)));r(2,1,1,6,PAL.adobe[1]);});
det('tire',16,16,(s,r)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=Math.hypot(x-7.5,y-7.5);if(d<8)s(x,y,d>4.6?((Math.atan2(y-7.5,x-7.5)*5|0)&1&&d>6.8?INK[0]:INK[2]):d>3.4?'#8d8d7b':d>1.4?OLV[2]:'#d9dbd2');}});
det('tread',32,8,(s,r)=>{for(let y=0;y<8;y++)for(let x=0;x<32;x++)s(x,y,(x+((y<4)?y:7-y))%4<2?INK[2]:INK[0]);});
det('grille',28,16,(s,r)=>{noisy(s,OLV,0,0,28,16,.5,.2);r(8,3,12,9,INK[0]);for(let x=9;x<20;x+=2)r(x,3,1,9,OLV[2]);r(2,4,5,5,INK[1]);r(3,5,3,3,'#fff3c4');r(21,4,5,5,INK[1]);r(22,5,3,3,'#fff3c4');r(0,13,28,3,INK[2]);r(0,13,28,1,'#8d8d7b');});
det('wind',28,12,(s,r)=>{noisy(s,OLV,0,0,28,12,.5,.2);r(2,2,24,8,'#1b2a36');for(let y=2;y<10;y++)for(let x=2;x<26;x++)if((x+y*2)%17<5)s(x,y,'#4d7a8c');r(13,2,2,8,OLV[1]);});
det('cabside',20,20,(s,r)=>{noisy(s,OLV,0,0,20,20,.5,.2);r(3,3,13,7,'#1b2a36');for(let i=0;i<5;i++)s(5+i,8-i,'#6f9bab');r(3,12,14,1,OLV[0]);r(13,14,4,1,'#d9dbd2');r(6,14,4,4,'#d8cfa8');r(7,15,2,2,OLV[1]);});
det('vent',16,12,(s,r)=>{noisy(s,PAL.metal,0,0,16,12,.5,.2);for(let y=2;y<10;y+=2){r(2,y,12,1,INK[0]);r(2,y+1,12,1,PAL.metal[4]);}});
det('fan',16,16,(s,r)=>{noisy(s,PAL.metal,0,0,16,16,.55,.2);for(let y=2;y<14;y++)for(let x=2;x<14;x++){const d=Math.hypot(x-7.5,y-7.5);if(d<6)s(x,y,d<1.5?PAL.metal[4]:(Math.atan2(y-7.5,x-7.5)*1.6+9|0)&1?INK[2]:INK[0]);}});
const sign=(bg,fg,im)=>(s,r,w,h)=>{noisy(s,bg,0,0,w,h,.62,.16);im.forEach((l,y)=>[...l].forEach((c,x)=>{if(c==='#')s(x+(w-l.length>>1),y+(h-im.length>>1),fg);}));};
det('signStar',16,16,sign(OLV,'#fbeec0',['    ##    ','    ##    ','##########',' ######## ','  ######  ','  ######  ',' ###  ### ',' ##    ## ']));
det('signA',16,16,sign(TEAL,'#fff3cf',['  ####  ',' ##  ## ',' ##  ## ',' ###### ',' ##  ## ',' ##  ## ']));det('signB',16,16,sign(TEAL,'#fff3cf',[' #####  ',' ##  ## ',' #####  ',' ##  ## ',' ##  ## ',' #####  ']));
det('signFuel',16,16,sign(YEL,'#2c2c35',['   ##   ','  ####  ',' ###### ',' ###### ',' ###### ','  ####  ']));det('signDgr',16,14,sign(YEL,'#8a2620',['   ##   ','  #  #  ',' # ## # ',' # ## # ','#      #','########']));
det('sign07',24,14,sign(PAL.conc.slice(2),'#3b4a52',[' #### ###### ','##  ##    ## ','##  ##   ##  ','##  ##  ##   ','##  ##  ##   ',' ####   ##   ']));det('arrow',20,10,sign(PAL.wood.slice(2),'#fff0c8',['       ##   ','##########  ','############','##########  ','       ##   ']));
det('hazard',32,6,(s)=>{for(let y=0;y<6;y++)for(let x=0;x<32;x++)s(x,y,(x+y)%8<4?q(YEL,.8-y*.09):INK[y>4?0:1]);});
det('stripe',32,8,(s)=>{for(let y=0;y<8;y++)for(let x=0;x<32;x++)s(x,y,q((x>>2)&1?RED:PAL.cloth,.9-y*.09+h2(x,y)*.1));});
det('screen',12,9,(s,r)=>{r(0,0,12,9,INK[1]);r(1,1,10,7,'#12382f');for(let x=1;x<11;x++)s(x,4+Math.round(Math.sin(x*1.3)*2),'#7dffb0');});
det('console',16,10,(s,r)=>{noisy(s,PAL.metal,0,0,16,10,.4,.2);r(2,2,5,4,'#164a3e');r(3,3,2,1,'#8dffc0');for(let i=0;i<4;i++){s(9+i*2-(i>2?1:0),3,pick(['#ff6b45','#ffd34d','#7dffb0']));s(9+i,6,INK[0]);}});
det('white',4,4,(s,r)=>r(0,0,4,4,'#ffffff'));det('dark',4,4,(s,r)=>r(0,0,4,4,'#26232a'));det('water',16,16,(s)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)s(x,y,q(TEAL,.4+vn(x/4,y/2,8)*.5));});
det('flag',32,20,(s)=>{for(let y=0;y<20;y++)for(let x=0;x<32;x++){const d=Math.hypot(x-15.5,y-9.5);s(x,y,q(d<5?YEL:y<4||y>15?PAL.cloth:RED,.62+Math.sin(x*.6)*.16+h2(x,y)*.1));}});
det('flagN',32,20,(s)=>{for(let y=0;y<20;y++)for(let x=0;x<32;x++)s(x,y,q(x>y*.6+6&&x<y*.6+15?PAL.cloth:YEL,.62+Math.sin(x*.6)*.16+h2(x,y)*.1));});
for(const[n,p]of[['shirtO',OLV],['shirtK',PAL.dry],['shirtW',PAL.cloth]])det(n,12,14,(s,r)=>{for(let y=0;y<14;y++)for(let x=0;x<12;x++)if(y<5||(x>1&&x<10))s(x,y,q(p,.4+vn(x/3,y/5,9)*.5+(x===0||x===2?.1:0)-(y===13?.2:0)));r(5,0,2,2,p[0]);r(5,3,1,8,p[0]);});
det('tools',32,18,(s,r)=>{noisy(s,PAL.wood,0,0,32,18,.45,.3);for(let i=0;i<6;i++){const x=3+i*5,c=pick([PAL.metal[4],RED[2],TEAL[3]]);r(x,3,1,10,c);r(x-1,3,3,3,c);s(x+1,13,INK[0]);}r(0,15,32,1,PAL.wood[5]);r(0,16,32,2,PAL.wood[0]);});
/* ส่วนโปร่งใส */
det('ladder',10,64,(s,r)=>{for(let y=0;y<64;y++){for(const x of[0,8]){s(x,y,PAL.metal[4]);s(x+1,y,PAL.metal[1]);}if(y%6<2)r(2,y,6,1,PAL.metal[y%6?1:4]);}});
det('truss',32,16,(s,r)=>{r(0,0,32,2,PAL.metal[3]);r(0,1,32,1,PAL.metal[1]);r(0,14,32,2,PAL.metal[2]);for(let i=0;i<14;i++){for(const k of[0,16]){s(k+i,1+i,PAL.metal[3]);s(k+i+1,1+i,PAL.metal[1]);s(k+15-i,1+i,PAL.metal[2]);}}});
det('mesh',32,32,(s,r)=>{for(let y=0;y<32;y++)for(let x=0;x<32;x++)if((x+y)%6===0||(x-y+36)%6===0)s(x,y,PAL.metal[(x+y)%6?3:1]);r(0,0,32,1,PAL.metal[4]);r(0,1,32,1,PAL.metal[1]);});
det('wire',32,10,(s,r)=>{for(let x=0;x<32;x++){const a=x/32*Math.PI*8;for(const o of[0,1.6]){s(x,4.5+Math.sin(a+o)*4,PAL.metal[Math.cos(a+o)>0?4:1]);}if(x%4===0)s(x,ri(1,8),PAL.metal[5]);}});
const NETP=R_(['#4d5532','#6d7443','#8f9156','#b0a566','#a5814f']);
det('net',64,64,(s,r)=>{for(let y=0;y<64;y++)for(let x=0;x<64;x++){const v=vn(x/7,y/6,10)+h2(x>>1,y>>1)*.24;if(v>.42||x%8===0||y%8===0)s(x,y,q(NETP,vn(x/10,y/10,7)*.7+h2(x,y)*.24-(v<.5?.2:0)));}});
const LF=PAL.leaf;
for(let v=0;v<2;v++)det('frond'+v,48,26,(s)=>{/* ทางปาล์ม โคนซ้าย ปลายขวา */for(let x=0;x<48;x++){const y=5+Math.pow(x/48,2)*9,L=Math.sin(Math.min(1,(x+6)/46)*Math.PI)*12+2;for(const d of[-1,1])if((x+v)%3||x<6)for(let k=0;k<L*(d<0?.62:1);k++){const X=x+k*.75,Y=y+d*k*.8;s(X,Y,q(LF,(d<0?.78:.44)+(k<2?-.22:0)+h2(x,d+v)*.2-k/L*.08));}s(x,y,PAL.dry[x<14?2:3]);s(x,y+1,LF[1]);}});
det('fdry',40,20,(s)=>{for(let x=0;x<40;x++){const y=3+x*x/140,L=8*Math.sin((x+4)/44*Math.PI)+1;if(x%3)for(const d of[-1,1])for(let k=0;k<L*(d<0?.5:1);k++)s(x+k*.6,y+d*k,q(PAL.dry,(d<0?.7:.35)+h2(x,k)*.2));s(x,y,PAL.dry[1]);}});
det('trunk',16,32,(s)=>{for(let y=0;y<32;y++)for(let x=0;x<16;x++){const j=(y+Math.abs(x%8-4)*.8)%6;s(x,y,q(PAL.wood,.28+Math.sin((x+.5)/16*Math.PI)*.34+(j<1?.3:j>4.6?-.3:0)+h2(x,y)*.16));}});
for(let v=0;v<3;v++)det('bush'+v,30,26,(s)=>{const pal=v===1?R_(['#3a3b2a','#565a37','#78794a','#a09c62','#c8c08a','#e6dcae']):LF;for(let i=0;i<34;i++){const a=rr(.05,3.09),l=rr(6,19),cx=15+Math.cos(a)*l*.78,cy=24-Math.sin(a)*l,z=rr(2,4),li=.24+(24-cy)/26*.5-(cx-15)/60;for(let y=-z;y<=z;y++)for(let x=-z;x<=z;x++)if(Math.abs(x)+Math.abs(y)*1.2<z+h2(x+i,y)*1.4)s(cx+x,cy+y,q(pal,li+(y<-z*.3?.24:y>z*.3?-.22:0)-(x>0?.07:0)));}for(let k=0;k<7;k++){const x=ri(4,25);s(x,ri(6,18),v===2?pick(['#ff9d8a','#ffe2a0']):pal[5]);}});
for(let v=0;v<3;v++)det('grass'+v,16,14,(s)=>{const pal=v===1?LF.slice(1):PAL.dry;for(let i=0;i<13;i++){let x=rr(5,11);const dx=rr(-.5,.5),h=ri(6,13);for(let k=0;k<h;k++){s(x,13-k,q(pal,.15+k/h*.8+(i%3)*.06));x+=dx*(k/h+.3);}}});
for(const[n,c,d]of[['flowR','#ef6a5e','#ffc2a0'],['flowW','#fff4dc','#ffd34d'],['flowP','#b684d6','#ecc9ff']])det(n,14,12,(s,r)=>{for(let i=0;i<4;i++){const x=2+i*3,y=ri(2,6);for(let k=y;k<12;k++)s(x,k,LF[2+(k&1)]);r(x-1,y,3,1,c);r(x,y-1,1,3,c);s(x,y,d);s(x+1,8,LF[4]);}});
det('dead',30,28,(s)=>{const b=(x,y,a,l,w)=>{for(let k=0;k<l;k++){s(x,y,PAL.wood[3]);if(w>1)s(x+1,y,PAL.wood[1]);x+=Math.cos(a);y-=Math.sin(a);a+=rr(-.16,.16);if(k>3&&rnd()<.17)b(x,y,a+pick([-.7,.7]),l*.5,1);}};for(const a of[1.1,1.6,2.1])b(15,27,a,20,2);});
det('puff',16,16,(s)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=Math.hypot(x-7.5,y-7.5)+h2(x>>1,y>>1)*2.4;if(d<7.6)s(x,y,q(PAL.sand,.95-d*.07));}});
det('flash',16,16,(s)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const a=Math.abs(x-7.5),b=Math.abs(y-7.5),d=Math.min(a,b)*2.4+Math.max(a,b);if(d<7.6||Math.hypot(a,b)<4)s(x,y,d<3.6?'#ffffff':d<5.8?'#ffe28a':'#ff9a3c');}});
det('spark',4,4,(s,r)=>r(1,1,2,2,'#ffd890'));
/* ---------- เรนเดอเรอร์ แสง และวัสดุ ---------- */
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:false,powerPreference:'high-performance'});}catch(e){fatal('เบราว์เซอร์นี้เปิด WebGL ไม่ได้ ลองเปิดการเร่งด้วยฮาร์ดแวร์หรือใช้เบราว์เซอร์อื่น');}
renderer.autoClear=false;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const GL2=renderer.capabilities.isWebGL2,HDR=GL2&&!!renderer.extensions.get('EXT_color_buffer_float');
/* ค่าความละเอียดของภาพ: ต่ำ/กลาง/สูง */
const QUALITY={
 high:{px:2,shadow:4096,dof:28,ao:12,shafts:true,haze:true},
 med:{px:1.5,shadow:2048,dof:14,ao:7,shafts:true,haze:false},
 low:{px:1,shadow:2048,dof:10,ao:6,shafts:false,haze:false}};
const L3=h=>new THREE.Color(h).convertSRGBToLinear();
const scene=new THREE.Scene(),overlay=new THREE.Scene();scene.fog=new THREE.Fog(L3('#c9cdc2'),260,900);
const PITCH=36*Math.PI/180,FOV=26,REACH=Math.tan(17*Math.PI/180)/Math.tan(FOV/2*Math.PI/180);
const camera=new THREE.PerspectiveCamera(FOV,1,1,1400);
const hemi=new THREE.HemisphereLight(L3('#97b9c8'),L3('#94796c'),.92);scene.add(hemi);
const sun=new THREE.DirectionalLight(L3('#ffe9c6'),2.75);sun.castShadow=true;sun.shadow.bias=-.0006;sun.shadow.normalBias=.12;scene.add(sun,sun.target);
const W=(x,y,h=0)=>new THREE.Vector3(x-60,h,90-y);
const U={uTime:{value:0},uCloud:{value:null},uSun:{value:new THREE.Vector3()},uShadow:{value:null},uShadowM:{value:sun.shadow.matrix}};
{const n=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const v=vn(x/32,y/32,4)*.55+vn(x/16,y/16,8)*.3+vn(x/6.4,y/6.4,20)*.15,i=(y*128+x)*4;n[i]=n[i+1]=n[i+2]=v*255;n[i+3]=255;}
 const t=new THREE.DataTexture(n,128,128,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uCloud.value=t;}
const G_CLOUD=`uniform sampler2D uCloud;uniform float uTime;
float field(vec2 p){return max(abs(p.x)-60.,abs(p.y)-90.);}
float cloudK(vec3 p){float n=texture2D(uCloud,p.xz*.0036+vec2(uTime*.0022,uTime*.0012)).r;return 1.-smoothstep(.5,.64,n)*mix(.1,.72,smoothstep(-6.,16.,field(p.xz)));}`;
function toTex(c,repeat){const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
/* ฉากนอกสนามจะจางหายเมื่อบังพื้นที่รบ (fade) */
function patch(m,fade){
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uTime:U.uTime,uCloud:U.uCloud});
  s.vertexShader='attribute float sway;uniform float uTime;varying vec3 vWp;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   if(sway>0.)transformed+=vec3(sin(uTime*1.5+position.x*.31+position.z*.23),sin(uTime*2.3+position.x*.7)*.35,cos(uTime*1.2+position.z*.37))*sway;
   if(sway<0.)transformed.z+=sin(uTime*5.5-position.x*1.7+position.y*.4)*-sway;`)
   .replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vWp;\n'+G_CLOUD+s.fragmentShader.replace(/\( gl_FrontFacing \)/g,'true').replace('getShadowMask()','(getShadowMask()*cloudK(vWp))')
   .replace('#include <clipping_planes_fragment>',fade?`#include <clipping_planes_fragment>
   if(vWp.y>1.6&&cameraPosition.y>vWp.y){vec3 h=cameraPosition+(vWp-cameraPosition)*(cameraPosition.y-1.5)/(cameraPosition.y-vWp.y);
    float k=1.-smoothstep(-5.,1.5,field(h.xz));vec2 g=mod(floor(gl_FragCoord.xy),4.);
    float b=mod(g.x*2.+g.y*3.+floor(g.y*.5)*g.x,4.)*.25+mod(g.x+g.y*2.,4.)*.0625+.03;if(b<k*1.05)discard;}`:'#include <clipping_planes_fragment>');};
 m.customProgramCacheKey=()=>'hd'+(fade?1:0);return m;
}
const MATS={};
{for(const k in TILE)MATS[k]={map:toTex(TILE[k].canvas(),true)};MATS.cut={map:toTex(AT.canvas()),alphaTest:.5,side:THREE.DoubleSide};}
const matCache={};
const material=(k,fade)=>matCache[k+fade]||(matCache[k+fade]=patch(new THREE.MeshLambertMaterial({vertexColors:true,...MATS[k]}),fade));
const cutDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:MATS.cut.map,alphaTest:.5,side:THREE.DoubleSide});
/* ---------- ตัวสร้างโมเดล: รวมทุกชิ้นที่ใช้วัสดุเดียวกันเป็น mesh เดียว ---------- */
const lin=h=>rgb(h).map(v=>Math.pow(v/255,2.2)),WHITE=[1,1,1];
const contacts=[],halos=[],shafts=[];
class Build{
 constructor(fade){this.fade=fade;this.b={};this.m=new THREE.Matrix4();this.st=[];}
 at(x,z,rot,fn,y=0){this.st.push(this.m);this.m=this.m.clone().multiply(new THREE.Matrix4().makeRotationY(rot)).setPosition(new THREE.Vector3(x,y,z).applyMatrix4(this.m));fn();this.m=this.st.pop();return this;}
 map(x,y,rot,fn,h=0){return this.at(x-60,90-y,rot,fn,h);}
 quad(k,P,uv,col,n,sway){
  const b=this.b[k]||(this.b[k]={p:[],n:[],u:[],c:[],s:[],i:[]}),o=b.p.length/3,v=P.map(p=>new THREE.Vector3(...p).applyMatrix4(this.m));
  const N=n?new THREE.Vector3(...n).transformDirection(this.m):v[1].clone().sub(v[0]).cross(v[3].clone().sub(v[0])).normalize();
  for(let i=0;i<4;i++){const c=Array.isArray(col[0])?col[i]:col;b.p.push(v[i].x,v[i].y,v[i].z);b.n.push(N.x,N.y,N.z);b.u.push(uv[i][0],uv[i][1]);b.c.push(c[0],c[1],c[2]);b.s.push(sway?sway[i]:0);}
  b.i.push(o,o+1,o+2,o,o+2,o+3);
 }
 /* ผิวข้าง: เงามืดชิดพื้น ขอบบนมีเส้นสว่าง 1 พิกเซล */
 side(k,a,b,y0,y1,c,o={}){
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=o.u??ri(0,31),v0=o.v??(k==='adobe'?ri(0,31):0),f=PX/T,g=o.ground??(this.m.elements[13]+y0<.4),H=y1-y0;
  const ys=[[y0,g?.42:.78],[y0+Math.min(g?1.6:.9,H*.55),1]];if(!o.noedge&&H>.5)ys.push([y1-.125,1],[y1-.124,1.42],[y1,1.42]);else ys.push([y1,1.04]);
  for(let i=0;i<ys.length-1;i++){const[p,s]=ys[i],[q_,t]=ys[i+1];if(q_-p<.01)continue;const S=c.map(v=>v*s),Q=c.map(v=>v*t);
   const uv=o.rot?[[(p+v0)*f,u0*f],[(p+v0)*f,(u0+L)*f],[(q_+v0)*f,(u0+L)*f],[(q_+v0)*f,u0*f]]:[[u0*f,(p+v0)*f],[(u0+L)*f,(p+v0)*f],[(u0+L)*f,(q_+v0)*f],[u0*f,(q_+v0)*f]];
   this.quad(k,[[a[0],p,a[1]],[b[0],p,b[1]],[b[0],q_,b[1]],[a[0],q_,a[1]]],uv,[S,S,Q,Q]);}
 }
 box(k,x,z,w,d,y0,h,o={}){
  const c=o.c?lin(o.c):WHITE,a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,y1=y0+h,s=o.o||{};
  this.side(k,[a,f],[b,f],y0,y1,c,{...o,...s});this.side(k,[b,e],[a,e],y0,y1,c,o);this.side(k,[b,f],[b,e],y0,y1,c,o);this.side(k,[a,e],[a,f],y0,y1,c,o);
  if(!o.notop)this.top(o.top||k,a,b,e,f,y1,o.tc?lin(o.tc):c.map(v=>v*1.06),o.trot);
  if(y0>1.2&&!o.nobot){const g=c.map(v=>v*.5);this.quad(k,[[a,y0,e],[b,y0,e],[b,y0,f],[a,y0,f]],[[0,0],[w*PX/T,0],[w*PX/T,d*PX/T],[0,d*PX/T]],g);}
  if(this.m.elements[13]+y0<.3&&h>.35&&!o.nocon)this.contact(x,z,w/2,d/2,h);
 }
 contact(x,z,w,d,h,k=1){contacts.push({i:this.m.clone().invert(),m:this.m.clone(),x,z,w,d,h,k});}
 top(k,a,b,e,f,y,c,rot){const u=ri(0,31)*PX/T,v=ri(0,31)*PX/T,q_=PX/T,w=(b-a)*q_,d=(f-e)*q_;this.quad(k,[[a,y,f],[b,y,f],[b,y,e],[a,y,e]],rot?[[u,v],[u,v+w],[u+d,v+w],[u+d,v]]:[[u,v],[u+w,v],[u+w,v+d],[u,v+d]],c);}
 uv(n){const r=REG[n];return[[r.x/1024,1-(r.y+r.h)/256],[(r.x+r.w)/1024,1-(r.y+r.h)/256],[(r.x+r.w)/1024,1-r.y/256],[r.x/1024,1-r.y/256]];}
 /* แผ่นภาพจากแผ่นรวม จุดอ้างอิงกลางล่าง หันตาม ry */
 dec(n,x,y,z,ry=0,o={}){const r=REG[n],w=(o.w||r.w/PX)/2,h=o.h||r.h/PX,c=Math.cos(ry),s=Math.sin(ry),k=o.c||WHITE,t=o.tilt||0,l=o.lo??.86;this.quad(o.k||'cut',[[x-w*c,y,z+w*s],[x+w*c,y,z-w*s],[x+w*c+t*s,y+h,z-w*s+t*c],[x-w*c+t*s,y+h,z+w*s+t*c]],this.uv(n),[k.map(v=>v*l),k.map(v=>v*l),k,k],o.n,o.sway);}
 /* กล่องที่ใช้ภาพจากแผ่นรวมทุกด้าน */
 pbox(n,x,z,w,d,y0,h,o={}){const g=this.m.elements[13]+y0<.3,S=o.names||{},A=w/2,B=d/2,l=g?.55:.8,e={h,lo:l};
  this.dec(S.f||n,x,y0,z+B,0,{...e,w});this.dec(S.b||S.f||n,x,y0,z-B,Math.PI,{...e,w});this.dec(S.r||n,x+A,y0,z,Math.PI/2,{...e,w:d});this.dec(S.l||S.r||n,x-A,y0,z,-Math.PI/2,{...e,w:d});
  const t=[1.12,1.12,1.1];this.quad('cut',[[x-A,y0+h,z+B],[x+A,y0+h,z+B],[x+A,y0+h,z-B],[x-A,y0+h,z-B]],this.uv(S.t||n),t);if(g&&!o.nocon)this.contact(x,z,A,B,h);}
 cyl(k,x,z,r,h,y0=0,o={}){
  const n=o.seg||10,c=o.c?lin(o.c):WHITE,r2=o.r2??r,x2=x+(o.dx||0),z2=z+(o.dz||0),reg=REG[k]&&this.uv(k),f=PX/T,g=this.m.elements[13]+y0<.3,lo=c.map(v=>v*(g?.5:.8)),hi=c.map(v=>v*1.05);
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,p=[Math.sin(a),Math.cos(a)],q_=[Math.sin(b),Math.cos(b)];let uv;
   if(reg){const A=mix(reg[0][0],reg[1][0],i/n),B=mix(reg[0][0],reg[1][0],(i+1)/n);uv=[[A,reg[0][1]],[B,reg[0][1]],[B,reg[2][1]],[A,reg[2][1]]];}
   else{const s=Math.PI*2*r*f;uv=[[i/n*s,0],[(i+1)/n*s,0],[(i+1)/n*s,h*f],[i/n*s,h*f]];}
   this.quad(reg?'cut':k,[[x+p[0]*r,y0,z+p[1]*r],[x+q_[0]*r,y0,z+q_[1]*r],[x2+q_[0]*r2,y0+h,z2+q_[1]*r2],[x2+p[0]*r2,y0+h,z2+p[1]*r2]],uv,[lo,lo,hi,hi]);}
  if(o.cap!==false&&r2>.05){const t=this.uv(o.cap||'lid'),tc=o.capc?lin(o.capc):hi,m=[(t[0][0]+t[1][0])/2,(t[0][1]+t[2][1])/2],s=[(t[1][0]-t[0][0])/2,(t[2][1]-t[0][1])/2],P=j=>{const a=j/n*Math.PI*2;return[[x2+Math.sin(a)*r2,y0+h,z2+Math.cos(a)*r2],[m[0]+Math.sin(a)*s[0],m[1]-Math.cos(a)*s[1]]];};
   for(let i=0;i<n;i+=2){const A=P(i),B=P(i+1),C_=P((i+2)%n);this.quad('cut',[[x2,y0+h,z2],A[0],B[0],C_[0]],[m,A[1],B[1],C_[1]],tc,[0,1,0]);}}
  if(g&&h>.4)this.contact(x,z,r*.85,r*.85,h);
 }
 /* แผ่นหนา ใช้ทำหลังคาและกันสาด: P คือมุมผิวบน ซ้ายล่าง ขวาล่าง ขวาบน ซ้ายบน */
 slab(k,P,t,c='#ffffff',o={}){const C_=lin(c),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),w=d(P[0],P[1])*PX/T,h=d(P[0],P[3])*PX/T,u=ri(0,31)*PX/T;
  this.quad(k,P,o.rot?[[0,u],[0,u+w],[h,u+w],[h,u]]:[[u,0],[u+w,0],[u+w,h],[u,h]],[C_.map(v=>v*1.12),C_.map(v=>v*1.12),C_,C_]);
  const Q=P.map(p=>[p[0],p[1]-t,p[2]]),D=C_.map(v=>v*.7),e=k;for(const[a,b]of[[0,1],[1,2],[2,3],[3,0]]){const l=d(P[a],P[b])*PX/T;this.quad(e,[Q[a],Q[b],P[b],P[a]],[[0,0],[l,0],[l,t*PX/T],[0,t*PX/T]],[D,D,C_.map(v=>v*1.25),C_.map(v=>v*1.25)]);}
  this.quad(k,[Q[3],Q[2],Q[1],Q[0]],[[0,0],[w,0],[w,h],[0,h]],C_.map(v=>v*.42));}
 bar(a,b,r,k='wood',c='#ffffff'){/* คานหรือท่อระหว่างสองจุด */
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),L=d.length();d.normalize();const s=Math.abs(d.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),x=d.clone().cross(s).normalize().multiplyScalar(r),y=x.clone().cross(d).normalize().multiplyScalar(r),C_=lin(c);
  const K=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>x.clone().multiplyScalar(i).addScaledVector(y,j));
  for(let i=0;i<4;i++){const p=K[i],q_=K[(i+1)%4],f=PX/T,m=[1.15,.85,.65,.9][i];this.quad(k,[A.clone().add(q_),A.clone().add(p),B.clone().add(p),B.clone().add(q_)].map(v=>v.toArray()),[[0,0],[0,r*2*f],[L*f,r*2*f],[L*f,0]],C_.map(v=>v*m));}}
 mesh(parent=scene){for(const k in this.b){const b=this.b[k],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setAttribute('sway',new THREE.Float32BufferAttribute(b.s,1));g.setIndex(b.i);
   const m=new THREE.Mesh(g,material(k,this.fade));m.castShadow=!this.noshadow;m.receiveShadow=true;if(k==='cut')m.customDepthMaterial=cutDepth;parent.add(m);}this.b={};return parent;}
}
const lampAt=(b,x,y,z,size,color,blink=0)=>{const v=new THREE.Vector3(x,y,z).applyMatrix4(b.m);halos.push([v.x,v.y,v.z,size,...lin(color),blink]);};
const shaft=(b,x,y,z,l,w)=>{const v=new THREE.Vector3(x,y,z).applyMatrix4(b.m);shafts.push([v.x,v.y,v.z,l,w]);};
/* ---------- ชิ้นส่วนฉาก ---------- */
function bag(b,x,y,z,ry=0,w=1.9){const c=Math.cos(ry),s=Math.sin(ry),uv=b.uv('bag'),R=[[-w/2,.6],[-w/2+.24,1],[w/2-.24,1],[w/2,.6]],N=6,k=.82+rnd()*.3,P=(u,r,a)=>{const A=Math.sin(a)*.42*r+.4,B=Math.cos(a)*.56*r;return[x+u*c+B*s,y+Math.max(0,A),z-u*s+B*c];};
 for(let i=0;i<3;i++)for(let j=0;j<N;j++){const a=j/N*Math.PI*2-.3,e=(j+1)/N*Math.PI*2-.3;if(Math.sin((a+e)/2)<-.7)continue;const u0=mix(uv[0][0],uv[1][0],i/3),u1=mix(uv[0][0],uv[1][0],(i+1)/3),v=t=>mix(uv[0][1],uv[2][1],(Math.sin(t)+1)/2),l=k*(.66+.42*Math.max(-.5,Math.sin((a+e)/2)));b.quad('cut',[P(R[i][0],R[i][1],a),P(R[i+1][0],R[i+1][1],a),P(R[i+1][0],R[i+1][1],e),P(R[i][0],R[i][1],e)],[[u0,v(a)],[u1,v(a)],[u1,v(e)],[u0,v(e)]],[l,l*.97,l*.92]);}
 for(const u of[0,3]){const q_=j=>P(R[u][0],.6,j/4*Math.PI*2+.4),n=[u?c:-c,0,u?-s:s];b.quad('cut',[q_(0),q_(1),q_(2),q_(3)],uv,[k*.8,k*.76,k*.7],n);}}
function bags(b,x0,z0,x1,z1,rows){const L=Math.hypot(x1-x0,z1-z0),ry=Math.atan2(-(z1-z0),x1-x0),n=Math.max(1,Math.round(L/1.85)),w=L/n;
 for(let r=0;r<rows;r++){const o=r&1,m=o?n-1:n;for(let i=0;i<m;i++){const t=(i+.5+(o?.5:0))/n;bag(b,mix(x0,x1,t),r*.72,mix(z0,z1,t),ry+rr(-.05,.05),w+.06);}}
 b.at((x0+x1)/2,(z0+z1)/2,ry,()=>b.contact(0,0,L/2,.5,rows*.72));}
function crates(b,n=5){let i=0;for(const[x,z,y]of[[0,0,0],[2.2,.3,0],[.2,2.3,0],[.4,.2,2],[2.5,2.4,0],[-2.1,.6,0]]){if(i++>=n)break;const s=pick(['crate','crateX','ammo','ammo2','ammo','crate']);b.at(x,z,rr(-.14,.14),()=>b.pbox(s,0,0,2,2,y,2,{nocon:y>0}));}}
function barrels(b,n=5){const k=['barrelR','barrelT','barrelO','barrelY'];[[0,0],[1.75,.3],[.8,1.7],[-1,1.5],[2.6,1.9],[-1.8,-.2]].slice(0,n).forEach(([x,z])=>b.cyl(pick(k),x+rr(-.1,.1),z,.82,2.1,0,{seg:12}));if(n>3)b.cyl('barrelT',.8,.8,.82,2,2.1,{seg:12});}
function cans(b,n=4){for(let i=0;i<n;i++)b.at(i*1.35,rr(-.2,.2),rr(-.2,.2),()=>b.pbox('can',0,0,1.15,.6,0,1.6));}
function tires(b,n=3){for(let i=0;i<n;i++)b.cyl('tread',rr(-.12,.12),rr(-.12,.12),1.1,.62,i*.62,{cap:'tire',seg:12});b.at(1.9,.4,0,()=>b.cyl('tread',0,0,1.1,.62,0,{cap:'tire',seg:12}));}
function frond(b,x,y,z,a,len,rise,droop,name,k){const o=[Math.sin(a),Math.cos(a)],s=[Math.cos(a),-Math.sin(a)],uv=b.uv(name),W2=len*.27,P=(t,e)=>{const r=len*t*(1-.12*t);return[x+o[0]*r+s[0]*e*W2,y+rise*Math.sin(t*2.2)*1.1-droop*t*t-Math.abs(e)*.25,z+o[1]*r+s[1]*e*W2];};
 const N=3,sun_=.5+.5*(-o[0]*.7+o[1]*.35);for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,u0=mix(uv[0][0],uv[1][0],t0),u1=mix(uv[0][0],uv[1][0],t1),q0=k*(.62+sun_*.55)*(1.12-t0*.2),c0=[q0,q0*1.02,q0*.92],w0=t0*t0*.55,w1=t1*t1*.55;
  b.quad('cut',[P(t0,1),P(t1,1),P(t1,-1),P(t0,-1)],[[u0,uv[0][1]],[u1,uv[0][1]],[u1,uv[2][1]],[u0,uv[2][1]]],c0,[-.25,.95,.1],[w0,w1,w1,w0]);}}
function palm(b,h=13,s=1){const a=rnd()*6.28,bend=rr(.4,2.2);let px_=0,pz=0;const n=6;for(let i=0;i<n;i++){const t=(i+1)/n,nx=Math.sin(a)*bend*t*t,nz=Math.cos(a)*bend*t*t;b.cyl('trunk',px_,pz,.62*s*(1-.42*i/n)+(i?0:.2),h/n+.02,i*h/n,{r2:.62*s*(1-.42*(i+1)/n)*1.1,dx:nx-px_,dz:nz-pz,seg:8,cap:false});px_=nx;pz=nz;}
 for(let i=0;i<5;i++)frond(b,px_,h-.6,pz,a+i*1.26+.3,rr(3.4,4.4)*s,.1,rr(3.4,4.6),'fdry',.85);
 for(let i=0;i<9;i++)frond(b,px_,h,pz,a+i*.698+rr(-.12,.12),rr(6,7.4)*s,rr(.8,1.4),rr(2.6,4),'frond'+(i&1),.84);
 for(let i=0;i<7;i++)frond(b,px_,h+.4,pz,a+i*.9+.35,rr(4.6,6)*s,rr(2.2,3),rr(.6,1.6),'frond'+(i&1),1.12);
 for(let i=0;i<4;i++)b.pbox('barrelY',px_+Math.sin(i*1.6)*.7,pz+Math.cos(i*1.6)*.7,.5,.5,h-1.3,.7);}
function shrub(b,v=ri(0,2),s=1){const w=30/PX*s,h=26/PX*s;for(let i=0;i<3;i++)b.dec('bush'+v,Math.sin(i*2)*.3,-.1,Math.cos(i*2)*.3,i*1.05+.25,{w,h,c:[.8+i*.16,.8+i*.16,.8+i*.14],n:[-.3,.9,.3],lo:.55,sway:[0,0,.13,.13]});b.contact(0,0,w*.24,w*.24,1.4,.8);}
function tuft(b,n){const r=REG[n];for(const a of[.4,1.97])b.dec(n,0,-.05,0,a,{n:[-.2,.95,.2],lo:.62,sway:[0,0,.1,.1],w:r.w/PX,h:r.h/PX});}
function rocks(b,n=3,s=1){for(let i=0;i<n;i++){const w=rr(1.2,3)*s,d=rr(1.2,2.6)*s,h=rr(.7,2.2)*s;b.at(rr(-1.6,1.6)*s*(i?1:0),rr(-1.4,1.4)*s*(i?1:0),rr(0,3),()=>boulder(b,w,d,h));}}
function boulder(b,w,d,h){const n=7,P=[],Q=[];for(let i=0;i<n;i++){const a=-i/n*Math.PI*2,r=rr(.82,1.1),t=rr(.5,.72);P.push([Math.cos(a)*w*.6*r,0,Math.sin(a)*d*.6*r]);Q.push([Math.cos(a)*w*.6*t,h*rr(.82,1.05),Math.sin(a)*d*.6*t]);}
 for(let i=0;i<n;i++){const j=(i+1)%n,u=i*.13,e=.1;b.quad('rock',[P[i],P[j],Q[j],Q[i]],[[u,0],[u+e,0],[u+e,h*PX/T],[u,h*PX/T]],[[.5,.48,.5],[.5,.48,.5],[1.1,1.08,1.02],[1.1,1.08,1.02]]);}
 for(let i=1;i<n-1;i+=2){const c=[Q[0],Q[i],Q[i+1],Q[Math.min(i+2,n-1)]];b.quad('sand',c,c.map(p=>[p[0]*PX/T,p[2]*PX/T]),[1.02,.96,.9],[0,1,0]);}b.contact(0,0,w*.42,d*.42,h);}
/* ที่ราบสูงหินเป็นชั้น ขอบนอกชั้นล่างอยู่ในกรอบที่กำหนดพอดี */
function terrace(b,r,H,tiers,inset,o={}){
 const[x0,x1,y0,y1]=r,st=o.step||2.6,out=[];const nx=Math.max(2,Math.round((x1-x0)/st)),ny=Math.max(2,Math.round((y1-y0)/st));
 for(let i=0;i<nx;i++)out.push([mix(x0,x1,i/nx),y0,0,1]);for(let i=0;i<ny;i++)out.push([x1,mix(y0,y1,i/ny),-1,0]);for(let i=0;i<nx;i++)out.push([mix(x1,x0,i/nx),y1,0,-1]);for(let i=0;i<ny;i++)out.push([x0,mix(y1,y0,i/ny),1,0]);
 for(const p of out){if((p[0]===x0||p[0]===x1)&&(p[1]===y0||p[1]===y1)){p[2]=p[0]===x0?1:-1;p[3]=p[1]===y0?1:-1;}}
 const cx=(x0+x1)/2,cy=(y0+y1)/2;let prev=null;
 for(let t=0;t<tiers;t++){const h0=H*t/tiers,h1=H*(t+1)/tiers,k=.9+rnd()*.18,ring=out.map(p=>{const j=rnd()*(o.jag??.45)+inset*t;return[p[0]+p[2]*j,p[1]+p[3]*j];}),tp=ring.map((p,i)=>[p[0]+out[i][2]*.14,p[1]+out[i][3]*.14]),n=ring.length;let u=rnd()*4|0;
  const wp=(p,h)=>[p[0]-60,h,90-p[1]];
  for(let i=0;i<n;i++){const j=(i+1)%n,a=ring[i],c=ring[j],A=tp[i],C_=tp[j],l=Math.hypot(a[0]-c[0],a[1]-c[1])*PX/T,f=PX/T,lo=[.46*k,.44*k,.48*k],hi=[1.04*k,1.02*k,k];
   b.quad(o.mat||'rock',[wp(a,h0),wp(c,h0),wp(C_,h1-.13),wp(A,h1-.13)],[[u,h0*f],[u+l,h0*f],[u+l,h1*f],[u,h1*f]],[lo,lo,hi,hi]);
   b.quad(o.mat||'rock',[wp(A,h1-.13),wp(C_,h1-.13),wp(C_,h1),wp(A,h1)],[[u,.02],[u+l,.02],[u+l,.03],[u,.03]],[1.5,1.42,1.3]);u+=l;
   /* ผิวบนของชั้น */
   const top=t===tiers-1,q_=p=>o.ground?GUV(p):[(p[0])*f,(p[1])*f],m=o.ground?'ground':(o.topmat||'sand');
   if(top){const I=[mix(A[0],cx,.999),mix(A[1],cy,.999)];if(i%2===0){const e=tp[(i+2)%n];b.quad(m,[[cx-60,h1,90-cy],wp(A,h1),wp(C_,h1),wp(e,h1)],[q_([cx,cy]),q_(A),q_(C_),q_(e)],[1.05,1.03,1],[0,1,0]);}}
   else{const s=inset+.7,I=[A[0]+out[i][2]*s,A[1]+out[i][3]*s],J=[C_[0]+out[j][2]*s,C_[1]+out[j][3]*s],dk=[.56,.52,.55];b.quad(m,[wp(A,h1),wp(C_,h1),wp(J,h1),wp(I,h1)],[q_(A),q_(C_),q_(J),q_(I)],[[1.08,1.05,1],[1.08,1.05,1],dk,dk],[0,1,0]);}
  }}
 if(!o.nocon){b.map(cx,cy,0,()=>b.contact(0,0,(x1-x0)/2,(y1-y0)/2,H));contacts[contacts.length-1].mesa=true;}
}
const windowAt=(b,x,y,z,ry,lit)=>{const c=Math.cos(ry),s=Math.sin(ry),P=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c];b.dec(lit?'lit':'window',...P(0,0,.06),ry,lit?{c:[1.5,1.4,1.2]}:{});for(const e of[-1.35,1.35])b.dec('shutter',...P(e,0,.12),ry);
 const a=P(-1.1,2.35,0),d=P(1.1,2.35,0),e=P(1.1,2.05,.8),f=P(-1.1,2.05,.8);b.slab('wood',[f,e,d,a],.14,'#d8c0a0');if(lit)lampAt(b,...P(0,1,.5),3.4,'#ffb050');};
function gable(b,k,x,z,w,d,y,h,ov,c,wall='adobe'){/* สันหลังคาขนานแกน x */
 const a=x-w/2-ov,e=x+w/2+ov,m=h/(d/2),lo=y-m*ov,D=d/2+ov;b.slab(k,[[a,lo,z+D],[e,lo,z+D],[e,y+h,z],[a,y+h,z]],.42,c);b.slab(k,[[e,lo,z-D],[a,lo,z-D],[a,y+h,z],[e,y+h,z]],.42,c);
 for(const s of[-1,1]){const X=x+s*w/2,f=PX/T;b.quad(wall,s>0?[[X,y,z+d/2],[X,y,z-d/2],[X,y+h-.3,z-.02],[X,y+h-.3,z+.02]]:[[X,y,z-d/2],[X,y,z+d/2],[X,y+h-.3,z+.02],[X,y+h-.3,z-.02]],[[0,0],[d*f,0],[d*f/2,h*f],[d*f/2,h*f]],[.85,.85,.85]);
  b.bar([X+s*(ov-.1),lo,z+D-.1],[X+s*(ov-.1),y+h+.1,z],.17,'wood');b.bar([X+s*(ov-.1),lo,z-D+.1],[X+s*(ov-.1),y+h+.1,z],.17,'wood');}
 b.bar([a-.1,y+h+.12,z],[e+.1,y+h+.12,z],.28,k==='roof'?'roof':'metal',c);}
function barracks(b,w,d,h,o={}){const wl=o.wall||'adobe';
 b.box('stone',0,0,w+.7,d+.7,0,.9);b.box(wl,0,0,w,d,.9,h-.9,{c:o.c,ground:true,notop:true});
 for(const x of[-1,1])for(const z of[-1,1])b.box('wood',x*w/2,z*d/2,.6,.6,0,h,{rot:true,nocon:true});
 for(const z of[-1,1]){b.box('wood',0,z*(d/2+.08),w+.3,.3,h-.7,.5);for(let x=-w/2+1.5;x<w/2;x+=2.6)b.box('wood',x,z*(d/2+.55),.34,1.2,h-1.25,.36);}
 gable(b,o.roof||'roof',0,0,w,d,h,o.rh||d*.3,1.3,o.rc||'#ffffff',wl);
 const n=Math.floor(w/5.4),dr=o.door??(n>>1);
 for(const s of[0,1])for(let i=0;i<n;i++){const x=(i-(n-1)/2)*w/n,z=(s?-1:1)*(d/2+.02),ry=s?Math.PI:0;
  if(i===dr){b.dec('door',x,.9,z+(s?-.08:.08),ry);b.box('stone',x,z+(s?-1:1),3,1.6,0,.5);const q_=s?-1:1,y=5;const A=[x-1.9*q_,y-.7,z+q_*2.4],B=[x+1.9*q_,y-.7,z+q_*2.4],C_=[x+1.9*q_,y+.3,z],D=[x-1.9*q_,y+.3,z];b.slab('cloth',[A,B,C_,D],.12,o.aw||'#c98a5a');b.bar([A[0],0,A[2]],A,.12);b.bar([B[0],0,B[2]],B,.12);b.dec('lit',x+q_*2.6,3.2,z+q_*.3,ry,{w:.5,h:.6,c:[3,2.4,1.6]});lampAt(b,x+q_*2.6,3.5,z+q_*.5,4,'#ffb865');}
  else windowAt(b,x,2.1,z,ry,rnd()<.4);}
 for(const s of[-1,1]){const X=s*(w/2+.02),ry=s*Math.PI/2;if(d>7)windowAt(b,X,2.1,-d*.22,ry,rnd()<.3);b.pbox('vent',X+s*.5,d*.24,1,1.8,2.4,1.4,{names:{r:'fan',l:'fan'}});b.bar([X+s*.25,0,d*.4],[X+s*.25,h-.4,d*.4],.13,'metal','#b8927a');}
 b.box('stone',w*.28,-d*.16,1.4,1.4,h,d*.3+1.2,{top:'conc'});b.pbox('dark',w*.28,-d*.16,.8,.8,h+d*.3+1.2,.1);
 if(o.sign)b.dec(o.sign,-w*.2,h+.2,d/2+1.5,0,{});
}
function post(b,w=30,d=15){/* กองบัญชาการสองชั้น */
 b.box('stone',0,0,w+1,d+1,0,1);b.box('conc',0,0,w,d,1,6.4,{c:'#f2e2c8',ground:true,top:'pave'});
 for(let x=-w/2;x<=w/2+.1;x+=w/5)for(const z of[-1,1])b.box('stone',x,z*d/2,1.1,.9,0,7.2,{nocon:true});
 for(const z of[-1,1])b.box('stone',0,z*(d/2),w+1.4,.9,7.2,1.3);for(const x of[-1,1])b.box('stone',x*(w/2),0,.9,d+1.2,7.2,1.3);
 const W2=w*.56,D2=d*.66;b.box('adobe',-w*.12,-.6,W2,D2,7.4,5.6,{c:'#fff0dc'});b.box('wood',-w*.12,-.6,W2+.5,D2+.5,12.3,.4);b.box('conc',-w*.12,-.6,W2+2.4,D2+2.4,12.8,.6,{c:'#d8cbb2',top:'corr',tc:'#6fa094'});
 for(const x of[-1,0,1]){windowAt(b,-w*.12+x*4.8,8.9,-.6+D2/2+.02,0,x!==0);windowAt(b,-w*.12+x*4.8,8.9,-.6-D2/2-.02,Math.PI,x===0);}
 for(const s of[0,1])for(let i=0;i<5;i++){const x=(i-2)*w/5,z=(s?-1:1)*(d/2+.02),ry=s?Math.PI:0;if(i===2){for(const e of[-1,1])b.dec('door',x+e,1,z+(s?-.05:.05),ry);const q_=s?-1:1;b.slab('cut',[[x-4*q_,5,z+q_*3.4],[x+4*q_,5,z+q_*3.4],[x+4*q_,6.2,z],[x-4*q_,6.2,z]],.15);
   for(let k=0;k<2;k++)b.dec('stripe',x+(k?2:-2),0,0,0,{h:.001});for(const e of[-3.8,3.8])b.bar([x+e,0,z+q_*3.2],[x+e,5,z+q_*3.2],.16,'metal');b.box('stone',x,z+q_*1.4,6,2.6,0,.7);b.dec('signStar',x,7.2,z+q_*.55,ry);bags(b,x-6.5,z+q_*3.4,x-3.4,z+q_*3.4,3);bags(b,x+3.4,z+q_*3.4,x+6.5,z+q_*3.4,3);}
  else windowAt(b,x,2.6,z,ry,rnd()<.6);}
 for(const s of[-1,1]){for(const z of[-3.4,3])windowAt(b,s*(w/2+.02),2.8,z,s*Math.PI/2,rnd()<.4);}
 b.dec('ladder',w/2-3,0,d/2+.6,0,{h:8});
 b.pbox('vent',w*.32,2,3,2.4,7.4,2,{names:{t:'fan'}});b.pbox('vent',w*.4,-3,2.4,2.4,7.4,1.8,{names:{t:'fan'}});b.pbox('ammo',w*.24,-4,2,2,7.4,2);
 mast(b,-w*.34,-2,13.4,14);mast(b,w*.36,-.4,7.4,13);b.cyl('metal',0,-1,.3,1.6,13.4);
 b.cyl('metal',3,-1,.5,1,13.4,{r2:1.8,cap:'lid',capc:'#e8e0c8'});flagpole(b,-w*.44,d*.36,8.4,7,'flag');
}
function mast(b,x,z,y,h){b.bar([x,y,z],[x,y+h,z],.16,'metal');for(let i=1;i<4;i++){const l=2.4-i*.45,Y=y+h*(.45+i*.15);b.bar([x-l,Y,z],[x+l,Y,z],.08,'metal');}for(const[a,c]of[[-3,-2],[3,-2],[0,3]])b.bar([x+a,y,z+c],[x,y+h*.7,z],.04,'metal','#8a8a86');lampAt(b,x,y+h+.2,z,3.2,'#ff4a30',1);b.dec('white',x,y+h,z,0,{w:.4,h:.4,c:[4,.5,.3]});}
function flagpole(b,x,z,y,h,n){b.bar([x,y,z],[x,y+h,z],.13,'metal');const uv=b.uv(n),N=7,w=4.6,H=2.9;for(let i=0;i<N;i++){const a=i/N,c=(i+1)/N,u=mix(uv[0][0],uv[1][0],a),v=mix(uv[0][0],uv[1][0],c);b.quad('cut',[[x+.1+w*a,y+h-H,z],[x+.1+w*c,y+h-H,z],[x+.1+w*c,y+h,z],[x+.1+w*a,y+h,z]],[[u,uv[0][1]],[v,uv[0][1]],[v,uv[2][1]],[u,uv[2][1]]],[1.15,1.1,1],[-.3,.7,.6],[-a*.7,-c*.7,-c*.7,-a*.7]);}}
function hangar(b,w=26,d=20,h=11){const n=12,P=i=>{const a=Math.PI*i/n;return[-Math.cos(a)*w/2,3+Math.sin(a)*(h-3)];},f=PX/T,c=lin('#8fb5a4');b.box('stone',0,0,w+.8,d+.8,0,1);for(const s of[-1,1])b.box('corr',s*w/2,0,.5,d,0,3.2,{c:'#8fb5a4'});
 for(let i=0;i<n;i++){const A=P(i),B=P(i+1),u=i*2.4*f,l=2.4*f,z=d/2+.8;b.quad('corr',[[A[0],A[1],z],[B[0],B[1],z],[B[0],B[1],-z],[A[0],A[1],-z]].reverse(),[[0,u],[0,u+l],[(d+1.6)*f,u+l],[(d+1.6)*f,u]].reverse(),c);b.quad('corr',[[A[0],A[1]-.3,z],[A[0],A[1]-.3,-z],[B[0],B[1]-.3,-z],[B[0],B[1]-.3,z]].reverse(),[[0,u],[(d)*f,u],[(d)*f,u+l],[0,u+l]].reverse(),[.2,.22,.24]);
  for(const s of[-1,1]){const Z=s*d/2,q_=[[A[0],0,Z],[B[0],0,Z],[B[0],B[1],Z],[A[0],A[1],Z]],uv=[[A[0]*f,0],[B[0]*f,0],[B[0]*f,B[1]*f],[A[0]*f,A[1]*f]];b.quad('corr',s>0?q_:q_.reverse(),s>0?uv:uv.reverse(),[[.5,.52,.5],[.5,.52,.5],[.86,.88,.82],[.86,.88,.82]]);}
  for(const z of[-d/2-.8,-d/6,d/6,d/2+.8])b.bar([A[0],A[1]+.1,z],[B[0],B[1]+.1,z],.26,'metal','#6d8f86');}
 for(const s of[-1,1]){b.dec('gate',0,.3,s*(d/2+.1),s>0?0:Math.PI,{w:16,h:8});b.bar([-8.3,8.5,s*(d/2+.3)],[8.3,8.5,s*(d/2+.3)],.3,'metal','#e0b050');for(const x of[-8.3,8.3])b.bar([x,0,s*(d/2+.3)],[x,8.5,s*(d/2+.3)],.3,'metal','#e0b050');b.dec('sign07',0,8.9,s*(d/2+.2),s>0?0:Math.PI);b.pbox('lit',-10,s*(d/2+.4),.7,.7,6,.7);lampAt(b,-10,6.3,s*(d/2+1),4.5,'#ffc070');b.pbox('lit',10,s*(d/2+.4),.7,.7,6,.7);lampAt(b,10,6.3,s*(d/2+1),4.5,'#ffc070');}
 b.contact(0,0,w/2,d/2,h);}
function tower(b,h=11,f_='flag'){const s=2.7;for(const x of[-s,s])for(const z of[-s,s]){b.bar([x*1.18,0,z*1.18],[x,h,z],.32);b.box('conc',x*1.18,z*1.18,1.2,1.2,0,.6);}
 for(let i=0;i<2;i++){const y=1+i*(h-2)/2,H=(h-2)/2;for(const z of[-s,s])for(const e of[-1,1]){b.bar([-s*e,y,z],[s*e,y+H,z],.13);b.bar([z,y,-s*e],[z,y+H,s*e],.13);}}
 b.box('wood',0,0,7.2,7.2,h,.5);for(const x of[-1,1]){b.box('wood',x*3.3,0,.3,6.9,h+.5,1.9,{c:'#e8d2ac'});b.box('wood',0,x*3.3,6.9,.3,h+.5,1.9,{c:'#e8d2ac'});}
 for(let i=0;i<4;i++)b.at(0,0,i*Math.PI/2,()=>{for(const x of[-2,0,2])bag(b,x,h+2.3,3.3,0,2);});
 for(const x of[-3,3])for(const z of[-3,3])b.bar([x,h,z],[x,h+5.6,z],.18);
 const y=h+5.2,A=4.7,k='#a8624a';for(let i=0;i<4;i++)b.at(0,0,i*Math.PI/2,()=>b.slab('corr',[[-A,y,A],[A,y,A],[.1,y+2.3,.1],[-.1,y+2.3,.1]],.25,k));
 b.dec('ladder',0,0,3.7,0,{h:h+.5,tilt:-.5});b.dec('ladder',0,0,-3.7,Math.PI,{h:h+.5,tilt:-.5});b.cyl('metal',2.2,3.8,.6,.9,h+3,{cap:'lit'});lampAt(b,2.2,h+3.6,4.4,5,'#ffe0a0');b.dec('signDgr',-1.6,h+.6,3.5,0);b.dec('signDgr',1.6,h+.6,-3.5,Math.PI);
 b.bar([0,y+2,0],[0,y+7,0],.1,'metal');flagpole(b,0,0,y+2,5,f_);b.contact(0,0,3.3,3.3,6,.7);shaft(b,3,h+3,0,24,7);}
function tent(b,w=9,d=11,h=6,c='#a8b083'){const e=1.6,m=w/2;for(const s of[-1,1]){const S=[[m*s,e,d/2],[m*s,e,-d/2],[0,h,-d/2],[0,h,d/2]];b.slab('cloth',s>0?S:S.map(p=>[p[0],p[1],-p[2]]),.12,c);b.side('cloth',s>0?[m,d/2]:[-m,-d/2],s>0?[m,-d/2]:[-m,d/2],0,e,lin(c),{});b.slab('cloth',(s>0?[[m+1.3,e-.5,d/2],[m+1.3,e-.5,-d/2],[m,e+.15,-d/2],[m,e+.15,d/2]]:[[-m-1.3,e-.5,-d/2],[-m-1.3,e-.5,d/2],[-m,e+.15,d/2],[-m,e+.15,-d/2]]),.08,c);
  const f=PX/T,z=s*(d/2-.15),fl=(a,b_,q_)=>b.quad('cloth',s>0?[[a[0],0,z],[b_[0],0,z],[b_[0],b_[1],z],[a[0],a[1],z]]:[[b_[0],0,z],[a[0],0,z],[a[0],a[1],z],[b_[0],b_[1],z]],[[0,0],[2*f,0],[2*f,b_[1]*f],[0,a[1]*f]],lin(c).map(v=>v*q_));fl([-m,e],[-1.4,h-1.4*(h-e)/m],.8);fl([1.4,h-1.4*(h-e)/m],[m,e],.8);
  b.quad('cut',s>0?[[-1.4,0,z-.3],[1.4,0,z-.3],[1.4,h-.8,z-.3],[-1.4,h-.8,z-.3]]:[[1.4,0,z+.3],[-1.4,0,z+.3],[-1.4,h-.8,z+.3],[1.4,h-.8,z+.3]],b.uv('dark'),[1.4,1.2,1]);
  b.slab('cloth',[[-1.5,0.05,z+s*1.1],[-1.3,.05,z+s*.1],[0,h-.3,z+s*.1],[0,h-.3,z+s*.14]],.05,c);b.bar([0,0,s*(d/2+.1)],[0,h+.7,s*(d/2+.1)],.13);for(const x of[-1,1]){b.bar([0,h,s*d/2],[x*m*.7,0,s*(d/2+3.2)],.035,'cloth');b.bar([x*(m+1.2),e-.5,s*d*.42],[x*(m+3),0,s*d*.5],.035,'cloth');}
  if(s>0){b.pbox('lit',0,s*(d/2+.4),.45,.45,h-1.1,.6);lampAt(b,0,h-.9,s*(d/2+.7),4,'#ffb860');}}
 b.bar([0,h+.05,-d/2-.2],[0,h+.05,d/2+.2],.16,'cloth',c);b.contact(0,0,m,d/2,4);}
function netting(b,w=14,d=11,h=6){const n=6,y=(u,v)=>h-1.5*Math.sin(u*Math.PI*2)**2*.6-1.3*Math.sin(v*Math.PI)*.5-(Math.max(Math.abs(u-.5),Math.abs(v-.5))>.49?1.1:0);for(let i=0;i<n;i++)for(let j=0;j<n;j++){const P=(a,c)=>[(a/n-.5)*w,y(a/n,c/n),(c/n-.5)*d],uv=b.uv('net'),f=(a,c)=>[mix(uv[0][0],uv[1][0],a/2),mix(uv[0][1],uv[2][1],c/2)],I=i%2,J=j%2,k=.82+rnd()*.3;b.quad('cut',[P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j)],[f(I,J),f(I+1,J),f(I+1,J+1),f(I,J+1)],[k,k,k*.95],[0,1,0],[.06,.06,.06,.06]);}
 for(const x of[-1,1])for(const z of[-1,1]){b.bar([x*w*.47,0,z*d*.47],[x*w*.47,h-1,z*d*.47],.16);b.bar([x*w*.47,h-1,z*d*.47],[x*w*.62,0,z*d*.62],.035,'cloth');}for(const x of[-1,1])b.bar([x*w*.25,0,0],[x*w*.25,h-.6,0],.16);b.contact(0,0,w*.46,d*.46,3,.45);}
function truck(b,o={}){/* หัวรถไปทาง −z ขนาดฐาน 4×7 */
 const g='#a9b07c';for(const z of[-2.3,1.2,2.8])for(const x of[-1.85,1.85])b.at(x,z,0,()=>{const r=.85;for(let i=0;i<10;i++){const a=i/10*6.283,c=(i+1)/10*6.283,Y=t=>r+Math.sin(t)*r,Z=t=>Math.cos(t)*r,uv=b.uv('tread'),q_=[[-.35,Y(a),Z(a)],[.35,Y(a),Z(a)],[.35,Y(c),Z(c)],[-.35,Y(c),Z(c)]].reverse();b.quad('cut',q_,uv,[.9,.9,.9]);}const uv=b.uv('tire');b.quad('cut',[[.36,0,r],[.36,0,-r],[.36,2*r,-r],[.36,2*r,r]],uv,WHITE);b.quad('cut',[[-.36,0,-r],[-.36,0,r],[-.36,2*r,r],[-.36,2*r,-r]],uv,WHITE);});
 b.box('metal',0,0,3.1,6.9,1,.5,{c:'#5e6552',nocon:true,ground:false});b.pbox('grille',0,-2.75,3.5,1.5,1.4,1.5,{names:{r:'cabside',l:'cabside',b:'grille',f:'dark',t:'vent'},nocon:true});
 b.pbox('cabside',0,-1.35,3.5,1.6,1.4,2.6,{names:{b:'wind',f:'wind',t:'ammo2'},nocon:true});b.box('metal',0,1.55,3.8,3.9,1.5,.9,{c:g,nocon:true,ground:false,top:'wood'});for(const x of[-1.9,1.9])b.dec('hazard',x*1.01,1.5,1.55,x>0?Math.PI/2:-Math.PI/2,{w:3.8,h:.35});
 if(o.open){b.at(-.8,.8,0,()=>b.pbox('ammo',0,0,1.5,1.5,2.4,1.5));b.at(.8,1.2,.1,()=>b.pbox('crate',0,0,1.4,1.4,2.4,1.4));b.cyl('barrelR',-.7,2.6,.6,1.6,2.4);b.cyl('barrelT',.7,2.7,.6,1.6,2.4);}
 else{const n=6,P=i=>{const a=Math.PI*i/n;return[-Math.cos(a)*1.9,2.4+Math.sin(a)*1.75];},f=PX/T;for(let i=0;i<n;i++){const A=P(i),B=P(i+1),c=lin('#b9b98a');b.quad('cloth',[[A[0],A[1],3.45],[B[0],B[1],3.45],[B[0],B[1],-.4],[A[0],A[1],-.4]].reverse(),[[0,i*f],[0,(i+1)*f],[3.8*f,(i+1)*f],[3.8*f,i*f]].reverse(),c);for(const z of[-.4,1.5,3.45])b.bar([A[0],A[1]+.04,z],[B[0],B[1]+.04,z],.09,'metal','#7c8464');for(const s of[-.38,3.4])b.quad('cloth',s>0?[[A[0],2.4,s],[B[0],2.4,s],[B[0],B[1],s],[A[0],A[1],s]]:[[B[0],2.4,s],[A[0],2.4,s],[A[0],A[1],s],[B[0],B[1],s]],[[0,0],[f,0],[f,f],[0,f]],c.map(v=>v*.6));}b.dec('signStar',-1.96,2.5,1.5,-Math.PI/2,{w:1.4,h:1.4});b.dec('signStar',1.96,2.5,1.5,Math.PI/2,{w:1.4,h:1.4});}
 b.dec('white',-1.25,1.9,-3.53,Math.PI,{w:.4,h:.4,c:[4,3.2,2]});b.dec('white',1.25,1.9,-3.53,Math.PI,{w:.4,h:.4,c:[4,3.2,2]});b.dec('white',-1.3,1.6,3.56,0,{w:.4,h:.3,c:[3,.4,.2]});b.dec('white',1.3,1.6,3.56,0,{w:.4,h:.3,c:[3,.4,.2]});if(!o.nocon)b.contact(0,0,1.9,3.4,3);}
function container(b,w,d,h,c,y=0){b.box('corr',0,0,w-.3,d-.3,y,h-.1,{c,trot:true,u:ri(0,3)*8});for(const x of[-1,1])for(const z of[-1,1])b.box('metal',x*(w/2-.2),z*(d/2-.2),.4,.4,y,h,{c,nocon:true,top:'metal'});
 for(const z of[-1,1])for(const Y of[y,y+h-.32])b.box('metal',0,z*(d/2-.12),w-.4,.24,Y,.32,{c,nocon:true});for(const x of[-1,1])for(const Y of[y,y+h-.32])b.box('metal',x*(w/2-.12),0,.24,d-.4,Y,.32,{c,nocon:true});}
function fence(b,L){/* รั้วลวดตาข่ายตามแกน x */const n=Math.max(1,Math.round(L/4)),w=L/n;for(let i=0;i<n;i++){const x=(i+.5)*w-L/2;b.dec('mesh',x,.3,0,0,{w,h:3.6});b.dec('wire',x,3.8,0,0,{w,h:1.1});b.bar([x-w/2,0,0],[x-w/2,4.6,0],.15,'metal','#a89a80');b.box('conc',x-w/2,0,.8,.8,0,.4);}b.bar([-L/2,3.9,0],[L/2,3.9,0],.07,'metal');}
function wallSeg(b,L,h=4.4){const n=Math.max(1,Math.round(L/6)),w=L/n;b.box('stone',0,0,L,1.5,0,1.2);b.box('adobe',0,0,L,1.1,1.2,h-1.2,{c:'#f4dcc0',ground:false});b.box('stone',0,0,L+.2,1.6,h,.5);for(let i=0;i<=n;i++)b.box('stone',i*w-L/2,0,1.6,2,0,h+.9);for(let i=0;i<n;i++)b.dec('wire',(i+.5)*w-L/2,h+.5,0,0,{w:w-1.4,h:1.2});}
function fuel(b){for(const z of[-3,3]){b.at(0,z,Math.PI/2,()=>{const r=2.1,n=12,f=PX/T;for(let i=0;i<n;i++){const a=i/n*6.283,c=(i+1)/n*6.283,P=(t,x)=>[Math.cos(t)*r,3+Math.sin(t)*r,x];b.quad('metal',[P(a,-4.5),P(c,-4.5),P(c,4.5),P(a,4.5)].reverse(),[[i*1.1*f,0],[(i+1)*1.1*f,0],[(i+1)*1.1*f,9*f],[i*1.1*f,9*f]].reverse(),lin('#e8d9b4'));if(i%2===0)for(const s of[-4.5,4.5]){const q_=[[0,3,s],P(a,s),P(c,s),P((i+2)/n*6.283,s)];b.quad('metal',s>0?q_:q_.reverse(),[[0,0],[.1,0],[.1,.1],[0,.1]],lin('#c9b890'));}}for(const x of[-3,3])b.box('conc',0,x,3.4,.8,0,1.6);b.dec('signFuel',0,2,4.56,0);b.dec('signFuel',0,2,-4.56,Math.PI);});}
 b.bar([-4,4.9,-3],[-4,4.9,3],.18,'metal','#c96a4a');b.bar([-4,0,0],[-4,4.9,0],.18,'metal','#c96a4a');b.at(6.6,0,0,()=>barrels(b,5));bags(b,-6,6,6,6,2);}
function laundry(b,L=10){for(const x of[-L/2,L/2])b.bar([x,0,0],[x,4.6,0],.14);b.bar([-L/2,4.3,0],[L/2,4.3,0],.035,'cloth');for(let x=-L/2+1.3;x<L/2-.6;x+=1.7)b.dec(pick(['shirtO','shirtK','shirtW','shirtO']),x,2.6,0,0,{n:[-.2,.7,.6],sway:[.16,.16,0,0]});}
function lampPost(b,h=7){b.bar([0,0,0],[0,h,0],.17,'metal','#6d7f7c');b.bar([0,h,0],[1.8,h+.2,0],.12,'metal','#6d7f7c');b.pbox('lit',1.8,0,.9,.6,h-.45,.5);lampAt(b,1.8,h-.3,0,6,'#ffc878');b.box('conc',0,0,1.1,1.1,0,.6);b.pbox('hazard',0,0,.5,.5,1,.8);}
function rack(b){b.box('wood',0,0,4.4,.4,0,3.4,{rot:true});b.dec('tools',0,.9,.24,0);b.dec('tools',0,.9,-.24,Math.PI);b.pbox('crate',-1,1,1.4,1.2,0,1);b.pbox('blue',1,1,1.4,1.2,0,1.2);}
function generator(b){b.box('metal',0,0,4.4,2.6,.5,2.4,{c:'#d9a24a'});b.dec('vent',-.8,1,1.33,0);b.dec('console',1.2,1.2,1.33,0);b.dec('vent',.8,1,-1.33,Math.PI);b.box('metal',0,0,4,2.2,0,.5,{c:'#4b4f52'});b.cyl('metal',-1.4,0,.25,1.4,2.9);for(const e of[-1,1])b.pbox('fan',e*2.25,0,.12,1.8,.9,1.7);}
function waterTower(b){for(const x of[-2.4,2.4])for(const z of[-2.4,2.4])b.bar([x*1.2,0,z*1.2],[x,9,z],.26,'metal','#8c8272');for(const z of[-2.4,2.4])for(const e of[-1,1]){b.bar([-2.6*e,1.5,z],[2.4*e,8.5,z],.1,'metal');b.bar([z,1.5,-2.6*e],[z,8.5,2.4*e],.1,'metal');}b.box('wood',0,0,6.6,6.6,9,.4);b.cyl('metal',0,0,2.9,5,9.4,{seg:14,c:'#8fc0b4',cap:false});b.cyl('corr',0,0,3.3,1.8,14.4,{seg:14,r2:.1,c:'#b4604a',cap:false});b.dec('ladder',0,0,3.4,0,{h:12});b.contact(0,0,3,3,5,.6);shaft(b,3,11,0,24,6);}
/* ---------- จัดฉาก ---------- */
const TOP=3; /* ความสูงที่มองเห็นของที่สูง ไม่มีผลต่อกติกา */
/* ความสูงพื้นตามขั้นหิน ใช้วางเท้าทหารและวงฝ่าย */
function groundH(x,y){let h=0;for(const r of[HIGH,HIGH_A]){const d=Math.min(x-r[0],r[1]-x,y-r[2],r[3]-y);if(d>0)h=Math.max(h,Math.min(TOP,(Math.floor(d/.62)+smooth(.0,.5,d/.62%1))*TOP/4));}return h;}
const GX=128,GZ=160,GUV=p=>[(p[0]-60+GX)/(GX*2),(p[1]-90+GZ)/(GZ*2)];
const field_=new Build(false),out=new Build(true);
const free=(x,y,r)=>{const p=new THREE.Vector3();for(const c of contacts){p.set(x-60,0,90-y).applyMatrix4(c.i);if(Math.abs(p.x-c.x)<c.w+r&&Math.abs(p.z-c.z)<c.d+r)return false;}return true;};
/* สนามรบ: ขนาดฐานตรงกับ WALLS, COVER, HIGH ใน sim.js */
for(const r of WALLS){const w=r[1]-r[0],d=r[3]-r[2],n=Math.max(1,Math.round(w/6));field_.map((r[0]+r[1])/2,(r[2]+r[3])/2,0,()=>{
 field_.box('stone',0,0,w,d,0,1.1);field_.box('conc',0,0,w-.1,d-.5,1.1,3.7,{c:'#fff3dc',ground:false});field_.box('conc',0,0,w,d,4.8,.8,{c:'#e4d6bd'});
 for(let i=0;i<=n;i++)field_.box('stone',clamp((i/n-.5)*w,-w/2+.6,w/2-.6),0,1.2,d,0,5.6,{nocon:true});
 for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*w;for(const s of[1,-1]){const ry=s>0?0:Math.PI,z=s*(d/2-.19);if(i%3===1)field_.dec('hazard',x,1.2,z,ry);else if(i%3===2)field_.dec('sign07',x,2,z,ry);field_.dec('vent',x+1.4,3.4,z,ry,{w:1,h:.6});}field_.dec('wire',x,5.6,0,0,{w:w/n,h:1.2});}});}
COVER.forEach((r,i)=>{const w=r[1]-r[0],d=r[3]-r[2],b=field_;b.map((r[0]+r[1])/2,(r[2]+r[3])/2,0,()=>{
 if(i%3===0){container(b,w,d,3.2,['#b8604a','#5a93a0','#8a9a58'][i/3|0]);b.dec('sign07',0,1.2,d/2+.02,0,{w:2,h:1.2});b.dec('sign07',0,1.2,-d/2-.02,Math.PI,{w:2,h:1.2});b.at(-w*.2,0,.1,()=>b.pbox('ammo',0,0,1.4,1.2,3.2,.8));}
 else if(i%3===1){b.box('conc',0,0,w,d,0,1,{c:'#efe3cf'});b.box('conc',0,0,w-.5,d-.5,1,1.5,{c:'#efe3cf',ground:false});b.box('conc',0,0,w-.2,d-.2,2.5,.7,{c:'#fff3dc'});for(const s of[1,-1]){b.dec('hazard',0,1.4,s*(d/2-.23),s>0?0:Math.PI,{w:w-.8});b.dec('hazard',s*(w/2-.23),1.4,0,s*Math.PI/2,{w:d-.8});}b.at(w*.2,-.2,.2,()=>b.pbox('can',0,0,.9,.6,3.2,1));}
 else{b.contact(0,0,w/2,d/2,3);b.box('sand',0,0,w-1.4,d-1.4,0,2.7,{nocon:true});for(let k=0;k<4;k++){const y=k*.74,o=k&1,x=w/2-.56,z=d/2-.56;for(const s of[1,-1]){const n=Math.round((w-.2)/1.8);for(let j=0;j<n-(o?1:0);j++)bag(b,((j+.5+(o?.5:0))/n-.5)*(w-.1),y,s*z,rr(-.05,.05),(w-.1)/n);const m=Math.max(1,Math.round((d-1.6)/1.8));for(let j=0;j<m;j++)bag(b,s*x,y,((j+.5)/m-.5)*(d-1),Math.PI/2+rr(-.05,.05),(d-1)/m+.2);}}
  b.at(0,0,.1,()=>b.pbox('ammo2',0,0,1.5,1.3,2.7,1));}});});
for(const r of[HIGH,HIGH_A]){terrace(field_,r,TOP,4,.62,{jag:.3,step:2.2,ground:true,nocon:true});field_.map((r[0]+r[1])/2,(r[2]+r[3])/2,0,()=>field_.contact(0,0,(r[1]-r[0])/2,(r[3]-r[2])/2,4,-1));
 /* บันไดหินและทางลาดฝังอยู่ในกรอบที่สูง */
 const yy=r===HIGH?[104,121]:[23,37];yy.forEach((y,k)=>field_.map(r[0],y,0,()=>{for(let i=0;i<8;i++)field_.box(k?'wood':'stone',.32+i*.31,0,.36,k?3.4:4.6,0,Math.min(TOP+.06,(i+2)*TOP/8+.06),{nocon:true,ground:i===0});for(const s of[-1,1])for(let i=0;i<4;i++)field_.box('stone',.4+i*.64,s*(k?2:2.6),.7,.6,0,(i+1)*TOP/4+.25,{nocon:true});}));}
/* ฐานฝ่ายป้องกัน (เหนือ) */
{const b=out;
 for(const[x,l]of[[23,46],[97,46]])b.map(x,185.5,0,()=>wallSeg(b,l));
 for(const x of[47.5,72.5])b.map(x,185.5,0,()=>{b.box('stone',0,0,3,3.4,0,7.4);b.box('conc',0,0,3.6,4,7.4,.7);b.pbox('lit',0,0,1.1,1.1,8.1,1.1);lampAt(b,0,8.7,0,6,'#ffc070');b.dec('hazard',0,1.4,1.75,0,{w:2.6});b.dec('hazard',0,1.4,-1.75,Math.PI,{w:2.6});});
 b.map(60,185.5,0,()=>{b.bar([-11,8.6,0],[11,8.6,0],.35,'metal','#7ea296');b.dec('truss',-6,8.8,.1,0,{w:12,h:2});b.dec('truss',6,8.8,.1,0,{w:12,h:2});b.dec('signStar',0,8.2,.5,0,{w:3,h:3});b.dec('signStar',0,8.2,-.5,Math.PI,{w:3,h:3});});
 b.map(60,209,0,()=>post(b,32,15));b.map(20,207,0,()=>hangar(b,27,20,12));b.map(101,203,0,()=>barracks(b,27,11,6.4,{sign:'signB'}));b.map(101,224,0,()=>barracks(b,27,11,6.4,{roof:'corr',rc:'#7fb0a2',c:'#ffe9d0'}));
 b.map(60,231,0,()=>barracks(b,24,10,6,{rc:'#ffe2c8',sign:'signStar'}));b.map(26,230,0,()=>barracks(b,22,10,6,{roof:'corr',rc:'#c07a58'}));
 b.map(-9,188,0,()=>tower(b));b.map(129,188,0,()=>tower(b));b.map(82,196,0,()=>waterTower(b));
 b.map(40,192,0,()=>crates(b,6));b.map(78,191,.2,()=>barrels(b,6));b.map(42,199,0,()=>generator(b));b.map(88,191,0,()=>crates(b,5));b.map(112,192,0,()=>laundry(b,11));b.map(33,192,Math.PI/2,()=>truck(b,{open:true}));b.map(9,191.5,0,()=>tires(b,4));b.map(-1,194,0,()=>rack(b));
 for(const[x,y]of[[50,192],[70,192],[38,215],[82,214],[118,196]])b.map(x,y,rr(0,3),()=>lampPost(b));}
/* ค่ายฝ่ายบุก (ใต้) */
{const b=out;
 for(const[x,l]of[[22,36],[98,36]])b.map(x,-5,0,()=>{for(const k of[0,1])bags(b,-l/2+k*l*.55,k*1.2,-l/2+k*l*.55+l*.42,k*1.2,3+k);});
 b.map(12,-14,0,()=>tent(b,10,12,6.4));b.map(27,-15,.06,()=>tent(b,10,12,6.4,'#c2a878'));b.map(94,-14,0,()=>tent(b,10,12,6.4,'#c2a878'));b.map(109,-15,-.05,()=>tent(b,10,12,6.4));
 b.map(43,-15,0,()=>{netting(b,13,12,7);b.at(-2.6,0,0,()=>truck(b));b.at(2.9,.6,0,()=>truck(b,{open:true}));shaft(b,6,6,0,18,6);});b.map(77,-15,0,()=>{netting(b,13,12,7);b.at(-3,0,0,()=>crates(b,6));b.at(3,1,0,()=>barrels(b,6));b.at(2,-3.4,0,()=>rack(b));shaft(b,5,6,0,18,6);});
 b.map(60,-24,0,()=>barracks(b,26,11,6.4,{wall:'conc',roof:'corr',rc:'#88a884',aw:'#8fa06a',sign:'signA'}));b.map(24,-34,0,()=>barracks(b,24,10,6,{rc:'#fff0dc'}));b.map(96,-34,0,()=>barracks(b,24,10,6,{roof:'corr',rc:'#b4705a'}));
 b.map(-9,-8,0,()=>tower(b,11,'flagN'));b.map(129,-8,0,()=>tower(b,11,'flagN'));b.map(60,-9,0,()=>{for(const s of[-1,1])b.at(s*8,0,0,()=>{b.box('conc',0,0,2,2,0,3);b.dec('hazard',0,1.2,1.05,0,{w:1.8});b.dec('hazard',0,1.2,-1.05,Math.PI,{w:1.8});flagpole(b,0,0,3,7,'flagN');});b.bar([-7,2.4,0],[5,3,0],.16,'metal','#e8c060');});
 for(const[x,y]of[[36,-8],[86,-8],[52,-14],[68,-15],[3,-10]])b.map(x,y,rr(-.3,.3),()=>pick([crates,barrels,cans,tires])(b,4));for(const[x,y]of[[35,-24],[84,-25],[53,-7],[67,-7]])b.map(x,y,rr(0,3),()=>lampPost(b));b.map(10,-26,0,()=>laundry(b,12));b.map(112,-28,0,()=>waterTower(b));b.map(42,-30,0,()=>generator(b));}
/* ปีกตะวันตกและตะวันออก */
{const b=out,H=Math.PI/2;
 for(const s of[0,1]){const X=s?123.5:-3.5;for(let y=8;y<180;y+=16)b.map(X,y,H,()=>fence(b,15.9));}
 const L=[[-13,16,()=>{container(b,7,13,5,'#b8604a');container(b,6.6,12,5,'#5a93a0',5);b.at(6,3,0,()=>crates(b,5));}],[-14,40,()=>b.at(0,0,H,()=>barracks(b,21,10,6,{sign:'signA'}))],[-13,62,()=>{netting(b,13,14,7);b.at(0,0,H,()=>truck(b));b.at(3,5,0,()=>crates(b,5));shaft(b,5,6,0,18,6);}],[-15,84,()=>b.at(0,0,H,()=>hangar(b,22,18,11))],[-13,106,()=>{b.at(0,0,H,()=>fuel(b));}],[-12,124,()=>tower(b,12)],[-14,144,()=>b.at(0,0,H,()=>barracks(b,22,10,6,{roof:'corr',rc:'#7fb0a2'}))],[-13,167,()=>{container(b,7,13,5,'#8a9a58');b.at(5.6,2,0,()=>barrels(b,6));b.at(-1,0,0,()=>container(b,6,8,5,'#c9a050',5));}]];
 const R=[[134,14,()=>{b.at(0,0,H,()=>tent(b,11,14,6.6));b.at(-6,8,0,()=>barrels(b,6));}],[134,34,()=>b.at(0,0,H,()=>barracks(b,20,10,6,{roof:'corr',rc:'#b4705a'}))],[133,56,()=>tower(b,12,'flagN')],[134,74,()=>{netting(b,14,13,7);b.at(-2,0,0,()=>truck(b,{open:true}));b.at(4,2,0,()=>cans(b,2));b.at(3.4,-3,0,()=>crates(b,4));shaft(b,5,6,0,18,6);}],[136,95,()=>b.at(0,0,H,()=>post(b,24,13))],[133,118,()=>{container(b,7,13,5,'#5a93a0');b.at(.3,0,0,()=>container(b,6.6,8,5,'#b8604a',5));b.at(-6,3,0,()=>tires(b,4));}],[135,139,()=>b.at(0,0,H,()=>barracks(b,22,10,6))],[134,163,()=>b.at(0,0,H,()=>fuel(b))]];
 for(const[x,y,f]of L.concat(R))b.map(x,y,0,f);
 for(let y=26;y<178;y+=18.5)for(const x of[-6.4,126.4])if(free(x,y,1))b.map(x,y,rr(0,6),()=>pick([()=>lampPost(b),()=>crates(b,3),()=>barrels(b,3),()=>cans(b,2)])());}
/* หน้าผาและเนินหินรอบฐาน */
{const b=out,M=(x0,x1,y0,y1,h,t)=>terrace(b,[x0,x1,y0,y1],h,t,rr(.7,1.5),{jag:1.5,step:4.4});
 for(let i=0;i<8;i++){const y=-30+i*32;M(-58+rr(-3,3),-29+rr(-2,1),y,y+33+rr(0,4),rr(6,10),4);M(149+rr(-1,2),178+rr(-3,3),y,y+33+rr(0,4),rr(6,10),4);M(-108,-54+rr(-3,3),y-3,y+34,rr(15,27),6);M(174+rr(-3,3),228,y-3,y+34,rr(15,27),6);}
 for(let i=0;i<8;i++){const x=-62+i*31;M(x,x+33,242+rr(-1,2),266,rr(8,13),4);M(x-4,x+34,262+rr(-3,3),306,rr(18,30),6);M(x,x+33,-68,-44+rr(-1,1),rr(6,9),4);M(x-4,x+34,-112,-64+rr(-3,3),rr(13,20),5);}
 /* อาคารและต้นไม้บนชั้นหิน */
 const mesaTop=(x,y)=>{let h=0;const v=new THREE.Vector3();for(const c of contacts)if(c.mesa){v.set(x-60,0,90-y).applyMatrix4(c.i);if(Math.abs(v.x-c.x)<c.w-5&&Math.abs(v.z-c.z)<c.d-5)h=Math.max(h,c.h);}return h;};
 for(const[x,y,r,f]of[[-43,24,Math.PI/2,()=>barracks(b,17,9,6)],[-43,92,Math.PI/2,()=>barracks(b,18,9,6,{roof:'corr',rc:'#7fb0a2'})],[-44,150,0,()=>tower(b,8)],[164,50,Math.PI/2,()=>barracks(b,17,9,6)],[163,116,0,()=>tower(b,8)],[164,168,Math.PI/2,()=>barracks(b,17,9,6,{roof:'corr',rc:'#c07a58'})],[-43,58,0,()=>waterTower(b)],[163,84,0,()=>{mast(b,0,0,0,18);b.box('conc',0,0,5,5,0,3);}],[30,253,0,()=>tower(b,8)],[92,253,0,()=>barracks(b,17,8,6)],[60,-56,0,()=>tower(b,7,'flagN')]]){const h=mesaTop(x,y);if(h)b.map(x,y,r,f,h);}
 /* พืชและก้อนหิน กระจายเฉพาะที่ว่างนอกสนาม */
 const spot=(n,r,f,box)=>{for(let i=0,k=0;i<n&&k<n*14;k++){const x=rr(box[0],box[1]),y=rr(box[2],box[3]);if(x>-2.5&&x<122.5&&y>-2.5&&y<182.5)continue;if(Math.abs(x-60)<10&&y>-20&&y<200)continue;const h=mesaTop(x,y);if(h?contacts.some(c=>!c.mesa&&c.m.elements[13]>2&&Math.hypot(c.m.elements[12]-x+60,c.m.elements[14]-90+y)<Math.min(c.w,c.d)+r):!free(x,y,r))continue;b.map(x,y,rr(0,6.28),f,h);i++;}};
 for(const B of[[-28,-5,0,182],[125,148,0,182],[-28,148,186,240],[-28,148,-42,-4]]){spot(17,1.3,()=>palm(b,rr(9,15),rr(.9,1.1)),B);spot(46,1.1,()=>shrub(b,ri(0,2),rr(.8,1.25)),B);spot(15,1.6,()=>rocks(b,3,rr(.8,1.3)),B);spot(12,2,()=>pick([crates,barrels,cans,tires])(b,ri(2,5)),B);spot(130,.2,()=>tuft(b,pick(['grass0','grass1','grass2','flowR','flowW','flowP'])),B);}
 for(const B of[[-60,-30,-20,200],[150,180,-20,200],[-50,170,243,264],[-50,170,-66,-46]]){spot(18,1,()=>palm(b,rr(8,13)),B);spot(80,1,()=>shrub(b,ri(0,2),rr(.9,1.6)),B);spot(26,1,()=>rocks(b,4,rr(1,1.9)),B);spot(10,2,()=>pick([crates,barrels,tires])(b,4),B);spot(130,.2,()=>tuft(b,pick(['grass0','grass1','grass2','flowR'])),B);}
 for(const B of[[-105,-60,-40,220],[180,225,-40,220],[-50,170,266,300]]){spot(18,1,()=>palm(b,rr(8,12)),B);spot(50,1,()=>shrub(b,ri(0,2),rr(1.2,2)),B);spot(22,1,()=>rocks(b,4,rr(1.4,2.6)),B);}}
/* พืชเตี้ยและก้อนกรวดในสนาม เล็กกว่าที่กำบังชัดเจน */
for(let i=0;i<330;i++){const x=rr(1,119),y=rr(1,179),h=groundH(x,y);if(!free(x,y,.4)&&h<TOP-.01)continue;if(Math.abs(x-60)<9&&rnd()<.8)continue;if(POINTS.some(p=>Math.hypot(p.x-x,p.y-y)<11))continue;
 field_.map(x,y,rr(0,6),()=>rnd()<.76?tuft(field_,pick(['grass0','grass1','grass2','grass0','flowR','flowW','flowP'])):boulder(field_,rr(.4,.9),rr(.4,.8),rr(.2,.4)),h);}
for(const r of WALLS)for(let x=r[0]+1;x<r[1];x+=rr(2.4,5))for(const y of[r[2]-.5,r[3]+.5])if(rnd()<.6)field_.map(x,y,rr(0,3),()=>rnd()<.6?tuft(field_,pick(['grass0','grass1','flowW'])):boulder(field_,.8,.7,.4));
/* ---------- พื้นผืนใหญ่ วาดทั้งแผนที่ในภาพเดียว ไม่มีลายซ้ำ ---------- */
{
 const w=GX*2*PX,h=GZ*2*PX,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),d=new Uint32Array(im.data.buffer),t32=k=>new Uint32Array(TILE[k].d.buffer),tl=[t32('sand'),t32('dirt'),t32('pave'),t32('conc')];
 /* แผนที่วัสดุละเอียด 2 จุดต่อหน่วย */
 const mw=GX*4,mh=GZ*4,M=new Uint8Array(mw*mh),TI=new Float32Array(mw*mh);
 for(let j=0;j<mh;j++)for(let i=0;i<mw;i++){const x=i/2-GX+60,y=GZ+90-j/2,n=vn(x/9+40,y/9+40,999)*.65+vn(x/3+9,y/3+9,999)*.35,n2=vn(x/17+80,y/17+80,999);let m=0;
  if(n2>.56+(n-.5)*.3)m=1;
  for(const X of[13,34,84,106])if(Math.abs(x-X-Math.sin(y*.05+X)*4)<3.4*(.4+n)&&y>0&&y<180)m=1;
  if(Math.abs(y-62-Math.sin(x*.06)*4)<4*n+1.2||Math.abs(y-124-Math.sin(x*.05)*3)<4*n+1)m=1;
  if(Math.abs(x-60)<7.5+(n-.5)*3.4&&y>-20&&y<192&&n<.7)m=3;
  for(const p of POINTS){const r=Math.hypot(x-p.x,y-p.y);if(r<13+(n-.5)*7)m=2;}
  if(y>181&&y<240&&x>-10&&x<130)m=n>.62?0:Math.hypot(x-60,y-200)<24||n2>.5?2:3;
  if(y<-1&&y>-42&&x>-10&&x<130&&n<.6)m=n2>.55?2:1;
  if((x<-3&&x>-26||x>123&&x<148)&&y>0&&y<182&&n<.56)m=n2>.48?3:2;
  for(const r of WALLS)if(inR(x,y,r,1.6+n*3))m=n<.62?2:m;
  for(const r of[HIGH,HIGH_A])if(inR(x,y,r,0))m=n>.6?1:n<.34&&n2<.5?2:0;
  M[j*mw+i]=m;TI[j*mw+i]=.86+n2*.24;}
 /* เงาสัมผัสรอบฐานวัตถุทุกชิ้น */
 const aw=GX*8,ah_=GZ*8,A=new Float32Array(aw*ah_).fill(1),v=new THREE.Vector3();
 for(const q_ of contacts){const R=clamp(q_.h*.5,.7,3.4),k=Math.abs(q_.k)*(q_.h<1?.4:.58);v.set(q_.x,0,q_.z).applyMatrix4(q_.m);if(q_.k>0&&v.y>1.5)continue;const ext=Math.hypot(q_.w,q_.d)+R,I0=Math.max(0,(v.x-ext+GX)*4|0),I1=Math.min(aw-1,(v.x+ext+GX)*4|0),J0=Math.max(0,(v.z-ext+GZ)*4|0),J1=Math.min(ah_-1,(v.z+ext+GZ)*4|0),e=q_.i.elements;
  for(let j=J0;j<=J1;j++)for(let i=I0;i<=I1;i++){const X=(i+.5)/4-GX,Z=(j+.5)/4-GZ,lx=Math.abs(e[0]*X+e[8]*Z+e[12]-q_.x)-q_.w,lz=Math.abs(e[2]*X+e[10]*Z+e[14]-q_.z)-q_.d,s=Math.max(lx,lz);if(q_.k<0&&s<-.1)continue;const D=lx>0&&lz>0?Math.hypot(lx,lz):Math.max(0,s);if(D<R){const f=1-D/R;A[j*aw+i]*=1-k*f*f;}}}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const n=h2(i,j),jx=(n*7|0)-3,jy=((n*49)%7|0)-3,mi=clamp((j+jy)>>2,0,mh-1)*mw+clamp((i+jx)>>2,0,mw-1),m=M[mi];
  let p=tl[m][((j&255)<<8)|(i&255)];
  if(m!==0){const s=h2(i,j+999);if(s<.02)p=tl[0][((j&255)<<8)|(i&255)];}
  const a=A[clamp((j+(jy>>1))>>1,0,ah_-1)*aw+clamp((i+(jx>>1))>>1,0,aw-1)],k=TI[mi]*a,r=p&255,G=p>>8&255,B=p>>16&255;
  d[j*w+i]=0xff000000|Math.min(255,B*k*(.94+.06*(2-a)))<<16|Math.min(255,G*k)<<8|Math.min(255,r*k*(.96+.04*a));}
 g.putImageData(im,0,0);
 /* ร่องรอยที่วาดทับ: ล้อรถ หลุมระเบิด เส้นถนน คราบน้ำมัน */
 const P=(x,y)=>[(x-60+GX)*PX|0,(GZ+90-y)*PX|0],R=(x,y,w_,h_,s)=>{g.fillStyle=s;g.fillRect(x|0,y|0,w_,h_);};
 const track=(f,a,b)=>{for(let t=a;t<b;t+=.25){const[x,y,nx,ny]=f(t);for(const s of[-1.7,1.7]){const[X,Y]=P(x+nx*s,y+ny*s);if(h2(X>>3,Y>>3)<.24)continue;R(X-3,Y-1,7,2,(t*4&1)?'rgba(58,36,30,.24)':'rgba(255,226,180,.13)');}}};
 track(t=>[57+Math.sin(t*.05)*1.4,t,1,0],-30,190);track(t=>[64+Math.sin(t*.04+1)*1.2,t,1,0],-30,190);track(t=>[13+Math.sin(t*.05)*4,t,1,0],0,108);track(t=>[34+Math.sin(t*.06+2)*5,t,1,0],0,106);track(t=>[84+Math.sin(t*.05+1)*4,t,1,0],0,108);track(t=>[t,62+Math.sin(t*.06)*4,0,1],0,120);track(t=>[t,124+Math.sin(t*.05)*3,0,1],0,84);track(t=>[t,-3+Math.sin(t*.1),0,1],0,120);
 for(let y=4;y<180;y+=7)if(!POINTS.some(p=>Math.abs(p.y-y)<15)){const[X,Y]=P(60,y);for(let i=0;i<6;i++)for(let j=0;j<24;j++)if(h2(X+i,Y+j)<.62)R(X-3+i,Y-12+j,1,1,'rgba(248,226,170,.75)');}
 POINTS.forEach((p,k)=>{const[X,Y]=P(p.x,p.y);
  for(let a=0;a<6.283;a+=.004)for(let r=50;r<55;r++){const x=X+Math.cos(a)*r|0,y=Y+Math.sin(a)*r|0;if(h2(x,y)<.4)R(x,y,1,1,'rgba(250,232,186,.5)');}
});
 for(const[x,y,r]of[[24,72,3],[96,78,3.4],[38,96,2.6],[78,58,2.4],[104,140,0],[30,140,3.2],[92,150,2.8],[16,122,2.4],[44,30,2]]){const[X,Y]=P(x,y);for(let j=-r*12;j<r*12;j++)for(let i=-r*12;i<r*12;i++){const D=Math.hypot(i,j*1.1)/(r*8)+(h2((X+i)>>1,(Y+j)>>1)-.5)*.3,a=Math.atan2(j,i),ray=h2(a*9|0,x)*.45;if(D<.55)R(X+i,Y+j,1,1,j<0?'rgba(48,30,30,.5)':'rgba(66,42,36,.34)');else if(D<.7)R(X+i,Y+j,1,1,j>0?'rgba(255,226,176,.4)':'rgba(70,44,36,.4)');else if(D<.85+ray&&h2(X+i,Y+j)<.5)R(X+i,Y+j,1,1,'rgba(60,40,36,.26)');}}
 for(let i=0;i<26;i++){const x=rr(-20,140),y=rnd()<.5?rr(-30,-2):rr(184,236),[X,Y]=P(x,y),r=ri(5,13);for(let j=-r;j<r;j++)for(let k=-r;k<r;k++)if(Math.hypot(j,k)+h2(X+j>>1,Y+k>>1)*5<r)R(X+j,Y+k,1,1,'rgba(34,28,34,.34)');}
 MATS.ground={map:toTex(c)};MATS.ground.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const N=8;for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=k=>mix(-GX,GX,k/N),z=k=>mix(GZ,-GZ,k/N),u=k=>k/N;field_.quad('ground',[[x(i),0,z(j)],[x(i+1),0,z(j)],[x(i+1),0,z(j+1)],[x(i),0,z(j+1)]],[[u(i),u(j)],[u(i+1),u(j)],[u(i+1),u(j+1)],[u(i),u(j+1)]],WHITE);}
 field_.quad('sand',[[-500,-.4,500],[500,-.4,500],[500,-.4,-500],[-500,-.4,-500]],[[0,0],[1000*PX/T,0],[1000*PX/T,1000*PX/T],[0,1000*PX/T]],[.9,.86,.8]);
}
field_.mesh();out.mesh();
/* ฉากหลังวาดมือ: ภูเขา หมอก ท้องฟ้า เมฆ */
{const w=2048,h=256,p=new Pix(w,h),sky=R_(['#e9d9b8','#dfdcc6','#c5dad6','#a5d0de','#83c0dc','#66acd4','#5199c8']),m1=R_(['#a9a5a0','#9b9a9c','#8f9298']),m2=R_(['#c0a58c','#b0937e','#a08577','#cdb596']);
 p.fill((x,y)=>{const e=1-y/h,cl=vn(x/64,y/14,32)*.6+vn(x/21,y/7,99)*.28+vn(x/8,y/4,256)*.12,r1=.2+vn(x/90,3,23)*.12+vn(x/21,7,98)*.045,r2=.09+vn(x/70,13,30)*.1+vn(x/16,17,128)*.035;
  if(e<r2)return q(m2,vn(x/6,y/9,341)*.7+h2(x,y)*.24+(e>r2-.012?.3:0));if(e<r1)return q(m1,vn(x/9,y/14,228)*.7+h2(x,y)*.2+(r1-e)*2);
  if(e>.26&&cl>.56)return R_(['#c9d6da','#e6e6de','#fff8e8'])[clamp(Math.floor((cl-.56)*22+h2(x,y)*.7),0,2)];return q(sky,(e-.16)*1.25+h2(x,y)*.07);});
 const t=toTex(p.canvas(),true);const g=new THREE.CylinderGeometry(1,1,120,48,1,true);g.scale(-196,1,236);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,fog:false}));t.repeat.set(1,1);m.position.y=56;scene.add(m);}
/* ธงประจำฝ่าย: สีตามฝ่ายของผู้เล่น */
function banner(k){const c=document.createElement('canvas');c.width=40;c.height=64;const g=c.getContext('2d'),b=k==='ally'?['#1d5f8e','#123f63','#cfeeff']:['#8e2325','#5f1416','#ffd9d0'];
 g.fillStyle=b[0];g.fillRect(0,0,40,64);g.fillStyle=b[1];for(let i=0;i<40;i+=4)g.fillRect(i,0,1,64);g.fillStyle=b[2];g.fillRect(0,0,40,2);g.fillRect(2,58,36,2);g.drawImage(EM[k],4,14);
 g.clearRect(0,62,6,2);g.clearRect(16,61,7,3);g.clearRect(32,62,8,2);return toTex(c);}
const BAN={ally:banner('ally'),foe:banner('foe')};
const flags=[['att',34.5,24],['att',86,20],['def',1.5,107],['def',118.5,93]].map(([side,x,y])=>{
 const g=new THREE.Group(),p=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,13,6),new THREE.MeshLambertMaterial({color:L3('#6b5a44')}));p.position.y=6.5;p.castShadow=true;const bar=new THREE.Mesh(new THREE.BoxGeometry(5,.25,.25),p.material);bar.position.set(2.1,12.3,0);
 const cl=new THREE.Mesh(new THREE.PlaneGeometry(4.4,7,1,8),new THREE.MeshLambertMaterial({map:BAN.ally,side:THREE.DoubleSide,alphaTest:.5}));cl.position.set(2.3,8.7,0);cl.castShadow=true;g.add(p,bar,cl);g.position.copy(W(x,y,groundH(x,y)));scene.add(g);return{side,g,cl};});

/* ---------- โซน เป้าหมาย รถ ---------- */
const pixTex=(w,h,f)=>{const t=toTex(new Pix(w,h).fill(f).canvas());t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;};
function flat(geo,color,op,map=null){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:L3(color),map,transparent:true,opacity:op,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));m.rotation.x=-Math.PI/2;m.renderOrder=3;scene.add(m);return m;}
function gridTex(w,h){const S=8,c=document.createElement('canvas');c.width=w*S;c.height=h*S;const g=c.getContext('2d'),rows=Math.max(3,Math.round(h/6.4));g.fillStyle='#ffffff38';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#ffffffd8';g.lineWidth=2;
 for(let i=1;i<5;i++){g.beginPath();g.moveTo(c.width*i/5,0);g.lineTo(c.width*i/5,c.height);g.stroke();}for(let i=1;i<rows;i++){g.beginPath();g.moveTo(0,c.height*i/rows);g.lineTo(c.width,c.height*i/rows);g.stroke();}g.lineWidth=6;g.strokeRect(1,1,c.width-2,c.height-2);return toTex(c);}
const zoneMesh={};
for(const s of['att','def'])zoneMesh[s]=ZONES[s].map(z=>{const r=z.r,m=flat(new THREE.PlaneGeometry(r[1]-r[0],r[3]-r[2]),'#ffffff',.8,gridTex(r[1]-r[0],r[3]-r[2]));m.position.copy(W((r[0]+r[1])/2,(r[2]+r[3])/2,z.n==='ที่สูง'?TOP+.12:.14));return m;});
function drawLabel(s,text,col='#f3ecdd'){if(s.userData.t===text+col)return;s.userData.t=text+col;const c=s.material.map.image.getContext('2d');c.clearRect(0,0,512,96);c.font='700 52px "Chakra Petch",sans-serif';c.textAlign='center';const w=c.measureText(text).width+44;c.fillStyle='#101215d8';c.fillRect(256-w/2,14,w,68);c.fillStyle=col;c.fillRect(256-w/2,14,6,68);c.fillText(text,259,66);s.material.map.needsUpdate=true;}
function label(){const g=document.createElement('canvas');g.width=512;g.height=96;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(g),depthTest:false,fog:false}));s.scale.set(24,4.5,1);s.renderOrder=9;overlay.add(s);return s;}
const zoneLabel=ZONES.att.map(label);
const ringTex=R=>pixTex(R*16+8,R*16+8,(x,y)=>{const c=R*8+4,d=Math.hypot(x+.5-c,y+.5-c)/8,a=Math.atan2(y-c,x-c)/6.2832*R*2.4,on=((a%1)+1)%1<.74;if(d>R+.12||d<R-1)return null;if(d>R||d<R-.86||!on)return on||d>R-.6&&d<R-.3?[60,34,20,190]:null;return d>R-.3?[255,236,150]:[255,211,77];});
const ringMaps=[ringTex(10),ringTex(20)];
const marks=POINTS.map(p=>{const rings=[10,20].map((R,i)=>{const m=flat(new THREE.PlaneGeometry(R*2+1,R*2+1),'#ffffff',.95,ringMaps[i]);m.position.copy(W(p.x,p.y,.1));return m;});const l=label();l.position.copy(W(p.x,p.y,11));
 const g=new THREE.Group(),b=new Build(false);b.map(p.x,p.y,0,()=>{b.box('stone',0,0,1.8,1.8,0,.5,{nocon:true});b.box('conc',0,0,1.1,1.1,.5,.4,{nocon:true});flagpole(b,0,0,.8,8.6,p.n==='A'?'flagN':'flag');b.dec('sign'+p.n,0,.9,.75,0,{w:1.3,h:1.3});b.dec('sign'+p.n,0,.9,-.75,Math.PI,{w:1.3,h:1.3});});b.mesh(g);scene.add(g);return{rings,l,flag:g};});
/* สถานีเรดาร์: เป้าหมายของภารกิจทำลาย จานหมุนได้ */
const targets=POINTS.map(p=>{const g=new THREE.Group(),b=new Build(false),dish=new THREE.Group(),e=new Build(false);
 b.box('stone',0,0,3.6,3.6,0,.5,{nocon:true});b.box('metal',0,0,3,3,.5,2.7,{c:'#90a98e',nocon:true,ground:false});for(const s of[0,1,2,3])b.at(0,0,s*Math.PI/2,()=>{b.dec(s&1?'console':'vent',0,1.3,1.53,0);b.dec('hazard',0,.55,1.53,0,{w:3});});
 b.cyl('metal',0,0,.6,1.4,3.2,{c:'#7f948c'});b.pbox('ammo',1.9,1.2,1.1,1.1,0,1.1,{nocon:true});b.bar([-1.3,3.2,-1.3],[-1.3,6.6,-1.3],.07,'metal');b.dec('white',-1.3,6.5,-1.3,0,{w:.4,h:.4,c:[4,.5,.3]});
 const n=12,P=(i,r,z)=>{const a=i/n*6.283;return[Math.cos(a)*r,Math.sin(a)*r*.72+.6,z];},f=PX/T;for(let i=0;i<n;i++)for(const[r0,z0,r1,z1,k]of[[0,-.5,1.3,-.3,.9],[1.3,-.3,2.6,.35,1.12]]){const Q=[P(i,r0,z0),P(i,r1,z1),P(i+1,r1,z1),P(i+1,r0,z0)],uv=Q.map(q_=>[q_[0]*f,q_[1]*f]),c=lin('#f0e2c4').map(v=>v*k);e.quad('metal',Q,uv,c,[0,.5,.8]);e.quad('metal',Q.slice().reverse(),uv.slice().reverse(),c.map(v=>v*.6),[0,.2,-1]);}
 e.bar([0,.6,-.4],[0,.7,1.9],.08,'metal');e.pbox('dark',0,1.9,.4,.4,.5,.4,{nocon:true});e.bar([0,-.9,-.3],[0,.6,-.5],.16,'metal');b.mesh(g);e.mesh(dish);dish.position.y=5.3;g.add(dish);g.position.copy(W(p.x,p.y));g.userData.dish=dish;scene.add(g);return g;});
const car=new THREE.Group();{const b=new Build(false);b.at(0,0,0,()=>truck(b,{nocon:true}));b.mesh(car);scene.add(car);}
/* วงรอบรถเท่ารัศมีคุ้มกันจริงในกติกา ป้ายวาดทับทหารเพื่อให้หารถเจอแม้ถูกล้อม */
const carRing=flat(new THREE.PlaneGeometry(17,17),'#ffffff',.95,ringTex(radius({type:'escort'}))),carLabel=label();
/* ---------- ทหารและเอฟเฟกต์: วาดเป็นชุดเดียวด้วย instancing ---------- */
const MAXU=200,MAXT=96,MAXP=320;
const sheetTex=new THREE.DataTexture(SHEET.out,SHEET.w,SHEET.h,THREE.RGBAFormat);sheetTex.magFilter=sheetTex.minFilter=THREE.NearestFilter;sheetTex.needsUpdate=true;
Object.assign(U,{uSheet:{value:sheetTex},uSheetS:{value:new THREE.Vector2(SHEET.w,SHEET.h)},uRight:{value:new THREE.Vector3()},uBack:{value:new THREE.Vector3()},uSunRight:{value:new THREE.Vector3()},uStretch:{value:1/Math.cos(PITCH)},uPix:{value:1},uBar:{value:1},uShOn:{value:1},uAtlas:{value:MATS.cut.map}});
function inst(max,attrs){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);const a={};for(const k in attrs){a[k]=new THREE.InstancedBufferAttribute(new Float32Array(max*attrs[k]),attrs[k]);a[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a[k]);}g.instanceCount=0;return{g,a};}
const uni=inst(MAXU,{iPos:3,iF:4,iT:4});
const V_UNIT=`attribute vec3 iPos;attribute vec4 iF;attribute vec4 iT;uniform vec3 uRight,uBack,uSunRight,uSun;uniform vec2 uSheetS;uniform float uStretch;varying vec2 vUv,vC;varying vec4 vF,vT;varying vec3 vS;
void main(){vec2 c=position.xy;vC=c;vF=iF;vT=iT;vUv=vec2((iF.x+c.x)*48./uSheetS.x,(iF.y+1.-c.y)*48./uSheetS.y);float h=(c.y*48.-5.)/8.*iF.z;`;
const F_UNIT='uniform sampler2D uSheet;uniform float uTime;varying vec2 vUv,vC;varying vec4 vF,vT;varying vec3 vS;\n';
const bodyV=V_UNIT+`vec3 p=iPos+uRight*(c.x-.5)*6.*iF.z+vec3(0.,h*uStretch,0.);vS=iPos+uRight*(c.x-.5)*3.+vec3(0.,max(h,.3)*.8+.4,0.)+vec3(uSun.x,0.,uSun.z)*2.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vec4 q=projectionMatrix*viewMatrix*vec4(p+uBack*1.4,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`;
const mk=(v,f,o={})=>new THREE.ShaderMaterial({uniforms:{...U},vertexShader:v,fragmentShader:f,...o});
const add=(g,m,order,parent=scene)=>{const x=new THREE.Mesh(g,m);x.frustumCulled=false;x.renderOrder=order;parent.add(x);return x;};
const TEAMC='vec3 team(float t){return mod(t,2.)<.5?vec3(0.,.78,1.):vec3(1.,.014,.46);}\n';
const bodies=add(uni.g,mk(bodyV,'#include <packing>\nuniform sampler2D uShadow;uniform float uShOn;uniform mat4 uShadowM;'+F_UNIT+G_CLOUD.replace('uniform float uTime;','')+`
void main(){vec4 t=texture2D(uSheet,vUv);if(t.a<.5)discard;vec2 g=mod(floor(vC*48.),2.);if(vF.w<.99&&vF.w<g.x*.5+abs(g.x-g.y)*.25+.13)discard;
 vec4 s=uShadowM*vec4(vS,1.);vec3 q=s.xyz/s.w;float lit=1.;if(uShOn>.5&&q.x>.001&&q.x<.999&&q.y>.001&&q.y<.999&&q.z<1.){lit=0.;for(int i=0;i<4;i++){vec2 o=vec2(mod(float(i),2.)-.5,floor(float(i)*.5)-.5)*.0012;lit+=step(q.z-.003,unpackRGBAToDepth(texture2D(uShadow,q.xy+o)))*.25;}}
 lit*=cloudK(vS);vec3 c=pow(t.rgb,vec3(2.2));float lum=dot(c,vec3(.3,.6,.1));
 vec3 L=mix(vec3(1.35,1.6,1.85),vec3(3.5,3.05,2.45),lit);L*=mix(.7,1.,smoothstep(.1,.36,vC.y));L*=mix(1.12,.92,vC.x);
 c=c*L+max(0.,c.g-c.r*1.6)*step(.55,t.g)*step(t.r,.5)*vec3(.4,2.4,.8);c=mix(c,vec3(3.,.5,.3),vT.y*.5)*vT.z;gl_FragColor=vec4(c,1.);}`),2);
bodies.castShadow=true;bodies.material.shadowSide=THREE.DoubleSide;bodies.customDepthMaterial=mk(V_UNIT+'vec3 p=iPos+uSunRight*(c.x-.5)*6.*iF.z+vec3(0.,h,0.);vS=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}','#include <packing>\n'+F_UNIT+'void main(){if(texture2D(uSheet,vUv).a<.5||vF.w<.5)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}',{side:THREE.DoubleSide});
/* เงาทึบสีฝ่ายเมื่อทหารอยู่หลังกำแพง เพื่อให้มองเห็นเสมอ */
add(uni.g,mk(bodyV,F_UNIT+TEAMC+'void main(){if(texture2D(uSheet,vUv).a<.5||vT.w<.5)discard;vec2 g=floor(vC*48.);if(mod(g.x+g.y,2.)<.5)discard;gl_FragColor=vec4(team(vT.x)*1.1,1.);}',{depthFunc:THREE.GreaterDepth,depthWrite:false}),1);
add(uni.g,mk(V_UNIT+`float e=iF.z*(iT.x>1.5?1.3:1.)*4.75;vec3 p=iPos+vec3((c.x-.5)*e,.14,(c.y-.5)*e);vS=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vec4 q=projectionMatrix*viewMatrix*vec4(p+uBack*.7,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`,
 F_UNIT+TEAMC+`void main(){vec2 g=floor(vC*38.)-18.5;float r=length(g)/8.;if(r<1.15){if(r<.95&&mod(g.x+g.y,2.)<1.)gl_FragColor=vec4(.035,.025,.035,1.);else discard;return;}
 if(vT.w<1.5||r>2.15)discard;gl_FragColor=vec4(r>1.98||r<1.27?(vT.x>1.5&&r>1.9?vec3(2.):vec3(.02,.015,.03)):team(vT.x)*(r>1.7?1.7:1.25),1.);}`,{depthWrite:false,side:THREE.DoubleSide}),1);
const bars=inst(MAXU,{iPos:3,iT:4});
add(bars.g,mk(`attribute vec3 iPos;attribute vec4 iT;uniform float uBar;varying vec2 vC;varying vec4 vT;void main(){vC=position.xy;vT=iT;vec4 p=projectionMatrix*viewMatrix*vec4(iPos,1.);float s=uBar;p.xy+=(position.xy-.5)*vec2(4.2*s*projectionMatrix[0][0]/projectionMatrix[1][1],.82*s)*iT.z*p.w;gl_Position=p;}`,
 'varying vec2 vC;varying vec4 vT;void main(){vec2 g=vC*vec2(34.,7.);if(g.x<1.||g.x>33.||g.y<1.||g.y>6.){gl_FragColor=vec4(.07,.05,.08,1.);return;}float k=(g.x-1.)/32.;vec3 c=mod(vT.x,2.)<.5?vec3(0.,.9,1.):vec3(1.,.12,.7);gl_FragColor=vec4(k<vT.y?(g.y>4.?mix(c,vec3(1.),.45):c):vec3(.25,.2,.24),1.);}',{depthTest:false,depthWrite:false}),5,overlay);
/* แสงวาบ ฝุ่น กระสุน */
const BLEND={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
const tr=inst(MAXT,{iA:3,iB:3,iK:1}),pf=inst(MAXP,{iPos:3,iF:4,iT:4}),tracers=[],puffs=[];
add(tr.g,mk('attribute vec3 iA,iB;attribute float iK;varying vec3 vC;void main(){vC=vec3(position.xy,iK);vec4 a=projectionMatrix*viewMatrix*vec4(iA,1.),b=projectionMatrix*viewMatrix*vec4(iB,1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)+1e-5);vec4 p=mix(a,b,position.x);p.xy+=vec2(-d.y*projectionMatrix[0][0],d.x*projectionMatrix[1][1])*(position.y-.5)*.36;gl_Position=p;}',
 'varying vec3 vC;void main(){float e=1.-abs(vC.y*2.-1.),k=smoothstep(vC.z-.55,vC.z,vC.x)*step(vC.x,vC.z);gl_FragColor=vec4(vec3(5.,3.2,1.3)*k*e+vec3(.5,.36,.2)*e*.5,0.);}',BLEND),5);
add(pf.g,mk('attribute vec3 iPos;attribute vec4 iF,iT;uniform vec3 uRight;varying vec2 vC;varying vec4 vF,vT;void main(){vC=position.xy;vF=iF;vT=iT;vec4 p=viewMatrix*vec4(iPos,1.);p.xy+=(position.xy-.5)*iF.x;p.z+=1.;gl_Position=projectionMatrix*p;}',
 `uniform sampler2D uAtlas;varying vec2 vC;varying vec4 vF,vT;void main(){vec2 u=vF.yz+vec2(vC.x,vC.y)*vec2(16./1024.,16./256.);vec4 t=texture2D(uAtlas,u);if(t.a<.5)discard;t.rgb=pow(t.rgb,vec3(2.2))*vT.rgb*vF.w;gl_FragColor=vec4(t.rgb,vF.w*vT.a);}`,BLEND),4);
const cellUV=n=>{const r=REG[n];return[r.x/1024,1-(r.y+16)/256];},UVP=cellUV('puff'),UVF=cellUV('flash');
function puff(x,h,z,size,life,o={}){if(puffs.length>=MAXP)puffs.shift();puffs.push({x,h,z,size,life,t:life,vx:o.vx||0,vy:o.vy??1.2,vz:o.vz||0,grow:o.grow??1.4,c:o.c||[1.5,1.25,1],a:o.a??1,uv:o.flash?UVF:UVP,k:o.k??.5});}
/* แสงโคมและไฟสัญญาณ */
{const h=inst(halos.length,{iPos:3,iF:1,iT:4});halos.forEach((q_,i)=>{h.a.iPos.setXYZ(i,q_[0],q_[1],q_[2]);h.a.iF.setX(i,q_[3]);h.a.iT.setXYZW(i,q_[4],q_[5],q_[6],q_[7]);});h.g.instanceCount=halos.length;
 add(h.g,mk('attribute vec3 iPos;attribute float iF;attribute vec4 iT;uniform float uTime;varying vec2 vC;varying vec3 vT;void main(){vC=position.xy*2.-1.;vT=iT.rgb*(iT.a>.5?smoothstep(.55,1.,sin(uTime*2.6+iPos.x)):.92+.08*sin(uTime*9.+iPos.x));vec4 p=viewMatrix*vec4(iPos,1.);p.xy+=(position.xy-.5)*iF;p.z+=.8;gl_Position=projectionMatrix*p;}',
 'varying vec2 vC;varying vec3 vT;void main(){float d=length(vC);float k=max(0.,1.-d);gl_FragColor=vec4(vT*(k*k*.75+pow(k,6.)*2.),0.);}',BLEND),5);}
/* ลำแสงลอดฝุ่นข้างหอและตาข่าย */
const beams=(()=>{const g=inst(shafts.length*3,{iPos:3,iT:4});let n=0;for(const s of shafts)for(let i=0;i<3;i++){g.a.iPos.setXYZ(n,s[0]+rr(-3,3),s[1]+rr(-1,1),s[2]+rr(-3,3));g.a.iT.setXYZW(n++,s[3]*rr(.8,1.1),s[4]*rr(.8,1.7),rnd()*6,0);}g.g.instanceCount=n;
 return add(g.g,mk('attribute vec3 iPos;attribute vec4 iT;uniform vec3 uSun,uBack;varying vec2 vC;varying float vP;void main(){vC=position.xy;vP=iT.z;vec3 s=normalize(cross(uSun,normalize(cameraPosition-iPos)));vec3 p=iPos-uSun*(position.y*iT.x-4.)+s*(position.x-.5)*iT.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 'uniform sampler2D uCloud;uniform float uTime;varying vec2 vC;varying float vP;void main(){float e=sin(vC.x*3.1416),y=smoothstep(0.,.2,vC.y)*(1.-smoothstep(.45,1.,vC.y));float n=texture2D(uCloud,vec2(vC.x*.3+vP+uTime*.01,vC.y*.12+vP)).r;gl_FragColor=vec4(vec3(1.,.8,.52)*e*e*y*(.03+n*.13),0.);}',{...BLEND,side:THREE.DoubleSide}),4);})();
/* ละอองฝุ่นลอย */
{const n=240,p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=rnd();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));U.uC={value:new THREE.Vector3()};
 const m=new THREE.Points(g,mk('uniform vec3 uC;uniform float uTime,uPix;varying float vA;void main(){vec3 R=vec3(130.,26.,130.);vec3 p=mod(position*R+vec3(uTime*2.2,uTime*.35+sin(uTime*.6+position.x*40.)*.8,uTime*.9)-uC,R)-R*.5+uC;p.y=mod(position.y*26.+uTime*.4,26.);vA=sin(p.y/26.*3.14)*(.5+.5*sin(uTime*1.7+position.z*50.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=max(1.5,uPix*.22);}','varying float vA;void main(){gl_FragColor=vec4(vec3(1.5,1.15,.75)*vA*.5,vA*.12);}',BLEND));m.frustumCulled=false;m.renderOrder=5;scene.add(m);}
/* ---------- หลังประมวลผลภาพ: AO, ชัดตื้น, แสงฟุ้ง, ปรับสี ---------- */
const pipeline=(()=>{
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),sc=new THREE.Scene(),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const quad=new THREE.Mesh(geo);quad.frustumCulled=false;sc.add(quad);
 const type=HDR?THREE.HalfFloatType:THREE.UnsignedByteType,X={tA:{value:null},tD:{value:null},tB:{value:null},tG:{value:null},tG2:{value:null},tO:{value:null},uNF:{value:new THREE.Vector2()},uInv:{value:new THREE.Matrix4()},uVP:{value:new THREE.Matrix4()},uP:{value:new THREE.Vector2()},uRes:{value:new THREE.Vector2()},uDir:{value:new THREE.Vector2()},uFocus:{value:100},uDof:{value:1},uTime:U.uTime,uAsp:{value:1}};
 const LIB=`varying vec2 vUv;uniform sampler2D tA,tD,tB,tG,tG2,tO;uniform vec2 uNF,uP,uRes,uDir;uniform mat4 uInv,uVP;uniform float uFocus,uDof,uTime,uAsp;
 float lz(vec2 u){float d=texture2D(tD,u).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
 vec3 wp(vec2 u){vec4 p=uInv*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
 float coc(vec2 u){float r=lz(u)/uFocus;vec3 p=wp(u);float e=max(abs(p.x)-60.,abs(p.z)-90.);float c=max(smoothstep(1.04,1.42,r),1.-smoothstep(.74,.96,r));return c*uDof*mix(.14,1.,smoothstep(-1.,9.,e));}\n`;
 const pass=(f,d={})=>new THREE.ShaderMaterial({uniforms:X,defines:d,vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:LIB+f,depthTest:false,depthWrite:false});
 const mats={
  down:pass('void main(){vec2 o=uRes*.5;vec3 c=min(texture2D(tA,vUv+o).rgb,8.)+min(texture2D(tA,vUv-o).rgb,8.)+min(texture2D(tA,vUv+vec2(o.x,-o.y)).rgb,8.)+min(texture2D(tA,vUv+vec2(-o.x,o.y)).rgb,8.);gl_FragColor=vec4(c*.25,coc(vUv));}'),
  dof:pass(`void main(){vec4 c0=texture2D(tA,vUv);if(c0.a<.03){gl_FragColor=c0;return;}vec3 s=c0.rgb;float w=1.;float R=c0.a*.0115;for(int i=1;i<TAPS;i++){float a=float(i)*2.39996,r=sqrt(float(i)/float(TAPS))*R;vec2 u=vUv+vec2(cos(a)*r/uAsp,sin(a)*r);vec4 t=texture2D(tA,u);float k=smoothstep(0.,.5,t.a/max(c0.a,.01));k*=1.+min(dot(t.rgb,vec3(.3)),3.)*.5;s+=t.rgb*k;w+=k;}gl_FragColor=vec4(s/w,c0.a);}`,{TAPS:28}),
  bright:pass('void main(){vec3 c=texture2D(tA,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.75,3.6,l),1.);}'),
  blur:pass('void main(){vec3 c=texture2D(tA,vUv).rgb*.227;c+=(texture2D(tA,vUv+uDir*1.385).rgb+texture2D(tA,vUv-uDir*1.385).rgb)*.316;c+=(texture2D(tA,vUv+uDir*3.231).rgb+texture2D(tA,vUv-uDir*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}'),
  ao:pass(`void main(){float d=texture2D(tD,vUv).r;if(d>.9999){gl_FragColor=vec4(1.);return;}vec3 p=wp(vUv),n=normalize(cross(dFdx(p),dFdy(p)));float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float o=0.;
   for(int i=0;i<TAPS;i++){float f=(float(i)+.5)/float(TAPS),a=(float(i)*2.4+h*6.283),z=1.-f*.85,r=sqrt(1.-z*z);vec3 t=normalize(abs(n.y)>.9?cross(n,vec3(1.,0.,0.)):cross(n,vec3(0.,1.,0.))),b=cross(n,t);vec3 s=p+n*.12+(t*cos(a)*r+b*sin(a)*r+n*z)*mix(.35,2.6,fract(f*3.7+h));vec4 q=uVP*vec4(s,1.);vec2 u=q.xy/q.w*.5+.5;float e=q.w-lz(u);o+=step(.06,e)*smoothstep(5.,1.,e);}
   gl_FragColor=vec4(vec3(1.-o/float(TAPS)),1.);}`,{TAPS:12}),
  aoBlur:pass('void main(){float z=lz(vUv),s=0.,w=0.;for(int j=-2;j<2;j++)for(int i=-2;i<2;i++){vec2 u=vUv+(vec2(float(i),float(j))+.5)*uDir;float k=1./(.2+abs(lz(u)-z));s+=texture2D(tA,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}'),
  final:pass(`vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec2 u=vUv;
   #ifdef HAZE
    float hz=smoothstep(1.5,2.2,lz(u)/uFocus);u+=vec2(sin(u.y*190.+uTime*3.1),sin(u.x*130.+uTime*2.3)*.5)*.0006*hz;
   #endif
    vec3 c=texture2D(tA,u).rgb;
   #ifdef AO
    float a=texture2D(tO,u).r;c*=mix(vec3(.3,.24,.26),vec3(1.),smoothstep(.12,.86,a));
   #endif
   #ifdef DOF
    vec4 b=texture2D(tB,u);c=mix(c,b.rgb,smoothstep(.04,.42,b.a));
   #endif
   #ifdef BLOOM
    c+=texture2D(tG,u).rgb*.2+texture2D(tG2,u).rgb*.2;
   #endif
    c*=.44;c=film(c);
    float l=dot(c,vec3(.3,.58,.12));c=mix(vec3(l),c,.98);
    c+=mix(vec3(-.004,.012,.022),vec3(.012,.006,-.006),smoothstep(.05,.7,l));
    vec2 v=(vUv-.5)*vec2(min(uAsp,1.2),1.);float g=smoothstep(.36,.86,length(v));c*=mix(vec3(1.),vec3(.52,.43,.44),g);
    c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.3);
    gl_FragColor=vec4(c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.,1.);}`)};
 let rt={},q_=null,w=0,h=0;
 const mkRT=(W_,H_,o={})=>new THREE.WebGLRenderTarget(Math.max(2,W_|0),Math.max(2,H_|0),{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,type,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,...o});
 const draw=(m,to,a)=>{quad.material=mats[m];X.tA.value=a||null;renderer.setRenderTarget(to);renderer.render(sc,cam);};
 return{setup(Q,W_,H_){q_=Q;w=W_;h=H_;for(const k in rt)rt[k].dispose();rt={};const D=new THREE.DepthTexture(w,h);D.type=THREE.UnsignedIntType;rt.main=mkRT(w,h,{depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});rt.main.depthTexture=D;
   rt.half=mkRT(w/2,h/2);rt.dof=mkRT(w/2,h/2);for(const[k,s]of[['g1',4],['g2',4],['s1',10],['s2',10]])rt[k]=mkRT(w/s,h/s);if(Q.ao){rt.ao=mkRT(w/2,h/2,{type:THREE.UnsignedByteType});rt.ao2=mkRT(w/2,h/2,{type:THREE.UnsignedByteType});}
   const d={};if(Q.dof)d.DOF=1;if(Q.ao)d.AO=1;if(Q.haze)d.HAZE=1;if(Q.bloom)d.BLOOM=1;mats.final.defines=d;mats.dof.defines={TAPS:Q.dof||2};mats.ao.defines={TAPS:Q.ao||2};for(const k in mats)mats[k].needsUpdate=true;},
  run(focus,dof){
   renderer.shadowMap.autoUpdate=true;renderer.setRenderTarget(rt.main);renderer.clear();renderer.render(scene,camera);
   X.tD.value=rt.main.depthTexture;X.uNF.value.set(camera.near,camera.far);X.uVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);X.uInv.value.copy(X.uVP.value).invert();X.uFocus.value=focus;X.uDof.value=dof;X.uAsp.value=w/h;
   if(q_.ao){draw('ao',rt.ao);X.uDir.value.set(2/w,2/h);draw('aoBlur',rt.ao2,rt.ao.texture);X.tO.value=rt.ao2.texture;}
   X.uRes.value.set(1/w,1/h);draw('down',rt.half,rt.main.texture);
   if(q_.dof){draw('dof',rt.dof,rt.half.texture);X.tB.value=rt.dof.texture;}
   if(q_.bloom){draw('bright',rt.g1,rt.half.texture);X.uDir.value.set(4/w,0);draw('blur',rt.g2,rt.g1.texture);X.uDir.value.set(0,4/h);draw('blur',rt.g1,rt.g2.texture);X.uDir.value.set(10/w,0);draw('blur',rt.s1,rt.g1.texture);X.uDir.value.set(0,10/h);draw('blur',rt.s2,rt.s1.texture);X.tG.value=rt.g1.texture;X.tG2.value=rt.s2.texture;}
   draw('final',null,rt.main.texture);renderer.render(overlay,camera);}};
})();
/* ================= กล้องและการควบคุม ================= */
const view={x:60,y:80,dist:240,yaw:0,ox:0,oy:0,tx:0,ty:0};
const sunDir=new THREE.Vector3();
/* แสงมาจากซ้ายบนของมุมมองเริ่มต้นเสมอ */
function aimSun(yaw){const c=Math.cos(yaw),s=Math.sin(yaw),a=-.62,b=.28;sunDir.set(a*c+b*s,.86,-a*s+b*c).normalize();U.uSun.value.copy(sunDir);U.uSunRight.value.set(sunDir.z,0,-sunDir.x).normalize();}
aimSun(0);
let camDist=300,camYaw=0;
function placeCamera(){
 const menu=phase==='menu',mt=reduce?0:performance.now()/1000,yaw=menu?-.42+Math.sin(mt*.05)*.1:view.yaw,pit=menu?.27:PITCH,d=menu?84:view.dist*REACH,c=menu?W(60,40,4):W(view.x,view.y),h=d*Math.cos(pit),vd=d/REACH;
 camDist=d;camYaw=yaw;U.uStretch.value=1/Math.cos(pit);
 camera.position.set(c.x+Math.sin(yaw)*h,c.y+d*Math.sin(pit),c.z+Math.cos(yaw)*h);camera.near=d*.3;camera.far=d+900;camera.updateProjectionMatrix();camera.lookAt(c);
 U.uRight.value.set(Math.cos(yaw),0,-Math.sin(yaw));U.uBack.value.set(Math.sin(yaw),0,Math.cos(yaw));U.uC.value.copy(c);
 scene.fog.near=d*1.16;scene.fog.far=d*1.16+430;
 /* กรอบเงาตามมุมมอง ขยับทีละพิกเซลเงาเพื่อไม่ให้ขอบเงาสั่น */
 const e=Math.min(200,Math.ceil((menu?200:vd)*.4*Math.max(1.15,camera.aspect)/20)*20+15),S=sun.shadow.camera,t=e*2/sun.shadow.mapSize.x;
 if(S.right!==e){S.left=S.bottom=-e;S.right=S.top=e;S.near=20;S.far=620;S.updateProjectionMatrix();}
 const r=U.uSunRight.value,u=new THREE.Vector3().crossVectors(sunDir,r).normalize(),q_=c.clone().addScaledVector(U.uBack.value,-e*.12),a=Math.round(q_.dot(r)/t)*t-q_.dot(r),b=Math.round(q_.dot(u)/t)*t-q_.dot(u);q_.addScaledVector(r,a).addScaledVector(u,b);
 sun.target.position.copy(q_);sun.position.copy(q_).addScaledVector(sunDir,320);
}
function resize(){
 const Q=QUALITY[SET.quality]||QUALITY.med,cap=Math.min(Q.px,Math.sqrt(5.2e6/(innerWidth*innerHeight))),r=Math.max(.5,SET.res==='auto'?Math.min(devicePixelRatio||1,cap):(devicePixelRatio||1)*SET.res/100);
 renderer.setPixelRatio(r);renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;
 if(sun.shadow.mapSize.x!==Q.shadow){sun.shadow.mapSize.set(Q.shadow,Q.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 beams.visible=Q.shafts;const s=renderer.getDrawingBufferSize(new THREE.Vector2());pipeline.setup({...Q,ao:SET.ao?Q.ao:0,dof:SET.dof?Q.dof:0,bloom:SET.bloom},s.x,s.y);applyScale();inset(true);
}
/* เลื่อนศูนย์กลางภาพไปอยู่กลางพื้นที่ที่แผงควบคุมไม่บัง */
function inset(now){
 let l=0,t=0,b=0,r=0;const q=id=>{const e=$(id),k=e.getBoundingClientRect();return e.hidden||!k.width?null:k;};
 if(phase==='prep'){const R=q('roster'),D=q('deploy'),wide=R&&R.width<innerWidth*.6;if(R&&wide)l=R.right;if(R&&!wide)b=innerHeight-(D?D.top:R.top);t=wide?50:110;}
 if(phase==='battle'){t=70;b=innerWidth<700?70:40;}
 if(phase==='menu'){if(innerWidth>innerHeight)l=innerWidth*.34;else b=innerHeight*.5;}
 view.tx=-(l-r)/2;view.ty=-(t-b)/2;if(now){view.ox=view.tx;view.oy=view.ty;}
}
const farLimit=()=>camera.aspect<1?480:420;
/* จอแนวตั้ง: จัดกล้องให้โซนวางกำลังทั้งสามอยู่ในช่องว่างระหว่างปุ่มกล้องกับแผงงบ */
function fitZones(){
 const cam=$('cam').getBoundingClientRect(),intel_=$('intelbox').getBoundingClientRect(),chips=30;/* แผงงบสูงขึ้นเมื่อมีหน่วยสำรอง */
 const L=8,R=innerWidth-8,T_=Math.max(cam.bottom,intel_.bottom)+6,B=$('deploy').getBoundingClientRect().top-chips-4,p=new THREE.Vector3();
 const box=()=>{camera.setViewOffset(innerWidth,innerHeight,view.ox,view.oy,innerWidth,innerHeight);placeCamera();camera.updateMatrixWorld();let l=1e9,r=-1e9,t=1e9,b=-1e9;
  for(const{r:z}of ZONES[me])for(const x of[z[0],z[1]])for(const y of[z[2],z[3]])for(const h of[0,5]){p.copy(W(x,y,h)).project(camera);const X=(p.x+1)/2*innerWidth,Y=(1-p.y)/2*innerHeight;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y);}
  return[l,r,t,b+6];};
 for(let i=0;i<8;i++){
  let[l,r,t,b]=box();view.dist=clamp(view.dist*Math.max((r-l)/(R-L),(b-t)/Math.max(60,B-T_)),150,farLimit());
  [l,r,t,b]=box();const k=view.dist/innerHeight*.612,s=me==='att'?1:-1;view.x+=s*((l+r)-(L+R))/2*k;view.y-=s*((t+b)-(T_+B))/2*k/Math.sin(PITCH);
 }
 view.x=clamp(view.x,0,120);view.y=clamp(view.y,0,180);
}
const zoom=f=>view.dist=Math.max(45,Math.min(farLimit(),view.dist*(1+(f-1)*SET.zoom/100)));
function pan(dx,dy){const k=view.dist/innerHeight*.72*SET.pan/100,c=Math.cos(view.yaw),s=Math.sin(view.yaw);dy*=1.25;
 view.x=Math.max(0,Math.min(120,view.x-(dx*c+dy*s)*k));view.y=Math.max(0,Math.min(180,view.y+(dy*c-dx*s)*k));follow=false;glide=null;}
let follow=false,glide=null;
const goTo=(x,y,d)=>glide={x,y,d:d||view.dist};
let yawGoal=0;const spin=a=>yawGoal+=a*SET.spin/100;
$('rl').onclick=()=>spin(-Math.PI/4);$('rr').onclick=()=>spin(Math.PI/4);$('zi').onclick=()=>zoom(.8);$('zo').onclick=()=>zoom(1.25);
const ptr=new Map();let moved=0,multi=false;
$('view').addEventListener('pointerdown',e=>{if(!playing())return;$('view').setPointerCapture(e.pointerId);if(!ptr.size){moved=0;multi=false;}ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size>1)multi=true;});
$('view').addEventListener('pointermove',e=>{
 const p=ptr.get(e.pointerId);if(!p||!playing())return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);
 if(ptr.size===2){const o=[...ptr].find(a=>a[0]!==e.pointerId)[1],a=Math.hypot(p[0]-o[0],p[1]-o[1]),b=Math.hypot(e.clientX-o[0],e.clientY-o[1]);if(b>5)zoom(a/b);}
 else if(moved>8)pan(dx,dy);
 ptr.set(e.pointerId,[e.clientX,e.clientY]);
});
$('view').addEventListener('pointerup',e=>{if(!ptr.delete(e.pointerId)||moved>8||multi||!playing())return;tap(e.clientX,e.clientY);});
$('view').addEventListener('pointercancel',e=>ptr.delete(e.pointerId));
$('view').addEventListener('wheel',e=>{e.preventDefault();if(playing())zoom(e.deltaY>0?1.1:.9);},{passive:false});
/* แตะทหาร = เลือก, แตะโซน = วาง, แตะที่อื่นตอนวางกำลัง = ปฏิเสธ */
function tap(px,py){
 const u=unitAt(px,py);
 if(phase==='battle'){select(u);return;}
 if(u){select(u);if(u.side===me)choose(-1);openInfo(u.t.id,u);return;}
 const z=zoneAt(px,py);
 if(sel<0){select(null);closeInfo();if(z>=0)toast('เลือกหน่วยจากรายชื่อก่อน');return;}
 if(z>=0)place(sel,z);else toast('วางตรงนี้ไม่ได้ เลือกในโซนสีฟ้า');
}
function unitAt(px,py){
 const S=G||preview;if(!S)return null;let best=null,bd=1e9;const p=new THREE.Vector3(),px1=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
 for(const u of S.units){if(u.dead)continue;p.copy(W(u.x,u.y,3));const size=px1*3.2/camera.position.distanceTo(p);p.project(camera);
  const d=Math.hypot((p.x+1)/2*innerWidth-px,(1-p.y)/2*innerHeight-py);if(d<Math.max(phase==='battle'?22:12,size)&&d<bd){bd=d;best=u;}}
 return best;
}
const ray=new THREE.Raycaster();
function zoneAt(px,py){ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},camera);const hit=ray.intersectObjects(zoneMesh[me])[0];return hit?zoneMesh[me].indexOf(hit.object):-1;}
const keys=new Set();
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Escape'){e.preventDefault();if(!$('info').hidden)closeInfo();else if(nav.length>1)back();else if(phase==='prep'||phase==='battle')nav.length?resume():openPause();return;}
 if(nav.length){/* เลื่อนเลือกเมนูด้วยลูกศร */
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const L=[...document.querySelectorAll('#'+nav[nav.length-1]+' .list .btn')];if(L.length){e.preventDefault();const i=L.indexOf(document.activeElement);L[(i+(e.key==='ArrowDown'?1:L.length-1)+(i<0&&e.key==='ArrowUp'?1:0))%L.length].focus();}}
  return;}
 if(!playing()||/^(INPUT|SELECT)$/.test(e.target.tagName))return;
 const k=e.code;
 if(/^Arrow/.test(k)&&e.target.closest&&e.target.closest('#cards'))return;
 keys.add(k);if(e.repeat)return;
 if(k==='KeyQ')spin(-Math.PI/4);if(k==='KeyE')spin(Math.PI/4);if(k==='KeyP')openPause();if(k==='KeyM')$('map').querySelector('button').click();
 if(phase==='battle'){if(k==='KeyN')cycle(1);if(k==='KeyB')cycle(-1);if(k==='KeyF')$('cfollow').click();if(k==='KeyG')$('cobj').click();if(k==='KeyV')$('cview').click();}
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();stopHold();});
function moveCamera(dt){
 if(playing()){
  const v=innerHeight*.9*dt,K=(...a)=>a.some(k=>keys.has(k))?1:0,dx=K('KeyA','ArrowLeft')-K('KeyD','ArrowRight'),dy=K('KeyW','ArrowUp')-K('KeyS','ArrowDown');if(dx||dy)pan(dx*v,dy*v);
  if(K('Equal','NumpadAdd'))zoom(1-1.2*dt);if(K('Minus','NumpadSubtract'))zoom(1+1.2*dt);
 }
 const q=reduce?1:1-Math.exp(-9*dt);
 view.yaw+=(yawGoal-view.yaw)*q;view.ox+=(view.tx-view.ox)*q;view.oy+=(view.ty-view.oy)*q;
 if(follow&&picked){if(picked.dead)follow=false;else goTo(picked.x,picked.y);}
 if(glide){view.x+=(glide.x-view.x)*q;view.y+=(glide.y-view.y)*q;view.dist+=(glide.d-view.dist)*q;if(!follow&&Math.hypot(glide.x-view.x,glide.y-view.y)<.2&&Math.abs(glide.d-view.dist)<.5)glide=null;}
 const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,view.ox,view.oy,w,h);placeCamera();
}

/* ================= เสียงสังเคราะห์ ================= */
let ac=null,sfxOut,musOut,lastShot=0,beat=0,nextBeat=0;
function audioOn(){if(ac)return ac.resume();try{ac=new AudioContext();sfxOut=ac.createGain();musOut=ac.createGain();sfxOut.connect(ac.destination);musOut.connect(ac.destination);volumes();}catch(e){ac=null;}}
addEventListener('pointerdown',audioOn);addEventListener('keydown',audioOn);
function volumes(){setIcon($('mute').firstChild,SET.muted?'mute':'sound');if(!ac)return;const m=SET.muted?0:SET.master/100;sfxOut.gain.value=m*SET.sfx/100*1.5;musOut.gain.value=m*SET.music/100;}
function tone(out,f,dur,type,vol,at=ac.currentTime){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+dur);o.connect(g).connect(out);o.start(at);o.stop(at+dur);}
function beep(f,dur,type='square',vol=.04){if(ac&&!SET.muted)tone(sfxOut,f,dur,type,vol);}
/* ดนตรีคลอ: เบสและกลองทหารแบบเรียบง่าย เร็วขึ้นตอนรบ */
function music(){
 if(!ac||ac.state!=='running'||SET.muted||!SET.music)return;
 if(nextBeat<ac.currentTime)nextBeat=ac.currentTime+.05;
 while(nextBeat<ac.currentTime+.3){const b=beat%16,root=[55,55,65.4,49][(beat/16|0)%4];
  if(b%4===0)tone(musOut,root,.7,'triangle',.22,nextBeat);if(b===6||b===14)tone(musOut,root*1.5,.4,'triangle',.12,nextBeat);
  if(b===0)tone(musOut,root*4,2.2,'sine',.05,nextBeat);if(phase==='battle'&&[2,4,5,10,12,13,14].includes(b))tone(musOut,170+b*3,.05,'sawtooth',.05,nextBeat);
  beat++;nextBeat+=phase==='battle'?.17:.27;}
}
$('mute').onclick=()=>{SET.muted=!SET.muted;save();};

/* ================= สถานะเกมและหน้าจอ ================= */
let phase='menu',type='cap',sidePick='rand',me='att',foe='def',army,enemy,G=null,sel=0,toReserve=false,intel=0,prep=60,wager=false,lastSec=99,battleType='cap',filter='all';
const empty=()=>({zones:[[],[],[]],reserve:[]});army=empty();enemy=empty();
const nav=['menu'];
const playing=()=>!nav.length&&(phase==='prep'||phase==='battle');
function setPhase(p){phase=p;document.body.dataset.phase=p;document.querySelectorAll('[data-in]').forEach(e=>e.hidden=!e.dataset.in.split(' ').includes(p));$('unit').hidden=$('reserve').hidden=true;document.body.classList.remove('has-reserve');closeInfo();$('toast').hidden=true;}
function showNav(){
 const top_=nav[nav.length-1];document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==top_);
 $('hud').style.visibility=nav.length&&top_!=='pause'?'hidden':'';stopHold();ptr.clear();keys.clear();
 if(top_){const f=document.querySelector(`#${top_} .list .btn, #${top_} .btn.gold`);if(f)f.focus({preventScroll:true});}
}
const open_=id=>{closeInfo();nav.push(id);showNav();beep(420,.04);};
const back=()=>{closeInfo();nav.pop();showNav();};
const resume=()=>{nav.length=0;showNav();};
/* คู่ต่อสู้เป็นบอตในเครื่องเดียวกัน การพักจึงหยุดการจำลองได้ */
function openPause(){open_('pause');}
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=back);
/* ปุ่มที่ย้อนไม่ได้ต้องกดซ้ำเพื่อยืนยัน */
function guard(b,fn){const s=b.querySelector('span'),t=s.textContent;let k=0;const off=()=>{clearTimeout(k);k=0;s.textContent=t;b.classList.remove('armed');};b.onclick=()=>{if(k){off();fn();}else{s.textContent='กดอีกครั้งเพื่อยืนยัน';b.classList.add('armed');k=setTimeout(off,2500);}};b.addEventListener('blur',()=>k&&off());}
let toastT=0;
function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,2000);beep(150,.12,'square',.05);}

function mainMenu(){aimSun(-.42);G=null;picked=null;follow=false;setPhase('menu');menuTroops();nav.length=0;nav.push('menu');showNav();inset(true);}
function menuTroops(){me='att';foe='def';preview=newBattle(type==='rand'?'cap':type,{zones:[[4,1,0,3,10,4,8,0,2,4],[],[]],reserve:[]},empty(),false);
 [[52,37],[57,42],[62,39],[66,35],[70,43],[61,46],[75,38],[54,48],[68,50],[78,46]].forEach((p,i)=>{const u=preview.units[i];u.x=p[0];u.y=p[1];u.dir=[.3,-.4,2.6,.1,-.2,.5,-2.7,0,.2,-.5][i];});}
$('mplay').onclick=()=>open_('mission');$('mhistory').onclick=()=>{drawHistory();open_('history');};$('mfaction').onclick=()=>{drawFaction();open_('faction');};
$('msettings').onclick=()=>{setTab='gfx';drawSettings();open_('settings');};$('mexit').onclick=()=>{open_('bye');window.close();};
$('pausebtn').onclick=openPause;$('presume').onclick=resume;$('psettings').onclick=()=>{setTab='gfx';drawSettings();open_('settings');};$('pcontrols').onclick=()=>{setTab='ctl';drawSettings();open_('settings');};
guard($('prestart'),()=>beginPrep(battleType,me));guard($('pmenu'),mainMenu);

/* ---------- เลือกภารกิจ ---------- */
const HELP={cap:'ฝ่ายบุกต้องยืนคุมจุด A แล้วต่อด้วยจุด B โดยไม่มีฝ่ายป้องกันอยู่ในวง',base:'เหมือนยึดจุด แต่วงกว้างเป็นสองเท่า',destroy:'ฝ่ายบุกต้องยิงเป้าหมายที่จุด A และ B ให้พัง',escort:'ฝ่ายบุกต้องอยู่ใกล้รถโดยไม่มีฝ่ายป้องกันขวาง รถจึงจะเดินหน้า',rand:'สุ่มหนึ่งในสี่ภารกิจ'};
function choices(box_,list,get,set){box_.replaceChildren(...list.map(([k,n,ic])=>{const b=el('button',get()===k?'on':'',icon(ic,'big'),n);b.onclick=()=>{set(k);choices(box_,list,get,set);$('mhelp').textContent=HELP[type];beep(520,.04);};return b;}));}
choices($('types'),[...Object.entries(TYPES).map(([k,n])=>[k,n,{cap:'flag',base:'base',destroy:'attack',escort:'truck'}[k]]),['rand','สุ่ม','dice']],()=>type,v=>type=v);
choices($('sides'),[['att','ฝ่ายบุก','swords'],['def','ฝ่ายป้องกัน','shield'],['rand','สุ่ม','dice']],()=>sidePick,v=>sidePick=v);
$('mhelp').textContent=HELP[type];
$('start').onclick=()=>beginPrep(type==='rand'?Object.keys(TYPES)[Math.random()*4|0]:type,sidePick==='rand'?(Math.random()<.5?'att':'def'):sidePick);

/* ---------- เตรียมการรบ ---------- */
const SIDE={att:'ฝ่ายบุก',def:'ฝ่ายป้องกัน'};
const ICOST=[0,50,150,300];
const placed=()=>army.zones.flat().length;
const cost=list=>list.reduce((s,i)=>s+UNITS[i].cost,0);
const spent=()=>cost(army.zones.flat())+cost(army.reserve)+ICOST[intel];
/* จำนวนที่ยังซื้อเพิ่มได้ ตามงบ ความจุโซน หรือเพดานสำรอง */
const available=id=>{const m=BUDGET-spent(),n=Math.floor((toReserve?Math.min(m,RES_MAX-cost(army.reserve)):m)/UNITS[id].cost);return Math.max(0,toReserve?n:Math.min(n,3*ZONE_CAP-placed()));};
function beginPrep(t,side){
 me=side;foe=me==='att'?'def':'att';battleType=t;army=empty();enemy=botArmy();intel=0;prep=60;wager=false;toReserve=false;G=null;picked=null;follow=false;glide=null;lastSec=99;filter='all';
 nav.length=0;setPhase('prep');showNav();choose(0);
 const wide=camera.aspect>1;yawGoal=view.yaw=(me==='att'?0:Math.PI)+(wide?Math.PI/6:0);aimSun(me==='att'?0:Math.PI);view.x=60;view.y=me==='att'?38:108;view.dist=wide?Math.max(innerHeight<520?180:150,Math.min(210,250/camera.aspect)):Math.min(390,185/camera.aspect);
 $('mside').textContent=$('mside').title=SIDE[me];$('fside').textContent=SIDE[foe];$('obj').textContent=TYPES[battleType];
 refresh();inset(true);if(!wide)fitZones();
}
function place(id,z){
 const u=UNITS[id];if(spent()+u.cost>BUDGET)return toast('งบไม่พอ');
 if(toReserve){if(cost(army.reserve)+u.cost>RES_MAX)return toast(`สำรองได้ไม่เกิน ${RES_MAX}`);army.reserve.push(id);}
 else{if(army.zones[z].length>=ZONE_CAP)return toast(`โซนเต็ม (${ZONE_CAP} คน)`);army.zones[z].push(id);}
 beep(520,.05);refresh();
}
function autoPlace(id){
 const u=UNITS[id],order=u.role==='snp'?[2,0,1]:[0,1,2];
 const z=order.slice().sort((a,b)=>u.role==='snp'?0:army.zones[a].length-army.zones[b].length).find(i=>army.zones[i].length<ZONE_CAP);
 if(z!==undefined||toReserve)place(id,z||0);else toast('ทุกโซนเต็มแล้ว');
}
function choose(i){sel=i;[...$('cards').children].forEach((e,k)=>{e.classList.toggle('sel',k===i);e.setAttribute('aria-pressed',k===i);});}
/* การ์ดทหาร: แตะเลือก แตะสองครั้งวางอัตโนมัติ หรือลากไปที่โซน */
UNITS.forEach((u,i)=>{
 const inf=el('span','inf',icon('info'));inf.setAttribute('role','button');inf.setAttribute('aria-label','ข้อมูล '+u.name);inf.onpointerdown=e=>e.stopPropagation();inf.onclick=()=>{select(null);openInfo(i,null);};
 const d=el('div','card',portrait(i),el('div','nm',u.name,el('small','',icon(roleIcon(u)),`T${u.tier} · ${u.cost}`)),el('div','qty'),inf);
 d.tabIndex=0;d.setAttribute('role','button');let down=null,last=0,ghost=null;const drop_=()=>{down=null;if(ghost){ghost.remove();ghost=null;}};
 d.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];choose(i);d.setPointerCapture(e.pointerId);});
 d.addEventListener('pointermove',e=>{if(!down)return;if(!ghost&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>20){ghost=portrait(i,true);ghost.id='ghost';document.body.append(ghost);}if(ghost)ghost.style.transform=`translate(${e.clientX}px,${e.clientY}px)`;});
 d.addEventListener('pointerup',e=>{if(!down)return;const far=!!ghost;drop_();
  if(far){if(document.elementFromPoint(e.clientX,e.clientY)===$('view')){const z=zoneAt(e.clientX,e.clientY);if(z>=0||toReserve)place(i,Math.max(0,z));else toast('วางตรงนี้ไม่ได้ เลือกในโซนสีฟ้า');}return;}
  if(!$('info').hidden)openInfo(i,null);
  const now=performance.now();if(now-last<350){autoPlace(i);last=0;}else last=now;});
 d.addEventListener('pointercancel',drop_);
 d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i);autoPlace(i);}});
 $('cards').append(d);
});
function toggles(box_,list,get,set){box_.replaceChildren(...list.map(([k,n,ic,cls])=>{const b=el('button',(get()===k?'on ':'')+(cls||''),icon(ic),n&&el('span','',n));b.setAttribute('aria-label',n||ROLE[k]||k);b.title=n||ROLE[k];b.onclick=()=>{set(k);refresh();};return b;}));}
function intelText(){const all=enemy.zones.flat();return intel===0?'ยังไม่ทราบกำลังศัตรู':intel===1?`ศัตรูประมาณ ${Math.round(all.length/5)*5} คน`:intel===2?'ศัตรูมี '+[...new Set(all.map(i=>ROLE[UNITS[i].role]))].join(', '):`ศัตรู ${all.length} คน: `+[1,2,3,4,5].map(t=>`T${t}×${all.filter(i=>UNITS[i].tier===t).length}`).join(' ');}
function groupChips(list,fn){const m=new Map();for(const id of list)m.set(id,(m.get(id)||0)+1);return[...m].map(([id,n])=>{const c=el(fn?'button':'span','chip',portrait(id),`×${n}`);c.title=UNITS[id].name;if(fn){c.setAttribute('aria-label',`นำ ${UNITS[id].name} ออกจากสำรอง`);c.onclick=()=>fn(id);}return c;});}
function refresh(){
 if(phase!=='prep')return;
 const left=BUDGET-spent(),res=cost(army.reserve);
 toggles($('dest'),[['f','ลงสนาม','deploy'],['r','สำรอง','reserve','res']],()=>toReserve?'r':'f',v=>toReserve=v==='r');
 toggles($('filters'),[['all','','all'],['inf','','inf'],['snp','','snp'],['hvy','','hvy'],['med','','med']],()=>filter,v=>filter=v);$('filters').firstChild.title='ทั้งหมด';$('filters').firstChild.setAttribute('aria-label','ทั้งหมด');
 [...$('cards').children].forEach((c,i)=>{const n=available(i);c.hidden=filter!=='all'&&UNITS[i].role!==filter;c.classList.toggle('none',!n);c.querySelector('.qty').textContent='×'+n;});
 $('money').textContent=`${spent().toLocaleString()} / ${BUDGET.toLocaleString()}`;$('moneybar').style.width=spent()/BUDGET*100+'%';
 $('fielded').textContent=`ในสนาม ${placed()} / ${3*ZONE_CAP} คน`;$('resmoney').textContent=`สำรอง ${res} / ${RES_MAX}`;
 $('rchips').replaceChildren(...(army.reserve.length?groupChips(army.reserve,id=>{army.reserve.splice(army.reserve.indexOf(id),1);refresh();}):[el('span','hint','ยังไม่มีหน่วยสำรอง')]));
 $('warn').textContent=!placed()?'แตะโซนสีฟ้าเพื่อวางหน่วยที่เลือก หรือแตะการ์ดสองครั้ง':army.reserve.length?'แตะทหารในสนามเพื่อดูข้อมูลหรือถอนออก':'ยังไม่ได้กันหน่วยสำรองไว้ปล่อยกลางศึก';
 $('go').disabled=!placed();$('clear').disabled=!placed()&&!army.reserve.length;
 $('ilv').textContent=intel?'Lv'+intel:'';$('intel').textContent=intelText();const nx=ICOST[intel+1]-ICOST[intel];
 $('buyintel').hidden=intel>=3;$('buyintel').textContent=`ซื้อข่าว Lv${intel+1} (${nx})`;$('buyintel').disabled=left<nx;
 $('wagerbox').hidden=me!=='att';$('wager').checked=wager;
 zoneLabel.forEach((l,i)=>drawLabel(l,`${ZONES[me][i].n} ${army.zones[i].length}/${ZONE_CAP}`,'#8fdcf7'));
 syncPreview();
}
$('buyintel').onclick=()=>{if(spent()+ICOST[intel+1]-ICOST[intel]>BUDGET)return toast('งบไม่พอ');intel++;refresh();};
$('wager').onchange=e=>{wager=e.target.checked;};
$('auto').onclick=()=>{army=botArmy();while(spent()>BUDGET){const z=army.zones.slice().sort((a,b)=>b.length-a.length)[0];z.pop();}select(null);closeInfo();refresh();beep(520,.08);};
$('clear').onclick=()=>{army=empty();select(null);closeInfo();refresh();beep(260,.08);};
$('go').onclick=()=>placed()?startBattle():toast('ต้องวางทหารก่อน');
let preview=null,picked=null;
function syncPreview(){
 preview=newBattle(battleType,me==='att'?army:empty(),me==='def'?army:empty(),false);
 let i=0;army.zones.forEach((z,zi)=>z.forEach((_,k)=>preview.units[i++].slot=[zi,k]));
 if(picked&&picked.slot){const[z,k]=picked.slot;picked=preview.units.find(u=>u.slot&&u.slot[0]===z&&u.slot[1]===k)||null;}else picked=null;
 if(intel>=2){const e=newBattle(battleType,foe==='att'?enemy:empty(),foe==='def'?enemy:empty(),false);preview.units.push(...e.units);}
}

/* ---------- ระหว่างรบ ---------- */
function startBattle(){
 G=newBattle(battleType,me==='att'?army:enemy,me==='def'?army:enemy,me==='att'?wager:Math.random()<.3);
 setPhase('battle');preview=null;picked=null;acc=0;goTo(60,85,camera.aspect>1?Math.max(190,Math.min(260,330/camera.aspect)):Math.min(320,150/camera.aspect));inset();
 const list=G.reserve[me],has=list.length>0;$('reserve').hidden=!has;document.body.classList.toggle('has-reserve',has);
 if(has){$('rcount').textContent=list.length+' คน';$('rval').textContent=`มูลค่า ${cost(list)} / ${RES_MAX} · ปล่อยได้ครั้งเดียว`;
  $('rroles').replaceChildren(...Object.keys(ROLE).map(r=>[r,list.filter(i=>UNITS[i].role===r).length]).filter(a=>a[1]).map(([r,n])=>{const c=el('span','chip',icon(r),el('span','rn',ROLE[r]),`×${n}`);c.title=ROLE[r];return c;}));}
 beep(220,.4,'sawtooth',.08);
}
let hold=null;
function stopHold(){hold=null;$('release').querySelector('.fill').style.width='0';}
$('release').addEventListener('pointerdown',e=>{e.preventDefault();hold=performance.now();});
for(const n of['pointerup','pointerleave','pointercancel'])$('release').addEventListener(n,stopHold);
$('release').addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&hold===null)hold=performance.now();});
$('release').addEventListener('keyup',stopHold);
const alive=s=>G.units.filter(u=>!u.dead&&u.side===s);
function select(u){picked=u||null;if(!u){follow=false;$('unit').hidden=true;return;}beep(640,.04);if(phase==='battle'){if(SET.autofollow&&u.side===me)follow=true;if(!$('info').hidden)openInfo(u.t.id,u);}}
function cycle(k){const L=alive(me);if(!L.length)return;const i=L.indexOf(picked),u=L[(i<0?(k>0?0:L.length-1):(i+k+L.length)%L.length)];select(u);if(!follow)goTo(u.x,u.y,Math.min(view.dist,130));}
$('cprev').onclick=()=>cycle(-1);$('cnext').onclick=()=>cycle(1);
$('cfollow').onclick=()=>{if(!picked)cycle(1);if(!picked)return;follow=!follow;if(follow)goTo(picked.x,picked.y,view.dist=Math.min(view.dist,130));};
$('cobj').onclick=()=>{follow=false;const p=point(G);goTo(p.x,p.y,130);};
$('cview').onclick=()=>{follow=false;goTo(60,85,camera.aspect>1?Math.max(190,Math.min(260,330/camera.aspect)):Math.min(320,150/camera.aspect));};
/* สถานะอ่านจากค่าจริงในการจำลอง */
function status(u){
 if(!G)return phase==='prep'?'รอเริ่มรบ':'ประจำการ';
 if(u.dead)return u.claim?'กำลังถูกชุบชีวิต':u.revived||u.dead>DOWN?'เสียชีวิต':'ล้ม รอแพทย์';
 if(u.body)return'ช่วยคนล้ม';if(u.flee>0)return'กำลังถอย';if(u.pin)return'หมอบ ถูกยิงกด';if(u.pat)return'รักษาเพื่อน';if(u.reloading>0)return'เปลี่ยนกระสุน';if(u.tgt)return u.ready>0?'กำลังเล็ง':'ยิงปะทะ';
 const n=nodes.get(u);return n&&n.walkT>0?'เคลื่อนที่':'ประจำตำแหน่ง';
}
const ub={};
{const cv=el('canvas','px'),nm=el('strong'),hpn=el('span','num'),bar=el('i'),st=el('span','dim'),more=el('button','btn sq sm',icon('info')),x=el('button','x',icon('x')),m=el('div','meter',bar);more.setAttribute('aria-label','รายละเอียดหน่วย');x.setAttribute('aria-label','ยกเลิกการเลือก');
 more.onclick=()=>picked&&openInfo(picked.t.id,picked);x.onclick=()=>select(null);$('unit').append(cv,el('div','',nm,m,el('div','row',hpn,st)),el('div','ctl',x,more));Object.assign(ub,{cv,nm,hpn,bar,st});}
function unitHud(){
 const u=picked;$('unit').hidden=!u||phase!=='battle';if(!u||phase!=='battle')return;
 if(ub.u!==u){ub.u=u;paint(ub.cv,sprite(u.t.id,1,0),12,2,24,24);ub.nm.textContent=u.t.name;$('unit').className='panel'+(u.side===foe?' foe':'');}
 const h=Math.max(0,Math.ceil(u.dead?0:u.hp));ub.hpn.textContent=`${h}/${Math.round(u.max)}`;ub.bar.style.width=h/u.max*100+'%';ub.st.textContent=status(u)+(follow?' · ติดตาม':'');
}

/* ---------- ข้อมูลหน่วยแบบละเอียด ---------- */
let anim='idle',live=null;
const PCT=v=>Math.round(v*100)+'%';
function openInfo(id,u){
 const t=UNITS[id],hp=el('b'),st=el('b'),am=el('b');live={t,u,hp,st,am,cv:[]};
 const row=(ic,n,v,c)=>el('div',c||'',icon(ic),n,v instanceof Node?v:el('b','',String(v)));
 const big=el('canvas','px'),shield=u&&u.side===foe;big.width=big.height=SP;live.big=big;
 const names={idle:'ยืน',walk:'เดิน',run:'วิ่ง',attack:'ยิง'},an=el('div','anims',...Object.keys(names).map(k=>{const c=el('canvas','px');c.width=c.height=SP;live.cv.push([k,c]);const b=el('button',anim===k?'on':'',c,names[k]);b.onclick=()=>{anim=k;[...an.children].forEach(e=>e.classList.toggle('on',e===b));};return b;}));
 const x=el('button','x',icon('x'));x.setAttribute('aria-label','ปิด');x.onclick=closeInfo;
 const v=u||t,rows=el('div','stats',row('heart','พลังชีวิต',hp,'hp'),row('attack','ดาเมจต่อนัด',+(u?u.dmg:t.dmg).toFixed(1)),row('rate','นัด/วินาที',t.rps),row('range','ระยะยิง',t.rng),row('speed','ความเร็ว',+v.spd.toFixed(2)),row('shield','ลดดาเมจ',PCT(v.def)),row('ammo','กระสุน',am),t.heal?row('med','รักษา/วินาที',t.heal):null,u?row('info','สถานะ',st):row('coin','ราคา',t.cost));
 const foot=el('div','foot');
 if(phase==='prep'&&u&&u.slot){const b=el('button','btn sm',icon('trash'),'ถอนออกจากสนาม');b.onclick=()=>{const[z,k]=u.slot;army.zones[z].splice(k,1);select(null);closeInfo();refresh();beep(260,.06);};foot.append(b);}
 else if(phase==='prep'&&!u){const b=el('button','btn gold sm',icon('deploy'),toReserve?'ใส่สำรอง':'วางอัตโนมัติ');b.onclick=()=>{choose(id);autoPlace(id);};foot.append(b);}
 $('info').className='panel scroll'+(shield?' foe':'');
 $('info').replaceChildren(el('div','phead',icon(roleIcon(t)),el('span','','ข้อมูลหน่วย'),x),el('div','cols',el('div','stand',big),el('div','',el('h3','',t.name),el('div','dim',`${t.fac} · ${ROLE[t.role]} · T${t.tier}`),rows)),an,foot);
 $('info').hidden=false;drawInfo();
}
function closeInfo(){$('info').hidden=true;live=null;}
const FRAME={idle:()=>FR.idle[0]+(performance.now()/650|0)%2,walk:()=>FR.walk[0]+(performance.now()/130|0)%6,run:()=>FR.run[0]+(performance.now()/90|0)%6,attack:()=>performance.now()/110%5<1?FR.shoot[0]:FR.aim[0]};
function drawInfo(){
 if(!live)return;const{t,u}=live;
 const go=(c,k,d)=>{const f=reduce?FR[k==='attack'?'shoot':k][0]:FRAME[k]();const g=c.getContext('2d');g.clearRect(0,0,SP,SP);g.drawImage(sprite(t.id,d,f),0,0);};
 go(live.big,anim,1);for(const[k,c]of live.cv)go(c,k,k==='idle'?0:2);
 const hp=u?`${Math.max(0,Math.ceil(u.dead?0:u.hp))}/${Math.round(u.max)}`:t.hp,am=u&&G?`${u.reloading>0?0:u.ammo}/${t.mag}`:t.mag;
 if(live.hp.textContent!=hp)live.hp.textContent=hp;if(live.am.textContent!=am)live.am.textContent=am;if(u)live.st.textContent=status(u);
}

/* ---------- จบการรบ ---------- */
function finish(noTroops){
 const g=G,win=!noTroops&&g.winner===me;
 const pts=noTroops?-20:me==='att'&&wager?(win?(g.overtime?30:20):(g.overtime||g.why==='หมดเวลา'?-40:-20)):(win?20:-20);
 const why=noTroops?'หมดเวลาโดยไม่ได้วางทหาร':g.why,idx=noTroops?0:Math.min(g.idx,2),lost=noTroops?0:g.lost[me],kills=noTroops?0:g.lost[foe],left=noTroops?0:alive(me).length,time=noTroops?0:Math.round(g.clock||0);
 setPhase('end');follow=false;picked=null;
 $('report').classList.toggle('lose',!win);putEmblem($('rem'),win?'ally':'foe');$('big').textContent=win?'VICTORY':'DEFEAT';$('sub').textContent=win?'ชัยชนะ ภารกิจสำเร็จ':'พ่ายแพ้ ภารกิจล้มเหลว';$('why').textContent=why;
 const goals=me==='att'?[...(win&&idx<1?[]:[['ผ่านจุด A',idx>=1]]),win&&idx<2?['กำจัดฝ่ายป้องกันในสนามหมด',true]:['ผ่านจุด B',idx>=2],['ยังมีกำลังพลในสนาม',left>0]]:[['รักษาจุด A ไว้ได้',!noTroops&&idx<1],['รักษาจุด B ไว้ได้',!noTroops&&idx<2],['ยังมีกำลังพลในสนาม',left>0]];
 $('goals').replaceChildren(...goals.map(([n,k])=>el('div','',icon(k?'check':'x',k?'good':'bad'),n)));
 const mmss=`${time/60|0}:${String(time%60).padStart(2,'0')}`;
 $('cells').replaceChildren(...[[left,'ทหารที่เหลือ'],[lost,'ทหารที่เสีย'],[kills,'ศัตรูที่กำจัด'],[mmss,'เวลาที่ใช้']].map(([v,n])=>el('div','',el('b','',String(v)),n)));
 $('gain').replaceChildren(el('span','',icon('star'),`Rank ${pts>0?'+':''}${pts}`),noTroops?'':el('span','',icon('coin'),`+${win?500:200}`));
 setIcon($('again').firstChild,win?'play':'rr');$('again').lastElementChild.textContent=win?'เล่นต่อ':'ลองอีกครั้ง';$('again').onclick=win?()=>{mainMenu();open_('mission');}:()=>beginPrep(battleType,me);
 $('motes').replaceChildren(...Array.from({length:26},()=>{const i=el('i');i.style.cssText=`left:${rr(0,100)}%;animation-duration:${rr(5,12)}s;animation-delay:${-rr(0,12)}s`;return i;}));
 hist.unshift({at:Date.now(),type:battleType,side:me,win,why,idx,lost,kills,time});hist.length=Math.min(hist.length,30);store('history',hist);
 nav.length=0;nav.push('report');showNav();
 (win?[392,494,587,784]:[294,277,247,196]).forEach((f,i)=>setTimeout(()=>beep(f,.35,'triangle',.1),i*150));
}
$('tomenu').onclick=mainMenu;

/* ---------- ประวัติและสังกัด ---------- */
function drawHistory(){
 $('hclear').disabled=!hist.length;if(!hist.length){$('hbody').replaceChildren(el('p','dim','ยังไม่มีประวัติ เล่นจบหนึ่งรอบแล้วผลจะแสดงที่นี่'));return;}
 const w=hist.filter(h=>h.win).length,tb=el('table'),hd=tb.insertRow();
 for(const[n,c]of[['ผล'],['ภารกิจ'],['ฝ่าย'],['เสีย / กำจัด'],['เวลา','wide'],['เหตุผล','wide'],['เมื่อ']])hd.append(el('th',c||'',n));
 for(const h of hist){const r=tb.insertRow(),c=(v,k)=>{const d=r.insertCell();d.className=k||'';d.textContent=v;};c(h.win?'ชนะ':'แพ้',h.win?'good':'bad');c(TYPES[h.type]||'-');c(h.side==='att'?'บุก':'ป้องกัน');c(`${h.lost} / ${h.kills}`,'num');c(`${h.time/60|0}:${String(h.time%60).padStart(2,'0')}`,'num wide');c(h.why,'dim wide');c(new Date(h.at).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),'dim');}
 $('hbody').replaceChildren(el('p','dim',`ล่าสุด ${hist.length} รอบ ชนะ ${w} แพ้ ${hist.length-w}`),tb);
}
guard($('hclear'),()=>{hist=[];store('history',hist);drawHistory();});
const BONUS={'พื้นฐาน':'กำลังพลทั่วไป ราคาถูก ไม่มีโบนัสสังกัด',Army:'เพิ่มพลังชีวิต','Special Forces':'เพิ่มความเร็ว',Mechanized:'เพิ่มดาเมจ','Defense Corps':'เพิ่มการลดดาเมจ'};
let fsel='พื้นฐาน';
function drawFaction(){
 $('ftabs').replaceChildren(...Object.keys(BONUS).map(f=>{const b=el('button','btn'+(f===fsel?' on':''),f);b.onclick=()=>{fsel=f;closeInfo();drawFaction();};return b;}));
 $('fbody').replaceChildren(el('p','',BONUS[fsel]+(fsel==='พื้นฐาน'?'':' สูงสุด 10% ตามสัดส่วนทหารสังกัดนี้ในกองทัพ')),el('div','fgrid',...UNITS.filter(u=>u.fac===fsel).map(u=>{const b=el('button','',portrait(u.id,true),el('div','',el('strong','',u.name),el('div','dim',`${ROLE[u.role]} · T${u.tier} · ราคา ${u.cost}`),el('div','dim',`HP ${u.hp} · ดาเมจ ${u.dmg} · ระยะ ${u.rng}`)));b.onclick=()=>openInfo(u.id,null);return b;})));
}

/* ---------- ตั้งค่า ---------- */
let setTab='gfx';
function applyScale(){const lim=Math.min(innerWidth/360,innerHeight/360)*100;document.documentElement.style.fontSize=16*Math.min(SET.scale,Math.max(80,lim))/100+'px';}
function applySettings(){sun.castShadow=SET.shadows;volumes();resize();mapShown();}
function mapShown(){$('map').classList.toggle('off',!SET.map);}
function save(full){store('settings',SET);if(full)applySettings();else{volumes();mapShown();}}
const seg=(k,list,fn)=>el('div','opts',...list.map(([v,n])=>{const b=el('button','btn sm'+(SET[k]===v?' on':''),n);b.onclick=()=>{SET[k]=v;if(fn)fn(v);save(true);drawSettings();};return b;}));
const slide=(k,min,max,unit='%')=>{const i=el('input'),o=el('span','num',SET[k]+unit);i.type='range';i.min=min;i.max=max;i.step=5;i.value=SET[k];i.setAttribute('aria-label',k);i.oninput=()=>{SET[k]=+i.value;o.textContent=i.value+unit;if(k!=='scale')save();};i.onchange=()=>{save(k==='scale');if(k==='sfx'||k==='master')beep(520,.08);};return[i,o];};
const check=(k,n,fn)=>{const i=el('input');i.type='checkbox';i.checked=SET[k];i.onchange=()=>{SET[k]=i.checked;save(true);if(fn)fn();};return el('label','tog',i,n);};
const opt=(n,...c)=>el('div','opt',el('span','',n),...c.flat());
function drawSettings(){
 $('stabs').replaceChildren(...[['gfx','กราฟิก','eye'],['snd','เสียง','sound'],['ctl','ควบคุม','camera'],['play','การเล่น','swords']].map(([k,n,ic])=>{const b=el('button','btn'+(k===setTab?' on':''),icon(ic),n);b.onclick=()=>{setTab=k;drawSettings();};return b;}));
 const key=(t,...k)=>opt(t,el('span','row',...k.map(x=>el('kbd','',x))));
 $('sbody').replaceChildren(...{
  gfx:()=>[opt('คุณภาพ',seg('quality',[['low','ต่ำ'],['med','กลาง'],['high','สูง']],v=>{autoQ=false;Object.assign(SET,PRESET[v]);})),opt('ความละเอียด',seg('res',[['auto','อัตโนมัติ'],['100','100%'],['75','75%'],['50','50%']])),
   check('shadows','เงา'),check('bloom','แสงฟุ้ง (Bloom)'),check('ao','เงาตามซอก (Ambient Occlusion)'),check('dof','ระยะชัดตื้น (Depth of Field)')],
  snd:()=>[opt('เสียงรวม',slide('master',0,100)),opt('ดนตรี',slide('music',0,100)),opt('เสียงประกอบ',slide('sfx',0,100)),check('muted','ปิดเสียงทั้งหมด')],
  ctl:()=>[opt('ความเร็วเลื่อนกล้อง',slide('pan',40,200)),opt('องศาหมุนต่อครั้ง',slide('spin',50,200)),opt('ความเร็วซูม',slide('zoom',40,200)),check('autofollow','เลือกหน่วยแล้วให้กล้องตาม'),
   key('เลื่อนกล้อง','W','A','S','D'),key('หมุนกล้อง','Q','E'),key('ซูม','+','-'),key('หน่วยก่อนหน้า / ถัดไป','B','N'),key('ติดตามหน่วย','F'),key('เป้าหมาย / ทั้งสนาม','G','V'),key('แผนที่ / พักเกม','M','Esc'),el('p','hint','เมาส์และจอสัมผัส: ลากเพื่อเลื่อน ล้อเมาส์หรือสองนิ้วเพื่อซูม แตะทหารเพื่อเลือก')],
  play:()=>[opt('ขนาดหน้าจอควบคุม',slide('scale',80,120)),opt('แถบเลือด',seg('hpbar',[['hurt','เมื่อบาดเจ็บ'],['all','ตลอด'],['off','ซ่อน']])),check('rings','แสดงวงบอกฝ่ายใต้ทหาร'),check('map','แสดงแผนที่ย่อ'),check('mapfoe','แสดงศัตรูบนแผนที่ย่อ')]
 }[setTab]());
}

/* ---------- แผนที่ย่อ: ฝั่งเราอยู่ซ้ายเสมอ ---------- */
const mini=$('mini'),mg=mini.getContext('2d'),MW=360,MH=240;
const toMap=(x,y)=>me==='att'?[y/180*MW,x/120*MH]:[(180-y)/180*MW,(120-x)/120*MH];
const mrect=(r,col)=>{const[a,b]=toMap(r[0],r[2]),[c,d]=toMap(r[1],r[3]);mg.fillStyle=col;mg.fillRect(Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b));};
function drawMap(){
 if(!SET.map||!playing())return;
 mg.fillStyle='#3b3327';mg.fillRect(0,0,MW,MH);mrect([36,84,0,180],'#4a4133');mrect(HIGH,'#5d4f38');mrect(HIGH_A,'#5d4f38');
 mg.strokeStyle='#ffffff10';mg.lineWidth=1;for(let i=1;i<9;i++){mg.beginPath();mg.moveTo(i*40,0);mg.lineTo(i*40,MH);mg.stroke();}for(let i=1;i<6;i++){mg.beginPath();mg.moveTo(0,i*40);mg.lineTo(MW,i*40);mg.stroke();}
 for(const r of WALLS)mrect(r,'#c3b492');for(const r of COVER)mrect(r,'#96794e');
 if(phase==='prep'){ZONES[me].forEach(z=>mrect(z.r,'#39bdeb44'));ZONES[foe].forEach(z=>mrect(z.r,'#d84c4c44'));}
 const S=G||preview;if(!S)return;const kind=battleType,idx=G?G.idx:0;
 POINTS.forEach((p,i)=>{const[a,b]=toMap(p.x,p.y);mg.strokeStyle=mg.fillStyle=i===idx?'#ffc64d':'#ffc64d77';mg.lineWidth=3;mg.beginPath();mg.arc(a,b,(kind==='base'?20:10)*2,0,7);mg.stroke();mg.font='700 24px "Saira Extra Condensed"';mg.textAlign='center';mg.fillText(p.n,a,b+8);});
 if(kind==='escort'){const[a,b]=toMap(60,G?G.car.y:20);mg.fillStyle='#ffc64d';mg.fillRect(a-7,b-5,14,10);}
 for(const u of S.units){if(u.dead||(u.side===foe&&!SET.mapfoe))continue;const[a,b]=toMap(u.x,u.y),k=u===picked?7:4;mg.fillStyle='#08090b';mg.fillRect(a-k-1,b-k-1,k*2+2,k*2+2);mg.fillStyle=u===picked?'#fff':u.side===me?'#39bdeb':'#ff5a52';mg.fillRect(a-k,b-k,k*2,k*2);}
 /* กรอบภาพที่กล้องเห็น */
 mg.strokeStyle='#f3ecddb0';mg.lineWidth=2;mg.beginPath();[[-1,-1],[1,-1],[1,.75],[-1,.75]].forEach(([x,y],i)=>{ray.setFromCamera({x,y},camera);const o=ray.ray.origin,d=ray.ray.direction,t=d.y<-.02?-o.y/d.y:900,[a,b]=toMap(o.x+d.x*t+60,90-(o.z+d.z*t));i?mg.lineTo(a,b):mg.moveTo(a,b);});mg.closePath();mg.stroke();
}
const mapGo=e=>{if(!playing())return;const r=mini.getBoundingClientRect(),a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height;follow=false;glide=null;view.x=Math.max(0,Math.min(120,(me==='att'?b:1-b)*120));view.y=Math.max(0,Math.min(180,(me==='att'?a:1-a)*180));};
mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);mapGo(e);});mini.addEventListener('pointermove',e=>{if(e.buttons)mapGo(e);});
$('maptog').onclick=()=>{SET.map=!SET.map;save();};

/* ---------- วาดแต่ละเฟรม ---------- */
const nodes=new Map();
/* เลือกท่าจากสถานะใน sim.js อ่านอย่างเดียว */
function frameOf(u,n){
 const F=(k,i=0)=>FR[k][0]+i%FR[k][1],t=U.uTime.value+n.seed;
 if(u.dead)return F('fall',u.dead<.12?0:u.dead<.28?1:2);
 const move=n.still<.14,low=u.pin||(u.tgt&&!u.tgt.dead&&covered(u.tgt,u));
 if(move){const run=u.flee>0||(!u.tgt&&u.spd>=2.9);return run?F('run',Math.floor(u.walk/4.2*6)):F('walk',Math.floor(u.walk/2.7*6));}
 if(u.body)return F('revive',t*3|0);
 if(u.pat&&!u.pat.dead&&dist(u,u.pat)<6)return F('heal',t*3|0);
 if(n.fire>0)return F(low?'cshoot':'shoot');
 if(u.reloading>0)return low?F('cover'):F('reload',t*2.4|0);
 if(u.tgt&&!u.tgt.dead)return F(low?'caim':'aim');
 return low?F('cover'):F('idle',t*1.5|0);
}
function render(dt){
 if(!reduce)U.uTime.value+=dt;
 const S=G||preview,units=S?S.units:[],seen=new Set(units);
 for(const u of nodes.keys())if(!seen.has(u))nodes.delete(u);
 moveCamera(dt);
 const grow=clamp(camDist/REACH/170,1,1.35),A=uni.a,B=bars.a;let k=0,b=0;
 for(const u of units){
  if(u.dead>DOWN&&!u.claim){nodes.delete(u);continue;}if(k>=MAXU)break;
  let n=nodes.get(u);if(!n){n={walkT:0,x:u.x,y:u.y,h:groundH(u.x,u.y),walk:u.walk,still:1,fire:0,hurt:0,hp:u.hp,step:0,seed:Math.random()*9};nodes.set(u,n);}
  const e=Math.min(1,dt*16);n.x+=(u.x-n.x)*e;n.y+=(u.y-n.y)*e;n.h+=(groundH(n.x,n.y)-n.h)*Math.min(1,dt*14);
  if(u.walk!==n.walk){if((n.step+=u.walk-n.walk)>1.5&&!u.dead){n.step=0;puff(n.x-60,n.h+.3,90-n.y,.9,.5,{a:.7,k:.32,vy:.6});}n.walk=u.walk;n.still=0;n.walkT=.15;}else{n.still+=dt;n.walkT-=dt;}
  n.fire=Math.max(0,n.fire-dt);n.hurt=Math.max(0,n.hurt-dt*6);if(u.hp<n.hp-1)n.hurt=1;n.hp=u.hp;
  const X=n.x-60,Z=90-n.y,dx=Math.sin(u.dir),dz=-Math.cos(u.dir);
  if(u.flash){const goal=u.flash===POINTS[0]||u.flash===POINTS[1],t=u.flash,low=u.pin||(u.tgt&&covered(u.tgt,u)),y=n.h+(low?1.7:2.7);n.fire=.1;
   if(tracers.length<MAXT)tracers.push({a:[X+dx*2.2,y,Z+dz*2.2],b:[t.x-60+(Math.random()-.5),goal?3:groundH(t.x,t.y)+2.2+Math.random()*.6,90-t.y+(Math.random()-.5)],t:.09});
   puff(X+dx*2.5,y,Z+dz*2.5,u.t.role==='hvy'||u.t.role==='snp'?2.6:1.9,.07,{flash:1,c:[5,3.8,2.2],a:0,k:1,vy:0,grow:.4});puff(X+dx*2.7,y+.2,Z+dz*2.7,1,.45,{vx:dx,vz:dz,a:.6,k:.22,vy:1.6});
   if(Math.random()<.5)puff(t.x-60+(Math.random()-.5)*3,(goal?1:groundH(t.x,t.y))+.4,90-t.y+(Math.random()-.5)*3,1.3,.5,{a:.8,k:.5,vy:2});
   u.flash=null;if(performance.now()-lastShot>90){lastShot=performance.now();beep(90+Math.random()*60,.07,'sawtooth',.025);}}
  /* ทิศในโลก (0 = +y) แปลงเป็นทิศบนจอ */
  const rel=Math.atan2(Math.sin(u.dir),-Math.cos(u.dir))-camYaw,d=phase==='prep'?(u.side===me?1:7):((Math.round(rel/(Math.PI/4))%8)+8)%8,c=cellOf(u.t.id,d,frameOf(u,n)),live=!u.dead;
  A.iPos.setXYZ(k,X,n.h,Z);A.iF.setXYZW(k,c%COLS,c/COLS|0,grow,live||u.claim?1:clamp((DOWN-u.dead)/2,0,1));const sel_=u===picked,tm=(u.side===me?0:1)+(sel_?2:0);A.iT.setXYZW(k,tm,n.hurt,live?1:.6,live?(SET.rings||sel_?2:1):0);k++;
  if(live&&(phase==='prep'||phase==='battle')&&(sel_||SET.hpbar==='all'||(SET.hpbar==='hurt'&&u.hp<u.max))){B.iPos.setXYZ(b,X,n.h+6.7*grow,Z);B.iT.setXYZW(b,u.side===me?0:1,Math.max(0,u.hp/u.max),grow,0);b++;}
 }
 uni.g.instanceCount=k;bars.g.instanceCount=b;for(const o of[A.iPos,A.iF,A.iT,B.iPos,B.iT])o.needsUpdate=true;
 for(let i=tracers.length-1;i>=0;i--)if((tracers[i].t-=dt)<=0)tracers.splice(i,1);
 tracers.forEach((t,i)=>{tr.a.iA.setXYZ(i,...t.a);tr.a.iB.setXYZ(i,...t.b);tr.a.iK.setX(i,1.5-t.t/.09*1.2);});tr.g.instanceCount=tracers.length;for(const q_ in tr.a)tr.a[q_].needsUpdate=true;
 for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];if((p.t-=dt)<=0){puffs.splice(i,1);continue;}p.x+=p.vx*dt;p.h+=p.vy*dt;p.z+=p.vz*dt;}
 puffs.forEach((p,i)=>{const f=1-p.t/p.life;pf.a.iPos.setXYZ(i,p.x,p.h,p.z);pf.a.iF.setXYZW(i,p.size*(1+f*p.grow),p.uv[0],p.uv[1],p.a?(1-f)*p.k:1);pf.a.iT.setXYZW(i,p.c[0],p.c[1],p.c[2],p.a?1:0);});pf.g.instanceCount=puffs.length;for(const q_ in pf.a)pf.a[q_].needsUpdate=true;
 const kind=phase==='menu'?type:battleType,idx=G?G.idx:0,inField=phase!=='menu',showZones=phase==='prep',unitPx=innerHeight/2*camera.projectionMatrix.elements[5]/camDist,lh=26/unitPx,ls=Math.max(clamp(view.dist/190,.42,1.3),lh/3.6),now=performance.now()/1000;
 marks.forEach((m,i)=>{m.rings.forEach((r,j)=>{r.visible=inField&&(kind==='base')===(j===1);r.material.opacity=i===idx?.95:.3;});m.flag.visible=kind!=='escort'&&kind!=='destroy';m.l.visible=inField&&phase!=='end'&&!(kind==='escort'&&Math.abs((G?G.car.y:20)-POINTS[i].y)<12);m.l.scale.set(19.2*ls,3.6*ls,1);drawLabel(m.l,'จุด '+POINTS[i].n,i===idx?'#ffc64d':'#a9a79f');});
 targets.forEach((t,i)=>{t.visible=inField&&kind==='destroy'&&i>=idx;t.userData.dish.rotation.y=U.uTime.value*.8+i;});
 car.visible=kind==='escort';const cy=G?G.car.y:20;if(car.userData.y!==undefined&&cy!==car.userData.y&&Math.random()<dt*14)for(const s of[-1.8,1.8])puff(s,.4,90-cy+3.4,1.3,.7,{a:.8,k:.4,vy:.9});car.userData.y=cy;car.position.copy(W(60,cy));
 carRing.visible=kind==='escort'&&inField&&phase!=='end';carLabel.visible=carRing.visible&&!showZones;carRing.position.copy(W(60,cy,.12));carLabel.position.copy(W(60,cy,10));carLabel.scale.set(19.2*ls,3.6*ls,1);drawLabel(carLabel,'รถ','#ffc64d');
 for(const s of['att','def'])zoneMesh[s].forEach(m=>{m.visible=showZones;m.material.color.copy(s!==me?ZC.foe:toReserve?ZC.res:ZC.ally);m.material.opacity=s===me?.85:.5;});
 zoneLabel.forEach((l,i)=>{l.visible=showZones;const zh=Math.max(4.5,lh);l.scale.set(zh*16/3,zh,1);const r=ZONES[me][i].r;l.position.copy(W((r[0]+r[1])/2,me==='att'?r[2]:r[3],2));});
 for(const f of flags){const m=BAN[f.side===me?'ally':'foe'];f.cl.material.map=m;f.g.rotation.y=camYaw;if(!reduce){const p=f.cl.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(now*3+p.getY(i)*.8+f.g.position.x)*(3.5-p.getY(i))*.07);p.needsUpdate=true;}}
 const ppu=camera.projectionMatrix.elements[5]/camDist;U.uBar.value=Math.max(ppu,16/innerHeight);U.uPix.value=ppu*renderer.domElement.height/2;U.uShadow.value=sun.shadow.map?sun.shadow.map.texture:null;U.uShOn.value=SET.shadows&&sun.shadow.map?1:0;
 /* ซูมออกเพื่อวางแผนจะเบลอน้อยลงจนเห็นทั้งสนาม */
 pipeline.run(camDist,phase==='menu'?.8:mix(1,.3,smooth(80,250,view.dist)));
}
const ZC={ally:L3('#39bdeb').multiplyScalar(1.6),foe:L3('#e8433f').multiplyScalar(1.4),res:L3('#8a8f94')};
/* ลดคุณภาพเองเมื่อเครื่องไม่ไหว เฉพาะตอนที่ผู้เล่นยังไม่ได้เลือกเอง */
let lag=0,seenT=0;
function watchFps(raw){if(!autoQ||document.hidden||raw>.5)return;seenT+=raw;if(seenT<3)return;lag=mix(lag,raw,.03);if(lag>1/26&&SET.quality!=='low'){SET.quality=SET.quality==='high'?'med':'low';Object.assign(SET,PRESET[SET.quality]);lag=seenT=0;applySettings();}}
const setT=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v;};
function hud(){
 if(phase==='prep'){setT('clock',Math.ceil(Math.max(0,prep)));$('clock').classList.toggle('red',prep<=10);return;}
 if(!G||phase!=='battle')return;
 const t=Math.ceil(G.t);setT('clock',G.overtime&&!G.over?'ต่อเวลา':`${t/60|0}:${String(t%60).padStart(2,'0')}`);$('clock').classList.toggle('red',t<=10);
 const p=Math.min(1,G.type==='destroy'?1-Math.max(0,G.obj.hp)/1000:G.type==='escort'?(G.car.y-(G.idx?80:20))/60:G.prog/10);
 $('barfill').style.width=(G.over&&G.idx>=2?100:p*100)+'%';
 setT('mcount',alive(me).length);setT('fcount',alive(foe).length);
 setT('obj',`${TYPES[G.type]} · จุด ${POINTS[Math.min(G.idx,1)].n}`+(G.back>0?' · จุด A กำลังถูกยึดคืน':''));
 $('cfollow').classList.toggle('on',follow);unitHud();
}
let prev=performance.now(),acc=0,slow=0;
function frame(now){
 const raw=(now-prev)/1000,dt=Math.min(.1,raw);prev=now;watchFps(raw);
 if(phase==='prep'&&playing()){
  prep-=dt;const s=Math.ceil(prep);if(s<=10&&s!==lastSec){lastSec=s;beep(880,.12);}
  if(prep<=0){if(placed())startBattle();else finish(true);}
 }else if(phase==='battle'&&playing()){
  acc+=dt;while(acc>=.05&&!G.over){tick(G,.05);acc-=.05;}
  if(hold!==null){const k=(now-hold)/1000;$('release').querySelector('.fill').style.width=Math.min(100,k*100)+'%';if(k>=1){release(G,me);stopHold();$('reserve').hidden=true;document.body.classList.remove('has-reserve');beep(330,.3,'triangle',.1);}}
  if(!G.released[foe]&&G.reserve[foe].length&&(alive(foe).length<enemy.zones.flat().length*.45||(foe==='def'&&G.idx===1)))release(G,foe);
  if(G.over){hud();finish();}
 }
 if((slow+=dt)>.1){slow=0;hud();drawMap();drawInfo();music();}
 render(dt);requestAnimationFrame(frame);
}
addEventListener('resize',resize);
$('view').addEventListener('webglcontextlost',e=>{e.preventDefault();$('fatalmsg').textContent='การ์ดจอหยุดทำงานชั่วคราว ลองโหลดเกมใหม่';$('fatal').hidden=false;});
applySettings();mainMenu();
(document.fonts?document.fonts.load('700 52px "Chakra Petch"','จุด'):Promise.resolve()).catch(()=>{}).then(()=>{for(const l of[...zoneLabel,...marks.map(m=>m.l)])l.userData.t='';$('boot').hidden=true;requestAnimationFrame(frame);});
