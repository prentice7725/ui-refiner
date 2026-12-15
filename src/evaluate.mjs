// One evaluation, six axes kept apart: AI look, visual craft, brand, distinctiveness, usability and function. Each axis
// has its own status (good, review, problem or not measured) and the measurements behind it, and there is no total: a
// total lets one axis pay for another (a page can lower its AI-look score by dropping the client's logo, or look
// distinct by losing the booking entry). The axes reuse the checks that exist (scan, keep, responsive, tasks,
// similarity); visual craft adds alignment and spacing measured on the rendered page, compared with the original.
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {scanUrl,scanTarget} from './scan.mjs';
import {recordKeep,checkKeep} from './keep.mjs';
import {responsiveCheck} from './responsive.mjs';
import {recordTasks,checkTasks} from './tasks.mjs';
import {similarity,loadReference} from './similarity.mjs';
import {FAMILIES,familyOf} from './impression.mjs';
import {guessFamily,loadLexicon} from './trade-guess.mjs';

export const AXES=['ai-look','craft','brand','distinct','usability','function'];
export const AXIS_NAMES={'ai-look':'AI look',craft:'Visual craft',brand:'Brand',distinct:'Distinctiveness',usability:'Usability',function:'Function'};
const ORDER={problem:3,review:2,good:1,'not measured':0};

/**
 * In-page: alignment and spacing of the page's blocks at the current width. Self-contained.
 * Alignment: the share of blocks that start on a line at least two others start on (or centre on one, for centred
 * text). Spacing: the vertical gaps between neighbouring blocks, how many distinct values they use, and how many sit
 * on a 4px step.
 */
export function collectCraft(){
 const shown=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>8&&r.height>4&&s.visibility!=='hidden'&&+s.opacity>.05&&(!el.checkVisibility||el.checkVisibility({opacityProperty:true,visibilityProperty:true}));};
 const chrome=el=>!!el.closest('header,nav,footer,[role="banner"],[role="navigation"],[role="contentinfo"],[aria-hidden="true"]');
 const blocks=[...document.querySelectorAll('h1,h2,h3,h4,p,li,img,picture,figure,button,table,form,blockquote,dl,a')]
  .filter(el=>!chrome(el)&&shown(el)&&getComputedStyle(el).display!=='inline'&&!(el.parentElement&&el.parentElement.closest('p,button,h1,h2,h3,h4')))
  .slice(0,2500);
 const keys=new Map();
 const keyOf=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.textAlign==='center'&&!el.matches('img,picture,figure,table,form')?`c${Math.round((r.left+r.right)/4)}`:`l${Math.round(r.left/2)}`;};
 for(const el of blocks){const k=keyOf(el);keys.set(k,(keys.get(k)||0)+1);}
 const aligned=blocks.filter(el=>keys.get(keyOf(el))>=3).length;
 const lines=[...keys.values()].filter(n=>n>=3).length;
 // Gaps between neighbouring blocks in the same parent, top to bottom.
 const gaps=[];
 const parents=new Set(blocks.map(el=>el.parentElement).filter(Boolean));
 for(const p of parents){
  const kids=[...p.children].filter(c=>shown(c)&&!chrome(c)).map(c=>c.getBoundingClientRect()).sort((a,b)=>a.top-b.top);
  for(let i=1;i<kids.length;i++){const g=kids[i].top-kids[i-1].bottom;if(g>=1&&g<=400&&kids[i].left<kids[i-1].right&&kids[i].right>kids[i-1].left)gaps.push(Math.round(g));}
 }
 const counts=new Map();for(const g of gaps){const k=Math.round(g/2)*2;counts.set(k,(counts.get(k)||0)+1);}
 const sorted=[...counts.values()].sort((a,b)=>b-a);let cover=0,values=0;for(const n of sorted){if(cover>=gaps.length*.9)break;cover+=n;values++;}
 const onStep=gaps.filter(g=>Math.min(g%4,4-g%4)<=1).length;
 return {blocks:blocks.length,alignedShare:blocks.length?Math.round(aligned/blocks.length*100)/100:null,alignmentLines:lines,
  gaps:gaps.length,spacingValues:values,onStepShare:gaps.length?Math.round(onStep/gaps.length*100)/100:null,text:(document.body?.innerText||'').slice(0,20000)};
}

