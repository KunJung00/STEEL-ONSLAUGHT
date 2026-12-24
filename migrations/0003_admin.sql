-- หน้าผู้ดูแล  admin ให้สิทธิ์ได้ด้วยคำสั่งในฐานข้อมูลเท่านั้น ไม่มี API ที่แก้คอลัมน์นี้
-- banned_at = 0 คือใช้งานปกติ  ban_note แสดงให้ผู้เล่นเห็นตอนเข้าสู่ระบบ
ALTER TABLE players ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN banned_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN ban_note TEXT NOT NULL DEFAULT '';
CREATE INDEX players_created ON players (created_at);
CREATE INDEX matches_at ON matches (at);

-- เวลาที่ session นี้ใช้หน้าผู้ดูแลได้ถึง ต้องใส่รหัสผ่านที่หน้าผู้ดูแลจึงได้
ALTER TABLE sessions ADD COLUMN admin_until INTEGER NOT NULL DEFAULT 0;

-- ค่าของเกมที่ผู้ดูแลปรับ มีแถวเดียว  data เก็บเฉพาะค่าที่ต่างจากค่าเริ่มต้นใน js/live.js
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev INTEGER NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL
);
INSERT INTO settings (id, rev, data, at) VALUES (1, 0, '{}', 0);

-- ประวัติการแก้ไขของผู้ดูแล ห้ามใส่ชื่อผู้เล่นใน detail เพราะต้องหายไปเมื่อลบบัญชี
CREATE TABLE admin_log (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  admin_id INTEGER REFERENCES players (id) ON DELETE SET NULL,
  target_id INTEGER REFERENCES players (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX admin_log_target ON admin_log (target_id, id DESC);
CREATE INDEX admin_log_admin ON admin_log (admin_id);
