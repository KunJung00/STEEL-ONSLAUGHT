/* API เติมเพชร /api/topup/*  กติกาอยู่ใน js/topup-core.js ผู้ให้บริการชำระเงินอยู่ใน worker/pay.js
   หลักการ: เพชรเข้าเมื่อเซิร์ฟเวอร์ตรวจกับผู้ให้บริการเองแล้วเท่านั้น คำบอกจากเบราว์เซอร์ใช้แค่เป็นสัญญาณให้ไปถาม
   การส่งเพชรกับการปิดคำสั่งซื้ออยู่ในธุรกรรมเดียวกัน จึงส่งได้ครั้งเดียวแม้ webhook กับผู้เล่นมาพร้อมกัน
   index.js ส่งเครื่องมือร่วมมาทาง h แบบเดียวกับ admin.js */
import { moneyAlert } from './notify.js';
import { TopupError, providerOf } from './pay.js';
import { live, load, parse } from './store.js';

const { GachaCore: K, TopupCore: T, TopupConfig: C, Live } = globalThis;
const PAGE = 10, HOOK_MAX = 262144, ID = /^TX-[A-Z2-9]{16}$/, NONCE = /^[0-9a-f-]{36}$/, KEY = /^[0-9a-f]{64}$/;
/* สถานะที่ยังรับเงินที่มาช้าได้ */
const LATE = ['open', 'cancelled', 'expired', 'failed'];
const view = o => ({ id: o.id, pack: o.pack, name: o.name, gem: o.gem, bonus: o.bonus, amount: o.amount, currency: o.currency, provider: o.provider, status: o.status, at: o.at, ...(o.status === 'open' && o.url && o.expires_at > Date.now() ? { url: o.url } : {}) });
const get = (env, id) => env.DB.prepare('SELECT * FROM purchases WHERE id = ?').bind(id).first();
/* บันทึกเมื่อคำสั่งก่อนหน้าในธุรกรรมแก้ข้อมูลได้จริงเท่านั้น */
const event = (env, id, status, source, detail = {}) => env.DB.prepare('INSERT INTO purchase_events (purchase_id, at, status, source, detail) SELECT ?, ?, ?, ?, ? WHERE changes() = 1').bind(id, Date.now(), status, source, JSON.stringify(detail));

/* เปลี่ยนสถานะเมื่อยังอยู่ในสถานะ from เท่านั้น */
async function move(env, id, from, to, source, detail, payment = null) {
  const [r] = await env.DB.batch([
    env.DB.prepare(`UPDATE purchases SET status = ?, payment = COALESCE(?, payment) WHERE id = ? AND status IN (${from.map(() => '?').join()})`).bind(to, payment, id, ...from),
    event(env, id, to, source, detail)
  ]);
  return r.meta.changes === 1;
}

/* แก้ยอดผู้เล่นพร้อมเปลี่ยนสถานะคำสั่งซื้อ: คำสั่งแรกผ่านได้ครั้งเดียว และคำสั่งถัดไปทำต่อเมื่อคำสั่งก่อนหน้าผ่านเท่านั้น
   fn(state, order) คืนรายละเอียดที่บันทึก  ผู้เล่นมีรายการอื่นชนกันให้อ่านใหม่แล้วทำอีกครั้ง */
async function settle(env, id, from, to, source, fn) {
  for (let i = 0; i < 8; i++) {
    const o = await get(env, id); if (!o || o.status !== from || !o.player_id) return false;
    const row = await load(env, o.player_id); if (!row) return false;
    const state = parse(row), detail = fn(state, o) || {};
    const [r] = await env.DB.batch([
      env.DB.prepare('UPDATE purchases SET status = ? WHERE id = ? AND status = ? AND EXISTS (SELECT 1 FROM players WHERE id = ? AND rev = ?)').bind(to, id, from, row.id, row.rev),
      env.DB.prepare('UPDATE players SET state = ?, rev = rev + 1 WHERE id = ? AND rev = ? AND changes() = 1').bind(JSON.stringify(state), row.id, row.rev),
      event(env, id, to, source, detail)
    ]);
    if (r.meta.changes) return true;
  }
  throw new TopupError(503, 'busy', 'มีรายการอื่นทำอยู่ ลองอีกครั้ง');
}
const deliver = (env, id, source) => settle(env, id, 'paid', 'done', source, (s, o) => { K.topup.credit(s, o.gem + o.bonus); return { gem: o.gem, bonus: o.bonus, left: s.gem }; });

