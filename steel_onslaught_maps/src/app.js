const geo=new THREE.BoxGeometry(1,1,1),boxMat=new THREE.MeshLambertMaterial();
let mesh,overlay,labels=[],sunL;
function load(id){
 state.id=id;M=build(id,state.mission);T=TH[id];TR=terrain(M);H=TR?TR.at:()=>0;const R=rng(77);
 scene=new THREE.Scene();scene.background=new THREE.Color(T.sky);scene.fog=new THREE.Fog(T.fog,500,1100);
 scene.add(new THREE.HemisphereLight('#dfe8f5','#6b5a48',.62));
 sunL=new THREE.DirectionalLight(T.sun,.75);sunL.position.set(-110,150,-60);sunL.castShadow=true;const sc=sunL.shadow.camera;sc.left=-170;sc.right=170;sc.top=150;sc.bottom=-150;sc.far=500;sunL.shadow.mapSize.set(innerWidth<700?2048:4096,innerWidth<700?2048:4096);sunL.shadow.bias=-.0006;sunL.shadow.normalBias=.5;scene.add(sunL);
 boxes=[];const G=ground(R),gm=new THREE.MeshLambertMaterial({map:G.t});
 const water=new THREE.MeshLambertMaterial({color:'#2f6684'});
 if(id==='port'){ // land slab ends at the quay; sea beyond
  const top=M.V-14,h=top+G.pad;G.t.repeat.set(1,h/G.D);G.t.offset.set(0,1-h/G.D);
  plane(G.W,h,gm,0,0,-M.V/2+(top-G.pad)/2);
  plane(900,500,water,0,-1.2,M.V/2-14+250);
  for(let x=-G.W/2+3;x<G.W/2;x+=6)box(x,-.75,M.V/2-14,5.9,1.9,1.2,'#6c6a66');
  for(let i=0;i<500;i++)box((R()-.5)*300,-1.15,M.V/2-8+R()*90,1+R()*3,.05,.3,'#8fc0d8');
 }else{TR?groundMesh(G.t):plane(G.W,G.D,gm,0,0,0);plane(1200,1200,new THREE.MeshLambertMaterial({color:T.rim}),0,TR?-3.95:-.08,0)}
 for(const o of M.items){const q=rng(o.s);A[o.t](o,q,at(o))}
 for(const h of M.highs){const B=at(h);B(0,0,0,h.w,.45,h.d,T.rock2);B(0,.45,0,h.w-2.4,.45,h.d-2.4,T.rock);B(0,.9,0,h.w-4.8,.3,h.d-4.8,T.noise[1]);for(const s of[-1,1])for(let a=-h.w/2+2.5;a<h.w/2-2;a+=1.3)B(a,1.2,s*(h.d/2-2.6),1.2,.5,.7,'#bba377')}
 surround(R);soldiers(R);
 mesh=new THREE.InstancedMesh(geo,boxMat,boxes.length);const m=new THREE.Matrix4(),p=new THREE.Vector3(),s=new THREE.Vector3(),qu=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();
 boxes.forEach((b,i)=>{p.set(b[0],b[1],b[2]);s.set(b[3],b[4],b[5]);qu.setFromAxisAngle(up,b[7]);m.compose(p,qu,s);mesh.setMatrixAt(i,m);mesh.setColorAt(i,col.set(b[6]))});
 mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
 overlays();panel();
}
function overlays(){
 res=analyse(M,state.late);overlay=new THREE.Group();scene.add(overlay);labels.forEach(l=>l.el.remove());labels=[];
 const W=(u,v,y=0)=>new THREE.Vector3(u-M.U/2,y+(M.river&&Math.abs(u-M.river(v))<7?.6:H(u,v)),v-M.V/2);
 const flat=(g,c,x,o=.9)=>{if(TR){const a=g.attributes.position;for(let i=0;i<a.count;i++){const u=x.x+a.getX(i)+M.U/2,v=x.z-a.getY(i)+M.V/2;a.setZ(i,Math.max(H(u,v),M.river&&Math.abs(u-M.river(v))<8?.2:-9)-H(x.x+M.U/2,x.z+M.V/2)-(M.river&&Math.abs(x.x+M.U/2-M.river(x.z+M.V/2))<7?.6-H(x.x+M.U/2,x.z+M.V/2):0))}}const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.copy(x);overlay.add(m)};
 const ring=(u,v,r,c)=>flat(new THREE.RingGeometry(r-.6,r,48),c,W(u,v,1.35));
 const esc=M.mission==='escort',rad=esc?8:10;ring(...M.A,rad,'#ffd34d');ring(...M.B,M.mission==='base'?20:rad,'#ffd34d');
 if(esc){const p=M.roads[0].pts;for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dy=p[i][1]-p[i-1][1],L=Math.hypot(dx,dy);for(let t=0;t<L;t+=3.5){const x=p[i-1][0]+dx*t/L,y=p[i-1][1]+dy*t/L;flat(new THREE.CircleGeometry(.8,10),'#ffd34d',W(x,y,1.4))}}}
