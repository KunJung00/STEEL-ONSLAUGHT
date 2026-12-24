'use strict';
const BUDGET=3000,RES_MAX=750;
/* โอกาสโดนต่อนัดที่สุดระยะยิงก่อนคิดความแม่น และหน่วยแผนที่ต่อวินาทีของคะแนนความเร็ว 1 */
const HIT=.22,PACE=.3;
/* ค่าสถานะอยู่ที่ประเภท คนประเภทเดียวกันมีค่าและราคาเท่ากัน
   [บทบาท, tier, ราคา, HP, ดาเมจ/วินาที, คะแนนความเร็ว, ลดดาเมจ,  ระยะ, รักษา/วิ, นัด/วิ, ความแม่น, กระสุน, รีโหลด, แรงกด] */
const CLASSES={
 'Rifleman':['inf',1,100,100,10,10,0, 45,0,1.5,1,30,3,1],
 'Marksman':['snp',1,100,80,12.5,9,0, 75,0,.35,2.6,10,3,2.5],
 'Gunner':['hvy',1,100,110,9,8,0, 55,0,4,.55,100,7,1.2],
 'Aidman':['med',1,100,90,6,11,0, 30,6,.8,.8,30,3,.8],
 'Veteran Rifleman':['inf',2,140,135,14,10,.05, 48,0,1.6,1.15,30,2.8,1],
 'Armored Rifleman':['inf',2,140,150,12,8,.15, 45,0,1.5,1.05,30,3,1],
 'Shield Guard':['hvy',2,140,170,9,7,.25, 30,0,1,.9,17,2,.8],
 'Combat Medic':['med',3,190,150,9,11,.10, 35,12,1,.9,30,2.8,.8],
 'Commando':['inf',3,190,170,21,13,.10, 50,0,1.9,1.35,30,2.4,1],
 'Grenadier':['gre',3,190,130,11,9,.05, 40,0,.5,1,6,4,2.5],
 'Exo Gunner':['hvy',4,300,260,28,8,.20, 55,0,5,.65,200,6,1.3],
 'Ghost Sniper':['snp',5,420,220,75,12,.10, 95,0,.4,3.2,10,3,4],
 'Fortress Gunner':['hvy',5,420,420,28,6,.35, 60,0,6,.65,250,7,1.5],
 'Infiltrator':['run',3,170,120,17,16,0, 32,0,1.8,1.2,25,2.2,.8]
};
/* รายชื่อทหาร: ทีม → ประเภท → ชื่อ  รหัสมาจากลำดับในรายการนี้ */
const ROSTER={
 Wolf:{'Rifleman':'Ridge Lynx Spike','Marksman':'Echo','Gunner':'Thorn Grit','Aidman':'Ember Ace','Veteran Rifleman':'Delta Vex Milo','Armored Rifleman':'Sage Duke Shade','Shield Guard':'Pax','Combat Medic':'Nova Mako','Commando':'Nash','Exo Gunner':'Chase','Ghost Sniper':'Jade'},
 Bear:{'Rifleman':'Cliff','Marksman':'Rogue','Gunner':'Storm Rook','Aidman':'Cade Sparrow','Veteran Rifleman':'Boone Finn','Armored Rifleman':'Clay Dagger','Shield Guard':'Reed Comet','Grenadier':'Orion Bolt Volt','Combat Medic':'Hammer','Commando':'Frost','Exo Gunner':'Cinder Quill','Ghost Sniper':'Raven'},
 Falcon:{'Rifleman':'Nitro Blaze','Marksman':'Baron Pike','Gunner':'Lark Buck','Aidman':'Falk Torch','Veteran Rifleman':'Slate Jet Mace','Armored Rifleman':'Rust','Shield Guard':'Ghost','Grenadier':'Colt','Combat Medic':'Hale','Commando':'Sable Jax','Exo Gunner':'Zed Magnus','Fortress Gunner':'Piper'},
 Cobra:{'Rifleman':'Bruno Dusk','Marksman':'Rex Gage','Gunner':'Flint','Aidman':'Onyx Hex','Veteran Rifleman':'Crow','Armored Rifleman':'Hunter','Shield Guard':'Bandit Diesel Blitz Steel','Grenadier':'Joker Dodge','Combat Medic':'Knox Moss','Commando':'Wade','Exo Gunner':'Kane','Ghost Sniper':'Maverick'},
 Rhino:{'Rifleman':'Wren Cable','Marksman':'Axel Leo','Gunner':'Reef','Aidman':'Drake Ash Lance','Veteran Rifleman':'Fang','Armored Rifleman':'Dash Chief Havoc','Shield Guard':'Nero','Combat Medic':'Iron Kilo','Commando':'Fuse Quake','Exo Gunner':'Atlas Brick','Fortress Gunner':'Forge'}
};
/* หน่วยล้วงหลังต่อท้ายรายการ รหัสของทหาร 100 คนเดิมจึงไม่เลื่อน */
const SCOUTS={Wolf:'Swift',Bear:'Badger',Falcon:'Talon',Cobra:'Viper',Rhino:'Dart'};
/* nth = ลำดับในกลุ่มทีมและประเภทเดียวกัน ใช้แยกหน้าตา  dmg = ดาเมจต่อนัดที่ทำให้ได้ดาเมจ/วินาทีตามตารางเมื่อยิงเป้านิ่งที่สุดระยะ */
const UNITS=Object.entries(ROSTER).flatMap(([team,g])=>Object.entries(g).flatMap(([kind,names])=>names.split(' ').map((name,nth)=>({name,team,kind,nth})))).concat(Object.entries(SCOUTS).map(([team,name])=>({name,team,kind:'Infiltrator',nth:0}))).map((u,id)=>{
 const[role,tier,cost,hp,dps,pace,def,rng,heal,rps,acc,mag,reload,supp]=CLASSES[u.kind];
 return{id,code:'SO-'+String(id+1).padStart(3,'0'),...u,role,tier,cost,hp,dps,def,rng,spd:pace*PACE,heal,rps,dmg:dps/(rps*HIT*acc),acc,mag,reload,supp};});
/* กระสุนระเบิด: รัศมีและจำนวนเป้าสูงสุดต่อนัด รวมเป้าที่เล็ง */
const BLAST=3,BLAST_MAX=3;
const ofKind=(k,team)=>UNITS.filter(u=>u.kind===k&&(!team||u.team===team));
/* โบนัสเผ่า: คูณด้วยสัดส่วนทหารทีมนั้นในกองทัพ เลือกเผ่าเดียวจึงได้เต็ม  def บวกเป็นจุดตรงๆ เพราะ T1 มีการลดดาเมจ 0% */
const TEAM_BONUS={Wolf:{rng:.05},Bear:{hp:.1},Falcon:{spd:.2,dmg:.16},Cobra:{dmg:.12},Rhino:{def:.13}};
/* หน่วยล้วงหลังยิงแรงขึ้นใส่เป้าที่ไม่ได้หันมาสู้กับตัวเอง */
const BACKSTAB=1.75,RUSH_MUL=1.6;
/* รถถังจากการ์ดเสริม ไม่อยู่ในรายชื่อทหาร ชุบและรักษาไม่ได้ */
const TANK=(()=>{const hp=900,dps=30,rps=.4,acc=2;return{id:-1,code:'TANK',name:'Tank',team:'Support',kind:'Tank',nth:0,role:'hvy',tier:4,cost:0,hp,dps,def:.4,rng:55,spd:7*PACE,heal:0,rps,dmg:dps/(rps*HIT*acc),acc,mag:20,reload:4,supp:3,vehicle:true};})();
/* การ์ดเสริม: ซื้อด้วยงบกองทัพ ใช้ได้ใบละครั้ง เรียกได้เมื่อปะทะกันแล้ว ระเบิดโดนทั้งสองฝ่าย */
const SUPPORT={
 air:{n:'เครื่องบินทิ้งระเบิด',cost:430,aim:true,d:'ระเบิด 5 ลูกเป็นแนวยาว หลังเรียก 3 วินาที โดนทั้งสองฝ่าย'},
 arty:{n:'ปืนใหญ่ระดม',cost:260,aim:true,d:'กระสุน 10 นัดกระจายเป็นวง 4 วินาที โดนทั้งสองฝ่าย'},
 tank:{n:'รถถัง',cost:580,aim:false,d:'รถถังเกราะหนาออกจากจุดเกิด ยิงกระสุนระเบิด'}
};
/* หมู่สั่งการ แบ่งตามบทบาท */
const SQUADS={front:{n:'หมู่หน้า',roles:['inf','hvy','gre']},back:{n:'หมู่หลัง',roles:['snp','med']},run:{n:'หมู่วิ่ง',roles:['run']}};
const SQUAD_COOL=8;
const squadOf=u=>Object.keys(SQUADS).find(k=>SQUADS[k].roles.includes(u.t.role));
/* คนที่นับเป็นกำลังของกลุ่ม AI (ซุ่มยิง หน่วยล้วงหลัง และรถถังเดินของตัวเอง) */
const grouped=u=>u.t.role!=='snp'&&u.t.role!=='run'&&!u.t.vehicle;
const ROLE={inf:'ทหารราบ',snp:'ซุ่มยิง',hvy:'หนัก',gre:'ระเบิด',med:'แพทย์',run:'ล้วงหลัง'};
/* บทบาทที่รุกคืบขณะปะทะ */
const ASSAULT={inf:1,hvy:1,gre:1};
/* ความสามารถติดตัว: คำอธิบายของพฤติกรรมที่ battle() ทำจริง ค้นด้วยประเภทก่อน ถ้าไม่มีใช้ของบทบาท */
const PASSIVE={
 inf:{n:'รุกสลับคุ้มกัน',d:()=>`ตอนบุก สลับกันยิงคุ้มกันและรุกคืบทุก ${BOUND} วินาที`},
 snp:{n:'ล่าแพทย์',d:()=>'เล็งแพทย์ศัตรูก่อนเป้าอื่น และถอยห่างเมื่อเป้าเข้ามาใกล้'},
 hvy:{n:'ตรึงแนว',d:()=>'ยิงศัตรูที่ใกล้ที่สุดก่อนเสมอ'},
 gre:{n:'ระเบิดวงกว้าง',d:()=>`เมื่อยิงโดน แรงระเบิดโดนศัตรูอื่นในรัศมี ${BLAST} หน่วยด้วย รวมไม่เกิน ${BLAST_MAX} เป้า`},
 med:{n:'กู้ชีพ',d:t=>`รักษาเพื่อน ${t.heal} HP ต่อวินาที และชุบคนล้มได้คนละหนึ่งครั้ง`},
 run:{n:'ล้วงหลัง',d:()=>`วิ่งอ้อมสุดขอบสนามเข้าหลังแนว ล่าซุ่มยิงกับแพทย์ ยิงแรง ${BACKSTAB} เท่าใส่คนที่ไม่ได้หันมาสู้`}
};
const passiveOf=t=>PASSIVE[t.kind]||PASSIVE[t.role];
/* ================= แผนที่ =================
   4 แผนที่ x 4 ภารกิจ = 16 ผัง ข้อมูลใน LAYOUT สร้างจาก steel_onslaught_maps/ ด้วย tools/import-maps.mjs ห้ามแก้ด้วยมือ
   L = แนวยาวจากฝั่งบุกไปฝั่งป้องกัน, S = แนวขวาง หน่วยเป็นเมตร  a = ชื่อสถานที่ของจุด A
   evo สนามที่เปลี่ยนระหว่างรบ: one สภาพชั่วคราว, two เปลี่ยนถาวร (to C เหลือเป็นที่กำบัง X หายไป), hit เกิดจากสิ่งที่ทหารทำ ผูกกับสถานที่ at [x, y] ไม่ใช่ทางอ้อม */
const MAPS=[
{id:'desert',name:'Desert Outpost',th:'ฐานทะเลทราย',tip:'ทะเลทรายเปิด เข้าตีได้หลายทิศ',L:192,S:128,a:'ซากสถานีเรดาร์',
 evo:{one:{n:'พายุทราย',d:'ระยะยิงลดลง 25%',look:'sand',rng:.75},two:{n:'กำแพงข้างจุดกลางถล่ม',d:'เปิดแนวยิงกลางสนาม',to:'C'},hit:{n:'ซากรถลุกไหม้',d:'ควันบังสายตาที่ลานซากรถใต้',by:'fight',at:[[110,90]],smoke:true}}},
{id:'city',name:'City Ruins',th:'ซากเมือง',tip:'แนวทแยงผ่านบล็อกเมือง ต้องเลี้ยวตามซอย',L:128,S:96,a:'จัตุรัสน้ำพุ',
 evo:{one:{n:'ฝนตกหนัก',d:'ทุกคนเดินช้าลง 20%',look:'rain',slow:.8,plan:'main'},two:{n:'ตึกหน้าจัตุรัสถล่ม',d:'เปิดแนวยิงเข้าจัตุรัส',to:'C'},hit:{n:'ไฟไหม้ตลาดเก่า',d:'ควันบังสายตาที่ตลาดเก่า',by:'fight',at:[[28,90]],smoke:true}}},
{id:'forest',name:'Forest Strike',th:'ป่าลึก',tip:'แม่น้ำผ่ากลาง ข้ามได้ที่สะพานและท่าข้ามสองแห่ง',L:160,S:112,a:'สะพานใหญ่',
 evo:{one:{n:'น้ำหลาก',d:'ท่าข้ามสองแห่งเดินช้าลงครึ่งหนึ่ง',look:'flood',slow:.5,ford:true,plan:'main'},two:{n:'ดงไม้ริมสะพานพัง',d:'เห็นสะพานจากมุมเฉียงได้',to:'C'},hit:{n:'ฝูงนกแตกตื่น',d:'อีกฝ่ายรู้ทางของกลุ่มอ้อมแล้ว',by:'pass',at:'fords'}}},
{id:'port',name:'Port Facility',th:'ท่าเรือ',tip:'รูปตัว L จากลานรางสู่ท่าเรือ แถวตู้สินค้าแบ่งเป็นหลายเลน',L:192,S:128,a:'ลานเครน',
 evo:{one:{n:'หมอกทะเล',d:'ยิงไกลกว่า 45 ม. ไม่ได้',look:'fog',cap:45},two:{n:'เครนยกแถวตู้ออก',d:'เปิดทางเข้าลานเครน',to:'X'},hit:{n:'ถังสารเคมีรั่ว',d:'ควันบังสายตาที่หน้าท่าเรือ',by:'fight',at:[[98,90]],smoke:true}}}
];
const PLACE_A={escort:'ด่านกลางทาง',forest_destroy:'ฝั่งท่าข้ามเหนือ'},PLACE_B={cap:'แนวหลัง',base:'ฐานฝ่ายป้องกัน',destroy:'เป้าหมายที่สอง',escort:'ปลายทาง'};
/* items: [ชนิด, x, y, กว้าง, ลึก, มุมของด้านกว้างจากแกน +x ไป +y, การกีดขวาง, seed ของภาพ, ความสูงตึก, ป้าย]
   การกีดขวาง: W บังทางเดินและสายตา, C บังแค่ทางเดิน, T น้ำ เดินไม่ได้แต่ยิงข้ามได้, N ไม่กีดขวาง, WC/WX เปลี่ยนเป็น C หรือหายไปหลังวินาทีที่ 80
   fix: ชิ้นที่ภารกิจนั้นใช้แทนต้นทาง {ลำดับ: ชิ้น} มาจาก tools/map-overrides.json */
