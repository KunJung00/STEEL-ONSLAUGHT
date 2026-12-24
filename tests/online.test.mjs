/* เล่นกับคน: ห้องและการจับคู่บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';
import {X,V,army,bind} from './helpers/room.mjs';

let S,H;before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);});after(()=>S.mf.dispose());
const post=(...a)=>H.post(...a),player=n=>H.player(n),me=c=>H.me(c),match=(...a)=>H.match(...a),enter=(...a)=>H.enter(...a),duel=(...a)=>H.duel(...a);

test('ห้องส่วนตัว: เล่นจนจบ กลับเข้ามากลางคัน เซิร์ฟเวอร์ตัดสินผลและจ่ายครั้งเดียว',{timeout:15e4},async()=>{
 const A=await player('Alpha'),B=await player('Bravo'),C=await player('Charlie'),{code,a,b,p,q}=await duel(A,B);
 assert.deepEqual([p.side,q.side,p.foe,q.foe,p.map,p.type],['att','def','Bravo','Alpha','desert','cap']);
 assert.equal((await match(C,{mode:'join',code})).code,'full');
 a.send({t:'ready',army:{field:[0],reserve:[],cards:['x']}});assert.ok((await a.got('deny')).why);
 a.send({t:'ready',army:army(['Jade','Ridge'])});assert.match((await a.got('deny')).why,/ยังไม่ได้สะสม/);await H.grant(A,'Jade','Nash');await H.grant(B,'Delta');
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
 const w=r.winner==='att',s=[await me(A),await me(B)];assert.deepEqual([e.gain.cash,f.gain.cash],w?[500,200]:[200,500]);assert.deepEqual(s.map(x=>x.cash),[e.gain.cash,f.gain.cash]);assert.deepEqual(s.map(x=>x.run),[null,null]);assert.deepEqual([e.gain.rank,f.gain.rank],[undefined,undefined]);assert.deepEqual(s.map(x=>x.xp),[e.gain.xp,f.gain.xp]);assert.ok(Math.max(...s.map(x=>x.xp))>=100);
 /* เล่นอีกครั้ง สลับฝ่าย */
 a.send({t:'again'});await back.got('again');back.send({t:'again'});assert.equal((await a.got('prep')).side,'def');assert.equal((await back.got('prep')).round,2);a.send({t:'quit'});assert.equal((await back.got('bye')).code,'cancel');
});
test('ยอมแพ้: ฝ่ายที่ออกเสียแต้ม อีกฝ่ายชนะ',async()=>{
 const A=await player('Delta1'),B=await player('Echo1'),{a,b}=await duel(A,B);
 for(const x of[a,b])x.send({t:'ready',army:army(['Ridge'])});await a.got('battle');await b.got('battle');a.send({t:'quit'});a.w.close();const e=await b.got('end');assert.equal(e.winner,'def');assert.match(e.why,/Delta1 ยอมแพ้/);assert.deepEqual([e.gain.gem,e.gain.cash],[160,500]);const s=await me(A);assert.deepEqual([s.xp,s.cash,s.run,s.rank.l],[0,0,null,0]);
});
test('ออกก่อนเริ่มรบ: ยกเลิก ไม่มีใครเสียแต้มหรือสัญญา',async()=>{
 const A=await player('Fox1'),B=await player('Golf1'),{code,a,b}=await duel(A,B);await H.grant(A,'Jade');a.send({t:'ready',army:army(['Jade'])});await a.got('ready');b.send({t:'quit'});assert.match((await a.got('bye')).why,/Golf1/);
 const s=await me(A);assert.deepEqual([s.contract,s.run],[{},null]);assert.equal((await match(A,{mode:'join',code})).code,'none');
});
test('ทหารหมดสัญญาลงรบไม่ได้ และเริ่มไม่ได้ฝ่ายเดียวต้องคืนอีกฝ่าย',async()=>{
 const A=await player('Hotel1'),B=await player('India1'),{a,b}=await duel(A,B);await H.grant(A,'Jade');await H.grant(B,'Jade');const dry=n=>S.db.prepare("UPDATE players SET state=json_set(state,'$.contract.Jade',?) WHERE name='India1'").bind(n).run();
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
