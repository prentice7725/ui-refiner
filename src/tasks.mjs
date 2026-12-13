// User-task check: what a visitor comes to do (see the opening hours, call from a phone, start a booking, find the
// address, see the rooms or the products) is looked up on the original, with the clicks and the screens of scrolling
// it takes at 390 and 1440px, and checked again on the redesign. A redesign that keeps every link and fact can still
// bury the hours under a menu button or drop the booking entry from the first page.
// Tasks come from the trade family (guessed from the page's words, as `theme recommend` does) plus the project's own in
// .ui-refiner/tasks.json. A task the original does not serve is skipped. Only a task the original served and the
// redesign does not fails; more clicks or a deeper scroll are listed for review.
// The redesign is usually one page whose links lead to the client's other pages, which are not there locally: on the
// redesign the answer must be on the page, or a link must lead where the original's did (same path or the same words).
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {scanTarget} from './scan.mjs';
import {FAMILIES,familyOf} from './impression.mjs';
import {guessFamily,loadLexicon} from './trade-guess.mjs';

const TIME='\\d{1,2}\\s?[:：]\\s?\\d{2}|\\d{1,2}\\s?(?:시|時)|오전|오후|午前|午後|[AaPp]\\.?[Mm]\\b';
// Days count as hours too: "営業日：月～土", "평일 · 토요일".
const DAYS='[月火水木金土日](?:曜|\\s?[～〜~\\-・])|(?:월|화|수|목|금|토|일)요일|평일|주말|土日|祝日|mon(?:day)?|sat(?:urday)?';
const PHONE='(?:TEL|Tel|☎|전화|電話|대표\\s?번호|代表)\\s?[:：.]?\\s?\\(?0\\d{1,4}\\)?[\\s\\-(]?\\d{1,4}[\\s\\-)]?\\d{3,4}|\\b0\\d{1,3}-\\d{2,4}-\\d{4}\\b|\\b1[568]\\d{2}-\\d{4}\\b';
const DATE='\\d{4}\\s?[.\\-/年]\\s?\\d{1,2}|\\d{1,2}\\s?[.\\-/]\\s?\\d{1,2}\\s?[.)]|\\d{1,2}月\\s?\\d{1,2}日';
const PRICE='[₩¥$€£]\\s?\\d[\\d,]*|\\d[\\d,]{2,}\\s?(?:원|円|万円|만원)|(?:税込|税別|부가세)';
const ADDRESS='〒\\s?\\d{3}-?\\d{4}|(?:東京都|北海道|(?:京都|大阪)府|[一-龥]{2,3}県)[一-龥ぁ-んァ-ン]{2,}[市区町村郡]|(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*\\s?[가-힣]+(?:시|군|구)\\s?[가-힣0-9]+(?:로|길|동|읍|면)';
const MAP='google\\.[a-z.]+/maps|maps\\.google|goo\\.gl/maps|maps\\.app\\.goo\\.gl|map\\.naver|naver\\.me|map\\.kakao|kko\\.to|map\\.yahoo';
const BOOK='booking|reserv|yoyaku|onda\\.me|yanolja|goodchoice|yeogi|airbnb|jalan\\.net|travel\\.rakuten|ikyu|hotpepper|tablecheck|catchtable|epark|ddocdoc|modoodoc|reservia|airrsv|coubic|stores\\.jp/reserve';

/**
 * The tasks each trade family's visitors come for. answer: words that are the answer (with need: words that must be
 * in the same block), href: links (or embedded maps) that are the answer, via: words of a link or heading that leads
 * there. A task with no answer and no href is reached when a link or heading with its words is.
 */
