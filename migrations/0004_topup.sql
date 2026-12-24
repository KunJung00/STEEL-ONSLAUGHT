-- เติมเพชรด้วยเงินจริง  หนึ่งแถวต่อหนึ่งคำสั่งซื้อ ราคาและจำนวนเพชรคัดลอกจากค่าของเกมตอนสั่งซื้อและแก้ไม่ได้
-- status: open (รอจ่าย) → paid (ยืนยันแล้ว ยังไม่ส่งเพชร) → done (ส่งแล้ว) → refunded
--         open → cancelled, expired, failed, review (จ่ายแล้วแต่ยอดไม่ตรง ต้องให้คนตรวจ)
-- ลบบัญชีแล้วแถวยังอยู่เป็นหลักฐานการเงิน แต่ player_id เป็น NULL
CREATE TABLE purchases (
  id TEXT PRIMARY KEY,
  player_id INTEGER REFERENCES players (id) ON DELETE SET NULL,
  nonce TEXT NOT NULL,
  at INTEGER NOT NULL,
  pack TEXT NOT NULL,
  name TEXT NOT NULL,
  gem INTEGER NOT NULL,
  bonus INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  provider TEXT NOT NULL,
  live INTEGER NOT NULL,
  minor INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  session TEXT UNIQUE,
  url TEXT,
  payment TEXT,
  status TEXT NOT NULL CHECK (status IN ('open', 'paid', 'done', 'cancelled', 'expired', 'failed', 'review', 'refunded')),
  UNIQUE (player_id, nonce)
);
CREATE INDEX purchases_player ON purchases (player_id, at DESC);
CREATE INDEX purchases_payment ON purchases (payment);
-- ค้างจ่ายได้ทีละรายการ กดซ้ำหรือเปิดหลายแท็บจึงไม่ได้หลายใบ
CREATE UNIQUE INDEX purchases_open ON purchases (player_id) WHERE status = 'open';

-- ทุกครั้งที่สถานะเปลี่ยน เพิ่มได้อย่างเดียว
CREATE TABLE purchase_events (
  id INTEGER PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases (id),
  at INTEGER NOT NULL,
  status TEXT NOT NULL,
  source TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX purchase_events_purchase ON purchase_events (purchase_id, id);

-- อายุ ผู้ปกครอง และวงเงินของผู้ซื้อ  guard = แฮชของรหัสผู้ปกครอง
CREATE TABLE buyers (
  player_id INTEGER PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
  birth TEXT NOT NULL,
  at INTEGER NOT NULL,
  guard_salt TEXT,
  guard TEXT,
  guard_at INTEGER,
  cap INTEGER,
  next_cap INTEGER,
  next_at INTEGER
);

CREATE TRIGGER purchases_fixed BEFORE UPDATE OF id, nonce, at, pack, name, gem, bonus, amount, currency, provider, live, minor ON purchases BEGIN SELECT RAISE(ABORT, 'purchase is immutable'); END;
CREATE TRIGGER purchases_keep BEFORE DELETE ON purchases BEGIN SELECT RAISE(ABORT, 'purchase is immutable'); END;
CREATE TRIGGER purchases_once BEFORE UPDATE OF status ON purchases WHEN OLD.status = 'refunded' OR (OLD.status = 'done' AND NEW.status <> 'refunded') BEGIN SELECT RAISE(ABORT, 'purchase is settled'); END;
CREATE TRIGGER purchase_events_fixed BEFORE UPDATE ON purchase_events BEGIN SELECT RAISE(ABORT, 'event is immutable'); END;
CREATE TRIGGER purchase_events_keep BEFORE DELETE ON purchase_events BEGIN SELECT RAISE(ABORT, 'event is immutable'); END;
