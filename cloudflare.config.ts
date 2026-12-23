import { bindings, defineConfig } from "cf/config";

// ไฟล์เกมเสิร์ฟเป็น static assets ตามรายการใน .assetsignore
// worker/index.js ทำงานเฉพาะ /api/* (บัญชีผู้เล่น ยอดเงิน แต้ม ตารางอันดับ)
export default defineConfig({
  worker: {
    name: "steel-onslaught",
    entrypoint: "./worker/index.js",
    compatibilityDate: "2026-12-22",
    assets: { runWorkerFirst: ["/api/*"] },
    observability: { enabled: true, traces: { enabled: true } },
    env: {
      DB: bindings.d1({ name: "steel-onslaught", id: "1469fb54-e78d-4e72-bc80-c39595c7842e" }),
      AUTH_LIMIT: bindings.rateLimit({ namespace: "734101", simple: { limit: 10, period: 60 } }),
      ACT_LIMIT: bindings.rateLimit({ namespace: "734102", simple: { limit: 90, period: 60 } }),
    },
  },
});
