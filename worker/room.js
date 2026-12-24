/* ห้องเล่นกับคน: เซิร์ฟเวอร์จำลองการรบอยู่ที่เดียว (Duel ใน js/sim.js) รับแค่คำสั่งของผู้เล่น และตัดสินผลเอง
   แต่ละฝ่ายได้รับเฉพาะสิ่งที่มีสิทธิ์เห็น seed ทัพ สำรอง การ์ด และเดิมพันของอีกฝ่ายไม่เคยออกจากที่นี่
   storage เก็บ setup กับรายการคำสั่ง (แบ่งหน้าละ PAGE แยกจากข้อมูลห้อง เพราะสั่งได้ไม่จำกัดครั้ง) และเลขก้าวคำนวณจากเวลา ห้องที่ถูกปลุกใหม่จึงจำลองซ้ำแล้วเล่นต่อได้ */
import { DurableObject } from 'cloudflare:workers';
import '../js/sim.js';
import '../js/rank-core.js';
import '../js/gacha-core.js';
import { change, load, parse, record } from './store.js';

const { GachaCore: K, RankCore: R, VERSUS, Versus, Duel, MAPS, TYPES, UNITS } = globalThis;
const WAIT = 15 * 6e4, GRACE = 3e4, SLACK = 15e3, LIMIT = 9 * 6e4, REST = 5 * 6e4, LEAD = 1000, PAGE = 200, SEEK = 4000;
const other = s => s === 'att' ? 'def' : 'att', any = L => L[K.secureRandom() * L.length | 0];
const teamOf = a => { const L = new Set([...a.field, ...a.reserve].map(i => UNITS[i].team)); return L.size === 1 ? [...L][0] : 'mix'; };
const names = a => [...a.field, ...a.reserve].map(i => UNITS[i].name);

/* คิวจับคู่ มีตัวเดียวทั้งเกม เก็บเฉพาะห้องที่มีคนรออยู่คนเดียว */
export class Lobby extends DurableObject {
  /* คืนรหัสห้องที่ควรไป: ห้องของคนอื่นที่รออยู่ ถ้าไม่มีให้รอที่ code */
  /* net = แฮชของเครือข่าย, avoid = คนที่เจอกันครบโควตาของวันแล้ว  จัดอันดับไม่จับคู่คนในเครือข่ายเดียวกันหรือคนใน avoid */
  async pair(code, id, rp = null, at = Date.now(), net = '', avoid = []) {
    const key = rp === null ? 'wait' : 'ranked', now = Date.now(), L = (this.ctx.storage.kv.get(key) || []).filter(w => w.code !== code && w.id !== id && now - w.at < WAIT);
    /* จัดอันดับ: เลือกคนที่ RP ใกล้ที่สุด ในช่วงที่กว้างขึ้นตามเวลาของคนที่รอนานกว่า */
    const near = w => Math.abs(w.rp - rp), apart = w => (!net || w.net !== net) && !avoid.includes(w.id) && !(w.avoid || []).includes(id);
    const i = rp === null ? L.length ? 0 : -1 : L.reduce((b, w, n) => apart(w) && near(w) <= R.gapAt(now - Math.min(at, w.at)) && (b < 0 || near(w) < near(L[b])) ? n : b, -1);
    const [hit] = i < 0 ? [] : L.splice(i, 1); if (!hit) L.push({ code, id, at, rp, net, avoid });
    this.ctx.storage.kv.put(key, L); return hit ? hit.code : code;
  }
  async drop(code) { for (const key of ['wait', 'ranked']) this.ctx.storage.kv.put(key, (this.ctx.storage.kv.get(key) || []).filter(w => w.code !== code)); }
}

