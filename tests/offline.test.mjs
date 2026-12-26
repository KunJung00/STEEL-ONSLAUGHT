/* รายการไฟล์ออฟไลน์ใน sw.js ต้องตรงกับไฟล์เกมจริง */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
test('sw.js เก็บไฟล์เกมครบและไม่มีไฟล์ที่หายไป',()=>{
 const ctx=vm.createContext({URL,self:{location:'https://x.test/sw.js',addEventListener(){}}});
 const files=vm.runInContext(fs.readFileSync(new URL('sw.js',root),'utf8')+';FILES',ctx);
 const skip=/(\.txt|share\.jpg|\.DS_Store|\/admin\.(js|css)|\/page\.css)$/;
 const real=['css','js','assets/sfx','assets/logo'].flatMap(d=>fs.readdirSync(new URL(d,root),{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>`${f.parentPath}/${f.name}`.replaceAll('//','/').slice(decodeURI(root.pathname).length))).filter(f=>!skip.test(f));
 assert.deepEqual([...files].sort(),['./',...real].sort());
});
