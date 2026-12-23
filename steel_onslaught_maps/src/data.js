// layout data only: u = attacker->defender axis, v = across. 1 unit = 1 m
const TAU=Math.PI*2;
function rng(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296}}
function corners(o,pad=0){const c=Math.cos(o.r),s=Math.sin(o.r),w=o.w/2+pad,d=o.d/2+pad;return[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>[o.u+x*c-y*s,o.v+x*s+y*c])}
function inside(o,u,v,pad=0){const c=Math.cos(o.r),s=Math.sin(o.r),x=u-o.u,y=v-o.v;return Math.abs(x*c+y*s)<=o.w/2+pad&&Math.abs(-x*s+y*c)<=o.d/2+pad}
function hits(a,b,pad=0){const A=corners(a,pad/2),B=corners(b,pad/2);for(const P of[A,B])for(let i=0;i<4;i++){const[x1,y1]=P[i],[x2,y2]=P[(i+1)%4],nx=y2-y1,ny=x1-x2;const pa=A.map(p=>p[0]*nx+p[1]*ny),pb=B.map(p=>p[0]*nx+p[1]*ny);if(Math.max(...pa)<=Math.min(...pb)||Math.max(...pb)<=Math.min(...pa))return false}return true}

const SEEDS={desert:5,city:214,forest:2,port:5};
const MISSIONS={capture:'ยึดจุด',base:'บุกฐาน',destroy:'ทำลายเป้าหมาย',escort:'คุ้มกันรถ'};
const PLAN={"desert":{"shape":"ทะเลทรายเปิด เข้าตีได้หลายทิศ","site":{"W":[12,64],"E":[180,64],"SW":[16,108],"NE":[176,20],"NW":[16,20],"SE":[176,108]},"capture":["SW","NE",[96,64],[146,38]],"base":["W","E",[96,66],[160,64]],"destroy":["NW","SE",[92,70],[146,94]],"escort":["W","NE"],"route":[[20,64],[46,60],[70,48],[92,44],[118,40],[152,40],[164,26]]},"city":{"shape":"แนวทแยงมุมถึงมุมผ่านบล็อกเมือง","site":{"SL":[10,10],"NR":[118,76],"SR":[10,76],"NL":[118,10]},"capture":["SL","NR",[64,48],[94,48]],"base":["SR","NL",[66,44],[104,28]],"destroy":["SR","NL",[64,30],[96,22]],"escort":["SL","NR"],"route":[[19,17],[44,17],[44,48],[84,48],[84,74],[106,73]]},"forest":{"shape":"สามเลนข้ามแม่น้ำ","site":{"W":[12,56],"E":[148,56],"NW":[14,20],"SE":[146,92],"SW":[14,92],"NE":[146,20]},"capture":["W","E",[80,56],[124,56]],"base":["NW","SE",[80,56],[128,86]],"destroy":["SW","NE",[74,24],[126,28]],"escort":["W","E"],"route":[[20,56],[44,50],[62,58],[80,56],[100,54],[118,63],[141,56]]},"port":{"shape":"รูปตัว L จากลานรางสู่ท่าเรือ","site":{"W":[12,64],"E":[180,64],"NW":[14,24],"SE":[178,98],"SW":[14,98],"NE":[178,32]},"capture":["NW","SE",[96,64],[146,96]],"base":["W","E",[112,64],[164,64]],"destroy":["SW","NE",[86,92],[148,30]],"escort":["NW","SE"],"route":[[22,28],[60,28],[96,28],[96,64],[96,96],[130,96],[166,96]]}};
const SPN=18,spawnAt=(M,p)=>({u:Math.max(1,Math.min(M.U-SPN-1,p[0]-SPN/2)),v:Math.max(1,Math.min(M.V-SPN-1,p[1]-SPN/2)),w:SPN,d:SPN});
function half(pts){let L=0;const seg=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]));for(const l of seg)L+=l;let t=L/2;for(let i=0;i<seg.length;i++){if(t<=seg[i]){const k=t/seg[i];return{p:[pts[i][0]+(pts[i+1][0]-pts[i][0])*k,pts[i][1]+(pts[i+1][1]-pts[i][1])*k],leg:L/2}}t-=seg[i]}}
function build(id,mission='capture',seed=SEEDS[id]){
 const R=rng(seed),j=a=>(R()*2-1)*a;
 const M={id,items:[],decor:[],highs:[],roads:[],paint:[]};
 const S={desert:[192,128],city:[128,96],forest:[160,112],port:[192,128]}[id];
 const U=M.U=S[0],V=M.V=S[1],cu=U/2,cv=V/2;
 M.axis=id==='city'?'tb':'lr';
 const P=PLAN[id];M.mission=mission;
 const reserve=Object.values(P.site).map(p=>spawnAt(M,p));
 M.spawn=[spawnAt(M,P.site[P[mission][0]]),spawnAt(M,P.site[P[mission][1]])];
 M.A=[cu,cv];M.B=P.capture[3];
 const onRoad=(o,r,pad)=>{for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let k=0;k<=n;k++){const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n;if(inside(o,u,v,pad))return true}}return false};
 const clash=o=>{if(o.k==='none'||o.t==='river'||o.t==='canal'||o.t==='sea')return false;
  if(corners(o).some(c=>c[0]<0||c[1]<0||c[0]>U||c[1]>V))return true;
  if(reserve.some(p=>hits(o,{u:p.u+p.w/2,v:p.v+p.d/2,w:p.w,d:p.d,r:0},1.2)))return true;
  if(M.roads.length&&onRoad(o,M.roads[0],2.2))return true;
  if(Object.keys(MISSIONS).some(m=>(P[m].length>2?[P[m][2],P[m][3]]:[half(P.route).p,P.route.at(-1)]).some(q=>inside(o,q[0],q[1],4))))return true;
  if(o.k==='wall'&&(id==='city'||id==='port')&&M.roads.some(r=>(r.kind==='asphalt'||r.kind==='concrete')&&onRoad(o,r,r.w/2-1.5)))return true;
  return M.items.some(q=>q.k!=='none'&&hits(o,q,.4))};
 // nudge a piece to the nearest free spot
 const add=(t,u,v,w,d,r=0,k='wall',x={})=>{const o={t,u,v,w,d,r,k,s:(R()*1e9)|0,...x};
  for(let n=0;n<=12;n++)for(let a=0;a<(n?8:1);a++){o.u=u+n*Math.cos(a*TAU/8);o.v=v+n*Math.sin(a*TAU/8);if(!clash(o)){M.items.push(o);return o}}
  M.dropped=(M.dropped||0)+1;return null};
 // paired placement: near-mirrored with jitter, so the two halves are never identical
 const pair=(t,u,v,w,d,r=0,k='wall',x={},J=3)=>{add(t,u+j(J/2),v+j(J/2),w,d,r+j(.12),k,x);add(x.alt||t,U-u+j(J),v+j(J),w*(1+j(.12)),d*(1+j(.12)),-r+j(.3),k,{...x,label:x.alt_label||x.label,seed2:1})};
 const road=(pts,w,kind)=>M.roads.push({pts,w,kind});
 road(P.route,id==='city'?10:id==='port'?9:7,id==='city'?'asphalt':id==='port'?'concrete':'dirt');
 const fu=U/192,fv=V/128;

 if(id==='desert'){
  M.title='Desert Outpost';M.sec=[[cu+j(2),14,'บ่อน้ำเหนือ'],[cu+j(2),V-14,'ลานซากรถใต้']];
  road([[cu-4,0],[cu+6,24],[cu-8,46],[cu,cv],[cu+10,84],[cu-4,104],[cu+4,V]],4,'track');
  add('radar',cu+2,cv-11,12,9,.2,'wall',{label:'ซากสถานีเรดาร์'});
  add('antenna',cu-12,cv-13,4,4,.1);add('generator',cu+13,cv+11,4,3,-.3,'cover');
  add('sandwall',cu-13,cv+9,10,2,-.5,'evo');add('sandwall',cu+15,cv-9,10,2,-.6,'evo');
  add('hangar',16,20,20,18,-.12,'wall',{label:'โรงเก็บยาน'});add('depot',U-18,V-22,22,16,.15,'wall',{label:'คลังเสบียง'});
  add('command',U-14,22,16,12,-.1,'wall',{label:'ศูนย์บัญชาการฝ่ายป้องกัน'});add('command',14,V-20,14,11,.14,'wall',{label:'กองบัญชาการหน้า'});
  pair('tower',28,38,5,5,.2);pair('tower',26,90,5,5,-.1);
  pair('rock',52,30,13,10,.5);pair('rock',60,100,11,12,-.4);pair('rock',42,70,6,5,.8);
  pair('rock',cu-22,cv-12,6,5,.2);pair('rock',cu-20,cv+16,5,6,-.3);
  pair('bunker',70,42,9,7,.35,'wall',{label:'บังเกอร์'});pair('ruin',66,82,11,8,-.25,'wall',{alt:'ruin'});
  pair('wreck',48,52,7,4,-.4,'cover');pair('tank',74,72,7,4,.6,'cover');
  pair('crates',36,48,6,5,.3,'cover');pair('containers',38,100,8,5,-.2,'cover');
  pair('sandbags',80,54,2,8,-.3,'cover');pair('sandbags',76,26,9,2,-.6,'cover');pair('sandbags',82,104,2,8,.5,'cover');
  pair('tent',22,104,8,6,.1,'wall');pair('watertank',54,16,6,6,0,'wall');
  pair('barricade',56,56,2,7,.25,'cover');pair('ruin',34,14,9,7,.3);pair('rock',84,116,8,6,.1);
  add('well',M.sec[0][0],9,5,5,0,'water',{label:'บ่อน้ำ'});
  for(const[du,dv,r]of[[-9,0,.6],[7,3,-.4],[0,-7,.2]])add('wreck',M.sec[1][0]+du,M.sec[1][1]+dv,7,4,r,'cover');
  M.highs=[{u:cu-6,v:30,w:18,d:13,r:-.25,h:3},{u:cu+10,v:V-32,w:16,d:15,r:.4,h:3}];
 }
 if(id==='city'){
  M.title='City Ruins';M.sec=[[cu+j(2),16,'ตลาดเก่า'],[cu+j(2),74,'ท่าริมคลอง']];
  road([[0,16],[U,17]],7,'asphalt');road([[0,74],[U,73]],7,'asphalt');
  for(const u of[24,44])road([[u,0],[u+j(2),86]],6,'asphalt'),road([[U-u,0],[U-u+j(3),86]],6,'asphalt');
  road([[cu,0],[cu,36]],5,'asphalt');road([[cu,60],[cu,86]],5,'asphalt');
  add('plaza',cu,cv,24,24,0,'none');add('fountain',cu+1,cv-9,6,6,0,'water',{label:'จัตุรัสน้ำพุ'});
  add('apartment',cu-11,cv+11,7,5,.05,'evo');add('apartment',cu+11,cv-11,7,5,-.08,'evo');
  pair('apartment',34,7,11,10,0,'wall',{h:5},1);pair('garage',14,27,13,12,0,'wall',{label:'อาคารจอดรถ',alt:'commercial',alt_label:'อาคารพาณิชย์'},1);
  pair('apartment',34,28,11,13,0,'wall',{h:6},1);pair('shop',53,26,10,8,0,'wall',{alt:'utility'},1.5);
  pair('commercial',34,64,11,10,0,'wall',{h:4},1);pair('shop',14,65,13,9,0,'wall',{},1);
  pair('apartment',53,66,9,8,0,'wall',{h:4,alt:'commercial'},1.5);pair('utility',11,54,9,5,0,'wall',{},1);
  pair('collapsed',13,42,12,9,.1,'wall',{},1);pair('apartment',53,6,9,8,0,'wall',{h:3},1);
  pair('car',44,38,5,2.6,1.4,'cover');pair('roadblock',52,43,2,4,.2,'cover');pair('rubble',24,58,5,4,.4,'cover');
  pair('car',36,cv+2,5,2.6,.25,'cover',{},1);pair('barrier',24,13,2,5,0,'cover',{},1);
  add('command',U-8,cv-20,8,9,0,'wall',{label:'ที่ตั้งบัญชาการ'});
  add('canal',cu,V-5,U,10,0,'water',{label:'คลอง'});
  for(let i=0;i<3;i++)add('stall',M.sec[0][0]-9+i*9,11,5,3,j(.1),'cover');
  for(let i=0;i<2;i++)add('crates',M.sec[1][0]-6+i*12,81,5,3,j(.3),'cover');
  M.highs=[{u:cu-14,v:25,w:8,d:8,r:0,h:2},{u:cu+14,v:65,w:8,d:8,r:0,h:2}];
 }
 if(id==='forest'){
  M.title='Forest Strike';const ru=v=>cu+7*Math.sin((v-cv)/16);M.river=ru;
  M.sec=[[ru(22),22,'ท่าข้ามเหนือ'],[ru(90),90,'ท่าข้ามใต้']];
  road([[0,cv],[20,cv]],6,'dirt');road([[140,cv],[U,cv]],6,'dirt');
  road([[10,cv],[30,30],[52,20],[ru(22),22],[104,28],[130,34],[138,cv]],4,'track');
  road([[10,cv],[28,82],[56,94],[ru(90),90],[108,92],[132,78],[138,cv]],4,'track');
  const gaps=[[16,28],[cv-6,cv+6],[84,96]];
  for(let v=0;v<V;v+=4){const m=v+2;if(!gaps.some(g=>m>g[0]&&m<g[1]))add('river',ru(m),m,9,4.6,0,'water')}
  add('bridge',cu,cv,20,12,0,'none',{label:'สะพานใหญ่'});
  for(const g of[[22],[90]])add('ford',ru(g[0]),g[0],14,11,0,'none');
  add('thicket',cu-14,cv-11,7,5,.3,'evo');add('thicket',cu+14,cv+11,7,5,.3,'evo');
  add('command',U-16,cv-28,13,10,-.15,'wall',{label:'ศูนย์บัญชาการป่า'});add('logging',26,V-20,16,11,.2,'wall',{label:'โรงเลื่อยร้าง'});
  pair('tower',30,40,5,5,.1);pair('cabin',20,22,9,7,.25);pair('tent',24,70,8,6,-.2);pair('shelter',40,88,9,6,.15);
  pair('thicket',40,42,9,8,.4);pair('thicket',52,68,10,7,-.3);pair('thicket',56,38,8,7,.2);pair('thicket',44,12,11,9,.1);
  pair('thicket',60,104,12,8,-.1);pair('rock',62,62,5,4,.6);pair('rock',34,58,6,5,-.5);
  pair('log',62,46,9,2.4,.7,'cover');pair('log',48,82,9,2.4,-.3,'cover');pair('barricade',68,cv-10,2,7,.15,'cover');
  pair('barricade',64,18,2,6,.4,'cover');pair('crates',36,28,5,4,.3,'cover');pair('crates',68,90,5,4,-.3,'cover');
  M.highs=[{u:54,v:30,w:13,d:10,r:.3,h:2},{u:U-54,v:V-30,w:12,d:11,r:-.2,h:2}];
 }
 if(id==='port'){
  M.title='Port Facility';M.sec=[[cu+j(2),12,'สถานีราง'],[cu+j(2),V-26,'หน้าท่าเรือ']];
  for(const u of[30,66,126,162])road([[u,0],[u,V-16]],7,'concrete');
  road([[0,28],[U,28]],6,'concrete');road([[0,96],[U,96]],6,'concrete');road([[0,7],[U,7]],5,'rail');road([[0,13],[U,13]],5,'rail');
  add('sea',cu,V-7,U,14,0,'water');
  add('gantry',cu,cv-12,12,8,0,'wall',{label:'ลานเครน'});
  for(const du of[-13,13])add('barrier',cu+du,cv+9,2,8,du/60,'cover');
  add('containerRow',cu-11,cv-9,20,5,.04,'evo');
  add('warehouse',14,18,19,15,0,'wall',{label:'โกดังสินค้า'});add('control',U-12,17,9,9,0,'wall',{label:'หอควบคุมท่าเรือ'});
  add('command',U-14,86,14,10,0,'wall',{label:'อาคารบัญชาการ'});add('warehouse',16,88,18,13,.05,'wall',{label:'โกดัง'});
  pair('containerRow',48,18,22,6,0);pair('containerRow',47,40,20,6,0);pair('containerRow',48,52,14,5,0,'wall',{},2);
  pair('containerRow',48,78,22,6,0);pair('containerRow',86,86,20,6,0,'wall',{},2);pair('containerRow',80,40,6,16,0,'wall',{},2);
  pair('fueltank',50,88,9,9,0,'wall',{alt:'warehouse'},1.5);pair('containerRow',16,40,12,6,0);
  pair('forklift',58,cv+9,5,3,.5,'cover');pair('pallets',20,cv+19,6,5,.2,'cover');pair('pipes',76,104,10,3,.05,'cover');
  pair('generator',80,21,5,4,0,'cover');pair('pallets',80,cv+15,5,4,-.2,'cover');pair('containers',54,cv-10,4,7,.1,'cover');
  M.highs=[{u:cu-18,v:80,w:12,d:8,r:0,h:2},{u:cu+18,v:44,w:12,d:8,r:0,h:2}];
 }
 M.roads[0].main=true;
 setMission(M,add,P);shield(M,add);
 return M;
}
// objectives, flank points and mission-only props
function setMission(M,add,P){
 const m=M.mission,[ka,kb]=P[m],escort=m==='escort';
 M.shape=P.shape;M.facing=[0,1].map(i=>{const a=M.spawn[i],b=M.spawn[1-i];return Math.atan2(b.v-a.v,b.u-a.u)});
 const sp=M.spawn.map(s=>[s.u+s.w/2,s.v+s.d/2]),f=field(M),G=sp.map(p=>f.dij(...p));
 // nearest open cell to `want`; with fair=true also equal walking distance for both sides
 const pick=(want,fair,far=30)=>{let best=1e9,out=want;for(let n=0;n<f.nu*f.nv;n++){const u=2*(n%f.nu)+1,v=2*(n/f.nu|0)+1,d=Math.hypot(u-want[0],v-want[1]);if(d>far||f.occ[n]||(m==='destroy'&&[-2,-1,0,1,2].some(x=>[-2,-1,0,1,2].some(y=>f.occ[n+x+y*f.nu])))||u<8||v<8||u>M.U-8||v>M.V-8||G[0].D[n]>1e8||G[1].D[n]>1e8)continue;const a=G[0].D[n],b=G[1].D[n],gap=Math.abs(a-b)/Math.min(a,b);const sc=d+(fair?Math.max(0,gap-.035)*4000:0);if(sc<best){best=sc;out=[u,v]}}return out};
 if(escort){const h=half(P.route);M.A=h.p;M.B=P.route.at(-1);M.leg=h.leg}else{M.A=pick(P[m][2],true,44);M.B=pick(P[m][3],false)}
 const dx=sp[1][0]-sp[0][0],dy=sp[1][1]-sp[0][1],L=Math.hypot(dx,dy),px=-dy/L,py=dx/L,off=Math.min(M.U,M.V)*.32;
 const cl=(u,v)=>[Math.max(12,Math.min(M.U-12,u)),Math.max(12,Math.min(M.V-(M.id==='port'?24:12),v))];
 M.sec=[1,-1].map((s,i)=>[...pick(cl(M.A[0]+px*off*s,M.A[1]+py*off*s),true),i?'ทางอ้อมขวา':'ทางอ้อมซ้าย']);
 const toDef=(p)=>Math.atan2(sp[1][1]-p[1],sp[1][0]-p[0]);
 // cover arc on the defender's side of an objective / attacker-facing for a fort
 const arc=(p,R,face,angles)=>{for(const a of angles){const t=face+a;add('sandbags',p[0]+Math.cos(t)*R,p[1]+Math.sin(t)*R,1.6,5,t,'cover',{m:1})}};
 M.items.forEach(o=>o.env=1);
 if(m==='capture'){arc(M.A,11,toDef(M.A),[-.9,.9]);arc(M.A,11,toDef(M.A)+Math.PI,[-.9,.9]);arc(M.B,11,toDef(M.B)+Math.PI,[-.6,.6]);for(const p of[M.A,M.B])add('flagpole',p[0]+3,p[1]-3,.6,.6,0,'none')}
 if(m==='base'){const face=Math.atan2(sp[0][1]-M.B[1],sp[0][0]-M.B[0]);for(const a of[-1.25,-.75,-.3,.3,.75,1.25])add('barricade',M.B[0]+Math.cos(face+a)*16,M.B[1]+Math.sin(face+a)*16,1.6,6,face+a,'wall');for(const a of[-1.9,1.9])add('tower',M.B[0]+Math.cos(face+a)*15,M.B[1]+Math.sin(face+a)*15,5,5,0,'wall');arc(M.A,10,toDef(M.A),[-.5,.5]);add('flagpole',M.B[0],M.B[1],.6,.6,0,'none',{big:1})}
 if(m==='destroy'){for(const[p,n]of[[M.A,'เป้าหมาย A'],[M.B,'เป้าหมาย B']]){const o={t:'objective',u:p[0],v:p[1],w:4,d:4,r:0,k:'wall',s:5,label:n};M.items.push(o);arc(p,8,toDef(p)+Math.PI,[-.8,0,.8])}}
 if(escort){const a=P.route[0],b=P.route[1];add('vehicle',a[0]+9*(b[0]>=a[0]?1:-1),a[1],7,4,Math.atan2(b[1]-a[1],b[0]-a[0]),'none',{label:'รถคุ้มกัน'});for(const p of[M.A,M.B])add('checkpoint',p[0],p[1],10,10,0,'none')}
}
// close any clear shot between the two spawns with a blocking wall on that line
function shield(M,add){for(let k=0;k<6;k++){const{nu,sight}=field(M);const pts=M.spawn.map(s=>{const a=[];for(let u=s.u+1;u<s.u+s.w;u+=4)for(let v=s.v+1;v<s.v+s.d;v+=4)a.push([u,v]);return a});const rays=[];
 for(const a of pts[0])for(const b of pts[1]){const L=Math.hypot(a[0]-b[0],a[1]-b[1]);if(L>95)continue;let ok=true;for(let i=0;i<=L&&ok;i++)if(sight[((a[1]+(b[1]-a[1])*i/L)/2|0)*nu+((a[0]+(b[0]-a[0])*i/L)/2|0)])ok=false;if(ok)rays.push([a,b])}
 if(!rays.length)return;const[a,b]=rays[0],ang=Math.atan2(b[1]-a[1],b[0]-a[0]),at=t=>({u:a[0]+(b[0]-a[0])*t,v:a[1]+(b[1]-a[1])*t,w:1.6,d:10,r:ang}),t=[.3,.7,.5,.2,.8,.4,.6,.35,.65,.25,.75].find(t=>!M.items.some(o=>o.k!=='none'&&hits(at(t),o)))??.5;M.items.push({t:'barricade',u:a[0]+(b[0]-a[0])*t,v:a[1]+(b[1]-a[1])*t,w:1.6,d:10,r:Math.atan2(b[1]-a[1],b[0]-a[0]),k:'wall',s:11+k})}}