/* LAYOUT:START */
const LAYOUT={
desert:{highs:[[26,84,18,13,1.8208],[92,100,16,15,1.1708]],
 roads:[["dirt",7,[[60,14],[56,40],[44,64],[40,86],[36,112],[36,146],[22,158]]],["track",4,[[-4,86],[20,96],[42,82],[60,90],[80,100],[100,86],[124,94]]]],
 items:[["radar",49.707,92.707,12,9,1.3708,"W",219763010,0,"ซากสถานีเรดาร์"],["antenna",47,78,4,4,1.4708,"W",623178822],["generator",71,103,4,3,1.8708,"C",85137201],["sandwall",69,77,10,2,2.0708,"WC",592164940],["sandwall",51,105,10,2,2.1708,"WC",720102245],["tower",34.482,22.722,5,5,1.4875,"W",465401408],["tower",36.379,156.803,4.746,5.306,1.6367,"W",253578098],["tower",86.881,18.557,5,5,1.7408,"W",272619313],["tower",85.82,157.74,5.59,4.695,1.7222,"W",848593094],["rock",25.723,45.451,13,10,0.9542,"W",271975880],["rock",24.304,133.317,14.152,10.534,1.8435,"W",511552908],["rock",96.447,54.915,11,12,2.0573,"W",636047567],["rock",94.891,126.466,11.736,12.315,1.4659,"W",932010291],["rock",65.55,35.525,6,5,0.6809,"W",249195059],["rock",68.002,142.051,5.682,5.598,2.6626,"W",351062210],["rock",49.564,70.897,6,5,1.3322,"W",76776576],["rock",49.41,113.48,6.036,4.704,1.5128,"W",49529510],["rock",77.362,70.704,5,6,1.9223,"W",533170599],["rock",78.081,112.139,5.095,6.657,1.1493,"W",540181420],["bunker",35.968,61.415,9,7,1.2137,"W",155001228,0,"บังเกอร์"],["bunker",46.672,121.584,8.219,6.294,2.0248,"W",805622909,0,"บังเกอร์"],["ruin",77.738,60.429,11,8,1.9174,"W",290514062],["ruin",76.959,122.741,11.535,8.469,1.5595,"W",783506662],["wreck",48.317,43.295,7,4,2.0641,"C",361782834],["wreck",45.311,137.418,6.868,4.401,1.284,"C",766811856],["tank",68.949,66.656,7,4,1.0666,"C",511943267],["tank",66.258,113.961,7.162,3.617,2.2525,"C",663445221],["crates",44.544,29.263,6,5,1.3332,"C",253312114],["crates",44.859,152.908,5.932,5.291,2.1476,"C",618444895],["containers",94.558,32.467,8,5,1.8561,"C",333632424],["containers",96.854,147.009,8.862,5.112,1.1496,"C",773387542],["sandbags",53.641,78.3,2,8,1.95,"C",41579893],["sandbags",55.174,107.191,1.977,7.121,1.1045,"C",586219794],["sandbags",23.183,69.358,9,2,2.1049,"C",970342057],["sandbags",20.634,108.098,9.659,1.892,1.0946,"C",765814485],["sandbags",100.475,74.512,2,8,1.0635,"C",270622876],["sandbags",100.992,102.459,2.149,8.123,2.0077,"C",671304150],["tent",107.755,155.452,7.161,6.157,1.6983,"W",465224888],["watertank",12.001,47.652,6,6,1.605,"W",252359866],["watertank",12.158,131.61,6.232,5.797,1.7237,"W",790007103],["barricade",56.549,53.652,2,7,1.2753,"C",129806732],["barricade",54.954,127.819,1.799,7.029,1.8858,"C",133299094],["ruin",11.45,27.126,9,7,1.2965,"W",30782531],["ruin",11.124,152.679,9.579,7.031,2.0349,"W",188210225],["rock",113.377,79.097,8,6,1.4689,"W",106275441],["rock",111.967,103.079,7.635,5.435,1.6787,"W",985754840],["well",5,90.759,5,5,1.5708,"T",518744847,0,"บ่อน้ำ"],["wreck",107.879,84.212,7,4,0.9708,"C",181675164],["wreck",115.828,95.263,7,4,1.9708,"C",231678896],["wreck",103,91.091,7,4,1.3708,"C",955012062]],
 cap:{spawn:[[104,10],[16,170]],A:[59,91],B:[33,139],flanks:[[95,111],[25,71]],items:[["sandbags",43.92,97.129,1.6,5,2.9693,"C",203192115],["sandbags",63.299,101.125,1.6,5,1.1693,"C",788482828],["sandbags",71.837,89.114,1.6,5,-0.1723,"C",725800530],["sandbags",54.701,82.875,1.6,5,-1.9723,"C",593934587],["sandbags",42.811,131.026,1.6,5,-0.4692,"C",5254975],["sandbags",28.384,124.518,1.6,5,-1.6692,"C",432194209],["flagpole",56,94,0.6,0.6,1.5708,"N",921140940],["flagpole",30,142,0.6,0.6,1.5708,"N",1370212]]},
 base:{spawn:[[60,6],[60,174]],A:[61,91],B:[59,153],flanks:[[99,91],[21,91]],items:[["barricade",74.218,148.058,1.6,6,-0.314,"W",203192115],["barricade",72.107,139.246,1.6,6,-0.814,"W",788482828],["barricade",64.539,137.04,1.6,6,-1.264,"W",725800530],["barricade",54.376,137.683,1.6,6,-1.864,"W",593934587],["barricade",48.174,142.219,1.6,6,-2.314,"W",5254975],["barricade",42.437,146.437,1.6,6,-2.814,"W",432194209],["tower",73.161,157.946,5,5,1.5708,"W",921140940],["tower",44.773,160.753,5,5,1.5708,"W",1370212],["sandbags",56.807,100.425,1.6,5,2.0828,"C",765554231],["sandbags",65.688,99.833,1.6,5,1.0828,"C",496308901],["flagpole",59,153,0.6,0.6,1.5708,"N",556375439]]},
 destroy:{spawn:[[16,10],[104,170]],A:[67,87],B:[89,139],flanks:[[103,67],[31,107]],items:[["objective",67,87,4,4,1.5708,"W",5,0,"เป้าหมาย A"],["sandbags",71.386,80.987,1.6,5,-1.1901,"C",203192115],["sandbags",63.743,78.693,1.6,5,-1.9901,"C",788482828],["sandbags",59.489,82.246,1.6,5,-2.7901,"C",725800530],["objective",89,139,4,4,1.5708,"W",5,0,"เป้าหมาย B"],["sandbags",91.738,135.483,1.6,5,-1.2215,"C",593934587],["sandbags",85.516,131.799,1.6,5,-2.0215,"C",5254975],["sandbags",81.406,136.482,1.6,5,-2.8215,"C",432194209]],fix:{52:["sandbags",63.743,76.693,1.6,5,-1.9901,"C",788482828]}},
 escort:{spawn:[[60,6],[16,170]],A:[39.753,87.604],B:[22,158],flanks:[[79,99],[7,79]],items:[["vehicle",60,23,7,4,1.7234,"N",203192115,0,"รถคุ้มกัน"],["checkpoint",39.753,87.604,10,10,1.5708,"N",788482828],["checkpoint",22,158,10,10,1.5708,"N",725800530]]}},
city:{highs:[[37,76,8,8,1.5708],[77,104,8,8,1.5708]],
 roads:[["asphalt",10,[[29,45],[29,70],[60,70],[60,110],[86,110],[85,132]]],["asphalt",7,[[28,26],[29,154]]],["asphalt",7,[[86,26],[85,154]]],["asphalt",6,[[12,50],[98,51.922]]],["asphalt",6,[[12,130],[98,132.863]]],["asphalt",6,[[12,70],[98,68.125]]],["asphalt",6,[[12,110],[98,107.669]]],["asphalt",5,[[12,90],[48,90]]],["asphalt",5,[[72,90],[98,90]]]],
 items:[["plaza",60,90,24,24,1.5708,"N",297652251],["fountain",51,84,6,6,1.5708,"T",17646328,0,"จัตุรัสน้ำพุ"],["apartment",71,79,7,5,1.5208,"WC",287270681],["apartment",49,101,7,5,1.6508,"WC",477178002],["apartment",18.915,60.302,11,10,1.5397,"W",188986482,5],["apartment",19.795,119.128,10.927,8.977,1.2727,"W",715420937,5],["garage",39.327,40.949,13,12,1.4711,"W",825534006,0,"อาคารจอดรถ"],["commercial",38.813,141.628,14.37,11.415,1.6302,"W",607747870,0,"อาคารพาณิชย์"],["apartment",39.688,60.439,11,13,1.5834,"W",891340280,6],["apartment",45.392,120.871,10.15,13.36,1.7316,"W",526701516,6],["shop",37.606,78.788,10,8,1.5916,"W",300901773],["utility",38.265,99.881,9.398,7.132,1.6401,"W",462640342],["commercial",76.47,59.948,11,10,1.6833,"W",327589353,4],["commercial",74.738,120.675,10.235,9.568,1.3887,"W",839631807,4],["shop",71.883,40.009,13,9,1.6333,"W",97894022],["shop",71.956,143.468,13.293,9.565,1.6673,"W",3276548],["apartment",78.364,80.032,9,8,1.6479,"W",603916807,4],["commercial",77.835,100.463,8.127,7.447,1.3431,"W",55788850,4],["utility",64.408,35.104,9,5,1.5571,"W",715736622],["utility",63.346,142.252,7.989,4.46,1.4719,"W",830849068],["collapsed",53.724,39.346,12,9,1.475,"W",302484148],["collapsed",53.511,141.557,13.132,8.45,1.4602,"W",608513579],["apartment",17.61,78.732,9,8,1.4766,"W",750692630,3],["apartment",17.424,101.843,8.905,7.752,1.7844,"W",609915128,3],["car",50.832,74.19,5,2.6,0.0668,"C",536424197],["car",52.778,109.982,4.417,2.463,2.9048,"C",426381937],["roadblock",55.161,77.141,2,4,1.3473,"C",163850335],["roadblock",54.505,101.528,1.986,4.123,2.0003,"C",362880785],["rubble",70.341,50.095,5,4,1.0686,"C",685317677],["rubble",69.723,131.648,4.723,3.53,1.7836,"C",622742833],["car",62.356,62.365,5,2.6,1.4263,"C",875251256],["car",65.871,118.347,4.874,2.858,1.5373,"C",452178329],["barrier",24.005,48.729,2,5,1.4855,"C",679039858],["barrier",24.253,130.922,2.079,4.715,1.3396,"C",605823439],["canal",103,90,128,10,1.5708,"T",120264458,0,"คลอง"],["stall",24,80.267,5,3,1.5376,"C",409873825],["stall",23,89.267,5,3,1.595,"C",68606159],["stall",24.414,99.681,5,3,1.5039,"C",289353247],["crates",93,84.153,5,3,1.5758,"C",292852658],["crates",93,96.153,5,3,1.7254,"C",888855762]],
 cap:{spawn:[[22,36],[88,144]],A:[59,87],B:[59,119],flanks:[[85,71],[33,105]],items:[["sandbags",54.421,97.002,1.6,5,2.0002,"C",296551488],["sandbags",69.78,89.187,1.6,5,0.2002,"C",705133088],["sandbags",67.822,72.756,1.6,5,-1.1414,"C",863531695],["sandbags",46.098,82.692,1.6,5,-2.9414,"C",451282778],["sandbags",54.058,106.247,1.6,5,-1.8301,"C",546728147],["sandbags",48.068,112.776,1.6,5,-3.0301,"C",224549273],["flagpole",56,90,0.6,0.6,1.5708,"N",486758409],["flagpole",56,122,0.6,0.6,1.5708,"N",228608188]],fix:{40:["sandbags",51.421,91.002,1.6,5,2.0002,"C",296551488],44:["sandbags",54.058,112.247,1.6,5,-1.8301,"C",546728147]}},
 base:{spawn:[[88,36],[22,144]],A:[55,91],B:[39,129],flanks:[[81,109],[29,73]],items:[["barricade",54.785,126.614,1.6,6,0.1641,"W",296551488],["barricade",53.137,114.852,1.6,6,-0.7859,"W",863531695],["barricade",41.942,113.273,1.6,6,-1.3859,"W",451282778],["barricade",34.808,113.559,1.6,6,-1.8359,"W",546728147],["sandbags",49.827,92.38,1.6,5,2.6277,"C",966718035],["sandbags",54.431,104.984,1.6,5,1.6277,"C",534118758],["flagpole",39,129,0.6,0.6,1.5708,"N",784877996]],fix:{42:["barricade",41.942,113.273,1.6,6,-1.3859,"C",451282778],44:["sandbags",49.827,92.38,1.6,5,2.6277,"W",966718035]}},
 destroy:{spawn:[[88,36],[22,144]],A:[57,93],B:[33,121],flanks:[[83,111],[29,73]],items:[["objective",57,93,4,4,1.5708,"W",5,0,"เป้าหมาย A"],["sandbags",65.593,92.359,1.6,5,-0.1693,"C",296551488],["sandbags",68.527,86.404,1.6,5,-0.9693,"C",705133088],["sandbags",49.058,78.793,1.6,5,-1.7693,"C",863531695],["objective",33,121,4,4,1.5708,"W",5,0,"เป้าหมาย B"],["sandbags",37.046,114.912,1.6,5,-0.3247,"C",451282778],["sandbags",39.28,110.954,1.6,5,-1.1247,"C",546728147],["sandbags",30.228,113.496,1.6,5,-1.9247,"C",224549273]]},
 escort:{spawn:[[22,36],[88,144]],A:[60,86.011],B:[85,132],flanks:[[87,69],[33,105]],items:[["vehicle",29,54,7,4,1.5708,"N",296551488,0,"รถคุ้มกัน"],["checkpoint",60,86.011,10,10,1.5708,"N",705133088],["checkpoint",85,132,10,10,1.5708,"N",863531695]],fix:{27:["roadblock",54.505,106.528,1.986,4.123,2.0003,"C",362880785]}}},
forest:{highs:[[34,64,13,10,1.2708],[86,116,12,11,1.7708]],
 roads:[["dirt",7,[[60,30],[54,54],[62,72],[60,90],[58,110],[67,128],[60,151]]],["dirt",6,[[60,10],[60,30]]],["dirt",6,[[60,150],[60,170]]],["track",4,[[60,20],[34,40],[24,62],[26,84.048],[32,114],[38,140],[60,148]]],["track",4,[[60,20],[86,38],[98,66],[94,95.952],[96,118],[82,142],[60,148]]]],
 items:[["river",6,91.619,9,4.6,1.5708,"T",734250944],["river",10,89.884,9,4.6,1.5708,"T",324998432],["river",14,88.156,9,4.6,1.5708,"T",285296055],["river",18,86.543,9,4.6,1.5708,"T",537955157],["river",34,83.01,9,4.6,1.5708,"T",875287947],["river",38,83.134,9,4.6,1.5708,"T",630833341],["river",42,83.684,9,4.6,1.5708,"T",499201573],["river",46,84.627,9,4.6,1.5708,"T",357244655],["river",50,85.904,9,4.6,1.5708,"T",781588905],["river",54,87.436,9,4.6,1.5708,"T",114031723],["river",66,92.564,9,4.6,1.5708,"T",785866989],["river",70,94.096,9,4.6,1.5708,"T",201545351],["river",74,95.373,9,4.6,1.5708,"T",424225667],["river",78,96.316,9,4.6,1.5708,"T",834997447],["river",82,96.866,9,4.6,1.5708,"T",581320409],["river",86,96.99,9,4.6,1.5708,"T",141006698],["river",102,93.457,9,4.6,1.5708,"T",672227228],["river",106,91.844,9,4.6,1.5708,"T",366698268],["river",110,90.116,9,4.6,1.5708,"T",971613448],["river",114,88.381,9,4.6,1.5708,"T",39201128],["bridge",60,90,20,12,1.5708,"N",915197786,0,"สะพานใหญ่"],["ford",26,84.048,14,11,1.5708,"N",62183088],["ford",94,95.952,14,11,1.5708,"N",128024474],["thicket",49.707,75.293,7,5,1.2708,"WC",191933621],["thicket",71,105,7,5,1.2708,"WC",7105563],["command",41,154,13,10,1.7208,"W",940102497,0,"ศูนย์บัญชาการป่า"],["logging",96,44,16,11,1.3708,"W",452074377,0,"โรงเลื่อยร้าง"],["tower",45.465,40.404,5,5,1.5349,"W",467963033],["tower",41.316,139.089,5.025,4.514,1.9361,"W",960292749],["cabin",24.502,39.915,9,7,1.2051,"W",72518447],["tent",74.981,35.235,8,6,1.7838,"W",948838473],["tent",75.285,143.427,8.922,6.488,1.2858,"W",524419940],["shelter",87.046,48.599,9,6,1.3395,"W",547985036],["shelter",94.415,128.875,9.925,5.924,1.8112,"W",18448069],["thicket",45.44,51.357,9,8,1.1856,"W",799195762],["thicket",48.517,132.204,8.853,7.438,1.8831,"W",624172153],["thicket",73.314,62.64,10,7,1.9416,"W",278845714],["thicket",72.224,117.072,8.866,6.644,1.0724,"W",167209267],["thicket",41.683,66.831,8,7,1.3902,"W",395232174],["thicket",41.854,116.063,8.94,6.597,2.0197,"W",708054398],["thicket",16.703,52.562,11,9,1.4031,"W",647477198],["thicket",14.96,124.72,11.4,8.152,1.8581,"W",732433643],["thicket",108.391,71.426,12,8,1.7634,"W",578312221],["thicket",105.173,112.674,12.225,8.032,1.3401,"W",846615418],["rock",67.033,71.776,5,4,1.0745,"W",862701338],["rock",64.361,107.672,5.099,3.962,2.1291,"W",520968437],["rock",62.56,44.824,6,5,1.9732,"W",599960744],["rock",55.98,140.361,5.504,4.701,0.8777,"W",189169316],["log",52.719,69.897,9,2.4,0.7948,"C",322443486],["log",51.439,106.888,9.888,2.326,2.3276,"C",821037559],["log",85.513,59.181,9,2.4,1.8879,"C",902257889],["log",86.23,124.537,9.722,2.195,1.3464,"C",308711251],["barricade",52.284,99.692,1.817,6.51,1.9852,"C",675119607],["barricade",22.264,74.546,2,6,1.1014,"C",371327807],["barricade",19.343,108.15,2.084,6.269,1.7566,"C",164306055],["crates",31.052,46.153,5,4,1.2953,"C",369848091],["crates",32.53,129.296,5.298,3.538,1.7647,"C",90886302],["crates",92.535,79.179,5,4,1.9288,"C",104263680],["crates",91.629,104.538,5.182,4.033,1.2707,"C",26548200]],
 cap:{spawn:[[60,22],[60,158]],A:[59,91],B:[59,133],flanks:[[95,91],[23,91]],items:[["sandbags",52.608,95.844,1.6,5,2.4559,"C",361023455],["sandbags",64.889,100.537,1.6,5,0.6559,"C",511317558],["sandbags",67.514,84.034,1.6,5,-0.6857,"C",915093658],["sandbags",55.232,79.342,1.6,5,-2.4857,"C",143606781],["sandbags",58.843,123.68,1.6,5,-1.0108,"C",663396524],["sandbags",52.431,124.177,1.6,5,-2.2108,"C",603748692],["flagpole",56,94,0.6,0.6,1.5708,"N",173841469],["flagpole",56,136,0.6,0.6,1.5708,"N",45869356]]},
 base:{spawn:[[24,24],[96,156]],A:[59,91],B:[89,137],flanks:[[91,73],[27,109]],items:[["barricade",100.353,124.349,1.6,6,5.4404,"W",361023455],["barricade",92.616,121.414,1.6,6,4.9404,"W",511317558],["barricade",85.477,118.393,1.6,6,4.4904,"W",915093658],["barricade",77.28,126.108,1.6,6,3.8904,"W",143606781],["barricade",73.709,132.29,1.6,6,3.4404,"W",663396524],["barricade",69.323,140.198,1.6,6,2.9404,"W",603748692],["tower",103.722,134.126,5,5,1.5708,"W",173841469],["tower",79.114,151.281,5,5,1.5708,"W",45869356],["sandbags",64.175,100.998,1.6,5,1.5533,"C",492333374],["sandbags",75.993,87.77,1.6,5,0.5533,"C",829784479],["flagpole",89,137,0.6,0.6,1.5708,"N",533950725]]},
 destroy:{spawn:[[96,24],[24,156]],A:[31,73],B:[31,137],flanks:[[85,107],[15,63]],items:[["objective",31,73,4,4,1.5708,"W",5,0,"เป้าหมาย A"],["sandbags",35.187,67.928,1.6,5,-0.6867,"C",361023455],["sandbags",30.965,64.321,1.6,5,-1.4867,"C",511317558],["sandbags",25.75,66.964,1.6,5,-2.2867,"C",915093658],["objective",31,137,4,4,1.5708,"W",5,0,"เป้าหมาย B"],["sandbags",39.019,133.047,1.6,5,-0.4178,"C",143606781],["sandbags",37.301,125.958,1.6,5,-1.2178,"C",663396524],["sandbags",27.542,129.786,1.6,5,-2.0178,"C",603748692]]},
 escort:{spawn:[[60,22],[60,158]],A:[59.914,90.855],B:[60,151],flanks:[[95,91],[25,91]],items:[["vehicle",60,39,7,4,1.8158,"N",361023455,0,"รถคุ้มกัน"],["checkpoint",59.914,90.855,10,10,1.5708,"N",511317558],["checkpoint",60,151,10,10,1.5708,"N",915093658]]}},
port:{highs:[[76,72,12,8,1.5708],[40,108,12,8,1.5708]],
 roads:[["concrete",9,[[24,16],[24,54],[24,90],[60,90],[92,90],[92,124],[92,160]]],["concrete",7,[[-4,24],[108,24]]],["concrete",7,[[-4,60],[108,60]]],["concrete",7,[[-4,120],[108,120]]],["concrete",7,[[-4,156],[108,156]]],["concrete",6,[[24,-6],[24,186]]],["concrete",6,[[92,-6],[92,186]]],["rail",5,[[3,-6],[3,186]]],["rail",5,[[9,-6],[9,186]]]],
 items:[["sea",117,90,192,14,1.5708,"T",219763010],["gantry",48,101,12,8,1.5708,"W",623178822,0,"ลานเครน"],["barrier",69,77,2,8,1.7875,"C",85137201],["barrier",69,103,2,8,1.3541,"C",592164940],["containerRow",51,76,20,5,1.5308,"WX",720102245],["control",13,174,9,9,1.5708,"W",905621500,0,"หอควบคุมท่าเรือ"],["command",78,172,14,10,1.5708,"W",229428972,0,"อาคารบัญชาการ"],["containerRow",14.482,42.722,22,6,1.6875,"W",465401408],["containerRow",16.379,136.803,20.881,6.368,1.4367,"W",253578098],["containerRow",36.881,39.557,20,6,1.6408,"W",272619313],["containerRow",35.82,136.74,22.36,5.633,1.8222,"W",848593094],["containerRow",47.815,41.634,14,5,1.4542,"W",271975880],["containerRow",46.869,137.544,15.241,5.267,1.3435,"W",511552908],["containerRow",74.447,42.915,22,6,1.6573,"W",636047567],["containerRow",72.891,138.466,23.473,6.158,1.8659,"W",932010291],["containerRow",78.165,76.148,20,6,1.4809,"W",249195059],["containerRow",77.678,104.358,18.939,6.718,1.8626,"W",351062210],["containerRow",35.628,74.517,6,16,1.5322,"W",76776576],["containerRow",34.94,104.32,6.036,15.053,1.3128,"W",49529510],["fueltank",84.681,44.352,9,9,1.6223,"W",533170599],["containerRow",35.382,8.83,12,6,1.5637,"W",155001228],["containerRow",41.601,168.513,10.959,5.395,1.6748,"W",805622909],["forklift",67.738,52.429,5,3,1.1674,"C",290514062],["forklift",67.959,130.741,5.243,3.176,2.3095,"C",783506662],["pallets",79.317,15.295,6,5,1.4641,"C",361782834],["pallets",76.311,160.418,5.887,5.501,1.884,"C",766811856],["pipes",100.949,68.656,10,3,1.6166,"C",511943267],["pipes",98.258,111.961,10.232,2.713,1.7025,"C",663445221],["generator",17.544,73.263,5,4,1.6332,"C",253312114],["generator",17.859,108.908,4.943,4.233,1.8476,"C",618444895],["pallets",71.437,72.346,5,4,1.8561,"C",333632424],["pallets",82.925,112.081,5.539,4.09,1.1496,"C",773387542],["containers",48.691,51.35,4,7,1.55,"C",41579893],["containers",52.346,130.362,3.954,6.231,1.5045,"C",586219794]],
 cap:{spawn:[[20,8],[94,172]],A:[59,89],B:[91,139],flanks:[[97,71],[23,109]],items:[["sandbags",55.131,100.063,1.6,5,2.0717,"C",286080500],["sandbags",69.596,95.952,1.6,5,0.2717,"C",894312694],["sandbags",64.283,79.352,1.6,5,-1.0699,"C",774566360],["sandbags",46.282,83.926,1.6,5,-2.8699,"C",970342057],["sandbags",97.364,129.396,1.6,5,-1.0615,"C",183067530],["sandbags",83.992,130.521,1.6,5,-2.2615,"C",272389529],["flagpole",56,92,0.6,0.6,1.5708,"N",804976735],["flagpole",88,142,0.6,0.6,1.5708,"N",274126420]]},
 base:{spawn:[[60,6],[60,174]],A:[59,91],B:[59,157],flanks:[[99,91],[19,91]],items:[["barricade",76.338,149.934,1.6,6,-0.3142,"W",286080500],["barricade",65.034,140.416,1.6,6,-0.8142,"W",894312694],["barricade",63.829,143.746,1.6,6,-1.2642,"W",774566360],["barricade",54.373,141.684,1.6,6,-1.8642,"W",970342057],["barricade",48.172,148.221,1.6,6,-2.3142,"W",183067530],["barricade",43.85,149.854,1.6,6,-2.8142,"W",272389529],["sandbags",55.312,99.833,1.6,5,2.0587,"C",293731923],["sandbags",64.607,100.425,1.6,5,1.0587,"C",765814485],["flagpole",59,157,0.6,0.6,1.5708,"N",3920714]]},
 destroy:{spawn:[[94,8],[28,172]],A:[71,91],B:[25,141],flanks:[[105,111],[41,83]],items:[["objective",71,91,4,4,1.5708,"W",5,0,"เป้าหมาย A"],["sandbags",83.632,83.818,1.6,5,-0.2828,"C",286080500],["sandbags",72.751,83.934,1.6,5,-1.0828,"C",894312694],["sandbags",68.545,81.386,1.6,5,-1.8828,"C",774566360],["objective",25,141,4,4,1.5708,"W",5,0,"เป้าหมาย B"],["sandbags",30.175,134.899,1.6,5,-0.8673,"C",970342057],["sandbags",24.229,133.037,1.6,5,-1.6673,"C",183067530],["sandbags",9.751,136.005,1.6,5,-2.4673,"C",272389529]]},
 escort:{spawn:[[20,8],[94,172]],A:[56,90],B:[92,160],flanks:[[93,73],[21,111]],items:[["vehicle",24,25,7,4,1.5708,"N",286080500,0,"รถคุ้มกัน"],["checkpoint",56,90,10,10,1.5708,"N",894312694],["checkpoint",92,160,10,10,1.5708,"N",774566360]]}}};
/* LAYOUT:END */
/* ค่าของแผนที่ที่ใช้อยู่ setMap() เติมให้ พิกัดในสนาม x = แนวขวาง, y = แนวยาว กลางสนามอยู่ที่ (60, 90) ทุกแผนที่
   กรอบ = [x0, x1, y0, y1] ถ้าหมุนเฉียงจะมีต่อท้าย [กลาง x, กลาง y, ครึ่งกว้าง, ครึ่งลึก, cos, sin] และสี่ค่าแรกคือกรอบนอก
   AXIS = ทิศจากจุดเกิดฝ่ายบุกไปฝ่ายป้องกัน, HOLD = จุดตั้งแนวสกัดรถบนถนนหลังจุด A, SIGHT = กำแพงที่ไม่นับเป้าหมายภารกิจ */
let MAP=null,FIELD=null,GW=0,GH=0,solid=null,STAGE=0; /* STAGE 1 = สนามเปลี่ยนถาวรแล้ว */
const SPAWN={},POINTS=[{n:'A'},{n:'B'}],SIDES=[],HIGHS=[],WALLS=[],COVER=[],WATER=[],BLOCK=[],PIECES=[],ROAD=[],SIGHT=[],AXIS={x:0,y:1},HOLD={x:0,y:0};
const TYPES={cap:'ยึดจุด',base:'บุกฐาน',destroy:'ทำลายเป้าหมาย',escort:'คุ้มกันรถ'};
/* แต่ละเบราว์เซอร์ปัดเศษ Math.hypot, sin, cos และ ** ไม่เท่ากัน เล่นกับคนต้องได้ผลตรงกันทุกบิต
   ค่าที่มีผลต่อการรบจึงใช้สามตัวนี้ ซึ่งมีแค่บวก ลบ คูณ หาร และ sqrt  (atan2 กับ exp ใช้ได้เฉพาะทิศหันและความจำของทหาร) */
