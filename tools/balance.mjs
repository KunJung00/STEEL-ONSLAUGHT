/* จำลองบอตสู้บอต: node tools/balance.mjs [รอบต่อผัง=200] [แผนที่,...] [ภารกิจ,...] [--sim=ไฟล์ sim.js อื่น] [--json]
   ทุกผังใช้กองทัพและ seed ชุดเดียวกัน (seed 1..n) จึงเทียบก่อนและหลังแก้ได้ กระจายงานเกือบทุกคอร์ */
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const args=process.argv.slice(2),opt=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('='))),pos=args.filter(a=>!a.startsWith('--'));
const file=opt.sim||fileURLToPath(new URL('../js/sim.js',import.meta.url));
const load=()=>{const c=vm.createContext({console});vm.runInContext(fs.readFileSync(file,'utf8')+';this.X={setMap,newBattle,tick,release,botArmy,seeded,MAPS,TYPES};',c);return c.X;};
function play(X,id,type,seed){
 X.setMap(id,type);const r=X.seeded(seed),a=X.botArmy(r),d=X.botArmy(r),G=X.newBattle(type,a,d,false,seed),n={att:a.field.length,def:d.field.length};G.bot={att:true,def:true};
 while(!G.over){X.tick(G,.05);for(const s of['att','def'])if(!G.released[s]&&G.reserve[s].length&&(G.units.filter(u=>!u.dead&&u.side===s).length<n[s]*.45||(s==='def'&&G.idx===1)))X.release(G,s);}
 return{win:G.winner==='att',idx:G.idx,t:G.clock,why:G.why,wear:G.world?G.world.log.length:0};
}
if(process.send){const X=load();process.on('message',j=>{if(!j)process.exit();const o=[];for(let s=j.from;s<j.to;s++)o.push(play(X,j.id,j.type,s));process.send({j,o});});process.send('ready');}
else{
 const X=load(),N=+(pos[0]||200),maps=(pos[1]||X.MAPS.map(m=>m.id).join()).split(','),types=(pos[2]||Object.keys(X.TYPES).join()).split(','),jobs=[],R={};
 for(const id of maps)for(const type of types){R[id+' '+type]=[];for(let s=1;s<=N;s+=10)jobs.push({id,type,from:s,to:Math.min(N+1,s+10)});}
 const w=Math.min(jobs.length,Math.max(1,os.cpus().length-2));await Promise.all(Array.from({length:w},()=>new Promise(done=>{const p=fork(fileURLToPath(import.meta.url),args.filter(a=>a.startsWith('--sim')));p.on('message',m=>{if(m.o)R[m.j.id+' '+m.j.type].push(...m.o);p.send(jobs.shift()||0);});p.on('exit',done);})));
 const pc=v=>(v*100).toFixed(1).padStart(5)+'%',T=L=>{const n=L.length,p=L.filter(o=>o.win).length/n;return{n,p,e:1.96*Math.sqrt(p*(1-p)/n),A:L.filter(o=>o.idx>0||o.win).length/n,t:L.reduce((a,o)=>a+o.t,0)/n};};
 if('json'in opt)console.log(JSON.stringify(Object.fromEntries(Object.entries(R).map(([k,L])=>[k,T(L)]))));
 else for(const id of maps){let sum=0;for(const type of types){const r=T(R[id+' '+type]);sum+=r.p;console.log(id.padEnd(7),type.padEnd(8),'บุกชนะ',pc(r.p),'±'+pc(r.e).trim(),' ถึงจุด B',pc(r.A),' เฉลี่ย',r.t.toFixed(0)+' วิ');}console.log(id.padEnd(7),'เฉลี่ย  ','บุกชนะ',pc(sum/types.length),'\n');}
}
