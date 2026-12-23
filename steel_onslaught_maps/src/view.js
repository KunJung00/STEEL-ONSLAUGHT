const TH={
 desert:{name:'DESERT OUTPOST',base:'#d9b378',noise:['#cfa86c','#e3c088','#c99f66','#dcb880'],road:'#a98558',track:'#bd975f',wall:'#c9a067',dark:'#8a6a45',rock:'#a5623f',rock2:'#8a4e34',sky:'#d9b58c',fog:'#e2c29a',sun:'#ffe3b0',rim:'#d2aa70'},
 city:{name:'CITY RUINS',base:'#77756f',noise:['#6d6b66','#83817a','#65635e','#8b877e'],road:'#45464a',wall:'#a8a39a',dark:'#595752',rock:'#86827a',rock2:'#6c6963',sky:'#8d99a5',fog:'#9aa5ae',sun:'#f4ead8',rim:'#6b6a65'},
 forest:{name:'FOREST STRIKE',base:'#58733a',noise:['#4d6833','#647f42','#45602e','#6d8747'],road:'#8f7248',track:'#806a43',wall:'#8a6238',dark:'#5a3f26',rock:'#7d8178',rock2:'#62665f',sky:'#9db4a4',fog:'#a9bfae',sun:'#fff0c8',rim:'#47602f'},
 port:{name:'PORT FACILITY',base:'#8e9296',noise:['#868a8e','#979b9f','#7f8388','#a0a3a6'],road:'#53575d',wall:'#9aa3ab',dark:'#4c535b',rock:'#77736c',rock2:'#5f5b55',sky:'#8fb0c8',fog:'#a5c0d2',sun:'#fff2d6',rim:'#6f7276'}};
const BLUE='#2f6fd6',RED='#d6453a';
const stage=document.getElementById('stage');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.5:2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;stage.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(26,1,5,2500);
let scene,M,T,res,state={id:'desert',yaw:0,pitch:.72,dist:400,late:false,info:true,target:new THREE.Vector3()};

/* ---- voxel box batch ---- */
let boxes,glass;
function box(x,y,z,w,h,d,c,ry=0){boxes.push([x,y,z,w,h,d,c,ry])}
// local helper: (a,b) along item axes, y = bottom
function at(o){const cs=Math.cos(o.r),sn=Math.sin(o.r),ox=o.u-M.U/2,oz=o.v-M.V/2;
 if(!TR)return(a,y,b,w,h,d,c,r=0)=>box(ox+a*cs-b*sn,y+h/2,oz+a*sn+b*cs,w,h,d,c,-(o.r+r));
 // follow the terrain: loose pieces box by box, built pieces from their levelled pad
 const loose=['rock','thicket','sandbags','barricade','rubble','crates'].includes(o.t),wet=o.t==='river'||o.t==='ford',base=wet?TR.river:o.t==='bridge'?0:H(o.u,o.v);
 return(a,y,b,w,h,d,c,r=0)=>{const x=ox+a*cs-b*sn,z=oz+a*sn+b*cs,g=loose?H(x+M.U/2,z+M.V/2):base,s=y===0&&!(o.t==='river')?(o.t==='bridge'?2.4:.9):0;box(x,g+y+(h-s)/2,z,w,h+s,d,c,-(o.r+r))}}
const pick=(R,a)=>a[R()*a.length|0];

/* ---- asset builders ---- */
function house(o,R,B,h,wall,roof,opt={}){const{w,d}=o;B(0,0,0,w,h,d,wall);B(0,h,0,w+.4,.5,d+.4,roof);
 for(let y=1.2;y<h-1;y+=2.8){for(let a=-w/2+1.4;a<w/2-.8;a+=2.4){B(a,y,d/2,1,1.3,.15,'#2b3138');B(a,y,-d/2,1,1.3,.15,'#2b3138')}for(let b=-d/2+1.4;b<d/2-.8;b+=2.4){B(w/2,y,b,.15,1.3,1,'#2b3138');B(-w/2,y,b,.15,1.3,1,'#2b3138')}}
 B(w*.18,0,d/2+.05,1.6,2.3,.2,'#3a2b1f');if(opt.parapet){B(0,h+.5,d/2,w,.6,.3,wall);B(0,h+.5,-d/2,w,.6,.3,wall);B(w/2,h+.5,0,.3,.6,d,wall);B(-w/2,h+.5,0,.3,.6,d,wall)}}