const hyp=(x,y)=>Math.sqrt(x*x+y*y);
const wave=(x,n)=>{const k=Math.round(x/1.5707963267948966),y=x-k*1.5707963267341256-k*6.077100506506192e-11,z=y*y,q=(k+n)&3,
 v=q&1?1-z/2+z*z*(4.16666666666666019037e-2+z*(-1.38888888888741095749e-3+z*(2.48015872894767294178e-5+z*(-2.75573143513906633035e-7+z*(2.0875723212981748279e-9-z*1.13596475577881948265e-11)))))
  :y+y*z*(-1.66666666666666324348e-1+z*(8.33333333332248946124e-3+z*(-1.98412698298579493134e-4+z*(2.75573137070700676789e-6+z*(-2.50507602534068634195e-8+z*1.58969099521155010221e-10)))));return q>1?-v:v;};
const sin=x=>wave(x,0),cos=x=>wave(x,1);
const inR=(x,y,r,p=0)=>{if(r.length<5)return x>=r[0]-p&&x<=r[1]+p&&y>=r[2]-p&&y<=r[3]+p;const a=x-r[4],b=y-r[5];return Math.abs(a*r[8]+b*r[9])<=r[6]+p&&Math.abs(b*r[8]-a*r[9])<=r[7]+p;};
/* กล่องหมุน: ถ้ามุมตรงกับแกนใช้กรอบธรรมดา ซึ่งคำนวณเร็วกว่า */
function rect(x,y,w,d,a){
 const c=cos(a),s=sin(a),q=Math.abs(s)>.999999;if(q||Math.abs(s)<.001)return q?[x-d/2,x+d/2,y-w/2,y+w/2]:[x-w/2,x+w/2,y-d/2,y+d/2];
 const ex=(Math.abs(c)*w+Math.abs(s)*d)/2,ey=(Math.abs(s)*w+Math.abs(c)*d)/2;return[x-ex,x+ex,y-ey,y+ey,x,y,w/2,d/2,c,s];
}
const dist=(a,b)=>hyp(a.x-b.x,a.y-b.y);

/* grid pathfinding: one distance field per goal cell */
const C=2;let fields=new Map(),opens=new Map();
const cell=(x,y)=>Math.max(0,Math.min(GH-1,(y-FIELD.y0)/C|0))*GW+Math.max(0,Math.min(GW-1,(x-FIELD.x0)/C|0));
const mid=c=>({x:FIELD.x0+c%GW*C+1,y:FIELD.y0+(c/GW|0)*C+1});
/* ความลึกเข้าไปในน้ำ: มากกว่า 0 คืออยู่ในน้ำ */
function waterAt(x,y){let d=-1e9;for(const r of WATER){if(r.length<5)d=Math.max(d,Math.min(x-r[0],r[1]-x,y-r[2],r[3]-y));else{const a=x-r[4],b=y-r[5];d=Math.max(d,Math.min(r[6]-Math.abs(a*r[8]+b*r[9]),r[7]-Math.abs(b*r[8]-a*r[9])));}}return d;}
function blockedGrid(p){const g=new Uint8Array(GW*GH);for(let c=0;c<g.length;c++){const{x,y}=mid(c);if(BLOCK.some(r=>inR(x,y,r,p))||waterAt(x,y)>.4-p)g[c]=1;}return g;}
/* ช่องว่างที่ใกล้จุดนี้ที่สุดและเดินถึงได้ */
function openNear(x,y){
 const c=cell(x,y);if(!solid[c])return{x,y};let k=opens.get(c);
 if(k===undefined){let bd=1e9;const f=field(cell((SPAWN.att[0]+SPAWN.att[1])/2,(SPAWN.att[2]+SPAWN.att[3])/2)),a=mid(c);k=c;for(let i=0;i<solid.length;i++)if(!solid[i]&&f[i]<1e9){const d=dist(a,mid(i));if(d<bd){bd=d;k=i;}}opens.set(c,k);}
 return mid(k);
}
/* แยกชิ้นในสนามเป็นกำแพง ที่กำบัง และน้ำ ตามสภาพสนามตอนนี้ */
function sortPieces(){const L={W:WALLS,C:COVER,T:WATER,X:[]};for(const k in L)L[k].length=0;for(const p of PIECES)L[STAGE&&p.evo||p.k].push(p.r);BLOCK.length=SIGHT.length=0;BLOCK.push(...WALLS,...COVER);SIGHT.push(...WALLS.filter(r=>PIECES[r.i].t!=='objective'));}
function setStage(n){if(STAGE===n)return;STAGE=n;sortPieces();if(PIECES.some(p=>p.evo==='X')){solid=blockedGrid(.4);fields=new Map();opens=new Map();}}
/* type = ภารกิจ (cap, base, destroy, escort) แต่ละภารกิจมีผังของตัวเอง ถ้าไม่ระบุใช้ยึดจุด */
function setMap(id,type){
 const m=MAPS.find(a=>a.id===id)||MAPS[0],k=TYPES[type]?type:'cap';if(MAP&&MAP.id===m.id&&MAP.type===k)return MAP;
 const D=LAYOUT[m.id],q=D[k],fill=(a,list)=>{a.length=0;a.push(...list);},at=p=>({x:p[0],y:p[1]}),SP=9;
 FIELD={x0:60-m.S/2,x1:60+m.S/2,y0:90-m.L/2,y1:90+m.L/2};GW=m.S/C;GH=m.L/C;fields=new Map();opens=new Map();
 const items=[...D.items,...q.items].map((p,i)=>q.fix&&q.fix[i]||p).map(([t,x,y,w,d,r,b,s,h,label])=>({t,x,y,w,d,r,b,s,h,label}));
 fill(PIECES,items.filter(p=>p.b!=='N').map((p,i)=>{const r=rect(p.x,p.y,p.w,p.d,p.r);r.i=i;return{t:p.t,k:p.b[0],r,item:p,...(p.b[1]?{evo:p.b[1]}:{})};}));
 STAGE=0;sortPieces();
 fill(HIGHS,D.highs.map(h=>rect(...h)));
 ['att','def'].forEach((s,i)=>{const[x,y]=q.spawn[i];SPAWN[s]=[x-SP,x+SP,y-SP,y+SP];});
 {const[a,b]=q.spawn,l=hyp(b[0]-a[0],b[1]-a[1]);AXIS.x=(b[0]-a[0])/l;AXIS.y=(b[1]-a[1])/l;}
 Object.assign(POINTS[0],at(q.A),{place:PLACE_A[m.id+'_'+k]||PLACE_A[k]||m.a});Object.assign(POINTS[1],at(q.B),{place:PLACE_B[k]});
 /* ชื่อซ้ายขวานับจากฝ่ายบุก ตรงกับปุ่มสั่งการ */
 fill(SIDES,q.flanks.map(p=>({...at(p),place:(p[0]>q.flanks[0][0]||p[0]>q.flanks[1][0])?'ทางอ้อมขวา':'ทางอ้อมซ้าย'})));
 MAP={id:m.id,type:k,name:m.name,th:m.th,evo:m.evo,items,roads:D.roads,highs:D.highs,spans:items.filter(p=>p.t==='bridge').concat(items.filter(p=>p.t==='ford')).map(p=>rect(p.x,p.y,p.w,p.d,p.r))};
 MAP.sites=m.evo.hit.at==='fords'?items.filter(p=>p.t==='ford').map(p=>({x:p.x,y:p.y})):m.evo.hit.at.map(at);
 solid=blockedGrid(.4);
 /* ถนนของรถคุ้มกัน: เส้นแรกในรายการถนน แบ่งครึ่งความยาว จุด A ของภารกิจคุ้มกันรถอยู่ตรงกลางพอดี */
 const S=D.roads[0][2].map(at),half=S.slice(1).reduce((a,p,i)=>a+dist(S[i],p),0)/2;let left=half;ROAD.length=0;
 for(let i=1;i<S.length;i++){const l=dist(S[i-1],S[i]);if(left<=l){const c={x:S[i-1].x+(S[i].x-S[i-1].x)*left/l,y:S[i-1].y+(S[i].y-S[i-1].y)*left/l};ROAD.push({S:[...S.slice(0,i),c],len:half},{S:[c,...S.slice(i)],len:half});break;}left-=l;}
 const h=carAt(LEG+LEG*BACK/half);HOLD.x=h.x;HOLD.y=h.y;
 return MAP;
}
/* ตำแหน่งรถที่เวลา s: แต่ละช่วงใช้เวลาคุม LEG วินาทีเท่ากันทุกแผนที่ */
const LEG=60,BACK=16; /* BACK = ระยะตั้งแนวหลังจุด A เมื่อสกัดรถ */
function carAt(s){const k=s<LEG?0:1,{S,len}=ROAD[k];let d=Math.min(1,s/LEG-k)*len;for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],l=dist(a,b);if(d<=l||i===S.length-1){const t=l?Math.min(1,d/l):0;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,dir:Math.atan2(b.x-a.x,b.y-a.y),s};}d-=l;}}
const NB=[[1,0,10],[-1,0,10],[0,1,10],[0,-1,10],[1,1,14],[1,-1,14],[-1,1,14],[-1,-1,14]];
function field(goal){
 let f=fields.get(goal);if(f)return f;
 f=new Int32Array(GW*GH).fill(1e9);f[goal]=0;const q=[[goal]];
 for(let d=0;d<q.length;d++)for(const c of q[d]||[]){
  if(f[c]<d)continue;const i=c%GW,j=c/GW|0;
  for(const[a,b,w]of NB){const x=i+a,y=j+b;if(x<0||y<0||x>=GW||y>=GH)continue;const n=y*GW+x;
   if(solid[n]||(a&&b&&(solid[j*GW+x]||solid[y*GW+i])))continue;
   if(d+w<f[n]){f[n]=d+w;(q[d+w]||(q[d+w]=[])).push(n);}}
 }
 if(fields.size>1500)fields.clear();fields.set(goal,f);return f;
}
/* เรียกหลายหมื่นครั้งต่อวินาที จึงตัดกล่องที่อยู่ไกลออกก่อน และไม่สร้าง array ใหม่ */
function crosses(a,b,list,p=0){
 const ax=a.x,ay=a.y,dx=b.x-ax,dy=b.y-ay,P=p>0?p*1.42:p,lx=Math.min(ax,b.x)-P,hx=Math.max(ax,b.x)+P,ly=Math.min(ay,b.y)-P,hy=Math.max(ay,b.y)+P;
 for(let i=0;i<list.length;i++){const r=list[i];if(r[0]>hx||r[1]<lx||r[2]>hy||r[3]<ly)continue;let t0=0,t1=1;
  if(r.length>4){ /* หมุนเส้นเข้าแกนของกล่องแล้วตัดแบบเดียวกัน */
   const c=r[8],s=r[9],ox=ax-r[4],oy=ay-r[5],px=ox*c+oy*s,py=oy*c-ox*s,ex=dx*c+dy*s,ey=dy*c-dx*s,w=r[6]+p,d=r[7]+p;if(w<=0||d<=0)continue;
   if(Math.abs(ex)>=1e-9){const u=(-w-px)/ex,v=(w-px)/ex;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)continue;}else if(Math.abs(px)>w)continue;
   if(Math.abs(ey)>=1e-9){const u=(-d-py)/ey,v=(d-py)/ey;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)continue;}else if(Math.abs(py)>d)continue;
   return r;}
  if(Math.abs(dx)>=1e-9){const u=(r[0]-p-ax)/dx,v=(r[1]+p-ax)/dx;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)continue;}
  if(Math.abs(dy)>=1e-9){const u=(r[2]-p-ay)/dy,v=(r[3]+p-ay)/dy;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)continue;}
  return r;}
 return null;
}
/* สภาพสนามและควันของการรบที่กำลังคำนวณ battle() ตั้งให้ทุกก้าว */
let WEATHER=null,SMOKE=null,RUSH=1; /* RUSH = ตัวคูณความเร็วก่อนปะทะ */
/* มองผ่านควันไม่ได้ ยกเว้นอยู่ใกล้กันไม่เกิน 6 */
function smoky(a,b){const dx=b.x-a.x,dy=b.y-a.y,q=dx*dx+dy*dy;if(q<36)return false;const t=Math.max(0,Math.min(1,((SMOKE.x-a.x)*dx+(SMOKE.y-a.y)*dy)/q));const x=a.x+dx*t-SMOKE.x,y=a.y+dy*t-SMOKE.y;return x*x+y*y<SMOKE.r*SMOKE.r;}
/* เนินที่สูงบังแนวยิง ยกเว้นฝั่งใดฝั่งหนึ่งขึ้นไปยืนบนเนินนั้นแล้ว นับเฉพาะส่วนที่ลึกจากขอบ CREST เพราะขั้นล่างเตี้ยเกินจะบัง */
const CREST=1.5,hill=[null],ridged=(a,b)=>{for(let i=0;i<HIGHS.length;i++){const r=HIGHS[i];if(!inR(a.x,a.y,r,-CREST)&&!inR(b.x,b.y,r,-CREST)&&(hill[0]=r,crosses(a,b,hill,-CREST)))return true;}return false;};
const los=(a,b)=>!crosses(a,b,WALLS)&&!ridged(a,b)&&!(SMOKE&&smoky(a,b));
const reach=r=>WEATHER?Math.min(r*(WEATHER.rng||1),WEATHER.cap||1e9):r;
const mud=u=>WEATHER&&WEATHER.slow&&(!WEATHER.ford||MAP.spans.some((r,i)=>i&&inR(u.x,u.y,r)))?WEATHER.slow:1;
/* cover protects only when it stands between shooter and a target close behind it */
let CAR=null; /* the escort vehicle is moving cover */
const one=[null],shields=(r,from,to)=>inR(to.x,to.y,r,3)&&(one[0]=r,crosses(from,to,one,.3)!==null);
const covered=(from,to)=>{for(let i=0;i<COVER.length;i++)if(shields(COVER[i],from,to))return true;return!!CAR&&shields(CAR,from,to);};
/* per-round hit chance: ~22% at max range, ~66% up close, before modifiers */
function hitChance(u,f,rng,high){
 const near=Math.max(0,1-dist(u,f)/rng);
 let p=HIT*u.t.acc*(1+2*near*near);
 if(u.moving)p*=.75;if(f.moving)p*=.55;if(covered(u,f))p*=.4;
 p*=1-.6*u.supp;if(high)p*=1.15;
 return Math.min(.85,p);
}
function step(u,tx,ty,dt){
 if(solid[cell(tx,ty)])({x:tx,y:ty}=openNear(tx,ty));
 let gx=tx,gy=ty;
 const goal=cell(tx,ty);
 if(cell(u.x,u.y)!==goal){
  const f=field(goal),c=cell(u.x,u.y),i=c%GW,j=c/GW|0;let best=f[c],bn=-1;
  for(const[a,b]of NB){const x=i+a,y=j+b;if(x<0||y<0||x>=GW||y>=GH)continue;const n=y*GW+x;
   if(a&&b&&(solid[j*GW+x]||solid[y*GW+i]))continue;if(f[n]<best){best=f[n];bn=n;}}
  if(bn>=0&&bn!==goal)({x:gx,y:gy}=mid(bn));
 }
 const dx=gx-u.x,dy=gy-u.y,l=hyp(dx,dy);if(l<.3)return;
 const s=Math.min(l,u.spd*(u.supp>.6?.4:1)*mud(u)*RUSH*dt);let nx=u.x+dx/l*s,ny=u.y+dy/l*s;
 /* ตัดมุมช่องเฉียงอาจแตะช่องทึบ ให้ไถลตามแกนเดียว หรือกลับเข้ากลางช่องก่อน */
 if(solid[cell(nx,ny)]&&!solid[cell(u.x,u.y)]){if(!solid[cell(nx,u.y)])ny=u.y;else if(!solid[cell(u.x,ny)])nx=u.x;else{const m=mid(cell(u.x,u.y)),d=hyp(m.x-u.x,m.y-u.y)||1,k=Math.min(d,s)/d;nx=u.x+(m.x-u.x)*k;ny=u.y+(m.y-u.y)*k;}}
 u.moving=true;u.x=nx;u.y=ny;u.dir=Math.atan2(dx,dy);u.walk+=s;
}

function makeUnit(army,uid,side,x,y,rand=Math.random){
 const t=uid<0?TANK:UNITS[uid],share=army.filter(a=>UNITS[a].team===t.team).length/army.length,B=TEAM_BONUS[t.team]||{},up=k=>1+(B[k]||0)*share;
 const u={t,side,x,y,rng:t.rng*up('rng'),hp:t.hp,spd:t.spd,dps:t.dps,def:t.def,dir:faceOf(side),walk:0,tgt:null,think:rand()*.3,shot:0,dead:0,dmg:t.dmg,supp:0,ammo:t.mag,cool:0,moving:false,team:0,ox:(rand()-.5)*12,oy:(rand()-.5)*10,seen:[],scan:0};
 u.hp*=up('hp');u.spd*=up('spd');u.dps*=up('dmg');u.dmg*=up('dmg');u.def+=(B.def||0)*share;
 u.max=u.hp;return u;
}
/* จุดเกิดเรียงแถวหน้ากระดานแถวละ 7 คน หันไปทางจุดเกิดอีกฝ่าย แถวแรกอยู่หน้าสุด */
const faceOf=side=>side==='att'?Math.atan2(AXIS.x,AXIS.y):Math.atan2(-AXIS.x,-AXIS.y);
const slotAt=(side,k)=>{const r=SPAWN[side],n=7,f=side==='att'?1:-1,a=5.2-(k/n|0)*2.6,b=(k%n-3)*7/3,lim=(v,i)=>Math.max(r[i]+.2,Math.min(r[i+1]-.2,v));
 return{x:lim((r[0]+r[1])/2+(AXIS.x*a+AXIS.y*b)*f,0),y:lim((r[2]+r[3])/2+(AXIS.y*a-AXIS.x*b)*f,2)};};
/* armies: {field:[ids], reserve:[ids], cards:[รหัสการ์ดเสริม]}  แผนที่ seed และกองทัพเดิมได้ผลเดิม */
function newBattle(type,att,def,wager,seed=Math.random()*2**32>>>0){
 setMap(MAP.id,type);
 const G={seed,rand:seeded(seed),type,t:180,idx:0,prog:0,back:0,bonus:false,wager,over:false,overtime:false,wentOT:false,winner:null,why:'',units:[],
  reserve:{att:att.reserve.slice(),def:def.reserve.slice()},released:{},army:{},lost:{att:0,def:0},
  obj:{hp:1000},car:carAt(0),contact:false,cards:{att:{},def:{}},strikes:[],booms:[],post:{att:{},def:{}},postReady:{att:{},def:{}},map:MAP.id,plan:{},bot:{},evo:{i:0,cond:null,stage:0,hit:null,smoke:null,log:[]},world:new MatchWorldState()};
 setStage(0);WEATHER=SMOKE=null;
 for(const[side,a]of[['att',att],['def',def]]){
  const all=a.field.concat(a.reserve);G.army[side]=all;for(const k of a.cards||[])if(SUPPORT[k])G.cards[side][k]=true;
  a.field.forEach((id,k)=>{const p=slotAt(side,k),u=makeUnit(all,id,side,p.x,p.y,G.rand);u.zone=0;u.persona=SoldierPersonality.make(side,id,0,k);G.units.push(u);});
 }
 for(const side of['att','def'])G.plan[side]=new Commander(G,side);
 return G;
}
function release(G,side){
 if(G.over||G.released[side]||!G.reserve[side].length)return false;
 const M=mindOf(G);G.released[side]=true;
 G.reserve[side].forEach((id,k)=>{const p=slotAt(side,k),u=makeUnit(G.army[side],id,side,p.x,p.y,G.rand);u.persona=SoldierPersonality.make(side,id,3,k);G.units.push(u);});
 G.reserve[side]=[];M.reinforce(side);return true;
}
const point=(G)=>G.type==='escort'?G.car:POINTS[Math.min(G.idx,1)];
const radius=(G)=>G.type==='base'?20:G.type==='escort'?8:10;
function end(G,w,why){G.over=true;G.winner=w;G.why=why;}
function advance(G){
 G.prog=0;G.back=0;G.idx++;
 if(G.idx>=2)return end(G,'att','ฝ่ายบุกทำภารกิจครบทั้งสองจุด');
 G.obj.hp=1000;G.overtime=false; /* ผ่านจุด A ในช่วงต่อเวลาแล้วจบช่วงนั้น (G.wentOT ยังจำว่าเคยเข้า) */
 if(!G.bonus){G.bonus=true;G.t+=60;}
}
/* revive: within 15s (DOWN) of falling, 4s of work, back at 30% HP, once per soldier */
const DOWN=15,REVIVE=4,BOUND=5;
const stats={revive:0,drag:0,retreat:0,cover:0,squad:0,retake:0,shots:0,hits:0,pinned:0};
/* a spot behind nearby cover, away from the threat, still able to shoot it */
function coverSpot(u,f,rng,P,R){
 let best=null,bd=8;
 for(const r of COVER){
  const cx=(r[0]+r[1])/2,cy=(r[2]+r[3])/2,dx=cx-f.x,dy=cy-f.y,l=hyp(dx,dy)||1,h=(r.length>4?Math.max(r[6],r[7]):Math.max(r[1]-r[0],r[3]-r[2])/2)+1.4;
  const q={x:cx+dx/l*h,y:cy+dy/l*h},d=dist(u,q);
  if(d>=bd||solid[cell(q.x,q.y)]||dist(q,f)>rng||!los(q,f)||!covered(f,q))continue;
  if(dist(u,P)<=R&&dist(q,P)>R)continue;
  best=q;bd=d;
 }
 return best;
}
/* ================= AI สั่งการ =================
   ผู้เล่นเลือกแค่ว่าใครลง ส่วนนี้แบ่งกลุ่ม เลือกเส้นทาง และเปลี่ยนแผนระหว่างรบ ทั้งสองฝ่ายใช้กติกาเดียวกัน
   zone: 0 กลุ่มหลัก, 1 กลุ่มอ้อม, 2 ยิงสนับสนุน, 3 กลุ่มอ้อมที่สอง, undefined หน่วยสำรอง (เดินกับกลุ่มหลัก)
   การสุ่มใช้ G.rand ผลจึงซ้ำเมื่อ seed เดิม */
