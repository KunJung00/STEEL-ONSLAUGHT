/* แจ้งทีมงานทาง Discord webhook  DISCORD_WEBHOOK เป็น secret ใครมี URL นี้โพสต์ในห้องได้ จึงห้ามลง log และห้ามใส่ใน repo
   ส่งชื่อในเกมและหัวข้อ ไม่ส่งข้อความที่ผู้เล่นพิมพ์ ห้องที่รับจึงควรเป็นห้องส่วนตัว */
import '../js/support-core.js';

const { SupportCore } = globalThis;
const REAL = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/, LOCAL = /^http:\/\/127\.0\.0\.1:\d+\//;
const YELLOW = 0xE8AD39, GREY = 0x8A9099;
/* ในเครื่องส่งเข้าเซิร์ฟเวอร์จำลองได้ เว็บจริงรับเฉพาะที่อยู่ของ Discord */
const hookOf = env => { const u = env.DISCORD_WEBHOOK || ''; return REAL.test(u) || env.SANDBOX === '1' && LOCAL.test(u) ? u : ''; };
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
const nameOf = async (env, id) => id ? (await env.DB.prepare('SELECT name FROM players WHERE id = ?').bind(id).first())?.name : '';

/* ผู้เล่นทักมา */
export async function chatAlert(env, id, topic) {
  if (!canNotify(env)) return;
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM support WHERE status = 'wait'").first();
  await notify(env, card(`${topic === 'other' ? '⚪ ' : '🟡 '}${SupportCore.TOPICS[topic].n}`, topic === 'other' ? GREY : YELLOW, '#chat-' + id, 'เปิดแชตนี้',
    [who(await nameOf(env, id)), ['รอตอบทั้งหมด', `${n} เรื่อง`]]));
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
