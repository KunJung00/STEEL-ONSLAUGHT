/* ---- natural ground: 2 m height grid, visual only ---- */
let H=()=>0,TR=null;
function terrain(M){
 if(M.id!=='desert'&&M.id!=='forest')return null;
 const des=M.id==='desert',pad=56,c=2,nx=(M.U+pad*2)/c+1,ny=(M.V+pad*2)/c+1,g=new Float32Array(nx*ny);
 const hash=(x,y,s)=>{const n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return n-Math.floor(n)};
 const noise=(x,y,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,q=y-j,a=f*f*(3-2*f),b=q*q*(3-2*q);return(hash(i,j,s)*(1-a)+hash(i+1,j,s)*a)*(1-b)+(hash(i,j+1,s)*(1-a)+hash(i+1,j+1,s)*a)*b};
 const fbm=(x,y,s)=>noise(x,y,s)*.6+noise(x*2.1,y*2.1,s+3)*.27+noise(x*4.3,y*4.3,s+7)*.13;
 const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const raw=(u,v)=>{
  const out=Math.max(0,-u,-v,u-M.U,v-M.V);let h;
  if(des){ // wind-bent dunes: long gentle back, short steep face
   const w=u*.8+v*.45+fbm(u/45,v/45,1)*34,p=((w/27)%1+1)%1,d=p<.72?sm(p/.72):sm((1-p)/.28);
   h=d*2.9*(.25+fbm(u/38,v/38,5))+(fbm(u/52,v/52,9)-.5)*5}
  else h=(fbm(u/34,v/34,2)-.48)*13+(noise(u/9,v/9,6)-.5)*.9;
  h+=sm(out/34)*(des?3+fbm(u/22,v/22,4)*6:2+fbm(u/20,v/20,4)*7);
  if(M.river){const q=Math.abs(u-M.river(v));h*=sm((q-6)/13);if(q<8)h=-2.1*(1-sm((q-3.6)/4))}
  const e=Math.min(u+pad,v+pad,M.U+pad-u,M.V+pad-v);return -4+(h+4)*sm(e/12)};
 const near=(pts,u,v)=>{let b=1e9,q;for(let i=1;i<pts.length;i++){const[x,y]=pts[i-1],dx=pts[i][0]-x,dy=pts[i][1]-y,t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1))),a=x+t*dx,e=y+t*dy,d=Math.hypot(u-a,v-e);if(d<b){b=d;q=[a,e]}}return[b,q]};
 // pads: ground levelled under buildings and spawns so nothing floats
 const free=new Set(['rock','thicket','sandbags','river','flagpole','log','barricade','checkpoint','rubble','vehicle','crates']);
 const pads=[];
 for(const o of M.items)if(!free.has(o.t)&&!['bridge','ford'].includes(o.t))pads.push({o,h:raw(o.u,o.v),b:4});
 for(const h of M.highs)pads.push({o:h,h:raw(h.u,h.v),b:4});
 for(const s of M.spawn)pads.push({o:{u:s.u+s.w/2,v:s.v+s.d/2,w:s.w+2,d:s.d+2,r:0},h:raw(s.u+9,s.v+9),b:8});
 for(const o of M.items)if(o.t==='bridge')pads.push({o:{...o,w:o.w+5},h:0,b:6,br:1});
 const boxd=(o,u,v)=>{const a=Math.cos(o.r),s=Math.sin(o.r),x=u-o.u,y=v-o.v;return Math.hypot(Math.max(0,Math.abs(x*a+y*s)-o.w/2),Math.max(0,Math.abs(-x*s+y*a)-o.d/2))};
 // shell craters on open ground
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
  // same diagonal as the mesh triangles
  return a+b<1?g[n]+(g[n+1]-g[n])*a+(g[n+nx]-g[n])*b:g[n+nx+1]+(g[n+nx]-g[n+nx+1])*(1-a)+(g[n+1]-g[n+nx+1])*(1-b)};
 return{at,g,nx,ny,c,pad,craters,noise,river:-1.15};
}
function groundMesh(tex){
 const{g,nx,ny,c,pad}=TR,W=(nx-1)*c,D=(ny-1)*c,pos=[],uv=[],col=[],des=M.id==='desert';
 const put=(i,j,s)=>{const h=g[j*nx+i];pos.push(i*c-pad-M.U/2,h,j*c-pad-M.V/2);uv.push(i/(nx-1),1-j/(ny-1));
  const k=Math.max(.72,Math.min(1.16,(des?.93:.92)+h*(des?.035:.075)+s));col.push(k,k*(des?1-Math.max(0,-h)*.015:1),k*(des?.98:.95))};
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const h=(a,b)=>g[(j+b)*nx+i+a],s=Math.max(-.16,Math.min(.1,((h(1,0)-h(0,0))+(h(0,1)-h(0,0)))*.1)),t=TR.noise(i*.9,j*.9,3)*.06-.03;
  for(const[a,b]of[[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]])put(i+a,j+b,t+s)}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));G.setAttribute('color',new THREE.Float32BufferAttribute(col,3));G.computeVertexNormals();
 const m=new THREE.Mesh(G,new THREE.MeshLambertMaterial({map:tex,vertexColors:true}));m.receiveShadow=true;scene.add(m);
}
// painted ground detail (own random stream, so placed pieces keep their spots)
function paintNature(g,k,pad,W,D,line){
 const R=rng(909),X=u=>(u+pad)*k,dot=(u,v,s,c)=>{g.fillStyle=c;g.fillRect(X(u)|0,X(v)|0,s,s)},blob=(u,v,a,b,c,o)=>{g.globalAlpha=o;g.fillStyle=c;g.beginPath();g.ellipse(X(u),X(v),a*k,b*k,R()*3,0,TAU);g.fill();g.globalAlpha=1};
 const ru=()=>R()*W-pad,rv=()=>R()*D-pad;
 const off=(u,v,p)=>!M.roads.some(r=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)<r.w/2+p}));
 if(M.id==='desert'){
  for(let i=0;i<900;i++){const u=ru(),v=rv(),n=3+R()*4|0;if(!off(u,v,2))continue;for(let q=0;q<n;q++){const p=[];for(let t=0;t<=6;t++)p.push([u+q*1.1+Math.sin(t*1.1+u)*.35,v-4+t*1.3]);line(p,.28,q%2?'#c2955c':'#ecca94')}} // wind ripples
  for(let i=0;i<34;i++){const u=ru(),v=rv();if(!off(u,v,4))continue;blob(u,v,4+R()*4,3+R()*3,'#c69a68',.55);for(let n=0;n<16;n++){const a=R()*TAU,r=R()*4;line([[u+Math.cos(a)*r,v+Math.sin(a)*r],[u+Math.cos(a+.5)*(r+1.4),v+Math.sin(a+.5)*(r+1.4)]],.2,'#94683f')}} // cracked pans
  for(let i=0;i<60;i++){const u=ru(),v=rv();for(let n=0;n<26;n++)dot(u+(R()-.5)*9,v+(R()-.5)*7,1+R()*3|0,pick(R,['#9a6a45','#87583a','#b98a5a']))} // gravel
 }else{
  for(let i=0;i<260;i++)blob(ru(),rv(),2+R()*5,1.5+R()*4,pick(R,['#6f5a36','#3e5a2a','#76904a','#4a6a30']),.4);
  for(let i=0;i<9000;i++)dot(ru(),rv(),1+R()*3|0,pick(R,['#a07a3a','#8a5a2c','#3c5526','#8aa652','#b08c44'])); // leaf litter
  for(const r of M.roads)for(let i=1;i<r.pts.length;i++)for(let n=0;n<4;n++){const t=R(),a=r.pts[i-1],b=r.pts[i];blob(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+(R()-.5)*r.w*.5,1+R()*1.3,.5+R()*.6,pick(R,['#5d4a30','#6f8a90']),.75)} // mud and puddles
  for(let v=-pad;v<M.V+pad;v+=.5){const u=M.river(v);blob(u-6.3,v,1.6,1,'#8b7a50',.35);blob(u+6.3,v,1.6,1,'#8b7a50',.35);blob(u,v,5,1,'#3a4a3c',.5)}}
 for(const[u,v,r]of TR.craters){blob(u,v,r*1.5,r*1.4,M.id==='desert'?'#c0925c':'#6a5636',.55);blob(u,v,r*.8,r*.75,M.id==='desert'?'#8d6840':'#4a3a24',.6);for(let n=0;n<40;n++){const a=R()*TAU,q=r*(.9+R()*R()*1.3);dot(u+Math.cos(a)*q,v+Math.sin(a)*q,1+R()*3|0,M.id==='desert'?'#8f6a44':'#4f3f28')}}
}
// small 3D ground detail
function nature(B,itemsAt,roadAt){
 const R=rng(515),hu=M.U/2,hv=M.V/2,sc=(n,pad,f,p=.4)=>{for(let i=0;i<n;i++){const u=-pad+R()*(M.U+pad*2),v=-pad+R()*(M.V+pad*2);if(itemsAt(u,v,p)||roadAt(u,v,.3)||M.spawn.some(s=>u>s.u&&u<s.u+s.w&&v>s.v&&v<s.v+s.d)||(M.river&&Math.abs(u-M.river(v))<7))continue;f(u-hu,v-hv)}};
 if(M.id==='desert'){
  sc(420,30,(x,z)=>{for(let i=0;i<4;i++)B(x+(R()-.5)*.9,0,z+(R()-.5)*.9,.12,.5+R()*.6,.12,pick(R,['#c9a85a','#a88b45','#b89a50']),R()*3)});
  sc(75,34,(x,z)=>{const r=R()*3,w=2.4+R()*3;for(let i=0;i<3;i++)B(x+i*.3,i*.42,z,w*(1-i*.2),.45,w*.6*(1-i*.22),['#b06c45','#c98a5c','#9a5a3a'][i],r)}); // layered outcrops
  sc(60,20,(x,z)=>{for(let i=0;i<9;i++)B(x+(R()-.5)*4,0,z+(R()-.5)*4,.3+R()*.7,.15+R()*.4,.3+R()*.6,pick(R,['#a5623f','#8a4e34','#c08258']),R()*3)}); // scree
  sc(12,6,(x,z)=>{B(x,.1,z,.7,.5,.6,'#efe6d0');for(const s of[-1,1])B(x,.45,z+s*.6,.18,.2,.7,'#e0d4b8');for(let i=0;i<4;i++)B(x-1-i*.45,.05,z,.14,.55,1.1-i*.15,'#e6dcc4')}); // bones
  sc(16,14,(x,z)=>{B(x,0,z,.4,2.4,.4,'#6e5238');B(x+.6,1.4,z,1.3,.22,.22,'#6e5238',.5);B(x-.5,1.9,z+.2,1,.2,.2,'#7d6044',-.7)}); // dead trees
 }else{
  sc(620,34,(x,z)=>{for(let i=0;i<5;i++){const a=i*TAU/5+R();B(x+Math.cos(a)*.45,.15,z+Math.sin(a)*.45,1,.12,.28,pick(R,['#4f8a3a','#3f7432','#66a045']),-a)}}); // ferns
  sc(420,10,(x,z)=>{const c=pick(R,['#f0d24a','#e9e4f0','#c46ad0','#e2694e']);for(let i=0;i<4;i++){const a=x+(R()-.5)*1.4,b=z+(R()-.5)*1.4;B(a,0,b,.08,.5,.08,'#4d7a34');B(a,.5,b,.26,.18,.26,c)}}); // flowers
  sc(90,20,(x,z)=>{const s=.6+R()*1.2;B(x,0,z,s*1.4,s*.7,s,T.rock2,R()*3);B(x,s*.7-.05,z,s*1.1,.16,s*.8,'#5f8a3c',R())}); // mossy stones
  sc(60,14,(x,z)=>{B(x,0,z,.9,.7,.9,'#6b4a2c');B(x,.7,z,.75,.06,.75,'#c9a574');for(let i=0;i<4;i++){const a=i*TAU/4+.4;B(x+Math.cos(a)*.7,0,z+Math.sin(a)*.7,.9,.25,.25,'#5a3f26',-a)}}); // stumps, roots
  sc(70,10,(x,z)=>{for(let i=0;i<3;i++){const a=x+(R()-.5),b=z+(R()-.5);B(a,0,b,.12,.35,.12,'#e8dfca');B(a,.35,b,.4,.18,.4,'#b8452f')}}); // mushrooms
  for(let v=-54;v<M.V+54;v+=1.6){const u=M.river(v),x=u-hu,z=v-hv;if(itemsAt(u-7,v,1)||itemsAt(u+7,v,1))continue;for(const s of[-1,1])if(R()<.5){const a=x+s*(5.2+R()*1.6);B(a,0,z,.7+R(),.5+R()*.5,.7+R(),pick(R,[T.rock,T.rock2]),R()*3);if(R()<.6)for(let i=0;i<4;i++)B(a+(R()-.5)*1.2,0,z+(R()-.5)*1.2,.1,1.1+R()*.8,.1,'#8aa24e')}}
 }
}
