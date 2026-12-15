import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {findProject,addDecision,retireDecision,readMemory,recordBrand,addHistory,rejectedPrefs,approvedValue,validateDecision} from '../src/memory.mjs';
import {rankThemes} from '../src/theme-recommend.mjs';

const tmp=prefix=>fs.mkdtemp(path.join(os.tmpdir(),prefix));

test('memory: found above a page up to the repository root, never in the global ~/.ui-refiner', async () => {
 const root=await tmp('uir-mem-'),site=path.join(root,'site','pages');
 await fs.mkdir(site,{recursive:true});await fs.mkdir(path.join(root,'.git'));
 assert.equal(findProject(path.join(site,'index.html')),site,'with no memory yet, the page\'s folder');
 await fs.mkdir(path.join(root,'.ui-refiner'));
 assert.equal(findProject(path.join(site,'index.html')),root,'the nearest .ui-refiner/ above the page');
 assert.equal(findProject('https://example.com/',site),root,'a URL starts from the working directory');
 // The refine log's home is a .ui-refiner folder too; it is not a project's memory.
 const home=await tmp('uir-home-'),inside=path.join(home,'work');await fs.mkdir(inside);
 const before=process.env.UI_REFINER_HOME;process.env.UI_REFINER_HOME=path.join(home,'.ui-refiner');await fs.mkdir(process.env.UI_REFINER_HOME);
 try{assert.equal(findProject(null,inside),inside);}finally{if(before===undefined)delete process.env.UI_REFINER_HOME;else process.env.UI_REFINER_HOME=before;}
});

test('memory: approvals and rejections need the person\'s words; one ends the other; entries are retired, not deleted', async () => {
 const root=await tmp('uir-mem-');
 await assert.rejects(addDecision(root,{verdict:'reject',axis:'theme',value:'care-white',themes:['care-white']}),/requires --said/);
 assert.throws(()=>validateDecision('theme','care-blue',{themes:['care-white']}),/Unknown theme care-blue/);
 assert.throws(()=>validateDecision('colour','green'),/hex value/);
 assert.equal(validateDecision('colour','0B5CAB'),'#0b5cab');
 assert.throws(()=>validateDecision('mood','calm'),/axis must be one of theme, colour, hero/);
 await addDecision(root,{verdict:'reject',axis:'theme',value:'care-white',said:'너무 차가워 보여요',themes:['care-white','care-corporate']});
 await addDecision(root,{verdict:'approve',axis:'colour',value:'#1f6f4a',said:'로고 초록 그대로',reason:'logo file'});
 let m=await readMemory(root);
 assert.deepEqual(m.rejected.map(e=>[e.axis,e.value,e.said]),[['theme','care-white','너무 차가워 보여요']]);
 assert.equal(approvedValue(m,'colour'),'#1f6f4a');assert.equal(m.approved[0].reason,'logo file');
 const r=await addDecision(root,{verdict:'approve',axis:'theme',value:'care-white',said:'다시 보니 괜찮네요',themes:['care-white']});
 assert.equal(r.ended,1,'approving a rejected theme ends the rejection');
 m=await readMemory(root);
 assert.equal(m.rejected.length,0);assert.equal(m.retired,1);
 const raw=JSON.parse(await fs.readFile(path.join(root,'.ui-refiner','rejected-patterns.json'),'utf8'));
 assert.equal(raw.entries[0].status,'retired','kept in the file with its date');
 assert.deepEqual(await retireDecision(root,{axis:'colour',value:'#1F6F4A'}),{retired:1});
 assert.equal(approvedValue(await readMemory(root),'colour'),null);
});

test('memory: brand facts and history are written by the tool; rejections become deal preferences', async () => {
 const root=await tmp('uir-mem-');
 const file=await recordBrand(root,{target:'https://clinic.example/',brand:{desktop:{logo:{kind:'img',file:'logo.png',name:'하늘치과',ratio:4},colours:[{colour:'#0b5cab',share:.6}],faces:['Pretendard'],actions:{book:['예약']}},mobile:{actions:{call:['전화']}}}});
 const brand=JSON.parse(await fs.readFile(file,'utf8'));
 assert.equal(brand.colour,'#0b5cab');assert.deepEqual(brand.actions,{desktop:{book:['예약']},mobile:{call:['전화']}});
 assert.equal(await recordBrand(root,{target:'x',brand:null}),null);
 for(let i=0;i<3;i++)await addHistory(root,'keep-check',{ok:i!==1});
 const m=await readMemory(root,{history:2});
 assert.equal(m.history.length,2);assert.equal(m.history.at(-1).command,'keep-check');
 // Runs in the same millisecond each keep their own record, in order.
 assert.deepEqual((await readMemory(root)).history.map(h=>h.ok),[true,false,true]);
 await addDecision(root,{verdict:'reject',axis:'hero',value:'full-bleed',said:'화면 가득 사진은 싫어요'});
 await addDecision(root,{verdict:'reject',axis:'theme',value:'care-white',said:'차가워요',themes:['care-white']});
 assert.deepEqual(rejectedPrefs(await readMemory(root)).map(p=>[p.axis,p.value,p.source]),[['hero','full-bleed','project']],'themes are not a deal axis');
});

