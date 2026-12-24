/* ตัวปรับความละเอียดอัตโนมัติ (pace ใน js/game.js) กับเครื่องจำลองหลายแบบ */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../js/game.js',import.meta.url),'utf8'),i=src.indexOf('const pace=(()=>{'),code=src.slice(i,src.indexOf('\n})();',i)+6);
/* f(ความละเอียด, เวลา) = วินาทีต่อเฟรม คืนตัวควบคุมหลังเล่นครบ sec วินาที */
function play(f,{sec=60,ratio=2,res='auto'}={}){
 const pace=new Function('SET','document','renderer','pipeline',code+';return pace')({res},{hidden:false},{getPixelRatio:()=>ratio},{scale(){}});
 for(let t=0;t<sec;){const d=f(pace.scale(),t);pace.step(d);t+=d;}return pace;
}
test('เครื่องลื่นอยู่แล้วไม่ลดความละเอียด',()=>{assert.equal(play(()=>1/60).scale(),1);assert.equal(play(()=>1/120).scale(),1);});
test('การ์ดจอไม่ไหวจะลดความละเอียดจนลื่น',()=>{const f=k=>Math.max(1/60,.003+.022*k*k),k=play(f,{sec:10}).scale();assert.ok(k<1);assert.ok(f(k)<1/54);});
test('ลดแล้วไม่เร็วขึ้น (จำกัด 30 เฟรม) จะคืนความละเอียดเต็ม',()=>{const p=play(()=>1/30,{sec:18});assert.equal(p.scale(),1);assert.ok(p.idle());});
test('เครื่องกลับมาลื่นแล้วเพิ่มความละเอียดกลับ',()=>assert.equal(play((k,t)=>t<20?.003+.03*k*k:1/60,{sec:120}).scale(),1));
test('ผู้เล่นเลือกความละเอียดเองแล้วไม่ปรับให้',()=>assert.equal(play(()=>.05,{res:'100'}).scale(),1));