async function measureCraft(target,{timeoutMs=45000}={}){
 const browser=await launchBrowser({timeout:timeoutMs});
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage();page.setDefaultTimeout(timeoutMs);
  await page.goto(scanTarget(target),{waitUntil:'load',timeout:timeoutMs});
  await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});
  await page.evaluate(async()=>{await document.fonts?.ready;});
  return await page.evaluate(collectCraft);
 }finally{await browser.close();}
}

/** Pure: where a value sits among the measured sites of a family (the share of sites below it). */
export function percentileIn(rows,key,value){
 const v=rows.map(r=>r[key]).filter(x=>Number.isFinite(x));
 if(!v.length||!Number.isFinite(value))return null;
 return Math.round(100*v.filter(x=>x<value).length/v.length);
}

const worst=list=>list.reduce((a,b)=>ORDER[b]>ORDER[a]?b:a,'good');

/** Pure: the six axes from the measurements. Exported for tests. */
export function judge(m){
 const axes=[];
 // AI look: the scan's score; against the original when there is one.
 {const s=m.scan,o=m.scanOriginal,notes=[];let status='not measured';
  if(s){status=s.verdict==='ai'?'problem':s.verdict==='unclear'?'review':'good';
   notes.push(`score ${s.score}/100 (${s.verdict})${o?`; the original ${o.score}`:''}`);
   if(o&&s.score>o.score+10&&status==='good'){status='review';notes.push('higher than the original');}
   if(s.top.length)notes.push(`strongest signals: ${s.top.join(', ')}`);}
  axes.push({id:'ai-look',status,notes,measures:{score:s?.score??null,verdict:s?.verdict??null,original:o?.score??null}});}
 // Visual craft: contrast, layout breaks across widths, hierarchy against measured sites, alignment and spacing
 // against the original.
 {const c=m.craft,co=m.craftOriginal,s=m.scan,notes=[],st=[];
  if(!c&&!s)axes.push({id:'craft',status:'not measured',notes:[],measures:{}});
  else{
   if(s){const o=m.scanOriginal?` (the original ${m.scanOriginal.contrast})`:'';
    // Judged like layout breaks, against the original: more failing text than it had is a problem; fewer, or as many,
    // is still for review (a polish that lowers 38 failures to 7 has not made the page worse).
    const oc=m.scanOriginal?.contrast;
    if(s.contrast){const fewer=oc!=null&&s.contrast<=oc;st.push(fewer?'review':'problem');notes.push(`${s.contrast} text element(s) below the contrast minimum${o}${fewer?': no more than the original, still to fix':''}`);}else notes.push(`text contrast meets the minimum${o}`);
    if(s.contrastUnknown)notes.push(`${s.contrastUnknown} text element(s) over an image or gradient whose contrast could not be measured: check them on the screenshots`);}
   if(m.responsive){if(m.responsive.fresh){st.push('problem');notes.push(`${m.responsive.fresh} layout break(s) between 320 and 1920px${m.responsive.compared?' the original did not have':''}: ${m.responsive.first}`);}
    else notes.push(`no layout break between 320 and 1920px${m.responsive.compared?' the original did not have':''}`);}
   if(s?.fontSizes!=null){const p=m.hierarchy?.fontSizesPct;notes.push(`${s.fontSizes} font sizes${p!=null?` (more than ${p}% of measured ${m.family} sites)`:''}, display ${s.ratio?s.ratio.toFixed(1):'?'}× body${m.hierarchy?.ratioPct!=null?` (larger than on ${m.hierarchy.ratioPct}% of them)`:''}`);
    if(p!=null&&p>=90){st.push('review');notes.push('more font sizes than nine in ten measured sites of the family: fewer, more deliberate sizes');}
    if(s.ratio!=null&&s.ratio<1.6){st.push('review');notes.push('the display type is barely larger than the body: no clear top of the hierarchy');}}
   if(c){notes.push(`${Math.round(c.alignedShare*100)}% of blocks on a shared edge${co?` (the original ${Math.round(co.alignedShare*100)}%)`:''}; ${c.spacingValues} spacing values cover 90% of gaps${co?` (the original ${co.spacingValues})`:''}, ${Math.round((c.onStepShare??0)*100)}% on a 4px step`);
    // Alignment and spacing are reported, not judged, unless alignment falls far below the original's: neither has
    // been calibrated against human-made sites yet.
    if(co&&c.alignedShare<co.alignedShare-.15){st.push('review');notes.push('far fewer blocks share an edge than on the original');}}
   axes.push({id:'craft',status:st.length?worst(st):'good',notes,measures:{contrast:s?.contrast??null,responsiveBreaks:m.responsive?.fresh??null,fontSizes:s?.fontSizes??null,displayRatio:s?.ratio??null,...m.hierarchy,
    alignedShare:c?.alignedShare??null,alignedShareOriginal:co?.alignedShare??null,spacingValues:c?.spacingValues??null,spacingValuesOriginal:co?.spacingValues??null,onStepShare:c?.onStepShare??null}});
  }}
 // Brand: the keep check's brand part.
 {const b=m.keep?.brand;
  axes.push(!b?{id:'brand',status:'not measured',notes:[m.keep?'the original was recorded without a brand record':'no original to compare with'],measures:{}}
   :{id:'brand',status:b.fail.length?'problem':b.review.length?'review':'good',notes:[...b.fail,...b.review.map(x=>`review: ${x}`)].slice(0,8),measures:{fail:b.fail.length,review:b.review.length}});}
 // Distinctiveness: against the theme sample the page started from, and among the measured sites.
 {const d=m.similarity,notes=[];let status='not measured';
  if(d){status='good';
   if(d.theme){notes.push(`${d.theme.verdict} to the ${d.theme.theme} sample (closer than ${d.theme.closerThan}% of measured sites are to their nearest neighbour)`);
    // Review, not problem: starting from a theme is the intended path; too close means the client's own material
    // has not yet made it theirs.
    if(d.theme.verdict!=='distinct')status='review';}
   else notes.push('no theme sample to compare with (the page links no theme.css)');
   if(d.place)notes.push(`nearest measured site: ${d.place.nearest} (${d.place.verdict})`);
   if(d.place?.verdict==='too-close'&&status==='good')status='review';}
  axes.push({id:'distinct',status,notes,measures:d?{theme:d.theme?.theme??null,themeVerdict:d.theme?.verdict??null,themeDistance:d.theme?.distance??null,nearest:d.place?.nearest??null}:{}});}
 // Usability: the tasks the original served.
 {const t=m.tasks;
  axes.push(!t?{id:'usability',status:'not measured',notes:['no original to compare with'],measures:{}}
   :{id:'usability',status:t.lost.length?'problem':t.review.length?'review':'good',
    notes:[`${t.rows.length-t.lost.length} of ${t.rows.length} tasks the original served can still be done`,...t.lost.map(x=>`lost: ${x.goal}`),...t.review.map(x=>`review: ${x.goal} (${x.status})`)],
    measures:{served:t.rows.length,lost:t.lost.map(x=>x.id),review:t.review.map(x=>x.id)}});}
 // Function: links, forms, fields, validation and figures.
 {const k=m.keep;
  if(!k)axes.push({id:'function',status:'not measured',notes:['no original to compare with'],measures:{}});
  else{const lost=['links','forms','fields','validation','facts'].filter(x=>k[x].length);
   axes.push({id:'function',status:lost.length?'problem':k.added.length?'review':'good',
    notes:[lost.length?`lost: ${lost.map(x=>`${k[x].length} ${x}`).join(', ')}`:'every link, form, field and figure of the original is still there',...(k.added.length?[`figures only the new page has, to confirm: ${k.added.slice(0,6).join(', ')}`]:[])],
    measures:Object.fromEntries([...['links','forms','fields','validation','facts'].map(x=>[x,k[x].length]),['added',k.added.length]])});}}
 return axes;
}

