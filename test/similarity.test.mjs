import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {loadReference,closerThan,verdictOf,sharedTraits,alikeFeatures,comparePair,detectTheme,collectPages,tradePlace,similarity,featureWords,renderSimilarityMarkdown} from '../src/similarity.mjs';
import {F} from '../src/impression.mjs';
import {themeStarter,THEMES_DIR} from '../src/theme-starter.mjs';

const tmpdir=()=>fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-similarity-'));

test('similarity: the scale comes from how close measured sites are to their nearest neighbour', () => {
 const ref=loadReference();
 assert.equal(ref.scale.sites,ref.rows.length);assert.ok(ref.rows.length>2000);
 assert.ok(ref.scale.tooClose<ref.scale.close&&ref.scale.close<ref.scale.median,JSON.stringify(ref.scale));
 assert.equal(verdictOf(ref.scale.tooClose-.01,ref),'too-close');assert.equal(verdictOf(ref.scale.close-.01,ref),'close');assert.equal(verdictOf(ref.scale.median,ref),'distinct');
 assert.ok(closerThan(ref.scale.tooClose-.01,ref)>=94&&closerThan(ref.scale.median,ref)<=51);
 assert.equal(closerThan(0,ref),100);
});

test('similarity: shared traits are the levers, and a white page (the human norm) is not one', () => {
 const look={hero:'left+media',display:'pretendard',body:'pretendard',accent:'blue',bg:[255,255,255]};
 assert.deepEqual(sharedTraits(look,{...look}).map(t=>t.id),['hero','display-font','accent'],'body font equal to the display font is listed once');
 assert.deepEqual(sharedTraits({...look,bg:[20,24,30]},{...look,bg:[22,25,30],hero:'full-bleed',accent:null}).map(t=>t.id),['display-font','surface']);
 assert.deepEqual(sharedTraits({...look,body:'noto sans kr'},{...look,body:'noto sans kr'}).map(t=>t.id),['hero','display-font','body-font','accent']);
});

test('similarity: alike features are the ones both pages hold far from the middle on the same side', () => {
 const at=(j,z)=>{const v=new Array(F.length).fill(0);v[j]=z*F[j][2];return v;};
 const photo=F.findIndex(f=>f[0]==='photo first screen'),white=F.findIndex(f=>f[0]==='white');
 const a=at(photo,2).map((v,j)=>j===white?-1.5*F[white][2]:v),b=at(photo,1.8).map((v,j)=>j===white?-1.2*F[white][2]:v);
 assert.deepEqual(alikeFeatures(a,b),[{feature:'photo first screen',side:'high'},{feature:'white',side:'low'}]);
 assert.deepEqual(alikeFeatures(at(photo,2),at(photo,-2)),[],'opposite sides are not alike');
 assert.deepEqual(alikeFeatures(at(photo,3),at(photo,1.1)),[],'far apart on the same side are not alike');
 assert.equal(featureWords({feature:'photo first screen',side:'high'},'ko'),'첫 화면을 사진이 채움');
 assert.equal(featureWords({feature:'white',side:'low'},'ja'),'白い面が少ない');
 const ref=loadReference(),p=comparePair({target:'a',x:ref.X[0],look:{}},{target:'b',x:ref.X[0],look:{}},ref);
 assert.equal(p.distance,0);assert.equal(p.verdict,'too-close');
});