const PLAN={att:{main:'บุกกลาง',side:'อ้อมทาง',both:'บีบสองข้าง'},def:{main:'ตั้งรับกลาง',side:'ดักทาง',both:'ดักสองข้าง'}};
const GAP=6; /* ระยะที่ยอมให้นำหน้ากลุ่ม */
/* คำสั่งของผู้บัญชาการ: from = เริ่มสั่งได้, delay = เวลาที่ทหารรับคำสั่ง, lock = เวลาที่ AI ไม่เปลี่ยนแผนทับ, cool = คูลดาวน์นับจากกดสั่ง (วินาที)
   need = จำนวนคนที่วิ่งอ้อมได้ (ไม่นับซุ่มยิงและแพทย์) ขั้นต่ำของคำสั่งนั้น */
const ORDER={from:5,delay:1.5,lock:20,cool:30,need:{main:0,left:5,right:5,both:10}};
class Commander{
 constructor(G,side){Object.assign(this,{G,side,idx:0,wait:0,pinned:0,size:{},nests:new Map(),changes:0,name:PLAN[side].main,ready:0,until:0,queued:null});this.pick(G.units.filter(u=>u.side===side));}
 /* ข้างซ้ายขวานับจากมุมของฝ่ายนั้นเอง */
 label(kind,i){this.name=PLAN[this.side][kind]+(kind==='side'?(SIDES[i].x>SIDES[1-i].x)===(this.side==='att')?'ขวา':'ซ้าย':'');}
 /* จุดผ่านของกลุ่มอ้อม: จุดรองข้างสนาม ถ้าเป้าหมายคือจุด B จะเลื่อนเข้าหาฐานฝ่ายป้องกัน */
 via(i){const p=SIDES[i],k=this.G.idx?.45:0,lim=(v,a,b)=>Math.max(a+3,Math.min(b-3,v));return openNear(lim(p.x+k*(POINTS[1].x-POINTS[0].x),FIELD.x0,FIELD.x1),lim(p.y+k*(POINTS[1].y-POINTS[0].y),FIELD.y0,FIELD.y1));}
 runners(units){return units.filter(u=>!u.dead&&grouped(u)&&!u.t.heal).sort((a,b)=>b.spd-a.spd);}
 /* เส้นทางอ้อมของหน่วยล้วงหลัง: ออกไปสุดขอบข้าง แล้ววกเข้าด้านหลังแนวศัตรู */
 wide(u,n){
  const i=n%2,p=SIDES[i],A=POINTS[Math.min(this.G.idx,1)],edge=p.x<(FIELD.x0+FIELD.x1)/2?FIELD.x0+5:FIELD.x1-5,d=this.side==='att'?1:-1,lim=(v,a,b)=>Math.max(a+4,Math.min(b-4,v));
  return[openNear(edge,lim(p.y,FIELD.y0,FIELD.y1)),openNear(edge,lim(A.y+AXIS.y*22*d,FIELD.y0,FIELD.y1)),openNear(lim(A.x+AXIS.x*14*d,FIELD.x0,FIELD.x1),lim(A.y+AXIS.y*14*d,FIELD.y0,FIELD.y1))];
 }
 scout(units){units.filter(u=>!u.dead&&u.t.role==='run').forEach((u,n)=>{u.path=this.wide(u,n);});}
 /* wing: ข้างที่สั่ง (ลำดับใน SIDES) ถ้าไม่ระบุจะสุ่ม */
 pick(units,force,wing){
  this.scout(units.filter(u=>!u.path));
  const G=this.G,att=this.side==='att',L=units.filter(u=>!u.dead),run=this.runners(units);
  for(const u of L){u.via=null;if(u.zone!==undefined)u.zone=u.t.role==='snp'?2:0;}
  const x=G.rand(),r=G.rand()<.5?0:1,i=wing??r;let kind=force||(x<.34?'main':x<.76||run.length<10?'side':'both');
  if(run.length<5||(!att&&(G.idx===1||G.type==='escort')))kind='main'; /* สกัดรถต้องอยู่รวมกันบนเส้นทางรถ */
  this.kind=kind;this.wing=i;this.label(kind,i);
  if(kind!=='main'){const n=Math.floor(run.length*(kind==='both'?.5:.35)),a=this.via(i),b=this.via(1-i);run.slice(0,n).forEach((u,k)=>{const two=kind==='both'&&k%2;u.via=two?b:a;if(u.zone!==undefined)u.zone=two?3:1;});}
  this.size={};for(const u of L)if(u.via||grouped(u)){const z=this.group(u);this.size[z]=(this.size[z]||0)+1;}
 }
 group(u){return u.via?(u.via.x<(SIDES[0].x+SIDES[1].x)/2+(this.G.idx?.45*(POINTS[1].x-POINTS[0].x):0)?'L':'R'):'main';}
 join(L){for(const u of L)u.via=null;this.changes++;this.kind='main';this.label('main');}
 /* วางแผนใหม่เมื่อสนามเปลี่ยน คนที่เลยจุดอ้อมไปแล้วไม่ต้องย้อนกลับ ฝ่ายป้องกันหาแค่จุดซุ่มยิงใหม่ */
 react(kind){
  this.nests.clear();if(this.side==='att'&&!this.locked())this.replan(kind);
 }
 replan(kind,wing){
  const G=this.G,P=point(G),att=this.side==='att',L=G.units.filter(u=>!u.dead&&u.side===this.side);if(!L.length)return;this.changes++;this.pick(L,kind,wing);this.size={};
  for(const u of L){if(att&&u.via&&dist(u,P)<dist(u.via,P)+6){u.via=null;if(u.zone!==undefined)u.zone=0;}if(u.via||grouped(u)){const z=this.group(u);this.size[z]=(this.size[z]||0)+1;}}
 }
 /* ---- คำสั่งของผู้บัญชาการ: cmd = main, left, right, both (ซ้ายขวานับจากมุมของฝ่ายนั้น) ---- */
 locked(){return!!this.queued||(this.G.clock||0)<this.until;}
 /* เหตุผลที่สั่งไม่ได้ สตริงว่างคือสั่งได้ */
 blocked(cmd){
  const G=this.G,t=G.clock||0,need=ORDER.need[cmd];
  if(need===undefined)return'ไม่มีคำสั่งนี้';
  if(G.over)return'การรบจบแล้ว';
  if(G.overtime)return'ช่วงต่อเวลาสั่งไม่ได้';
  if(G.type==='escort')return'ภารกิจคุ้มกันรถสั่งการไม่ได้';
  if(this.side==='def'&&G.idx===1)return'จุด B ต้องตั้งรับรวมกัน';
  if(t<ORDER.from)return`สั่งได้เมื่อรบไปแล้ว ${ORDER.from} วินาที`;
  if(t<this.ready)return`รออีก ${Math.ceil(this.ready-t)} วินาที`;
  if(this.runners(G.units.filter(u=>u.side===this.side)).length<need)return`คนวิ่งอ้อมไม่พอ ต้องมี ${need} คน`;
  return'';
 }
 order(cmd){
  if(this.blocked(cmd))return false;
  const t=this.G.clock;this.ready=t+ORDER.cool;this.queued={cmd,at:t+ORDER.delay};return true;
 }
 obey(){
  const{cmd}=this.queued,att=this.side==='att';this.queued=null;this.until=this.G.clock+ORDER.lock;this.pinned=0;this.nests.clear();
  const right=(SIDES[0].x>SIDES[1].x)===att?0:1;
  this.replan(cmd==='main'||cmd==='both'?cmd:'side',cmd==='right'?right:cmd==='left'?1-right:undefined);
  const u=this.G.units.find(m=>!m.dead&&m.side===this.side&&m.mind);if(u)u.mind.behavior.express('NEW_ORDER',true);
 }
 /* รู้ทางของกลุ่มอ้อมศัตรู: ส่งคนที่เร็วไปดักที่ข้างนั้น 20 วินาที */
 alert(i){
  if(this.locked())return;
  const G=this.G,run=this.runners(G.units.filter(u=>u.side===this.side));
  if(run.length<5||(this.side==='def'&&(G.idx===1||G.type==='escort')))return;
  const v=this.via(i);run.slice(0,Math.floor(run.length*.35)).forEach(u=>{u.via=v;if(u.zone!==undefined)u.zone=1;});
  this.alarm=G.clock+20;this.changes++;this.kind='side';this.wing=i;this.label('side',i);this.size={};for(const u of run){const z=this.group(u);this.size[z]=(this.size[z]||0)+1;}
 }
 step(dt,L){
  const G=this.G;
  if(G.idx!==this.idx&&G.idx<2){this.changes++;this.pinned=0;const back=G.idx<this.idx;this.idx=G.idx;this.queued=null;this.until=this.ready=0;G.post[this.side]={};for(const u of L)u.path=null;this.pick(L,back?'main':undefined);} /* เป้าหมายเปลี่ยนจุด: ยกเลิกคำสั่งและรีเซ็ตคูลดาวน์ */
  if(this.queued&&G.clock>=this.queued.at)this.obey();
  if((this.wait-=dt)>0)return;this.wait=1;
  const out=L.filter(u=>u.via),main=L.filter(u=>!u.via&&grouped(u)),P=POINTS[Math.min(G.idx,1)];
  this.pace=main.reduce((a,u)=>a+dist(u,P),0)/Math.max(1,main.length);
  if(this.locked())return;
  if(out.length){
   /* กลุ่มใดเหลือไม่ถึงครึ่ง ให้รวมกลับ ฝ่ายป้องกันถอนกลุ่มดักเมื่อจุดหลักถูกบุก */
   const n={};for(const u of out){const z=this.group(u);n[z]=(n[z]||0)+1;}
   const weak=Object.keys(n).some(z=>n[z]<this.size[z]*.5)||main.length<(this.size.main||0)*.5;
   const called=this.side==='def'&&!(this.alarm>G.clock)&&(G.clock>45||G.units.some(f=>!f.dead&&f.side==='att'&&dist(f,P)<22));
   if(weak||called)this.join(out);
  }else if(this.side==='att'){
   /* กลุ่มหลักถูกยิงกดนาน: แยกคนที่เร็วไปอ้อม */
   this.pinned=main.length>7&&main.filter(u=>u.pin).length>=main.length*.4?this.pinned+1:0;
   if(this.pinned>=4){this.pinned=0;this.changes++;this.pick(L,'side');}
  }
 }
 /* จุดซุ่มยิง: เห็นเป้าหมายในระยะของปืน ชอบที่สูงและหลังที่กำบัง ไม่ล้ำไปฝั่งศัตรู */
 nest(u,P){
  const key=this.G.idx+':'+u.t.rng;let L=this.nests.get(key);
  if(!L){const d=this.side==='att'?1:-1,A=[],near=(p)=>COVER.some(r=>inR(p.x,p.y,r,2.5));
   for(let x=FIELD.x0+3;x<FIELD.x1;x+=4)for(let y=FIELD.y0+3;y<FIELD.y1;y+=4){const p={x,y},l=dist(p,P);if(solid[cell(x,y)]||l>reach(u.t.rng)*.9||l<16||(this.side==='def'&&this.G.idx?0:((P.x-x)*AXIS.x+(P.y-y)*AXIS.y)*d<8)||crosses(p,P,SIGHT))continue;
    p.v=(HIGHS.some(r=>inR(x,y,r))?14:0)+(near(p)?8:0)-Math.abs(l-reach(u.t.rng)*.6)*.3;A.push(p);}
   L=A.sort((a,b)=>b.v-a.v).slice(0,8);this.nests.set(key,L);}
  return L.length?L[u.nestN??=(this.count=(this.count||0)+1)%L.length]??L[0]:null;
 }
 /* ที่หมายของทหารคนนี้ในก้าวนี้ */
 goal(u,P,R){
  const G=this.G,att=this.side==='att',esc=G.type==='escort',Q=esc&&!att?POINTS[Math.min(G.idx,1)]:P,role=u.t.role;
  /* ต่อเวลา: ถ้ามีกำแพงคั่นจนไม่เห็นกัน ให้เดินไปหาศัตรูที่อยู่ในจุด การรบจึงจบเสมอ */
  if(G.overtime&&!u.tgt){let n=null,l=1e9;for(const f of G.units)if(!f.dead&&f.side!==u.side&&dist(f,P)<=R&&dist(u,f)<l){l=dist(u,f);n=f;}if(n)return[n.x,n.y];}
  /* คำสั่งหมู่จากผู้บัญชาการมาก่อนแผนของ AI */
  const post=G.post[this.side][squadOf(u)];if(post&&!u.t.vehicle){u.path=u.via=null;return[post.x+u.ox*.5,post.y+u.oy*.4];}
  if(u.path&&u.path.length){if(dist(u,u.path[0])<7)u.path.shift();if(u.path.length)return[u.path[0].x,u.path[0].y];}
  if(u.retake&&G.idx===1)return[POINTS[0].x+u.ox*.6,POINTS[0].y+u.oy*.6];
  if(u.via){if(att&&dist(u,u.via)<7)u.via=null;else return[u.via.x+u.ox*.4,u.via.y+u.oy*.4];}
  /* กลุ่มหลักของฝ่ายบุกเดินเกาะกัน คนที่เร็วหยุดรอ จึงไม่ทยอยไปถึงทีละคน */
  if(att&&!esc&&grouped(u)&&G.t>40&&this.pace){const d=dist(u,P);if(d>R+8&&d<this.pace-GAP)return[u.x,u.y];}
  /* ซุ่มยิงเข้าจุดเองเมื่อไม่เหลือคนอื่น หรือฝ่ายบุกใกล้หมดเวลา */
  if(role==='snp'&&!(att&&G.t<40)&&G.units.some(m=>!m.dead&&m.side===u.side&&m.t.role!=='snp')){const p=this.nest(u,POINTS[Math.min(G.idx,1)]);if(p)return[p.x,p.y];}
  if(esc&&att)return[Q.x+u.ox*.5,Q.y+u.oy*.4];
  if(esc){const p=G.idx?Q:HOLD;return[p.x+u.ox,p.y+u.oy*.6];}
  /* ฝ่ายป้องกันยืนค่อนไปทางฐานตัวเอง */
  const k=R/10*(role==='med'?1.2:.8),b=att?0:role==='med'?(G.idx?2:6):G.idx?0:2;
  return[Q.x+u.ox*k+AXIS.x*b,Q.y+u.oy*k+AXIS.y*b];
 }
}
/* ---------- การ์ดเสริม ---------- */
function supportBlocked(G,side,key){
 if(!G.cards[side][key])return'ไม่มีการ์ดนี้หรือใช้ไปแล้ว';
 if(G.over)return'การรบจบแล้ว';
 if(!G.contact)return'เรียกได้เมื่อปะทะกันแล้ว';
 return'';
}
function callSupport(G,side,key,x,y){
 if(supportBlocked(G,side,key))return false;
 if(SUPPORT[key].aim&&!(x>=FIELD.x0&&x<=FIELD.x1&&y>=FIELD.y0&&y<=FIELD.y1))return false;
 delete G.cards[side][key];const t=G.clock;
 if(key==='air')for(let k=-2;k<=2;k++)G.strikes.push({at:t+3+(k+2)*.15,x:x+AXIS.x*k*5.5,y:y+AXIS.y*k*5.5,r:5,dmg:120,side});
 else if(key==='arty')for(let k=0;k<10;k++){const a=G.rand()*6.283,d=Math.sqrt(G.rand())*12;G.strikes.push({at:t+3+k*.4,x:x+cos(a)*d,y:y+sin(a)*d,r:4.5,dmg:80,side});}
 else{const p=slotAt(side,3),u=makeUnit([0],-1,side,p.x,p.y,G.rand);if(solid[cell(u.x,u.y)])Object.assign(u,openNear(u.x,u.y));u.persona=SoldierPersonality.make(side,-1,0,0);u.revived=true;G.units.push(u);mindOf(G).enlist();}
 G.strikes.called=(G.strikes.called||[]).concat({side,key,x,y,t});
 return true;
}
function strikes(G){
 for(let i=G.strikes.length-1;i>=0;i--){const s=G.strikes[i];if(G.clock<s.at)continue;G.strikes.splice(i,1);
  G.booms.push({x:s.x,y:s.y,r:s.r});
  for(const u of G.units){if(u.dead)continue;const d=dist(u,s);if(d<=s.r){u.hp-=s.dmg*(1-u.def)*(1-.5*d/s.r);u.supp=1;}}
  for(const r of BLOCK)if(inR(s.x,s.y,r,s.r))G.world.hurt(r,s.dmg,G.clock);
 }
}
/* บอตใช้การ์ดกับกลุ่มศัตรูที่ฝั่งตัวเองมองเห็น และเลี่ยงจุดที่มีพวกเดียวกัน */
function botSupport(G,side){
 const have=G.cards[side];if(!G.contact||!Object.keys(have).length)return;
 if(have.tank)callSupport(G,side,'tank');
 if(!have.air&&!have.arty)return;
 const seen=new Set();for(const u of G.units)if(!u.dead&&u.side===side)for(const f of u.seen)if(!f.dead)seen.add(f);
 let best=null,bn=G.clock>60?1:3;
 for(const f of seen){let n=0;for(const o of seen)if(dist(o,f)<8)n++;if(n>bn&&!G.units.some(u=>!u.dead&&u.side===side&&dist(u,f)<11)){bn=n;best=f;}}
 if(best)callSupport(G,side,have.air?'air':'arty',Math.max(FIELD.x0,Math.min(FIELD.x1,best.x)),Math.max(FIELD.y0,Math.min(FIELD.y1,best.y)));
}
/* ---------- คำสั่งหมู่: ส่งหมู่ไปยืนที่จุด  at = null คือคืนให้ AI ---------- */
function squadBlocked(G,side,key){
 if(!SQUADS[key])return'ไม่มีหมู่นี้';
 if(G.over)return'การรบจบแล้ว';
 if(G.overtime)return'ช่วงต่อเวลาสั่งไม่ได้';
 if(!G.units.some(u=>!u.dead&&u.side===side&&!u.t.vehicle&&squadOf(u)===key))return`${SQUADS[key].n}ไม่มีคนในสนาม`;
 const wait=(G.postReady[side][key]||0)-(G.clock||0);if(wait>0)return`รออีก ${Math.ceil(wait)} วินาที`;
 return'';
}
function orderSquad(G,side,key,at){
 if(at===null){if(!G.post[side][key])return false;delete G.post[side][key];return true;}
 if(squadBlocked(G,side,key))return false;
 G.post[side][key]=openNear(Math.max(FIELD.x0+2,Math.min(FIELD.x1-2,at.x)),Math.max(FIELD.y0+2,Math.min(FIELD.y1-2,at.y)));
 G.postReady[side][key]=(G.clock||0)+SQUAD_COOL;return true;
}
/* บอตสั่งผ่านคำสั่งชุดเดียวกับผู้เล่น (G.bot = {att:true} หรือ {def:true}) และรู้เฉพาะศัตรูที่ทหารฝั่งตัวเองมองเห็นอยู่ */
function botOrder(G,side){
 const C=G.plan[side];if((G.clock||0)<Math.max(ORDER.from,C.ready,C.botAt||0)||C.locked()||C.blocked('main'))return;C.botAt=G.clock+1;
 const seen=new Set();for(const u of G.units)if(!u.dead&&u.side===side)for(const f of u.seen)if(!f.dead)seen.add(f);
 /* ศัตรูที่อยู่ค่อนไปทางข้างนั้นเกินครึ่งทางจากจุด A ถึงทางอ้อม */
 const A=POINTS[0],n=SIDES.map(p=>{const x=p.x-A.x,y=p.y-A.y;return[...seen].filter(f=>((f.x-A.x)*x+(f.y-A.y)*y)/(x*x+y*y)>.5).length;});
 const right=(SIDES[0].x>SIDES[1].x)===(side==='att')?0:1,cmd=i=>i===right?'right':'left';
 if(side==='att'){
  if(G.clock>60&&mindOf(G).teams.att.stall>=STALL)C.order(cmd(n[0]<n[1]?0:n[1]<n[0]?1:G.rand()<.5?0:1));
 }else{
  const i=n[0]>=n[1]?0:1;if(n[i]>=3&&!(C.kind==='side'&&C.wing===i))C.order(cmd(i));
 }
}
/* ================= สนามที่เปลี่ยนระหว่างรบ =================
   ลำดับเวลาเท่ากันทุกแผนที่ [วินาที, เหตุการณ์, สถานะ] เหตุการณ์ 3 เกิดเมื่อทหารทำให้เกิด รอบละไม่เกินหนึ่งครั้ง
   ไม่ทำดาเมจ และมีผลกับสองฝ่ายเท่ากัน  G.evo.log ให้ส่วนแสดงผลอ่าน */
const EVO=[[32,1,'warn'],[40,1,'on'],[65,1,'off'],[72,2,'warn'],[80,2,'on']],SMOKE_T=15,SITE_R={fight:16,pass:12};
function evolve(G,live){
 const E=MAP.evo,e=G.evo,t=G.clock;setStage(e.stage);
 for(;e.i<EVO.length&&t>=EVO[e.i][0];e.i++){
  const[,k,state]=EVO[e.i];e.log.push({k,state,t});
  if(k===1){e.cond=state==='on'?E.one:null;WEATHER=e.cond;for(const s in G.plan)state==='warn'?G.plan[s].react(E.one.plan):G.plan[s].nests.clear();}
  else if(state==='on'){e.stage=1;setStage(1);G.world.evolve(t);for(const s in G.plan)G.plan[s].react();}
 }
 if(!e.hit){
  const h=E.hit,near=(u,p)=>dist(u,p)<=SITE_R[h.by];let at=null,side='';
  for(const p of MAP.sites){
   /* ยิงกันแถวนั้น: คนยิงหรือคนที่ถูกเล็งรวม 2 คนขึ้นไป / กลุ่มอ้อมฝ่ายเดียวกันผ่าน 3 คนขึ้นไป */
   if(h.by==='fight'){const A=new Set();for(const u of live)if(u.tgt){if(near(u,p))A.add(u);if(near(u.tgt,p))A.add(u.tgt);}if(A.size>=2)at=p;}
   else for(const s of['att','def'])if(!at&&live.filter(u=>u.side===s&&u.via&&near(u,p)).length>=3){at=p;side=s;}
  }
  if(at){e.hit={x:at.x,y:at.y,t,side};if(h.smoke)e.smoke={x:at.x,y:at.y,r:8,until:t+SMOKE_T};e.log.push({k:3,state:'on',t});
   if(side)G.plan[side==='att'?'def':'att'].alert(dist(at,SIDES[0])<dist(at,SIDES[1])?0:1);}
 }
 if(e.smoke&&t>=e.smoke.until)e.smoke=null;
 WEATHER=e.cond;SMOKE=e.smoke;
}
/* ================= ความเสียหายถาวรของฉาก =================
   สภาพของทุกชิ้นใน PIECES ตลอดรอบนั้น อยู่ใน G.world เสียหายแล้วไม่กลับคืน และรอบใหม่เริ่มจากสภาพสมบูรณ์
   คำนวณจากกระสุนที่ยิงจริงโดยไม่ใช้การสุ่ม จึงไม่เปลี่ยนผลรบ และ seed เดิมได้ความเสียหายเดิม
   DAMAGED กับ HEAVILY_DAMAGED เปลี่ยนแค่ภาพ การกีดขวางเปลี่ยนเฉพาะชิ้น evo ที่ถึง DESTROYED ตอนวินาทีที่ 80 ภาพกับการชนจึงตรงกันเสมอ
   log: {i ลำดับชิ้น, id, from, to, collision, t} ให้ส่วนแสดงผลอ่าน แต่ละชิ้นเปลี่ยนได้ไม่เกิน 3 ครั้ง จึงไม่โตไม่จำกัด */