/** Runs every check on the page (and its original) and writes EVALUATION.md and evaluation.json. */
export async function evaluatePage(target,{original,out='ui-refiner-evaluate',trade,timeoutMs=45000,responsive=true,log=()=>{}}={}){
 const dir=path.resolve(out);await fs.mkdir(dir,{recursive:true});
 const m={target,original:original??null};
 const scanSummary=r=>({score:r.aiLook?.score??0,verdict:r.aiLook?.verdict??'none',top:(r.aiLook?.signals||[]).filter(s=>s.points>0).slice(0,3).map(s=>s.title),
  contrast:(q=>q?q.count-(q.undetermined||0):0)((r.quality||[]).find(q=>q.rule==='text-contrast')),contrastUnknown:(r.quality||[]).find(q=>q.rule==='text-contrast')?.undetermined??0,fontSizes:r.views?.find(v=>v.viewport==='desktop')?.typography?.sizes??null,ratio:r.views?.find(v=>v.viewport==='desktop')?.typography?.ratio??null});
 log('scan');m.scan=scanSummary((await scanUrl(target,{out:path.join(dir,'scan'),compare:false,timeoutMs})).result);
 if(original){log('scan the original');m.scanOriginal=scanSummary((await scanUrl(original,{out:path.join(dir,'scan-original'),compare:false,timeoutMs})).result);}
 log('alignment and spacing');m.craft=await measureCraft(target,{timeoutMs});
 if(original)m.craftOriginal=await measureCraft(original,{timeoutMs});
 // The family: named, else read from the original's words (the client's), else the page's.
 m.family=trade?(FAMILIES[trade]?trade:familyOf(trade)):guessFamily((m.craftOriginal||m.craft).text,(await loadLexicon()).family).ranked[0]?.name??null;
 if(m.family){const rows=loadReference().rows.filter(r=>familyOf(r.trade)===m.family);
  m.hierarchy={fontSizesPct:percentileIn(rows,'fontSizes',m.scan.fontSizes),ratioPct:percentileIn(rows,'ratio',m.scan.ratio)};}
 if(responsive){log('responsive sweep');const r=await responsiveCheck(target,{compare:original,out:path.join(dir,'responsive'),timeoutMs});
  const f=r.issues.filter(i=>i.broken&&!i.inOriginal);m.responsive={fresh:r.fresh,compared:!!original,first:f[0]?`${f[0].type} at ${f[0].ranges[0][0]}px, ${f[0].element}`:null};}
 if(original){
  log('keep');await recordKeep(original,{out:path.join(dir,'keep.json'),timeoutMs});m.keep=await checkKeep(target,{from:path.join(dir,'keep.json'),timeoutMs});
  log('tasks');await recordTasks(original,{out:path.join(dir,'tasks.json'),trade:trade||m.family||undefined,timeoutMs});m.tasks=await checkTasks(target,{from:path.join(dir,'tasks.json'),timeoutMs});
 }
 log('similarity');
 try{const s=await similarity([target],{out:path.join(dir,'similarity'),trade:trade||m.family||undefined,timeoutMs});
  const th=s.themes[0],pl=s.places[0];
  m.similarity={theme:th?{theme:th.theme,verdict:th.verdict,distance:th.distance,closerThan:th.closerThan}:null,place:pl?{nearest:pl.nearest?.[0]?.id??null,verdict:pl.nearest?.[0]?.verdict??null}:null};
 }catch(e){m.similarityError=e.message;}
 const axes=judge(m);
 const result={schemaVersion:1,tool:'ui-refiner evaluate',evaluated:new Date().toISOString(),target,original:original??null,family:m.family,
  ok:!axes.some(a=>a.status==='problem'),axes,measured:{scan:m.scan,scanOriginal:m.scanOriginal??null,craft:strip(m.craft),craftOriginal:strip(m.craftOriginal),responsive:m.responsive??null}};
 await fs.writeFile(path.join(dir,'evaluation.json'),JSON.stringify(result,null,1)+'\n');
 await fs.writeFile(path.join(dir,'EVALUATION.md'),renderEvaluation(result));
 return {...result,dir};
}
const strip=c=>c?(({text,...x})=>x)(c):null;

export function renderEvaluation(r){
 const L=[`# Evaluation`,'',`${r.target}${r.original?`, against the original ${r.original}`:''}${r.family?`; trade family ${r.family}`:''}.`,'',
  'Six axes, each judged on its own. There is no total: a total would let one axis pay for another.','',
  '| Axis | Status | |','|---|---|---|'];
 for(const a of r.axes)L.push(`| ${AXIS_NAMES[a.id]} | ${a.status==='problem'?'**problem**':a.status} | ${(a.notes[0]||'').replace(/\|/g,'\\|')} |`);
 L.push('');
 for(const a of r.axes){if(a.notes.length<2)continue;L.push(`## ${AXIS_NAMES[a.id]}`,'',...a.notes.map(n=>`- ${n}`),'');}
 L.push('Details: `scan/`, `responsive/RESPONSIVE.md`, `keep.json`, `tasks.json`, `similarity/SIMILARITY.md`.','');
 return L.join('\n');
}
