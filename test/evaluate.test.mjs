import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {AXES,judge,percentileIn,renderEvaluation,collectCraft} from '../src/evaluate.mjs';

const scan=(score,verdict,x={})=>({score,verdict,top:[],contrast:0,fontSizes:7,ratio:3,...x});
const craft=(alignedShare,spacingValues=4)=>({blocks:40,alignedShare,alignmentLines:5,gaps:30,spacingValues,onStepShare:.8});
const keep=(x={})=>({links:[],forms:[],fields:[],validation:[],facts:[],added:[],anchors:[],brand:{fail:[],review:[]},...x});
const tasks=(rows,lost=[],review=[])=>({rows,lost,review});
const byId=axes=>Object.fromEntries(axes.map(a=>[a.id,a]));

test('judge: six axes in a fixed order, each with its own status and no total', () => {
 const axes=judge({scan:scan(8,'none'),scanOriginal:scan(5,'none'),craft:craft(.7),craftOriginal:craft(.72),responsive:{fresh:0,compared:true},
  keep:keep(),tasks:tasks([{id:'phone'}]),similarity:{theme:{theme:'care-corporate',verdict:'distinct',distance:3,closerThan:20},place:null},family:'care',hierarchy:{fontSizesPct:40,ratioPct:50}});
 assert.deepEqual(axes.map(a=>a.id),AXES);
 assert.ok(axes.every(a=>a.status==='good'),JSON.stringify(axes.map(a=>[a.id,a.status])));
 assert.ok(axes.every(a=>!('score' in a)&&!('total' in a)));
});

test('judge: one axis failing does not move the others', () => {
 const a=byId(judge({scan:scan(62,'ai'),craft:craft(.7),responsive:{fresh:0},keep:keep({links:['/reserve']}),tasks:tasks([{id:'booking'},{id:'phone'}],[{id:'booking',goal:'Book'}])}));
 assert.equal(a['ai-look'].status,'problem');
 assert.equal(a.function.status,'problem');assert.match(a.function.notes[0],/1 links/);
 assert.equal(a.usability.status,'problem');assert.match(a.usability.notes[0],/1 of 2/);
 assert.equal(a.craft.status,'good');
 assert.equal(a.brand.status,'good');
 assert.equal(a.distinct.status,'not measured');
});

test('judge: without an original, brand, usability and function are not measured rather than passed', () => {
 const a=byId(judge({scan:scan(10,'none'),craft:craft(.7)}));
 for(const id of ['brand','usability','function'])assert.equal(a[id].status,'not measured',id);
});

test('judge: craft is a problem for contrast or new layout breaks, a review for flat hierarchy or lost alignment', () => {
 assert.equal(byId(judge({scan:scan(0,'none',{contrast:3}),craft:craft(.7)})).craft.status,'problem');
 // Against an original: more failing text than it had is a problem; fewer is for review.
 assert.equal(byId(judge({scan:scan(0,'none',{contrast:3}),scanOriginal:scan(0,'none',{contrast:1}),craft:craft(.7)})).craft.status,'problem');
 {const c=byId(judge({scan:scan(0,'none',{contrast:7}),scanOriginal:scan(0,'none',{contrast:38}),craft:craft(.7)})).craft;assert.equal(c.status,'review');assert.ok(c.notes.some(n=>/no more than the original/.test(n)));}
 // Text over an image whose contrast could not be measured is reported, not judged.
 {const c=byId(judge({scan:scan(0,'none',{contrastUnknown:4}),craft:craft(.7)})).craft;assert.equal(c.status,'good');assert.ok(c.notes.some(n=>/could not be measured/.test(n)));}
 assert.equal(byId(judge({scan:scan(0,'none'),craft:craft(.7),responsive:{fresh:2,compared:true,first:'overflow at 320px, div'}})).craft.status,'problem');
 assert.equal(byId(judge({scan:scan(0,'none',{ratio:1.2}),craft:craft(.7)})).craft.status,'review');
 assert.equal(byId(judge({scan:scan(0,'none'),craft:craft(.5),craftOriginal:craft(.8)})).craft.status,'review');
 // Spacing variety is reported, not judged.
 assert.equal(byId(judge({scan:scan(0,'none'),craft:craft(.7,12),craftOriginal:craft(.7,3)})).craft.status,'good');
 assert.equal(byId(judge({scan:scan(0,'none'),craft:craft(.7),family:'care',hierarchy:{fontSizesPct:95}})).craft.status,'review');
});

test('judge: AI look rising well above the original is a review even when the verdict is clear', () => {
 assert.equal(byId(judge({scan:scan(20,'none'),scanOriginal:scan(2,'none')}))['ai-look'].status,'review');
});

test('judge: closeness to the theme sample is a review, never a problem', () => {
 const a=byId(judge({similarity:{theme:{theme:'care-corporate',verdict:'too-close',distance:1,closerThan:96},place:null}}));
 assert.equal(a.distinct.status,'review');
});

test('percentileIn and renderEvaluation', () => {
 assert.equal(percentileIn([{n:1},{n:2},{n:3},{n:4}],'n',3.5),75);
 assert.equal(percentileIn([],'n',3),null);
 const md=renderEvaluation({target:'a.html',original:'b.html',family:'care',axes:judge({scan:scan(62,'ai'),keep:keep()})});
 assert.match(md,/There is no total/);
 assert.match(md,/\| AI look \| \*\*problem\*\* \|/);
 assert.doesNotMatch(md,/Total|Overall/);
});

test('collectCraft: shared edges and spacing values on a rendered page', async () => {
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-eval-'));
 const blocks=n=>Array.from({length:n},(_,i)=>`<p style="margin:0 0 ${i%2?16:24}px">Paragraph ${i}</p>`).join('');
 await fs.writeFile(path.join(dir,'tidy.html'),`<!doctype html><body style="margin:0"><main style="padding:40px">${blocks(8)}</main></body>`);
 await fs.writeFile(path.join(dir,'ragged.html'),`<!doctype html><body style="margin:0"><main style="padding:40px">${Array.from({length:8},(_,i)=>`<p style="margin:0 0 ${7+i*5}px ${i*13}px">Paragraph ${i}</p>`).join('')}</main></body>`);
 const browser=await launchBrowser({timeout:30000});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:800}});
  await page.goto(pathToFileURL(path.join(dir,'tidy.html')).href);const tidy=await page.evaluate(collectCraft);
  await page.goto(pathToFileURL(path.join(dir,'ragged.html')).href);const ragged=await page.evaluate(collectCraft);
  assert.equal(tidy.alignedShare,1);assert.equal(tidy.spacingValues,2);assert.equal(tidy.onStepShare,1);
  assert.ok(ragged.alignedShare<.5,JSON.stringify(ragged));assert.ok(ragged.spacingValues>4,JSON.stringify(ragged));
 }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true});}
});
