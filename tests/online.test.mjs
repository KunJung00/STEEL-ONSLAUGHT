/* เล่นกับคน: ห้องและการจับคู่บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {serve} from '../tools/dev.mjs';

const X=vm.runInNewContext(fs.readFileSync(new URL('../js/sim.js',import.meta.url),'utf8')+';({VERSUS,Versus,UNITS})',{console});
const V=X.Versus,ids=(...n)=>n.map(a=>X.UNITS.find(u=>u.name===a).id),army=(field,reserve=[],cards=[])=>({field:ids(...field),reserve:ids(...reserve),cards});
let S;before(async()=>{S=await serve({assets:false,limits:false});});after(()=>S.mf.dispose());
const post=async(c,path,body)=>{const r=await fetch(new URL('/api/'+path,S.url),{method:'POST',headers:{Origin:S.url.origin,Cookie:c.jar||''},body:JSON.stringify(body)}),j=r.headers.get('set-cookie');if(j)c.jar=j.split(';')[0];return{status:r.status,...await r.json()};};
const player=async name=>{const c={name};assert.equal((await post(c,'signup',{name,key:'a'.repeat(64)})).status,201);return c;};
const me=async c=>(await(await fetch(new URL('/api/me',S.url),{headers:{Cookie:c.jar}})).json()).state;
const match=(c,b)=>post(c,'match',{rules:X.VERSUS.rules,...b});
/* เก็บทุกข้อความ got('prep') รอข้อความชนิดนั้นที่ยังไม่ได้อ่าน */
function enter(c,room,{origin=S.url.origin,back=false,rules=X.VERSUS.rules}={}){
 const u=new URL(`/api/room?code=${room}&rules=${rules}${back?'&back=1':''}`,S.url);u.protocol='ws:';const w=new WebSocket(u,{headers:{Cookie:c.jar||'',Origin:origin}}),box=[],wait=[];
 const o={w,box,closed:new Promise(r=>{w.onclose=r;w.onerror=r;}),send:m=>w.send(JSON.stringify(m)),
  got:(t,sec=10)=>new Promise((ok,no)=>{const i=box.findIndex(m=>m.t===t);if(i>=0)return ok(box.splice(i,1)[0]);const k=setTimeout(()=>no(new Error(`${c.name} ไม่ได้รับ ${t} มีแต่ ${box.map(m=>m.t)}`)),sec*1000);wait.push(m=>m.t===t&&(clearTimeout(k),ok(m),true));})};
 w.onmessage=e=>{const m=JSON.parse(e.data),i=wait.findIndex(f=>f(m));if(i>=0)wait.splice(i,1);else if(m.t!=='t'||o.keep)box.push(m);};return o;
}
const duel=async(A,B,opts={})=>{const{code}=await match(A,{mode:'create',map:'desert',type:'cap',side:'att',...opts}),a=enter(A,code);assert.equal((await a.got('wait')).code,code);assert.equal((await match(B,{mode:'join',code:code.toLowerCase()})).code,code);const b=enter(B,code),p=await a.got('prep'),q=await b.got('prep');return{code,a,b,p,q};};

