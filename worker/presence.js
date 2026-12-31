/* นับคนที่เปิดเกมอยู่: หนึ่งหน้าเว็บหนึ่งสาย tag คือรหัสของเบราว์เซอร์ เปิดหลายแท็บจึงนับคนเดียว ไม่เก็บข้อมูลผู้เล่น */
import { DurableObject } from 'cloudflare:workers';

const SWEEP = 6e4, STALE = 15e4; /* แท็บที่ซ่อนอยู่ ping ได้ราวนาทีละครั้ง จึงเผื่อไว้ */

export class Presence extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  async fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws, [new URL(req.url).searchParams.get('id')]); ws.serializeAttachment(Date.now());
    this.tell();
    if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage() {}
  webSocketClose(ws) { this.tell(ws); }
  webSocketError(ws) { this.tell(ws); }
  /* เน็ตหลุดเงียบๆ ไม่มี close: ตัดสายที่ไม่ ping นานเกินไป */
  async alarm() {
    for (const w of this.ctx.getWebSockets()) if (Date.now() - (this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() ?? w.deserializeAttachment()) > STALE) w.close(1001, 'silent');
    this.tell();
    if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
  }
  tell(leaving) {
    const open = this.ctx.getWebSockets().filter(w => w !== leaving && w.readyState === 1), n = String(new Set(open.map(w => this.ctx.getTags(w)[0])).size);
    for (const w of open) w.send(n);
  }
}
