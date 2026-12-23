'use strict';
/* ฉากกาชา 3D: ลานคลังแสง กล่องเสบียง แท่น ทหารเด่น อนุภาค และลำดับภาพตอนสุ่ม
   ใช้ renderer กล้อง pipeline วัสดุ voxel และตัวทหารชุดเดียวกับสนามรบ สร้างครั้งแรกที่เปิดหน้า แล้วเก็บไว้ใช้ซ้ำ */

/* ---------- ตัวเดินเวลาที่ใช้ซ้ำได้: at = ทำครั้งเดียว, tween = ค่า 0→1 ตามเวลา ----------
   finish() ข้ามไปค่าสุดท้ายของทุกช่วง งานที่ระบุ skip:true (เช่น เสียง) ไม่ทำเมื่อข้าม */
class Timeline{
 constructor(speed=1){this.t=0;this.speed=speed;this.items=[];this.over=false;this.ended=new Promise(r=>this.end=r);}
 at(t,fn,skip=false){this.items.push({t,d:0,fn,skip});return this;}
 tween(t,d,fn,ease=Timeline.smooth){this.items.push({t,d,fn,ease});return this;}
 get length(){return this.items.reduce((m,i)=>Math.max(m,i.t+i.d),0);}
 step(dt){
  if(this.over)return;this.t+=dt*this.speed;
  for(const i of this.items){if(i.fin||this.t<i.t)continue;if(!i.ease){i.fin=true;i.fn();continue;}const k=i.d?Math.min(1,(this.t-i.t)/i.d):1;i.fin=k===1;i.fn(i.ease(k));}
  if(this.items.every(i=>i.fin)){this.over=true;this.end();}
 }
 finish(){if(this.over)return;this.over=true;for(const i of this.items.slice().sort((a,b)=>a.t+a.d-b.t-b.d))if(!i.fin){i.fin=true;if(!i.skip)i.ease?i.fn(1):i.fn();}this.end();}
}
Timeline.smooth=k=>k*k*(3-2*k);Timeline.out=k=>1-Math.pow(1-k,3);Timeline.back=k=>1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2);Timeline.linear=k=>k;

/* สีแสงตามระดับ [r, g, b] แบบ linear ใช้กับแสง ลำแสง และอนุภาค */
const GACHA_GLOW={1:[.75,.82,.9],2:[.28,1,.22],3:[.14,.5,1.35],4:[.72,.2,1.35],5:[1.35,.72,.14]};

