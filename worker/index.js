/* เซิร์ฟเวอร์บัญชีผู้เล่น: ล็อกอิน ยอดเงิน แต้ม และตารางอันดับ ไฟล์เกมเสิร์ฟจาก static assets
   กติกาทั้งหมดอยู่ใน js/gacha-core.js ใช้ชุดเดียวกับเกม ที่นี่ตรวจตัวตน สุ่ม และเก็บยอดเท่านั้น */
import '../js/sim.js';
import '../js/gacha-core.js';

const K = globalThis.GachaCore;
const DAY = 864e5, SESSION_DAYS = 30, COOKIE = '__Host-so', TOP = 50, MAX_BODY = 16384;
/* อังกฤษ ไทย ตัวเลข และ _ เท่านั้น ชื่อที่หน้าตาเหมือนกันแต่คนละอักษรจึงปลอมกันไม่ได้ */
const NAME = /^[A-Za-z0-9_\u0E01-\u0E3A\u0E40-\u0E4E\u0E50-\u0E59]{3,16}$/, KEY = /^[0-9a-f]{64}$/;

class Fail extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const badLogin = () => new Fail(401, 'login', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');

const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/* key ผ่าน PBKDF2 600,000 รอบในเบราว์เซอร์มาแล้ว (js/account.js) ที่นี่จึงแฮชกับ salt อีกชั้นเดียวก็พอ
   ฐานข้อมูลที่หลุดใช้ล็อกอินไม่ได้ และการเดารหัสยังต้องทำครบ 600,000 รอบต่อครั้ง */
const seal = (salt, secret) => sha(`${salt}:${secret}`);
const same = (a, b) => { const e = new TextEncoder(), x = e.encode(a), y = e.encode(b); return x.length === y.length && crypto.subtle.timingSafeEqual(x, y); };
/* รหัสกู้คืน 100 บิต ไม่ใช้ตัวที่อ่านสับสน */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => ALPHA[b & 31]).join('').replace(/.{5}(?=.)/g, '$&-');
const plainCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const cookie = (v, age) => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
const tokenOf = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') || '')?.[1];

async function body(req) {
  if (+req.headers.get('Content-Length') > MAX_BODY) throw new Fail(413, 'size', 'ข้อมูลใหญ่เกินไป');
  const t = await req.text();
  if (t.length > MAX_BODY) throw new Fail(413, 'size', 'ข้อมูลใหญ่เกินไป');
  try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { /* ตอบเหมือนกันด้านล่าง */ }
  throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
}
async function limit(rule, key) { if (!(await rule.limit({ key })).success) throw new Fail(429, 'slow', 'ทำรายการถี่เกินไป รอหนึ่งนาทีแล้วลองใหม่'); }
/* จำกัดทั้งตาม IP และตามชื่อ การเดารหัสของคนเดียวจากหลายเครื่องจึงถูกจำกัดด้วย */
async function credentials(req, env, secret = 'key') {
  const b = await body(req), name = String(b.name ?? '').normalize('NFC');
  if (!NAME.test(name)) throw new Fail(400, 'name', 'ชื่อผู้ใช้ต้องยาว 3–16 ตัว ใช้ได้เฉพาะไทย อังกฤษ ตัวเลข และ _');
  if (!KEY.test(b[secret])) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
  await limit(env.AUTH_LIMIT, 'ip:' + (req.headers.get('CF-Connecting-IP') || '-'));
  await limit(env.AUTH_LIMIT, 'name:' + name.toLowerCase());
  return { ...b, name, id: name.toLowerCase() };
}