export const TASKS={
 hours:{goal:'See the opening hours',answer:'(?:진료|영업|운영|접수|이용|상담|면회)[\\s·:：]{0,4}(?:\\d{1,2}\\s*)?시간|체크\\s?인|입실|チェックイン|(?:ご)?利用時間|診療時間|営業時間|受付時間|診療日|営業日|開館時間|休診日|定休日|opening hours|business hours|hours of operation',need:`${TIME}|${DAYS}`,
  via:'진료\\s*(?:안내|시간)|이용\\s*안내|영업\\s*시간|운영\\s*시간|診療案内|診療時間|営業時間|営業案内|ご利用案内|施設案内|hours',families:['care','place','public']},
 phone:{goal:'Call from a phone',href:'^tel:',answer:PHONE,viewports:['mobile'],families:['care','place','business','public','shop']},
 booking:{goal:'Start a booking',href:BOOK,form:'예약|予約|book|reserv',via:'예약|予約|book|reserv',families:['care','place']},
 location:{goal:'Find the address or a map',answer:ADDRESS,href:MAP,via:'오시는\\s*길|찾아\\s*오시는|위치|지도|약도|アクセス|地図|所在地|交通|location|access|directions|map',families:['care','place','business','public']},
 parking:{goal:'Find parking',answer:'주차|駐車|parking',via:'오시는\\s*길|찾아\\s*오시는|위치|アクセス|交通|access|location|주차|駐車',families:['care','place']},
 offer:{goal:'See the menu, rooms or prices',answer:null,via:'메뉴|객실|요금|가격|룸\\b|メニュー|客室|料金|プラン|お部屋|menu|rooms?\\b|price|plans?\\b',families:['place']},
 products:{goal:'Reach a product',answer:null,via:'상품|제품|쇼핑|商品|製品|オンラインショップ|shop|products|store',families:['shop']},
 shipping:{goal:'Find the delivery terms',answer:'배송비|배송\\s*(?:안내|기간|정보)|택배|送料|配送|お届け|shipping|delivery',via:'배송|이용\\s*안내|쇼핑\\s*가이드|ご利用ガイド|送料|配送|shipping|guide|faq',families:['shop']},
 about:{goal:'Learn who the company is',answer:'설립|창립|대표이사|대표자|設立|創業|代表取締役|資本金|established|founded',via:'회사\\s*소개|기업\\s*소개|회사\\s*개요|会社概要|会社案内|企業情報|私たちについて|about',families:['business']},
 services:{goal:'See what the company does',answer:null,via:'사업|서비스|솔루션|事業|業務|サービス|service|business|solution',families:['business']},
 contact:{goal:'Send a question',href:'^mailto:',answer:PHONE,form:true,via:'문의|상담|お問い合わせ|問合せ|お問合せ|ご相談|contact|inquiry',families:['care','business','public','creative','shop']},
 notices:{goal:'Read the latest notices',answer:'공지|お知らせ|新着情報|ニュース|notice|news',need:DATE,via:'공지|알림|소식|お知らせ|新着|ニュース|notice|news',families:['public']},
 works:{goal:'See the work',answer:null,via:'포트폴리오|작품|작업|프로젝트|갤러리|作品|実績|事例|ギャラリー|works?\\b|portfolio|projects|gallery',families:['creative']}
};
export const VIEWPORTS={mobile:{width:390,height:844},desktop:{width:1440,height:900}};

/** The default tasks of a family plus the project's own, in that order. */
export function tasksFor(family,projectTasks=[]){
 const base=Object.entries(TASKS).filter(([,t])=>t.families.includes(family)).map(([id,t])=>({id,...t,source:'family'}));
 return [...base,...projectTasks.filter(t=>t&&t.id&&!base.some(b=>b.id===t.id)).map(t=>({...t,source:'project'}))];
}

/** A person's words as a pattern: `|` separates alternatives, everything else is literal. */
export function wordsPattern(s){return String(s||'').split('|').map(w=>w.trim()).filter(Boolean).map(w=>w.replace(/[.*+?^${}()[\]\\]/g,'\\$&')).join('|')||null;}

