import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {TASKS,tasksFor,wordsPattern,hrefKey,sameHref,compareTasks,cost,recordTasks,checkTasks,addProjectTask,readProjectTasks,removeProjectTask} from '../src/tasks.mjs';

const run=promisify(execFile),CLI=path.resolve('bin/ui-refiner.mjs');

test('tasksFor: the family’s tasks, then the project’s own; wordsPattern keeps words literal', () => {
 assert.deepEqual(tasksFor('care').map(t=>t.id),['hours','phone','booking','location','parking','contact']);
 assert.deepEqual(tasksFor('creative').map(t=>t.id),['contact','works']);
 const own=tasksFor('shop',[{id:'gift',goal:'Find gift wrapping',answer:'선물\\s*포장'},{id:'products',goal:'dup'}]);
 assert.equal(own.at(-1).id,'gift');assert.equal(own.at(-1).source,'project');
 assert.equal(own.filter(t=>t.id==='products').length,1,'a project task cannot replace a family task by id');
 assert.equal(wordsPattern('土曜 | 토요일 |(a.m.)'),'土曜|토요일|\\(a\\.m\\.\\)');
 assert.equal(wordsPattern(''),null);
 for(const t of Object.values(TASKS))for(const k of ['answer','need','href','via'])if(t[k])new RegExp(t[k],'i');
});

test('hrefKey and sameHref: the same page on the live site and in a local copy, compared from the end', () => {
 const k=(h,b)=>hrefKey(h,b);
 assert.ok(sameHref(k('http://hanoka.com/default/room/00.php?top=2&sub=4','http://hanoka.com/default/'),k('/default/room/00.php?top=2&sub=4','file:///F:/work/hanoka/index.html')));
 assert.ok(!sameHref(k('/default/room/00.php?top=2&sub=4','http://h.example/'),k('/default/room/00.php?top=2&sub=5','http://h.example/')));
 assert.ok(sameHref(k('contact.html','https://a.example/'),k('./contact.html','file:///C:/x/index.html')));
 assert.ok(!sameHref(k('https://s.example/customer/inquiries/new','https://s.example/'),k('https://s.example/customer/signup/new','https://s.example/')),'two pages both ending in /new');
 assert.equal(k('https://a.example/about/index.html','https://a.example/'),'about');
 assert.ok(sameHref(k('/','https://a.example/'),k('https://a.example/','https://a.example/')));
});

test('compareTasks: lost fails; more clicks or a deeper scroll is for review; tasks the original did not serve are skipped', () => {
 const rec={tasks:[
  {id:'hours',goal:'h',served:true,mobile:{how:'page',clicks:0,screens:1},desktop:{how:'page',clicks:0,screens:1}},
  {id:'booking',goal:'b',served:true,mobile:{how:'link',clicks:1,screens:0,key:'reservation/01.php'},desktop:{how:'link',clicks:1,screens:0}},
  {id:'location',goal:'l',served:true,mobile:{how:'page',clicks:0,screens:1},desktop:null},
  {id:'phone',goal:'p',served:true,mobile:{how:'page',clicks:0,screens:.5}},
  {id:'parking',goal:'k',served:false,mobile:null,desktop:null}
 ]};
 const now={hours:{mobile:{how:'page',clicks:0,screens:1.8},desktop:{how:'page',clicks:0,screens:.2}},
  booking:{mobile:{how:'link',clicks:2,screens:0},desktop:{how:'link',clicks:1,screens:0}},
  location:{mobile:{how:'page',clicks:0,screens:4.5}},phone:{mobile:null}};
 const r=compareTasks(rec,now);
 assert.deepEqual(r.rows.map(t=>[t.id,t.status]),[['hours','kept'],['booking','slower'],['location','deeper'],['phone','lost']]);
 assert.equal(r.ok,false);assert.deepEqual(r.lost.map(t=>t.id),['phone']);assert.deepEqual(r.review.map(t=>t.id),['booking','location']);
 assert.deepEqual(r.skipped,['parking']);
 assert.equal(cost({clicks:1,screens:.5}),2.5);assert.equal(cost(null),Infinity);
});

test('project tasks: added with the person’s words, replaced by id, removed', async () => {
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-tasks-'));
 await assert.rejects(addProjectTask(dir,{id:'Sat',goal:'x',answer:'y'}),/lowercase/);
 await assert.rejects(addProjectTask(dir,{id:'sat',answer:'y'}),/--goal/);
 await assert.rejects(addProjectTask(dir,{id:'sat',goal:'x'}),/--answer|--via/);
 await addProjectTask(dir,{id:'saturday',goal:'Is it open on Saturday',answer:'토요일|土曜'});
 await addProjectTask(dir,{id:'saturday',goal:'Open on Saturday?',answer:'토요일|土曜',via:'진료 안내'});
 const t=await readProjectTasks(dir);
 assert.equal(t.length,1);assert.equal(t[0].goal,'Open on Saturday?');assert.equal(t[0].via,'진료 안내');
 assert.equal(await removeProjectTask(dir,'saturday'),true);assert.equal(await removeProjectTask(dir,'saturday'),false);
 await fs.rm(dir,{recursive:true,force:true});
});

