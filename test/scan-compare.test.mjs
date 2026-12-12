import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {compareScans,keepBeforeImages,loadPreviousScan,renderComparison} from '../src/scan-compare.mjs';

const scan=(over={})=>({schemaVersion:1,tool:'ui-refiner scan',url:'https://example.com/pricing',scannedAt:'2026-10-28T00:00:00Z',locale:'ja-JP',
 aiLook:{score:80,band:'high',signals:[{id:'purple-gradient',strength:'strong'},{id:'glass',strength:'strong'},{id:'generic-cta',strength:'weak'}]},
 quality:[{rule:'text-contrast',count:5},{rule:'target-size',count:2}],japanese:{japanese:true,issues:[{id:'ja-orphans',severity:'medium'}]},views:[{viewport:'desktop',screenshot:'scan-desktop.png'}],...over});

test('comparison lists resolved, new and persisting signals with direction and quality deltas',()=>{
 const after=scan({url:'http://127.0.0.1:5173/pricing',scannedAt:'2026-10-28T01:00:00Z',aiLook:{score:20,band:'low',signals:[{id:'glass',strength:'moderate'},{id:'transition-all',strength:'weak'}]},quality:[{rule:'text-contrast',count:1},{rule:'target-size',count:2}],japanese:{japanese:true,issues:[{id:'ja-line-height',severity:'medium'}]}});
 const c=compareScans(scan(),after,{lang:'ja'});
 assert.equal(c.scoreDelta,-60);assert.deepEqual(c.warnings,['different-host']);
 assert.deepEqual(c.signals.resolved.map(s=>s.id),['purple-gradient','generic-cta']);
 assert.deepEqual(c.signals.added.map(s=>s.id),['transition-all']);
 assert.deepEqual(c.signals.persisting,[{id:'glass',title:'すりガラス（backdrop-filter blur）の多用',before:'strong',after:'moderate',change:'better'}]);
 assert.deepEqual(c.quality,[{rule:'text-contrast',before:5,after:1}]);assert.deepEqual(c.qualityTotal,{before:7,after:3});
 assert.deepEqual(c.japanese.resolved.map(s=>s.id),['ja-orphans']);assert.deepEqual(c.japanese.added.map(s=>s.id),['ja-line-height']);
});

test('different pages and locales are flagged instead of silently compared',()=>{
 const c=compareScans(scan(),scan({url:'https://example.com/about',locale:'ko-KR'}));
 assert.deepEqual(c.warnings,['different-page','different-locale']);assert.equal(c.japanese.resolved.length,0);
 assert.equal(compareScans(scan({japanese:{japanese:false,issues:[]}}),scan({japanese:{japanese:false,issues:[]}})).japanese,null);
});

