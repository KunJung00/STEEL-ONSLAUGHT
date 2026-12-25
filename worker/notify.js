/* แจ้งทีมงานทาง Discord webhook  DISCORD_WEBHOOK เป็น secret ใครมี URL นี้โพสต์ในห้องได้ จึงห้ามลง log และห้ามใส่ใน repo
   ส่งชื่อในเกม หัวข้อ และรายการซื้อ ไม่ส่งข้อความที่ผู้เล่นพิมพ์ อายุ หรือข้อมูลผู้ปกครอง ห้องที่รับจึงควรเป็นห้องส่วนตัว */
import '../js/topup-core.js';
import '../js/support-core.js';

const { TopupCore: T, SupportCore } = globalThis;
const REAL = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/, LOCAL = /^http:\/\/127\.0\.0\.1:\d+\//;
const RED = 0xE0413A, YELLOW = 0xE8AD39, GREY = 0x8A9099;
const STATUS = { open: 'รอชำระเงิน', paid: '**จ่ายแล้ว ยังไม่ส่งเพชร**', review: '**ยอดไม่ตรง ต้องตรวจ**', done: 'ส่งเพชรแล้ว', failed: 'ชำระไม่สำเร็จ', cancelled: 'ยกเลิกแล้ว', expired: 'หมดเวลาชำระ', refunded: 'คืนเงินแล้ว' };
/* ในเครื่องส่งเข้าเซิร์ฟเวอร์จำลองได้ เว็บจริงรับเฉพาะที่อยู่ของ Discord */
const hookOf = env => { const u = env.DISCORD_WEBHOOK || ''; return REAL.test(u) || env.TOPUP_MODE === 'sandbox' && LOCAL.test(u) ? u : ''; };
export const canNotify = env => !!hookOf(env);
/* ที่อยู่ของเว็บ index.js ตั้งจากคำขอ ใช้ทำลิงก์ไปหน้าผู้ดูแล */
let site = '';
export const setSite = origin => { site = origin; };

/* คืน true เมื่อ Discord รับแล้ว ส่งไม่ได้ก็ไม่กระทบคำขอของผู้เล่น */
export async function notify(env, message) {
  const url = hookOf(env); if (!url) return false;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'STEEL ONSLAUGHT', ...message, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(8000) });
    await r.body?.cancel(); if (r.ok) return true;
    console.error(JSON.stringify({ message: 'discord notify failed', status: r.status }));
  } catch (e) { console.error(JSON.stringify({ message: 'discord notify failed', error: e?.name || 'Error' })); }
  return false;
}

/* ชื่อในเกมมีได้แค่ตัวอักษร ตัวเลข และ _ ครอบด้วย ` แล้วจึงไม่ถูกตีความเป็นรูปแบบข้อความ */
const card = (title, color, hash, link, fields) => ({ content: title, embeds: [{ color, description: `[${link}](${site}/admin${hash})`, fields: fields.filter(Boolean).map(([name, value]) => ({ name, value })) }] });
const who = name => ['ผู้เล่น', name ? `\`${name}\`` : 'บัญชีที่ลบแล้ว'];
const line = o => `${o.id}\n${o.name} ${T.money(o.amount, o.currency)} · ${STATUS[o.status]}${o.live ? '' : ' (ทดสอบ)'}`;
const nameOf = async (env, id) => id ? (await env.DB.prepare('SELECT name FROM players WHERE id = ?').bind(id).first())?.name : '';

/* ผู้เล่นทักมา เรื่องเงินแนบรายการที่เลือก ไม่ได้เลือกก็แสดงรายการล่าสุดของคนนั้น */
export async function chatAlert(env, id, topic, orderId) {
  if (!canNotify(env)) return;
  const money = topic === 'topup';
  const o = orderId ? await env.DB.prepare('SELECT * FROM purchases WHERE id = ?').bind(orderId).first() : money ? await env.DB.prepare('SELECT * FROM purchases WHERE player_id = ? ORDER BY at DESC LIMIT 1').bind(id).first() : null;
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM support WHERE status = 'wait'").first();
  await notify(env, card(`${money ? '🔴 ด่วน: ' : topic === 'other' ? '⚪ ' : '🟡 '}${SupportCore.TOPICS[topic].n}`, money ? RED : topic === 'other' ? GREY : YELLOW, '#chat-' + id, 'เปิดแชตนี้',
    [who(await nameOf(env, id)), o && [orderId ? 'รายการที่แนบ' : 'รายการล่าสุด (ผู้เล่นไม่ได้แนบ)', line(o)], ['รอตอบทั้งหมด', `${n} เรื่อง`]]));
}

/* เรื่องเงินที่ผิดปกติ แจ้งเองโดยไม่ต้องรอผู้เล่นทัก */
const MONEY = { paid: ['🚨 จ่ายแล้วแต่เพชรยังไม่เข้า', RED], review: ['🚨 ยอดที่จ่ายไม่ตรงกับคำสั่งซื้อ', RED], refunded: ['↩️ คืนเงินแล้ว', YELLOW], dispute: ['⚠️ แพ้ข้อพิพาท เงินถูกดึงคืน', RED] };
export async function moneyAlert(env, orderId, kind) {
  if (!canNotify(env)) return;
  try {
    const o = await env.DB.prepare('SELECT * FROM purchases WHERE id = ?').bind(orderId).first(), [title, color] = MONEY[kind];
    await notify(env, card(title, color, o.player_id ? '#player-' + o.player_id : '', 'เปิดรายการของผู้เล่น', [who(await nameOf(env, o.player_id)), ['รายการ', line(o)]]));
  } catch (e) { console.error(JSON.stringify({ message: 'money alert failed', order: orderId, error: String(e) })); }
}

/* ผู้เล่นรายงานแชต หรือขอกู้บัญชี ไม่ส่งข้อความหรือหลักฐานออกไป ให้อ่านในหน้าผู้ดูแล */
export async function reportAlert(env, id) {
  if (!canNotify(env)) return;
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE closed_at = 0').first();
  await notify(env, card('🟡 มีคนรายงานแชต', YELLOW, '#reports-0', 'เปิดรายงาน', [who(await nameOf(env, id)), ['รอตรวจทั้งหมด', `${n} เรื่อง`]]));
}
export async function rescueAlert(env, id) {
  if (!canNotify(env)) return;
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM recoveries WHERE status = 'wait'").first();
  await notify(env, card('🟡 มีคนขอกู้บัญชี', YELLOW, '#rescues-0', 'เปิดคำขอ', [who(await nameOf(env, id)), ['รอตรวจทั้งหมด', `${n} เรื่อง`]]));
}
