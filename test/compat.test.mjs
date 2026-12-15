// The 1.x compatibility contract (docs/COMPATIBILITY.md). A failure here means a change removes or renames something
// that scripts and agents rely on: keep it, or make it part of 2.0 and update the contract with the release notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {AXES} from '../src/evaluate.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const bin=path.join(root,'bin/ui-refiner.mjs');
const run=async(args,opts={})=>{try{const {stdout,stderr}=await promisify(execFile)(process.execPath,[bin,...args],{cwd:opts.cwd||root,maxBuffer:64<<20,env:{...process.env,UI_REFINER_HOME:opts.home||process.env.UI_REFINER_HOME}});return {code:0,stdout,stderr};}
 catch(e){return {code:e.code,stdout:e.stdout,stderr:e.stderr};}};

export const COMMANDS=['scan','evaluate','responsive','stress','similarity','keep record','keep check','tasks record','tasks check','tasks add','tasks remove',
 'theme list','theme recommend','theme starter','directions','directions deal','directions record','directions verify','system extract','system check','photos',
 'memory show','memory approve|reject','memory retire','prefer add','prefer remove','prefer list','prefer suggest','allow add','allow remove','allow list',
 'init','check','review packet','review validate','guidance','rules','guide','preserve record','export','baseline create','visual candidate','visual approve','upstream check','doctor'];
// Flags as `ui-refiner help` shows them for each command.
export const FLAGS={
 scan:['--out','--lang','--locale','--source','--compare','--no-compare','--json'],
 evaluate:['--original','--trade','--out','--json'],
 responsive:['--compare','--out','--json'],
 stress:['--out','--lang','--json'],
 similarity:['--out','--theme','--variant','--trade','--country','--lang','--json'],
 'keep record':['--out'],'keep check':['--from','--json'],
 'tasks record':['--trade','--out'],'tasks check':['--from','--json'],'tasks add':['--goal','--answer','--via'],
 'theme list':['--json'],'theme recommend':['--trade','--json'],'theme starter':['--out','--brand','--face','--lang','--variant','--json'],
 'directions deal':['--kind','--trade','--tone','--lang','--no-photo','--log','--seed','--json'],'directions record':['--pick','--page','--said','--log'],
 'directions verify':['--pick','--json'],'system extract':['--dir','--json'],'system check':['--system','--json'],
 photos:['--out','--count','--orientation','--lang','--page','--no-optimise','--json'],
 'memory approve|reject':['--said','--reason'],'allow add':['--reason','--file'],
 check:['--config','--url','--changed-only','--base','--format'],doctor:['--config'],guidance:['--query','--limit','--json']
};
export const FIELDS={
 scan:['schemaVersion','tool','advisory','blocking','url','scannedAt','lang','langSource','locale','aiLook','quality','views'],
 aiLook:['score','band','verdict','signals','breakdown'],
 evaluation:['schemaVersion','tool','evaluated','target','original','family','ok','axes'],
 axis:['id','status','notes','measures'],
 keep:['schemaVersion','recorded','target','url','links','forms','fields','facts','brand'],
 keepCheck:['target','links','forms','fields','validation','facts','added','brand','ok'],
 tasks:['version','target','family','tasks'],
 responsive:['target','compare','ok','issues','switches'],
 similarity:['schemaVersion','tool','advisory','pages','pairs','themes','places']
};
const has=(obj,keys,what)=>{for(const k of keys)assert.ok(Object.hasOwn(obj,k),`${what} lost the field ${k}`);};

test('every 1.x command and its flags are still in the help',async()=>{
 const {code,stdout}=await run(['help']);assert.equal(code,0);
 const lines=stdout.split('\n');
 for(const c of COMMANDS)assert.ok(lines.some(l=>l.includes(`ui-refiner ${c} `)||l.trimEnd().endsWith(`ui-refiner ${c}`)||l.includes(`| ${c} `)||l.includes(`| ui-refiner ${c}`)),`help no longer lists "${c}"`);
 for(const [c,flags] of Object.entries(FLAGS)){
  const line=lines.find(l=>l.includes(`ui-refiner ${c} `)&&flags.every(f=>l.includes(f)))||lines.filter(l=>l.includes(`ui-refiner ${c} `)).join(' ');
  for(const f of flags)assert.ok(line.includes(f),`help for "${c}" no longer shows ${f}`);
 }
 assert.match(stdout,/Exit 0: .*1: findings, 2: .*3: scoped pass/);
});

