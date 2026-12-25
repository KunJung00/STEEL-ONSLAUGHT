/* เพื่อนสองฝ่าย แชต บล็อก และรายงาน /api/friend* /api/dm*  ฝั่งทีมงานอยู่ที่ worker/admin.js
   ข้อความเก็บเป็นข้อความล้วน หน้าจอทั้งสองฝั่งต้องแสดงด้วย textContent */
import '../js/support-core.js';
import '../js/social-core.js';
import { reportAlert } from './notify.js';

const { SocialCore: C } = globalThis, DAY = 864e5, NONCE = /^[0-9a-f-]{36}$/;
/* ลบทุกอย่างของผู้เล่นคนนี้ก่อนลบบัญชี */
export const forget = (env, id) => [
  'DELETE FROM messages WHERE from_id = ?1 OR to_id = ?1', 'DELETE FROM chat_reads WHERE player_id = ?1 OR friend_id = ?1', 'DELETE FROM friend_requests WHERE from_id = ?1 OR to_id = ?1',
  'DELETE FROM friends WHERE player_id = ?1 OR friend_id = ?1', 'DELETE FROM blocks WHERE player_id = ?1 OR target_id = ?1', 'DELETE FROM reports WHERE target_id = ?1', 'UPDATE reports SET from_id = NULL WHERE from_id = ?1', 'DELETE FROM recoveries WHERE player_id = ?1'
].map(q => env.DB.prepare(q).bind(id));