/** In-page: where the task's answer is on this page, and which links lead toward it. Self-contained. */
export function locateTask({answer,need,href,via,form}){
 const rx=s=>s?new RegExp(s,'i'):null,A=rx(answer),N=rx(need),H=rx(href),V=rx(via);
 const vh=innerHeight,clean=t=>String(t||'').replace(/\s+/g,' ').trim();
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&+s.opacity>.05;};
 const where=el=>{const v=visible(el),r=el.getBoundingClientRect();
  const menu=!!el.closest('nav,header,[role="navigation"],[role="banner"],[class*="menu" i],[class*="drawer" i],[id*="menu" i]');
  return {visible:v,top:v?r.top+scrollY:null,screens:v?Math.max(0,Math.round((r.top+scrollY)/vh*10)/10):null,menu};};
 const textOf=el=>clean(el.textContent);
 const hits=[];
 if(H)for(const el of document.querySelectorAll('a[href],iframe[src],form[action]')){const v=el.getAttribute('href')||el.getAttribute('src')||el.getAttribute('action');if(H.test(v))hits.push({el,what:clean(el.innerText||el.getAttribute('title')||v).slice(0,60),href:v});}
 // A form a visitor fills in (a message box, or three fields or more); for a booking, one that says so.
 if(form)for(const f of document.querySelectorAll('form')){const n=f.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea').length;
  if((f.querySelector('textarea')||n>=3)&&(form===true||new RegExp(form,'i').test(clean(f.textContent)+' '+(f.getAttribute('action')||''))))hits.push({el:f,what:`form (${n} fields)`});}
 if(A){
  // The smallest blocks that hold the answer (and what it needs), so the place is the answer's, not the page's.
  const blocks=[...document.querySelectorAll('p,li,dd,dt,td,th,tr,dl,table,address,h1,h2,h3,h4,h5,h6,span,div,section,a')].filter(el=>{const t=textOf(el);return t.length<=1500&&A.test(t)&&(!N||N.test(t));});
  for(const el of blocks)if(!blocks.some(o=>o!==el&&el.contains(o)))hits.push({el,what:textOf(el).slice(0,60)});
 }
 if(!A&&!H&&!form&&V)for(const el of document.querySelectorAll('h1,h2,h3,h4'))if(V.test(textOf(el))&&textOf(el).length<=40)hits.push({el,what:textOf(el)});
 const found=hits.map(h=>({what:h.what,href:h.href??null,...where(h.el)})).sort((a,b)=>(b.visible-a.visible)||((a.top??0)-(b.top??0)));
 const name=a=>clean(a.innerText||a.textContent||a.getAttribute('aria-label')||a.getAttribute('title')||a.querySelector('img[alt]')?.getAttribute('alt'));
 const links=V?[...document.querySelectorAll('a[href]')].filter(a=>{const h=a.getAttribute('href');const t=name(a);return h&&!/^(#|javascript:|tel:|mailto:)/i.test(h)&&t&&t.length<=30&&V.test(t);})
  .map(a=>({text:name(a).slice(0,40),href:a.getAttribute('href'),abs:a.href,...where(a)})).sort((a,b)=>(b.visible-a.visible)||((a.top??0)-(b.top??0))):[];
 return {found:found.slice(0,3),links:links.slice(0,8)};
}

/** In-page: every link with its name and target, for matching the original's way in. Self-contained. */
export function listLinks(){
 const clean=t=>String(t||'').replace(/\s+/g,' ').trim();
 return [...document.querySelectorAll('a[href]')].map(a=>{const r=a.getBoundingClientRect(),s=getComputedStyle(a);
  return {text:clean(a.innerText||a.textContent||a.getAttribute('aria-label')||a.querySelector('img[alt]')?.getAttribute('alt')).slice(0,40),href:a.getAttribute('href'),abs:a.href,
   visible:r.width>1&&r.height>1&&s.visibility!=='hidden'&&+s.opacity>.05,top:r.top+scrollY,screens:Math.round((r.top+scrollY)/innerHeight*10)/10};});
}

/** A link's path and query without the site: compared from the end, the same page on the live site and in a local copy. */
export function hrefKey(href,base){
 try{const u=new URL(href,base);if(!/^(https?|file):$/.test(u.protocol))return String(href).toLowerCase();
  const segs=u.pathname.replace(/\/index\.html?$/i,'/').split('/').filter(Boolean).join('/');return `${segs}${u.search}`.toLowerCase();}
 catch{return String(href).toLowerCase();}
}
/** Two keys name the same page when their queries match and their paths end the same (the last two parts, or fewer). */
export function sameHref(a,b){
 if(a==null||b==null)return false;
 const split=k=>{const i=k.indexOf('?');return {segs:(i<0?k:k.slice(0,i)).split('/').filter(Boolean),q:i<0?'':k.slice(i)};};
 const x=split(a),y=split(b),n=Math.min(2,x.segs.length,y.segs.length);
 if(x.q!==y.q)return false;if(!n)return !x.segs.length&&!y.segs.length;
 return x.segs.slice(-n).join('/')===y.segs.slice(-n).join('/');
}

const settle=async page=>{await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});await page.evaluate(async()=>{await document.fonts?.ready;}).catch(()=>{});};