function field(M,late){
 const nu=M.U/2,nv=M.V/2,occ=[],sight=[];
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u=2*i+1,v=2*j+1;let b=0,s=0;for(const o of M.items){if(o.k==='none'||!inside(o,u,v))continue;let k=o.k;if(k==='evo')k=late?(M.id==='port'?'none':'cover'):'wall';if(k==='none')continue;b=1;if(k==='wall')s=1}occ[j*nu+i]=b;sight[j*nu+i]=s}
 const dij=(u,v)=>{const D=new Array(nu*nv).fill(1e9),P=new Array(nu*nv).fill(-1),st=Math.floor(v/2)*nu+Math.floor(u/2);D[st]=0;const Q=[st],inq=[];while(Q.length){let bi=0;for(let k=1;k<Q.length;k++)if(D[Q[k]]<D[Q[bi]])bi=k;const c=Q[bi];Q[bi]=Q[Q.length-1];Q.pop();inq[c]=0;const x=c%nu,y=c/nu|0;for(let dx=-1;dx<2;dx++)for(let dy=-1;dy<2;dy++){const X=x+dx,Y=y+dy,n=Y*nu+X;if((!dx&&!dy)||X<0||Y<0||X>=nu||Y>=nv||occ[n])continue;if(dx&&dy&&(occ[y*nu+X]||occ[Y*nu+x]))continue;const d=D[c]+2*Math.hypot(dx,dy);if(d<D[n]-1e-9){D[n]=d;P[n]=c;if(!inq[n]){Q.push(n);inq[n]=1}}}}return{D,P}};
 return{nu,nv,occ,sight,dij};
}

