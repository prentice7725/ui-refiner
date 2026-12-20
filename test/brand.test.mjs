import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {PNG} from 'pngjs';
import {compareBrand} from '../src/brand.mjs';
import {compareKeep,recordKeep,checkKeep} from '../src/keep.mjs';

const logo={kind:'img',file:'logo.png',name:'하늘치과',width:200,height:50,ratio:4,natural:4,fit:'fill'};
const view=(over={})=>({logo,actions:{call:['02-1234-5678'],book:['진료 예약']},...over});
const full=(over={})=>({...view(),colours:[{colour:'#0b5cab',share:.6},{colour:'#e8f0fa',share:.1}],faces:['Pretendard'],
 headings:[{level:2,text:'임플란트'},{level:2,text:'교정'},{level:2,text:'오시는 길'}],photos:[{file:'room.jpg',ratio:1.5,natural:1.5},{file:'chair.jpg',ratio:1.33,natural:1.33}],
 text:'임플란트교정오시는길',...over});
const brand=(d={},m={})=>({desktop:full(d),mobile:view(m)});

test('brand: the same look passes with nothing to review', () => {
 assert.deepEqual(compareBrand(brand(),brand()),{fail:[],review:[]});
});

test('brand: a logo gone, set as text or stretched fails; another shape or file is for review', () => {
 const gone=compareBrand(brand(),brand({logo:null},{logo:null}));
 assert.equal(gone.fail.length,2);assert.match(gone.fail[0],/^logo: no logo on the desktop page any more \(was logo\.png \(하늘치과\)\)/);
 const text=compareBrand(brand(),brand({logo:{kind:'text',name:'하늘치과'}}));
 assert.match(text.fail[0],/desktop page sets the name as text, “하늘치과”, in place of the client's logo logo\.png/);
 const stretched=compareBrand(brand(),brand({logo:{...logo,width:240,ratio:4.8}}));
 assert.match(stretched.fail[0],/stretched on the desktop page, drawn at 4\.8:1 while the file is 4:1/);
 assert.deepEqual(compareBrand(brand(),brand({logo:{...logo,width:240,ratio:4.8,fit:'contain'}})).fail,[],'object-fit: contain keeps the proportions');
 assert.match(compareBrand(brand(),brand({logo:{...logo,file:'mark.svg',kind:'svg',natural:null,width:50,ratio:1}})).review[0],/another shape on the desktop page \(4:1 → 1:1/);
 assert.match(compareBrand(brand(),brand({logo:{...logo,file:'logo-new.svg',name:'Haneul'}})).review[0],/another file/);
 assert.match(compareBrand(brand(),brand({logo:{...logo,height:20,width:80}})).review[0],/much smaller on the desktop page \(50px → 20px/);
 // The original forced the file into another shape; the redesign draws it as it is.
 assert.deepEqual(compareBrand(brand({logo:{...logo,ratio:3.2,natural:null}}),brand()),{fail:[],review:[]});
});

test('brand: an action gone from the first screen fails per width; long file names are cut', () => {
 const r=compareBrand(brand(),brand({},{actions:{book:['예약']}}));
 assert.deepEqual(r.fail,['first screen: no call action on the mobile first screen any more (was “02-1234-5678”)']);
 const long='MU26aFutKayotcD3Sl0QHKJ8Kp1AclMXeqafQOLZAw8bo1IlIGAHk';
 assert.ok(compareBrand(brand({logo:{...logo,file:long}}),brand({logo:null})).fail[0].includes(`was ${long.slice(0,37)}… (하늘치과)`));
});

test('brand: a pop-up notice off the first screen fails, a notice line is for review, a restyled one is kept', () => {
 const notices=[{kind:'pop-up',images:['2026-12.jpg'],text:''},{kind:'line',images:[],text:'12월 25일 휴진 안내'}];
 const before={desktop:full({notices,screen:{images:['logo.png','2026-12.jpg'],text:'12월25일휴진안내'},images:['logo.png','2026-12.jpg']}),mobile:view()};
 const kept=compareBrand(before,{desktop:full({screen:{images:['2026-12.jpg'],text:'12월25일휴진안내입니다'},images:['2026-12.jpg']}),mobile:view()});
 assert.deepEqual(kept,{fail:[],review:[]},'the same image and words on the first screen, in another wrapper, count as kept');
 const moved=compareBrand(before,{desktop:full({screen:{images:[],text:'아프지않게'},images:['2026-12.jpg'],text:'아프지않게12월25일휴진안내'}),mobile:view()});
 assert.deepEqual(moved.fail,['first screen: the pop-up 2026-12.jpg is no longer on the desktop first screen (it is further down the page); keep a notice the owner put on the first screen there']);
 assert.deepEqual(moved.review.filter(x=>x.startsWith('first screen')),['first screen: the notice “12월 25일 휴진 안내” is no longer on the desktop first screen (it is further down the page); keep a notice the owner put on the first screen there']);
 const gone=compareBrand(before,{desktop:full({screen:{images:[],text:''},images:[],text:''}),mobile:view()});
 assert.ok(gone.fail[0].includes('no longer on the desktop first screen; keep'),gone.fail[0]);
 assert.deepEqual(compareBrand(before,brand()).fail,[],'an inventory recorded before the notice check is compared without it');
});

test('brand: colours, typefaces, headings, order and photographs are listed for review', () => {
 const after=full({colours:[{colour:'#0e5aa8',share:.7}],faces:['Noto Sans KR'],headings:[{level:2,text:'오시는 길'},{level:2,text:'임플란트'}],text:'오시는길임플란트',
  photos:[{file:'room.jpg',ratio:2.4,natural:1.5}]});
 const r=compareBrand(brand(),{desktop:after,mobile:view()});
 assert.deepEqual(r.fail,[]);
 assert.ok(!r.review.some(x=>x.startsWith('colour')),'a near shade of the brand colour counts as kept');
 assert.ok(r.review.includes('typeface: Pretendard is no longer loaded (now Noto Sans KR); keep it if it is the client\'s own'));
 assert.ok(r.review.includes('copy: 1 heading of the original no longer appear anywhere on the page: “교정”'));
 assert.ok(r.review.includes('order: “오시는 길” now comes before “임플란트”'));
 assert.ok(r.review.includes('photographs: cropped to another shape: room.jpg 1.5:1 → 2.4:1'));
 assert.ok(r.review.includes('photographs: 1 of the original\'s large photographs not used: chair.jpg'));
 const red=compareBrand(brand(),{desktop:{...after,colours:[{colour:'#c8102e',share:.9}]},mobile:view()});
 assert.ok(red.review.includes('colour: the brand colour #0b5cab (60% of the coloured area) is no longer on the page; main colours now #c8102e'));
 const none=compareBrand(brand(),{desktop:{...full(),photos:[]},mobile:view()});
 assert.ok(none.review.includes('photographs: none of the original\'s 2 large photographs is used (room.jpg, chair.jpg); use the client\'s own where they exist'));
});

test('keep: the brand result decides ok only when both inventories carry it', () => {
 const base={links:[],anchors:[],forms:[],fields:[],facts:[]};
 const old=compareKeep(base,{...base,brand:brand({logo:null})});
 assert.equal(old.brand,null);assert.equal(old.ok,true,'an inventory recorded before the brand check is compared without it');
 const lost=compareKeep({...base,brand:brand()},{...base,brand:brand({logo:null})});
 assert.equal(lost.ok,false);assert.equal(lost.brand.fail.length,1);
 const review=compareKeep({...base,brand:brand()},{...base,brand:brand({faces:[]})});
 assert.equal(review.ok,true);assert.equal(review.brand.review.length,1);
});

test('keep: a stretched logo and a call button pushed off the phone\'s first screen fail (real browser)', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-brand-'));
 const cwd=process.cwd();
 try{
  const png=new PNG({width:200,height:50});png.data.fill(0);for(let i=0;i<png.data.length;i+=4){png.data[i]=11;png.data[i+1]=92;png.data[i+2]=171;png.data[i+3]=255;}
  await fs.writeFile(path.join(tmp,'logo.png'),PNG.sync.write(png));
  const page=({logoSize,callTop,accent,order})=>`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>body{margin:0;font:16px sans-serif}header{display:flex;gap:24px;align-items:center;padding:12px 24px}
.btn{background:${accent};color:#fff;padding:12px 20px;display:inline-block}.call{display:inline-block;margin-top:${callTop}px}section{height:500px}</style></head>
<body><header><a href="./" class="logo"><img src="logo.png" alt="하늘치과" ${logoSize}></a><a class="btn" href="/book">진료 예약</a></header>
<main><h1>아프지 않게, 오래 쓰게</h1><a class="call" href="tel:0212345678">전화 02-1234-5678</a>${order.map(t=>`<section><h2>${t}</h2><p>${t} 안내</p></section>`).join('')}</main></body></html>`;
  await fs.writeFile(path.join(tmp,'index.html'),page({logoSize:'width="160" height="40"',callTop:20,accent:'#0b5cab',order:['임플란트','교정']}));
  process.chdir(tmp);
  await recordKeep('index.html',{out:'ui-refiner-keep.json'});
  await fs.writeFile(path.join(tmp,'index.html'),page({logoSize:'width="200" height="30"',callTop:1200,accent:'#c8102e',order:['교정','임플란트']}));
  const r=await checkKeep('index.html',{from:'ui-refiner-keep.json'});
  assert.equal(r.ok,false);
  assert.ok(r.brand.fail.some(f=>/logo: stretched on the desktop page, drawn at 6\.67:1 while the file is 4:1/.test(f)),r.brand.fail.join('\n'));
  assert.ok(r.brand.fail.includes('first screen: no call action on the mobile first screen any more (was “전화 02-1234-5678”)'),r.brand.fail.join('\n'));
  assert.ok(!r.brand.fail.some(f=>/book action/.test(f)),'the booking button stayed in the header');
  assert.ok(r.brand.review.some(x=>/^colour: the brand colour #08/.test(x)),r.brand.review.join('\n'));
  assert.ok(r.brand.review.includes('order: “교정” now comes before “임플란트”'),r.brand.review.join('\n'));
  const saved=JSON.parse(await fs.readFile(path.join(tmp,'ui-refiner-keep-check.json'),'utf8'));
  assert.deepEqual(saved.brand,r.brand);
 }finally{process.chdir(cwd);await fs.rm(tmp,{recursive:true,force:true});}
});

test('keep: a hero photo inside the link home is not taken for the logo (real browser)', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-brand-'));
 const cwd=process.cwd();
 try{
  // An inline picture whose data happens to contain the word "logo", as long base64 strings do.
  const hero='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="500"><!-- logo --><rect width="700" height="500" fill="#8c8"/></svg>');
  const page=show=>`<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>body{margin:0;font:16px sans-serif}header{padding:12px 24px}</style></head>
<body><header><a href="./">ひかりの森保育園</a></header><main>${show?'<a href="./"><img src="'+hero+'" alt="緑の庭で遊ぶ子どもたちのイメージ" width="700" height="500"></a>':''}<h1>のびのび育つ</h1><p>見学受付中</p></main></body></html>`;
  await fs.writeFile(path.join(tmp,'index.html'),page(true));
  process.chdir(tmp);
  await recordKeep('index.html',{out:'ui-refiner-keep.json'});
  await fs.writeFile(path.join(tmp,'index.html'),page(false));
  const r=await checkKeep('index.html',{from:'ui-refiner-keep.json'});
  assert.ok(!r.brand.fail.some(f=>/^logo:/.test(f)),r.brand.fail.join('\n'));
 }finally{process.chdir(cwd);await fs.rm(tmp,{recursive:true,force:true});}
});

test('keep: a pop-up notice moved down the page fails; a cookie banner is not a notice (real browser)', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-notice-'));
 const cwd=process.cwd();
 try{
  const png=new PNG({width:400,height:300});png.data.fill(200);
  await fs.writeFile(path.join(tmp,'2026-12.png'),PNG.sync.write(png));
  const pop='<div id="main_popup" style="position:absolute;top:120px;left:20px;width:340px;height:260px;z-index:10;background:#fff"><img src="2026-12.png" alt="" style="width:340px;height:255px"></div>';
  const cookie='<div id="cookie-consent" style="position:fixed;bottom:0;left:0;right:0;height:120px;z-index:20;background:#eee">쿠키 사용에 동의해 주세요</div>';
  const page=(top,bottom)=>`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>body{margin:0;font:16px sans-serif}section{height:900px}</style></head>
<body><header><a href="./">하늘치과</a></header>${top}<main><h1>아프지 않게, 오래 쓰게</h1><section><h2>임플란트</h2></section><section><h2>교정</h2>${bottom}</section></main>${cookie}</body></html>`;
  await fs.writeFile(path.join(tmp,'index.html'),page(pop+'<p class="note">12월 25일 휴진 안내</p>',''));
  process.chdir(tmp);
  await recordKeep('index.html',{out:'ui-refiner-keep.json'});
  const saved=JSON.parse(await fs.readFile(path.join(tmp,'ui-refiner-keep.json'),'utf8'));
  assert.deepEqual(saved.brand.desktop.notices.map(n=>n.kind),['pop-up','line'],JSON.stringify(saved.brand.desktop.notices));
  assert.deepEqual(saved.brand.desktop.notices[0].images,['2026-12.png']);
  await fs.writeFile(path.join(tmp,'index.html'),page('','<div class="card"><img src="2026-12.png" alt="" width="340" height="255"><p>12월 25일 휴진 안내</p></div>'));
  const r=await checkKeep('index.html',{from:'ui-refiner-keep.json'});
  assert.equal(r.ok,false);
  for(const vp of ['desktop','mobile'])assert.ok(r.brand.fail.includes(`first screen: the pop-up 2026-12.png is no longer on the ${vp} first screen (it is further down the page); keep a notice the owner put on the first screen there`),r.brand.fail.join('\n'));
  assert.ok(r.brand.review.some(x=>x.startsWith('first screen: the notice “12월 25일 휴진 안내”')),r.brand.review.join('\n'));
  await fs.writeFile(path.join(tmp,'index.html'),page('<dialog open style="position:absolute;top:100px;margin:0;width:360px;height:280px"><img src="2026-12.png" alt="12월 진료일정" width="340" height="255"></dialog><p>12월 25일 휴진 안내</p>',''));
  const again=await checkKeep('index.html',{from:'ui-refiner-keep.json'});
  assert.ok(!again.brand.fail.length&&!again.brand.review.some(x=>x.startsWith('first screen')),[...again.brand.fail,...again.brand.review].join('\n'));
 }finally{process.chdir(cwd);await fs.rm(tmp,{recursive:true,force:true});}
});