const DAMAGE=['INTACT','DAMAGED','HEAVILY_DAMAGED','DESTROYED'],WEAR={W:[260,900],C:[110,380]};
class MatchWorldState{
 constructor(){this.wear=new Float32Array(PIECES.length);this.state=new Uint8Array(PIECES.length);this.log=[];}
 idOf(i){return`${MAP.id}_${MAP.type}_${PIECES[i].t}_${i}`;}
 collision(i){const p=PIECES[i],k=STAGE&&p.evo||p.k;return{W:'WALLS',C:'COVER',T:'WATER',X:null}[k];}
 set(i,to,t){const from=this.state[i];if(to<=from)return;this.state[i]=to;this.log.push({i,id:this.idOf(i),from:DAMAGE[from],to:DAMAGE[to],collision:this.collision(i),t});}
 hurt(r,v,t){const i=r.i,k=WEAR[PIECES[i].k];if(!k||this.state[i]>1)return;const w=this.wear[i]+=v;this.set(i,w>=k[1]?2:w>=k[0]?1:0,t);}
 /* กระสุนโดนที่กำบังหน้าเป้า ถ้าไม่มีก็โดนของที่อยู่หลังเป้าไม่เกิน 8 หน่วย ระเบิดโดนทุกชิ้นในรัศมี */
 shot(u,f,t){
  if(u.t.role==='gre'||u.t.vehicle){for(const r of BLOCK)if(inR(f.x,f.y,r,BLAST))this.hurt(r,u.dmg*1.5,t);return;}
  let r=COVER.find(c=>shields(c,u,f));if(!r){const l=dist(u,f)||1,e={x:f.x+(f.x-u.x)/l*8,y:f.y+(f.y-u.y)/l*8};r=crosses(f,e,BLOCK);}
  if(r)this.hurt(r,u.dmg,t);
 }
 evolve(t){PIECES.forEach((p,i)=>{if(p.evo)this.set(i,3,t);});}
 objective(n,t){const p=PIECES.filter(p=>p.t==='objective')[n];if(p)this.set(p.r.i,3,t);}
}
function battle(G,dt){
 const rand=G.rand,live=G.units.filter(u=>!u.dead),P=point(G),R=radius(G);
 const sides={att:live.filter(u=>u.side==='att'),def:live.filter(u=>u.side==='def')};
 for(const u of G.units)if(u.dead){u.dead+=dt;if(u.claim&&(u.claim.dead||u.claim.body!==u))u.claim=null;}
 const aim=new Map();for(const u of live)if(u.tgt)aim.set(u.tgt,(aim.get(u.tgt)||0)+1);
 G.clock=(G.clock||0)+dt;
 {const c=G.car,w=Math.abs(sin(c.dir))>.7;CAR=G.type==='escort'?[c.x-(w?3.5:2),c.x+(w?3.5:2),c.y-(w?2:3.5),c.y+(w?2:3.5)]:null;}
 evolve(G,live);
 for(const s in G.bot)if(G.bot[s]){botOrder(G,s);botSupport(G,s);}
 strikes(G);RUSH=G.contact?1:RUSH_MUL;
 for(const s in G.plan)G.plan[s].step(dt,sides[s]);
 /* movement of the previous step decides this step's accuracy */
 for(const u of live){u.wasMoving=u.moving;u.moving=false;u.supp=u.t.vehicle?0:Math.max(0,u.supp-.35*dt);const pin=u.supp>.6;if(pin&&!u.pin)stats.pinned++;u.pin=pin;}
 for(const u of live){u.moving=u.wasMoving;}
 let n=0;for(const u of live)u.team=n++%2;
 for(const u of live){
  if(u.hp<=0)continue;
  const foes=sides[u.side==='att'?'def':'att'],mates=sides[u.side];
  const high=HIGHS.some(r=>inR(u.x,u.y,r));
  const rng=reach(u.rng*(high?1.1:1));
  u.think-=dt;u.shot=Math.max(0,u.shot-dt);
  if(u.think<=0||(u.tgt&&(u.tgt.dead||u.tgt.hp<=0))){
   u.think=.3+rand()*.1;const old=u.tgt;u.tgt=null;u.seen.length=0;u.scan++;let best=1e9;
   for(const f of foes){const d=dist(u,f);if(f.hp<=0||d>rng||!los(u,f))continue;u.seen.push(f);
    /* focus fire: prefer wounded and already targeted; Heavy keeps nearest */
    let s=u.t.role==='hvy'?d:d-12*(1-f.hp/f.max)-3*Math.min(4,aim.get(f)||0);
    if(u.t.role==='snp'&&f.t.role==='med')s-=1000;if(u.t.role==='run'&&(f.t.role==='med'||f.t.role==='snp'))s-=500;if(s<best){best=s;u.tgt=f;}}
   if(u.tgt)G.contact=true;
   /* reaction and aiming time on a new target */
   if(u.tgt&&u.tgt!==old)u.ready=u.t.role==='snp'?1.5+rand():.4+rand()*.6;
   u.pat=null;
   if(u.t.heal)G.mind.teams[u.side].patient(u,mates);
  }
  /* medic: pick up a fallen mate when no enemy is close */
  if(u.t.heal){
   /* ศพที่ถูกหามอยู่หมดเวลา 15 วินาทีแล้วจะชุบไม่ได้ ปล่อยการจับจองให้คนอื่นด้วย */
   if(u.body&&(!u.body.dead||u.body.dead>=DOWN||u.body.claim!==u)){if(u.body.claim===u)u.body.claim=null;u.body=null;u.work=0;}
   const danger=u.supp>.6||foes.some(f=>f.hp>0&&dist(u,f)<8&&los(u,f));
   if(!u.body&&!danger)for(const m of G.units)if(m.side===u.side&&m.dead&&m.dead<DOWN&&!m.revived&&!m.claim&&dist(u,m)<20){u.body=m;m.claim=u;u.work=0;break;}
   if(u.body&&danger){u.body.claim=null;u.body=null;u.work=0;}
   if(u.body){
    const m=u.body;
    let threat=null,td=1e9;for(const f of foes){const d=dist(m,f);if(f.hp>0&&d<td&&los(f,m)){td=d;threat=f;}}
    const safe=threat&&!covered(threat,m)&&coverSpot(m,threat,1e3,P,0);
    if(dist(u,m)>3)step(u,m.x,m.y,dt);
    else if(safe&&dist(m,safe)>1&&u.work===0){
     if(!m.dragged){m.dragged=true;stats.drag++;}
     const x=u.x,y=u.y;u.supp=Math.min(u.supp,.6);step(u,safe.x,safe.y,dt*.5);m.x+=u.x-x;m.y+=u.y-y;}
    else if((u.work+=dt)>=REVIVE){m.dead=0;if(solid[cell(m.x,m.y)])Object.assign(m,openNear(m.x,m.y)); /* ถูกลากไปชิดกำแพง ให้ลุกในช่องว่างข้างๆ */m.hp=m.max*.3;m.revived=true;m.claim=null;m.tgt=m.pat=null;m.fled=false;m.supp=0;u.body=null;u.work=0;G.lost[m.side]--;stats.revive++;}
    continue;
   }
  }
  /* retreat when badly hurt (once until healed), fight back if cornered */
  if(u.hp>u.max*.6)u.fled=false;
  if(!u.fled&&!u.t.heal&&!u.t.vehicle&&u.hp<u.max*.3&&u.tgt){u.fled=true;u.flee=6;stats.retreat++;}
  if(u.flee>0){
   u.flee-=dt;
   let near=null,nd=1e9;for(const f of foes){const d=dist(u,f);if(f.hp>0&&d<nd&&los(u,f)){nd=d;near=f;}}
   if(!near||nd<10||u.hp>u.max*.5)u.flee=0;
   else{
    let doc=null,md=30;for(const m of mates)if(m.t.heal&&m.hp>0&&dist(u,m)<md){md=dist(u,m);doc=m;}
    if(doc){if(md>4)step(u,doc.x,doc.y,dt);}
    else step(u,Math.max(FIELD.x0+2,Math.min(FIELD.x1-2,u.x*2-near.x)),Math.max(FIELD.y0+2,Math.min(FIELD.y1-2,u.y*2-near.y)),dt);
    continue;
   }
  }
  let firing=false;
  if(u.pat&&!u.pat.dead){
   if(dist(u,u.pat)<6)u.pat.hp=Math.min(u.pat.max,u.pat.hp+u.t.heal*dt);else step(u,u.pat.x,u.pat.y,dt);
  }
  if(u.reloading>0){u.reloading-=dt;if(u.reloading<=0)u.ammo=u.t.mag;}
  if(u.tgt){
   const f=u.tgt;firing=true;u.dir=Math.atan2(f.x-u.x,f.y-u.y);u.ready-=dt;u.cool-=dt;
   /* เป้าเลือกไว้ล่วงหน้าถึง 0.4 วินาที จึงเช็กแนวยิงอีกครั้งตอนลั่นไก */
   if(u.ready<=0&&u.cool<=0&&!(u.reloading>0)&&los(u,f)){
    u.cool=(.8+rand()*.4)/u.t.rps;stats.shots++;u.flash=f;
    if(rand()<hitChance(u,f,rng,high)){stats.hits++;
     /* กำแพงกันแรงระเบิดได้ ที่กำบังกันไม่ได้ */
     const hit=u.t.role!=='gre'&&!u.t.vehicle?[f]:[f,...foes.filter(o=>o!==f&&o.hp>0&&dist(o,f)<=BLAST&&los(f,o)).sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,BLAST_MAX-1)];
     const sneak=u.t.role==='run'&&f.tgt!==u?BACKSTAB:1;
     for(const o of hit)o.hp-=u.dmg*sneak*(1-o.def);}
    G.world.shot(u,f,G.clock);
    /* rounds passing close suppress the target and whoever is beside it */
    for(const o of foes){const d=dist(o,f);if(d<3)o.supp=Math.min(1,o.supp+.07*u.t.supp*(o===f?1:.5));}
    if(--u.ammo<=0)u.reloading=u.t.reload;
   }
  }
  const shootGoal=G.type==='destroy'&&u.side==='att'&&(!firing||dist(u,P)<=R)&&!u.t.heal&&dist(u,P)<=R+2;
  if(shootGoal){G.obj.hp-=u.dps*dt;u.dir=Math.atan2(P.x-u.x,P.y-u.y);if(u.shot<=0){u.shot=.4;u.flash=P;}continue;}
  if(u.pat)continue;
  if(u.t.role==='snp'&&u.tgt&&dist(u,u.tgt)<12){step(u,u.x*2-u.tgt.x,u.y*2-u.tgt.y,dt);continue;}
  const inZone=dist(u,P)<=R*.9;
  /* attackers in contact move by halves: one half covers while the other bounds */
  const bounding=firing&&u.side==='att'&&!inZone&&!u.pin&&ASSAULT[u.t.role]&&((G.clock/BOUND|0)%2===u.team);
  /* กำลังอ้อมหรือเดินตามคำสั่งหมู่: ไม่หยุดปะทะ นอกจากศัตรูเข้ามาใกล้ */
  const post=G.post[u.side][squadOf(u)],marching=!u.pin&&!u.t.vehicle&&(post?dist(u,post)>7:!!(u.path&&u.path.length))&&(!u.tgt||dist(u,u.tgt)>18);
  if(!bounding&&!marching){
   /* otherwise shoot from cover; pinned soldiers crawl to it */
   if((firing||u.pin)&&!u.t.vehicle&&(u.side==='def'||u.pin||u.hp<u.max*.6)&&!(u.tgt&&covered(u.tgt,u))){
    const threat=u.tgt||foes.find(f=>f.hp>0&&los(u,f));
    const q=threat&&coverSpot(u,threat,u.tgt?rng:1e3,P,R);
    if(q){if(!u.hiding){u.hiding=true;stats.cover++;}step(u,q.x,q.y,dt);continue;}
   }else u.hiding=false;
   if(u.pin||(firing&&!(u.side==='att'&&!inZone&&ASSAULT[u.t.role]&&dist(u,u.tgt)>rng*.5)))continue;
  }
  const[gx,gy]=G.plan[u.side].goal(u,P,R);
  if(hyp(gx-u.x,gy-u.y)>1.2)step(u,gx,gy,dt);
 }
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
  if(d2<2.6&&d2>1e-6){const d=Math.sqrt(d2),p=(1.6-d)*.25/d,move=(u,s)=>{const x=u.x+dx*p*s,y=u.y+dy*p*s;if(!solid[cell(x,y)]){u.x=x;u.y=y;}};move(a,-1);move(b,1);}
 }
 for(const u of live)if(u.hp<=0){u.dead=.001;if(!u.t.vehicle)G.lost[u.side]++;}
 const alive={att:0,def:0},on={att:0,def:0},Q=point(G);
 for(const u of G.units)if(!u.dead){alive[u.side]++;if(dist(u,Q)<=R)on[u.side]++;}
 if(!alive.att)return end(G,'def','กำลังพลฝ่ายบุกในสนามหมด');
 if(!alive.def)return end(G,'att','กำลังพลฝ่ายป้องกันในสนามหมด');
 const clear=on.att>0&&on.def===0;
 if(G.type==='escort'){
  if(clear){const end_=LEG*(G.idx+1),s=Math.min(end_,G.car.s+dt);Object.assign(G.car,carAt(s));if(s>=end_)advance(G);}
 }else if(G.type==='destroy'){
  if(G.obj.hp<=0){G.world.objective(G.idx,G.clock);advance(G);}
 }else{
  if(clear){G.prog+=dt;if(G.prog>=10)advance(G);}
  if(G.idx===1){
   const A=POINTS[0],near=s=>G.units.some(u=>!u.dead&&u.side===s&&dist(u,A)<=R);
   if(near('def')&&!near('att')){G.back+=dt;if(G.back>=10){stats.retake++;G.idx=0;G.prog=0;G.back=0;}}
  }
 }
 if(G.over)return;
 /* defenders send a third back to retake point A when they are not outnumbered */
 if((G.type==='cap'||G.type==='base')&&G.idx===1){
  if(!G.squad&&alive.def>=alive.att&&!G.units.some(u=>!u.dead&&u.side==='att'&&dist(u,POINTS[0])<=R)){
   G.squad=true;stats.squad++;G.units.filter(u=>!u.dead&&u.side==='def').forEach((u,i)=>{u.retake=i%3===0;});}
 }else if(G.squad){G.squad=false;for(const u of G.units)u.retake=false;}
 G.t-=dt;
 if(G.t<=0){G.t=0;
  if(G.wager&&G.units.some(u=>!u.dead&&u.side==='att'&&dist(u,point(G))<=R))G.overtime=G.wentOT=true;
  else end(G,'def',G.overtime?'ฝ่ายบุกหลุดจากพื้นที่ช่วงต่อเวลา':'หมดเวลา');
 }
}

/* ================= ระบบความคิดของทหาร =================
   ผู้เล่นสั่ง → กลุ่มประสานงาน → ทหารแต่ละคนคิด → ส่งผลให้ส่วนแสดงผล
   กติกาการยิง เดิน และถอยยังอยู่ใน battle() ระบบนี้อ่านผลจากที่นั่นแล้วจำ ประเมิน และอธิบาย
   ผลต่อการรบมีจุดเดียว คือ TeamCoordinator.patient() ที่แบ่งคนเจ็บไม่ให้แพทย์รุมคนเดียวกัน
   ไม่มีการสุ่มในการตัดสินใจ ผลจึงซ้ำเดิมเมื่อ seed เดิม */

/**
 * ระดับความแน่ใจของข้อมูล: เห็นอยู่ตอนนี้ / เคยเห็น / มีคนบอกหรืออนุมาน / ไม่รู้
 * @typedef {'KNOWN'|'PREVIOUS'|'INFERRED'|'UNKNOWN'} Quality
 * @typedef {{quality:Quality,confidence:number,x:number,y:number,age:number}} Contact
 * @typedef {{profile:string,discipline:number,patience:number,confidence:number,caution:number,adaptability:number,loyalty:number,stress:number}} Personality
 * @typedef {{self:{dead:boolean,hp:number,hurt:boolean,pinned:boolean,fleeing:boolean,hiding:boolean,moving:boolean,covered:boolean},
 *   work:{target:boolean,aiming:boolean,patient:boolean,assisting:boolean,body:boolean,demolish:boolean,bounding:boolean,medicTarget:boolean,retake:boolean},
 *   gear:{ammo:number,reloading:boolean}, foe:Contact,
 *   team:{quality:Quality,alive:number,strength:number,medicNear:boolean,helped:boolean,aid:string},
 *   objective:{name:string,kind:string,inside:boolean,quality:Quality,progress:number,command:string,needReserve:boolean}}} Observation
 * @typedef {{characterId:string,decisionId:string,intent:string,behavior:string,reason:string,priority:string,confidence:number,autonomyMode:string,
 *   cognitiveState:string,expectedAnimation:string,mood:string,outcome:string|null,requiresPlayerAttention:boolean,t:number}} Decision
 * @typedef {{id:string,key:string,kind:'status'|'report'|'request'|'reply',priority:number,from:object,to:object|null,data:object,thread:string,t:number,until:number,hold:boolean,fresh:boolean,state:'ACTIVE'|'EXPIRED'|'RESOLVED'|'CANCELLED',reason:string}} Message
 * @typedef {{id:string,key:string,kind:string,owner:object,helpers:object[],status:string,priority:string,created:number,updated:number,tries:number}} Task
 */
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const unit01=v=>v<0?0:v>1?1:v;

/* ---------- SoldierPersonality: นิสัยถาวร มีผลเฉพาะจังหวะ การสื่อสาร และการแสดงออก ---------- */
const PERSONA={ /* วินัย อดทน มั่นใจ ระวัง ปรับตัว รักทีม ไวต่อความเครียด */
 steady:[.8,.75,.65,.5,.5,.6,.3],bold:[.5,.3,.9,.2,.65,.5,.25],careful:[.7,.8,.4,.9,.4,.55,.55],
 loyal:[.65,.55,.55,.45,.55,.95,.45],restless:[.35,.2,.55,.4,.85,.45,.7],rookie:[.45,.4,.25,.65,.5,.7,.85]};
const SoldierPersonality={
 /** @returns {Personality} คีย์เดิมได้นิสัยเดิมเสมอ */
 make(...key){
  let h=2166136261;for(const c of key.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);
  const r=seeded(h),names=Object.keys(PERSONA),profile=names[r()*names.length|0],
   [discipline,patience,confidence,caution,adaptability,loyalty,stress]=PERSONA[profile].map(v=>unit01(v+(r()-.5)*.2));
  return Object.freeze({profile,discipline,patience,confidence,caution,adaptability,loyalty,stress});
 }};

/* ---------- SoldierRoleProfile: ความใส่ใจของแต่ละบทบาท (0–1) ใช้เครื่องตัดสินใจเดียวกัน ---------- */
const MIND_ROLE={
 inf:{name:'Rifleman',duty:'ยึดและรักษาเป้าหมาย',self:.5,team:.5,gear:.5,task:.8,comm:.6,resource:.5},
 snp:{name:'Sniper',duty:'เฝ้าระยะไกลและแจ้งตำแหน่ง',self:.7,team:.3,gear:.7,task:.6,comm:.8,resource:.6},
 hvy:{name:'Heavy',duty:'ยิงคุ้มกันให้เพื่อน',self:.3,team:.6,gear:.9,task:.7,comm:.4,resource:.8},
 gre:{name:'Grenadier',duty:'ยิงระเบิดใส่ศัตรูที่เกาะกลุ่ม',self:.5,team:.5,gear:.8,task:.8,comm:.6,resource:.7},
 med:{name:'Medic',duty:'ดูแลคนเจ็บ',self:.6,team:1,gear:.3,task:.7,comm:.7,resource:.7},
 run:{name:'Infiltrator',duty:'อ้อมเข้าหลังแนว',self:.6,team:.3,gear:.5,task:.9,comm:.5,resource:.4},
 shd:{name:'Shield',duty:'ยืนรับหน้าให้ทีม',self:.2,team:.8,gear:.4,task:1,comm:.5,resource:.3}};
/* กติกานับ Shield Guard เป็นทหารหนัก แยกเฉพาะวิธีคิด */
const mindRole=t=>t.kind==='Shield Guard'?'shd':t.role;

/* ---------- SoldierMemory: จำกัดขนาดทุกส่วน เขียนเมื่อมีเหตุการณ์เท่านั้น ---------- */
const FORGET=20,keep=(list,v,n)=>{list.push(v);if(list.length>n)list.shift();};
class SoldierMemory{
 constructor(role,persona){this.contacts=new Map();this.events=[];this.decisions=[];this.bonds=new Map();this.role=role;this.persona=persona;}
 /* จำเฉพาะตำแหน่งตอนที่เห็น ไม่ได้ตามตำแหน่งจริงต่อ */
 saw(f,t){this.put(f,{x:f.x,y:f.y,t,heard:false});}
 heard(f,c){const o=this.contacts.get(f);if(!o||o.t<c.t)this.put(f,{x:c.x,y:c.y,t:c.t,heard:true});}
 put(f,c){this.contacts.delete(f);this.contacts.set(f,c);if(this.contacts.size>4)this.contacts.delete(this.contacts.keys().next().value);}
 forget(f){this.contacts.delete(f);}
 /** @returns {Contact|null} ข้อมูลศัตรูที่น่าเชื่อที่สุดเมื่อไม่ได้เห็นอยู่ */
 recall(t){
  let best=null;
  for(const[f,c]of this.contacts){const age=t-c.t;if(age>FORGET){this.contacts.delete(f);continue;}
   const confidence=(c.heard?.6:.9)*Math.exp(-age/8);if(!best||confidence>best.confidence)best={quality:c.heard?'INFERRED':'PREVIOUS',confidence,x:c.x,y:c.y,age};}
  return best;
 }
 event(type,t,who){keep(this.events,{type,t,who},8);}
 bond(m,v){const k=m.uid;this.bonds.set(k,unit01((this.bonds.get(k)||0)+v));if(this.bonds.size>6)this.bonds.delete(this.bonds.keys().next().value);}
}

