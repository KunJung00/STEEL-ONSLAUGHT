import { defineConfig } from "cf/config";

// เว็บ static ล้วน ไม่มีโค้ดฝั่งเซิร์ฟเวอร์ จึงไม่มี entrypoint
// ไฟล์ที่จะอัปโหลดกำหนดไว้ใน .assetsignore
export default defineConfig({
  worker: {
    name: "steel-onslaught",
    compatibilityDate: "2026-12-22",
  },
});
