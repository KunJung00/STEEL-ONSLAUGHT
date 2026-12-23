// node src/export.js : writes maps/*.json and checks every layout
const fs=require('fs'),path=require('path'),D=__dirname;
const pick=(R,a)=>a[R()*a.length|0];
eval(fs.readFileSync(D+'/data.js','utf8')+fs.readFileSync(D+'/terrain.js','utf8')+';Object.assign(globalThis,{build,analyse,problems,terrain,MISSIONS,corners,half})');
const n=(x,k=3)=>+x.toFixed(k);let bad=0;fs.mkdirSync(D+'/../maps',{recursive:true});
for(const id of['desert','city','forest','port'])for(const m in MISSIONS){
 const M=build(id,m),r=analyse(M),late=analyse(M,true),t=terrain(M),X=v=>n(60+v-M.V/2),Y=u=>n(90+u-M.U/2),P=(u,v)=>({x:X(v),y:Y(u)});
 const rect=o=>({...P(o.u,o.v),w:n(o.w),d:n(o.d),r:n(Math.PI/2-o.r,4)});
 for(const o of M.items){const g=rect(o),c=Math.cos(g.r),s=Math.sin(g.r);corners(o).forEach(([u,v])=>{const x=X(v)-g.x,y=Y(u)-g.y;if(Math.abs(Math.abs(x*c+y*s)-o.w/2)>.02||Math.abs(Math.abs(-x*s+y*c)-o.d/2)>.02){bad++}})}
 const block={wall:'WALLS',cover:'COVER',water:'WATER',evo:'WALLS',none:null},late2={desert:'COVER',city:'COVER',forest:'COVER',port:null}[id];
 const J={map:id,title:M.title,mission:m,missionName:MISSIONS[m],
  field:{across:M.V,along:M.U,x0:X(0),x1:X(M.V),y0:Y(0),y1:Y(M.U)},
  spawn:{attacker:{...P(M.spawn[0].u+9,M.spawn[0].v+9),size:18},defender:{...P(M.spawn[1].u+9,M.spawn[1].v+9),size:18}},
  objectives:{A:P(...M.A),B:P(...M.B),radius:m==='escort'?8:10,radiusB:m==='base'?20:m==='escort'?8:10},
  flanks:M.sec.map(s=>({...P(s[0],s[1]),name:s[2]})),
  escortRoad:m==='escort'?(()=>{const h=half(M.roads[0].pts),q=M.roads[0].pts;return{points:q.map(p=>P(...p)),length:n(h.leg*2,1),legToA:n(h.leg,1),legAtoB:n(h.leg,1)}})():null,
  roads:M.roads.map(q=>({kind:q.kind,width:q.w,points:q.pts.map(p=>P(...p))})),
  items:M.items.map((o,i)=>({id:i,type:o.t,...rect(o),blocks:block[o.k],...(o.k==='evo'?{after80s:late2}:{}),...(o.label?{label:o.label}:{}),preview:{u:n(o.u),v:n(o.v),r:n(o.r,4),seed:o.s}})),
  highs:M.highs.map(rect),
  terrain:t&&{note:'visual only; heights[j*nx+i] at preview u=i*cell-pad, v=j*cell-pad',cell:t.c,pad:t.pad,nx:t.nx,ny:t.ny,waterLevel:id==='forest'?t.river:null,craters:t.craters.map(c=>({...P(c[0],c[1]),radius:n(c[2],2)})),heights:Array.from(t.g,x=>n(x,2))},
  check:{walkToA:{attacker:n(r.rows[0][1],1),defender:n(r.rows[0][2],1)},walkToB:{attacker:n(r.rows[1][1],1),defender:n(r.rows[1][2],1)},clearSpawnShots:r.spawnShots}};
 const gap=Math.abs(r.rows[0][1]-r.rows[0][2])/Math.min(r.rows[0][1],r.rows[0][2])*100,p=problems(M);
 if(!M.items.some(o=>o.k==='evo')||p.length||r.spawnShots||late.spawnShots||r.miss||late.miss||gap>5)bad++;
 fs.writeFileSync(path.join(D,'../maps',id+'_'+m+'.json'),JSON.stringify(J));
 console.log(id.padEnd(7),m.padEnd(8),'items',M.items.length,'A gap',gap.toFixed(1)+'%','road',J.escortRoad?J.escortRoad.length+' m':'-',p.join(';')||'ok')}
console.log(bad?'PROBLEMS '+bad:'ALL 16 OK');process.exit(bad?1:0);
