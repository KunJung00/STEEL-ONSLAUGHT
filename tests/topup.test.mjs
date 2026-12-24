/* เติมเพชร: คำสั่งซื้อ การยืนยัน การส่งเพชรครั้งเดียว วงเงิน และผู้ปกครอง บน workerd จริง
   ส่วน Stripe ใช้เซิร์ฟเวอร์จำลองที่ตอบแบบ API จริงและเซ็น webhook ด้วยวิธีเดียวกัน */
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createHmac,randomUUID} from 'node:crypto';
import {serve} from '../tools/dev.mjs';
import {bind} from './helpers/room.mjs';
import '../js/sim.js';import '../js/rank-core.js';import '../js/gacha-core.js';import '../js/topup-core.js';import '../js/live.js';

const {TopupCore:T,TopupConfig:C,GachaCore:K,GachaConfig,UNITS}=globalThis,PIN='c'.repeat(64),SECRET='whsec_test';let S,H,Z,HZ,fake,box=new Map(),down=false,alerts=[];
before(async()=>{
 fake=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{if(q.url==='/discord'){alerts.push(JSON.parse(b));r.writeHead(204);return r.end();}const out=(s,o)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o));};if(down)return out(500,{error:{type:'api_error'}});
  assert.equal(q.headers.authorization,'Bearer sk_test_x');const[,,,,id,act]=q.url.split('/');
  if(q.method==='POST'&&!id){const f=new URLSearchParams(b),s={id:'cs_test_'+box.size,object:'checkout.session',url:'https://checkout.stripe.test/'+box.size,client_reference_id:f.get('client_reference_id'),amount_total:+f.get('line_items[0][price_data][unit_amount]'),currency:f.get('line_items[0][price_data][currency]'),status:'open',payment_status:'unpaid',payment_intent:null,livemode:false,form:Object.fromEntries(f)};box.set(s.id,s);return out(200,s);}
  const s=box.get(id);if(!s)return out(404,{error:{type:'invalid_request_error'}});if(act==='expire'){if(s.status!=='open')return out(400,{error:{type:'invalid_request_error'}});s.status='expired';}out(200,s);});});
 await new Promise(r=>fake.listen(0,'127.0.0.1',r));
 [S,Z]=await Promise.all([serve({assets:false,limits:false}),serve({assets:false,limits:false,vars:{STRIPE_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:SECRET,STRIPE_API:`http://127.0.0.1:${fake.address().port}`,DISCORD_WEBHOOK:`http://127.0.0.1:${fake.address().port}/discord`}})]);H=bind(S);HZ=bind(Z);
});
after(async()=>{await Promise.all([S.mf.dispose(),Z.mf.dispose()]);fake.close();});

const born=age=>{const d=new Date();return`${d.getUTCFullYear()-age-1}-01`;};
const adult=async(h,name)=>{const c=await h.player(name);assert.equal((await h.post(c,'topup/buyer',{birth:born(30)})).status,200);return c;};
const buy=(h,c,id='medium',more={})=>{const p=T.pack(id);return h.post(c,'topup/create',{pack:id,amount:p.amount,total:T.total(p),nonce:randomUUID(),...more});};
const gems=async(h,c)=>{const s=await h.me(c);return[s.gem,s.gemPaid];};
const box_=(c,id,act)=>H.post(c,'topup/sandbox',{id,act});
const events=async(D,id)=>(await D.db.prepare('SELECT status FROM purchase_events WHERE purchase_id=? ORDER BY id').bind(id).all()).results.map(r=>r.status);
const hook=(event,{secret=SECRET,t=Math.floor(Date.now()/1000),raw=JSON.stringify(event)}={})=>fetch(new URL('/api/topup/hook',Z.url),{method:'POST',headers:{'Stripe-Signature':`t=${t},v1=${createHmac('sha256',secret).update(`${t}.${raw}`).digest('hex')}`},body:raw}).then(async r=>({status:r.status,...await r.json()}));
const ev=(type,object)=>({id:'evt_1',type,livemode:false,data:{object}});

