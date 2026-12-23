-- บัญชีผู้เล่น  state = ข้อมูลเกมทั้งก้อนรูปแบบเดียวกับ GachaCore  rev กันการเขียนทับเมื่อมีสองคำสั่งพร้อมกัน
-- pts คัดลอกจาก state เพื่อจัดอันดับ
CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  pass TEXT NOT NULL,
  recovery TEXT NOT NULL,
  state TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0,
  pts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX players_pts ON players (pts DESC, id);

-- เก็บเฉพาะค่าแฮชของ token
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_player ON sessions (player_id);
CREATE INDEX sessions_expiry ON sessions (expires_at);
