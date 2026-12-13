import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {dealStructures,dealDirections,historyWarnings,recordChoice,readLog,HERO_STRUCTURES} from '../src/refine-log.mjs';

test('deal: three different structures, recent picks for other projects go last', () => {
 const keys=Object.keys(HERO_STRUCTURES);
 const fresh=dealStructures([], '/p/a', {seed:1});
 assert.equal(fresh.length,3);assert.equal(new Set(fresh).size,3);
 const log=keys.slice(0,5).map((hero,i)=>({project:'/p/other'+i,page:'x'+i,hero}));
 const dealt=dealStructures(log,'/p/a',{seed:1});
 assert.ok(dealt.includes('below-fold')&&!dealt.includes('wide+stacked')&&!dealt.includes('full-bleed'),'never-chosen structures first, the latest picks last');
 assert.equal(new Set(dealt.map(k=>k.split('+')[1]??k)).size,3,'spread over structure families');
 assert.deepEqual(new Set(dealStructures(log.map(e=>({...e,project:'/p/a'})),'/p/a',{seed:1})).size,3,'own project history is ignored');
 for(let seed=0;seed<20;seed++)assert.ok(!dealStructures([],'/p/a',{seed,noPhoto:true}).some(k=>['below-fold','full-bleed','left+media'].includes(k)),'without photos, no image-led structure is dealt');
 for(let seed=0;seed<20;seed++){const d=dealStructures([],'/p/a',{seed});assert.ok(!(d.includes('below-fold')&&d.includes('full-bleed')),'image-led structures share one family');}
 assert.deepEqual(dealStructures([],'/p/a',{seed:1,human:{'center+stacked':.5,'left+media':.3,'full-bleed':.2}}),['center+stacked','left+media','full-bleed']);
});

test('history: warns on a deal mismatch and on repeats from other projects only', () => {
 const items=[{label:'A',hero:'left+stacked',fonts:['public sans','archivo'],bg:[255,255,255]},{label:'B',hero:'full-bleed',fonts:['inter'],bg:[244,241,234]}];
 const log=[{project:'/p/x',page:'dental',hero:'left+stacked',fonts:['public sans','archivo'],bg:[245,242,233]},{project:'/p/me',page:'home',hero:'full-bleed',fonts:['inter'],bg:[244,241,234]}];
 const deal={structures:[{label:'A',key:'center+stacked'},{label:'B',key:'full-bleed'}]};
 assert.deepEqual(historyWarnings(items,log,'/p/me',deal).map(w=>w.id+':'+w.a),['deal-mismatch:A','repeat-hero:A','repeat-fonts:A','repeat-surface:B'],'B matches the dental cream; its own project entry is ignored');
});

test('deal and record round-trip through DEAL.json, DIRECTIONS.json and the log file', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'uir-log-')),dir=path.join(tmp,'proj','refine-directions'),log=path.join(tmp,'log.json');
 const deal=await dealDirections(dir,{log,seed:3});
 assert.deepEqual(deal.structures.map(s=>s.label),['A','B','C']);
 assert.ok(JSON.parse(await fs.readFile(path.join(dir,'DEAL.json'),'utf8')).structures[0].brief);
 await fs.writeFile(path.join(dir,'DIRECTIONS.json'),JSON.stringify({items:[{label:'A',hero:'left+panel',fonts:['a','b'],bg:[255,255,255],note:{concept:'front desk'}},{label:'B',hero:'full-bleed',fonts:['c'],bg:[0,0,0]}]}));
 await assert.rejects(recordChoice(dir,{pick:'D',log}),/--pick must be one of A, B/);
 const r=await recordChoice(dir,{pick:'b',page:'clinic',log});
 assert.equal(r.entry.hero,'full-bleed');assert.equal(r.entry.page,'clinic');assert.equal(r.entry.project,path.join(tmp,'proj'));
 assert.equal((await readLog(log)).length,1);
});

