/* ผู้ให้บริการชำระเงิน ทุกตัวมีหน้าที่เหมือนกัน: create เปิดหน้าจ่าย, fetch ถามสถานะ, expire ปิดหน้าจ่าย
   ผลเป็นรูปแบบเดียว {id, order, amount, currency, paid, status: open|complete|expired, payment, live}
   TOPUP_MODE=sandbox ตั้งได้จาก tools/dev.mjs เท่านั้น เว็บจริงไม่มีค่านี้ จึงใช้ได้แต่คีย์จริงของ Stripe */
export class TopupError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }

const API = 'https://api.stripe.com', VERSION = '2026-12-16.endive', TOLERANCE = 300;

/* ใช้ provider ไหน null = ยังไม่เปิดให้เติม  คีย์ทดสอบบนเว็บจริงถูกปฏิเสธ ไม่งั้นใครก็ใช้บัตรทดสอบเติมเพชรจริงได้ */
export function providerOf(env) {
  const key = env.STRIPE_KEY || '', hook = env.STRIPE_WEBHOOK_SECRET || '', box = env.TOPUP_MODE === 'sandbox';
  if (box && !key) return local;
  const ok = (box ? /^(sk|rk)_test_/ : /^(sk|rk)_live_/).test(key) && hook.startsWith('whsec_');
  return ok ? stripe(key, hook, !box, box && env.STRIPE_API || API) : null;
}

const viewOf = s => ({ id: s.id, order: s.client_reference_id, amount: s.amount_total, currency: String(s.currency || '').toUpperCase(), paid: s.payment_status === 'paid', status: s.status, payment: typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id || null, live: !!s.livemode });

function stripe(key, secret, live, api) {
  async function call(path, form, idem) {
    let r, d;
    try {
      r = await fetch(api + '/v1/' + path, { method: form ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': VERSION, ...(idem ? { 'Idempotency-Key': idem } : {}) }, body: form && new URLSearchParams(form), signal: AbortSignal.timeout(10000) });
      d = await r.json();
    } catch (e) { throw new TopupError(502, 'provider', 'ติดต่อผู้ให้บริการชำระเงินไม่ได้ ลองอีกครั้ง'); }
    if (!r.ok) {
      console.error(JSON.stringify({ message: 'stripe error', path: path.split('/').slice(0, 2).join('/'), status: r.status, type: d.error?.type, code: d.error?.code }));
      throw new TopupError(502, 'provider', 'ผู้ให้บริการชำระเงินปฏิเสธคำขอ ลองอีกครั้ง');
    }
    return d;
  }
  return {
    id: 'stripe', live,
    async create(o, origin) {
      const back = `${origin}/?topup=${o.id}`;
      const s = await call('checkout/sessions', {
        mode: 'payment', client_reference_id: o.id, locale: 'th', expires_at: Math.floor(o.expires_at / 1000), success_url: back, cancel_url: back + '&cancel=1',
        /* ราคาที่ผู้เล่นยืนยันในเกมต้องเป็นราคาเดียวกับที่จ่ายจริง */
        'adaptive_pricing[enabled]': 'false',
        'line_items[0][quantity]': 1, 'line_items[0][price_data][currency]': o.currency.toLowerCase(), 'line_items[0][price_data][unit_amount]': o.amount,
        'line_items[0][price_data][product_data][name]': `STEEL ONSLAUGHT ${o.name}: ${o.gem + o.bonus} diamonds`,
        'payment_intent_data[metadata][order]': o.id, 'metadata[order]': o.id
      }, o.id);
      return { session: s.id, url: s.url };
    },
    fetch: async o => viewOf(await call('checkout/sessions/' + encodeURIComponent(o.session))),
    expire: async o => viewOf(await call(`checkout/sessions/${encodeURIComponent(o.session)}/expire`, {})),
    /* ตรวจลายเซ็นของ webhook กับเนื้อหาดิบ คืน event หรือ null */
    async event(raw, header, now) {
      const parts = String(header || '').split(',').map(p => p.trim().split('=')), t = parts.find(p => p[0] === 't')?.[1];
      if (!/^\d{1,12}$/.test(t || '') || Math.abs(now / 1000 - t) > TOLERANCE) return null;
      const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']), data = e.encode(`${t}.${raw}`);
      let ok = false;
      for (const [n, v] of parts.slice(0, 10)) if (n === 'v1' && /^[0-9a-f]{64}$/.test(v)) ok = await crypto.subtle.verify('HMAC', k, Uint8Array.from(v.match(/../g), x => parseInt(x, 16)), data) || ok;
      if (!ok) return null;
      try { const ev = JSON.parse(raw); return ev && ev.data?.object ? { type: ev.type, live: !!ev.livemode, object: ev.data.object, session: () => viewOf(ev.data.object) } : null; } catch { return null; }
    }
  };
}

/* ระบบจ่ายเงินจำลองในเครื่อง ไม่มีการตัดเงิน สถานะอยู่ในหน่วยความจำ เปิดเซิร์ฟเวอร์ใหม่แล้วรายการค้างจะหมดอายุเอง */
const BOX = new Map();
const local = {
  id: 'sandbox', live: false, sandbox: true,
  async create(o) { const id = 'sbx_' + o.id; BOX.set(id, { id, order: o.id, amount: o.amount, currency: o.currency, paid: false, status: 'open', payment: null, live: false }); return { session: id, url: null }; },
  fetch: async o => ({ ...(BOX.get(o.session) || { id: o.session, order: o.id, amount: o.amount, currency: o.currency, paid: false, status: Date.now() < o.expires_at ? 'open' : 'expired', payment: null, live: false }) }),
  async expire(o) { const s = await local.fetch(o); if (s.status !== 'open') throw new TopupError(502, 'provider', 'ปิดรายการไม่ได้'); s.status = 'expired'; BOX.set(s.id, s); return s; },
  pay(o) { const s = BOX.get(o.session); if (s && s.status === 'open') Object.assign(s, { paid: true, status: 'complete', payment: 'sbxpay_' + o.id }); }
};