/* ---------- CommandInterpreter: คำสั่งของผู้บัญชาการ (ผู้เล่นหรือบอต) เป็นที่สุด ---------- */
const CMD_KINDS=['ATTACK_OBJECTIVE','DEFEND_OBJECTIVE','RELEASE_RESERVE'];
const CMD_NEXT={RECEIVED:['VALIDATED','CANCELLED'],VALIDATED:['ACTIVE','CANCELLED'],ACTIVE:['PAUSED','COMPLETED','BLOCKED','CANCELLED'],PAUSED:['ACTIVE','CANCELLED'],BLOCKED:['ACTIVE','PAUSED','COMPLETED','CANCELLED'],COMPLETED:[],CANCELLED:[]};
class CommandInterpreter{
 constructor(side,notify){this.side=side;this.notify=notify;this.list=[];this.n=0;}
 /* objective: ลำดับจุด 0 หรือ 1 */
 receive(kind,issuer,objective=null,t=0){
  const c={id:`${this.side}_cmd_${++this.n}`,kind,issuer,objective,state:'RECEIVED',reason:'',t};keep(this.list,c,8);
  const why=issuer!=='commander'?'UNAUTHORIZED':!CMD_KINDS.includes(kind)?'UNKNOWN_KIND':(kind==='ATTACK_OBJECTIVE')!==(this.side==='att')&&kind!=='RELEASE_RESERVE'?'WRONG_SIDE':kind!=='RELEASE_RESERVE'&&objective!==0&&objective!==1?'BAD_OBJECTIVE':'';
  if(why){this.set(c,'CANCELLED',why,t);return c;}
  this.set(c,'VALIDATED','',t);
  /* คำสั่งเป้าหมายซ้อนกัน: พักของเดิมไว้และแจ้ง ไม่ทับเงียบๆ */
  const old=this.current();if(old&&kind!=='RELEASE_RESERVE')this.set(old,'PAUSED','CONFLICT:'+c.id,t);
  this.set(c,'ACTIVE','',t);return c;
 }
 set(c,state,reason='',t=c.t){if(!CMD_NEXT[c.state].includes(state))return false;c.state=state;c.reason=reason;c.t=t;if(state!=='VALIDATED')this.notify(c);if(state==='ACTIVE')c.told=true;return true;}
 current(){return this.list.find(c=>c.kind!=='RELEASE_RESERVE'&&(c.state==='ACTIVE'||c.state==='BLOCKED'))||null;}
 paused(objective){return this.list.find(c=>c.state==='PAUSED'&&c.objective===objective)||null;}
}

/* ---------- CommunicationManager: ข้อความระหว่างทหารในทีม ----------
   ทุกข้อความเกิดจากการตัดสินใจหรือเหตุการณ์จริง ส่วนนี้เก็บเฉพาะรหัสเรื่อง คำพูดและภาพอยู่ใน game.js
   p = ความสำคัญ 0–4, ttl = วินาทีที่แสดง, quiet = วินาทีที่ห้ามพูดเรื่องเดิมซ้ำ, hold = ค้างไว้จนกว่าเรื่องจะจบ */
const COMM={
 ASK_AID:{kind:'request',p:4,hold:true},ASK_SUPPORT:{kind:'request',p:4,hold:true,quiet:4},
 CONTACT:{kind:'report',p:3,ttl:2.6,quiet:8},NEW_ORDER:{kind:'reply',p:3,ttl:2.4,quiet:6},SUPPORT_HERE:{kind:'report',p:3,ttl:3,quiet:9},
 OBJECTIVE_TAKEN:{kind:'report',p:3,ttl:3,quiet:6},OBJECTIVE_LOST:{kind:'report',p:4,ttl:3,quiet:6},
 MATE_DOWN:{kind:'report',p:3,ttl:2.4,quiet:15},NO_MEDIC:{kind:'report',p:4,ttl:3.2,quiet:20},CANT_REACH:{kind:'report',p:3,ttl:2.4,quiet:6},TOO_LATE:{kind:'report',p:3,ttl:2.6,quiet:6},
 AID_COMING:{kind:'reply',p:3,ttl:2.6,quiet:12},ACK:{kind:'reply',p:2,ttl:2,quiet:8},MATE_BACK:{kind:'reply',p:3,ttl:2.4,quiet:6},THANKS:{kind:'reply',p:3,ttl:2.4,quiet:8},WELCOME:{kind:'reply',p:2,ttl:2,quiet:10}};
/* สถานะที่อ่านจากการตัดสินใจปัจจุบัน 0 = แสดงเฉพาะตอนเลือกทหารหรือเปิดแสดงทุกคน */
const STATUS_P={DOWN:4,AID_HERE:3,GO_MATE:3,DRAG:3,REVIVING:3,RETREAT:3,RETREAT_MEDIC:3,PINNED:2,CRAWL:2,TREAT_GO:2,TREAT:2,TREAT_HELP:2,RELOAD:2,DEMOLISH:2,TO_COVER:2,SPOT:2,COVERING:2,SNIPE_MEDIC:2,
 AIM:1,BOUND:1,FROM_COVER:1,SNIPE:1,FIRE:0,AID_WAIT:2,HURT:2,SHAKEN:2,WAIT_SUPPORT:1,LAST_SEEN:1,TOLD:1,RETAKE:2,ADVANCE:1,GO_GUARD:1,ESCORT:0,ON_POINT:0,GUARD:0,WAITING:0};
class CommunicationManager{
 constructor(mind,team){this.mind=mind;this.team=team;this.n=0;this.topics=new Map();this.later=[];this.log=[];}
 make(key,kind,priority,u,o){return{id:`${u.side}_msg_${++this.n}`,key,kind,priority,from:u,to:o.to||null,data:o.data||{},thread:'',t:this.mind.t,until:0,hold:false,fresh:true,state:'ACTIVE',reason:'',topic:o.topic||key+':'+u.uid};}
 /* เรื่องเดียวกัน (topic) มีคนพูดได้ครั้งละคน คืน null เมื่อซ้ำ */
 post(key,u,o={}){
  const c=COMM[key],s=u.mind,t=this.mind.t;if(!c||u.dead||!s)return null;
  const topic=o.topic||key+':'+u.uid,old=this.topics.get(topic);
  if(old){if(old.msg.state==='ACTIVE'&&old.msg.hold)return old.msg.from===u?old.msg:null;if(t<old.quiet)return null;}
  const m=this.make(key,c.kind,c.p,u,o);m.hold=!!c.hold;m.until=c.hold?Infinity:t+c.ttl;m.thread=o.thread||m.id;
  this.topics.set(topic,{msg:m,quiet:t+(c.quiet||0)});s.inbox.push(m);
  if(s.inbox.length>4){const i=s.inbox.findIndex(q=>!q.hold);this.close(s.inbox[i<0?0:i],'EXPIRED','REPLACED');}
  keep(this.log,m,40);return m;
 }
 close(m,state,reason){if(m.state!=='ACTIVE')return;m.state=state;m.reason=reason;m.until=Math.min(m.until,this.mind.t);if(m.hold)this.topics.get(m.topic).quiet=this.mind.t+(COMM[m.key].quiet||0);const L=m.from.mind.inbox,i=L.indexOf(m);if(i>=0)L.splice(i,1);}
 holding(topic){const o=this.topics.get(topic);return o&&o.msg.hold&&o.msg.state==='ACTIVE'?o.msg:null;}
 /* คำตอบมาช้ากว่าคำถามเล็กน้อย และตรวจอีกครั้งตอนจะพูดว่ายังเป็นความจริง */
 reply(key,u,to,delay,o={},still=()=>!u.tgt){if(this.later.length<40)this.later.push({at:this.mind.t+delay,key,u,o:{...o,to},still});}
 /* คนว่างที่อยู่ในระยะและช่างสื่อสารที่สุดเป็นคนตอบ */
 answer(m){
  let best=null,bs=.55;const u=m.from;
  for(const o of this.team.units){if(o===u||o.dead||o.tgt||o.body||!o.mind)continue;const v=.5*o.persona.loyalty+.5*o.mind.role.comm+.4*(1-dist(o,u)/RADIO);if(dist(o,u)<=RADIO&&v>bs){bs=v;best=o;}}
  if(best)this.reply('ACK',best,u,.9,{thread:m.thread});
 }
 step(){
  const t=this.mind.t,T=this.team;
  if(this.later.length){const due=this.later.filter(r=>r.at<=t);if(due.length){this.later=this.later.filter(r=>r.at>t);for(const r of due)if(!r.u.dead&&!r.o.to.dead&&r.still())r.u.mind.behavior.express(r.key,true,r.o);}}
  /* คำขอที่ค้างต้องตรงกับทะเบียนคำขอของทีมเสมอ */
  for(const[u,r]of T.requests)if(r.status!=='ACCEPTED'&&r.tries>0)this.post('ASK_AID',u,{topic:'aid:'+u.uid});
  const sup=this.holding('support');if(sup&&!T.needReserve)this.close(sup,'RESOLVED','SITUATION_CHANGED');
  for(const u of T.units){
   const s=u.mind;
   for(const m of s.inbox.slice()){
    if(u.dead)this.close(m,'CANCELLED','SPEAKER_DOWN');
    else if(m.key==='ASK_AID'){const r=T.requests.get(u);if(!r||r.status==='ACCEPTED')this.close(m,'RESOLVED',r?'AID_ACCEPTED':'RECOVERED');}
    else if(t>=m.until)this.close(m,'EXPIRED','TIMEOUT');
   }
   this.status(s);
  }
  if(this.topics.size>120)for(const[k,o]of this.topics)if(o.msg.state!=='ACTIVE'&&t>=o.quiet)this.topics.delete(k);
 }
 /* เรื่องที่กำลังทำ สร้างใหม่เฉพาะตอนเปลี่ยน ถ้าเพิ่งทำเรื่องเดิมไปจะไม่นับเป็นเรื่องใหม่ */
 status(s){
  const key=this.doing(s),old=s.status,t=this.mind.t;
  if(!key){if(old){old.state='RESOLVED';s.status=null;}return;}
  const place=s.out.objective;if(old&&old.key===key&&old.data.place===place)return;if(old)old.state='RESOLVED';
  const m=this.make(key,'status',STATUS_P[key],s.u,{to:key==='REVIVING'||key==='DRAG'?s.u.body:key==='TREAT'?s.u.pat:null,data:{place,type:this.mind.G.type}}),last=s.said.get(key+place);
  m.fresh=last===undefined||t-last>18-7*s.persona.loyalty-4*s.role.comm;if(m.fresh)s.said.set(key+place,t);
  m.hold=key==='DOWN';m.until=m.hold?Infinity:t+2.8;s.status=m;
 }
 /** แปลงการตัดสินใจและเหตุผลเป็นรหัสสถานะ @returns {string|null} */
 doing(s){
  const u=s.u,d=s.out,why=d&&d.reason,go=s.moving;
  if(u.t.vehicle)return null;
  if(u.dead)return u.claim?'AID_HERE':u.revived||u.dead>DOWN-1?null:'DOWN';
  if(!d||d.intent==='DOWN')return null;
  switch(d.intent){
   case'SAVE_MATE':return!u.body?null:dist(u,u.body)>3.4?'GO_MATE':go?'DRAG':'REVIVING';
   case'WITHDRAW':return why==='MEDIC_NEAR'?'RETREAT_MEDIC':'RETREAT';
   case'TAKE_COVER':return go?'CRAWL':'PINNED';
   case'TREAT_MATE':return!u.pat?null:dist(u,u.pat)>=6?'TREAT_GO':why==='ASSISTING_OWNER'?'TREAT_HELP':'TREAT';
   case'RELOAD':case'DEMOLISH':return d.intent;
   case'ENGAGE':return why==='MOVING_TO_COVER'?'TO_COVER':why==='HIGH_VALUE_TARGET'?'SNIPE_MEDIC':why==='NEW_TARGET'?u.t.role==='snp'?'AIM':'SPOT':why==='BOUNDING'?'BOUND':why==='COVERING_FIRE'?'COVERING':why==='FROM_COVER'?'FROM_COVER':u.t.role==='snp'?'SNIPE':'FIRE';
   case'REQUEST_AID':return why==='AID_ACCEPTED'?'AID_WAIT':'HURT';
   case'REQUEST_SUPPORT':return'WAIT_SUPPORT';
  }
  if(s.mood==='SHAKEN')return'SHAKEN';
  switch(d.intent){
   case'CHECK_CONTACT':return why==='LAST_SEEN'?'LAST_SEEN':'TOLD';
   case'RETAKE_POINT':return'RETAKE';
   case'CONTINUE_ASSIGNED_TASK':return u.side==='att'?'ADVANCE':'GO_GUARD';
  }
  return u.side==='def'?'GUARD':why!=='ON_OBJECTIVE'?'WAITING':this.mind.G.type==='escort'?'ESCORT':'ON_POINT';
 }
 /* คำขอที่ค้างเกิน 4 วินาทียอมให้เรื่องใหม่แทรกได้ชั่วคราว แล้วกลับมาแสดงต่อ */
 rank(m){return m.hold&&this.mind.t-m.t>4?2.4:m.priority+(m.kind==='status'?0:.5);}
 /** @returns {Message|null} เรื่องสำคัญที่สุดที่คนนี้กำลังสื่ออยู่ */
 current(u){const s=u.mind;let best=s.status;for(const m of s.inbox)if(!best||this.rank(m)>this.rank(best)||this.rank(m)===this.rank(best)&&m.t>=best.t)best=m;return best;}
}

/* ---------- TeamCoordinator: ทะเบียนงาน คำขอความช่วยเหลือ และข่าวในทีม ---------- */
const AID_TRIES=3,RADIO=40,STALL=20;
class TeamCoordinator{
 constructor(mind,side){
  this.comm=new CommunicationManager(mind,this);
  Object.assign(this,{mind,side,tasks:new Map(),log:[],requests:new Map(),n:0,sync:0,stall:0,mark:-1,needReserve:false,status:{alive:0,total:0,strength:1,medics:0}});
  this.commands=new CommandInterpreter(side,c=>mind.emit(c.state==='ACTIVE'&&!c.told?'PLAYER_COMMAND_RECEIVED':'PLAYER_COMMAND_CHANGED',{side,data:c,reach:'team'}));
 }
 /* ---- ทะเบียนงาน: หนึ่งงานมีเจ้าของคนเดียว คนที่มาช่วยลงชื่อเป็นผู้ช่วย ---- */
 claim(kind,target,u,priority){
  const key=kind+':'+target.uid,t=this.mind.t;let k=this.tasks.get(key);
  if(!k){k={id:`${this.side}_task_${++this.n}`,key,kind,target,owner:u,helpers:[],status:'ACTIVE',priority,created:t,updated:t,tries:1};this.tasks.set(key,k);return k;}
  if(k.owner===u){if(k.status==='INTERRUPTED'){k.status='ACTIVE';k.tries++;k.updated=t;}return k;}
  if(k.status==='INTERRUPTED'||!this.works(k)){k.owner=u;k.helpers=k.helpers.filter(m=>m!==u);k.status='ACTIVE';k.tries++;k.updated=t;}
  else if(!k.helpers.includes(u)){k.helpers.push(u);k.updated=t;}
  return k;
 }
 /* เจ้าของยังทำงานนี้อยู่จริงหรือไม่ */
 works(k){const o=k.owner;return!o.dead&&o.hp>0&&(k.kind==='HEAL'?!o.body&&o.pat===k.target:k.kind==='REVIVE'?o.body===k.target:!!o.retake);}
 close(k,status,reason){
  k.status=status;k.reason=reason;k.updated=this.mind.t;
  if(status==='INTERRUPTED')this.mind.emit('TASK_INTERRUPTED',{unit:k.owner,data:k,reach:'self'});
  else{this.tasks.delete(k.key);keep(this.log,k,12);if(status!=='CANCELLED')this.mind.emit(status==='COMPLETED'?'TASK_COMPLETED':'TASK_INTERRUPTED',{unit:k.owner,data:k,reach:'self'});}
 }
 /* แพทย์เลือกคนเจ็บ: คนที่หนักสุดก่อน เลี่ยงคนที่มีแพทย์ดูแลแล้ว และไม่สลับเพราะ HP ต่างกันเล็กน้อย */
 patient(u,mates){
  let best=null,bs=1e9;const old=u.lastPat;
  for(const m of mates){if(m===u||m.t.vehicle||m.hp>=m.max||m.hp<=0||dist(u,m)>=30)continue;
   const k=this.tasks.get('HEAL:'+m.uid),s=m.hp/m.max+(k&&k.owner!==u&&this.works(k)?.35:0)-(m===old?.12:0);if(s<bs){bs=s;best=m;}}
  if(old&&old!==best){const k=this.tasks.get('HEAL:'+old.uid);if(k)k.helpers=k.helpers.filter(m=>m!==u);}
  u.pat=u.lastPat=best;if(best)this.claim('HEAL',best,u,'HIGH');return best;
 }
 /* ---- ขอความช่วยเหลือ: ขอซ้ำได้จำกัด แล้วหยุดจนกว่าสถานการณ์เปลี่ยน ---- */
 aid(u){const r=this.requests.get(u);return r?r.status:'NONE';}
 request(u){
  const t=this.mind.t;let r=this.requests.get(u);
  if(!r){r={from:u,status:'OPEN',tries:0,next:0,responder:null};this.requests.set(u,r);}
  if(r.status!=='OPEN'||t<r.next)return false;
  if(r.tries>=AID_TRIES){r.status='BLOCKED';return false;}
  r.tries++;r.next=t+4*r.tries;this.mind.emit('ASSISTANCE_REQUESTED',{unit:u,reach:'near'});return true;
 }
 step(dt,units){
  const G=this.mind.G,t=this.mind.t;
  for(const u of units){
   if(u.body&&!u.dead)this.claim('REVIVE',u.body,u,'URGENT');
   if(u.retake&&!u.dead)this.claim('RETAKE',{uid:'A'},u,'NORMAL');
  }
  for(const k of[...this.tasks.values()]){
   k.helpers=k.helpers.filter(m=>!m.dead&&(k.kind==='HEAL'?m.pat===k.target&&!m.body:k.kind==='RETAKE'?m.retake:false));
   if(k.kind==='REVIVE'){
    if(!k.target.dead)this.close(k,'COMPLETED','MATE_REVIVED');
    else if(k.target.dead>DOWN&&!this.works(k))this.close(k,'FAILED','TOO_LATE');
    else if(k.status==='ACTIVE'&&!this.works(k))this.close(k,'INTERRUPTED',k.owner.dead?'OWNER_LOST':'DANGER');
   }else if(k.kind==='HEAL'){
    if(k.target.dead)this.close(k,'FAILED','TARGET_LOST');
    else if(k.target.hp>=k.target.max)this.close(k,'COMPLETED','MATE_HEALED');
    else if(!this.works(k)){if(k.helpers.length){k.owner=k.helpers.shift();k.updated=t;}else this.close(k,'CANCELLED','REASSIGNED');}
   }else if(!this.works(k)){if(k.helpers.length){k.owner=k.helpers.shift();k.updated=t;}else this.close(k,G.idx===0?'COMPLETED':'CANCELLED',G.idx===0?'POINT_RETAKEN':'SQUAD_RECALLED');}
  }
  for(const[u,r]of this.requests){
   if(u.dead||u.hp>u.max*.6){this.requests.delete(u);continue;}
   const k=this.tasks.get('HEAL:'+u.uid),who=k&&this.works(k)?k.owner:null;
   if(who&&r.status!=='ACCEPTED'){r.status='ACCEPTED';r.responder=who;this.mind.emit('ASSISTANCE_ACCEPTED',{unit:u,data:who,reach:'self'});}
   else if(!who&&r.status==='ACCEPTED'){r.status='OPEN';r.responder=null;r.tries=Math.min(r.tries,AID_TRIES-1);r.next=t+4;}
  }
  /* สถานะทีมส่งต่อกันวินาทีละครั้ง ระหว่างนั้นทุกคนใช้ค่าล่าสุดที่ได้รับ */
  if((this.sync-=dt)<=0){
   this.sync=1;const live=units.filter(u=>!u.dead),s=this.status;
   s.alive=live.length;s.total=units.length;s.strength=live.reduce((a,u)=>a+u.hp/u.max,0)/Math.max(1,units.length);const med=live.filter(u=>u.t.heal).length;
   if(med!==s.medics){const had=s.medics;s.medics=med;if(med>had)for(const r of this.requests.values())if(r.status==='BLOCKED'){r.status='OPEN';r.tries=0;}this.mind.emit('RESOURCE_CHANGED',{side:this.side,data:{medics:med},reach:'team'});}
   /* ฝ่ายบุกไม่คืบนาน หรือกำลังเหลือน้อย ขณะยังมีสำรอง: แจ้งผู้บัญชาการ ไม่ปล่อยเอง */
   const mark=G.idx*1e4+(G.type==='escort'?G.car.s:G.type==='destroy'?1e3-G.obj.hp:G.prog);
   if(mark!==this.mark){this.mark=mark;this.stall=0;}else this.stall++;
   const c=this.commands.current(),stuck=this.side==='att'&&this.stall>=STALL&&t>60;
   if(c)this.commands.set(c,stuck?'BLOCKED':'ACTIVE',stuck?'NO_PROGRESS':'',t);
   this.needReserve=G.reserve[this.side].length>0&&(stuck||s.strength<.5);
  }
 }
}

