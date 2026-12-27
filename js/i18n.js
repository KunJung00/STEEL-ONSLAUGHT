/* ภาษาอังกฤษ: โค้ดเกมเขียนข้อความไทยเหมือนเดิม ไฟล์นี้แปลตอนแสดงผลด้วยคำแปลใน js/en.js
   ภาษาไทยไม่ทำอะไรเลย  ชื่อผู้เล่นและข้อความแชตใส่คลาส raw หรือ translate="no" เพื่อไม่ให้ถูกแปล */
globalThis.I18n=(()=>{
 const KEY='steel-onslaught:lang',TH=/[ก-๙]/;
 const pick=()=>{
  const q=new URLSearchParams(location.search).get('lang');let v=null;
  if(q==='en'||q==='th'){try{localStorage.setItem(KEY,q);}catch(e){/* โหมดส่วนตัว */}return q;}
  try{v=localStorage.getItem(KEY);}catch(e){/* โหมดส่วนตัว */}
  if(v==='en'||v==='th')return v;
  /* คนไทยจำนวนมากตั้งเครื่องเป็นภาษาอังกฤษ จึงดูเขตเวลาด้วย */
  return(navigator.languages||[navigator.language]).some(l=>/^th/i.test(l))||/Bangkok/.test(Intl.DateTimeFormat().resolvedOptions().timeZone||'')?'th':'en';
 };
 const lang=pick(),en=lang==='en';
 /* เปลี่ยนภาษาแล้วโหลดหน้าใหม่ ใช้จากเมนูหลักเท่านั้น */
 const set=l=>{try{localStorage.setItem(KEY,l);}catch(e){/* โหมดส่วนตัว */}const u=new URL(location.href);u.searchParams.delete('lang');if(u.href===location.href)location.reload();else location.replace(u.href);};
 if(!en)return{lang,locale:'th-TH',set,t:s=>s};

 const D=globalThis.EN,has=k=>Object.prototype.hasOwnProperty.call(D,k),esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 /* ประโยคที่มีค่าแทรก: ลองประโยคที่ขึ้นต้นด้วยคำก่อนค่า แล้วจึงเรียงตามจำนวนตัวอักษรคงที่ */
 const T=Object.keys(D).filter(k=>/\{\d+\}/.test(k)).map(k=>({ids:[...k.matchAll(/\{(\d+)\}/g)].map(m=>m[1]),size:k.replace(/\{\d+\}/g,'').length,head:k[0]!=='{',lits:k.split(/\{\d+\}/).filter(s=>TH.test(s)),re:new RegExp('^'+k.split(/\{\d+\}/).map(esc).join('([^]*?)')+'$'),out:D[k]})).sort((a,b)=>b.head-a.head||b.size-a.size);
 const WORDS=Object.keys(D).filter(k=>!/\{\d+\}/.test(k)).sort((a,b)=>b.length-a.length);
 const fill=(out,v)=>out.replace(/\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g,(_,i,one,many)=>one===undefined?v[i]:v[i].replace(/,/g,'')==='1'?one:many);
 const pad=(s,f)=>{const m=/^(\s*)([^]*?)(\s*)$/.exec(s),r=f(m[2]);return r===null?null:m[1]+r+m[3];};
 /* ค่าที่แทรกข้าม · ไม่ได้ ปล่อยให้ parts() แยกก่อน  ชื่อผู้เล่นไม่มี : ค่าที่มี : จึงแยกแปลต่อได้ */
 function whole(s,deep){
  if(!TH.test(s))return s;if(has(s))return D[s];
  for(const p of T){if(!p.lits.every(l=>s.includes(l)))continue;const m=p.re.exec(s);if(!m||m.slice(1).some(x=>x.includes(' · ')&&TH.test(x)))continue;const v={};p.ids.forEach((id,i)=>v[id]=pad(m[i+1],x=>{return(deep<4?whole(x,deep+1):null)??(x.includes(':')?parts(x):null)??x;}));return fill(p.out,v);}
  return null;
 }
 /* ข้อความที่โค้ดต่อกันเอง: แยกตามเครื่องหมายก่อน แล้วจึงแทนทีละคำ ใช้ผลเมื่อแปลได้หมดเท่านั้น */
 function parts(s){
  const cut=sep=>{if(!s.includes(sep))return null;const L=s.split(sep).map(x=>pad(x,y=>whole(y,0)??parts(y)));return L.every(x=>x!==null)?L.join(sep):null;};
  return cut('\n')??cut(' · ')??words(s)??cut(': ')??cut(', ');
 }
 function words(s){let r=s;for(const w of WORDS)if(r.includes(w)){r=r.split(w).join(D[w]);if(!TH.test(r))return r;}return null;}
 const seen=new Map();
 function t(s){
  if(typeof s!=='string'||!TH.test(s))return s;let r=seen.get(s);if(r!==undefined)return r;
  r=pad(s,x=>whole(x,0)??parts(x))??s;if(seen.size>3000)seen.clear();seen.set(s,r);return r;
 }

 /* ---------- แปลบนหน้าจอ ---------- */
 const ATTR=['aria-label','title','placeholder','alt'],RAW='.raw,[translate=no]',skip=(e,q=RAW+',script,style,noscript,textarea')=>!!e&&!!e.closest(q);
 const text=n=>{if(TH.test(n.data)&&!skip(n.parentElement)){const r=t(n.data);if(r!==n.data)n.data=r;}};
 const attrs=e=>{for(const a of ATTR){const v=e.getAttribute(a);if(v&&TH.test(v)&&!skip(e,RAW)){const r=t(v);if(r!==v)e.setAttribute(a,r);}}};
 const sweep=n=>{if(n.nodeType===3)return text(n);if(n.nodeType!==1||n.matches('script,style,noscript'))return;attrs(n);const w=document.createTreeWalker(n,5);while(w.nextNode())w.currentNode.nodeType===3?text(w.currentNode):attrs(w.currentNode);};
 new MutationObserver(L=>{for(const m of L)if(m.type==='childList')m.addedNodes.forEach(sweep);else if(m.type==='attributes')attrs(m.target);else text(m.target);}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});
 /* HUD เขียนข้อความเดิมซ้ำทุก 0.1 วินาที แปลตั้งแต่ตอนเขียน และไม่แตะจอถ้าผลเหมือนเดิม */
 const P=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
 Object.defineProperty(Element.prototype,'textContent',{configurable:true,enumerable:true,get(){return P.get.call(this);},set(v){
  if(typeof v==='string'&&TH.test(v)&&!skip(this)){v=t(v);if(this.childNodes.length===1&&this.firstChild.nodeType===3&&this.firstChild.data===v)return;}
  P.set.call(this,v);}});
 const G=CanvasRenderingContext2D.prototype,F=G.fillText,M=G.measureText;
 G.fillText=function(s,...a){return F.call(this,t(s),...a);};G.measureText=function(s){return M.call(this,t(s));};
 document.documentElement.lang='en';sweep(document.body);
 return{lang,locale:'en-GB',set,t};
})();
