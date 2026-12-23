'use strict';
/* ตรายศ: แต่ละชั้นเป็นรายการแผ่นโลหะ (รูปหลายเหลี่ยม) ชุดเดียว
   ภาพพิกเซลในหน้าจอและชิ้นส่วนที่บินมาประกอบกันในฉากเลื่อนยศ (js/rank-scene.js) สร้างจากรายการเดียวกันนี้
   พิกัด -50 ถึง 50 แกน y ชี้ลง  m = สี: a สีประจำชั้น, s เทา, g ทอง, d ดำ (สามสีหลังเป็นชุดเดียวกับทหาร)  z = ลำดับซ้อน */
const RankArt=(()=>{
 const mirror=p=>p.map(([x,y])=>[-x,y]).reverse();
 const star=(x,y,r,k=.42)=>Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,q=i%2?r*k:r;return[x+Math.sin(a)*q,y-Math.cos(a)*q];});
 /* บั้ง: ปลายแหลมชี้ขึ้น */
 const chevron=(y,w,h,t)=>[[0,y-h],[w,y],[w,y+t],[0,y-h+t],[-w,y+t],[-w,y]];
 /* กรอบที่แยกเป็นชิ้นตามด้าน */
 const ring=(P,k)=>P.map((a,i)=>{const b=P[(i+1)%P.length];return[a,b,[b[0]*k,b[1]*k+(1-k)*2],[a[0]*k,a[1]*k+(1-k)*2]];});
 const HEX=[[0,-44],[37,-23],[37,20],[0,42],[-37,20],[-37,-23]],SHIELD=[[0,-40],[31,-31],[31,8],[0,44],[-31,8],[-31,-31]],SPEAR=[[0,-46],[25,-26],[29,6],[0,46],[-29,6],[-25,-26]];
 const inner=(P,k)=>P.map(([x,y])=>[x*k,y*k+(1-k)*2]);
 /* ปีก: ขนนกเรียงจากบนลงล่าง สั้นลงทีละชั้น */
 const wing=(n,len,x0,y0,step=9.5)=>Array.from({length:n},(_,i)=>{const L=len*(1-i*.17),y=y0+i*step,x=x0-i*1.6;return[[x,y+4],[x+L*.55,y-L*.22],[x+L,y-L*.56],[x+L*.93,y-L*.28],[x+L*.5,y+5],[x,y+step+3]];});
 const leaf=(a,r,s)=>{const x=Math.sin(a)*r,y=Math.cos(a)*r*.9+2,t=a+1.05,c=Math.cos(t),q=Math.sin(t);return[[x-c*s,y+q*s],[x+q*s*.42,y+c*s*.42],[x+c*s,y-q*s],[x-q*s*.42,y-c*s*.42]];};
 const laurel=(n,r,s)=>Array.from({length:n},(_,i)=>leaf(.3+i*.3,r,s));
 const both=(L,m,z)=>L.flatMap(p=>[{p,m,z},{p:mirror(p),m,z}]);
 const frame=(P,k,m,z=2)=>[{p:inner(P,k+.03),m:'d',z:1},...ring(P,k).map(p=>({p,m,z}))];
 const BUILD=[
  /* Recruit */()=>[...frame(HEX,.8,'a'),{p:star(0,1,17),m:'s',z:4,star:1}],
  /* Private */()=>[...frame(HEX,.8,'a'),{p:chevron(2,22,13,8),m:'a',z:3},{p:star(0,15,11),m:'s',z:4,star:1}],
  /* Corporal */()=>[...frame(SHIELD,.8,'s'),{p:chevron(-3,20,12,8),m:'a',z:3},{p:chevron(11,20,12,8),m:'a',z:3},{p:[[0,-49],[7,-41],[0,-33],[-7,-41]],m:'a',z:4}],
  /* Sergeant */()=>[...frame(SHIELD,.82,'s'),{p:chevron(-9,21,11,7.5),m:'s',z:3},{p:chevron(3,21,11,7.5),m:'a',z:3},{p:chevron(15,19,11,7.5),m:'s',z:3},...both([[[31,-31],[40,-40],[37,-12],[31,-8]]],'a',2),{p:star(0,-38,11),m:'a',z:5,star:1}],
  /* Lieutenant */()=>[...both(wing(2,25,25,-14,12),'s',0),...frame(SPEAR,.79,'a'),{p:star(0,-7,16),m:'s',z:4,star:1},{p:chevron(21,16,9,7),m:'a',z:3}],
  /* Captain */()=>[...both(wing(3,31,24,-14),'s',0),...frame(SPEAR,.8,'a'),{p:star(0,-5,18),m:'s',z:5,star:1},{p:chevron(24,16,9,7),m:'a',z:3},{p:[[0,-52],[8,-41],[0,-30],[-8,-41]],m:'s',z:4}],
  /* Major */()=>[...both(wing(4,36,22,-16),'a',0),...both(laurel(5,37,8),'g',1),...frame(SHIELD,.8,'g'),{p:chevron(14,20,11,7),m:'a',z:3},{p:chevron(25,14,8,6),m:'a',z:3},{p:star(0,-10,18),m:'g',z:5,star:1}],
  /* General */()=>[...both(wing(5,43,21,-20),'g',0),...both(laurel(6,39,8.5),'a',1),...both([[[9,-39],[17,-56],[19,-34]],[[21,-33],[31,-45],[29,-26]]],'g',1),...frame(SPEAR,.8,'g'),{p:[[0,-60],[8,-42],[0,-32],[-8,-42]],m:'a',z:4},{p:star(0,-3,24),m:'g',z:6,star:1},{p:star(0,29,8),m:'s',z:5,star:1}]
 ];
 /* จุดบอกขั้น: III = 1, II = 2, I = 3 */
 const pips=(sub,div)=>{const y=54,n=sub+1;return Array.from({length:n},(_,i)=>{const x=(i-(n-1)/2)*13;return{p:[[x,y-5.5],[x+5.5,y],[x,y+5.5],[x-5.5,y]],m:div>5?'g':'s',z:4,pip:1};});};
 const BLANK=()=>[...frame(HEX,.8,'s'),{p:[[-9,-3],[9,-3],[9,3],[-9,3]],m:'s',z:3}];
 /* i = ขั้น 0–23 หรือ -1 เมื่อยังไม่มียศ */
 const plates=i=>i<0?BLANK():[...BUILD[i/3|0](),...pips(i%3,i/3|0)].sort((a,b)=>a.z-b.z);

 /* ---------- วาดเป็นพิกเซล 2D ด้วยกฎเดียวกับตัวทหาร (raster ใน js/game.js) ----------
    สีละ 4 เฉด แสงจากซ้ายบน ขอบนอกมืดหนึ่งพิกเซล และชิ้นที่อยู่หลังมืดลงตรงรอยต่อ */
 const N=64,SPAN=136,U_=SPAN/N,hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),blend=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k));
 const ramp=c=>{const[l,m,d]=c.map(hex);return[blend(d,[14,14,24],.25),blend(d,m,.55),blend(m,l,.18),blend(m,l,.82)];};
 const level=(x,y,z)=>{const l=x*-.52-y*.66+z*.54;return l<.08?0:l<.5?1:l<.86?2:3;};
 const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
 /* เฉดของหนึ่งแผ่นที่จุด x, y  -1 = นอกแผ่น */
 function shade(q,x,y){
  const p=q.p,n=p.length;let inside=false,best=1e9,ex=0,ey=0,sec=0;
  for(let i=0,j=n-1;i<n;j=i++){const a=p[j],b=p[i];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L/L)),d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);if(d<best){best=d;ex=dy/L;ey=-dx/L;sec=i;}}
  if(!inside)return-1;if(area(p)<0){ex=-ex;ey=-ey;}
  if(q.star)return level(ex*.8,ey*.8,.6);
  const X=p.map(a=>a[0]),Y=p.map(a=>a[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),thin=Math.min(x1-x0,y1-y0);
  if(best<Math.min(U_*1.5,thin*.22))return level(ex*.72,ey*.72,.7);
  const u=((x-x0)/(x1-x0)-.5)*.9,v=((y-y0)/(y1-y0)-.5)*1.1,k=level(u,v,.95);return q.m==='d'?Math.min(2,k):k;
 }
 /* วาดรายการแผ่นลงผืน N×N */
 function pixels(L,i){
  const tone=new Int8Array(N*N).fill(-1),own=new Int16Array(N*N),A=ramp(RankConfig.divisions[Math.max(0,i)/3|0].c),R=L.map(q=>({a:A,s:RAMP.grey,g:RAMP.gold,d:RAMP.black})[q.m]),c=document.createElement('canvas');c.width=c.height=N;
  L.forEach((q,k)=>{for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const t=shade(q,(x+.5)*U_-SPAN/2,(y+.5)*U_-SPAN/2-1);if(t>=0){tone[y*N+x]=t;own[y*N+x]=k;}}});
  const g=c.getContext('2d'),im=g.createImageData(N,N),D=im.data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=y*N+x,o=n*4,nb=[x>0?n-1:-1,x<N-1?n+1:-1,y>0?n-N:-1,y<N-1?n+N:-1];let t=tone[n],v;
   if(t<0){const j=nb.find(j=>j>=0&&tone[j]>=0);if(j===undefined)continue;v=R[own[j]][0];v=[v[0]*.3+6,v[1]*.28+4,v[2]*.34+8];}
   else{if(nb.some(j=>j>=0&&tone[j]>=0&&own[j]>own[n]&&L[own[j]].z>L[own[n]].z))t=Math.max(0,t-2);v=R[own[n]][t];}
   D[o]=v[0];D[o+1]=v[1];D[o+2]=v[2];D[o+3]=255;}
  g.putImageData(im,0,0);return c;
 }
 const made=new Map();
 function sheet(i){let c=made.get(i);if(!c)made.set(i,c=pixels(plates(i),i));return c;}
 /* ตรายศพร้อมใช้ในหน้าจอ */
 function insignia(i,cls=''){const c=el('canvas','insig '+cls);c.width=c.height=N;c.getContext('2d').drawImage(sheet(i),0,0);c.setAttribute('role','img');c.setAttribute('aria-label',i<0?'ยังไม่จัดอันดับ':'ตรายศ '+RankCore.at(i).n);return c;}
 return{N,SPAN,plates,pixels,sheet,insignia};
})();