/* ---------- SoldierPerception: แปลงข้อมูลดิบเป็นสิ่งที่คนนี้รู้จริง ---------- */
const SoldierPerception={
 /** @returns {Observation} */
 observe(s){
  const u=s.u,T=s.team,G=s.mind.G,t=s.mind.t,P=point(G),R=radius(G),d=dist(u,P),tgt=!!u.tgt&&!u.tgt.dead&&u.tgt.hp>0,near=d<R*2.5,c=T.commands.current(),k=u.pat&&T.tasks.get('HEAL:'+u.pat.uid);
  const foe=tgt?{quality:'KNOWN',confidence:1,x:u.tgt.x,y:u.tgt.y,age:0}:s.memory.recall(t)||{quality:'UNKNOWN',confidence:0,x:0,y:0,age:0};
  return{
   self:{dead:!!u.dead,hp:Math.max(0,u.hp)/u.max,hurt:s.hurt,pinned:!!u.pin,fleeing:u.flee>0,hiding:!!u.hiding,moving:s.moving,covered:tgt&&covered(u.tgt,u)},
   work:{target:tgt,aiming:tgt&&u.ready>0,patient:!!u.pat&&!u.pat.dead,assisting:!!k&&k.owner!==u,body:!!u.body,demolish:G.type==='destroy'&&u.shot>0,
    bounding:tgt&&u.side==='att'&&d>R*.9&&ASSAULT[u.t.role]&&!u.pin,medicTarget:tgt&&u.t.role==='snp'&&u.tgt.t.role==='med',retake:!!u.retake&&G.idx===1},
   gear:{ammo:u.ammo/u.t.mag,reloading:u.reloading>0},foe,
   team:{quality:'INFERRED',alive:T.status.alive,strength:T.status.strength,medicNear:s.medicNear(),helped:T.aid(u)==='ACCEPTED',aid:T.aid(u)},
   objective:{name:u.retake&&G.idx===1?'A':POINTS[Math.min(G.idx,1)].n,kind:G.type,inside:d<=R,quality:near?'KNOWN':'INFERRED',progress:G.prog/10,command:c?c.state:'NONE',needReserve:T.needReserve}};
 }};

/* ---------- SoldierDecisionEngine: กฎเรียงตามความสำคัญ แต่ละข้อคืนเหตุผลเมื่อเข้าเงื่อนไข ----------
   tier 3 ขัดจังหวะได้ทันที, 2 งานในการรบ, 1 งานทั่วไป   extra = งานที่ทำเองได้เมื่อไม่ได้อยู่ใต้คำสั่งตรง */
const RULES=[
 {intent:'DOWN',score:100,tier:3,behavior:'WAIT_FOR_MEDIC',anim:'FALL',when:o=>o.self.dead&&'INCAPACITATED'},
 {intent:'SAVE_MATE',score:92,tier:3,behavior:'REVIVE',anim:'ASSIST',when:o=>o.work.body&&'MATE_DOWN'},
 {intent:'WITHDRAW',score:88,tier:3,behavior:'RETREAT',anim:'IDLE',when:o=>o.self.fleeing&&(o.team.medicNear?'MEDIC_NEAR':'BADLY_HURT')},
 {intent:'TAKE_COVER',score:84,tier:3,behavior:'COVER',anim:'COMBAT',when:o=>o.self.pinned&&'SUPPRESSED'},
 {intent:'TREAT_MATE',score:68,tier:2,care:'team',behavior:'HEAL',anim:'ASSIST',when:o=>o.work.patient&&(o.work.assisting?'ASSISTING_OWNER':'TASK_OWNED')},
 {intent:'RELOAD',score:62,tier:2,care:'gear',behavior:'RELOAD',anim:'COMBAT',when:o=>o.gear.reloading&&'MAGAZINE_EMPTY'},
 {intent:'ENGAGE',score:56,tier:2,care:'task',behavior:'ATTACK',anim:'COMBAT',when:o=>o.work.target&&!o.gear.reloading&&(o.self.hiding&&o.self.moving?'MOVING_TO_COVER':o.work.medicTarget?'HIGH_VALUE_TARGET':o.work.aiming?'NEW_TARGET':o.work.bounding?o.self.moving?'BOUNDING':'COVERING_FIRE':o.self.covered?'FROM_COVER':'TARGET_VISIBLE')},
 {intent:'DEMOLISH',score:52,tier:2,care:'task',behavior:'ATTACK_OBJECTIVE',anim:'IDLE',when:o=>o.work.demolish&&!o.work.target&&'OBJECTIVE_OPEN'},
 {intent:'REQUEST_AID',score:40,tier:1,care:'self',extra:true,wait:true,behavior:'COMMUNICATE',anim:'IDLE',when:o=>o.self.hurt&&(o.team.helped?'AID_ACCEPTED':o.team.aid!=='BLOCKED'&&(o.team.medicNear?'MEDIC_NEAR':'NO_MEDIC'))},
 {intent:'REQUEST_SUPPORT',score:36,tier:1,care:'resource',extra:true,ask:true,behavior:'COMMUNICATE',anim:'IDLE',when:o=>o.objective.needReserve&&!o.self.moving&&(o.objective.command==='BLOCKED'?'COMMAND_BLOCKED':'TEAM_WEAK')},
 {intent:'CHECK_CONTACT',score:32,tier:1,care:'comm',extra:true,wait:true,behavior:'OBSERVE',anim:'IDLE',when:o=>!o.self.moving&&o.foe.confidence>.3&&(o.foe.quality==='PREVIOUS'?'LAST_SEEN':'REPORTED_BY_TEAM')},
 {intent:'RETAKE_POINT',score:24,tier:1,care:'task',behavior:'MOVE',anim:'IDLE',when:o=>o.work.retake&&'GROUP_ASSIGNMENT'},
 {intent:'CONTINUE_ASSIGNED_TASK',score:20,tier:1,care:'task',behavior:'MOVE',anim:'IDLE',when:o=>o.self.moving&&'TASK_STILL_VALID'},
 {intent:'HOLD_POSITION',score:16,tier:1,care:'task',wait:true,behavior:'HOLD',anim:'IDLE',when:o=>!o.self.moving&&(o.objective.inside?'ON_OBJECTIVE':'AWAITING_CHANGE')}];
const RULE=Object.fromEntries(RULES.map(r=>[r.intent,r])),PRIORITY=['','NORMAL','HIGH','URGENT'];
const SoldierDecisionEngine={
 /* now = {rule,score,t} ของเดิม คืนกฎที่เลือก พร้อมกันสลับไปมาด้วยเวลาขั้นต่ำและส่วนต่างคะแนน */
 choose(o,role,persona,mode,now,t){
  let best=null,mine=null;
  for(const rule of RULES){
   if(rule.extra&&mode==='DIRECT')continue;const reason=rule.when(o);if(!reason)continue;
   const c={rule,reason,score:rule.score+(rule.care?6*role[rule.care]:0)};if(!best||c.score>best.score)best=c;if(now&&now.rule===rule)mine=c;
  }
  if(mine&&best!==mine&&best.rule.tier<=mine.rule.tier&&best.rule.tier<3){
   const dwell=.5+.6*persona.patience,margin=2+5*persona.discipline-2*persona.adaptability;
   if(t-now.t<dwell||best.score<mine.score+margin)return mine;
  }
  return best;
 },
 confidence(o,rule){return rule.intent==='CHECK_CONTACT'?o.foe.confidence:rule.tier>=2?1:o.objective.quality==='KNOWN'?.95:.75;}
};

/* ---------- DynamicAutonomyManager: ระดับอิสระตามบริบทคำสั่ง ไม่สุ่ม ---------- */
const DynamicAutonomyManager={
 mode(s){
  const t=s.mind.t,u=s.u;
  if(t<s.reassessUntil)return'EVENT_DRIVEN';
  if(t<s.orderUntil)return'DIRECT';
  return u.body||u.retake||u.pat&&!u.pat.dead?'INDEPENDENT':'GUIDED';
 }};

/* ---------- SoldierBehaviorController: แปลงการตัดสินใจเป็นคำขอด้านการแสดงผล ---------- */
const GESTURE={ASK_AID:'call',ASK_SUPPORT:'device',CONTACT:'point',NEW_ORDER:'ack',OBJECTIVE_TAKEN:'signal',OBJECTIVE_LOST:'shake',THANKS:'nod',MATE_BACK:'patmate',MATE_DOWN:'call',ACK:'nod',AID_COMING:'signal',WELCOME:'nod',SUPPORT_HERE:'signal',NO_MEDIC:'shake',TOO_LATE:'shake'};
class SoldierBehaviorController{
 constructor(s){this.s=s;this.gesture=null;this.n=0;this.next=0;this.look=null;}
 /* พูดหรือทำมือหนึ่งเรื่อง คนรักทีมสื่อสารบ่อยกว่า และไม่พูดพร้อมกันทั้งทีม */
 express(key,force,o={}){
  const s=this.s,t=s.mind.t;if(!force&&t<this.next||s.u.dead||s.u.t.vehicle)return null;
  /* shared: เรื่องของทั้งกลุ่ม คนที่ไม่ได้เป็นคนพูดยังทำท่าตอบรับ */
  const m=s.team.comm.post(key,s.u,o);if(!m&&!o.shared)return null;
  this.next=t+9-4*s.persona.loyalty-2*s.role.comm;if(GESTURE[key])this.gesture={id:++this.n,anim:GESTURE[key],until:t+1.6};return m;
 }
 apply(o){this.look=!o.self.dead&&!o.work.target&&o.foe.confidence>.2?{x:o.foe.x,y:o.foe.y,confidence:o.foe.confidence}:null;}
}

/* ---------- SoldierCognition: วงจรคิดของทหารหนึ่งคน ---------- */
const THINK={OBSERVE:['UNDERSTAND'],UNDERSTAND:['REMEMBER'],REMEMBER:['EVALUATE'],EVALUATE:['DECIDE'],DECIDE:['ACT','WAIT','REQUEST_CLARIFICATION'],
 ACT:['REASSESS'],WAIT:['REASSESS'],REQUEST_CLARIFICATION:['REASSESS'],REASSESS:['OBSERVE']};
class SoldierCognition{
 constructor(mind,u){
  const role=mindRole(u.t);
  Object.assign(this,{mind,u,team:mind.teams[u.side],id:'soldier_'+String(u.uid).padStart(3,'0'),roleKey:role,role:MIND_ROLE[role],persona:u.persona,state:'OBSERVE',now:null,out:null,obs:null,
   hurt:false,moving:false,still:0,x:u.x,y:u.y,hp:u.hp,sig:-1,scan:0,sighted:false,sinceSeen:-99,stress:0,mood:'CALM',dirty:true,urgent:true,due:0,orderUntil:0,reassessUntil:0,reportAt:0,n:0,thoughts:0,inbox:[],status:null,said:new Map()});
  this.memory=new SoldierMemory(role,u.persona);this.behavior=new SoldierBehaviorController(this);
 }
 go(state){if(!THINK[this.state].includes(state))return false;this.state=state;return true;}
 medicNear(){const u=this.u;return this.team.units.some(m=>m!==u&&m.t.heal&&!m.dead&&dist(u,m)<30);}
 /* เทียบสถานะทุกก้าวแบบถูกๆ คิดใหม่เฉพาะเมื่อเปลี่ยนจริง */
 sense(dt){
  const u=this.u,M=this.mind,t=M.t,p=this.persona;
  const d=hyp(u.x-this.x,u.y-this.y)/dt;this.x=u.x;this.y=u.y;
  this.still=d>.5?0:this.still+dt;this.moving=!u.dead&&this.still<.25;
  const loss=(this.hp-u.hp)/u.max;this.hp=u.hp;
  if(loss>0)this.stress+=loss*1.4*(.4+p.stress);if(u.pin)this.stress+=.12*p.stress*dt;
  this.stress=unit01(this.stress-(.02+.05*p.confidence)*dt);
  const s=this.stress,m=this.mood;
  this.mood=s>(m==='SHAKEN'?.55:.7)?'SHAKEN':s>(m==='CALM'?.35:.22)?'TENSE':u.tgt?'FOCUSED':'CALM';
  const r=u.hp/u.max,low=.35+.1*this.role.self,hurt=u.hp>0&&(this.hurt?r<low+.2:r<low);
  if(hurt!==this.hurt){this.hurt=hurt;M.emit('CHARACTER_CONDITION_CHANGED',{unit:u,data:{hurt},reach:'self'});}
  if(u.scan!==this.scan){this.scan=u.scan;this.look();}
  const tgt=u.tgt&&!u.tgt.dead,b=v=>v?1:0,
   hot=b(u.dead)|b(u.pin)<<1|b(u.flee>0)<<2|b(u.body)<<3|b(u.pat&&!u.pat.dead)<<4|b(u.reloading>0)<<5|b(tgt)<<6|b(u.shot>0)<<7|b(tgt&&u.ready>0)<<8|b(tgt&&u.hiding)<<9|b(this.moving)<<10|b(u.retake)<<11;
  if(hot!==this.sig){if((hot^this.sig)&0x1ff)this.urgent=true;this.dirty=true;this.sig=hot;}
 }
 /* รับผลการมองจาก battle() ซึ่งตรวจระยะและแนวสายตาแล้ว ไม่คำนวณซ้ำ */
 look(){
  const u=this.u,t=this.mind.t,L=u.seen;
  if(L.length){
   const list=L.length>4?L.slice().sort((a,b)=>dist(u,a)-dist(u,b)).slice(0,4):L;for(const f of list)this.memory.saw(f,t);
   if(t-this.sinceSeen>5)this.mind.emit('CONTACT',{unit:u,data:list,reach:'near'});
   this.sinceSeen=t;
  }
 }
 /* เหตุการณ์ที่มาถึงคนนี้ */
 hear(e){
  const u=this.u,t=this.mind.t,B=this.behavior,C=this.team.comm,src=e.unit;
  if(e.type==='CONTACT'){if(src!==u){for(const f of e.data)if(!f.dead)this.memory.heard(f,{x:f.x,y:f.y,t});if(!u.tgt)this.dirty=true;}else if(t>=this.reportAt){this.reportAt=t+12-6*this.role.comm;const m=B.express('CONTACT',false,{topic:'contact:'+e.data[0].uid});if(m)C.answer(m);}return;}
  this.memory.event(e.type,t,src?src.uid:null);this.dirty=true;
  if(e.type==='PLAYER_COMMAND_RECEIVED'){this.orderUntil=t+3;this.urgent=true;if(e.data.kind==='RELEASE_RESERVE'){if(u.zone===undefined&&this.lead(e))B.express('SUPPORT_HERE',true,{topic:e.data.id});}else if(this.lead(e))B.express('NEW_ORDER',false,{topic:'order',shared:true});}
  else if(e.type==='OBJECTIVE_CHANGED'){this.urgent=true;if(this.lead(e))B.express(e.data.good?'OBJECTIVE_TAKEN':'OBJECTIVE_LOST',true,{topic:'objective',shared:true});}
  else if(e.type==='TASK_INTERRUPTED'){this.reassessUntil=t+1;if(e.data.kind==='REVIVE'&&e.data.reason==='DANGER')B.express('CANT_REACH',true);else if(e.data.kind==='REVIVE'&&e.data.reason==='TOO_LATE')B.express('TOO_LATE',true);}
  else if(e.type==='ASSISTANCE_ACCEPTED'){const med=e.data;C.reply('AID_COMING',med,u,.4,{topic:`coming:${med.uid}:${u.uid}`},()=>med.pat===u&&!med.body);}
  else if(e.type==='RESOURCE_CHANGED'){if(!e.data.medics&&this.lead(e))B.express('NO_MEDIC',true,{topic:'nomedic'});}
  else if(e.type==='TASK_COMPLETED'&&e.data.kind!=='RETAKE'){this.memory.bond(e.data.target,.2);const rev=e.data.kind==='REVIVE',m=rev?B.express('MATE_BACK',true,{to:e.data.target}):null,o=this.mind.of(e.data.target);if(o){o.memory.bond(u,rev?.6:.3);o.memory.event('INTERACTION_COMPLETED',t,u.uid);const th=m?m.thread:'';C.reply('THANKS',o.u,u,rev?1.2:.2,{thread:th});if(this.persona.loyalty>.5)C.reply('WELCOME',u,o.u,rev?2.8:1.8,{thread:th},()=>!u.tgt&&!u.body&&C.topics.has('THANKS:'+o.u.uid)&&C.topics.get('THANKS:'+o.u.uid).msg.t>=t);}}
  else if(e.type==='TEAM_MEMBER_DOWN'&&src!==u){this.stress=unit01(this.stress+.12*(.4+this.persona.stress)*(.5+this.persona.loyalty*.5+(this.memory.bonds.get(src.uid)||0)));if(!u.tgt&&this.role.team>=.5&&dist(u,src)<15)B.express('MATE_DOWN',false,{topic:'down:'+src.uid});}
 }
 /* เหตุการณ์ระดับทีม ให้คนเดียวต่อกลุ่มโซนเป็นคนตอบ ไม่ใช่ทุกคนพร้อมกัน */
 lead(e){return!this.u.tgt&&!this.team.units.some(m=>m!==this.u&&!m.dead&&m.zone===this.u.zone&&m.uid<this.u.uid);}
 think(){
  const M=this.mind,t=M.t,p=this.persona,first=!this.out;
  if(!first)this.go('REASSESS');this.go('OBSERVE');
  const o=this.obs=SoldierPerception.observe(this);this.go('UNDERSTAND');this.go('REMEMBER');this.go('EVALUATE');
  const mode=DynamicAutonomyManager.mode(this),c=SoldierDecisionEngine.choose(o,this.role,p,mode,this.now,t),r=c.rule;this.go('DECIDE');
  const changed=!this.now||this.now.rule!==r;if(changed)this.now={rule:r,t};
  this.go(r.ask?'REQUEST_CLARIFICATION':r.wait?'WAIT':'ACT');
  if(r.intent==='REQUEST_AID'&&!o.team.helped&&this.team.request(this.u))this.behavior.express('ASK_AID',true,{topic:'aid:'+this.u.uid});
  if(r.intent==='REQUEST_SUPPORT'&&this.team.needReserve&&!this.team.comm.holding('support'))this.behavior.express('ASK_SUPPORT',false,{topic:'support'});
  const task=[...this.team.tasks.values()].find(k=>k.owner===this.u||k.helpers.includes(this.u)),
   outcome=r.ask?'REQUEST_PLAYER_INPUT':r.intent==='REQUEST_AID'?'REQUEST_ASSISTANCE':o.team.aid==='BLOCKED'?'MARK_BLOCKED':task&&task.tries>1&&r.behavior==='REVIVE'?'RETRY':mode==='EVENT_DRIVEN'?'REASSESS':r.wait?'WAIT':null;
  const prev=this.out;
  if(!prev||changed||prev.reason!==c.reason)this.n++;
  /** @type {Decision} */
  this.out={characterId:this.id,decisionId:`${this.id}_d${this.n}`,intent:r.intent,behavior:r.behavior,reason:c.reason,priority:PRIORITY[r.tier],confidence:SoldierDecisionEngine.confidence(o,r),autonomyMode:mode,
   cognitiveState:this.state,expectedAnimation:o.self.dead?'FALL':o.self.moving?'MOVE':r.anim,mood:this.mood,outcome,requiresPlayerAttention:!!r.ask,task:task?task.key:null,objective:o.objective.name,t};
  if(!prev||prev.decisionId!==this.out.decisionId)keep(this.memory.decisions,{t,intent:r.intent,reason:c.reason,mode},8);
  this.behavior.apply(o);this.dirty=this.urgent=false;this.thoughts++;
  this.due=t+1+.8*p.patience;this.next=t+.25;
 }
}

/* ---------- BattleMind: คิวเหตุการณ์และการแบ่งเวลาคิดของทั้งสนาม ---------- */
const THINK_MAX=10;
class BattleMind{
 constructor(G){
  this.G=G;this.t=0;this.queue=[];this.soldiers=[];this.map=new Map();this.turn=0;this.idx=0;this.done=false;this.released={};
  this.teams={att:new TeamCoordinator(this,'att'),def:new TeamCoordinator(this,'def')};
  this.enlist();
  this.teams.att.commands.receive('ATTACK_OBJECTIVE','commander',0);this.teams.def.commands.receive('DEFEND_OBJECTIVE','commander',0);
 }
 of(u){return this.map.get(u);}
 enlist(){
  const G=this.G;for(let i=this.soldiers.length;i<G.units.length;i++){const u=G.units[i];u.uid=i+1;const s=new SoldierCognition(this,u);u.mind=s;this.soldiers.push(s);this.map.set(u,s);}
  for(const k in this.teams)this.teams[k].units=G.units.filter(u=>u.side===k);
 }
 emit(type,e){this.queue.push({type,...e});}
 reinforce(side){this.enlist();const T=this.teams[side],c=T.commands.receive('RELEASE_RESERVE','commander',null,this.t);T.needReserve=false;T.commands.set(c,'COMPLETED','DEPLOYED',this.t);}
 /* ส่งเหตุการณ์เฉพาะคนที่เกี่ยวข้อง */
 dispatch(){
  for(let i=0;i<this.queue.length&&i<500;i++){const e=this.queue[i];
   if(e.reach==='self'){const s=this.of(e.unit);if(s)s.hear(e);continue;}
   const side=e.side||e.unit.side,far=e.type==='CONTACT'?RADIO:30;for(const u of this.teams[side].units)if(!u.dead&&(e.reach==='team'||dist(u,e.unit)<=far))this.of(u).hear(e);
  }
  this.queue.length=0;
 }
 objective(){
  const G=this.G;if(G.idx===this.idx)return;const up=G.idx>this.idx,old=this.idx,t=this.t;this.idx=G.idx;
  for(const side of['att','def']){
   const C=this.teams[side].commands,c=C.current(),kind=side==='att'?'ATTACK_OBJECTIVE':'DEFEND_OBJECTIVE',good=up===(side==='att');
   if(c){if(side==='att'&&up)C.set(c,'COMPLETED','OBJECTIVE_TAKEN',t);else C.set(c,'PAUSED',up?'OBJECTIVE_LOST':'POINT_A_LOST',t);}
   if(G.idx<2){const p=C.paused(G.idx);if(p){C.set(p,'ACTIVE','RESUMED',t);}else C.receive(kind,'commander',G.idx,t);}
   this.emit('OBJECTIVE_CHANGED',{side,data:{from:old,to:G.idx,good},reach:'team'});
  }
 }
 step(dt){
  if(this.done)return;const G=this.G;this.t+=dt;
  for(const s of this.soldiers){const u=s.u,was=s.wasDead;s.wasDead=!!u.dead;s.sense(dt);
   if(!was&&u.dead){this.emit('TEAM_MEMBER_DOWN',{unit:u,reach:'near'});for(const o of this.soldiers)if(o.u.side!==u.side&&(o.u.seen.includes(u)||o.u.tgt===u))o.memory.forget(u);}
   else if(was&&!u.dead)this.emit('TEAM_MEMBER_STATUS_CHANGED',{unit:u,data:{revived:true},reach:'near'});}
  this.objective();
  for(const k in this.teams)this.teams[k].step(dt,this.teams[k].units);
  if(G.over){this.done=true;for(const side of['att','def']){const C=this.teams[side].commands,c=C.current();if(c)C.set(c,G.winner===side?'COMPLETED':'CANCELLED','BATTLE_OVER',this.t);}}
  this.dispatch();
  /* เรื่องด่วนคิดทันที ที่เหลือเฉลี่ยกันคิดไม่เกินจำนวนต่อก้าว */
  let left=THINK_MAX;const L=this.soldiers,n=L.length;for(const s of L)if(s.urgent)s.think();
  for(let i=0;i<n&&left>0;i++){const s=L[(this.turn+i)%n];if((s.dirty&&this.t>=(s.next||0))||(!s.u.dead&&this.t>=s.due)){s.think();left--;if(!left)this.turn=(this.turn+i+1)%n;}}
  for(const k in this.teams)this.teams[k].comm.step();
 }
}
const mindOf=G=>G.mind||(G.mind=new BattleMind(G));
function tick(G,dt){if(G.over)return;const M=mindOf(G);battle(G,dt);M.step(dt);}