test('record keeps the directions not picked and the person\'s words, and only the pick feeds the next deal', async () => {
 const {cleanSaid}=await import('../src/refine-log.mjs');
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'uir-said-')),dir=path.join(tmp,'proj','refine-directions'),log=path.join(tmp,'log.json');
 await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(path.join(dir,'DIRECTIONS.json'),JSON.stringify({items:[
  {label:'A',hero:'center+stacked',fonts:['pretendard'],bg:[255,255,255]},
  {label:'B',hero:'full-bleed',fonts:['noto serif kr','pretendard'],bg:[255,255,255],accent:[30,80,60]},
  {label:'C',hero:'wide+stacked',fonts:['black han sans'],bg:[20,20,20]}]}));
 const r=await recordChoice(dir,{pick:'B',log,said:'  B 구조에 A 색으로.\n C는 너무 과해  '});
 assert.equal(r.entry.said,'B 구조에 A 색으로. C는 너무 과해','whitespace and newlines collapsed, words kept');
 assert.deepEqual(r.entry.rejected.map(d=>d.label+':'+d.hero),['A:center+stacked','C:wide+stacked']);
 assert.deepEqual(r.entry.rejected[1].fonts,['black han sans']);
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'PICK.json'),'utf8')).said,r.entry.said);
 const plain=await recordChoice(dir,{pick:'A',log});
 assert.equal(plain.entry.said,null,'no words given: null, never a paraphrase');
 assert.equal(cleanSaid('가'.repeat(600)).length,500);assert.equal(cleanSaid('   '),null);
 // Another project: the rejected wide+stacked and C's fonts were never shipped, so they are not repeats.
 const warn=historyWarnings([{label:'A',hero:'wide+stacked',fonts:['black han sans']}],await readLog(log),'/p/other');
 assert.deepEqual(warn,[]);
 assert.ok(dealStructures(await readLog(log),'/p/other',{seed:1}).includes('wide+stacked'),'a rejected structure is not pushed back');
});

test('pick note: a run of white picks for other projects points at the non-white directions', async () => {
 const {pickNotes}=await import('../src/refine-log.mjs');
 const items=[{label:'A',bg:[255,255,255]},{label:'B',bg:[20,22,24]},{label:'C',bg:[255,255,255]}];
 const white=i=>({project:'/p/o'+i,page:'p'+i,bg:[255,255,255]});
 assert.deepEqual(pickNotes(items,[0,1,2,3].map(white),'/p/me'),[{id:'white-run',n:4,a:'B'}]);
 assert.deepEqual(pickNotes(items,[0,1,2].map(white),'/p/me'),[],'three white picks are normal');
 assert.deepEqual(pickNotes(items,[...[0,1,2].map(white),{project:'/p/x',bg:[17,17,17]}],'/p/me'),[]);
 assert.deepEqual(pickNotes(items,[0,1,2,3].map(i=>({...white(i),project:'/p/me'})),'/p/me'),[],'own project is ignored');
 assert.deepEqual(pickNotes(items.map(d=>({...d,bg:[255,255,255]})),[0,1,2,3].map(white),'/p/me'),[],'nothing to point at');
});

test('history: warns when the accent hue repeats one picked for another project', async () => {
 const {accentOf}=await import('../src/directions.mjs');
 assert.deepEqual(accentOf({accents:[[22,59,51],[22,59,51],[255,255,255],[17,17,17],[244,194,91]]}),[22,59,51],'greys and white are not accents');
 const log=[{project:'/p/x',page:'dental',accent:[24,62,50]}];
 assert.deepEqual(historyWarnings([{label:'A',accent:[30,80,60]},{label:'B',accent:[230,90,40]}],log,'/p/me').map(w=>w.id+':'+w.a),['repeat-accent:A']);
});

