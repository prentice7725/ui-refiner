import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {swapStack,languageSwap,listThemes,rootTokens,brandTokens,brandValues,photoSlots,contrast,parseHex,suggestFix,themeStarter,THEMES_DIR} from '../src/theme-starter.mjs';

const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

test('theme starter: the catalog lists every theme folder', async () => {
 const themes=await listThemes();
 const folders=(await fs.readdir(THEMES_DIR,{withFileTypes:true})).filter(d=>d.isDirectory()&&d.name!=='effects').map(d=>d.name).sort();
 assert.deepEqual(themes.map(t=>t.id).sort(),folders);
 assert.ok(themes.every(t=>t.sites>0&&t.basis.includes('·')));
});

test('theme starter: brand tokens are found and derived tokens keep the theme\'s steps', () => {
 const tokens=rootTokens(':root{ --ground:#ffffff; /* note */ --brand: #0055b8; --brand-deep: #00438f; --brand-soft: #e8f0fa; --text: "Pretendard", sans-serif; }\n.a{color:red}');
 assert.deepEqual(brandTokens(tokens),{main:'--brand',derived:['--brand-soft','--brand-deep']});
 const values=brandValues(tokens,'#c8102e');
 assert.equal(values['--brand'],'#c8102e');
 assert.ok(contrast(rgb(values['--brand-deep']),[255,255,255])>contrast(rgb('#c8102e'),[255,255,255]),'deep stays darker than the brand colour');
 assert.ok(contrast(rgb(values['--brand-soft']),[255,255,255])<1.25,'soft stays a pale tint');
 assert.equal(brandTokens(rootTokens(':root{--ground:#0a0a0a;--ink:#0a0a0a;}')),null);
 assert.equal(parseHex('#abc'),'#aabbcc');assert.equal(parseHex('0B5CAB'),'#0b5cab');assert.equal(parseHex('blue'),null);
});

test('theme starter: a theme moves to the other language by faces, line height and line breaking', async () => {
 assert.equal(swapStack('"Zen Old Mincho", "Yu Mincho", serif','ja','ko'),'"Noto Serif KR", "Nanum Myeongjo", serif');
 assert.equal(swapStack('"Inter", "Noto Sans JP", sans-serif','ja','ko'),'"Inter", "Pretendard", "Pretendard Variable", "Noto Sans KR", sans-serif');
 assert.equal(swapStack('"Cormorant Garamond", "Times New Roman", serif','ko','ja'),null,'a Latin-only stack is left alone');
 const swap=languageSwap({'--text':'"Pretendard", "Noto Sans KR", sans-serif','--leading':'1.7','--track':'-0.02em','--ink':'#111111'},'ko','ja');
 assert.deepEqual(swap.tokens,{'--text':'"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif','--leading':'1.85','--track':'0'});
 assert.match(swap.rules,/line-break: strict/);
 assert.equal(languageSwap({'--text':'"Pretendard", sans-serif'},'ko','ko'),null);
 assert.throws(()=>languageSwap({},'ko','fr'),/--lang takes ko or ja/);
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  for(const theme of await listThemes()){
   const own=(await themeStarter(theme.id,{out:tmp,render:false})).measuredIn,other=own==='ko'?'ja':'ko';
   assert.ok(['ko','ja'].includes(own),theme.id+': sample declares its language');
   assert.equal((await themeStarter(theme.id,{out:tmp,lang:own,render:false})).language,null);
   const r=await themeStarter(theme.id,{out:tmp,lang:other,render:false}),brand=await fs.readFile(path.join(tmp,'brand.css'),'utf8');
   assert.ok(r.language.tokens['--text']&&r.language.tokens['--leading'],theme.id+': text face and line height move');
   assert.ok(!Object.values(r.language.tokens).some(v=>(own==='ko'?/Pretendard|Noto Sans KR/:/Noto Sans JP|Hiragino|Yu Gothic/).test(v)),theme.id+': no face of the measured language is left');
   assert.ok(brand.includes(r.language.rules)&&(await fs.readFile(path.join(tmp,'STARTER.md'),'utf8')).includes('## Language: '+own+' → '+other));
  }
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: photograph slots carry section, ratio and size', () => {
 const slots=photoSlots('<!-- 2. Hero -->\n<img src="a.jpg" width="1920" height="1080" alt="공장" data-generated>\n<!-- 5. Doctor\n more -->\n<img src="b.jpg" width="1200" height="1600" alt="">\n<img src="logo.svg" alt="logo">');
 assert.deepEqual(slots,[{section:'Hero',width:1920,height:1080,ratio:'16:9',shows:'공장',generated:true},{section:'Doctor',width:1200,height:1600,ratio:'3:4',shows:'',generated:false}]);
});