test('similarity: the theme a page started from is found from the theme.css it links', async () => {
 const tmp=await tmpdir();
 try{
  await themeStarter('care-white',{out:path.join(tmp,'theme'),variant:'statement',render:false});
  const page=(links)=>`<!doctype html><html lang="ko"><head>${links}</head><body><h1>병원</h1></body></html>`;
  await fs.writeFile(path.join(tmp,'a.html'),page('<link rel="stylesheet" href="theme/theme.css"><link rel="stylesheet" href="theme/statement.css"><link rel="stylesheet" href="theme/brand.css">'));
  assert.deepEqual(await detectTheme(path.join(tmp,'a.html')),{id:'care-white',variant:'statement',via:'starter record'});
  await fs.writeFile(path.join(tmp,'b.html'),page('<link rel="stylesheet" href="./theme/theme.css?v=2"><link rel="stylesheet" href="theme/statement.css" media="not all">'));
  assert.deepEqual(await detectTheme(path.join(tmp,'b.html')),{id:'care-white',variant:null,via:'starter record'},'a switched-off variant does not apply');
  await fs.rm(path.join(tmp,'theme','.ui-refiner-theme.json'));
  assert.deepEqual(await detectTheme(path.join(tmp,'b.html')),{id:'care-white',variant:null,via:'theme.css'},'without the record, the copied theme.css is matched');
  // A copy taken under an earlier id and edited since keeps its first-line title.
  const css=await fs.readFile(path.join(tmp,'theme','theme.css'),'utf8');
  await fs.writeFile(path.join(tmp,'theme','theme.css'),css.replace('(care-white)','(kr-care-white)')+'\n.mine{color:red}\n');
  assert.deepEqual(await detectTheme(path.join(tmp,'b.html')),{id:'care-white',variant:null,via:'theme.css title'});
  await fs.writeFile(path.join(tmp,'c.html'),page('<link rel="stylesheet" href="style.css">'));
  assert.equal(await detectTheme(path.join(tmp,'c.html')),null);
  assert.equal(await detectTheme('https://example.com/'),null);
  assert.deepEqual(await detectTheme(path.join(THEMES_DIR,'care-white','sample.html')),{id:'care-white',variant:null,via:'theme.css'},'the sample keeps its variant off');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('similarity: a folder gives its index.html files two levels down, else its own .html files', async () => {
 const tmp=await tmpdir();
 try{
  for(const d of ['a','b/site','b/site/deep/er','ui-refiner-similarity','.backup','node_modules/x'])await fs.mkdir(path.join(tmp,'projects',d),{recursive:true});
  for(const d of ['a','b/site','b/site/deep/er','ui-refiner-similarity','.backup','node_modules/x'])await fs.writeFile(path.join(tmp,'projects',d,'index.html'),'<p>x</p>');
  const found=(await collectPages([path.join(tmp,'projects')])).map(p=>path.relative(tmp,p).split(path.sep).join('/'));
  assert.deepEqual(found,['projects/a/index.html','projects/b/site/index.html']);
  await fs.mkdir(path.join(tmp,'mocks'));await fs.writeFile(path.join(tmp,'mocks','b.html'),'x');await fs.writeFile(path.join(tmp,'mocks','a.html'),'x');
  assert.deepEqual((await collectPages([path.join(tmp,'mocks'),'https://example.com/'])).map(p=>path.basename(p)),['a.html','b.html','example.com']);
  await fs.mkdir(path.join(tmp,'empty'));
  await assert.rejects(collectPages([path.join(tmp,'empty')]),/No pages/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('similarity: a page is placed among the measured sites of its trade or family', () => {
 const ref=loadReference(),i=ref.rows.findIndex(r=>r.country==='KR'&&r.trade==='dental'),row=ref.rows[i];
 const page={target:'p',x:ref.X[i]};
 const dental=tradePlace(page,ref,{country:'KR',trade:'dental'}),care=tradePlace(page,ref,{country:'KR',trade:'care'});
 assert.equal(dental.nearest[0].id,row.id);assert.equal(dental.nearest[0].distance,0);assert.equal(dental.nearest.length,3);
 assert.ok(care.sites>dental.sites);assert.ok(care.trades.includes('dental'));
 assert.ok(dental.typical>=0&&dental.typical<=100);assert.ok(['typical','stands-out','between'].includes(dental.reading));
 assert.equal(tradePlace(page,ref,{country:'KR',trade:'no-such-trade'}),null);
 assert.ok(tradePlace(page,ref,{country:'JP',trade:null}).sites>500,'no trade: all sites of the country');
});

test('similarity: bad options fail before any browser work', async () => {
 await assert.rejects(similarity(['x.html'],{trade:'bakery-x'}),/Unknown trade bakery-x/);
 await assert.rejects(similarity(['x.html'],{country:'US'}),/--country takes KR or JP/);
 await assert.rejects(similarity(['x.html'],{variant:'statement'}),/--variant needs --theme/);
 await assert.rejects(similarity(['x.html'],{theme:'no-such-theme'}),/Unknown theme/);
});

test('similarity: two copies of a theme-built page are too close; each is compared with its theme sample and trade (real browser)', async () => {
 const tmp=await tmpdir();
 try{
  await themeStarter('care-white',{out:path.join(tmp,'theme'),render:false});
  const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="../../theme/theme.css"><link rel="stylesheet" href="../../theme/brand.css"></head>
<body><header><a href="/">하늘치과</a><nav><a href="/about">병원 소개</a><a href="/care">진료 안내</a><a href="/book">예약</a></nav></header>
<main><h1>아프지 않게, 오래 쓰게</h1><p>평일 9:30–18:30, 토요일 9:30–14:00 진료합니다.</p><a href="tel:0212345678">전화 예약 02-1234-5678</a>
<section><h2>진료 과목</h2><p>임플란트, 교정, 충치 치료, 스케일링을 합니다. 처음 오시는 분은 상담부터 시작합니다.</p></section></main></body></html>`;
  for(const d of ['a','b']){await fs.mkdir(path.join(tmp,'sites',d),{recursive:true});await fs.writeFile(path.join(tmp,'sites',d,'index.html'),html);}
  const r=await similarity([path.join(tmp,'sites')],{out:path.join(tmp,'out')});
  assert.equal(r.pages.length,2);assert.equal(r.pairs.length,1);
  assert.equal(r.pairs[0].verdict,'too-close');assert.ok(r.pairs[0].distance<.2,String(r.pairs[0].distance));
  assert.deepEqual(r.themes.map(t=>[t.theme,t.variant,t.via]),[['care-white',null,'starter record'],['care-white',null,'starter record']]);
  assert.ok(r.themes.every(t=>t.distance>0));
  assert.deepEqual(r.places.map(p=>[p.country,p.trade]),[['KR','care'],['KR','care']]);
  for(const f of r.files)assert.ok((await fs.stat(path.join(r.dir,f))).size>0,f);
  const sheet=await fs.readFile(path.join(r.dir,'similarity.html'),'utf8');
  assert.match(sheet,/<html lang="ko">/);assert.match(sheet,/너무 가까움/);assert.match(sheet,/src="scans\/1-a-index\/scan-desktop\.png"/);
  assert.match(renderSimilarityMarkdown(r),/To tell them apart/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