test('อายุ วงเงิน และราคาใน TopupCore',()=>{
 const now=Date.UTC(2026,11,24);assert.equal(T.ageOf('2006-11',now),20);assert.equal(T.ageOf('2006-12',now),19);assert.deepEqual(['2013-12','2013-11','2006-11'].map(b=>T.stage(b,now)),['child','minor','adult']);
 for(const b of['2027-01','2026-13','1800-01','x',''])assert.ok(!T.birthOk(b,now),b);assert.equal(T.monthStart(now),Date.UTC(2026,10,30,17));assert.equal(T.money(499),'$4.99');
 assert.equal(T.capOf({cap:500,next_cap:9e9,next_at:now-1},'adult',now),C.cap.adult);assert.equal(T.capOf({cap:500,next_cap:900,next_at:now+1},'adult',now),500);assert.equal(T.capOf({cap:null},'minor',now),C.cap.minor);
 assert.equal(C.packs.length,6);for(const p of C.packs)assert.ok(Number.isInteger(p.amount)&&p.amount>=50&&p.gem>0);
});
test('เพชรจากการเติมใช้สุ่มหรือซื้อตั๋วไม่ได้ แต่จ้างทหารที่เลือกเองได้',()=>{
 const make=(gem,gemPaid)=>{const s=K.today(K.clean({...K.fresh(),gem,gemPaid,ticket:0}),Date.now());return s;},act=(s,a,d)=>K.act(s,a,d,Date.now(),()=>.5),bad=(s,a,d,c)=>assert.throws(()=>act(s,a,d),e=>e.code===c);
 const s=make(2000,1900);bad(s,'summon',{banner:'recruit',count:1,gems:true},'topup');bad(s,'buy',{id:'one'},'topup');assert.deepEqual([s.gem,s.gemPaid],[2000,1900]);bad(make(100,0),'buy',{id:'one'},'gem');
 const u=UNITS.find(u=>u.tier===3);act(s,'hire',{name:u.name});assert.deepEqual([s.gem,s.gemPaid,s.owned[u.name]],[1100,1000,1]);bad(s,'hire',{name:u.name},'claimed');bad(s,'hire',{name:UNITS.find(u=>u.tier===5).name},'gem');bad(s,'hire',{name:'constructor'},'item');
 const f=make(400,100);act(f,'summon',{banner:'recruit',count:1,gems:true});assert.deepEqual([f.gem,f.gemPaid],[240,100]);
 for(const a of['credit','debit','topup'])bad(s,a,{n:1e6},'item');assert.equal(K.clean({...K.fresh(),gem:5,gemPaid:50}).gemPaid,5);
 const r=make(300,200);assert.equal(K.topup.debit(r,500),200);assert.deepEqual([r.gem,r.gemPaid],[0,0]);
});
test('ซื้อสำเร็จ: เพชรเข้าครั้งเดียวแม้ยืนยันซ้ำพร้อมกัน และแยกเพชรโบนัสในประวัติ',async()=>{
 const c=await adult(H,'Payer'),r=await buy(H,c);assert.equal(r.status,201);assert.match(r.order.id,/^TX-/);assert.equal((await H.post(c,'topup/check',{id:r.order.id})).order.status,'open');assert.deepEqual(await gems(H,c),[1600,0]);
 await Promise.all([box_(c,r.order.id,'paid'),...[1,2,3,4].map(()=>H.post(c,'topup/check',{id:r.order.id}))]);const k=await H.post(c,'topup/check',{id:r.order.id});assert.equal(k.order.status,'done');assert.equal(k.state.gem,2700);
 await box_(c,r.order.id,'paid');assert.deepEqual(await gems(H,c),[2700,1100]);assert.deepEqual(await events(S,r.order.id),['open','paid','done']);
 const h=await H.get(c,'topup/history');assert.deepEqual([h.rows.length,h.rows[0].gem,h.rows[0].bonus,h.rows[0].amount,h.rows[0].status],[1,1000,100,999,'done']);for(const k of['session','nonce','payment'])assert.ok(!(k in h.rows[0]));
});
test('ส่งคำสั่งซื้อซ้ำได้ใบเดิม และค้างได้ทีละใบ',async()=>{
 const c=await adult(H,'Double'),nonce=randomUUID(),L=await Promise.all([1,2,3].map(()=>buy(H,c,'small',{nonce})));assert.equal(new Set(L.map(r=>r.order.id)).size,1);
 assert.equal((await buy(H,c)).code,'open');const id=L[0].order.id;await box_(c,id,'paid');const r=await buy(H,c,'small',{nonce});assert.deepEqual([r.again,r.order.status],[true,'done']);assert.deepEqual(await gems(H,c),[2150,550]);
 const M=await Promise.all([1,2,3].map(()=>buy(H,c,'starter')));assert.equal(M.filter(r=>r.status===201).length,1);
});
test('ยกเลิก ถูกปฏิเสธ และหมดเวลา ไม่ได้เพชร',async()=>{
 const c=await adult(H,'Nope'),a=await buy(H,c);assert.equal((await H.post(c,'topup/cancel',{id:a.order.id})).order.status,'cancelled');
 const b=await buy(H,c);await box_(c,b.order.id,'declined');assert.equal((await H.post(c,'topup/check',{id:b.order.id})).order.status,'failed');
 const d=await buy(H,c);await S.db.prepare('UPDATE purchases SET expires_at=1,session=? WHERE id=?').bind('sbx_gone',d.order.id).run();assert.equal((await H.get(c,'topup')).active,null);assert.deepEqual(await events(S,d.order.id),['open','expired']);assert.deepEqual(await gems(H,c),[1600,0]);
});
test('จ่ายแล้วแต่เกมไม่ได้รับแจ้ง หรือหยุดก่อนส่งเพชร: กลับมาแล้วได้ครบครั้งเดียว',async()=>{
 const c=await adult(H,'Lost'),a=await buy(H,c);await box_(c,a.order.id,'lost');assert.deepEqual(await gems(H,c),[1600,0]);assert.equal((await H.post(c,'topup/cancel',{id:a.order.id})).order.status,'done');assert.deepEqual(await gems(H,c),[2700,1100]);
 const b=await buy(H,c,'small');await S.db.prepare("UPDATE purchases SET status='paid' WHERE id=?").bind(b.order.id).run();const L=await Promise.all([1,2,3].map(()=>H.get(c,'topup')));assert.ok(L.every(r=>r.status===200));assert.deepEqual(await gems(H,c),[3250,1650]);
});
test('ได้เพชรครบแม้มีคำสั่งอื่นแก้ยอดพร้อมกัน',async()=>{
 const c=await adult(H,'Busy'),a=await buy(H,c),u=UNITS.find(u=>u.tier===2).name;await Promise.all([box_(c,a.order.id,'paid'),H.post(c,'act',{action:'hire',data:{name:u},live:0}),H.post(c,'act',{action:'seen',data:{}})]);
 const s=await H.me(c);assert.equal(s.gem,1600+1100-(s.owned[u]?GachaConfig.hire[2]:0));assert.equal((await H.get(c,'topup')).active,null);
});
test('คำสั่งซื้อของคนอื่น ราคาปลอม และคำขอเสียถูกปฏิเสธ',async()=>{
 const c=await adult(H,'Honest'),x=await adult(H,'Thief'),r=await buy(H,c);for(const p of['check','cancel','sandbox'])assert.equal((await H.post(x,'topup/'+p,{id:r.order.id,act:'paid'})).code,'order',p);
 assert.equal((await buy(H,x,'mega',{amount:1})).code,'live');assert.equal((await buy(H,x,'mega',{total:1e6})).code,'live');assert.equal((await buy(H,x,'mega',{pack:'__proto__'})).code,'pack');for(const nonce of[undefined,'x',{}])assert.equal((await buy(H,x,'mega',{nonce})).status,400);
 for(const p of['create','check','buyer'])assert.equal((await H.post({},'topup/'+p,{id:r.order.id})).status,401);assert.equal((await H.post({},'topup/hook',{})).status,404);
});
test('หลักฐานการเงินแก้หรือลบไม่ได้ และรายการที่จบแล้วกลับไปส่งเพชรอีกไม่ได้',async()=>{
 const c=await adult(H,'Ledger'),{order:{id}}=await buy(H,c);await box_(c,id,'paid');
 for(const q of['UPDATE purchases SET amount=1 WHERE id=?','UPDATE purchases SET gem=9999 WHERE id=?',"UPDATE purchases SET status='paid' WHERE id=?",'DELETE FROM purchases WHERE id=?',"UPDATE purchase_events SET status='x' WHERE purchase_id=?",'DELETE FROM purchase_events WHERE purchase_id=?'])await assert.rejects(S.db.prepare(q).bind(id).run(),/immutable|settled/,q);
});
test('คืนเงินแล้วเพชรถูกหักครั้งเดียว',async()=>{
 const c=await adult(H,'Refund'),{order:{id}}=await buy(H,c);await box_(c,id,'paid');await Promise.all([box_(c,id,'refund'),box_(c,id,'refund')]);assert.deepEqual(await gems(H,c),[1600,0]);assert.equal((await H.get(c,'topup/history')).rows[0].status,'refunded');await box_(c,id,'paid');assert.deepEqual(await gems(H,c),[1600,0]);
});
test('อายุและผู้ปกครอง: เด็กเติมไม่ได้ ผู้เยาว์ต้องใช้รหัสทุกครั้ง แก้เดือนเกิดเองไม่ได้',async()=>{
 const a=await H.player('NoAge');assert.equal((await buy(H,a)).code,'birth');assert.equal((await H.post(a,'topup/buyer',{birth:'2999-01'})).status,400);
 const k=await H.player('Kid');await H.post(k,'topup/buyer',{birth:born(9)});assert.equal((await buy(H,k,'starter')).code,'age');assert.equal((await H.post(k,'topup/buyer',{birth:born(30)})).status,409);
 const m=await H.player('Teen');await H.post(m,'topup/buyer',{birth:born(16)});assert.equal((await buy(H,m,'starter')).code,'guardian');assert.equal((await H.post(m,'topup/guardian',{key:PIN})).status,200);assert.equal((await H.post(m,'topup/guardian',{key:'d'.repeat(64)})).status,409);
 for(const guard of[undefined,'d'.repeat(64),'x'])assert.equal((await buy(H,m,'starter',{guard})).code,'guard');assert.equal((await buy(H,m,'mega',{guard:PIN})).code,'cap');const r=await buy(H,m,'starter',{guard:PIN});assert.equal(r.status,201);
 assert.equal((await H.post(m,'topup/limit',{cap:0})).code,'guard');assert.ok(!JSON.stringify((await S.db.prepare('SELECT * FROM buyers').all()).results).includes(PIN));
});
test('วงเงินต่อเดือน: ลดทันที เพิ่มต้องรอ และเปิดหลายใบเพื่อเลี่ยงไม่ได้',async()=>{
 const c=await adult(H,'Cap');assert.equal((await H.post(c,'topup/limit',{cap:C.cap.adult+1})).status,400);assert.equal((await H.post(c,'topup/limit',{cap:1500})).status,200);const a=await buy(H,c);await box_(c,a.order.id,'paid');assert.equal((await buy(H,c)).code,'cap');
 await H.post(c,'topup/limit',{cap:5000});let b=(await H.get(c,'topup')).buyer;assert.deepEqual([b.cap,b.spent,b.next.cap],[1500,999,5000]);assert.equal((await buy(H,c)).code,'cap');
 await S.db.prepare('UPDATE buyers SET next_at=1 WHERE cap=1500').run();assert.equal((await buy(H,c)).status,201);
});
test('ลบบัญชี: รอให้รายการค้างจบก่อน แล้วเหลือหลักฐานที่ไม่มีชื่อ',async()=>{
 const c=await adult(H,'Leaver'),{order:{id}}=await buy(H,c),del=()=>H.post(c,'delete',{key:'a'.repeat(64)});assert.equal((await del()).code,'open');await H.post(c,'topup/cancel',{id});assert.equal((await del()).status,200);assert.equal((await S.db.prepare('SELECT player_id FROM purchases WHERE id=?').bind(id).first()).player_id,null);
});
test('ผู้ดูแล: ปิดร้าน ดูรายการ ตรวจซ้ำ และล้างข้อมูลอายุ แต่เติมเพชรให้โดยไม่มีการจ่ายไม่ได้',async()=>{
 const b=await H.player('Boss'),key='a'.repeat(64);await S.db.prepare("UPDATE players SET admin=1 WHERE name='Boss'").run();await H.post(b,'admin/login',{name:'Boss',key});const c=await adult(H,'Client'),{order:{id}}=await buy(H,c),pid=(await S.db.prepare("SELECT id FROM players WHERE name='Client'").first()).id;
 assert.equal((await H.post(c,'admin/topup',{id})).status,401);assert.equal((await H.post(b,'admin/topup',{id})).status,'open');await box_(c,id,'lost');assert.equal((await H.post(b,'admin/topup',{id})).status,'done');assert.deepEqual(await gems(H,c),[2700,1100]);
 const p=await H.get(b,'admin/player?id='+pid);assert.deepEqual([p.topups.length,p.gemPaid,p.buyer.guardian],[1,1100,0]);await H.post(b,'admin/player',{id:pid,action:'grant',cur:'gem',amount:-2000,note:'ทดสอบ'});assert.deepEqual(await gems(H,c),[700,700]);
 assert.equal((await H.post(b,'admin/player',{id:pid,action:'buyer',note:'ใส่ผิด'})).status,200);assert.equal((await H.get(c,'topup')).buyer,null);
 await H.post(b,'admin/settings',{rev:0,values:{'site.topup':false}});assert.equal((await H.get(c,'topup')).open,false);assert.equal((await buy(H,c)).code,'closed');await H.post(b,'admin/settings',{rev:1,values:{}});
});
test('เว็บจริงที่ไม่มีคีย์ หรือใส่คีย์ทดสอบ ยังไม่เปิดให้เติม และไม่มีหน้าจ่ายเงินจำลอง',async()=>{
 for(const vars of[{TOPUP_MODE:''},{TOPUP_MODE:'',STRIPE_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:SECRET},{TOPUP_MODE:'',STRIPE_KEY:'sk_live_x'}]){const W=await serve({assets:false,limits:false,vars});try{const h=bind(W),c=await adult(h,'Early');assert.deepEqual([(await h.get(c,'topup')).open,(await buy(h,c)).code,(await h.post(c,'topup/sandbox',{id:'x'})).status],[false,'closed',404]);}finally{await W.mf.dispose();}}
});