test('record and check: answers on the page and one link away, at both widths; a redesign that drops them fails', {timeout:240000}, async () => {
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'uir-tasks-e2e-'));
 const head='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px sans-serif}.tall{height:2400px}@media(max-width:600px){nav .more{display:none}}</style>';
 await fs.mkdir(path.join(dir,'orig'));await fs.mkdir(path.join(dir,'new'));
 await fs.writeFile(path.join(dir,'orig','index.html'),`${head}<header><nav><a href="guide.html" class="more">진료안내</a> <a href="reserve.html">온라인 예약</a></nav></header>
<main><h1>푸른치과의원</h1><p>치아 건강을 지키는 동네 치과입니다. 임플란트, 교정, 스케일링 진료를 합니다.</p><div class="tall"></div>
<p>오시는 길: 서울특별시 강남구 테헤란로 123</p><p>대표전화 <a href="tel:02-000-0000">02-000-0000</a></p><p>주차는 건물 지하 주차장을 이용하세요</p></main></html>`);
 await fs.writeFile(path.join(dir,'orig','guide.html'),`${head}<h1>진료안내</h1><p>진료시간 평일 09:30 - 18:30, 토요일 09:30 - 14:00</p></html>`);
 await fs.writeFile(path.join(dir,'orig','reserve.html'),`${head}<h1>예약</h1><form action="/reserve"><input name="name"><input name="phone"><input type="date" name="day"><textarea name="memo"></textarea><button>예약 신청</button></form></html>`);
 // The redesign keeps the booking link and the address, puts the hours on the page, and drops the phone and parking.
 await fs.writeFile(path.join(dir,'new','index.html'),`${head}<header><a href="reserve.html">예약하기</a></header>
<main><h1>푸른치과의원</h1><section><h2>진료시간</h2><p>진료시간 평일 09:30 - 18:30, 토요일 09:30 - 14:00</p></section><p>치아 건강을 지키는 동네 치과입니다. 임플란트와 교정 진료.</p>
<div class="tall"></div><div class="tall"></div><p>서울특별시 강남구 테헤란로 123</p></main></html>`);
 const rec=await recordTasks(path.join(dir,'orig','index.html'),{out:path.join(dir,'tasks.json'),trade:'care'});
 const by=Object.fromEntries(rec.tasks.map(t=>[t.id,t]));
 assert.equal(rec.family,'care');assert.equal(rec.familyFrom,'given');
 assert.equal(by.hours.desktop.how,'link');assert.equal(by.hours.desktop.clicks,1);
 assert.equal(by.hours.mobile.clicks,2,'on a phone the guide link is behind the menu');
 assert.equal(by.booking.desktop.how,'page','the booking link itself is the way in');assert.ok(sameHref(by.booking.desktop.key,'reserve.html'));
 assert.equal(by.phone.mobile.how,'page');assert.ok(by.phone.mobile.screens>2);
 assert.ok(by.parking.served);assert.ok(by.location.served);
 const chk=await checkTasks(path.join(dir,'new','index.html'),{from:path.join(dir,'tasks.json')});
 const st=Object.fromEntries(chk.rows.map(t=>[t.id,t.status]));
 assert.equal(st.hours,'kept');assert.equal(st.booking,'kept');
 assert.equal(st.phone,'lost');assert.equal(st.parking,'lost');
 assert.equal(st.location,'deeper');
 assert.equal(chk.ok,false);
 // The CLI: project tasks come from .ui-refiner/tasks.json beside the page.
 const env={...process.env,UI_REFINER_HOME:path.join(dir,'home')};
 await fs.mkdir(path.join(dir,'.git'));
 await run(process.execPath,[CLI,'tasks','add','saturday','--goal','Open on Saturday?','--answer','토요일','--via','진료안내'],{cwd:dir,env});
 const out=await run(process.execPath,[CLI,'tasks','record',path.join(dir,'orig','index.html'),'--trade','care','--out',path.join(dir,'t2.json')],{cwd:dir,env});
 assert.match(out.stdout,/\[TASK\] saturday: Open on Saturday\? — phone 2 clicks .*\(project\)/);
 const bad=await run(process.execPath,[CLI,'tasks','check',path.join(dir,'new','index.html'),'--from',path.join(dir,'t2.json')],{cwd:dir,env}).catch(e=>e);
 assert.equal(bad.code,1);assert.match(bad.stdout,/\[LOST\] phone/);assert.match(bad.stdout,/\[KEPT\] saturday/);assert.match(bad.stdout,/\[FAIL\] 3 task/);
 await fs.rm(dir,{recursive:true,force:true});
});