export const social = ({ Fail, json, body, player, limit, byName }) => {
  const nameOf = v => String(v ?? '').normalize('NFC').toLowerCase();
  async function target(env, row, name) {
    const f = await byName(env, nameOf(name));
    if (!f) throw new Fail(404, 'name', 'ไม่พบผู้เล่นชื่อนี้');
    if (f.id === row.id) throw new Fail(400, 'name', 'ใช้ชื่อของตัวเองไม่ได้');
    return f;
  }
  const isFriend = async (env, a, b) => !!await env.DB.prepare('SELECT 1 FROM friends WHERE player_id = ? AND friend_id = ?').bind(a, b).first();

  async function view(env, id) {
    const [f, i, o, b] = await env.DB.batch([
      env.DB.prepare(`SELECT p.name, p.look, (SELECT COUNT(*) FROM messages m WHERE m.from_id = p.id AND m.to_id = ?1 AND m.at > ?2 AND m.id > COALESCE((SELECT seen FROM chat_reads r WHERE r.player_id = ?1 AND r.friend_id = p.id), 0)) AS unread,
        MAX(COALESCE((SELECT MAX(id) FROM messages WHERE from_id = p.id AND to_id = ?1), 0), COALESCE((SELECT MAX(id) FROM messages WHERE from_id = ?1 AND to_id = p.id), 0)) AS last
        FROM friends f JOIN players p ON p.id = f.friend_id WHERE f.player_id = ?1 AND p.banned_at = 0 ORDER BY last DESC, p.name_key`).bind(id, Date.now() - C.KEEP * DAY),
      env.DB.prepare('SELECT p.name, p.look FROM friend_requests r JOIN players p ON p.id = r.from_id WHERE r.to_id = ?1 AND p.banned_at = 0 AND NOT EXISTS (SELECT 1 FROM blocks WHERE player_id = ?1 AND target_id = p.id) ORDER BY r.at DESC LIMIT 100').bind(id),
      env.DB.prepare('SELECT p.name FROM friend_requests r JOIN players p ON p.id = r.to_id WHERE r.from_id = ? ORDER BY p.name_key').bind(id),
      env.DB.prepare('SELECT p.name FROM blocks b JOIN players p ON p.id = b.target_id WHERE b.player_id = ? ORDER BY p.name_key').bind(id)
    ]);
    const face = p => ({ ...p, look: JSON.parse(p.look) });
    return { friends: f.results.map(({ last, ...p }) => face(p)), incoming: i.results.map(face), outgoing: o.results.map(p => p.name), blocks: b.results.map(p => p.name) };
  }

  /* เป็นเพื่อนกันได้เมื่ออีกฝ่ายส่งคำขอมาก่อนเท่านั้น ตรวจและบันทึกทั้งสองแถวในคำสั่งเดียว  คืน false เมื่อไม่มีคำขอหรือเพื่อนเต็ม */
  async function accept(env, me, from) {
    const [r] = await env.DB.batch([
      env.DB.prepare(`INSERT INTO friends (player_id, friend_id) SELECT a, b FROM (SELECT ?1 AS a, ?2 AS b UNION ALL SELECT ?2, ?1)
        WHERE EXISTS (SELECT 1 FROM friend_requests WHERE from_id = ?2 AND to_id = ?1) AND NOT EXISTS (SELECT 1 FROM blocks WHERE (player_id = ?1 AND target_id = ?2) OR (player_id = ?2 AND target_id = ?1))
        AND (SELECT COUNT(*) FROM friends WHERE player_id = ?1) < ${C.FRIENDS} AND (SELECT COUNT(*) FROM friends WHERE player_id = ?2) < ${C.FRIENDS} ON CONFLICT DO NOTHING`).bind(me, from),
      env.DB.prepare('DELETE FROM friend_requests WHERE ((from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)) AND EXISTS (SELECT 1 FROM friends WHERE player_id = ?1 AND friend_id = ?2)').bind(me, from)
    ]);
    return r.meta.changes > 0 || isFriend(env, me, from);
  }
  const full = () => new Fail(409, 'full', `รับเพื่อนไม่ได้ ฝ่ายใดฝ่ายหนึ่งมีเพื่อนครบ ${C.FRIENDS} คนแล้ว`);
  const DO = {
    async add(env, me, f) {
      if (await env.DB.prepare('SELECT 1 FROM blocks WHERE player_id = ? AND target_id = ?').bind(me, f.id).first()) throw new Fail(409, 'blocked', 'คุณบล็อกคนนี้อยู่ ยกเลิกบล็อกก่อน');
      if (await isFriend(env, me, f.id)) return 'friend';
      if (await env.DB.prepare('SELECT 1 FROM friend_requests WHERE from_id = ? AND to_id = ?').bind(f.id, me).first()) { if (await accept(env, me, f.id)) return 'friend'; throw full(); }
      /* ถูกอีกฝ่ายบล็อกก็ตอบเหมือนส่งได้ ผู้ส่งจึงไม่รู้ว่าถูกบล็อก  คำขอนั้นอีกฝ่ายไม่เห็น */
      const r = await env.DB.prepare(`INSERT INTO friend_requests (from_id, to_id, at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM friend_requests WHERE from_id = ?1) < ${C.PENDING} ON CONFLICT DO NOTHING`).bind(me, f.id, Date.now()).run();
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM friend_requests WHERE from_id = ? AND to_id = ?').bind(me, f.id).first()) throw new Fail(409, 'pending', `ส่งคำขอค้างไว้ได้ไม่เกิน ${C.PENDING} คน ยกเลิกคำขอเก่าก่อน`);
      return 'sent';
    },
    async accept(env, me, f) {
      if (await accept(env, me, f.id)) return 'friend';
      if (await env.DB.prepare('SELECT 1 FROM friend_requests WHERE from_id = ? AND to_id = ?').bind(f.id, me).first()) throw full();
      throw new Fail(409, 'gone', 'คำขอนี้ถูกยกเลิกไปแล้ว');
    },
    async decline(env, me, f) { await env.DB.prepare('DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?').bind(f.id, me).run(); return 'none'; },
    async cancel(env, me, f) { await env.DB.prepare('DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?').bind(me, f.id).run(); return 'none'; },
    /* เลิกเป็นเพื่อนมีผลทั้งสองฝ่าย */
    async remove(env, me, f) { await env.DB.prepare('DELETE FROM friends WHERE (player_id = ?1 AND friend_id = ?2) OR (player_id = ?2 AND friend_id = ?1)').bind(me, f.id).run(); return 'none'; },
    async block(env, me, f) {
      const [r] = await env.DB.batch([
        env.DB.prepare(`INSERT INTO blocks (player_id, target_id, at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM blocks WHERE player_id = ?1) < ${C.BLOCKS} ON CONFLICT DO NOTHING`).bind(me, f.id, Date.now()),
        ...['friends WHERE (player_id = ?1 AND friend_id = ?2) OR (player_id = ?2 AND friend_id = ?1)', 'friend_requests WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)'].map(q => env.DB.prepare('DELETE FROM ' + q).bind(me, f.id))
      ]);
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM blocks WHERE player_id = ? AND target_id = ?').bind(me, f.id).first()) throw new Fail(409, 'full', `บล็อกได้ไม่เกิน ${C.BLOCKS} คน`);
      return 'blocked';
    },
    async unblock(env, me, f) { await env.DB.prepare('DELETE FROM blocks WHERE player_id = ? AND target_id = ?').bind(me, f.id).run(); return 'none'; }
  };

  const chat = async (env, me, f) => {
    const { results } = await env.DB.prepare(`SELECT * FROM (SELECT id, at, from_id = ?1 AS mine, text FROM messages WHERE ((from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)) AND at > ?3 ORDER BY id DESC LIMIT ${C.SHOW}) ORDER BY id`).bind(me, f.id, Date.now() - C.KEEP * DAY).all();
    return { name: f.name, rows: results };
  };
  async function friend(env, row, name) { const f = await target(env, row, name); if (!await isFriend(env, row.id, f.id)) throw new Fail(403, 'friend', 'แชตได้เฉพาะกับเพื่อน'); return f; }

  return {
    async 'GET friends'(req, env) { const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id); return json(await view(env, row.id)); },
    async 'POST friend'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (!Object.hasOwn(DO, String(b.action))) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const f = await target(env, row, b.name), result = await DO[b.action](env, row.id, f);
      return json({ name: f.name, result, ...await view(env, row.id) });
    },
    async 'GET dm'(req, env) {
      const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id);
      return json(await chat(env, row.id, await friend(env, row, new URL(req.url).searchParams.get('name'))));
    },
    async 'POST dm'(req, env, ctx) {
      const row = await player(req, env), b = await body(req), now = Date.now(), text = C.tidy(b.text), why = C.bad(text); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (why) throw new Fail(400, 'text', why);
      if (!NONCE.test(b.nonce)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const f = await friend(env, row, b.name);
      /* ตรวจความเป็นเพื่อนและโควตาในคำสั่งเดียวกับการเพิ่ม เลิกเป็นเพื่อนหรือส่งพร้อมกันหลายแท็บจึงหลุดไม่ได้ */
      const r = await env.DB.prepare(`INSERT INTO messages (from_id, to_id, at, text, nonce) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM friends WHERE player_id = ?2 AND friend_id = ?1)
        AND (SELECT COUNT(*) FROM messages WHERE from_id = ?1 AND at > ?3 - 6e4) < ${C.MINUTE} AND (SELECT COUNT(*) FROM messages WHERE from_id = ?1 AND at > ?3 - ${DAY}) < ${C.DAY} ON CONFLICT (from_id, nonce) DO NOTHING`).bind(row.id, f.id, now, text, b.nonce).run();
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM messages WHERE from_id = ? AND nonce = ?').bind(row.id, b.nonce).first()) throw new Fail(429, 'slow', `ส่งข้อความถี่เกินไป ส่งได้นาทีละ ${C.MINUTE} ข้อความ และวันละ ${C.DAY} ข้อความ`);
      ctx.waitUntil(env.DB.prepare('DELETE FROM messages WHERE at < ?').bind(now - C.KEEP * DAY).run().catch(e => console.error(JSON.stringify({ message: 'chat cleanup failed', error: String(e) }))));
      return json(await chat(env, row.id, f), 201);
    },
    async 'POST dm/seen'(req, env) {
      const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
      if (!Number.isSafeInteger(b.id) || b.id < 0) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const f = await friend(env, row, b.name);
      await env.DB.prepare(`INSERT INTO chat_reads (player_id, friend_id, seen) SELECT ?1, ?2, MIN(?3, COALESCE((SELECT MAX(id) FROM messages WHERE from_id = ?2 AND to_id = ?1), 0)) WHERE true
        ON CONFLICT (player_id, friend_id) DO UPDATE SET seen = MAX(seen, excluded.seen)`).bind(row.id, f.id, b.id).run();
      return json({});
    },
    /* รายงานข้อความของอีกฝ่าย แล้วบล็อกให้เลย  เนื้อหามาจากฐานข้อมูล ผู้รายงานแต่งข้อความเองไม่ได้ */
    async 'POST dm/report'(req, env, ctx) {
      const row = await player(req, env), b = await body(req), now = Date.now(); await limit(env.ACT_LIMIT, 'id:' + row.id);
      const f = await target(env, row, b.name);
      const said = (await env.DB.prepare('SELECT at, text FROM messages WHERE from_id = ? AND to_id = ? AND at > ? ORDER BY id DESC LIMIT ' + C.REPORT).bind(f.id, row.id, now - C.KEEP * DAY).all()).results.reverse();
      if (!said.length) throw new Fail(409, 'empty', 'คนนี้ยังไม่ได้ส่งข้อความถึงคุณ');
      const r = await env.DB.prepare(`INSERT INTO reports (at, from_id, target_id, text) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM reports WHERE from_id = ?2 AND at > ?1 - ${DAY}) < ${C.REPORTS} AND NOT EXISTS (SELECT 1 FROM reports WHERE from_id = ?2 AND target_id = ?3 AND closed_at = 0)`).bind(now, row.id, f.id, JSON.stringify(said)).run();
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM reports WHERE from_id = ? AND target_id = ? AND closed_at = 0').bind(row.id, f.id).first()) throw new Fail(429, 'slow', `รายงานได้วันละ ${C.REPORTS} ครั้ง`);
      await DO.block(env, row.id, f);
      if (r.meta.changes) ctx.waitUntil(reportAlert(env, f.id).catch(e => console.error(JSON.stringify({ message: 'report alert failed', error: String(e) }))));
      return json(await view(env, row.id));
    }
  };
};