for(const s of M.sec)ring(s[0],s[1],8,'#ffffff');
 M.spawn.forEach((s,i)=>flat(new THREE.PlaneGeometry(s.w,s.d),i?RED:BLUE,W(s.u+s.w/2,s.v+s.d/2,.15),.3));
 for(const p of res.paths)for(let i=0;i<p.pts.length;i+=2)flat(new THREE.CircleGeometry(.55,8),p.side?'#ff6a5c':'#5c9bff',W(...p.pts[i],.3));
 const lab=(u,v,y,text,cls='')=>{const el=document.createElement('div');el.className='lab '+cls;el.textContent=text;stage.appendChild(el);labels.push({el,p:W(u,v,y)})};
 const nm={capture:['A','B'],base:['A','B · ฐานศัตรู'],destroy:['A · เป้าหมาย','B · เป้าหมาย'],escort:['A · ด่านกลาง','B · ปลายทาง']}[M.mission];lab(M.A[0],M.A[1],9,nm[0],'pt');lab(M.B[0],M.B[1],esc?5:15,nm[1],'pt');for(const s of M.sec)lab(s[0],s[1],6,s[2]);
 M.spawn.forEach((s,i)=>lab(s.u+s.w/2,s.v+s.d/2,7,i?'ฝ่ายป้องกัน':'ฝ่ายบุก',i?'red':'blue'));
 const car=M.items.find(o=>o.t==='vehicle');if(car)lab(car.u,car.v,4,car.label);
 for(const o of M.items)if(o.label&&o.t!=='vehicle'&&o.t!=='objective'&&!M.sec.some(s=>Math.hypot(o.u-s[0],o.v-s[1])<6))lab(o.u,o.v,Math.hypot(o.u-M.A[0],o.v-M.A[1])<5?2:o.t==='control'?23:o.t==='gantry'?19:11,o.label,'site');
 overlay.visible=state.info;
}
function panel(){
 const f=n=>Math.round(n);
 document.getElementById('name').textContent=T.name;
 document.getElementById('size').textContent=(M.axis==='tb'?M.V+' × '+M.U:M.U+' × '+M.V)+' ม.'+(M.axis==='tb'?' · ฐานบน-ล่าง':'');
 document.getElementById('stats').innerHTML='<tr><th>เดินจากจุดเกิด (ม.)</th><th class="b">บุก</th><th class="r">ป้องกัน</th></tr>'+res.rows.map(r=>`<tr><td>${r[0]}</td><td>${f(r[1])}</td><td>${f(r[2])}</td></tr>`).join('')+`<tr><td>พื้นที่รอบ A ที่เห็น A</td><td>${f(res.see[0])}%</td><td>${f(res.see[1])}%</td></tr>`;
 const rp=M.roads[0].pts;document.getElementById('shape').textContent='โครงด่าน: '+M.shape+(M.mission==='escort'?' · เส้นทางรถ '+f(rp.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-rp[i][0],p[1]-rp[i][1]),0))+' ม.':'');
 document.getElementById('evo').textContent={desert:'กำแพงสองชิ้นกลางแผนที่พังเหลือเป็นที่กำบัง',city:'ตึกสองหลังหน้าจัตุรัสเหลือเป็นที่กำบัง',forest:'ดงไม้ข้างสะพานถูกถางเหลือเป็นที่กำบัง',port:'แถวตู้กลางท่าเรือหายไป เดินและยิงผ่านได้'}[state.id];
}
function fit(){const a=stage.clientWidth/stage.clientHeight,tall=Math.abs(Math.sin(state.yaw))>.5;const w=(tall?M.V:M.U)+30,h=(tall?M.U:M.V)+24,t=Math.tan(13*Math.PI/180);state.dist=Math.max(w/2/(t*a),h/2*Math.max(Math.sin(state.pitch),.6)/t)*1.02}
function home(){state.yaw=M.axis==='tb'||stage.clientWidth<stage.clientHeight?-Math.PI/2:0;state.target.set(0,0,0);fit();if(M.id==='city'&&state.pitch<1.5)state.dist*=1.1}
function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();if(M){fit();draw()}}
function draw(){
 const c=Math.cos(state.pitch),d=state.dist,t=state.target;camera.position.set(t.x+Math.sin(state.yaw)*c*d,Math.sin(state.pitch)*d,t.z+Math.cos(state.yaw)*c*d);camera.lookAt(t);
 scene.fog.near=d*1.15;scene.fog.far=d*2.4;renderer.render(scene,camera);
 const v=new THREE.Vector3();for(const l of labels){v.copy(l.p).project(camera);const vis=state.info&&v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1;l.el.style.display=vis?'':'none';if(vis){l.el.style.left=(v.x+1)/2*stage.clientWidth+'px';l.el.style.top=(1-v.y)/2*stage.clientHeight+'px'}}
}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function mark(){$$('[data-map]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.map===state.id));$$('[data-mis]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mis===state.mission));$('#top').setAttribute('aria-pressed',state.pitch>1.5);$('#info').setAttribute('aria-pressed',state.info);$('#late').setAttribute('aria-pressed',state.late)}
$$('[data-map]').forEach(b=>b.onclick=()=>{load(b.dataset.map);home();mark();draw()});
$$('[data-mis]').forEach(b=>b.onclick=()=>{state.mission=b.dataset.mis;load(state.id);home();mark();draw()});
$('#rl').onclick=()=>{state.yaw-=Math.PI/2;draw()};$('#rr').onclick=()=>{state.yaw+=Math.PI/2;draw()};
$('#top').onclick=()=>{state.pitch=state.pitch>1.5?.72:1.5607;home();mark();draw()};
$('#reset').onclick=()=>{state.pitch=.72;home();mark();draw()};
$('#info').onclick=()=>{state.info=!state.info;overlay.visible=state.info;mark();draw()};
$('#late').onclick=()=>{state.late=!state.late;const keep=[state.yaw,state.pitch,state.dist];load(state.id);[state.yaw,state.pitch,state.dist]=keep;mark();draw()};
const zoom=k=>{state.dist=Math.min(900,Math.max(50,state.dist*k));draw()};$('#zin').onclick=()=>zoom(.8);$('#zout').onclick=()=>zoom(1.25);
const pts=new Map();let span=0;const el=renderer.domElement;
el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY,e.button===2||e.shiftKey]);span=0});
el.addEventListener('pointerup',e=>pts.delete(e.pointerId));el.addEventListener('pointercancel',e=>pts.delete(e.pointerId));
el.addEventListener('contextmenu',e=>e.preventDefault());
el.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;
 if(pts.size===2){const[a,b]=[...pts.values()],s=Math.hypot(a[0]-b[0],a[1]-b[1]);if(span)zoom(span/s);span=s;return}
 if(p[2]){const k=state.dist/900;state.target.x-=(dx*Math.cos(state.yaw)+dy*Math.sin(state.yaw))*k;state.target.z-=(-dx*Math.sin(state.yaw)+dy*Math.cos(state.yaw))*k}
 else{state.yaw-=dx*.006;state.pitch=Math.min(1.5607,Math.max(.35,state.pitch+dy*.004));mark()}draw()});
el.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.1:.9)},{passive:false});
addEventListener('resize',resize);
state.mission='capture';load('desert');home();mark();resize();