/* stage: wait → prep → battle → end แล้วกลับไป prep ได้เมื่อทั้งคู่ขอเล่นอีกครั้ง */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.r = ctx.storage.kv.get('room') || null; this.log = []; for (let i = 0, p; (p = ctx.storage.kv.get('log' + i)); i++) this.log.push(...p); this.busy = false; this.timer = 0; this.duel = null; this.flood = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    if (this.r?.stage === 'battle' && ctx.getWebSockets().length) this.run();
  }

  /* ---------- เรียกจาก worker/index.js ---------- */
  async open(code, id, opts) { if (this.r) return false; this.r = this.blank(code, opts); this.r.host = id; await this.save(); return true; }
  /* ห้องจากคิว: คิวส่งผู้เล่นคนนี้มา เปิดห้องให้ถ้ายังไม่มี เข้าได้เฉพาะคนที่ผ่านทางนี้ จึงนัดคู่กันเองเพื่อเอารางวัลไม่ได้ */
  async admit(code, id) {
    const r = this.r ||= { ...this.blank(code, null), ranked: code[0] === 'R', allow: [] };
    if (!r.allow || r.stage !== 'wait' || r.seats.filter(s => s.id !== id).length >= 2) return false;
    if (!r.allow.includes(id)) r.allow.push(id); r.held = Date.now(); await this.save(); return true;
  }
  async peek(id) { return !this.r ? 'none' : this.r.seats.length < 2 || this.seat(id) ? 'ok' : 'full'; }
  async fetch(req) {
    const h = req.headers, id = +h.get('X-Player'), code = h.get('X-Code'), back = req.url.endsWith('?back'), [client, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws, [String(id)]); ws.serializeAttachment({ id, at: Date.now() });
    const bye = (code_, why) => { ws.send(JSON.stringify({ t: 'bye', code: code_, why })); ws.close(4000, code_); return new Response(null, { status: 101, webSocket: client }); };
    if (+h.get('X-Rules') !== VERSUS.rules) return bye('rules', 'เกมในเครื่องเป็นคนละรุ่นกับเซิร์ฟเวอร์ โหลดหน้าใหม่แล้วลองอีกครั้ง');
    const r = this.r; let s = r && this.seat(id);
    if (!r || back && !s) return bye('none', 'ห้องนี้ปิดไปแล้ว');
    if (!s) {
      if (r.seats.length >= 2 || r.stage !== 'wait') return bye('full', 'ห้องนี้เต็มแล้ว');
      if (r.allow && !r.allow.includes(id)) return bye('none', 'ห้องนี้ปิดไปแล้ว');
      r.seats.push(s = { id, name: decodeURIComponent(h.get('X-Name')), rank: JSON.parse(h.get('X-Rank')), ...JSON.parse(h.get('X-Queue')) });
    }
    /* เปิดซ้ำจากแท็บหรือเครื่องอื่น: ใช้อันล่าสุด */
    for (const w of this.ctx.getWebSockets(String(id))) if (w !== ws) { w.send(JSON.stringify({ t: 'bye', code: 'moved', why: 'เปิดห้องนี้จากที่อื่นแล้ว' })); w.close(4000, 'moved'); }
    s.gone = 0; this.tell(other(s.side), { t: 'foe', gone: 0 });
    if (r.stage === 'wait' && r.seats.length === 2 && r.seats.every(a => this.online(a))) { if (r.quick) await this.lobby('drop', r.code); if (r.stage === 'wait' && r.seats.length === 2) this.prep(); }
    else {
      this.greet(s);
      if (r.stage === 'wait' && r.quick) await this.seek();
    }
    if (r.stage === 'battle') this.run();
    await this.save(); return new Response(null, { status: 101, webSocket: client });
  }

  /* ---------- สถานะ ---------- */
  blank(code, opts) { return { code, quick: !opts, opts: opts || { map: 'rand', type: 'rand', side: 'rand' }, stage: 'wait', round: 0, seats: [], at: Date.now(), until: Date.now() + WAIT }; }
  seat(id) { return this.r?.seats.find(s => s.id === id); }
  on(side) { return this.r.seats.find(s => s.side === side); }
  sockets(s) { return this.ctx.getWebSockets(String(s.id)).filter(w => w.readyState === 1); }
  online(s) { return this.sockets(s).length > 0; }
  send(s, m) { const t = JSON.stringify(m); for (const w of this.sockets(s)) try { w.send(t); } catch { /* กำลังปิด */ } }
  tell(side, m) { const s = side && this.on(side); if (s) this.send(s, m); }
  all(m) { for (const s of this.r.seats) this.send(s, m); }
  async lobby(fn, ...a) { try { return await this.ctx.exports.Lobby.getByName('main')[fn](...a); } catch (e) { console.error(JSON.stringify({ message: 'lobby failed', fn, error: String(e) })); return null; } }
  /* หาคู่ให้คนที่รออยู่คนเดียว เจอห้องของคนอื่นแล้วย้ายไปห้องนั้น */
  async seek() {
    /* เพิ่งมีคู่ถูกส่งมาและกำลังต่อเข้ามา อย่าเพิ่งย้ายไปที่อื่น */
    if (this.r.allow.length > 1 && Date.now() - this.r.held < 5000) return;
    const r = this.r, s = r.seats[0], to = await this.lobby('pair', r.code, s.id, ...(r.ranked ? [s.rank.rp, r.at, s.net, s.avoid] : [undefined, r.at, s.net]));
    if (!to || to === r.code || this.r !== r || r.stage !== 'wait' || r.seats.length !== 1) return;
    if (!await this.ctx.exports.Room.getByName(to).admit(to, s.id)) return;
    if (this.r === r && r.stage === 'wait' && r.seats.length === 1) { this.send(s, { t: 'move', code: to }); r.seats = []; }
  }
  /* บันทึกแล้วตั้งนาฬิกาปลุกไว้ที่กำหนดเวลาที่ใกล้ที่สุด */
  async save() {
    const r = this.r; if (!r) return;
    this.ctx.storage.kv.put('room', r);
    const gone = r.stage === 'prep' || r.stage === 'battle' && !r.verdict ? r.seats.filter(s => s.gone).map(s => s.gone + GRACE) : [];
    if (r.ranked && r.stage === 'wait' && r.seats.length === 1) gone.push(Date.now() + SEEK);
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 100, Math.min(r.until, ...gone)));
  }
  async wipe() {
    const r = this.r; this.stop(); this.r = this.duel = null; if (r?.quick && r.stage === 'wait') await this.lobby('drop', r.code);
    for (const w of this.ctx.getWebSockets()) try { w.close(4000, 'closed'); } catch { /* ปิดไปแล้ว */ }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  /* ปิดห้องก่อนเริ่มรบ ไม่มีใครเสียแต้มหรือสัญญา */
  async cancel(why) { this.all({ t: 'bye', code: 'cancel', why }); await this.wipe(); }

  /* ข้อความแรกหลังเชื่อมต่อ ใช้ทั้งเข้าใหม่และกลับเข้ามา ระหว่างรบแนบภาพเต็มของสิ่งที่ฝ่ายนี้เห็นตอนนี้ */
  greet(s) {
    const r = this.r, foe = this.on(other(s.side)), base = { round: r.round, code: r.code, quick: r.quick, ranked: !!r.ranked, free: !!r.free, side: s.side, foe: foe?.name, foeRank: r.ranked ? foe?.rank.i : undefined, map: r.map, type: r.type };
    if (r.stage === 'wait') return this.send(s, { t: 'wait', code: r.code, quick: r.quick, ranked: !!r.ranked, waited: Date.now() - r.at });
    if (r.stage === 'prep') return this.send(s, { t: 'prep', ...base, left: Math.max(0, r.until - SLACK - Date.now()), ready: !!s.army, foeReady: !!foe.army });
    if (r.stage === 'battle') return this.send(s, { t: 'battle', ...base, army: s.army, wager: s.wager, s: this.fight().look(s.side), gone: foe.gone ? Math.max(0, foe.gone + GRACE - Date.now()) : 0 });
    this.send(s, { t: 'end', ...base, ...s.end, again: !!foe?.again });
  }
  prep() {
    const r = this.r, o = r.opts, [a, b] = r.seats;
    if (r.round) for (const s of r.seats) s.side = other(s.side);
    else { const h = r.seats.find(s => s.id === r.host) || a; h.side = o.side === 'rand' ? any(['att', 'def']) : o.side; (h === a ? b : a).side = other(h.side); }
    r.round++; r.stage = 'prep'; r.until = Date.now() + VERSUS.prep * 1000 + SLACK; r.map = o.map === 'rand' ? any(MAPS).id : o.map; r.type = o.type === 'rand' ? any(Object.keys(TYPES)) : o.type;
    delete r.setup; delete r.verdict; for (let i = 0; this.ctx.storage.kv.delete('log' + i); i++); this.log = []; this.duel = null;
    /* ห้องที่นัดกันเอง หรือสองบัญชีจากเครือข่ายเดียวกัน เล่นได้แต่ไม่มีรางวัลและไม่หักสัญญา */
    r.free = !r.allow || !r.ranked && !!a.net && a.net === b.net;
    for (const s of r.seats) { delete s.army; delete s.end; delete s.again; s.wager = false; }
    for (const s of r.seats) this.greet(s);
  }
  /* หักสัญญาทั้งสองฝ่ายแล้วเริ่ม ถ้าฝ่ายหนึ่งเริ่มไม่ได้ให้คืนอีกฝ่าย */
  async begin() {
    const r = this.r, done = []; if (this.busy) return; this.busy = true;
    try {
      if (!r.free) for (const s of r.seats) {
        const army = names(s.army);
        try { await change(this.env, s.id, x => K.versus.start(x, { army, bet: s.side === 'att' && s.wager, room: r.code, map: r.map }, Date.now())); done.push([s, army]); }
        catch (e) {
          if (typeof e.code !== 'string') console.error(JSON.stringify({ message: 'start failed', error: String(e?.stack || e) }));
          for (const [d, a] of done) await change(this.env, d.id, x => K.versus.undo(x, { army: a, room: r.code })).catch(() => {});
          return await this.cancel(typeof e.code === 'string' ? `${s.name}: ${e.message}` : 'เริ่มรบไม่สำเร็จ ลองใหม่อีกครั้ง');
        }
      }
      const att = this.on('att'), def = this.on('def');
      r.setup = { map: r.map, type: r.type, seed: crypto.getRandomValues(new Uint32Array(1))[0], att: att.army, def: def.army, wager: !!att.wager };
      r.stage = 'battle'; r.startAt = Date.now() + LEAD; r.until = r.startAt + LIMIT;
      for (const s of r.seats) if (!this.online(s)) s.gone ||= Date.now();
      await this.save(); for (const s of r.seats) this.greet(s); this.run();
    } finally { this.busy = false; }
  }

  /* ---------- เวลาในการรบ ---------- */
  /* การรบที่กำลังจำลอง สร้างซ้ำจาก setup กับ log เมื่อห้องถูกปลุกใหม่ */
  fight() { if (!this.duel) { this.duel = new Duel(this.r.setup, this.log); this.duel.run(this.now()); } return this.duel; }
  /* ก้าวที่ควรถึงตามเวลาจริง ปัดลงเป็นช่วงละ turn ก้าว */
  now() { const n = Math.floor((Date.now() - this.r.startAt) / (VERSUS.step * 1000)); return Math.max(0, n - n % VERSUS.turn); }
  run() {
    if (this.timer) return; let k = 0;
    for (const s of this.r.seats) if (!this.fight().eyes[s.side] && this.online(s)) this.greet(s);
    this.timer = setInterval(() => {
      const r = this.r; if (!r || r.stage !== 'battle' || !this.ctx.getWebSockets().length) return this.stop();
      if (r.verdict) return this.stop();
      const done = this.duel.run(this.now()), see = this.duel.share(); for (const side in see) this.tell(side, { t: 't', ...see[side] });
      if (done) { this.ctx.waitUntil(this.judge(null)); return; }
      /* สายที่เงียบไปโดยไม่มีสัญญาณปิด */
      if (++k % 25 === 0) for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(), seen = Math.max(a.at, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0)); if (Date.now() - seen > GRACE) { try { w.close(4001, 'quiet'); } catch { /* ปิดไปแล้ว */ } this.ctx.waitUntil(this.left(w)); } }
    }, VERSUS.step * VERSUS.turn * 1000);
  }
  stop() { clearInterval(this.timer); this.timer = 0; }

  /* ---------- ข้อความจากผู้เล่น ---------- */
  async webSocketMessage(ws, text) {
    const id = ws.deserializeAttachment().id, s = this.seat(id), r = this.r, sec = Date.now() / 1000 | 0, f = this.flood.get(id);
    if (!s || typeof text !== 'string' || text.length > 4000) return;
    if (f && f.sec === sec) { if (++f.n > 25) return; } else this.flood.set(id, { sec, n: 1 });
    let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'quit') return this.quit(s);
    if (m.t === 'ready' && r.stage === 'prep' && !s.army && !this.busy) return this.ready(s, m);
    if (m.t === 'order' && r.stage === 'battle' && !r.verdict && this.timer) {
      const c = Versus.order(m.c); if (!c) return;
      this.log.push([this.duel.G.n, s.side, c]); const i = (this.log.length - 1) / PAGE | 0; this.ctx.storage.kv.put('log' + i, this.log.slice(i * PAGE)); return;
    }
    if (m.t === 'again' && r.stage === 'end' && !r.ranked) {
      s.again = true; const o = this.on(other(s.side)); if (!o || !this.online(o)) return this.send(s, { t: 'bye', code: 'cancel', why: 'อีกฝ่ายออกจากห้องแล้ว' });
      if (o.again) this.prep(); else this.send(o, { t: 'again' }); await this.save();
    }
  }
  async ready(s, m) {
    const r = this.r, round = r.round, army = Versus.army(m.army), deny = why => this.send(s, { t: 'deny', why }); if (!army) return deny('กองทัพไม่ถูกต้อง');
    const row = await load(this.env, s.id), state = row && parse(row); if (this.r !== r || r.round !== round || r.stage !== 'prep' || s.army) return;
    const bad = state ? K.unfit(state, names(army), r.free) : 'army'; if (bad) return deny(K.why(bad));
    s.army = army; s.wager = s.side === 'att' && !!m.wager; this.send(s, { t: 'ready' }); this.tell(other(s.side), { t: 'foe', ready: true });
    await this.save(); if (r.seats.every(a => a.army)) await this.begin();
  }
  async quit(s) {
    const r = this.r;
    if (r.stage === 'battle') return this.judge(s, 'ยอมแพ้');
    if (this.busy) { s.gone = 1; return; } /* กำลังหักสัญญาอยู่ เริ่มแล้วจะนับเป็นออกกลางคันทันที */
    r.seats = r.seats.filter(a => a !== s);
    if (r.stage === 'end' || !r.seats.length) { this.all({ t: 'bye', code: 'cancel', why: 'อีกฝ่ายออกจากห้องแล้ว' }); return this.wipe(); }
    return this.cancel(`${s.name} ออกจากห้อง ไม่มีใครเสียแต้ม`);
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* ปิดไปแล้ว */ } await this.left(ws); }
  async webSocketError(ws) { await this.left(ws); }
  async left(ws) {
    const r = this.r, s = r && this.seat(ws.deserializeAttachment().id); if (!s || this.sockets(s).some(w => w !== ws)) return;
    if (r.stage === 'wait' && r.quick) { r.seats = r.seats.filter(a => a !== s); if (!r.seats.length) return this.wipe(); }
    else if (r.stage === 'end') { if (!r.seats.some(a => a !== s && this.online(a))) return this.wipe(); }
    else if (!s.gone) { s.gone = Date.now(); this.tell(other(s.side), { t: 'foe', gone: GRACE }); }
    await this.save();
  }

  /* ---------- ตัดสินผล ---------- */
  /* เดินการจำลองให้ทันเวลาก่อนเสมอ ถ้าการรบจบไปแล้วใช้ผลจริง ถ้ายังไม่จบ loser คือคนที่ออก */
  async judge(loser, why) {
    const r = this.r; if (r.verdict || r.stage !== 'battle') return;
    const d = this.fight(), real = d.run(this.now()), see = d.share(); for (const side in see) this.tell(side, { t: 't', ...see[side] });
    if (real) r.verdict = { ...real, quit: null };
    else if (loser) r.verdict = { n: this.now(), winner: other(loser.side), why: `${loser.name} ${why}`, late: false, quit: loser.side };
    else return;
    this.stop(); await this.settle();
  }
  /* ข้อมูลนัดจัดอันดับที่ใช้คิด RP และที่บันทึกลงประวัติ */
  stake(s, foe) { return this.r.ranked ? { id: this.r.code, foe: foe.rank.i, bet: s.side === 'att' && !!this.r.setup.wager } : null; }
  entry(s, foe, n) { return { room: this.r.code, foe: foe.id, secs: Math.round(n * VERSUS.step), team: teamOf(s.army), map: this.r.map }; }
  /* จ่ายซ้ำไม่ได้ เพราะรอบใน state ปิดแล้ว ถ้าฐานข้อมูลล่มจะลองใหม่เมื่อนาฬิกาปลุก */
  async settle() {
    const r = this.r, v = r.verdict; if (this.busy || !v) return; this.busy = true;
    try {
      r.until = Date.now() + 1e4; await this.save();
      for (const s of r.seats) {
        if (s.end) continue; const win = s.side === v.winner, foe = this.on(other(s.side));
        const { result } = r.free ? { result: { gem: 0, cash: 0, xp: 0, free: true } } : await change(this.env, s.id, x => K.versus.finish(x, { room: r.code, foe: foe.id, win, late: v.late, quit: v.quit === s.side, rank: this.stake(s, foe) }, Date.now()), undefined, record(this.env, s.id, this.entry(s, foe, v.n)))
          .catch(e => { if (e.code === 'session') return { result: { gem: 0, cash: 0, xp: 0 } }; throw e; });
        s.end = { n: v.n, winner: v.winner, why: v.why, quit: !!v.quit, gain: result };
      }
      r.stage = 'end'; r.until = Date.now() + REST; for (const s of r.seats) this.greet(s);
      if (!r.seats.some(s => this.online(s))) return await this.wipe();
      await this.save();
    } catch (e) { console.error(JSON.stringify({ message: 'settle failed', code: r.code, error: String(e?.stack || e) })); }
    finally { this.busy = false; }
  }
  async alarm() {
    const r = this.r, now = Date.now(); if (!r) return;
    if (this.busy) return void await this.ctx.storage.setAlarm(now + 1000);
    const lost = r.seats.filter(s => s.gone && now - s.gone >= GRACE).sort((a, b) => a.gone - b.gone)[0];
    if (r.stage === 'wait') { if (now >= r.until) return this.cancel('รอนานเกินไป ห้องปิดแล้ว'); if (r.ranked && r.seats.length === 1 && this.online(r.seats[0])) await this.seek(); }
    else if (r.stage === 'prep') { if (lost) return this.cancel(`${lost.name} หลุดการเชื่อมต่อ ไม่มีใครเสียแต้ม`); if (now >= r.until) { const slow = r.seats.find(s => !s.army); return this.cancel(`${slow ? slow.name : 'มีคน'} จัดทัพไม่ทัน ไม่มีใครเสียแต้ม`); } }
    else if (r.stage === 'battle') {
      if (r.verdict) { await this.settle(); return; }
      if (lost) return this.judge(lost, 'หลุดการเชื่อมต่อ');
      /* ครบเพดานเวลา */
      if (now >= r.until) { await this.judge(null); if (this.r && !r.verdict) { console.error(JSON.stringify({ message: 'battle never ended', code: r.code, setup: r.setup })); if (!r.free) for (const s of r.seats) { const foe = this.on(other(s.side)); await change(this.env, s.id, x => K.versus.draw(x, { army: names(s.army), room: r.code, rank: this.stake(s, foe) }, now), undefined, record(this.env, s.id, this.entry(s, foe, this.now()))).catch(() => {}); } return this.cancel(`การรบไม่จบตามเวลา ${r.ranked ? 'นับเป็นเสมอและ' : ''}คืนสัญญาให้ทั้งสองฝ่าย`); } return; }
    } else if (now >= r.until) return this.wipe();
    if (this.r) await this.save();
  }
}
