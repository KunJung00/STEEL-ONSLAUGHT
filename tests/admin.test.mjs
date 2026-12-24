/* หน้าผู้ดูแล: สิทธิ์ การปรับค่าของเกม การจัดการบัญชี และประวัติ บน workerd จริง */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../tools/dev.mjs';
import {bind} from './helpers/room.mjs';
import '../js/sim.js';import '../js/rank-core.js';import '../js/gacha-core.js';import '../js/topup-core.js';import '../js/live.js';

const {Live,GachaConfig}=globalThis,key='a'.repeat(64);let S,H,boss;
before(async()=>{S=await serve({assets:false,limits:false});H=bind(S);boss=await H.player('Boss');await S.db.prepare("UPDATE players SET admin=1 WHERE name='Boss'").run();assert.equal((await H.post(boss,'admin/login',{name:'Boss',key})).status,200);});after(()=>S.mf.dispose());
const idOf=async name=>(await S.db.prepare('SELECT id FROM players WHERE name=?').bind(name).first()).id;
const save=async values=>H.post(boss,'admin/settings',{rev:(await H.get(boss,'admin/settings')).rev,values});
const act=(c,action,data,live=0)=>H.post(c,'act',{action,data,live});

test('เข้าได้เฉพาะผู้ดูแลที่ใส่รหัสผ่านในหน้านี้ และให้สิทธิ์ตัวเองไม่ได้',async()=>{
 const c=await H.player('Plain'),paths=['me','overview','players','player?id=1','settings','log'],id=await idOf('Plain');
 assert.equal((await H.post(c,'admin/login',{name:'Plain',key})).status,403);assert.equal((await H.post(c,'admin/login',{name:'Boss',key:'b'.repeat(64)})).status,401);
 /* ล็อกอินในเกมตามปกติ แม้เป็นผู้ดูแลก็ยังไม่ได้สิทธิ์ */
 const game={name:'Boss'};await H.post(game,'login',{name:'Boss',key});
 for(const who of[{},c,game]){for(const p of paths)assert.equal((await H.get(who,'admin/'+p)).code,'admin',p);for(const p of['player','settings'])assert.equal((await H.post(who,'admin/'+p,{id,action:'grant',cur:'gem',amount:5,note:'test',rev:0,values:{}})).code,'admin');}
 assert.equal((await H.me(c)).gem,1600);assert.equal((await H.get(boss,'admin/me')).name,'Boss');
 const temp={name:'Boss'};await H.post(temp,'admin/login',{name:'Boss',key});await H.post(temp,'admin/logout',{});assert.equal((await H.get(temp,'admin/me')).status,401);assert.equal((await H.get(temp,'me')).status,200);
 await S.db.prepare('UPDATE sessions SET admin_until=1 WHERE player_id=? AND admin_until>0').bind(await idOf('Boss')).run();assert.equal((await H.get(boss,'admin/me')).status,401);await H.post(boss,'admin/login',{name:'Boss',key});
});
test('ปรับยอด: บันทึกประวัติ หักเกินไม่ได้ และต้องมีเหตุผล',async()=>{
 const c=await H.player('Wallet'),id=await idOf('Wallet'),go=o=>H.post(boss,'admin/player',{id,action:'grant',cur:'gem',amount:100,note:'ชดเชย',...o});
 assert.equal((await go()).status,200);assert.equal((await go({amount:-1701})).status,409);for(const o of[{amount:0},{amount:1.5},{amount:'5'},{amount:1e7},{cur:'xp'},{cur:'__proto__'},{note:''},{action:'x'},{id:'x'}])assert.equal((await go(o)).status,400,JSON.stringify(o));assert.equal((await go({id:9999})).status,404);
 assert.equal((await H.me(c)).gem,1700);const p=await H.get(boss,'admin/player?id='+id);assert.equal(p.log.length,1);assert.deepEqual([p.log[0].admin,p.log[0].detail],['Boss',{cur:'gem',amount:100,left:1700,note:'ชดเชย'}]);
 for(const secret of['pass','salt','recovery','state'])assert.ok(!(secret in p));
});
test('ระงับบัญชี: หลุดทันที เข้าไม่ได้ หายจากตาราง แล้วยกเลิกได้',async()=>{
 const c=await H.player('Rude'),id=await idOf('Rude'),go=action=>H.post(boss,'admin/player',{id,action,note:'ชื่อไม่เหมาะสม'});await S.db.prepare('INSERT INTO rank_seasons VALUES (1,?,500,1,0,0)').bind(id).run();
 const on=async()=>(await H.get({},'board?season=1')).rows.some(r=>r.name==='Rude');assert.ok(await on());assert.equal((await go('ban')).status,200);assert.equal((await go('ban')).status,409);assert.ok(!await on());
 assert.equal((await H.get(c,'me')).status,401);const r=await H.post({},'login',{name:'Rude',key});assert.deepEqual([r.status,r.code],[403,'banned']);assert.match(r.error,/ชื่อไม่เหมาะสม/);assert.equal((await H.post({},'login',{name:'Rude',key:'b'.repeat(64)})).code,'login');
 assert.equal((await go('unban')).status,200);assert.equal((await H.post(c,'login',{name:'Rude',key})).status,200);assert.equal((await go('kick')).status,200);assert.equal((await H.get(c,'me')).status,401);
 assert.equal((await H.post(boss,'admin/player',{id:await idOf('Boss'),action:'ban',note:'xxx'})).status,409);
 /* ลบบัญชีแล้วประวัติยังอยู่ แต่ไม่มีชื่อ */
 await H.post(c,'login',{name:'Rude',key});assert.equal((await H.post(c,'delete',{key})).status,200);const L=(await H.get(boss,'admin/log')).rows;assert.ok(L.some(l=>l.action==='ban'&&l.target===null));assert.ok(!JSON.stringify(L).includes('Rude'));
});
test('ค่าของเกม: ตรวจก่อนบันทึก มีผลทันที และผู้เล่นที่เห็นราคาเก่าไม่ถูกหัก',async()=>{
 const c=await H.player('Buyer');for(const v of[{'gacha.rates.5':.5},{'gacha.gemPerTicket':0},{'gacha.gemPerTicket':1.5},{'gacha.gemPerTicket':'9'},{'gacha.nope':1},{'__proto__.x':1},{'site.signup':1},{'site.notice':'x'.repeat(301)},{'gacha.contract.max':2}])assert.equal((await save(v)).code,'value',JSON.stringify(v));assert.equal((await save(null)).status,400);
 const r=await save({'gacha.packs.one.gem':200,'gacha.cost.10':9});assert.deepEqual([r.rev,r.values],[1,{'gacha.packs.one.gem':200}]);assert.deepEqual((({rev,values})=>({rev,values}))(await H.get({},'live')),{rev:1,values:{'gacha.packs.one.gem':200}});
 assert.equal((await act(c,'buy',{id:'one'})).code,'live');assert.equal((await H.me(c)).gem,1600);assert.equal((await act(c,'seen',{})).status,200);assert.equal((await act(c,'buy',{id:'one'},1)).state.gem,1400);
 assert.equal((await H.post(boss,'admin/settings',{rev:0,values:{}})).code,'busy');const l=(await H.get(boss,'admin/log')).rows[0];assert.deepEqual([l.action,l.detail],['settings',{'gacha.packs.one.gem':[160,200]}]);
 assert.deepEqual((await save({})).values,{});
});
test('ปิดรับสมัครและปิดคิว ห้องเพื่อนยังเปิดได้',async()=>{
 const c=await H.player('Early');await save({'site.signup':false,'site.ranked':false});assert.equal((await H.post({},'signup',{name:'Late',key})).code,'closed');assert.equal((await H.match(c,{mode:'ranked'})).code,'closed');assert.equal((await H.match(c,{mode:'create'})).status,201);
 await save({});assert.equal((await H.post({},'signup',{name:'Late',key})).status,201);
});
test('ภาพรวมและรายชื่อผู้เล่น',async()=>{
 const now=Date.now(),[a,b]=[await idOf('Buyer'),await idOf('Early')],put=(room,p,f,res,team)=>S.db.prepare("INSERT INTO matches (room,player_id,foe_id,season,at,result,secs,delta,placing,team,map) VALUES (?,?,?,1,?,?,120,0,0,?,'city')").bind(room,p,f,now,res,team).run();
 for(const room of['R1','R2']){await put(room,a,b,'win','Wolf');await put(room,b,a,'loss','Bear');}await S.db.prepare('INSERT INTO rank_seasons VALUES (?,?,2100,1,0,0)').bind(globalThis.RankCore.seasonAt(now),a).run();
 const d=await H.get(boss,'admin/overview'),n=(await S.db.prepare('SELECT COUNT(*) AS n FROM players').first()).n;assert.deepEqual([d.total.players,d.total.fresh,d.total.today],[n,n,n]);assert.deepEqual([d.joined.length,d.joined[13].n,d.games[13].n],[14,n,2]);assert.deepEqual(d.maps,[{map:'city',n:2,secs:120}]);assert.deepEqual(d.teams.find(t=>t.team==='Wolf'),{team:'Wolf',wins:2,n:2});assert.equal(d.division[7],1);
 const L=await H.get(boss,'admin/players?q=BUY');assert.deepEqual([L.total,L.rows[0].name],[1,'Buyer']);for(const q of['%25','_','sort=;DROP'])assert.equal((await H.get(boss,'admin/players?q='+q)).status,200);assert.equal((await H.get(boss,'admin/players?q=%25')).total,0);assert.equal((await H.get(boss,'admin/players?banned=1')).total,0);
});
test('ค่าที่บันทึกจากรุ่นเก่าและใช้ไม่ได้แล้ว กลับเป็นค่าเริ่มต้น',()=>{
 Live.apply(3,{'gacha.rates.5':.02,'gacha.start.gem':50,'gacha.old':1});assert.deepEqual([GachaConfig.rates[5],GachaConfig.start.gem,Live.rev],[.01,50,3]);
 Live.apply(4,{'gacha.rates.5':.02,'gacha.rates.4':.035});assert.deepEqual([GachaConfig.rates[5],GachaConfig.rates[4],GachaConfig.start.gem],[.02,.035,1600]);Live.apply(0,null);assert.deepEqual([GachaConfig.rates[5],Live.rev],[.01,0]);
 assert.deepEqual(Live.check(Live.DEF),{values:{},errors:{}});
});