test('memory: theme recommend leaves out a turned-down theme and puts an approved one first', () => {
 const profile=(id,photos)=>({id,family:'care',archetype:'white quiet',country:'KR',sites:40,trades:{dental:.5},familyTrades:{dental:.4},material:{photos,textLen:[500,1000,2000,3500,5500],navCount:[0,2,7,9,12]},ground:'#ffffff'});
 const profiles=[profile('care-white',[0,3,4,11,22]),profile('care-corporate',[3,7,11,24,35])];
 const lex={family:{classes:['care'],bias:[0],weights:{}},trade:{classes:['dental'],bias:[0],weights:{}}};
 const page={text:'치과',row:{photos:4,textLen:1800,navCount:7},brand:{colours:[],actions:{}}};
 const at={date:'2026-12-13',status:'active'};
 const r=rankThemes(page,profiles,lex,{memory:{rejected:[{axis:'theme',value:'care-white',said:'차가워요',...at}],approved:[]}});
 assert.deepEqual(r.recommended.map(t=>t.theme),['care-corporate']);
 assert.equal(r.others[0].reason,'turned down for this project on 2026-12-13: “차가워요”');
 const a=rankThemes(page,profiles,lex,{memory:{rejected:[],approved:[{axis:'theme',value:'care-corporate',said:'이걸로 가요',...at}]}});
 assert.equal(a.recommended[0].theme,'care-corporate');
 assert.equal(a.recommended[0].reasons[0],'approved for this project on 2026-12-13: “이걸로 가요”');
});

test('memory: the CLI records, shows and feeds theme starter and directions deal', async () => {
 const dir=await tmp('uir-mem-cli-'),home=await tmp('uir-mem-home-'),bin=path.resolve('bin/ui-refiner.mjs');
 const run=(...a)=>execFileSync(process.execPath,[bin,...a],{cwd:dir,encoding:'utf8',env:{...process.env,UI_REFINER_HOME:home}});
 assert.match(run('memory','show'),/none yet/);
 assert.match(run('memory','approve','colour','#1f6f4a','--said','로고 초록 그대로'),/approved colour #1f6f4a — “로고 초록 그대로”/);
 assert.match(run('memory','reject','theme','care-corporate','--said','너무 북적여요'),/turned down theme care-corporate/);
 assert.match(run('memory','reject','hero','full-bleed','--said','화면 가득 사진은 싫어요'),/turned down hero full-bleed/);
 assert.throws(()=>run('memory','reject','theme','care-blue','--said','x'),/Unknown theme care-blue/);
 const show=run('memory','show');
 assert.match(show,/\[APPROVED\] colour #1f6f4a/);assert.match(show,/\[TURNED DOWN\] theme care-corporate/);assert.match(show,/\[BRAND\] not recorded/);
 // theme starter takes the approved colour when --brand is left out, and warns about a turned-down theme.
 const starter=run('theme','starter','care-corporate','--out','theme');
 assert.match(starter,/\[MEMORY\] brand colour #1f6f4a approved for this project/);
 assert.match(starter,/\[WARN\] care-corporate was turned down for this project on \d{4}-\d\d-\d\d: “너무 북적여요”/);
 assert.match(await fs.readFile(path.join(dir,'theme','brand.css'),'utf8'),/#1f6f4a/);
 // directions deal leaves out the project's rejected hero structure.
 await fs.mkdir(path.join(dir,'refine-directions'));
 for(let seed=1;seed<=6;seed++){
  const deal=JSON.parse(run('directions','deal','refine-directions','--seed',String(seed),'--json'));
  assert.ok(!deal.structures.some(s=>s.key==='full-bleed'),`seed ${seed} dealt full-bleed`);
  assert.ok(deal.preferences.some(p=>p.axis==='hero'&&p.value==='full-bleed'));
 }
 const hist=await fs.readdir(path.join(dir,'.ui-refiner','history'));
 assert.ok(hist.some(f=>f.endsWith('-theme-starter.json')));
});
