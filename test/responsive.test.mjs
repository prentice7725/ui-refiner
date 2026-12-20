import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {summarise,compareSweeps,renderResponsive,responsiveCheck} from '../src/responsive.mjs';

const at=(width,issues=[],layout={navItems:5,burger:false,columns:[3]})=>({width,issues,layout});

test('summarise: width ranges per issue, broken first, layout switches', () => {
 const widths=[
  at(320,[{type:'overflow',key:'a',element:'div “x”',by:12,texts:['x']},{type:'label-wrap',key:'b',element:'a “予約”',texts:['予約']}],{navItems:0,burger:true,columns:[1]}),
  at(330,[{type:'overflow',key:'a',element:'div “x”',by:20,texts:['x']}],{navItems:0,burger:true,columns:[1]}),
  at(340,[],{navItems:0,burger:true,columns:[2]}),
  at(350,[{type:'overflow',key:'a',element:'div “x”',by:4,texts:['x']}],{navItems:5,burger:false,columns:[2]})
 ];
 const {issues,switches}=summarise(widths);
 assert.equal(issues[0].type,'overflow');
 assert.deepEqual(issues[0].ranges,[[320,330],[350,350]]);
 assert.equal(issues[0].by,20);
 assert.equal(issues[0].broken,true);
 assert.match(issues[0].fix,/min-width: 0/);
 assert.equal(issues[1].type,'label-wrap');assert.equal(issues[1].broken,false);
 assert.deepEqual(switches.map(s=>s.width),[340,350]);
 assert.match(switches[1].below,/menu button/);assert.match(switches[1].from,/5 menu items/);
});

test('compareSweeps: a break counts against the redesign only when the original had none with the same words there', () => {
 const after={issues:[
  {type:'nav-collision',key:'n',texts:['施設の基本情報','採用情報'],ranges:[[1024,1100]],broken:true},
  {type:'overflow',key:'t',texts:['電話 048-000-0000'],ranges:[[320,360]],broken:true},
  {type:'clipped',key:'c',texts:['写真はイメージです'],ranges:[[320,767]],broken:true},
  {type:'label-wrap',key:'l',texts:['予約'],ranges:[[320,400]],broken:false}
 ]};
 const before={issues:[
  {type:'overlap',key:'x',texts:['施設の基本情報','1'],ranges:[[320,1920]]},   // same words, kin kind: original too
  {type:'overflow',key:'y',texts:['電話 048-000-0000'],ranges:[[900,940]]},     // same words, other widths: new
  {type:'overflow',key:'z',texts:['写真はイメージです'],ranges:[[320,767]]}      // same words, other kind: new
 ]};
 const v=compareSweeps(after,before);
 assert.deepEqual(after.issues.map(i=>i.inOriginal),[true,false,false,false]);
 assert.equal(v.ok,false);assert.deepEqual(v.fresh.map(i=>i.key),['t','c']);
 // A page-level sideways scroll with nothing to name matches any sideways scroll at those widths.
 const page={issues:[{type:'overflow',key:'page',texts:[],ranges:[[320,340]],broken:true}]};
 assert.equal(compareSweeps(page,{issues:[{type:'overflow',key:'q',texts:['表'],ranges:[[330,330]]}]}).ok,true);
 // An element without words (an image slide) matches the same element of the original by its place, not another one.
 const slide={type:'overflow',key:'div:12>div:1>ul:1>li:1',texts:[''],ranges:[[320,359]],broken:true};
 assert.equal(compareSweeps({issues:[{...slide}]},{issues:[{...slide}]}).ok,true,'the original unchanged has no new break');
 assert.equal(compareSweeps({issues:[{...slide}]},{issues:[{...slide,key:'div:3>ul:1>li:2'}]}).ok,false);
 // Without an original every break counts; label wraps never do.
 assert.equal(compareSweeps({issues:[after.issues[3]]},null).ok,true);
 assert.equal(compareSweeps({issues:[after.issues[1]]},null).ok,false);
});

test('renderResponsive: verdict, breaks with widths and fixes, review list, switches', () => {
 const md=renderResponsive({target:'p.html',compare:'o.html',sweep:{from:1920,to:320,step:10},measured:205,ok:false,fresh:1,
  issues:[{type:'overflow',element:'div “x”',by:24,ranges:[[320,375]],broken:true,inOriginal:false,fix:'F',shot:'break-1-overflow-320.png'},
   {type:'label-wrap',element:'a “予約”',ranges:[[320,330]],broken:false}],
  switches:[{width:768,below:'menu button',from:'5 menu items'}]});
 assert.match(md,/\*\*1 break the original did not have\.\*\*/);
 assert.match(md,/\| overflow \| div “x” \(24px out\) \| 320–375px \| \*\*new\*\* \[shot\]\(break-1-overflow-320\.png\) \| F \|/);
 assert.match(md,/- label-wrap: a “予約” at 320–330px/);
 assert.match(md,/- 768px and up: 5 menu items; below: menu button/);
});

