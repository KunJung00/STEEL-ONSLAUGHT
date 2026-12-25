/* แรงค์บนเซิร์ฟเวอร์จริง: คิวจัดอันดับ การบันทึกผล ตารางอันดับ ประวัติ และเพื่อน */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';
import {X,army,bind} from './helpers/room.mjs';

let S,H;before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);});after(()=>S.mf.dispose());
const patch=(name,o)=>S.db.prepare(`UPDATE players SET state=json_set(state${Object.keys(o).map(k=>`,'$.${k}',json(?)`).join('')}),rev=rev+1 WHERE name=?`).bind(...Object.values(o).map(v=>JSON.stringify(v)),name).run();
const placed=(name,rp)=>patch(name,{'rank.n':5,'rank.rp':rp,'rank.w':3,'rank.l':2});
const queue=async c=>{const{code}=await H.match(c,{mode:'ranked'});assert.match(code,/^R[0-9A-F]{16}$/);return{code,x:H.enter(c,code)};};
/* จับคู่สองคนในคิวแล้วเริ่มรบ */
async function versus(A,B){const a=await queue(A);await a.x.got('wait');const b=await queue(B);assert.equal(b.code,a.code);const p=await a.x.got('prep'),q=await b.x.got('prep');for(const o of[a,b])o.x.send({t:'ready',army:army(['Ridge'])});await a.x.got('battle');await b.x.got('battle');return{a:a.x,b:b.x,code:a.code,p,q};}