/* ผลที่ได้จากผู้ให้บริการโดยตรง (ถามเองหรือ webhook ที่ลายเซ็นถูก) → สถานะคำสั่งซื้อ */
async function confirm(env, o, v, source, failed) {
  if (v.order !== o.id || o.session && v.id !== o.session) return;
  if (v.paid) {
    const right = v.amount === o.amount && v.currency === o.currency && v.live === !!o.live;
    const moved = await move(env, o.id, LATE, right ? 'paid' : 'review', source, right ? {} : { amount: v.amount, currency: v.currency, live: v.live }, v.payment);
    if (moved && !right) await moneyAlert(env, o.id, 'review');
    /* เพิ่งยืนยันการจ่ายแต่ส่งเพชรไม่สำเร็จ แจ้งครั้งเดียว ระบบยังลองส่งต่อเอง */
    try { await deliver(env, o.id, source); } finally { if (moved && right && (await get(env, o.id)).status === 'paid') await moneyAlert(env, o.id, 'paid'); }
  } else if (failed) await move(env, o.id, ['open'], 'failed', source);
  else if (v.status === 'expired') await move(env, o.id, ['open'], 'expired', source);
}
/* ตรวจกับผู้ให้บริการแล้วทำให้คำสั่งซื้อเดินหน้า รวมถึงส่งเพชรที่ค้าง เรียกซ้ำได้เสมอ */
export async function recheck(env, o, source) {
  if (o.status === 'paid') await deliver(env, o.id, source);
  else if (LATE.includes(o.status)) {
    const p = providerOf(env);
    if (!o.session) { if (o.status === 'open' && Date.now() > o.expires_at) await move(env, o.id, ['open'], 'expired', source); }
    else if (p && p.id === o.provider && p.live === !!o.live) await confirm(env, o, await p.fetch(o), source);
    else if (o.status === 'open' && Date.now() > o.expires_at + 864e5) await move(env, o.id, ['open'], 'expired', source, { provider: 'gone' });
  }
  return get(env, o.id);
}
async function refund(env, o, source) {
  const done = o.status === 'done' && o.player_id && await settle(env, o.id, 'done', 'refunded', source, (s, x) => ({ short: K.topup.debit(s, x.gem + x.bonus) }))
    || await move(env, o.id, ['open', 'paid', 'done', 'review', 'cancelled', 'expired', 'failed'], 'refunded', source);
  if (done) await moneyAlert(env, o.id, source.includes('dispute') ? 'dispute' : 'refunded');
}

