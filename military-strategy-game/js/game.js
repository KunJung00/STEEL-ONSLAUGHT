'use strict';
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- pixel sprites, 8 directions, 2 walk frames ---------- */
const LOOK={'พื้นฐาน':['#8a7a4a','#5e5232','cap'],Army:['#4f6b2f','#34481f','helm'],'Special Forces':['#26262b','#111114','mask'],Mechanized:['#7b8288','#4c5258','visor'],'Defense Corps':['#7a4a28','#4f2e17','riot']};
function draw(t,d,fr){
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),[body,dark,hat]=LOOK[t.fac];
 const R=(col,x,y,w,h)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
 /* d: 0 faces the camera, 2 faces screen right, 4 faces away */
 const a=d*Math.PI/4,sx=Math.sin(a),front=Math.cos(a)>-.3,side=Math.round(sx*3),heavy=t.role==='hvy',w=heavy?14:10,x=16-w/2;
 const gun=()=>{const len=t.role==='snp'?13:heavy?10:t.role==='med'?5:8,th=heavy?3:2,col='#1d1d1f';
  if(Math.abs(sx)>.3){const s=Math.sign(sx);R(col,s>0?18:14-len,17,len,th);}else if(front)R(col,x+w-3,15,th,Math.min(len,10));else R(col,x+w-3,8,th,9);};
 if(!front)gun();
 R('#2a2016',12,25+(fr?0:-1),3,5);R('#2a2016',17,25+(fr?-1:0),3,5);
 R('#1a140c',x-1,13,w+2,13);R(body,x,14,w,11);R(dark,x,22,w,2);
 if(!front)R(dark,13,15,6,6);
 if(t.role==='med'&&front){R('#fff',14+side/2,16,4,4);R('#d0342c',15+side/2,16,2,4);R('#d0342c',14+side/2,17,4,2);}
 if(t.role==='med'&&!front){R('#fff',13,15,6,5);R('#d0342c',15,15,2,5);}
 if(heavy){R(dark,x-1,13,4,4);R(dark,x+w-3,13,4,4);}
 R(dark,x-2,15,2,7);R(dark,x+w,15,2,7);
 R('#e0ab7a',12,6,8,8);
 if(front){if(side<=1)R('#1a140c',14+side,10,1,2);if(side>=-1)R('#1a140c',17+side,10,1,2);}
 if(!front)R('#4a3420',12,8,8,5);
 if(hat==='cap'){R(body,11,4,10,4);if(front)R(dark,11+side,7,10,2);}
 if(hat==='helm'){R(body,10,4,12,5);R(body,12,3,8,1);R(dark,10,8,12,1);}
 if(hat==='mask'){R(body,11,4,10,5);if(front){R(body,12,11,8,3);R('#6dff8a',13+side,9,2,1);R('#6dff8a',17+side,9,2,1);}else R(body,11,8,10,6);}
 if(hat==='visor'){R(body,10,3,12,7);if(front)R('#ffd34d',12+side,8,8,2);}
 if(hat==='riot'){R(body,10,3,12,6);R('#e8d9b0',10,6,12,1);if(t.name==='Shield Guard'&&front){R('#1a140c',5+side,15,10,13);R('#b8a06a',6+side,16,8,11);}}
 if(t.name==='Ghost Sniper'){R('#4a4a52',9,3,14,2);R('#4a4a52',9,5,2,9);}
 if(front)gun();
 if(t.tier>=4)R('#ffd34d',15,1,2,2);
 return c;
}
const sheet=UNITS.map(t=>Array.from({length:8},(_,d)=>[0,1].map(f=>draw(t,d,f))));
/* ---------- 3D scene ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();scene.background=new THREE.Color('#8fd0ee');scene.fog=new THREE.Fog('#f0d597',260,520);
const camera=new THREE.PerspectiveCamera(38,1,1,900);
scene.add(new THREE.HemisphereLight('#fff6df','#9a7a48',.55));
const sun=new THREE.DirectionalLight('#fff2cc',.6);sun.position.set(60,120,40);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-110,right:110,top:110,bottom:-110});scene.add(sun);
const W=(x,y,h=0)=>new THREE.Vector3(x-60,h,90-y);
const mat=c=>new THREE.MeshLambertMaterial({color:c});
function box(r,h,color,base=0){const m=new THREE.Mesh(new THREE.BoxGeometry(r[1]-r[0],h,r[3]-r[2]),mat(color));m.position.copy(W((r[0]+r[1])/2,(r[2]+r[3])/2,base+h/2));m.castShadow=m.receiveShadow=true;scene.add(m);return m;}
function cyl(x,y,rad,h,color,base=0,seg=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,h,seg),mat(color));m.position.copy(W(x,y,base+h/2));m.castShadow=true;scene.add(m);return m;}
{
 const g=document.createElement('canvas');g.width=g.height=256;const c=g.getContext('2d');c.fillStyle='#d6ad5c';c.fillRect(0,0,256,256);
 for(let i=0;i<2600;i++){c.fillStyle=['#c89c4c','#e0ba6c','#bd9143'][i%3];c.fillRect(Math.random()*256|0,Math.random()*256|0,2,2);}
 const tx=new THREE.CanvasTexture(g);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.repeat.set(10,12);tx.magFilter=THREE.NearestFilter;
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(420,480),new THREE.MeshLambertMaterial({map:tx}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
}
for(const r of WALLS){box(r,5,'#b9b3a6');box(r,.6,'#8f897d',5);}
COVER.forEach((r,i)=>{const col=['#b5523b','#3f6e8c','#6d7f45','#c9962f'][i%4];box(r,3.2,col);for(let x=r[0]+.6;x<r[1];x+=1.2)box([x,x+.25,r[2]-.1,r[3]+.1],3,'#00000000',.1).material=mat(new THREE.Color(col).multiplyScalar(.75));});
for(const r of[HIGH,HIGH_A]){const m=box(r,.5,'#c99a4a');m.castShadow=false;for(let i=0;i<14;i++)cyl(r[0]+2+Math.random()*(r[1]-r[0]-4),i%2?r[2]+.4:r[3]-.4,1,1.1,'#a58c5a',.3,6);}
/* perimeter: barbed wire, tents, towers */
for(let y=0;y<=180;y+=6)for(const x of[-2,122]){cyl(x,y,.25,3,'#5b5347',0,5);if(y<180)for(const h of[1.4,2.6]){const g=new THREE.BufferGeometry().setFromPoints([W(x,y,h),W(x,y+6,h)]);scene.add(new THREE.Line(g,new THREE.LineBasicMaterial({color:'#4d463c'})));}}
for(const[x,y]of[[18,172],[34,174],[90,172],[106,174],[18,5],[36,4],[86,4],[104,5]]){const m=new THREE.Mesh(new THREE.ConeGeometry(6.5,5,4),mat('#7d8a55'));m.position.copy(W(x,y,2.5));m.rotation.y=Math.PI/4;m.castShadow=true;scene.add(m);}
for(const[x,y]of[[-8,0],[128,0],[-8,180],[128,180]]){cyl(x,y,.5,9,'#6b5a3a');box([x-2.5,x+2.5,y-2.5,y+2.5],2.5,'#8d7a52',9);}
for(let i=0;i<40;i++){const s=i%2?-1:1,m=new THREE.Mesh(new THREE.DodecahedronGeometry(1+Math.random()*3),mat('#b98e52'));m.position.copy(W(60+s*(75+Math.random()*60),Math.random()*200-10,.5));scene.add(m);}
/* zones, objective markers, car */
function flat(geo,color,op){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);return m;}
const zoneMesh={};
for(const s of['att','def'])zoneMesh[s]=ZONES[s].map(z=>{const r=z.r,m=flat(new THREE.PlaneGeometry(r[1]-r[0],r[3]-r[2]),'#ffffff',.28);m.position.copy(W((r[0]+r[1])/2,(r[2]+r[3])/2,(z.n==='ที่สูง')?.6:.12));return m;});
function label(text){const g=document.createElement('canvas');g.width=256;g.height=64;const c=g.getContext('2d');c.font='bold 36px sans-serif';c.textAlign='center';c.lineWidth=7;c.strokeStyle='#2b2417';c.strokeText(text,128,44);c.fillStyle='#fff';c.fillText(text,128,44);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(g),depthTest:false}));s.scale.set(20,5,1);scene.add(s);return s;}
const zoneLabel=ZONES.att.map(()=>label(''));
const marks=POINTS.map(p=>{const ring=flat(new THREE.RingGeometry(9.2,10,48),'#ffd34d',.95);ring.position.copy(W(p.x,p.y,.2));const l=label('จุด '+p.n);l.position.copy(W(p.x,p.y,9));return{ring,l};});
const targets=POINTS.map(p=>{const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(3,3,3),mat('#46505a'));b.position.y=1.5;const d=new THREE.Mesh(new THREE.CylinderGeometry(2,0,1.4,10),mat('#d8d8d8'));d.position.y=4.2;g.add(b,d);g.position.copy(W(p.x,p.y));scene.add(g);return g;});
const car=new THREE.Group();{const add=(w,h,d,c,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;car.add(m);};
 add(4,2,7,'#6d7a48',0,1.8,0);add(3.6,1.6,2.6,'#57633a',0,3.5,-1.4);for(const x of[-2.2,2.2])for(const z of[-2.4,2.4])add(.8,1.6,1.6,'#222',x,.8,z);scene.add(car);}
