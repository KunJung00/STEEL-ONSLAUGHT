/* ใช้ร่วมกันในชุดทดสอบแผนที่ แต่ละไฟล์รันพร้อมกันคนละโปรเซส */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

export const code=fs.readFileSync(new URL('../../js/sim.js',import.meta.url),'utf8');
export const load=()=>{const c=vm.createContext({console});vm.runInContext(code+';this.X={EVO,setStage,evolve,los,UNITS,MAPS,TYPES,LEG,DAMAGE,setMap,carAt,field,cell,mid,crosses,waterAt,dist,inR,rect,slotAt,faceOf,openNear,newBattle,tick,release,botArmy,seeded,get s(){return{MAP,FIELD,GW,GH,solid,SPAWN,POINTS,SIDES,HIGHS,WALLS,COVER,WATER,BLOCK,PIECES,STAGE,SMOKE,WEATHER,ROAD,AXIS};}};',c);return c.X;};
export const X=load(),SIZE={desert:[192,128],city:[96,128],forest:[160,112],port:[192,128]},KINDS=Object.keys(X.TYPES);
export const JSON_={cap:'capture',base:'base',destroy:'destroy',escort:'escort'};
export const each=(name,fn)=>{for(const id in SIZE)for(const k of KINDS)test(`${name}: ${id} ${k}`,()=>{X.setMap(id,k);X.setStage(0);fn(X.s,id,k);X.setStage(0);});};
export const both=(s,fn)=>{for(const n of[0,1]){X.setStage(n);fn(X.s,n);}};
/* สี่มุมของกรอบ ใช้ได้ทั้งแบบตรงและแบบหมุน */
export const corners=r=>r.length<5?[[r[0],r[2]],[r[1],r[2]],[r[1],r[3]],[r[0],r[3]]]:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[r[4]+a*r[6]*r[8]-b*r[7]*r[9],r[5]+a*r[6]*r[9]+b*r[7]*r[8]]);
/* ความลึกที่ซ้อนกันของสองกรอบ ไม่เกิน 0 คือไม่ซ้อน */
export const overlap=(p,q)=>{const A=corners(p),B=corners(q);let m=1e9;for(const P of[A,B])for(let i=0;i<4;i++){const[a,b]=P[i],[c,d]=P[(i+1)%4],l=Math.hypot(c-a,d-b),n=[(d-b)/l,(a-c)/l],u=A.map(v=>v[0]*n[0]+v[1]*n[1]),w=B.map(v=>v[0]*n[0]+v[1]*n[1]);m=Math.min(m,Math.max(...u)-Math.min(...w),Math.max(...w)-Math.min(...u));}return m;};
export const center=r=>({x:(r[0]+r[1])/2,y:(r[2]+r[3])/2});
/* ระยะเดินจากจุดเกิดถึงขอบใกล้สุดของพื้นที่รัศมี R รอบจุดนั้น */
export const walk=(s,side,p,R)=>{const c=center(s.SPAWN[side]),f=X.field(X.cell(c.x,c.y));let best=1e9;for(let i=0;i<f.length;i++)if(X.dist(X.mid(i),p)<=R)best=Math.min(best,f[i]);return best;};

/* ---------- การรบจำลองสำหรับทดสอบสนามที่เปลี่ยน ---------- */
/* ทหารไม่เสียเลือด การรบจึงยาวพอให้ครบทุกช่วง */
export const long=(id,seed=5,type='cap')=>{X.setMap(id,type);const r=X.seeded(seed),G=X.newBattle(type,X.botArmy(r),X.botArmy(r),false,seed);for(const u of G.units)u.def=1;return G;};
export const run=(G,t,fn)=>{while(G.clock<t||!G.clock){G.idx=0;G.prog=0;G.obj.hp=1000;X.tick(G,.05);if(fn)fn(G);assert.ok(!G.over);}};