const GachaStage=(()=>{
 const lerp=(a,b,k)=>a+(b-a)*k,V3=(x,y,z)=>new THREE.Vector3(x,y,z);
 const boxMat=patch(new THREE.MeshLambertMaterial({color:'#ffffff'}),0,true);
 /* รายการกล่องในพิกัดของกลุ่ม y = ก้นกล่อง สีเขียนแบบเดียวกับฉากรบ: '#สี~ลาย~รูปทรง' */
 function boxes(parent,fn){const L=[];fn((x,y,z,w,h,d,c,ry=0,tilt=0)=>{const[col,tx,sh]=c.split('~');L.push({x,y,z,w,h,d,c:col,ry,tilt,tx:TINT[tx]??DECAL[tx]??0,sh:sh?SHAPE[sh].i:0});});return SCENERY.voxels(L,parent,64,boxMat);}
 /* วัสดุเรืองแสง ความสว่างเกิน 1 จึงฟุ้งผ่าน bloom ของ pipeline */
 class Neon{
  constructor(rgb_,o={}){this.rgb=rgb_;this.m=new THREE.MeshBasicMaterial({fog:false,...o});this.set(0);}
  set(k,rgb_){if(rgb_)this.rgb=rgb_;this.k=k;this.m.color.setRGB(this.rgb[0]*k,this.rgb[1]*k,this.rgb[2]*k);return this;}
  box(parent,x,y,z,w,h,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.m);m.position.set(x,y,z);parent.add(m);return m;}
 }
 const CYAN=[.1,.95,2.1],AMBER=[2.2,1.15,.25],COLD=[.04,.09,.13],GLOWS={blending:THREE.AdditiveBlending,transparent:true,depthWrite:false};
 const tex=(w,h,fn,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=toTex(c);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;if(o.soft)t.magFilter=THREE.LinearFilter;return t;};
 /* ตราเดียวกับโลโก้ ย้อมเป็นเงินสำหรับพ่นบนเหล็กและผ้า */
 function crest(g,size,x,y,[lo,hi]){g.save();g.translate(x,y);g.scale(size/32,size/32);for(const f of[1,-1]){g.save();if(f<0){g.translate(32,0);g.scale(-1,1);}g.fillStyle=lo;g.translate(0,.7);g.fill(new Path2D(WING));g.translate(0,-.7);g.fillStyle=hi;g.fill(new Path2D(WING));g.restore();}g.translate(16,14);g.scale(1.12,1.12);g.translate(-16,-14);g.globalCompositeOperation='destination-out';g.fillRect(9,20,14,12);g.lineWidth=2.2;g.stroke(new Path2D(STAR));g.globalCompositeOperation='destination-over';g.globalCompositeOperation='source-over';g.fillStyle=hi;g.fill(new Path2D(STAR));g.fillStyle=lo;g.fill(new Path2D('M16 5L16 14L18.4 11.2ZM16 14L25 11.6L19.9 15.8ZM16 14L21.6 22L16 18.6ZM16 14L10.4 22L12.1 15.8ZM16 14L7 11.6L13.6 11.2Z'));g.restore();}

 /* ---------- กล่องเสบียง: ตัวกล่อง ฝาสองบาน สลัก ไฟ ---------- */
 class SupplyCrate{
  constructor(){
   const g=this.g=new THREE.Group(),A='#30343d~metal',D='#1f232a~metal',E='#4b515c~metal',Y='#d08a22~plain',K='#14181e';
   this.amber=[];this.cyan=new Neon(CYAN);
   boxes(g,b=>{
    b(0,0,0,13.4,.55,8.2,D);b(0,.5,0,12.6,3.7,7.4,A);
    for(const s of[-1,1]){
     for(const x of[-1,1]){b(x*6,.2,s*3.45,1.7,4.2,1.5,E);b(x*6,3.5,s*3.45,1.95,.55,1.75,D);b(x*6,.05,s*3.45,2,.6,1.8,D);b(x*6.6,1.1,s*3.95,.35,.35,.35,'#8f99a5~metal');}
     /* หน้ายาว: แผงยุบ สายรัดทอง ซี่ และหมุด */
     b(-.4,.75,s*3.72,6.2,2.9,.22,D);b(-.4,.62,s*3.8,6.4,.22,.3,E);b(-.4,3.55,s*3.8,6.4,.22,.3,E);
     for(const x of[-4.3,3.9]){b(x,.1,s*3.7,1.25,4.2,.62,Y);b(x,.1,s*3.78,.35,4.2,.62,'#f2b23e~plain');for(const y of[.6,3.6])b(x+.4,y,s*4.02,.22,.22,.12,K);}
     for(const x of[-3.1,2.4])b(x,1.1,s*3.84,.3,2.1,.18,E);
     /* หน้าสั้น */
     b(s*6.36,.8,0,.26,2.9,4.4,D);for(const z of[-2.3,2.3]){b(s*6.4,.1,z,.55,4.2,.95,Y);b(s*6.5,.1,z,.55,4.2,.25,'#f2b23e~plain');}
     b(s*6.5,.9,0,.3,2.2,2.7,E);b(s*6.6,1.1,0,.28,1.8,2.3,K);
    }
    b(0,3.95,0,11.6,.25,6.4,K);
   });
   for(const s of[-1,1]){this.cyan.box(g,s*6.76,2,0,.1,1.4,1.9);for(const x of[-6,6]){const n=new Neon(AMBER);n.box(g,x,1.3,s*4.23,1.05,.72,.1);if(x>0||s>0)n.box(g,x+Math.sign(x)*.9,1.3,s*3.45,.1,.72,.9);this.amber.push(n);}}
   const mark=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),new THREE.MeshLambertMaterial({map:tex(96,96,c=>crest(c,96,0,0,['#8a96a4','#eef4fa'])),transparent:true,alphaTest:.4}));mark.position.set(-.35,2.05,3.86);g.add(mark);
   const mark2=mark.clone();mark2.position.z=-3.86;mark2.rotation.y=Math.PI;g.add(mark2);
   /* ฝาสองบาน จุดหมุนอยู่ที่ขอบซ้ายและขวา */
   this.lids=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*6.5,4.15,0);boxes(p,b=>{
     b(-s*3.25,0,0,6.5,1.05,7.9,A);b(-s*3.1,1,0,6.1,.5,6.7,E);b(-s*3,1.45,0,5.2,.28,5.2,D);b(-s*.35,-.1,0,.8,1.3,8.1,D);
     for(const z of[-3.8,3.8])b(-s*3.25,-.05,z,6.5,.3,.45,E);
     for(const z of[-3.5,3.5]){b(-s*.9,.05,z,1.9,1.3,1.2,E);}
     const x=s<0?2.2:2.6;b(-s*x,-.05,0,1.25,1.16,8.15,Y);b(-s*x,.98,0,1.25,.62,6.85,Y);b(-s*x,.98,0,.35,.7,6.95,'#f2b23e~plain');
     b(-s*4.9,1.7,0,1.1,.22,2.4,K);if(s>0){b(-s*6.4,1.62,-1.1,.35,.7,.35,E);b(-s*6.4,1.62,1.1,.35,.7,.35,E);b(-s*6.4,2.15,0,.4,.3,2.6,E);}
    });g.add(p);return p;});
   this.locks=[-2.2,1.5].flatMap(x=>[-1,1].map(s=>{const p=new THREE.Group();p.position.set(x,4.3,s*3.98);boxes(p,b=>{b(0,-.65,0,.95,1.3,.42,'#7d8894~metal');b(0,-.3,s*.2,.5,.55,.25,'#f2b23e~plain');});g.add(p);p.userData.s=s;return p;}));
   /* แสงในกล่อง */
   this.core=new Neon([1,1,1],{transparent:true,opacity:1});this.core.box(g,0,4.18,0,11.4,.12,6.2).visible=true;
   this.lamp=new THREE.PointLight('#ffffff',0,46,1.6);this.lamp.position.set(0,7,0);g.add(this.lamp);
   this.reset();
  }
  reset(){this.open(0);this.unlock(0);this.power(.75,.8);this.glow(0,GACHA_GLOW[1]);this.g.position.y=0;this.g.rotation.z=0;}
  /* ไฟหัวกล่องติดทีละดวง */
  power(k,cyan=k){this.amber.forEach((n,i)=>n.set(.12+.95*clamp(k*this.amber.length-i,0,1)));this.cyan.set(.12+cyan);}
  unlock(k){for(const p of this.locks){p.rotation.x=p.userData.s*k*1.9;p.position.y=4.3-k*.7;p.position.z=p.userData.s*(3.98+k*.35);}}
  open(k){this.k=k;this.lids[0].rotation.z=k*1.95;this.lids[1].rotation.z=-k*1.95;}
  glow(k,c){this.core.set(k*2.6,c);this.core.m.opacity=k>0?1:0;this.lamp.intensity=k*5.5;const m=Math.max(...c);this.lamp.color.setRGB(c[0]/m,c[1]/m,c[2]/m);}
 }

 /* ---------- อนุภาค: ประกาย เศษไฟ และดาวสี่แฉก ในหนึ่ง draw call ---------- */
 class Particles{
  constructor(n=260){
   this.n=n;this.p=Array.from({length:n},()=>({life:0}));this.i=0;const g=this.geo=new THREE.BufferGeometry();
   this.pos=new THREE.Float32BufferAttribute(new Float32Array(n*3),3);this.col=new THREE.Float32BufferAttribute(new Float32Array(n*4),4);g.setAttribute('position',this.pos);g.setAttribute('aC',this.col);
   this.uH={value:1};
   const m=new THREE.ShaderMaterial({uniforms:{uH:this.uH},...GLOWS,vertexShader:'attribute vec4 aC;varying vec4 vC;uniform float uH;void main(){vC=vec4(aC.rgb,floor(aC.a));vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=aC.a<=0.?0.:max(2.,fract(aC.a)*10.*uH/-p.z);}',
    fragmentShader:'varying vec4 vC;void main(){vec2 p=floor(gl_PointCoord*11.)-5.,a=abs(p);if(vC.a>1.5){if(min(a.x,a.y)>.5&&a.x+a.y>2.5)discard;float k=1.-max(a.x,a.y)/6.;gl_FragColor=vec4(vC.rgb*(.25+k*k*2.4),1.);}else{if(max(a.x,a.y)>3.5)discard;gl_FragColor=vec4(vC.rgb,1.);}}'});
   this.mesh=new THREE.Points(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=9;
  }
  emit(x,y,z,vx,vy,vz,life,size,c,star=false,g=0){const p=this.p[this.i=(this.i+1)%this.n];Object.assign(p,{x,y,z,vx,vy,vz,life,max:life,size,c,star,g});}
  burst(n,c,power=1){for(let i=0;i<n;i++){const a=Math.random()*6.283,r=Math.random()*5,v=(6+Math.random()*13)*power;this.emit(Math.cos(a)*r,5,Math.sin(a)*r*.6,Math.cos(a)*v*.55,v,Math.sin(a)*v*.4,1+Math.random()*1.4,.06+Math.random()*(i%4?.13:.34),c,i%4===0,-9);}}
  /* ประกายลอยขึ้นจากแท่นต่อเนื่อง */
  drift(dt,rate,c,star=.15){this.debt=(this.debt||0)+dt*rate;while(this.debt>1){this.debt--;const a=Math.random()*6.283,r=4+Math.random()*9;this.emit(Math.cos(a)*r,.3+Math.random(),Math.sin(a)*r*.8,(Math.random()-.5)*.6,1.6+Math.random()*2.6,(Math.random()-.5)*.6,1.6+Math.random()*2,.05+Math.random()*.08,c,Math.random()<star);}}
  step(dt){this.p.forEach((p,i)=>{if(p.life<=0)return this.col.setW(i,0);p.life-=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const k=Math.max(0,p.life/p.max),f=Math.min(1,k*2.5)*1.6;this.pos.setXYZ(i,p.x,p.y,p.z);this.col.setXYZW(i,p.c[0]*f,p.c[1]*f,p.c[2]*f,p.life>0?(p.star?2:1)+Math.min(.98,p.size):0);});this.pos.needsUpdate=this.col.needsUpdate=true;}
  clear(){for(const p of this.p)p.life=0;}
 }

 /* ---------- ทหารเด่นบนฉาก ใช้โครงพิกเซลเดียวกับในสนาม ---------- */
 class StageSoldier{
  constructor(parent){
   this.cv=document.createElement('canvas');this.cv.width=this.cv.height=CELL*HD;this.tex=toTex(this.cv);this.tex.generateMipmaps=false;this.tex.minFilter=THREE.LinearFilter;
   this.m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(0,(FEET/CELL)-.5,0),new THREE.MeshBasicMaterial({map:this.tex,alphaTest:.5,side:THREE.DoubleSide,transparent:true}));
   this.m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:this.tex,alphaTest:.5,side:THREE.DoubleSide});this.m.castShadow=true;
   this.blob=new THREE.Mesh(new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#05070c',transparent:true,opacity:.42,depthWrite:false}));parent.add(this.m,this.blob);this.key='';this.lag=Math.random()*3;
  }
  set(u,x,z,size,dir){this.u=u;this.dir=dir;this.m.position.set(x,.06,z);this.m.scale.setScalar(size);this.blob.position.set(x,.05,z);this.blob.scale.set(size*.19,1,size*.11);this.key='';}
  step(t,yaw,light){
   const f=((t+this.lag)*2.6|0)%4,k=this.u.id+'.'+f+'.'+this.dir;if(k!==this.key){this.key=k;const g=this.cv.getContext('2d');g.clearRect(0,0,CELL*HD,CELL*HD);g.drawImage(spriteHD(this.u.id,this.dir,'idle',f),0,0);this.tex.needsUpdate=true;}
   this.m.rotation.y=yaw;this.m.material.color.setRGB(2.5*light,2.38*light,2.4*light);this.m.visible=this.blob.visible=light>.02;this.m.material.opacity=Math.min(1,light*1.6);this.m.castShadow=light>.5;this.blob.material.opacity=.42*light;
  }
 }

 let S=null;
 function build(){
  const sc=new THREE.Scene(),FOG=L3('#5d668f'),VOID=L3('#05080f');sc.fog=new THREE.Fog(FOG.clone(),70,250);
  const hemi=new THREE.HemisphereLight(L3('#9fb2f0'),L3('#5c4c4a'),1.35),key=new THREE.DirectionalLight(L3('#ffd9ad'),2.6),rim=new THREE.DirectionalLight(L3('#6fa8ff'),.9);
  key.position.set(-26,44,40);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-42,right:42,top:36,bottom:-30,near:5,far:140});key.shadow.bias=-.0008;key.shadow.normalBias=.08;rim.position.set(30,18,-30);sc.add(hemi,key,key.target,rim);
  /* ฟ้ายามเย็น เมฆม่วงน้ำเงินแบบพิกเซล ดวงอาทิตย์หลังเมฆ */
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(520,200),new THREE.MeshBasicMaterial({fog:false,depthWrite:false,map:tex(520,200,(g,w,h)=>{const im=g.createImageData(w,h),P=['#2b3158','#3a4272','#4c5588','#69699a','#8e80a8','#b69cb2','#dcb9b4'].map(rgb),sx=w*.555,sy=h*.6;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=vn(x/70,y/22,60)*.6+vn(x/26,y/9,60)*.28+vn(x/9,y/4,60)*.12,d=Math.hypot(x-sx,(y-sy)*1.2);let v=y/h*.62+(c-.46)*.95+Math.max(0,1-d/95)*.42+(((x+y)&1)-.5)*.05;let p=P[clamp(Math.floor(v*P.length),0,P.length-1)];if(d<13)p=[255,246,222];else if(d<17)p=[244,214,196];const i=(y*w+x)*4;im.data[i]=p[0];im.data[i+1]=p[1];im.data[i+2]=p[2];im.data[i+3]=255;}g.putImageData(im,0,0);})}));
  sky.position.set(16,30,-190);sky.renderOrder=-5;sc.add(sky);

  const env=new THREE.Group();sc.add(env);const R=(()=>{let s=77;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})(),one=a=>a[R()*a.length|0];
  boxes(env,b=>{
   b(0,-1,-40,420,1,320,'#6b6a78~pave');
   /* แผ่นพื้นคอนกรีตรอบแท่น */
   for(let i=-7;i<8;i++)for(let j=-4;j<5;j++)if(R()<.8)b(i*7.2+(j&1)*3.4,-.9+R()*.05,j*6.4,7,.92,6.2,one(['#6f6e7d','#777585','#64636f','#7d7a86'])+'~conc');
   for(let i=0;i<90;i++){const a=R()*6.283,r=16+R()*46;b(Math.cos(a)*r+8,0,Math.sin(a)*r*.7-6,.3+R()*.8,.2+R()*.4,.3+R()*.6,one(['#5b5966','#77727a','#8b8078'])+'~conc~rock',R()*3);}
   /* ลังรอบลาน */
   const chest=(x,z,w,h,d,c,r=0,y=0)=>{b(x,y,z,w,h*.72,d,c+'~plain',r);b(x,y+h*.72,z,w*1.05,h*.28,d*1.05,c+'~plain',r);const cs=Math.cos(r),sn=Math.sin(r);for(const s of[-.3,.3])b(x+cs*w*s,y+.02,z-sn*w*s,w*.09,h*1.04,d*1.09,'#a8762c~plain',r);b(x+sn*d*.53,y+h*.52,z+cs*d*.53,w*.16,h*.22,.14,'#c9ccd0~metal',r);};
   const OL='#5f6a45',TN='#9a8160',NV='#46597c',GR='#666b74';
   for(const[x,z,w,h,d,c,r,y]of[[-14.5,2.5,4.6,3,3.2,OL,.35],[-13.2,2.2,3.6,2.4,2.8,TN,.1,3],[-12.5,9.5,5,3.2,3.4,OL,-.25],[-19.5,8.5,4.2,2.4,3,TN,.5],[-23,6.5,4.8,3,3.2,'#7d5f50',.1],[-22.5,6.5,3.6,2.2,2.6,TN,.4,3],[11.6,8.6,4,3.2,3.2,NV,-.2],[7.6,9.6,2.8,2.2,2.2,OL,.3],[10.6,-7,6.4,3.6,4,TN,.12],[10.2,-7,4.4,2.6,3,'#7d6a55',-.1,3.6],[15.6,-9,5,3,3.4,OL,.3],[-1,13,5.6,1.7,3.2,TN,.08],[4.6,13.6,3.2,1.4,2.2,GR,-.35],[-8.5,-10,6,3.8,4,OL,.2],[-9,-10,4,2.6,3,TN,-.1,3.8],[29,-7,6,3.6,4,TN,.2],[29,-7,4.6,3,3.4,'#8b6f58',-.1,3.6],[35,-3,5,3.2,3.6,OL,.2],[31.5,2.6,4,2.6,3,GR,-.3]])chest(x,z,w,h,d,c,r,y||0);
   /* ตู้สินค้า รั้วกระสอบ และคลังพัง */
   for(const[x,z,r,c,n]of[[-31,-15,.1,'#7f4a3c',2],[-20,-22,-.05,'#3f6070',1],[42,-18,.06,'#7a5a3a',2],[24,-34,0,'#44586e',1],[4,-26,.03,'#69704c',1]])for(let k=0;k<n;k++){b(x+(k?1:0),k*6,z,15,5.9,6,c+'~cont',r);for(const e of[-7.3,0,7.3])b(x+(k?1:0)+Math.cos(r)*e,k*6-.02,z-Math.sin(r)*e,.4,6,6.2,'#4d4f58~metal',r);}
   for(let i=0;i<9;i++)for(let k=0;k<3-(i%4===0?1:0);k++)b(17+i*2.3+(k&1)*1.1,k*.8,-14.5+Math.sin(i)*.4,2.3,.95,1.4,'#a4937a~cloth~bag',(R()-.5)*.15);
   for(let i=0;i<34;i++){const x=-110+i*7+R()*5,z=-84-R()*66,w=9+R()*9,h=4+R()*R()*17,c=one(['#7c7a92~facade','#85809a~conc','#6d7090~facade','#8d8297~brick']);b(x,0,z,w,h,8+R()*6,c);for(let k=0;k<4;k++)b(x+(R()-.5)*w,h-.2,z+(R()-.5)*5,1.5+R()*3,1+R()*3,1.2+R()*2,'#787590~conc');if(R()<.4){for(const s of[-1,1])b(x+s*w*.3,h,z,.4,8,.4,'#57597a~metal');b(x,h+5,z,w*.7,.4,.4,'#57597a~metal');}}
   /* โครงเหล็กหอคอยและเครน */
   for(const[x,z,h]of[[21,-62,17],[-34,-60,15],[56,-56,21],[-12,-84,17]]){for(const a of[-2,2])for(const c of[-2,2])b(x+a,0,z+c,.6,h,.6,'#4c4f68~metal');for(let y=3;y<h;y+=4){b(x,y,z+2,4.6,.4,.4,'#565a75~metal');b(x,y,z-2,4.6,.4,.4,'#565a75~metal');for(const a of[-2,2])b(x+a,y,z,.4,.4,4.6,'#565a75~metal');}b(x,h,z,6,1.2,6,'#5d5f7c~metal');b(x,h+1.2,z,3,2.4,3,'#6d6e8c~metal');}
   /* เสาธงผืนใหญ่ */
   for(const x of[23.5,43.5]){b(x,0,-30,1.1,24,1.1,'#474b60~metal');b(x,24,-30,1.7,1,1.7,'#6d7389~metal');b(x,0,-30,2.4,2,2.4,'#5b5e74~conc');}b(33.5,23.2,-30,20,.7,.7,'#474b60~metal');
  });
  const flagTex=tex(120,96,(g,w,h)=>{for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const k=.8+Math.sin(x*.12)*.12+vn(x/12,y/18,30)*.22;g.fillStyle=`rgb(${30*k|0},${52*k|0},${112*k|0})`;g.fillRect(x,y,2,2);}g.fillStyle='#101a3a';for(let i=0;i<26;i++)g.fillRect(R()*w/2*2|0,h-2-(R()*9|0),4,12);{const c=document.createElement('canvas');c.width=c.height=84;crest(c.getContext('2d'),84,0,0,['#8c9ac0','#e9f0fb']);g.drawImage(c,18,4);}});
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(18.5,15,16,6),new THREE.MeshLambertMaterial({map:flagTex,side:THREE.DoubleSide}));flag.position.set(33.5,15.4,-29.6);env.add(flag);const flag0=flag.geometry.attributes.position.array.slice();

  /* เฮลิคอปเตอร์ */
  const heli=new THREE.Group();boxes(heli,b=>{const c='#4b5568~metal';b(0,0,0,6.4,2.3,2.5,c+'~bag');b(-2.5,.2,0,2.6,1.7,2.1,'#1c2938~plain~bag');b(5.6,.9,0,6.4,.8,.7,c+'~cylx');b(8.9,.9,0,1.2,2.8,.25,c);b(.2,2.1,0,2.6,.9,1.3,c);for(const s of[-1,1]){b(0,-.75,s*1.2,5,.18,.2,'#2b3140~metal');b(-1.4,-.6,s*1.1,.16,.9,.16,'#2b3140');b(1.4,-.6,s*1.1,.16,.9,.16,'#2b3140');b(.6,.5,s*1.6,2,.6,.6,'#394154~metal~cylx');}});
  const rotor=new THREE.Group();boxes(rotor,b=>{b(0,0,0,15,.1,.55,'#20242e');b(0,0,0,.55,.1,15,'#20242e');b(0,-.6,0,.4,.7,.4,'#333a48');});rotor.position.set(.2,3.6,0);heli.add(rotor);env.add(heli);

  /* แท่นกลมพร้อมวงแหวนไฟ และฐานสี่เหลี่ยมใต้กล่อง */
  const pad=new THREE.Group();sc.add(pad);
  const disc=(r,h,y,c)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r+.35,h,48),new THREE.MeshLambertMaterial({color:L3(c)}));m.position.y=y+h/2;m.receiveShadow=true;pad.add(m);return m;};
  disc(14.2,.35,0,'#2c323d');disc(13,.3,.33,'#3a4250');
  boxes(pad,b=>{b(0,.6,0,17,.5,11.4,'#2a303a~metal');b(0,1.05,0,15.2,.45,9.8,'#3d4653~metal');for(const x of[-1,1])for(const z of[-1,1]){b(x*7.7,.62,z*5,2,.52,1.8,'#d08a22~plain');b(x*6.9,1.06,z*4.3,1.8,.5,1.6,'#e09c2c~plain');}
   for(let i=0;i<16;i++){const a=i/16*6.283+.2;b(Math.cos(a)*13.5,.3,Math.sin(a)*13.5,1.5,.5,1.1,'#4a5361~metal',-a);}});
  const ring=new Neon(CYAN),ring2=new Neon(CYAN),strip=new Neon(CYAN);
  const hoop=(n,a,b,y,seg)=>{const g=new THREE.Group();for(let i=0;i<seg;i++){const m=new THREE.Mesh(new THREE.RingGeometry(a,b,Math.max(3,64/seg|0),1,i/seg*6.283,6.283/seg*(seg>1?.86:1)),n.m);m.rotation.x=-Math.PI/2;g.add(m);}g.position.y=y;pad.add(g);return g;};
  const h1=hoop(ring,12.1,12.55,.66,8),h2_=hoop(ring2,10.9,11.05,.66,24);
  for(const s of[-1,1]){strip.box(pad,0,.86,s*5.72,3.2,.2,.08);strip.box(pad,s*8.52,.86,0,.08,.2,2.4);for(const x of[-4.6,4.6])strip.box(pad,x,1.3,s*4.92,2.2,.14,.08);}
  const cold=new THREE.PointLight(L3('#42cfff'),2.2,34,1.6);cold.position.set(6,3.5,11);pad.add(cold);

  const crate=new SupplyCrate();crate.base=1.5;const rig=new THREE.Group();rig.position.y=1.5;pad.rotation.y=rig.rotation.y=-.42;rig.add(crate.g);sc.add(rig);

  /* ลำแสง: เสาแสงขึ้นฟ้า พัดแสงหลังการ์ด และแสงวาบ */
  const beam=new Neon([1,1,1],{...GLOWS,side:THREE.DoubleSide,map:tex(8,64,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#000');q.addColorStop(.6,'#555');q.addColorStop(1,'#fff');g.fillStyle=q;g.fillRect(0,0,w,h);},{soft:true})});
  const column=new THREE.Group();[[5.6,8.5,.55],[3,5,1]].forEach(([a,b])=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(b,a,38,20,1,true),beam.m);m.position.y=24;m.scale.z=.6;column.add(m);});column.renderOrder=6;sc.add(column);
  const rays=new Neon([1,1,1],{...GLOWS,depthTest:false,map:tex(256,256,(g,w)=>{const c=w/2;for(let i=0;i<26;i++){const a=i/26*6.283+((i*7)%5)*.05,d=.035+((i*13)%7)*.012,q=g.createRadialGradient(c,c,4,c,c,c*(.65+((i*5)%4)*.11));q.addColorStop(0,'#fff');q.addColorStop(.35,'#777');q.addColorStop(1,'#000');g.fillStyle=q;g.globalCompositeOperation='lighter';g.beginPath();g.moveTo(c,c);g.arc(c,c,c,a-d,a+d);g.fill();}},{soft:true})});
  const fan=new THREE.Mesh(new THREE.PlaneGeometry(70,70),rays.m);fan.position.set(0,9,-1);fan.renderOrder=7;sc.add(fan);
  const parts=new Particles();sc.add(parts.mesh);
  const cast=[0,1,2,3].map(()=>new StageSoldier(sc));
  return{sc,hemi,key,rim,sky,env,flag,flag0,heli,rotor,h1,h2_,ring,ring2,strip,cold,crate,rig,beam,column,rays,fan,parts,cast,FOG,VOID,
   /* dark 0 = ลานกลางแจ้ง 1 = ห้องสุ่ม  col = สีแสงของระดับ */
   dark:0,hum:.6,beamK:0,rayK:0,shake:0,col:GACHA_GLOW[1],flow:4,pose:null};
 }

 /* ---------- กล้อง: ตำแหน่งพักตามสัดส่วนจอ และมุมใกล้ตอนสุ่ม ---------- */
 const tall=()=>innerWidth/innerHeight<.85;
 const homePose=()=>{const a=innerWidth/innerHeight;return tall()?{x:0,y:10.4,z:0,d:Math.max(74,41/a),yaw:0,pit:.22}:{x:8.6,y:8.2,z:0,d:Math.max(56,110/Math.max(a,1.2)),yaw:0,pit:.15};};
 const focusPose=(d,yaw,pit,y=4.5)=>({x:0,y,z:0,d:d*(tall()?Math.min(2.1,.98/(innerWidth/innerHeight)):1),yaw,pit});
 function aim(p,t){const sway=reduce||GachaStage.calm?0:1,yaw=p.yaw+Math.sin(t*.23)*.022*sway,s=S.shake*(sway?1:0),h=p.d*Math.cos(p.pit),c=V3(p.x,p.y,p.z);
  camera.clearViewOffset();camera.position.set(c.x+Math.sin(yaw)*h+(Math.random()-.5)*s,c.y+p.d*Math.sin(p.pit)+Math.sin(t*.31)*.18*sway+(Math.random()-.5)*s,c.z+Math.cos(yaw)*h);camera.fov=FOV;camera.near=4;camera.far=520;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();camera.lookAt(c);S.yaw=yaw;}
 const mixPose=(a,b,k)=>Object.fromEntries(Object.keys(a).map(q=>[q,lerp(a[q],b[q],k)]));

 /* แถวทหารเด่น: คนแรกเป็นตัวเอกยืนหน้าสุด */
 let castUnits=[];
 function setCast(list){castUnits=list;if(!S||!list.length)return;const L=tall()?[[2.4,-7.6,14.4,1],[-3.6,-9,12.2,1],[7.4,-9,12.2,1],[-7.6,-10,11.4,1]]:[[17.4,2.4,15.4,1],[10.6,-2.6,12,1],[23,-.4,13,1],[28.2,1.2,12,1]];
  S.cast.forEach((c,i)=>c.set(list[i%list.length],...L[i]));}
 function layout(){if(!S)return;setCast(castUnits);if(!run)S.pose=homePose();}

 /* ---------- ลำดับภาพ 5 ช่วง (KEYFRAME) ----------
    1 เตรียม  2 ปลดล็อกและเปิด  3 แสงตามระดับและเงาการ์ด  ช่วง 4–5 เป็นการ์ดใน gacha.js */
 let run=null;
 function summon({tier,speed=1,onShade,onReveal,sound}){
  layout();const c=S.crate,from=S.pose||homePose(),T=new Timeline(speed),gold=tier>=5,epic=tier>=4,hit=gold?3.5:epic?3.05:2.75;
  const A=focusPose(45,-.62,.26),B=focusPose(35,-.5,.34,5.5),D=focusPose(40,-.42,.2,8.5),beep=(t,k)=>T.at(t,()=>sound(k),true);
  c.reset();S.col=GACHA_GLOW[1];run=T;
  /* 1 */
  T.tween(0,.75,k=>{S.dark=k;S.pose=mixPose(from,A,k);c.power(.75*(1-k),.8*(1-k));});
  T.tween(.45,.45,k=>{S.hum=.6+k*.75;S.flow=4+k*20;});beep(0,'hum');beep(.45,'power');
  /* 2 */
  T.tween(.8,.55,k=>c.power(k,k));for(let i=0;i<4;i++)beep(.85+i*.13,'tick');
  T.tween(1.35,.2,k=>c.unlock(k),Timeline.out);beep(1.35,'lock');
  T.tween(.9,1.15,k=>{S.pose=mixPose(A,B,k);});T.at(1.35,()=>S.parts.burst(14,AMBER,.35),true);
  /* ระดับสูงไล่สีจากต่ำขึ้นไป จึงลุ้นนานกว่า */
  const steps=gold?[3,4,5]:epic?[3,4]:[tier];steps.forEach((t,i)=>{const at=1.6+i*.42;T.at(at,()=>{S.col=GACHA_GLOW[t];});beep(at,'rise'+Math.min(5,t));if(i)T.at(at,()=>S.parts.burst(16,GACHA_GLOW[t],.55),true);});
  T.tween(1.55,hit-1.55-.35,k=>{c.open(k*.16);c.glow(.15+k*.5,S.col);S.shake=k*(gold?.22:epic?.14:.06);});
  /* 3 */
  T.at(hit-.35,()=>sound('burst'+tier),true);
  T.tween(hit-.35,.5,k=>{c.open(.16+k*.84);c.glow(.65+k*.5,S.col);S.beamK=k*(.35+tier*.13);S.rayK=k*(.25+tier*.16);S.shake=(1-k)*(gold?.5:.2);},Timeline.back);
  T.at(hit-.3,()=>S.parts.burst(24+tier*14,S.col,.65+tier*.09),true);if(gold)T.at(hit+.15,()=>S.parts.burst(60,S.col,1.2),true);
  T.tween(hit-.35,.95,k=>{S.pose=mixPose(B,D,k);});T.at(hit-.12,onShade);
  T.tween(hit+.45,.4,k=>{S.beamK=lerp(.35+tier*.13,.3,k);S.rayK=lerp(.25+tier*.16,.3+tier*.07,k);});
  T.at(hit+.42,onReveal);return T;
 }
 /* เปลี่ยนสีฉากตามการ์ดใบที่กำลังแสดง */
 function tint(tier,burst){if(!S)return;S.col=GACHA_GLOW[tier];S.crate.glow(1.05,S.col);S.rayK=.3+tier*.07;S.beamK=.2+tier*.05;if(burst)S.parts.burst(10+tier*8,S.col,.5+tier*.08);}
 /* ช่วง 5: แสงหรี่เหลือประกายลอย */
 function calmDown(){if(!S)return;const T=new Timeline(),a=S.beamK,b=S.rayK,g=S.pose;run=T;T.tween(0,.5,k=>{S.beamK=a*(1-k);S.rayK=lerp(b,.12,k);S.crate.glow(lerp(1.05,.35,k),S.col);S.pose=mixPose(g,focusPose(46,-.42,.24,6),k);S.shake=0;});}
 function home(){if(!S)return;const T=new Timeline(),g=S.pose,d=S.dark,o=S.crate.k,a=S.rayK,b=S.beamK;run=T;T.tween(0,reduce||GachaStage.calm?0:.6,k=>{S.pose=mixPose(g,homePose(),k);S.dark=d*(1-k);S.hum=lerp(S.hum,.6,k);S.flow=4;S.crate.open(o*(1-k));S.crate.unlock(1-k);S.rayK=a*(1-k);S.beamK=b*(1-k);S.shake=0;S.crate.glow(1-k,S.col);S.crate.power(.75,.8);});T.ended.then(()=>{if(run===T){S.crate.reset();run=null;S.pose=homePose();}});}

 let t=0;
 function render(dt){
  if(!S){S=build();S.pose=homePose();setCast(castUnits);}
  const still=reduce||GachaStage.calm;if(!still)t+=dt;if(!reduce)U.uTime.value+=dt;if(run)run.step(dt);if(!S.pose)S.pose=homePose();
  const d=S.dark,L=1-d;
  S.hemi.intensity=1.35-d*.85;S.key.intensity=2.6-d*1.75;S.rim.intensity=.9+d*.5;S.sc.fog.color.copy(S.FOG).lerp(S.VOID,d);S.sc.fog.near=lerp(70,34,d);S.sc.fog.far=lerp(250,92,d);S.sky.material.color.setScalar(1.35*L*L+.012);
  S.ring.set(S.hum*(1+Math.sin(t*2.4)*.1));S.ring2.set(S.hum*.7);S.strip.set(S.hum*.9);S.cold.intensity=1.2+S.hum*1.5;S.h1.rotation.y=t*.12;S.h2_.rotation.y=-t*.2;
  S.beam.set(S.beamK,S.col);S.column.visible=S.beamK>.01;S.rays.set(S.rayK*1.25,S.col);S.fan.visible=S.rayK>.01;S.fan.rotation.z=t*.1;
  aim(S.pose,t);S.fan.quaternion.copy(camera.quaternion);S.fan.rotateZ(t*.09);
  S.cast.forEach(c=>c.u&&c.step(t,S.yaw,Math.max(0,1-d*1.5)));
  S.heli.visible=S.flag.visible=d<.95;S.heli.position.set((tall()?4:9)+Math.sin(t*.35)*1.6,(tall()?30:15.6)+Math.sin(t*.9)*.5,-34);S.heli.rotation.y=.35+Math.sin(t*.35)*.08;S.rotor.rotation.y=t*26;
  if(!still){const p=S.flag.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=S.flag0[i*3],y=S.flag0[i*3+1];p.setZ(i,Math.sin(t*2+x*.42+y*.12)*(8-y)*.055);}p.needsUpdate=true;S.flag.geometry.computeVertexNormals();
   S.parts.drift(dt,S.flow*(d>.5?1.4:1),S.rayK>.05?S.col:CYAN,.2);}
  S.parts.uH.value=renderer.domElement.height;S.parts.step(dt);
  U.uShadow.value=null;pipeline.run(S.pose.d,lerp(.55,.25,d),S.sc);
 }
 /* kit = ชิ้นส่วนที่ฉากอื่นใช้ซ้ำ (js/lobby.js, js/rank-scene.js) */
 return{kit:{boxes,Neon,tex,crest,Particles,StageSoldier,GLOWS},render,layout,setCast,summon,tint,calmDown,home,calm:false,get running(){return run;},stop(){if(run)run.finish();},get info(){return S;}};
})();
addEventListener('resize',()=>GachaStage.layout());
