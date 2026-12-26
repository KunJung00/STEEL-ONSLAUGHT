# STEEL ONSLAUGHT

ฐานทัพทะเลทราย: ต้นแบบเกมวางแผนการรบ 1v1 เล่นกับบอตหรือกับคน

## เปิดเล่นในเครื่อง

ดับเบิลคลิก `index.html` ไม่ต้องติดตั้งอะไร และไม่ต้องต่ออินเทอร์เน็ต (เล่นแบบแขก)

ถ้าจะลองระบบบัญชีหรือเล่นกับคน ให้รัน `npm install` แล้ว `npm run dev` และเปิด http://localhost:8788 เล่นกับคนให้เปิดอีกหน้าต่างแบบไม่ระบุตัวตนแล้วใช้คนละบัญชี ฐานข้อมูลเป็นของจำลองในเครื่อง

## Deploy ขึ้น Cloudflare

ต้องมี Node.js 22.18 ขึ้นไป

```sh
npm install              # ครั้งแรก
npx cf auth login        # ครั้งแรก ถ้ายังไม่ได้ล็อกอิน
npm run check            # ตรวจโดยไม่อัปโหลด
npm run deploy           # ขึ้นเว็บจริง
```

ฐานข้อมูลบัญชีคือ D1 ชื่อ `steel-onslaught` สร้างไว้แล้ว id อยู่ใน `cloudflare.config.ts` ถ้าเพิ่มไฟล์ใน `migrations/` ให้รันคำสั่งนี้ก่อน deploy

```sh
npx cf d1 migrations apply <id>
```

### เปิดร้านเติมเพชร

ร้านปิดอยู่จนกว่าจะทำครบทุกข้อ ในเครื่อง `npm run dev` ใช้ระบบจ่ายเงินจำลอง ไม่ต้องตั้งค่า

1. ใช้ `migrations/0004_topup.sql` และ `0005_support.sql` กับฐานข้อมูลจริงตามคำสั่งข้างบน ต้องทำก่อน deploy
2. deploy แล้วสร้าง webhook ใน Stripe ชี้ไปที่ `https://steel-onslaught.kunjung.workers.dev/api/topup/hook` เลือก event `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded` และ `charge.dispute.closed`
3. ตั้ง secret สองตัวใน Cloudflare dashboard ของ Worker นี้ (Settings → Variables and Secrets): `STRIPE_KEY` (คีย์จริง `sk_live_` หรือ `rk_live_`) และ `STRIPE_WEBHOOK_SECRET` (`whsec_`) ห้ามใส่ลงใน repo
4. ทดลองซื้อแพ็กเล็กสุดแล้วคืนเงินใน Stripe เพชรต้องเข้าแล้วถูกหักออก

ทดสอบกับ Stripe โหมดทดสอบในเครื่อง: ตั้งตัวแปร `STRIPE_KEY` (`sk_test_`) และ `STRIPE_WEBHOOK_SECRET` ใน shell ก่อนรัน `npm run dev`

### แจ้งเตือนทาง Discord

แจ้งเมื่อมีเรื่องใหม่ใน "ติดต่อเรา" และเมื่อการจ่ายเงินผิดปกติ ข้อความมีชื่อในเกมและเลขรายการซื้อ จึงต้องใช้ห้องส่วนตัว ไม่ตั้งก็ใช้แชตได้ตามปกติ

1. ใน Discord เปิดการตั้งค่าของห้องส่วนตัวสำหรับทีมงาน → Integrations → Webhooks → New Webhook แล้วคัดลอก URL
2. ใส่เป็น secret ชื่อ `DISCORD_WEBHOOK` ใน Cloudflare dashboard ของ Worker นี้ (Settings → Variables and Secrets) ใครมี URL นี้โพสต์ในห้องได้ จึงห้ามใส่ลงใน repo
3. เปิด `/admin` → ติดต่อเรา → ทดสอบแจ้งเตือน

### หน้าผู้ดูแล

อยู่ที่ `/admin` ให้สิทธิ์บัญชีเกมที่สมัครแล้วด้วยคำสั่งนี้ (ชื่อเป็นตัวพิมพ์เล็ก) เปลี่ยนเป็น `admin = 0` เพื่อถอนสิทธิ์

```sh
npx cf d1 query <id> --sql "UPDATE players SET admin = 1 WHERE name_key = 'ชื่อบัญชี'"
```

