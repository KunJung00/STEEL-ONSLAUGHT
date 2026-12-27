/* ดึงข้อความไทยที่ผู้เล่นเห็นออกจากโค้ด ใช้ตรวจว่า js/en.js แปลครบ  ในเทมเพลต ค่าที่แทรกแทนด้วย {0} {1} ตามลำดับ */
const TH=/[ก-๙]/;
export function strings(src){
 const out=[],n=src.length;let i=0;
 const code=inner=>{
  let depth=0,last='';
  while(i<n){
   const c=src[i];
   if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++;continue;}
   if(c==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i)+2;continue;}
   if(c==="'"||c==='"'){const s=++i;while(src[i]!==c)i+=src[i]==='\\'?2:1;out.push(src.slice(s,i++));last='x';continue;}
   if(c==='`'){template();last='x';continue;}
   if(c==='/'&&!/[\w)\]]/.test(last)){i++;let set=false;while(set||src[i]!=='/'){if(src[i]==='\\')i++;else if(src[i]==='[')set=true;else if(src[i]===']')set=false;i++;}i++;last='x';continue;}
   if(inner&&c==='{')depth++;
   if(inner&&c==='}'&&!depth--){i++;return;}
   if(!/\s/.test(c))last=c;i++;
  }
 };
 const template=()=>{let t='',k=0;i++;while(src[i]!=='`'){if(src[i]==='\\'){t+=src.slice(i,i+2);i+=2;}else if(src[i]==='$'&&src[i+1]==='{'){i+=2;code(true);t+=`{${k++}}`;}else t+=src[i++];}i++;out.push(t);};
 code(false);
 /* โค้ด shader มีคอมเมนต์ไทยแต่ผู้เล่นไม่เห็น */
 return out.filter(t=>TH.test(t)&&!/gl_FragColor|#include|vec[234]/.test(t)).map(t=>t.replace(/\\n/g,'\n').replace(/\\(['"`\\])/g,'$1').trim());
}
export const html=src=>[...src.replace(/<!--.*?-->|<noscript>.*?<\/noscript>|<head>.*?<\/head>/gs,'').matchAll(/>([^<>]*[ก-๙][^<>]*)<|(?:aria-label|title|placeholder|alt)="([^"]*[ก-๙][^"]*)"/g)].map(m=>(m[1]||m[2]).trim());
