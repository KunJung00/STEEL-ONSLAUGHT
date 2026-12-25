/* API ของหน้าผู้ดูแล /api/admin/*  ทุกคำสั่งที่แก้ข้อมูลบันทึกลง admin_log ในธุรกรรมเดียวกัน
   สิทธิ์มาจากคอลัมน์ players.admin ซึ่งไม่มี API ไหนแก้ได้ และต้องใส่รหัสผ่านที่หน้านี้อีกครั้งทุก HOURS ชั่วโมง
   index.js ส่งเครื่องมือร่วมมาทาง h เพื่อไม่ให้สองไฟล์ import กันเป็นวง */
import { change, live, parse } from './store.js';
import { canNotify, notify } from './notify.js';
import { LAST, TOUCH } from './support.js';
import { LIVE, cutoff } from './rescue.js';
import '../js/social-core.js';

const { GachaCore: K, RankCore: R, Live, SupportCore, SocialCore } = globalThis;
const HOURS = 8, DAY = 864e5, TH = 7 * 36e5, PAGE = 20, CUR = ['gem', 'ticket', 'token', 'cash'], MOST = 1e6;
const SORT = { new: 'id DESC', old: 'id', gem: 'gem DESC, id', cash: 'cash DESC, id', battles: 'battles DESC, id', rp: 'rp DESC, id' };
const at = (k, as = k.split('.').pop()) => `json_extract(state, '$.${k}') AS ${as}`;

