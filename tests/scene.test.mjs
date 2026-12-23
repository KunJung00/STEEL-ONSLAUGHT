/* ตรวจฉากในส่วนที่ไม่ต้องใช้เบราว์เซอร์: ทะเบียน asset ครบทุกชนิด และความสูงพื้นตรงกับต้นทาง */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {code,SIZE,JSON_} from './helpers/maps.mjs';

const game=fs.readFileSync(new URL('../js/game.js',import.meta.url),'utf8'),cut=(a,b)=>{const i=game.indexOf(a),e=game.indexOf(b,i);assert.ok(i>=0&&e>i,`ไม่พบ ${a}`);return game.slice(i,e+b.length);};
const c=vm.createContext({console});
vm.runInContext(code+cut('const ASSETS=(()=>{','\n})();')+'let M;'+cut('function rng(','\n')+cut('function model(){','\n}')+cut('/* TERRAIN:START */','/* TERRAIN:END */')+';this.X={LAYOUT,MAPS,TYPES,setMap,PIECES,ASSETS,model,terrain,get MAP(){return MAP}};',c);
const X=c.X;
/* สามชนิดนี้ฉากไม่ได้วาดเอง game.js วาดเป็นธงฝ่าย เป้าหมาย และรถคุ้มกันที่ขยับได้ */
const DRAWN=new Set(['flagpole','objective','vehicle']);
test('ทุกชนิดในผังมีในทะเบียน asset ใช้กับแผนที่นั้นได้ และการชนตรงกับที่ประกาศ',()=>{
 for(const id in SIZE)for(const k in JSON_){X.setMap(id,k);for(const o of X.MAP.items){if(DRAWN.has(o.t))continue;const a=X.ASSETS[o.t];assert.ok(a,o.t);assert.equal(a.id,o.t);assert.ok(a.mapCompatibility.includes(id),`${o.t} ใน ${id}`);if(o.b!=='N')assert.ok(a.collisionProfile.includes(o.b[0]),`${o.t} ใน ${id}`);}}
});
test('ไม่มี asset ในทะเบียนที่ไม่ถูกใช้ในผัง',()=>{
 const used=new Set();for(const id in SIZE)for(const k in JSON_){X.setMap(id,k);for(const o of X.MAP.items)used.add(o.t);}
 assert.deepEqual(Object.keys(X.ASSETS).filter(k=>!used.has(k)&&!X.ASSETS[k].tags.includes('backdrop')),[]);
});
for(const id of['desert','forest'])for(const k in JSON_)test(`ความสูงพื้นตรงกับไฟล์ต้นทาง: ${id} ${k}`,()=>{
 /* เทียบก่อนปรับสมดุล: หลุมระเบิดเลือกที่ว่างจากตำแหน่งสิ่งของ */
 const q=X.LAYOUT[id][k],fix=q.fix;delete q.fix;X.setMap('city','cap');X.setMap(id,k);const t=X.terrain(X.model());if(fix)q.fix=fix;X.setMap('city','cap');
 const j=JSON.parse(fs.readFileSync(new URL(`../steel_onslaught_maps/maps/${id}_${JSON_[k]}.json`,import.meta.url),'utf8')).terrain;
 assert.deepEqual([t.nx,t.ny,t.c,t.pad],[j.nx,j.ny,j.cell,j.pad]);let m=0;j.heights.forEach((h,i)=>{m=Math.max(m,Math.abs(h-t.g[i]));});assert.ok(m<.02,`ต่างสูงสุด ${m} ม.`);
});