test('responsiveCheck: finds where a fixed-width row starts pushing the page sideways, to the pixel', {timeout:180000}, async () => {
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-resp-'));
 // A 600px box: the page scrolls sideways below 600px. The nav labels collide below 700px.
 await fs.writeFile(path.join(dir,'bad.html'),`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{margin:0;font:16px sans-serif}header nav{position:relative;height:40px}header nav a{position:absolute;top:10px;white-space:nowrap}
header nav a:nth-child(2){left:calc(100vw - 420px)}.wide{width:600px;background:#eee;padding:8px;box-sizing:border-box}</style>
<header><nav><a href="#a">施設の基本情報とご案内のページ</a><a href="#b">採用情報</a></nav></header><main><p class="wide">お問い合わせ 048-000-0000</p></main></html>`);
 await fs.writeFile(path.join(dir,'good.html'),`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{margin:0;font:16px sans-serif}nav{display:flex;flex-wrap:wrap;gap:12px}.wide{max-width:600px}</style>
<header><nav><a href="#a">施設の基本情報とご案内のページ</a><a href="#b">採用情報</a></nav></header><main><p class="wide">お問い合わせ 048-000-0000</p></main></html>`);
 const sweep={from:900,to:320,step:20};
 const bad=await responsiveCheck(path.join(dir,'bad.html'),{out:path.join(dir,'out-bad'),sweep,shots:false});
 const over=bad.issues.find(i=>i.type==='overflow');
 assert.ok(over,'the sideways scroll is found');
 assert.equal(over.ranges[0][1],599,'it ends exactly where the viewport reaches 600px');
 const nav=bad.issues.find(i=>i.type==='nav-collision');
 assert.ok(nav,'the colliding menu labels are found');
 assert.equal(bad.ok,false);
 const good=await responsiveCheck(path.join(dir,'good.html'),{out:path.join(dir,'out-good'),sweep,shots:false,compare:path.join(dir,'bad.html')});
 assert.equal(good.ok,true);assert.equal(good.issues.filter(i=>i.broken).length,0);
 assert.match(await fs.readFile(path.join(dir,'out-bad','RESPONSIVE.md'),'utf8'),/599px/);
 await fs.rm(dir,{recursive:true,force:true});
});

test('responsiveCheck: items scrolled out of a list box are not painted, so they collide with nothing', {timeout:180000}, async () => {
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-resp-'));
 // A news list of 30 items in a 200px box: past the box's edge the items lie where the next section is. With the box
 // scrolling they are hidden there; with it overflowing they paint over the section, which is a break. A strip of
 // thumbnail buttons that scrolls in a box of its own hides its later thumbnails the same way.
 // The next section's text is one paragraph set solid, so spilled items land on its lines whatever the font.
 const page=ov=>`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{margin:0;font:16px sans-serif}main{padding-top:130px}.list{height:200px;overflow:${ov}}.list article{padding:8px 0}section{padding:0 0 40px}</style>
<main><section><div class="list">${Array.from({length:30},(_,i)=>`<article><p>お知らせ ${i+1}：年末年始の診療時間について</p></article>`).join('')}</div></section>
<section><ul class="thumbs" style="position:absolute;left:0;top:0;width:80px;height:120px;overflow:auto;margin:0;padding:0;list-style:none">${Array.from({length:12},(_,i)=>`<li><button style="border:0;padding:0"><img alt="" width="80" height="60" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='60'/%3E"></button></li>`).join('')}</ul>
<h2>当院の四つの特徴</h2><p style="line-height:1">${'地域のかかりつけ医として、丁寧な説明を心がけています。'.repeat(24)}</p></section></main></html>`;
 await fs.writeFile(path.join(dir,'scroll.html'),page('auto'));
 await fs.writeFile(path.join(dir,'spill.html'),page('visible'));
 const sweep={from:900,to:860,step:20};
 const scroll=await responsiveCheck(path.join(dir,'scroll.html'),{out:path.join(dir,'out-scroll'),sweep,shots:false});
 assert.equal(scroll.issues.filter(i=>i.broken).length,0,'nothing collides with items hidden in the scrolling box');
 const spill=await responsiveCheck(path.join(dir,'spill.html'),{out:path.join(dir,'out-spill'),sweep,shots:false});
 assert.ok(spill.issues.some(i=>i.type==='overlap'),'items spilling over the next section are a break');
 await fs.rm(dir,{recursive:true,force:true});
});