function ruinWalls(o,R,B,h,c,floor){const{w,d}=o;B(0,0,0,w,.3,d,floor);for(const[len,fx]of[[w,(t,y,hh,l)=>B(t,y,-d/2+.35,l,hh,.7,c)],[w,(t,y,hh,l)=>B(t,y,d/2-.35,l,hh,.7,c)],[d,(t,y,hh,l)=>B(-w/2+.35,y,t,.7,hh,l,c)],[d,(t,y,hh,l)=>B(w/2-.35,y,t,.7,hh,l,c)]])for(let t=-len/2+.7;t<len/2;t+=1.4){const hh=1+R()*R()*h;fx(t,0,hh,1.4)}
 for(let i=0;i<14;i++)B((R()-.5)*w*.8,.2,(R()-.5)*d*.8,.5+R()*1.6,.3+R()*1.1,.5+R()*1.6,pick(R,[c,floor,'#6f5a47']),R()*3)}
function apartment(o,R,B){const floors=o.h||4,w=o.w,d=o.d,c=pick(R,['#a9a298','#b59d88','#8f969c','#a8937c','#c0b6a6','#8e7f73']);
 for(let f=0;f<floors;f++){const top=f===floors-1,y=f*3;
  if(!top){B(0,y,0,w,2.7,d,c);B(0,y+2.7,0,w+.5,.3,d+.5,'#66625c');for(let a=-w/2+1.3;a<w/2-.8;a+=2.2)for(const s of[-1,1]){const br=R()<.25;B(a,y+.7,s*d/2,1.1,1.4,.16,br?'#14161a':'#38485a');if(R()<.12)B(a,y+.4,s*(d/2+.5),1.5,.2,1,'#55524d')}for(let b=-d/2+1.3;b<d/2-.8;b+=2.2)for(const s of[-1,1])B(s*w/2,y+.7,b,.16,1.4,1.1,R()<.25?'#14161a':'#38485a')}
  else{for(let a=-w/2+.5;a<w/2;a+=1)for(const s of[-1,1])B(a,y,s*(d/2-.25),1,R()*R()*3,.5,c);for(let b=-d/2+.5;b<d/2;b+=1)for(const s of[-1,1])B(s*(w/2-.25),y,b,.5,R()*R()*3,1,c);
   if(R()<.7){B(-w*.2,y,-d*.15,2.6,1,2.6,'#4c4a47');B(-w*.2,y+1,-d*.15,2.2,2,2.2,'#7a6a55');B(-w*.2,y+3,-d*.15,2.4,.2,2.4,'#59503f')}B(w*.22,y,d*.2,1.6,1.1,1.2,'#9aa0a3')}}
 B(0,0,d/2+.1,2,2.4,.3,'#2a2622')}
