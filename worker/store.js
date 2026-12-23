/* อ่านและแก้ยอดของผู้เล่นใน D1 ใช้ร่วมกันระหว่าง API กับห้องเล่นกับคน */
import '../js/sim.js';
import '../js/gacha-core.js';

const K = globalThis.GachaCore;
export const parse = row => K.today(K.clean(JSON.parse(row.state)), Date.now());
export const load = (env, id) => env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(id).first();

/* แก้ยอดด้วย fn(state) บันทึกได้เมื่อ rev ยังไม่เปลี่ยนเท่านั้น ถ้าชนกันให้อ่านใหม่แล้วทำอีกครั้ง  row = แถวที่เพิ่งอ่านมา ถ้ามี */
export async function change(env, id, fn, row) {
  for (let i = 0; i < 6; i++) {
    if (i || !row) row = await load(env, id);
    if (!row) throw Object.assign(new Error('ไม่พบบัญชีนี้'), { code: 'session' });
    const state = parse(row), result = fn(state);
    const r = await env.DB.prepare('UPDATE players SET state = ?, pts = ?, rev = rev + 1 WHERE id = ? AND rev = ?').bind(JSON.stringify(state), state.pts, id, row.rev).run();
    if (r.meta.changes) return { result, state };
  }
  throw Object.assign(new Error('มีรายการอื่นทำอยู่ ลองอีกครั้ง'), { code: 'busy' });
}
