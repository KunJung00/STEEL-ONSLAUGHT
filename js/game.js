'use strict';
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function fatal(msg){$('boot').hidden=true;$('fatalmsg').textContent=msg;$('fatal').hidden=false;throw new Error(msg);}
if(typeof THREE==='undefined')fatal('โหลดเอนจิน 3D ไม่สำเร็จ ลองโหลดเกมใหม่');
function el(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids.filter(k=>k!==null&&k!==undefined&&k!==false));return e;}

/* ================= การตั้งค่าและการบันทึก ================= */
const SAVE='steel-onslaught';
const small=Math.min(screen.width,screen.height)<600;
const PRESET={low:{shadows:true,bloom:true,ao:false,dof:false},med:{shadows:true,bloom:true,ao:true,dof:true},high:{shadows:true,bloom:true,ao:true,dof:true}};
const SET={quality:small?'med':'high',res:'auto',...PRESET[small?'med':'high'],
 master:80,music:35,sfx:80,muted:false,pan:100,spin:100,zoom:100,autofollow:false,cspeed:18,cauto:true,clook:100,csmooth:true,ctrans:1.2,chelp:true,
 scale:100,hpbar:'hurt',rings:true,map:!small,mapfoe:true,anim:true,think:'some',bubble:'auto'};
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
 gre:{f:'M6 1H11V3H9V4H11L13 7V12L11 15H5L3 12V7L5 4H6ZM12 2H14V7H13V4H12ZM5 8V9H11V8ZM5 11V12H11V11Z'},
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
 lock:{f:'M2 7H14V15H2ZM7 9V13H9V9Z',s:'M4.5 8V5A3.5 3.5 0 0 1 11.5 5V8',w:2},
 pause:{f:'M3 2H7V14H3ZM9 2H13V14H9Z'},
 rl:{s:'M4 5A5.5 5.5 0 1 1 3 10',w:2,f:'M1 1V8H8Z'},rr:{s:'M12 5A5.5 5.5 0 1 0 13 10',w:2,f:'M15 1V8H8Z'},
 plus:{f:'M7 2H9V7H14V9H9V14H7V9H2V7H7Z'},minus:{f:'M2 7H14V9H2Z'},
 sound:{f:'M1 5H4L8 2V14L4 11H1Z',s:'M10.5 5V11M13.5 3V13',w:1.6},mute:{f:'M1 5H4L8 2V14L4 11H1Z',s:'M10 5L15 11M15 5L10 11',w:1.8},
 x:{s:'M3 3L13 13M13 3L3 13',w:2.4},check:{s:'M2 8L6 12L14 3',w:2.8},info:{f:'M6 1H10V4H6ZM5 6H10V13H12V15H4V13H6V8H5Z'},
 eye:{s:'M1 8C4 3 12 3 15 8C12 13 4 13 1 8Z',w:1.5,f:'M6 6H10V10H6Z'},
 select:{f:'M1 1H6V3H3V6H1ZM10 1H15V6H13V3H10ZM1 10H3V13H6V15H1ZM13 10H15V15H10V13H13ZM6 6H10V10H6Z'},
 film:{f:'M0 6H16V15H0ZM0 1H3L5 4H2ZM5 1H8L10 4H7ZM10 1H13L15 4H12Z'},up:{f:'M8 2L15 10H10V14H6V10H1Z'},down:{f:'M8 14L1 6H6V2H10V6H15Z'},hide:{s:'M1 8C4 3 12 3 15 8C12 13 4 13 1 8ZM2 14L14 2',w:1.6},
 camera:{f:'M1 4H10V12H1ZM11 7L15 4V12L11 9Z'},
 wide:{f:'M0 1H5V3H2V6H0ZM11 1H16V6H14V3H11ZM0 10H2V13H5V15H0ZM14 10H16V15H11V13H14ZM4 6H12V10H4Z'},
 trash:{f:'M6 0H10V2H14V4H2V2H6ZM3 5H13L12 16H4Z'},
 star:{f:'M8 0L10.3 5.3L16 5.9L11.7 9.7L13 15.5L8 12.5L3 15.5L4.3 9.7L0 5.9L5.7 5.3Z'},
 coin:{f:'M8 1A7 7 0 0 1 8 15A7 7 0 0 1 8 1ZM6 4V12H10V4Z'},
 truck:{f:'M0 4H9V11H0ZM10 6H13L16 9V11H10Z',s:'M2 13H5M11 13H14',w:3},
 base:{f:'M1 2H4V4H6V2H10V4H12V2H15V15H10V10H6V15H1Z'},
 dice:{f:'M1 1H15V15H1ZM3 3V6H6V3ZM10 3V6H13V3ZM6.5 6.5V9.5H9.5V6.5ZM3 10V13H6V10ZM10 10V13H13V10Z'},
 skull:{f:'M3 1H13L15 4V10L12 11V15H4V11L1 10V4ZM4 5V9H7V5ZM9 5V9H12V5Z'},
 cloud:{f:'M4 4H6V2H11V4H13V6H15V10H1V6H4ZM3 12H5V15H3ZM7 12H9V15H7ZM11 12H13V15H11Z'},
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
const CELL=48,FEET=43;
/* manifest ของท่าทั้งหมด (เป็น JSON ล้วน เก็บใน JS เพราะเปิดจากไฟล์ตรงๆ แล้ว fetch ไม่ได้)
   [เฟรม, เฟรมต่อวินาที, วนซ้ำ, สถานะ, ลำดับความสำคัญ, ท่าร่าง, ห้ามขัด] ทุกท่ามี 8 ทิศ จุดยืน (24,43) ในช่อง 48×48
   ท่าที่มี A คือท่าก้าว: A ระยะแกว่งเท้า (พิกเซล) D สัดส่วนเวลาที่เท้าติดพื้น เฟรมเดินตามระยะทางจริง ไม่ใช่ตามเวลา */
const ANIM=(()=>{
 const T={
  idle:[4,3,1,'IDLE',10,'stand'],shift:[6,3,0,'IDLE',10,'stand'],shoulder:[4,5,0,'IDLE',10,'stand'],gear:[4,4,0,'IDLE',10,'stand'],relax:[4,2.4,1,'IDLE',10,'stand'],
  tired:[4,4,1,'FATIGUE',15,'stand'],
  start:[2,14,0,'WALK',50,'stand'],stop:[2,11,0,'WALK',48,'stand'],
  slow:[8,0,1,'WALK',50,'stand',0,{A:3.6,H:1.8,D:.64}],walk:[8,0,1,'WALK',50,'stand',0,{A:4.6,H:2.4,D:.58}],awalk:[8,0,1,'WALK',50,'stand',0,{A:4.2,H:2,D:.6}],
  jog:[8,0,1,'JOG',50,'stand',0,{A:6,H:3.6,D:.45}],run:[8,0,1,'RUN',50,'stand',0,{A:7.2,H:4.8,D:.38}],limp:[8,0,1,'WALK',50,'stand',0,{A:3.6,H:1.8,D:.68}],
  cwalk:[8,0,1,'WALK',50,'crouch',0,{A:4,H:1.6,D:.6}],carrywalk:[8,0,1,'CARRY',52,'stand',0,{A:3.8,H:1.9,D:.62}],drag:[8,0,1,'ASSIST',70,'crouch',0,{A:3.4,H:1.4,D:.62}],
  haulL:[8,0,1,'CARRY',52,'stand',0,{A:3.8,H:1.9,D:.62}],haulR:[8,0,1,'CARRY',52,'stand',0,{A:3.8,H:1.9,D:.62}],
  turn:[4,10,1,'TURN',40,'stand'],
  aim:[2,1.6,1,'COMBAT',60,'stand'],shoot:[2,24,0,'COMBAT',65,'stand'],reload:[4,2.4,1,'COMBAT',62,'stand'],caim:[2,1.6,1,'COMBAT',60,'crouch'],cshoot:[2,24,0,'COMBAT',65,'crouch'],cover:[2,2,1,'COMBAT',60,'crouch'],kneel:[1,12,0,'TURN',58,'half'],
  heal:[4,4,1,'ASSIST',70,'stand'],revive:[4,4,1,'ASSIST',70,'crouch'],helpup:[3,4,0,'ASSIST',90,'stand',1],patmate:[4,4,0,'ASSIST',30,'stand'],
  stumble:[4,10,0,'STUMBLE',55,'stand'],fallB:[5,13,0,'FALL',100,'lie',1],fallF:[5,13,0,'FALL',100,'lie',1],upB:[5,5.5,0,'RECOVER',95,'stand',1],upF:[5,5.5,0,'RECOVER',95,'stand',1],
  signal:[4,5,0,'COMMUNICATE',30,'stand'],call:[4,5,1,'COMMUNICATE',30,'stand'],point:[4,5,0,'COMMUNICATE',30,'stand'],greet:[4,6,1,'COMMUNICATE',30,'stand'],talk:[4,3.4,1,'COMMUNICATE',30,'stand'],listen:[2,1,1,'COMMUNICATE',30,'stand'],nod:[4,7,1,'COMMUNICATE',30,'stand'],shake:[4,7,1,'COMMUNICATE',30,'stand'],ack:[3,5,0,'COMMUNICATE',30,'stand'],
  device:[4,3,1,'INTERACT',35,'stand'],inspect:[4,3,1,'INTERACT',35,'stand'],door:[4,4,0,'INTERACT',35,'stand'],pickup:[5,6,0,'INTERACT',52,'stand',1],setdown:[5,6,0,'INTERACT',52,'stand',1],lift:[5,6,0,'INTERACT',52,'stand',1],lower:[5,6,0,'INTERACT',52,'stand',1],carry:[2,2,1,'CARRY',52,'stand'],
  sitdown:[4,6,0,'SIT',30,'sit',1],sit:[4,1.6,1,'SIT',30,'sit'],standup:[4,6,0,'SIT',30,'stand',1],
  wind:[4,6,1,'LOOK',36,'stand'],cough:[4,6,0,'LOOK',36,'stand'],sun:[2,1.2,1,'LOOK',20,'stand'],wipe:[4,5,0,'LOOK',20,'stand']
 };
 const o={};Object.keys(T).forEach((k,i)=>{const[frames,fps,loop,state,priority,posture,locked,gait]=T[k];o[k]={id:i,frames,fps,loop:!!loop,state,priority,posture,interruptible:!locked,directions:8,...(gait?{gait}:{})};});return o;
})();
const ANIMN=Object.keys(ANIM);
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
 tan:['#6d3a24','#9c5f3a','#c98d5c','#eab787'],dark:['#2e1a14','#4c2d20','#6f4632','#94654a'],pale:['#9a6455','#d09a80','#f2c8a8','#ffe6cc'],
 blond:['#6e4c1c','#a87a30','#d6ab54','#f2d58a'],ash:['#4a4c50','#74777c','#a0a3a6','#cdcfcf'],
 teal:['#0f4a4c','#1c7c7c','#3cb4aa','#8ce4d4'],plum:['#3e1c4c','#6a347e','#9c58b0','#cc92da'],orange:['#6e2c0c','#b2521a','#e88430','#ffb868'],
 shield:['#4a3c26','#7b683f','#b09a60','#e2cf92'],gold:['#8a5a14','#d09a24','#ffd34d','#fff0a0']
};
for(const k in RAMP)RAMP[k]=RAMP[k].map(rgb);
/* ทีมกำหนดสีเสื้อ [เสื้อ, กางเกง] ประเภทกำหนดหมวกและเกราะ */
const KIT={Wolf:['grey','greyD'],Bear:['brown','brownD'],Falcon:['khaki','khakiD'],Cobra:['green','greenD'],Rhino:['black','blackD']};
const GEAR={'Rifleman':'cap','Marksman':'cap','Gunner':'cap','Aidman':'cap','Veteran Rifleman':'helm','Combat Medic':'helm','Grenadier':'helm','Commando':'mask','Ghost Sniper':'mask','Armored Rifleman':'visor','Exo Gunner':'visor','Shield Guard':'riot','Fortress Gunner':'riot'};
/* หน้าตารายคน: ผ้าพันคอและแถบบนโล่ไม่ซ้ำกันในกลุ่มทีมและประเภทเดียวกัน (ไม่เกิน 5 คน) ส่วนสีผิว ผม และจุดเด่นบนหน้าคละกันทั้งรายชื่อ */
const SCARF=['gold','teal','orange','white','plum'],SKINS=['skin','tan','dark','pale'],HAIRS=['wood','boot','blond','ash'],MARK=['','beard','glasses','paint','scar'];
const FACES=UNITS.map((t,i)=>({scarf:RAMP[SCARF[(t.nth+Object.keys(KIT).indexOf(t.team))%5]],skin:RAMP[SKINS[(i*7+(i>>2))%4]],hair:RAMP[HAIRS[(i*5+(i>>3))%4]],mark:MARK[(i*3+(i>>2))%5]}));
const RBUF={zb:new Float32Array(CELL*CELL),tone:new Int8Array(CELL*CELL),grp:new Int8Array(CELL*CELL),cols:new Array(CELL*CELL)};
function raster(out,prims,yaw,fall){
 const{zb,tone,grp,cols}=RBUF;
 zb.fill(-1e9);tone.fill(-1);out.fill(0);
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(.3),sp=Math.sin(.3),cf=Math.cos(fall),sf=Math.sin(fall);
 const V=(p,dir)=>{let[x,y,z]=p;if(fall){const y0=y;y=y0*cf+z*sf+(dir?0:3*Math.abs(sf));z=-y0*sf+z*cf+(dir?0:19*sf);}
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
  const i=y*CELL+x,o=i*4,nb=[x>0?i-1:-1,x<47?i+1:-1,y>0?i-CELL:-1,y<47?i+CELL:-1];
  if(tone[i]<0){let c=null;for(const j of nb)if(j>=0&&tone[j]>=0){c=cols[j];break;}
   if(c){out[o]=c[0][0]*.3+6;out[o+1]=c[0][1]*.28+4;out[o+2]=c[0][2]*.34+8;out[o+3]=255;}continue;}
  let t=tone[i];for(const j of nb)if(j>=0&&tone[j]>=0&&grp[j]!==grp[i]&&zb[j]-zb[i]>1.4){t=Math.max(0,t-2);break;}
  const c=cols[i][t];out[o]=c[0];out[o+1]=c[1];out[o+2]=c[2];out[o+3]=255;
 }
}
/* จังหวะก้าวต่างกันตามน้ำหนักอุปกรณ์ ใช้ค่าเดียวกันทั้งตอนวาดและตอนคำนวณเฟรมจากระยะทาง เท้าจึงไม่ไถล */
const gaitK=t=>(t.role==='hvy'?t.tier>=4?.86:.92:1)*(GEAR[t.kind]==='mask'?1.06:1);
const strideOf=(t,g)=>2*g.A*gaitK(t)/g.D/8;
const LOOK=[-1.05,-.52,0,.52,1.05];
function pose(t,st,k,yaw=0,pitch=0){
 const kit=KIT[t.team],B=RAMP[kit[0]],D=RAMP[kit[1]],hat=GEAR[t.kind],who=FACES[t.id],hvy=t.role==='hvy',P=[],bulk=hvy?(t.tier>=4?1.22:1.12):1;
 const cap=(a,b,r,s,c,g,l)=>P.push({k:'c',a,b,r,s,c,g,l}),ell=(a,r,c,g,o)=>P.push({k:'e',a,r,c,g,...o}),bx=(a,r,c,g,m,l)=>P.push({k:'b',a,r,c,g,m,l}),dot=(a,n,w,h,c,tn,g)=>P.push({k:'d',a,n,w,h,c,t:tn,g});
 const an=ANIM[st],SF=hat==='mask',mech=hat==='visor',S4=[0,.7,1,.4][k&3];
 let hy=13,lean=0,fL=[2.8,1.5,.6],fR=[-2.8,1.5,-.8],bob=0,fall=0,gun='low',kick=0,tw=0,sway=0,ku=0,hp=0,hr=0,hl=null,hr_=null,box=0,free=false,gs=0;
 /* L มือซ้าย R มือขวา เทียบกับอก (x, y จากอก, z จากอก) */
 let L=null,R=null;const sling=()=>{gun='sling';free=true;};
 if(an.gait){
  const G_=an.gait,A=G_.A*gaitK(t),p=k/an.frames,leg=(q,a,d)=>{q=((q%1)+1)%1;if(q<d)return[0,a*(1-2*q/d)];const u=(q-d)/(1-d),e=u*u*(3-2*u);return[Math.sin(Math.PI*u)*G_.H,-a+2*a*e];};
  const l=leg(p,A,G_.D),q=st==='limp'?leg(p+.5,A*.7,G_.D*.7):leg(p+.5,A,G_.D),wave=(c)=>.5+.5*Math.cos(4*Math.PI*(p-c)),s=Math.sin(2*Math.PI*p);
  fL=[2.4,1.5+l[0],l[1]];fR=[-2.4,1.5+q[0],q[1]];tw=-Math.cos(2*Math.PI*p)*.12;gs=s;
  if(st==='run'){bob=wave(.44)*1.7;lean=hvy?2:3;hy=12;tw*=1.8;}
  else if(st==='jog'){bob=wave(.5)*1.4;lean=1.8;hy=12.3;tw*=1.4;}
  else{bob=wave(G_.D/2)*(mech?.6:.9);lean=st==='slow'?.3:.8;}
  if(st==='limp'){bob=Math.cos(2*Math.PI*(p-.3))*.9;lean=1.8;sway=Math.cos(2*Math.PI*(p-.3))*.9;hp=.15;}
  if(st==='awalk'){gun='aim';hy=12.2;lean=1;tw=0;}
  if(st==='cwalk'){hy=8.2;lean=3;bob*=.5;}
  if(st==='carrywalk'){sling();box=1;lean=-.6;tw=0;}
  if(st==='drag'){sling();hy=8.6;lean=3.4;bob*=.4;tw=0;L=[2,-9,7];R=[-2,-9,7];hp=.3;}
  if(st==='haulL'||st==='haulR'){sling();const i=st==='haulL'?1:-1;sway=-i*.8;tw=0;if(i>0){L=[9,-7,1];R=[-6.4,-6.5,1-s*2.4];}else{R=[-9,-7,1];L=[6.4,-6.5,1+s*2.4];}}
 }
 if(st==='idle'){bob=S4*(mech?.5:.9);if(SF){hy=12.3;lean=1;}if(hat==='riot'){fL[0]=3.3;fR[0]=-3.3;}}
 if(st==='shift'){sway=[.4,1.1,1.4,-.2,-1.2,-.6][k];bob=[0,-.3,0,-.4,0,0][k];hr=sway*.02;}
 if(st==='relax'){sway=.9;bob=S4*.8;lean=-.4;sling();L=[4.6,-7.6,2.6];R=[-4.6,-7.6,2.6];fL=[3.3,1.5,1.6];}
 if(st==='shoulder'){bob=[0,.8,1.2,.2][k];L=[3.6,3+[0,1,1.6,.4][k],4.4];tw=[0,.12,.16,0][k];}
 if(st==='gear'){hp=.42;L=[[3.6,-5,5],[2.6,-5.6,5.4],[3.4,-4.4,5.2],[2.4,-5,5.4]][k];}
 if(st==='tired'){hy=12;lean=2.4;hp=.3;bob=[0,1,1.6,.6][k];}
 if(st==='start'){lean=1.4+k*.4;fL=[2.5,1.5+(k?1.6:.8),k?2.4:.2];fR=[-2.5,1.5,-1-k];hy=12.6;}
 if(st==='stop'){lean=k?-.2:-1;fL=[2.7,1.5,k?1.6:3];fR=[-2.7,1.5,-1];hy=k?12.8:12.2;}
 if(st==='turn'){const u=k&1;fL=[2.8,1.5+(k===0?1.8:0),u?.8:1.4];fR=[-2.8,1.5+(k===2?1.8:0),u?-.8:-.2];bob=u?0:.5;}
 if(st==='aim'||st==='shoot'){gun='aim';fL=[3,1.5,2.6];fR=[-3.2,1.5,-2.6];hy=12.3;lean=.8;if(st==='shoot')kick=k?.6:1.6;else bob=k*.4;}
 if(st==='caim'||st==='cshoot'){gun='aim';hy=7;fL=[3.2,1.5,4];fR=[-3,1.5,-3.6];lean=1.2;if(st==='cshoot')kick=k?.6:1.6;else bob=k*.4;}
 if(st==='cover'){gun='tuck';hy=5.4;fL=[3.2,1.5,3.4];fR=[-3.2,1.5,1];lean=3.4;bob=k*.5;}
 if(st==='kneel'){hy=9.8;fL=[3.1,1.5,3.2];fR=[-3,1.5,-2.6];lean=1.6;}
 if(st==='reload'){gun='reload';fL=[3,1.5,1.6];fR=[-3,1.5,-1.4];hy=12.4;hp=.25;}
 if(st==='heal'){gun='heal';fL=[3,1.5,2];fR=[-3,1.5,-1.5];lean=1.6;hp=.15;}
 if(st==='revive'){gun='revive';hy=6.6;fL=[3.2,1.5,4];fR=[-3,1.5,-3.6];lean=4.4;hp=.2;}
 if(st==='helpup'){sling();hy=[10,11.4,12.8][k];lean=[4.6,2.6,.4][k];fL=[3.2,1.5,3];fR=[-3,1.5,-2.6];L=[[2,-7,8],[2,-3.4,8.6],[2.4,-1,7.6]][k];R=[[-2,-7.4,7.6],[-2,-4,8],[-3.4,-4,5]][k];hp=[.35,.2,0][k];}
 if(st==='patmate'){lean=.8;L=[[4,-2,6],[3,2.4,9.4],[3,1.4,9.8],[4,-1,7]][k];}
 if(st==='stumble'){gun='low';hy=[12,11,11.4,12.4][k];lean=[3,5.6,4,1][k];fL=[[2.6,2.6,3.4],[2.8,1.5,6.4],[2.8,1.5,4.6],[2.8,1.5,2]][k];fR=[[-2.8,1.5,-2.8],[-3,2.6,-3.6],[-3,1.5,-1],[-2.8,1.5,-.8]][k];L=[[7,-1,3],[9,1.6,3.4],[8.4,0,3],[6,-4,3.4]][k];tw=[.1,.3,-.15,0][k];hp=[.1,-.2,0,0][k];}
 if(st==='fallB'||st==='fallF'){const b=st==='fallB'?1:-1;gun=k>1?'drop':'low';fall=b*[.28,.8,1.28,1.56,1.5][k];hy=[11.6,11,11.8,12.5,12.5][k];fL=[4,1.6,[2.4,3.4,3,1.4,1.2][k]];fR=[-3,1.6,[-1,.6,3.4,2.8,2.5][k]*b];lean=b*[-1.4,-1,0,0,0][k];hp=b*[.2,.3,.1,0,0][k];}
 if(st==='upB'||st==='upF'){const b=st==='upB';free=true;gun='sling';hy=b?[10,4.4,6.4,9.6,12.6][k]:[12,8.6,6.6,9.6,12.6][k];fall=b?[1,.25,0,0,0][k]:[-1.35,-.75,0,0,0][k];lean=[0,b?1.4:1,4,3,.8][k];ku=b?[2,3.6,0,0,0][k]:0;fL=[3.2,1.5,[3,6,4,3.2,1.4][k]];fR=[-3,1.5,[2,5,-3.4,-2.6,-1][k]];hp=[0,.1,.3,.2,0][k];
  L=[[6,-6,-2],b?[6,-7,-3]:[4,-3,8],[4.6,-6,6],[4,-7,5],[4.8,-7.4,2.6]][k];R=[[-6,-6,-2],b?[-6,-7,-3]:[-4,-3,8],[-4.6,-7,6.6],[-4.6,-7,3],[-4.8,-7.4,2.6]][k];}
 /* สื่อสาร: ใช้มือซ้าย มือขวายังถือปืน */
 if(st==='signal'){L=[[7,1,4],[9.4,8,3],[9.6,14.4,1.4],[9.6,13.8,2.6]][k];}
 if(st==='call'){L=[[9.4,10,4],[7.6,8,7],[5.6,4,6.4],[7,7,6]][k];hr=[0,.04,.06,.02][k];}
 if(st==='point'){L=[[5.6,-1,6],[4.6,3,10.4],[4.4,3.6,11.6],[4.4,3.4,11.4]][k];tw=[0,-.12,-.18,-.18][k];lean=.6;}
 if(st==='greet'){L=[[9.4,12.6,2],[12,11,2],[9.8,12.8,2],[7.8,13.4,2]][k];}
 if(st==='talk'){L=[[5.4,-2,7.4],[7,1,7.4],[5.8,-1.4,8.2],[7.6,-.4,6.6]][k];hr=[0,.1,-.08,.05][k];hp=[0,.08,0,-.08][k];bob=[0,.4,0,.3][k];}
 if(st==='listen'){sway=.7;bob=k*.7;hr=.06;hp=.05;}
 if(st==='nod')hp=[0,.3,.42,.12][k];
 if(st==='shake')hr=[-.38,0,.38,0][k];
 if(st==='ack'){L=[[6,3,5],[4.8,9,4.8],[4.8,9.4,4.8]][k];hp=[0,-.05,.08][k];}
 /* โต้ตอบกับของ */
 if(st==='device'){sling();hp=.36;L=[2.4,-1.4+[0,.5,0,-.4][k],6.8];R=[-1.8,-1,6.8];}
 if(st==='inspect'){lean=3.6;hy=11;fL=[3,1.5,2.6];fR=[-3,1.5,-2];hp=.4;hr=[-.2,0,.2,0][k];L=[[4,-6,6.4],[3.4,-7,7.4],[2.6,-6.6,7.6],[4,-6.4,6.8]][k];}
 if(st==='door'){sling();L=[[3.4,-1.6,7],[3,-1.4,10],[5.4,-1.6,8.6],[7,-2,6.6]][k];R=[-4.8,-7,2.6];lean=[.4,1.4,0,-.8][k];fL=[2.8,1.5,2];}
 if(st==='pickup'||st==='setdown'||st==='lift'||st==='lower'){const i=st==='pickup'||st==='lift'?k:4-k,solo=st==='pickup'||st==='setdown';sling();box=solo&&i>1?1:0;hy=[12.4,8.4,6.8,9.6,12.8][i];lean=[1.4,5,5.6,2.6,-.4][i];fL=[3.4,1.5,1.8];fR=[-3.4,1.5,-1.4];hp=[.2,.3,.3,.2,0][i];if(!box){L=[4.6,[-6,-6.4,-7,-7,-7][i],[5,7,7,5,2.6][i]];R=[-4.6,L[1],L[2]];}}
 if(st==='carry'){sling();box=1;lean=-.6;bob=k*.6;}
 if(st==='sitdown'||st==='standup'||st==='sit'){const i=st==='sit'?3:st==='sitdown'?k:3-k;hy=[12.4,9,5.6,3.6][i]+(st==='sit'?S4*.4:0);lean=[1.6,3.6,2.4,.8][i];ku=[0,.6,2.6,4.4][i];fL=[3.2,1.5,[2,3.6,5.4,6.6][i]];fR=[-3.2,1.5,[1.4,3,4.8,5.8][i]];gun=i>1?'lap':'low';if(st==='sit')hp=.12;}
 /* สภาพแวดล้อม */
 if(st==='wind'){lean=[2.2,2.8,3.2,2.6][k];hy=12.2;hp=.3;L=[3.4,10+(k&1)*.5,4.6];fL=[3,1.5,2.6];fR=[-3,1.5,-2.6];}
 if(st==='cough'){lean=[1,2.6,1.6,2.8][k];hp=[.15,.4,.25,.42][k];L=[1,4.6,6.4];}
 if(st==='sun'){L=[2.8,9.2,6];hp=-.06;hr=k*.14-.07;}
 if(st==='wipe'){L=[[3.6,6,5.6],[2.4,8,6],[-.4,8,6.2],[3.4,5,6]][k];hp=.1;}
 const hip=[sway,hy+bob,0],ch=[sway*.8,hy+8+bob,lean],hd=[sway*.6,hy+16.6+bob+(st==='cover'?-2:0),lean*1.55+.4],wd=5.1*bulk;
 /* ขาและรองเท้า */
 for(const[s,ft]of[[1,fL],[-1,fR]]){
  const h=[s*2.5*bulk+hip[0],hip[1],0],kn=[s*3.1*bulk+hip[0]*.5,(h[1]+ft[1])/2+.8+ku,(h[2]+ft[2])/2+2.2+Math.max(0,(13-hy)*.45)*(ku?.4:1)];
  cap(h,kn,2.7*bulk,2.4*bulk,D,s>0?1:2);cap(kn,[ft[0],ft[1]+1.6,ft[2]],2.3*bulk,1.9*bulk,D,s>0?1:2);cap([ft[0],ft[1],ft[2]-.3],[ft[0],ft[1]-.1,ft[2]+2.3],1.8*bulk,1.6*bulk,RAMP.boot,s>0?1:2);
  if(hat==='visor')bx([kn[0],kn[1],kn[2]+2],[1.6,1.8,.7],RAMP.grey,s>0?1:2);
 }
 /* ลำตัว เสื้อเกราะ เข็มขัด */
 ell([hip[0],hip[1]+1,hip[2]+.2],[4.3*bulk,3.2,3.5*bulk],D,3);ell([ch[0],ch[1]-1,ch[2]*.8],[wd,6.4,3.9*bulk],B,3);
 bx([hip[0],hip[1]+2.4,ch[2]*.35],[4.4*bulk,.9,3.8*bulk],RAMP.boot,3);
 if(hat!=='cap'){bx([ch[0],ch[1]-.6,ch[2]*.8+.2],[4*bulk,4,3.9*bulk],hat==='visor'||hat==='riot'?B:D,4,null,.04);for(const s of[-2.6,0,2.6])bx([s*bulk,ch[1]-3,ch[2]*.7+4.1*bulk],[1,1.5,.7],hat==='mask'?RAMP.gun:B,4);}
 else{cap([3.6,ch[1]+4,ch[2]+2.6],[-3.4,ch[1]-4,ch[2]+3.2],.9,.9,RAMP.wood,4);}
 if(hat==='visor')for(const s of[1,-1])ell([s*6.4*bulk,ch[1]+3.4,ch[2]],[2.8*bulk,2.6,3],RAMP.grey,5,{l:.1});
 if(hat==='riot')for(const s of[1,-1])bx([s*6*bulk,ch[1]+3.4,ch[2]],[2.1*bulk,1.7,2.8],RAMP.shield,5);
 /* ผ้าพันคอประจำตัว */
 ell([ch[0],ch[1]+4.7,ch[2]+.5],[4.9,1.9,4.9],who.scarf,4);bx([ch[0]+1.6,ch[1]+2.2,ch[2]*.8+4.6],[1.1,2.2,.7],who.scarf,4);
 /* เป้หลัง บอกบทบาท */
 if(t.role==='med'){bx([ch[0],ch[1]-.4,ch[2]-5.4],[4,4.6,2.2],RAMP.white,6);const n=[0,0,-1];dot([ch[0],ch[1]-.4,ch[2]-7.7],n,5,2,RAMP.red,2,6);dot([ch[0],ch[1]-.4,ch[2]-7.7],n,2,5,RAMP.red,2,6);}
 else if(hvy)bx([ch[0],ch[1]-.6,ch[2]-5.2*bulk],[3.8*bulk,4.6,2],t.tier>=4?RAMP.greyD:RAMP.greenD,6);
 else if(t.role==='gre')for(const s of[-2,2])cap([ch[0]+s,ch[1]+3.4,ch[2]-5],[ch[0]+s,ch[1]-3.6,ch[2]-5],1.8,1.8,RAMP.gold,6);
 else if(t.role==='snp')cap([-4,ch[1]+4,ch[2]-4.6],[3.6,ch[1]-4,ch[2]-4.6],1.7,1.7,D,6);
 else bx([ch[0],ch[1],ch[2]-4.6],[3.1,3.3,1.4],D,6);
 /* หัว หน้า หมวก */
 const H=hd;ell(H,[4.9,5.1,4.8],hat==='mask'?B:who.skin,7);
 if(hat!=='mask'&&hat!=='visor'){for(const s of[1,-1])dot([H[0]+s*1.9,H[1]-.6,H[2]+4.6],[s*.35,0,1],1,2,RAMP.boot,0,7);ell([H[0],H[1]-.4,H[2]-1.7],[4.7,4.5,3.9],who.hair,7,{l:-.25});
  const m=who.mark,f=[0,0,1];
  if(m==='beard')ell([H[0],H[1]-2.9,H[2]+1.5],[3.7,2.1,3.6],who.hair,7);
  if(m==='glasses')for(const s of[1,-1])dot([H[0]+s*1.9,H[1]-.4,H[2]+4.9],[s*.35,0,1],3,2,RAMP.gun,2,7);
  if(m==='paint')for(const s of[1,-1])dot([H[0]+s*2.4,H[1]-2.2,H[2]+4.6],[s*.4,0,1],2,1,RAMP.boot,1,7);
  if(m==='scar')dot([H[0]+2.9,H[1]-1.6,H[2]+4.4],[.4,0,1],1,3,RAMP.red,2,7);}
 if(hat==='cap'){ell([H[0],H[1]+1.2,H[2]-.2],[5.4,4.9,5.3],B,8,{cut:.4,l:.05});bx([H[0],H[1]+1.6,H[2]+5.6],[3.7,.55,2],D,8);if(t.role==='snp')ell([H[0],H[1]+1.8,H[2]],[7,.9,6.8],D,8);bx([H[0],H[1]+2.2,H[2]],[5.5,.6,5.4],D,8);}
 if(hat==='helm'){ell([H[0],H[1]+.8,H[2]-.3],[6.2,5.7,6.1],B,8,{cut:-.4});ell([H[0],H[1]+.7,H[2]-.2],[6.5,1,6.5],D,8);bx([H[0],H[1]+4.6,H[2]+3.6],[1.3,1,1.2],RAMP.greenD,8);cap([4.4,H[1]-1,H[2]+1],[2.4,H[1]-4.6,H[2]+2.4],.6,.6,D,8);}
 if(hat==='mask'){ell([H[0],H[1]+1,H[2]-.3],[5.6,5,5.4],RAMP.blackD,8,{cut:0});if(t.role==='snp'){ell([H[0],H[1]+.3,H[2]-1.2],[6.4,6,5.8],RAMP.greyD,8,{cut:-4,l:-.15});ell([H[0],H[1]-5,H[2]-.4],[5.8,2,4.8],RAMP.greyD,8);}
  bx([H[0],H[1]+.6,H[2]+4.4],[4.3,1.5,1.2],RAMP.gun,9);for(const s of[1.9,-1.9]){cap([H[0]+s,H[1]+.6,H[2]+5],[H[0]+s,H[1]+.6,H[2]+6.8],1.4,1.3,RAMP.gun,9);dot([H[0]+s,H[1]+.6,H[2]+8],[0,0,1],2,2,[0,0,[92,255,150],[92,255,150]],2,9);}}
 if(hat==='visor'){ell([H[0],H[1]+.5,H[2]-.2],[5.9,5.9,5.8],RAMP.grey,8);bx([H[0],H[1]+.3,H[2]+4.9],[4.4,1.5,1.2],RAMP.gun,8);dot([H[0],H[1]+.3,H[2]+6.2],[0,0,1],7,2,RAMP.gold,2,9);for(const s of[1,-1])dot([s*5.8,H[1]+.3,H[2]+2],[s,0,.2],2,2,RAMP.gold,1,9);bx([H[0],H[1]+5.2,H[2]-1],[.8,1,4],RAMP.greyD,8);}
 if(hat==='riot'){ell([H[0],H[1]+.6,H[2]-.4],[6.8,6.2,6.6],B,8,{cut:-1});ell([H[0],H[1]-.6,H[2]-.8],[7.3,1.4,7.1],D,8);bx([H[0],H[1]+2.4,H[2]+5.6],[4.6,1.1,1],RAMP.shield,8);bx([H[0],H[1]-3.6,H[2]-4.6],[4.8,2.4,1],D,8);}
 if(t.tier>=4)for(const s of[1,-1])dot([s*6.4*bulk,ch[1]+4,ch[2]+2.4],[s*.6,0,.6],2,2,RAMP.gold,2,5);
 /* อาวุธ */
 const med=t.role==='med',snp=t.role==='snp',len=snp?25:hvy?(t.tier>=4?21:19):med?11:17;let a,b,hL,hR;
 if(gun==='aim'){const y=ch[1]+(hvy?0:3.4);a=[-2.6,y,ch[2]-1-kick];b=[-1.4,y+(kick?.6:0),ch[2]-1+len-kick];hR=[-2.4,y-1.2,ch[2]+3-kick];hL=[-.8,y-.8,ch[2]+(hvy?7:8.4)-kick];}
 if(gun==='low'){a=[-4,ch[1]-4.6,ch[2]+3];b=[-4+len*.55,ch[1]-2+len*.12,ch[2]+3.4+len*.62];hR=[-3.2,ch[1]-4.6,ch[2]+4.8];hL=[1.6,ch[1]-2.8,ch[2]+7.2];}
 if(gun==='tuck'){a=[-2,ch[1]-5,ch[2]+3.6];b=[1,ch[1]-5+len*.8,ch[2]+4.4];hR=[-2,ch[1]-3,ch[2]+4.6];hL=[1.6,ch[1]+1,ch[2]+5];}
 if(gun==='reload'){a=[-3.4,ch[1]-2,ch[2]+2.4];b=[-1,ch[1]+len*.42,ch[2]+2.4+len*.75];hR=[-3,ch[1]-2.4,ch[2]+3.8];hL=[[.6,ch[1]-1.4,ch[2]+6],[3.4,ch[1]-6,ch[2]+3],[.4,ch[1]-3.6,ch[2]+5.6],[.8,ch[1]+.2,ch[2]+6]][k];if(k===1||k===2)bx([hL[0],hL[1]-1,hL[2]+.6],[.9,1.7,.9],RAMP.gun,11);}
 if(gun==='sling'){a=[5,ch[1]-6,ch[2]-4.4];b=[-3,ch[1]+2.6+(len>19?2:0),ch[2]-8.2];hR=[-4.8,ch[1]-7.4,ch[2]+2.6];hL=[4.8,ch[1]-7.4,ch[2]+2.6];}
 if(gun==='lap'){a=[-6,hy+4.6,ch[2]+5];b=[-6+len*.86,hy+6.4,ch[2]+5.6];hR=[-3.4,hy+5.4,ch[2]+6];hL=[4,hy+6.2,ch[2]+6.2];}
 if(gun==='heal'||gun==='revive'){a=[5,ch[1]-6,ch[2]-4];b=[-3,ch[1]+2.6,ch[2]-7.8];const d=gun==='revive',w=[0,1,1.4,.6][k];hR=[-2+w*.5,d?ch[1]-9+w*2:ch[1]+1+w,ch[2]+(d?6.5:8)];hL=[2.2,d?ch[1]-8.4+w*1.6:ch[1]-1-w*.8,ch[2]+(d?6.8:7.6)];if(!d)bx([hL[0],hL[1]+.6,hL[2]+1.6],[2.2,1.7,1],RAMP.white,11),dot([hL[0],hL[1]+.6,hL[2]+2.8],[0,0,1],2,2,RAMP.red,2,11);}
 if(gun==='drop'){a=[-9,3,-4];b=[-9,5,-4+len*.8];hR=[-8,ch[1]-2,1.5];hL=[8,ch[1]+1,1];}
 if(gun==='low'&&gs){const d=gs*.7;a[2]+=d;b[2]+=d;hR[2]+=d;hL[2]+=d;}
 if(gun==='low'||gun==='aim')for(const q of[a,b,hR,hL])q[0]+=ch[0];
 if(box){hL=[ch[0]+4.6,ch[1]-6,ch[2]+8];hR=[ch[0]-4.6,ch[1]-6,ch[2]+8];}
 if(L)hL=[L[0]+ch[0],ch[1]+L[1],ch[2]+L[2]];if(R)hR=[R[0]+ch[0],ch[1]+R[1],ch[2]+R[2]];
 {
  const ax=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...ax),z=ax.map(v=>v/L);let x=[z[2],0,-z[0]];const xl=Math.hypot(...x)||1;x=x.map(v=>v/xl);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],m=[x,y,z];
  const at=(k_,u=0)=>[a[0]+z[0]*L*k_+y[0]*u,a[1]+z[1]*L*k_+y[1]*u,a[2]+z[2]*L*k_+y[2]*u],G=RAMP.gun;
  if(hvy){const big=t.tier>=4;bx(at(.3),[1.7,2.1,L*.3],G,10,m);bx(at(.78),[1.1,1.1,L*.24],G,10,m,.12);bx(at(.36,-2.9),[1.9,1.7,1.9],RAMP.greenD,10,m);if(big){bx(at(.8,1.5),[.7,.7,L*.18],G,10,m);bx(at(.1),[1.8,2.1,1.8],RAMP.greyD,10,m);}
   if(t.kind==='Fortress Gunner')bx(at(.56,.4),[4.4,3.7,.6],RAMP.shield,12,m);}
  else if(t.role==='gre'){bx(at(.14),[.95,1.5,L*.15],RAMP.wood,10,m);bx(at(.62),[1.7,1.7,L*.3],G,10,m,.12);bx(at(.4),[2.2,2.3,L*.12],RAMP.greenD,10,m);bx(at(.92),[2,2,L*.05],RAMP.gold,10,m);}
  else if(snp){bx(at(.16),[.95,1.4,L*.17],RAMP[hat==='mask'?'gun':'wood'],10,m);bx(at(.46),[.85,1,L*.16],G,10,m);bx(at(.8),[.55,.55,L*.21],G,10,m,.15);bx(at(.44,2.1),[.7,.8,2.4],G,10,m,.1);dot(at(.6,2.1),[0,0,1],1,1,[0,0,[140,220,255],[140,220,255]],2,10);}
  else{bx(at(.14),[.85,1.4,L*.15],RAMP[hat==='cap'?'wood':'gun'],10,m);bx(at(.46),[.95,1.25,L*.2],G,10,m);bx(at(.84),[.6,.6,L*.17],G,10,m,.12);bx(at(.5,-2.3),[.7,1.6,.9],G,10,m);if(!med)bx(at(.46,1.8),[.6,.6,1.1],G,10,m);}
 }
 /* แขน */
 for(const[s,h]of[[1,hL],[-1,hR]]){const sh=[s*(wd+.5)+ch[0],ch[1]+3.4,ch[2]],el=[(sh[0]+h[0])/2+s*2.2,(sh[1]+h[1])/2-2.2,(sh[2]+h[2])/2-1],g=s>0?13:14;
  cap(sh,el,2.2*bulk,1.9*bulk,B,g);cap(el,h,1.9*bulk,1.5*bulk,B,g);ell(h,[1.6,1.6,1.6],hat==='cap'||hat==='riot'?who.skin:RAMP.gun,g);
  if(med){dot([el[0]+s*1.4,(sh[1]+el[1])/2,(sh[2]+el[2])/2+1],[s,0,.5],3,3,RAMP.white,2,g);dot([el[0]+s*1.4,(sh[1]+el[1])/2,(sh[2]+el[2])/2+1],[s,0,.5],1,3,RAMP.red,2,g);}}
 if(t.kind==='Shield Guard'){const low=gun==='drop',c=low?[7,ch[1]-4,3]:free||L?[0,ch[1]-2,ch[2]-9]:gun==='lap'?[8,8,0]:[2.6,hy+(st==='cover'?5:4.5)+bob,ch[2]+8.4];bx(c,[5.6,8.6,.9],RAMP.shield,12);bx([c[0],c[1]+4.6,c[2]+1],[3.6,1,.5],RAMP.gun,12);for(const y of[-2,-5.6])bx([c[0],c[1]+y,c[2]+1.1],[4.2,1,.4],who.scarf,12);}
 if(box){const y=ch[1]-3.6,z=ch[2]+8.6;bx([ch[0],y,z],[4.9,3.7,3.5],RAMP.wood,15,null,.12);for(const o of[2.6,-2.6])bx([ch[0],y+o,z+3.5],[4.9,.7,.4],RAMP.khaki,15);bx([ch[0]+4,y,z+3.6],[.7,3.4,.4],RAMP.khaki,15);bx([ch[0]-4,y,z+3.6],[.7,3.4,.4],RAMP.khaki,15);}
 if(st==='device'){bx([.2,ch[1]-.2,ch[2]+7.6],[2,2.6,.8],RAMP.gun,15);dot([.2,ch[1]+.6,ch[2]+6.6],[0,.6,-1],2,1,[0,0,[92,255,150],[92,255,150]],2,15);cap([1.8,ch[1]+2,ch[2]+7.8],[2.2,ch[1]+7,ch[2]+7.8],.5,.5,RAMP.gun,15);}
 /* ไหล่บิดตามจังหวะก้าวและตามหัว จากนั้นหัวหันเพิ่มเองรอบคอ ตัวละครจึงไม่หมุนเป็นแท่งเดียว */
 const I3=[[1,0,0],[0,1,0],[0,0,1]],ty=tw+yaw*.24,hy_=yaw*.76+hr,hx=pitch+hp;
 const ry=(p,a,o)=>{const c=Math.cos(a),s=Math.sin(a),x=p[0]-o[0],z=p[2]-o[2];return[o[0]+x*c+z*s,p[1],o[2]-x*s+z*c];},rx=(p,a,o)=>{const c=Math.cos(a),s=Math.sin(a),y=p[1]-o[1],z=p[2]-o[2];return[p[0],o[1]+y*c-z*s,o[2]+y*s+z*c];},O=[0,0,0],neck=[H[0],H[1]-4,H[2]-.6];
 const turn_=(q,f)=>{q.a=f(q.a,0);if(q.b)q.b=f(q.b,0);if(q.n)q.n=f(q.n,1);if(q.k==='b'||q.k==='e')q.m=(q.m||I3).map(v=>f(v,1));};
 for(const q of P){const g=q.g;
  if(g>6&&g<10&&(hy_||hx))turn_(q,(p,d)=>ry(rx(p,hx,d?O:neck),hy_,d?O:neck));
  if(g>2&&ty)turn_(q,(p,d)=>ry(p,ty,d?O:hip));}
 return{P,fall};
}
/* ช่องภาพทหารสำหรับหน้าจอ UI ใช้โครงเดียวกับในสนาม วาดเมื่อเรียกครั้งแรก */
const SP=CELL,cells=new Map(),TILE_=new Uint8Array(CELL*CELL*4);
function sprite(id,d,an,f=0,look=7){const n=[id,d,an,f,look].join();let c=cells.get(n);if(c)return c;
 const{P,fall}=pose(UNITS[id],an,f,LOOK[look%5],[-.35,0,.4][look/5|0]);raster(TILE_,P,d*Math.PI/4,fall);
 c=document.createElement('canvas');c.width=c.height=CELL;const x=c.getContext('2d'),im=x.createImageData(CELL,CELL);im.data.set(TILE_);x.putImageData(im,0,0);cells.set(n,c);return c;}
function paint(cv,src,sx=0,sy=0,sw=SP,sh=SP){cv.width=sw;cv.height=sh;const g=cv.getContext('2d');g.clearRect(0,0,sw,sh);g.drawImage(src,-sx,-sy);}
function portrait(id,full){const c=el('canvas','px');if(full)paint(c,sprite(id,1,'idle'));else paint(c,sprite(id,1,'idle'),12,2,24,24);return c;}
const roleIcon=t=>t.kind==='Shield Guard'?'guard':t.role;
/* ---------- ระดับทหาร (Tier) ----------
   เพิ่มระดับใหม่ = เพิ่มหนึ่งแถว  c สีสว่าง หลัก มืด  orn ลายมุมกรอบซ้ายบน [พื้น, แสง] (อีกสามมุมกลับด้านให้เอง)
   bg ลายหลังตัวทหาร และ fx เอฟเฟกต์ ชื่อทั้งสองตรงกับ data-bg / data-fx ใน screens.css */
const TIERS={
 1:{n:'Common',c:['#d5d9dc','#8b9298','#3c4247'],bg:'plain',fx:'none',orn:['M4 4H7V7H4Z','M5 5H6V6H5Z']},
 2:{n:'Uncommon',c:['#b4e67c','#5a9c34','#24481a'],bg:'hatch',fx:'none',orn:['M3 3H11V5H5V11H3Z','M6 6H9V7H7V9H6Z']},
 3:{n:'Rare',c:['#9ccbff','#3a7bd0','#17335f'],bg:'grid',fx:'scan',orn:['M3 3H12V4H10V5H8V6H7V7H6V8H5V10H4V12H3Z','M4 4H7V5H5V7H4Z']},
 4:{n:'Epic',c:['#deb0ff','#8a45c4','#3a1a5c'],bg:'gem',fx:'pulse',orn:['M3 3H12V5H9V6H10V7H11V9H9V11H7V10H6V9H5V12H3Z','M7 7H9V9H7Z']},
 5:{n:'Legendary',c:['#ffeaa8','#dca032','#6b4310'],bg:'rays',fx:'shine',laurel:true,orn:['M3 3H12V6H10V5H9V7H8V8H7V9H5V10H6V12H3Z','M4 4H7V5H5V7H4ZM9 3H11V4H9ZM3 9H4V11H3Z']}
};
/* ระดับที่ยังไม่มีแถวใช้หน้าตาของระดับสูงสุดที่มี */
const tierOf=n=>TIERS[n]||TIERS[Math.max(...Object.keys(TIERS))];
function tierFrame({c:[l,m,d],orn}){
 const p=(f,q)=>`<path fill="${f}" fill-rule="evenodd" d="${q}"/>`,IN='M4 3H28V4H29V28H28V29H4V28H3V4H4Z',o=p(m,orn[0])+p(l,orn[1]);
 return`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" shape-rendering="crispEdges">${p('#08090b','M3 0H29V1H30V2H31V3H32V29H31V30H30V31H29V32H3V31H2V30H1V29H0V3H1V2H2V1H3Z'+IN)}${p(m,'M3 1H29V2H30V3H31V29H30V30H29V31H3V30H2V29H1V3H2V2H3Z'+IN)}${p(l,'M3 1H29V2H3ZM1 3H2V29H1Z')}${p(d,'M3 30H29V31H3ZM30 3H31V29H30Z')}${o}<g transform="matrix(-1 0 0 1 32 0)">${o}</g><g transform="matrix(1 0 0 -1 0 32)">${o}</g><g transform="matrix(-1 0 0 -1 32 32)">${o}</g></svg>`)}")`;
}
for(const k in TIERS)TIERS[k].frame=tierFrame(TIERS[k]);
function tierStyle(e,n){const t=tierOf(n);t.c.forEach((c,i)=>e.style.setProperty('--t'+(i+1),c));e.style.setProperty('--tf',t.frame);e.dataset.bg=t.bg;e.dataset.fx=t.fx;return e;}
/* ช่อมะกอกหลังตัวทหาร */
function laurel(){
 const c=el('canvas','px laurel');c.width=c.height=48;const g=c.getContext('2d');
 for(const[col,o]of[['#6b4310',1],['#c48f34',0]])g.drawImage(layer(48,col,q=>{for(const s of[-1,1])for(let i=0;i<8;i++){const a=.35+i*.3,x=24+s*Math.sin(a)*20,y=24+Math.cos(a)*20+o;for(const k of[-.75,.75]){q.beginPath();q.ellipse(x+s*k*2,y,2.5,.95,s*(Math.PI/2-a+k),0,7);q.fill();}}}),0,0);
 return c;
}
/* ค่าที่แสดงบนการ์ดและแผงข้อมูล: [ชื่อค่าใน UNITS, ไอคอน, ป้าย, รูปแบบ] ตัวเลขอ่านจาก UNITS เสมอ */
const STATS=[
 ['hp','heart','พลังชีวิต'],['dps','attack','ดาเมจ/วินาที',v=>+v.toFixed(1)],['rps','rate','นัด/วินาที'],['rng','range','ระยะยิง'],
 ['spd','speed','ความเร็ว',v=>+(v/PACE).toFixed(1)],['def','shield','ลดดาเมจ',v=>+(v*100).toFixed(1)+'%'],['mag','ammo','กระสุน'],['cost','coin','ราคา'],['heal','med','รักษา/วินาที']];
const statText=(s,v)=>String(s[3]?s[3](v):v);
function soldierCard(t){
 const T=tierOf(t.tier),cv=portrait(t.id,true);
 const e=tierStyle(el('button','tcard',
  el('span','tb',`TIER ${t.tier}`),
  el('span','art',T.laurel&&laurel(),cv,el('small','',t.code)),
  el('strong','',t.name),el('span','who',icon(roleIcon(t)),`${t.kind} · ${t.team}`),
  el('span','nums',...STATS.filter(s=>s[0]!=='heal').map(s=>{const b=el('span',s[0],icon(s[1]),el('b','',statText(s,t[s[0]])));b.title=s[2];return b;})),
  el('span','pas',icon('star'),passiveOf(t).n),el('span','rar',T.n)),t.tier);
 e.setAttribute('aria-label',`${t.name} ${t.kind} Tier ${t.tier} ${T.n} ${ROLE[t.role]} ทีม ${t.team}`);e.setAttribute('aria-pressed','false');
 e.onclick=()=>{openInfo(t.id,null,{e,cv});sfx('select');};return e;
}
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
const U={uHalf:{value:new THREE.Vector2(60,90)},uTime:{value:0},uFree:{value:0},uPxH:{value:1},uBarMin:{value:0},uCloud:{value:null},uSee:{value:null},uEye:{value:camera.position},uSun:{value:new THREE.Vector3()},uShadow:{value:null},uShadowM:{value:sun.shadow.matrix}};
{const n=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const v=vn(x/32,y/32,4)*.55+vn(x/16,y/16,8)*.3+vn(x/6.4,y/6.4,20)*.15,i=(y*128+x)*4;n[i]=n[i+1]=n[i+2]=v*255;n[i+3]=255;}
 const t=new THREE.DataTexture(n,128,128,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uCloud.value=t;}
const G_CLOUD=`uniform vec2 uHalf;uniform sampler2D uCloud;uniform float uTime;
float field(vec2 p){return max(abs(p.x)-uHalf.x,abs(p.y)-uHalf.y);}
float cloudK(vec3 p){float n=texture2D(uCloud,p.xz*.0036+vec2(uTime*.0022,uTime*.0012)).r;return 1.-smoothstep(.5,.64,n)*mix(.1,.72,smoothstep(-6.,16.,field(p.xz)));}`;
function toTex(c,repeat){const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
/* fade: เจาะส่วนที่บังทหาร จุดเกิด หรือจุดภารกิจ (uSee)  uEye = ตำแหน่งกล้อง เพราะ r128 ไม่ส่ง cameraPosition ให้วัสดุ Lambert
   vox: กล่องของฉาก ลายพิกเซลคิดจากตำแหน่งบนกล่อง ขอบบนมีเส้นสว่าง */
function patch(m,fade,vox){
 if(vox)m.extensions={derivatives:true};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uTime:U.uTime,uCloud:U.uCloud,uFree:U.uFree,uHalf:U.uHalf,uSee:U.uSee,uEye:U.uEye});
  s.vertexShader=vox?'varying vec3 vWp,vB,vBs,vBn;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vBs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vB=position*vBs;vBn=normal;')
   :'attribute float sway;uniform float uTime;varying vec3 vWp;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   if(sway>0.)transformed+=vec3(sin(uTime*1.5+position.x*.31+position.z*.23),sin(uTime*2.3+position.x*.7)*.35,cos(uTime*1.2+position.z*.37))*sway;
   if(sway<0.)transformed.z+=sin(uTime*5.5-position.x*1.7+position.y*.4)*-sway;`)
   .replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vWp;uniform float uFree;uniform sampler2D uSee;uniform vec3 uEye;\n'+(vox?'varying vec3 vB,vBs,vBn;\n':'')+G_CLOUD+s.fragmentShader.replace(/\( gl_FrontFacing \)/g,'true').replace('getShadowMask()','(getShadowMask()*cloudK(vWp))')
   .replace('#include <clipping_planes_fragment>',fade?`#include <clipping_planes_fragment>
   if(uFree<1.&&vWp.y>3.4&&uEye.y>vWp.y){vec3 h=uEye+(vWp-uEye)*(uEye.y-1.5)/(uEye.y-vWp.y);
    float k=texture2D(uSee,h.xz/320.+.5).r*.96;vec2 g=mod(floor(gl_FragCoord.xy),4.);
    float b=mod(g.x*2.+g.y*3.+floor(g.y*.5)*g.x,4.)*.25+mod(g.x+g.y*2.,4.)*.0625+.03;if(b<k*(1.-uFree))discard;}`:'#include <clipping_planes_fragment>')
   .replace('#include <color_fragment>',vox?`#include <color_fragment>
   {vec3 q=vB+vBs*.5;vec3 n=abs(vBn);vec2 f=n.y>.5?q.xz:n.x>.5?q.zy:q.xy,w=fwidth(f)*8.;float near=1.-smoothstep(.45,1.3,max(w.x,w.y));
    vec2 p=floor(f*8.);float a=fract(sin(dot(p,vec2(12.98,78.23))+dot(vBs,vec3(3.1,7.7,1.3)))*43758.55),c=fract(sin(dot(floor(p/5.),vec2(39.3,11.1))+vBs.x*5.)*24634.6);
    float s=1.+near*((a-.5)*.2+(c-.5)*.14);if(n.y<.5){float t=vBs.y-q.y;s*=mix(.8,1.,smoothstep(0.,1.4,q.y))*(1.+near*.34*step(t,.125));}else s*=1.+near*.16*step(min(min(f.x,f.y),min((n.y>.5?vBs.x:vBs.x)-f.x,vBs.z-f.y)),.125);
    diffuseColor.rgb*=s;}`:'#include <color_fragment>');};
 m.customProgramCacheKey=()=>'hd'+(fade|0)+(vox?'v':'');return m;
}
const MATS={};
{for(const k in TILE)MATS[k]={map:toTex(TILE[k].canvas(),true)};MATS.cut={map:toTex(AT.canvas()),alphaTest:.5,side:THREE.DoubleSide};}
const matCache={};
const material=(k,fade)=>matCache[k+fade]||(matCache[k+fade]=patch(new THREE.MeshLambertMaterial({vertexColors:true,...MATS[k]}),fade));
const cutDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:MATS.cut.map,alphaTest:.5,side:THREE.DoubleSide});
/* ---------- ตัวสร้างโมเดล: รวมทุกชิ้นที่ใช้วัสดุเดียวกันเป็น mesh เดียว ---------- */
const lin=h=>rgb(h).map(v=>Math.pow(v/255,2.2)),WHITE=[1,1,1];
const contacts=[],halos=[],shafts=[];
let tint=null,groundMat=null; /* สีคูณต่อวัสดุของแผนที่ที่กำลังสร้าง และวัสดุพื้นของแผนที่นั้น */
class Build{
 constructor(fade){this.fade=fade;this.b={};this.m=new THREE.Matrix4();this.st=[];}
 at(x,z,rot,fn,y=0){this.st.push(this.m);this.m=this.m.clone().multiply(new THREE.Matrix4().makeRotationY(rot)).setPosition(new THREE.Vector3(x,y,z).applyMatrix4(this.m));fn();this.m=this.st.pop();return this;}
 map(x,y,rot,fn,h=0){return this.at(x-60,90-y,rot,fn,h);}
 quad(k,P,uv,col,n,sway){
  const T_=tint&&tint[k],b=this.b[k]||(this.b[k]={p:[],n:[],u:[],c:[],s:[],i:[]}),o=b.p.length/3,v=P.map(p=>new THREE.Vector3(...p).applyMatrix4(this.m));
  const N=n?new THREE.Vector3(...n).transformDirection(this.m):v[1].clone().sub(v[0]).cross(v[3].clone().sub(v[0])).normalize();
  for(let i=0;i<4;i++){const c=Array.isArray(col[0])?col[i]:col;b.p.push(v[i].x,v[i].y,v[i].z);b.n.push(N.x,N.y,N.z);b.u.push(uv[i][0],uv[i][1]);if(T_)b.c.push(c[0]*T_[0],c[1]*T_[1],c[2]*T_[2]);else b.c.push(c[0],c[1],c[2]);b.s.push(sway?sway[i]:0);}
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
   const m=new THREE.Mesh(g,k==='ground'?groundMat:material(k,this.fade));m.castShadow=!this.noshadow;m.receiveShadow=true;if(k==='cut')m.customDepthMaterial=cutDepth;parent.add(m);}this.b={};return parent;}
}
const lampAt=(b,x,y,z,size,color,blink=0)=>{const v=new THREE.Vector3(x,y,z).applyMatrix4(b.m);halos.push([v.x,v.y,v.z,size,...lin(color),blink]);};
/* ---------- ชิ้นส่วนฉาก ---------- */
function bag(b,x,y,z,ry=0,w=1.9){const c=Math.cos(ry),s=Math.sin(ry),uv=b.uv('bag'),R=[[-w/2,.6],[-w/2+.24,1],[w/2-.24,1],[w/2,.6]],N=6,k=.82+rnd()*.3,P=(u,r,a)=>{const A=Math.sin(a)*.42*r+.4,B=Math.cos(a)*.56*r;return[x+u*c+B*s,y+Math.max(0,A),z-u*s+B*c];};
 for(let i=0;i<3;i++)for(let j=0;j<N;j++){const a=j/N*Math.PI*2-.3,e=(j+1)/N*Math.PI*2-.3;if(Math.sin((a+e)/2)<-.7)continue;const u0=mix(uv[0][0],uv[1][0],i/3),u1=mix(uv[0][0],uv[1][0],(i+1)/3),v=t=>mix(uv[0][1],uv[2][1],(Math.sin(t)+1)/2),l=k*(.66+.42*Math.max(-.5,Math.sin((a+e)/2)));b.quad('cut',[P(R[i][0],R[i][1],a),P(R[i+1][0],R[i+1][1],a),P(R[i+1][0],R[i+1][1],e),P(R[i][0],R[i][1],e)],[[u0,v(a)],[u1,v(a)],[u1,v(e)],[u0,v(e)]],[l,l*.97,l*.92]);}
 for(const u of[0,3]){const q_=j=>P(R[u][0],.6,j/4*Math.PI*2+.4),n=[u?c:-c,0,u?-s:s];b.quad('cut',[q_(0),q_(1),q_(2),q_(3)],uv,[k*.8,k*.76,k*.7],n);}}
function flagpole(b,x,z,y,h,n){b.bar([x,y,z],[x,y+h,z],.13,'metal');const uv=b.uv(n),N=7,w=4.6,H=2.9;for(let i=0;i<N;i++){const a=i/N,c=(i+1)/N,u=mix(uv[0][0],uv[1][0],a),v=mix(uv[0][0],uv[1][0],c);b.quad('cut',[[x+.1+w*a,y+h-H,z],[x+.1+w*c,y+h-H,z],[x+.1+w*c,y+h,z],[x+.1+w*a,y+h,z]],[[u,uv[0][1]],[v,uv[0][1]],[v,uv[2][1]],[u,uv[2][1]]],[1.15,1.1,1],[-.3,.7,.6],[-a*.7,-c*.7,-c*.7,-a*.7]);}}
function truck(b,o={}){/* หัวรถไปทาง −z ขนาดฐาน 4×7 */
 const g='#a9b07c';for(const z of[-2.3,1.2,2.8])for(const x of[-1.85,1.85])b.at(x,z,0,()=>{const r=.85;for(let i=0;i<10;i++){const a=i/10*6.283,c=(i+1)/10*6.283,Y=t=>r+Math.sin(t)*r,Z=t=>Math.cos(t)*r,uv=b.uv('tread'),q_=[[-.35,Y(a),Z(a)],[.35,Y(a),Z(a)],[.35,Y(c),Z(c)],[-.35,Y(c),Z(c)]].reverse();b.quad('cut',q_,uv,[.9,.9,.9]);}const uv=b.uv('tire');b.quad('cut',[[.36,0,r],[.36,0,-r],[.36,2*r,-r],[.36,2*r,r]],uv,WHITE);b.quad('cut',[[-.36,0,-r],[-.36,0,r],[-.36,2*r,r],[-.36,2*r,-r]],uv,WHITE);});
 b.box('metal',0,0,3.1,6.9,1,.5,{c:'#5e6552',nocon:true,ground:false});b.pbox('grille',0,-2.75,3.5,1.5,1.4,1.5,{names:{r:'cabside',l:'cabside',b:'grille',f:'dark',t:'vent'},nocon:true});
 b.pbox('cabside',0,-1.35,3.5,1.6,1.4,2.6,{names:{b:'wind',f:'wind',t:'ammo2'},nocon:true});b.box('metal',0,1.55,3.8,3.9,1.5,.9,{c:g,nocon:true,ground:false,top:'wood'});for(const x of[-1.9,1.9])b.dec('hazard',x*1.01,1.5,1.55,x>0?Math.PI/2:-Math.PI/2,{w:3.8,h:.35});
 if(o.open){b.at(-.8,.8,0,()=>b.pbox('ammo',0,0,1.5,1.5,2.4,1.5));b.at(.8,1.2,.1,()=>b.pbox('crate',0,0,1.4,1.4,2.4,1.4));b.cyl('barrelR',-.7,2.6,.6,1.6,2.4);b.cyl('barrelT',.7,2.7,.6,1.6,2.4);}
 else{const n=6,P=i=>{const a=Math.PI*i/n;return[-Math.cos(a)*1.9,2.4+Math.sin(a)*1.75];},f=PX/T;for(let i=0;i<n;i++){const A=P(i),B=P(i+1),c=lin('#b9b98a');b.quad('cloth',[[A[0],A[1],3.45],[B[0],B[1],3.45],[B[0],B[1],-.4],[A[0],A[1],-.4]].reverse(),[[0,i*f],[0,(i+1)*f],[3.8*f,(i+1)*f],[3.8*f,i*f]].reverse(),c);for(const z of[-.4,1.5,3.45])b.bar([A[0],A[1]+.04,z],[B[0],B[1]+.04,z],.09,'metal','#7c8464');for(const s of[-.38,3.4])b.quad('cloth',s>0?[[A[0],2.4,s],[B[0],2.4,s],[B[0],B[1],s],[A[0],A[1],s]]:[[B[0],2.4,s],[A[0],2.4,s],[A[0],A[1],s],[B[0],B[1],s]],[[0,0],[f,0],[f,f],[0,f]],c.map(v=>v*.6));}b.dec('signStar',-1.96,2.5,1.5,-Math.PI/2,{w:1.4,h:1.4});b.dec('signStar',1.96,2.5,1.5,Math.PI/2,{w:1.4,h:1.4});}
 b.dec('white',-1.25,1.9,-3.53,Math.PI,{w:.4,h:.4,c:[4,3.2,2]});b.dec('white',1.25,1.9,-3.53,Math.PI,{w:.4,h:.4,c:[4,3.2,2]});b.dec('white',-1.3,1.6,3.56,0,{w:.4,h:.3,c:[3,.4,.2]});b.dec('white',1.3,1.6,3.56,0,{w:.4,h:.3,c:[3,.4,.2]});if(!o.nocon)b.contact(0,0,1.9,3.4,3);}
function rack(b){b.box('wood',0,0,4.4,.4,0,3.4,{rot:true});b.dec('tools',0,.9,.24,0);b.dec('tools',0,.9,-.24,Math.PI);b.pbox('crate',-1,1,1.4,1.2,0,1);b.pbox('blue',1,1,1.4,1.2,0,1.2);}
let land=null,lands={};
/* ผิวน้ำหลากที่ท่าข้าม */
const FLOOD=toTex(new Pix(64,64).fill((x,y)=>{const k=((y+(vn(x/9,y/16,7)*7|0))%16<2)&&h2(x>>4,y>>3)<.6;return k?[176,222,226]:vn(x/10,y/10,6)>.55?[62,142,160]:[48,122,144];}).canvas());FLOOD.wrapS=FLOOD.wrapT=THREE.RepeatWrapping;
/* ================= ฉาก =================
   ผังมาจาก sim.js รูปทรงของแต่ละชิ้นพอร์ตจาก steel_onslaught_maps/src (view.js, terrain.js) โดยคงสูตรและ seed เดิม
   ข้างในใช้แกนของไฟล์ต้นทาง: u = แนวยาวจากฝ่ายบุกไปฝ่ายป้องกัน, v = แนวขวาง มุม 0,0 อยู่ขอบสนาม แล้วหมุน 90° ตอนเก็บกล่องให้ตรงกับ W()
   ทุกอย่างเป็นภาพ ไม่มีผลต่อกติกา การชนอยู่ใน PIECES ของ sim.js */
const TOP=2.4; /* ความสูงที่มองเห็นของที่สูง ไม่มีผลต่อกติกา */
let GX=120,GZ=152; /* ครึ่งขนาดของพื้นที่มีฉาก เปลี่ยนตามแผนที่ */
/* ทะเบียน asset: ชื่อ หมวด แผนที่ที่ใช้ ฐานที่ออกแบบ (ม.) การชน แท็ก
   ทุกชิ้น: 1 หน่วย = 1 ม., จุดหมุนอยู่กลางฐาน, รายละเอียดสองระดับ (ชิ้นใหญ่เห็นเสมอ ชิ้นเล็กซ่อนเมื่อไกล), รูปทรงอยู่ใน SCENERY.A */
const ASSETS=(()=>{
 const D='desert',C_='city',F='forest',P='port',o={},add=(id,name,category,maps,size,collisionProfile,tags,extra={})=>o[id]=Object.freeze({id,name,category,mapCompatibility:maps,size,scale:1,pivot:'base-center',collisionProfile,lodProfile:'chunk48',destructible:/[WC]/.test(collisionProfile),damageVariants:DAMAGE,tags,...extra});
 add('radar','ซากสถานีเรดาร์','landmark',[D],[12,9],'W',['military','ruin']);add('antenna','เสาอากาศ','structure',[D],[4,4],'W',['military','tall']);
 add('command','ศูนย์บัญชาการ','building',[D,C_,F,P],[14,10],'W',['military']);add('sandwall','กำแพงข้างจุดกลาง','barrier',[D],[10,2],'W',['evo'],{evolves:'COVER'});
 add('tower','หอสังเกตการณ์','structure',[D,F],[5,5],'W',['military','tall']);add('rock','หินผา','nature',[D,F],[8,7],'W',['natural']);add('bunker','บังเกอร์','building',[D],[9,7],'W',['military']);add('ruin','ซากอาคารดิน','ruin',[D],[11,8],'W',['ruin']);
 add('wreck','ซากรถบรรทุก','vehicle',[D],[7,4],'C',['wreck']);add('tank','ซากรถถัง','vehicle',[D],[7,4],'C',['wreck','military']);add('containers','ตู้คู่','container',[D,P],[8,5],'C',['cargo']);add('watertank','ถังน้ำ','structure',[D],[6,6],'W',['utility']);add('well','บ่อน้ำ','water',[D],[5,5],'T',['utility']);
 add('generator','เครื่องปั่นไฟ','prop',[D,P],[4,3],'C',['utility']);add('crates','กองลัง','prop',[D,C_,F],[5,4],'C',['cargo']);add('sandbags','แนวกระสอบทราย','barrier',[D,C_,F,P],[2,8],'WC',['military']);add('barricade','แนวกั้น','barrier',[D,C_,F,P],[2,7],'WC',['military']);add('tent','เต็นท์สนาม','building',[D,F],[8,6],'W',['military']);
 add('apartment','อพาร์ตเมนต์','building',[C_,P],[11,10],'W',['tall','modular'],{evolves:'COVER',modules:['ชั้นผนังพร้อมหน้าต่าง','พื้นชั้น','ชั้นบนที่พัง','ถังน้ำ','ทางเข้า'],floors:[3,6]});add('commercial','อาคารพาณิชย์','building',[C_],[11,10],'W',['tall','modular'],{modules:['แกนกระจก','พื้นชั้น','เสา','กระจกแตก','งานระบบหลังคา'],floors:[4,11]});
 add('garage','อาคารจอดรถ','building',[C_],[13,12],'W',['tall','modular'],{modules:['เสา','พื้นชั้น','ราวกันตก','รถค้าง'],floors:[3,3]});add('shop','ร้านค้า','building',[C_],[10,8],'W',['modular']);add('utility','อาคารไฟฟ้า','building',[C_],[9,5],'W',['utility']);add('collapsed','ตึกถล่ม','ruin',[C_],[12,9],'W',['ruin']);
 add('plaza','ลานจัตุรัส','ground',[C_],[24,24],'N',['landmark']);add('fountain','น้ำพุ','water',[C_],[6,6],'T',['landmark']);add('canal','คลอง','water',[C_],[128,10],'T',['water']);add('car','รถยนต์ร้าง','vehicle',[C_],[5,2.6],'C',['wreck']);add('roadblock','แท่งกั้นถนน','barrier',[C_],[2,4],'C',['road']);add('barrier','แนวกั้นคอนกรีต','barrier',[C_,P],[2,5],'C',['road']);
 add('rubble','กองซาก','ruin',[C_],[5,4],'C',['ruin']);add('stall','แผงตลาด','prop',[C_],[5,3],'C',['market']);
 add('river','แม่น้ำ','water',[F],[9,4.6],'T',['water']);add('bridge','สะพานใหญ่','structure',[F],[20,12],'N',['landmark']);add('ford','ท่าข้าม','ground',[F],[14,11],'N',['water']);add('thicket','ดงไม้','nature',[F],[9,8],'W',['natural','evo'],{evolves:'COVER'});add('log','ท่อนซุง','prop',[F],[9,2.4],'C',['natural']);add('cabin','กระท่อม','building',[F],[9,7],'W',['wood']);
 add('shelter','เพิงเก็บของ','building',[F],[9,6],'W',['wood']);add('logging','โรงเลื่อยร้าง','building',[F],[16,11],'W',['wood','landmark']);
 add('gantry','เครนยกตู้','landmark',[P],[12,8],'W',['tall','industrial']);add('containerRow','แถวตู้สินค้า','container',[P],[20,6],'W',['cargo','evo','modular'],{evolves:null,modules:['ตู้ 6.4 ม. ซ้อน 1–3 ชั้น']});add('warehouse','โกดัง','building',[P],[18,13],'W',['industrial','large','backdrop']);add('control','หอควบคุมท่าเรือ','landmark',[P],[9,9],'W',['tall']);
 add('fueltank','ถังเชื้อเพลิง','structure',[P],[9,9],'W',['industrial']);add('forklift','รถยก','vehicle',[P],[5,3],'C',['industrial']);add('pallets','พาเลทสินค้า','prop',[P],[6,5],'C',['cargo']);add('pipes','กองท่อ','prop',[P],[10,3],'C',['industrial']);add('sea','ทะเล','water',[P],[192,14],'T',['water']);
 add('checkpoint','ด่านตรวจ','prop',[D,C_,F,P],[10,10],'N',['escort']);
 return o;
})();
const SCENERY=(()=>{
const TH={
 desert:{base:'#d9b378',noise:['#cfa86c','#e3c088','#c99f66','#dcb880'],road:'#a98558',track:'#bd975f',wall:'#c9a067',dark:'#8a6a45',rock:'#a5623f',rock2:'#8a4e34',rim:'#d2aa70',map:'#8a7048'},
 city:{base:'#77756f',noise:['#6d6b66','#83817a','#65635e','#8b877e'],road:'#45464a',wall:'#a8a39a',dark:'#595752',rock:'#86827a',rock2:'#6c6963',rim:'#6b6a65',map:'#3c4146'},
 forest:{base:'#58733a',noise:['#4d6833','#647f42','#45602e','#6d8747'],road:'#8f7248',track:'#806a43',wall:'#8a6238',dark:'#5a3f26',rock:'#7d8178',rock2:'#62665f',rim:'#47602f',map:'#2f3d27'},
 port:{base:'#8e9296',noise:['#868a8e','#979b9f','#7f8388','#a0a3a6'],road:'#53575d',wall:'#9aa3ab',dark:'#4c535b',rock:'#77736c',rock2:'#5f5b55',rim:'#6f7276',map:'#3c4146'}};
/* ตัวละครในเกมสูงราว 5 หน่วย ผังออกแบบไว้สำหรับคนสูง 2.2 ม. จึงยืดความสูงของฉาก ฐานไม่เปลี่ยน */
const SY=1.5,TALL={river:1,ford:1,bridge:1,plaza:1,canal:1,rock:1.35,thicket:1.35,apartment:1.35,commercial:1.35,garage:1.5,gantry:1.25,control:1.25,antenna:1.2,sandbags:2,crates:1.35,containers:1.25,car:1.6,wreck:1.4,tank:1.4,log:2,roadblock:1.7,barrier:1.9,stall:1.6,rubble:1.8,pallets:1.7,pipes:1.3,forklift:1.3,generator:1.4,sandwall:1.7,barricade:2.4,checkpoint:1.4};
const TEAM_C=['#2f6fd6','#d6453a'],TAU=Math.PI*2,GLOW={'#ffe7a0':[5,0],'#fff0b0':[6,0],'#ff9a2e':[7,0],'#ff4a33':[4,1],'#ff5533':[4,1],'#e8cf8a':[3.5,0]};
function rng(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};}
const pick=(R,a)=>a[R()*a.length|0];
function inside(o,u,v,pad=0){const c=Math.cos(o.r),s=Math.sin(o.r),x=u-o.u,y=v-o.v;return Math.abs(x*c+y*s)<=o.w/2+pad&&Math.abs(-x*s+y*c)<=o.d/2+pad;}
let M,T,TR=null,H=()=>0,late=false,soft=0,sink=null;
/* แปลงผังปัจจุบันของ sim.js กลับเป็นแกน u,v */
function model(){
 const U_=FIELD.y1-FIELD.y0,V=FIELD.x1-FIELD.x0,p=(x,y)=>[y-FIELD.y0,x-FIELD.x0],q=(x,y,w,d,r)=>({u:y-FIELD.y0,v:x-FIELD.x0,w,d,r:Math.PI/2-r}),K={W:'wall',C:'cover',T:'water',N:'none',WC:'evo',WX:'evo'};
 return{id:MAP.id,mission:MAP.type,U:U_,V,river:MAP.id==='forest'?v=>U_/2+7*Math.sin((v-V/2)/16):null,A:p(POINTS[0].x,POINTS[0].y),B:p(POINTS[1].x,POINTS[1].y),sec:SIDES.map(s=>p(s.x,s.y)),
  spawn:['att','def'].map(s=>({u:SPAWN[s][2]-FIELD.y0,v:SPAWN[s][0]-FIELD.x0,w:18,d:18})),highs:MAP.highs.map(h=>q(...h)),roads:MAP.roads.map(([kind,w,pts],i)=>({kind,w,pts:pts.map(a=>p(...a)),main:!i})),
  items:MAP.items.map(o=>({...q(o.x,o.y,o.w,o.d,o.r),t:o.t,k:K[o.b],s:o.s,h:o.h||undefined,label:o.label}))};
}
/* กล่องหนึ่งใบ: x, z ในแกนต้นทาง y คือก้นกล่อง เก็บเป็นพิกัดฉากของเกม */
function box(x,y,z,w,h,d,c,ry=0){if(c.length<5)c='#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3];sink.push({x:z,y,z:-x,w,h,d,c,ry:ry+Math.PI/2,soft,i:-1});const g=GLOW[c];if(g&&w<3)halos.push([z,y+h/2,-x,g[0],...lin(c),g[1]]);}
const LOOSE=new Set(['rock','thicket','sandbags','barricade','rubble','crates']);
/* ตัวช่วยวางกล่องตามแกนของชิ้น: (a, สูงจากพื้น, b, กว้าง, สูง, ลึก, สี, หมุน) ของกองวางตามพื้นทีละกล่อง อาคารวางบนพื้นที่ปรับเรียบ */
function at(o){const cs=Math.cos(o.r),sn=Math.sin(o.r),ox=o.u-M.U/2,oz=o.v-M.V/2,sy=TALL[o.t]||SY,loose=LOOSE.has(o.t),wet=o.t==='river'||o.t==='ford',base=!TR?0:wet?TR.river:o.t==='bridge'?0:H(o.u,o.v);
 return(a,y,b,w,h,d,c,r=0)=>{const x=ox+a*cs-b*sn,z=oz+a*sn+b*cs,g=loose?H(x+M.U/2,z+M.V/2):base,s=TR&&y===0&&o.t!=='river'?(o.t==='bridge'?2.4:.9):0;box(x,g+y*sy-s,z,w,h*sy+s,d,c,-(o.r+r));};}
/* ---------- รูปทรงของแต่ละชิ้น: o = ชิ้นในผัง, R = ลำดับสุ่มของชิ้น, B = ตัววางกล่อง ---------- */
function house(o,R,B,h,wall,roof,opt={}){const{w,d}=o;B(0,0,0,w,h,d,wall);B(0,h,0,w+.4,.5,d+.4,roof);
 for(let y=1.2;y<h-1;y+=2.8){for(let a=-w/2+1.4;a<w/2-.8;a+=2.4){B(a,y,d/2,1,1.3,.15,'#2b3138');B(a,y,-d/2,1,1.3,.15,'#2b3138')}for(let b=-d/2+1.4;b<d/2-.8;b+=2.4){B(w/2,y,b,.15,1.3,1,'#2b3138');B(-w/2,y,b,.15,1.3,1,'#2b3138')}}
 B(w*.18,0,d/2+.05,1.6,2.3,.2,'#3a2b1f');if(opt.parapet){B(0,h+.5,d/2,w,.6,.3,wall);B(0,h+.5,-d/2,w,.6,.3,wall);B(w/2,h+.5,0,.3,.6,d,wall);B(-w/2,h+.5,0,.3,.6,d,wall)}}
function ruinWalls(o,R,B,h,c,floor){const{w,d}=o;B(0,0,0,w,.3,d,floor);for(const[len,fx]of[[w,(t,y,hh,l)=>B(t,y,-d/2+.35,l,hh,.7,c)],[w,(t,y,hh,l)=>B(t,y,d/2-.35,l,hh,.7,c)],[d,(t,y,hh,l)=>B(-w/2+.35,y,t,.7,hh,l,c)],[d,(t,y,hh,l)=>B(w/2-.35,y,t,.7,hh,l,c)]])for(let t=-len/2+.7;t<len/2;t+=1.4){const hh=1+R()*R()*h;fx(t,0,hh,1.4)}
 for(let i=0;i<14;i++)B((R()-.5)*w*.8,.2,(R()-.5)*d*.8,.5+R()*1.6,.3+R()*1.1,.5+R()*1.6,pick(R,[c,floor,'#6f5a47']),R()*3)}
function apartment(o,R,B){if(o.k==='evo'&&late){ruinWalls(o,R,B,.7,'#a8937c','#66625c');A.rubble({...o,w:o.w*.8,d:o.d*.8},R,B);return}const floors=o.h||4,w=o.w,d=o.d,c=pick(R,['#a9a298','#b59d88','#8f969c','#a8937c','#c0b6a6','#8e7f73']);
 for(let f=0;f<floors;f++){const top=f===floors-1,y=f*3;
  if(!top){B(0,y,0,w,2.7,d,c);B(0,y+2.7,0,w+.5,.3,d+.5,'#66625c');for(let a=-w/2+1.3;a<w/2-.8;a+=2.2)for(const s of[-1,1]){const br=R()<.25;B(a,y+.7,s*d/2,1.1,1.4,.16,br?'#14161a':'#38485a');if(R()<.12)B(a,y+.4,s*(d/2+.5),1.5,.2,1,'#55524d')}for(let b=-d/2+1.3;b<d/2-.8;b+=2.2)for(const s of[-1,1])B(s*w/2,y+.7,b,.16,1.4,1.1,R()<.25?'#14161a':'#38485a')}
  else{for(let a=-w/2+.5;a<w/2;a+=1)for(const s of[-1,1])B(a,y,s*(d/2-.25),1,R()*R()*3,.5,c);for(let b=-d/2+.5;b<d/2;b+=1)for(const s of[-1,1])B(s*(w/2-.25),y,b,.5,R()*R()*3,1,c);
   if(R()<.7){B(-w*.2,y,-d*.15,2.6,1,2.6,'#4c4a47');B(-w*.2,y+1,-d*.15,2.2,2,2.2,'#7a6a55');B(-w*.2,y+3,-d*.15,2.4,.2,2.4,'#59503f')}B(w*.22,y,d*.2,1.6,1.1,1.2,'#9aa0a3')}}
 B(0,0,d/2+.1,2,2.4,.3,'#2a2622')}
function shop(o,R,B){house(o,R,B,4.2,pick(R,['#b9a58c','#9aa49c','#b08a78']),'#55524d',{parapet:1});const c=pick(R,['#a5433a','#3d6e8c','#9b7d2f','#4e7a4a']);for(let a=-o.w/2+.6,i=0;a<o.w/2-.4;a+=1.2,i++)B(a,2.5,o.d/2+.8,1.2,.2,1.6,i%2?c:'#d8d2c4');B(0,3.3,o.d/2+.15,o.w*.6,.8,.2,'#2d2b28')}
const FLAG=(o,B,c,a,b,h=8)=>{B(a,0,b,.25,h,.25,'#d8d8d8');B(a+1.2,h-1.6,b,2.2,1.4,.12,c)};
const sideC=o=>o.u<M.U/2?TEAM_C[0]:TEAM_C[1];
const A={
 rock(o,R,B){for(let a=-o.w/2+1;a<o.w/2;a+=2)for(let b=-o.d/2+1;b<o.d/2;b+=2){const q=1-((a/o.w*2)**2+(b/o.d*2)**2)*.45,h=Math.max(1,q*Math.min(o.w,o.d)*.6*(.6+R()*.6));B(a,0,b,2.1,h,2.1,R()<.5?T.rock:T.rock2);if(R()<.5)B(a,h,b,1.3,.5+R(),1.3,T.rock)}},
 command(o,R,B){const{w,d}=o;house(o,R,B,4.5,T.wall,T.dark,{parapet:1});B(-w*.18,5,-d*.12,w*.5,3,d*.55,T.wall);B(-w*.18,8,-d*.12,w*.5+.5,.4,d*.55+.5,T.dark);for(let a=-w*.36;a<0;a+=1.8)B(a,6,-d*.12+d*.28,1,1.2,.15,'#2b3138');B(w*.28,5,d*.2,2.4,1.2,1.8,'#777f86');B(-w*.3,8.4,-d*.2,.2,4,.2,'#444');FLAG(o,(a,y,b,...r)=>B(a,y+4.5,b,...r),sideC(o),w*.38,-d*.35,6)},
 radar(o,R,B){ruinWalls(o,R,B,4.5,T.wall,'#8d7452');B(-2,0,-1,3,6,3,T.dark);B(-2,6,-1,1,2,1,'#666');for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){const r=Math.hypot(i,k);if(r<=3.2&&!(i>1&&k<-1))B(-2+i*1.1,7.6+r*r*.18,-1+k*1.1,1.1,.4,1.1,'#b9b7ae')}B(-2,9,-1,.3,2.4,.3,'#555');B(3,0,2,4,1,.6,'#b9b7ae',.5)},
 antenna(o,R,B){B(0,0,0,4,.6,4,'#8a8378');for(let y=.6;y<18;y+=2){const s=1.8-y*.07;for(const[x,z]of[[1,1],[1,-1],[-1,1],[-1,-1]])B(x*s,y,z*s,.25,2,.25,y%4<2?'#c4523c':'#e3ddd0');B(0,y+2,0,s*2,.15,.15,'#777');B(0,y+2,0,.15,.15,s*2,'#777')}B(0,18.6,0,.5,1,.5,'#ff5533');B(.9,14,0,.3,1.8,1.8,'#ddd')},
 generator(o,R,B){B(0,0,0,o.w,.3,o.d,'#444');B(-.3,.3,0,o.w*.7,1.8,o.d*.85,'#6c7350');B(o.w*.33,.3,0,o.w*.22,1.4,o.d*.7,'#50563d');for(let a=-1.4;a<.8;a+=.5)B(a,.8,o.d*.43,.2,.9,.1,'#23261c');B(-1,2.1,0,.3,1.2,.3,'#333');B(.6,2.1,0,.8,.25,.6,'#e0b23a')},
 sandwall(o,R,B){const h=(o.k==='evo'&&late)?1:3;for(let y=0;y<h;y+=.75)for(let a=-o.w/2+.8+(y%1.5?.4:0);a<o.w/2-.4;a+=1.55){if(late&&R()<.2)continue;B(a,y,0,1.5,.72,o.d,o.k==='evo'?'#d9973f':T.wall)}if(late)for(let i=0;i<10;i++)B((R()-.5)*o.w,0,(R()-.5)*5,.8,.5,.8,T.wall,R()*3)},
 tower(o,R,B){const c=M.id==='forest'?'#7a5530':'#8c6b46';for(const x of[-1.7,1.7])for(const z of[-1.7,1.7])B(x,0,z,.5,7,.5,c);for(let y=2;y<7;y+=2.4){B(0,y,1.7,3.6,.25,.2,c);B(0,y,-1.7,3.6,.25,.2,c);B(1.7,y,0,.2,.25,3.6,c);B(-1.7,y,0,.2,.25,3.6,c)}B(0,7,0,4.8,.4,4.8,c);B(0,7.4,2.2,4.8,1,.3,T.wall);B(0,7.4,-2.2,4.8,1,.3,T.wall);B(2.2,7.4,0,.3,1,4.8,T.wall);B(-2.2,7.4,0,.3,1,4.8,T.wall);for(const x of[-2,2])for(const z of[-2,2])B(x,8.4,z,.25,1.8,.25,c);B(0,10.2,0,5.4,.5,5.4,sideC(o));B(0,10.7,0,3,.4,3,sideC(o));B(2.6,0,0,.15,7,.9,c)},
 bunker(o,R,B){const{w,d}=o;B(0,0,0,w,2.4,d,T.wall);B(0,2.4,0,w*.86,.7,d*.82,T.dark);B(0,3.1,0,w*.6,.3,d*.55,T.wall);for(const s of[-1,1])B(0,1.3,s*d/2,w*.6,.45,.2,'#1d1a15');B(w/2,0,0,.25,2,1.6,'#3a2f24');for(let a=-w/2;a<=w/2;a+=1.3)B(a,0,d/2+.5,1.2,.6,.7,'#bba377')},
 ruin(o,R,B){ruinWalls(o,R,B,4,T.wall,T.dark)},
 wreck(o,R,B){const c=pick(R,['#6b5a42','#7a4a32','#5a6048']);B(0,.6,0,o.w*.9,1.1,o.d*.75,c);B(o.w*.18,1.7,0,o.w*.34,1.2,o.d*.7,c);B(o.w*.36,2,0,.1,.7,o.d*.55,'#20262c');for(const a of[-.32,.32])for(const b of[-1,1])if(R()<.8)B(a*o.w,0,b*o.d*.4,1.3,1.2,.5,'#22201d');B(-o.w*.3,1.7,.4,1.8,.6,1.4,'#35302a',.5);B(o.w*.6,0,o.d*.5,1.2,.4,.5,'#22201d',1)},
 tank(o,R,B){B(0,.3,-o.d*.35,o.w,1,1,'#2f2c27');B(0,.3,o.d*.35,o.w,1,1,'#2f2c27');B(0,.8,0,o.w*.85,1.2,o.d*.6,'#7b6a45');B(-.4,2,0,o.w*.4,1,o.d*.5,'#6c5c3b',.5);B(1.8,2.3,1,3.4,.4,.4,'#4a4030',.5)},
 crates(o,R,B){for(let a=-o.w/2+.9;a<o.w/2;a+=1.7)for(let b=-o.d/2+.9;b<o.d/2;b+=1.7){const n=1+(R()<.35);for(let i=0;i<n;i++){B(a,i*1.3,b,1.55,1.25,1.55,i%2?'#9a7443':'#8a6538');B(a,i*1.3+.5,b,1.6,.2,1.6,'#5e4425')}}},
 containers(o,R,B){const c=['#b4533a','#3b6c96','#5b7d4c','#c39a35'];const n=o.d>o.w;for(let i=0;i<2;i++){const col=pick(R,c),a=n?(i-.5)*o.w/2:0,b=n?0:(i-.5)*o.d/2,w=n?o.w/2-.1:o.w,d=n?o.d:o.d/2-.1;B(a,0,b,w,2.6,d,col);B(a,2.6,b,w,.15,d,'#ddd5c0');for(let t=-(n?d:w)/2+.6;t<(n?d:w)/2;t+=.9)n?B(a,.2,b+t,w+.1,2.2,.2,col):B(a+t,.2,b,.2,2.2,d+.1,col)}},
 sandbags(o,R,B){const L=Math.max(o.w,o.d),n=o.d>o.w,top=o.k==='wall'&&!o.show?3:1.2;for(let y=0;y<top;y+=.42)for(let t=-L/2+.55+(y>.3&&y<.6?.45:0);t<L/2-.3;t+=1.05)n?B(0,y,t,Math.min(o.w,1.4)-Math.min(y,1.2)*.3,.4,1,'#bda472'):B(t,y,0,1,.4,Math.min(o.d,1.4)-Math.min(y,1.2)*.3,'#bda472')},
 tent(o,R,B){const{w,d}=o,c=M.id==='forest'?['#52673a','#5f7443']:['#a99668','#b8a577'];for(let i=0;i<5;i++)B(0,i*.7,0,w,.75,d*(1-i*.19),c[i%2]);B(w/2,0,0,.2,2,d*.3,'#2a2a20');for(const s of[-1,1])B(s*w/2,0,d*.55,.2,.9,.2,'#5a4630');B(0,3.5,0,w+.3,.2,.3,sideC(o))},
 watertank(o,R,B){for(const x of[-2,2])for(const z of[-2,2])B(x,0,z,.4,3,.4,'#6b5a44');B(0,3,0,5.4,4,3.6,'#b9b2a2');B(0,3,0,3.6,4,5.4,'#b9b2a2');for(const y of[3.6,5.8])B(0,y,0,5.5,.25,5.5,'#776f60');B(0,7,0,3,.5,3,'#776f60')},
 flagpole(o,R,B){const h=o.big?14:9;B(0,0,0,o.big?2.6:1.6,.5,o.big?2.6:1.6,'#8a8378');B(0,.5,0,.3,h,.3,'#d8d8d8');B(1.6,h-1.6,0,3,1.9,.15,o.big?'#d6453a':'#f2efe6')},
 checkpoint(o,R,B){for(const x of[-5,5])for(const z of[-5,5]){B(x,0,z,.7,2.2,.7,'#e3b23a');B(x,2.2,z,.8,.5,.8,'#2a2d32')}},
 barricade(o,R,B){const n=o.d>o.w,L=n?o.d:o.w,w=M.id==='forest';for(let t=-L/2+.6;t<L/2;t+=1.2){const c=w?'#7a5530':T.wall;n?B(0,0,t,1.4,1.5+(w?R()*.6:0),1.1,c):B(t,0,0,1.1,1.5+(w?R()*.6:0),1.4,c)}n?B(.8,.7,0,.2,.3,L,T.dark):B(0,.7,.8,L,.3,.2,T.dark)},
 well(o,R,B){for(let i=0;i<12;i++){const a=i*TAU/12;B(Math.cos(a)*2,0,Math.sin(a)*2,1.2,1,1.2,'#9b8466')}B(0,0,0,3.2,.6,3.2,'#4c8798');for(const x of[-2,2])B(x,0,0,.35,3.6,.35,'#6b4b2d');B(0,3.6,0,5,.4,1.6,'#8a5a36')},
 apartment,shop,
 utility(o,R,B){house(o,R,B,3.6,'#8d8e88','#55565a',{parapet:1});B(-o.w*.25,4,0,2.2,1.4,2,'#9aa0a3');B(o.w*.25,4,0,1.4,2.6,1.4,'#6d7276');for(let a=-o.w/2+1;a<o.w/2;a+=1.6)B(a,.2,-o.d/2-.3,1.1,1.6,.5,'#5d7a63')},
 commercial(o,R,B){const{w,d}=o,h=(o.h||4)*3;B(0,0,0,w-1,h,d-1,'#3d5266');for(let y=0;y<=h;y+=3)B(0,y,0,w,.5,d,'#b7b2a8');for(let a=-w/2+.5;a<=w/2;a+=(w-1)/4)for(const s of[-1,1])B(a,0,s*d/2,.45,h,.45,'#8e8a82');for(let i=0;i<12;i++){const s=R()<.5?-1:1;B((R()-.5)*(w-3),.6+((R()*(o.h||4))|0)*3,s*(d/2-.45),1.5,2.2,.2,'#12151a')}B(-w*.2,h+.5,0,3,1.6,3,'#8c8f92');for(let i=0;i<8;i++)B((R()-.3)*w*.6,h+.5,(R()-.5)*d*.8,.5+R(),R()*2.2,.5+R(),'#9b968d',R()*3)},
 garage(o,R,B){const{w,d}=o;for(let f=0;f<3;f++){const y=f*3.2;for(let a=-w/2+.5;a<=w/2;a+=(w-1)/3)for(let b=-d/2+.5;b<=d/2;b+=(d-1)/3)B(a,y,b,.6,3,.6,'#8f8b83');const cut=f===2;B(cut?-w*.18:0,y+3,0,cut?w*.64:w,.4,d,'#a5a199');for(const s of[-1,1])B(cut?-w*.18:0,y+3.4,s*(d/2-.15),cut?w*.64:w,.8,.3,'#8a857c');for(let i=0;i<3;i++)if(R()<.6){const a=(R()-.5)*w*.5,b=(R()-.5)*d*.6;B(a,y+.1,b,3.6,1,1.9,pick(R,['#8c3f36','#3f5f7d','#b9b4a8']));B(a,y+1.1,b,1.8,.7,1.7,'#2b333b')}}for(let i=0;i<9;i++)B(w*.3+R()*2,0,(R()-.5)*d*.8,1.5,.5+R(),1.5,'#99948b',R()*3)},
 collapsed(o,R,B){ruinWalls(o,R,B,7,'#9d968b','#6f6b64');for(let i=0;i<5;i++)B((R()-.5)*o.w*.6,i*.6,(R()-.5)*o.d*.5,o.w*.35,.35,o.d*.3,'#aaa49a',R()*3);for(let i=0;i<10;i++)B((R()-.5)*o.w*.8,1,(R()-.5)*o.d*.8,.15,1+R()*3,.15,'#5a3626')},
 car(o,R,B){const c=pick(R,['#8c3f36','#3f5f7d','#b9b4a8','#6d7a4a','#b08a2f']);B(0,.45,0,o.w,.8,o.d,c);B(-.3,1.25,0,o.w*.5,.75,o.d*.92,c);B(-.3,1.4,0,o.w*.52,.4,o.d*.95,'#1f272f');for(const a of[-.33,.33])for(const s of[-1,1])B(a*o.w,0,s*o.d*.46,1,.9,.45,'#1b1b1b')},
 roadblock(o,R,B){for(let b=-o.d/2+.8;b<o.d/2;b+=1.5){B(0,0,b,1.6,.5,1.4,'#aaa69d');B(0,.5,b,.9,.8,1.4,'#b9b5ac');B(0,1,b,.95,.25,1.4,'#c98b2e')}},
 barrier(o,R,B){const n=o.d>o.w,L=n?o.d:o.w;for(let t=-L/2+.6,i=0;t<L/2;t+=1.15,i++)n?B(0,0,t,1.2,1.2,1.05,i%2?'#c8c3b8':'#c4553a'):B(t,0,0,1.05,1.2,1.2,i%2?'#c8c3b8':'#c4553a')},
 rubble(o,R,B){for(let i=0;i<34;i++){const q=R(),a=(R()-.5)*o.w*(1-q*.4),b=(R()-.5)*o.d*(1-q*.4);B(a,q*1.1,b,.4+R()*1.2,.3+R()*.7,.4+R()*1.2,pick(R,['#9a958c','#7e7a73','#8d6a55','#b0aba1']),R()*3)}},
 stall(o,R,B){B(0,0,0,o.w,1.1,o.d*.7,'#7a5c3d');for(const x of[-1,1])B(x*o.w*.46,0,0,.2,2.6,.2,'#5a4630');for(let a=-o.w/2+.4,i=0;a<o.w/2;a+=.8,i++)B(a,2.6,0,.8,.2,o.d+.4,i%2?'#d8d2c4':'#a5433a')},
 fountain(o,R,B){for(let i=0;i<16;i++){const a=i*TAU/16;B(Math.cos(a)*3,0,Math.sin(a)*3,1.3,.9,1.3,'#c3bdb0')}B(0,0,0,5,.55,5,'#5a93a8');B(0,0,0,1.4,3,1.4,'#b2ac9f');B(0,3,0,2.6,.4,2.6,'#c3bdb0');B(0,3.4,0,.9,2,.9,'#8d5a3c');B(.6,4.6,0,1.4,.3,.3,'#8d5a3c')},
 plaza(o,R,B){for(let a=-11;a<=11;a+=2)for(let b=-11;b<=11;b+=2)if(Math.hypot(a,b)<12.5&&R()>.06)B(a,0,b,1.92,.12,1.92,(a+b)%4?'#a9a397':'#968f84')},
 canal(o,R,B){B(0,.02,0,o.w,.1,o.d-1,'#4b7786');for(const s of[-1,1])for(let a=-o.w/2+2;a<o.w/2;a+=4)B(a,0,s*o.d/2,3.9,.9,.9,'#8c877d');for(const a of[-o.w*.25,o.w*.24]){B(a,1,0,7,.6,o.d+2,'#86827a');for(const x of[-3.3,3.3])B(a+x,1.6,0,.4,1,o.d+2,'#6c6963');B(a,0,0,1.6,1,2,'#77736b')}},
 river(o,R,B){B(0,.02,0,o.w,.1,o.d+.3,'#3f7f95');for(const s of[-1,1]){B(s*(o.w/2+.3),0,0,1.1,.45,o.d,'#8f8a6e');if(R()<.6)B(s*(o.w/2-.2),0,(R()-.5)*o.d,1,.7,1,T.rock)}if(R()<.35)B((R()-.5)*5,.1,(R()-.5)*3,1.4,.6,1.2,T.rock2,R()*3);if(R()<.4)B((R()-.5)*5,.12,0,2,.03,.25,'#bfe0e8')},
 bridge(o,R,B){for(let a=-o.w/2+.6;a<o.w/2;a+=1.2)B(a,.5,0,1.1,.35,o.d,R()<.5?'#8a6238':'#7a5530');for(const s of[-1,1]){B(0,1.7,s*o.d/2,o.w,.3,.35,'#5a3f26');for(let a=-o.w/2+.5;a<=o.w/2;a+=2.7)B(a,0,s*o.d/2,.6,2.1,.6,'#5a3f26')}for(const a of[-o.w/2-1,o.w/2+1])B(a,0,0,2,.55,o.d,'#77736a')},
 ford(o,R,B){for(let a=-o.w/2+1;a<o.w/2;a+=2.2)for(let b=-o.d/2+1;b<o.d/2;b+=2.4)B(a+(R()-.5),0,b+(R()-.5),1.4,.35,1.5,'#9b9a88',R()*3);for(let a=-o.w/2;a<=o.w/2;a+=2.8){B(a,0,-o.d/2,.3,1.4,.3,'#6b4b2d');B(a,0,o.d/2,.3,1.4,.3,'#6b4b2d')}},
 thicket(o,R,B){if(o.k==='evo'&&late){for(let i=0;i<7;i++){const a=(R()-.5)*o.w,b=(R()-.5)*o.d;B(a,0,b,.9,.8,.9,'#6b4b2d');B(a+.8,0,b,2.6,.6,.6,'#5a3f26',R()*3)}return}for(let a=-o.w/2+1.2;a<o.w/2;a+=2.3)for(let b=-o.d/2+1.2;b<o.d/2;b+=2.3)tree(B,a+(R()-.5),b+(R()-.5),R)},
 log(o,R,B){const n=o.d>o.w,L=n?o.d:o.w;n?B(0,0,0,1.2,1.1,L,'#6b4a2c'):B(0,0,0,L,1.1,1.2,'#6b4a2c');for(const s of[-1,1])n?B(0,.1,s*L/2,1,.9,.15,'#c9a574'):B(s*L/2,.1,0,.15,.9,1,'#c9a574');B(n?.5:1.5,.8,n?1.5:.5,.35,1.1,.35,'#5a3f26')},
 cabin(o,R,B){const{w,d}=o;for(let y=0;y<3.2;y+=.55)B(0,y,0,w,.5,d,y%1.1<.5?'#8a5f36':'#734e2c');for(let i=0;i<4;i++)B(0,3.3+i*.6,0,w+.8,.65,(d+1.2)*(1-i*.25),i%2?'#4d3a2b':'#5e4734');B(1,0,d/2,1.4,2.2,.2,'#35261a');B(-2,1.2,d/2,1.2,1,.2,'#e8cf8a');B(-w*.3,4,0,.9,2.4,.9,'#77736a')},
 shelter(o,R,B){const{w,d}=o;for(const x of[-1,1])for(const z of[-1,1])B(x*w*.46,0,z*d*.46,.4,3.2,.4,'#6b4b2d');B(0,3.2,0,w+.6,.35,d+.6,'#56683c');B(0,3.55,0,w*.6,.3,d*.6,'#647848');for(let a=-w/3;a<=w/3;a+=2){B(a,0,-d*.2,1.6,1.3,1.6,'#9a7443');B(a,0,d*.2,1.1,1.5,1.1,'#4d5a3a')}},
 logging(o,R,B){const{w,d}=o;A.shelter({...o,w:w*.55,d},R,(a,...r)=>B(a-w*.22,...r));B(-w*.22,0,0,4,1,2,'#6d6a62');B(-w*.22,1,0,.15,1.4,1.4,'#c8ccd0');for(let i=0;i<3;i++)for(let k=0;k<5-i;k++)B(w*.24+0,i*.9,-d*.35+k*1.1+i*.55,w*.4,.9,1,k%2?'#7a5530':'#8a6238');B(w*.3,0,d*.32,3,1.6,2,'#b0562f');B(w*.3,1.6,d*.32,1.6,1.3,1.8,'#3a3f44')},
 warehouse(o,R,B){const{w,d}=o,c=pick(R,['#9aa9b5','#a8a294','#8fa39a']);house({...o,h:0},R,B,6,c,'#5c636b');for(let a=-w/2+1;a<w/2;a+=2.2)B(a,6.5,0,1,.5,d*.92,'#717981');for(let a=-w*.28;a<=w*.3;a+=w*.28){B(a,0,d/2+.15,w*.18,3.8,.2,'#56606a');for(let y=.4;y<3.8;y+=.5)B(a,y,d/2+.3,w*.18,.1,.1,'#3d454d');B(a,3.9,d/2+.3,w*.2,.3,.3,'#e0b23a')}},
 control(o,R,B){B(0,0,0,7,3,7,'#aab2b8');B(0,3,0,4,11,4,'#c3c9ce');for(let y=4;y<13;y+=2.4)B(0,y,2.05,1,1.2,.1,'#2b3a48');B(0,14,0,8,.5,8,'#5c636b');B(0,14.5,0,6.6,2.4,6.6,'#3f6076');for(const x of[-3.3,0,3.3]){B(x,14.5,3.35,.3,2.4,.2,'#dde2e6');B(x,14.5,-3.35,.3,2.4,.2,'#dde2e6')}B(0,16.9,0,7.4,.5,7.4,'#c3c9ce');B(0,17.4,0,.3,4,.3,'#444');B(0,21,0,.6,.6,.6,'#ff4a33');B(1.6,17.4,1,2,1.2,.3,'#ddd',.6)},
 gantry(o,R,B){const c='#e3a82b';for(const x of[-5,5])for(const z of[-3,3]){B(x,0,z,1,16,1,c);B(x,0,z,1.8,.8,1.8,'#333')}for(const z of[-3,3]){B(0,16,z,12,1.2,1.2,c);B(0,8,z,10,.5,.5,c)}for(const x of[-5,5])B(x,16,0,1.2,1.2,7,c);B(0,17.2,0,2,1.2,30,c);B(0,15,9,3,2,2.6,'#d8d8d8');B(0,7,11,.15,8,.15,'#222');B(0,4.5,11,6,2.6,2.6,'#3b6c96')},
 containerRow(o,R,B){const c=['#b4533a','#3b6c96','#5b7d4c','#c39a35','#8d8f94','#7a4568'],n=o.d>o.w,L=n?o.d:o.w,W=n?o.w:o.d,k=Math.max(1,Math.round(L/6.4));if(o.k==='evo'&&late)return;
  for(let i=0;i<k;i++){const t=-L/2+L*(i+.5)/k,h=1+(R()*2.3|0),len=L/k-.25;for(let y=0;y<h;y++){const col=pick(R,c),P=(t2,yy,bb,l,hh,dd,cc)=>n?B(bb,yy,t2,dd,hh,l,cc):B(t2,yy,bb,l,hh,dd,cc);P(t,y*2.65,0,len,2.6,W,col);for(let q=-len/2+.5;q<len/2;q+=.8)P(t+q,y*2.65+.2,0,.18,2.2,W+.12,col);P(t+len/2,y*2.65+.2,0,.1,2.2,.15,'#222')}}},
 fueltank(o,R,B){const r=o.w/2;for(const[x,z]of[[r*1.9,r*1.2],[r*1.2,r*1.9],[r*1.65,r*1.65]])B(0,0,0,x,7,z,'#d9d6cc');B(0,5,0,r*1.95,.5,r*1.25,'#b4533a');B(0,5,0,r*1.25,.5,r*1.95,'#b4533a');B(0,7,0,r*1.1,.8,r*1.1,'#b5b2a8');B(r+.2,0,0,.2,7.4,.8,'#555');B(0,.5,r+.3,o.w,.6,.6,'#6d7276')},
 forklift(o,R,B){B(-.4,.4,0,2.8,1.2,2,'#e3a82b');B(-.8,1.6,0,1.6,1.5,1.8,'#3a3f44');B(-.8,3.1,0,1.9,.2,2,'#e3a82b');for(const z of[-.7,.7]){B(1.2,0,z,.2,3.8,.2,'#444');B(2,.3,z,1.6,.15,.3,'#555')}for(const x of[-1.3,.5])for(const z of[-1,1])B(x,0,z,.9,.9,.4,'#1b1b1b')},
 pallets(o,R,B){for(let a=-o.w/2+1;a<o.w/2;a+=2)for(let b=-o.d/2+1;b<o.d/2;b+=2){B(a,0,b,1.8,.3,1.8,'#8a6a42');const h=R()*1.6;if(h>.5){B(a,.3,b,1.5,h,1.5,pick(R,['#b59a72','#8a8f76','#9a7443']));B(a,.3+h,b,1.6,.08,.3,'#2f2f2a');B(a,.3+h,b,.3,.09,1.6,'#2f2f2a')}}},
 pipes(o,R,B){const n=o.d>o.w,L=n?o.d:o.w;for(let i=0;i<3;i++)for(let k=0;k<3-i;k++){const off=-1+k*1+i*.5;n?B(off,i*.8,0,.85,.85,L,'#8b939a'):B(0,i*.8,off,L,.85,.85,'#8b939a')}for(const s of[-.3,.3])n?B(0,0,s*L,3.2,1,.3,'#c4553a'):B(s*L,0,0,.3,1,3.2,'#c4553a')},
 sea(o,R,B){},
};
function tree(B,a,b,R,big=1){soft=1;tree_(B,a,b,R,big);soft=0}
function tree_(B,a,b,R,big){const k=R(),s=(.8+R()*.6)*big;if(k<.62){B(a,0,b,.45*s,1.4*s,.45*s,'#5a3f26');const g=pick(R,['#2f5a2e','#376534','#284f2b']);for(let i=0;i<4;i++)B(a,(1.1+i*.95)*s,b,(3-i*.68)*s,1*s,(3-i*.68)*s,g,i*.4)}else if(k<.88){B(a,0,b,.6*s,2.6*s,.6*s,'#6b4a2c');const g=pick(R,['#4f8436','#5d9440','#467a33']);B(a,2.4*s,b,3.4*s,1.6*s,3.4*s,g);B(a+.6*s,3.6*s,b-.4*s,2.2*s,1.3*s,2.2*s,g);B(a-1*s,2*s,b+.8*s,1.8*s,1.2*s,1.8*s,g)}else{B(a,0,b,.4*s,4.2*s,.4*s,'#7a5c3a');for(let i=0;i<6;i++){const an=i*TAU/6;B(a+Math.cos(an)*1.3*s,4*s-(i%2)*.3,b+Math.sin(an)*1.3*s,2.6*s,.3,.9*s,'#3f8a46',-an)}B(a,4.1*s,b,1*s,.6*s,1*s,'#2f6a34')}}
/* ---------- เนินดิน แม่น้ำ และหลุมระเบิด ช่องละ 2 ม. ใช้กับภาพเท่านั้น ---------- */
/* TERRAIN:START */
function terrain(M){
 if(M.id!=='desert'&&M.id!=='forest')return null;
 const des=M.id==='desert',pad=56,c=2,nx=(M.U+pad*2)/c+1,ny=(M.V+pad*2)/c+1,g=new Float32Array(nx*ny);
 const hash=(x,y,s)=>{const n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return n-Math.floor(n)};
 const noise=(x,y,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,q=y-j,a=f*f*(3-2*f),b=q*q*(3-2*q);return(hash(i,j,s)*(1-a)+hash(i+1,j,s)*a)*(1-b)+(hash(i,j+1,s)*(1-a)+hash(i+1,j+1,s)*a)*b};
 const fbm=(x,y,s)=>noise(x,y,s)*.6+noise(x*2.1,y*2.1,s+3)*.27+noise(x*4.3,y*4.3,s+7)*.13;
 const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const raw=(u,v)=>{
  const out=Math.max(0,-u,-v,u-M.U,v-M.V);let h;
  if(des){ /* เนินทรายเอนตามลม หลังยาวหน้าชัน */
   const w=u*.8+v*.45+fbm(u/45,v/45,1)*34,p=((w/27)%1+1)%1,d=p<.72?sm(p/.72):sm((1-p)/.28);
   h=d*2.9*(.25+fbm(u/38,v/38,5))+(fbm(u/52,v/52,9)-.5)*5}
  else h=(fbm(u/34,v/34,2)-.48)*13+(noise(u/9,v/9,6)-.5)*.9;
  h+=sm(out/34)*(des?3+fbm(u/22,v/22,4)*6:2+fbm(u/20,v/20,4)*7);
  if(M.river){const q=Math.abs(u-M.river(v));h*=sm((q-6)/13);if(q<8)h=-2.1*(1-sm((q-3.6)/4))}
  const e=Math.min(u+pad,v+pad,M.U+pad-u,M.V+pad-v);return -4+(h+4)*sm(e/12)};
 const near=(pts,u,v)=>{let b=1e9,q;for(let i=1;i<pts.length;i++){const[x,y]=pts[i-1],dx=pts[i][0]-x,dy=pts[i][1]-y,t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1))),a=x+t*dx,e=y+t*dy,d=Math.hypot(u-a,v-e);if(d<b){b=d;q=[a,e]}}return[b,q]};
 /* ปรับพื้นใต้อาคารและจุดเกิดให้เรียบ ของจึงไม่ลอย */
 const free=new Set(['rock','thicket','sandbags','river','flagpole','log','barricade','checkpoint','rubble','vehicle','crates']);
 const pads=[];
 for(const o of M.items)if(!free.has(o.t)&&!['bridge','ford'].includes(o.t))pads.push({o,h:raw(o.u,o.v),b:4});
 for(const h of M.highs)pads.push({o:h,h:raw(h.u,h.v),b:4});
 for(const s of M.spawn)pads.push({o:{u:s.u+s.w/2,v:s.v+s.d/2,w:s.w+2,d:s.d+2,r:0},h:raw(s.u+9,s.v+9),b:8});
 for(const o of M.items)if(o.t==='bridge')pads.push({o:{...o,w:o.w+5},h:0,b:6,br:1});
 const boxd=(o,u,v)=>{const a=Math.cos(o.r),s=Math.sin(o.r),x=u-o.u,y=v-o.v;return Math.hypot(Math.max(0,Math.abs(x*a+y*s)-o.w/2),Math.max(0,Math.abs(-x*s+y*a)-o.d/2))};
 /* หลุมระเบิดในที่โล่ง */
 const R=rng(41),craters=[];for(let i=0;i<400&&craters.length<(des?16:11);i++){const u=8+R()*(M.U-16),v=8+R()*(M.V-16),r=2.2+R()*2;
  if(M.items.some(o=>o.k!=='none'&&boxd(o,u,v)<r+1.5)||M.roads.some(q=>near(q.pts,u,v)[0]<q.w/2+r+1)||M.spawn.some(s=>boxd({u:s.u+9,v:s.v+9,w:18,d:18,r:0},u,v)<r+3)||[M.A,M.B].some(p=>Math.hypot(u-p[0],v-p[1])<13)||(M.river&&Math.abs(u-M.river(v))<13)||craters.some(k=>Math.hypot(k[0]-u,k[1]-v)<14))continue;craters.push([u,v,r])}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const u=i*c-pad,v=j*c-pad;let h=raw(u,v),W=0,S=0,mx=0;
  const wet=M.river&&Math.abs(u-M.river(v))<8;
  for(const r of M.roads){const[d,q]=near(r.pts,u,v),w=sm(1-(d-r.w/2)/4)*.85;if(w>0&&!wet){W+=w;S+=w*(raw(...q)-.25);mx=Math.max(mx,w)}}
  for(const p of pads){if(wet)continue;const w=sm(1-(boxd(p.o,u,v)-1.2)/p.b);if(w>0){const k=w*w*8;W+=k;S+=k*p.h;mx=Math.max(mx,w)}}
  if(W)h=h*(1-mx)+S/W*mx;
  for(const[a,b,r]of craters){const d=Math.hypot(u-a,v-b)/r;if(d<1.7)h+=d<1?-1.2*(1-d*d)+.35*d:.35*(1.7-d)/.7}
  g[j*nx+i]=h}
 const at=(u,v)=>{const x=Math.max(0,Math.min(nx-1.001,(u+pad)/c)),y=Math.max(0,Math.min(ny-1.001,(v+pad)/c)),i=x|0,j=y|0,a=x-i,b=y-j,n=j*nx+i;
  /* เส้นทแยงเดียวกับสามเหลี่ยมของพื้น */
  return a+b<1?g[n]+(g[n+1]-g[n])*a+(g[n+nx]-g[n])*b:g[n+nx+1]+(g[n+nx]-g[n+nx+1])*(1-a)+(g[n+1]-g[n+nx+1])*(1-b)};
 return{at,g,nx,ny,c,pad,craters,noise,river:-1.15};
}
/* TERRAIN:END */
/* ---------- ลายพื้น ---------- */
function ground(R){const pad=56,W=M.U+pad*2,D=M.V+pad*2,k=PX,cv=document.createElement('canvas');cv.width=W*k;cv.height=D*k;const g=cv.getContext('2d');g.fillStyle=T.base;g.fillRect(0,0,W*k,D*k);
 for(let i=0;i<W*D/5;i++){g.fillStyle=pick(R,T.noise);const s=(1+(R()*3|0))*k/2;g.fillRect(R()*W*k|0,R()*D*k|0,s,s)}
 for(let i=0;i<W*D/220;i++){g.globalAlpha=.25;g.fillStyle=pick(R,T.noise);g.beginPath();g.ellipse(R()*W*k,R()*D*k,(3+R()*9)*k,(2+R()*5)*k,R()*3,0,TAU);g.fill()}g.globalAlpha=1;
 const P=(u,v)=>[(u+pad)*k,(v+pad)*k],line=(pts,w,c,dash)=>{g.strokeStyle=c;g.lineWidth=w*k;g.lineJoin='round';g.setLineDash(dash||[]);g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](...P(...p)));g.stroke();g.setLineDash([])};
 const ext=pts=>{const p=pts.slice(),a=p[0],z=p[p.length-1];if(a[0]<=0)p.unshift([-pad,a[1]]);if(a[1]<=0)p.unshift([a[0],-pad]);if(z[0]>=M.U)p.push([M.U+pad,z[1]]);if(z[1]>=M.V-20&&z[1]>=(M.id==='city'?84:M.V))p.push([z[0],M.V+pad]);return p};
 for(const r of M.roads){const p=ext(r.pts);if(r.kind==='dirt'||r.kind==='track'){line(p,r.w+1.5,T.track||T.road);line(p,r.w-1,T.road);line(p,.4,T.dark,[10,14])}
  else if(r.kind==='rail'){line(p,r.w,'#6d6358');line(p,3,'#3d3630',[3,5]);for(const o of[-1.2,1.2])line(p.map(([u,v])=>[u,v+o]),.3,'#c3c8cc')}
  else{line(p,r.w+3,M.id==='city'?'#9b978e':'#a9adb0');line(p,r.w,T.road);line(p,.3,r.main?'#e3b84a':'#d9d9d2',[12,12])}}
 if(TR)paintNature(g,k,pad,W,D,line);
 if(M.id==='desert'){for(let i=0;i<70;i++){let u=R()*W-pad,v=R()*D-pad;for(let c=0;c<3;c++){const q=[[u,v]];for(let n=0;n<4;n++)q.push([q[n][0]+R()*5-2,q[n][1]+R()*5-2.5]);line(q,.25,'#9c7448')}}for(const[x,y,z,q]of[[150,0,112,46],[40,128,80,86]])line([[x,y-30],[x+8,y+(y?-22:20)],[z,q]],7,'#c29a64')}
 if(M.id==='city'){for(let i=0;i<260;i++){g.fillStyle=pick(R,['#35363a','#8f8a80','#55524c']);g.fillRect(R()*W*k,R()*D*k,R()*14,R()*10)}for(let u=24;u<M.U;u+=20)for(let i=-4;i<=4;i+=1.6){g.fillStyle='#ddd9ce';g.fillRect((u-5+pad)*k,(M.V/2+i+pad)*k,3*k,.8*k)}}
 if(M.id==='port'){for(let u=6;u<M.U;u+=12){g.fillStyle='#d9a92f';for(let v=30;v<94;v+=6)g.fillRect((u+pad)*k,(v+pad)*k,k*.5,3*k)}for(let u=0;u<M.U;u+=3){g.fillStyle=u%6?'#e3b23a':'#33353a';g.fillRect((u+pad)*k,(M.V-15.5+pad)*k,3*k,1.5*k)}}
 contact(g,k,pad);return{t:toTex(cv),W,D,pad}}
function paintNature(g,k,pad,W,D,line){
 const R=rng(909),X=u=>(u+pad)*k,dot=(u,v,s,c)=>{g.fillStyle=c;g.fillRect(X(u)|0,X(v)|0,s,s)},blob=(u,v,a,b,c,o)=>{g.globalAlpha=o;g.fillStyle=c;g.beginPath();g.ellipse(X(u),X(v),a*k,b*k,R()*3,0,TAU);g.fill();g.globalAlpha=1};
 const ru=()=>R()*W-pad,rv=()=>R()*D-pad;
 const off=(u,v,p)=>!M.roads.some(r=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)<r.w/2+p}));
 if(M.id==='desert'){
  for(let i=0;i<900;i++){const u=ru(),v=rv(),n=3+R()*4|0;if(!off(u,v,2))continue;for(let q=0;q<n;q++){const p=[];for(let t=0;t<=6;t++)p.push([u+q*1.1+Math.sin(t*1.1+u)*.35,v-4+t*1.3]);line(p,.28,q%2?'#c2955c':'#ecca94')}}
  for(let i=0;i<34;i++){const u=ru(),v=rv();if(!off(u,v,4))continue;blob(u,v,4+R()*4,3+R()*3,'#c69a68',.55);for(let n=0;n<16;n++){const a=R()*TAU,r=R()*4;line([[u+Math.cos(a)*r,v+Math.sin(a)*r],[u+Math.cos(a+.5)*(r+1.4),v+Math.sin(a+.5)*(r+1.4)]],.2,'#94683f')}}
  for(let i=0;i<60;i++){const u=ru(),v=rv();for(let n=0;n<26;n++)dot(u+(R()-.5)*9,v+(R()-.5)*7,1+R()*3|0,pick(R,['#9a6a45','#87583a','#b98a5a']))}
 }else{
  for(let i=0;i<260;i++)blob(ru(),rv(),2+R()*5,1.5+R()*4,pick(R,['#6f5a36','#3e5a2a','#76904a','#4a6a30']),.4);
  for(let i=0;i<9000;i++)dot(ru(),rv(),1+R()*3|0,pick(R,['#a07a3a','#8a5a2c','#3c5526','#8aa652','#b08c44']));
  for(const r of M.roads)for(let i=1;i<r.pts.length;i++)for(let n=0;n<4;n++){const t=R(),a=r.pts[i-1],b=r.pts[i];blob(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+(R()-.5)*r.w*.5,1+R()*1.3,.5+R()*.6,pick(R,['#5d4a30','#6f8a90']),.75)}
  for(let v=-pad;v<M.V+pad;v+=.5){const u=M.river(v);blob(u-6.3,v,1.6,1,'#8b7a50',.35);blob(u+6.3,v,1.6,1,'#8b7a50',.35);blob(u,v,5,1,'#3a4a3c',.5)}}
 for(const[u,v,r]of TR.craters){blob(u,v,r*1.5,r*1.4,M.id==='desert'?'#c0925c':'#6a5636',.55);blob(u,v,r*.8,r*.75,M.id==='desert'?'#8d6840':'#4a3a24',.6);for(let n=0;n<40;n++){const a=R()*TAU,q=r*(.9+R()*R()*1.3);dot(u+Math.cos(a)*q,v+Math.sin(a)*q,1+R()*3|0,M.id==='desert'?'#8f6a44':'#4f3f28')}}
}
/* ของชิ้นเล็กบนพื้น */
function nature(B,itemsAt,roadAt){
 const R=rng(515),hu=M.U/2,hv=M.V/2,sc=(n,pad,f,p=.4)=>{for(let i=0;i<n;i++){const u=-pad+R()*(M.U+pad*2),v=-pad+R()*(M.V+pad*2);if(itemsAt(u,v,p)||roadAt(u,v,.3)||M.spawn.some(s=>u>s.u&&u<s.u+s.w&&v>s.v&&v<s.v+s.d)||(M.river&&Math.abs(u-M.river(v))<7))continue;f(u-hu,v-hv)}};
 if(M.id==='desert'){
  sc(420,30,(x,z)=>{for(let i=0;i<4;i++)B(x+(R()-.5)*.9,0,z+(R()-.5)*.9,.12,.5+R()*.6,.12,pick(R,['#c9a85a','#a88b45','#b89a50']),R()*3)});
  sc(75,34,(x,z)=>{const r=R()*3,w=2.4+R()*3;for(let i=0;i<3;i++)B(x+i*.3,i*.42,z,w*(1-i*.2),.45,w*.6*(1-i*.22),['#b06c45','#c98a5c','#9a5a3a'][i],r)});
  sc(60,20,(x,z)=>{for(let i=0;i<9;i++)B(x+(R()-.5)*4,0,z+(R()-.5)*4,.3+R()*.7,.15+R()*.4,.3+R()*.6,pick(R,['#a5623f','#8a4e34','#c08258']),R()*3)});
  sc(12,6,(x,z)=>{B(x,.1,z,.7,.5,.6,'#efe6d0');for(const s of[-1,1])B(x,.45,z+s*.6,.18,.2,.7,'#e0d4b8');for(let i=0;i<4;i++)B(x-1-i*.45,.05,z,.14,.55,1.1-i*.15,'#e6dcc4')});
  sc(16,14,(x,z)=>{B(x,0,z,.4,2.4,.4,'#6e5238');B(x+.6,1.4,z,1.3,.22,.22,'#6e5238',.5);B(x-.5,1.9,z+.2,1,.2,.2,'#7d6044',-.7)});
 }else{
  sc(620,34,(x,z)=>{for(let i=0;i<5;i++){const a=i*TAU/5+R();B(x+Math.cos(a)*.45,.15,z+Math.sin(a)*.45,1,.12,.28,pick(R,['#4f8a3a','#3f7432','#66a045']),-a)}});
  sc(420,10,(x,z)=>{const c=pick(R,['#f0d24a','#e9e4f0','#c46ad0','#e2694e']);for(let i=0;i<4;i++){const a=x+(R()-.5)*1.4,b=z+(R()-.5)*1.4;B(a,0,b,.08,.5,.08,'#4d7a34');B(a,.5,b,.26,.18,.26,c)}});
  sc(90,20,(x,z)=>{const s=.6+R()*1.2;B(x,0,z,s*1.4,s*.7,s,T.rock2,R()*3);B(x,s*.7-.05,z,s*1.1,.16,s*.8,'#5f8a3c',R())});
  sc(60,14,(x,z)=>{B(x,0,z,.9,.7,.9,'#6b4a2c');B(x,.7,z,.75,.06,.75,'#c9a574');for(let i=0;i<4;i++){const a=i*TAU/4+.4;B(x+Math.cos(a)*.7,0,z+Math.sin(a)*.7,.9,.25,.25,'#5a3f26',-a)}});
  sc(70,10,(x,z)=>{for(let i=0;i<3;i++){const a=x+(R()-.5),b=z+(R()-.5);B(a,0,b,.12,.35,.12,'#e8dfca');B(a,.35,b,.4,.18,.4,'#b8452f')}});
  for(let v=-54;v<M.V+54;v+=1.6){const u=M.river(v),x=u-hu,z=v-hv;if(itemsAt(u-7,v,1)||itemsAt(u+7,v,1))continue;for(const s of[-1,1])if(R()<.5){const a=x+s*(5.2+R()*1.6);B(a,0,z,.7+R(),.5+R()*.5,.7+R(),pick(R,[T.rock,T.rock2]),R()*3);if(R()<.6)for(let i=0;i<4;i++)B(a+(R()-.5)*1.2,0,z+(R()-.5)*1.2,.1,1.1+R()*.8,.1,'#8aa24e')}}
 }
}
/* ---------- รอบสนามทั้งสี่ด้านและของเล็กในสนาม ---------- */
function surround(R){const hu=M.U/2,hv=M.V/2,B=(x,y,z,w,h,d,c,r=0)=>{const s=y===0&&TR?.8:0;box(x,H(x+hu,z+hv)+y*SY-s,z,w,h*SY+s,d,c,r)};
 const itemsAt=(u,v,p)=>M.items.some(o=>o.k!=='none'&&inside(o,u,v,p))||M.items.some(o=>(o.t==='bridge'||o.t==='ford'||o.t==='plaza')&&inside(o,u,v,p));
 const roadAt=(u,v,p)=>M.roads.some(r=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)<r.w/2+p}));
 const ring=(n,near,far,f)=>{for(let i=0;i<n;i++){const side=i%4,len=side<2?M.U+far*2:M.V,t=R()*len-len/2,off=near+R()*(far-near);const x=side<2?t:(side===2?-hu-off:hu+off),z=side===0?-hv-off:side===1?hv+off:t;if(!roadAt(x+hu,z+hv,3))f(x,z,side,off)}};
 const inField=(n,f,p=1.2)=>{for(let i=0;i<n;i++){const u=1+R()*(M.U-2),v=1+R()*(M.V-2);if(!itemsAt(u,v,p)&&!roadAt(u,v,.6))f(u-hu,v-hv,u,v)}};
 const at2=(x,z,r=0)=>at({u:x+hu,v:z+hv,r});
 if(TR)nature(B,itemsAt,roadAt);
 if(M.river)for(let v=-56;v<M.V+54;v+=4)if(v<0||v>=M.V)A.river({t:'river',u:M.river(v+2),v:v+2,w:9,d:4.6,r:0},rng(v+900),at({t:'river',u:M.river(v+2),v:v+2,r:0}));
 if(M.id==='desert'){
  ring(150,5,46,(x,z,s,off)=>{const n=2+(off>16)*2,w=5+R()*9;for(let i=0;i<n;i++)B(x+(R()-.5)*3,i*2.2,z+(R()-.5)*3,w*(1-i*.2),2.3,w*(1-i*.22)*(.6+R()*.5),i%2?T.rock:T.rock2,R()*.6)});
  const cactus=(x,z)=>{const h=1.6+R()*2.2;B(x,0,z,.6,h,.6,'#4f7a3c');B(x+.6,h*.4,z,.7,.35,.35,'#4f7a3c');B(x+.9,h*.4,z,.35,1,.35,'#5b8a45');if(R()<.6){B(x-.6,h*.55,z,.7,.35,.35,'#4f7a3c');B(x-.9,h*.55,z,.35,.8,.35,'#5b8a45')}};
  const bush=(x,z)=>{for(let i=0;i<4;i++)B(x+(R()-.5)*1.2,0,z+(R()-.5)*1.2,.5+R()*.6,.3+R()*.5,.5+R()*.6,pick(R,['#8a8a48','#9c8450','#757a3e']),R()*3)};
  inField(70,cactus);inField(240,bush);ring(90,1,30,cactus);ring(120,1,36,bush);
  inField(160,(x,z)=>B(x,0,z,.3+R()*.8,.2+R()*.35,.3+R()*.8,T.rock2,R()*3));
  for(const[u,v]of[[34,58],[M.U-34,70],[86,24],[108,104],[M.sec[1][0]+12,M.V-12],[M.sec[0][0]-12,12]]){const x=u-hu,z=v-hv;if(itemsAt(u,v,.5))continue;B(x,0,z,.2,1.8,.2,'#6b4b2d');B(x,1.3,z,1.6,1.3,.15,'#e3b23a');B(x,1.55,z+.1,.25,.7,.05,'#222')}}
 if(M.id==='city'){
  ring(150,7,46,(x,z,s,off)=>{if(s===1&&off<14)return;const w=7+R()*7,d=7+R()*7;const o={u:x+hu,v:z+hv,w,d,r:(R()-.5)*.15,h:2+(R()*5|0)};const q=rng(R()*1e9|0);(R()<.18?A.collapsed:R()<.25?A.commercial:apartment)(o,q,at(o))});
  const lamp=(u,v,bent)=>{if(itemsAt(u,v,.6))return;const x=u-hu,z=v-hv;B(x,0,z,.25,bent?2.6:5,.25,'#33363a');B(x+.6,bent?2.4:4.9,z,1.3,.2,.3,'#33363a',bent?.6:0);B(x+1.1,bent?2.1:4.6,z,.5,.3,.4,bent?'#555':'#ffe7a0')};
  for(let u=8;u<M.U;u+=13)for(const v of[41.5,54.5,21.5,69])lamp(u+R()*2,v,R()<.3);
  for(let u=18;u<M.U;u+=20)for(const v of[20.5,52.5]){if(itemsAt(u,v,1))continue;const x=u-hu,z=v-hv;B(x,0,z,.2,2.4,.2,'#666');B(x,2,z,.9,.9,.12,R()<.5?'#c4453a':'#3d6ea8')}
  inField(36,(x,z)=>{B(x,.45,z,2.2,.15,.7,'#7a5c3d');B(x,.6,z-.35,2.2,.6,.12,'#7a5c3d');for(const s of[-.9,.9])B(x+s,0,z,.15,.45,.6,'#333')},1.5);
  inField(46,(x,z)=>{B(x,0,z,1,1.4,.6,'#7d8d86');B(x,.9,z+.33,.4,.3,.05,'#e3b23a')},1);
  inField(900,(x,z)=>B(x,0,z,.2+R()*.7,.1+R()*.35,.2+R()*.7,pick(R,['#9a958c','#6f6b64','#8d6a55','#3e3d3a','#b9d2dc']),R()*3),.2)}
 if(M.id==='forest'){
  const ru=M.river,clear=(u,v,p)=>Math.abs(u-ru(v))<6.5+p||M.spawn.some(s=>u>s.u-2&&u<s.u+s.w+2&&v>s.v-2&&v<s.v+s.d+2)||Math.hypot(u-M.A[0],v-M.A[1])<13||Math.hypot(u-M.B[0],v-M.B[1])<12;
  ring(1500,2,52,(x,z)=>{if(Math.abs(x+hu-ru(z+hv))>6.5)tree(B,x,z,R,1.25)});
  inField(900,(x,z,u,v)=>{if(!clear(u,v,0))tree(B,x,z,R,.55)},1.5);
  inField(1500,(x,z,u,v)=>{if(Math.abs(u-ru(v))<5.5)return;B(x,0,z,.25,.3+R()*.5,.25,pick(R,['#7ea04a','#8fb254','#5f8438']),R()*3);if(R()<.3)B(x+.5,0,z+.3,.7,.5,.7,'#456b30')},.3);
  inField(80,(x,z)=>B(x,0,z,.6+R()*1.4,.4+R()*.8,.6+R()*1.4,T.rock,R()*3));
  for(const v of[14,42,76,104]){const x=ru(v)-hu+2,z=v-hv,B=(x,y,z,w,h,d,c,r)=>box(x,TR.river+y,z,w,h,d,c,r);B(x,.1,z,1.6,.5,3.8,'#8a5a36',.2);B(x,.6,z,1,.15,2.6,'#3a2b1f',.2)}
  for(const[u,v]of[[24,52],[M.U-24,58],[62,24],[96,92]]){const x=u-hu,z=v-hv;B(x,0,z,.25,2,.25,'#5a3f26');B(x+.5,1.5,z,1.6,.45,.15,'#b08a55');B(x-.4,1,z,1.4,.4,.15,'#9a7443')}
  for(const[u,v,r]of[[16,30,.3],[34,94,-.2],[124,18,.1],[144,86,.5],[100,48,1.4]]){const B2=at({u,v,r});for(let a=-4;a<=4;a+=1.6){B2(a,0,0,.25,R()<.3?.5:1.3,.25,'#7a5c3a');if(R()<.7)B2(a+.8,.8,0,1.6,.18,.12,'#8a6a45',0)}}
  for(const s of M.spawn)for(const dv of[-7,8]){const u=s.u+9,v=s.v+12+dv,x=u-hu,z=v-hv;B(x,0,z,1,.25,1,'#4a4038');B(x,.2,z,.45,.6,.45,'#ff9a2e');B(x,.7,z,.2,.5,.2,'#ffd34d');B(x+1.4,0,z,.5,.45,1.4,'#6b4a2c');B(x-1.2,0,z+1,.8,.7,.8,'#56683c')}}
 if(M.id==='port'){
  /* ลานอุตสาหกรรมสองข้าง เมืองฝั่งราง และทะเล */
  for(const s of[-1,1])for(let z=-hv-6;z<hv-22;z+=17)for(let x=hu+10;x<hu+44;x+=18){if(Math.abs(z+hv-hv)<9)continue;const o={u:s*x+hu,v:z+hv,w:12+R()*4,d:10+R()*3,r:0};const q=rng(R()*1e9|0);(R()<.5?A.warehouse:A.containerRow)({...o,d:R()<.5?o.d:6},q,at(o))}
  for(let x=-hu;x<hu;x+=15){const o={u:x+hu,v:-12-R()*5,w:11,d:9,r:0,h:2+(R()*2|0)};(R()<.55?A.warehouse:A.apartment)(o,rng(R()*1e9|0),at(o));const p={u:x+hu+4,v:-30-R()*6,w:8+R()*5,d:8,r:0};R()<.3?A.fueltank({...p,d:p.w},rng(3),at(p)):A.warehouse(p,rng(R()*1e9|0),at(p))}
  for(let u=4;u<M.U;u+=8){const x=u-hu,z=hv-14;B(x,0,z+.6,.9,.9,.9,'#2e3238');B(x,.9,z+.6,1.3,.35,1.3,'#2e3238');B(x+4,0,z+.7,.35,1.2,1,'#1c1c1c')}
  for(let u=10;u<M.U;u+=24){const x=u-hu,z=hv-17;B(x,0,z,.35,8,.35,'#55606a');B(x,8,z,2,.6,.8,'#fff0b0')}
  for(const u of[36,104,170]){const x=u-hu,z=hv-1;B(x,0,z,9,1.2,18,'#7d7a72');for(let k=-8;k<=8;k+=4){B(x-4.4,-.6,z+k,.8,2,.8,'#4a3b2b');B(x+4.4,-.6,z+k,.8,2,.8,'#4a3b2b')}for(let i=0;i<8;i++)B(x+(R()-.5)*6,1.2,z+(R()-.5)*14,1.2,.8+R(),1.2,pick(R,['#9a7443','#5b7d4c','#8b939a']))}
  const ship=(x,z,L)=>{B(x,0,z,L,3,11,'#2b2f36');B(x,3,z,L,1,11.6,'#a5372d');B(x+L/2+2,0,z,4,4,8,'#2b2f36');B(x+L/2+5,0,z,2.4,4,4,'#2b2f36');B(x-L/2+5,4,z,7,7,9,'#e4e1d8');B(x-L/2+5,11,z,4,2,7,'#3f6076');B(x-L/2+3,13,z,2,3,2,'#c4553a');for(let i=-L/2+13;i<L/2-3;i+=6.6)for(let k=-3.2;k<=3.2;k+=3.2)for(let y=0;y<1+(R()*3|0);y++)B(x+i,4+y*2.6,z+k,6.3,2.5,3,pick(R,['#b4533a','#3b6c96','#5b7d4c','#c39a35']))};
  ship(-30,hv+17,52);ship(66,hv+20,36);
  for(const[x,z]of[[10,8],[-64,6],[34,7],[88,10]]){B(x,0,hv+z,6,1,2.6,'#e4e1d8');B(x-1,1,hv+z,2,1.3,2,'#3f6076')}
  for(const x of[-48,50]){const c='#e3a82b',z=hv-9;for(const dx of[-4,4])for(const dz of[-3,3])B(x+dx,0,z+dz,.9,18,.9,c);B(x,18,z,10,1.4,8,c);B(x,19.4,z+8,2,1.4,30,c);B(x,19.4,z-4,4,3,4,'#d8d8d8');B(x,9,z+19,.15,10,.15,'#222');B(x,6.5,z+19,6,2.6,2.6,'#b4533a')}
  for(let x=-hu-50;x<hu+55;x+=4)B(x+R()*2,-1,hv+44+R()*5,4+R()*3,2+R()*2,4+R()*3,pick(R,[T.rock,T.rock2]),R()*3);
  const lx=hu+30,lz=hv+30;B(lx,-1,lz,14,2.4,14,T.rock);for(let i=0;i<7;i++)B(lx,1+i*2.4,lz,5-i*.35,2.4,5-i*.35,i%2?'#c4453a':'#eee9dd');B(lx,17.8,lz,2.6,2,2.6,'#ffe7a0');B(lx,19.8,lz,3.4,.7,3.4,'#2e3238');
  for(let i=0;i<26;i++){const u=20+R()*(M.U-40),v=M.V-18-R()*2,x=u-hu,z=v-hv;if(itemsAt(u,v,1))continue;for(let k=-1;k<=1;k+=.5){B(x+k,.05,z,.08,.08,2,'#c9b37a');B(x,.05,z+k,2,.08,.08,'#c9b37a')}}
  for(const[u,v]of[[24,100],[M.U-24,100],[60,104],[132,104]]){if(itemsAt(u,v,.5))continue;const x=u-hu,z=v-hv;B(x,0,z,.2,2,.2,'#555');B(x,1.4,z,1.5,1.3,.15,'#e3b23a');B(x,1.6,z+.1,.25,.7,.05,'#222')}}
}
/* เงาสัมผัสใต้ชิ้นที่กีดขวาง วาดลงพื้น */
function contact(g,k,pad){g.fillStyle='rgba(22,16,20,.13)';for(const o of M.items){if(o.k==='none'||o.k==='water'||o.t==='thicket')continue;g.save();g.translate((o.u+pad)*k,(o.v+pad)*k);g.rotate(o.r);for(const e of[.3,.7,1.2,1.8])g.fillRect((-o.w/2-e)*k,(-o.d/2-e)*k,(o.w+e*2)*k,(o.d+e*2)*k);g.restore();}}
/* พื้นเป็นตาราง: ทะเลทรายกับป่ามีเนินตาม terrain() เมืองกับท่าเรือเรียบ ท่าเรือจบที่ขอบท่า */
function groundMesh(G){
 const f=TR,pad=56,c=f?f.c:8,nx=(M.U+pad*2)/c+1,ny=(M.V+pad*2)/c+1,g=f&&f.g,des=M.id==='desert',end=M.id==='port'?M.V-14+pad:1e9,pos=[],uv=[],col=[],h=(i,j)=>g?g[j*nx+i]:0;
 const put=(i,j,s)=>{const y=h(i,j),b=Math.min(j*c,end);pos.push(b-pad-M.V/2,y,-(i*c-pad-M.U/2));uv.push(i/(nx-1),1-b/((ny-1)*c));const k=g?clamp((des?.93:.92)+y*(des?.055:.075)+s,.66,1.18):1;col.push(k,k*(des?1-Math.max(0,-y)*.015:1),k*(g?des?.98:.95:1));};
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(j*c>=end)continue;const s=g?clamp((h(i+1,j)-h(i,j)+h(i,j+1)-h(i,j))*.1,-.16,.1)+f.noise(i*.9,j*.9,3)*.06-.03:0;for(const[a,b]of[[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]])put(i+a,j+b,s);}
 const B=new THREE.BufferGeometry();B.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));B.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));B.setAttribute('color',new THREE.Float32BufferAttribute(col,3));B.computeVertexNormals();
 const mat=patch(new THREE.MeshLambertMaterial({map:G.t,vertexColors:true,color:L3(des?'#ffeee6':'#ffffff')}),0),m=new THREE.Mesh(B,mat);m.receiveShadow=true;m.castShadow=!!f;return m;
}
/* ---------- วาดกล่องเป็นชุด ----------
   แบ่งสนามเป็นช่องละ 48 ม. ให้ตัดช่องที่อยู่นอกจอได้ ช่องละสองชุด: ชิ้นใหญ่ (มีเงา) กับชิ้นเล็ก (ไม่มีเงา ซ่อนเมื่อไกล) */
const CUBE=new THREE.BoxGeometry(1,1,1),mt=new THREE.Matrix4(),mp=new THREE.Vector3(),ms=new THREE.Vector3(),mq=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),mc=new THREE.Color(),FINE=1.3,CHUNK=48;
const setBox3=(m,n,b,k=1,sink_=0)=>{mp.set(b.x,b.y+b.h/2-sink_,b.z);ms.set(b.w*k,b.h*k,b.d*k);mq.setFromAxisAngle(UP,b.ry);m.setMatrixAt(n,mt.compose(mp,mq,ms));};
const paint=(m,n,b,k=1)=>{const c=lin(b.c),g=GLOW[b.c]?2.6:k;m.setColorAt(n,mc.setRGB(c[0]*g,c[1]*g,c[2]*g));};
function voxels(list,parent){
 const by=new Map(),out=[];
 for(const b of list){const fine=Math.max(b.w,b.h,b.d)<FINE,k=Math.floor(b.x/CHUNK)*1000+Math.floor(b.z/CHUNK)+(fine?.5:0);let a=by.get(k);if(!a)by.set(k,a=[]);a.fine=fine;a.push(b);}
 for(const a of by.values()){const g=new THREE.BufferGeometry();for(const k in CUBE.attributes)g.setAttribute(k,CUBE.attributes[k]);g.setIndex(CUBE.index);
  const lo=new THREE.Vector3(1e9,1e9,1e9),hi=lo.clone().negate();for(const b of a){const e=Math.hypot(b.w,b.d)/2;lo.min(mp.set(b.x-e,b.y,b.z-e));hi.max(mp.set(b.x+e,b.y+b.h,b.z+e));}
  g.boundingSphere=new THREE.Box3(lo,hi).getBoundingSphere(new THREE.Sphere());g.boundingBox=new THREE.Box3(lo,hi);
  const m=new THREE.InstancedMesh(g,voxelMat,a.length);a.forEach((b,n)=>{b.m=m;b.n=n;setBox3(m,n,b);paint(m,n,b);});m.castShadow=!a.fine;m.receiveShadow=true;m.userData.fine=a.fine;parent.add(m);out.push(m);}
 return out;
}
const voxelMat=patch(new THREE.MeshLambertMaterial({color:'#ffffff'}),1,true);
/* ความสูงของฉากช่องละ 0.5 ม. ใช้กันกล้องภาพยนตร์ทะลุฉาก ไม่นับใบไม้และของชิ้นเล็ก */
function relief(lists){
 const w=GX*4,h=GZ*4,R=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)R[j*w+i]=groundH(i/2-GX+60.25,90-(j/2-GZ+.25));
 for(const L of lists)for(const b of L){if(b.soft||Math.max(b.w,b.h,b.d)<FINE||Math.min(b.w,b.d)<.2)continue;const c=Math.cos(b.ry),s=Math.sin(b.ry),e=(Math.abs(c)*b.w+Math.abs(s)*b.d)/2+.25,f=(Math.abs(s)*b.w+Math.abs(c)*b.d)/2+.25,top=b.y+b.h;
  for(let j=Math.max(0,(b.z-f+GZ)*2|0);j<=Math.min(h-1,(b.z+f+GZ)*2|0);j++)for(let i=Math.max(0,(b.x-e+GX)*2|0);i<=Math.min(w-1,(b.x+e+GX)*2|0);i++){const x=i/2-GX+.25-b.x,z=j/2-GZ+.25-b.z;if(Math.abs(x*c-z*s)<=b.w/2+.25&&Math.abs(x*s+z*c)<=b.d/2+.25&&R[j*w+i]<top)R[j*w+i]=top;}}
 return{H:R,w,h};
}
/* ---------- ความเสียหายถาวร ----------
   อ่าน G.world.log ของ sim.js อย่างเดียว ชิ้นที่พังไม่คืนสภาพจนกว่าจะเริ่มรบใหม่ ใช้ช่องที่จองไว้แล้ว จึงไม่สร้างวัตถุระหว่างรบ
   ชิ้นที่ยังกีดขวางเหลือฐานไว้เสมอ ให้ภาพตรงกับการชน */
const DROP=[0,.1,.42,.62],CHAR=[1,.84,.62,.5],SINK=[1,1,.8,.62],STONES=9;
function wound(L,i,s){
 const q=L.parts[i];if(!q||!q.length)return;const R=rng(i*7919+31);let lo=1e9,hi=-1e9;for(const b of q){lo=Math.min(lo,b.y);hi=Math.max(hi,b.y+b.h);}
 const H_=hi-lo,keep=lo+Math.max(H_*.42,Math.min(3,H_)),cut=lo+Math.max(H_*SINK[s],Math.min(6.5,H_));let body=null; /* ผนังยุบถึง cut แต่ยังสูงกว่าคน เพราะยังบังสายตาอยู่ */
 for(const b of q){const r=R(),k=R(),t=b.y+b.h,trim=!b.soft&&s>1&&t>cut,gone=b.y>=keep&&r<DROP[s]*(.6+.9*(b.y-lo)/(H_||1))||trim&&b.y>cut-1;
  if(trim&&!gone){const h=b.h;b.h=Math.max(.4,cut-b.y-r*1.4);if(b.w>4&&b.d>4&&(!body||b.w*b.d>body.w*body.d))body={x:b.x,z:b.z,w:b.w,d:b.d,ry:b.ry,y:b.y+b.h};setBox3(b.m,b.n,b);b.h=h;}else setBox3(b.m,b.n,b,gone?0:1);
  paint(b.m,b.n,b,1-(1-CHAR[s])*(.55+k*.9));b.m.instanceMatrix.needsUpdate=b.m.instanceColor.needsUpdate=true;}
 /* เศษที่จองไว้: กองรอบฐาน และเมื่อผนังยุบ ชิ้นท้ายๆ ย้ายขึ้นไปเป็นขอบผนังที่แตก */
 const n=[0,3,STONES,STONES][s];(L.stones[i]||[]).forEach((b,j)=>{let o=b;if(body&&j>2){const e=j%4,u=R()*.8-.4,x=e<2?u*body.w:(e&1?1:-1)*(body.w/2-1),z=e<2?(e&1?1:-1)*(body.d/2-1):u*body.d,c=Math.cos(body.ry),a=Math.sin(body.ry);o={x:body.x+x*c+z*a,z:body.z-x*a+z*c,y:body.y-.3,w:e<2?body.w*(.16+R()*.2):1.8,h:1+R()*2,d:e<2?1.8:body.d*(.16+R()*.2),ry:body.ry};}
  setBox3(b.m,b.n,o,j<n?1:0);b.m.instanceMatrix.needsUpdate=true;});
}
function sync(L,world,live){
 if(L.world!==world){for(const i of L.hurt)wound(L,i,0);L.hurt.clear();L.world=world;L.read=0;live=false;}
 if(!world)return;for(;L.read<world.log.length;L.read++){const e=world.log[L.read],s=DAMAGE.indexOf(e.to),p=PIECES[e.i];if(!p||p.evo&&s===3)continue;wound(L,e.i,s);L.hurt.add(e.i);if(live&&p.t!=='objective'){const r=p.item,h=groundH(r.x,r.y);fx.ringDust(r.x-60,h+.2,90-r.y,s*3+3,4,2.4,1.6);}}
}
/* สร้างฉากทั้งแผนที่จากค่าใน sim.js ที่ setMap() เติมไว้ */
function build(){
 M=model();T=TH[M.id];late=false;TR=terrain(M);H=TR?TR.at:()=>0;GX=M.V/2+56;GZ=M.U/2+56;halos.length=shafts.length=0;
 const L={id:MAP.id,key:MAP.id+'_'+MAP.type,g:new THREE.Group(),gA:new THREE.Group(),gB:new THREE.Group(),stage:0,fall:9,flood:[],parts:[],stones:[],hurt:new Set(),world:null,read:0,GX,GZ,river:!!M.river,at:TR?(x,y)=>H(y-FIELD.y0,x-FIELD.x0):null,map:T.map};
 L.high=(x,y)=>heightAt(L,x,y);land=L; /* groundH ใช้ฉากที่กำลังสร้าง */
 const R=rng(77),G=ground(R),gm=groundMesh(G);L.g.add(gm);L.mat=gm.material;
 const far=(c,y,w,d,z=0,x=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),patch(new THREE.MeshLambertMaterial({color:L3(c)}),0));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;m.userData.own=true;L.g.add(m);return m;};
 const field=[],around=[],A_=[],B_=[];sink=field;
 if(M.id==='port'){const m=far('#ffffff',-1.2,500,900,0,M.V/2-14+250);m.material.map=FLOOD.clone();m.material.map.repeat.set(500/16,900/16);m.material.map.needsUpdate=true;m.material.color.set('#7fa6b8');for(let x=-G.W/2+3;x<G.W/2;x+=6)box(x,-1.7,M.V/2-14,5.9,1.9,1.2,'#6c6a66');for(let i=0;i<500;i++)box((R()-.5)*300,-1.18,M.V/2-8+R()*90,1+R()*3,.05,.3,'#8fc0d8');far(T.base,-.05,GX*2+400,1200,0,-(400+GX*2)/2+M.V/2-14);}
 else far(M.id==='city'?T.base:T.rim,TR?-3.95:-.08,1600,1600);
 let n=-1;MAP.items.forEach((o,j)=>{const p=M.items[j];if(o.b!=='N')n++;if(o.t==='flagpole'||o.t==='objective'||o.t==='vehicle')return;
  if(p.k==='evo'){sink=A_;late=false;const a=A_.length;A[p.t](p,rng(p.s),at(p));L.parts[n]=A_.slice(a);sink=B_;late=true;A[p.t](p,rng(p.s),at(p));late=false;sink=field;return;}
  const a=field.length;A[p.t](p,rng(p.s),at(p));if(o.b==='W'||o.b==='C'){L.parts[n]=field.slice(a);const q=rng(p.s+5),e=field.length,c=T.rock;for(let i=0;i<STONES;i++){const s=q()<.5,g=q()<.5?-1:1,k=(q()-.5)*.9,x=s?k*p.w:g*(p.w/2+.2+q()*.5),y=s?g*(p.d/2+.2+q()*.5):k*p.d,z=.5+q()*.8,cs=Math.cos(p.r),sn=Math.sin(p.r),u=p.u+x*cs-y*sn,v=p.v+x*sn+y*cs;box(u-M.U/2,H(u,v)-.1,v-M.V/2,z*1.2,z*.8,z,i%3?c:T.dark,q()*3);}L.stones[n]=field.slice(e);}});
 for(const h of M.highs){const B=at({...h,t:'plaza'});for(let i=0;i<3;i++)B(0,i*TOP/3,0,h.w-i*2.4,TOP/3,h.d-i*2.4,[T.rock2,T.rock,T.noise[1]][i]);for(const s of[-1,1])for(let a=-h.w/2+3;a<h.w/2-2.6;a+=1.3)B(a,TOP,s*(h.d/2-2.9),1.2,.8,.7,'#bba377');}
 {const L_=M.items.filter(o=>['tower','ruin','collapsed','logging','gantry'].includes(o.t));for(const o of L_.slice(0,10))shafts.push([o.v-M.V/2,H(o.u,o.v)+13,M.U/2-o.u,24,7]);} /* ลำแสงแดด */
 sink=around;surround(R);if(M.id==='city')skyline(rng(4021));outskirts(rng(733));
 const inF=b=>Math.abs(b.x)<M.V/2&&Math.abs(b.z)<M.U/2;for(const b of around)if(inF(b))field.push(b);const out=around.filter(b=>!inF(b));
 L.meshes=[...voxels(field,L.g),...voxels(out,L.g),...voxels(A_,L.gA),...voxels(B_,L.gB)];for(const q of L.stones)for(const b of q||[])setBox3(b.m,b.n,b,0);
 L.boxes=field.length+out.length+A_.length;L.reliefs=[relief([field,out,A_]),relief([field,out,B_])];L.relief=L.reliefs[0];L.gB.visible=false;L.g.add(L.gA,L.gB);
 if(MAP.evo.one.look==='flood')for(const f of MAP.items.filter(o=>o.t==='ford')){const m=flat(new THREE.PlaneGeometry(f.d+5,f.w+1),'#ffffff',0,FLOOD.clone());m.material.map.repeat.set(1,1);m.material.map.needsUpdate=true;m.position.copy(W(f.x,f.y,-.35));m.userData.own=true;L.g.add(m);L.flood.push(m);}
 L.beams=glow(L.g);scene.add(L.g);sink=null;return L;
}
/* นอกแผ่นพื้นออกไปอีก: ปิดขอบโลกให้เห็นเป็นภูมิประเทศต่อเนื่องเมื่อซูมออกสุด ใช้ชิ้นหยาบจำนวนน้อย */
function outskirts(R){
 const hu=M.U/2,hv=M.V/2,y0=TR?-4:0,des=M.id==='desert',B=(x,y,z,w,h,d,c,r=0)=>box(x,y0+y,z,w,h,d,c,r),spot=(near,far)=>{const s=R()*4|0,t=R()*2-1,o=near+R()*(far-near);return s<2?[t*(hu+far),(s?1:-1)*(hv+o)]:[(s===2?-1:1)*(hu+o),t*(hv+far)];};
 const n={desert:170,city:230,forest:900,port:120}[M.id];
 for(let i=0;i<n;i++){const[x,z]=spot(des?48:M.id==='forest'?50:58,des?150:M.id==='forest'?135:150);if(M.id==='port'&&z>0)continue;
  if(des){const w=9+R()*16,q=R()<.3?4:2;for(let k=0;k<q;k++)B(x+(R()-.5)*4,k*3.4,z+(R()-.5)*4,w*(1-k*.18),3.5,w*(1-k*.2)*(.6+R()*.5),k%2?T.rock:T.rock2,R()*.6);}
  else if(M.id==='forest'){const s=1.6+R()*1.5,g=pick(R,['#2f5a2e','#376534','#284f2b','#4f8436']);if(Math.abs(x+hu-M.river(z+hv))<9)continue;soft=1;B(x,0,z,.8*s,3*s,.8*s,'#5a3f26');for(let k=0;k<3;k++)B(x,(1.8+k*1.7)*s,z,(3.8-k*1.05)*s,1.8*s,(3.8-k*1.05)*s,g,k*.4);soft=0;}
  else{const w=10+R()*9,d=10+R()*8,h=(M.id==='city'?12+R()*30:7+R()*5);B(x,0,z,w,h,d,M.id==='city'?pick(R,['#a9a298','#b59d88','#8f969c','#a8937c','#3d5266']):pick(R,['#9aa9b5','#a8a294','#8fa39a']));for(let k=4;k<h;k+=4.2)B(x,k,z,w+.4,.5,d+.4,'#66625c');B(x,h,z,w*.4,1.6,d*.4,'#8c8f92');}}
}
/* ตึกสูงชั้นนอกของเมือง ปิดเส้นขอบฟ้าให้แน่น */
function skyline(R){for(let i=0;i<64;i++){const side=i%4,t=(Math.floor(i/4)+.5)/16,off=36+R()*16,L=side<2?M.U+80:M.V+40,s=t*L-L/2+R()*4,x=side<2?s:(side===2?-1:1)*(M.U/2+off),z=side<2?(side?1:-1)*(M.V/2+off):s,o={t:'commercial',u:x+M.U/2,v:z+M.V/2,w:9+R()*5,d:9+R()*4,r:(R()-.5)*.1,h:7+(R()*5|0)},q=rng(R()*1e9|0);(R()<.6?A.commercial:A.apartment)(o,q,at(o));}}
/* ความสูงที่เท้าทหารยืน: พื้น + ที่สูง + สะพานและท่าข้าม */
function heightAt(L,x,y){
 let h=L.at?L.at(x,y):0;
 for(const r of HIGHS){const c=r.length>4,a=c?x-r[4]:0,b=c?y-r[5]:0,d=c?Math.min(r[6]-Math.abs(a*r[8]+b*r[9]),r[7]-Math.abs(b*r[8]-a*r[9])):Math.min(x-r[0],r[1]-x,y-r[2],r[3]-y);if(d>0){const base=L.at?L.at(c?r[4]:(r[0]+r[1])/2,c?r[5]:(r[2]+r[3])/2):0,k=Math.min(2,Math.floor(d/1.2)),f=k===2?1:Math.min(1,1);h=Math.max(h,base+(k+f)*TOP/3-(1-smooth(0,.4,d-k*1.2))*TOP/3);}}
 if(L.river)for(let i=0;i<MAP.spans.length;i++){const r=MAP.spans[i];if(i){if(inR(x,y,r,1.5))h=Math.max(h,-.85);}else{const d=Math.max(Math.abs(y-(r[2]+r[3])/2)-(r[3]-r[2])/2,0);if(x>r[0]&&x<r[1]&&d<4)h=Math.max(h,.85-Math.max(0,d-1.6)*.36);}}
 return h;
}
/* แกลเลอรี asset (?gallery=แผนที่): ทุกชนิดของแผนที่นั้นบนพื้นเรียบ ชนิดละหนึ่งแถว ซ้ายไปขวาคือสภาพ 0-3 ใช้ตัวสร้างเดียวกับในเกมทั้งหมด */
function gallery(id){
 setMap(id,'cap');M=model();T=TH[id];TR=null;H=()=>0;late=false;halos.length=shafts.length=0;HIGHS.length=0;GX=GZ=240;
 const L={id,key:'gallery',g:new THREE.Group(),parts:[],stones:[],at:null,river:false,rows:[]},f=[];land=L;
 const p=new THREE.Mesh(new THREE.PlaneGeometry(900,900),patch(new THREE.MeshLambertMaterial({color:L3(T.base)}),0));p.rotation.x=-Math.PI/2;p.receiveShadow=true;L.g.add(p);sink=f;
 let n=0,z=0,col=0,deep=0;const list=Object.values(ASSETS).filter(a=>a.mapCompatibility.includes(id)&&A[a.id]);
 for(const a of list){const o=MAP.items.find(i=>i.t===a.id),w=o?o.w:a.size[0],d=o?o.d:a.size[1],k=a.destructible?4:1,step=Math.max(w,6)+5,X0=col?16:-(step*3+w)-16;
  for(let j=0;j<k;j++){const e=o&&o.b[1],q={t:a.id,u:M.U/2+X0+w/2+j*step,v:M.V/2+z+d/2,w,d,r:0,s:o?o.s:7,h:o&&o.h||(a.floors?a.floors[0]+1:undefined),k:'wall',show:1},from=f.length;
   late=!!(e&&j===3);A[a.id](q,rng(q.s),at(q));late=false;L.parts[n]=f.slice(from);const r=rng(q.s+5),b0=f.length;
   if(k>1)for(let i=0;i<STONES;i++){const g=r()<.5?-1:1,b=.5+r()*.8;box(q.u-M.U/2+(r()-.5)*w,0,q.v-M.V/2+g*(d/2+.4+r()*.5),b*1.2,b*.8,b,i%3?T.rock:T.dark,r()*3);}
   L.stones[n]=f.slice(b0);L.rows.push({n:n++,s:e&&j===3?0:j,a,first:!j,x:q.v-M.V/2,z:-(q.u-M.U/2),d});}
  deep=Math.max(deep,d);if(col++){col=0;z+=deep+9;deep=0;}}
 for(const b of f)b.x-=z/2;for(const r of L.rows)r.x-=z/2;for(const q of halos)q[0]-=z/2;
 L.meshes=voxels(f,L.g);for(const r of L.rows)wound(L,r.n,r.s);L.len=z;L.boxes=f.length;L.beams=glow(L.g);scene.add(L.g);sink=null;return L;
}
/* ซ่อนชิ้นเล็กเมื่อช่องอยู่ไกลกล้อง */
const LODD={high:520,med:330,low:190};
function lod(L,cam,q){const far=LODD[q]||330;for(const m of L.meshes)if(m.userData.fine)m.visible=cam.distanceTo(m.geometry.boundingSphere.center)<far;}
return{build,sync,lod,heightAt,gallery};
})();
const buildLand=SCENERY.build,groundH=(x,y)=>SCENERY.heightAt(land,x,y);
/* แผนที่จุดที่ต้องมองทะลุตึก: รอบทหาร รถ และจุดภารกิจ ช่องละ 2 ม. วัสดุของฉากอ่านไปเจาะเฉพาะส่วนที่บัง */
const see=(()=>{const N=160,D=new Uint8Array(N*N),want=new Uint8Array(N*N),t=new THREE.DataTexture(D,N,N,THREE.LuminanceFormat);t.magFilter=t.minFilter=THREE.LinearFilter;t.unpackAlignment=1;U.uSee.value=t;let wait=0;
 const mark=(x,z,r)=>{const i0=Math.max(0,(x-r)/2+N/2|0),i1=Math.min(N-1,(x+r)/2+N/2|0),j0=Math.max(0,(z-r)/2+N/2|0),j1=Math.min(N-1,(z+r)/2+N/2|0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(Math.hypot((i-N/2+.5)*2-x,(j-N/2+.5)*2-z)<r)want[j*N+i]=255;};
 return{step(dt,S){if((wait-=dt)>0)return;wait=.06;want.fill(0);if(phase!=='menu'){for(const u of S?S.units:[])if(!u.dead)mark(u.x-60,90-u.y,4.6);if(phase==='prep'){const r=SPAWN[me];mark((r[0]+r[1])/2-60,90-(r[2]+r[3])/2,13);}if(phase==='battle'&&G){const p=point(G);mark(p.x-60,90-p.y,9);}}
  let ch=false;for(let i=0;i<D.length;i++){const a=D[i],b=want[i];if(a!==b){D[i]=a<b?Math.min(255,a+52):Math.max(0,a-36);ch=true;}}if(ch)t.needsUpdate=true;}};})();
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
const flags=[['att',0],['att',1],['def',0],['def',1]].map(([side,k])=>{
 const g=new THREE.Group(),p=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,13,6),new THREE.MeshLambertMaterial({color:L3('#6b5a44')}));p.position.y=6.5;p.castShadow=true;const bar=new THREE.Mesh(new THREE.BoxGeometry(5,.25,.25),p.material);bar.position.set(2.1,12.3,0);
 const cl=new THREE.Mesh(new THREE.PlaneGeometry(4.4,7,1,8),new THREE.MeshLambertMaterial({map:BAN.ally,side:THREE.DoubleSide,alphaTest:.5}));cl.position.set(2.3,8.7,0);cl.castShadow=true;g.add(p,bar,cl);scene.add(g);return{side,k,g,cl};});

/* ---------- โซน เป้าหมาย รถ ---------- */
const pixTex=(w,h,f)=>{const t=toTex(new Pix(w,h).fill(f).canvas());t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;};
function flat(geo,color,op,map=null){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:L3(color),map,transparent:true,opacity:op,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));m.rotation.x=-Math.PI/2;m.renderOrder=3;scene.add(m);return m;}
function gridTex(w,h){const S=8,c=document.createElement('canvas');c.width=w*S;c.height=h*S;const g=c.getContext('2d'),rows=Math.max(3,Math.round(h/6.4));g.fillStyle='#ffffff38';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#ffffffd8';g.lineWidth=2;
 for(let i=1;i<5;i++){g.beginPath();g.moveTo(c.width*i/5,0);g.lineTo(c.width*i/5,c.height);g.stroke();}for(let i=1;i<rows;i++){g.beginPath();g.moveTo(0,c.height*i/rows);g.lineTo(c.width,c.height*i/rows);g.stroke();}g.lineWidth=6;g.strokeRect(1,1,c.width-2,c.height-2);return toTex(c);}
const zoneMesh={};
function drawLabel(s,text,col='#f3ecdd'){if(s.userData.t===text+col)return;s.userData.t=text+col;const c=s.material.map.image.getContext('2d');c.clearRect(0,0,512,96);c.font='700 52px "Chakra Petch",sans-serif';c.textAlign='center';const w=c.measureText(text).width+44;c.fillStyle='#101215d8';c.fillRect(256-w/2,14,w,68);c.fillStyle=col;c.fillRect(256-w/2,14,6,68);c.fillText(text,259,66);s.material.map.needsUpdate=true;}
function label(){const g=document.createElement('canvas');g.width=512;g.height=96;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(g),depthTest:false,fog:false}));s.scale.set(24,4.5,1);s.renderOrder=9;overlay.add(s);return s;}
const zoneLabel=[label()];
const ringTex=R=>pixTex(R*16+8,R*16+8,(x,y)=>{const c=R*8+4,d=Math.hypot(x+.5-c,y+.5-c)/8,a=Math.atan2(y-c,x-c)/6.2832*R*2.4,on=((a%1)+1)%1<.74;if(d>R+.12||d<R-1)return null;if(d>R||d<R-.86||!on)return on||d>R-.6&&d<R-.3?[60,34,20,190]:null;return d>R-.3?[255,236,150]:[255,211,77];});
const ringMaps=[ringTex(10),ringTex(20)];
const marks=POINTS.map(p=>{const rings=[10,20].map((R,i)=>{return flat(new THREE.PlaneGeometry(R*2+1,R*2+1,R*2,R*2),'#ffffff',.95,ringMaps[i]);});const l=label();
 const g=new THREE.Group(),b=new Build(false);b.at(0,0,0,()=>{b.box('stone',0,0,1.8,1.8,0,.5,{nocon:true});b.box('conc',0,0,1.1,1.1,.5,.4,{nocon:true});flagpole(b,0,0,.8,8.6,p.n==='A'?'flagN':'flag');b.dec('sign'+p.n,0,.9,.75,0,{w:1.3,h:1.3});b.dec('sign'+p.n,0,.9,-.75,Math.PI,{w:1.3,h:1.3});});b.mesh(g);scene.add(g);return{rings,l,flag:g};});
/* สถานีเรดาร์: เป้าหมายของภารกิจทำลาย จานหมุนได้ */
const targets=POINTS.map(p=>{const g=new THREE.Group(),b=new Build(false),dish=new THREE.Group(),e=new Build(false);
 b.box('stone',0,0,3.6,3.6,0,.5,{nocon:true});b.box('metal',0,0,3,3,.5,2.7,{c:'#90a98e',nocon:true,ground:false});for(const s of[0,1,2,3])b.at(0,0,s*Math.PI/2,()=>{b.dec(s&1?'console':'vent',0,1.3,1.53,0);b.dec('hazard',0,.55,1.53,0,{w:3});});
 b.cyl('metal',0,0,.6,1.4,3.2,{c:'#7f948c'});b.pbox('ammo',1.9,1.2,1.1,1.1,0,1.1,{nocon:true});b.bar([-1.3,3.2,-1.3],[-1.3,6.6,-1.3],.07,'metal');b.dec('white',-1.3,6.5,-1.3,0,{w:.4,h:.4,c:[4,.5,.3]});
 const n=12,P=(i,r,z)=>{const a=i/n*6.283;return[Math.cos(a)*r,Math.sin(a)*r*.72+.6,z];},f=PX/T;for(let i=0;i<n;i++)for(const[r0,z0,r1,z1,k]of[[0,-.5,1.3,-.3,.9],[1.3,-.3,2.6,.35,1.12]]){const Q=[P(i,r0,z0),P(i,r1,z1),P(i+1,r1,z1),P(i+1,r0,z0)],uv=Q.map(q_=>[q_[0]*f,q_[1]*f]),c=lin('#f0e2c4').map(v=>v*k);e.quad('metal',Q,uv,c,[0,.5,.8]);e.quad('metal',Q.slice().reverse(),uv.slice().reverse(),c.map(v=>v*.6),[0,.2,-1]);}
 e.bar([0,.6,-.4],[0,.7,1.9],.08,'metal');e.pbox('dark',0,1.9,.4,.4,.5,.4,{nocon:true});e.bar([0,-.9,-.3],[0,.6,-.5],.16,'metal');b.mesh(g);e.mesh(dish);dish.position.y=5.3;g.add(dish);g.userData.dish=dish;scene.add(g);return g;});
const car=new THREE.Group();{const b=new Build(false);b.at(0,0,0,()=>truck(b,{nocon:true}));b.mesh(car);scene.add(car);}
/* วงรอบรถเท่ารัศมีคุ้มกันจริงในกติกา ป้ายวาดทับทหารเพื่อให้หารถเจอแม้ถูกล้อม */
const carRing=flat(new THREE.PlaneGeometry(17,17,14,14),'#ffffff',.95,ringTex(radius({type:'escort'}))),carLabel=label();
/* ป้ายจุดรอง: บอกชื่อสถานที่ ไม่มีผลต่อกติกา */
const sideLabel=[label(),label()];
/* แผ่นที่วางแนบพื้นตามเนิน: ปรับความสูงของจุดเดิม ไม่สร้างใหม่ */
function drape(m,x,y,lift=.2){const p=m.geometry.attributes.position,b=groundH(x,y);m.position.copy(W(x,y,b));for(let i=0;i<p.count;i++)p.setZ(i,groundH(x+p.getX(i),y+p.getY(i))-b+lift);p.needsUpdate=true;}
/* ย้ายของที่ใช้ร่วมกันไปยังแผนที่ปัจจุบัน */
function placeMarks(){
 marks.forEach((m,i)=>{const p=POINTS[i],h=groundH(p.x,p.y);m.rings.forEach(r=>drape(r,p.x,p.y,.22));m.l.position.copy(W(p.x,p.y,h+11));m.flag.position.copy(W(p.x,p.y,h));targets[i].position.copy(W(p.x,p.y,h));});
 SIDES.forEach((p,i)=>{sideLabel[i].position.copy(W(p.x,p.y,groundH(p.x,p.y)+7));drawLabel(sideLabel[i],p.place,'#a9a79f');});
 for(const f of flags){const r=SPAWN[f.side],x=f.k?r[1]+.6:r[0]-.6,y=f.side==='att'?r[3]-1:r[2]+1;f.g.position.copy(W(x,y,groundH(x,y)));}
 for(const s of['att','def']){let m=zoneMesh[s];const r=SPAWN[s],w=r[1]-r[0];if(!m)m=zoneMesh[s]=flat(new THREE.PlaneGeometry(w,w,12,12),'#ffffff',.8,gridTex(w,w));drape(m,(r[0]+r[1])/2,(r[2]+r[3])/2,.16);}
}
/* เปลี่ยนแผนที่หรือภารกิจ: ฉากของเมนูเก็บไว้ ฉากอื่นคืนหน่วยความจำเมื่อเลิกใช้ */
const HOME='desert',HOME_KEY='desert_cap';
function dropLand(L){scene.remove(L.g);L.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isInstancedMesh&&o.dispose)o.dispose();if(o.userData.own&&o.material.map)o.material.map.dispose();if(o.material&&(o.material.isShaderMaterial||o.userData.own))o.material.dispose();});L.mat.map.dispose();L.mat.dispose();delete lands[L.key];}
function useLand(id,type){
 setMap(id,type);const key=MAP.id+'_'+MAP.type;if(land&&land.key===key)return;
 if(land){land.g.visible=false;if(land.key!==HOME_KEY)dropLand(land);}
 land=lands[key]||(lands[key]=buildLand());land.g.visible=true;land.beams.visible=(QUALITY[SET.quality]||QUALITY.med).shafts;GX=land.GX;GZ=land.GZ;
 U.uHalf.value.set((FIELD.x1-FIELD.x0)/2,(FIELD.y1-FIELD.y0)/2);cine.limit(GX-4,GZ-4);placeMarks();
}
const landReady=(id,type)=>!!lands[id+'_'+type];
/* ---------- ทหารและเอฟเฟกต์: วาดเป็นชุดเดียวด้วย instancing ---------- */
const MAXU=200,MAXT=96,MAXP=1000;
/* atlas 2048×2048 เก็บเฟรมที่ใช้ล่าสุด 1,764 ช่อง วาดช่องใหม่เมื่อต้องใช้ จำกัดเวลาต่อเฟรม ถ้าไม่ทันให้ค้างช่องเดิมไว้ก่อน */
const SHEET={w:2048,h:2048,cols:2048/CELL|0,n:(2048/CELL|0)**2,map:new Map(),keys:[],used:[],hand:0,tick:0,left:0,drawn:0};
const sheetTex=new THREE.DataTexture(new Uint8Array(SHEET.w*SHEET.h*4),SHEET.w,SHEET.h,THREE.RGBAFormat);sheetTex.magFilter=sheetTex.minFilter=THREE.NearestFilter;sheetTex.needsUpdate=true;
const tileTex=new THREE.DataTexture(TILE_,CELL,CELL,THREE.RGBAFormat),tilePos=new THREE.Vector2();
function cellFor(t,an,f,d,look,old){
 const key=(((t.id*ANIMN.length+ANIM[an].id)*8+f)*8+d)*15+look;let c=SHEET.map.get(key);
 if(c===undefined){
  if(SHEET.left<=0&&old>=0&&SHEET.used[old]>=SHEET.tick-1){SHEET.used[old]=SHEET.tick;return old;}
  do{SHEET.hand=(SHEET.hand+1)%SHEET.n;}while(SHEET.used[SHEET.hand]>=SHEET.tick-60&&SHEET.keys.length>=SHEET.n&&(SHEET.scan=(SHEET.scan||0)+1)<SHEET.n);
  while(SHEET.used[SHEET.hand]>=SHEET.tick-1)SHEET.hand=(SHEET.hand+1)%SHEET.n;
  SHEET.scan=0;c=SHEET.hand;if(SHEET.keys[c]!==undefined)SHEET.map.delete(SHEET.keys[c]);SHEET.keys[c]=key;SHEET.map.set(key,c);
  const t0=performance.now(),{P,fall}=pose(t,an,f,LOOK[look%5],[-.35,0,.4][look/5|0]);raster(TILE_,P,d*Math.PI/4,fall);
  renderer.copyTextureToTexture(tilePos.set(c%SHEET.cols*CELL,(c/SHEET.cols|0)*CELL),tileTex,sheetTex);SHEET.left-=performance.now()-t0;SHEET.drawn++;
 }
 SHEET.used[c]=SHEET.tick;return c;
}
Object.assign(U,{uSheet:{value:sheetTex},uSheetS:{value:new THREE.Vector2(SHEET.w,SHEET.h)},uRight:{value:new THREE.Vector3()},uBack:{value:new THREE.Vector3()},uSunRight:{value:new THREE.Vector3()},uStretch:{value:1/Math.cos(PITCH)},uPix:{value:1},uBar:{value:1},uShOn:{value:1},uAtlas:{value:MATS.cut.map}});
function inst(max,attrs){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);const a={};for(const k in attrs){a[k]=new THREE.InstancedBufferAttribute(new Float32Array(max*attrs[k]),attrs[k]);a[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a[k]);}g.instanceCount=0;return{g,a};}
const uni=inst(MAXU,{iPos:3,iF:4,iT:4});
const V_UNIT=`attribute vec3 iPos;attribute vec4 iF;attribute vec4 iT;uniform vec3 uRight,uBack,uSunRight,uSun;uniform vec2 uSheetS;uniform float uStretch,uFree;varying vec2 vUv,vC;varying vec4 vF,vT;varying vec3 vS;
void main(){vec2 c=position.xy;vC=c;vF=iF;vT=iT;vUv=vec2((iF.x+c.x)*48./uSheetS.x,(iF.y+1.-c.y)*48./uSheetS.y);float h=(c.y*48.-5.)/8.*iF.z;`;
const F_UNIT='uniform sampler2D uSheet;uniform float uTime;varying vec2 vUv,vC;varying vec4 vF,vT;varying vec3 vS;\n';
/* กล้องบัญชาการใช้ทิศเดียวทั้งสนาม กล้องภาพยนตร์ (uFree) หันแผ่นภาพเข้าหากล้องรายคน และเอนลงเมื่อมองจากด้านบน */
const bodyV=V_UNIT+`vec3 R=uRight,Y=vec3(0.,uStretch,0.),K=uBack*1.4;
 if(uFree>0.){vec3 e=cameraPosition-iPos-vec3(0.,3.,0.);float l=max(length(e),.01),s=e.y/l,k=max(length(e.xz)/l,.001),a=min(1./k,1.35);vec3 b=normalize(mix(uBack,vec3(e.x,0.,e.z)/max(length(e.xz),.001),uFree)+vec3(1e-4,0.,0.));
  R=vec3(b.z,0.,-b.x);Y=mix(Y,vec3(0.,a,0.)-b*((1.-a*k)/(abs(s)>.3?s:1.)),uFree);K=mix(K,e/l*min(1.4,l*.3),uFree);}
 vec3 p=iPos+R*(c.x-.5)*6.*iF.z+Y*h;vS=iPos+R*(c.x-.5)*3.+vec3(0.,max(h,.3)*.8+.4,0.)+vec3(uSun.x,0.,uSun.z)*2.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vec4 q=projectionMatrix*viewMatrix*vec4(p+K,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`;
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
const ghosts=add(uni.g,mk(bodyV,F_UNIT+TEAMC+'void main(){if(texture2D(uSheet,vUv).a<.5||vT.w<.5)discard;vec2 g=floor(vC*48.);if(mod(g.x+g.y,2.)<.5)discard;gl_FragColor=vec4(team(vT.x)*1.1,1.);}',{depthFunc:THREE.GreaterDepth,depthWrite:false}),1);
add(uni.g,mk(V_UNIT+`float e=iF.z*(iT.x>1.5?1.3:1.)*4.75;vec3 p=iPos+vec3((c.x-.5)*e,.14,(c.y-.5)*e);vS=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vec4 q=projectionMatrix*viewMatrix*vec4(p+mix(uBack*.7,(cameraPosition-p)*min(.2,.7/max(length(cameraPosition-p),.01)),uFree),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`,
 F_UNIT+TEAMC+`void main(){vec2 g=floor(vC*38.)-18.5;float r=length(g)/8.;if(r<1.15){if(r<.95&&mod(g.x+g.y,2.)<1.)gl_FragColor=vec4(.035,.025,.035,1.);else discard;return;}
 if(vT.w<1.5||r>2.15)discard;gl_FragColor=vec4(r>1.98||r<1.27?(vT.x>1.5&&r>1.9?vec3(2.):vec3(.02,.015,.03)):team(vT.x)*(r>1.7?1.7:1.25),1.);}`,{depthWrite:false,side:THREE.DoubleSide}),1);
const bars=inst(MAXU,{iPos:3,iT:4});
add(bars.g,mk(`attribute vec3 iPos;attribute vec4 iT;uniform float uBar,uBarMin,uFree;varying vec2 vC;varying vec4 vT;void main(){vC=position.xy;vT=iT;vec4 p=projectionMatrix*viewMatrix*vec4(iPos,1.);float s=mix(uBar,clamp(projectionMatrix[1][1]/max(p.w,1.),uBarMin,uBarMin*3.6),uFree);p.xy+=(position.xy-.5)*vec2(4.2*s*projectionMatrix[0][0]/projectionMatrix[1][1],.82*s)*iT.z*p.w;gl_Position=p;}`,
 'varying vec2 vC;varying vec4 vT;void main(){vec2 g=vC*vec2(34.,7.);if(g.x<1.||g.x>33.||g.y<1.||g.y>6.){gl_FragColor=vec4(.07,.05,.08,1.);return;}float k=(g.x-1.)/32.;vec3 c=mod(vT.x,2.)<.5?vec3(0.,.9,1.):vec3(1.,.12,.7);gl_FragColor=vec4(k<vT.y?(g.y>4.?mix(c,vec3(1.),.45):c):vec3(.25,.2,.24),1.);}',{depthTest:false,depthWrite:false}),5,overlay);
/* เส้นกระสุน */
const BLEND={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
const tr=inst(MAXT,{iA:3,iB:3,iK:1}),tracers=[];
add(tr.g,mk('attribute vec3 iA,iB;attribute float iK;varying vec3 vC;void main(){vC=vec3(position.xy,iK);vec4 a=projectionMatrix*viewMatrix*vec4(iA,1.),b=projectionMatrix*viewMatrix*vec4(iB,1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)+1e-5);vec4 p=mix(a,b,position.x);p.xy+=vec2(-d.y*projectionMatrix[0][0],d.x*projectionMatrix[1][1])*(position.y-.5)*.36;gl_Position=p;}',
 'varying vec3 vC;void main(){float e=1.-abs(vC.y*2.-1.),k=smoothstep(vC.z-.55,vC.z,vC.x)*step(vC.x,vC.z);gl_FragColor=vec4(vec3(5.,3.2,1.3)*k*e+vec3(.5,.36,.2)*e*.5,0.);}',BLEND),5);
/* ---------- VFX: เปลวไฟ ควัน ฝุ่น ประกายไฟ ----------
   แผ่นภาพ 512×512 ช่องละ 64 วาดด้วยโค้ดตอนโหลด แถวละ 8 เฟรมตามอายุ  FXR = [แถว, ความละเอียดต่อเฟรม, จำนวนเฟรม]
   ทุกเม็ดอยู่ใน instancing ชุดเดียว  mode: 0 หันหากล้อง, 1 หันตามทิศ dir (เปลวปากกระบอก), 2 แปะพื้น
   อ่านผลจากการจำลองอย่างเดียว ไม่เขียนกลับ จึงใช้ Math.random ได้โดยผลรบไม่เปลี่ยน */
const FXR={fire:[0,48,8],smoke:[1,32,8],dust:[2,20,8],flame:[3,24,4],star:[4,24,4],glow:[5,32,1],scorch:[6,40,1],spark:[7,4,1],plus:[7,9,1,1],ring:[7,64,1,2],clod:[7,5,1,3]};
const FXTEX=(()=>{
 const N=512,D=new Uint8Array(N*N*4),HOT=['#2a1712','#5a2416','#a83a16','#e8701e','#ffb23a','#ffe38a','#fffbe6'].map(rgb),GREY=['#5c5854','#807b75','#a5a099','#c8c3ba','#e6e2d8'].map(rgb);
 const cellPaint=(row,i,n,fn)=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=fn(x-(n-1)/2,(n-1)/2-y,x,y);if(!c)continue;const j=((N-1-(row*64+y))*N+i*64+x)*4;D[j]=c[0];D[j+1]=c[1];D[j+2]=c[2];D[j+3]=c[3]??255;}};
 const lumps=(s,n,R)=>Array.from({length:n},(_,i)=>{const a=h2(i,s)*6.283,d=Math.sqrt(h2(i,s+9))*R*.62;return[Math.cos(a)*d,Math.sin(a)*d,R*(.34+h2(i,s+17)*.26)];});
 /* ก้อนกลมซ้อนกัน คืน [ความสว่างจากซ้ายบน, ระยะลึกจากขอบ] */
 const body=(L,x,y,g)=>{let z=-1,b=null;for(const[a,c,r0]of L){const r=r0*g,dx=(x-a*g)/r,dy=(y-c*g)/r,q=1-dx*dx-dy*dy;if(q>0&&Math.sqrt(q)*r>z){z=Math.sqrt(q)*r;b=[.5-dx*.34+dy*.42,Math.sqrt(q)];}}return b;};
 const cut=(x,y,t,s)=>h2((x>>1)+s,(y>>1)+s*3)<t;
 const F=lumps(3,13,23),S=lumps(41,10,15),U=lumps(77,8,9);
 for(let i=0;i<8;i++){const t=i/7;
  cellPaint(0,i,48,(x,y,px,py)=>{const b=body(F,x,y,.5+.5*Math.sqrt(t));if(!b||cut(px,py,(t-.45)*1.5,i))return null;const h=1.08-t*1.15+b[1]*.5+(b[0]-.5)*.3-Math.hypot(x,y)/48+(vn(px/6,py/6+i,9)-.5)*.9*(.4+t);return HOT[clamp(h*6.4|0,0,6)];});
  cellPaint(1,i,32,(x,y,px,py)=>{const b=body(S,x,y,.62+.38*t);if(!b||cut(px,py,(t-.35)*1.5,i+5))return null;return GREY[clamp((b[0]+(vn(px/4,py/4,8)-.5)*.35)*5|0,0,4)];});
  cellPaint(2,i,20,(x,y,px,py)=>{const b=body(U,x,y,.6+.4*t);if(!b||cut(px,py,(t-.2)*1.25,i+11))return null;return GREY[clamp(1+(b[0]+(h2(px>>1,py>>1)-.5)*.3)*4|0,1,4)];});}
 /* เปลวปากกระบอก: โคนอยู่ซ้าย ปลายแหลมไปขวา */
 for(let i=0;i<4;i++)cellPaint(3,i,24,(x,y,px)=>{const u=px/23,late=i>1,w=(late?3.2:5.4)*Math.sin(Math.PI*Math.pow(u,.55))*(1-u*.45)+(h2(px>>1,i)*2.4-.8)*(1-u),d=Math.abs(y)+.2;const side=!late&&Math.abs(px-4)<2&&Math.abs(y)<8-i*2;if(d>w&&!side)return null;const h=1.1-d/Math.max(w,1)*.6-u*.35-(late?.22:0);return HOT[clamp(h*6.4|0,2,6)];});
 /* แสงกระทบ: แฉกยาวไม่เท่ากัน */
 for(let i=0;i<4;i++)cellPaint(4,i,24,(x,y)=>{const a=Math.atan2(y,x),r=Math.hypot(x,y),k=(a/6.283+1)*9,s=Math.abs(k%1-.5)*2,l=(5+h2(k|0,3)*7)*(1-i*.17),e=l*(1-s)*(1-s)+3.6-i;return r<e?HOT[clamp(7.6-r/e*3.4-i*.7|0,2,6)]:null;});
 cellPaint(5,0,32,(x,y)=>{const k=Math.max(0,1-Math.hypot(x,y)/15.5),v=Math.ceil(k*k*8)/8*255;return v?[v,v,v]:null;});
 cellPaint(6,0,40,(x,y,px,py)=>{const r=Math.hypot(x,y)/19+(vn(px/5,py/5,8)-.5)*.7;return r>.92||r>.5&&(px+py&1)?null:[26,20,18];});
 cellPaint(7,0,4,(x,y)=>Math.abs(x)+Math.abs(y)<2.2?[255,255,255]:null);
 cellPaint(7,1,9,(x,y)=>Math.abs(x)<1.6&&Math.abs(y)<4.1||Math.abs(y)<1.6&&Math.abs(x)<4.1?[255,255,255]:null);
 cellPaint(7,2,64,(x,y)=>{const r=Math.hypot(x,y);return r<31&&r>27&&(Math.atan2(y,x)*8/6.283+8)%1<.8?[255,255,255]:null;});
 cellPaint(7,3,5,(x,y)=>Math.abs(x)+Math.abs(y)<3?(x+y<0?[92,70,52]:[150,118,84]):null);
 const t=new THREE.DataTexture(D,N,N,THREE.RGBAFormat);t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true;return t;
})();
const pf=inst(MAXP,{iPos:3,iF:4,iT:4,iD:4});
{const m=mk(`attribute vec3 iPos;attribute vec4 iF,iT,iD;varying vec2 vC,vO;varying float vN;varying vec4 vT;void main(){vC=position.xy;vO=iF.yz;vN=iF.w;vT=iT;vec2 q=position.xy-.5;vec4 p;
 if(iD.w>1.5)p=viewMatrix*vec4(iPos+vec3(q.x,0.,-q.y)*iF.x,1.);
 else{p=viewMatrix*vec4(iPos,1.);if(iD.w>.5){vec2 d=(viewMatrix*vec4(iD.xyz,0.)).xy;float l=length(d);d=l>.01?d/l:vec2(1.,0.);q=d*position.x*max(l,.45)+vec2(-d.y,d.x)*q.y;}p.xy+=q*iF.x;p.z+=1.;}gl_Position=projectionMatrix*p;}`,
 'uniform sampler2D uFx;varying vec2 vC,vO;varying float vN;varying vec4 vT;void main(){vec2 g=min(floor(vec2(vC.x,1.-vC.y)*vN),vN-1.)+.5;vec4 t=texture2D(uFx,vec2(vO.x+g.x/512.,vO.y-g.y/512.));if(t.a<.5)discard;gl_FragColor=vec4(pow(t.rgb,vec3(2.2))*vT.rgb,vT.a);}',{...BLEND,side:THREE.DoubleSide});m.uniforms.uFx={value:FXTEX};add(pf.g,m,4);}
/* สีฝุ่นตามพื้นของแผนที่ */
const DUST={desert:[1.35,1.02,.7],city:[.92,.9,.88],forest:[.86,.74,.52],port:[.9,.92,.94]};
const FXQ={low:.4,med:.7,high:1};
const fx=(()=>{
 const P=[],fires=[];let q=1,spots=[],mapId='';
 const R=(a,b)=>a+Math.random()*(b-a),dustC=()=>DUST[MAP.id]||DUST.desert;
 /* k ความทึบ, add 1 = แสงล้วน, g แรงโน้มถ่วง, drag แรงต้าน, wait หน่วงก่อนเกิด, fade ช่วงท้ายที่จางหาย */
 const put=(k,x,h,z,size,life,o={})=>{if(P.length>=MAXP*q)P.splice(P.findIndex(p=>p.r!==FXR.fire),1);P.push({r:FXR[k],x,h,z,size,life,t:0,vx:0,vy:0,vz:0,g:0,drag:0,grow:0,c:[1,1,1],k:1,add:0,wait:0,mode:0,d:null,fade:.35,floor:null,...o});};
 const many=n=>{const v=n*q;return(v|0)+(Math.random()<v%1?1:0);};
 const glow=(x,h,z,size,life,c,wait=0)=>put('glow',x,h,z,size,life,{mode:2,add:1,c,fade:1,wait});
 const dust=(x,h,z,size,life,o={})=>put('dust',x,h,z,size,life,{c:dustC(),k:.6,grow:1.1,vy:.7,drag:1.4,...o});
 const smoke=(x,h,z,size,life,dark,o={})=>put('smoke',x,h,z,size,life,{c:[dark,dark*.95,dark*.92],k:.72,grow:1.5,vy:2.6,vx:1.1,drag:.35,fade:.6,...o});
 const sparks=(x,h,z,n,v,c=[6,3.2,1.1])=>{for(let i=many(n);i--;){const a=R(0,6.283),s=v*R(.35,1);put('spark',x,h,z,R(.3,.55),R(.25,.7),{vx:Math.cos(a)*s,vz:Math.sin(a)*s,vy:R(.4,1.1)*v,g:22,add:1,c,fade:.5,floor:h>1?0:h-.2});}};
 const ringDust=(x,h,z,n,v,size,life)=>{const m=Math.max(4,many(n));for(let i=0;i<m;i++){const a=i/m*6.283+R(-.2,.2),s=v*R(.75,1.15);dust(x+Math.cos(a)*.8,h+R(.2,.8),z+Math.sin(a)*.8,size*R(.8,1.2),life*R(.8,1.2),{vx:Math.cos(a)*s,vz:Math.sin(a)*s,vy:R(.4,1.4),drag:2.6,k:.75});}};
 /* s=1 คือระเบิดของ Grenadier ลูกไฟกว้างเท่าวงระเบิดจริง */
 const blast=(x,h,z,s=1)=>{
  const D=BLAST*2*s;glow(x,h+.2,z,D*3.4,.55,[4.5,2.2,.8]);put('star',x,h+1.4*s,z,D*1.15,.13,{add:1,c:[5,4,2.6],fade:.2});
  for(let i=0;i<4+many(4);i++){const a=R(0,6.283),d=i?R(.1,.3)*D:0;put('fire',x+Math.cos(a)*d,h+R(.6,2.6)*s,z+Math.sin(a)*d,D*(i?R(.5,.8):1.05),R(.65,1.05)*Math.sqrt(s),{c:[2.9,2.3,1.9],vy:R(1.5,4)*s,drag:1.5,grow:.35,wait:i?R(0,.13):0,k:.96,fade:.25});}
  for(let i=many(13);i--;){const a=R(0,6.283),d=R(0,.4)*D;smoke(x+Math.cos(a)*d,h+R(1,3.4)*s,z+Math.sin(a)*d,D*R(.45,.75),R(3,5.2)*Math.sqrt(s),R(.16,.34),{wait:R(.12,.45),vy:R(2.4,4.6)*Math.sqrt(s)});}
  sparks(x,h+1,z,24*s,12*Math.sqrt(s));for(let i=many(9*s);i--;){const a=R(0,6.283),v=R(3,9);put('clod',x,h+.8,z,R(.35,.75),R(.7,1.2),{vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:R(6,13),g:26,floor:h,c:dustC().map(v=>v*.8),fade:.15});}
  ringDust(x,h,z,12*s,9*Math.sqrt(s),2.6*Math.sqrt(s),1.5);put('scorch',x,h+.1,z,D*1.05,16,{mode:2,k:.62,fade:.3});
  };
 return{list:P,put,blast,dust,ringDust,
  shot(u,x,h,z,dx,dz){
   const r=u.t.role,big=r==='snp'?4.6:u.t.kind==='Fortress Gunner'?4.4:r==='hvy'?3.7:r==='gre'?2.8:r==='med'||u.t.kind==='Shield Guard'?2.3:3.1,L=big*R(.85,1.15);
   put('flame',x+dx*1.9,h,z+dz*1.9,L,.085,{mode:1,d:[dx,0,dz],c:[4.6,3.4,2.2],frame:Math.random()<.5?0:1,fade:.01});glow(x+dx*2.6,h-2.4,z+dz*2.6,big*2.3,.1,[1.5,.95,.42]);
   const wisps=r==='snp'||r==='gre'?3:r==='hvy'?.45:.8;for(let i=many(wisps);i--;)smoke(x+dx*(2.6+i*.7),h+.1,z+dz*(2.6+i*.7),R(.9,1.3)*(wisps>1?1.35:1),R(.6,1.1),R(.75,1),{vx:dx*2.6+.5,vz:dz*2.6,vy:R(.7,1.4),k:.34,drag:1.8});},
  /* hard = โดนที่กำบังหรือเป้าหมายภารกิจ */
  impact(x,h,z,hard){if(hard){put('star',x,h,z,R(1.3,2),.1,{add:1,c:[3.4,2.6,1.7],fade:.3});sparks(x,h,z,4,6);smoke(x,h,z,1.1,.7,.8,{k:.35,vy:1});}
   else{for(let i=many(2.4);i--;)dust(x+R(-.3,.3),h+.3,z+R(-.3,.3),R(.9,1.4),R(.45,.8),{vy:R(2,4.4),vx:R(-.8,.8),k:.75,drag:2.4});if(Math.random()<.4*q)put('clod',x,h+.3,z,.35,.5,{vx:R(-2,2),vz:R(-2,2),vy:R(4,7),g:24,floor:h,c:dustC().map(v=>v*.8)});}},
  struck(x,h,z){put('star',x,h,z,R(1.8,2.5),.12,{add:1,c:[3.2,2.7,2],fade:.3});sparks(x,h,z,2.5,4.5,[4,3,1.8]);},
  fall(x,h,z){ringDust(x,h,z,7,3.6,1.7,.9);},
  heal(x,h,z){put('plus',x+R(-1.3,1.3),h+R(1.2,3.4),z+R(-.4,.4),R(.7,1.05),R(.8,1.2),{vy:R(1.7,2.6),add:.35,k:.95,c:[.35,2.6,.75],fade:.4});},
  care(x,h,z){const a=R(0,6.283);put('spark',x+Math.cos(a)*1.9,h+.3,z+Math.sin(a)*1.9,R(.3,.5),R(.6,1),{vy:R(2,3.6),add:1,c:[.5,3.4,1.1],fade:.5});},
  revive(x,h,z){glow(x,h+.2,z,11,.7,[.35,2.4,.8]);put('ring',x,h+.2,z,3,.7,{mode:2,add:1,grow:2.6,c:[.4,3,1],fade:.7});for(let i=0;i<7;i++)this.heal(x,h,z);for(let i=many(16);i--;)this.care(x,h,z);},
  arrive(x,h,z){ringDust(x,h,z,9,5,2.1,1.2);put('ring',x,h+.2,z,2.5,.6,{mode:2,add:1,grow:2.4,c:[1.6,1.9,2.2],fade:.7});},
  /* ไฟไหม้ค้างหลังเป้าหมายพัง */
  burn(x,h,z,life){fires.push({x,h,z,t:0,life,n:0});},
  clear(){P.length=fires.length=0;},
  step(dt){
   q=FXQ[SET.quality]||.7;if(reduce)q*=.5;
   if(mapId!==land.key){mapId=land.key;this.clear();
    /* ควันลอยจากซากตึกและซากรถ เลือกให้กระจายกันและห่างจุดยึด */
    spots=[];for(const p of PIECES){const wreck=/^(wreck|car|tank)$/.test(p.t);if(!wreck&&!/^(ruin|collapsed|radar)$/.test(p.t))continue;const r=p.r,x=(r[0]+r[1])/2,y=(r[2]+r[3])/2,s={x,y,h:groundH(x,y)+(wreck?1.8:4.5),n:Math.random()};if(spots.length<5&&POINTS.every(o=>dist(o,s)>13)&&spots.every(o=>dist(o,s)>26))spots.push(s);}}
   for(const s of spots)if((s.n-=dt)<=0){s.n=.55/Math.max(q,.4)*R(.8,1.2);smoke(s.x-60+R(-.8,.8),s.h,90-s.y+R(-.8,.8),R(2.6,3.6),R(5,7),R(.22,.4),{vy:R(2.4,3.2),vx:R(.9,1.6),k:.5,drag:.04,grow:2.2});}
   for(let i=fires.length-1;i>=0;i--){const f=fires[i];f.t+=dt;if(f.t>f.life){fires.splice(i,1);continue;}if((f.n-=dt)<=0){f.n=.13/Math.max(q,.4);const k=1-f.t/f.life;smoke(f.x+R(-1,1),f.h+2,f.z+R(-1,1),R(2.6,4),R(3.5,5.5),R(.12,.26),{vy:R(3,4.6),k:.62*Math.min(1,k*3),grow:2,drag:.1});
    if(Math.random()<k*1.3){put('fire',f.x+R(-1.8,1.8),f.h+R(.4,1.2),f.z+R(-1.3,1.3),R(1.8,3),R(.45,.75),{vy:R(1.8,3),c:[2.8,2,1.5],grow:-.4,fade:.3});glow(f.x,f.h+.2,f.z,13,.3,[.9*k,.42*k,.13*k]);}if(Math.random()<.35)sparks(f.x,f.h+1.5,f.z,2,4.5);}}
   for(let i=P.length-1;i>=0;i--){const p=P[i];if(p.wait>0){p.wait-=dt;continue;}if((p.t+=dt)>=p.life){P[i]=P[P.length-1];P.pop();continue;}
    const e=Math.exp(-p.drag*dt);p.vx*=e;p.vz*=e;p.vy=p.vy*e-p.g*dt;p.x+=p.vx*dt;p.h+=p.vy*dt;p.z+=p.vz*dt;if(p.floor!==null&&p.h<p.floor+.1){p.h=p.floor+.1;p.vy*=-.3;p.vx*=.5;p.vz*=.5;}
    p.far=p.mode===2?1e9:(p.x-camera.position.x)**2+(p.h-camera.position.y)**2+(p.z-camera.position.z)**2;}
   /* ควันทึบต้องวาดจากไกลมาใกล้ */
   const L=P.filter(p=>!(p.wait>0));L.sort((a,b)=>b.far-a.far);const A=pf.a;let n=0;
   for(const p of L){const f=p.t/p.life,[row,res,num,col=0]=p.r,i=p.frame!==undefined?p.frame+(f>.5?2:0):Math.min(num-1,f*num|0),k=p.k*Math.min(1,(1-f)/Math.max(p.fade,.001)),cool=p.r===FXR.fire?1.35-f:1;
    A.iPos.setXYZ(n,p.x,p.h,p.z);A.iF.setXYZW(n,p.size*(1+p.grow*(1-(1-f)*(1-f))),(col+i)*64/512,1-row*64/512,res);A.iT.setXYZW(n,p.c[0]*k*cool,p.c[1]*k*cool,p.c[2]*k*cool,k*(1-p.add));if(p.d)A.iD.setXYZW(n,p.d[0],p.d[1],p.d[2],p.mode);else A.iD.setXYZW(n,0,0,0,p.mode);n++;}
   pf.g.instanceCount=n;for(const k in A)A[k].needsUpdate=true;}
 };
})();
/* ---------- สนามที่เปลี่ยนระหว่างรบ ----------
   อ่าน G.evo จาก sim.js อย่างเดียว วาดสภาพอากาศ ฉากที่ถล่ม ควัน และนก */
const LOOK_WX={sand:[.74,.53,.3,.29],rain:[.2,.25,.31,.26],flood:[.24,.36,.38,.12],fog:[.68,.75,.8,.33]};
const weather={c:new THREE.Vector4(),rain:0,dust:0,k:0};
const birds=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.5,0,0,.5,1.5,0,.1, 0,0,.5,0,0,-.5,-1.5,0,.1],3));const m=new THREE.MeshBasicMaterial({color:L3('#f4f1e6').multiplyScalar(1.5),side:THREE.DoubleSide,fog:false}),G_=new THREE.Group();for(let i=0;i<18;i++){const b=new THREE.Mesh(g.clone(),m);b.userData={a:h2(i,3)*6.28,v:.75+h2(i,9)*.6,x:(h2(i,5)-.5)*9,z:(h2(i,7)-.5)*9};G_.add(b);}G_.visible=false;scene.add(G_);return{g:G_,t:99,x:0,z:0,fly(x,z){this.t=0;this.x=x;this.z=z;},
 step(dt){this.t+=dt;G_.visible=this.t<6;if(!G_.visible)return;const t=this.t;for(const b of G_.children){const d=b.userData;b.position.set(this.x+d.x+Math.cos(d.a)*t*5*d.v+t*3,3+t*7*d.v,this.z+d.z+Math.sin(d.a)*t*5*d.v);b.rotation.y=-d.a+Math.PI/2;const p=b.geometry.attributes.position,f=Math.sin(t*16*d.v+d.a*3)*.9;p.setY(2,f);p.setY(5,f);p.needsUpdate=true;b.scale.setScalar(Math.min(1,(6-t)*1.5));}}};})();
const evo={n:0,G:null,puff:0,
 center:r=>[(r[0]+r[1])/2-60,90-(r[2]+r[3])/2],
 parts:()=>PIECES.filter(p=>p.evo),
 event({k,state}){
  const E=MAP.evo;
  if(state==='warn')return sfx('switch');
  if(k===1){sfx(state==='on'?'reserve':'switch');return;}
  if(k===2){const lift=E.two.to==='X';for(const p of this.parts()){const[x,z]=this.center(p.r),w=p.r[1]-p.r[0],d=p.r[3]-p.r[2];
    for(let i=0;i<3;i++){const o=(i-1)/3;fx.ringDust(x+(w>d?o*w:0),groundH(x+60,90-z)+.2,z+(w>d?0:o*d),lift?5:10,lift?4:8,lift?2:3.4,lift?1.2:2.4);}sfx(lift?'metal':'explosion',hear(x,2,z));}return;}
  const h=G.evo.hit,x=h.x-60,z=90-h.y;if(!E.hit.smoke){birds.fly(x,z);sfx('switch');return;}
  const g=groundH(h.x,h.y);if(MAP.id!=='city')fx.blast(x,g+.2,z,1.3);if(MAP.id!=='port')fx.burn(x,g+.2,z,SMOKE_T);sfx('explosion',hear(x,2,z));},
 step(dt){
  const e=G&&(phase==='battle'||phase==='end')?G.evo:null,stage=e?e.stage:0;
  if(this.G!==G){this.G=G;this.n=0;birds.t=99;}
  if(e)while(this.n<e.log.length)this.event(e.log[this.n++]);
  /* ชิ้นที่ถล่มจมลงในฝุ่น ส่วนตู้สินค้าถูกยกขึ้น */
  SCENERY.sync(land,G&&(phase==='battle'||phase==='end')?G.world:null,phase==='battle');
  if(land.stage!==stage){land.stage=stage;land.relief=land.reliefs[stage];land.fall=stage?0:9;}
  land.fall+=dt;const lift=MAP.evo.two.to==='X',f=stage?Math.min(1,land.fall/(lift?4:1.1)):0;
  land.gA.visible=f<1;land.gA.position.y=lift?f*f*34:-f*f*9;land.gA.position.x=stage&&!lift&&!reduce?Math.sin(land.fall*70)*.12:0;land.gB.visible=!!stage&&f>.3;
  const cond=e&&e.cond,look=MAP.evo.one.look,w=weather;w.k=e?clamp(w.k+(cond?dt:-dt)/1.6,0,1):0;const L=LOOK_WX[look];w.c.set(L[0],L[1],L[2],L[3]*w.k);w.rain=look==='rain'&&!reduce?w.k:0;w.dust=look==='sand'&&!reduce?1:0;
  for(const m of land.flood){m.visible=w.k>0;m.material.opacity=w.k*.78;m.material.map.offset.y=(reduce?0:U.uTime.value*.35)%1;}
  if(cond&&look==='sand'&&!reduce)for(let i=Math.random()<dt*22?1:0;i--;)fx.dust(view.x-60-34+Math.random()*50,groundH(view.x,view.y)+1+Math.random()*4,90-view.y+(Math.random()-.5)*60,3.4,1.5,{vx:19,vy:.4,k:.34,grow:1.6,drag:.1});
  if(e&&e.smoke){const s_=e.smoke,left=s_.until-G.clock;if((this.puff-=dt)<=0){this.puff=.075;const a=Math.random()*6.283,d=Math.sqrt(Math.random())*s_.r*.86,c=MAP.id==='port'?[.42,.52,.24]:[.27,.25,.24];
   fx.put('smoke',s_.x-60+Math.cos(a)*d,groundH(s_.x,s_.y)+1+Math.random()*3,90-s_.y+Math.sin(a)*d,4.6+Math.random()*2.4,Math.min(4.2,left+1.2),{c,k:.8,grow:.5,vy:.8,vx:.3,drag:.4,fade:.5});}}
  birds.step(dt);},
 /* ข้อความบนแถบ: [ไอคอน, ชื่อ, ผล, วินาทีที่เหลือ, กำลังเตือน] */
 note(){
  if(!G||phase!=='battle')return null;const E=MAP.evo,e=G.evo,t=G.clock,L=e.log[e.log.length-1];if(!L)return null;const age=t-L.t;
  if(L.state==='warn'){const D=L.k===1?E.one:E.two;return['clock','อีกไม่นาน: '+D.n,D.d,(L.k===1?40:80)-t,true];}
  if(L.k===3&&age<(E.hit.smoke?SMOKE_T:6))return[E.hit.smoke?'gre':'eye',E.hit.n,E.hit.d,E.hit.smoke?e.smoke?e.smoke.until-t:0:0,false];
  if(e.cond)return['cloud',E.one.n,E.one.d,65-t,false];
  const two=e.stage&&e.log.find(l=>l.k===2&&l.state==='on');if(two&&t-two.t<7)return['base',E.two.n,E.two.d,0,false];return null;}
};
/* แสงโคมและไฟสัญญาณ */
function glow(G_){const h=inst(Math.max(1,halos.length),{iPos:3,iF:1,iT:4});halos.forEach((q_,i)=>{h.a.iPos.setXYZ(i,q_[0],q_[1],q_[2]);h.a.iF.setX(i,q_[3]);h.a.iT.setXYZW(i,q_[4],q_[5],q_[6],q_[7]);});h.g.instanceCount=halos.length;
 add(h.g,mk('attribute vec3 iPos;attribute float iF;attribute vec4 iT;uniform float uTime;varying vec2 vC;varying vec3 vT;void main(){vC=position.xy*2.-1.;vT=iT.rgb*(iT.a>.5?smoothstep(.55,1.,sin(uTime*2.6+iPos.x)):.92+.08*sin(uTime*9.+iPos.x));vec4 p=viewMatrix*vec4(iPos,1.);p.xy+=(position.xy-.5)*iF;p.z+=.8;gl_Position=projectionMatrix*p;}',
 'varying vec2 vC;varying vec3 vT;void main(){float d=length(vC);float k=max(0.,1.-d);gl_FragColor=vec4(vT*(k*k*.75+pow(k,6.)*2.),0.);}',BLEND),5,G_);
/* ลำแสงลอดฝุ่นข้างหอและตาข่าย */
const g=inst(Math.max(1,shafts.length*3),{iPos:3,iT:4});let n=0;for(const s of shafts)for(let i=0;i<3;i++){g.a.iPos.setXYZ(n,s[0]+rr(-3,3),s[1]+rr(-1,1),s[2]+rr(-3,3));g.a.iT.setXYZW(n++,s[3]*rr(.8,1.1),s[4]*rr(.8,1.7),rnd()*6,0);}g.g.instanceCount=n;
 return add(g.g,mk('attribute vec3 iPos;attribute vec4 iT;uniform vec3 uSun,uBack;varying vec2 vC;varying float vP;void main(){vC=position.xy;vP=iT.z;vec3 s=normalize(cross(uSun,normalize(cameraPosition-iPos)));vec3 p=iPos-uSun*(position.y*iT.x-4.)+s*(position.x-.5)*iT.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 'uniform sampler2D uCloud;uniform float uTime;varying vec2 vC;varying float vP;void main(){float e=sin(vC.x*3.1416),y=smoothstep(0.,.2,vC.y)*(1.-smoothstep(.45,1.,vC.y));float n=texture2D(uCloud,vec2(vC.x*.3+vP+uTime*.01,vC.y*.12+vP)).r;gl_FragColor=vec4(vec3(1.,.8,.52)*e*e*y*(.045+n*.21),0.);}',{...BLEND,side:THREE.DoubleSide}),4,G_);}
/* ละอองฝุ่นลอย */
{const n=240,p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=rnd();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));U.uC={value:new THREE.Vector3()};
 const m=new THREE.Points(g,mk('uniform vec3 uC;uniform float uTime,uPix,uPxH,uFree;varying float vA;void main(){vec3 R=vec3(130.,26.,130.);vec3 p=mod(position*R+vec3(uTime*2.2,uTime*.35+sin(uTime*.6+position.x*40.)*.8,uTime*.9)-uC,R)-R*.5+uC;p.y=mod(position.y*26.+uTime*.4,26.);vA=sin(p.y/26.*3.14)*(.5+.5*sin(uTime*1.7+position.z*50.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=max(1.5,mix(uPix*.22,min(uPxH/max(gl_Position.w,1.)*.22,7.),uFree));}','varying float vA;void main(){gl_FragColor=vec4(vec3(1.5,1.15,.75)*vA*.5,vA*.12);}',BLEND));m.frustumCulled=false;m.renderOrder=5;scene.add(m);}
/* ---------- หลังประมวลผลภาพ: AO, ชัดตื้น, แสงฟุ้ง, ปรับสี ---------- */
const pipeline=(()=>{
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),sc=new THREE.Scene(),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const quad=new THREE.Mesh(geo);quad.frustumCulled=false;sc.add(quad);
 const type=HDR?THREE.HalfFloatType:THREE.UnsignedByteType,X={tA:{value:null},tD:{value:null},tB:{value:null},tG:{value:null},tG2:{value:null},tO:{value:null},uNF:{value:new THREE.Vector2()},uInv:{value:new THREE.Matrix4()},uVP:{value:new THREE.Matrix4()},uP:{value:new THREE.Vector2()},uRes:{value:new THREE.Vector2()},uDir:{value:new THREE.Vector2()},uFocus:{value:100},uDof:{value:1},uFree:U.uFree,uHalf:U.uHalf,uTime:U.uTime,uAsp:{value:1},uHaze:{value:1},uWx:{value:new THREE.Vector4()},uRain:{value:0},uDust:{value:0}};
 const LIB=`uniform vec2 uHalf;varying vec2 vUv;uniform sampler2D tA,tD,tB,tG,tG2,tO;uniform vec2 uNF,uP,uRes,uDir;uniform mat4 uInv,uVP;uniform float uFocus,uDof,uTime,uAsp,uFree;
 float lz(vec2 u){float d=texture2D(tD,u).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
 vec3 wp(vec2 u){vec4 p=uInv*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
 float coc(vec2 u){float r=lz(u)/uFocus;vec3 p=wp(u);float e=max(abs(p.x)-uHalf.x,abs(p.z)-uHalf.y);float c=max(smoothstep(mix(1.04,1.12,uFree),mix(1.42,1.9,uFree),r),1.-smoothstep(mix(.74,.5,uFree),mix(.96,.84,uFree),r));return c*uDof*mix(mix(.14,1.,smoothstep(-1.,9.,e)),1.,uFree);}\n`;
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
  final:pass(`uniform vec4 uWx;uniform float uRain,uDust,uHaze;float h1(float n){return fract(sin(n*12.9898)*43758.5453);}vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec2 u=vUv;
   #ifdef HAZE
    float hz=smoothstep(1.2,2.,lz(u)/uFocus)*.0013*uHaze;
    u+=vec2(sin(u.y*190.+uTime*5.1),sin(u.x*130.+uTime*3.3)*.5)*hz;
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
    /* สภาพสนามชั่วคราว: ไกลหนา ใกล้บาง เพื่อให้ยังเห็นทหาร */
    if(uWx.a>0.){vec2 q=vUv*vec2(uAsp,1.);float n=sin(q.x*5.-uTime*2.6+sin(q.y*6.+uTime*.7)*1.6)*.5+sin(q.x*13.-uTime*4.1+q.y*9.)*.3;float f=uWx.a*mix(.62,1.25,smoothstep(.8,1.35,lz(u)/uFocus))*(1.+n*.3*uDust);c=mix(c,uWx.rgb,clamp(f,0.,.85));}
    if(uRain>0.)for(int i=0;i<2;i++){float k=float(i);vec2 q=vUv*vec2(uAsp,1.)*(70.+k*50.);q.x+=q.y*.16;float a=floor(q.x),y=fract(q.y*(.045-k*.01)+uTime*(1.5+h1(a+k*31.)*.8)+h1(a*1.7+k));c+=uRain*vec3(.13,.16,.19)*step(.9,y)*step(.5,h1(a*3.1+k*7.))*step(.3,fract(q.x))*step(fract(q.x),.62);}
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
   X.uWx.value.copy(weather.c);X.uRain.value=weather.rain;X.uDust.value=weather.dust;
   if(q_.haze){X.uHaze.value={desert:1,city:.4,port:.4}[MAP.id]||.15;}
   draw('final',null,rt.main.texture);renderer.render(overlay,camera);}};
})();
/* ================= กล้องและการควบคุม ================= */
const view={x:60,y:80,dist:240,yaw:0,ox:0,oy:0,tx:0,ty:0};
const MENU={x:105,y:33},MENU_YAW=Math.PI/2-.2,sunDir=new THREE.Vector3();
/* แสงมาจากซ้ายบนของมุมมองเริ่มต้นเสมอ */
function aimSun(yaw){const c=Math.cos(yaw),s=Math.sin(yaw),a=-.62,b=.28;sunDir.set(a*c+b*s,.86,-a*s+b*c).normalize();U.uSun.value.copy(sunDir);U.uSunRight.value.set(sunDir.z,0,-sunDir.x).normalize();}
aimSun(0);
let camDist=300,camYaw=0;
function placeCamera(){
 const menu=phase==='menu',mt=reduce?0:performance.now()/1000,yaw=menu?MENU_YAW+Math.sin(mt*.05)*.1:view.yaw,pit=menu?.27:PITCH,d=menu?84:view.dist*REACH,c=menu?W(MENU.x,MENU.y,groundH(MENU.x,MENU.y)+4):W(view.x,view.y,groundH(view.x,view.y)*.6),h=d*Math.cos(pit),vd=d/REACH;
 camDist=d;camYaw=yaw;U.uStretch.value=1/Math.cos(pit);
 camera.position.set(c.x+Math.sin(yaw)*h,c.y+d*Math.sin(pit),c.z+Math.cos(yaw)*h);camera.fov=FOV;camera.near=d*.3;camera.far=d+900;camera.updateProjectionMatrix();camera.lookAt(c);
 U.uRight.value.set(Math.cos(yaw),0,-Math.sin(yaw));U.uBack.value.set(Math.sin(yaw),0,Math.cos(yaw));U.uC.value.copy(c);
 scene.fog.near=d*1.16;scene.fog.far=d*1.16+430;
 /* กรอบเงาตามมุมมอง ขยับทีละพิกเซลเงาเพื่อไม่ให้ขอบเงาสั่น */
 const e=Math.min(200,Math.ceil((menu?200:vd)*.4*Math.max(1.15,camera.aspect)/20)*20+15);
 placeSun(c.clone().addScaledVector(U.uBack.value,-e*.12),e);
}
function placeSun(q_,e){
 const S=sun.shadow.camera,t=e*2/sun.shadow.mapSize.x;
 if(S.right!==e){S.left=S.bottom=-e;S.right=S.top=e;S.near=20;S.far=620;S.updateProjectionMatrix();}
 const r=U.uSunRight.value,u=new THREE.Vector3().crossVectors(sunDir,r).normalize(),a=Math.round(q_.dot(r)/t)*t-q_.dot(r),b=Math.round(q_.dot(u)/t)*t-q_.dot(u);q_.addScaledVector(r,a).addScaledVector(u,b);
 sun.target.position.copy(q_);sun.position.copy(q_).addScaledVector(sunDir,320);
}
function resize(){
 const Q=QUALITY[SET.quality]||QUALITY.med,cap=Math.min(Q.px,Math.sqrt(5.2e6/(innerWidth*innerHeight))),r=Math.max(.5,SET.res==='auto'?Math.min(devicePixelRatio||1,cap):(devicePixelRatio||1)*SET.res/100);
 renderer.setPixelRatio(r);renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;
 if(sun.shadow.mapSize.x!==Q.shadow){sun.shadow.mapSize.set(Q.shadow,Q.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 for(const k in lands)lands[k].beams.visible=Q.shafts;const s=renderer.getDrawingBufferSize(new THREE.Vector2());pipeline.setup({...Q,ao:SET.ao?Q.ao:0,dof:SET.dof?Q.dof:0,bloom:SET.bloom},s.x,s.y);applyScale();inset(true);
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
/* จอแนวตั้ง: จัดกล้องให้จุดเกิดอยู่ในช่องว่างระหว่างปุ่มกล้องกับแผงงบ */
function fitZones(){
 const cam=$('cam').getBoundingClientRect(),intel_=$('intelbox').getBoundingClientRect(),chips=30;/* แผงงบสูงขึ้นเมื่อมีหน่วยสำรอง */
 const L=8,R=innerWidth-8,T_=Math.max(cam.bottom,intel_.bottom)+6,B=$('deploy').getBoundingClientRect().top-chips-4,p=new THREE.Vector3();
 const box=()=>{camera.setViewOffset(innerWidth,innerHeight,view.ox,view.oy,innerWidth,innerHeight);placeCamera();camera.updateMatrixWorld();let l=1e9,r=-1e9,t=1e9,b=-1e9;
  const z=SPAWN[me];for(const x of[z[0],z[1]])for(const y of[z[2],z[3]])for(const h of[0,5]){p.copy(W(x,y,groundH(x,y)+h)).project(camera);const X=(p.x+1)/2*innerWidth,Y=(1-p.y)/2*innerHeight;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y);}
  return[l,r,t,b+6];};
 for(let i=0;i<8;i++){
  let[l,r,t,b]=box();view.dist=clamp(view.dist*Math.max((r-l)/(R-L),(b-t)/Math.max(60,B-T_)),110,farLimit());
  [l,r,t,b]=box();const k=view.dist/innerHeight*.612,s=me==='att'?1:-1;view.x+=s*((l+r)-(L+R))/2*k;view.y-=s*((t+b)-(T_+B))/2*k/Math.sin(PITCH);
 }
 view.x=clamp(view.x,FIELD.x0,FIELD.x1);view.y=clamp(view.y,FIELD.y0,FIELD.y1);
}
const zoom=f=>view.dist=Math.max(45,Math.min(farLimit(),view.dist*(1+(f-1)*SET.zoom/100)));
function pan(dx,dy){const k=view.dist/innerHeight*.72*SET.pan/100,c=Math.cos(view.yaw),s=Math.sin(view.yaw);dy*=1.25;
 view.x=clamp(view.x-(dx*c+dy*s)*k,FIELD.x0,FIELD.x1);view.y=clamp(view.y+(dy*c-dx*s)*k,FIELD.y0,FIELD.y1);follow=false;glide=null;}
let follow=false,glide=null;
const goTo=(x,y,d)=>glide={x,y,d:d||view.dist};
const overview=()=>{const k=Math.max((FIELD.y1-FIELD.y0)/180,(FIELD.x1-FIELD.x0)/120);goTo(60,87,k*(camera.aspect>1?Math.max(190,Math.min(260,330/camera.aspect)):Math.min(320,150/camera.aspect)));};
let yawGoal=0;const spin=a=>yawGoal+=a*SET.spin/100;
$('rl').onclick=()=>spin(-Math.PI/4);$('rr').onclick=()=>spin(Math.PI/4);$('zi').onclick=()=>zoom(.8);$('zo').onclick=()=>zoom(1.25);
const ptr=new Map();let moved=0,multi=false;
$('view').addEventListener('pointerdown',e=>{if(!playing())return;$('view').setPointerCapture(e.pointerId);if(!ptr.size){moved=0;multi=false;}cine.grab(e);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size>1)multi=true;});
$('view').addEventListener('pointermove',e=>{
 const p=ptr.get(e.pointerId);if(!p||!playing())return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);
 if(cine.on&&ptr.size<3)cine.drag(dx,dy,ptr.size===2,moved>8);
 if(ptr.size===2){const o=[...ptr].find(a=>a[0]!==e.pointerId)[1],a=Math.hypot(p[0]-o[0],p[1]-o[1]),b=Math.hypot(e.clientX-o[0],e.clientY-o[1]);if(b>5)cine.on?cine.zoom(a/b):zoom(a/b);}
 else if(moved>8&&!cine.on)pan(dx,dy);
 ptr.set(e.pointerId,[e.clientX,e.clientY]);
});
$('view').addEventListener('pointerup',e=>{if(!ptr.delete(e.pointerId)||moved>8||multi||!playing())return;(cine.on?cine.tap:tap)(e.clientX,e.clientY);});
$('view').addEventListener('pointercancel',e=>ptr.delete(e.pointerId));
$('view').addEventListener('wheel',e=>{e.preventDefault();if(!playing())return;if(cine.on)cine.zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?30:1),-120,120)*.0011));else zoom(e.deltaY>0?1.1:.9);},{passive:false});
$('view').addEventListener('contextmenu',e=>{if(cine.on)e.preventDefault();});
/* แตะทหาร = เลือก, แตะจุดเกิด = ส่งหน่วยที่เลือกลงสนาม */
function tap(px,py){
 const u=unitAt(px,py);
 if(phase==='battle'){select(u);return;}
 if(u){select(u);if(u.side===me)choose(-1);openInfo(u.t.id,u);return;}
 if(!inSpawn(px,py)){if(sel<0){select(null);closeInfo();}return;}
 if(sel<0){select(null);closeInfo();toast('เลือกหน่วยจากรายชื่อก่อน');return;}
 place(sel);
}
function unitAt(px,py){
 const S=G||preview;if(!S)return null;let best=null,bd=1e9;const p=new THREE.Vector3(),px1=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
 for(const u of S.units){if(u.dead)continue;{const n=nodes.get(u);p.copy(n?W(n.x,n.y,n.h+3):W(u.x,u.y,3));}const size=px1*3.2/camera.position.distanceTo(p);p.project(camera);if(p.z>1)continue;
  const d=Math.hypot((p.x+1)/2*innerWidth-px,(1-p.y)/2*innerHeight-py);if(d<Math.max(phase==='battle'?22:12,size)&&d<bd){bd=d;best=u;}}
 return best;
}
const ray=new THREE.Raycaster();
function inSpawn(px,py){ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},camera);return ray.intersectObject(zoneMesh[me]).length>0;}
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
 keys.add(k);if(cine.on&&/^(Arrow|Bracket)/.test(k))e.preventDefault();
 if(cine.on&&cine.key(k,e.repeat))return;if(e.repeat)return;if(k==='KeyC')return cine.toggle();
 if(k==='KeyQ')spin(-Math.PI/4);if(k==='KeyE')spin(Math.PI/4);if(k==='KeyP')openPause();if(k==='KeyM')$('map').querySelector('button').click();
 if(phase==='battle'){if(k==='KeyN')cycle(1);if(k==='KeyB')cycle(-1);if(k==='KeyF')$('cfollow').click();if(k==='KeyG')$('cobj').click();if(k==='KeyV')$('cview').click();if(/^Digit[1-4]$/.test(k))orderBtns[k.slice(-1)-1].click();}
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();stopHold();});
function moveCamera(dt){
 if(playing()&&!cine.on){
  const v=innerHeight*.9*dt,K=(...a)=>a.some(k=>keys.has(k))?1:0,dx=K('KeyA','ArrowLeft')-K('KeyD','ArrowRight'),dy=K('KeyW','ArrowUp')-K('KeyS','ArrowDown');if(dx||dy)pan(dx*v,dy*v);
  if(K('Equal','NumpadAdd'))zoom(1-1.2*dt);if(K('Minus','NumpadSubtract'))zoom(1+1.2*dt);
 }
 const q=reduce?1:1-Math.exp(-9*dt);
 view.yaw+=(yawGoal-view.yaw)*q;view.ox+=(view.tx-view.ox)*q;view.oy+=(view.ty-view.oy)*q;
 if(follow&&picked){if(picked.dead)follow=false;else goTo(picked.x,picked.y);}
 if(glide){view.x+=(glide.x-view.x)*q;view.y+=(glide.y-view.y)*q;view.dist+=(glide.d-view.dist)*q;if(!follow&&Math.hypot(glide.x-view.x,glide.y-view.y)<.2&&Math.abs(glide.d-view.dist)<.5)glide=null;}
 const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,view.ox,view.oy,w,h);placeCamera();cine.step(dt);
}

/* ================= กล้องภาพยนตร์ =================
   กล้องอิสระระหว่างรบ อ่านตำแหน่งจากภาพอย่างเดียว ไม่เขียนลง G, view, picked หรือคำสั่งใด จึงไม่มีผลต่อการรบ
   yaw ใช้ทิศเดียวกับ view.yaw ส่วน pitch บวกคือเงยขึ้น */
const cine=(()=>{
 const V=THREE.Vector3,LIM={x:124,z:156,top:110,near:5,far:90,fov:[12,80],speed:[2,120],pitch:1.5},RAD=.7,LOW=.6,STEP=1.1;
 const pos=new V(),vel=new V(),off=new V(),anchor=new V(),aim=new V(),disp=new V(),wish=new V(),dir=new V(),tmp=new V(),eul=new THREE.Euler(0,0,0,'YXZ');
 const pose=()=>({p:new V(),q:new THREE.Quaternion(),fov:FOV,ox:0,oy:0,focus:100,k:0}),R=pose(),A=pose(),live=pose();
 let on=false,clean=false,target=null,follow_=false,look=false,yaw=0,pitch=0,gy=0,gp=0,fov=45,gf=45,ob=0,oe=0,bump=0,arm=1,focus=80,t=1,T=1,saved=null,btn=0,stick=null,lift=0,hintT=0,auto=false,shot=null,count=0,recent=[];
 const sky=(()=>{/* ฟ้าเหนือฉากวาดมือ มองเห็นเฉพาะตอนเงยกล้อง */
  const g=new THREE.SphereGeometry(640,24,16),a=L3('#5199c8'),b=L3('#2f6ea6'),c=new THREE.Color(),P=g.attributes.position,col=[];for(let i=0;i<P.count;i++){c.copy(a).lerp(b,smooth(.45,1,P.getY(i)/640));col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;m.visible=false;m.frustumCulled=false;scene.add(m);return m;})();
 const damp=(k,dt)=>1-Math.exp(-k*dt);
 /* ---------- สิ่งกีดขวาง ---------- */
 const box=(g,x,z,w,d,h)=>g.visible&&Math.abs(x-g.position.x)<w+RAD&&Math.abs(z-g.position.z)<d+RAD?g.position.y+h:-99;
 function top(x,z){
  const{H,w,h}=land.relief,i0=Math.max(0,(x-RAD+GX)*2|0),i1=Math.min(w-1,(x+RAD+GX)*2|0),j0=Math.max(0,(z-RAD+GZ)*2|0),j1=Math.min(h-1,(z+RAD+GZ)*2|0);let m=-9;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(H[j*w+i]>m)m=H[j*w+i];
  if(!target||target!==car)m=Math.max(m,box(car,x,z,2,3.6,4.4));for(const g of targets)m=Math.max(m,box(g,x,z,2.4,2.4,7.6));return m;
 }
 function slideTo(x,z){const h=top(x,z)+LOW;if(h-pos.y>STEP)return false;if(h>pos.y){bump-=h-pos.y;pos.y=h;}pos.x=x;pos.z=z;return true;}
 /* แบ่งก้าวสั้นเพื่อไม่ให้ทะลุกำแพงบางตอนบินเร็ว ชนแล้วไถลไปตามผิว ของเตี้ยข้ามได้ */
 function move(d){
  const n=Math.max(1,Math.ceil(d.length()/.4)),x=d.x/n,y=d.y/n,z=d.z/n;
  for(let i=0;i<n;i++){
   const h=top(pos.x,pos.z)+LOW;if(pos.y<h)bump=Math.max(-1.5,bump+pos.y-h);pos.y=clamp(pos.y+y,h,Math.max(h,LIM.top));
   const X=clamp(pos.x+x,-LIM.x,LIM.x),Z=clamp(pos.z+z,-LIM.z,LIM.z);if(!slideTo(X,Z)&&!slideTo(X,pos.z))slideTo(pos.x,Z);}
 }
 /* สัดส่วนของเส้นจากเป้าหมายถึงกล้องที่ไม่มีอะไรบัง */
 function clearArm(o){const L=o.length();for(let s=2.5;s<L;s+=.5){tmp.copy(aim).addScaledVector(o,s/L);if(tmp.y<top(tmp.x,tmp.z)+.35)return Math.max(2,s-.6)/L;}return 1;}
 /* ---------- เป้าหมาย: ทหาร (u) หรือรถ (car) ---------- */
 const valid=o=>!!o&&(o===car?car.visible:nodes.has(o));
 function where(o,v){if(o===car)return v.set(car.position.x,car.position.y+2.4,car.position.z);const n=nodes.get(o);return v.set(n.x-60,n.h+(o.dead?1.4:3.4),90-n.y);}
 const nameOf=o=>o===car?'รถคุ้มกัน':`${o.t.name} · ${o.t.kind}${o.side===me?'':' (ศัตรู)'}`;
 const glide_=(s=SET.ctrans)=>{for(const k in R)R[k]&&R[k].isVector3||k==='q'?A[k].copy(R[k]):A[k]=R[k];t=0;T=reduce?0:s;};
 /* จัดภาพเป้าหมายให้พอดีเฟรมจากทิศที่กล้องอยู่ ถ้ามีอะไรบังให้อ้อมไปทางที่โล่งที่สุด */
 function frameOn(o){
  where(o,anchor);aim.copy(anchor);const d=clamp((o===car?6:6.4)/(2*Math.tan(gf*Math.PI/360)*.36)*Math.max(1,.8/camera.aspect),9,46),a0=Math.atan2(pos.x-aim.x,pos.z-aim.z),el=o===car?.24:.17;let best=0;
  for(const da of[0,.5,-.5,1,-1,1.6,-1.6,2.3,-2.3,3.1]){tmp.set(Math.sin(a0+da)*Math.cos(el),Math.sin(el),Math.cos(a0+da)*Math.cos(el));const o_=tmp.clone().multiplyScalar(d),c=clearArm(o_);if(c>best+.05){best=c;off.copy(o_);}if(best>.98)break;}
  pos.copy(aim).addScaledVector(off,best);arm=best;vel.set(0,0,0);ob=oe=bump=0;face();
 }
 function face(){tmp.subVectors(aim,pos);yaw=gy=Math.atan2(-tmp.x,-tmp.z);pitch=gp=Math.atan2(tmp.y,Math.hypot(tmp.x,tmp.z));}
 function focusOn(o=target){if(!on||!valid(o))return;target=o;glide_();frameOn(o);hud();}
 function setFollow(v){
  manual();
  if(v&&!valid(target)){cycle_(1);if(!valid(target))return;}
  follow_=v;look=false;if(v){where(target,anchor);aim.copy(anchor);off.subVectors(pos,anchor);arm=1;vel.set(0,0,0);glide_();if(off.length()>60||off.length()<LIM.near)frameOn(target);}hud();
 }
 function pickTarget(o){if(auto){sfx('select');return nextShot(o);}if(o===target)return focusOn(o);target=o;if(follow_){glide_();where(o,anchor);aim.copy(anchor);arm=1;}sfx('select');hud();}
 function cycle_(k){const L=[...(car.visible?[car]:[]),...alive(me)];if(!L.length)return;const i=L.indexOf(target);target=L[i<0?(k>0?0:L.length-1):(i+k+L.length)%L.length];sfx('select');if(auto)nextShot(target);else focusOn(target);}
 /* ---------- ผู้กำกับอัตโนมัติ: เลือกคนหรือจุดที่น่าสนใจ จัดมุมที่ไม่มีอะไรบัง แล้วเปลี่ยนช็อตเอง ----------
    d ระยะ el มุมสูงต่ำ (เรเดียน) t วินาที spin โคจรต่อวินาที push เข้าใกล้ต่อวินาที */
 const SHOT={wide:{n:'มุมกว้าง',d:[60,82],el:[.42,.6],fov:50,t:[5,7],spin:.05},track:{n:'เคลื่อนตาม',d:[18,23],el:[.18,.3],fov:42,t:[4.5,7],spin:.05},close:{n:'ระยะใกล้',d:[13,16],el:[.06,.14],fov:36,t:[3.5,5],spin:.04,push:.035},
  over:{n:'ข้ามไหล่',d:[19,23],el:[.2,.28],fov:42,t:[4,6],spin:0},low:{n:'ติดพื้น',d:[19,25],el:[-.1,-.04],fov:38,t:[4,6],spin:.07}};
 const want=new V(),try_=new V(),was_=new V(),any=(a,b)=>a+(b-a)*Math.random();
 function interest(u){const n=nodes.get(u);if(u.dead||!n)return -99;let near=0;for(const o of G.units)if(o!==u&&!o.dead&&Math.abs(o.x-u.x)+Math.abs(o.y-u.y)<16)near++;
  return(u.body?5:0)+(u.pat?2.5:0)+(u.tgt?3:0)+(u.hp<u.max*.35?1.5:0)+(u.pin?1:0)+(u.flee>0?1:0)+(n.v>1?1:0)+(u.side===me?1:0)+Math.min(1.5,near*.25)-(recent.includes(u)?5:0)+Math.random()*2;}
 /* จุดที่กล้องเล็ง: มุมกว้างใช้กลางวงปะทะ ข้ามไหล่เลื่อนไปทางศัตรูเล็กน้อย */
 function aimFor(o,kind,v){
  if(!o){let x=0,y=0,n=0;for(const u of G.units)if(!u.dead&&u.tgt){x+=u.x;y+=u.y;n++;}const p=point(G);return n?v.copy(W((x/n+p.x)/2,(y/n+p.y)/2,groundH((x/n+p.x)/2,(y/n+p.y)/2)+2)):v.copy(W(p.x,p.y,groundH(p.x,p.y)+2));}
  where(o,v);if(kind==='over'&&o.tgt){const x=o.tgt.x-60-v.x,z=90-o.tgt.y-v.z,l=Math.hypot(x,z)||1,k=Math.min(3.5,l*.2)/l;v.x+=x*k;v.z+=z*k;}return v;
 }
 const overAz=o=>{const n=nodes.get(o);return Math.atan2(n.x-o.tgt.x,o.tgt.y-n.y);};
 /* คนที่บังเป้าหมายหรือชิดหน้ากล้องจนเต็มจอ รวมคนล้ม คิดจากขนาดที่เห็นบนภาพ 0 = โล่ง
    a คือจุดเล็ง v คือเส้นจากจุดเล็งถึงกล้อง */
 const eye=new V(),fw=new V(),rt=new V(),up=new V(),rel=new V();
 function crowd(o,a,v,f){
  if(!o)return 0;eye.copy(a).add(v);fw.copy(v).normalize().negate();rt.set(-fw.z,0,fw.x).normalize();up.crossVectors(rt,fw);where(o,rel).sub(eye);
  const D=rel.dot(fw),ox=rel.dot(rt)/D,oy=rel.dot(up)/D,H=Math.tan(f*Math.PI/360),w0=(o===car?2.6:1.5)/D,h0=(o===car?2.2:2.8)/D;let sum=0;
  for(const[u,n]of nodes){if(u===o)continue;const hw=u.dead?3:1.8,hh=u.dead?1.3:3.1;rel.set(n.x-60,n.h+hh,90-n.y).sub(eye);const d=rel.dot(fw);if(d<.3||d>D-.8)continue;
   const x=rel.dot(rt)/d,y=rel.dot(up)/d,W_=hw/d,H_=hh/d,cx=Math.min(x+W_,ox+w0)-Math.max(x-W_,ox-w0),cy=Math.min(y+H_,oy+h0)-Math.max(y-H_,oy-h0);
   if(cx>0&&cy>0)sum+=Math.min(1,cx/w0/2)*Math.min(1,cy/h0/2)*1.2;
   if(d<9&&Math.abs(x)<H*camera.aspect+W_*.5&&Math.abs(y)<H+H_*.5)sum+=Math.min(.5,Math.min(W_,H_)/H*.5);}
  return sum;
 }
 function plan(o,kind,best){
  const q=SHOT[kind],s={kind,subj:o,r:any(...q.d)*Math.max(1,.8/camera.aspect),el:any(...q.el),left:any(...q.t),age:0,blocked:0,side:Math.random()<.5?1:-1,score:-1};aimFor(o,kind,aim);s.aim=aim.clone();
  const a0=kind==='over'?overAz(o)+s.side*.42:kind==='track'&&o!==car?Math.atan2(-Math.sin(o.dir),Math.cos(o.dir))+s.side*.6:kind==='track'?s.side*.6+(Math.random()<.5?Math.PI:0):any(-Math.PI,Math.PI);
  /* มุมต่ำก่อน ถ้าคนแน่นจึงยกกล้องข้ามหัว */
  const el0=s.el;out:for(const lift_ of o?[0,.2,.42]:[0])for(const da of kind==='over'?[0,-s.side*.84,s.side*.4]:[0,.5,-.5,1,-1,1.7,-1.7,2.6]){
   const az=a0+da,el=el0+lift_;try_.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(s.r);
   if(Math.abs(aim.x+try_.x)>LIM.x||Math.abs(aim.z+try_.z)>LIM.z)continue;let c=clearArm(try_);
   const m=c>.3?crowd(o,aim,try_.multiplyScalar(c),SHOT[kind].fov):0;c-=m+Math.abs(da)*.02+lift_*.25;if(c>s.score){s.score=c;s.az=az;s.el=el;s.crowd=m;}if(c>.92)break out;}
  return best&&best.score>=s.score?best:s;
 }
 /* o = เป้าหมายที่ผู้เล่นเจาะจง, first = ช็อตแรกหลังสลับกล้อง ซึ่งเริ่มเลื่อนมุมไว้แล้ว */
 function nextShot(o,first){
  const last=shot&&shot.kind;let b=null;if(!o&&count++%4===(first?0:3)&&last!=='wide')b=plan(null,'wide',null);
  if(!b||b.score<.8){const L=o?[o]:G.units.map(u=>[u,interest(u)]).concat(car.visible?[[car,(recent.includes(car)?-2:3.5)+Math.random()*2]]:[]).filter(a=>a[1]>-50).sort((x,y)=>y[1]-x[1]).slice(0,5).map(a=>a[0]);
   for(const u of L){const n=nodes.get(u),K=(u===car?['track','low','close']:u.tgt?['over','over','close','low']:n&&n.v>1?['track','track','low']:['close','track','low']).filter(k=>k!==last).sort(()=>Math.random()-.5);for(const k of K){b=plan(u,k,b);if(b.score>.85)break;}if(b&&b.score>.85)break;}}
  if(!b||b.score<.35)b=plan(null,'wide',b);if(b.az===undefined)b.az=yaw;
  const q=SHOT[b.kind];shot=b;target=b.subj;if(target){recent.push(target);if(recent.length>4)recent.shift();}
  b.spin=reduce?0:q.spin*b.side;b.push=reduce?0:q.push||0;was_.copy(pos);anchor.copy(b.aim);aim.copy(anchor);arm=1;fov=gf=q.fov;autoStep(0);
  /* ใกล้กันเลื่อนต่อเนื่อง ไกลกันตัดภาพ */
  if(!first){glide_(was_.distanceTo(pos)<38?SET.ctrans:0);if(!T)focus=clamp(pos.distanceTo(aim),4,220);}hud();
 }
 function autoStep(dt){
  const s=shot;if(!playing())dt=0;aimFor(s.subj,s.kind,want);anchor.lerp(want,damp(s.subj?5:.8,dt));aim.copy(anchor);
  if(s.kind==='over'&&s.subj.tgt)s.az+=wrap(overAz(s.subj)+s.side*.42-s.az)*damp(.7,dt);s.az+=s.spin*dt;s.r*=Math.exp(-s.push*dt);s.age+=dt;s.left-=dt;
  off.set(Math.sin(s.az)*Math.cos(s.el),Math.sin(s.el),Math.cos(s.az)*Math.cos(s.el)).multiplyScalar(s.r);off.x=clamp(aim.x+off.x,-LIM.x,LIM.x)-aim.x;off.z=clamp(aim.z+off.z,-LIM.z,LIM.z)-aim.z;off.y=Math.max(groundH(aim.x+off.x+60,90-aim.z-off.z)+LOW+.4,aim.y+off.y)-aim.y;
  const c=clearArm(off);arm=c<arm?c:arm+(c-arm)*damp(3,dt);pos.copy(aim).addScaledVector(off,arm);const m=s.subj?crowd(s.subj,aim,try_.copy(off).multiplyScalar(arm),fov):0;s.blocked=arm<.6||m>Math.max(.4,(s.crowd||0)+.25)?s.blocked+dt:0;face();
 }
 function direct(dt){const s=shot,o=s.subj;if(o&&!valid(o)||s.left<=0||s.age>1.8&&(s.blocked>.5||o&&o!==car&&o.dead>1.5))return nextShot();autoStep(dt);}
 function startAuto(first,o){auto=true;follow_=look=false;vel.set(0,0,0);disp.set(0,0,0);ob=oe=bump=0;nextShot(o,first);}
 /* ผู้เล่นขยับกล้องเมื่อไร ให้คุมต่อจากมุมนั้นทันที */
 function manual(){if(!auto)return;auto=false;shot=null;vel.set(0,0,0);ob=oe=bump=0;gy=yaw;gp=pitch;hud();}
 function toggleAuto(){SET.cauto=!auto;save();if(auto)manual();else startAuto(false,valid(target)?target:null);sfx('switch');}
 /* ---------- สลับโหมด ---------- */
 const sameView=()=>saved&&saved.p===picked&&Math.hypot(saved.x-view.x,saved.y-view.y)<6&&Math.abs(wrap(saved.yaw-yawGoal))<.1;
 function enter(){
  if(on||phase!=='battle'||!playing()||!G||G.over)return;const same=sameView(),byHand=same&&saved.hand;on=true;glide_();vel.set(0,0,0);ob=oe=bump=0;
  /* ถ้ายังไม่ได้เลื่อนกล้องบัญชาการ กลับไปมุมภาพยนตร์เดิม */
  if(!same){
   const d=clamp(view.dist*.45,28,90),el=.36,c=W(view.x,view.y,2);follow_=look=false;fov=gf=45;yaw=gy=view.yaw;pitch=gp=-el;
   pos.set(c.x+Math.sin(yaw)*Math.cos(el)*d,c.y+Math.sin(el)*d,c.z+Math.cos(yaw)*Math.cos(el)*d);pos.x=clamp(pos.x,-LIM.x,LIM.x);pos.z=clamp(pos.z,-LIM.z,LIM.z);pos.y=Math.max(pos.y,top(pos.x,pos.z)+LOW);
   if(valid(picked)){target=picked;frameOn(target);if(follow)follow_=true;}
  }else if(follow_&&valid(target)){where(target,anchor);aim.copy(anchor);}
  if(SET.cauto&&!byHand)startAuto(true,!same&&valid(picked)?picked:null);
  focus=R.focus;mode();
 }
 function leave(){if(!on)return;on=false;saved={x:view.x,y:view.y,yaw:yawGoal,p:picked,hand:!auto};auto=false;shot=null;glide_();mode();}
 function mode(){if(!on)setClean(false);release();keys.clear();document.body.classList.toggle('cine',on);sfx('switch');help();hud();}
 function setClean(v){clean=v;document.body.classList.toggle('clean',v);clearTimeout(hintT);$('cleanhint').hidden=!v;if(v)hintT=setTimeout(()=>$('cleanhint').hidden=true,2600);}
 function release(){lift=0;stick=null;$('cstick').firstElementChild.style.transform='';btn=0;}
 function reset(hard){const was=on;on=follow_=look=auto=false;shot=null;recent=[];count=0;target=saved=null;setClean(false);release();document.body.classList.remove('cine');if(hard){t=T=0;R.k=0;}else if(was)glide_();}
 /* ---------- ทุกเฟรม ---------- */
 function control(dt){
  if(auto&&playing()&&(stick||lift||['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Equal','Minus','NumpadAdd','NumpadSubtract'].some(k=>keys.has(k))))manual();
  if(auto){disp.set(0,0,0);return direct(dt);}
  const act=playing(),K=(...a)=>act&&a.some(k=>keys.has(k))?1:0,turn=1.5*SET.clook/100*dt*Math.min(1,gf/45);
  turnBy((K('ArrowLeft')-K('ArrowRight'))*turn,(K('ArrowUp')-K('ArrowDown'))*turn);
  const z=K('Minus','NumpadSubtract')-K('Equal','NumpadAdd');if(z)gf=clamp(gf*Math.exp(z*dt),...LIM.fov);
  /* ความเร็ว: ผลเฉลยตรงของการหน่วง ระยะที่ได้จึงเท่ากันทุกเฟรมเรต */
  const f=K('KeyW')-K('KeyS')-(stick?stick[1]:0),s=K('KeyD')-K('KeyA')+(stick?stick[0]:0),u=clamp(K('KeyE')-K('KeyQ')+lift,-1,1),S=Math.sin(yaw),C=Math.cos(yaw);
  wish.set(C*s-S*f,u,-S*s-C*f);if(wish.length()>1)wish.normalize();wish.multiplyScalar(SET.cspeed*(K('ShiftLeft','ShiftRight')?3:1));
  if(SET.csmooth){const k=4.5,q=damp(k,dt);tmp.subVectors(vel,wish);disp.addScaledVector(wish,dt).addScaledVector(tmp,q/k);vel.copy(wish).addScaledVector(tmp,1-q);}else{vel.copy(wish);disp.addScaledVector(wish,dt);}
  const q=SET.csmooth?damp(14,dt):1;fov+=(gf-fov)*q;
  if(follow_&&!valid(target)){follow_=look=false;target=null;}else if(target&&!valid(target))target=null;
  if(follow_){
   where(target,tmp);anchor.lerp(tmp,damp(7,dt));aim.copy(anchor);off.add(disp);
   let r=off.length(),az=Math.atan2(off.x,off.z)+ob*q,el=Math.asin(clamp(off.y/Math.max(r,.01),-1,1))+oe*q;ob-=ob*q;oe-=oe*q;r=clamp(r,LIM.near,LIM.far);el=clamp(el,-.35,1.5);
   off.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(r);
   off.x=clamp(aim.x+off.x,-LIM.x,LIM.x)-aim.x;off.z=clamp(aim.z+off.z,-LIM.z,LIM.z)-aim.z;off.y=Math.max(LOW,aim.y+off.y)-aim.y;
   const c=clearArm(off);arm=c<arm?c:arm+(c-arm)*damp(3,dt);pos.copy(aim).addScaledVector(off,arm);
   if(!look)face();
  }else{bump-=bump*damp(9,dt);move(disp);if(valid(target))where(target,aim);}
  disp.set(0,0,0);
  if(!follow_||look){yaw+=(gy-yaw)*q;pitch+=(gp-pitch)*q;}
 }
 const turnBy=(a,b)=>{if(!a&&!b)return;if(follow_&&!look){ob+=a;oe-=b;}else{gy+=a;gp=clamp(gp+b,-LIM.pitch,LIM.pitch);}};
 /* ระยะชัด: เป้าหมายที่เลือก หรือสิ่งที่อยู่กลางภาพ */
 function autoFocus(){
  dir.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  if(valid(target)){tmp.subVectors(aim,pos);if(tmp.dot(dir)>tmp.length()*.8)return tmp.dot(dir);}
  let d=220;for(let s=1;s<220;s+=Math.max(.5,s*.05)){tmp.copy(pos).addScaledVector(dir,s);if(tmp.y<top(tmp.x,tmp.z)){d=s;break;}}
  for(const[u,n]of nodes){if(u.dead)continue;tmp.set(n.x-60-pos.x,n.h+3-pos.y,90-n.y-pos.z);const a=tmp.dot(dir);if(a>2&&a<d&&tmp.length()**2-a*a<(2+a*.03)**2)d=a;}
  return d;
 }
 function step(dt){
  if(!on&&t>=T){R.p.copy(camera.position);R.q.copy(camera.quaternion);R.fov=FOV;R.ox=view.ox;R.oy=view.oy;R.focus=camDist;R.k=0;U.uFree.value=0;sky.visible=false;return;}
  if(on){control(dt);const d=clamp(autoFocus(),4,220);focus*=Math.pow(d/focus,damp(5,dt));live.p.copy(pos);live.p.y+=bump;live.q.setFromEuler(eul.set(pitch,yaw,0));live.fov=fov;live.ox=live.oy=0;live.focus=focus;live.k=1;}
  else{live.p.copy(camera.position);live.q.copy(camera.quaternion);live.fov=FOV;live.ox=view.ox;live.oy=view.oy;live.focus=camDist;live.k=0;}
  t=Math.min(T,t+dt);const x=T?t/T:1,e=x*x*x*(x*(x*6-15)+10);
  if(e>=1){for(const k in R)k==='p'||k==='q'?R[k].copy(live[k]):R[k]=live[k];}
  else{/* อยู่สูงไว้ก่อนตอนลง และขึ้นก่อนตอนออก เส้นทางจึงข้ามอาคาร */
   const down=live.p.y<A.p.y,ey=down?e*e:1-(1-e)*(1-e);R.p.lerpVectors(A.p,live.p,e);R.p.y=mix(A.p.y,live.p.y,ey);R.q.copy(A.q).slerp(live.q,e);
   for(const k of['fov','ox','oy','k'])R[k]=mix(A[k],live[k],e);R.focus=A.focus*Math.pow(live.focus/A.focus,e);}
  apply();
 }
 function apply(){
  const k=R.k,w=innerWidth,h=innerHeight,n0=scene.fog.near;camDist=R.focus;camera.position.copy(R.p);camera.quaternion.copy(R.q);camera.fov=R.fov;camera.near=.3;camera.far=1300;camera.setViewOffset(w,h,R.ox,R.oy,w,h);camera.updateMatrixWorld();
  U.uFree.value=k;sky.visible=true;sky.position.set(R.p.x,0,R.p.z);
  scene.fog.near=mix(n0,Math.max(R.focus*1.16,150),k);scene.fog.far=scene.fog.near+430;
  /* เงาตามพื้นที่หน้ากล้อง */
  dir.set(0,0,-1).applyQuaternion(R.q);dir.y=0;if(dir.lengthSq()>1e-6)dir.normalize();const c=tmp.set(R.p.x,0,R.p.z).addScaledVector(dir,60),far=Math.min(200,Math.ceil((90+R.p.y*.7)/20)*20+15);
  if(k<1)c.lerp(sun.target.position,1-k);placeSun(c.clone(),k<1?Math.max(far,sun.shadow.camera.right):far);U.uC.value.copy(R.p).addScaledVector(dir,45);
 }
 /* ---------- อินพุต ---------- */
 function drag(dx,dy,two,far){
  if(far)manual();if(auto)return;
  if(btn||two){const k=2*Math.tan(fov*Math.PI/360)*clamp(focus,8,70)/innerHeight*(two?.5:1),S=Math.sin(yaw),C=Math.cos(yaw);disp.x-=C*dx*k;disp.z+=S*dx*k;disp.y+=dy*k;return;}
  if(!far)return;const k=fov*Math.PI/180/innerHeight*1.25*SET.clook/100;if(follow_&&!look)turnBy(-dx*.006*SET.clook/100,-dy*.006*SET.clook/100);else turnBy(dx*k,dy*k);
 }
 function zoom_(f){manual();if(follow_&&!look){const r=off.length();off.multiplyScalar(clamp(r*f,LIM.near,LIM.far)/r);}else gf=clamp(gf*f,...LIM.fov);}
 function tap_(x,y){
  if(clean)return setClean(false);if(btn)return;const u=unitAt(x,y);if(u)return pickTarget(u);
  if(car.visible){where(car,tmp);const d=camera.position.distanceTo(tmp);tmp.project(camera);if(tmp.z<1&&Math.hypot((tmp.x+1)/2*innerWidth-x,(1-tmp.y)/2*innerHeight-y)<Math.max(26,innerHeight/2*camera.projectionMatrix.elements[5]*3/d))pickTarget(car);}
 }
 const speed=f=>{SET.cspeed=clamp(SET.cspeed*f,...LIM.speed);save();hud();};
 /* คืน true เมื่อปุ่มเป็นของกล้องภาพยนตร์ ปุ่มพักเกมยังใช้ได้ตามปกติ */
 function key(k,rep){
  if(k==='KeyP')return false;if(k==='BracketLeft')speed(1/1.15);if(k==='BracketRight')speed(1.15);if(rep)return true;
  if(k==='KeyC')leave();if(k==='KeyR')toggleAuto();if(k==='KeyF')manual(),valid(target)?focusOn():cycle_(1);if(k==='KeyT')setFollow(!follow_);if(k==='KeyL')setLook();if(k==='KeyH')setClean(!clean);if(k==='KeyN')cycle_(1);if(k==='KeyB')cycle_(-1);return true;
 }
 function setLook(){if(!follow_)return;look=!look;gy=yaw;gp=pitch;ob=oe=0;hud();}
 /* ---------- แผงควบคุม ---------- */
 const touch=matchMedia('(pointer:coarse)').matches,HELP_=touch?'ลากเพื่อหันกล้อง · สองนิ้วเพื่อเลื่อนหรือซูม · แป้นซ้ายบิน ปุ่มขวาขึ้นลง · แตะทหารหรือรถเพื่อเลือก แตะซ้ำเพื่อโฟกัส':'ลาก หันกล้อง · WASD บิน · Q/E ลงขึ้น · Shift เร็ว · ล้อเมาส์ ซูม · คลิกขวาลาก เลื่อนเฟรม · คลิกทหารหรือรถเพื่อเลือก คลิกซ้ำเพื่อโฟกัส';
 function help(){$('chint').hidden=!SET.chelp;$('chelp').classList.toggle('on',SET.chelp);}
 const S01=v=>Math.log(v/LIM.speed[0])/Math.log(LIM.speed[1]/LIM.speed[0])*100;
 function hud(){
  $('mtac').classList.toggle('on',!on);$('mcin').classList.toggle('on',on);$('mtac').setAttribute('aria-pressed',!on);$('mcin').setAttribute('aria-pressed',on);if(!on)return;
  const o=valid(target)?target:null;$('cauto').classList.toggle('on',auto);setT('chint',auto?'กล้องจัดมุมให้เอง ขยับกล้องเมื่อไรก็คุมต่อได้ทันที':HELP_);$('cauto').setAttribute('aria-pressed',auto);setT('ctname',o?nameOf(o):auto?'ภาพรวมการรบ':'ไม่มีเป้าหมาย');setT('ctstate',auto?'อัตโนมัติ · '+SHOT[shot.kind].n:!o?'แตะทหารหรือรถเพื่อเลือก':(follow_?look?'ติดตาม · มองอิสระ':'ติดตาม':o===car?'รถในภารกิจ':status(o)));
  $('cfocus').disabled=!o;$('ctrack').classList.toggle('on',follow_);$('clook').classList.toggle('on',look);$('clook').disabled=!follow_;$('csoft').classList.toggle('on',SET.csmooth);
  const a=$('cspeed'),b=$('clens');if(document.activeElement!==a)a.value=S01(SET.cspeed);if(document.activeElement!==b)b.value=LIM.fov[0]+LIM.fov[1]-gf;setT('cspeedv',SET.cspeed.toFixed(SET.cspeed<10?1:0));setT('clensv',Math.round(gf)+'°');
 }
 const blur=e=>e.currentTarget.blur();
 $('mtac').onclick=()=>leave();$('mcin').onclick=()=>enter();$('ctprev').onclick=()=>cycle_(-1);$('ctnext').onclick=()=>cycle_(1);$('cfocus').onclick=()=>{manual();focusOn();};$('cauto').onclick=toggleAuto;$('ctrack').onclick=()=>setFollow(!follow_);$('clook').onclick=setLook;
 $('csoft').onclick=()=>{SET.csmooth=!SET.csmooth;save();hud();};$('chelp').onclick=()=>{SET.chelp=!SET.chelp;save();help();};$('chide').onclick=()=>setClean(true);
 $('cspeed').oninput=e=>{SET.cspeed=LIM.speed[0]*Math.pow(LIM.speed[1]/LIM.speed[0],e.target.value/100);hud();};$('clens').oninput=e=>{manual();gf=LIM.fov[0]+LIM.fov[1]-e.target.value;hud();};
 for(const i of['cspeed','clens']){$(i).addEventListener('change',e=>{blur(e);save();});$(i).addEventListener('pointerup',blur);}
 {const s=$('cstick'),go=e=>{const r=s.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/m,y=(e.clientY-r.top-m)/m;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}stick=l<.12?[0,0]:[x,y];s.firstElementChild.style.transform=`translate(${x*m*.6}px,${y*m*.6}px)`;};
  s.addEventListener('pointerdown',e=>{s.setPointerCapture(e.pointerId);go(e);});s.addEventListener('pointermove',e=>{if(stick)go(e);});for(const n of['pointerup','pointercancel'])s.addEventListener(n,()=>{stick=null;s.firstElementChild.style.transform='';});
  for(const[i,v]of[['cup',1],['cdown',-1]]){$(i).addEventListener('pointerdown',e=>{$(i).setPointerCapture(e.pointerId);lift=v;});for(const n of['pointerup','pointercancel'])$(i).addEventListener(n,()=>lift=0);}}
 return{limit:(x,z)=>{LIM.x=x;LIM.z=z;},get on(){return on;},get clean(){return clean;},get k(){return R.k;},step,reset,release,hud,drag,zoom:zoom_,tap:tap_,key,grab:e=>{btn=e.pointerType==='mouse'?e.button:0;},toggle:()=>on?leave():enter(),
  yawTo:(x,z)=>R.k?camYaw+wrap(Math.atan2(R.p.x-x,R.p.z-z)-camYaw)*R.k:camYaw,
  label:(p,ls)=>R.k?mix(ls,Math.max(.42,26/3.6/(innerHeight/2*camera.projectionMatrix.elements[5]/Math.max(1,camera.position.distanceTo(p)))),R.k):ls,
  get state(){return{pos:pos.toArray(),yaw,pitch,fov,focus,target,follow:follow_,look,auto,shot,t,T,top:top(pos.x,pos.z)};}};
})();

/* ================= เสียง: ไฟล์ทั้งหมดอยู่ใน assets/sfx ================= */
let ac=null,sfxOut,musOut;
/* v ความดังของไฟล์ gap ระยะห่างขั้นต่ำ (ms) ระหว่างเสียงชนิดเดียวกัน n จำนวนแบบที่สุ่มสลับ (ไฟล์ลงท้าย 1..n) */
const SFX={rifle:{v:.18,gap:70,n:3},carbine:{v:.16,gap:70,n:3},assault:{v:.18,gap:70,n:3},smg:{v:.14,gap:70,n:3},pistol:{v:.15,gap:70,n:3},
 bolt:{v:.24,gap:120,n:3},magnum:{v:.3,gap:120,n:2},mg:{v:.18,gap:110,n:2},autogun:{v:.18,gap:110,n:2},hmg:{v:.24,gap:110,n:2},
 mag_out:{v:.1,gap:180},mag_in:{v:.12,gap:180},smg_out:{v:.1,gap:180},smg_in:{v:.11,gap:180},pistol_out:{v:.1,gap:180},pistol_in:{v:.11,gap:180},
 bolt_out:{v:.12,gap:180},bolt_in:{v:.13,gap:180},belt_out:{v:.13,gap:180},belt_in:{v:.15,gap:180},rack:{v:.1,gap:180},
 explosion:{v:.55,gap:90},step:{v:.11,gap:80,n:4},dirt:{v:.16,gap:90,n:2},wood:{v:.16,gap:90,n:3},metal:{v:.18,gap:90,n:3},
 ric:{v:.09,gap:260,n:2},whiz:{v:.13,gap:220,n:2},fall:{v:.3,gap:120,n:2},hurt:{v:.2,gap:400,n:6},die:{v:.26,gap:250,n:4},battle:{v:.5},reserve:{v:.55},place:{v:.5,gap:60},
 win:{v:.55},lose:{v:.55},click:{v:.4},open:{v:.3},back:{v:.35},select:{v:.3},confirm:{v:.3},drop:{v:.4},error:{v:.35},tick:{v:.55},switch:{v:.35}};
/* ปืนของทหารแต่ละตัว: [เสียงยิง, ชุดเสียงรีโหลด, เวลาขั้นต่ำก่อนยิงเสียงซ้ำ (วิ)]
   ปืนกลใช้ไฟล์ยิงรัวทั้งชุด 0 คือรอให้ชุดเดิมจบก่อนจึงเริ่มชุดใหม่ */
const GUNS={'Rifleman':['rifle','mag',.3],'Veteran Rifleman':['carbine','mag',.3],'Armored Rifleman':['carbine','mag',.3],'Commando':['assault','mag',.3],
 'Aidman':['smg','smg',.4],'Combat Medic':['smg','smg',.4],'Shield Guard':['pistol','pistol',.4],'Grenadier':['pistol','mag',.4],'Marksman':['bolt','bolt',1.8],'Ghost Sniper':['magnum','bolt',1.8],
 'Gunner':['mg','belt',0],'Exo Gunner':['autogun','belt',0],'Fortress Gunner':['hmg','belt',0]};
/* ความยาวเสียงใส่กระสุนและขึ้นลำ (วิ) เริ่มเล่นก่อนรีโหลดเสร็จเท่านี้ เสียงจึงจบพอดีตอนยิงได้ */
const LOAD_IN={mag:.5,smg:.82,pistol:.82,bolt:1.27,belt:2.05};
/* เปิดผ่านเว็บใช้ Web Audio เปิดจากไฟล์ (ดับเบิลคลิก) fetch ไม่ได้ จึงใช้แท็ก audio แทน */
const sfxRaw={},sfxBuf={},sfxTag={},sfxAt={};
for(const k of Object.entries(SFX).flatMap(([k,s])=>s.n?Array.from({length:s.n},(_,i)=>k+(i+1)):[k])){const url=`assets/sfx/${k}.mp3`;
 if(location.protocol==='file:'){sfxTag[k]=new Audio(url);sfxTag[k].preload='auto';}
 else sfxRaw[k]=fetch(url).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);}
/* เสียงในสนามตามกล้อง: g ความดัง .15-1 ตามระยะและการซูม pan -1 ซ้าย ถึง 1 ขวา */
const HEAR={ref:55,min:.15,side:1,pan:.8},ear=new THREE.Vector3();
function hear(x,y,z){
 ear.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
 const h=Math.max(1,-ear.z*Math.tan(camera.fov*Math.PI/360)); /* ครึ่งความสูงของภาพที่ระยะนั้น จึงนับทั้งระยะและซูม */
 return{g:clamp(HEAR.ref/Math.hypot(h,Math.hypot(ear.x,ear.y)*HEAR.side),HEAR.min,1),pan:clamp(ear.x/(h*camera.aspect),-1,1)*HEAR.pan};
}
/* เสียงไกลทุ้มอู้: ยิ่งความดังตามระยะต่ำ ยิ่งตัดเสียงแหลมออก (Hz) */
const muffle=g=>600*Math.pow(30,clamp((g-HEAR.min)/(1-HEAR.min),0,1));
/* เสียงก้องในสนาม: สร้างจากเสียงซ่าที่จางหายใน 1.4 วิ จึงไม่ต้องมีไฟล์เพิ่ม near ส่วนก้องของเสียงใกล้ far ส่วนที่เพิ่มเมื่อไกล */
const ECHO={sec:1.4,pre:.045,near:.22,far:.6,keys:new Set(['rifle','carbine','assault','smg','pistol','bolt','magnum','mg','autogun','hmg','explosion','ric','metal','hurt','die'])};
let verb=null,duck=null,wind=null,farAt=0;
/* เสียงไกลมาช้ากว่าภาพเล็กน้อย (วิ) */
const travel=g=>Math.max(0,.85-g)*.6;
/* ลมในสนาม: เสียงซ่าทุ้มวนซ้ำ ต่อหัวท้ายให้กลืนกันเพื่อไม่ให้มีเสียงกึกตอนวน */
function makeWind(){
 const sr=ac.sampleRate,len=sr*6,fade=sr,raw=new Float32Array(len+fade);let low=0;
 for(let i=0;i<raw.length;i++){low+=(Math.random()*2-1-low)*.03;raw[i]=low*(1+.5*Math.sin(i/len*Math.PI*4));}
 const b=ac.createBuffer(1,len,sr),d=b.getChannelData(0);d.set(raw.subarray(0,len));for(let i=0;i<fade;i++){const t=i/fade;d[i]=raw[i]*t+raw[len+i]*(1-t);}
 const n=ac.createBufferSource();n.buffer=b;n.loop=true;wind=ac.createGain();wind.gain.value=0;n.connect(wind).connect(sfxOut);n.start();
}
/* บรรยากาศ: ลมช่วงเตรียมและรบ กับเสียงปืนแว่วไกลเป็นครั้งคราวช่วงรบ เงียบเมื่อพักเกม */
function ambience(){
 if(!ac||!wind)return;const on=playing();wind.gain.setTargetAtTime(on?.14:0,ac.currentTime,.6);
 const now=performance.now();if(!on||phase!=='battle'||now<farAt)return;farAt=now+2500+Math.random()*5000;
 sfx(['rifle','carbine','mg','hmg'][Math.random()*4|0],{g:HEAR.min,pan:Math.random()*1.6-.8});
}
/* เสียงกระสุนที่ปลายทาง t คือเป้า (ทหารหรือจุดภารกิจ) goal บอกว่าเป็นจุดภารกิจ */
function impact(u,t,goal){
 const r=Math.random();if(r>.5)return;
 const at=hear(t.x-60,groundH(t.x,t.y)+2,90-t.y);
 if(goal)sfx(G.type==='destroy'?'metal':'dirt',at);
 else if(r<.07)sfx('ric',at);else if(r<.17)sfx('whiz',at);else sfx(covered(t,u)?'wood':'dirt',at);
}
function makeVerb(){
 const sr=ac.sampleRate,len=sr*ECHO.sec|0,pre=sr*ECHO.pre|0,b=ac.createBuffer(2,len,sr);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);let low=0;for(let i=pre;i<len;i++){const t=(i-pre)/(len-pre);low+=(Math.random()*2-1-low)*(.5-.4*t);d[i]=low*Math.pow(1-t,3);}}
 verb=ac.createConvolver();verb.buffer=b;verb.connect(sfxOut);
}
/* คืนความยาวเสียงที่เล่น (วิ) หรือ 0 ถ้าไม่ได้เล่น at คือผลจาก hear() ไม่ใส่คือเสียงที่ไม่มีตำแหน่ง */
function sfx(k,at){
 const s=SFX[k],now=performance.now(),g0=at?at.g:1,last=sfxAt[k],echo=ECHO.keys.has(k);
 /* เสียงใกล้ที่ดังกว่ามากแทรกได้ ไม่ให้เสียงไกลกันที่ไว้ */
 if(SET.muted||(last&&now-last.t<(s.gap||0)&&g0<last.g*1.5))return 0;sfxAt[k]={t:now,g:g0};
 if(s.n)k+=1+(Math.random()*s.n|0);
 if(ac&&sfxBuf[k]){const n=ac.createBufferSource(),g=ac.createGain();n.buffer=sfxBuf[k];g.gain.value=s.v*g0;if(s.n)n.playbackRate.value=.96+Math.random()*.08;n.connect(g);
  let out=g;
  if(at){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=muffle(g0);f.Q.value=.5;g.connect(f);out=f;}
  if(k==='explosion'&&duck){const t=ac.currentTime+travel(g0);duck.gain.cancelScheduledValues(ac.currentTime);duck.gain.setTargetAtTime(.25,t,.05);duck.gain.setTargetAtTime(1,t+.8,.5);}
  if(echo&&verb){const w=ac.createGain();w.gain.value=ECHO.near+(at?(1-g0)*ECHO.far:0);out.connect(w).connect(verb);}
  /* ตัวแยกซ้ายขวาทำให้เสียงตรงกลางเบาลงราว 3dB จึงชดเชยกลับ */
  if(at&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=at.pan;g.gain.value*=1.4;out.connect(p).connect(sfxOut);}else out.connect(sfxOut);n.start(at?ac.currentTime+travel(g0):0);return n.buffer.duration;}
 else if(sfxTag[k]){const a=sfxTag[k].cloneNode();a.volume=Math.min(1,s.v*g0*1.5*SET.master/100*SET.sfx/100);a.play().catch(()=>{});return sfxTag[k].duration||1;}
 return 0;
}
/* เสียงยิง: n คือตัวควบคุมท่าของทหาร เก็บเวลาเสียงแยกรายคน */
function gunShot(u,n,at){
 if(n.hush>0)return;const[k,,wait]=GUNS[u.t.kind],d=sfx(k,at);if(!d)return;n.hush=wait||d+.12;
 if(u.t.role==='snp'&&!(u.reloading>0))n.rack=.75; /* ปืนลูกเลื่อนชักลำหลังยิงทุกนัด */
}
/* เสียงรีโหลดเดินตามตัวนับเวลาของการจำลอง พักเกมหรือตายกลางคันเสียงจึงหยุดตาม near คืออยู่ในจอ */
function gunLoad(u,n,dt,near,at){
 n.hush=(n.hush||0)-dt;if(u.dead){n.rack=n.load=0;return;}
 if(n.rack>0&&(n.rack-=dt)<=0&&near)sfx('rack',at);
 const r=u.reloading,k=GUNS[u.t.kind][1];if(!(r>0)){n.load=0;return;}
 if(!n.load&&r<=u.t.reload-.3){n.load=1;n.rack=0;if(near)sfx(k+'_out',at);}
 if(n.load===1&&r<=LOAD_IN[k]){n.load=2;if(near)sfx(k+'_in',at);}
}
function audioOn(){if(ac)return ac.resume();try{ac=new AudioContext();sfxOut=ac.createGain();musOut=ac.createGain();
 /* กันเสียงแตกเมื่อยิงพร้อมกันหลายคน ตัวจำกัดเพิ่มความดังให้เอง จึงลดกลับด้วย trim */
 const lim=ac.createDynamicsCompressor(),trim=ac.createGain();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=8;lim.attack.value=.002;lim.release.value=.12;trim.gain.value=.65;sfxOut.connect(lim).connect(trim).connect(ac.destination);
 duck=ac.createGain();musOut.connect(duck).connect(ac.destination);makeVerb();makeWind();wireMusic();volumes();for(const k in sfxRaw)sfxRaw[k].then(d=>d&&ac.decodeAudioData(d)).then(b=>{if(b)sfxBuf[k]=b;}).catch(()=>{});}catch(e){ac=null;}}
addEventListener('pointerdown',audioOn);addEventListener('keydown',audioOn);
function volumes(){setIcon($('mute').firstChild,SET.muted?'mute':'sound');if(!ac)return;const m=SET.muted?0:SET.master/100;sfxOut.gain.value=m*SET.sfx/100*1.5;musOut.gain.value=m*SET.music/100*.5;music();}
/* ดนตรีวนสองเพลง: เมนูกับช่วงเตรียมใช้เพลงมาร์ช ช่วงรบใช้เพลงรบ
   ใช้แท็ก audio เพราะเพลงยาว และเล่นได้ทั้งผ่านเว็บและจากไฟล์ */
const BGM={menu:new Audio(),battle:new Audio()},bgmGain={};
for(const k in BGM){const a=BGM[k];a.loop=true;a.preload='none';a.src=`assets/sfx/music_${k}.mp3`;}
/* ผ่านเว็บต่อเข้า Web Audio เพื่อให้ปรับความดังได้บน iOS ด้วย จากไฟล์ตั้ง volume ของแท็กแทน */
function wireMusic(){if(location.protocol!=='file:')for(const k in BGM)ac.createMediaElementSource(BGM[k]).connect(musOut);}
function music(){
 if(!ac)return;const want=SET.muted||!SET.music||!SET.master||phase==='end'?null:phase==='battle'?'battle':'menu';
 for(const k in BGM){const a=BGM[k];
  if(k!==want){if(!a.paused)a.pause();if(phase!=='battle'&&k==='battle'&&a.currentTime)a.currentTime=0;continue;}
  a.volume=location.protocol==='file:'?SET.master/100*SET.music/100*.5:1;if(a.paused)a.play().catch(()=>{});}
}
$('mute').onclick=()=>{SET.muted=!SET.muted;save();};

/* ================= สถานะเกมและหน้าจอ ================= */
let phase='menu',type='cap',sidePick='rand',me='att',foe='def',army,enemy,G=null,sel=0,toReserve=false,intel=0,prep=60,wager=false,lastSec=99,battleType='cap',filter='all',mapPick='rand';
const empty=()=>({field:[],reserve:[]});army=empty();enemy=empty();
const nav=['menu'];
const playing=()=>!nav.length&&(phase==='prep'||phase==='battle');
function setPhase(p){if(p==='prep'||p==='menu')fx.clear();phase=p;if(p!=='battle')cine.reset(p!=='end');document.body.dataset.phase=p;document.querySelectorAll('[data-in]').forEach(e=>e.hidden=!e.dataset.in.split(' ').includes(p));$('unit').hidden=$('reserve').hidden=true;document.body.classList.remove('has-reserve');closeInfo();$('toast').hidden=true;}
function showNav(){
 const top_=nav[nav.length-1];document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==top_);
 $('hud').style.visibility=nav.length&&top_!=='pause'?'hidden':'';stopHold();ptr.clear();keys.clear();cine.release();
 if(top_){const f=document.querySelector(`#${top_} .list .btn, #${top_} .btn.gold`);if(f)f.focus({preventScroll:true});}
}
const open_=id=>{closeInfo();nav.push(id);showNav();sfx('open');};
const back=()=>{closeInfo();nav.pop();showNav();sfx('back');};
const resume=()=>{nav.length=0;showNav();};
/* คู่ต่อสู้เป็นบอตในเครื่องเดียวกัน การพักจึงหยุดการจำลองได้ */
function openPause(){open_('pause');}
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=back);
/* ปุ่มที่ย้อนไม่ได้ต้องกดซ้ำเพื่อยืนยัน */
function guard(b,fn){const s=b.querySelector('span'),t=s.textContent;let k=0;const off=()=>{clearTimeout(k);k=0;s.textContent=t;b.classList.remove('armed');};b.onclick=()=>{if(k){off();fn();}else{s.textContent='กดอีกครั้งเพื่อยืนยัน';b.classList.add('armed');k=setTimeout(off,2500);}};b.addEventListener('blur',()=>k&&off());}
let toastT=0;
function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,2000);sfx('error');}

function mainMenu(){aimSun(MENU_YAW);useLand(HOME,'cap');G=null;picked=null;follow=false;setPhase('menu');menuTroops();nav.length=0;nav.push('menu');showNav();inset(true);}
const MENU_CAST=['Delta','Orion','Nitro','Hex','Nero','Boone','Dash','Ridge','Flint','Crow'].map(n=>UNITS.find(u=>u.name===n).id);
/* ฉากเมนูมองจากด้านตะวันออกเข้ากลางฐาน พิกัดเดิมของกลุ่มจึงหมุนหนึ่งในสี่รอบ */
const menuAt=(x,y)=>[MENU.x+42-y,MENU.y+(x-64)*.8];
function menuTroops(){me='att';foe='def';preview=newBattle('cap',{field:MENU_CAST,reserve:[]},empty(),false);
 [[52,37],[57,42],[62,39],[66,35],[70,43],[61,46],[75,38],[54,48],[68,50],[78,46]].forEach((p,i)=>{const u=preview.units[i];[u.x,u.y]=menuAt(...p);u.dir=[.3,-.4,2.6,.1,-.2,.5,-2.7,0,.2,-.5][i]-Math.PI/2;});}
$('mplay').onclick=()=>open_('mode');$('mbot').onclick=()=>open_('mission');$('mhistory').onclick=()=>{drawHistory();open_('history');};$('mfaction').onclick=()=>{drawFaction();open_('faction');};
$('msettings').onclick=()=>{setTab='gfx';drawSettings();open_('settings');};$('mexit').onclick=()=>{open_('bye');window.close();};
$('pausebtn').onclick=openPause;$('presume').onclick=resume;$('psettings').onclick=()=>{setTab='gfx';drawSettings();open_('settings');};$('pcontrols').onclick=()=>{setTab='ctl';drawSettings();open_('settings');};
guard($('prestart'),()=>beginPrep(battleType,me,MAP.id));guard($('pmenu'),mainMenu);

/* ---------- เลือกภารกิจ ---------- */
const HELP={cap:'ฝ่ายบุกต้องยืนคุมจุด A แล้วต่อด้วยจุด B โดยไม่มีฝ่ายป้องกันอยู่ในวง',base:'เหมือนยึดจุด แต่วงกว้างเป็นสองเท่า',destroy:'ฝ่ายบุกต้องยิงเป้าหมายที่จุด A และ B ให้พัง',escort:'ฝ่ายบุกต้องอยู่ใกล้รถโดยไม่มีฝ่ายป้องกันขวาง รถจึงจะเดินหน้า',rand:'สุ่มหนึ่งในสี่ภารกิจ'};
const mapTip=()=>{const m=MAPS.find(a=>a.id===mapPick);return m?`${m.name} ${m.S} × ${m.L} ม. ${m.tip}\nวินาทีที่ 40: ${m.evo.one.n} ${m.evo.one.d} นาน 25 วินาที\nวินาทีที่ 80: ${m.evo.two.n} ${m.evo.two.d}`:'สุ่มหนึ่งในสี่แผนที่ สนามเปลี่ยนที่วินาทีที่ 40 และ 80 ต่างกันตามแผนที่';};
function choices(box_,list,get,set){box_.replaceChildren(...list.map(([k,n,ic])=>{const b=el('button',get()===k?'on':'',icon(ic,'big'),n);b.onclick=()=>{set(k);choices(box_,list,get,set);$('mhelp').textContent=HELP[type];$('maphelp').textContent=mapTip();sfx('click');};return b;}));}
choices($('types'),[...Object.entries(TYPES).map(([k,n])=>[k,n,{cap:'flag',base:'base',destroy:'attack',escort:'truck'}[k]]),['rand','สุ่ม','dice']],()=>type,v=>type=v);
choices($('sides'),[['att','ฝ่ายบุก','swords'],['def','ฝ่ายป้องกัน','shield'],['rand','สุ่ม','dice']],()=>sidePick,v=>sidePick=v);
choices($('maps'),[...MAPS.map(m=>[m.id,m.th,{desert:'base',city:'grid',forest:'wide',port:'truck'}[m.id]]),['rand','สุ่ม','dice']],()=>mapPick,v=>mapPick=v);
$('mhelp').textContent=HELP[type];$('maphelp').textContent=mapTip();
$('start').onclick=()=>beginPrep(type==='rand'?Object.keys(TYPES)[Math.random()*4|0]:type,sidePick==='rand'?(Math.random()<.5?'att':'def'):sidePick,mapPick==='rand'?MAPS[Math.random()*MAPS.length|0].id:mapPick);

/* ---------- เตรียมการรบ ---------- */
const SIDE={att:'ฝ่ายบุก',def:'ฝ่ายป้องกัน'};
const ICOST=[0,50,150,300];
const placed=()=>army.field.length;
const cost=list=>list.reduce((s,i)=>s+UNITS[i].cost,0);
const spent=()=>cost(army.field)+cost(army.reserve)+ICOST[intel];
/* จำนวนที่ยังซื้อเพิ่มได้ ตามงบหรือเพดานสำรอง */
const available=id=>{const m=BUDGET-spent(),n=Math.floor((toReserve?Math.min(m,RES_MAX-cost(army.reserve)):m)/UNITS[id].cost);return Math.max(0,n);};
/* สร้างฉากใช้เวลาครู่หนึ่ง จึงแสดงหน้าโหลดก่อน */
function beginPrep(t,side,map){
 if(landReady(map,t)||land.key===map+'_'+t){useLand(map,t);return startPrep(t,side);}
 const m=MAPS.find(a=>a.id===map);$('boot').lastElementChild.textContent=`กำลังเตรียม${m.th}…`;$('boot').hidden=false;
 requestAnimationFrame(()=>setTimeout(()=>{useLand(map,t);$('boot').hidden=true;startPrep(t,side);},30));
}
function startPrep(t,side){
 me=side;foe=me==='att'?'def':'att';battleType=t;army=empty();enemy=SEED===null?botArmy():botArmy(seeded(SEED));intel=0;prep=60;wager=false;toReserve=false;G=null;picked=null;follow=false;glide=null;lastSec=99;filter='all';$('tsel').value=teamSel='';
 nav.length=0;setPhase('prep');showNav();choose(0);
 const wide=camera.aspect>1;yawGoal=view.yaw=(me==='att'?0:Math.PI)+(wide?Math.PI/6:0);aimSun(me==='att'?0:Math.PI);view.x=(SPAWN[me][0]+SPAWN[me][1])/2;view.y=(SPAWN[me][2]+SPAWN[me][3])/2+(me==='att'?5:-5);view.dist=wide?Math.max(innerHeight<520?150:120,Math.min(170,200/camera.aspect)):Math.min(390,185/camera.aspect);
 $('mside').textContent=$('mside').title=SIDE[me];$('fside').textContent=SIDE[foe];$('obj').textContent=`${TYPES[battleType]} · ${MAP.name}`;
 refresh();inset(true);if(!wide)fitZones();
}
function place(id){
 const u=UNITS[id];if(spent()+u.cost>BUDGET)return toast('งบไม่พอ');
 if(toReserve){if(cost(army.reserve)+u.cost>RES_MAX)return toast(`สำรองได้ไม่เกิน ${RES_MAX}`);army.reserve.push(id);}
 else army.field.push(id);
 sfx('place');refresh();
}
function choose(i){sel=i;[...$('cards').children].forEach((e,k)=>{e.classList.toggle('sel',k===i);e.setAttribute('aria-pressed',k===i);});}
/* การ์ดทหาร: แตะเลือก แตะสองครั้งส่งลงสนาม หรือลากไปวางในสนาม */
UNITS.forEach((u,i)=>{
 const inf=el('span','inf',icon('info'));inf.setAttribute('role','button');inf.setAttribute('aria-label',`ข้อมูล ${u.name}`);inf.onpointerdown=e=>e.stopPropagation();inf.onclick=()=>{select(null);openInfo(i,null);};
 const d=el('div','card',portrait(i),el('div','nm',u.name,el('span','kd',u.kind),el('small','',icon(roleIcon(u)),tierStyle(el('b','tno',`T${u.tier}`),u.tier),`· ${u.cost}`)),el('div','qty'),inf);
 d.tabIndex=0;d.setAttribute('role','button');let down=null,last=0,ghost=null;const drop_=()=>{down=null;if(ghost){ghost.remove();ghost=null;}};
 d.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];choose(i);d.setPointerCapture(e.pointerId);});
 d.addEventListener('pointermove',e=>{if(!down)return;if(!ghost&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>20){ghost=portrait(i,true);ghost.id='ghost';document.body.append(ghost);}if(ghost)ghost.style.transform=`translate(${e.clientX}px,${e.clientY}px)`;});
 d.addEventListener('pointerup',e=>{if(!down)return;const far=!!ghost;drop_();
  if(far){if(document.elementFromPoint(e.clientX,e.clientY)===$('view'))place(i);return;}
  if(!$('info').hidden)openInfo(i,null);
  const now=performance.now();if(now-last<350){place(i);last=0;}else last=now;});
 d.addEventListener('pointercancel',drop_);
 d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i);place(i);}});
 $('cards').append(d);
});
/* ตัวกรองทีมในรายการเลือกหน่วย */
let teamSel='';
$('tsel').append(...['',...Object.keys(ROSTER)].map(k=>{const o=el('option','',k?`ทีม ${k}`:'ทุกทีม');o.value=k;return o;}));$('tsel').onchange=e=>{teamSel=e.target.value;$('cards').scrollTo(0,0);if(teamSel&&UNITS[sel]?.team!==teamSel)choose(UNITS.findIndex(u=>u.team===teamSel&&(filter==='all'||u.role===filter)));refresh();};
function toggles(box_,list,get,set){box_.replaceChildren(...list.map(([k,n,ic,cls])=>{const b=el('button',(get()===k?'on ':'')+(cls||''),icon(ic),n&&el('span','',n));b.setAttribute('aria-label',n||ROLE[k]||k);b.title=n||ROLE[k];b.onclick=()=>{set(k);refresh();};return b;}));}
function intelText(){const all=enemy.field;return intel===0?'ยังไม่ทราบกำลังศัตรู':intel===1?`ศัตรูประมาณ ${Math.round(all.length/5)*5} คน`:intel===2?'ศัตรูมี '+[...new Set(all.map(i=>ROLE[UNITS[i].role]))].join(', '):`ศัตรู ${all.length} คน: `+Object.keys(TIERS).map(t=>`T${t}×${all.filter(i=>UNITS[i].tier==t).length}`).join(' ');}
function groupChips(list,fn){const m=new Map();for(const id of list)m.set(id,(m.get(id)||0)+1);return[...m].map(([id,n])=>{const c=el(fn?'button':'span','chip',portrait(id),`×${n}`);c.title=`${UNITS[id].name} · ${UNITS[id].kind}`;if(fn){c.setAttribute('aria-label',`นำ ${UNITS[id].name} ออกจากสำรอง`);c.onclick=()=>fn(id);}return c;});}
function refresh(){
 if(phase!=='prep')return;
 const left=BUDGET-spent(),res=cost(army.reserve);
 toggles($('dest'),[['f','ลงสนาม','deploy'],['r','สำรอง','reserve','res']],()=>toReserve?'r':'f',v=>toReserve=v==='r');
 toggles($('filters'),[['all','','all'],...Object.keys(ROLE).map(r=>[r,'',r])],()=>filter,v=>filter=v);$('filters').firstChild.title='ทั้งหมด';$('filters').firstChild.setAttribute('aria-label','ทั้งหมด');
 [...$('cards').children].forEach((c,i)=>{const n=available(i);c.hidden=filter!=='all'&&UNITS[i].role!==filter||!!teamSel&&UNITS[i].team!==teamSel;c.classList.toggle('none',!n);c.querySelector('.qty').textContent='×'+n;});
 $('money').textContent=`${spent().toLocaleString()} / ${BUDGET.toLocaleString()}`;$('moneybar').style.width=spent()/BUDGET*100+'%';
 $('fielded').textContent=`ในสนาม ${placed()} คน`;$('resmoney').textContent=`สำรอง ${res} / ${RES_MAX}`;
 $('rchips').replaceChildren(...(army.reserve.length?groupChips(army.reserve,id=>{army.reserve.splice(army.reserve.indexOf(id),1);refresh();}):[el('span','hint','ยังไม่มีหน่วยสำรอง')]));
 $('warn').textContent=!placed()?'แตะการ์ดสองครั้งเพื่อส่งลงสนาม AI จะวางแผนเดินเกมให้เอง':army.reserve.length?'แตะทหารในสนามเพื่อดูข้อมูลหรือถอนออก':'ยังไม่ได้กันหน่วยสำรองไว้ปล่อยกลางศึก';
 $('go').disabled=!placed();$('clear').disabled=!placed()&&!army.reserve.length;
 $('ilv').textContent=intel?'Lv'+intel:'';$('intel').textContent=intelText();const nx=ICOST[intel+1]-ICOST[intel];
 $('buyintel').hidden=intel>=3;$('buyintel').textContent=`ซื้อข่าว Lv${intel+1} (${nx})`;$('buyintel').disabled=left<nx;
 $('wagerbox').hidden=me!=='att';$('wager').checked=wager;
 drawLabel(zoneLabel[0],`จุดเกิด ${placed()} คน`,'#8fdcf7');
 syncPreview();
}
$('buyintel').onclick=()=>{if(spent()+ICOST[intel+1]-ICOST[intel]>BUDGET)return toast('งบไม่พอ');intel++;refresh();};
$('wager').onchange=e=>{wager=e.target.checked;};
$('auto').onclick=()=>{army=botArmy();while(spent()>BUDGET)army.field.pop();select(null);closeInfo();refresh();sfx('confirm');};
$('clear').onclick=()=>{army=empty();select(null);closeInfo();refresh();sfx('drop');};
$('go').onclick=()=>placed()?startBattle():toast('ต้องเลือกทหารลงสนามก่อน');
let preview=null,picked=null;
/* ย้ายตัวควบคุมท่าไปยังทหารตัวใหม่ที่แทนคนเดิม ท่าและตำแหน่งจึงไม่กระตุก */
function handNode(a,b){const n=nodes.get(a);if(!n)return;nodes.delete(a);n.u=b;n.hp=b.hp;b.persona=a.persona;nodes.set(b,n);}
function syncPreview(){
 const old=preview?preview.units.filter(u=>u.slot&&nodes.has(u)):[];
 preview=newBattle(battleType,me==='att'?army:empty(),me==='def'?army:empty(),false);
 army.field.forEach((_,k)=>preview.units[k].slot=k+1);/* ลำดับในสนาม เริ่มที่ 1 */
 for(const u of preview.units){const m=old.filter(o=>o.t===u.t).sort((a,b)=>Math.abs(a.slot-u.slot)-Math.abs(b.slot-u.slot))[0];if(m){old.splice(old.indexOf(m),1);handNode(m,u);}}
 if(picked&&picked.slot){const k=picked.slot;picked=preview.units.find(u=>u.slot===k)||null;}else picked=null;
 if(intel>=2){const e=newBattle(battleType,foe==='att'?enemy:empty(),foe==='def'?enemy:empty(),false);preview.units.push(...e.units);}
}

/* ---------- ระหว่างรบ ---------- */
function startBattle(){
 G=newBattle(battleType,me==='att'?army:enemy,me==='def'?army:enemy,me==='att'?wager:(SEED===null?Math.random():seeded(SEED)())<.3,SEED===null?undefined:SEED);
 {const mine=preview?preview.units.filter(u=>u.slot):[];director.reset();G.units.filter(u=>u.side===me).forEach((u,i)=>mine[i]&&mine[i].t===u.t&&handNode(mine[i],u));for(const n of nodes.values())n.homeDir=undefined;}
 G.bot[foe]=true;
 setPhase('battle');preview=null;picked=null;acc=0;overview();inset();ordersInit();
 const list=G.reserve[me],has=list.length>0;$('reserve').hidden=!has;document.body.classList.toggle('has-reserve',has);
 if(has){$('rcount').textContent=list.length+' คน';$('rval').textContent=`มูลค่า ${cost(list)} / ${RES_MAX} · ปล่อยได้ครั้งเดียว`;
  $('rroles').replaceChildren(...Object.keys(ROLE).map(r=>[r,list.filter(i=>UNITS[i].role===r).length]).filter(a=>a[1]).map(([r,n])=>{const c=el('span','chip',icon(r),el('span','rn',ROLE[r]),`×${n}`);c.title=ROLE[r];return c;}));}
 seenIdx=0;sfx('battle');
}
/* ปุ่มคำสั่งระดับทีม กติกาอยู่ใน Commander (sim.js) ส่วนนี้แสดงผลและส่งคำสั่งเท่านั้น */
const ORDER_UI={att:{main:'บุกกลาง',left:'อ้อมซ้าย',right:'อ้อมขวา',both:'บีบสองข้าง'},def:{main:'ตั้งรับ',left:'ดักซ้าย',right:'ดักขวา',both:'ดักสองข้าง'}};
const orderBtns=Object.keys(ORDER.need).map((cmd,i)=>{const b=el('button','btn',el('span'),el('small','num'));b.dataset.cmd=cmd;b.title=`ปุ่ม ${i+1}`;b.onclick=()=>giveOrder(cmd);$('orders').append(b);return b;});
function giveOrder(cmd){
 if(phase!=='battle'||!G||!playing())return;
 const C=G.plan[me],why=C.blocked(cmd);if(why)return toast(why);
 C.order(cmd);sfx('switch');hud();
}
function ordersInit(){for(const b of orderBtns)b.firstChild.textContent=ORDER_UI[me][b.dataset.cmd];}
function ordersHud(){
 const C=G.plan[me],wait=Math.ceil(C.ready-(G.clock||0));
 for(const b of orderBtns){const off=!!C.blocked(b.dataset.cmd);b.classList.toggle('off',off);b.setAttribute('aria-disabled',off);const t=wait>0?String(wait):'';if(b.lastChild.textContent!==t)b.lastChild.textContent=t;}
}
let hold=null,seenIdx=0; /* seenIdx: เป้าหมายที่ระเบิดไปแล้วในภารกิจทำลายเป้าหมาย */
function stopHold(){hold=null;$('release').querySelector('.fill').style.width='0';}
$('release').addEventListener('pointerdown',e=>{e.preventDefault();hold=performance.now();});
for(const n of['pointerup','pointerleave','pointercancel'])$('release').addEventListener(n,stopHold);
$('release').addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&hold===null)hold=performance.now();});
$('release').addEventListener('keyup',stopHold);
const alive=s=>G.units.filter(u=>!u.dead&&u.side===s);
function select(u){picked=u||null;if(!u){follow=false;$('unit').hidden=true;return;}sfx('select');if(phase==='battle'){if(SET.autofollow&&u.side===me)follow=true;if(!$('info').hidden)openInfo(u.t.id,u);}}
function cycle(k){const L=alive(me);if(!L.length)return;const i=L.indexOf(picked),u=L[(i<0?(k>0?0:L.length-1):(i+k+L.length)%L.length)];select(u);if(!follow)goTo(u.x,u.y,Math.min(view.dist,130));}
$('cprev').onclick=()=>cycle(-1);$('cnext').onclick=()=>cycle(1);
$('cfollow').onclick=()=>{if(!picked)cycle(1);if(!picked)return;follow=!follow;if(follow)goTo(picked.x,picked.y,view.dist=Math.min(view.dist,130));};
$('cobj').onclick=()=>{follow=false;const p=point(G);goTo(p.x,p.y,130);};
$('cview').onclick=()=>{follow=false;overview();};
/* สถานะอ่านจากค่าจริงในการจำลอง */
function status(u){
 if(!G)return phase==='prep'?'รอเริ่มรบ':'ประจำการ';
 if(u.dead)return u.claim?'กำลังถูกชุบชีวิต':u.revived||u.dead>DOWN?'เสียชีวิต':'ล้ม รอแพทย์';
 if(u.body)return'ช่วยคนล้ม';if(u.flee>0)return'กำลังถอย';if(u.pin)return'หมอบ ถูกยิงกด';if(u.pat)return'รักษาเพื่อน';if(u.reloading>0)return'เปลี่ยนกระสุน';if(u.tgt)return u.ready>0?'กำลังเล็ง':'ยิงปะทะ';
 const n=nodes.get(u);return n&&n.v>.6?'เคลื่อนที่':'ประจำตำแหน่ง';
}
const ub={};
{const cv=el('canvas','px'),nm=el('strong'),hpn=el('span','num'),bar=el('i'),st=el('span','dim'),more=el('button','btn sq sm',icon('info')),x=el('button','x',icon('x')),m=el('div','meter',bar);more.setAttribute('aria-label','รายละเอียดหน่วย');x.setAttribute('aria-label','ยกเลิกการเลือก');
 more.onclick=()=>picked&&openInfo(picked.t.id,picked);x.onclick=()=>select(null);$('unit').append(cv,el('div','',nm,m,el('div','row',hpn,st)),el('div','ctl',x,more));Object.assign(ub,{cv,nm,hpn,bar,st});}
function unitHud(){
 const u=picked;$('unit').hidden=!u||phase!=='battle';if(!u||phase!=='battle')return;
 if(ub.u!==u){ub.u=u;paint(ub.cv,sprite(u.t.id,1,'idle'),12,2,24,24);ub.nm.textContent=`${u.t.name} · ${u.t.kind}`;$('unit').className='panel'+(u.side===foe?' foe':'');}
 const h=Math.max(0,Math.ceil(u.dead?0:u.hp));ub.hpn.textContent=`${h}/${Math.round(u.max)}`;ub.bar.style.width=h/u.max*100+'%';ub.st.textContent=status(u)+(follow?' · ติดตาม':'');
}

/* ---------- ข้อมูลหน่วยแบบละเอียด ---------- */
let anim='idle',live=null;
/* card = การ์ดที่กดเปิด จะถูกไฮไลต์และขยับตามท่าที่เลือก */
function openInfo(id,u,card){
 closeInfo();
 const t=UNITS[id],T=tierOf(t.tier),pas=passiveOf(t),hp=el('b'),st=el('b'),am=el('b');live={t,u,hp,st,am,cv:[],card};
 const row=(ic,n,v,c)=>el('div',c||'',icon(ic),n,v instanceof Node?v:el('b','',String(v)));
 const big=el('canvas','px'),shield=u&&u.side===foe;big.width=big.height=SP;live.big=big;
 const names={idle:'ยืน',walk:'เดิน',run:'วิ่ง',attack:'ยิง'},an=el('div','anims',...Object.keys(names).map(k=>{const c=el('canvas','px');c.width=c.height=SP;live.cv.push([k,c]);const b=el('button',anim===k?'on':'',c,names[k]);b.onclick=()=>{anim=k;[...an.children].forEach(e=>e.classList.toggle('on',e===b));};return b;}));
 const x=el('button','x',icon('x'));x.setAttribute('aria-label','ปิด');x.onclick=closeInfo;
 const node={hp,mag:am},rows=el('div','stats',...STATS.filter(([k])=>k==='heal'?t.heal:k!=='cost'||!u).map(s=>row(s[1],s[2],node[s[0]]||statText(s,(u&&s[0]in u?u:t)[s[0]]),s[0])),u&&row('info','สถานะ',st));
 const foot=el('div','foot');
 if(phase==='prep'&&u&&u.slot){const b=el('button','btn sm',icon('trash'),'ถอนออกจากสนาม');b.onclick=()=>{army.field.splice(u.slot-1,1);select(null);closeInfo();refresh();sfx('drop');};foot.append(b);}
 else if(phase==='prep'&&!u){const b=el('button','btn gold sm',icon('deploy'),toReserve?'ใส่สำรอง':'ส่งลงสนาม');b.onclick=()=>{choose(id);place(id);};foot.append(b);}
 $('info').className='panel scroll'+(shield?' foe':'');
 $('info').replaceChildren(el('div','phead',icon(roleIcon(t)),el('span','','ข้อมูลหน่วย'),x),el('div','cols',tierStyle(el('div','stand',el('span','tb',`TIER ${t.tier}`),big,el('span','rar',T.n)),t.tier),el('div','',el('h3','',t.name),el('div','dim',`${t.kind} · ${ROLE[t.role]} · ทีม ${t.team} · `,el('span','code',t.code)),rows)),
  el('div','abil',icon('star','big'),el('div','',el('b','',pas.n),el('div','',pas.d(t)),el('div','dim',`โบนัสทีม ${t.team}: ${BONUS[t.team]}`))),an,foot);
 /* หน้าการ์ดมีช่องของแผงเอง แผงจึงไม่ทับการ์ด */
 const home=nav[nav.length-1]==='faction'?$('fdock'):document.body;if($('info').parentNode!==home)home.append($('info'));
 $('faction').classList.toggle('open',home!==document.body);$('info').hidden=false;$('info').scrollTop=0;drawInfo();
 if(card){card.e.classList.add('sel');card.e.setAttribute('aria-pressed','true');card.e.scrollIntoView({block:'nearest'});}
}
function closeInfo(){
 const c=live&&live.card;$('info').hidden=true;$('faction').classList.remove('open');
 if(c){c.e.classList.remove('sel');c.e.setAttribute('aria-pressed','false');paint(c.cv,sprite(live.t.id,1,'idle'));if($('info').contains(document.activeElement)||document.activeElement===document.body)c.e.focus({preventScroll:true});}
 live=null;
}
const FRAME={idle:['idle',330],walk:['walk',95],run:['run',80],attack:['aim',110]};
function drawInfo(){
 if(!live)return;const{t,u}=live;
 const go=(c,k,d)=>{const[a,ms]=FRAME[k],i=reduce?0:performance.now()/ms|0,fire=k==='attack'&&(reduce||i%5<1),g=c.getContext('2d');g.clearRect(0,0,SP,SP);g.drawImage(sprite(t.id,d,fire?'shoot':a,fire||k==='attack'?0:i%ANIM[a].frames),0,0);};
 go(live.big,anim,1);if(live.card)go(live.card.cv,anim,1);for(const[k,c]of live.cv)go(c,k,k==='idle'?0:2);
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
 setIcon($('again').firstChild,win?'play':'rr');$('again').lastElementChild.textContent=win?'เล่นต่อ':'ลองอีกครั้ง';$('again').onclick=win?()=>{mainMenu();open_('mission');}:()=>beginPrep(battleType,me,MAP.id);
 $('motes').replaceChildren(...Array.from({length:26},()=>{const i=el('i');i.style.cssText=`left:${rr(0,100)}%;animation-duration:${rr(5,12)}s;animation-delay:${-rr(0,12)}s`;return i;}));
 hist.unshift({at:Date.now(),map:MAP.id,type:battleType,side:me,win,why,idx,lost,kills,time});hist.length=Math.min(hist.length,30);store('history',hist);
 nav.length=0;nav.push('report');showNav();
 music();sfx(win?'win':'lose');
}
$('tomenu').onclick=mainMenu;

/* ---------- ประวัติและการ์ดทหาร ---------- */
function drawHistory(){
 $('hclear').disabled=!hist.length;if(!hist.length){$('hbody').replaceChildren(el('p','dim','ยังไม่มีประวัติ เล่นจบหนึ่งรอบแล้วผลจะแสดงที่นี่'));return;}
 const w=hist.filter(h=>h.win).length,tb=el('table'),hd=tb.insertRow();
 for(const[n,c]of[['ผล'],['ภารกิจ'],['แผนที่','wide'],['ฝ่าย'],['เสีย / กำจัด'],['เวลา','wide'],['เหตุผล','wide'],['เมื่อ']])hd.append(el('th',c||'',n));
 for(const h of hist){const r=tb.insertRow(),c=(v,k)=>{const d=r.insertCell();d.className=k||'';d.textContent=v;};c(h.win?'ชนะ':'แพ้',h.win?'good':'bad');c(TYPES[h.type]||'-');c((MAPS.find(m=>m.id===h.map)||{th:'-'}).th,'wide');c(h.side==='att'?'บุก':'ป้องกัน');c(`${h.lost} / ${h.kills}`,'num');c(`${h.time/60|0}:${String(h.time%60).padStart(2,'0')}`,'num wide');c(h.why,'dim wide');c(new Date(h.at).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),'dim');}
 $('hbody').replaceChildren(el('p','dim',`ล่าสุด ${hist.length} รอบ ชนะ ${w} แพ้ ${hist.length-w}`),tb);
}
guard($('hclear'),()=>{hist=[];store('history',hist);drawHistory();});
const BONUS={Wolf:'ไม่มีโบนัส',Bear:'เพิ่ม HP',Falcon:'เพิ่มความเร็ว',Cobra:'เพิ่มดาเมจ',Rhino:'เพิ่มการลดดาเมจ'};
/* หน้าการ์ดทหาร: ทีม บทบาท และระดับอ่านจาก UNITS ทหารใหม่จึงขึ้นเอง */
let fsel='',frole='';
function drawFaction(){
 closeInfo();
 const pickBtn=(on,fn,...kids)=>{const b=el('button','btn'+(on?' on':''),...kids);b.setAttribute('aria-pressed',on);b.onclick=()=>{fn();drawFaction();sfx('click');};return b;};
 $('ftabs').replaceChildren(...['',...new Set(UNITS.map(u=>u.team))].map(f=>pickBtn(f===fsel,()=>fsel=f,f||'ทั้งหมด')));
 $('froles').replaceChildren(...['',...Object.keys(ROLE)].map(r=>{const b=pickBtn(r===frole,()=>frole=r,icon(r||'all'));b.title=ROLE[r]||'ทุกบทบาท';b.setAttribute('aria-label',b.title);return b;}));
 const list=UNITS.filter(u=>(!fsel||u.team===fsel)&&(!frole||u.role===frole)).sort((a,b)=>a.tier-b.tier||a.id-b.id);
 $('fnote').textContent=!fsel?`ทหาร ${list.length} คน แตะการ์ดเพื่อดูรายละเอียด`:`โบนัสทีม ${fsel}: ${BONUS[fsel]}`+(fsel==='Wolf'?'':` สูงสุด ${fsel==='Rhino'?'10 จุด':'10%'} ตามสัดส่วนทหารทีมนี้ในกองทัพ`);
 $('fbody').replaceChildren(...(list.length?list.map(soldierCard):[el('p','dim','ไม่มีทหารบทบาทนี้ในทีมนี้')]));$('fbody').scrollTop=0;
}

/* ---------- ตั้งค่า ---------- */
let setTab='gfx';
function applyScale(){const lim=Math.min(innerWidth/360,innerHeight/360)*100;document.documentElement.style.fontSize=16*Math.min(SET.scale,Math.max(80,lim))/100+'px';}
function applySettings(){sun.castShadow=SET.shadows;volumes();resize();mapShown();}
function mapShown(){$('map').classList.toggle('off',!SET.map);}
function save(full){store('settings',SET);if(full)applySettings();else{volumes();mapShown();}}
const seg=(k,list,fn)=>el('div','opts',...list.map(([v,n])=>{const b=el('button','btn sm'+(SET[k]===v?' on':''),n);b.onclick=()=>{SET[k]=v;if(fn)fn(v);save(true);drawSettings();};return b;}));
const slide=(k,min,max,unit='%')=>{const i=el('input'),o=el('span','num',SET[k]+unit);i.type='range';i.min=min;i.max=max;i.step=5;i.value=SET[k];i.setAttribute('aria-label',k);i.oninput=()=>{SET[k]=+i.value;o.textContent=i.value+unit;if(k!=='scale')save();};i.onchange=()=>{save(k==='scale');if(k==='sfx'||k==='master')sfx('switch');};return[i,o];};
const check=(k,n,fn)=>{const i=el('input');i.type='checkbox';i.checked=SET[k];i.onchange=()=>{SET[k]=i.checked;save(true);sfx('switch');if(fn)fn();};return el('label','tog',i,n);};
const opt=(n,...c)=>el('div','opt',el('span','',n),...c.flat());
function drawSettings(){
 $('stabs').replaceChildren(...[['gfx','กราฟิก','eye'],['snd','เสียง','sound'],['ctl','ควบคุม','camera'],['play','การเล่น','swords']].map(([k,n,ic])=>{const b=el('button','btn'+(k===setTab?' on':''),icon(ic),n);b.onclick=()=>{setTab=k;drawSettings();};return b;}));
 const key=(t,...k)=>opt(t,el('span','row',...k.map(x=>el('kbd','',x))));
 $('sbody').replaceChildren(...{
  gfx:()=>[opt('คุณภาพ',seg('quality',[['low','ต่ำ'],['med','กลาง'],['high','สูง']],v=>{autoQ=false;Object.assign(SET,PRESET[v]);})),opt('ความละเอียด',seg('res',[['auto','อัตโนมัติ'],['100','100%'],['75','75%'],['50','50%']])),
   check('shadows','เงา'),check('bloom','แสงฟุ้ง (Bloom)'),check('ao','เงาตามซอก (Ambient Occlusion)'),check('dof','ระยะชัดตื้น (Depth of Field)'),check('anim','ท่าทางละเอียด (หันหัวและกิจกรรมในฐาน)')],
  snd:()=>[opt('เสียงรวม',slide('master',0,100)),opt('ดนตรี',slide('music',0,100)),opt('เสียงประกอบ',slide('sfx',0,100)),check('muted','ปิดเสียงทั้งหมด')],
  ctl:()=>[opt('ความเร็วเลื่อนกล้อง',slide('pan',40,200)),opt('องศาหมุนต่อครั้ง',slide('spin',50,200)),opt('ความเร็วซูม',slide('zoom',40,200)),check('autofollow','เลือกหน่วยแล้วให้กล้องตาม'),
   key('เลื่อนกล้อง','W','A','S','D'),key('หมุนกล้อง','Q','E'),key('ซูม','+','-'),key('หน่วยก่อนหน้า / ถัดไป','B','N'),key('ติดตามหน่วย','F'),key('เป้าหมาย / ทั้งสนาม','G','V'),key('แผนที่ / พักเกม','M','Esc'),
   el('b','','กล้องภาพยนตร์ (ระหว่างรบ)'),opt('เปลี่ยนมุมกล้อง',seg('ctrans',[[0,'ตัดทันที'],[.6,'เร็ว'],[1.2,'ปกติ'],[2.5,'ช้า']])),opt('ความไวการหมุน',slide('clook',40,200)),check('csmooth','เร่งและผ่อนความเร็วกล้องอย่างนุ่มนวล'),
   check('cauto','เริ่มโหมดภาพยนตร์ด้วยมุมกล้องอัตโนมัติ'),key('สลับกล้อง','C'),key('มุมกล้องอัตโนมัติ','R'),key('บิน','W','A','S','D'),key('ลง / ขึ้น','Q','E'),key('บินเร็ว','Shift'),key('ความเร็วกล้อง','[',']'),key('หันกล้อง','←','↑','↓','→'),key('โฟกัส / ติดตาม','F','T'),key('มองอิสระขณะติดตาม','L'),key('ซ่อนแผงทั้งหมด','H'),el('p','hint','เมาส์และจอสัมผัส: ลากเพื่อเลื่อน ล้อเมาส์หรือสองนิ้วเพื่อซูม แตะทหารเพื่อเลือก')],
  play:()=>[opt('ขนาดหน้าจอควบคุม',slide('scale',80,120)),opt('แถบเลือด',seg('hpbar',[['hurt','เมื่อบาดเจ็บ'],['all','ตลอด'],['off','ซ่อน']])),opt('บับเบิลสื่อสารตอนรบ',seg('think',[['some','เรื่องสำคัญ'],['all','ทุกคน'],['off','ซ่อน']])),opt('รูปแบบบับเบิล',seg('bubble',[['auto','อัตโนมัติ'],['icon','ไอคอน'],['text','ข้อความสั้น'],['talk','บทสนทนา']])),check('rings','แสดงวงบอกฝ่ายใต้ทหาร'),check('map','แสดงแผนที่ย่อ'),check('mapfoe','แสดงศัตรูบนแผนที่ย่อ')]
 }[setTab]());
}

/* ---------- แผนที่ย่อ: ฝั่งเราอยู่ซ้ายเสมอ ---------- */
const mini=$('mini'),mg=mini.getContext('2d'),MW=360,MH=240;
/* ย่อทั้งสนามให้พอดีกรอบโดยรักษาสัดส่วน */
const fitMap=()=>{const L=FIELD.y1-FIELD.y0,S=FIELD.x1-FIELD.x0,k=Math.min(MW/L,MH/S);return{k,l:(MW-L*k)/2,t:(MH-S*k)/2};};
const toMap=(x,y)=>{const f=fitMap();return me==='att'?[f.l+(y-FIELD.y0)*f.k,f.t+(x-FIELD.x0)*f.k]:[f.l+(FIELD.y1-y)*f.k,f.t+(FIELD.x1-x)*f.k];};
const mrect=(r,col)=>{mg.fillStyle=col;mg.beginPath();const c=r.length>4?[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[r[4]+a*r[6]*r[8]-b*r[7]*r[9],r[5]+a*r[6]*r[9]+b*r[7]*r[8]]):[[r[0],r[2]],[r[1],r[2]],[r[1],r[3]],[r[0],r[3]]];c.forEach(([x,y],i)=>{const p=toMap(x,y);i?mg.lineTo(...p):mg.moveTo(...p);});mg.closePath();mg.fill();};
function drawMap(){
 if(!SET.map||!playing())return;
 mg.fillStyle='#17191c';mg.fillRect(0,0,MW,MH);mrect([FIELD.x0,FIELD.x1,FIELD.y0,FIELD.y1],{desert:'#4a4133',city:'#3c4146',forest:'#2f3d27',port:'#3c4146'}[MAP.id]);
 mg.lineJoin='round';for(const[kind,w,pts]of MAP.roads){mg.strokeStyle=kind==='rail'?'#5b554d':'#ffffff1c';mg.lineWidth=w*fitMap().k;mg.beginPath();pts.forEach(([x,y],i)=>{const p=toMap(x,y);i?mg.lineTo(...p):mg.moveTo(...p);});mg.stroke();}
 for(const r of HIGHS)mrect(r,'#7a6a4a');
 for(const r of WATER)mrect(r,'#24607c');for(const r of MAP.spans)mrect(r,'#a08a62');
 mg.strokeStyle='#ffffff10';mg.lineWidth=1;for(let i=1;i<9;i++){mg.beginPath();mg.moveTo(i*40,0);mg.lineTo(i*40,MH);mg.stroke();}for(let i=1;i<6;i++){mg.beginPath();mg.moveTo(0,i*40);mg.lineTo(MW,i*40);mg.stroke();}
 for(const r of WALLS)mrect(r,'#c3b492');for(const r of COVER)mrect(r,'#96794e');
 if(G){const e=G.evo,L=e.log[e.log.length-1],on=(performance.now()/300|0)%2,oval=(p,R,c)=>{const[a,b]=toMap(p.x,p.y);mg.fillStyle=c;mg.beginPath();mg.arc(a,b,R*fitMap().k,0,7);mg.fill();};
  if(L&&L.k===2&&(L.state==='warn'||G.clock-L.t<7)&&(on||reduce))for(const p of evo.parts())mrect(p.r,'#ffb13d');
  if(MAP.evo.one.ford&&(e.cond||L&&L.k===1&&L.state==='warn'&&(on||reduce)))for(const r of MAP.spans.slice(1))mrect(r,'#7fe3ff');
  if(e.smoke)oval(e.smoke,e.smoke.r,'#d8d2c6b0');else if(e.hit&&!MAP.evo.hit.smoke&&G.clock-e.hit.t<6)oval(e.hit,8,'#ff7ad1b0');}
 if(phase==='prep'){mrect(SPAWN[me],'#39bdeb44');mrect(SPAWN[foe],'#d84c4c44');}
 const S=G||preview;if(!S)return;const kind=battleType,idx=G?G.idx:0;
 POINTS.forEach((p,i)=>{const[a,b]=toMap(p.x,p.y);mg.strokeStyle=mg.fillStyle=i===idx?'#ffc64d':'#ffc64d77';mg.lineWidth=3;mg.beginPath();mg.arc(a,b,(kind==='base'?20:10)*fitMap().k,0,7);mg.stroke();mg.font='700 24px "Saira Extra Condensed"';mg.textAlign='center';mg.fillText(p.n,a,b+8);});
 if(kind==='escort'){const c=G?G.car:carAt(0),[a,b]=toMap(c.x,c.y);mg.fillStyle='#ffc64d';mg.fillRect(a-7,b-5,14,10);}
 for(const u of S.units){if(u.dead||(u.side===foe&&!SET.mapfoe))continue;const[a,b]=toMap(u.x,u.y),k=u===picked?7:4;mg.fillStyle='#08090b';mg.fillRect(a-k-1,b-k-1,k*2+2,k*2+2);mg.fillStyle=u===picked?'#fff':u.side===me?'#39bdeb':'#ff5a52';mg.fillRect(a-k,b-k,k*2,k*2);}
 /* กรอบภาพที่กล้องเห็น */
 mg.strokeStyle='#f3ecddb0';mg.lineWidth=2;mg.beginPath();[[-1,-1],[1,-1],[1,.75],[-1,.75]].forEach(([x,y],i)=>{ray.setFromCamera({x,y},camera);const o=ray.ray.origin,d=ray.ray.direction,t=d.y<-.02?-o.y/d.y:900,[a,b]=toMap(o.x+d.x*t+60,90-(o.z+d.z*t));i?mg.lineTo(a,b):mg.moveTo(a,b);});mg.closePath();mg.stroke();
}
const mapGo=e=>{if(!playing())return;const r=mini.getBoundingClientRect(),a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height;follow=false;glide=null;const f=fitMap(),X=(b*MH-f.t)/f.k,Y=(a*MW-f.l)/f.k;view.x=clamp(me==='att'?FIELD.x0+X:FIELD.x1-X,FIELD.x0,FIELD.x1);view.y=clamp(me==='att'?FIELD.y0+Y:FIELD.y1-Y,FIELD.y0,FIELD.y1);};
mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);mapGo(e);});mini.addEventListener('pointermove',e=>{if(e.buttons)mapGo(e);});
$('maptog').onclick=()=>{SET.map=!SET.map;save();};

/* ---------- วาดแต่ละเฟรม ---------- */
/* ================= ท่าทางและพฤติกรรมทหาร =================
   อ่านสถานะจาก sim.js อย่างเดียว ไม่เขียนกลับ จึงไม่มีผลต่อกติกา AI หรือผลการรบ */
const nodes=new Map();
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),NEUTRAL=7;
const ambient=()=>phase==='menu'||phase==='prep';
const GAITS=['slow','walk','jog','run'],GAIT_UP=[0,2.05,2.95,3.75];
class SoldierAnimationController{
 constructor(u,i){
  /* บุคลิกคงที่ต่อคน: seed มาจากลำดับ ฝ่าย และแบบทหาร ไม่ใช่การสุ่มใหม่ทุกครั้ง */
  let h=Math.imul((i+1)*73856093^(u.t.id+1)*19349663^(u.side==='att'?83492791:0),1274126177)>>>0;
  this.rand=()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const r=(a,b)=>a+this.rand()*(b-a),hvy=u.t.role==='hvy',SF=GEAR[u.t.kind]==='mask';
  const p=u.persona,q=(v,a,b)=>a+(v*.75+this.rand()*.25)*(b-a);
  this.who={idle:q(p.patience,3,8)*(SF?1.3:1),look:q(1-p.caution,1.6,5)*(SF||u.t.role==='snp'?.6:1),shift:q(1-p.patience,.2,.6)*(hvy?1.5:1),posture:q(1-p.discipline,.1,1.15),fatigue:r(.7,1.3)*(hvy?1.5:SF?.6:1),social:q(p.loyalty,.4,1.4),tempo:q(p.confidence,.86,1.14)*(hvy?.9:1)};
  Object.assign(this,{u,x:u.x,y:u.y,h:groundH(u.x,u.y),v:0,mx:0,my:0,dir:u.dir,home:null,anim:'idle',t:r(0,2),frame:0,phase:r(0,1),lookY:0,lookP:0,li:2,d:-1,cell:-1,
   fire:0,hurt:0,hp:u.hp,dead:!!u.dead,wait:r(0,this.who.idle),lookT:r(0,3),lookG:0,lookGP:0,trip:0,tripCd:0,help:0,tired:0,turnT:0,cd:r(.5,6),gait:0,scene:null,goal:null,faceTo:null,act:null,
   bub:null,look:null,ges:null,gesId:0});
 }
 play(a,restart){if(this.anim===a&&!restart)return;this.anim=a;this.t=0;this.frame=0;}
 done(){const a=ANIM[this.anim];return!a.loop&&!a.gait&&this.t*a.fps>=a.frames;}
 /* ---- การเคลื่อนที่ที่เห็น: เร่งและผ่อนก่อนหยุด ความเร็วท่าคิดจากระยะที่ขยับจริง ---- */
 move(dt){
  const u=this.u,ox=this.x,oy=this.y;let tx=u.x,ty=u.y;
  if(ambient()){
   const g=this.goal||this.home;tx=g?g.x:u.x;ty=g?g.y:u.y;const dx=tx-ox,dy=ty-oy,D=Math.hypot(dx,dy),max=g&&g.sp||2.5;
   const want=D<.06?0:Math.min(max,Math.sqrt(2*5*D));this.v0=(this.v0||0)+clamp(want-(this.v0||0),-9*dt,6*dt);
   if(D>.02){const s=Math.min(D,this.v0*dt);this.x+=dx/D*s;this.y+=dy/D*s;
    /* เบี่ยงหลบคนที่ยืนขวาง */
    if(D>1)for(const m of nodes.values()){if(m===this)continue;const ax=this.x-m.x,ay=this.y-m.y,q=Math.hypot(ax,ay);if(q<1.7&&q>.01){const k=(1.7-q)*2.4*dt/q,sd=ax*dy-ay*dx<0?-1:1;this.x+=ax*k+dy/D*sd*k*.8;this.y+=ay*k-dx/D*sd*k*.8;}}}else this.v0=0;
  }else if(!this.held()){
   const e=1-Math.exp(-9*dt),dx=(tx-ox)*e,dy=(ty-oy)*e,s=Math.hypot(dx,dy),max=Math.max(5.5,u.spd*1.7)*dt,k=s>max?max/s:1;this.x+=dx*k;this.y+=dy*k;
  }
  const dx=this.x-ox,dy=this.y-oy,s=Math.hypot(dx,dy);if(dt>0){const v=s/dt;this.v+=(v-this.v)*Math.min(1,dt*11);if(s>1e-4){const e=Math.min(1,dt*12);this.mx+=(dx/s-this.mx)*e;this.my+=(dy/s-this.my)*e;}}
  this.h+=(groundH(this.x,this.y)-this.h)*Math.min(1,dt*14);return s;
 }
 /* ลุกจากพื้นหรือพยุงเพื่อนอยู่: ภาพยังไม่ขยับ แล้วค่อยตามให้ทัน */
 held(){const s=ANIM[this.anim].state;return(s==='RECOVER'||this.anim==='helpup')&&!this.done();}
 /* ---- หันหัวก่อน แล้วไหล่ แล้วลำตัว ---- */
 face(dt){
  const u=this.u,moving=this.v>.5;let g=u.dir;
  if(u.dead||ANIM[this.anim].posture==='lie'){this.lookG=this.lookGP=0;g=this.dir;}
  else if(this.faceTo!==null)g=typeof this.faceTo==='number'?this.faceTo:Math.atan2(this.faceTo.x-this.x,this.faceTo.y-this.y);
  else if(ambient())g=moving?Math.atan2(this.mx,this.my):this.homeDir??u.dir;
  else if(u.body||u.pat&&!u.pat.dead&&dist(u,u.pat)<6){const m=nodes.get(u.body||u.pat);if(m&&Math.hypot(m.x-this.x,m.y-this.y)>.3)g=Math.atan2(m.x-this.x,m.y-this.y);}
  else if(moving&&!(u.tgt&&!u.moving))g=Math.atan2(this.mx,this.my);
  /* ยืนว่างอยู่: หันไปทางที่จำได้หรือได้รับแจ้งว่ามีศัตรู ไม่ใช่ตำแหน่งจริงของศัตรู */
  else if(!u.tgt&&u.mind&&u.mind.behavior.look){const c=u.mind.behavior.look;if(Math.hypot(c.x-this.x,c.y-this.y)>2)g=Math.atan2(c.x-this.x,c.y-this.y);}
  const df=wrap(g-this.dir),still=!moving&&Math.abs(df)>.3;
  this.turnT=Math.abs(df)>.3?this.turnT+dt:0;
  const rate=moving?9:u.tgt?8:4.6,delay=still&&!u.tgt?.13:0;
  if(this.turnT>=delay)this.dir=wrap(this.dir+clamp(df,-rate*dt,rate*dt)*(Math.abs(df)<.3?Math.min(1,.4+dt*8):1));
  this.turning=still&&this.turnT>=delay&&Math.abs(df)>.4;
  /* สิ่งที่หัวสนใจ */
  let ly=this.lookG,lp=this.lookGP;
  if(Math.abs(df)>.3)ly=clamp(df,-1.05,1.05);
  else if(this.look&&this.look.t>0){this.look.t-=dt;ly=clamp(wrap(Math.atan2(this.look.x-this.x,this.look.y-this.y)-this.dir),-1.05,1.05);lp=0;}
  else if(u.tgt&&!u.dead&&phase==='battle'&&moving)ly=clamp(wrap(Math.atan2(u.tgt.x-this.x,u.tgt.y-this.y)-this.dir),-1.05,1.05);
  if(u.dead){ly=0;lp=0;}
  const e=Math.min(1,dt*9);this.lookY+=(ly-this.lookY)*e;this.lookP+=(lp-this.lookP)*e;
 }
 /* เลือกท่าจากสถานะจริง เรียงจากสำคัญมากไปน้อย */
 want(){
  const u=this.u,A=ANIM[this.anim],mv=this.v>.45;
  if(u.dead)return A.state==='FALL'?this.anim:this.v>1.4?'fallF':'fallB';
  if(!A.interruptible&&!this.done()&&A.state!=='FALL')return this.anim;
  if(ambient())return mv&&!(this.act&&!ANIM[this.act].gait&&ANIM[this.act].priority>=52)?this.act&&ANIM[this.act].gait?this.act:this.gaitFor():this.act||(this.turning?'turn':null);
  if(this.help>0)return'helpup';
  const low=u.pin||(u.tgt&&!u.tgt.dead&&covered(u.tgt,u));
  if(u.body&&dist(u,u.body)<=3.4)return mv?'drag':'revive';
  if(this.trip>0&&mv)return'stumble';
  if(mv)return u.pin?'cwalk':u.flee>0?(u.hp<u.max*.3?'limp':'run'):u.tgt&&!u.tgt.dead&&this.v<2.95&&Math.abs(this.lookY)<.5?'awalk':u.hp<u.max*.25&&this.v<2.4?'limp':this.gaitFor();
  if(u.pat&&!u.pat.dead&&dist(u,u.pat)<6)return'heal';
  if(this.fire>0)return low?'cshoot':'shoot';
  if(u.reloading>0)return low?'cover':'reload';
  if(u.tgt&&!u.tgt.dead)return low?'caim':'aim';
  if(low)return'cover';
  return this.turning?'turn':null;
 }
 gaitFor(){let g=this.gait;while(g<3&&this.v>GAIT_UP[g+1]+.12)g++;while(g>0&&this.v<GAIT_UP[g]-.22)g--;this.gait=g;return this.u.t.role==='hvy'&&g>2?'jog':GAITS[g];}
 /* ท่ายืนว่างของแต่ละคน */
 rest(dt){
  const u=this.u,w=this.who;
  if(this.act)return this.act;
  const ask=this.request();if(ask)return ask;
  if(ANIM[this.anim].state==='IDLE'&&!ANIM[this.anim].loop&&!this.done())return this.anim;
  if((this.wait-=dt)<=0&&!reduce){this.wait=w.idle*(.6+this.rand()*.9);const r=this.rand();return r<w.shift?'shift':r<w.shift+.16?'shoulder':r<w.shift+.3?'gear':this.base();}
  return ANIM[this.anim].state==='IDLE'&&ANIM[this.anim].loop||this.anim==='tired'&&this.tired>.35?this.anim:this.base();
 }
 /* ท่าสื่อสารที่ระบบความคิดขอ เล่นเฉพาะตอนยืนว่าง จึงไม่บังท่ารบ */
 request(){
  const M=this.u.mind,g=M&&M.behavior.gesture;if(!g||reduce||!SET.anim||phase!=='battle')return this.ges=null;
  if(g.id!==this.gesId){this.gesId=g.id;this.ges=M.mind.t<g.until?g:null;}
  if(this.ges&&(M.mind.t>=this.ges.until||this.anim===this.ges.anim&&this.done()))this.ges=null;
  return this.ges&&this.ges.anim;
 }
 base(){return this.tired>.6||this.u.hp<this.u.max*.35?'tired':ambient()&&this.who.posture>.72?'relax':'idle';}
 step(dt){
  const u=this.u,moved=this.move(dt);
  if(this.dead&&!u.dead){this.play(this.anim==='fallF'?'upF':'upB',true);for(const m of nodes.values())if(m!==this&&m.u.side===u.side&&m.u.t.heal&&!m.u.dead&&Math.hypot(m.x-this.x,m.y-this.y)<4.5){m.help=.75;break;}}
  this.dead=!!u.dead;this.fire=Math.max(0,this.fire-dt);this.hurt=Math.max(0,this.hurt-dt*6);this.trip=Math.max(0,this.trip-dt);this.tripCd-=dt;this.help=Math.max(0,this.help-dt);
  const loss=this.hp-u.hp;if(loss>1){this.hurt=1;if(loss>u.max*.16&&this.v>1.2&&this.tripCd<=0){this.trip=.4;this.tripCd=5;}}this.hp=u.hp;
  this.tired=clamp(this.tired+(this.v>2.6?.05*this.who.fatigue:-.07)*dt,0,1);
  this.face(dt);
  /* เลือกและเปลี่ยนท่า */
  const wanted=this.want(),next=wanted||this.rest(dt);
  if(next!==this.anim){
   const a=ANIM[this.anim],b=ANIM[next],hard=b.priority>=90;
   const mid=!hard&&this.anim!=='kneel'&&(a.posture==='crouch'&&b.posture==='stand'||a.posture==='stand'&&b.posture==='crouch')&&!b.gait;
   if(a.gait&&b.gait)this.play(next); /* เปลี่ยนจังหวะก้าวโดยคงรอบขาเดิม */
   else if(hard)this.play(next,true);
   else if(this.anim==='kneel'&&!this.done()){}
   else if(mid)this.play('kneel');
   else if(b.gait&&b.posture==='stand'&&a.posture==='stand'&&a.state!=='CARRY'&&b.state==='WALK'&&next!=='awalk'&&this.anim!=='start'&&!this.act)this.play('start');
   else if(this.anim==='start'&&b.gait&&!this.done()){}
   else if(a.gait&&!wanted&&!this.act&&a.posture==='stand'&&a.state!=='ASSIST')this.play('stop');
   else if(this.anim==='stop'&&!wanted&&!this.act&&!this.done()){}
   else this.play(next);
  }
  const a=ANIM[this.anim];this.t+=dt*(a.priority<=35?this.who.tempo:1);
  if(a.gait){
   const back=this.mx*Math.sin(this.dir)+this.my*Math.cos(this.dir)<-.35?-1:1,p=this.phase;
   this.phase=((p+back*moved/(strideOf(u.t,a.gait)*this.grow))%1+1)%1;this.frame=this.phase*a.frames|0;
   /* ฝีเท้า ได้ยินเฉพาะตอนซูมเข้าใกล้ */
   if(phase==='battle'&&camDist<180&&this.v>.5&&(p<.5)!==(this.phase<.5)){const at=hear(this.x-60,this.h,90-this.y);if(at.g>.75)sfx('step',at);}
   if(this.v>2.2&&(p<.5)!==(this.phase<.5))fx.dust(this.x-60,this.h+.3,90-this.y,this.v>2.9?1.6:1.2,.8,{k:.42,vx:-this.mx*.25,vz:this.my*.25});
  }else if(!(reduce&&a.loop))this.frame=a.loop?(this.t*a.fps|0)%a.frames:Math.min(a.frames-1,this.t*a.fps|0);
  /* มองรอบตัวเมื่อว่าง ความถี่ต่างกันรายคน */
  if(a.state==='IDLE'||a.state==='SIT'||a.state==='FATIGUE'){if((this.lookT-=dt)<=0&&!reduce){const r=this.rand();this.lookT=this.who.look*(.5+this.rand())*(u.mind&&u.mind.mood!=='CALM'&&phase==='battle'?.6:1);this.lookG=r<.4?0:(this.rand()<.5?-1:1)*(this.rand()<.3?1.05:.52);this.lookGP=this.rand()<.16?(this.rand()<.5?-.35:.4):0;}}
  else if(a.priority>20)this.lookG=this.lookGP=0;
 }
 /* ช่องภาพ: ทิศมีระยะกันสั่นที่รอยต่อ คนที่อยู่นอกจอไม่ต้องวาดใหม่ */
 pick(seen){
  const rel=Math.atan2(Math.sin(this.dir),-Math.cos(this.dir))-cine.yawTo(this.x-60,90-this.y),q=Math.PI/4;
  if(this.d<0||Math.abs(wrap(rel-this.d*q))>.49)this.d=((Math.round(rel/q)%8)+8)%8;
  const y=this.lookY/.52;if(Math.abs(y-(this.li-2))>.62)this.li=clamp(Math.round(y),-2,2)+2;
  const look=ANIM[this.anim].posture==='lie'||!SET.anim?NEUTRAL:this.li+5*(this.lookP<-.2?0:this.lookP>.24?2:1);
  /* หน้าจอวัดมุมกลับทางกับแผนที่ */
  const L=(look/5|0)*5+4-look%5;
  if(seen||this.cell<0||SHEET.used[this.cell]<SHEET.tick-1)this.cell=cellFor(this.u.t,this.anim,this.frame,this.d,L,this.cell);else SHEET.used[this.cell]=SHEET.tick;
  return this.cell;
 }
}
SoldierAnimationController.prototype.grow=1;

/* ---------- ของในฉาก: ลังเสบียง ลังยาว และตู้เสบียงที่เปิดประตูได้ (เฉพาะเมนูและช่วงเตรียม) ---------- */
const props=(()=>{
 const mk_=(f)=>{const g=new THREE.Group(),b=new Build(false);f(b);b.mesh(g);g.visible=false;scene.add(g);return g;};
 const boxes=Array.from({length:7},()=>({g:mk_(b=>b.pbox('crate',0,0,1.3,1.1,0,1.05,{nocon:true})),busy:false,on:false,x:0,y:0}));
 const long={g:mk_(b=>{b.pbox('crate',0,0,1.5,3,0,1.1,{nocon:true});b.bar([-.95,.8,-1.2],[-.95,.8,1.2],.09);b.bar([.95,.8,-1.2],[.95,.8,1.2],.09);}),busy:false,on:false,x:0,y:0,dir:0,lift:0};
 const hut={g:mk_(b=>{b.box('corr',0,0,5.4,.3,0,5.4,{c:'#8a9a58',nocon:true});b.box('corr',-2.55,2.4,.3,4.8,0,5.4,{c:'#8a9a58',nocon:true});b.box('corr',2.55,2.4,.3,4.8,0,5.4,{c:'#8a9a58',nocon:true});b.box('metal',0,2.3,5.8,5.3,5.4,.4,{c:'#5e6552',nocon:true});b.box('dark',0,2.2,4.8,4.2,0,.12,{nocon:true});b.box('corr',-1.9,4.7,1.3,.3,0,5.4,{c:'#8a9a58',nocon:true});b.box('corr',1.9,4.7,1.3,.3,0,5.4,{c:'#8a9a58',nocon:true});b.box('corr',0,4.7,2.6,.3,4.5,.9,{c:'#8a9a58',nocon:true});b.pbox('crate',-1.5,1.3,1.5,1.4,.1,1.4,{nocon:true});b.pbox('crate',1.4,1.2,1.5,1.4,.1,1.4,{nocon:true});b.pbox('crate',-1.4,1.3,1.4,1.3,1.5,1.3,{nocon:true});}),x:0,y:0,open:0,want:0};
 const door=new THREE.Group(),b=new Build(false);b.box('metal',1.25,0,2.5,.18,0,4.45,{c:'#a9b07c',nocon:true});b.box('metal',2.1,.16,.22,.2,2,.6,{c:'#e8c060',nocon:true});b.mesh(door);door.position.set(-1.25,0,4.72);hut.g.add(door);hut.door=door;
 return{boxes,long,hut};
})();
const setBox=(b,x,y,on=true)=>{b.x=x;b.y=y;b.on=on;};
const openAt=(x,y)=>x>FIELD.x0+2&&x<FIELD.x1-2&&y>FIELD.y0+2&&y<FIELD.y1-2&&!solid[cell(x,y)]&&!BLOCK.some(r=>inR(x,y,r,.9));
const clearPath=(a,b)=>!crosses(a,b,BLOCK,.7);

/* ---------- ผู้กำกับฉาก: ฉากคู่และกลุ่มเดินพร้อมกันด้วย generator ตัวเดียว จึงตรงจังหวะกันเสมอ ---------- */
const director=(()=>{
 const scenes=[];let next=1.5,gust=9,wind=null;
 const act=(n,a)=>{n.act=a;if(a&&!ANIM[a].gait)n.play(a,true);return a?ANIM[a].frames/(ANIM[a].fps||6)/n.who.tempo:0;};
 const go=(n,x,y,sp,a)=>{n.goal={x,y,sp:sp||2.2+n.who.tempo*.3};n.act=a||null;n.faceTo=null;return()=>Math.hypot(n.x-x,n.y-y)<.12&&n.v<.5;};
 const facing=(a,b)=>{a.faceTo=b;b.faceTo=a;};
 const aligned=(...L)=>()=>L.every(n=>!n.turning&&Math.abs(wrap((typeof n.faceTo==='number'?n.faceTo:Math.atan2(n.faceTo.x-n.x,n.faceTo.y-n.y))-n.dir))<.35);
 const beside=(a,b,r=3)=>{const base=Math.atan2(a.x-b.x,a.y-b.y);for(const k of[0,.6,-.6,1.2,-1.2]){const x=b.x+Math.sin(base+k)*r,y=b.y+Math.cos(base+k)*r;if(openAt(x,y)&&!busyAt(x,y,a,b))return[x,y];}return null;};
 const busyAt=(x,y,...no)=>[...nodes.values()].some(n=>!no.includes(n)&&Math.hypot(n.x-x,n.y-y)<1.9);
 const S={
  *solo(a,k,n=1){a.faceTo=k==='sun'?Math.atan2(sunDir.x,-sunDir.z):null;if(a.faceTo!==null)yield aligned(a);const d=act(a,k);yield d*n;},
  *sit(a){yield act(a,'sitdown');act(a,'sit');yield 5+a.rand()*8;yield act(a,'standup');},
  *talk(a,b){
   b.look={x:a.x,y:a.y,t:1};if(Math.hypot(a.x-b.x,a.y-b.y)>4){a.faceTo=b;yield aligned(a);act(a,'call');yield 1.1;b.faceTo=a;yield aligned(b);act(b,'nod');yield .5;act(b,null);const p=beside(a,b);if(!p)return;yield go(a,...p);}
   a.act=null;facing(a,b);yield aligned(a,b);act(a,'greet');yield .35;act(b,'greet');yield .8;
   for(let i=0,n=2+(a.rand()*3|0);i<n;i++){const s=i&1?b:a,l=i&1?a:b;act(s,'talk');act(l,'listen');yield 1.4+s.rand();act(l,l.rand()<.75?'nod':'shake');yield .6;act(l,'listen');yield .4+s.rand()*.8;}
   act(a,'ack');act(b,'ack');yield .8;},
  *order(a,b){a.faceTo=b;b.look={x:a.x,y:a.y,t:2};yield aligned(a);act(a,'signal');yield .9;b.faceTo=a;yield aligned(b);const w=wrap(a.dir+(a.rand()<.5?1.2:-1.2)),p={x:a.x+Math.sin(w)*30,y:a.y+Math.cos(w)*30,t:1.6};a.faceTo=w;yield aligned(a);act(a,'point');b.look=p;b.faceTo=null;a.look={...p};yield 1.5;act(b,'ack');yield .7;},
  *check(a,b){const p=beside(a,b,2.5);if(!p)return;yield go(a,...p);a.faceTo=b;yield aligned(a);b.look={x:a.x,y:a.y,t:3};act(a,'inspect');yield 1.5;act(a,'patmate');yield .9;b.faceTo=a;act(b,'nod');yield .6;act(b,'ack');yield .7;},
  *trip(a,b){
   const t=a.dir+(a.rand()-.5),x=a.x+Math.sin(t)*6,y=a.y+Math.cos(t)*6;if(!openAt(x,y)||!clearPath(a,{x,y}))return;go(a,x,y,3.4);yield 1.1;a.act='stumble';a.play('stumble',true);yield .34;a.goal={x:a.x+Math.sin(a.dir)*.7,y:a.y+Math.cos(a.dir)*.7,sp:2};act(a,'fallF');b.look={x:a.x,y:a.y,t:2};yield .9;
   const p=beside(b,a,2.3);if(p){yield go(b,...p,3.3);b.faceTo=a;yield aligned(b);act(b,'helpup');}act(a,'upF');yield .95;act(a,null);act(b,null);if(p){facing(a,b);yield aligned(a,b);act(a,'ack');act(b,'nod');yield .8;}},
  *carry(a,c,x,y,mate){
   c.busy=a;try{const w=Math.atan2(c.x-a.x,c.y-a.y);yield go(a,c.x-Math.sin(w)*1.25,c.y-Math.cos(w)*1.25);a.faceTo=c;yield aligned(a);act(a,'pickup');yield .33;c.on=false;a.box=c;yield .5;act(a,'carry');yield .3;
   const v=Math.atan2(x-a.x,y-a.y);yield go(a,x-Math.sin(v)*1.25,y-Math.cos(v)*1.25,1.9,'carrywalk');a.faceTo=v;act(a,'carry');yield aligned(a);act(a,'setdown');yield .5;setBox(c,a.x+Math.sin(a.dir)*1.25,a.y+Math.cos(a.dir)*1.25);a.box=null;yield .35;act(a,null);
   if(mate){a.look={x:mate.x,y:mate.y,t:1.2};mate.look={x:a.x,y:a.y,t:1.2};act(mate,'ack');yield .8;}}finally{c.busy=false;if(a.box){a.box=null;setBox(c,a.x+Math.sin(a.dir)*1.25,a.y+Math.cos(a.dir)*1.25);}}},
  *haul(a,b,c,x,y){
   c.busy=true;try{const w=Math.atan2(x-c.x,y-c.y);const side=(k,X,Y,W_)=>[X+Math.cos(W_)*k,Y-Math.sin(W_)*k];
   const p=go(a,...side(-1.75,c.x,c.y,c.dir)),q_=go(b,...side(1.75,c.x,c.y,c.dir));yield()=>p()&&q_();a.faceTo=b.faceTo=c.dir;yield aligned(a,b);act(a,'nod');act(b,'nod');yield .5;act(a,'lift');act(b,'lift');
   for(let i=0;i<8;i++){c.lift=i/8*1.5;yield .05;}a.act='haulR';b.act='haulL';a.play('haulR');b.play('haulL');yield .3;c.pair=[a,b];
   /* เดินตรงไปข้างหน้าตามแนวลังพร้อมกัน */
   const g=go(a,...side(-1.75,x,y,c.dir),1.7,'haulR'),h=go(b,...side(1.75,x,y,c.dir),1.7,'haulL');a.faceTo=b.faceTo=c.dir;yield()=>g()&&h();c.pair=null;act(a,'lower');act(b,'lower');for(let i=8;i>=0;i--){c.lift=i/8*1.5;yield .05;}yield .3;act(a,null);act(b,null);facing(a,b);yield aligned(a,b);act(a,'greet');act(b,'ack');yield .9;c.dir=wrap(c.dir+Math.PI);}
   finally{c.pair=null;c.lift=0;c.busy=false;}},
  *store(a,h,c,x,y){ /* เปิดตู้ หยิบลัง ปิดตู้ แล้วยกไปวาง หรือยกกลับเข้าตู้ */
   const f=[h.x,h.y-7.1],into=!c.on?0:1;h.busy=true;c.busy=a;try{
   if(into){const w=Math.atan2(c.x-a.x,c.y-a.y);yield go(a,c.x-Math.sin(w)*1.25,c.y-Math.cos(w)*1.25);a.faceTo=c;yield aligned(a);act(a,'pickup');yield .33;c.on=false;a.box=c;yield .5;yield go(a,...f,1.9,'carrywalk');a.faceTo=0;act(a,'carry');yield aligned(a);h.want=1;yield()=>h.open>.95;act(a,'setdown');yield .5;a.box=null;yield .4;act(a,'door');h.want=0;yield 1;}
   else{yield go(a,...f);a.faceTo=0;yield aligned(a);act(a,'door');h.want=1;yield()=>h.open>.95;act(a,'inspect');yield .8;act(a,'pickup');yield .33;a.box=c;yield .5;act(a,'carry');h.want=0;yield .6;const v=Math.atan2(x-a.x,y-a.y);yield go(a,x-Math.sin(v)*1.25,y-Math.cos(v)*1.25,1.9,'carrywalk');a.faceTo=v;act(a,'carry');yield aligned(a);act(a,'setdown');yield .5;setBox(c,a.x+Math.sin(a.dir)*1.25,a.y+Math.cos(a.dir)*1.25);a.box=null;yield .4;}}
   finally{h.busy=false;h.want=0;c.busy=false;a.box=null;}}
 };
 const free=n=>{n.scene=n.goal=n.act=n.faceTo=null;n.cd=2+n.rand()*7/n.who.social;if(ANIM[n.anim].state==='SIT')n.play('standup',true);};
 const run=(g,...L)=>{const s={g,L,w:0,until:null,limit:14};for(const n of L){n.scene=s;n.tired*=.5;}scenes.push(s);};
 const stop=s=>{s.g.return();s.L.forEach(free);scenes.splice(scenes.indexOf(s),1);};
 const near=(a,L,r)=>L.filter(b=>b!==a&&Math.hypot(b.x-a.x,b.y-a.y)<r&&clearPath(a,b)).sort((p,q_)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q_.x-a.x,q_.y-a.y))[0];
 function choose_(L,menu){
  const a=L[Math.random()*L.length|0],b=near(a,L,menu?16:13),r=Math.random(),P=props;
  const c=P.boxes.filter(q_=>q_.on&&!q_.busy&&Math.hypot(q_.x-a.x,q_.y-a.y)<18&&clearPath(a,q_)).sort((p,q_)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q_.x-a.x,q_.y-a.y))[0];
  if(menu&&!P.hut.busy&&r<.2){const box=P.boxes[6],w=near(P.hut,L,34);if(w&&!box.busy&&(!box.on||clearPath(w,box)))return run(S.store(w,P.hut,box,72,47.5),w);}
  if(P.long.on&&!P.long.busy&&r<.32&&b){const k=8,x=P.long.x+Math.sin(P.long.dir)*k,y=P.long.y+Math.cos(P.long.dir)*k,p=near(P.long,L,22),q_=p&&near(p,L,16);if(q_&&openAt(x,y)&&!busyAt(x,y,p,q_)){const s=(p.x-q_.x)*Math.cos(P.long.dir)-(p.y-q_.y)*Math.sin(P.long.dir)<0;return run(S.haul(s?p:q_,s?q_:p,P.long,x,y),p,q_);}}
  if(c&&r<.48){for(let i=0;i<6;i++){const t=Math.random()*6.28,k=4+Math.random()*4,x=c.x+Math.sin(t)*k,y=c.y+Math.cos(t)*k;if(openAt(x,y)&&!busyAt(x,y,a)&&clearPath(c,{x,y})&&!P.boxes.some(o=>o!==c&&o.on&&Math.hypot(o.x-x,o.y-y)<2.4)&&(menu||zoneOf(a,x,y)))return run(b?S.carry(a,c,x,y,b):S.carry(a,c,x,y,null),...(b?[a,b]:[a]));}}
  if(b&&r<.68)return run(S.talk(a,b),a,b);
  if(b&&r<.75)return run(S.order(a,b),a,b);
  if(b&&r<.81)return run(S.check(a,b),a,b);
  if(b&&menu&&r<.84)return run(S.trip(a,b),a,b);
  if(r<.9)return run(S.sit(a),a);
  const k=['device','wipe','sun','inspect','cough'][Math.random()*5|0];run(S.solo(a,k,k==='device'?2.5:k==='sun'||k==='inspect'?1.6:1),a);
 }
 const zoneOf=(a,x,y)=>inR(x,y,SPAWN[a.u.side],-1.5);
 let mode='',crates_='';
 /* จัดของให้ตรงกับฉาก */
 function stage(){
  const m=phase==='menu'?'menu':phase==='prep'?'prep'+me:'';if(m===mode)return;reset();mode=m;const P=props;P.boxes.forEach(b=>b.on=false);P.long.on=false;P.hut.on=false;P.hut.busy=true;
  if(m==='menu'){[[76,50],[78,50.4],[50.5,43]].forEach((p,i)=>setBox(P.boxes[i],...menuAt(...p)));const[x,y]=menuAt(66,50);Object.assign(P.long,{x,y,dir:.18,on:true,lift:0});}
  else if(m){const r=SPAWN[me],back=me==='att'?r[2]+1:r[3]-1;[r[0]+.8,r[0]+2.6,r[1]-.8].forEach((x,i)=>setBox(P.boxes[i],x,back));}
 }
 function reset(){while(scenes.length)stop(scenes[0]);wind=null;next=1.2;}
 function step(dt){
  stage();const P=props;
  for(const b of P.boxes){b.g.visible=b.on;if(b.on)b.g.position.set(b.x-60,groundH(b.x,b.y),90-b.y);}
  const l=P.long;l.g.visible=l.on;if(l.pair){const[a,b]=l.pair;l.x=(a.x+b.x)/2;l.y=(a.y+b.y)/2;}if(l.on){l.g.position.set(l.x-60,groundH(l.x,l.y)+l.lift,90-l.y);l.g.rotation.y=-l.dir+Math.PI;}
  const h=P.hut;h.g.visible=!!h.on;if(h.on){h.open+=clamp(h.want-h.open,-dt*2.2,dt*2.2);h.g.position.set(h.x-60,0,90-h.y);h.door.rotation.y=-h.open*1.9;}
  if(!ambient())return;
  for(const s of scenes.slice()){
   if(s.L.some(n=>n.gone)){stop(s);continue;}
   s.w-=dt;s.limit-=dt;let end=false;
   while(!end){if(s.until){if(s.until()){s.until=null;s.w=0;}else{end=s.limit<=0;break;}}if(s.w>0)break;const r=s.g.next();if(r.done){end=true;break;}s.limit=14;if(typeof r.value==='function')s.until=r.value;else s.w+=r.value;}
   if(end)stop(s);
  }
  if(reduce||!SET.anim)return;
  const L=[...nodes.values()].filter(n=>n.u.side===me);for(const n of L)n.cd-=dt;
  /* ลมกระโชก: ฝุ่นวิ่งผ่านจริง คนที่ลมไปถึงจึงตั้งรับ */
  if((gust-=dt)<=0&&!wind){gust=16+Math.random()*16;wind={x:view.x-60,t:0};if(phase==='menu')wind.x=20;}
  if(wind){wind.t+=dt;wind.x+=dt*26;const cy=phase==='menu'?MENU.y:view.y;for(let i=0;i<2;i++)fx.dust(wind.x-60+Math.random()*4,groundH(clamp(wind.x,FIELD.x0,FIELD.x1),cy)+.4+Math.random()*2,90-(cy+(Math.random()-.5)*46),3.2,1.3,{vx:15,vy:.5,k:.34,grow:1.8,drag:.1});
   for(const n of L)if(!n.scene&&!n.goal&&n.v<.3&&Math.abs(n.x-wind.x)<1.5&&n.rand()<.8)run(S.solo(n,n.rand()<.7?'wind':'cough',1.6),n);if(wind.t>5)wind=null;}
  if((next-=dt)<=0){next=.5+Math.random()*.9;const busy=L.filter(n=>n.scene).length,F=L.filter(n=>!n.scene&&n.cd<=0&&n.v<.2);if(F.length&&busy<Math.max(2,L.length*(phase==='menu'?.7:.45)))choose_(F,phase==='menu');}
 }
 return{step,reset,scenes,S,run,force:(k,...a)=>run(S[k](...a),...a.filter(n=>n instanceof SoldierAnimationController))};
})();

/* ================= บับเบิลสื่อสารเหนือหัว =================
   CommunicationManager ใน sim.js บอกว่าใครกำลังสื่อเรื่องอะไร ส่วนนี้แปลงเป็นไอคอน คำพูด และกรอบ */
/* ไอคอนพิกเซล 12×12 วาดใหม่สำหรับเกมนี้ ไม่ใช้ emoji ของเครื่องเพราะหน้าตาต่างกันทุกระบบ */
const EMO_C={k:'#17191c',w:'#fffaf0',r:'#e0342f',R:'#9c1f24',g:'#3fa648',G:'#236b34',b:'#3f8fd8',B:'#1f4f8f',c:'#9fdcf5',y:'#ffcf4a',o:'#d98a2b',O:'#7d4a1e',s:'#a4adb3',S:'#59626a',t:'#f2bd84',T:'#c48450'};
const EMO=(()=>{
 const face=(a,b,rows)=>{const base=['....kkkk....','..kkaaaakk..','.kaaaaaaaak.','.kaaaaaaaak.','kaaaaaaaaaak','kaaaaaaaaaak','kaaaaaaaaaak','kaaaaaaaaaak','.kaaaaaaaak.','.kbaaaaaabk.','..kkbbbbkk..','....kkkk....'];
  return base.map((l,y)=>[...l].map((c,x)=>{const q=rows[y]&&rows[y][x];return q&&q!=='.'?q:c==='a'?a:c==='b'?b:c;}).join(''));};
 return{
 help:['....kkkk....','...krrrrk...','...krrrrk...','...krrrrk...','...krrrRk...','....krRk....','....krRk....','.....kk.....','....kkkk....','...krrrRk...','...krrRRk...','....kkkk....'],
 ask:['...kkkkkk...','..kbbbbbbk..','.kbbbkkbbbk.','.kbbk..kbbk.','..kk..kbbBk.','.....kbbBk..','....kbbBk...','....kbBk....','.....kk.....','....kbbk....','....kbBk....','.....kk.....'],
 radio:['..kk........','..kk........','..kk........','..kkkkkkkk..','..kSSSSSSk..','..kScccbSk..','..kSbbbbSk..','..kSSSSSSk..','..kSskskSk..','..kSksksSk..','..kSSSSSSk..','..kkkkkkkk..'],
 check:['............','..........kk','.........kgk','........kggk','.kk....kggGk','kggk..kggGk.','kgggkkggGk..','.kggggggk...','..kggGGk....','...kGGk.....','....kk......','............'],
 horn:['.........kk.','.......kkwk.','..kkkkkwwwk.','.krrkwwwwsk.','.krrkwwwwsk.','.krrkwwwwsk.','.krrkwwwssk.','..kkkkksssk.','...kSk.kksk.','...kSk...kk.','...kkk......','............'],
 hands:['............','............','kk........kk','kGkkk..kkkBk','kGttTkkttTBk','kGtttttttTBk','kGttttTtttBk','kGkttTtTtkBk','kk.kTtTtk.kk','....kTTk....','.....kk.....','............'],
 med:['............','...kkkkkk...','...krrrrk...','.kkkrrrRkkk.','.krrrrrrrRk.','.krrrrrrrRk.','.krrrrrrRRk.','.kkkrrrRkkk.','...krrRRk...','...kkkkkk...','............','............'],
 heart:['............','..kkk..kkk..','.krrrkkrrrk.','krwwrrrrrrRk','krwrrrrrrrRk','krrrrrrrrRRk','.krrrrrrRRk.','..krrrrRRk..','...krrRRk...','....kRRk....','.....kk.....','............'],
 shield:['.....kk.....','..kkkSSkkk..','.kssssSSSSk.','.kswsssSSSk.','.kswsssSSSk.','.ksbbbbBBBk.','.kssssSSSSk.','.kssssSSSSk.','..ksssSSSk..','...kssSSk...','....ksSk....','.....kk.....'],
 target:['....kkkk....','..kkrrrrkk..','.krrrrrrrrk.','.krrwwwwrrk.','krrwwwwwwrrk','krrwwrrwwrrk','krrwwrrwwrrk','krrwwwwwwrRk','.krrwwwwrRk.','.krrrrrrRRk.','..kkrRRRkk..','....kkkk....'],
 ammo:['..k...k...k.','.kok.kok.kok','.kok.kok.kok','kooOkooOkook','kyoOkyoOkyok','kyoOkyoOkyok','kyoOkyoOkyok','kyoOkyoOkyok','kyoOkyoOkyok','kkkkkkkkkkkk','kSSSSSSSSSSk','kkkkkkkkkkkk'],
 flag:['.kk.........','.kOkkkkkkkk.','.kOkrrrrrrRk','.kOkrrrrrRk.','.kOkrrrrRk..','.kOkrrrrrRk.','.kOkrrRRRRRk','.kOkkkkkkkk.','.kOk........','.kOk........','.kOk........','.kkk........'],
 wait:['.kkkkkkkkkk.','.kOooooooOk.','..kkkkkkkk..','..kwyyyywk..','...kyyyyk...','....kyyk....','....kwyk....','...kwyywk...','..kwyyyywk..','..kkkkkkkk..','.kOooooooOk.','.kkkkkkkkkk.'],
 up:['.....kk.....','....kbbk....','...kbbbBk...','..kbbbbBBk..','.kbbbbbBBBk.','.kkkbbbBkkk.','...kbbbBk...','...kbbbBk...','...kbbbBk...','...kbbbBk...','...kkkkkk...','............'],
 down:['............','...kkkkkk...','...kbbbBk...','...kbbbBk...','...kbbbBk...','...kbbbBk...','.kkkbbbBkkk.','.kbbbbbBBBk.','..kbbbbBBk..','...kbbbBk...','....kbBk....','.....kk.....'],
 danger:['.....kk.....','....kyyk....','....kyyk....','...kyyyyk...','...kykkyk...','..kyykkyyk..','..kyykkyyk..','.kyyykkyyyk.','.kyyyyyyyok.','kyyyykkyyyok','kyooookkoook','kkkkkkkkkkkk'],
 scope:['............','..kk....kk..','.kSSk..kSSk.','.kSSkkkkSSk.','.kSSSkkSSSk.','kSSSSkkSSSSk','kSkkSkkSkkSk','kkcbkkkkcbkk','kkbBkkkkbBkk','.kkkk..kkkk.','............','............'],
 eye:['............','............','...kkkkkk...','.kkwwwwwwkk.','kwwwbbbbwwwk','kwwbbkkcbwwk','kwwbbkkbbwwk','kwwwbbbbwwwk','.kkwwwwwwkk.','...kkkkkk...','............','............'],
 boom:['.....k...k..','.k..krk.krk.','.kkkkrrkrrk.','..krrrryrk..','...kryyyyrkk','kkkryywwyrrk','.krryywwyrk.','..krryyyyrkk','.krrkryrrrrk','.krk.krk.kk.','.kk...k.....','............'],
 skull:['...kkkkkk...','..kwwwwwwk..','.kwwwwwwwsk.','.kwwwwwwwsk.','.kwkkwwkksk.','.kwkkwwkksk.','.kwwwkkwwsk.','..kkwwwwkk..','...kwkwsk...','...kwkwsk...','...kkkkkk...','............'],
 happy:face('y','o',{4:'...kk..kk...',5:'...kk..kk...',7:'..kkkkkkkk..',8:'...kwwwwk...',9:'....kkkk....'}),
 sad:face('b','B',{4:'...kk..kk...',5:'...kk..kk...',7:'....kkkk....',8:'...k....k...'}),
 worry:face('y','o',{2:'.........cc.',3:'...k..k.ccb.',4:'..k....kccb.',5:'...kk..kkb..',7:'....kkkk....',8:'...k....k...'}),
 angry:face('r','R',{3:'..kk....kk..',4:'...kk..kk...',5:'...ww..ww...',7:'....kkkk....',8:'...k....k...'})
 };})();
/* แม่แบบข้อความ i=ไอคอน s=ข้อความสั้น l=ประโยคเต็มในกรอบสนทนา alt=คำพูดตามนิสัย */
const GOAL_=m=>({escort:'ไปคุ้มกันรถ',destroy:`ไปทำลายจุด ${m.data.place}`}[m.data.type]||`บุกจุด ${m.data.place}!`);
const SPEECH={
 ASK_AID:{i:'help',s:'ขอหมอด้วย!',l:'เจ็บหนัก ขอหมอด้วย!',alt:{steady:'โดนยิง ขอหมอหน่อย',bold:'แผลแค่นี้… ขอหมอที!',rookie:'เจ็บ! ใครก็ได้ช่วยที!'}},
 ASK_SUPPORT:{i:'radio',s:'ขอกำลังเสริม!',l:'ต้านไม่ไหวแล้ว ขอกำลังเสริมด้วย!'},
 CONTACT:{i:'scope',s:'เจอศัตรู!',l:'เจอศัตรูทางนั้น!',alt:{careful:'ระวัง ศัตรูทางนั้น',rookie:'นั่นศัตรู ทางนั้น!'}},
 NEW_ORDER:{i:'check',s:'รับทราบคำสั่ง',alt:{bold:'จัดไป!',rookie:'ระ…รับทราบ!'}},SUPPORT_HERE:{i:'horn',s:'กำลังเสริมมาแล้ว!'},
 OBJECTIVE_TAKEN:{i:'happy',s:'สำเร็จ ไปต่อ!'},OBJECTIVE_LOST:{i:'angry',s:'เสียจุดไปแล้ว!'},
 MATE_DOWN:{i:'danger',s:'เพื่อนล้ม!',l:'มีคนล้มตรงนี้!'},NO_MEDIC:{i:'skull',s:'ไม่เหลือหมอแล้ว!'},CANT_REACH:{i:'danger',s:'เข้าไปช่วยไม่ได้!',l:'ยิงหนักเกินไป เข้าไปช่วยไม่ได้!'},TOO_LATE:{i:'sad',s:'ไปไม่ทัน…'},
 AID_COMING:{i:'med',s:'กำลังไป!',l:'อดทนไว้ กำลังไปหา!'},ACK:{i:'check',s:'รับทราบ!',alt:{restless:'เห็นแล้ว!',careful:'รับทราบ จะระวัง'}},
 MATE_BACK:{i:'happy',s:'ลุกไหวแล้วนะ'},THANKS:{i:'heart',s:'ขอบใจมาก!',alt:{bold:'ติดหนี้นายแล้ว!',rookie:'ขอบใจนะหมอ!'}},WELCOME:{i:'hands',s:'ไม่เป็นไร สู้ต่อ'},
 DOWN:{i:'help',s:'ช่วยด้วย!'},AID_HERE:{i:'wait',s:'หมอมาแล้ว…'},GO_MATE:{i:'med',s:'ไปช่วยคนเจ็บ!'},DRAG:{i:'med',s:'ลากเข้าที่กำบัง'},REVIVING:{i:'heart',s:'อดทนไว้!'},
 RETREAT:{i:'down',s:'ถอยก่อน!'},RETREAT_MEDIC:{i:'down',s:'เจ็บหนัก ไปหาหมอ'},PINNED:{i:'shield',s:'โงหัวไม่ขึ้น!'},CRAWL:{i:'shield',s:'คลานหาที่กำบัง'},
 TREAT_GO:{i:'med',s:'ไปรักษาเพื่อน'},TREAT:{i:'med',s:'กำลังทำแผล'},TREAT_HELP:{i:'hands',s:'ช่วยหมออีกแรง'},RELOAD:{i:'ammo',s:'เปลี่ยนกระสุน!'},DEMOLISH:{i:'boom',s:'ทำลายเป้าหมาย!'},
 TO_COVER:{i:'shield',s:'หาที่กำบัง'},SPOT:{i:'eye',s:'เห็นศัตรู!'},COVERING:{i:'hands',s:'ยิงคุ้มกันให้!'},SNIPE_MEDIC:{i:'target',s:'เล็งแพทย์ก่อน'},
 AIM:{i:'target',s:'เล็งให้นิ่ง…'},BOUND:{i:'up',s:'รุกคืบ!'},FROM_COVER:{i:'shield',s:'ยิงจากที่กำบัง'},SNIPE:{i:'target',s:'ยิงจากระยะไกล'},FIRE:{i:'boom',s:'ยิง!'},
 AID_WAIT:{i:'wait',s:'หมอกำลังมา'},HURT:{i:'worry',s:'เจ็บ…'},SHAKEN:{i:'worry',s:'ขอตั้งสติก่อน…'},WAIT_SUPPORT:{i:'wait',s:'รอกำลังเสริม'},
 LAST_SEEN:{i:'ask',s:'หายไปไหนแล้ว',l:'เมื่อกี้ยังอยู่ตรงนั้น…'},TOLD:{i:'radio',s:'เพื่อนบอกว่าทางนั้น'},RETAKE:{i:'flag',s:'ไปยึดจุด A คืน'},
 ADVANCE:{i:'up',s:GOAL_},GO_GUARD:{i:'flag',s:m=>`ไปป้องกันจุด ${m.data.place}`},ESCORT:{i:'flag',s:'คุ้มกันรถอยู่'},ON_POINT:{i:'flag',s:'คุมจุดไว้'},GUARD:{i:'eye',s:m=>`เฝ้าจุด ${m.data.place}`},WAITING:{i:'wait',s:'รอจังหวะ'}};
const speechText=(m,full)=>{const q=SPEECH[m.key],v=m.from.persona&&q.alt&&q.alt[m.from.persona.profile]||(full&&q.l)||q.s;return typeof v==='function'?v(m):v;};
/* 0 = ไอคอน, 1 = ไอคอนกับข้อความสั้น, 2 = กรอบสนทนา */
const MODES={icon:0,text:1,talk:2};
const bubbles=(()=>{
 const ui=new THREE.Scene(),cam=new THREE.OrthographicCamera(0,1,1,0,-1,1),v=new THREE.Vector3(),skins=new Map(),SKINS=160,POOL=28,GAP=3;
 const list=Array.from({length:POOL},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture(),depthTest:false,depthWrite:false,fog:false,transparent:true}));s.center.set(0,0);s.visible=false;const q=new THREE.Sprite(new THREE.SpriteMaterial({color:'#17191c',depthTest:false,depthWrite:false,fog:false,transparent:true}));q.center.set(0,0);q.visible=false;ui.add(s,q);return{s,q,n:null,m:null,mode:0,skin:null,lift:0,want:0,a:0};});
 let tick_=0,ratio=1,H=1,vw=1,vh=1,hudT=0,walls=[],used=0;
 const paintIcon=(g,name,x,y,p)=>EMO[name].forEach((l,j)=>{for(let i=0;i<12;i++){const c=EMO_C[l[i]];if(c){g.fillStyle=c;g.fillRect(x+i*p,y+j*p,p,p);}}});
 const wrap_=(g,text,max)=>{if(g.measureText(text).width<=max)return[text];const cut=text.lastIndexOf(' ',text.length*.75);return cut>0?[text.slice(0,cut),text.slice(cut+1)]:[text];};
 /* วาดเท่าพิกเซลจริงของจอ แล้ววางตรงพิกเซล ภาพพิกเซลและตัวหนังสือจึงคมทั้งคู่แม้ใช้ nearest */
 function skin(m,mode,foe_,size){
  const text=mode?speechText(m,mode===2):'',urgent=m.priority>=4,key=[SPEECH[m.key].i,text,mode,foe_,urgent,size,ratio].join('|');let k=skins.get(key);
  if(k){skins.delete(key);skins.set(key,k);return k;}
  const p=Math.max(1,Math.round(2*size*ratio)),c=document.createElement('canvas'),g=c.getContext('2d'),fs=Math.round((mode===2?16:14)*size*ratio),font=`700 ${fs}px "Chakra Petch",sans-serif`;
  g.font=font;const L=text?wrap_(g,text,(small?150:190)*size*ratio):[],tw=L.length?Math.ceil(Math.max(...L.map(l=>g.measureText(l).width))/p):0,lh=Math.ceil(fs*1.3/p),pad=mode===2?4:3;
  const w=text?pad*2+12+3+tw+1:18,h=Math.max(mode===2?20:18,L.length*lh+4),tail=mode===2?5:4;c.width=(w+1)*p;c.height=(h+tail+1)*p;
  const R=(col,x,y,a,b)=>{g.fillStyle=col;g.fillRect(x*p,y*p,a*p,b*p);},box=(col,x,y,a,b)=>{R(col,x+2,y,a-4,b);R(col,x+1,y+1,a-2,b-2);R(col,x,y+2,a,b-4);};
  /* ทราย = คำพูด, ครีม = สถานะ, ขอบแดง = เรื่องด่วน, ชมพู = ศัตรู */
  const fill=foe_?'#ffd9e6':mode===2?'#f7e2bb':'#fbf4e2',shade=foe_?'#e3a5bb':mode===2?'#d9b67c':'#ddcba6',edge=urgent?'#b3261e':'#17191c',tx=w/2-2|0;
  g.globalAlpha=.35;box('#17191c',1,1,w,h);g.globalAlpha=1;box(edge,0,0,w,h);
  for(let i=0;i<tail;i++)R(edge,tx+(i>>1),h+i-1,Math.max(1,tail+1-i),1);
  box(shade,1,1,w-2,h-2);R(fill,2,2,w-4,h-5);R(fill,3,1,w-6,1);R(fill,1,3,1,h-7);R('#fffdf6',3,1,w-6,1);for(let i=0;i<tail-1;i++)R(shade,tx+1+(i>>1),h+i-1,Math.max(1,tail-1-i),1);
  paintIcon(g,SPEECH[m.key].i,(text?pad:3)*p,(h-12>>1)*p,p);
  if(text){g.font=font;g.fillStyle='#1b1d22';g.textBaseline='alphabetic';const y0=(h*p-L.length*lh*p)/2;L.forEach((l,i)=>g.fillText(l,(pad+15)*p,Math.round(y0+i*lh*p+lh*p*.74)));}
  const t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;k={t,w:c.width,h:c.height,ax:Math.round((tx+1.5)*p)};skins.set(key,k);
  if(skins.size>SKINS)for(const[q,o]of skins){if(list.some(b=>b.skin===o))continue;o.t.dispose();skins.delete(q);if(skins.size<=SKINS)break;}
  return k;
 }
 const clear=()=>{for(const b of list){b.skin=null;b.s.visible=b.q.visible=false;}for(const o of skins.values())o.t.dispose();skins.clear();};
 const drop=b=>{if(b.n)b.n.bub=null;b.n=b.m=b.skin=null;b.s.visible=b.q.visible=false;b.lift=b.want=b.a=0;};
 /* ตำแหน่งปลายหางบนจอ หน่วยเป็นพิกเซลของภาพ นับจากมุมล่างซ้าย */
 const foot=n=>{v.set(n.x-60,n.h+(n.u.dead?2.6:7.5*n.grow),90-n.y).project(camera);return[(v.x+1)/2*vw,(v.y+1)/2*vh,v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1];};
 const rect=(k,q,lift)=>[q[0]-k.ax,q[1]+lift,q[0]-k.ax+k.w,q[1]+lift+k.h],hit=(a,b)=>{const g=GAP*ratio;return a[0]<b[2]+g&&a[2]>b[0]-g&&a[1]<b[3]+g&&a[3]>b[1]-g;};
 const message=u=>u.mind&&u.mind.team.comm.current(u);
 /* เลือกแบบอัตโนมัติจากความสำคัญ อายุ คู่สนทนา และระยะกล้อง */
 function modeOf(m,sel_,size,t){
  if(sel_)return SET.bubble==='icon'?0:SET.bubble==='text'?1:2;
  if(SET.bubble!=='auto')return MODES[SET.bubble];
  const age=t-m.t;if(m.hold&&age>4)return 0;
  let k=m.priority>=4||m.to&&m.kind!=='status'?2:m.priority>=2?1:0;if(size<1&&k&&m.priority<4)k--;return k;
 }
 function layout(t){
  /* แผง HUD และป้ายจุดเป็นพื้นที่ห้ามทับ */
  if((hudT-=.12)<=0){hudT=.5;walls=['versus','side','orders','reserve','unit','cmd','pausebtn','info','toast','cine','cammode'].map($).filter(e=>e&&!e.hidden).map(e=>e.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left*ratio,vh-r.bottom*ratio,r.right*ratio,vh-r.top*ratio]);}
  const taken=walls.slice();
  for(const l of[carLabel,...marks.map(m=>m.l)])if(l.visible){v.copy(l.position).project(camera);const x=(v.x+1)/2*vw,y=(v.y+1)/2*vh;taken.push([x-34*ratio,y-13*ratio,x+34*ratio,y+13*ratio]);}
  const C=[],all=SET.think==='all',size=H<27?.85:H>95?1.35:1,cap=all?POOL:small?6:10,same=new Map();
  for(const n of nodes.values()){
   const sel_=n.u===picked;if(n.u.side!==me&&!sel_)continue;const m=message(n.u);if(!m)continue;
   const live=t<m.until&&m.fresh;if(!sel_&&!all&&!(live&&m.priority>0))continue;
   const q=foot(n);if(!q[2])continue;
   C.push({n,m,q,sel_,r:sel_?99:(live?n.u.mind.team.comm.rank(m):0)+(n.bub&&n.bub.m===m?.4:0)});}
  C.sort((a,b)=>b.r-a.r||a.n.u.uid-b.n.u.uid);const keepers=new Set();used=0;
  for(const c of C){
   if(used>=cap&&!c.sel_)break;
   /* หลายคนทำเรื่องเดียวกันพร้อมกัน ให้เห็นแค่ตัวแทน ยกเว้นคำขอที่ยังค้าง */
   const id=c.m.key+(c.m.data.place||''),k_=same.get(id)||0;if(!c.sel_&&!all&&!c.m.hold&&k_>=2)continue;
   let mode=modeOf(c.m,c.sel_,size,t),got=null;const old=c.n.bub;if(old&&old.m===c.m&&!c.sel_&&SET.bubble==='auto')mode=Math.min(mode,old.mode);
   for(;mode>=0&&!got;mode--){const k=skin(c.m,mode,c.n.u.side!==me,size);
    for(const f of[0,.6,1.15]){const lift=Math.round(f*k.h),b=rect(k,c.q,lift);if(!c.sel_&&(b[0]<2||b[2]>vw-2||b[3]>vh-2))continue;if(!taken.some(o=>hit(o,b))||c.sel_&&f===1.15&&mode===0){got={k,lift,mode,b};break;}}
    if(SET.bubble!=='auto'&&!c.sel_)break;}
   if(!got)continue;taken.push(got.b);same.set(id,k_+1);used++;
   let b=old||list.find(o=>!o.n);if(!b)break;keepers.add(b);
   if(b.m!==c.m){if(!b.n){b.n=c.n;c.n.bub=b;b.lift=got.lift-(reduce?0:5*ratio);}b.a=Math.max(b.a,.3);b.m=c.m;const to=c.m.to&&nodes.get(c.m.to);/* คู่สนทนามองหน้ากัน */if(to&&!c.n.u.tgt)c.n.look={x:to.x,y:to.y,t:1.6};}
   b.mode=got.mode;b.want=got.lift;if(b.skin!==got.k){b.skin=got.k;b.s.material.map=got.k.t;}
  }
  for(const b of list)if(b.n&&!keepers.has(b))drop(b);
 }
 return{list,skins,clear,draw(){if(used)renderer.render(ui,cam);},step(dt){
  const on=phase==='battle'&&G&&G.mind&&SET.think!=='off'&&!cine.clean;if(!on){if(used){for(const b of list)drop(b);used=0;}return;}
  const el_=renderer.domElement;if(el_.width!==vw||el_.height!==vh){vw=el_.width;vh=el_.height;const r=vh/innerHeight;if(r!==ratio){ratio=r;clear();}cam.right=vw;cam.top=vh;cam.updateProjectionMatrix();hudT=tick_=0;}
  H=6.4*innerHeight/2*camera.projectionMatrix.elements[5]/camDist; /* ความสูงทหารบนจอ */
  for(const b of list)if(b.n&&(b.n.gone||b.m!==message(b.n.u)))tick_=0;
  if((tick_-=dt)<=0){tick_=.12;layout(G.mind.t);}
  const t=G.mind.t;for(const b of list){if(!b.n||!b.skin){b.s.visible=b.q.visible=false;continue;}
   const q=foot(b.n);b.lift+=(b.want-b.lift)*Math.min(1,dt*14);b.a=Math.min(1,b.a+dt*7);b.s.visible=true;b.s.position.set(Math.round(q[0])-b.skin.ax,Math.round(q[1]+b.lift),0);b.s.scale.set(b.skin.w,b.skin.h,1);b.s.renderOrder=b.n.u===picked?99:b.m.priority;
   const end=b.n.u===picked||SET.think==='all'||b.m.hold?1:clamp((b.m.until-t)*4,0,1);b.s.material.opacity=Math.min(b.a,end);
   /* บับเบิลที่ถูกดันขึ้นมีเส้นโยงลงไปหาคนพูด */
   b.q.visible=b.lift>8*ratio;if(b.q.visible){const w=Math.max(1,Math.round(2*ratio));b.q.position.set(Math.round(q[0]-w/2),Math.round(q[1]),0);b.q.scale.set(w,Math.round(b.lift),1);b.q.material.opacity=.75*b.s.material.opacity;}}
 }};
})();
const seenV=new THREE.Vector3();
function render(dt){
 if(!reduce)U.uTime.value+=dt;
 const S=G||preview,units=S?S.units:[],seen=new Set(units);
 for(const[u,n]of nodes)if(!seen.has(u)){n.gone=true;nodes.delete(u);}
 moveCamera(dt);SHEET.tick++;SHEET.left=SET.anim?2.5:1.5;
 const adt=phase==='battle'&&nav.length?0:dt; /* พักเกมแล้วท่าต้องหยุดด้วย */
 director.step(adt);
 /* คนที่เสีย HP ในเฟรมนี้ ใช้แยกนัดที่โดนกับพลาด */
 const struck=new Set();for(const u of units){const n=nodes.get(u);if(n&&u.hp<n.lastHp)struck.add(u);}
 const grow=mix(clamp(camDist/REACH/170,1,1.35),1,cine.k),A=uni.a,B=bars.a;let k=0,b=0,idx_=0;SoldierAnimationController.prototype.grow=grow;
 for(const u of units){
  const ui=idx_++;if(u.dead>DOWN&&!u.claim){const n=nodes.get(u);if(n)n.gone=true;nodes.delete(u);continue;}if(k>=MAXU)break;
  let n=nodes.get(u);if(!n){n=new SoldierAnimationController(u,ui);if(phase==='prep')n.dir=n.homeDir=wrap(Math.PI-(u.side===me?1:7)*Math.PI/4-camYaw);if(phase==='battle'&&G.clock>1)fx.arrive(n.x-60,n.h,90-n.y);nodes.set(u,n);}
  n.step(adt);
  const X=n.x-60,Z=90-n.y,dx=Math.sin(u.dir),dz=-Math.cos(u.dir);
  if(u.flash){const goal=u.flash===POINTS[0]||u.flash===POINTS[1],t=u.flash,low=u.pin||(u.tgt&&covered(u.tgt,u)),y=n.h+(low?1.7:2.7);n.fire=.1;for(const m of nodes.values())if(!m.u.tgt&&!m.u.dead&&!(m.look&&m.look.t>0)&&Math.abs(m.x-n.x)+Math.abs(m.y-n.y)<34)m.look={x:n.x,y:n.y,t:.9};
   if(tracers.length<MAXT)tracers.push({a:[X+dx*2.2,y,Z+dz*2.2],b:[t.x-60+(Math.random()-.5),groundH(t.x,t.y)+(goal?3:2.2+Math.random()*.6),90-t.y+(Math.random()-.5)],t:.09});
   fx.shot(u,X,y,Z,dx,dz);
   /* ยิงพลาด: กระสุนลงพื้นหรือชนที่กำบังใกล้เป้า ระเบิดที่พลาดจึงตกห่างตัว */
   const got=!goal&&struck.has(t),a_=Math.random()*6.283,off=goal||got?0:u.t.role==='gre'?3.4:1.6,tx=t.x+Math.cos(a_)*off,ty=t.y+Math.sin(a_)*off,gh=groundH(tx,ty)+(goal?1:0);
   if(u.t.role==='gre'){fx.blast(tx-60,gh,90-ty,1);sfx('explosion',hear(tx-60,gh+1,90-ty));}
   else if(goal)fx.impact(tx-60+(Math.random()-.5)*2.4,gh+1+Math.random()*3,90-ty+(Math.random()-.5)*2.4,true);
   else if(!got&&Math.random()<.75){const c=covered(u,t);fx.impact(tx-60,c?gh+1.4+Math.random():gh,90-ty,c);}
   u.flash=null;gunShot(u,n,hear(X,n.h+2,Z));impact(u,t,goal);}
  /* เสียงร้องไม่มีคำพูด: ร้องเจ็บเป็นบางครั้งเมื่อโดนยิง คนเดิมเว้นอย่างน้อย 2.5 วิ และร้องทุกครั้งที่ล้ม */
  if(phase==='battle'){
   if(struck.has(u)&&!((n.hitT=(n.hitT||0)-adt)>0)){n.hitT=.1;fx.struck(X+(Math.random()-.5),n.h+2+Math.random()*1.6,Z);}
   if(!u.dead&&n.fell)fx.revive(X,n.h,Z);else if(!u.dead&&u.hp>n.lastHp&&Math.random()<adt*5)fx.heal(X,n.h,Z);
   if(u.body&&u.work>0&&Math.random()<adt*16){const m=nodes.get(u.body);if(m)fx.care(m.x-60,m.h,90-m.y);}
   if(u.dead&&!n.fell){fx.fall(X,n.h,Z);const at=hear(X,n.h+1,Z);sfx('die',at);sfx('fall',at);}
   else if(!u.dead&&u.hp<n.lastHp&&!(performance.now()<n.cryAt)&&Math.random()<.3&&sfx('hurt',hear(X,n.h+2,Z)))n.cryAt=performance.now()+2500;
  }
  n.fell=!!u.dead;n.lastHp=u.hp;
  seenV.set(X,n.h+2,Z).project(camera);const near=seenV.z<1&&Math.abs(seenV.x)<1.15&&Math.abs(seenV.y)<1.25;if(phase==='battle')gunLoad(u,n,adt,near,near?hear(X,n.h+2,Z):null);const c=n.pick(near),live=!u.dead;
  A.iPos.setXYZ(k,X,n.h,Z);A.iF.setXYZW(k,c%SHEET.cols,c/SHEET.cols|0,grow,live||u.claim?1:clamp((DOWN-u.dead)/2,0,1));const sel_=u===picked,tm=(u.side===me?0:1)+(sel_?2:0);A.iT.setXYZW(k,tm,n.hurt,live?1:.6,live?((SET.rings||sel_)&&!cine.clean?2:1):0);k++;
  if(live&&(phase==='prep'||phase==='battle')&&(sel_||SET.hpbar==='all'||(SET.hpbar==='hurt'&&u.hp<u.max))){B.iPos.setXYZ(b,X,n.h+6.7*grow,Z);B.iT.setXYZW(b,u.side===me?0:1,Math.max(0,u.hp/u.max),grow,0);b++;}
 }
 uni.g.instanceCount=k;bars.g.instanceCount=b;for(const o of[A.iPos,A.iF,A.iT,B.iPos,B.iT])o.needsUpdate=true;
 for(let i=tracers.length-1;i>=0;i--)if((tracers[i].t-=dt)<=0)tracers.splice(i,1);
 tracers.forEach((t,i)=>{tr.a.iA.setXYZ(i,...t.a);tr.a.iB.setXYZ(i,...t.b);tr.a.iK.setX(i,1.5-t.t/.09*1.2);});tr.g.instanceCount=tracers.length;for(const q_ in tr.a)tr.a[q_].needsUpdate=true;
 evo.step(adt);fx.step(adt);see.step(dt,G||preview);SCENERY.lod(land,camera.position,SET.quality);
 const cr=G?G.car:carAt(0),kind=phase==='menu'?type:battleType,idx=G?G.idx:0,inField=phase!=='menu',showZones=phase==='prep',unitPx=innerHeight/2*camera.projectionMatrix.elements[5]/camDist,lh=26/unitPx,ls=Math.max(clamp(view.dist/190,.42,1.3),lh/3.6),now=performance.now()/1000;
 marks.forEach((m,i)=>{m.rings.forEach((r,j)=>{r.visible=inField&&!cine.clean&&(kind==='base')===(j===1);r.material.opacity=i===idx?.95:.3;});m.flag.visible=kind!=='escort'&&kind!=='destroy';m.l.visible=inField&&phase!=='end'&&!(kind==='escort'&&dist(cr,POINTS[i])<12);{const l=cine.label(m.l.position,ls);m.l.scale.set(19.2*l,3.6*l,1);}drawLabel(m.l,`${POINTS[i].n} ${POINTS[i].place}`,i===idx?'#ffc64d':'#a9a79f');});
 sideLabel.forEach(l=>{l.visible=phase==='prep'||phase==='battle'&&!cine.on&&view.dist>150;const k=ls*.72;l.scale.set(19.2*k,3.6*k,1);});
 targets.forEach((t,i)=>{t.visible=inField&&kind==='destroy'&&i>=idx;t.userData.dish.rotation.y=U.uTime.value*.8+i;});
 car.visible=kind==='escort';if(car.userData.s!==undefined&&cr.s!==car.userData.s&&Math.random()<dt*16)for(const s of[-1.8,1.8])fx.dust(cr.x-60-Math.sin(cr.dir)*3.4+Math.cos(cr.dir)*s,groundH(cr.x,cr.y)+.4,90-cr.y+Math.cos(cr.dir)*3.4+Math.sin(cr.dir)*s,2.2,1.5,{k:.55,vy:1.1});const cy_=groundH(cr.x,cr.y);if(car.userData.s!==cr.s||car.userData.l!==land){car.userData.s=cr.s;car.userData.l=land;drape(carRing,cr.x,cr.y,.24);
  /* รถเอียงตามพื้นหน้ารถกับท้ายรถ */
  const sx=Math.sin(cr.dir)*2.6,sy=Math.cos(cr.dir)*2.6,a=groundH(cr.x+sx,cr.y+sy),b=groundH(cr.x-sx,cr.y-sy);car.position.copy(W(cr.x,cr.y,(a+b)/2));car.rotation.order='YXZ';car.rotation.set(Math.atan2(a-b,5.2),-cr.dir,0);}
 carRing.visible=kind==='escort'&&inField&&phase!=='end'&&!cine.clean;carLabel.visible=carRing.visible&&!showZones;ghosts.visible=cine.k<.5;overlay.visible=!cine.clean;carLabel.position.copy(W(cr.x,cr.y,cy_+10));{const l=cine.label(carLabel.position,ls);carLabel.scale.set(19.2*l,3.6*l,1);}drawLabel(carLabel,'รถ','#ffc64d');
 for(const s of['att','def']){const m=zoneMesh[s];m.visible=showZones;m.material.color.copy(s!==me?ZC.foe:toReserve?ZC.res:ZC.ally);m.material.opacity=s===me?.85:.5;}
 zoneLabel.forEach((l,i)=>{l.visible=showZones;const zh=Math.max(4.5,lh);l.scale.set(zh*16/3,zh,1);const r=SPAWN[me];{const x=(r[0]+r[1])/2,y=me==='att'?r[2]:r[3];l.position.copy(W(x,y,groundH(x,y)+2));}});
 for(const f of flags){f.g.visible=phase!=='menu'||!f.k;const m=BAN[f.side===me?'ally':'foe'];f.cl.material.map=m;f.g.rotation.y=camYaw;if(!reduce){const p=f.cl.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(now*3+p.getY(i)*.8+f.g.position.x)*(3.5-p.getY(i))*.07);p.needsUpdate=true;}}
 const ppu=camera.projectionMatrix.elements[5]/camDist;U.uBar.value=Math.max(ppu,16/innerHeight);U.uBarMin.value=9/innerHeight;U.uPxH.value=camera.projectionMatrix.elements[5]*renderer.domElement.height/2;U.uPix.value=ppu*renderer.domElement.height/2;U.uShadow.value=sun.shadow.map?sun.shadow.map.texture:null;U.uShOn.value=SET.shadows&&sun.shadow.map?1:0;
 /* ซูมออกเพื่อวางแผนจะเบลอน้อยลงจนเห็นทั้งสนาม */
 bubbles.step(adt);
 pipeline.run(camDist,phase==='menu'?.8:mix(mix(1,.3,smooth(80,250,view.dist)),mix(.7,.04,smooth(14,90,camDist)),cine.k));
 bubbles.draw();
}
const ZC={ally:L3('#39bdeb').multiplyScalar(1.6),foe:L3('#e8433f').multiplyScalar(1.4),res:L3('#8a8f94')};
/* ลดคุณภาพเองเมื่อเครื่องไม่ไหว เฉพาะตอนที่ผู้เล่นยังไม่ได้เลือกเอง */
let lag=0,seenT=0;
function watchFps(raw){if(!autoQ||document.hidden||raw>.5)return;seenT+=raw;if(seenT<3)return;lag=mix(lag,raw,.03);if(lag>1/26&&SET.quality!=='low'){SET.quality=SET.quality==='high'?'med':'low';Object.assign(SET,PRESET[SET.quality]);lag=seenT=0;applySettings();}}
const planText=C=>C.queued?'คำสั่ง: กำลังรับคำสั่ง':C.locked()?`คำสั่ง: ${C.name} (${Math.ceil(C.until-G.clock)} วิ)`:`แผน: ${C.name}`;
const setT=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v;};
function hud(){
 if(phase==='prep'){setT('clock',Math.ceil(Math.max(0,prep)));$('clock').classList.toggle('red',prep<=10);return;}
 if(!G||phase!=='battle')return;
 const t=Math.ceil(G.t);setT('clock',G.overtime&&!G.over?'ต่อเวลา':`${t/60|0}:${String(t%60).padStart(2,'0')}`);$('clock').classList.toggle('red',t<=10);
 const p=Math.min(1,G.type==='destroy'?1-Math.max(0,G.obj.hp)/1000:G.type==='escort'?(G.car.s-LEG*G.idx)/LEG:G.prog/10);
 $('barfill').style.width=(G.over&&G.idx>=2?100:p*100)+'%';
 setT('mcount',alive(me).length);setT('fcount',alive(foe).length);
 setT('obj',`${TYPES[G.type]} · จุด ${POINTS[Math.min(G.idx,1)].n} · ${planText(G.plan[me])}`+(G.back>0?' · จุด A กำลังถูกยึดคืน':''));
 {const n=evo.note(),b=$('evo');b.hidden=!n;if(n){if(b.dataset.i!==n[0]){b.dataset.i=n[0];setIcon(b.firstChild,n[0]);}b.classList.toggle('warn',n[4]);setT('evon',n[1]);setT('evod',n[2]);setT('evot',n[3]>0?Math.ceil(n[3]):'');}}
 ordersHud();$('cfollow').classList.toggle('on',follow);unitHud();cine.hud();
}
/* ---------- โหมดตรวจ AI: เปิดด้วย ?debug=ai และตรึงผลด้วย &seed=ตัวเลข ผู้เล่นทั่วไปไม่เห็น ---------- */
const QUERY=new URLSearchParams(location.search),AI_DEBUG=QUERY.get('debug')==='ai',SEED=AI_DEBUG&&/^\d+$/.test(QUERY.get('seed')||'')?+QUERY.get('seed'):null;
const aiBox=AI_DEBUG?el('pre','aidebug'):null;if(aiBox)document.body.append(aiBox);
function drawAiDebug(){
 if(!aiBox)return;const u=G&&(picked||G.units.find(m=>!m.dead&&m.side===me)),s=u&&u.mind,d=s&&s.out;aiBox.hidden=!d||phase!=='battle';if(aiBox.hidden)return;
 const n=nodes.get(u),o=s.obs,p=s.persona,f=v=>typeof v==='number'?v.toFixed(2):v,T=s.team,cmd=T.commands.current(),now=s.mind.t;
 aiBox.textContent=[
  `${d.characterId} ${u.t.name} (${u.t.kind}) [${u.side}] role=${s.role.name}  seed=${G.seed}`,
  `state     ${d.cognitiveState}  mode=${d.autonomyMode}  mood=${s.mood} stress=${f(s.stress)}`,
  `intent    ${d.intent} (${d.priority})`,`reason    ${d.reason}  behavior=${d.behavior}  outcome=${d.outcome||'-'}`,
  `info      decision=${f(d.confidence)} foe=${o.foe.quality} ${f(o.foe.confidence)} objective=${o.objective.quality} team=${o.team.quality}`,
  `task      ${d.task||'-'}  aid=${o.team.aid}`,`message   ${(m=>m?`${m.id} ${m.key} p${m.priority}${m.hold?' hold':''}${m.to?' -> '+m.to.uid:''} thread=${m.thread||'-'}`:'-')(T.comm.current(u))}`,`command   ${cmd?`${cmd.id} ${cmd.kind} ${POINTS[cmd.objective].n} ${cmd.state}`:'-'}`,
  `animation expected=${d.expectedAnimation} actual=${n?ANIM[n.anim].state+'/'+n.anim:'-'}`,
  `persona   ${p.profile} dis=${f(p.discipline)} pat=${f(p.patience)} con=${f(p.confidence)} cau=${f(p.caution)} ada=${f(p.adaptability)} loy=${f(p.loyalty)} str=${f(p.stress)}`,
  'history',...s.memory.decisions.slice().reverse().map(h=>`  -${(now-h.t).toFixed(1)}s ${h.intent} / ${h.reason} / ${h.mode}`),
  'events',...s.memory.events.slice(-4).reverse().map(e=>`  -${(now-e.t).toFixed(1)}s ${e.type}`)].join('\n');
}
let prev=performance.now(),acc=0,slow=0;
function frame(now){
 const raw=(now-prev)/1000,dt=Math.min(.1,raw);prev=now;watchFps(raw);
 if(phase==='prep'&&playing()){
  prep-=dt;const s=Math.ceil(prep);if(s<=10&&s!==lastSec){lastSec=s;sfx('tick');}
  if(prep<=0){if(placed())startBattle();else finish(true);}
 }else if(phase==='battle'&&playing()){
  /* บอตตัดสินใจทุกก้าวจำลอง ไม่ใช่ทุกเฟรม ผลจึงซ้ำได้เมื่อ seed เดิม */
  acc+=dt;while(acc>=.05&&!G.over){tick(G,.05);acc-=.05;
   if(!G.released[foe]&&G.reserve[foe].length&&(alive(foe).length<enemy.field.length*.45||(foe==='def'&&G.idx===1)))release(G,foe);}
  if(hold!==null){const k=(now-hold)/1000;$('release').querySelector('.fill').style.width=Math.min(100,k*100)+'%';if(k>=1){release(G,me);stopHold();$('reserve').hidden=true;document.body.classList.remove('has-reserve');sfx('reserve');}}
  if(G.type==='destroy'&&G.idx>seenIdx){seenIdx=G.idx;const p=POINTS[Math.min(G.idx,2)-1];sfx('explosion',hear(p.x-60,3,90-p.y));const h=groundH(p.x,p.y)+.2;fx.blast(p.x-60,h,90-p.y,2.3);fx.burn(p.x-60,h,90-p.y,40);}
  if(G.over){hud();finish();}
 }
 if((slow+=dt)>.1){slow=0;hud();drawMap();drawInfo();music();ambience();drawAiDebug();}
 render(dt);requestAnimationFrame(frame);
}
addEventListener('resize',resize);
$('view').addEventListener('webglcontextlost',e=>{e.preventDefault();$('fatalmsg').textContent='การ์ดจอหยุดทำงานชั่วคราว ลองโหลดเกมใหม่';$('fatal').hidden=false;});
/* หน้าตรวจ asset ในเรนเดอเรอร์เดียวกับเกม: ลากเพื่อเลื่อน ล้อเมาส์ซูม ปุ่ม Q/E หมุน */
function openGallery(id){
 const L=SCENERY.gallery(id),c=$('view');phase='gallery';for(const e of document.body.children)if(e!==c&&e.tagName!=='SCRIPT')e.style.display='none';
 for(const o of overlay.children)o.visible=false;for(const f of flags)f.g.visible=false;for(const o of scene.children)if(!o.isLight&&o!==L.g&&o!==overlay&&o.type!=='Object3D'&&!(o.geometry&&o.geometry.type==='CylinderGeometry'))o.visible=false;
 const bar=el('div','aidebug',`คลัง asset ${MAP.name}  ${new Set(L.rows.map(r=>r.a.id)).size} ชนิด  ${L.boxes} กล่อง\nซ้ายไปขวา: ${DAMAGE.join(' / ')}\nลากเพื่อเลื่อน ล้อเมาส์ซูม Q/E หมุน  `);bar.style.cssText='top:8px;pointer-events:auto';
 for(const m of MAPS){const a=el('a','',m.name+'  ');a.href='?gallery='+m.id;a.style.color=m.id===id?'#ffd34d':'#9fd0ff';bar.append(a);}document.body.append(bar);
 const tags=L.rows.filter(r=>r.first).map(r=>{const l=label();drawLabel(l,r.a.name,'#ffc64d');l.position.set(r.x+r.d/2+3,1.5,r.z);return l;});
 view.yaw=Math.PI/2;view.x=60;view.y=90;view.dist=Math.max(170,L.len*.8);U.uHalf.value.set(900,900);U.uSee.value.image.data.fill(0);U.uSee.value.needsUpdate=true;
 c.addEventListener('pointermove',e=>{if(!e.buttons)return;const k=view.dist/innerHeight*1.1,a=e.movementX*k,b=e.movementY*k*1.5,C=Math.cos(view.yaw),s=Math.sin(view.yaw);view.x-=a*C+b*s;view.y-=a*s-b*C;});
 c.addEventListener('wheel',e=>{view.dist=clamp(view.dist*Math.exp(e.deltaY*.001),25,420);},{passive:true});addEventListener('keydown',e=>{view.yaw+=({KeyQ:-.2,KeyE:.2})[e.code]||0;});
 for(const o of scene.children)if(o.isLight)o.intensity*=1.7; /* พื้นโล่งไม่มีของสะท้อนสายตา จึงเพิ่มแสงให้อ่านรูปทรงง่าย */
 const step=()=>{aimSun(view.yaw);placeCamera();scene.fog.near=900;scene.fog.far=2000;for(const l of tags)l.scale.set(view.dist*.115,view.dist*.0216,1);U.uShadow.value=sun.shadow.map?sun.shadow.map.texture:null;U.uPxH.value=camera.projectionMatrix.elements[5]*renderer.domElement.height/2;pipeline.run(camDist,0);requestAnimationFrame(step);};
 step();
}
const GALLERY=QUERY.get('gallery');
applySettings();mainMenu();
/* เก็บไฟล์เกมไว้เล่นออฟไลน์ เปิดจากไฟล์โดยตรงไม่ต้องใช้ */
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
(document.fonts?document.fonts.load('700 52px "Chakra Petch"','จุด'):Promise.resolve()).catch(()=>{}).then(()=>{for(const l of[...zoneLabel,...marks.map(m=>m.l)])l.userData.t='';$('boot').hidden=true;if(GALLERY!==null)openGallery((MAPS.find(m=>m.id===GALLERY)||MAPS[0]).id);else requestAnimationFrame(frame);});
