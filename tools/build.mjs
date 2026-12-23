/* เตรียมไฟล์สำหรับ cf deploy --prebuilt: node tools/build.mjs
   cf ต้องใช้ Vite หรือ Wrangler เมื่อ Worker มีโค้ด โปรเจกต์นี้ไม่มี bundler จึงคัดลอกไฟล์ตรงๆ ด้วยเครื่องมือที่มากับ cf */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadAndParseConfig} from '@cloudflare/config';
import {cleanBuildOutputDir,getWorkerBundleDir,writeAssets,writeRootConfig,writeWorkerConfig} from '@cloudflare/build-output-utils';

export const root=fileURLToPath(new URL('../',import.meta.url));
/* กฎใน .assetsignore: บรรทัดท้ายสุดที่ตรงเป็นตัวตัดสิน ! คือให้ขึ้นเว็บ รองรับเท่าที่ไฟล์นี้ใช้ */
export function allowed(text){
 const L=text.split('\n').map(l=>l.trim()).filter(l=>l&&l[0]!=='#').map(l=>{const keep=l[0]==='!',p=keep?l.slice(1):l;if(/\*\*|[?[\]\\]|\/$/.test(p))throw new Error('.assetsignore: ไม่รองรับ '+l);return{keep,at:p[0]==='/',re:new RegExp('^'+p.replace(/^\//,'').replace(/[.+^${}()|]/g,'\\$&').replaceAll('*','[^/]*')+'$')};});
 return rel=>{let ok=true;for(const r of L)if(r.re.test(r.at?rel:rel.split('/').pop()))ok=r.keep;return ok;};
}
/* ไล่ import แบบ relative จากไฟล์หลัก ไฟล์นอกโปรเจกต์หรือแพ็กเกจจะหยุดทันที  cloudflare:* มีอยู่ใน runtime แล้ว */
export function modules(entry,found=new Set()){
 const rel=path.relative(root,entry).split(path.sep).join('/');if(found.has(rel))return found;if(rel.startsWith('..'))throw new Error('ไฟล์อยู่นอกโปรเจกต์: '+entry);found.add(rel);
 for(const m of fs.readFileSync(entry,'utf8').matchAll(/^\s*(?:import|export)\s(?:[^'";]*?from\s*)?['"]([^'"]+)['"]/gm)){if(m[1].startsWith('cloudflare:'))continue;if(m[1][0]!=='.')throw new Error(`${rel}: import "${m[1]}" ใช้ไม่ได้ เพราะไม่มี bundler`);modules(path.resolve(path.dirname(entry),m[1]),found);}
 return found;
}
export async function build(){
 const ctx={isPreview:false,mode:undefined},{config}=await loadAndParseConfig(path.join(root,'cloudflare.config.ts'),ctx),{worker,containers,...settings}=config;
 const entry=path.resolve(root,worker.entrypoint),files=[...modules(entry)],out=getWorkerBundleDir(root);
 await cleanBuildOutputDir(root);
 for(const f of files){fs.mkdirSync(path.dirname(path.join(out,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(out,f));}
 await writeAssets({root,sourceDirectory:root,filter:allowed(fs.readFileSync(path.join(root,'.assetsignore'),'utf8'))});
 await writeWorkerConfig({root,config:worker,manifest:{type:'complete',mainModule:files[0],modules:Object.fromEntries(files.map(f=>[f,{type:'esm'}]))}});
 await writeRootConfig({root,settings,buildContext:ctx,producer:{name:'steel-onslaught',version:'1'}});
 return files;
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)console.log('เตรียมไฟล์แล้ว โค้ดเซิร์ฟเวอร์:',(await build()).join(', '));
