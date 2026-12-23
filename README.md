# STEEL ONSLAUGHT

ฐานทัพทะเลทราย: ต้นแบบเกมวางแผนการรบ 1v1 เล่นกับบอต

## เปิดเล่นในเครื่อง

ดับเบิลคลิก `index.html` ไม่ต้องติดตั้งอะไร และไม่ต้องต่ออินเทอร์เน็ต

## Deploy ขึ้น Cloudflare

ต้องมี Node.js 22.18 ขึ้นไป

```sh
npm install              # ครั้งแรก
npx cf auth login        # ครั้งแรก ถ้ายังไม่ได้ล็อกอิน
npm run check            # ตรวจโดยไม่อัปโหลด
npm run deploy           # ขึ้นเว็บจริง
```

เกมขึ้นเป็น Worker ชื่อ `steel-onslaught` ที่มีแต่ไฟล์ static เปลี่ยนชื่อได้ใน `cloudflare.config.ts`

`.assetsignore` ให้อัปโหลดเฉพาะ `index.html`, `sw.js`, `css/`, `js/`, `assets/sfx/` และ `assets/logo/` ถ้าเพิ่มโฟลเดอร์ที่เกมต้องใช้ ต้องเพิ่มในไฟล์นี้ด้วย

## โครงสร้าง

- `index.html` หน้าจอ
- `css/` หน้าตา: `tokens.css` (สี ฟอนต์ กรอบ), `components.css`, `screens.css`, `responsive.css` และ `fonts/`
- `js/sim.js` กติกาการรบ ค่าสถานะทหาร AI และแผนที่
- `js/game.js` ฉาก 3D ตัวละครพิกเซล กล้อง เสียง และการควบคุม
- `js/gacha-core.js`, `js/gacha-scene.js`, `js/gacha.js`, `css/gacha.css` ระบบสุ่มทหาร: กติกา ฉาก 3D หน้าจอ และหน้าตา
- `js/three.min.js` Three.js r128
- `sw.js` เก็บไฟล์ไว้เล่นออฟไลน์
- `steel_onslaught_maps/` ต้นฉบับผัง 16 แบบ `node tools/import-maps.mjs` นำเข้า `js/sim.js` (ไม่ขึ้นเว็บ)
- `tools/` สคริปต์นำเข้าผัง และ `balance.mjs` จำลองบอตสู้บอต (ไม่ขึ้นเว็บ)
- `tests/` ชุดทดสอบ รันด้วย `npm test`
- `cloudflare.config.ts`, `.assetsignore` การตั้งค่า deploy

## เอกสาร

- [feature.md](feature.md) เกมทำอะไรได้บ้าง และอะไรที่ยังไม่มี
- [spec.md](spec.md) กติกา ค่าตัวเลข และการทำงานภายใน
- [docs/assets.md](docs/assets.md) ของในฉาก แกลเลอรี และวิธีเพิ่มชนิดใหม่
- [docs/performance.md](docs/performance.md) ผลวัดเฟรมเรตและสมดุล
