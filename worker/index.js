/* เซิร์ฟเวอร์บัญชีผู้เล่น: ล็อกอิน ยอดเงิน แรงค์ ตารางอันดับ และเพื่อน ไฟล์เกมเสิร์ฟจาก static assets
   กติกาทั้งหมดอยู่ใน js/rank-core.js กับ js/gacha-core.js ใช้ชุดเดียวกับเกม ที่นี่ตรวจตัวตน สุ่ม และเก็บยอดเท่านั้น */
import '../js/sim.js';
import '../js/rank-core.js';
import '../js/gacha-core.js';
import { admin } from './admin.js';
import { change, live, parse } from './store.js';
import { TopupError } from './pay.js';
import { setSite } from './notify.js';
import { support } from './support.js';
import { recheck, topup } from './topup.js';
export { Lobby, Room } from './room.js';

const { GachaCore: K, RankCore: R, RankConfig, Live, VERSUS, MAPS, TYPES } = globalThis;
const DAY = 864e5, SESSION_DAYS = 30, SESSIONS = 10, COOKIE = '__Host-so', PAGE = 20, PAGES = 500, FRIENDS = 100, MAX_BODY = 16384;
/* อังกฤษ ไทย ตัวเลข และ _ เท่านั้น ชื่อที่หน้าตาเหมือนกันแต่คนละอักษรจึงปลอมกันไม่ได้ */
const NAME = /^[A-Za-z0-9_\u0E01-\u0E3A\u0E40-\u0E4E\u0E50-\u0E59]{3,16}$/, KEY = /^[0-9a-f]{64}$/;

class Fail extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
/* ตอบเฉพาะ JSON หน้าอื่นฝังหรืออ่านเป็นอย่างอื่นไม่ได้ */
const GUARD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Strict-Transport-Security': 'max-age=31536000', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin' };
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

const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { ...GUARD, ...headers } });
const cookie = (v, age) => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
const tokenOf = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') || '')?.[1];

async function body(req) {
  if (+req.headers.get('Content-Length') > MAX_BODY) throw new Fail(413, 'size', 'ข้อมูลใหญ่เกินไป');
  /* อ่านทีละส่วนและหยุดทันทีที่เกิน เพราะ Content-Length ไม่ส่งมาก็ได้ */
  let t = '', size = 0; const d = new TextDecoder();
  if (req.body) for await (const c of req.body) { if ((size += c.byteLength) > MAX_BODY) throw new Fail(413, 'size', 'ข้อมูลใหญ่เกินไป'); t += d.decode(c, { stream: true }); }
  try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { /* ตอบเหมือนกันด้านล่าง */ }
  throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
}
const ipOf = req => req.headers.get('CF-Connecting-IP') || '';
/* แฮชของเครือข่ายผู้เล่น IPv6 ใช้ 64 บิตแรกเพราะหนึ่งบ้านได้ทั้งช่วง ใช้กันจับคู่กับบัญชีของตัวเอง ไม่ลงฐานข้อมูล */
async function netOf(req) {
  const ip = ipOf(req); if (!ip || ip === '127.0.0.1' || ip === '::1') return '';
  let net = ip; if (ip.includes(':')) { const [a, b] = ip.split('::'), A = a ? a.split(':') : [], B = b ? b.split(':') : []; net = (b === undefined ? A : [...A, ...Array(Math.max(0, 8 - A.length - B.length)).fill('0'), ...B]).slice(0, 4).map(x => parseInt(x, 16) || 0).join(':'); }
  return (await sha('net:' + net)).slice(0, 24);
}
async function limit(rule, key) { if (!(await rule.limit({ key })).success) throw new Fail(429, 'slow', 'ทำรายการถี่เกินไป รอหนึ่งนาทีแล้วลองใหม่'); }
/* จำกัดทั้งตาม IP และตามชื่อ การเดารหัสของคนเดียวจากหลายเครื่องจึงถูกจำกัดด้วย */
async function credentials(req, env, secret = 'key') {
  const b = await body(req), name = String(b.name ?? '').normalize('NFC');
  if (!NAME.test(name)) throw new Fail(400, 'name', 'ชื่อผู้ใช้ต้องยาว 3–16 ตัว ใช้ได้เฉพาะไทย อังกฤษ ตัวเลข และ _');
  if (!KEY.test(b[secret])) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
  await limit(env.AUTH_LIMIT, 'ip:' + (ipOf(req) || '-'));
  await limit(env.AUTH_LIMIT, 'name:' + name.toLowerCase());
  return { ...b, name, id: name.toLowerCase() };
}