test('deal: type pairings by voice and kind, accents by family, one non-white surface', async () => {
 const {dealType,dealAccents,dealSurfaces,accentFamily,dealDirections}=await import('../src/refine-log.mjs');
 const lib=JSON.parse(await fs.readFile(new URL('../data/type-pairs.json',import.meta.url),'utf8'));
 const t=dealType(lib.pairs,[],'/p/a',{seed:2,kind:'place',script:'ja'});
 assert.equal(t.length,3);assert.equal(new Set(t.map(p=>p.voice)).size,3,'three voices');
 assert.ok(t.every(p=>lib.pairs.find(x=>x.id===p.id).script==='ja'));
 const latin=dealType(lib.pairs,[{project:'/p/x',fonts:['archivo']}],'/p/a',{seed:2,script:'latin'});
 assert.ok(!latin.some(p=>p.display==='Archivo'),'a face picked for another project is dealt later');
 assert.ok(!latin.some(p=>['bricolage','fraunces'].includes(p.id)),'overused pairings are dealt last');
 assert.deepEqual([[40,120,50],[230,90,40],[30,60,200],[17,17,17],[120,80,60]].map(accentFamily),['green','orange','blue','ink','brown']);
 const acc=dealAccents(Object.keys(lib.accents),[{project:'/p/x',accent:[22,120,51]}],'/p/a',{seed:1});
 assert.equal(new Set(acc).size,3);assert.ok(!acc.includes('green')&&!acc.includes('indigo'));
 const surf=dealSurfaces(3,5);assert.equal(surf.filter(s=>s!=='white').length,1);
 for(let seed=0;seed<30;seed++)assert.ok(!dealSurfaces(3,seed,{kind:'software'}).includes('dark'),'software pages get no dark ground');
 assert.ok(Array.from({length:30},(_,seed)=>dealSurfaces(3,seed)).flat().includes('dark'));
 const many=Array.from({length:600},(_,seed)=>dealSurfaces(3,seed)).flat(),share=k=>many.filter(s=>s===k).length/many.length;
 assert.ok(share('brand')>0&&share('brand')<.08&&share('dark')<.12&&share('paper')<.06&&share('image')>share('dark')&&share('image')>share('brand')+share('paper'),'full-colour and cream grounds stay rare; the odd direction is mostly a white page carried by a photo');
 await assert.rejects(dealDirections(path.join(os.tmpdir(),'uir-kind'),{kind:'bank'}),/--kind must be one of/);
});

test('deal: a familiar, a tailored and a bold direction, each with its own lane file', async () => {
 const {dealDirections,recordChoice,readLog}=await import('../src/refine-log.mjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-deal-'));const log=path.join(dir,'log.json');
 const d=await dealDirections(path.join(dir,'p','dirs'),{log,seed:3,kind:'service',tone:'calm',lang:'ko'});
 assert.equal(d.schemaVersion,7);assert.deepEqual(d.structures.map(s=>s.lane),['familiar','tailored','bold']);assert.deepEqual(d.structures.map(s=>s.label),['A','B','C']);
 assert.equal(new Set(d.structures.map(s=>s.key)).size,3,'three different hero structures');
 for(const s of d.structures)await fs.access(s.file);
 const [fam,tai,bold]=d.structures;
 assert.ok(fam.surface&&fam.accent?.family&&!fam.material,'familiar: a surface and a common colour');
 assert.ok(tai.surface&&!tai.accent&&!tai.material,'tailored: a surface only; colour and type are the agent\'s');
 assert.ok(bold.material?.slug&&bold.material.file&&bold.alternate?.slug&&bold.alternate.slug!==bold.material.slug&&!bold.surface,'bold: one material and an alternate');
 assert.ok(d.avoidFaces.length>0);
 await fs.writeFile(path.join(dir,'p','dirs','DIRECTIONS.json'),JSON.stringify({items:d.structures.map(s=>({label:s.label,hero:s.key,fonts:['a'],bg:[255,255,255]}))}));
 const r=await recordChoice(path.join(dir,'p','dirs'),{pick:'C',log});
 assert.equal(r.entry.lane,'bold');assert.equal(r.entry.material,bold.material.slug);assert.equal((await readLog(log))[0].material,bold.material.slug,'a bold pick remembers its material');
 const t=await recordChoice(path.join(dir,'p','dirs'),{pick:'B',log});
 assert.equal(t.entry.lane,'tailored');assert.equal(t.entry.material,null,'other lanes record no material');
 assert.equal(t.allowed,null);
 const fam2=await recordChoice(path.join(dir,'p','dirs'),{pick:'A',log});
 assert.equal(fam2.entry.lane,'familiar');
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'p','.ui-refiner','allow.json'),'utf8')).allow.map(e=>e.signal),['generic-type'],'a familiar pick records its plain typeface as deliberate in the project');
 const led=k=>['full-bleed','left+media','below-fold'].includes(k);
 for(let seed=0;seed<20;seed++){
  const x=await dealDirections(path.join(dir,'q'+seed,'dirs'),{log:path.join(dir,'none.json'),seed,kind:'software',tone:'calm',noPhoto:true});
  assert.ok(x.structures.every(s=>!led(s.key)),'no photo-led structure without photos');
  assert.equal(x.structures[0].surface.key,'white');assert.notEqual(x.structures[1].surface.key,'dark','no dark ground on a calm software page');
 }
 for(let seed=0;seed<20;seed++){
  const x=await dealDirections(path.join(dir,'r'+seed,'dirs'),{log:path.join(dir,'none.json'),seed,kind:'place',tone:'warm'});
  const b=x.structures[2];
  if(['receipt','widget','panel'].includes(b.material.slug))assert.ok(!led(b.key),'a material that rarely uses photos gets a structure without one');
 }
});

