/* ทดสอบผังทั้ง 16 แบบ (4 แผนที่ x 4 ภารกิจ) โดยไม่เปิดเบราว์เซอร์: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {X,SIZE,KINDS,JSON_,each,both,corners,overlap,center,walk} from './helpers/maps.mjs';

const FIX=JSON.parse(fs.readFileSync(new URL('../tools/map-overrides.json',import.meta.url),'utf8'));
each('ผังตรงกับไฟล์ต้นทาง',(s,id,k)=>{
 const j=JSON.parse(fs.readFileSync(new URL(`../steel_onslaught_maps/maps/${id}_${JSON_[k]}.json`,import.meta.url),'utf8'));
 /* ชิ้นที่ตั้งใจให้ต่างจากต้นทางมีรายการพร้อมเหตุผลใน tools/map-overrides.json */
 for(const f of FIX)if(f.map===id&&f.mission===JSON_[k]){const i=j.items.find(i=>i.id===f.id);assert.equal(i.type,f.type);assert.ok(f.why);Object.assign(i,f.set);}
 const w=s.FIELD.x1-s.FIELD.x0,l=s.FIELD.y1-s.FIELD.y0;assert.deepEqual(id==='city'?[w,l]:[l,w],SIZE[id]);assert.deepEqual([w,l],[j.field.across,j.field.along]);
 assert.deepEqual([s.POINTS[0].x,s.POINTS[0].y,s.POINTS[1].x,s.POINTS[1].y],[j.objectives.A.x,j.objectives.A.y,j.objectives.B.x,j.objectives.B.y]);
 const L=j.items.filter(i=>i.blocks);assert.equal(s.PIECES.length,L.length);
 L.forEach((i,n)=>{const p=s.PIECES[n],c=center(p.r);assert.equal({W:'WALLS',C:'COVER',T:'WATER'}[p.k],i.blocks);assert.equal(p.evo,'after80s'in i?(i.after80s==='COVER'?'C':'X'):undefined);
  assert.ok(Math.hypot(c.x-i.x,c.y-i.y)<.01);
  /* มุมต้องไม่ถูกปัด: จุดใกล้ปลายด้าน w และ d อยู่ในกรอบ เลยออกไปนิดเดียวต้องอยู่นอกกรอบ */
  for(const[h,a]of[[i.w/2,i.r],[i.d/2,i.r+Math.PI/2]])for(const g of[-.02,.02])assert.equal(X.inR(i.x+Math.cos(a)*(h+g),i.y+Math.sin(a)*(h+g),p.r),g<0,`${i.type} ${n}`);});
 if(j.escortRoad){assert.ok(Math.abs(s.ROAD[0].len+s.ROAD[1].len-j.escortRoad.length)<.2);assert.ok(Math.abs(s.ROAD[0].len-s.ROAD[1].len)<.01);}
});
test('กรอบหมุน: เส้นตัดและระยะเผื่อให้ผลเท่ากับการสุ่มจุดบนเส้น',()=>{
 const R=X.seeded(3);for(let n=0;n<4000;n++){const r=X.rect(0,0,2+R()*9,2+R()*9,R()*3.14),a={x:R()*24-12,y:R()*24-12},b={x:R()*24-12,y:R()*24-12},p=R()*2-1;let hit=false;
  for(let i=0;i<=600&&!hit;i++)hit=X.inR(a.x+(b.x-a.x)*i/600,a.y+(b.y-a.y)*i/600,r,p-.03);if(hit)assert.ok(X.crosses(a,b,[r],p));
  let far=true;for(let i=0;i<=600&&far;i++)far=!X.inR(a.x+(b.x-a.x)*i/600,a.y+(b.y-a.y)*i/600,r,p+.03);if(far)assert.equal(X.crosses(a,b,[r],p),null);}
});
each('เดินถึงจุด A จุด B และทางอ้อมได้จากทั้งสองฝั่ง ก่อนและหลังวินาทีที่ 80',s=>both(s,()=>{
 for(const side of['att','def'])for(const p of[...s.POINTS,...s.SIDES])assert.ok(walk(s,side,p,8)<1e6,`${side} ${p.place}`);
}));
each('จุดเกิดอยู่ในพื้นที่ 18 x 18 หันเข้าหาอีกฝ่าย และไม่ทับสิ่งกีดขวาง',s=>{
 for(const side of['att','def']){const r=s.SPAWN[side],c=center(r),e=center(s.SPAWN[side==='att'?'def':'att']),f=X.field(X.cell(c.x,c.y));
  assert.ok(Math.abs(Math.atan2(e.x-c.x,e.y-c.y)-X.faceOf(side))%(2*Math.PI)<1e-6);
  for(let k=0;k<35;k++){const p=X.slotAt(side,k);assert.ok(X.inR(p.x,p.y,r,.01),`${side} ช่อง ${k} อยู่นอกจุดเกิด`);assert.ok(f[X.cell(p.x,p.y)]<1e6,`${side} ช่อง ${k}`);}
  assert.ok(X.dist(X.slotAt(side,3),e)<X.dist(X.slotAt(side,24),e),'แถวแรกต้องอยู่หน้า');
  for(const p of s.PIECES)assert.ok(overlap(p.r,r)<.01,`${side} ทับ ${p.t}`);}
});
each('ระยะเดินถึงจุด A ต่างกันไม่เกิน 5% ก่อนและหลังวินาทีที่ 80',s=>both(s,(_,n)=>{
 const a=walk(s,'att',s.POINTS[0],8),d=walk(s,'def',s.POINTS[0],8);assert.ok(Math.abs(a-d)<=Math.min(a,d)*.05,`ช่วง ${n}: ${a} กับ ${d}`);
}));
each('ยิงจากจุดเกิดถึงจุดเกิดไม่ได้',s=>{
 const far=Math.max(...X.UNITS.map(u=>u.rng))*1.1; /* ระยะยิงบนที่สูงเพิ่ม 10% */
 for(let i=0;i<35;i++)for(let j=0;j<35;j++){const a=X.slotAt('att',i),b=X.slotAt('def',j);assert.ok(X.dist(a,b)>far||X.crosses(a,b,s.WALLS),`${i}-${j} ห่าง ${X.dist(a,b)}`);}
});
each('ของในสนามไม่ซ้อนกันและไม่ออกนอกขอบ',s=>{
 const F=s.FIELD,P=s.PIECES;for(const[i,p]of P.entries()){for(const[x,y]of corners(p.r)){const e=p.k==='T'?.5:.01;assert.ok(x>=F.x0-e&&x<=F.x1+e&&y>=F.y0-e&&y<=F.y1+e,p.t);} /* ท่อนแม่น้ำเกยขอบได้เล็กน้อย */
  for(const q of P.slice(i+1))if(p.k!=='T'||q.k!=='T')assert.ok(overlap(p.r,q.r)<.01,`${p.t} ซ้อน ${q.t}`);}
});
for(const id in SIZE)test(`รถคุ้มกันไม่วิ่งทะลุสิ่งกีดขวางหรือลงน้ำ และจอดที่ A กับ B: ${id}`,()=>{
 X.setMap(id,'escort');const s=X.s;both(s,()=>{for(let t=0;t<=X.LEG*2;t+=.25){const c=X.carAt(t);assert.ok(!s.BLOCK.some(r=>X.inR(c.x,c.y,r,1.6)),`วินาที ${t}`);assert.ok(X.waterAt(c.x,c.y)<=0,`ลงน้ำ วินาที ${t}`);}});
 X.setStage(0);assert.ok(X.dist(X.carAt(X.LEG-.001),s.POINTS[0])<.5);assert.ok(X.dist(X.carAt(X.LEG*2),s.POINTS[1])<.5);
});
test('newBattle ใช้ผังของภารกิจนั้นเสมอ แม้ก่อนหน้าเป็นผังอื่น',()=>{
 X.setMap('port','cap');const r=X.seeded(1),G=X.newBattle('destroy',X.botArmy(r),X.botArmy(r),false,1);assert.equal(X.s.MAP.type,'destroy');assert.equal(X.s.MAP.id,'port');assert.equal(G.map,'port');assert.equal(X.s.PIECES.filter(p=>p.t==='objective').length,2);
});
each('เนินที่สูงบังการยิงข้าม แต่คนบนเนินยังยิงและถูกยิงได้',s=>{
 for(const r of s.HIGHS){const c=center(r),h=r[7]??(r[3]-r[2])/2,n=r.length>4?[-r[9],r[8]]:[0,1],w={x:c.x-n[0]*(h+1),y:c.y-n[1]*(h+1)},e={x:c.x+n[0]*(h+1),y:c.y+n[1]*(h+1)};
  assert.equal(X.los(w,e),false);assert.equal(X.los(e,w),false);assert.equal(X.los(c,w),!X.crosses(c,w,s.WALLS));assert.equal(X.los(e,c),!X.crosses(e,c,s.WALLS));}
});