export const topup = ({ Fail, json, body, player, limit, random, seal, same, newCode, pageOf }) => {
  const buyerOf = (env, id) => env.DB.prepare('SELECT * FROM buyers WHERE player_id = ?').bind(id).first();
  const spentOf = async (env, id, now) => (await env.DB.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM purchases WHERE player_id = ? AND at >= ? AND currency = ? AND status IN ('open', 'paid', 'done', 'review')").bind(id, T.monthStart(now), C.currency).first()).n;
  const mine = async (env, row, id) => { const o = ID.test(id) && await get(env, id); if (!o || o.player_id !== row.id) throw new Fail(404, 'order', 'ไม่พบรายการนี้'); return o; };
  const state = async (env, row) => K.pub(parse(await load(env, row.id)));
  const reply = async (env, row, o, status = 200) => json({ order: view(o), ...(['done', 'refunded'].includes(o.status) ? { state: await state(env, row) } : {}) }, status);
  /* รหัสผู้ปกครองผ่าน PBKDF2 ในเบราว์เซอร์มาแล้วเหมือนรหัสผ่าน จำกัดความถี่เพราะเป็นตัวเลข 6 หลัก */
  async function guarded(env, row, b, key) {
    if (!b.guard) throw new Fail(403, 'guardian', 'ต้องให้ผู้ปกครองตั้งรหัสอนุมัติก่อน');
    await limit(env.AUTH_LIMIT, 'guard:' + row.id);
    if (!KEY.test(key) || !same(b.guard, await seal(b.guard_salt, key))) throw new Fail(403, 'guard', 'รหัสผู้ปกครองไม่ถูกต้อง');
  }
  /* เก็บงานค้างของผู้เล่น: เพชรที่ยังไม่ได้ส่ง และรายการที่หมดเวลาจ่าย  ผู้ให้บริการล่มไม่ทำให้เปิดร้านไม่ได้ */
  async function sweep(env, id) {
    const L = (await env.DB.prepare("SELECT * FROM purchases WHERE player_id = ? AND (status = 'paid' OR status = 'open' AND expires_at < ?) LIMIT 3").bind(id, Date.now()).all()).results;
    for (const o of L) await recheck(env, o, 'sweep').catch(e => console.error(JSON.stringify({ message: 'topup sweep failed', order: o.id, error: String(e) })));
  }
  /* ปิดรายการที่ยังไม่จ่าย ถ้าจ่ายไปแล้วจะได้เพชรแทน */
  async function close(env, o) {
    if (o.status !== 'open') return o;
    const p = providerOf(env); if (!o.session || !p || p.id !== o.provider) { await move(env, o.id, ['open'], 'cancelled', 'player'); return get(env, o.id); }
    let v = await p.fetch(o); if (v.status === 'open') v = await p.expire(o).catch(() => p.fetch(o));
    if (v.paid) await confirm(env, o, v, 'player'); else if (v.status === 'expired') await move(env, o.id, ['open'], 'cancelled', 'player');
    return get(env, o.id);
  }

  return {
    /* สถานะร้านของผู้เล่นคนนี้ */
    async 'GET topup'(req, env) {
      const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id); await sweep(env, row.id);
      const now = Date.now(), p = providerOf(env), b = await buyerOf(env, row.id), open = await env.DB.prepare("SELECT * FROM purchases WHERE player_id = ? AND status IN ('open', 'paid', 'review') ORDER BY at DESC").bind(row.id).first(), st = b && T.stage(b.birth, now);
      return json({ open: !!p && Live.site.topup, provider: p?.id || '', test: !!p && !p.live, active: open && view(open), state: await state(env, row),
        buyer: b && { stage: st, guardian: !!b.guard, cap: T.capOf(b, st, now), most: T.most(st), spent: await spentOf(env, row.id, now), next: b.next_at > now ? { cap: b.next_cap, at: b.next_at } : null } });
    },
    /* เดือนเกิดบอกได้ครั้งเดียว แก้ได้โดยผู้ดูแลเท่านั้น */
    async 'POST topup/buyer'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (typeof b.birth !== 'string' || !T.birthOk(b.birth, Date.now())) throw new Fail(400, 'birth', 'เดือนเกิดไม่ถูกต้อง');
      const r = await env.DB.prepare('INSERT INTO buyers (player_id, birth, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(row.id, b.birth, Date.now()).run();
      if (!r.meta.changes) throw new Fail(409, 'birth', 'บันทึกเดือนเกิดไปแล้ว ถ้าใส่ผิดให้แจ้งทีมงานที่ปุ่มติดต่อเรา'); return json({});
    },
    async 'POST topup/guardian'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.AUTH_LIMIT, 'guard:' + row.id);
      if (!KEY.test(b.key)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const salt = random(16), r = await env.DB.prepare('UPDATE buyers SET guard_salt = ?, guard = ?, guard_at = ? WHERE player_id = ? AND guard IS NULL').bind(salt, await seal(salt, b.key), Date.now(), row.id).run();
      if (!r.meta.changes) throw new Fail(409, 'guardian', 'ตั้งรหัสผู้ปกครองไปแล้ว ถ้าลืมให้แจ้งทีมงานที่ปุ่มติดต่อเรา'); return json({});
    },
    /* ลดวงเงินมีผลทันที เพิ่มต้องรอ raiseHours ผู้เยาว์ต้องใช้รหัสผู้ปกครองทุกครั้ง */
    async 'POST topup/limit'(req, env) {
      const row = await player(req, env), q = await body(req), now = Date.now(); await limit(env.ACT_LIMIT, 'id:' + row.id);
      const b = await buyerOf(env, row.id); if (!b) throw new Fail(409, 'birth', 'บอกเดือนเกิดก่อน');
      const st = T.stage(b.birth, now), cap = T.capOf(b, st, now); if (!Number.isInteger(q.cap) || q.cap < 0 || q.cap > T.most(st)) throw new Fail(400, 'cap', `ตั้งได้ 0 ถึง ${T.money(T.most(st))}`);
      if (st !== 'adult') await guarded(env, row, b, q.guard);
      if (q.cap <= cap) await env.DB.prepare('UPDATE buyers SET cap = ?, next_cap = NULL, next_at = NULL WHERE player_id = ?').bind(q.cap, row.id).run();
      else await env.DB.prepare('UPDATE buyers SET cap = ?, next_cap = ?, next_at = ? WHERE player_id = ?').bind(cap, q.cap, now + C.raiseHours * 36e5, row.id).run();
      return json({});
    },
    /* เปิดคำสั่งซื้อ  nonce = เลขของการกดหนึ่งครั้ง ส่งซ้ำได้คำสั่งซื้อเดิม  amount กับ total = ราคาและจำนวนที่ผู้เล่นเห็นตอนยืนยัน */
    async 'POST topup/create'(req, env) {
      const row = await player(req, env), q = await body(req), now = Date.now(), p = providerOf(env); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (typeof q.nonce !== 'string' || !NONCE.test(q.nonce)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const again = () => env.DB.prepare('SELECT * FROM purchases WHERE player_id = ? AND nonce = ?').bind(row.id, q.nonce).first(), old = await again();
      if (old) return json({ order: view(old), again: true });
      if (!p || !Live.site.topup) throw new Fail(503, 'closed', 'ยังไม่เปิดให้เติมเพชร');
      await live(env, true); const k = T.pack(q.pack); if (!k) throw new Fail(400, 'pack', 'ไม่พบแพ็กนี้');
      if (q.amount !== k.amount || q.total !== T.total(k)) throw new Fail(409, 'live', 'ราคาหรือจำนวนเพชรเพิ่งเปลี่ยน ตรวจอีกครั้งแล้วลองใหม่');
      const b = await buyerOf(env, row.id); if (!b) throw new Fail(409, 'birth', 'บอกเดือนเกิดก่อน');
      const st = T.stage(b.birth, now); if (st === 'child') throw new Fail(403, 'age', `อายุต่ำกว่า ${C.age.min} ปีเติมเพชรไม่ได้`);
      if (st === 'minor') await guarded(env, row, b, q.guard);
      await sweep(env, row.id);
      const cap = T.capOf(b, st, now), id = 'TX-' + newCode().replaceAll('-', '').slice(0, 16), o = { id, name: k.n, gem: k.gem, bonus: k.bonus, amount: k.amount, currency: C.currency, expires_at: now + C.openMinutes * 6e4 };
      /* ตรวจวงเงินในคำสั่งเดียวกับที่บันทึก และดัชนี purchases_open ให้ค้างได้ทีละรายการ กดพร้อมกันหลายเครื่องจึงเกินวงเงินไม่ได้ */
      const [r] = await env.DB.batch([
        env.DB.prepare(`INSERT INTO purchases (id, player_id, nonce, at, pack, name, gem, bonus, amount, currency, provider, live, minor, expires_at, status)
          SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, 'open' WHERE ?9 + (SELECT COALESCE(SUM(amount), 0) FROM purchases WHERE player_id = ?2 AND at >= ?15 AND currency = ?10 AND status IN ('open', 'paid', 'done', 'review')) <= ?16
          ON CONFLICT DO NOTHING`).bind(id, row.id, q.nonce, now, k.id, k.n, k.gem, k.bonus, k.amount, C.currency, p.id, p.live ? 1 : 0, st === 'minor' ? 1 : 0, o.expires_at, T.monthStart(now), cap),
        event(env, id, 'open', 'player')
      ]);
      if (!r.meta.changes) {
        const twin = await again(); if (twin) return json({ order: view(twin), again: true });
        const open = await env.DB.prepare("SELECT * FROM purchases WHERE player_id = ? AND status = 'open'").bind(row.id).first();
        if (open) throw new Fail(409, 'open', 'มีรายการที่ยังจ่ายไม่เสร็จ จ่ายต่อหรือยกเลิกก่อน');
        throw new Fail(403, 'cap', `เกินวงเงินเดือนนี้ ใช้ไปแล้ว ${T.money(await spentOf(env, row.id, now))} จาก ${T.money(cap)}`);
      }
      let s; try { s = await p.create(o, new URL(req.url).origin); } catch (e) { await move(env, id, ['open'], 'failed', 'create'); throw e; }
      await env.DB.prepare('UPDATE purchases SET session = ?, url = ? WHERE id = ?').bind(s.session, s.url, id).run();
      return json({ order: view(await get(env, id)) }, 201);
    },
    /* ผู้เล่นกลับมาจากหน้าจ่ายเงิน หรือกดตรวจอีกครั้ง */
    async 'POST topup/check'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      return reply(env, row, await recheck(env, await mine(env, row, b.id), 'player'));
    },
    async 'POST topup/cancel'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      const o = await close(env, await mine(env, row, b.id)); if (o.status === 'open') throw new Fail(409, 'bank', 'ธนาคารกำลังดำเนินการอยู่ ยกเลิกตอนนี้ไม่ได้');
      return reply(env, row, o);
    },
    async 'GET topup/history'(req, env) {
      const row = await player(req, env), page = pageOf(new URL(req.url)); await limit(env.ACT_LIMIT, 'get:' + row.id);
      const [list, count] = await env.DB.batch([env.DB.prepare(`SELECT * FROM purchases WHERE player_id = ? ORDER BY at DESC, id LIMIT ${PAGE} OFFSET ?`).bind(row.id, page * PAGE), env.DB.prepare('SELECT COUNT(*) AS n FROM purchases WHERE player_id = ?').bind(row.id)]);
      return json({ page, pages: Math.ceil(count.results[0].n / PAGE), rows: list.results.map(view) });
    },
    /* Stripe เรียกเอง ไม่มีคุกกี้และไม่มี Origin ตัวตนมาจากลายเซ็น ตอบผิดพลาดแล้ว Stripe ส่งซ้ำให้ */
    async 'POST topup/hook'(req, env) {
      const p = providerOf(env); if (!p?.event) throw new Fail(404, 'path', 'ไม่พบหน้านี้');
      let raw = '', size = 0; const d = new TextDecoder();
      if (req.body) for await (const c of req.body) { if ((size += c.byteLength) > HOOK_MAX) throw new Fail(413, 'size', 'ข้อมูลใหญ่เกินไป'); raw += d.decode(c, { stream: true }); }
      const e = await p.event(raw + d.decode(), req.headers.get('Stripe-Signature'), Date.now());
      if (!e) throw new Fail(400, 'signature', 'ลายเซ็นไม่ถูกต้อง');
      if (e.live !== p.live) return json({ ignored: true });
      const x = e.object, source = 'webhook:' + e.type;
      if (e.type.startsWith('checkout.session.')) {
        const v = e.session(), o = ID.test(v.order) && await get(env, v.order); if (!o) return json({ ignored: true });
        await confirm(env, o, v, source, e.type === 'checkout.session.async_payment_failed');
      } else if (e.type === 'charge.refunded' && x.refunded === true || e.type === 'charge.dispute.closed' && x.status === 'lost') {
        const pay = typeof x.payment_intent === 'string' ? x.payment_intent : '', o = pay && await env.DB.prepare('SELECT * FROM purchases WHERE payment = ?').bind(pay).first() || ID.test(x.metadata?.order) && await get(env, x.metadata.order);
        if (!o) return json({ ignored: true }); await refund(env, o, source);
      }
      return json({ ok: true });
    },
    /* หน้าจ่ายเงินจำลอง มีเฉพาะในเครื่อง  lost = จ่ายสำเร็จแต่เซิร์ฟเวอร์เกมไม่ได้รับแจ้ง */
    async 'POST topup/sandbox'(req, env) {
      const p = providerOf(env); if (!p?.sandbox) throw new Fail(404, 'path', 'ไม่พบหน้านี้');
      const row = await player(req, env), b = await body(req), o = await mine(env, row, b.id);
      if (b.act === 'paid' || b.act === 'lost') p.pay(o); if (b.act === 'paid') await confirm(env, o, await p.fetch(o), 'sandbox');
      if (b.act === 'declined') await confirm(env, o, await p.fetch(o), 'sandbox', true);
      if (b.act === 'refund') await refund(env, o, 'sandbox');
      return json({});
    }
  };
};