test('history: warns when a mock ignores its dealt type or accent', () => {
 const deal={structures:[{label:'A',key:'full-bleed',type:{display:'Zilla Slab',text:'Work Sans'},accent:{family:'orange'}}]};
 const w=historyWarnings([{label:'A',hero:'full-bleed',fonts:['inter'],accent:[22,59,51]}],[],'/p/me',deal);
 assert.deepEqual(w.map(x=>x.id),['deal-type','deal-accent']);
 assert.deepEqual(historyWarnings([{label:'A',hero:'full-bleed',fonts:['work sans','zilla slab'],accent:[230,90,40]}],[],'/p/me',deal),[]);
});

test('lead colour: a clear colour ground leads, a paper tint does not', async () => {
 const {leadColour}=await import('../src/refine-log.mjs');
 const forest=[29,90,67],yellow=[240,200,40];
 assert.deepEqual(leadColour({bg:forest,accent:yellow}),forest,'a clear colour ground leads');
 assert.deepEqual(leadColour({bg:[255,255,255],accent:yellow}),yellow);
 assert.deepEqual(leadColour({bg:[243,241,234],accent:yellow}),yellow,'a paper tint does not lead');
 const deal={structures:[{label:'A',key:'left+stacked',accent:{family:'red'}}]};
 const w=historyWarnings([{label:'A',hero:'left+stacked',bg:forest,accent:[220,40,30]}],[{project:'/p/other',page:'fintech',bg:[31,74,59]}],'/p/me',deal);
 assert.deepEqual(w.map(x=>x.id),['deal-accent','repeat-accent'],'a green ground with a red button reads as green');
});

test('deal: colour families stay within what fits the tone', async () => {
 const {toneColours}=await import('../src/refine-log.mjs');
 const lib=JSON.parse(await fs.readFile(new URL('../data/type-pairs.json',import.meta.url),'utf8'));
 for(const tone of ['calm','warm','technical'])for(let seed=0;seed<40;seed++){
  const surf=['white','brand','white'],acc=toneColours(lib,lib.tones[tone],surf,[],'/p/a',{seed});
  assert.equal(new Set(acc).size,3);
  assert.ok(acc.every(f=>lib.tones[tone].accents.includes(f)),`${tone} keeps to its families`);
  assert.ok(lib.tones[tone].brandGround.includes(acc[1]),`${tone} brand ground in a suitable family`);
 }
 assert.ok(!lib.tones.calm.brandGround.includes('red')&&!lib.tones.warm.brandGround.includes('pink'),'no full red or magenta ground on calm or warm pages');
 for(let seed=0;seed<20;seed++)assert.notEqual(toneColours(lib,null,['brand','white','white'],[],'/p/a',{seed})[0],'ink','a brand ground needs a hue');
});

test('deal: colour families lean towards what human sites of the kind use', async () => {
 const {dealAccents,humanColours}=await import('../src/refine-log.mjs');
 const fams=['blue','teal','green','brown'],weights={blue:.5,teal:.2,green:.1};
 const count=w=>{const c={};for(let seed=0;seed<400;seed++){const f=dealAccents(fams,[],'/p/a',{n:1,seed,weights:w})[0];c[f]=(c[f]||0)+1;}return c;};
 const flat=count(null),lean=count(weights);
 assert.ok(lean.blue>flat.blue&&(lean.brown||0)<flat.brown,'common families come up more, unused ones less');
 assert.ok((lean.brown||0)>0,'a family human sites rarely use still comes up now and then');
 const recent=[{project:'/p/b',accent:[30,90,200]}];
 for(let seed=0;seed<20;seed++)assert.notEqual(dealAccents(fams,recent,'/p/a',{n:1,seed,weights})[0],'blue','a family used recently still waits its turn');
 const ko=await humanColours('software','ko'),any=await humanColours('software');
 assert.ok(ko&&any&&ko!==any,'Korean pages use the Korean figures when enough sites were measured');
});