test('ห้องส่วนตัว: เล่นจนจบ กลับเข้ามากลางคัน เซิร์ฟเวอร์ตัดสินผลและจ่ายครั้งเดียว',{timeout:15e4},async()=>{
 const A=await player('Alpha'),B=await player('Bravo'),C=await player('Charlie'),{code,a,b,p,q}=await duel(A,B);
 assert.deepEqual([p.side,q.side,p.foe,q.foe,p.map,p.type],['att','def','Bravo','Alpha','desert','cap']);
 assert.equal((await match(C,{mode:'join',code})).code,'full');
 a.send({t:'ready',army:{field:[0],reserve:[],cards:['x']}});assert.ok((await a.got('deny')).why);
 a.send({t:'ready',army:army(['Jade','Nash','Ridge']),wager:true});await a.got('ready');assert.equal((await b.got('foe')).ready,true);b.send({t:'ready',army:army(['Lynx','Delta'])});
 const m=await a.got('battle'),n=await b.got('battle');await a.got('foe');assert.deepEqual(m.setup,n.setup);assert.equal(m.setup.wager,true);assert.equal((await me(A)).contract.Jade,2);
 /* ผู้เล่นแอบส่งผลเองไม่ได้ */
 const run=(await me(A)).run;assert.equal((await post(A,'act',{action:'finish',data:{id:run.id,win:true}})).code,'battle');
 const G=V.start(m.setup),log=[];let limit=0,back=null;
 a.send({t:'over',n:5,hash:1}); /* รายงานเท็จ ยังไม่จบจริง */
 while(!G.over){const t=await a.got('t',5);log.length=t.i;log.push(...t.c);limit=t.n;while(G.n<limit&&!G.over)V.step(G,log);
  if(limit>=120&&!back){a.send({t:'order',c:['plan','constructor']});b.send({t:'order',c:['squad','front',60,120]});b.w.close();assert.equal((await a.got('foe')).gone,3e4);back=enter(B,code,{back:true});const r=await back.got('battle');assert.deepEqual(r.setup,m.setup);assert.ok(r.n>=limit);assert.equal((await a.got('foe')).gone,0);}
 }
 assert.deepEqual(log.map(l=>l.slice(1)),[['def',['squad','front',60,120]]]);
 const r=V.result(G);a.send({t:'over',n:r.n,hash:r.hash});const e=await a.got('end'),f=await back.got('end');assert.deepEqual([e.winner,e.n,e.why],[r.winner,r.n,r.why]);
 const w=r.winner==='att',s=[await me(A),await me(B)];assert.deepEqual([e.gain.cash,f.gain.cash],w?[500,200]:[200,500]);assert.deepEqual(s.map(x=>x.cash),[e.gain.cash,f.gain.cash]);assert.deepEqual(s.map(x=>x.run),[null,null]);assert.equal(Math.max(e.gain.pts,f.gain.pts),20);
 /* เล่นอีกครั้ง สลับฝ่าย */
 a.send({t:'again'});await back.got('again');back.send({t:'again'});assert.equal((await a.got('prep')).side,'def');assert.equal((await back.got('prep')).round,2);a.send({t:'quit'});assert.equal((await back.got('bye')).code,'cancel');
});
test('ยอมแพ้: ฝ่ายที่ออกเสียแต้ม อีกฝ่ายชนะ',async()=>{
 const A=await player('Delta1'),B=await player('Echo1'),{a,b}=await duel(A,B);await S.db.prepare("UPDATE players SET state=json_set(state,'$.pts',100) WHERE name='Delta1'").run();
 for(const x of[a,b])x.send({t:'ready',army:army(['Ridge'])});await a.got('battle');await b.got('battle');a.send({t:'quit'});a.w.close();const e=await b.got('end');assert.equal(e.winner,'def');assert.match(e.why,/Delta1 ยอมแพ้/);assert.deepEqual(e.gain,{gem:160,cash:500,pts:20});const s=await me(A);assert.deepEqual([s.pts,s.cash,s.run],[80,0,null]);
});
test('ออกก่อนเริ่มรบ: ยกเลิก ไม่มีใครเสียแต้มหรือสัญญา',async()=>{
 const A=await player('Fox1'),B=await player('Golf1'),{code,a,b}=await duel(A,B);a.send({t:'ready',army:army(['Jade'])});await a.got('ready');b.send({t:'quit'});assert.match((await a.got('bye')).why,/Golf1/);
 const s=await me(A);assert.deepEqual([s.contract,s.run],[{},null]);assert.equal((await match(A,{mode:'join',code})).code,'none');
});
test('ทหารหมดสัญญาลงรบไม่ได้ และเริ่มไม่ได้ฝ่ายเดียวต้องคืนอีกฝ่าย',async()=>{
 const A=await player('Hotel1'),B=await player('India1'),{a,b}=await duel(A,B);const dry=n=>S.db.prepare("UPDATE players SET state=json_set(state,'$.contract.Jade',?) WHERE name='India1'").bind(n).run();
 await dry(0);b.send({t:'ready',army:army(['Jade'])});assert.match((await b.got('deny')).why,/หมดสัญญา/);await dry(1);b.send({t:'ready',army:army(['Jade'])});await b.got('ready');await dry(0);
 a.send({t:'ready',army:army(['Jade'])});assert.match((await a.got('bye')).why,/India1/);const s=await me(A);assert.deepEqual([s.contract.Jade,s.run],[3,null]);
});
test('จับคู่: สองคนที่รออยู่เจอกัน คนเดียวกันไม่เจอตัวเอง และคนที่ออกไปแล้วไม่ค้างในคิว',async()=>{
 const[A,B,C]=[await player('Juli1'),await player('Kilo1'),await player('Lima1')],one=(await match(A,{mode:'quick'})).code;const a0=enter(A,one);await a0.got('wait');
 const two=(await match(A,{mode:'quick'})).code;assert.notEqual(two,one);const a=enter(A,two);await a.got('wait');a.w.close();await a.closed;await new Promise(r=>setTimeout(r,200));
 const three=(await match(B,{mode:'quick'})).code;assert.notEqual(three,two);const b=enter(B,three);await b.got('wait');
 const four=(await match(C,{mode:'quick'})).code;assert.equal(four,three);const c=enter(C,four),[p,q]=[await b.got('prep'),await c.got('prep')];assert.notEqual(p.side,q.side);assert.equal(p.foe,'Lima1');b.send({t:'quit'});a0.w.close();
});
test('คำขอที่ไม่มีสิทธิ์ ข้ามเว็บ คนละรุ่น หรือไม่มีห้อง ถูกปฏิเสธ',async()=>{
 const A=await player('Mike1');assert.equal((await match({},{mode:'quick'})).code,'session');assert.equal((await match(A,{mode:'quick',rules:0})).code,'rules');for(const code of['AAAAA','x',null,'Q0000000000000000'])assert.equal((await match(A,{mode:'join',code})).code,'none');assert.equal((await match(A,{mode:'x'})).status,400);
 const{code}=await match(A,{mode:'create',map:'constructor',side:'x'});for(const[c,o]of[[{},{}],[A,{origin:'https://other.kunjung.workers.dev'}]]){const r=enter(c,code,o);await r.closed;assert.equal(r.box.length,0);}
 assert.equal((await enter(A,code,{rules:0}).got('bye')).code,'rules');assert.equal((await enter(A,'ZZZZZ').got('bye')).code,'none');
 const a=enter(A,code);await a.got('wait');for(const m of['x','{','null','[]','"a"','{"t":"order","c":["reserve"]}','{"t":"over"}','{"t":"again"}'])a.w.send(m);const b=enter(A,code);await b.got('wait');assert.equal((await a.got('bye')).code,'moved');b.send({t:'quit'});
});