const parse = row => K.today(K.clean(JSON.parse(row.state)), Date.now());
async function openSession(env, id) {
  const token = random(32), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token, player_id, expires_at) VALUES (?, ?, ?)').bind(await sha(token), id, now + SESSION_DAYS * DAY)
  ]);
  return cookie(token, SESSION_DAYS * 86400);
}
async function player(req, env) {
  const t = tokenOf(req), row = t && await env.DB.prepare('SELECT p.* FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token = ? AND s.expires_at > ?').bind(await sha(t), Date.now()).first();
  if (!row) throw new Fail(401, 'session', 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
  return row;
}
const byName = (env, id) => env.DB.prepare('SELECT * FROM players WHERE name_key = ?').bind(id).first();

const ROUTES = {
  async 'POST signup'(req, env) {
    const c = await credentials(req, env), salt = random(16), code = newCode(), state = K.today(K.fresh(), Date.now());
    const row = await env.DB.prepare('INSERT INTO players (name, name_key, salt, pass, recovery, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (name_key) DO NOTHING RETURNING id')
      .bind(c.name, c.id, salt, await seal(salt, c.key), await seal(salt, plainCode(code)), JSON.stringify(state), Date.now()).first();
    if (!row) throw new Fail(409, 'taken', 'มีคนใช้ชื่อนี้แล้ว');
    return json({ name: c.name, state, code }, 201, await openSession(env, row.id));
  },
  async 'POST login'(req, env) {
    const c = await credentials(req, env), row = await byName(env, c.id);
    if (!row || !same(row.pass, await seal(row.salt, c.key))) throw badLogin();
    return json({ name: row.name, state: parse(row) }, 200, await openSession(env, row.id));
  },
  /* ตั้งรหัสใหม่ด้วยรหัสกู้คืน รหัสกู้คืนใช้ได้ครั้งเดียว และทุกเครื่องที่ล็อกอินอยู่หลุดหมด */
  async 'POST recover'(req, env) {
    const c = await credentials(req, env), row = await byName(env, c.id), code = newCode();
    if (!row || !same(row.recovery, await seal(row.salt, plainCode(c.code)))) throw new Fail(401, 'code', 'ชื่อผู้ใช้หรือรหัสกู้คืนไม่ถูกต้อง');
    const salt = random(16), done = await env.DB.prepare('UPDATE players SET salt = ?, pass = ?, recovery = ? WHERE id = ? AND recovery = ?')
      .bind(salt, await seal(salt, c.key), await seal(salt, plainCode(code)), row.id, row.recovery).run();
    if (!done.meta.changes) throw new Fail(401, 'code', 'ชื่อผู้ใช้หรือรหัสกู้คืนไม่ถูกต้อง');
    await env.DB.prepare('DELETE FROM sessions WHERE player_id = ?').bind(row.id).run();
    return json({ name: row.name, state: parse(row), code }, 200, await openSession(env, row.id));
  },
  async 'POST logout'(req, env) {
    const t = tokenOf(req);
    if (t) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha(t)).run();
    return json({}, 200, cookie('', 0));
  },
  async 'POST delete'(req, env) {
    const row = await player(req, env), b = await body(req);
    await limit(env.AUTH_LIMIT, 'name:' + row.name_key);
    if (!KEY.test(b.key) || !same(row.pass, await seal(row.salt, b.key))) throw new Fail(403, 'login', 'รหัสผ่านไม่ถูกต้อง');
    await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE player_id = ?').bind(row.id), env.DB.prepare('DELETE FROM players WHERE id = ?').bind(row.id)]);
    return json({}, 200, cookie('', 0));
  },
  async 'GET me'(req, env) { const row = await player(req, env); return json({ name: row.name, state: parse(row) }); },
  /* ทุกคำสั่งที่เปลี่ยนยอด บันทึกได้เมื่อ rev ยังไม่เปลี่ยนเท่านั้น ถ้าชนกันให้อ่านใหม่แล้วทำอีกครั้ง */
  async 'POST act'(req, env) {
    let row = await player(req, env); const b = await body(req);
    await limit(env.ACT_LIMIT, 'id:' + row.id);
    for (let i = 0; i < 4; i++) {
      if (i) row = await player(req, env);
      const state = parse(row); let result;
      try { result = K.act(state, b.action, b.data, Date.now(), K.secureRandom); }
      catch (e) { if (e.code) throw new Fail(409, e.code, e.message); throw e; }
      const r = await env.DB.prepare('UPDATE players SET state = ?, pts = ?, rev = rev + 1 WHERE id = ? AND rev = ?').bind(JSON.stringify(state), state.pts, row.id, row.rev).run();
      /* ส่งทหารเป็นชื่อ เกมค้นข้อมูลเองจากรายชื่อของตัวเอง */
      if (r.meta.changes) return json({ result: JSON.parse(JSON.stringify(result, (k, v) => k === 'unit' ? v.name : v)), state });
    }
    throw new Fail(409, 'busy', 'มีรายการอื่นทำอยู่ ลองอีกครั้ง');
  },
  async 'GET ranks'(req, env) {
    const row = tokenOf(req) ? await player(req, env).catch(e => { if (e instanceof Fail) return null; throw e; }) : null;
    const top = env.DB.prepare('SELECT name, pts FROM players WHERE pts > 0 ORDER BY pts DESC, id LIMIT ?').bind(TOP);
    if (!row) return json({ top: (await top.all()).results, me: null });
    const [a, b] = await env.DB.batch([top, env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE pts > ?1 OR (pts = ?1 AND id < ?2)').bind(row.pts, row.id)]);
    return json({ top: a.results, me: { name: row.name, pts: row.pts, place: row.pts ? b.results[0].n + 1 : null } });
  }
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      const run = url.pathname.startsWith('/api/') && ROUTES[`${req.method} ${url.pathname.slice(5)}`];
      if (!run) throw new Fail(404, 'path', 'ไม่พบหน้านี้');
      /* workers.dev ของบัญชีเดียวกันนับเป็นเว็บเดียวกัน SameSite จึงไม่พอ ต้องตรวจ Origin ด้วย */
      if (req.method === 'POST' && req.headers.get('Origin') !== url.origin) throw new Fail(403, 'origin', 'คำขอไม่ได้มาจากเกม');
      return await run(req, env);
    } catch (e) {
      if (e instanceof Fail) return json({ code: e.code, error: e.message }, e.status, e.code === 'session' ? cookie('', 0) : {});
      console.error(JSON.stringify({ message: 'request failed', path: url.pathname, error: e?.stack || String(e) }));
      return json({ code: 'server', error: 'เซิร์ฟเวอร์มีปัญหา ลองใหม่อีกครั้ง' }, 500);
    }
  }
};
