/* หน้าและไฟล์สำหรับเครื่องมือค้นหาต้องชี้หากันถูกและไม่มีลิงก์เสีย */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),SITE='https://steel-onslaught.kunjung.workers.dev/';
const PAGES={'index.html':'','about.html':'about','en.html':'en'};
test('ทุกหน้ามีชื่อ คำอธิบาย canonical และอยู่ใน sitemap',()=>{
 const map=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.deepEqual(map.sort(),Object.values(PAGES).map(p=>SITE+p).sort());
 for(const[f,p]of Object.entries(PAGES)){
  const h=read(f);assert.match(h,/<title>[^<]{20,70}<\/title>/,f);assert.match(h,/<meta name="description" content="[^"]{70,170}">/,f);assert.ok(h.includes(`<link rel="canonical" href="${SITE+p}">`),f);assert.ok(!/name="robots" content="[^"]*noindex/.test(h),f);
  for(const m of h.matchAll(/(?:src|href)="((?:assets|css)\/[^"]+|[a-z]+\.html)"|content="https:\/\/steel-onslaught\.kunjung\.workers\.dev\/(assets\/[^"]+)"/g))assert.ok(fs.existsSync(new URL('../'+(m[1]||m[2]),import.meta.url)),f+': '+(m[1]||m[2]));
 }
 assert.ok(read('robots.txt').includes(`Sitemap: ${SITE}sitemap.xml`));assert.match(read('admin.html'),/noindex/);
});
test('ข้อมูล JSON-LD อ่านได้และภาพมีจริง',()=>{
 const g=JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(read('index.html'))[1])['@graph'].find(x=>x['@type'].includes('VideoGame'));
 assert.equal(g.url,SITE);for(const i of g.image)assert.ok(fs.existsSync(new URL('../'+i.slice(SITE.length),import.meta.url)),i);
});
test('จำนวนทหารในหน้าเกี่ยวกับเกมตรงกับเกม',async()=>{
 await import('../js/sim.js');for(const f of['about.html','en.html','llms.txt'])assert.ok(read(f).includes(String(globalThis.UNITS.length)),f);
});