/* admin = เวลาที่ใช้หน้าผู้ดูแลได้ถึง 0 คือใช้ไม่ได้ */
async function openSession(env, id, admin = 0) {
  const token = random(32), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token, player_id, expires_at, admin_until) VALUES (?, ?, ?, ?)').bind(await sha(token), id, now + SESSION_DAYS * DAY, admin),
    env.DB.prepare(`DELETE FROM sessions WHERE player_id = ?1 AND token NOT IN (SELECT token FROM sessions WHERE player_id = ?1 ORDER BY expires_at DESC LIMIT ${SESSIONS})`).bind(id)
  ]);
  return cookie(token, SESSION_DAYS * 86400);
}
async function player(req, env) {
  const t = tokenOf(req), row = t && await env.DB.prepare('SELECT p.* FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token = ? AND s.expires_at > ? AND p.banned_at = 0').bind(await sha(t), Date.now()).first();
  if (!row) throw new Fail(401, 'session', 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
  return row;
}
/* เลขหน้าจากที่อยู่ เริ่มที่ 0 */
const pageOf = url => Math.min(PAGES, Math.max(0, Math.trunc(+url.searchParams.get('page')) || 0));
const maybe = (req, env) => tokenOf(req) ? player(req, env).catch(e => { if (e instanceof Fail) return null; throw e; }) : null;
const byName = (env, id) => env.DB.prepare('SELECT * FROM players WHERE name_key = ?').bind(id).first();
/* แจ้งว่าถูกระงับเฉพาะคนที่พิสูจน์ตัวตนแล้ว */
const allow = row => { if (row.banned_at) throw new Fail(403, 'banned', 'บัญชีนี้ถูกระงับ: ' + row.ban_note); return row; };
async function checkPass(env, c) { const row = await byName(env, c.id); if (!row || !same(row.pass, await seal(row.salt, c.key))) throw badLogin(); return allow(row); }
/* คำสั่งที่ราคาหรือรางวัลเปลี่ยนได้ ต้องคิดจากค่าชุดเดียวกับที่ผู้เล่นเห็น */
const PRICED = new Set(['summon', 'buy', 'exchange', 'hire', 'sell', 'claim', 'pay']);

const ROUTES = {
  async 'POST signup'(req, env) {
    if (!Live.site.signup) throw new Fail(503, 'closed', 'ปิดรับสมัครบัญชีใหม่ชั่วคราว');
    const c = await credentials(req, env), salt = random(16), code = newCode(), state = K.today(K.fresh(), Date.now());
    const row = await env.DB.prepare('INSERT INTO players (name, name_key, salt, pass, recovery, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (name_key) DO NOTHING RETURNING id')
      .bind(c.name, c.id, salt, await seal(salt, c.key), await seal(salt, plainCode(code)), JSON.stringify(state), Date.now()).first();
    if (!row) throw new Fail(409, 'taken', 'มีคนใช้ชื่อนี้แล้ว');
    return json({ name: c.name, state, code }, 201, await openSession(env, row.id));
  },
  async 'POST login'(req, env) {
    const c = await credentials(req, env), row = await checkPass(env, c);
    return json({ name: row.name, state: K.pub(parse(row)) }, 200, await openSession(env, row.id));
  },
  /* ตั้งรหัสใหม่ด้วยรหัสกู้คืน รหัสกู้คืนใช้ได้ครั้งเดียว และทุกเครื่องที่ล็อกอินอยู่หลุดหมด */
  async 'POST recover'(req, env) {
    const c = await credentials(req, env), row = await byName(env, c.id), code = newCode();
    if (!row || !same(row.recovery, await seal(row.salt, plainCode(c.code)))) throw new Fail(401, 'code', 'ชื่อผู้ใช้หรือรหัสกู้คืนไม่ถูกต้อง');
    allow(row);
    const salt = random(16), done = await env.DB.prepare('UPDATE players SET salt = ?, pass = ?, recovery = ? WHERE id = ? AND recovery = ?')
      .bind(salt, await seal(salt, c.key), await seal(salt, plainCode(code)), row.id, row.recovery).run();
    if (!done.meta.changes) throw new Fail(401, 'code', 'ชื่อผู้ใช้หรือรหัสกู้คืนไม่ถูกต้อง');
    await env.DB.prepare('DELETE FROM sessions WHERE player_id = ?').bind(row.id).run();
    return json({ name: row.name, state: K.pub(parse(row)), code }, 200, await openSession(env, row.id));
  },
  /* ออกรหัสกู้คืนใหม่แทนรหัสเดิม ต้องยืนยันรหัสผ่าน คนที่ได้แค่เครื่องที่ล็อกอินค้างไว้จึงยึดบัญชีไม่ได้ */
  async 'POST recode'(req, env) {
    const row = await player(req, env), b = await body(req), code = newCode();
    await limit(env.AUTH_LIMIT, 'name:' + row.name_key);
    if (!KEY.test(b.key) || !same(row.pass, await seal(row.salt, b.key))) throw new Fail(403, 'login', 'รหัสผ่านไม่ถูกต้อง');
    /* รหัสผ่านหรือรหัสกู้คืนเปลี่ยนไประหว่างนี้ ไม่เขียนทับ รหัสที่แสดงจึงใช้ได้จริงเสมอ */
    const done = await env.DB.prepare('UPDATE players SET recovery = ? WHERE id = ? AND pass = ? AND recovery = ?').bind(await seal(row.salt, plainCode(code)), row.id, row.pass, row.recovery).run();
    if (!done.meta.changes) throw new Fail(409, 'busy', 'มีรายการอื่นทำอยู่ ลองอีกครั้ง');
    return json({ code });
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
    /* รายการเติมเพชรที่ยังไม่จบต้องจบก่อน ไม่งั้นเงินที่จ่ายจะไม่มีบัญชีให้ส่งเพชร */
    if (await env.DB.prepare("SELECT 1 FROM purchases WHERE player_id = ? AND status IN ('open', 'paid', 'review')").bind(row.id).first()) throw new Fail(409, 'open', 'มีรายการเติมเพชรที่ยังไม่จบ ยกเลิกหรือรอให้จบในหน้าเติมเพชรก่อน');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE player_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM support_messages WHERE player_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM support WHERE player_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM buyers WHERE player_id = ?').bind(row.id),
      env.DB.prepare('UPDATE purchases SET player_id = NULL WHERE player_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM friends WHERE player_id = ?1 OR friend_id = ?1').bind(row.id),
      env.DB.prepare('DELETE FROM rank_seasons WHERE player_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM matches WHERE player_id = ?').bind(row.id),
      env.DB.prepare('UPDATE matches SET foe_id = NULL WHERE foe_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM players WHERE id = ?').bind(row.id)
    ]);
    return json({}, 200, cookie('', 0));
  },
  async 'GET me'(req, env) { const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id); return json({ name: row.name, state: K.pub(parse(row)) }); },
  /* ทุกคำสั่งที่เปลี่ยนยอด บันทึกได้เมื่อ rev ยังไม่เปลี่ยนเท่านั้น ถ้าชนกันให้อ่านใหม่แล้วทำอีกครั้ง */
  async 'POST act'(req, env) {
    const row = await player(req, env), b = await body(req);
    await limit(env.ACT_LIMIT, 'id:' + row.id);
    const seen = +b.live || 0, moved = () => PRICED.has(b.action) && seen !== Live.rev;
    if (moved()) await live(env, true);
    try {
      const { result, state } = await change(env, row.id, s => { if (moved()) throw new Fail(409, 'live', 'ราคาหรือรางวัลเพิ่งเปลี่ยน ตรวจอีกครั้งแล้วลองใหม่'); return K.act(s, b.action, b.data, Date.now(), K.secureRandom); }, row);
      /* ส่งทหารเป็นชื่อ เกมค้นข้อมูลเองจากรายชื่อของตัวเอง */
      return json({ result: JSON.parse(JSON.stringify(result, (k, v) => k === 'unit' ? v.name : v)), state: K.pub(state) });
    } catch (e) { if (typeof e.code === 'string') throw new Fail(409, e.code, e.message); throw e; }
  },
  /* หาห้องเล่นกับคน: quick = จับคู่ทั่วไป, ranked = จับคู่จัดอันดับ, create = ห้องส่วนตัว, join = เข้าด้วยรหัส  ตอบรหัสห้องให้ไปต่อที่ GET room */
  async 'POST match'(req, env, ctx) {
    const row = await player(req, env), b = await body(req);
    await limit(env.ACT_LIMIT, 'id:' + row.id);
    if (b.rules !== VERSUS.rules) throw new Fail(409, 'rules', 'เกมในเครื่องเป็นคนละรุ่นกับเซิร์ฟเวอร์ โหลดหน้าใหม่แล้วลองอีกครั้ง');
    /* ห้องจากคิวเข้าได้เฉพาะคนที่คิวส่งมา รู้รหัสห้องอย่างเดียวเข้าไม่ได้ จึงนัดคู่กันเองไม่ได้ */
    if (b.mode === 'ranked' || b.mode === 'quick') {
      if (!Live.site[b.mode]) throw new Fail(503, 'closed', 'ปิดจับคู่โหมดนี้ชั่วคราว ดูประกาศในกล่องข้อความ');
      const ranked = b.mode === 'ranked', s = parse(row), rp = ranked ? R.rating(s.rank) : null, net = await netOf(req), avoid = ranked ? K.worn(s) : [];
      for (let i = 0; i < 4; i++) { const code = await ctx.exports.Lobby.getByName('main').pair((ranked ? 'R' : 'Q') + random(8).toUpperCase(), row.id, rp, Date.now(), net, avoid); if (await ctx.exports.Room.getByName(code).admit(code, row.id)) return json({ code }); }
      throw new Fail(503, 'busy', 'จับคู่ไม่สำเร็จ ลองอีกครั้ง');
    }
    if (b.mode === 'create') {
      const pick = (v, list) => list.includes(v) ? v : 'rand', opts = { map: pick(b.map, MAPS.map(m => m.id)), type: pick(b.type, Object.keys(TYPES)), side: pick(b.side, ['att', 'def']) };
      for (let i = 0; i < 5; i++) { const code = newCode().slice(0, 5); if (await ctx.exports.Room.getByName(code).open(code, row.id, opts)) return json({ code }, 201); }
      throw new Fail(503, 'busy', 'เปิดห้องไม่สำเร็จ ลองอีกครั้ง');
    }
    if (b.mode !== 'join') throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
    const code = plainCode(b.code), found = /^[A-Z2-9]{5}$/.test(code) ? await ctx.exports.Room.getByName(code).peek(row.id) : 'none';
    if (found !== 'ok') throw new Fail(404, found, found === 'full' ? 'ห้องนี้เต็มแล้ว' : 'ไม่พบห้องนี้ ตรวจรหัสอีกครั้ง');
    return json({ code });
  },
  /* WebSocket ของห้อง ตัวตนมาจากคุกกี้ แล้วส่งต่อให้ห้องทาง header ที่ผู้เล่นปลอมไม่ได้ */
  async 'GET room'(req, env, ctx) {
    const url = new URL(req.url), code = url.searchParams.get('code') || '';
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket' || !/^([A-Z2-9]{5}|[QR][0-9A-F]{16})$/.test(code)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
    if (req.headers.get('Origin') !== url.origin) throw new Fail(403, 'origin', 'คำขอไม่ได้มาจากเกม');
    const row = await player(req, env); await limit(env.ACT_LIMIT, 'id:' + row.id);
    const s = parse(row), k = s.rank, queue = JSON.stringify({ net: await netOf(req), avoid: K.worn(s) }), rank = JSON.stringify({ rp: R.rating(k), i: R.placed(k) ? R.of(k.rp).i : -1 });
    return ctx.exports.Room.getByName(code).fetch('https://room/' + (url.searchParams.has('back') ? '?back' : ''), { headers: { Upgrade: 'websocket', 'X-Code': code, 'X-Player': String(row.id), 'X-Name': encodeURIComponent(row.name), 'X-Rank': rank, 'X-Queue': queue, 'X-Rules': String(+url.searchParams.get('rules')) } });
  },
  /* ตารางอันดับ: scope = global | friends | region  season ไม่ใส่คือฤดูกาลปัจจุบัน */
  async 'GET board'(req, env) {
    const url = new URL(req.url), q = url.searchParams, page = pageOf(url), scope = q.get('scope') || 'global', now = R.seasonAt(Date.now()), season = Math.min(now, Math.max(1, Math.trunc(+q.get('season')) || now)), row = await maybe(req, env);
    await limit(env.ACT_LIMIT, 'get:' + (row ? row.id : 'ip:' + ipOf(req)));
    const region = q.get('region') || row?.region || '';
    if (!['global', 'friends', 'region'].includes(scope) || scope === 'region' && region && !Object.hasOwn(RankConfig.regions, region)) throw new Fail(400, 'body', 'คำขอไม่ถูกต้อง');
    if (scope === 'friends' && !row) throw new Fail(401, 'login', 'เข้าสู่ระบบเพื่อดูอันดับเพื่อน');
    if (scope === 'region' && !region) return json({ season, page: 0, pages: 0, rows: [], me: null, region });
    /* ?1 = ฤดูกาล ?2 = ผู้เล่นหรือภูมิภาค */
    const key = scope === 'friends' ? row.id : scope === 'region' ? region : 0, where = 'r.season = ?1 AND p.banned_at = 0 AND ' + { global: '?2 = 0', friends: '(r.player_id = ?2 OR r.player_id IN (SELECT friend_id FROM friends WHERE player_id = ?2))', region: 'p.region = ?2' }[scope];
    const from = `FROM rank_seasons r JOIN players p ON p.id = r.player_id WHERE ${where}`;
    const [list, count, mine] = await env.DB.batch([
      env.DB.prepare(`SELECT p.id, p.name, p.look, r.rp, r.wins, r.losses ${from} ORDER BY r.rp DESC, r.player_id LIMIT ${PAGE} OFFSET ?3`).bind(season, key, page * PAGE),
      env.DB.prepare(`SELECT COUNT(*) AS n ${from}`).bind(season, key),
      env.DB.prepare(`SELECT r.rp, (SELECT COUNT(*) ${from} AND (r.rp > m.rp OR (r.rp = m.rp AND r.player_id < m.player_id))) AS above, EXISTS (SELECT 1 ${from} AND r.player_id = ?3) AS here FROM rank_seasons m JOIN rank_seasons r ON r.season = m.season AND r.player_id = m.player_id WHERE m.season = ?1 AND m.player_id = ?3`).bind(season, key, row?.id ?? -1)
    ]);
    const me = mine.results[0];
    return json({ season, page, pages: Math.min(PAGES + 1, Math.ceil(count.results[0].n / PAGE)), region,
      rows: list.results.map((p, i) => ({ place: page * PAGE + i + 1, name: p.name, look: JSON.parse(p.look), rp: p.rp, wins: p.wins, losses: p.losses, me: p.id === row?.id })),
      me: me?.here ? { place: me.above + 1, rp: me.rp, page: Math.floor(me.above / PAGE) } : null });
  },
  /* ประวัตินัดจัดอันดับของตัวเอง ใหม่ไปเก่า */
  async 'GET matches'(req, env) {
    const row = await player(req, env), page = pageOf(new URL(req.url)); await limit(env.ACT_LIMIT, 'get:' + row.id);
    const [list, count] = await env.DB.batch([
      env.DB.prepare(`SELECT m.season, m.at, m.result, m.secs, m.delta, m.placing, m.team, m.map, f.name AS foe FROM matches m LEFT JOIN players f ON f.id = m.foe_id WHERE m.player_id = ? ORDER BY m.id DESC LIMIT ${PAGE} OFFSET ?`).bind(row.id, page * PAGE),
      env.DB.prepare('SELECT COUNT(*) AS n FROM matches WHERE player_id = ?').bind(row.id)
    ]);
    return json({ page, pages: Math.min(PAGES + 1, Math.ceil(count.results[0].n / PAGE)), rows: list.results });
  },
  /* เพิ่มหรือลบเพื่อนด้วยชื่อ มีผลแค่กับตารางของตัวเอง */
  async 'POST friend'(req, env) {
    const row = await player(req, env), b = await body(req); await limit(env.ACT_LIMIT, 'id:' + row.id);
    const f = await byName(env, String(b.name ?? '').normalize('NFC').toLowerCase());
    if (!f) throw new Fail(404, 'name', 'ไม่พบผู้เล่นชื่อนี้');
    if (f.id === row.id) throw new Fail(400, 'name', 'เพิ่มตัวเองเป็นเพื่อนไม่ได้');
    if (b.remove) await env.DB.prepare('DELETE FROM friends WHERE player_id = ? AND friend_id = ?').bind(row.id, f.id).run();
    else {
      const r = await env.DB.prepare(`INSERT INTO friends (player_id, friend_id) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM friends WHERE player_id = ?1) < ${FRIENDS} ON CONFLICT DO NOTHING`).bind(row.id, f.id).run();
      if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM friends WHERE player_id = ? AND friend_id = ?').bind(row.id, f.id).first()) throw new Fail(409, 'full', `เพิ่มเพื่อนได้ไม่เกิน ${FRIENDS} คน`);
    }
    return json({ name: f.name });
  },
  /* ค่าของเกมที่ผู้ดูแลปรับ ทุกคนอ่านได้ รวมผู้เล่นแขก */
  async 'GET live'() { return json({ rev: Live.rev, values: Live.values }); },
  async 'GET friends'(req, env) {
    const row = await player(req, env); await limit(env.ACT_LIMIT, 'get:' + row.id);
    return json({ friends: (await env.DB.prepare('SELECT p.name FROM friends f JOIN players p ON p.id = f.friend_id WHERE f.player_id = ? ORDER BY p.name_key').bind(row.id).all()).results.map(p => p.name) });
  }
};