test('every 1.x flag is still accepted by the parser',async()=>{
 const src=await fs.readFile(path.join(root,'src/cli.mjs'),'utf8');
 const accepted=new Set([...src.matchAll(/'(--[a-z-]+)'/g)].map(m=>m[1]));
 for(const f of new Set(Object.values(FLAGS).flat()))assert.ok(accepted.has(f),`the parser no longer accepts ${f}`);
});

test('exit codes: 0 for help, 2 for an unknown flag, command or missing page',async()=>{
 assert.equal((await run(['help'])).code,0);
 const bad=await run(['scan','x.html','--no-such-flag']);assert.equal(bad.code,2);assert.match(bad.stderr,/Unknown flag --no-such-flag/);
 assert.equal((await run(['no-such-command'])).code,2);
 assert.equal((await run(['evaluate',path.join(os.tmpdir(),'ui-refiner-no-such-page.html'),'--out',path.join(os.tmpdir(),'uir-compat-missing')])).code,2);
});

test('the docs list the same commands and JSON fields as this test',async()=>{
 const doc=await fs.readFile(path.join(root,'docs/COMPATIBILITY.md'),'utf8');
 for(const c of COMMANDS.flatMap(c=>c.includes('|')?c.split(' ')[1].split('|').map(v=>c.split(' ')[0]+' '+v):[c]))assert.ok(doc.includes('`'+c+'`'),`docs/COMPATIBILITY.md does not list ${c}`);
 for(const keys of Object.values(FIELDS))for(const k of keys)assert.ok(doc.includes('`'+k+'`'),`docs/COMPATIBILITY.md does not list the field ${k}`);
 for(const a of AXES)assert.ok(doc.includes('`'+a+'`'),`docs/COMPATIBILITY.md does not list the axis ${a}`);
});

test('scan, evaluate and the files they write keep their JSON fields',{timeout:300000},async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-compat-'));
 try{
  const page=path.join(dir,'index.html');
  await fs.writeFile(page,'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>동네 빵집</title></head><body><header><a href="/">빵집</a><nav><a href="/menu">메뉴</a><a href="tel:02-123-4567">전화</a></nav></header><main><h1>매일 아침 굽는 빵</h1><p>영업시간 08:00–20:00, 월요일 휴무.</p><form action="/order"><label>이름 <input name="n" required></label><button>주문</button></form></main><footer>서울시 마포구 1-2</footer></body></html>');
  const scan=await run(['scan',page,'--out',path.join(dir,'scan'),'--json'],{cwd:dir,home:dir});
  assert.equal(scan.code,0,scan.stderr);
  const s=JSON.parse(scan.stdout);has(s,FIELDS.scan,'scan --json');has(s.aiLook,FIELDS.aiLook,'scan aiLook');assert.equal(s.schemaVersion,1);
  for(const f of ['scan.json','DESIGN_REVIEW.md','scan-desktop.png','scan-mobile.png'])await fs.access(path.join(dir,'scan',f));
  const ev=await run(['evaluate',page,'--original',page,'--out',path.join(dir,'ev'),'--json'],{cwd:dir,home:dir});
  assert.equal(ev.code,0,ev.stderr);
  const e=JSON.parse(ev.stdout);has(e,FIELDS.evaluation,'evaluate --json');assert.equal(e.schemaVersion,1);
  assert.deepEqual(e.axes.map(a=>a.id),AXES);
  for(const a of e.axes){has(a,FIELDS.axis,`axis ${a.id}`);assert.ok(['good','review','problem','not measured'].includes(a.status),a.status);}
  for(const f of ['evaluation.json','EVALUATION.md'])await fs.access(path.join(dir,'ev',f));
  const read=async f=>JSON.parse(await fs.readFile(path.join(dir,'ev',f),'utf8'));
  has(await read('keep.json'),FIELDS.keep,'keep record');
  has(await read('ui-refiner-keep-check.json'),FIELDS.keepCheck,'keep check');
  has(await read('tasks.json'),FIELDS.tasks,'tasks record');
  has(await read('responsive/responsive.json'),FIELDS.responsive,'responsive');
  const sim=await read('similarity/similarity.json');has(sim,FIELDS.similarity,'similarity');assert.equal(sim.schemaVersion,1);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