async function openAt(browser,url,viewport,timeoutMs){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await ctx.newPage();page.setDefaultTimeout(timeoutMs);
 await page.goto(url,{waitUntil:'load',timeout:timeoutMs});await settle(page);
 return {page,ctx};
}

const spec=t=>({answer:t.answer??null,need:t.need??null,href:t.href??null,via:t.via??null,form:t.form??null});
// Clicks to the answer: on the page and showing 0; behind a menu button, a tab or a fold 1; through a link one more.
const onPage=f=>({how:'page',clicks:f.visible?0:1,screens:f.screens??0,what:f.what});
// The way a visitor takes: of the answer on the page and a link toward it, the nearer, a click weighing two screens.
export const cost=w=>w?w.clicks*2+(w.screens??0):Infinity;
const nearer=(a,b)=>cost(b)<cost(a)?b:a;

/** Records where each task's answer is on the original (following its links one step where needed). */
export async function recordTasks(target,{out='ui-refiner-tasks.json',trade,projectTasks=[],timeoutMs=45000}={}){
 const url=scanTarget(target),browser=await launchBrowser({timeout:timeoutMs});
 try{
  const pages={};
  for(const [vp,size] of Object.entries(VIEWPORTS))pages[vp]=await openAt(browser,url,size,timeoutMs);
  let family,familyFrom;
  if(trade){family=FAMILIES[trade]?trade:familyOf(trade);familyFrom='given';}
  if(!family){const text=await pages.desktop.page.evaluate(()=>document.body.innerText);const g=guessFamily(text,(await loadLexicon()).family);family=g.ranked[0]?.name;familyFrom='the page’s words';}
  if(!family)throw new Error(`no trade family for ${target}; name one with --trade (${Object.keys(FAMILIES).join(', ')})`);
  const tasks=tasksFor(family,projectTasks),sub=new Map(),out_=[];
  // The original's other pages, read once each: does following this link reach the answer?
  const reaches=async(abs,t)=>{
   if(!/^https?:|^file:/.test(abs))return false;
   const key=abs.split('#')[0];
   if(!sub.has(key)){let r=null;try{const {page,ctx}=await openAt(browser,key,VIEWPORTS.desktop,timeoutMs);r={page,ctx};}catch{r=null;}sub.set(key,r);}
   const r=sub.get(key);if(!r)return false;
   if(!t.answer&&!t.href&&!t.form)return true;
   const l=await r.page.evaluate(locateTask,spec(t));return l.found.length>0;
  };
  for(const t of tasks){
   const row={id:t.id,goal:t.goal,source:t.source};
   for(const vp of t.viewports||Object.keys(VIEWPORTS)){
    const l=await pages[vp].page.evaluate(locateTask,spec(t));
    const page=l.found.length?onPage(l.found[0]):null;let via=null;
    for(const link of l.links.slice(0,4)){
     // Only the site's own pages: a link off the site (a map, a booking service) is an answer on the page already.
     if(new URL(link.abs).origin!==new URL(pages[vp].page.url()).origin)continue;
     if(await reaches(link.abs,t)){via={how:'link',clicks:link.visible?1:2,screens:link.screens??0,text:link.text,href:link.href,key:hrefKey(link.href,pages[vp].page.url())};break;}
    }
    row[vp]=page||via?nearer(page,via):null;
    // The link's page, kept even when the answer on the page is nearer: the redesign may keep only the link.
    if(row[vp]&&via)row[vp].key=via.key;
   }
   row.served=Object.keys(VIEWPORTS).some(vp=>row[vp]);
   out_.push(row);
  }
  for(const r of sub.values())await r?.ctx.close();
  const result={version:1,target,url,family,familyFrom,recorded:new Date().toISOString(),tasks:out_};
  await fs.writeFile(path.resolve(out),JSON.stringify(result,null,1)+'\n');
  return {...result,file:path.resolve(out)};
 }finally{await browser.close();}
}

