/* แจ้งทีมงานทาง Discord webhook  DISCORD_WEBHOOK เป็น secret ใครมี URL นี้โพสต์ในห้องได้ จึงห้ามลง log และห้ามใส่ใน repo
   ส่งเฉพาะหัวข้อกับจำนวน ไม่ส่งชื่อผู้เล่นหรือเนื้อหาแชตออกนอกระบบ */
const REAL = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/, LOCAL = /^http:\/\/127\.0\.0\.1:\d+\//;
/* ในเครื่องส่งเข้าเซิร์ฟเวอร์จำลองได้ เว็บจริงรับเฉพาะที่อยู่ของ Discord */
const hookOf = env => { const u = env.DISCORD_WEBHOOK || ''; return REAL.test(u) || env.TOPUP_MODE === 'sandbox' && LOCAL.test(u) ? u : ''; };
export const canNotify = env => !!hookOf(env);

/* คืน true เมื่อ Discord รับแล้ว ส่งไม่ได้ก็ไม่กระทบคำขอของผู้เล่น */
export async function notify(env, content) {
  const url = hookOf(env); if (!url) return false;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'STEEL ONSLAUGHT', content, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(8000) });
    await r.body?.cancel(); if (r.ok) return true;
    console.error(JSON.stringify({ message: 'discord notify failed', status: r.status }));
  } catch (e) { console.error(JSON.stringify({ message: 'discord notify failed', error: e?.name || 'Error' })); }
  return false;
}
