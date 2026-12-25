/* กู้บัญชีเมื่อทำทั้งรหัสผ่านและรหัสกู้คืนหาย /api/rescue*  ทีมงานตรวจหลักฐานและอนุมัติที่ worker/admin.js
   เกมไม่มีอีเมล จึงพิสูจน์ตัวตนอัตโนมัติไม่ได้ กันการแย่งบัญชีด้วยสามชั้น: คนตรวจ เวลารอ HOLD ชั่วโมงหลังอนุมัติ และเจ้าของที่ยังล็อกอินอยู่ยกเลิกได้
   รหัสผ่านใหม่แฮชไว้ตั้งแต่ตอนยื่น ทีมงานจึงไม่เคยเห็นและตั้งให้เองไม่ได้ */
import '../js/support-core.js';
import '../js/social-core.js';
import { shown } from './store.js';
import { rescueAlert } from './notify.js';

const { SocialCore: C } = globalThis, DAY = 864e5, KEEP = 90;
/* คำขอที่ยังมีผล ?2 = เวลาที่คำขอเก่ากว่านี้หมดอายุ */
export const LIVE = "((status = 'wait' AND at > ?2) OR (status = 'approved' AND ready_at > ?2))";
export const cutoff = now => now - C.RECOVER.EXPIRE * DAY;
/* คนที่มีรหัสผ่านหรือรหัสกู้คืนอยู่คือเจ้าของ คำขอที่ค้างจึงต้องตก */
export const dropRescues = (env, id) => env.DB.prepare("UPDATE recoveries SET status = 'cancelled' WHERE player_id = ? AND status IN ('wait', 'approved')").bind(id);

export const rescue = ({ Fail, json, body, player, maybe, credentials, limit, ipOf, byName, allow, sha, seal, random, newCode, plainCode, openSession }) => ({
  /* ยื่นคำขอ ไม่ต้องล็อกอิน ตอบเลขติดตามครั้งเดียว */
  async 'POST rescue'(req, env, ctx) {
    const c = await credentials(req, env), proof = C.tidy(c.proof), why = C.badProof(proof), now = Date.now();
    if (why) throw new Fail(400, 'proof', why);
    const row = await byName(env, c.id); if (!row) throw new Fail(404, 'name', 'ไม่พบบัญชีชื่อนี้');
    if (row.banned_at || row.admin) throw new Fail(403, 'closed', 'บัญชีนี้ใช้วิธีนี้ไม่ได้');
    const me = await maybe(req, env), known = me?.id === row.id ? 1 : 0, ticket = newCode(), salt = random(16);
    const [, r] = await env.DB.batch([
      env.DB.prepare('DELETE FROM recoveries WHERE at < ?').bind(now - KEEP * DAY),
      /* คำขอจากเครื่องที่ล็อกอินอยู่ไม่ติดเพดาน คนอื่นจึงยื่นถมให้เจ้าของยื่นไม่ได้ไม่ได้ */
      env.DB.prepare(`INSERT INTO recoveries (ticket, player_id, at, status, salt, pass, proof, known) SELECT ?3, ?1, ?4, 'wait', ?5, ?6, ?7, ?8 WHERE ?8 = 1 OR (SELECT COUNT(*) FROM recoveries WHERE player_id = ?1 AND ${LIVE}) < ${C.RECOVER.WAITING}`)
        .bind(row.id, cutoff(now), await sha(plainCode(ticket)), now, salt, await seal(salt, c.key), proof, known)
    ]);
    if (!r.meta.changes) throw new Fail(409, 'full', 'บัญชีนี้มีคำขอรอตรวจหลายรายการแล้ว ลองใหม่ภายหลัง');
    ctx.waitUntil(rescueAlert(env, row.id).catch(e => console.error(JSON.stringify({ message: 'rescue alert failed', error: String(e) }))));
    return json({ ticket }, 201);
  },
  /* ดูผลด้วยเลขติดตาม ครบเวลารอแล้วรหัสผ่านใหม่มีผลตอนนี้ ทุกเครื่องหลุด และได้รหัสกู้คืนใหม่ */
  async 'POST rescue/check'(req, env) {
    const b = await body(req), now = Date.now(); await limit(env.AUTH_LIMIT, 'ip:' + (ipOf(req) || '-'));
    const r = await env.DB.prepare('SELECT * FROM recoveries WHERE ticket = ?').bind(await sha(plainCode(b.ticket))).first();
    if (!r) throw new Fail(404, 'ticket', 'ไม่พบคำขอนี้ ตรวจเลขติดตามอีกครั้ง');
    const old = r.status === 'wait' ? r.at <= cutoff(now) : r.status === 'approved' && r.ready_at <= cutoff(now);
    if (old || r.status !== 'approved' || r.ready_at > now) return json({ status: old ? 'expired' : r.status, ready: r.ready_at, note: r.note });
    const row = allow(await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(r.player_id).first()), code = newCode();
    if (row.admin) throw new Fail(403, 'closed', 'บัญชีนี้ใช้วิธีนี้ไม่ได้');
    const [done] = await env.DB.batch([
      env.DB.prepare("UPDATE recoveries SET status = 'done' WHERE id = ? AND status = 'approved'").bind(r.id),
      env.DB.prepare('UPDATE players SET salt = ?, pass = ?, recovery = ? WHERE id = ? AND changes() = 1').bind(r.salt, r.pass, await seal(r.salt, plainCode(code)), row.id),
      env.DB.prepare('DELETE FROM sessions WHERE player_id = ? AND changes() = 1').bind(row.id)
    ]);
    if (!done.meta.changes) throw new Fail(409, 'busy', 'คำขอนี้เพิ่งเปลี่ยนสถานะ ลองอีกครั้ง');
    await dropRescues(env, row.id).run();
    return json({ status: 'done', name: row.name, state: shown(row), code }, 200, await openSession(env, row.id));
  },
  /* คำขอที่ยังมีผลของบัญชีที่ล็อกอินอยู่ ใช้เตือนเจ้าของ */
  async 'GET rescue'(req, env) {
    const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id);
    return json({ rows: (await env.DB.prepare(`SELECT id, at, status, ready_at AS ready FROM recoveries WHERE player_id = ?1 AND ${LIVE} ORDER BY id DESC`).bind(row.id, cutoff(Date.now())).all()).results });
  },
  /* ล็อกอินอยู่ก็ยกเลิกได้ ไม่ถามรหัสผ่าน เพราะเจ้าของอาจลืมรหัสไปแล้ว ยกเลิกผิดแค่ยื่นใหม่ แต่ยกเลิกไม่ได้อาจเสียบัญชี */
  async 'POST rescue/cancel'(req, env) { const row = await player(req, env); await limit(env.ACT_LIMIT, 'id:' + row.id); await dropRescues(env, row.id).run(); return json({ rows: [] }); }
});
