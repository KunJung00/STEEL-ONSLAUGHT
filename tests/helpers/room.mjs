/* ผู้เล่นจำลองที่ต่อเข้าห้องเล่นกับคนบน workerd จริง ใช้ร่วมกันในชุดทดสอบออนไลน์ */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync(new URL('../../js/sim.js',import.meta.url),'utf8')+';({VERSUS,Versus,Replica,UNITS})';
export const sandbox=()=>vm.runInNewContext(code,{console});
export const X=sandbox();
export const V=X.Versus;
const ids=(...n)=>n.map(a=>X.UNITS.find(u=>u.name===a).id);
export const army=(field,reserve=[],cards=[])=>({field:ids(...field),reserve:ids(...reserve),cards});
export function bind(S){
const post=async(c,path,body)=>{const r=await fetch(new URL('/api/'+path,S.url),{method:'POST',headers:{Origin:S.url.origin,Cookie:c.jar||''},body:JSON.stringify(body)}),j=r.headers.get('set-cookie');if(j)c.jar=j.split(';')[0];return{status:r.status,...await r.json()};};
const player=async name=>{const c={name};assert.equal((await post(c,'signup',{name,key:'a'.repeat(64)})).status,201);return c;};
const get=async(c,path)=>{const r=await fetch(new URL('/api/'+path,S.url),{headers:{Cookie:c.jar||''}});return{status:r.status,...await r.json()};};
/* ใส่ทหารเข้าคลังตรงในฐานข้อมูล */
const grant=async(c,...names)=>{for(const n of names)await S.db.prepare('UPDATE players SET state=json_set(state,?,1) WHERE name=?').bind('$.owned.'+n,c.name).run();};
const me=async c=>(await(await fetch(new URL('/api/me',S.url),{headers:{Cookie:c.jar}})).json()).state;
const match=(c,b)=>post(c,'match',{rules:X.VERSUS.rules,...b});
/* เก็บทุกข้อความ got('prep') รอข้อความชนิดนั้นที่ยังไม่ได้อ่าน */
function enter(c,room,{origin=S.url.origin,back=false,rules=X.VERSUS.rules}={}){
 const u=new URL(`/api/room?code=${room}&rules=${rules}${back?'&back=1':''}`,S.url);u.protocol='ws:';const w=new WebSocket(u,{headers:{Cookie:c.jar||'',Origin:origin}}),box=[],wait=[];
 const o={w,box,closed:new Promise(r=>{w.onclose=r;w.onerror=r;}),send:m=>w.send(JSON.stringify(m)),
  got:(t,sec=10)=>new Promise((ok,no)=>{const i=box.findIndex(m=>m.t===t);if(i>=0)return ok(box.splice(i,1)[0]);const k=setTimeout(()=>no(new Error(`${c.name} ไม่ได้รับ ${t} มีแต่ ${box.map(m=>m.t)}`)),sec*1000);wait.push(m=>m.t===t&&(clearTimeout(k),ok(m),true));})};
 /* คงสายเหมือนเกมจริง เซิร์ฟเวอร์ปิดสายที่เงียบเกิน 30 วินาที */
 const beat=setInterval(()=>w.readyState===1&&w.send('ping'),5e3);beat.unref();o.closed.then(()=>clearInterval(beat));
 w.onmessage=e=>{if(e.data==='pong')return;const m=JSON.parse(e.data),i=wait.findIndex(f=>f(m));if(i>=0)wait.splice(i,1);else if(m.t!=='t'||o.keep)box.push(m);};return o;
}
const duel=async(A,B,opts={})=>{const{code}=await match(A,{mode:'create',map:'desert',type:'cap',side:'att',...opts}),a=enter(A,code);assert.equal((await a.got('wait')).code,code);assert.equal((await match(B,{mode:'join',code:code.toLowerCase()})).code,code);const b=enter(B,code),p=await a.got('prep'),q=await b.got('prep');return{code,a,b,p,q};};
return{post,get,player,grant,me,match,enter,duel};
}