/* team = เผ่าที่บอตเล่น (null = ผสม) ไม่ระบุจะสุ่ม */
function botArmy(rand=Math.random,team){
 const field=[],reserve=[],cards=[];let money=BUDGET,res=0;
 const any=a=>a[rand()*a.length|0];
 if(team===undefined)team=rand()<.5?any(Object.keys(ROSTER)):null;
 if(rand()<.6){const k=any(Object.keys(SUPPORT));cards.push(k);money-=SUPPORT[k].cost;}
 /* สุ่มประเภทก่อนแล้วค่อยสุ่มคน สัดส่วนประเภทจึงไม่ขึ้นกับจำนวนรายชื่อ */
 const has=k=>ofKind(k,team).length>0,pick=max=>{const c=Object.keys(CLASSES).filter(k=>CLASSES[k][2]<=max&&has(k));return c.length?any(ofKind(any(c),team)):null;};
 while(res<400){const u=pick(Math.min(250,RES_MAX-res,money));if(!u)break;reserve.push(u.id);res+=u.cost;money-=u.cost;}
 for(let k=0;;k++){const u=rand()<.5?any(ofKind(any(['Rifleman','Rifleman','Marksman','Gunner','Aidman']),team)):pick(money);
  if(!u||u.cost>money){if(money<100)break;continue;}
  field.push(u.id);money-=u.cost;}
 return {field,reserve,cards,team};
}
/* คู่ซ้อมของรอบฝึกเล่น: T1 ล้วน ไม่มีสำรองหรือการ์ด ทัพสมดุลเต็มงบชนะได้ แต่ไม่จบเร็วกว่าบทสอน */
function drillArmy(){
 const n={},field=['Rifleman','Rifleman','Rifleman','Gunner','Rifleman','Aidman','Rifleman','Marksman','Rifleman','Gunner','Rifleman','Rifleman','Aidman','Rifleman'].map(k=>{const L=ofKind(k);n[k]=(n[k]??-1)+1;return L[n[k]%L.length].id;});
 return{field,reserve:[],cards:[],team:null};
}
/* ================= เล่นกับคน =================
   เซิร์ฟเวอร์ (worker/room.js) จำลองการรบอยู่ที่เดียวด้วย Duel แล้วส่งให้แต่ละฝ่ายเฉพาะสิ่งที่ฝ่ายนั้นมีสิทธิ์เห็น
   เครื่องผู้เล่น (js/online.js) เล่นภาพตามที่ได้รับด้วย open/play ไม่รู้ seed ทัพ สำรอง การ์ด หรือแผนของอีกฝ่าย
   rules: แก้ผลรบหรือรูปแบบข้อความ ต้องเพิ่มเลขนี้ เครื่องที่ใช้เกมคนละรุ่นจะเข้าห้องไม่ได้ */
const VERSUS={rules:2,step:.05,turn:4,prep:60};
const Versus=(()=>{
 const list=a=>Array.isArray(a)&&a.length<=200,sum=a=>a.reduce((s,i)=>s+UNITS[i].cost,0),has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 /* กองทัพจากเครื่องผู้เล่น: คืนสำเนาที่ถูกกติกา หรือ null */
 function army(a){
  if(!a||!list(a.field)||!list(a.reserve)||!list(a.cards)||!a.field.length)return null;const{field,reserve,cards}=a;
  if([...field,...reserve].some(i=>!Number.isInteger(i)||!UNITS[i])||cards.some(k=>!has(SUPPORT,k))||new Set(cards).size<cards.length)return null;
  if(sum(reserve)>RES_MAX||sum(field)+sum(reserve)+cards.reduce((s,k)=>s+SUPPORT[k].cost,0)>BUDGET)return null;
  return{field:field.slice(),reserve:reserve.slice(),cards:cards.slice()};
 }
 /* คำสั่ง: ['plan',แผน] ['squad',หมู่,x,y] ['squad',หมู่] = คืนให้ AI  ['card',การ์ด,x,y] ['reserve']  คืนสำเนาที่ถูกรูปแบบ หรือ null */
 function order(c){
  if(!Array.isArray(c))return null;const[t,k,x,y]=c,at=Number.isFinite(x)&&Number.isFinite(y);
  if(t==='plan')return has(ORDER.need,k)?[t,k]:null;if(t==='reserve')return[t];
  if(t==='squad')return!has(SQUADS,k)?null:at?[t,k,x,y]:x==null?[t,k]:null;
  if(t==='card')return!has(SUPPORT,k)?null:at?[t,k,x,y]:SUPPORT[k].aim?null:[t,k];
  return null;
 }
 function apply(G,side,[t,k,x,y]){return t==='plan'?G.plan[side].order(k):t==='reserve'?release(G,side):t==='card'?callSupport(G,side,k,x,y):orderSquad(G,side,k,x===undefined?null:{x,y});}
 function start({map,type,seed,att,def,wager}){setMap(map,type);const G=newBattle(type,att,def,wager,seed);G.n=0;G.at=0;return G;}
 /* เดินหนึ่งก้าว log = [[ก้าว, ฝ่าย, คำสั่ง], ...] เรียงตามก้าว */
 function step(G,log){while(G.at<log.length&&log[G.at][0]<=G.n){const[,side,c]=log[G.at++];apply(G,side,c);}tick(G,VERSUS.step);G.n++;}
 /* ลายเซ็นของสถานะ ใช้ตรวจว่าสองเครื่องยังเห็นการรบเดียวกัน */
 function hash(G){const v=[G.n,G.t,G.idx,G.prog,G.obj.hp,G.car.s];for(const u of G.units)v.push(u.x,u.y,u.hp,u.ammo);let h=2166136261;for(const w of new Uint32Array(new Float64Array(v).buffer))h=Math.imul(h^w,16777619);return h>>>0;}
 const result=G=>({n:G.n,winner:G.winner,why:G.why,late:!!G.wentOT||G.why==='หมดเวลา',hash:hash(G)});
 /* จำลองทั้งรอบรวดเดียว ห้ามมี await คั่น เพราะค่าของแผนที่เป็นตัวแปรร่วม */
 function replay(setup,log,until){const G=start(setup);while(!G.over&&G.n<until)step(G,log);return G.over?result(G):null;}
 return{army,order,apply,start,step,hash,result,replay};
})();

/* ---------- ฝั่งเซิร์ฟเวอร์ ----------
   ค่าของแผนที่เป็นตัวแปรร่วมของไฟล์ แต่หลายห้องอาจอยู่ใน isolate เดียวกัน จึงสลับค่าทั้งชุดก่อนเดินห้องอื่น */
let OWNER=null;
const LISTS=[SIDES,HIGHS,WALLS,COVER,WATER,BLOCK,PIECES,ROAD,SIGHT];
function occupy(d){
 if(OWNER===d)return;
 if(OWNER)OWNER.land={v:[MAP,FIELD,GW,GH,solid,STAGE,fields,opens],lists:LISTS.map(a=>a.slice()),spawn:{...SPAWN},points:POINTS.map(p=>({...p})),axis:{...AXIS},hold:{...HOLD}};
 const L=d.land;OWNER=d;d.land=null;if(!L)return;
 [MAP,FIELD,GW,GH,solid,STAGE,fields,opens]=L.v;LISTS.forEach((a,i)=>{a.length=0;for(const v of L.lists[i])a.push(v);});
 Object.assign(SPAWN,L.spawn);POINTS.forEach((p,i)=>Object.assign(p,L.points[i]));Object.assign(AXIS,L.axis);Object.assign(HOLD,L.hold);
}
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100;
/* สถานะย่อยที่ส่งเป็นบิต ลำดับต้องตรงกับ play() */
const bitsOf=u=>(u.pin?1:0)|(u.flee>0?2:0)|(u.ready>0?4:0)|(u.hiding?8:0)|(u.revived?16:0)|(u.retake?32:0)|(u.shot>0?64:0)|(u.work>0?128:0);
/* สิ่งที่ผู้เล่นคนหนึ่งเห็น จำค่าที่ส่งไปแล้วและส่งเฉพาะที่เปลี่ยน ตัวใหม่จึงได้ภาพเต็มเสมอ
   ทหารอ้างด้วยเลขในฝ่ายตัวเอง บวก = พวกเรา ลบ = ศัตรู ก่อนปะทะไม่มีข้อมูลศัตรูหลุดไปแม้แต่จำนวนคน */
class Sight{
 constructor(G,side){this.G=G;this.side=side;this.last=new Map();this.g={};this.at=G.n;this.n={evo:0,world:0,called:0,booms:0};}
 sees(u){return u.side===this.side||this.G.contact;}
 ref(u){return!u||!this.sees(u)?0:u.side===this.side?u.no:-u.no;}
 unit(u){
  const v={x:r2(u.x),y:r2(u.y),d:r1(u.dir),h:r1(u.hp),D:u.dead?1:0,g:this.ref(u.tgt),b:this.ref(u.body),c:this.ref(u.pat),C:this.ref(u.claim),m:u.ammo,R:u.reloading>0?1:0,f:bitsOf(u)},o=this.last.get(u)||{},e={};let any=false;
  for(const k in v)if(v[k]!==o[k]){e[k]=k==='D'&&u.dead?Math.max(.01,r2(u.dead)):k==='R'&&v.R?Math.max(.01,r2(u.reloading)):v[k];any=true;}
  this.last.set(u,v);return any?e:null;
 }
 /* ticks = เหตุการณ์ของแต่ละก้าวตั้งแต่ส่งครั้งก่อน [ทหาร, เป้าที่ยิง, HP ที่ลด] */
 frame(ticks=[]){
  const G=this.G,T_=G.n>this.at?ticks.slice(this.at-G.n):[],me=this.side,C=G.plan[me],a=[],s=[],w=this.n,o={n:G.n};
  this.at=G.n;o.e=T_.map(T=>T.filter(([u])=>this.sees(u)).map(([u,t,hp])=>{if(hp!==null&&this.last.has(u))this.last.get(u).h=hp;return[this.ref(u),t===null?0:t.t?this.ref(t):'P',hp];}));
  for(const u of G.units){
   if(!this.sees(u))continue;
   if(!this.last.has(u))a.push([this.ref(u),u.t.id,{rng:r2(u.rng),spd:r2(u.spd),dps:r2(u.dps),def:r2(u.def),max:r2(u.max)},u.zone===undefined?0:1,this.unit(u)]);
   else{const e=this.unit(u);if(e)s.push([this.ref(u),e]);}
  }
  if(a.length)o.a=a;if(s.length)o.u=s;
  const g={t:r2(G.t),idx:G.idx,prog:r2(G.prog),back:r2(G.back),obj:r1(G.obj.hp),car:r2(G.car.s),ot:G.overtime?1:0,con:G.contact?1:0,lost:G.contact?[G.lost.att,G.lost.def]:[0,0],
   plan:[C.name,r2(C.ready),r2(C.until),C.queued?1:0],post:G.post[me],wait:G.postReady[me],cards:Object.keys(G.cards[me]),rel:G.released[me]?1:0,strikes:G.strikes.map(q=>[r1(q.x),r1(q.y),q.r])},d={};let any=false;
  for(const k in g){const j=JSON.stringify(g[k]);if(j!==this.g[k]){this.g[k]=j;d[k]=g[k];any=true;}}if(any)o.g=d;
  const E=G.evo,W=G.world.log,K=G.strikes.called||[];
  if(E.log.length>w.evo)o.evo=[w.evo,E.log.slice(w.evo),E.hit&&{x:E.hit.x,y:E.hit.y,t:r2(E.hit.t)},E.smoke];
  if(W.length>w.world)o.world=W.slice(w.world).map(l=>[l.i,DAMAGE.indexOf(l.to)]);
  if(K.length>w.called)o.called=[w.called,K.slice(w.called)];
  if(G.booms.length>w.booms)o.booms=[w.booms,G.booms.slice(w.booms)];
  this.n={evo:E.log.length,world:W.length,called:K.length,booms:G.booms.length};return o;
 }
}
/* การรบหนึ่งรอบบนเซิร์ฟเวอร์ ห้องที่ถูกปลุกใหม่สร้างซ้ำจาก setup กับ log แล้วเดินให้ทันเวลาได้ผลเดิม */
class Duel{
 constructor(setup,log){this.log=log;this.eyes={};this.ticks=[];this.known=0;this.count={att:0,def:0};occupy(this);this.G=Versus.start(setup);this.enlist();}
 enlist(){const U=this.G.units;for(;this.known<U.length;this.known++){const u=U[this.known];u.no=++this.count[u.side];u.was=r1(u.hp);}}
 /* เดินถึงก้าวที่ n ห้ามมี await คั่น */
 run(n){
  const G=this.G;occupy(this);
  while(!G.over&&G.n<n){
   Versus.step(G,this.log);this.enlist();const T=[];
   for(const u of G.units){const hp=r1(u.hp),hurt=hp<u.was;u.was=hp;if(u.flash||hurt)T.push([u,u.flash||null,hurt?hp:null]);u.flash=null;}
   if(this.eyes.att||this.eyes.def)this.ticks.push(T);
  }
  return G.over?Versus.result(G):null;
 }
 /* ภาพเต็มสำหรับคนที่เพิ่งเข้าหรือกลับเข้ามา */
 look(side){return(this.eyes[side]=new Sight(this.G,side)).frame();}
 /* ส่วนที่เปลี่ยนตั้งแต่ครั้งก่อน ของทุกฝ่ายที่ดูอยู่ */
 share(){const T=this.ticks,o={};this.ticks=[];for(const k in this.eyes)if(this.eyes[k].at<this.G.n)o[k]=this.eyes[k].frame(T);return o;}
}

/* ---------- ฝั่งผู้เล่น: ภาพของการรบที่เซิร์ฟเวอร์ส่งมา ----------
   ได้ตัวแปร G หน้าตาเดียวกับการรบกับบอต แต่ไม่ได้คำนวณผลเอง ความคิดและคำพูดของทหารคิดจากภาพที่เห็น */
const Replica=(()=>{
 const unit=(G,k)=>k?G.refs.get(k)||null:null;
 function add(G,[k,id,stat,zone,s]){
  let u=G.refs.get(k);const side=k>0?G.me:G.me==='att'?'def':'att';
  if(!u){u=makeUnit([Math.max(0,id)],id,side,s.x,s.y);u.persona=SoldierPersonality.make(side,id,zone?0:3,k);if(zone)u.zone=0;u.ready=u.flee=u.reloading=u.work=0;u.look=0;G.refs.set(k,u);G.units.push(u);}
  Object.assign(u,stat);return u;
 }
 function put(G,u,s){
  if('x'in s)u.x=s.x;if('y'in s)u.y=s.y;if('d'in s)u.dir=s.d;if('h'in s)u.hp=s.h;if('D'in s)u.dead=s.D;if('m'in s)u.ammo=s.m;if('R'in s)u.reloading=s.R;
  if('g'in s)u.tgt=unit(G,s.g);if('b'in s)u.body=unit(G,s.b);if('c'in s)u.pat=unit(G,s.c);if('C'in s)u.claim=unit(G,s.C);
  if('f'in s){const f=s.f;u.pin=!!(f&1);u.flee=f&2?1:0;u.ready=f&4?1:0;u.hiding=!!(f&8);u.revived=!!(f&16);u.retake=!!(f&32);u.shot=f&64?1:0;u.work=f&128?1:0;}
 }
 /* ส่วนที่ไม่ใช่ทหาร */
 function field(G,o){
  const g=o.g||{},me=G.me,C=G.plan[me];
  if('t'in g)G.t=g.t;if('idx'in g)G.idx=g.idx;if('prog'in g)G.prog=g.prog;if('back'in g)G.back=g.back;if('obj'in g)G.obj.hp=g.obj;if('car'in g)Object.assign(G.car,carAt(g.car));if('ot'in g)G.overtime=!!g.ot;if('con'in g)G.contact=!!g.con;
  if(g.lost)[G.lost.att,G.lost.def]=g.lost;if(g.plan)[C.name,C.ready,C.until,C.queued]=g.plan;if(g.post)G.post[me]=g.post;if(g.wait)G.postReady[me]=g.wait;if(g.cards)G.cards[me]=Object.fromEntries(g.cards.map(k=>[k,true]));
  if(g.strikes){const c=G.strikes.called;G.strikes=g.strikes.map(([x,y,r])=>({x,y,r}));G.strikes.called=c;}
  if(g.rel&&!G.released[me]){G.released[me]=true;G.reserve[me]=[];if(G.mind)G.mind.reinforce(me);}
  if(o.evo){const[at,L,hit,smoke]=o.evo,e=G.evo;
   for(const l of L.slice(Math.max(0,e.log.length-at))){e.log.push(l);if(l.k===1)e.cond=l.state==='on'?MAP.evo.one:null;else if(l.k===2&&l.state==='on'){e.stage=1;setStage(1);G.world.evolve(l.t);}}
   e.hit=hit;e.smoke=smoke;}
  for(const[i,to]of o.world||[])G.world.set(i,to,G.clock);
  if(o.called)G.strikes.called=(G.strikes.called||[]).slice(0,o.called[0]).concat(o.called[1]);if(o.booms)G.booms.splice(o.booms[0],1e9,...o.booms[1]);
 }
 /* ภาพเต็ม: เริ่มรอบ หรือทับของเดิมเมื่อกลับเข้ามา ทหารตัวเดิมยังเป็นวัตถุเดิม */
 function sync(G,o){
  G.queue.length=0;G.n=o.n;G.clock=o.n*VERSUS.step;for(const a of o.a||[])add(G,a);for(const a of o.a||[])put(G,unit(G,a[0]),a[4]);field(G,o);
  if(G.mind)G.mind.enlist();
 }
 /* m = {map, type, side, army, wager, s: ภาพเต็ม} */
 function open({map,type,side,army,wager,s}){
  setMap(map,type);const none={field:[],reserve:[],cards:[]},mine={...none,reserve:army.reserve},G=newBattle(type,side==='att'?mine:none,side==='def'?mine:none,!!wager,0);
  G.army[side]=army.field.concat(army.reserve);Object.assign(G,{me:side,refs:new Map(),queue:[],n:0,clock:0});sync(G,s);mindOf(G);return G;
 }
 /* เล่นหนึ่งก้าวจากคิว คืน false เมื่อยังไม่มีภาพถัดไป ตำแหน่งส่งมาเป็นช่วง จึงเลื่อนทีละก้าวให้ถึงพอดีตอนจบช่วง */
 function play(G){
  let b=G.queue[0];while(b&&b.n<=G.n){G.queue.shift();b=G.queue[0];}if(!b)return false;const dt=VERSUS.step;
  if(!b.go){b.go=b.n-G.n;b.k=0;for(const a of b.a||[])add(G,a);for(const a of b.a||[])put(G,unit(G,a[0]),a[4]);if(b.a&&G.mind)G.mind.enlist();
   for(const u of G.units)u.moving=false;b.move=[];for(const[k,s]of b.u||[]){const u=unit(G,k);if(u&&('x'in s||'y'in s)){u.moving=!u.dead;b.move.push([u,((s.x??u.x)-u.x)/b.go,((s.y??u.y)-u.y)/b.go]);}}}
  G.n++;G.clock+=dt;G.t=Math.max(0,G.t-dt);
  for(const u of G.units){if(u.dead)u.dead+=dt;if(u.reloading>0)u.reloading=Math.max(1e-3,u.reloading-dt);}
  for(const[u,x,y]of b.move){u.x+=x;u.y+=y;}
  for(const[k,t,hp]of b.e[b.k]||[]){const u=unit(G,k);if(!u)continue;if(hp!==null){u.hp=hp;if(hp<=0&&!u.dead)u.dead=.001;}if(t)u.flash=t==='P'?POINTS[Math.min(G.idx,1)]:unit(G,t);}
  if(++b.k>=b.go){for(const[k,s]of b.u||[]){const u=unit(G,k);if(u)put(G,u,s);}field(G,b);G.queue.shift();}
  if(G.evo.smoke&&G.clock>=G.evo.smoke.until)G.evo.smoke=null;
  const M=mindOf(G);
  for(const u of G.units){
   if(u.tgt&&!u.dead){if((u.look-=dt)<=0){u.look=.35;u.seen=[u.tgt];u.scan++;}}else if(u.seen.length)u.seen=[];
   if(u.pat&&!u.dead)M.teams[u.side].claim('HEAL',u.pat,u,'HIGH');
  }
  {const c=G.car,w=Math.abs(sin(c.dir))>.7;CAR=G.type==='escort'?[c.x-(w?3.5:2),c.x+(w?3.5:2),c.y-(w?2:3.5),c.y+(w?2:3.5)]:null;}
  M.step(dt);return true;
 }
 return{open,sync,play,end};
})();
setMap('desert','cap');
/* gacha-core.js บนเซิร์ฟเวอร์อ่านรายชื่อทหารจากที่นี่ */
globalThis.UNITS=UNITS;
/* worker/room.js ใช้กติกาเล่นกับคนชุดเดียวกัน */
Object.assign(globalThis,{VERSUS,Versus,Duel,MAPS,TYPES});
