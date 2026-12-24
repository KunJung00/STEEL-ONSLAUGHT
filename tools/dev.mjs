/* เปิดเกมพร้อมเซิร์ฟเวอร์บัญชีในเครื่อง: npm run dev [-- พอร์ต ชื่อบัญชีที่จะให้เป็นผู้ดูแล]
   ใช้ workerd ตัวเดียวกับของจริง ฐานข้อมูลอยู่ที่ .cloudflare/state ไม่แตะข้อมูลบนเว็บ */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {loadAndParseConfig} from '@cloudflare/config';
import {root,modules} from './build.mjs';

/* persist = โฟลเดอร์ฐานข้อมูล ไม่ใส่คือเก็บในหน่วยความจำ (ใช้ในชุดทดสอบ) */
export async function serve({port=0,persist,assets=true,limits=true,vars={}}={}){
 const {config:{worker:w}}=await loadAndParseConfig(path.join(root,'cloudflare.config.ts'),{isPreview:false,mode:undefined});
 const of=type=>Object.entries(w.env).filter(([,b])=>b.type===type);
 const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port,compatibilityDate:w.compatibilityDate,modulesRoot:root,...(persist?{resourcePersistencePath:persist}:{}),
  modules:[...modules(path.resolve(root,w.entrypoint))].map(f=>({type:'ESModule',path:path.join(root,f)})),
  d1Databases:Object.fromEntries(of('d1').map(([k,b])=>[k,b.name])),
  durableObjects:Object.fromEntries(Object.entries(w.exports).filter(([,e])=>e.type==='durable-object').map(([k])=>[k,{className:k,useSQLite:true}])),
  /* เติมเพชรในเครื่องเป็น sandbox เสมอ ใส่ STRIPE_KEY (คีย์ทดสอบ) กับ STRIPE_WEBHOOK_SECRET ในสภาพแวดล้อมเพื่อลองกับ Stripe จริง */
  bindings:{TOPUP_MODE:'sandbox',...vars},
  ratelimits:Object.fromEntries(of('rate-limit').map(([k,b])=>[k,{namespace_id:b.namespace,simple:limits?b.simple:{...b.simple,limit:1e6}}])),
  ...(assets?{assets:{directory:root,run_worker_first:w.assets.runWorkerFirst,routerConfig:{has_user_worker:true}}}:{})}));
 const url=await mf.ready,db=await mf.getD1Database('DB'),dir=path.join(root,'migrations');
 await db.prepare('CREATE TABLE IF NOT EXISTS dev_migrations (name TEXT PRIMARY KEY)').run();const done=new Set((await db.prepare('SELECT name FROM dev_migrations').all()).results.map(r=>r.name));
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())if(!done.has(f))await db.batch([...fs.readFileSync(path.join(dir,f),'utf8').replace(/--.*$/gm,'').split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)),db.prepare('INSERT INTO dev_migrations VALUES (?)').bind(f)]);
 return{mf,db,url};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const{url,db}=await serve({port:+(process.argv[2]||8788),persist:path.join(root,'.cloudflare/state'),vars:Object.fromEntries(['STRIPE_KEY','STRIPE_WEBHOOK_SECRET','DISCORD_WEBHOOK'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))});console.log(`เปิด http://localhost:${url.port}  แก้ js/ css/ แล้วโหลดหน้าใหม่ได้เลย แก้ worker/ ต้องเปิดคำสั่งนี้ใหม่`);
 const name=process.argv[3];if(name){const r=await db.prepare('UPDATE players SET admin=1 WHERE name_key=?').bind(name.normalize('NFC').toLowerCase()).run();console.log(r.meta.changes?`${name} เป็นผู้ดูแลแล้ว เปิด http://localhost:${url.port}/admin`:`ไม่พบบัญชี ${name} สมัครในเกมก่อนแล้วเปิดคำสั่งนี้ใหม่`);}
}
