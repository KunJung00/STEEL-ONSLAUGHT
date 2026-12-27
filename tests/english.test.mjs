/* ข้อความไทยทุกข้อความที่ผู้เล่นเห็นต้องมีคำแปลใน js/en.js */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {strings,html} from './helpers/thai.mjs';
await import('../js/en.js');

const EN=globalThis.EN,root=new URL('../',import.meta.url),read=f=>fs.readFileSync(new URL(f,root),'utf8');
/* หน้าผู้ดูแลกับข้อความถึงทีมงานเป็นไทยอย่างเดียว  ชื่อปุ่มสลับภาษาตั้งใจไม่แปล */
const STAFF=['js/admin.js','js/live.js','js/en.js','js/i18n.js','js/three.min.js','worker/admin.js','worker/notify.js'],KEEP=['ไทย','เปลี่ยนเป็นภาษาไทย'];
test('ข้อความในเกมและจากเซิร์ฟเวอร์มีคำแปลอังกฤษครบ',()=>{
 const files=['js','worker'].flatMap(d=>fs.readdirSync(new URL(d,root)).filter(f=>f.endsWith('.js')).map(f=>`${d}/${f}`)).filter(f=>!STAFF.includes(f)),miss=[];
 for(const f of files)for(const t of strings(read(f)))if(!Object.hasOwn(EN,t)&&!KEEP.includes(t))miss.push(`${f}: ${t}`);
 for(const t of html(read('index.html')))if(!Object.hasOwn(EN,t))miss.push('index.html: '+t);
 assert.deepEqual(miss,[]);
});
test('คำแปลมีค่าที่แทรกครบ และไม่มีภาษาไทยหลงเหลือ',()=>{
 const ids=s=>[...new Set([...s.matchAll(/\{(\d+)[}|]/g)].map(m=>m[1]))].sort().join();
 for(const[k,v]of Object.entries(EN)){assert.equal(ids(v),ids(k),k);assert.ok(v&&!/[ก-๙]/.test(v),k);}
});
/* โหลด i18n.js โดยไม่มีเบราว์เซอร์จริง */
const boot=(search,languages=['en-US'],zone='America/New_York')=>{
 class El{closest(){return null;}}class Nd{get textContent(){return'';}set textContent(v){}}class Cv{fillText(){}measureText(){}}
 const saved={},c=vm.createContext({URL,URLSearchParams,Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:zone})})},location:{search},navigator:{languages},localStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v},Node:Nd,Element:El,CanvasRenderingContext2D:Cv,MutationObserver:class{observe(){}},document:{documentElement:{},body:{nodeType:0}}});
 vm.runInContext(read('js/en.js')+read('js/i18n.js'),c);return c.I18n;
};
test('เลือกภาษา: ลิงก์มาก่อน คนไทยได้ไทย นอกนั้นได้อังกฤษ',()=>{
 assert.equal(boot('').lang,'en');assert.equal(boot('',['th-TH']).lang,'th');assert.equal(boot('',['en-US'],'Asia/Bangkok').lang,'th');
 assert.equal(boot('?lang=en',['th']).lang,'en');assert.equal(boot('?lang=th').lang,'th');assert.equal(boot('',['th']).t('เล่น'),'เล่น');
});
test('แปลข้อความที่มีค่าแทรก ข้อความซ้อน และข้อความที่โค้ดต่อกันเอง',()=>{
 const{t}=boot('?lang=en');
 for(const[a,b]of[['เล่น','Play'],[' เล่น ',' Play '],['อีก 1 นัด','1 more match'],['อีก 5 นัด','5 more matches'],['เหลือ 24 วัน 22 ชม.','24d 22h left'],['เหลือเวลา: 10 วัน 3 ชม.','Left: 10d 3h'],['ภารกิจสำเร็จ: รายงานตัวประจำวัน','Mission complete: Daily check-in'],['Mon · อีก 2 นาที','Mon · 2m left'],['บุก 3 · ตรึง 2','Attack 3 · Hold 2'],['สมชาย จัดทัพเสร็จแล้ว','สมชาย is ready'],['ชื่อที่ไม่รู้จัก','ชื่อที่ไม่รู้จัก']])assert.equal(t(a),b);
});
