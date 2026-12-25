-- เพื่อนสองฝ่าย: ตาราง friends เก็บเป็นคู่เสมอ (ก,ข) กับ (ข,ก)  คำขอที่ยังไม่ตอบอยู่ใน friend_requests
CREATE TABLE friend_requests (
  from_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (from_id, to_id)
) WITHOUT ROWID;
CREATE INDEX friend_requests_to ON friend_requests (to_id, at);

-- เพื่อนแบบเดิมที่เพิ่มฝ่ายเดียวกลายเป็นคำขอ คนที่เพิ่มกันทั้งสองฝ่ายอยู่แล้วเป็นเพื่อนต่อ
INSERT INTO friend_requests (from_id, to_id, at)
  SELECT f.player_id, f.friend_id, 0 FROM friends f WHERE NOT EXISTS (SELECT 1 FROM friends b WHERE b.player_id = f.friend_id AND b.friend_id = f.player_id);
DELETE FROM friends WHERE EXISTS (SELECT 1 FROM friend_requests r WHERE r.from_id = friends.player_id AND r.to_id = friends.friend_id);

-- บล็อก: คนที่ถูกบล็อกส่งคำขอหรือข้อความมาไม่ได้
CREATE TABLE blocks (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  target_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (player_id, target_id)
) WITHOUT ROWID;
CREATE INDEX blocks_target ON blocks (target_id);

-- แชตระหว่างเพื่อน  nonce กันข้อความซ้ำเมื่อเน็ตหลุดแล้วส่งใหม่  ข้อความเก่าลบตามอายุใน js/social-core.js
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  text TEXT NOT NULL,
  nonce TEXT NOT NULL,
  UNIQUE (from_id, nonce)
);
CREATE INDEX messages_pair ON messages (from_id, to_id, id);
CREATE INDEX messages_to ON messages (to_id, from_id, id);
CREATE INDEX messages_at ON messages (at);

-- ข้อความล่าสุดที่ player_id อ่านแล้วในแชตกับ friend_id
CREATE TABLE chat_reads (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  friend_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  seen INTEGER NOT NULL,
  PRIMARY KEY (player_id, friend_id)
) WITHOUT ROWID;
CREATE INDEX chat_reads_friend ON chat_reads (friend_id);

-- ผู้เล่นรายงานแชต  text = สำเนาข้อความล่าสุดของคนที่ถูกรายงาน ทีมงานเห็นเฉพาะส่วนนี้ ไม่เห็นแชตอื่น
CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  from_id INTEGER REFERENCES players (id) ON DELETE SET NULL,
  target_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  closed_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX reports_open ON reports (closed_at, at);
CREATE INDEX reports_target ON reports (target_id);
CREATE INDEX reports_from ON reports (from_id);

-- คำขอกู้บัญชีเมื่อทำทั้งรหัสผ่านและรหัสกู้คืนหาย  ticket = แฮชของเลขติดตามที่ผู้ขอถืออยู่  pass = รหัสผ่านใหม่ที่แฮชแล้ว
-- status: wait (รอทีมงาน) → approved (อนุมัติ รอถึง ready_at) → done (ผู้ขอมาเปลี่ยนรหัสแล้ว)
--         wait หรือ approved → rejected (ทีมงานปฏิเสธ), cancelled (เจ้าของที่ล็อกอินอยู่กดยกเลิก)
-- known = 1 เมื่อส่งจากเครื่องที่ล็อกอินบัญชีนั้นอยู่
CREATE TABLE recoveries (
  id INTEGER PRIMARY KEY,
  ticket TEXT NOT NULL UNIQUE,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('wait', 'approved', 'done', 'rejected', 'cancelled')),
  salt TEXT NOT NULL,
  pass TEXT NOT NULL,
  proof TEXT NOT NULL,
  known INTEGER NOT NULL,
  ready_at INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX recoveries_player ON recoveries (player_id, status);
CREATE INDEX recoveries_status ON recoveries (status, at);
