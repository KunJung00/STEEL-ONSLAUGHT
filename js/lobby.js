'use strict';
/* ฉากหลังหน้าเมนู: ฐานทัพกลางทะเลทราย กองบัญชาการ โรงนอน หอคอย โรงเก็บ ยานพาหนะ เฮลิคอปเตอร์ และธง
   อยู่ใน scene เดียวกับสนามรบแต่แสดงเฉพาะตอน homeOn ทหารในฉากใช้ director ตัวเดียวกับช่วงเตรียมรบ
   สร้างครั้งเดียวตอนเปิดเมนูครั้งแรกแล้วเก็บไว้ จึงไม่ต้อง dispose พิกัด [x, z] ของฉาก กล้องอยู่ด้าน +z */
const Lobby=(()=>{
 const{boxes}=GachaStage.kit;
 const CRATES=[[-12,-8],[-9.6,-9],[17,-3]];
 /* สิ่งกีดขวางในพิกัดแผนที่ [x0, x1, y0, y1] */
 const rect=(x,z,w,d)=>[60+x-w/2,60+x+w/2,90-z-d/2,90-z+d/2],blocks=[rect(4,-46,46,18),rect(-27,-24,8,8),rect(27,-14,11,10),rect(-29,-9,8,8),rect(0,33,90,6),rect(40,-16,14,26)];
 const open=(x,y)=>x>31&&x<87&&y>65&&y<115&&!blocks.some(r=>inR(x,y,r,.9));
 const dist=()=>camera.aspect<1?Math.min(170,110/Math.max(.45,camera.aspect)*.72):104;
 let S=null,was=false;

 function build(){
  const g=new THREE.Group(),live=new THREE.Group(),C='#b3aa98~conc',D='#8b8474~conc',ST='#59606a~metal',OL='#66703f',extra=[];
  const list=SCENERY.compose('desert',({R,B,raw,put,house,sub,windows,dish,heli,hangar})=>{
   /* พื้นทราย ลานคอนกรีต และทางรถ */
   raw(0,-1.02,-40,1400,1,1400,'#d3b28a~sand');
   for(let i=-5;i<6;i++)for(let j=-6;j<4;j++){if(R()<.1)continue;raw(i*8.1,-.96+R()*.03,j*8.1,8,1,8,['#b9ab92','#b0a28a','#c0b299','#a99c86'][R()*4|0]+'~conc');}
   raw(0,-.93,-27,170,1,9,'#8d8372~asphalt');for(let i=-9;i<10;i++)raw(i*9,-.9,-27,3.4,1,.35,'#e2c25a~plain');
   for(let i=0;i<150;i++){const a=R()*6.283,r=52+R()*70,s=.4+R()*1.6;if(Math.sin(a)*r*.8>4)continue;raw(Math.cos(a)*r,-.1,Math.sin(a)*r*.8-34,s*1.3,s*.7,s,['#b0704c','#94593c','#cc9168'][i%3]+'~rock~rock',R()*3);}
   for(let i=0;i<34;i++){const x=(R()-.5)*190,z=-62-R()*60,s=1.6+R()*1.8;for(let k=0;k<2;k++)raw(x+R()*2,0,z+R()*2,s*1.3,s*.8,s,['#9a9450','#ab9458','#838a48'][i%3]+'~leaf~leaf',R()*3);}

   /* กองบัญชาการ */
   house(4,-46,42,14,0,6.2,'#c9b592','#8d857a',{parapet:1,tile:'adobe',kit:2,chip:0,door:0,win:{broken:0,awn:.12}});
   {const H=B(4,-47),U=sub(H,0,6.2,0);U(0,0,0,24,4.4,10,'#bba783~adobe');U(0,4.4,0,25,.4,11,C);windows({w:24,d:10},R,U,4.2,4,{y0:1,wh:2,broken:0,awn:0});for(const x of[-11.6,11.6])U(x,0,4.8,1.2,4.8,1.2,C);
    U(0,4.8,0,9,2.4,6,'#a99775~adobe');U(0,7.2,0,10,.35,7,D);for(let i=-4;i<5;i++)U(i*2.6,4.8,5.1,2.2,.55,.5,'#d8ccb6~conc');
    /* มุขทางเข้า */
    H(0,0,9.4,12,.4,4.6,D);for(const x of[-5.2,5.2])H(x,0,11,1.2,4.6,1.2,C);H(0,4.5,9.6,13,.7,5,'#6f7a4a~metal');H(0,5.2,9.6,11.6,.25,4.2,ST);
    for(const x of[-7,7]){U(x,4.8,-2,.3,7,.3,ST);U(x,9,-2,2.6,.12,.12,ST);U(x,10.4,-2,1.8,.12,.12,ST);U(x,11.8,-2,.35,.3,.35,'#ff4a33');}}
   /* โรงนอนและเต็นท์แถวหลัง */
   for(const[x,z,w]of[[-44,-52,20],[-62,-66,22],[-30,-70,20]])house(x,z,w,9,0,4,'#b6a27e','#7d7a5c',{tile:'corr',parapet:0,door:0,win:{broken:0,awn:0}});
   for(const[x,z]of[[-58,-40],[-70,-38]])put('tent',x,z,9,7,.1);
   put('tower',-27,-24,5.2,5.2,0);put('tower',66,-52,5.2,5.2,0);put('control',46,-58,10,10,0);
   hangar(76,-72,26,18,0);hangar(24,-84,24,16,0);put('watertank',-20,-66,6,6,0);put('antenna',-50,-78,4,4,0);put('antenna',60,-84,4,4,0);
   put('containers',42,-24,9,6,0);put('containers',44,-11,9,6,.08);put('generator',37,-17,4,3,1.57);put('crates',-29,-9,5,4,.2);put('crates',34,-9,5,4,-.3);
   for(const[x,z,n]of[[-26,-34,7],[22,-34,7]])for(let i=0;i<n;i++)for(let k=0;k<2;k++)raw(x+i*2.05+(k?1:0)-6,k*.72,z,2,.85,1.3,'#b8a27a~cloth~bag',(R()-.5)*.16);
   put('tank',27,-14,9,5,.5,{},OL);put('tank',-44,-30,9,5,2.7,{},OL);

   /* ราวกันตกด้านหน้า ที่ทหารสองคนยืนมองฐาน */
   raw(0,-.9,38,150,1.1,16,'#6d7077~metal');for(let i=-13;i<14;i++){raw(i*5,.1,31,.45,2.7,.45,ST);raw(i*5+2.5,2.5,31,5,.3,.38,'#7c848f~metal');raw(i*5+2.5,1.35,31,5,.18,.22,ST);}raw(0,.12,31,135,.5,.5,'#c8932f~hazard');
   /* หน้าผาล้อมฐาน */
   for(let i=0;i<30;i++){const a=-2.75+i/29*2.35,r=165+R()*70,x=Math.cos(a)*r*1.12,z=Math.sin(a)*r*.86-22,w=22+R()*22,h=8+R()*17;raw(x,-3,z,w*1.3,h*.6,w,'#94593c~rock~rock',R()*3);raw(x+R()*5,h*.25,z+R()*4,w,h*.6,w*.8,'#b0704c~rock~rock',R()*3);raw(x+R()*4,h*.62,z,w*.62,h*.42,w*.5,'#cc9168~rock~rock',R()*3);}
  });
  SCENERY.voxels(list,g);
  /* จานเรดาร์หมุน อยู่บนดาดฟ้ากองบัญชาการ */
  const radar=new THREE.Group();SCENERY.voxels(SCENERY.compose('desert',({B,dish})=>dish(B(0,0),0,0,0,1)),radar);radar.position.set(4,15.4,-47);live.add(radar);
  /* เฮลิคอปเตอร์ แยกใบพัดออกมาหมุน */
  const heli=new THREE.Group(),rotor=new THREE.Group();boxes(heli,b=>{const c='#59633f~metal';b(0,0,0,7,2.6,2.8,c+'~bag');b(-2.7,.3,0,2.9,1.9,2.4,'#22323c~plain~bag');b(6.2,1,0,7,.9,.8,c+'~cylx');b(9.8,1,0,1.3,3,.25,c);b(.2,2.4,0,2.8,1,1.4,c);for(const s of[-1,1]){b(0,-.85,s*1.3,5.4,.2,.22,'#2b3140~metal');b(-1.5,-.7,s*1.2,.18,1,.18,'#2b3140');b(1.5,-.7,s*1.2,.18,1,.18,'#2b3140');b(.6,.6,s*1.8,2.2,.7,.7,'#4a4f38~metal~cylx');}b(9.8,2.6,.2,.2,.2,.3,'#ff4a33');});
  boxes(rotor,b=>{b(0,0,0,16,.1,.6,'#20242e');b(0,0,0,.6,.1,16,'#20242e');b(0,-.6,0,.4,.7,.4,'#333a48');});rotor.position.set(.2,4,0);heli.add(rotor);live.add(heli);
  /* รถบรรทุก: คันหนึ่งจอด คันหนึ่งวิ่งผ่านเป็นระยะ */
  const van=()=>{const q=new THREE.Group(),b=new Build(false);b.at(0,0,0,()=>truck(b,{nocon:true}));b.mesh(q);q.scale.setScalar(1.15);live.add(q);return q;},parked=van(),drive=van();parked.position.set(-13,0,-33);parked.rotation.y=1.2;drive.visible=false;
  /* ธงบนเสา ผืนธงพลิ้วด้วย shader เดียวกับธงในสนาม */
  const fb=new Build(false);for(const[x,z,h]of[[-20,-38,15],[28,-38,15],[-35,-18,12]])fb.at(x,z,0,()=>flagpole(fb,0,0,0,h,'flagB'));fb.mesh(g);
  /* ธงประจำฐานแขวนหน้ากองบัญชาการ และเสาธงใหญ่ด้านซ้าย */
  const cloth=[];for(const[x,y,z,w,h]of[[-9.5,7,-38.4,5,7.6],[17.5,7,-38.4,5,7.6],[4,14.2,-41,5.6,6.4],[-27,9,-20.6,3.6,5.4]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h,5,8),new THREE.MeshLambertMaterial({map:BAN.ally,side:THREE.DoubleSide,alphaTest:.5}));m.position.set(x,y,z);m.castShadow=true;m.userData={h,at:m.geometry.attributes.position.array.slice()};live.add(m);cloth.push(m);}
  scene.add(g,live);still(g);return{g,live,radar,heli,rotor,drive,cloth,wait:4,run:null};
 }

 /* เรียกทุกเฟรมจาก render() on = อยู่หน้าเมนู */
 function step(dt,on){
  if(on!==was){was=on;if(on&&!S)S=build();if(S)S.g.visible=S.live.visible=on;backdrop.position.y=on?52:88;if(on)U.uHalf.value.set(64,64);else U.uHalf.value.set((FIELD.x1-FIELD.x0)/2,(FIELD.y1-FIELD.y0)/2);}
  land.g.visible=!on;if(!on)return;
  const still=reduce||!SET.anim,t=still?0:performance.now()/1000,tall=camera.aspect<1;
  S.radar.rotation.y=t*.5;S.rotor.rotation.y=t*24;S.heli.position.set((tall?8:-13)+Math.sin(t*.23)*3,(tall?31:25.5)+Math.sin(t*.7)*.8,-52+Math.cos(t*.17)*6);S.heli.rotation.set(0,.35+Math.sin(t*.23)*.25,-.05+Math.sin(t*.4)*.03);
  if(still){S.drive.visible=false;return;}
  for(const m of S.cloth){const p=m.geometry.attributes.position,{h,at}=m.userData;for(let i=0;i<p.count;i++){const y=at[i*3+1];p.setZ(i,(h/2-y)*.05*(1+Math.sin(t*1.7+at[i*3]*.9-y*.5+m.position.x)));}p.needsUpdate=true;}
  const R=S.run;if(!R){if((S.wait-=dt)<=0){const d=Math.random()<.5?1:-1;S.run={d,x:-92*d};S.drive.rotation.y=-d*Math.PI/2;S.drive.visible=true;}return;}
  R.x+=R.d*dt*11;S.drive.position.set(R.x,Math.abs(Math.sin(R.x*1.3))*.06,-27+R.d*-2);if(Math.random()<dt*9)fx.dust(R.x-R.d*4,.4,-27+R.d*-2+(Math.random()-.5)*3,2.4,1.6,{k:.4,vy:.8,vx:-R.d*2});
  if(R.x*R.d>92){S.run=null;S.wait=9+Math.random()*12;S.drive.visible=false;}
 }
 return{CRATES,blocks,open,dist,step,still:()=>S&&S.g}; /* still = กลุ่มที่ไม่ขยับ live = ของที่ขยับ เงาวาดแยกกัน */
})();
