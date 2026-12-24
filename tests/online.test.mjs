/* เล่นกับคน: ห้องและการจับคู่บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';
import {X,army,bind,sandbox} from './helpers/room.mjs';

let S,H;before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);});after(()=>S.mf.dispose());
const post=(...a)=>H.post(...a),player=n=>H.player(n),me=c=>H.me(c),match=(...a)=>H.match(...a),enter=(...a)=>H.enter(...a),duel=(...a)=>H.duel(...a);

/* จับคู่สองคนผ่านคิวทั่วไป */
const quick=async(A,B)=>{const x=(await match(A,{mode:'quick'})).code,a=enter(A,x);await a.got('wait');const y=(await match(B,{mode:'quick'})).code;assert.equal(y,x);const b=enter(B,y),p=await a.got('prep'),q=await b.got('prep');return{a,b,p,q,code:x};};
/* เล่นภาพที่เซิร์ฟเวอร์ส่งมาแบบเดียวกับเกม แต่ละคนมีค่าของแผนที่เป็นของตัวเอง */
const watch=m=>{const X=sandbox();return{X,G:X.Replica.open(m)};};

test('ห้องส่วนตัว: เซิร์ฟเวอร์ส่งเฉพาะสิ่งที่มีสิทธิ์เห็น ตัดสินผลเอง ไม่มีรางวัลและไม่หักสัญญา',{timeout:15e4},async()=>{
 const A=await player('Alpha'),B=await player('Bravo'),C=await player('Charlie'),{code,a,b,p,q}=await duel(A,B);
 assert.deepEqual([p.side,q.side,p.foe,q.foe,p.map,p.type,p.free],['att','def','Bravo','Alpha','desert','cap',true]);
 assert.equal((await match(C,{mode:'join',code})).code,'full');
 a.send({t:'ready',army:{field:[0],reserve:[],cards:['x']}});assert.ok((await a.got('deny')).why);
 a.send({t:'ready',army:army(['Jade','Ridge'])});assert.match((await a.got('deny')).why,/ยังไม่ได้สะสม/);await H.grant(A,'Jade','Nash');await H.grant(B,'Delta');
 a.send({t:'ready',army:army(['Jade','Nash','Ridge']),wager:true});await a.got('ready');assert.equal((await b.got('foe')).ready,true);b.send({t:'ready',army:army(['Lynx','Delta'],['Ridge'],['tank'])});
 const m=await a.got('battle'),n=await b.got('battle');await a.got('foe');
 /* ข้อความเริ่มรบไม่มี seed ทัพ หรือเดิมพันของอีกฝ่าย */
 for(const x of[m,n])assert.deepEqual([x.setup,x.log,x.seed],[undefined,undefined,undefined]);assert.deepEqual([m.army,m.wager,n.wager],[army(['Jade','Nash','Ridge']),true,false]);assert.ok(m.s.a.length===3&&m.s.a.every(u=>u[0]>0)&&n.s.a.length===2&&n.s.a.every(u=>u[0]>0));assert.ok(!JSON.stringify(m).includes('tank'));
 a.keep=true;const{X,G}=watch(m);let back=null,e=null;a.send({t:'over',n:5,hash:1});const fin=a.got('end',140).then(x=>e=x);
 for(;;){const t=await Promise.race([a.got('t',12),fin]);if(t===e)break;if(!G.contact)assert.ok(!t.a||t.g&&t.g.con);G.queue.push(t);while(X.Replica.play(G));
  if(G.n>=120&&!back){a.send({t:'order',c:['constructor',[1],1,1]});for(let i=0;i<20;i++)b.send({t:'order',c:['hold',[1,2],60,120+i%2]});b.w.close();assert.equal((await a.got('foe')).gone,3e4);back=enter(B,code,{back:true});const r=await back.got('battle');assert.ok(r.s.n>=120&&r.s.a.length>=2);back.keep=true;for(let ok=r.s.a.some(x=>x[0]>0&&x[4].o);!ok;)ok=((await back.got('t')).u||[]).some(([k,x])=>k>0&&x.o);back.keep=false;assert.equal((await a.got('foe')).gone,0);}
 }
 while(a.box.some(x=>x.t==='t')){G.queue.push(await a.got('t'));while(X.Replica.play(G));}
 const f=await back.got('end');assert.deepEqual([e.winner,e.n,e.why],[f.winner,f.n,f.why]);assert.equal(G.n,e.n);assert.ok(G.contact&&G.units.some(u=>u.side==='def'));
 assert.deepEqual([e.gain,f.gain],[1,2].map(()=>({gem:0,cash:0,xp:0,free:true})));for(const s of[await me(A),await me(B)])assert.deepEqual([s.cash,s.xp,s.battles,s.contract,s.run],[0,0,0,{},null]);
 /* เล่นอีกครั้ง สลับฝ่าย */
 a.send({t:'again'});await back.got('again');back.send({t:'again'});assert.equal((await a.got('prep')).side,'def');assert.equal((await back.got('prep')).round,2);a.send({t:'quit'});assert.equal((await back.got('bye')).code,'cancel');
});
test('จับคู่ทั่วไปแล้วยอมแพ้: ฝ่ายที่ออกไม่ได้อะไร อีกฝ่ายได้รางวัล แรงค์ไม่เปลี่ยน',async()=>{
 const A=await player('Delta1'),B=await player('Echo1'),{a,b,q}=await quick(A,B);assert.equal(q.free,false);await H.grant(A,'Jade');
 a.send({t:'ready',army:army(['Jade'])});b.send({t:'ready',army:army(['Ridge'])});await a.got('battle');await b.got('battle');assert.equal((await me(A)).contract.Jade,2);a.send({t:'quit'});a.w.close();const e=await b.got('end');assert.equal(e.winner,q.side);assert.match(e.why,/Delta1 ยอมแพ้/);assert.deepEqual([e.gain.gem,e.gain.cash],[160,500]);const s=await me(A),t=await me(B);assert.deepEqual([s.xp,s.cash,s.run,s.rank.l,t.rank.w],[0,0,null,0,0]);
});
test('คิวทั่วไปเข้าได้เฉพาะคนที่คิวส่งมา ตั้งรหัสห้องนัดกันเองไม่ได้',async()=>{
 const A=await player('Gate1'),B=await player('Gate2');assert.equal((await enter(A,'Q0123456789ABCDEF').got('bye')).code,'none');const x=(await match(A,{mode:'quick'})).code,a=enter(A,x);await a.got('wait');assert.equal((await enter(B,x).got('bye')).code,'none');a.send({t:'quit'});await a.closed;
});
test('ออกก่อนเริ่มรบ: ยกเลิก ไม่มีใครเสียแต้มหรือสัญญา',async()=>{
 const A=await player('Fox1'),B=await player('Golf1'),{code,a,b}=await duel(A,B);await H.grant(A,'Jade');a.send({t:'ready',army:army(['Jade'])});await a.got('ready');b.send({t:'quit'});assert.match((await a.got('bye')).why,/Golf1/);
 const s=await me(A);assert.deepEqual([s.contract,s.run],[{},null]);assert.equal((await match(A,{mode:'join',code})).code,'none');
});
test('ทหารหมดสัญญาลงรบไม่ได้ และเริ่มไม่ได้ฝ่ายเดียวต้องคืนอีกฝ่าย',async()=>{
 const A=await player('Hotel1'),B=await player('India1'),{a,b}=await quick(A,B);await H.grant(A,'Jade');await H.grant(B,'Jade');const dry=n=>S.db.prepare("UPDATE players SET state=json_set(state,'$.contract.Jade',?) WHERE name='India1'").bind(n).run();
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
