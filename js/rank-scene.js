'use strict';
/* ฉากเลื่อนยศ 9 ช่วง: ห้องบัญชาการ → ตราเดิมบนแท่น → พลังปะทุ → ประกอบชิ้นส่วนใหม่ → ทะยาน → ปลดล็อก → ยศใหม่ → รางวัล → สถานะล่าสุด
   ตราเป็นชิ้นพิกเซล 2D จาก RankArt ชุดเดียวกับในหน้าจอ ใช้ renderer กล้อง และ pipeline เดียวกับเกม
   ห้องสร้างครั้งเดียวแล้วเก็บไว้ ส่วนตราสร้างต่อรอบและ dispose เมื่อปิด */
const Promotion=(()=>{
 const{boxes,Neon,tex,crest,Particles,StageSoldier,GLOWS}=GachaStage.kit,root=$('promo'),lerp=(a,b,k)=>a+(b-a)*k,BLUE=[.12,.8,2.1],GOLD=[1.6,.95,.25],SIZE=.082,HOME_Y=7.4;
 const lin=(hex,k=1)=>{const c=L3(hex);return[c.r*k,c.g*k,c.b*k];};
 let S=null,run=null,job=null;

 /* ---------- ห้องบัญชาการ ---------- */
 function build(){
  const sc=new THREE.Scene();sc.background=L3('#06090e');sc.fog=new THREE.Fog(L3('#070b12'),46,120);
  const hemi=new THREE.HemisphereLight(L3('#7f9fd8'),L3('#1c1a20'),.5),key=new THREE.DirectionalLight(L3('#cfe2ff'),.8);key.position.set(-18,40,30);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-30,right:30,top:30,bottom:-20,near:5,far:110});key.shadow.bias=-.001;key.shadow.normalBias=.08;sc.add(hemi,key,key.target);
  const env=new THREE.Group();sc.add(env);const D='#2b323c~metal',M='#3f4853~metal',K='#171b21~metal',Y='#c9861f~plain';
  boxes(env,b=>{
   b(0,-1,-6,150,1,110,'#20262e~metal');
   for(let i=-6;i<7;i++)for(let j=-5;j<4;j++)b(i*7.2,-.95,j*7.2,7,1,7,(i+j)&1?'#39414b~metal':'#313942~metal');
   b(0,0,-36,150,34,2,'#262d36~metal');for(let i=-7;i<8;i++){b(i*9,0,-34.6,1.4,34,1.2,M);b(i*9,15,-34.8,8,.5,.8,K);}
   for(const s of[-1,1]){b(s*46,0,-8,2,34,60,'#232a33~metal');for(let k=0;k<5;k++)b(s*44.6,0,-32+k*11,1.2,34,1.4,M);}
   for(let k=0;k<4;k++)b(0,25,-28+k*10,100,1.2,1.4,K);
   /* แถวแผงควบคุมและตู้เครื่อง */
   for(const s of[-1,1]){for(let k=0;k<3;k++){const x=s*(17+k*7.4),z=-22+k*2.2;b(x,0,z,6.6,2.6,3.2,D);b(x,2.6,z-.5,6.6,.5,2.2,M);b(x,3,z-1.4,6.2,2.8,.5,K);b(x,.4,z+1.62,5.4,.35,.1,Y);}
    b(s*33,0,-29,6,9,5,D);b(s*33,9,-29,6.4,.6,5.4,M);b(s*24.5,0,-30.5,5,6.5,4,'#59643f~plain');b(s*24.5,4.6,-30.5,5.3,.5,4.3,M);b(s*30,0,3,4.4,3,3.4,'#59643f~plain',s*.3);b(s*30,3,3,3.4,2.2,2.8,'#8b7550~plain',s*.1);}
   /* แท่น: แปดเหลี่ยมซ้อนชั้น ขอบเหลืองดำ */
   for(const[r,h,y,c]of[[11,.6,0,K],[9.4,.6,.6,D],[6.6,.5,1.2,M]]){b(0,y,0,r*2,h,r*.83,c);b(0,y,0,r*.83,h,r*2,c);b(0,y+.004,0,r*1.63,h,r*1.63,c,Math.PI/4*0);}
   for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;b(Math.cos(a)*10.4,.6,Math.sin(a)*10.4,2.4,.7,1.1,Y,-a+Math.PI/2);b(Math.cos(a)*8.3,1.2,Math.sin(a)*8.3,1.1,1.5,1.1,M,-a);}
  });
  /* จอผนังแสดงแผนที่ เส้นกริดและเส้นชั้นความสูง */
  const lines=(w,h,seed)=>tex(w,h,g=>{g.fillStyle='#000';g.fillRect(0,0,w,h);g.fillStyle='#16303c';for(let x=0;x<w;x+=16)g.fillRect(x,0,1,h);for(let y=0;y<h;y+=16)g.fillRect(0,y,w,1);const f=(x,y)=>vn(x/34,y/34,seed)*.7+vn(x/13,y/13,seed)*.3;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=f(x,y)*9|0;if(a!==(f(x+1,y)*9|0)||a!==(f(x,y+1)*9|0)){g.fillStyle=a>5?'#e8ffff':'#6fb6c8';g.fillRect(x,y,1,1);}}});
  const wall=new Neon(BLUE,{map:lines(192,96,40)}),desk=new Neon(BLUE,{map:lines(64,32,8)});
  for(const[x,y,w,h]of[[0,15,26,12],[-23,14,14,8.4],[23,14,14,8.4]]){boxes(env,b=>{b(x,y-h/2-.5,-34.2,w+1.2,h+1,.8,K);});const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),wall.m);m.position.set(x,y,-33.7);env.add(m);}
  for(const s of[-1,1])for(let k=0;k<3;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(5.6,2.3),desk.m);m.position.set(s*(17+k*7.4),4.4,-23.1+k*2.2);env.add(m);}
  /* ธงประจำกองทัพสองข้าง */
  const flag=tex(96,160,(g,w,h)=>{for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const k=.75+Math.sin(x*.16)*.12+vn(x/12,y/18,30)*.2;g.fillStyle=`rgb(${24*k|0},${56*k|0},${122*k|0})`;g.fillRect(x,y,2,2);}g.fillStyle='#c79a3d';g.fillRect(0,0,w,5);g.fillRect(0,h-6,w,6);const c=document.createElement('canvas');c.width=c.height=72;crest(c.getContext('2d'),72,0,0,['#8c9ac0','#e9f0fb']);g.drawImage(c,12,40);});
  for(const s of[-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(7,12),new THREE.MeshLambertMaterial({map:flag}));m.position.set(s*37.5,17,-33.4);env.add(m);}
  /* ไฟเส้นบนแท่น เพดาน และวงแหวนพลัง */
  const strip=new Neon(BLUE),lamp=new Neon([1.1,1.25,1.5]);for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8,m=strip.box(sc,Math.cos(a)*8.9,2,Math.sin(a)*8.9,.5,.9,.12);m.rotation.y=-a+Math.PI/2;}
  for(const s of[-1,1])for(let k=0;k<3;k++)lamp.box(sc,s*15,24.6,-26+k*10,9,.25,.6);
  const loop=(n,a,b,y)=>{const m=new THREE.Mesh(new THREE.RingGeometry(a,b,64),n.m);m.rotation.x=-Math.PI/2;m.position.y=y;sc.add(m);return m;};loop(strip,5.9,6.2,1.76);loop(strip,3.4,3.52,1.76);
  const waves=[0,1,2].map(()=>{const n=new Neon(BLUE,{...GLOWS,side:THREE.DoubleSide});return{n,m:loop(n,6.6,7,2)};});
  /* แผนที่โฮโลแกรมเหนือแท่น */
  const holo=new Neon(BLUE,{...GLOWS,side:THREE.DoubleSide,map:lines(128,128,21)}),table=new THREE.Group(),map=new THREE.Mesh(new THREE.PlaneGeometry(12,12),holo.m);map.rotation.x=-Math.PI/2;table.add(map);for(let i=0;i<16;i++){const x=(i%4-1.5)*2.7,z=((i>>2)-1.5)*2.7,h=.3+h2(i,7)*1.9;holo.box(table,x+h2(i,1)-.5,h/2,z+h2(i,2)-.5,.7,h,.7);}table.position.y=3;sc.add(table);
  /* ลำแสงและพัดแสง */
  const beam=new Neon(GOLD,{...GLOWS,side:THREE.DoubleSide,map:tex(64,64,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const e=Math.max(0,1-Math.abs(x-w/2+.5)/(w/2)),v=255*(e*e*.75+Math.pow(e,8)*.5)*(.15+.85*y/h)*Math.min(1,(h-1-y)/4),i=(y*w+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}g.putImageData(im,0,0);},{soft:true})}),column=new THREE.Mesh(new THREE.PlaneGeometry(17,30),beam.m);column.position.set(0,16.8,-2);column.renderOrder=6;sc.add(column);
  const rays=new Neon(GOLD,{...GLOWS,map:tex(256,256,(g,w)=>{const c=w/2;for(let i=0;i<22;i++){const a=i/22*6.283+((i*7)%5)*.05,d=.03+((i*13)%7)*.013,q=g.createRadialGradient(c,c,4,c,c,c*(.65+((i*5)%4)*.11));q.addColorStop(0,'#fff');q.addColorStop(.35,'#666');q.addColorStop(1,'#000');g.fillStyle=q;g.globalCompositeOperation='lighter';g.beginPath();g.moveTo(c,c);g.arc(c,c,c,a-d,a+d);g.fill();}},{soft:true})}),fan=new THREE.Mesh(new THREE.PlaneGeometry(46,46),rays.m);fan.renderOrder=1;sc.add(fan);
  const spot=new THREE.PointLight('#ffffff',0,60,1.4);spot.position.set(0,9,8);const under=new THREE.PointLight(L3('#42cfff'),0,34,1.5);under.position.set(0,3,4);sc.add(spot,under);
  const parts=new Particles(300);sc.add(parts.mesh);const cast=[0,1].map(()=>new StageSoldier(sc));
  return{sc,hemi,key,wall,desk,strip,lamp,waves,holo,table,beam,column,rays,fan,spot,under,parts,cast};
 }

 /* ---------- ตราพิกเซล 2D ---------- */
 /* แต่ละแผ่นเป็นป้ายพิกเซลหันเข้ากล้องแบบเดียวกับทหาร ครบทุกชิ้นแล้วสลับเป็นภาพเต็มใบซึ่งมีเงารอยต่อ */
 const{N,SPAN}=RankArt,WIDE=SPAN*SIZE,LIT=2.3;
 const flat=(cv,o={})=>{const t=toTex(cv);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.4,fog:false,...o}));};
 /* ตัดขอบว่าง คืนภาพและจุดกลางของชิ้นในหน่วยฉาก */
 function crop(cv){const D=cv.getContext('2d').getImageData(0,0,N,N).data;let x0=N,x1=0,y0=N,y1=0;for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(D[(y*N+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);}
  const c=document.createElement('canvas');c.width=x1-x0;c.height=y1-y0;c.getContext('2d').drawImage(cv,-x0,-y0);const u=WIDE/N;return{c,w:c.width*u,h:c.height*u,x:((x0+x1)/2-N/2)*u,y:(N/2-(y0+y1)/2)*u};}
 function medal(i){
  const g=new THREE.Group(),all=RankArt.sheet(i),parts=RankArt.plates(i).map((q,n)=>{
   const k=crop(RankArt.pixels([q],i)),e=flat(k.c),a=h2(n,i+3)*6.283;e.userData={w:k.w,h:k.h};g.add(e);
   return{e,dark:q.m==='d',home:new THREE.Vector3(k.x,k.y,n*.012),far:new THREE.Vector3(k.x*2.6+Math.cos(a)*5,k.y*1.7+Math.sin(a)*4,1+h2(n,9)*5),turn:Math.round((h2(n,1)-.5)*8)*Math.PI/4,wing:q.z===0?Math.sign(k.x):0};});
  const whole=flat(all);whole.scale.set(WIDE,WIDE,1);whole.position.z=.6;whole.visible=false;g.add(whole);
  /* แสงวิ่งผ่านตรา: แถบเฉียงกว้างไม่กี่พิกเซล ตัดด้วยรูปตรา */
  const cv=document.createElement('canvas');cv.width=cv.height=N;const shine=flat(cv,{...GLOWS,alphaTest:0,opacity:.85});shine.scale.copy(whole.scale);shine.position.z=.65;g.add(shine);let last=-1;
  const every=[...parts.map(p=>p.e),whole,shine],tint=(m,k,c)=>m.material.color.setRGB(LIT+c[0]*k*2,LIT+c[1]*k*2,LIT+c[2]*k*2);
  const M={g,parts,i,every,
   /* k ต่อชิ้น: 0 = เข้าที่ 1 = กระจาย หมุนทีละ 45 องศาให้คงความเป็นพิกเซล */
   part(p,k,s=1){p.e.position.lerpVectors(p.home,p.far,k);p.e.rotation.z=Math.round(p.turn*k/(Math.PI/8))*Math.PI/8;M.size(p,s);},
   size(p,sx,sy=sx){p.e.scale.set(Math.max(.001,p.e.userData.w*sx),Math.max(.001,p.e.userData.h*sy),1);},
   join(on){whole.visible=on;for(const p of parts)p.e.visible=!on;},
   heat(k,c){for(const p of parts)tint(p.e,p.dark?0:k,c);tint(whole,k,c);},
   gleam(t){const x=whole.visible?Math.floor((t%3.2)*62)-14:-99;shine.visible=x>-14&&x<N*2;if(!shine.visible||x===last)return;last=x;const q=cv.getContext('2d');q.globalCompositeOperation='source-over';q.clearRect(0,0,N,N);q.fillStyle='#fff';for(let y=0;y<N;y++){q.fillRect(x-y,y,5,1);q.fillRect(x-y+7,y,2,1);}q.globalCompositeOperation='destination-in';q.drawImage(all,0,0);shine.material.map.needsUpdate=true;},
   free(){S.sc.remove(g);for(const e of every){e.geometry.dispose();e.material.map.dispose();e.material.dispose();}}};
  g.position.y=HOME_Y;for(const p of parts)M.part(p,0);M.heat(0,GOLD);return M;
 }

 /* ---------- กล้อง ---------- */
 const wide=()=>innerWidth/innerHeight>=1,pose=(y,d,yaw,pit,sx=0,sy=0)=>({y,d:d*(wide()?1:Math.min(2.2,.95/(innerWidth/innerHeight))),yaw,pit,sx,sy});
 const mix_=(a,b,k)=>Object.fromEntries(Object.keys(a).map(q=>[q,lerp(a[q],b[q],k)]));
 const FAR=()=>pose(8,64,-.42,.3),ON=()=>pose(6.9,40,-.24,.13),NEAR=()=>pose(HOME_Y,33,.12,.05),UP=()=>pose(9.6,38,0,-.02,0,wide()?.07:.02),END=()=>wide()?pose(9.6,40,0,.03,.24,0):pose(9.6,40,0,.03,0,innerHeight<720?.29:.27);
 function aim(p,t){const sway=job.still?0:1,yaw=p.yaw+Math.sin(t*.4)*.03*sway,h=p.d*Math.cos(p.pit),s=job.shake*sway,W_=innerWidth,H=innerHeight;
  camera.position.set(Math.sin(yaw)*h+(Math.random()-.5)*s,p.y+p.d*Math.sin(p.pit)+(Math.random()-.5)*s,Math.cos(yaw)*h);camera.fov=FOV;camera.near=4;camera.far=260;camera.aspect=W_/H;camera.setViewOffset(W_,H,p.sx*W_,p.sy*H,W_,H);camera.updateProjectionMatrix();camera.lookAt(0,p.y,0);job.yaw=yaw;}

 /* ---------- ชั้นข้อความ ---------- */
 function layer(from,to,replay){
  const s=Account.state(),r=s.rank,k=RankCore.at(to),st=RankCore.stats(r),{fmt}=GachaUI,gifts=RankCore.rewardsAt(from,to),div=k.div;RankUI.colors(root,k.c);
  const cap=el('p','pcap',el('small','','ยศเดิม'),el('b','',from<0?'ยังไม่จัดอันดับ':RankCore.at(from).n)),shout=el('div','pshout',el('b','',from<0?'PLACEMENT COMPLETE':'PROMOTION UNLOCKED'),el('span','',from<0?'จัดอันดับครบแล้ว':'ปลดล็อกยศใหม่'));
  const art=x=>x.kind==='frame'?RankUI.avatar({...s.look,frame:x.id},'big'):x.kind==='banner'?RankUI.strip(x.id,'show'):RankUI.emblem(x.div*3+2,'mid fx');
  /* ข้ามหลายชั้นได้ของหลายชิ้น แสดงเฉพาะของชั้นสูงสุด ที่เหลือบอกจำนวน */
  const top=gifts.filter(x=>x.div===div),more=gifts.length-top.length,cell=(v,n)=>el('div','',el('b','num',v),el('small','',n));
  const ok=el('button','btn gold',icon('check'),el('span','','ตกลง'));ok.onclick=close;
  const box=el('div','pend',el('div','pname',el('em','',from<0?'NEW RANK':'RANK UP!'),el('h2','',k.n),el('small','',k.th),el('span','pips',...[0,1,2].map(i=>icon('star',i<=k.sub?'on':'')))),
   gifts.length?el('div','pgifts',el('small','','ของตกแต่งที่ปลดล็อก'),el('div','',...top.map(x=>el('div','rgift',art(x),el('b','',x.n)))),more>0&&el('small','',`และอีก ${more} ชิ้นจากชั้นที่ผ่านมา ดูในหน้ารางวัลแรงค์`)):null,
   el('div','pstat',replay&&el('small','','สถานะตอนนี้'),RankUI.progress(r),el('div','rcells',cell(st.rate===null?'–':st.rate+'%','อัตราชนะ'),cell(fmt(st.all),'แมตช์'),cell(fmt(r.w),'ชนะ')),r.shield>0&&el('small','rshield',icon('shield'),`กันตกขั้นอีก ${r.shield} นัด`),ok));
  const skip=el('button','btn sm pskip',icon('fast'),el('span','','ข้าม'));skip.onclick=()=>finish();
  root.replaceChildren(el('i','pbar'),cap,shout,box,skip);root.classList.remove('done');return{cap,shout,name:box.querySelector('.pname'),gifts:box.querySelector('.pgifts'),stat:box.querySelector('.pstat'),skip,ok};
 }

 /* ---------- ลำดับภาพ ---------- */
 const snd=k=>GachaUI.sound(k);
 function play(from,to,replay=false){
  if(!Number.isInteger(to)||to<0||active())return;if(!S)S=build();const C=lin(RankCore.at(to).c[1]),hot=C.map(v=>v/Math.max(...C)*1.5),A=medal(from),B=medal(to),ui=layer(from,to,replay),still=reduce||GachaUI.O.calm,P=S.parts,T=new Timeline();
  job={A,B,ui,still,replay,shake:0,t:0,yaw:0,pose:FAR(),end:false,spin:0,blue:.25,room:.35,holo:1,beam:0,rays:0,col:BLUE,aura:0,at:0,flow:2,waveK:0,seen:false};run=T;const J=job;
  P.clear();S.sc.add(A.g,B.g);A.join(true);for(const p of B.parts)B.part(p,1,0);A.g.visible=B.g.visible=false;
  const u=GachaCore.avatarOf(Account.state().look),v=UNITS.find(x=>x.tier===1&&x.team!==u.team&&x.kind!==u.kind);S.cast[0].set(u,-13.5,-1.5,9.6,1);S.cast[1].set(v,13.5,-1.5,9.6,7);
  const on=e=>()=>e&&e.classList.add('on'),off=e=>()=>e.classList.remove('on'),beep=(t,k)=>T.at(t,()=>snd(k),true),burst=(n,c,pw,y=HOME_Y)=>{for(let i=0;i<n;i++){const a=Math.random()*6.283,b=Math.random()*2-1,q=Math.sqrt(1-b*b),w=(5+Math.random()*12)*pw;P.emit(0,y,0,Math.cos(a)*q*w,b*w+2,Math.sin(a)*q*w,.7+Math.random()*1.1,.05+Math.random()*(i%4?.12:.3),c,i%4===0,-6);}};
  /* 1 ห้องบัญชาการและแผนที่โฮโลแกรม */
  beep(0,'hum');T.tween(0,1.5,k=>{J.pose=mix_(FAR(),ON(),k);J.room=lerp(.35,.8,k);});
  /* 2 ตราเดิมลอยขึ้นบนแท่นไฟน้ำเงิน */
  T.at(1,()=>{A.g.visible=true;});beep(1,'power');T.tween(1,.5,k=>{J.holo=1-k;});T.tween(1,.75,k=>{A.g.scale.setScalar(Math.max(.01,k));A.g.position.y=lerp(3,HOME_Y,k);J.blue=lerp(.25,.9,k);},Timeline.out);T.at(1.25,on(ui.cap));
  /* 3 พลังปะทุ วงแหวนและเศษโลหะ */
  T.at(2.3,()=>A.join(false));T.at(2.35,off(ui.cap));beep(2.35,'rise3');beep(2.8,'rise4');T.tween(2.3,1.15,k=>{J.pose=mix_(ON(),NEAR(),k);J.waveK=k;J.shake=k*.28;J.blue=.9+k*.9;J.flow=2+k*50;A.heat(k*k*.9,[.1,.55,1.3]);for(const p of A.parts)A.part(p,k*k*.13);J.room=lerp(.8,.35,k);});
  beep(3.45,'burst2');T.at(3.45,()=>burst(46,BLUE,1),true);T.tween(3.45,.55,k=>{for(const p of A.parts)A.part(p,.13+k*1.25,1-k);J.shake=.5*(1-k);J.waveK=1+k;},Timeline.out);T.at(4,()=>{A.g.visible=false;J.waveK=0;J.shake=0;});
  /* 4 ชิ้นส่วนใหม่บินเข้าประกอบเรียงจากหลังไปหน้า ปีกรอช่วงที่ 5 */
  T.at(3.7,()=>{B.g.visible=true;J.col=hot;J.flow=24;});const body=B.parts.filter(p=>!p.wing),step=1/Math.max(1,body.length);body.forEach((p,n)=>{T.tween(3.7+n*step,.55,k=>B.part(p,1-k,Math.min(1,k*1.6)),Timeline.out);});for(let i=0;i<4;i++)beep(4.15+i*.28,'tick');
  T.tween(3.7,1.6,k=>{B.heat((1-k)*.7,hot);J.blue=lerp(1.8,.5,k);J.aura=k;});beep(5.25,'lock');T.at(5.3,()=>burst(20,GOLD,.6),true);
  /* 5 ทะยานขึ้นพร้อมกางปีก */
  T.tween(5.3,.9,k=>{B.g.position.y=lerp(HOME_Y,10,k);J.pose=mix_(NEAR(),UP(),k);J.beam=k*.55;J.rays=k*.8;J.room=lerp(.35,.6,k);});
  for(const p of B.parts)if(p.wing)T.tween(5.35,.7,k=>{p.e.position.set(p.home.x*lerp(.4,1,k),lerp(p.home.y-1.4,p.home.y,k),p.home.z);p.e.rotation.z=0;B.size(p,Math.min(1.1,k),lerp(.5,1,k));},Timeline.back);
  T.at(6.1,()=>B.join(true));beep(5.35,'rise5');beep(6,to>=18?'burst5':'burst4');T.at(6,()=>burst(80,hot,1.1,10),true);T.tween(6,.5,k=>{J.shake=.35*(1-k);J.beam=lerp(.9,.35,k);J.rays=lerp(1.2,.6,k);});
  /* 6 ปลดล็อก */
  T.at(6.05,on(ui.shout));T.at(7.35,off(ui.shout));
  /* 7 ยศใหม่ */
  T.tween(7.35,.8,k=>{J.pose=mix_(UP(),END(),k);J.beam=lerp(.35,.16,k);J.rays=lerp(.6,.38,k);J.flow=lerp(24,7,k);J.end=k===1;});T.at(7.7,on(ui.name));beep(7.7,'result');
  /* 8 รางวัล 9 สถานะล่าสุด */
  let z=8.7;if(ui.gifts){T.at(z,on(ui.gifts));beep(z,'card');z+=1.1;}T.at(z,on(ui.stat));beep(z,'card');T.at(z+.35,()=>{ui.skip.hidden=true;root.classList.add('done');ui.ok.focus({preventScroll:true});});
  T.ended.then(()=>{if(job===J)J.seen=true;if(job===J&&!replay)Account.request('rankseen').catch(()=>{});});
  open_('promo');if(still)finish();
 }
 const active=()=>nav[nav.length-1]==='promo';
 function finish(){if(run)run.finish();if(job){for(const p of job.B.parts)job.B.part(p,0);job.B.join(true);job.shake=job.waveK=0;}}
 function free(){if(!job)return;run=null;job.A.free();job.B.free();job=null;root.replaceChildren();camera.clearViewOffset();}
 function close(){if(!active())return;free();back();}

 function frame(dt){
  if(!job)return;const J=job;if(!J.still)J.t+=dt;if(!reduce)U.uTime.value+=dt;if(run)run.step(dt);if(J.end)J.pose=END();const t=J.t,p=J.pose;
  S.hemi.intensity=.5+J.room*1.5;S.key.intensity=.4+J.room*1.9;S.wall.set(.16+J.room*.42);S.desk.set(.3+J.room*.6);S.lamp.set(.3+J.room*1.1);S.strip.set(J.blue*(1+Math.sin(t*5)*.06),J.aura>.6?J.col:BLUE);
  S.table.visible=J.holo>.01;S.holo.set(J.holo*.75);S.table.rotation.y=t*.25;
  S.waves.forEach((w,i)=>{const k=J.waveK?(J.waveK*2.2+i/3)%1:0;w.m.visible=k>0;w.m.position.y=2+k*10;w.m.scale.setScalar(.7+Math.sin(k*3.14)*.35);w.n.set((1-k)*1.5);});
  S.beam.set(J.beam,J.col);S.column.visible=J.beam>.01;S.rays.set(J.rays*.8,J.col);S.fan.visible=J.rays>.01;S.spot.intensity=1.2+J.aura*2.2;S.spot.color.setRGB(...(J.aura>.3?J.col.map(v=>v*.35+.6):[.6,.85,1.2]));S.under.intensity=J.blue*2.4;
  aim(p,t);const sway=J.still?0:1;for(const m of[J.A,J.B]){m.g.quaternion.copy(camera.quaternion);if(!J.still)m.gleam(t);else m.gleam(0);}J.B.g.position.y+=J.end?Math.sin(t*1.6)*.006*sway:0;
  S.column.rotation.y=J.yaw;S.fan.position.set(0,J.B.g.position.y,-3);S.fan.quaternion.copy(camera.quaternion);S.fan.rotateZ(t*.07);S.cast.forEach(c=>c.step(t,J.yaw,.25+J.room*.5));
  if(!J.still)S.parts.drift(dt,J.flow,J.aura>.2?J.col:BLUE,.2);S.parts.uH.value=renderer.domElement.height;S.parts.step(dt);
  U.uShadow.value=null;pipeline.run(p.d,.45,S.sc);
 }
 return{play,active,frame,
  /* Escape: ข้ามไปหน้าสุดท้ายก่อน กดอีกครั้งจึงปิด */
  escape(){if(!active())return false;if(run&&!run.over)finish();else close();return true;},
  /* เจอคู่ระหว่างดู: เก็บของแล้วให้หน้าจัดทัพขึ้นแทน ถ้ายังดูไม่จบจะค้างไว้ในกล่องข้อความ */
  quit(){if(active()){free();nav.pop();}},get job(){return job;}};
})();
