/* อ่านและแก้ยอดของผู้เล่นใน D1 ใช้ร่วมกันระหว่าง API กับห้องเล่นกับคน */
import '../js/sim.js';
import '../js/rank-core.js';
import '../js/gacha-core.js';
import '../js/topup-core.js';
import '../js/live.js';

const { GachaCore: K, Live } = globalThis, TTL = 3e4;
/* ค่าที่ผู้ดูแลปรับ อ่านใหม่ทุก TTL ต่อเครื่องเซิร์ฟเวอร์ ค่าใหม่จึงมีผลครบทุกที่ในราว 30 วินาที  fresh = อ่านทันที
   ฐานข้อมูลอ่านไม่ได้ให้ใช้ชุดล่าสุดที่เคยอ่าน ถ้ายังไม่เคยอ่านให้หยุด เพราะราคาอาจผิด */
let read = 0;
export async function live(env, fresh) {
  if (!fresh && Date.now() - read < TTL) return;
  try { const r = await env.DB.prepare('SELECT rev, data FROM settings WHERE id = 1').first(); if (r.rev !== Live.rev) Live.apply(r.rev, JSON.parse(r.data)); read = Date.now(); }
  catch (e) { if (fresh || !read) throw e; console.error(JSON.stringify({ message: 'settings read failed', error: String(e) })); }
}
export const parse = row => K.today(K.clean(JSON.parse(row.state)), Date.now());
/* ยอดที่ส่งให้เบราว์เซอร์ */
export const shown = row => K.pub(parse(row));
export const load = async (env, id) => { await live(env); return env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(id).first(); };

/* แก้ยอดด้วย fn(state) บันทึกได้เมื่อ rev ยังไม่เปลี่ยนเท่านั้น ถ้าชนกันให้อ่านใหม่แล้วทำอีกครั้ง  row = แถวที่เพิ่งอ่านมา ถ้ามี
   more(result, state) คืนคำสั่งที่ต้องบันทึกพร้อมยอดในธุรกรรมเดียวกัน แต่ละคำสั่งต้องลงท้ายด้วย WHERE changes() = 1 จึงข้ามเองเมื่อยอดบันทึกไม่ได้ */
export async function change(env, id, fn, row, more) {
  for (let i = 0; i < 6; i++) {
    if (i || !row) row = await load(env, id);
    if (!row) throw Object.assign(new Error('ไม่พบบัญชีนี้'), { code: 'session' });
    const state = parse(row), result = fn(state), { region, ...look } = state.look;
    const [r] = await env.DB.batch([
      env.DB.prepare('UPDATE players SET state = ?, look = ?, region = ?, rev = rev + 1 WHERE id = ? AND rev = ?').bind(JSON.stringify(state), JSON.stringify(look), region, id, row.rev),
      ...(more ? more(result, state) : [])
    ]);
    if (r.meta.changes) return { result, state };
  }
  throw Object.assign(new Error('มีรายการอื่นทำอยู่ ลองอีกครั้ง'), { code: 'busy' });
}

/* บันทึกประวัตินัดจัดอันดับ และตารางของฤดูกาลเมื่อได้ยศแล้ว  m = {room, foe, secs, team, map} */
export const record = (env, id, m) => ({ rank: k }, { rank: r }) => !k ? [] : [
  env.DB.prepare('INSERT INTO matches (room, player_id, foe_id, season, at, result, secs, delta, placing, team, map) SELECT ?1, ?2, (SELECT id FROM players WHERE id = ?3), ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11 WHERE changes() = 1')
    .bind(m.room, id, m.foe, k.season, Date.now(), k.result, m.secs, k.delta, k.from < 0 ? 1 : 0, m.team, m.map),
  ...(k.to < 0 ? [] : [env.DB.prepare('INSERT INTO rank_seasons (season, player_id, rp, wins, losses, draws) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE changes() = 1 ON CONFLICT (season, player_id) DO UPDATE SET rp = excluded.rp, wins = excluded.wins, losses = excluded.losses, draws = excluded.draws')
    .bind(k.season, id, r.rp, r.w, r.l, r.d)])
];
