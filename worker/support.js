/* ติดต่อเรา /api/support*  ผู้เล่นหนึ่งคนมีแชตหนึ่งเส้น ฝั่งทีมงานตอบที่ worker/admin.js
   ข้อความเก็บเป็นข้อความล้วน หน้าจอทั้งสองฝั่งต้องแสดงด้วย textContent */
import '../js/support-core.js';
import { chatAlert } from './notify.js';

const { SupportCore: C } = globalThis, NONCE = /^[0-9a-f-]{36}$/;
export const LAST = env => env.DB.prepare(`SELECT * FROM (SELECT id, at, staff, topic, order_id AS "order", text FROM support_messages WHERE player_id = ? ORDER BY id DESC LIMIT ${C.KEEP}) ORDER BY id`);
/* เพิ่มข้อความแล้วเลื่อนสถานะในธุรกรรมเดียว คำสั่งที่สองทำงานเมื่อข้อความเข้าจริงเท่านั้น */
export const TOUCH = (env, id, status, now) => env.DB.prepare(`INSERT INTO support (player_id, status, at, last) SELECT ?1, ?2, ?3, last_insert_rowid() WHERE changes() = 1
  ON CONFLICT (player_id) DO UPDATE SET status = excluded.status, at = excluded.at, last = excluded.last`).bind(id, status, now);

export const support = ({ Fail, json, body, player, limit }) => {
  async function view(env, id, status = 200) {
    const [t, m] = await env.DB.batch([env.DB.prepare('SELECT status, seen FROM support WHERE player_id = ?').bind(id), LAST(env).bind(id)]), s = t.results[0];
    return json({ status: s?.status || null, unread: m.results.filter(x => x.staff && x.id > (s?.seen || 0)).length, rows: m.results }, status);
  }
  return {
    async 'GET support'(req, env) { const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id); return view(env, row.id); },
    async 'POST support/seen'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (!Number.isSafeInteger(b.id) || b.id < 0) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      await env.DB.prepare('UPDATE support SET seen = MAX(seen, MIN(?, last)) WHERE player_id = ?').bind(b.id, row.id).run(); return json({});
    },
    async 'POST support'(req, env, ctx) {
      const row = await player(req, env), b = await body(req), now = Date.now(), text = C.tidy(b.text), why = C.bad(text);
      await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (why) throw new Fail(400, 'text', why);
      if (!Object.hasOwn(C.TOPICS, String(b.topic)) || !NONCE.test(b.nonce)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const order = b.order ? String(b.order) : null;
      if (order && !await env.DB.prepare('SELECT 1 FROM purchases WHERE id = ? AND player_id = ?').bind(order, row.id).first()) throw new Fail(404, 'order', 'ไม่พบรายการนี้');
      /* ตรวจโควตาในคำสั่งเดียวกับการเพิ่ม ส่งพร้อมกันหลายแท็บจึงเกินไม่ได้ */
      const [was, r] = await env.DB.batch([
        env.DB.prepare('SELECT t.status, m.topic FROM support t JOIN support_messages m ON m.id = t.last WHERE t.player_id = ?').bind(row.id),
        env.DB.prepare(`INSERT INTO support_messages (player_id, at, staff, topic, order_id, text, nonce) SELECT ?1, ?2, 0, ?3, ?4, ?5, ?6
          WHERE (SELECT COUNT(*) FROM support_messages WHERE player_id = ?1 AND staff = 0 AND at > ?2 - 864e5) < ${C.DAY} AND (SELECT COUNT(*) FROM support_messages WHERE player_id = ?1 AND staff = 0 AND at > ?2 - 6e4) < ${C.MINUTE}
          ON CONFLICT (player_id, nonce) DO NOTHING`).bind(row.id, now, b.topic, order, text, b.nonce),
        TOUCH(env, row.id, 'wait', now)
      ]);
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM support_messages WHERE player_id = ? AND nonce = ?').bind(row.id, b.nonce).first()) throw new Fail(429, 'slow', `ส่งข้อความถี่เกินไป ส่งได้นาทีละ ${C.MINUTE} ข้อความ และวันละ ${C.DAY} ข้อความ`);
      /* แจ้งเมื่อเรื่องเริ่มรอตอบ หรือเรื่องที่รออยู่กลายเป็นเรื่องเงิน พิมพ์ต่อหลายข้อความจึงไม่แจ้งซ้ำ */
      const before = was.results[0];
      if (r.meta.changes && (before?.status !== 'wait' || b.topic === 'topup' && before.topic !== 'topup')) ctx.waitUntil(chatAlert(env, row.id, b.topic, order).catch(e => console.error(JSON.stringify({ message: 'chat alert failed', error: String(e) }))));
      return view(env, row.id, 201);
    }
  };
};