/* ---------- Stripe ---------- */
const paid=s=>Object.assign(s,{status:'complete',payment_status:'paid',payment_intent:'pi_'+s.id}),sess=async id=>box.get((await Z.db.prepare('SELECT session FROM purchases WHERE id=?').bind(id).first()).session);
test('Stripe: ส่งราคาและเลขรายการถูกต้อง ได้เพชรจาก webhook หรือจากการถามเอง ไม่ซ้ำ',async()=>{
 const c=await adult(HZ,'Card'),r=await buy(HZ,c);assert.match(r.order.url,/^https:\/\/checkout/);const s=await sess(r.order.id),f=s.form;assert.deepEqual([f.mode,f['line_items[0][price_data][unit_amount]'],f['line_items[0][price_data][currency]'],f.client_reference_id,f['payment_intent_data[metadata][order]'],f['adaptive_pricing[enabled]']],['payment','999','usd',r.order.id,r.order.id,'false']);assert.ok(+f.expires_at>=Date.now()/1000+1800);
 paid(s);const e=ev('checkout.session.completed',s);const L=await Promise.all([hook(e),hook(e),HZ.post(c,'topup/check',{id:r.order.id})]);assert.ok(L.every(x=>x.status===200));assert.deepEqual(await gems(HZ,c),[2700,1100]);assert.deepEqual(await events(Z,r.order.id),['open','paid','done']);
 const charge={object:'charge',payment_intent:s.payment_intent,refunded:false,metadata:{}};await hook(ev('charge.refunded',charge));assert.deepEqual(await gems(HZ,c),[2700,1100]);charge.refunded=true;await hook(ev('charge.refunded',charge));await hook(ev('charge.refunded',charge));assert.deepEqual(await gems(HZ,c),[1600,0]);await hook(e);assert.deepEqual(await gems(HZ,c),[1600,0]);
});
test('Stripe: ลายเซ็นผิด เก่า หรือถูกแก้เนื้อหา ถูกปฏิเสธ',async()=>{
 const c=await adult(HZ,'Forge'),r=await buy(HZ,c),fakePaid={...await sess(r.order.id),status:'complete',payment_status:'paid'},e=ev('checkout.session.completed',fakePaid),t=Math.floor(Date.now()/1000);
 assert.equal((await hook(e,{secret:'whsec_other'})).code,'signature');assert.equal((await hook(e,{t:t-999})).code,'signature');const raw=JSON.stringify(e),sig=createHmac('sha256',SECRET).update(`${t}.${raw}`).digest('hex');
 for(const h of[`t=${t},v1=${sig}`,`t=${t},v0=${sig}`,`v1=${sig}`,''])assert.equal((await fetch(new URL('/api/topup/hook',Z.url),{method:'POST',headers:{'Stripe-Signature':h},body:raw.replace('999','998')}).then(async x=>(await x.text(),x.status))),400);
 assert.equal((await hook({...e,livemode:true})).ignored,true);assert.deepEqual(await gems(HZ,c),[1600,0]);
});
test('Stripe: ยอดไม่ตรงต้องให้คนตรวจ จ่ายช้าผ่านธนาคารยังได้เพชร และธนาคารปฏิเสธไม่ได้',async()=>{
 const c=await adult(HZ,'Edge'),a=await buy(HZ,c),s=await sess(a.order.id);await hook(ev('checkout.session.completed',{...paid(s),amount_total:1}));assert.equal((await HZ.post(c,'topup/check',{id:a.order.id})).order.status,'review');assert.deepEqual(await gems(HZ,c),[1600,0]);
 const b=await buy(HZ,c),t=await sess(b.order.id);t.status='complete';await hook(ev('checkout.session.completed',t));assert.equal((await HZ.post(c,'topup/cancel',{id:b.order.id})).code,'bank');await hook(ev('checkout.session.async_payment_succeeded',paid(t)));assert.deepEqual(await gems(HZ,c),[2700,1100]);
 const d=await buy(HZ,c),u=await sess(d.order.id);u.status='complete';await hook(ev('checkout.session.async_payment_failed',u));assert.equal((await HZ.post(c,'topup/check',{id:d.order.id})).order.status,'failed');
});
test('Stripe ล่ม: เปิดรายการไม่ได้แต่ร้านไม่พัง และลองใหม่ได้',async()=>{
 const c=await adult(HZ,'Down');down=true;try{assert.equal((await buy(HZ,c)).code,'provider');}finally{down=false;}const r=await buy(HZ,c);assert.equal(r.status,201);
 down=true;try{assert.equal((await HZ.post(c,'topup/check',{id:r.order.id})).code,'provider');await Z.db.prepare('UPDATE purchases SET expires_at=1 WHERE id=?').bind(r.order.id).run();assert.equal((await HZ.get(c,'topup')).status,200);}finally{down=false;}
 paid(await sess(r.order.id));assert.equal((await HZ.get(c,'topup')).active,null);assert.deepEqual(await gems(HZ,c),[2700,1100]);
});
test('ราคาเทียบใช้แสดงผลเท่านั้น และผู้ดูแลปรับเรทได้',()=>{
 const T=globalThis.TopupCore,L=globalThis.Live;assert.equal(T.near(999,'THB'),'≈ THB 340');assert.equal(T.near(999,'EUR'),'≈ EUR 9.35');for(const c of['',undefined,'XXX','__proto__','constructor'])assert.equal(T.near(999,c),'');
 for(const c in globalThis.TopupConfig.rates)assert.match(T.near(9999,c),new RegExp(`^≈ ${c} [\\d,.]+$`));
 L.apply(1,{'topup.rates.THB.r':35.5});assert.equal(T.near(1000,'THB'),'≈ THB 355');assert.equal(T.money(999),'$9.99');L.apply(0,null);assert.deepEqual(L.check(L.DEF),{values:{},errors:{}});
});
test('แจ้งเรื่องเงินผิดปกติครั้งเดียว: ยอดไม่ตรง ส่งเพชรไม่ได้ และคืนเงิน',async()=>{
 const pay=async(name,change={})=>{const c=await adult(HZ,name),o=(await buy(HZ,c)).order,s=[...box.values()].find(x=>x.client_reference_id===o.id);Object.assign(s,{payment_status:'paid',status:'complete',payment_intent:'pi_'+o.id,...change});const send=()=>hook(ev('checkout.session.completed',s));return{o,s,send};};
 alerts=[];const a=await pay('Mismatch',{amount_total:1});await a.send();await a.send();assert.equal(alerts.length,1);assert.match(alerts[0].content,/ยอดที่จ่ายไม่ตรง/);assert.equal(alerts[0].embeds[0].fields[0].value,'`Mismatch`');assert.match(alerts[0].embeds[0].description,/\/admin#player-\d+\)$/);
 alerts=[];await Z.db.prepare("CREATE TRIGGER t_block BEFORE UPDATE OF state ON players BEGIN SELECT RAISE(ABORT,'x'); END").run();const b=await pay('Stuck');await b.send();await b.send();await Z.db.prepare('DROP TRIGGER t_block').run();assert.equal(alerts.length,1);assert.match(alerts[0].content,/เพชรยังไม่เข้า/);
 alerts=[];await b.send();assert.equal(alerts.length,0);const back=()=>hook(ev('charge.refunded',{refunded:true,payment_intent:b.s.payment_intent}));await back();await back();assert.equal(alerts.length,1);assert.match(alerts[0].content,/คืนเงินแล้ว/);
});
