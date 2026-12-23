/* นำผังจาก steel_onslaught_maps/ เข้า js/sim.js: node tools/import-maps.mjs
   ยึดพิกัดใน maps/*.json และอ่านความสูงตึก (h) จาก src/data.js เพราะ JSON ไม่ได้ส่งออกมา
   ชิ้น = [ชนิด, x, y, กว้าง, ลึก, มุม, การกีดขวาง, seed ของภาพ, ความสูงตึก, ป้าย]  การกีดขวาง: W C T หรือ N, ชิ้น evo เป็น WC หรือ WX
   การปรับที่ต่างจากต้นทางอยู่ใน tools/map-overrides.json [{map, mission, id, type, set:{x,y,r,blocks}, why}] ไม่แก้ไฟล์ต้นทาง */
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url)),dir=root+'steel_onslaught_maps/';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(dir+'src/data.js','utf8')+';this.build=build;',ctx);
const KEY={cap:'capture',base:'base',destroy:'destroy',escort:'escort'},CODE={WALLS:'W',COVER:'C',WATER:'T'};
const FIX=JSON.parse(fs.readFileSync(root+'tools/map-overrides.json','utf8'));
const xy=p=>[p.x,p.y],out={};
/* ชิ้นที่ปรับ เก็บทั้งชิ้นตามลำดับใน items ของภารกิจนั้น */
function fixes(id,k,j){const L=FIX.filter(f=>f.map===id&&f.mission===KEY[k]).map(f=>{const i=j.items.find(i=>i.id===f.id);if(!i||i.type!==f.type)throw new Error(`override ${id} ${k} ${f.id}: ชนิดไม่ตรง`);
 const n=j.items.indexOf(i),q=JSON.parse(all_[k].items[n]);for(const[a,b]of[['x',1],['y',2],['r',5]])if(a in f.set)q[b]=f.set[a];if('blocks'in f.set)q[6]=CODE[f.set.blocks]+q[6].slice(1);return`${n}:${JSON.stringify(q)}`;});return L.length?`,fix:{${L}}`:'';}
let all_;
for(const id of['desert','city','forest','port']){
 const M={},all=all_={};
 for(const k in KEY){
  const j=JSON.parse(fs.readFileSync(`${dir}maps/${id}_${KEY[k]}.json`,'utf8')),b=ctx.build(id,KEY[k]);
  if(b.items.length!==j.items.length)throw new Error(`${id} ${k}: src/data.js ไม่ตรงกับ JSON`);
  all[k]={j,items:j.items.map((i,n)=>{const h=b.items[n].h;if(b.items[n].t!==i.type)throw new Error(`${id} ${k} ชิ้น ${n}`);
   const q=[i.type,i.x,i.y,i.w,i.d,i.r,'after80s'in i?'W'+(i.after80s?CODE[i.after80s]:'X'):CODE[i.blocks]||'N',i.preview.seed];if(h||i.label)q.push(h||0);if(i.label)q.push(i.label);return JSON.stringify(q);})};
 }
 /* ชิ้นที่เหมือนกันทุกภารกิจเก็บชุดเดียว */
 let n=0;const L=Object.values(all).map(a=>a.items);while(L.every(a=>a[n]!==undefined&&a[n]===L[0][n]))n++;
 const j=all.cap.j;
 const roads=j.roads.map(r=>[r.kind,r.width,r.points.map(xy)]);
 for(const k in all){const q=all[k].j;if(JSON.stringify(q.roads)!==JSON.stringify(j.roads)||JSON.stringify(q.highs)!==JSON.stringify(j.highs))throw new Error(`${id} ${k}: ถนนหรือที่สูงไม่เหมือนกันทุกภารกิจ`);
  if(q.escortRoad&&JSON.stringify(q.escortRoad.points)!==JSON.stringify(j.roads[0].points))throw new Error(`${id}: ถนนของรถไม่ใช่ถนนเส้นแรก`);
  M[k]=`{spawn:${JSON.stringify([xy(q.spawn.attacker),xy(q.spawn.defender)])},A:${JSON.stringify(xy(q.objectives.A))},B:${JSON.stringify(xy(q.objectives.B))},flanks:${JSON.stringify(q.flanks.map(xy))},items:[${all[k].items.slice(n)}]${fixes(id,k,q)}}`;}
 out[id]=`{highs:${JSON.stringify(j.highs.map(h=>[h.x,h.y,h.w,h.d,h.r]))},\n roads:${JSON.stringify(roads)},\n items:[${L[0].slice(0,n).join(',')}],\n ${Object.entries(M).map(([k,v])=>k+':'+v).join(',\n ')}}`;
 console.log(id,'ชิ้นร่วม',n,'ชิ้นเฉพาะภารกิจ',L.map(a=>a.length-n).join('/'));
}
const text='const LAYOUT={\n'+Object.entries(out).map(([k,v])=>k+':'+v).join(',\n')+'};\n',file=root+'js/sim.js',src=fs.readFileSync(file,'utf8');
const A='/* LAYOUT:START */\n',B='/* LAYOUT:END */';
const i=src.indexOf(A),e=src.indexOf(B);if(i<0||e<0)throw new Error('ไม่พบ LAYOUT:START / LAYOUT:END ใน js/sim.js');
fs.writeFileSync(file,src.slice(0,i+A.length)+text+src.slice(e));console.log('เขียน js/sim.js',(text.length/1024).toFixed(1)+' KB');