/** Pure: each served task of the original against the redesign's page. Exported for tests. */
export function compareTasks(recorded,now){
 const rows=[];
 for(const t of recorded.tasks.filter(t=>t.served)){
  const row={id:t.id,goal:t.goal,source:t.source,views:{}};
  for(const vp of Object.keys(VIEWPORTS)){
   const was=t[vp];if(!was)continue;
   const is=now[t.id]?.[vp]??null;
   const v={was,is,status:!is?'lost':cost(is)<=cost(was)+1?'kept':is.clicks>was.clicks?'slower':'deeper'};
   row.views[vp]=v;
  }
  const st=Object.values(row.views).map(v=>v.status);
  row.status=st.includes('lost')?'lost':st.includes('slower')?'slower':st.includes('deeper')?'deeper':'kept';
  rows.push(row);
 }
 const lost=rows.filter(r=>r.status==='lost'),review=rows.filter(r=>r.status==='slower'||r.status==='deeper');
 return {ok:!lost.length,rows,lost,review,skipped:recorded.tasks.filter(t=>!t.served).map(t=>t.id)};
}

/** Looks each recorded task up on the redesign: its answer on the page, or a link where the original's led. */
export async function checkTasks(target,{from='ui-refiner-tasks.json',projectTasks=[],timeoutMs=45000}={}){
 const recorded=JSON.parse(await fs.readFile(path.resolve(from),'utf8'));
 const defs=Object.fromEntries(tasksFor(recorded.family,projectTasks).map(t=>[t.id,t]));
 const url=scanTarget(target),browser=await launchBrowser({timeout:timeoutMs}),now={};
 try{
  for(const [vp,size] of Object.entries(VIEWPORTS)){
   const {page,ctx}=await openAt(browser,url,size,timeoutMs);
   const links=await page.evaluate(listLinks);
   for(const t of recorded.tasks.filter(t=>t.served&&t[vp])){
    const d=defs[t.id];if(!d)continue;
    const l=await page.evaluate(locateTask,spec(d));
    const onIt=l.found.length?onPage(l.found[0]):null;
    // Where the original's link led (same path), else a link with the task's words.
    const same=t[vp].key?links.filter(x=>sameHref(hrefKey(x.href,page.url()),t[vp].key)).sort((a,b)=>(b.visible-a.visible)||(a.top-b.top))[0]:null;
    const link=same||l.links[0];
    const via=link?{how:'link',clicks:link.visible?1:2,screens:link.screens??0,text:link.text,href:link.href,matched:same?'the same page':'the words'}:null;
    (now[t.id]??={})[vp]=onIt||via?nearer(onIt,via):null;
   }
   await ctx.close();
  }
 }finally{await browser.close();}
 return {target,from:path.resolve(from),family:recorded.family,...compareTasks(recorded,now)};
}

const PROJECT_FILE='tasks.json';
/** The project's own tasks, from .ui-refiner/tasks.json. */
export async function readProjectTasks(dir){
 try{const j=JSON.parse(await fs.readFile(path.join(dir,PROJECT_FILE),'utf8'));return Array.isArray(j.tasks)?j.tasks:[];}catch{return [];}
}
/** Adds or replaces a project task; `answer` and `via` are the person's words (`|` between alternatives). */
export async function addProjectTask(dir,{id,goal,answer,via,need}){
 if(!/^[a-z0-9][a-z0-9-]*$/.test(id||''))throw new Error('a task id is lowercase letters, digits and hyphens');
 if(!goal)throw new Error('--goal is required: what the visitor wants to do, in a sentence');
 if(!answer&&!via)throw new Error('give --answer (the words that answer it) or --via (the words of the link that leads there), or both');
 const tasks=(await readProjectTasks(dir)).filter(t=>t.id!==id);
 const t={id,goal,answer:wordsPattern(answer),via:wordsPattern(via),need:need?wordsPattern(need):null,added:new Date().toISOString().slice(0,10)};
 tasks.push(t);await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(path.join(dir,PROJECT_FILE),JSON.stringify({tasks},null,1)+'\n');
 return t;
}
export async function removeProjectTask(dir,id){
 const tasks=await readProjectTasks(dir),left=tasks.filter(t=>t.id!==id);
 if(left.length===tasks.length)return false;
 await fs.writeFile(path.join(dir,PROJECT_FILE),JSON.stringify({tasks:left},null,1)+'\n');return true;
}