export const admin = ({ Fail, json, body, credentials, checkPass, openSession, limit, tokenOf, sha, pageOf, recheck }) => {
  async function boss(req, env) {
    const t = tokenOf(req), row = t && await env.DB.prepare('SELECT p.id, p.name, s.admin_until FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token = ?1 AND s.expires_at > ?2 AND s.admin_until > ?2 AND p.admin = 1 AND p.banned_at = 0').bind(await sha(t), Date.now()).first();
    if (!row) throw new Fail(401, 'admin', 'กรุณาเข้าสู่ระบบผู้ดูแล');
    await limit(env.ACT_LIMIT, 'admin:' + row.id); return row;
  }
  /* บันทึกเมื่อคำสั่งก่อนหน้าในธุรกรรมแก้ข้อมูลได้จริงเท่านั้น */
  const log = (env, me, action, target, detail) => env.DB.prepare('INSERT INTO admin_log (at, admin_id, target_id, action, detail) SELECT ?, ?, ?, ?, ? WHERE changes() > 0').bind(Date.now(), me.id, target, action, JSON.stringify(detail));
  const LOG = 'SELECT l.id, l.at, l.action, l.detail, a.name AS admin, t.name AS target FROM admin_log l LEFT JOIN players a ON a.id = l.admin_id LEFT JOIN players t ON t.id = l.target_id';
  const entries = r => r.results.map(x => ({ ...x, detail: JSON.parse(x.detail) }));
  const noteOf = b => { const n = String(b.note ?? '').trim(); if (n.length < 3 || n.length > 200) throw new Fail(400, 'note', 'ใส่เหตุผล 3–200 ตัว'); return n; };
  const idOf = v => { const id = +v; if (!Number.isSafeInteger(id) || id < 1) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง'); return id; };

  return {
    async 'POST admin/login'(req, env) {
      const c = await credentials(req, env), row = await checkPass(env, c);
      if (!row.admin) throw new Fail(403, 'admin', 'บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล');
      return json({ name: row.name }, 200, await openSession(env, row.id, Date.now() + HOURS * 36e5));
    },
    /* เลิกใช้สิทธิ์ผู้ดูแล แต่ยังล็อกอินในเกมอยู่ */
    async 'POST admin/logout'(req, env) {
      const t = tokenOf(req); if (t) await env.DB.prepare('UPDATE sessions SET admin_until = 0 WHERE token = ?').bind(await sha(t)).run(); return json({});
    },
    async 'GET admin/me'(req, env) { const me = await boss(req, env); return json({ name: me.name, until: me.admin_until }); },

    /* ภาพรวม วันนับตามเวลาไทย กราฟรายวัน 14 วัน แผนที่กับเผ่า 30 วัน */
    async 'GET admin/overview'(req, env) {
      await boss(req, env); const now = Date.now(), today = Math.floor((now + TH) / DAY), from = (today - 13) * DAY - TH, month = now - 30 * DAY, season = R.seasonAt(now);
      const days = Array.from({ length: 7 }, (_, i) => K.dayOf(now - i * DAY)), day = c => `CAST((${c} + ${TH}) / ${DAY} AS INTEGER)`;
      const [sum, joined, games, maps, teams, ranks, waiting, reports, rescues] = await env.DB.batch([
        env.DB.prepare(`SELECT COUNT(*) AS players, SUM(created_at >= ?8) AS fresh, SUM(banned_at > 0) AS banned, SUM(day = ?1) AS today, SUM(day IN (?1, ?2, ?3, ?4, ?5, ?6, ?7)) AS week, SUM(gem) AS gem, SUM(ticket) AS ticket, SUM(token) AS token, SUM(cash) AS cash, SUM(pulls) AS pulls, SUM(battles) AS battles
          FROM (SELECT created_at, banned_at, ${at('daily.day')}, ${['gem', 'ticket', 'token', 'cash', 'pulls', 'battles'].map(k => at(k)).join(', ')} FROM players)`).bind(...days, (today - 6) * DAY - TH),
        env.DB.prepare(`SELECT ${day('created_at')} AS d, COUNT(*) AS n FROM players WHERE created_at >= ? GROUP BY d`).bind(from),
        env.DB.prepare(`SELECT ${day('at')} AS d, COUNT(DISTINCT room) AS n FROM matches WHERE at >= ? GROUP BY d`).bind(from),
        env.DB.prepare('SELECT map, COUNT(DISTINCT room) AS n, AVG(secs) AS secs FROM matches WHERE at >= ? GROUP BY map ORDER BY n DESC').bind(month),
        env.DB.prepare("SELECT team, SUM(result = 'win') AS wins, COUNT(*) AS n FROM matches WHERE at >= ? AND result != 'draw' GROUP BY team ORDER BY n DESC").bind(month),
        env.DB.prepare('SELECT r.rp, COUNT(*) AS n FROM rank_seasons r JOIN players p ON p.id = r.player_id WHERE r.season = ? AND p.banned_at = 0 GROUP BY r.rp').bind(season),
        env.DB.prepare("SELECT COUNT(*) AS n FROM support WHERE status = 'wait'"),
        env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE closed_at = 0'),
        env.DB.prepare("SELECT COUNT(*) AS n FROM recoveries WHERE status = 'wait' AND at > ?").bind(cutoff(now))
      ]);
      const daily = r => { const n = new Map(r.results.map(x => [x.d, x.n])); return Array.from({ length: 14 }, (_, i) => ({ at: (today - 13 + i) * DAY - TH, n: n.get(today - 13 + i) || 0 })); };
      const division = Array(8).fill(0); for (const x of ranks.results) division[R.divOf(R.of(x.rp).i)] += x.n;
      return json({ at: now, season, waiting: waiting.results[0].n, reports: reports.results[0].n, rescues: rescues.results[0].n, total: Object.fromEntries(Object.entries(sum.results[0]).map(([k, v]) => [k, v || 0])), joined: daily(joined), games: daily(games), maps: maps.results, teams: teams.results, division });
    },

    async 'GET admin/players'(req, env) {
      await boss(req, env); const url = new URL(req.url), q = (url.searchParams.get('q') || '').normalize('NFC').toLowerCase().slice(0, 16), s = url.searchParams.get('sort'), sort = Object.hasOwn(SORT, s) ? SORT[s] : SORT.new, page = pageOf(url);
      const where = "WHERE (?1 = '' OR instr(name_key, ?1) > 0)" + (url.searchParams.get('banned') ? ' AND banned_at > 0' : '');
      const [list, count] = await env.DB.batch([
        env.DB.prepare(`SELECT id, name, admin, banned_at, created_at, ${['gem', 'cash', 'xp', 'battles', 'rank.rp'].map(k => at(k)).join(', ')}, ${at('daily.day')} FROM players ${where} ORDER BY ${sort} LIMIT ${PAGE} OFFSET ?2`).bind(q, page * PAGE),
        env.DB.prepare(`SELECT COUNT(*) AS n FROM players ${where}`).bind(q)
      ]);
      return json({ page, total: count.results[0].n, pages: Math.ceil(count.results[0].n / PAGE), rows: list.results.map(({ xp, ...p }) => ({ ...p, lv: K.levelOf(xp || 0).lv })) });
    },
    async 'GET admin/player'(req, env) {
      await boss(req, env); const id = idOf(new URL(req.url).searchParams.get('id'));
      const [p, on, games, logs, topups, buyer] = await env.DB.batch([
        env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(id),
        env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE player_id = ? AND expires_at > ?').bind(id, Date.now()),
        env.DB.prepare('SELECT m.at, m.result, m.secs, m.delta, m.placing, m.team, m.map, f.name AS foe FROM matches m LEFT JOIN players f ON f.id = m.foe_id WHERE m.player_id = ? ORDER BY m.id DESC LIMIT 10').bind(id),
        env.DB.prepare(`${LOG} WHERE l.target_id = ? ORDER BY l.id DESC LIMIT 10`).bind(id),
        env.DB.prepare('SELECT id, at, name, gem, bonus, amount, currency, provider, live, status FROM purchases WHERE player_id = ? ORDER BY at DESC LIMIT 20').bind(id),
        env.DB.prepare('SELECT birth, guard IS NOT NULL AS guardian, cap FROM buyers WHERE player_id = ?').bind(id)
      ]), row = p.results[0]; if (!row) throw new Fail(404, 'player', 'ไม่พบผู้เล่นคนนี้');
      const day = JSON.parse(row.state).daily?.day || '', s = parse(row);
      return json({ id, name: row.name, admin: row.admin, banned_at: row.banned_at, ban_note: row.ban_note, created_at: row.created_at, day, devices: on.results[0].n, games: games.results, log: entries(logs), topups: topups.results, buyer: buyer.results[0] || null, gemPaid: s.gemPaid,
        gem: s.gem, ticket: s.ticket, token: s.token, cash: s.cash, lv: K.levelOf(s.xp).lv, xp: s.xp, pulls: s.pulls, battles: s.battles, owned: Object.keys(s.owned).length, rank: { rp: s.rank.rp, i: R.placed(s.rank) ? R.of(s.rank.rp).i : -1, n: s.rank.n, w: s.rank.w, l: s.rank.l, d: s.rank.d } });
    },
    /* grant = เพิ่มหรือหักยอด, ban / unban = ระงับหรือยกเลิก, kick = ให้ทุกเครื่องออกจากระบบ */
    async 'POST admin/player'(req, env) {
      const me = await boss(req, env), b = await body(req), id = idOf(b.id);
      const target = await env.DB.prepare('SELECT id, admin FROM players WHERE id = ?').bind(id).first(); if (!target) throw new Fail(404, 'player', 'ไม่พบผู้เล่นคนนี้');
      if (b.action === 'grant') {
        const n = b.amount, cur = b.cur, note = noteOf(b);
        if (!CUR.includes(cur) || !Number.isInteger(n) || !n || Math.abs(n) > MOST) throw new Fail(400, 'amount', `ใส่จำนวนเต็ม ไม่เกิน ${MOST.toLocaleString('en-US')} ต่อครั้ง ติดลบคือหักออก`);
        await change(env, id, s => { if (s[cur] + n < 0) throw new Fail(409, 'amount', 'หักเกินยอดที่ผู้เล่นมี'); s[cur] += n; s.gemPaid = Math.min(s.gemPaid, s.gem); return s[cur]; }, undefined, left => [log(env, me, 'grant', id, { cur, amount: n, left, note })]);
        return json({});
      }
      if (b.action === 'ban') {
        const note = noteOf(b); if (target.admin) throw new Fail(409, 'admin', 'ระงับบัญชีผู้ดูแลไม่ได้');
        const [r] = await env.DB.batch([
          env.DB.prepare('UPDATE players SET banned_at = ?, ban_note = ? WHERE id = ? AND banned_at = 0 AND admin = 0').bind(Date.now(), note, id), log(env, me, 'ban', id, { note }),
          env.DB.prepare('DELETE FROM sessions WHERE player_id = ?1 AND EXISTS (SELECT 1 FROM players WHERE id = ?1 AND banned_at > 0)').bind(id)
        ]);
        if (!r.meta.changes) throw new Fail(409, 'done', 'บัญชีนี้ถูกระงับอยู่แล้ว'); return json({});
      }
      /* ใส่เดือนเกิดผิดหรือผู้ปกครองลืมรหัส: ล้างแล้วให้ผู้เล่นตั้งใหม่ วงเงินที่ใช้ไปในเดือนนี้ยังนับต่อ */
      if (b.action === 'buyer') {
        const note = noteOf(b), [r] = await env.DB.batch([env.DB.prepare('DELETE FROM buyers WHERE player_id = ?').bind(id), log(env, me, 'buyer', id, { note })]);
        if (!r.meta.changes) throw new Fail(409, 'done', 'ผู้เล่นคนนี้ยังไม่ได้บอกอายุ'); return json({});
      }
      if (b.action !== 'unban' && b.action !== 'kick') throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const [r] = await env.DB.batch([
        env.DB.prepare(b.action === 'kick' ? 'DELETE FROM sessions WHERE player_id = ?' : "UPDATE players SET banned_at = 0, ban_note = '' WHERE id = ? AND banned_at > 0").bind(id), log(env, me, b.action, id, {})
      ]);
      if (!r.meta.changes) throw new Fail(409, 'done', b.action === 'kick' ? 'บัญชีนี้ไม่ได้ล็อกอินอยู่ที่เครื่องไหน' : 'บัญชีนี้ไม่ได้ถูกระงับ'); return json({});
    },

    /* ตรวจคำสั่งซื้อกับผู้ให้บริการอีกครั้งและส่งเพชรที่ค้าง ผู้ดูแลสั่งให้เพชรเข้าโดยไม่มีการจ่ายเงินที่ยืนยันแล้วไม่ได้ */
    async 'POST admin/topup'(req, env) {
      await boss(req, env); const b = await body(req), o = await env.DB.prepare('SELECT * FROM purchases WHERE id = ?').bind(String(b.id)).first(); if (!o) throw new Fail(404, 'order', 'ไม่พบรายการนี้');
      return json({ status: (await recheck(env, o, 'admin')).status });
    },

    /* แชตติดต่อเรา: รายชื่อเรื่อง รอนานสุดขึ้นก่อน */
    async 'GET admin/support'(req, env) {
      await boss(req, env); const url = new URL(req.url), page = pageOf(url), all = !!url.searchParams.get('all'), where = all ? '' : "WHERE t.status = 'wait'";
      const [list, count] = await env.DB.batch([
        env.DB.prepare(`SELECT p.id, p.name, t.status, t.at, m.staff, m.topic, substr(m.text, 1, 120) AS text FROM support t JOIN players p ON p.id = t.player_id JOIN support_messages m ON m.id = t.last ${where} ORDER BY t.at ${all ? 'DESC' : ''} LIMIT ${PAGE} OFFSET ?`).bind(page * PAGE),
        env.DB.prepare(`SELECT COUNT(*) AS n FROM support t ${where}`)
      ]);
      return json({ page, discord: canNotify(env), total: count.results[0].n, pages: Math.ceil(count.results[0].n / PAGE), rows: list.results });
    },
    async 'POST admin/notify'(req, env) {
      const me = await boss(req, env); await limit(env.AUTH_LIMIT, 'notify:' + me.id);
      if (!canNotify(env)) throw new Fail(409, 'off', 'ยังไม่ได้ตั้ง DISCORD_WEBHOOK หรือ URL ไม่ถูกต้อง');
      if (!await notify(env, { content: 'ทดสอบการแจ้งเตือนจากหน้าผู้ดูแล' })) throw new Fail(502, 'discord', 'Discord ไม่รับข้อความ ตรวจว่า webhook ยังอยู่');
      return json({});
    },
    async 'GET admin/chat'(req, env) {
      await boss(req, env); const id = idOf(new URL(req.url).searchParams.get('id'));
      const [p, t, m] = await env.DB.batch([env.DB.prepare('SELECT id, name FROM players WHERE id = ?').bind(id), env.DB.prepare('SELECT status, seen, last FROM support WHERE player_id = ?').bind(id), LAST(env).bind(id)]);
      if (!p.results[0]) throw new Fail(404, 'player', 'ไม่พบผู้เล่นคนนี้');
      return json({ ...p.results[0], status: null, seen: 0, last: 0, ...t.results[0], rows: m.results });
    },
    /* text = ตอบผู้เล่น  close = ปิดเรื่อง  last = ข้อความล่าสุดที่ผู้ดูแลเห็น ถ้าผู้เล่นส่งมาใหม่ระหว่างนั้นต้องอ่านก่อน */
    async 'POST admin/chat'(req, env) {
      const me = await boss(req, env), b = await body(req), id = idOf(b.id), now = Date.now(), text = SupportCore.tidy(b.text);
      if (!await env.DB.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first()) throw new Fail(404, 'player', 'ไม่พบผู้เล่นคนนี้');
      if (!Number.isSafeInteger(b.last)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      if (!b.close && (!text || text.length > SupportCore.MAX)) throw new Fail(400, 'text', `ข้อความต้องยาว 1–${SupportCore.MAX} ตัว`);
      const [r] = await env.DB.batch(b.close
        ? [env.DB.prepare("UPDATE support SET status = 'closed', at = ? WHERE player_id = ? AND last = ? AND status <> 'closed'").bind(now, id, b.last), log(env, me, 'chatclose', id, {})]
        : [env.DB.prepare("INSERT INTO support_messages (player_id, at, staff, topic, text, nonce) SELECT ?1, ?2, 1, '', ?3, ?4 WHERE COALESCE((SELECT last FROM support WHERE player_id = ?1), 0) = ?5").bind(id, now, text, crypto.randomUUID(), b.last), TOUCH(env, id, 'answered', now), log(env, me, 'chat', id, {})]);
      if (!r.meta.changes) throw new Fail(409, 'busy', 'แชตนี้มีการเปลี่ยนแปลง โหลดข้อความล่าสุดก่อน');
      return json({});
    },

    /* รายงานแชต เห็นเฉพาะข้อความที่ถูกรายงาน เปิดอ่านแชตของผู้เล่นไม่ได้ */
    async 'GET admin/reports'(req, env) {
      await boss(req, env); const url = new URL(req.url), page = pageOf(url), all = !!url.searchParams.get('all'), where = all ? '' : 'WHERE r.closed_at = 0';
      const [list, count] = await env.DB.batch([
        env.DB.prepare(`SELECT r.id, r.at, r.text, r.closed_at, t.id AS target_id, t.name AS target, t.banned_at, f.name AS "from", (SELECT COUNT(DISTINCT from_id) FROM reports WHERE target_id = t.id) AS people FROM reports r JOIN players t ON t.id = r.target_id LEFT JOIN players f ON f.id = r.from_id ${where} ORDER BY r.at ${all ? 'DESC' : ''} LIMIT ${PAGE} OFFSET ?`).bind(page * PAGE),
        env.DB.prepare(`SELECT COUNT(*) AS n FROM reports r ${where}`)
      ]);
      return json({ page, total: count.results[0].n, pages: Math.ceil(count.results[0].n / PAGE), rows: list.results.map(r => ({ ...r, text: JSON.parse(r.text) })) });
    },
    async 'POST admin/report'(req, env) {
      const me = await boss(req, env), b = await body(req), id = idOf(b.id), r = await env.DB.prepare('SELECT target_id FROM reports WHERE id = ?').bind(id).first(); if (!r) throw new Fail(404, 'report', 'ไม่พบรายงานนี้');
      const [done] = await env.DB.batch([env.DB.prepare('UPDATE reports SET closed_at = ? WHERE id = ? AND closed_at = 0').bind(Date.now(), id), log(env, me, 'report', r.target_id, {})]);
      if (!done.meta.changes) throw new Fail(409, 'done', 'รายงานนี้ปิดไปแล้ว'); return json({});
    },

    /* คำขอกู้บัญชี ข้อมูลจริงไว้เทียบกับหลักฐานอยู่ที่หน้าผู้เล่น */
    async 'GET admin/rescues'(req, env) {
      await boss(req, env); const url = new URL(req.url), page = pageOf(url), all = !!url.searchParams.get('all'), old = cutoff(Date.now()), where = all ? '?1 = ?1 AND ?2 = ?2' : `?1 = ?1 AND ${LIVE}`;
      const [list, count] = await env.DB.batch([
        env.DB.prepare(`SELECT r.id, r.at, CASE WHEN r.status IN ('wait', 'approved') AND NOT ${LIVE.replace(/\b(status|at|ready_at)\b/g, 'r.$1')} THEN 'expired' ELSE r.status END AS status, r.proof, r.known, r.ready_at, r.note, p.id AS player_id, p.name FROM (SELECT * FROM recoveries WHERE ${where}) r JOIN players p ON p.id = r.player_id ORDER BY r.at ${all ? 'DESC' : ''} LIMIT ${PAGE} OFFSET ?3`).bind(0, old, page * PAGE),
        env.DB.prepare(`SELECT COUNT(*) AS n FROM recoveries WHERE ${where}`).bind(0, old)
      ]);
      return json({ page, total: count.results[0].n, pages: Math.ceil(count.results[0].n / PAGE), rows: list.results });
    },
    /* approve = เริ่มนับเวลารอ  reject = ปฏิเสธ ทำได้จนกว่าผู้ขอจะมาเปลี่ยนรหัส */
    async 'POST admin/rescue'(req, env) {
      const me = await boss(req, env), b = await body(req), id = idOf(b.id), now = Date.now(), note = noteOf(b), yes = b.action === 'approve';
      if (!yes && b.action !== 'reject') throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      const r = await env.DB.prepare('SELECT player_id FROM recoveries WHERE id = ?').bind(id).first(); if (!r) throw new Fail(404, 'rescue', 'ไม่พบคำขอนี้');
      const [done] = await env.DB.batch([
        yes ? env.DB.prepare("UPDATE recoveries SET status = 'approved', ready_at = ?1 WHERE id = ?2 AND status = 'wait' AND at > ?3 AND NOT EXISTS (SELECT 1 FROM recoveries x WHERE x.player_id = recoveries.player_id AND x.status = 'approved' AND x.ready_at > ?3) AND EXISTS (SELECT 1 FROM players WHERE id = recoveries.player_id AND admin = 0 AND banned_at = 0)").bind(now + SocialCore.RECOVER.HOLD * 36e5, id, cutoff(now))
          : env.DB.prepare("UPDATE recoveries SET status = 'rejected', note = ? WHERE id = ? AND status IN ('wait', 'approved')").bind(note, id),
        log(env, me, yes ? 'rescueok' : 'rescueno', r.player_id, { note })
      ]);
      if (!done.meta.changes) throw new Fail(409, 'done', yes ? 'อนุมัติไม่ได้ คำขอนี้เปลี่ยนสถานะไปแล้ว หรือบัญชีนี้มีคำขออื่นที่อนุมัติอยู่' : 'คำขอนี้จบไปแล้ว'); return json({});
    },

    async 'GET admin/settings'(req, env) { await boss(req, env); await live(env, true); return json({ rev: Live.rev, values: Live.values }); },
    /* values = ค่าที่ต่างจากค่าเริ่มต้นทั้งชุด  rev กันผู้ดูแลสองคนเขียนทับกัน */
    async 'POST admin/settings'(req, env) {
      const me = await boss(req, env), b = await body(req), { values, errors } = Live.check(b.values), bad = Object.entries(errors)[0];
      if (!b.values || typeof b.values !== 'object' || !Number.isSafeInteger(b.rev)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
      if (bad) throw new Fail(400, 'value', `${Live.field(bad[0])?.n || bad[0]}: ${bad[1]}`);
      const busy = () => new Fail(409, 'busy', 'มีคนแก้ค่าไปก่อนแล้ว โหลดค่าล่าสุดแล้วแก้ใหม่');
      await live(env, true); if (Live.rev !== b.rev) throw busy();
      const old = Live.values, now = (o, p) => Object.hasOwn(o, p) ? o[p] : Live.DEF[p], diff = {};
      for (const p of new Set([...Object.keys(old), ...Object.keys(values)])) if (now(old, p) !== now(values, p)) diff[p] = [now(old, p), now(values, p)];
      if (!Object.keys(diff).length) return json({ rev: Live.rev, values: Live.values });
      const [r] = await env.DB.batch([env.DB.prepare('UPDATE settings SET rev = rev + 1, data = ?, at = ? WHERE id = 1 AND rev = ?').bind(JSON.stringify(values), Date.now(), b.rev), log(env, me, 'settings', null, diff)]);
      if (!r.meta.changes) throw busy();
      await live(env, true); return json({ rev: Live.rev, values: Live.values });
    },
    async 'GET admin/log'(req, env) {
      await boss(req, env); const page = pageOf(new URL(req.url));
      const [list, count] = await env.DB.batch([env.DB.prepare(`${LOG} ORDER BY l.id DESC LIMIT ${PAGE} OFFSET ?`).bind(page * PAGE), env.DB.prepare('SELECT COUNT(*) AS n FROM admin_log')]);
      return json({ page, pages: Math.ceil(count.results[0].n / PAGE), rows: entries(list) });
    }
  };
};