// ---- analysis on the game's 2 m grid ----
function analyse(M,late){
 const{nu,nv,occ,sight,dij}=field(M,late),sp=M.spawn.map(s=>[s.u+s.w/2,s.v+s.d/2]),res={rows:[],paths:[],miss:0};
 const G=sp.map(p=>dij(...p));
 for(const[name,t,rad]of[['จุด A',M.A,8],['จุด B',M.B,8],[M.sec[0][2],M.sec[0],9],[M.sec[1][2],M.sec[1],9]]){const d=G.map((g,side)=>{let best=1e9,c=-1;for(let n=0;n<nu*nv;n++){if(g.D[n]<best&&Math.hypot(2*(n%nu)+1-t[0],2*(n/nu|0)+1-t[1])<=rad){best=g.D[n];c=n}}if(c<0)res.miss++;const path=[];while(c>=0){path.push([2*(c%nu)+1,2*(c/nu|0)+1]);c=g.P[c]}if(name!=='จุด B'||side===0)res.paths.push({side,pts:path});return best});res.rows.push([name,d[0],d[1]])}
 const los=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let k=0;k<=n;k++){const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n;if(sight[(v/2|0)*nu+(u/2|0)])return false}return true};
 const pts=M.spawn.map(s=>{const a=[];for(let u=s.u+1;u<s.u+s.w;u+=4)for(let v=s.v+1;v<s.v+s.d;v+=4)a.push([u,v]);return a});
 const apt=[M.A,[M.A[0]-4,M.A[1]],[M.A[0]+4,M.A[1]],[M.A[0],M.A[1]+4]],seen=[[0,0],[0,0]];
 for(let n=0;n<nu*nv;n++){const p=[2*(n%nu)+1,2*(n/nu|0)+1],d=Math.hypot(p[0]-M.A[0],p[1]-M.A[1]);if(occ[n]||d<10||d>45)continue;const side=G[0].D[n]<=G[1].D[n]?0:1;for(const q of apt){seen[side][1]++;if(los(p,q))seen[side][0]++}}
 res.see=seen.map(x=>100*x[0]/x[1]);
 res.spawnShots=0;for(const a of pts[0])for(const b of pts[1])if(Math.hypot(a[0]-b[0],a[1]-b[1])<=95&&los(a,b))res.spawnShots++;
 return res;
}
function problems(M){
 const bad=[],sol=M.items.filter(o=>o.k!=='none');
 for(const o of sol){if(o.t==='river'||o.t==='canal'||o.t==='sea')continue;
  for(const s of M.spawn)if(hits(o,{u:s.u+s.w/2,v:s.v+s.d/2,w:s.w,d:s.d,r:0},1))bad.push('spawn '+o.t);
  const main=M.roads.find(r=>r.main).pts;
  for(let i=1;o.env&&i<main.length;i++){const[a,b]=[main[i-1],main[i]];for(let k=0;k<=20;k++){const u=a[0]+(b[0]-a[0])*k/20,v=a[1]+(b[1]-a[1])*k/20;if(inside(o,u,v,1.6)){bad.push('road '+o.t+' '+(u|0));k=99;i=99}}}
  for(const c of corners(o))if(c[0]<0||c[1]<0||c[0]>M.U||c[1]>M.V){bad.push('out '+o.t);break}
 }
 for(let i=0;i<sol.length;i++)for(let k=i+1;k<sol.length;k++){const a=sol[i],b=sol[k];if(a.k==='water'&&b.k==='water')continue;if(hits(a,b))bad.push('ov '+a.t+'/'+b.t+' @'+(a.u|0)+','+(a.v|0))}
 return bad;
}