/* ---------- camera ---------- */
const view={x:60,y:80,dist:240,yaw:0};
function placeCamera(){
 const d=view.dist,c=W(view.x,view.y);
 camera.position.set(c.x+Math.sin(view.yaw)*d*.62,d*.78,c.z+Math.cos(view.yaw)*d*.62);camera.lookAt(c);
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
const zoom=f=>view.dist=Math.max(45,Math.min(330,view.dist*f));
$('rl').onclick=()=>view.yaw-=Math.PI/4;$('rr').onclick=()=>view.yaw+=Math.PI/4;$('zi').onclick=()=>zoom(.8);$('zo').onclick=()=>zoom(1.25);
const ptr=new Map();let moved=0;
$('view').addEventListener('pointerdown',e=>{$('view').setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;});
$('view').addEventListener('pointermove',e=>{
 const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);
 if(ptr.size===2){const o=[...ptr].find(a=>a[0]!==e.pointerId)[1],a=Math.hypot(p[0]-o[0],p[1]-o[1]),b=Math.hypot(e.clientX-o[0],e.clientY-o[1]);if(b>5)zoom(a/b);}
 else{const k=view.dist/innerHeight*.9,c=Math.cos(view.yaw),s=Math.sin(view.yaw);
  view.x=Math.max(0,Math.min(120,view.x-(dx*c+dy*s)*k));view.y=Math.max(0,Math.min(180,view.y+(dy*c-dx*s)*k));}
 ptr.set(e.pointerId,[e.clientX,e.clientY]);
});
$('view').addEventListener('pointerup',e=>{ptr.delete(e.pointerId);if(moved<8&&phase==='prep'){const z=zoneAt(e.clientX,e.clientY);if(z>=0)place(sel,z);}});
$('view').addEventListener('pointercancel',e=>ptr.delete(e.pointerId));
$('view').addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.1:.9);},{passive:false});
/* ---------- sound (synth placeholders) ---------- */
let ac=null,muted=false,lastShot=0;
function beep(f,dur,type='square',vol=.04){if(muted||!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+dur);}
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'🔇':'🔊';};
/* ---------- game flow ---------- */
let phase='menu',type='cap',sidePick='rand',me='att',foe='def',army,enemy,G=null,sel=0,toReserve=false,intel=0,prep=60,wager=false,lastSec=99;
function choices(el,list,get,set){el.textContent='';for(const[k,n]of list){const b=document.createElement('button');b.textContent=n;b.className=get()===k?'on':'';b.onclick=()=>{set(k);choices(el,list,get,set);};el.appendChild(b);}}
choices($('types'),[...Object.entries(TYPES),['rand','สุ่ม']],()=>type,v=>type=v);
choices($('sides'),[['rand','สุ่ม'],['att','ฝ่ายบุก'],['def','ฝ่ายป้องกัน']],()=>sidePick,v=>sidePick=v);
let battleType='cap';
const ICOST=[0,50,150,300];
const placed=()=>army.zones.flat().length;
const cost=list=>list.reduce((s,i)=>s+UNITS[i].cost,0);
const spent=()=>cost(army.zones.flat())+cost(army.reserve)+ICOST[intel];
function place(id,z){
 const u=UNITS[id];if(spent()+u.cost>BUDGET){flash('งบไม่พอ');return;}
 if(toReserve){if(cost(army.reserve)+u.cost>RES_MAX){flash('สำรองได้ไม่เกิน 750');return;}army.reserve.push(id);}
 else{if(army.zones[z].length>=ZONE_CAP){flash('โซนเต็ม (15 คน)');return;}army.zones[z].push(id);}
 beep(520,.05);refresh();
}
function autoPlace(id){
 const u=UNITS[id],order=u.role==='snp'?[2,0,1]:[0,1,2];
 const z=order.slice().sort((a,b)=>u.role==='snp'?0:army.zones[a].length-army.zones[b].length).find(i=>army.zones[i].length<ZONE_CAP);
 if(z!==undefined||toReserve)place(id,z||0);
}
let note='',noteT=0;
function flash(t){note=t;noteT=2;refresh();}
function zoneAt(px,py){
 const ray=new THREE.Raycaster();ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},camera);
 const hit=ray.intersectObjects(zoneMesh[me])[0];return hit?zoneMesh[me].indexOf(hit.object):-1;
}
function refresh(){
 $('money').textContent=`ใช้งบ ${spent()}/${BUDGET} · วางแล้ว ${placed()} คน · สำรอง ${army.reserve.length} (${cost(army.reserve)}/${RES_MAX})`;
 const all=enemy.zones.flat();
 $('intel').textContent=intel===0?'ข่าวกรอง: ไม่ทราบ':intel===1?`ศัตรูประมาณ ${Math.round(all.length/5)*5} คน`:intel===2?'ศัตรู: '+[...new Set(all.map(i=>ROLE[UNITS[i].role]))].join(', '):'ศัตรู '+all.length+' คน: '+[1,2,3,4,5].map(t=>`T${t}×${all.filter(i=>UNITS[i].tier===t).length}`).join(' ');
 const w=noteT>0?note:!army.reserve.length&&placed()?'ยังไม่ได้กันหน่วยสำรอง':!placed()?'ยังไม่มีทหารในสนาม':'';
 $('warn').hidden=!w;$('warn').textContent=w;
 zoneLabel.forEach((l,i)=>{const t=`${ZONES[me][i].n} ${army.zones[i].length}/15`;if(l.userData.t===t)return;l.userData.t=t;const c=l.material.map.image.getContext('2d');c.clearRect(0,0,256,64);c.strokeText(t,128,44);c.fillText(t,128,44);l.material.map.needsUpdate=true;});
 const T=$('tools');T.textContent='';
 const btn=(t,on,f)=>{const b=document.createElement('button');b.textContent=t;if(on)b.className='on';b.onclick=f;T.appendChild(b);};
 btn('ยืนยัน เริ่มรบ',false,()=>placed()?startBattle():flash('ต้องวางทหารก่อน'));T.lastChild.className='go';
 btn(toReserve?'กำลังใส่: สำรอง':'กำลังใส่: สนาม',toReserve,()=>{toReserve=!toReserve;refresh();});
 if(intel<3)btn(`ซื้อข่าว Lv${intel+1} (+${ICOST[intel+1]-ICOST[intel]})`,false,()=>{if(spent()+ICOST[intel+1]-ICOST[intel]>BUDGET)return flash('งบไม่พอ');intel++;refresh();});
 if(me==='att')btn('เดิมพันต่อเวลา: '+(wager?'ใช่':'ไม่'),wager,()=>{wager=!wager;refresh();});
 btn('จัดให้อัตโนมัติ',false,()=>{army=botArmy();while(spent()>BUDGET){const z=army.zones.slice().sort((a,b)=>b.length-a.length)[0];z.pop();}refresh();});
 btn('ล้าง',false,()=>{army={zones:[[],[],[]],reserve:[]};refresh();});
 syncPreview();
}
let preview=null;
function syncPreview(){
 preview=newBattle(battleType,me==='att'?army:{zones:[[],[],[]],reserve:[]},me==='def'?army:{zones:[[],[],[]],reserve:[]},false);
 if(intel>=2){const e=newBattle(battleType,foe==='att'?enemy:{zones:[[],[],[]],reserve:[]},foe==='def'?enemy:{zones:[[],[],[]],reserve:[]},false);preview.units.push(...e.units);}
}
{
 const box_=$('cards');
 UNITS.forEach((u,i)=>{
  const d=document.createElement('div');d.className='card';d.tabIndex=0;const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').drawImage(sheet[i][0][0],0,0);
  d.append(c);for(const t of[u.name,`T${u.tier} ${ROLE[u.role]} · ${u.cost}`,u.fac]){const s=document.createElement('div');s.textContent=t;d.append(s);}
  let down=null,last=0;
  const choose=()=>{sel=i;[...box_.children].forEach((e,k)=>e.classList.toggle('sel',k===i));};
  d.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];choose();d.setPointerCapture(e.pointerId);});
  d.addEventListener('pointerup',e=>{if(!down)return;const far=Math.hypot(e.clientX-down[0],e.clientY-down[1])>20;down=null;
   if(far){if(e.clientY<$('prep').getBoundingClientRect().top){const z=zoneAt(e.clientX,e.clientY);if(z>=0)place(i,z);}return;}
   const now=performance.now();if(now-last<350){autoPlace(i);last=0;}else last=now;});
  d.addEventListener('pointercancel',()=>down=null);
  d.addEventListener('keydown',e=>{if(e.key==='Enter'){choose();autoPlace(i);}});
  box_.append(d);
 });
 box_.firstChild.classList.add('sel');
}
$('start').onclick=()=>{
 try{ac=ac||new AudioContext();ac.resume();}catch(e){}
 me=sidePick==='rand'?(Math.random()<.5?'att':'def'):sidePick;foe=me==='att'?'def':'att';
 battleType=type==='rand'?Object.keys(TYPES)[Math.random()*4|0]:type;
 army={zones:[[],[],[]],reserve:[]};enemy=botArmy();intel=0;prep=60;wager=false;toReserve=false;G=null;lastSec=99;phase='prep';
 view.yaw=me==='att'?0:Math.PI;view.x=60;view.y=me==='att'?48:112;view.dist=Math.max(150,Math.min(250,150/camera.aspect));
 $('menu').hidden=true;$('prep').hidden=false;refresh();
 $('obj').textContent=`${TYPES[battleType]} · คุณเป็น${me==='att'?'ฝ่ายบุก':'ฝ่ายป้องกัน'}`;
};
function startBattle(){
 G=newBattle(battleType,me==='att'?army:enemy,me==='def'?army:enemy,me==='att'?wager:Math.random()<.3);
 phase='battle';preview=null;$('prep').hidden=true;view.y=80;
 const has=G.reserve[me].length>0;$('release').hidden=!has;$('rtext').textContent='กดค้าง: ปล่อยสำรอง '+G.reserve[me].length;
 beep(220,.4,'sawtooth',.08);
}
let hold=null;
const stopHold=()=>{hold=null;$('release').querySelector('i').style.width='0';};
$('release').addEventListener('pointerdown',e=>{e.preventDefault();hold=performance.now();});
for(const n of['pointerup','pointerleave','pointercancel'])$('release').addEventListener(n,stopHold);
$('release').addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&hold===null)hold=performance.now();});
$('release').addEventListener('keyup',stopHold);
function finish(){
 phase='end';$('release').hidden=true;
 const win=G.winner===me;
 const pts=me==='att'&&wager?(win?(G.overtime?30:20):(G.overtime||G.why==='หมดเวลา'?-40:-20)):(win?20:-20);
 $('big').textContent=win?'ชนะ':'แพ้';$('big').style.color=win?'#2f6b2f':'#b3261e';$('why').textContent=G.why;
 $('rank').textContent=`แต้ม Rank ${pts>0?'+':''}${pts} · เงิน +${win?500:200}`;
 const rows=[['ภารกิจ',TYPES[G.type]],['ฝ่ายของคุณ',me==='att'?'บุก':'ป้องกัน'],['จุดที่ฝ่ายบุกผ่าน',Math.min(G.idx,2)+'/2'],['ทหารคุณที่เสีย',G.lost[me]+' คน'],['ศัตรูที่กำจัด',G.lost[foe]+' คน'],['เวลาที่เหลือ',Math.ceil(G.t)+' วินาที']];
 const tb=document.createElement('table');for(const r of rows){const tr=tb.insertRow();for(const v of r)tr.insertCell().textContent=v;}
 const n=document.createElement('p');n.textContent='แต้มและเงินเป็นตัวเลขแสดงผลเท่านั้น ต้นแบบนี้ยังไม่มีระบบบัญชี คลัง หรือเงินเดือน';
 $('full').replaceChildren(tb,n);tab(1);$('report').hidden=false;
}
function tab(n){$('sum').hidden=n!==1;$('full').hidden=n!==2;$('tab1').className=n===1?'on':'';$('tab2').className=n===2?'on':'';}
$('tab1').onclick=()=>tab(1);$('tab2').onclick=()=>tab(2);
$('again').onclick=()=>{$('report').hidden=true;$('menu').hidden=false;phase='menu';G=null;$('clock').textContent='–';$('barfill').style.width='0';};
/* ---------- render ---------- */
const nodes=new Map(),tex=new Map(),tracers=[];
const texture=c=>{let t=tex.get(c);if(!t){t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;tex.set(c,t);}return t;};
const ringGeo=new THREE.RingGeometry(1.25,1.9,20);
function node(u){
 let n=nodes.get(u);if(n)return n;
 const s=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.05,transparent:true}));s.center.set(.5,.08);s.scale.set(6,6,1);
 const ring=flat(ringGeo,u.side===me?'#00e5ff':'#ff1fb4',.95);
 const hp=new THREE.Sprite(new THREE.SpriteMaterial({color:u.side===me?'#00e5ff':'#ff1fb4',depthTest:false}));
 scene.add(s,hp);n={s,ring,hp};nodes.set(u,n);return n;
}
function drop(u,n){scene.remove(n.s,n.ring,n.hp);n.s.material.dispose();n.hp.material.dispose();n.ring.material.dispose();nodes.delete(u);}
function render(dt){
 const S=G||preview,units=S?S.units:[],seen=new Set(units);
 for(const[u,n]of nodes)if(!seen.has(u))drop(u,n);
 for(const u of units){
  if(u.dead>1.5&&!u.claim){const n=nodes.get(u);if(n)drop(u,n);continue;}
  const n=node(u),high=inR(u.x,u.y,HIGH)||inR(u.x,u.y,HIGH_A)?.5:0,p=W(u.x,u.y,high);
  /* world heading (0 = +y) to screen direction */
  const rel=Math.atan2(Math.sin(u.dir),-Math.cos(u.dir))-view.yaw,d=((Math.round(rel/(Math.PI/4))%8)+8)%8;
  const t=texture(sheet[u.t.id][d][(u.walk*.8|0)%2]);if(n.s.material.map!==t){n.s.material.map=t;n.s.material.needsUpdate=true;}
  const f=u.dead?Math.max(u.claim?.45:0,1-u.dead/1.5):1;
  n.s.position.copy(p);n.s.material.opacity=f;n.s.scale.y=6*(u.dead?Math.max(.3,1-u.dead*1.5):1);
  n.ring.position.set(p.x,high+.25,p.z);n.ring.visible=!u.dead;
  n.hp.visible=!u.dead&&u.hp<u.max;n.hp.position.set(p.x,high+6.3,p.z);n.hp.scale.set(3.6*Math.max(0,u.hp/u.max),.4,1);
  if(u.flash){const to=u.flash===POINTS[0]||u.flash===POINTS[1]?W(u.flash.x,u.flash.y,2.5):W(u.flash.x,u.flash.y,2.2);
   const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([W(u.x,u.y,2.4+high),to]),new THREE.LineBasicMaterial({color:'#fffbe0'}));scene.add(l);tracers.push({l,t:.07});u.flash=null;
   if(performance.now()-lastShot>90){lastShot=performance.now();beep(90+Math.random()*60,.07,'sawtooth',.025);}}
 }
 for(let i=tracers.length-1;i>=0;i--){const t=tracers[i];t.t-=dt;if(t.t<=0){scene.remove(t.l);t.l.geometry.dispose();t.l.material.dispose();tracers.splice(i,1);}}
 const kind=phase==='menu'?type:battleType,idx=G?G.idx:0,fixed=kind!=='escort';
 marks.forEach((m,i)=>{m.ring.visible=true;const s=kind==='base'?2:1;m.ring.scale.set(s,s,1);m.ring.material.opacity=i===idx?.95:.3;});
 targets.forEach((t,i)=>t.visible=kind==='destroy'&&i>=idx);
 car.visible=kind==='escort';car.position.copy(W(60,G?G.car.y:20));car.rotation.y=0;
 const showZones=phase==='prep';
 for(const s of['att','def'])zoneMesh[s].forEach(m=>{m.visible=showZones&&s===me;m.material.color.set(toReserve?'#888888':'#00e5ff');});
 zoneLabel.forEach((l,i)=>{l.visible=showZones;const r=ZONES[me][i].r;l.position.copy(W((r[0]+r[1])/2,(r[2]+r[3])/2,8));});
 placeCamera();renderer.render(scene,camera);
}
function hud(){
 if(phase==='prep'){$('clock').textContent=Math.ceil(prep);$('clock').className=prep<=10?'red':'';return;}
 if(!G)return;
 const t=Math.ceil(G.t);$('clock').textContent=G.overtime&&!G.over?'ต่อเวลา':`${t/60|0}:${String(t%60).padStart(2,'0')}`;$('clock').className=t<=10?'red':'';
 const p=Math.min(1,G.type==='destroy'?1-Math.max(0,G.obj.hp)/1000:G.type==='escort'?(G.car.y-(G.idx?80:20))/60:G.prog/10);
 $('barfill').style.width=(G.over&&G.idx>=2?100:p*100)+'%';
 $('obj').textContent=`${TYPES[G.type]} · เป้าที่ ${POINTS[Math.min(G.idx,1)].n} · คุณ ${G.units.filter(u=>!u.dead&&u.side===me).length} : ศัตรู ${G.units.filter(u=>!u.dead&&u.side===foe).length}`+(G.back>0?' · กำลังถูกยึดคืน':'');
}
let prev=performance.now(),acc=0;
function frame(now){
 const dt=Math.min(.1,(now-prev)/1000);prev=now;
 if(phase==='prep'){
  prep-=dt;if(noteT>0&&(noteT-=dt)<=0)refresh();
  const s=Math.ceil(prep);if(s<=10&&s!==lastSec){lastSec=s;beep(880,.12);}
  if(prep<=0){if(placed())startBattle();else{G=null;phase='end';$('prep').hidden=true;$('big').textContent='แพ้';$('big').style.color='#b3261e';$('why').textContent='หมดเวลาโดยไม่ได้วางทหาร';$('rank').textContent='แต้ม Rank -20';$('full').textContent='ไม่มีการรบ';tab(1);$('report').hidden=false;}}
 }else if(phase==='battle'){
  acc+=dt;while(acc>=.05&&!G.over){tick(G,.05);acc-=.05;}
  if(hold!==null){const k=(now-hold)/1000;$('release').querySelector('i').style.width=Math.min(100,k*100)+'%';if(k>=1){release(G,me);stopHold();$('release').hidden=true;beep(330,.3,'triangle',.1);}}
  const mine=G.units.filter(u=>!u.dead&&u.side===foe).length;
  if(!G.released[foe]&&G.reserve[foe].length&&(mine<enemy.zones.flat().length*.45||(foe==='def'&&G.idx===1)))release(G,foe);
  if(G.over){hud();finish();}
 }
 hud();render(dt);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