test('นัดจัดอันดับ: เซิร์ฟเวอร์คิด RP บันทึกประวัติและตาราง เล่นซ้ำกับคนเดิมในห้องเดิมไม่ได้',async()=>{
 const A=await H.player('RankA'),B=await H.player('RankB');await placed('RankA',330);await placed('RankB',330);const{a,b,p}=await versus(A,B);assert.deepEqual([p.ranked,p.foe,p.foeRank],[true,'RankB',6]);
 a.send({t:'over',n:5,hash:1});b.send({t:'quit'});const e=await a.got('end');assert.deepEqual([e.gain.rank.delta,e.gain.rank.rp,e.gain.rank.result],[25,355,'win']);a.send({t:'again'});
 const s=await H.me(A),t=await H.me(B);assert.deepEqual([s.rank.rp,s.rank.w,t.rank.rp,t.rank.l,t.cash],[355,4,310,3,0]);
 const h=await H.get(A,'matches'),g=await H.get(B,'matches');assert.deepEqual([h.rows.length,h.rows[0].foe,h.rows[0].result,h.rows[0].delta,h.rows[0].placing,h.rows[0].team],[1,'RankB','win',25,0,X.UNITS.find(u=>u.name==='Ridge').team]);assert.deepEqual([g.rows[0].result,g.rows[0].delta],['loss',-20]);
 const r=await H.get(A,'board');assert.deepEqual(r.rows.map(x=>[x.place,x.name,x.rp,x.wins,x.me]),[[1,'RankA',355,4,true],[2,'RankB',310,3,false]]);assert.deepEqual(r.me,{place:1,rp:355,page:0});assert.ok(!JSON.stringify(r).includes('state')&&r.rows.every(x=>!('id'in x)));
 assert.equal((await H.get(B,'board')).me.place,2);assert.equal((await H.get({},'board')).me,null);
});
test('นัดแรกยังไม่ได้ยศ ไม่ขึ้นตาราง แต่มีในประวัติ',async()=>{
 const A=await H.player('NewA'),B=await H.player('NewB'),{a,b,p}=await versus(A,B);assert.equal(p.foeRank,-1);b.send({t:'quit'});const e=await a.got('end');assert.deepEqual([e.gain.rank.to,e.gain.rank.n,e.gain.rank.delta],[-1,1,0]);
 assert.ok(!(await H.get(A,'board')).rows.some(r=>r.name==='NewA'));assert.equal((await H.get(A,'matches')).rows[0].placing,1);
});
test('รอบใน state หายไประหว่างนัดจัดอันดับ ยังเสีย RP',async()=>{
 const A=await H.player('RunA'),B=await H.player('RunB');await placed('RunA',330);await placed('RunB',330);const{a,b}=await versus(A,B);await patch('RunB',{run:null});b.send({t:'quit'});await a.got('end');assert.equal((await H.me(B)).rank.rp,310);
});
test('รู้รหัสห้องจัดอันดับอย่างเดียวเข้าไม่ได้ และเปิดห้องเองไม่ได้',async()=>{
 const A=await H.player('GateA'),B=await H.player('GateB'),a=await queue(A);await a.x.got('wait');assert.equal((await H.enter(B,a.code).got('bye')).code,'none');assert.equal((await H.enter(B,'R0000000000000000').got('bye')).code,'none');assert.equal((await H.match(B,{mode:'join',code:a.code})).code,'none');a.x.send({t:'quit'});
});
test('ปั๊มด้วยสองบัญชี: เจอกันครบ 2 นัดแล้วคิวไม่จับคู่ให้อีก เครือข่ายเดียวกันก็ไม่จับคู่',async()=>{
 const A=await H.player('PumpA'),B=await H.player('PumpB');await placed('PumpA',330);await placed('PumpB',330);
 for(let i=0;i<2;i++){const{a,b}=await versus(A,B);b.send({t:'quit'});assert.equal((await a.got('end')).gain.rank.result,'win');a.w.close();await a.closed;await new Promise(r=>setTimeout(r,200));}
 const a=await queue(A);await a.x.got('wait');const b=await queue(B);assert.notEqual(b.code,a.code);await b.x.got('wait');assert.ok(!JSON.stringify(await H.me(A)).includes('rk:'));for(const o of[a,b])o.x.send({t:'quit'});
 const L=await S.mf.getDurableObjectNamespace('Lobby'),q=L.get(L.idFromName('test')),go=(code,id,net)=>q.pair(code,id,100,Date.now()-6e4,net,[]);assert.equal(await go('R1',1,'home'),'R1');assert.equal(await go('R2',2,'home'),'R2');assert.equal(await go('R3',3,'cafe'),'R1');
});
test('คิวแยกจากการเล่นทั่วไป ยศห่างกันมากรอก่อนแล้วจึงเจอกันเมื่อช่วงกว้างขึ้น',{timeout:9e4},async()=>{
 const A=await H.player('FarA'),B=await H.player('FarB'),C=await H.player('Casual');await placed('FarA',0);await placed('FarB',260);const a=await queue(A);await a.x.got('wait');const c=(await H.match(C,{mode:'quick'})).code;assert.notEqual(c,a.code);const q=H.enter(C,c);await q.got('wait');
 const b=await queue(B);assert.notEqual(b.code,a.code);await b.x.got('wait');const t=Date.now(),m=await Promise.race([a.x.got('move',40).then(m=>[A,b.x,m]),b.x.got('move',40).then(m=>[B,a.x,m])]);assert.ok(Date.now()-t>3000);const z=H.enter(m[0],m[2].code);await z.got('prep');await m[1].got('prep');z.send({t:'quit'});q.send({t:'quit'});
});
test('ตารางเพื่อนและภูมิภาค แบ่งหน้า และดูฤดูกาลเก่า',async()=>{
 const A=await H.player('Host'),names=Array.from({length:23},(_,i)=>'Board'+i);for(const n of names)await H.player(n);const id=async n=>(await S.db.prepare('SELECT id FROM players WHERE name=?').bind(n).first()).id,ins=(s,p,rp)=>S.db.prepare('INSERT OR REPLACE INTO rank_seasons VALUES (?,?,?,1,1,0)').bind(s,p,rp).run();
 for(const[i,n]of names.entries())await ins(1,await id(n),9000-i);await ins(1,await id('Host'),8990.5|0);
 const p0=await H.get(A,'board'),p1=await H.get(A,'board?page=1');assert.equal(p0.rows.length,20);assert.equal(p1.rows[0].place,21);assert.equal(p0.pages,p1.pages);assert.equal(new Set([...p0.rows,...p1.rows].map(r=>r.name)).size,p0.rows.length+p1.rows.length);const mine=p0.rows.find(r=>r.me);assert.equal(mine.place,p0.me.place);
 const pal=async n=>{const c={jar:''};await H.post(c,'login',{name:n,key:'a'.repeat(64)});assert.equal((await H.post(A,'friend',{action:'add',name:n.toLowerCase()})).name,n);assert.ok(!(await H.get(A,'board?scope=friends')).rows.some(r=>r.name===n));assert.equal((await H.post(c,'friend',{action:'accept',name:'Host'})).result,'friend');};await pal('Board3');await pal('Board5');
 let f=await H.get(A,'board?scope=friends');assert.deepEqual(f.rows.map(r=>r.name),['Board3','Board5','Host']);assert.equal(f.me.place,3);await H.post(A,'friend',{action:'remove',name:'Board3'});assert.deepEqual((await H.get(A,'friends')).friends.map(p=>p.name),['Board5']);assert.equal((await H.get({},'board?scope=friends')).status,401);
 assert.deepEqual((await H.get(A,'board?scope=region')).rows,[]);assert.equal((await H.post(A,'act',{action:'look',data:{region:'north'}})).status,200);f=await H.get(A,'board?scope=region');assert.deepEqual([f.region,f.rows.map(r=>r.name),f.me.place],['north',['Host'],1]);const o=await H.get(A,'board?scope=region&region=south');assert.deepEqual([o.rows,o.me],[[],null]);
 for(const q of['scope=x','scope=region&region=constructor'])assert.equal((await H.get(A,'board?'+q)).status,400);for(const q of['page=-5','page=abc','page=1e99','season=99','season=x'])assert.equal((await H.get(A,'board?'+q)).status,200,q);
});
test('ลบบัญชีแล้วหายจากตาราง เพื่อน และชื่อในประวัติของคู่ต่อสู้',async()=>{
 const A=await H.player('StayA'),B=await H.player('GoneB');await placed('StayA',330);await placed('GoneB',330);const{a,b}=await versus(A,B);b.send({t:'quit'});await a.got('end');await H.post(A,'friend',{action:'add',name:'GoneB'});await H.post(B,'friend',{action:'accept',name:'StayA'});assert.equal((await H.get(A,'friends')).friends.length,1);assert.equal((await H.post(B,'delete',{key:'a'.repeat(64)})).status,200);
 assert.equal((await H.get(A,'matches')).rows[0].foe,null);assert.deepEqual((await H.get(A,'friends')).friends,[]);assert.ok(!(await H.get(A,'board')).rows.some(r=>r.name==='GoneB'));
});