test('theme starter: a fix is the nearest brand shade that passes, or ink on a brand fill', () => {
 const brandColours=['#ffd400'];
 const onWhite=suggestFix({colour:'#ffd400',on:'#ffffff',needs:4.5},{brandColours,ink:'#191c1f'});
 assert.ok(contrast(rgb(onWhite.use),[255,255,255])>=4.5);
 const text=suggestFix({colour:'#ffffff',on:'#ffd400',needs:4.5},{brandColours,ink:'#191c1f'});
 assert.equal(text.use,'#191c1f');
 assert.equal(suggestFix({colour:'#777777',on:'#888888',needs:4.5},{brandColours}),null);
});

test('theme starter: writes the theme, brand.css and STARTER.md for every theme, and no sample page or image', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  for(const theme of await listThemes()){
   const css=await fs.readFile(path.join(THEMES_DIR,theme.id,'theme.css'),'utf8'),hasColour=!!brandTokens(rootTokens(css));
   const out=path.join(tmp,theme.id);
   if(!hasColour){await assert.rejects(themeStarter(theme.id,{out,brand:'#c8102e',render:false}),/no colour of its own/);}
   const r=await themeStarter(theme.id,{out,brand:hasColour?'#c8102e':undefined,face:'SUIT',render:false});
   assert.deepEqual((await fs.readdir(out)).filter(f=>!f.startsWith('.')).sort(),['STARTER.md','brand.css','theme.css','theme.md']);
   assert.equal(await fs.readFile(path.join(out,'theme.css'),'utf8'),css,`${theme.id}: theme.css copied unchanged`);
   const brand=await fs.readFile(path.join(out,'brand.css'),'utf8'),doc=await fs.readFile(path.join(out,'STARTER.md'),'utf8');
   assert.match(brand,/--text: "SUIT", /);
   if(hasColour)assert.match(brand,/: #c8102e; \/\* theme: #[0-9a-f]{6} \*\//);
   assert.equal(r.literal,0,`${theme.id}: the theme colour is written only in the tokens`);
   assert.ok(r.photos.length>0&&doc.includes('## Photographs the theme needs'),`${theme.id}: photograph slots`);
   assert.ok(!/assets\/generated/.test(doc+brand),`${theme.id}: no generated image is carried`);
  }
  await assert.rejects(themeStarter('kr-nothing-here',{out:tmp}),/Unknown theme/);
  await assert.rejects(themeStarter('care-white',{out:tmp,brand:'green',render:false}),/hex colour/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: a pale brand colour is reported where it breaks contrast on the sample', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  const pale=await themeStarter('care-white',{out:tmp,brand:'#ffd400'});
  if(pale.contrast.skipped)return; // no browser on this machine
  assert.equal(pale.ok,false);
  assert.ok(pale.contrast.failures.some(f=>f.kind==='text'&&f.on==='#ffd400'&&f.fix.includes('ink')));
  assert.deepEqual(pale.contrast.widths,[1440,390]);
  assert.ok(pale.contrast.failures.every(f=>f.widths.length&&f.widths.every(w=>[1440,390].includes(w))));
  const dark=await themeStarter('care-white',{out:tmp,brand:'#0b5cab'});
  assert.equal(dark.ok,true);assert.ok(dark.contrast.checked>0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: --variant statement copies the stand-out variant and links it after theme.css', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  const themes=await listThemes(),withVariant=themes.filter(t=>t.variants.includes('statement')).map(t=>t.id).sort();
  assert.deepEqual(withVariant,['business-white','care-white','place-photo-quiet']);
  for(const id of withVariant){
   const out=path.join(tmp,id),r=await themeStarter(id,{out,variant:'statement',render:false});
   assert.equal(r.variant,'statement');
   assert.deepEqual((await fs.readdir(out)).filter(f=>!f.startsWith('.')).sort(),['STARTER.md','brand.css','statement.css','theme.css','theme.md']);
   assert.equal(await fs.readFile(path.join(out,'statement.css'),'utf8'),await fs.readFile(path.join(THEMES_DIR,id,'statement.css'),'utf8'));
   const doc=await fs.readFile(path.join(out,'STARTER.md'),'utf8');
   assert.ok(doc.indexOf('href="theme.css"')<doc.indexOf('href="statement.css"')&&doc.indexOf('href="statement.css"')<doc.indexOf('href="brand.css"'),`${id}: link order`);
   assert.match(doc,/## Stand-out variant/);
   // Without --variant the starter only mentions it.
   const plain=path.join(tmp,id+'-plain');await themeStarter(id,{out:plain,render:false});
   assert.ok(!(await fs.readdir(plain)).includes('statement.css'));
   assert.match(await fs.readFile(path.join(plain,'STARTER.md'),'utf8'),/--variant statement/);
   // The sample keeps the variant off unless the address asks for it.
   const sample=await fs.readFile(path.join(THEMES_DIR,id,'sample.html'),'utf8');
   assert.match(sample,/<link rel="stylesheet" href="statement.css" media="not all" data-variant>/);
   assert.match(sample,/get\('variant'\)==='statement'/);
  }
  await assert.rejects(themeStarter('creative-dark',{out:tmp,variant:'statement',render:false}),/has no statement variant\. Themes with one: place-photo-quiet, care-white, business-white/);
  await assert.rejects(themeStarter('care-white',{out:tmp,variant:'loud',render:false}),/--variant takes statement/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: a rerun replaces its own files but backs up the ones someone changed', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  const first=await themeStarter('care-white',{out:tmp,brand:'#0b5cab',render:false});
  assert.equal(first.backup,null);
  const again=await themeStarter('care-white',{out:tmp,brand:'#c8102e',render:false});
  assert.equal(again.backup,null,'untouched files are replaced without a backup');
  await fs.appendFile(path.join(tmp,'brand.css'),'/* client tweak */\n');
  const edited=await themeStarter('care-white',{out:tmp,brand:'#0b5cab',render:false});
  assert.deepEqual(edited.backup.files,['brand.css']);
  assert.match(await fs.readFile(path.join(edited.backup.dir,'brand.css'),'utf8'),/client tweak/);
  assert.doesNotMatch(await fs.readFile(path.join(tmp,'brand.css'),'utf8'),/client tweak/);
  assert.match(await fs.readFile(path.join(tmp,'STARTER.md'),'utf8'),/copied to `\.backup\/.+\/` before being replaced: `brand\.css`/);
  assert.equal((await themeStarter('care-white',{out:tmp,brand:'#0b5cab',render:false})).backup,null,'the next run sees the new files as its own');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: a folder from an older version keeps files that differ from what would be written', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  await fs.writeFile(path.join(tmp,'theme.css'),await fs.readFile(path.join(THEMES_DIR,'care-white','theme.css')));
  await fs.writeFile(path.join(tmp,'brand.css'),':root{--brand:#123456}\n');
  const r=await themeStarter('care-white',{out:tmp,render:false});
  assert.deepEqual(r.backup.files,['brand.css'],'an identical theme.css is not backed up');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('theme starter: ok separates a failed, an unchecked and a needless contrast check', async () => {
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-starter-'));
 try{
  const skipped=await themeStarter('care-white',{out:tmp,brand:'#0b5cab',launch:async()=>{throw new Error('no browser');}});
  assert.equal(skipped.contrastStatus,'skipped');assert.equal(skipped.ok,null);
  const off=await themeStarter('care-white',{out:tmp,brand:'#0b5cab',render:false});
  assert.equal(off.contrastStatus,'not-run');assert.equal(off.ok,null);
  const plain=await themeStarter('care-white',{out:tmp,render:false});
  assert.equal(plain.contrastStatus,'not-needed');assert.equal(plain.ok,true);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