test('deal: the tone narrows grounds, materials and faces', async () => {
 const {tailoredSurface,dealDirections}=await import('../src/refine-log.mjs');
 for(let seed=0;seed<40;seed++)for(const tone of ['calm','warm'])assert.notEqual(tailoredSurface(seed,{kind:'public',tone}),'dark','no dark ground on a calm or warm page');
 assert.ok(Array.from({length:40},(_,seed)=>tailoredSurface(seed,{kind:'media',tone:'bold'})).includes('dark'));
 assert.ok(!Array.from({length:40},(_,seed)=>tailoredSurface(seed,{kind:'software',tone:'technical'})).includes('dark'),'software stays light');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-tone-'));
 const d=await dealDirections(path.join(dir,'dirs'),{log:path.join(dir,'log.json'),seed:3,kind:'service',tone:'calm',lang:'ja'});
 assert.equal(d.schemaVersion,7);assert.equal(d.tone,'calm');assert.ok(d.toneBrief);
 assert.ok(d.structures[2].material.ground!=='dark','no dark material on a calm page when a fitting one exists');
 assert.ok(d.avoidFaces.includes('Dela Gothic One'),'faces that fight a calm page are listed to avoid');
 await assert.rejects(dealDirections(path.join(dir,'x'),{tone:'cosy'}),/--tone must be one of/);
});

test('a trade draws the familiar direction from sites of that trade in the page\'s country',async()=>{
 const {dealDirections,humanTrade}=await import('../src/refine-log.mjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-trade-')),log=path.join(dir,'none.json');
 const genre={trades:['inn','salon'],entry:{country:'KR',sites:9,hero:{sites:8,share:{'below-fold':1}},colour:{sites:9,ground:{image:.8,light:.2},accent:{green:1}},type:{body:15,displayRatio:2.8,lineHeight:null,serifDisplay:.1}}};
 let green=0;
 for(const seed of Array.from({length:30},(_,i)=>i+1)){
  const d=await dealDirections(path.join(dir,'p'+seed,'dirs'),{log,seed,kind:'place',tone:'warm',lang:'ko',trade:'inn',genre});
  assert.equal(d.trade,'inn');assert.equal(d.tradeMeasured,true);
  assert.equal(d.structures[0].key,'below-fold');green+=d.structures[0].accent.family==='green';
  assert.deepEqual(d.structures[0].measured.type,genre.entry.type);assert.equal(d.structures[0].measured.country,'KR');
  assert.equal(d.structures[1].measured,undefined);
 }
 assert.ok(green>=12,`the trade's colour family leads the draw (${green} of 30)`);
 // Too few sites measured: the deal falls back to the page kind and says so.
 const f=await dealDirections(path.join(dir,'f','dirs'),{log,seed:3,kind:'place',lang:'ko',trade:'salon',genre:{trades:['inn','salon'],entry:null}});
 assert.equal(f.tradeMeasured,false);assert.equal(f.structures[0].measured,undefined);
 await assert.rejects(dealDirections(path.join(dir,'x','dirs'),{log,kind:'place',lang:'ko',trade:'bank',genre}),/--trade must be one of/);
 // The shipped data: Japanese inns are measured, and an English page has no trade figures.
 assert.ok((await humanTrade('inn','ja')).entry.sites>=8);assert.equal((await humanTrade('inn','en')).entry,null);
});

test('one seed gives one deal, so a trade benchmark compares like with like', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'uir-seed-')),log=path.join(tmp,'log.json');
 const keys=d=>d.structures.map(s=>s.key+'/'+(s.accent?.family??s.surface?.key??s.material?.slug));
 const a=await dealDirections(path.join(tmp,'a'),{log,seed:7,kind:'place',trade:'inn',lang:'ja'});
 const b=await dealDirections(path.join(tmp,'b'),{log,seed:7,kind:'place',trade:'inn',lang:'ja'});
 assert.deepEqual(keys(a),keys(b));
 assert.equal(a.structures[0].measured.trade,'inn');
 // A trade whose hero shares lean wholly one way decides A's structure, whatever the kind would have drawn.
 const genre={trades:['inn'],entry:{country:'JP',sites:9,hero:{sites:9,share:{'left+media':1}},colour:null,type:{}}};
 const c=await dealDirections(path.join(tmp,'c'),{log,seed:7,kind:'place',trade:'inn',lang:'ja',genre});
 assert.equal(c.structures[0].key,'left+media');
});
