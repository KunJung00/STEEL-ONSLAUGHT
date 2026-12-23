-- ระบบแรงค์  คอลัมน์ pts เดิมไม่ได้ใช้แล้ว เก็บค่าสุดท้ายไว้เป็นข้อมูลสำรอง
-- look และ region คัดลอกจาก state เพื่อแสดงในตารางอันดับ
ALTER TABLE players ADD COLUMN look TEXT NOT NULL DEFAULT '{}';
ALTER TABLE players ADD COLUMN region TEXT NOT NULL DEFAULT '';

-- ผลของแต่ละฤดูกาล มีเฉพาะผู้เล่นที่จัดอันดับครบแล้ว
CREATE TABLE rank_seasons (
  season INTEGER NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  rp INTEGER NOT NULL,
  wins INTEGER NOT NULL,
  losses INTEGER NOT NULL,
  draws INTEGER NOT NULL,
  PRIMARY KEY (season, player_id)
) WITHOUT ROWID;
CREATE INDEX rank_seasons_top ON rank_seasons (season, rp DESC, player_id);

-- ประวัตินัดจัดอันดับ หนึ่งแถวต่อผู้เล่นต่อนัด  foe_id เป็น NULL เมื่อคู่ต่อสู้ลบบัญชี  team = เผ่าที่ใช้ (mix = ผสม)
CREATE TABLE matches (
  id INTEGER PRIMARY KEY,
  room TEXT NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  foe_id INTEGER REFERENCES players (id) ON DELETE SET NULL,
  season INTEGER NOT NULL,
  at INTEGER NOT NULL,
  result TEXT NOT NULL,
  secs INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  placing INTEGER NOT NULL,
  team TEXT NOT NULL,
  map TEXT NOT NULL,
  UNIQUE (player_id, room)
);
CREATE INDEX matches_player ON matches (player_id, id DESC);
CREATE INDEX matches_foe ON matches (foe_id);

-- เพื่อนที่ผู้เล่นเพิ่มเอง ใช้กับตารางอันดับเพื่อน
CREATE TABLE friends (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  friend_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  PRIMARY KEY (player_id, friend_id)
) WITHOUT ROWID;
CREATE INDEX friends_friend ON friends (friend_id);