function shop(o,R,B){house(o,R,B,4.2,pick(R,['#b9a58c','#9aa49c','#b08a78']),'#55524d',{parapet:1});const c=pick(R,['#a5433a','#3d6e8c','#9b7d2f','#4e7a4a']);for(let a=-o.w/2+.6,i=0;a<o.w/2-.4;a+=1.2,i++)B(a,2.5,o.d/2+.8,1.2,.2,1.6,i%2?c:'#d8d2c4');B(0,3.3,o.d/2+.15,o.w*.6,.8,.2,'#2d2b28')}
const FLAG=(o,B,c,a,b,h=8)=>{B(a,0,b,.25,h,.25,'#d8d8d8');B(a+1.2,h-1.6,b,2.2,1.4,.12,c)};
const sideC=o=>o.u<M.U/2?BLUE:RED;
const A={
 rock(o,R,B){for(let a=-o.w/2+1;a<o.w/2;a+=2)for(let b=-o.d/2+1;b<o.d/2;b+=2){const q=1-((a/o.w*2)**2+(b/o.d*2)**2)*.45,h=Math.max(1,q*Math.min(o.w,o.d)*.6*(.6+R()*.6));B(a,0,b,2.1,h,2.1,R()<.5?T.rock:T.rock2);if(R()<.5)B(a,h,b,1.3,.5+R(),1.3,T.rock)}},
 hangar(o,R,B){const{w,d}=o;for(let i=0;i<10;i++){const a=-w/2+w*(i+.5)/10,h=3+5*Math.sin(Math.PI*(i+.5)/10);B(a,0,0,w/10+.05,h,d,i%2?'#a89a80':'#968970');B(a,h,0,w/10+.05,.35,d+.6,'#6f6553')}B(0,0,d/2,w*.55,4.6,.3,'#3b3830');for(let a=-w*.25;a<=w*.25;a+=2)B(a,0,d/2+.2,.2,4.6,.1,'#77705f');B(0,7,d/2+.3,3,1.2,.2,sideC(o))},
 depot(o,R,B){const{w,d}=o;house(o,R,B,5,'#b98f5c','#7d5f3d',{parapet:1});for(let a=-w/2+3;a<w/2-2;a+=5)B(a,5.5,0,3,.8,d*.7,'#8c7049');for(let i=0;i<3;i++)B(-w/2+3+i*4,0,d/2+.1,3,3,.2,'#4a4438');B(w*.3,5.5,d*.2,2,1.5,2,sideC(o))},
 command(o,R,B){const{w,d}=o;house(o,R,B,4.5,T.wall,T.dark,{parapet:1});B(-w*.18,5,-d*.12,w*.5,3,d*.55,T.wall);B(-w*.18,8,-d*.12,w*.5+.5,.4,d*.55+.5,T.dark);for(let a=-w*.36;a<0;a+=1.8)B(a,6,-d*.12+d*.28,1,1.2,.15,'#2b3138');B(w*.28,5,d*.2,2.4,1.2,1.8,'#777f86');B(-w*.3,8.4,-d*.2,.2,4,.2,'#444');FLAG(o,(a,y,b,...r)=>B(a,y+4.5,b,...r),sideC(o),w*.38,-d*.35,6)},
 radar(o,R,B){ruinWalls(o,R,B,4.5,T.wall,'#8d7452');B(-2,0,-1,3,6,3,T.dark);B(-2,6,-1,1,2,1,'#666');for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){const r=Math.hypot(i,k);if(r<=3.2&&!(i>1&&k<-1))B(-2+i*1.1,7.6+r*r*.18,-1+k*1.1,1.1,.4,1.1,'#b9b7ae')}B(-2,9,-1,.3,2.4,.3,'#555');B(3,0,2,4,1,.6,'#b9b7ae',.5)},
 antenna(o,R,B){B(0,0,0,4,.6,4,'#8a8378');for(let y=.6;y<18;y+=2){const s=1.8-y*.07;for(const[x,z]of[[1,1],[1,-1],[-1,1],[-1,-1]])B(x*s,y,z*s,.25,2,.25,y%4<2?'#c4523c':'#e3ddd0');B(0,y+2,0,s*2,.15,.15,'#777');B(0,y+2,0,.15,.15,s*2,'#777')}B(0,18.6,0,.5,1,.5,'#ff5533');B(.9,14,0,.3,1.8,1.8,'#ddd')},
 generator(o,R,B){B(0,0,0,o.w,.3,o.d,'#444');B(-.3,.3,0,o.w*.7,1.8,o.d*.85,'#6c7350');B(o.w*.33,.3,0,o.w*.22,1.4,o.d*.7,'#50563d');for(let a=-1.4;a<.8;a+=.5)B(a,.8,o.d*.43,.2,.9,.1,'#23261c');B(-1,2.1,0,.3,1.2,.3,'#333');B(.6,2.1,0,.8,.25,.6,'#e0b23a')},
 sandwall(o,R,B){const h=(o.k==='evo'&&state.late)?1:3;for(let y=0;y<h;y+=.75)for(let a=-o.w/2+.8+(y%1.5?.4:0);a<o.w/2-.4;a+=1.55){if(state.late&&R()<.2)continue;B(a,y,0,1.5,.72,o.d,o.k==='evo'?'#d9973f':T.wall)}if(state.late)for(let i=0;i<10;i++)B((R()-.5)*o.w,0,(R()-.5)*5,.8,.5,.8,T.wall,R()*3)},
 tower(o,R,B){const c=M.id==='forest'?'#7a5530':'#8c6b46';for(const x of[-1.7,1.7])for(const z of[-1.7,1.7])B(x,0,z,.5,7,.5,c);for(let y=2;y<7;y+=2.4){B(0,y,1.7,3.6,.25,.2,c);B(0,y,-1.7,3.6,.25,.2,c);B(1.7,y,0,.2,.25,3.6,c);B(-1.7,y,0,.2,.25,3.6,c)}B(0,7,0,4.8,.4,4.8,c);B(0,7.4,2.2,4.8,1,.3,T.wall);B(0,7.4,-2.2,4.8,1,.3,T.wall);B(2.2,7.4,0,.3,1,4.8,T.wall);B(-2.2,7.4,0,.3,1,4.8,T.wall);for(const x of[-2,2])for(const z of[-2,2])B(x,8.4,z,.25,1.8,.25,c);B(0,10.2,0,5.4,.5,5.4,sideC(o));B(0,10.7,0,3,.4,3,sideC(o));B(2.6,0,0,.15,7,.9,c)},
 bunker(o,R,B){const{w,d}=o;B(0,0,0,w,2.4,d,T.wall);B(0,2.4,0,w*.86,.7,d*.82,T.dark);B(0,3.1,0,w*.6,.3,d*.55,T.wall);for(const s of[-1,1])B(0,1.3,s*d/2,w*.6,.45,.2,'#1d1a15');B(w/2,0,0,.25,2,1.6,'#3a2f24');for(let a=-w/2;a<=w/2;a+=1.3)B(a,0,d/2+.5,1.2,.6,.7,'#bba377')},
 ruin(o,R,B){ruinWalls(o,R,B,4,T.wall,T.dark)},
 wreck(o,R,B){const c=pick(R,['#6b5a42','#7a4a32','#5a6048']);B(0,.6,0,o.w*.9,1.1,o.d*.75,c);B(o.w*.18,1.7,0,o.w*.34,1.2,o.d*.7,c);B(o.w*.36,2,0,.1,.7,o.d*.55,'#20262c');for(const a of[-.32,.32])for(const b of[-1,1])if(R()<.8)B(a*o.w,0,b*o.d*.4,1.3,1.2,.5,'#22201d');B(-o.w*.3,1.7,.4,1.8,.6,1.4,'#35302a',.5);B(o.w*.6,0,o.d*.5,1.2,.4,.5,'#22201d',1)},
 tank(o,R,B){B(0,.3,-o.d*.35,o.w,1,1,'#2f2c27');B(0,.3,o.d*.35,o.w,1,1,'#2f2c27');B(0,.8,0,o.w*.85,1.2,o.d*.6,'#7b6a45');B(-.4,2,0,o.w*.4,1,o.d*.5,'#6c5c3b',.5);B(1.8,2.3,1,3.4,.4,.4,'#4a4030',.5)},
 crates(o,R,B){for(let a=-o.w/2+.9;a<o.w/2;a+=1.7)for(let b=-o.d/2+.9;b<o.d/2;b+=1.7){const n=1+(R()<.35);for(let i=0;i<n;i++){B(a,i*1.3,b,1.55,1.25,1.55,i%2?'#9a7443':'#8a6538');B(a,i*1.3+.5,b,1.6,.2,1.6,'#5e4425')}}},
 containers(o,R,B){const c=['#b4533a','#3b6c96','#5b7d4c','#c39a35'];const n=o.d>o.w;for(let i=0;i<2;i++){const col=pick(R,c),a=n?(i-.5)*o.w/2:0,b=n?0:(i-.5)*o.d/2,w=n?o.w/2-.1:o.w,d=n?o.d:o.d/2-.1;B(a,0,b,w,2.6,d,col);B(a,2.6,b,w,.15,d,'#ddd5c0');for(let t=-(n?d:w)/2+.6;t<(n?d:w)/2;t+=.9)n?B(a,.2,b+t,w+.1,2.2,.2,col):B(a+t,.2,b,.2,2.2,d+.1,col)}},
 sandbags(o,R,B){const L=Math.max(o.w,o.d),n=o.d>o.w;for(let y=0;y<1.2;y+=.42)for(let t=-L/2+.55+(y>.3&&y<.6?.45:0);t<L/2-.3;t+=1.05)n?B(0,y,t,Math.min(o.w,1.4)-y*.3,.4,1,'#bda472'):B(t,y,0,1,.4,Math.min(o.d,1.4)-y*.3,'#bda472')},
 tent(o,R,B){const{w,d}=o,c=M.id==='forest'?['#52673a','#5f7443']:['#a99668','#b8a577'];for(let i=0;i<5;i++)B(0,i*.7,0,w,.75,d*(1-i*.19),c[i%2]);B(w/2,0,0,.2,2,d*.3,'#2a2a20');for(const s of[-1,1])B(s*w/2,0,d*.55,.2,.9,.2,'#5a4630');B(0,3.5,0,w+.3,.2,.3,sideC(o))},
 watertank(o,R,B){for(const x of[-2,2])for(const z of[-2,2])B(x,0,z,.4,3,.4,'#6b5a44');B(0,3,0,5.4,4,3.6,'#b9b2a2');B(0,3,0,3.6,4,5.4,'#b9b2a2');for(const y of[3.6,5.8])B(0,y,0,5.5,.25,5.5,'#776f60');B(0,7,0,3,.5,3,'#776f60')},
 flagpole(o,R,B){const h=o.big?14:9;B(0,0,0,o.big?2.6:1.6,.5,o.big?2.6:1.6,'#8a8378');B(0,.5,0,.3,h,.3,'#d8d8d8');B(1.6,h-1.6,0,3,1.9,.15,o.big?'#d6453a':'#f2efe6')},
 objective(o,R,B){B(0,0,0,5,.5,5,'#3a3d42');B(0,.5,0,3.2,2.6,3.2,'#c4523c');B(0,3.1,0,3.4,.4,3.4,'#e3b23a');B(0,3.5,0,.5,4,.5,'#555a60');B(0,6.8,0,2.6,.3,.3,'#c9c9c9');B(0,7.5,0,.7,.7,.7,'#ff4a36')},
 vehicle(o,R,B){for(const a of[-2.3,0,2.3])for(const b of[-1.7,1.7])B(a,0,b,1.6,1.4,.6,'#22242a');B(-.8,.9,0,4.8,1.9,3.2,'#4f6b8f');B(-.8,2.8,0,4.6,.6,3,'#d8d2c0');B(2.5,.9,0,2,2.2,3.2,'#3f5878');B(3.3,2,0,.5,.8,2.6,'#20262c');B(-.8,3.4,0,1.2,.5,1.2,'#e3b23a')},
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
 thicket(o,R,B){if(o.k==='evo'&&state.late){for(let i=0;i<7;i++){const a=(R()-.5)*o.w,b=(R()-.5)*o.d;B(a,0,b,.9,.8,.9,'#6b4b2d');B(a+.8,0,b,2.6,.6,.6,'#5a3f26',R()*3)}return}for(let a=-o.w/2+1.2;a<o.w/2;a+=2.3)for(let b=-o.d/2+1.2;b<o.d/2;b+=2.3)tree(B,a+(R()-.5),b+(R()-.5),R)},
 log(o,R,B){const n=o.d>o.w,L=n?o.d:o.w;n?B(0,0,0,1.2,1.1,L,'#6b4a2c'):B(0,0,0,L,1.1,1.2,'#6b4a2c');for(const s of[-1,1])n?B(0,.1,s*L/2,1,.9,.15,'#c9a574'):B(s*L/2,.1,0,.15,.9,1,'#c9a574');B(n?.5:1.5,.8,n?1.5:.5,.35,1.1,.35,'#5a3f26')},
 cabin(o,R,B){const{w,d}=o;for(let y=0;y<3.2;y+=.55)B(0,y,0,w,.5,d,y%1.1<.5?'#8a5f36':'#734e2c');for(let i=0;i<4;i++)B(0,3.3+i*.6,0,w+.8,.65,(d+1.2)*(1-i*.25),i%2?'#4d3a2b':'#5e4734');B(1,0,d/2,1.4,2.2,.2,'#35261a');B(-2,1.2,d/2,1.2,1,.2,'#e8cf8a');B(-w*.3,4,0,.9,2.4,.9,'#77736a')},
 shelter(o,R,B){const{w,d}=o;for(const x of[-1,1])for(const z of[-1,1])B(x*w*.46,0,z*d*.46,.4,3.2,.4,'#6b4b2d');B(0,3.2,0,w+.6,.35,d+.6,'#56683c');B(0,3.55,0,w*.6,.3,d*.6,'#647848');for(let a=-w/3;a<=w/3;a+=2){B(a,0,-d*.2,1.6,1.3,1.6,'#9a7443');B(a,0,d*.2,1.1,1.5,1.1,'#4d5a3a')}},
 logging(o,R,B){const{w,d}=o;A.shelter({...o,w:w*.55,d},R,(a,...r)=>B(a-w*.22,...r));B(-w*.22,0,0,4,1,2,'#6d6a62');B(-w*.22,1,0,.15,1.4,1.4,'#c8ccd0');for(let i=0;i<3;i++)for(let k=0;k<5-i;k++)B(w*.24+0,i*.9,-d*.35+k*1.1+i*.55,w*.4,.9,1,k%2?'#7a5530':'#8a6238');B(w*.3,0,d*.32,3,1.6,2,'#b0562f');B(w*.3,1.6,d*.32,1.6,1.3,1.8,'#3a3f44')},
 warehouse(o,R,B){const{w,d}=o,c=pick(R,['#9aa9b5','#a8a294','#8fa39a']);house({...o,h:0},R,B,6,c,'#5c636b');for(let a=-w/2+1;a<w/2;a+=2.2)B(a,6.5,0,1,.5,d*.92,'#717981');for(let a=-w*.28;a<=w*.3;a+=w*.28){B(a,0,d/2+.15,w*.18,3.8,.2,'#56606a');for(let y=.4;y<3.8;y+=.5)B(a,y,d/2+.3,w*.18,.1,.1,'#3d454d');B(a,3.9,d/2+.3,w*.2,.3,.3,'#e0b23a')}},
 control(o,R,B){B(0,0,0,7,3,7,'#aab2b8');B(0,3,0,4,11,4,'#c3c9ce');for(let y=4;y<13;y+=2.4)B(0,y,2.05,1,1.2,.1,'#2b3a48');B(0,14,0,8,.5,8,'#5c636b');B(0,14.5,0,6.6,2.4,6.6,'#3f6076');for(const x of[-3.3,0,3.3]){B(x,14.5,3.35,.3,2.4,.2,'#dde2e6');B(x,14.5,-3.35,.3,2.4,.2,'#dde2e6')}B(0,16.9,0,7.4,.5,7.4,'#c3c9ce');B(0,17.4,0,.3,4,.3,'#444');B(0,21,0,.6,.6,.6,'#ff4a33');B(1.6,17.4,1,2,1.2,.3,'#ddd',.6)},
 gantry(o,R,B){const c='#e3a82b';for(const x of[-5,5])for(const z of[-3,3]){B(x,0,z,1,16,1,c);B(x,0,z,1.8,.8,1.8,'#333')}for(const z of[-3,3]){B(0,16,z,12,1.2,1.2,c);B(0,8,z,10,.5,.5,c)}for(const x of[-5,5])B(x,16,0,1.2,1.2,7,c);B(0,17.2,0,2,1.2,30,c);B(0,15,9,3,2,2.6,'#d8d8d8');B(0,7,11,.15,8,.15,'#222');B(0,4.5,11,6,2.6,2.6,'#3b6c96')},
 containerRow(o,R,B){const c=['#b4533a','#3b6c96','#5b7d4c','#c39a35','#8d8f94','#7a4568'],n=o.d>o.w,L=n?o.d:o.w,W=n?o.w:o.d,k=Math.max(1,Math.round(L/6.4));if(o.k==='evo'&&state.late)return;
  for(let i=0;i<k;i++){const t=-L/2+L*(i+.5)/k,h=1+(R()*2.3|0),len=L/k-.25;for(let y=0;y<h;y++){const col=pick(R,c),P=(t2,yy,bb,l,hh,dd,cc)=>n?B(bb,yy,t2,dd,hh,l,cc):B(t2,yy,bb,l,hh,dd,cc);P(t,y*2.65,0,len,2.6,W,col);for(let q=-len/2+.5;q<len/2;q+=.8)P(t+q,y*2.65+.2,0,.18,2.2,W+.12,col);P(t+len/2,y*2.65+.2,0,.1,2.2,.15,'#222')}}},
 fueltank(o,R,B){const r=o.w/2;for(const[x,z]of[[r*1.9,r*1.2],[r*1.2,r*1.9],[r*1.65,r*1.65]])B(0,0,0,x,7,z,'#d9d6cc');B(0,5,0,r*1.95,.5,r*1.25,'#b4533a');B(0,5,0,r*1.25,.5,r*1.95,'#b4533a');B(0,7,0,r*1.1,.8,r*1.1,'#b5b2a8');B(r+.2,0,0,.2,7.4,.8,'#555');B(0,.5,r+.3,o.w,.6,.6,'#6d7276')},
 forklift(o,R,B){B(-.4,.4,0,2.8,1.2,2,'#e3a82b');B(-.8,1.6,0,1.6,1.5,1.8,'#3a3f44');B(-.8,3.1,0,1.9,.2,2,'#e3a82b');for(const z of[-.7,.7]){B(1.2,0,z,.2,3.8,.2,'#444');B(2,.3,z,1.6,.15,.3,'#555')}for(const x of[-1.3,.5])for(const z of[-1,1])B(x,0,z,.9,.9,.4,'#1b1b1b')},
 pallets(o,R,B){for(let a=-o.w/2+1;a<o.w/2;a+=2)for(let b=-o.d/2+1;b<o.d/2;b+=2){B(a,0,b,1.8,.3,1.8,'#8a6a42');const h=R()*1.6;if(h>.5){B(a,.3,b,1.5,h,1.5,pick(R,['#b59a72','#8a8f76','#9a7443']));B(a,.3+h,b,1.6,.08,.3,'#2f2f2a');B(a,.3+h,b,.3,.09,1.6,'#2f2f2a')}}},
 pipes(o,R,B){const n=o.d>o.w,L=n?o.d:o.w;for(let i=0;i<3;i++)for(let k=0;k<3-i;k++){const off=-1+k*1+i*.5;n?B(off,i*.8,0,.85,.85,L,'#8b939a'):B(0,i*.8,off,L,.85,.85,'#8b939a')}for(const s of[-.3,.3])n?B(0,0,s*L,3.2,1,.3,'#c4553a'):B(s*L,0,0,.3,1,3.2,'#c4553a')},
 sea(o,R,B){},
};
function tree(B,a,b,R,big=1){const k=R(),s=(.8+R()*.6)*big;if(k<.62){B(a,0,b,.45*s,1.4*s,.45*s,'#5a3f26');const g=pick(R,['#2f5a2e','#376534','#284f2b']);for(let i=0;i<4;i++)B(a,(1.1+i*.95)*s,b,(3-i*.68)*s,1*s,(3-i*.68)*s,g,i*.4)}else if(k<.88){B(a,0,b,.6*s,2.6*s,.6*s,'#6b4a2c');const g=pick(R,['#4f8436','#5d9440','#467a33']);B(a,2.4*s,b,3.4*s,1.6*s,3.4*s,g);B(a+.6*s,3.6*s,b-.4*s,2.2*s,1.3*s,2.2*s,g);B(a-1*s,2*s,b+.8*s,1.8*s,1.2*s,1.8*s,g)}else{B(a,0,b,.4*s,4.2*s,.4*s,'#7a5c3a');for(let i=0;i<6;i++){const an=i*TAU/6;B(a+Math.cos(an)*1.3*s,4*s-(i%2)*.3,b+Math.sin(an)*1.3*s,2.6*s,.3,.9*s,'#3f8a46',-an)}B(a,4.1*s,b,1*s,.6*s,1*s,'#2f6a34')}}

