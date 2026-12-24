-- ติดต่อเรา: ผู้เล่นหนึ่งคนมีแชตกับทีมงานหนึ่งเส้น  ลบบัญชีแล้วข้อความหายไปด้วย
-- status: wait (รอทีมงานตอบ), answered (ตอบแล้ว), closed (ปิดเรื่อง ผู้เล่นพิมพ์ใหม่จะกลับเป็น wait)
-- last = ข้อความล่าสุด  seen = ข้อความล่าสุดที่ผู้เล่นเปิดอ่านแล้ว
CREATE TABLE support (
  player_id INTEGER PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('wait', 'answered', 'closed')),
  at INTEGER NOT NULL,
  last INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX support_status ON support (status, at);

-- nonce กันข้อความซ้ำเมื่อเน็ตหลุดแล้วส่งใหม่  order_id = เลขรายการเติมเพชรที่ผู้เล่นเลือกแนบ
CREATE TABLE support_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  staff INTEGER NOT NULL,
  topic TEXT NOT NULL,
  order_id TEXT,
  text TEXT NOT NULL,
  nonce TEXT NOT NULL,
  UNIQUE (player_id, nonce)
);
CREATE INDEX support_messages_player ON support_messages (player_id, id);
