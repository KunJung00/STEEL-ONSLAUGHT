/* อ่านและแก้ยอดของผู้เล่นใน D1 ใช้ร่วมกันระหว่าง API กับห้องเล่นกับคน */
import '../js/sim.js';
import '../js/rank-core.js';
import '../js/gacha-core.js';

const K = globalThis.GachaCore;
export const parse = row => K.today(K.clean(JSON.parse(row.state)), Date.now());
export const load = (env, id) => env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(id).first();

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