/* ---- ground ---- */
function ground(R){const pad=56,W=M.U+pad*2,D=M.V+pad*2,k=4,cv=document.createElement('canvas');cv.width=W*k;cv.height=D*k;const g=cv.getContext('2d');g.fillStyle=T.base;g.fillRect(0,0,W*k,D*k);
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
 const t=new THREE.CanvasTexture(cv);t.magFilter=THREE.NearestFilter;t.anisotropy=8;return{t,W,D,pad}}
function plane(w,h,mat,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m}

/* ---- surroundings on all four sides + small props ---- */
function surround(R){const hu=M.U/2,hv=M.V/2,B=TR?(x,y,z,w,h,d,c,r=0)=>{const s=y===0?.8:0;box(x,H(x+hu,z+hv)+y+(h-s)/2,z,w,h+s,d,c,r)}:(x,y,z,w,h,d,c,r=0)=>box(x,y+h/2,z,w,h,d,c,r);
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
  for(const v of[14,42,76,104]){const x=ru(v)-hu+2,z=v-hv,B=(x,y,z,w,h,d,c,r)=>box(x,TR.river+y+h/2,z,w,h,d,c,r);B(x,.1,z,1.6,.5,3.8,'#8a5a36',.2);B(x,.6,z,1,.15,2.6,'#3a2b1f',.2)}
  for(const[u,v]of[[24,52],[M.U-24,58],[62,24],[96,92]]){const x=u-hu,z=v-hv;B(x,0,z,.25,2,.25,'#5a3f26');B(x+.5,1.5,z,1.6,.45,.15,'#b08a55');B(x-.4,1,z,1.4,.4,.15,'#9a7443')}
  for(const[u,v,r]of[[16,30,.3],[34,94,-.2],[124,18,.1],[144,86,.5],[100,48,1.4]]){const B2=at({u,v,r});for(let a=-4;a<=4;a+=1.6){B2(a,0,0,.25,R()<.3?.5:1.3,.25,'#7a5c3a');if(R()<.7)B2(a+.8,.8,0,1.6,.18,.12,'#8a6a45',0)}}
  for(const s of M.spawn)for(const dv of[-7,8]){const u=s.u+9,v=s.v+12+dv,x=u-hu,z=v-hv;B(x,0,z,1,.25,1,'#4a4038');B(x,.2,z,.45,.6,.45,'#ff9a2e');B(x,.7,z,.2,.5,.2,'#ffd34d');B(x+1.4,0,z,.5,.45,1.4,'#6b4a2c');B(x-1.2,0,z+1,.8,.7,.8,'#56683c')}}
 if(M.id==='port'){
  // west / east: industrial yards, north: rail and town, south: open sea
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
function soldiers(R){for(const[i,s]of M.spawn.entries()){const c=i?RED:BLUE,f=i?-1:1,box=(x,y,z,w,h,d,c)=>boxes.push([x,y+H(x+M.U/2,z+M.V/2),z,w,h,d,c,0]);for(let r=0;r<5;r++)for(let k=0;k<7;k++){const x=s.u+s.w/2-f*(r*1.8-3.6)-M.U/2,z=s.v+4+k*2.6-M.V/2;box(x,.35,z-.18,.3,.7,.25,'#2c2a26');box(x,.35,z+.18,.3,.7,.25,'#2c2a26');box(x,1.05,z,.45,.75,.75,c);box(x,1.65,z,.45,.45,.45,'#e3b58c');box(x,1.95,z,.6,.28,.6,c);box(x+f*.4,1.15,z+.3,.9,.18,.14,'#1d1d1d')}
  for(const dv of[-1,1]){const x=s.u+(i?s.w-1:1)-M.U/2,z=s.v+s.d/2+dv*(M.id==='city'?8.4:14)-M.V/2;box(x,4,z,.3,8,.3,'#ddd');box(x+f*1.5,7,z,2.8,1.8,.15,c)}}}