ในเครื่อง ใช้ `npm run dev -- 8788 ชื่อบัญชี` แล้วเปิด http://localhost:8788/admin

เกมขึ้นเป็น Worker ชื่อ `steel-onslaught` ตั้งค่าใน `cloudflare.config.ts`

`.assetsignore` ให้อัปโหลดเฉพาะ `index.html`, `admin.html`, `about.html`, `en.html`, `robots.txt`, `sitemap.xml`, `llms.txt`, `google9f62742d294df1a5.html`, `_redirects`, `sw.js`, `_headers` (หัวข้อความปลอดภัย), `css/`, `js/`, `assets/sfx/`, `assets/logo/` และ `assets/shots/` ถ้าเพิ่มโฟลเดอร์ที่เกมต้องใช้ ต้องเพิ่มในไฟล์นี้ด้วย

## โครงสร้าง

- `index.html` หน้าจอ
- `css/` หน้าตา: `tokens.css` (สี ฟอนต์ กรอบ), `components.css`, `screens.css`, `responsive.css` และ `fonts/`
- `js/sim.js` กติกาการรบ ค่าสถานะทหาร AI และแผนที่
- `js/game.js` ฉาก 3D ตัวละครพิกเซล กล้อง เสียง และการควบคุม
- `js/gacha-core.js`, `js/gacha-scene.js`, `js/gacha.js`, `css/gacha.css` ระบบสุ่มทหาร: กติกา ฉาก 3D หน้าจอ และหน้าตา
- `js/topup-core.js`, `js/topup.js`, `css/topup.css`, `worker/topup.js`, `worker/pay.js` เติมเพชร: กติกา หน้าจอ คำสั่งซื้อ และตัวเชื่อมผู้ให้บริการชำระเงิน
- `js/social-core.js`, `js/social.js`, `css/social.css`, `worker/social.js` เพื่อนและแชต
- `js/pass.js`, `css/pass.css` หน้า Battle Pass
- `worker/rescue.js` กู้บัญชีเมื่อทำทั้งสองรหัสหาย
- `js/support-core.js`, `js/support.js`, `css/support.css`, `worker/support.js`, `worker/notify.js` ติดต่อเรา: แชตแจ้งปัญหา และแจ้งเตือนทาง Discord
- `js/account.js`, `js/account-ui.js`, `css/account.css` บัญชี เงิน เลเวล และสัญญา
- `js/menu.js`, `js/lobby.js`, `css/menu.css` เมนูหลักและฉากฐานทัพ
- `js/rank-core.js`, `js/rank-ui.js`, `js/rank-art.js`, `js/rank-scene.js`, `css/rank.css` แรงค์: กติกา หน้าจอ ตรายศ และฉากเลื่อนยศ
- `js/tutorial.js`, `css/tutorial.css` ฝึกเล่นทีละขั้น
- `js/online.js`, `worker/room.js` เล่นกับคน: ฝั่งเกม และห้องกับการจับคู่บนเซิร์ฟเวอร์
- `js/live.js` ค่าของเกมที่ผู้ดูแลปรับได้
- `admin.html`, `js/admin.js`, `css/admin.css`, `worker/admin.js` หน้าผู้ดูแลและ API
- `worker/index.js`, `worker/store.js`, `migrations/` API และฐานข้อมูลของบัญชี
- `js/three.min.js` Three.js r128
- `sw.js` เก็บไฟล์ไว้เล่นออฟไลน์
- `steel_onslaught_maps/` ต้นฉบับผัง 16 แบบ `node tools/import-maps.mjs` นำเข้า `js/sim.js` (ไม่ขึ้นเว็บ)
- `tools/` สคริปต์นำเข้าผัง `balance.mjs` จำลองบอตสู้บอต `build.mjs` เตรียมไฟล์ deploy และ `dev.mjs` เซิร์ฟเวอร์ในเครื่อง (ไม่ขึ้นเว็บ)
- `tests/` ชุดทดสอบ รันด้วย `npm test`
- `cloudflare.config.ts`, `.assetsignore` การตั้งค่า deploy

## เอกสาร

- [feature.md](feature.md) เกมทำอะไรได้บ้าง และอะไรที่ยังไม่มี
- [spec.md](spec.md) กติกา ค่าตัวเลข และการทำงานภายใน
- [docs/assets.md](docs/assets.md) ของในฉาก แกลเลอรี และวิธีเพิ่มชนิดใหม่
- [docs/performance.md](docs/performance.md) ผลวัดเฟรมเรตและสมดุล