Object.assign(ROUTES, admin({ Fail, json, body, credentials, checkPass, openSession, limit, tokenOf, sha, pageOf, recheck }), topup({ Fail, json, body, player, limit, random, seal, same, newCode, pageOf }), support({ Fail, json, body, player, limit }));
/* คำสั่งที่เซิร์ฟเวอร์อื่นเรียก ตรวจตัวตนด้วยลายเซ็นแทน Origin */
const OUTSIDE = new Set(['/api/topup/hook']);

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    setSite(url.origin);
    try {
      const run = url.pathname.startsWith('/api/') && ROUTES[`${req.method} ${url.pathname.slice(5)}`];
      if (!run) throw new Fail(404, 'path', 'ไม่พบหน้านี้');
      /* workers.dev ของบัญชีเดียวกันนับเป็นเว็บเดียวกัน SameSite จึงไม่พอ ต้องตรวจ Origin ด้วย */
      if (req.method === 'POST' && !OUTSIDE.has(url.pathname) && req.headers.get('Origin') !== url.origin) throw new Fail(403, 'origin', 'คำขอไม่ได้มาจากเกม');
      await live(env);
      return await run(req, env, ctx);
    } catch (e) {
      if (e instanceof Fail || e instanceof TopupError) return json({ code: e.code, error: e.message }, e.status, e.code === 'session' ? cookie('', 0) : {});
      console.error(JSON.stringify({ message: 'request failed', path: url.pathname, error: e?.stack || String(e) }));
      return json({ code: 'server', error: 'เซิร์ฟเวอร์มีปัญหา ลองใหม่อีกครั้ง' }, 500);
    }
  }
};