test('rendered comparison is localized, links before/after images and says "none" for empty lists',()=>{
 const c={...compareScans(scan(),scan({aiLook:{score:0,band:'none',signals:[]}}),{lang:'ko'}),images:{desktop:'before-scan-desktop.png'}};
 const md=renderComparison(c,'ko',t=>`## 1. ${t}`).join('\n');
 assert.match(md,/## 1\. 이전 스캔과 비교/);assert.match(md,/AI 티 지수: 80 → 0 \(-80\)/);assert.match(md,/\[이전\]\(before-scan-desktop\.png\) \/ \[이후\]\(scan-desktop\.png\)/);
 assert.match(md,/✓ 보라·남색 그라데이션 배경/);assert.match(md,/\*\*새로 생긴 신호\*\*\n- 없음/);
 const ja=renderComparison(compareScans(scan(),scan({aiLook:{score:80,band:'high',signals:[{id:'glass',strength:'weak'}]}}),{lang:'ja'}),'ja',t=>t).join('\n');
 assert.match(ja,/すりガラス.*\(強 → 弱, 改善\)/);
});

test('previous scan loads from a folder, rejects other JSON and keeps screenshots before they are overwritten',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-compare-'));
 try{
  await assert.rejects(loadPreviousScan(root),/file not found/);
  await fs.writeFile(path.join(root,'scan.json'),JSON.stringify({tool:'other'}));
  await assert.rejects(loadPreviousScan(root),/not a ui-refiner scan/);
  await fs.writeFile(path.join(root,'scan.json'),JSON.stringify(scan()));await fs.writeFile(path.join(root,'scan-desktop.png'),'old-image');
  const previous=await loadPreviousScan(root);assert.equal(previous.scan.aiLook.score,80);
  assert.deepEqual(await keepBeforeImages(previous,root),{desktop:'before-scan-desktop.png'});
  assert.equal(await fs.readFile(path.join(root,'before-scan-desktop.png'),'utf8'),'old-image');
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('automatic comparison only picks up the last scan of the same page in the output folder',async()=>{
 const {findAutoPrevious}=await import('../src/scan-compare.mjs');
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-auto-'));
 try{
  assert.equal(await findAutoPrevious(root,'https://example.com/pricing'),null,'empty folder');
  await fs.writeFile(path.join(root,'scan.json'),JSON.stringify(scan()));
  assert.equal((await findAutoPrevious(root,'http://127.0.0.1:5173/pricing')).scan.aiLook.score,80,'same path on a dev server');
  assert.equal(await findAutoPrevious(root,'https://example.com/about'),null,'different page');
  await fs.writeFile(path.join(root,'scan.json'),JSON.stringify(scan({url:'https://example.com/app#/home'})));
  assert.equal(await findAutoPrevious(root,'https://example.com/app#/cart'),null,'another hash route is another page');
  assert.ok(await findAutoPrevious(root,'https://example.com/app#/home'),'the same hash route');
  await fs.writeFile(path.join(root,'scan.json'),'not json');
  assert.equal(await findAutoPrevious(root,'https://example.com/pricing'),null,'unreadable scan is ignored');
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('report language: Japanese or Korean text first, then <html lang>, else English; host hints the browser locale',async()=>{
 const {detectLang,hintLocale}=await import('../src/scan.mjs');
 assert.equal(detectLang({ja:{japanese:true,lang:'en'},metrics:{text:''}}),'ja');
 assert.equal(detectLang({ja:{japanese:false,lang:''},metrics:{text:'청구서를 올리면 분개 후보를 만들어 드립니다'}}),'ko');
 assert.equal(detectLang({ja:{japanese:false,lang:'ko-KR'},metrics:{text:'Pricing'}}),'ko');
 assert.equal(detectLang({ja:{japanese:false,lang:'de'},metrics:{text:'Preise und Tarife'}}),'en');
 assert.equal(hintLocale('https://www.example.co.jp/'),'ja-JP');assert.equal(hintLocale('https://toss.im/'),'en-US');assert.equal(hintLocale('https://naver.co.kr'),'ko-KR');
});

test('a scan from before per-element counting is compared by raw occurrences',()=>{
 const after=scan({quality:[{rule:'text-contrast',count:20,occurrences:40}]});
 const c=compareScans(scan({quality:[{rule:'text-contrast',count:40}]}),after,{lang:'en'});
 assert.deepEqual(c.quality,[]);assert.deepEqual(c.qualityTotal,{before:40,after:40});
 const d=compareScans(after,scan({quality:[{rule:'text-contrast',count:5,occurrences:9}]}),{lang:'en'});
 assert.deepEqual(d.qualityTotal,{before:20,after:5});
});

test('hash routes are pages, plain anchors are not',()=>{
 assert.deepEqual(compareScans(scan({url:'https://example.com/#/home'}),scan({url:'https://example.com/#/cart'})).warnings,['different-page']);
 assert.deepEqual(compareScans(scan({url:'https://example.com/#!/home'}),scan({url:'https://example.com/#!/cart'})).warnings,['different-page']);
 assert.deepEqual(compareScans(scan({url:'https://example.com/pricing#faq'}),scan({url:'https://example.com/pricing#plans'})).warnings,['different-host']);
 assert.deepEqual(compareScans(scan({url:'file:///C:/site/index.html#top'}),scan({url:'file:///C:/site/index.html'})).warnings,['different-host']);
});

test('a viewport the new scan could not measure is not counted as fixed',()=>{
 const views=[{viewport:'desktop'},{viewport:'mobile'}];
 const before=scan({views,quality:[{rule:'target-size',count:3,occurrences:3,viewports:['mobile']},{rule:'text-contrast',count:2,occurrences:2,viewports:['desktop']}]});
 const after=scan({views:[{viewport:'desktop'},{viewport:'mobile',error:'Timeout 45000ms exceeded'}],quality:[],aiLook:{score:20,band:'low',signals:[]}});
 const c=compareScans(before,after,{lang:'ko'});
 assert.deepEqual(c.warnings,['unchecked-after']);assert.deepEqual(c.unchecked,{after:['mobile'],before:[]});
 assert.deepEqual(c.quality.map(q=>[q.rule,!!q.unchecked]),[['target-size',true],['text-contrast',false]]);
 assert.ok(c.signals.resolved.length&&c.signals.resolved.every(s=>s.unchecked));
 const text=renderComparison(c,'ko',t=>t).join('\n');
 assert.match(text,/mobile 화면을 측정하지 못했습니다/);assert.match(text,/- \? .+\(확인 못 함\)/);assert.match(text,/\| target-size \| 3 \| 0 \(확인 못 함\) \|/);
 // A failed quality check leaves the signals measured, so only the quality rows are in doubt.
 const q=compareScans(before,scan({views:[{viewport:'desktop'},{viewport:'mobile',qualityError:'checkPage failed'}],quality:[]}));
 assert.deepEqual(q.warnings,['unchecked-after']);assert.ok(q.quality.find(r=>r.rule==='target-size').unchecked);
 assert.ok(q.signals.resolved.every(s=>!s.unchecked));
 // The other way round: what the earlier scan could not see may not be new.
 const back=compareScans(after,before,{lang:'en'});
 assert.deepEqual(back.warnings,['unchecked-before']);assert.ok(back.quality.find(r=>r.rule==='target-size').unchecked);
 assert.match(renderComparison(back,'en',t=>t).join('\n'),/previous scan could not measure the mobile view/);
});
