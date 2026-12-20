// Continuous responsive check: the page is narrowed from 1920 to 320px in 10px steps, every break is recorded with the
// exact width where it starts and ends (found to the pixel between two steps), and the widths where the layout
// switches (the menu folds into a button, a grid drops a column) are listed. The scan and `stress` look at three widths;
// a nav that collides only between 1024 and 1180px, or a row that pushes the page sideways only around 400px, slips
// between them.
// Breaks: the page scrolls sideways (and what sticks out), text or controls lying on each other (in the header or nav,
// a nav collision), text cut by a box. A button or menu label that breaks onto a second line is listed for review.
// With --compare <original>, a break counts against the redesign only where the original did not have one of that
// kind at those widths: the two pages share no elements, so they are compared by kind and width.
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {scanTarget} from './scan.mjs';

export const SWEEP={from:1920,to:320,step:10};
export const BROKEN=['overflow','overlap','nav-collision','clipped'];
export const FIXES={
 overflow:'the page scrolls sideways: find the element that sticks out; give flex and grid children `min-width: 0`, drop fixed widths for `max-width: 100%`, and wrap long strings with `overflow-wrap: anywhere`',
 overlap:'two pieces of text or controls lie on each other: avoid absolute positions and fixed heights for text, let rows wrap (`flex-wrap: wrap`) and boxes grow',
 'nav-collision':'the menu runs into itself or the logo before it folds: fold it into the menu button at a wider width, or let fewer items show; never let labels overlap',
 clipped:'a box with a fixed height or `overflow: hidden` cuts the text: use `min-height`, or clamp on purpose with `line-clamp` and a way to read the rest',
 'label-wrap':'a button or menu label breaks onto a second line: `white-space: nowrap` with `flex-shrink: 0` where it must stay on one line, and decide what yields instead'
};

/** In-page: the breaks and the layout signature at the current width. Self-contained. */
export function measureWidth(){
 const vw=document.documentElement.clientWidth,clean=t=>String(t||'').replace(/\s+/g,' ').trim();
 // Shown: a box of its own, not hidden, faded out, clipped away for screen readers, or inside a closed <details>
 // (whose content keeps a box but is not painted).
 const shown=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(r.width<=2||r.height<=2||s.visibility==='hidden'||s.display==='none'||+s.opacity<=.05)return false;
  if(s.clip&&s.clip!=='auto'&&s.position==='absolute')return false;
  if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return false;
  const d=el.closest('details:not([open])');return !d||!!el.closest('summary');};
 const keyOf=el=>{const parts=[];for(let a=el;a&&a!==document.body&&parts.length<8;a=a.parentElement){let i=1;for(let s=a.previousElementSibling;s;s=s.previousElementSibling)if(s.tagName===a.tagName)i++;parts.unshift(`${a.tagName.toLowerCase()}:${i}`);}return parts.join('>');};
 const text=el=>clean(el.innerText||el.getAttribute('aria-label')||el.getAttribute('alt')||el.value||el.querySelector?.('img[alt]')?.getAttribute('alt')).slice(0,40);
 const label=el=>`${el.tagName.toLowerCase()} “${text(el)}”`;
 const pinnedBar=el=>{let top=null;for(let a=el;a&&a!==document.body;a=a.parentElement){const p=getComputedStyle(a).position;if(p==='fixed'||p==='sticky')top=a;}return top;};
 // Inside a box that scrolls or clips sideways on purpose (a carousel, a table wrapper): not the page's overflow.
 const contained=el=>{for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll|hidden|clip/.test(s.overflowX))return true;}return false;};
 const issues=[];
 const overflow=document.documentElement.scrollWidth-vw;
 if(overflow>0){
  const out=[...document.body.querySelectorAll('*')].filter(el=>{if(!shown(el)||contained(el))return false;const r=el.getBoundingClientRect();return r.right>vw+.5&&r.left<vw;});
  // The outermost elements that stick out: their children stick out because they do.
  const top=out.filter(el=>!out.includes(el.parentElement)).slice(0,3);
  if(top.length)for(const el of top)issues.push({type:'overflow',key:keyOf(el),element:label(el),texts:[text(el)],by:Math.round(el.getBoundingClientRect().right-vw)});
  else issues.push({type:'overflow',key:'page',element:'the page',by:Math.round(overflow)});
 }
 // The part of a box inside another, and the part of the page that the boxes around an element let show: every box
 // up the tree that hides or scrolls its overflow cuts what its contents can paint.
 const cutTo=(q,c)=>{const l=Math.max(q.left,c.left),r=Math.min(q.right,c.right),t=Math.max(q.top,c.top),b=Math.min(q.bottom,c.bottom);return {left:l,right:r,top:t,bottom:b,width:Math.max(0,r-l),height:Math.max(0,b-t)};};
 // A fixed element escapes them all; an absolute one escapes those below its positioned ancestor.
 const shownArea=el=>{let v={left:-1e9,right:1e9,top:-1e9,bottom:1e9,width:2e9,height:2e9},abs=false;
  for(let a=el,first=true;a&&a!==document.body&&a!==document.documentElement;a=a.parentElement,first=false){const s=getComputedStyle(a);
   if(!first&&!(abs&&s.position==='static')&&/hidden|clip|auto|scroll/.test(s.overflow+s.overflowX+s.overflowY))v=cutTo(v,a.getBoundingClientRect());
   if(s.position==='fixed')break;abs=s.position==='absolute'?true:s.position==='static'?abs:false;}
  return v;};
 // Text and controls: leaves that carry text of their own, plus controls and images.
 const clippedBy=[];
 const pool=[...document.body.querySelectorAll('a,button,input,select,textarea,label,img,svg,h1,h2,h3,h4,h5,h6,p,li,dt,dd,th,td,span,small,strong,em')]
  .filter(el=>shown(el)&&(el.matches('a,button,input,select,textarea,img,svg')||[...el.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim())))
  .filter(el=>!el.closest('svg')||el.tagName.toLowerCase()==='svg')
  // Skip links ("본문 바로가기") sit on top of the page until focused, by design.
  .filter(el=>{const a=el.closest('a[href^="#"]');return !a||!/바로\s*가기|skip|スキップ|本文へ/i.test(a.textContent);}).slice(0,900)
  .map(el=>{
   // Where it paints: controls and pictures by their box; text by its own lines (a heading's box can be taller or
   // wider than its words, and boxes touching is not text touching).
   const box=el.getBoundingClientRect();let rs=[box];
   if(!el.matches('button,input,select,textarea,img,svg')){
    // Lines cut off by a box that clips (a two-line clamp) are not painted: keep only what lies inside it.
    let clip=null,clipEl=null;for(let a=el,i=0;a&&a!==document.body&&i<4;a=a.parentElement,i++)if(/hidden|clip/.test(getComputedStyle(a).overflow)){clip=a.getBoundingClientRect();clipEl=a;break;}
    let lines=0,cutLines=0;
    // A line's box is the font's whole height (large type adds a lot above and below the letters): keep the middle
    // 0.8em, roughly where the letters are, so two lines that only touch at their margins do not count.
    const fs=parseFloat(getComputedStyle(el).fontSize)||16;
    rs=[];for(const n of el.childNodes){if(n.nodeType!==3||!n.nodeValue.trim())continue;const g=document.createRange();g.selectNodeContents(n);
     for(let q of g.getClientRects()){if(q.width<=1)continue;lines++;const cut=Math.max(0,(q.height-fs*.8)/2);q={left:q.left,right:q.right,top:q.top+cut,bottom:q.bottom-cut,width:q.width,height:q.height-2*cut};if(clip)q=cutTo(q,clip);
      if(q.width>1&&q.height>1)rs.push(q);else cutLines++;}}
    // A heading, button or link whose lines are cut off below or above by the box around it (a hero headline pushed
    // out of its photo frame on a phone). Not a slide moved aside, and not a closed fold (a box shorter than a line).
    if(cutLines&&clip&&clip.height>=fs*2.5&&box.left>=clip.left-2&&box.right<=clip.right+2&&el.matches('h1,h2,h3,h4,a,button,label,strong')&&clipEl!==el)
     clippedBy.push({el,hidden:cutLines,of:lines});
    if(lines&&!rs.length)return null;
    if(el.matches('a')&&!rs.length)rs=[box];
   }
   // A picture larger than the box that frames it (object-fit, a cropped slide) paints only inside that box.
   // Anything paints only inside the boxes that frame it: a picture larger than its frame (object-fit, a cropped slide),
   // a thumbnail button scrolled out of its strip. What lies wholly outside them does not paint at all.
   {const v=shownArea(el);rs=rs.map(q=>cutTo(q,v)).filter(q=>q.width>1&&q.height>1);if(!rs.length)return null;}
   const r=rs.length?{left:Math.min(...rs.map(q=>q.left)),right:Math.max(...rs.map(q=>q.right)),top:Math.min(...rs.map(q=>q.top)),bottom:Math.max(...rs.map(q=>q.bottom)),width:box.width,height:box.height}:box;
   return {el,r,rs:rs.length?rs:[box],bar:pinnedBar(el),nav:!!el.closest('nav,header,[role="navigation"],[role="banner"]')};
  }).filter(Boolean);
 for(const c of clippedBy)issues.push({type:'clipped',key:keyOf(c.el),element:`${label(c.el)} (${c.hidden} of ${c.of} line${c.of>1?'s':''} cut by the box around it)`,texts:[text(c.el)]});
 pool.sort((a,b)=>a.r.top-b.r.top);
 const seen=new Set(),covers=new Map();
 for(let i=0;i<pool.length;i++){
  const a=pool[i];
  for(let j=i+1;j<pool.length&&pool[j].r.top<a.r.bottom-3;j++){
   const b=pool[j];
   if(a.bar!==b.bar||a.el.contains(b.el)||b.el.contains(a.el))continue;
   const hit=a.rs.some(p=>b.rs.some(q=>Math.min(p.right,q.right)-Math.max(p.left,q.left)>3&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>3));
   if(!hit)continue;
   // Text set on a picture is a design (a hero, a caption on a photo), not a collision: the text box lies inside the
   // picture's, or the picture is much larger. A picture that covers part of a text box is the break.
   // A picture: an image or icon, or a link or box that holds one and no text of its own (a banner, a photo link).
   // Controls and badges placed over a picture on purpose (slider arrows, a cart count) are positioned out of the flow.
   const isPic=x=>x.el.matches('img,svg,video,canvas,picture')||!clean(x.el.innerText)&&!!x.el.querySelector('img,svg,video,picture');
   const placed=el=>{for(let n=el,i=0;n&&n!==document.body&&i<4;n=n.parentElement,i++)if(/absolute|fixed/.test(getComputedStyle(n).position))return true;return false;};
   // A badge (a rank, a count, "NEW") placed on its item: short text in a small positioned box.
   const badge=x=>clean(x.el.innerText).length<=3&&x.r.width<=48&&x.r.height<=48&&placed(x.el);
   if(badge(a)||badge(b))continue;
   // Text on a panel of its own (a card with a background laid over a photo on purpose): the panel is below their
   // common ancestor and paints a background.
   const onPanel=(t,p)=>{for(let n=t.parentElement;n&&n!==document.body&&!n.contains(p);n=n.parentElement){const s=getComputedStyle(n),m=s.backgroundColor.match(/[\d.]+/g);if(s.backgroundImage!=='none'||m&&(m.length<4||+m[3]>.8)&&s.backgroundColor!=='rgba(0, 0, 0, 0)')return true;}return false;};
   const pa=isPic(a),pb=isPic(b);
   if(pa&&pb)continue;
   if(pa||pb){const pic=pa?a:b,txt=pa?b:a;const inside=txt.r.left>=pic.r.left-2&&txt.r.right<=pic.r.right+2&&txt.r.top>=pic.r.top-2&&txt.r.bottom<=pic.r.bottom+2;
    if(inside||placed(txt.el)||onPanel(txt.el,pic.el))continue;}
   const type=a.nav&&b.nav?'nav-collision':'overlap';
   if(pa||pb){
    // A picture over text: one row per picture, naming what it covers (a photo link and its image are one picture).
    const pic=pa?a:b,txt=pa?b:a,img=pic.el.matches('img,svg,video,canvas,picture')?pic.el:pic.el.querySelector('img,svg,video,picture')||pic.el,key=`covers ${keyOf(img)}`;
    const was=covers.get(key);
    if(was){if(!was.covered.includes(text(txt.el))&&!was.covered.some(c=>c.includes(text(txt.el))||text(txt.el).includes(c)))was.covered.push(text(txt.el));continue;}
    const row={type,key,picture:label(img),covered:[text(txt.el)],texts:[text(img)]};covers.set(key,row);issues.push(row);continue;
   }
   const key=[keyOf(a.el),keyOf(b.el)].sort().join(' | ');
   if(seen.has(key))continue;seen.add(key);
   issues.push({type,key,element:`${label(a.el)} on ${label(b.el)}`,texts:[text(a.el),text(b.el)]});
   if(issues.length>60)break;
  }
 }
 for(const r of covers.values()){r.texts.push(...r.covered);r.element=`${r.picture} covers ${r.covered.slice(0,3).map(t=>`“${t}”`).join(', ')}${r.covered.length>3?` and ${r.covered.length-3} more`:''}`;delete r.covered;delete r.picture;}
 // Clipped text: a box that hides overflow and cuts its own text, unless it ends in an ellipsis or a line clamp on purpose.
 for(const {el} of pool){
  const s=getComputedStyle(el);if(!/hidden|clip/.test(s.overflow+s.overflowX+s.overflowY)||s.textOverflow==='ellipsis'||s.webkitLineClamp&&s.webkitLineClamp!=='none')continue;
  // Text hidden for screen readers on purpose (a 1px box, clip or clip-path): not a cut.
  const r=el.getBoundingClientRect();if(r.width<=2||r.height<=2||s.clip&&s.clip!=='auto'||/inset\(50%|circle\(0/.test(s.clipPath))continue;
  // Large type paints past its line box a little (ink above and below): only a cut of a tenth of the size counts.
  const fs=parseFloat(s.fontSize)||16;
  if(el.scrollWidth>el.clientWidth+Math.max(2,fs*.1)||el.scrollHeight>el.clientHeight+Math.max(3,fs*.15))issues.push({type:'clipped',key:keyOf(el),element:label(el),texts:[text(el)]});
 }
 // Labels: a short button or menu label on two or more lines.
 for(const el of document.querySelectorAll('button,a,[role="button"]')){
  const t=clean(el.innerText);if(!t||t.length>16||!shown(el))continue;
  const styled=el.matches('button,[role="button"]')||el.closest('nav,header')||getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)';if(!styled)continue;
  if(el.querySelector('br'))continue;
  // Lines of the text itself (icons, padding and pseudo-elements do not count): distinct line boxes of its text nodes.
  // A label set in two blocks on purpose ("TEL" over the number) is two text nodes of one line each: not a break.
  let wraps=false;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n&&!wraps;n=w.nextNode()){if(!n.nodeValue.trim())continue;const r=document.createRange(),tops=new Set();r.selectNodeContents(n);for(const b of r.getClientRects())if(b.width>1)tops.add(Math.round(b.top/4));wraps=tops.size>1;}
  if(wraps)issues.push({type:'label-wrap',key:keyOf(el),element:label(el),texts:[text(el)]});
 }
 // Layout signature: menu items showing in the header, a menu button showing, and the columns of the main rows.
 const head=document.querySelector('header,[role="banner"]')||document.body;
 const navLinks=[...head.querySelectorAll('nav a, [role="navigation"] a')],navItems=(navLinks.length?navLinks:[...head.querySelectorAll('a')]).filter(shown).length;
 const burger=[...head.querySelectorAll('button,[role="button"],a')].some(el=>shown(el)&&(el.hasAttribute('aria-expanded')||/menu|burger|toggle|drawer|nav-?btn|メニュー|메뉴/i.test(`${el.className?.baseVal??el.className} ${el.id} ${el.getAttribute('aria-label')||''} ${el.innerText||''}`)));
 const columns=[...document.querySelectorAll('main *, section *, body > div *')].slice(0,3000).filter(el=>{const s=getComputedStyle(el);return /grid|flex/.test(s.display)&&el.children.length>=3&&el.getBoundingClientRect().width>vw*.5;})
  .slice(0,6).map(el=>new Set([...el.children].filter(shown).map(c=>Math.round(c.getBoundingClientRect().left/8))).size);
 return {width:vw,issues,layout:{navItems,burger,columns}};
}

// The switches a person notices: the menu folding into a button (or items dropping out of it), and the widest row of
// columns losing one. Smaller grids rearranging are left out: they change at many widths and say little.
const sigOf=l=>`${l.burger?'menu button':`${l.navItems} menu items`}${l.columns.length?` · up to ${Math.max(...l.columns)} columns`:''}`;
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,60)))));

/** Sweeps one page; returns the per-width measurements, refined to the pixel at every boundary. */
export async function sweepPage(target,{timeoutMs=45000,sweep=SWEEP}={}){
 sweep={...SWEEP,...sweep};
 const browser=await launchBrowser({timeout:timeoutMs});
 try{
  const ctx=await browser.newContext({viewport:{width:sweep.from,height:900},deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage();page.setDefaultTimeout(timeoutMs);
  await page.goto(scanTarget(target),{waitUntil:'load',timeout:timeoutMs});
  await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});
  await page.evaluate(async()=>{await document.fonts.ready;});
  const at=new Map();
  const measure=async w=>{if(at.has(w))return at.get(w);await page.setViewportSize({width:w,height:w<768?844:900});await settle(page);const m=await page.evaluate(measureWidth);m.width=w;at.set(w,m);return m;};
  for(let w=sweep.from;w>=sweep.to;w-=sweep.step)await measure(w);
  // To the pixel: wherever an issue (or the layout) differs between two neighbouring steps, bisect between them.
  const has=(m,id)=>id==='layout'?sigOf(m.layout):m.issues.some(i=>`${i.type}|${i.key}`===id);
  const steps=[...at.keys()].sort((a,b)=>a-b);
  for(let s=0;s+1<steps.length;s++){
   const lo=at.get(steps[s]),hi=at.get(steps[s+1]);
   const ids=new Set([...lo.issues,...hi.issues].map(i=>`${i.type}|${i.key}`).filter(id=>has(lo,id)!==has(hi,id)));
   if(sigOf(lo.layout)!==sigOf(hi.layout))ids.add('layout');
   for(const id of ids){
    let a=steps[s],b=steps[s+1];const want=id==='layout'?null:has(lo,id);
    while(b-a>1){const mid=Math.round((a+b)/2),m=await measure(mid);const same=id==='layout'?sigOf(m.layout)===sigOf(lo.layout):has(m,id)===want;if(same)a=mid;else b=mid;}
   }
  }
  return {target,url:page.url(),widths:[...at.values()].sort((a,b)=>a.width-b.width),page,ctx,browser};
 }catch(e){await browser.close();throw e;}
}

/** Pure: per issue, the width ranges where it shows; per layout change, the width it happens at. Exported for tests. */
export function summarise(widths){
 const byId=new Map();
 for(const m of widths)for(const i of m.issues){const id=`${i.type}|${i.key}`;if(!byId.has(id))byId.set(id,{...i,widths:[]});const e=byId.get(id);e.widths.push(m.width);if(i.by>(e.by||0))e.by=i.by;}
 const all=widths.map(m=>m.width);
 const ranges=ws=>{const out=[];for(const w of ws){const k=all.indexOf(w),last=out.at(-1);if(last&&all.indexOf(last[1])===k-1)last[1]=w;else out.push([w,w]);}return out;};
 const issues=[...byId.values()].map(({widths:ws,...i})=>({...i,ranges:ranges(ws),broken:BROKEN.includes(i.type),fix:FIXES[i.type]}))
  .sort((a,b)=>(b.broken-a.broken)||(a.ranges[0][0]-b.ranges[0][0]));
 const switches=[];for(let k=1;k<widths.length;k++){const a=sigOf(widths[k-1].layout),b=sigOf(widths[k].layout);if(a!==b)switches.push({width:widths[k].width,below:a,from:b});}
 return {issues,switches};
}

/**
 * Pure: which breaks of the redesign the original also had. The pages share no elements, but a redesign keeps the
 * client's words: a break counts as the original's when one of that kind involved the same text at overlapping widths
 * (or, for the page scrolling sideways with nothing to name, any sideways scroll there).
 */
export function compareSweeps(after,before){
 const overlaps=(r,s)=>r.some(([a,b])=>s.some(([c,d])=>a<=d&&c<=b));
 const kin=(a,b)=>a===b||['overlap','nav-collision'].includes(a)&&['overlap','nav-collision'].includes(b);
 const norm=t=>String(t||'').replace(/\s/g,'').slice(0,20);
 const sameText=(x,y)=>{const a=(x.texts||[]).map(norm).filter(t=>t.length>=2),b=(y.texts||[]).map(norm).filter(t=>t.length>=2);
  // Without words on both sides (an image slide, an empty list item), the same place in the page is the same element.
  if(!a.length||!b.length)return x.key==='page'||y.key==='page'||!a.length&&!b.length&&!!x.key&&x.key===y.key;return a.some(t=>b.some(u=>t.includes(u)||u.includes(t)));};
 for(const i of after.issues)i.inOriginal=!!before&&before.issues.some(o=>kin(o.type,i.type)&&overlaps(i.ranges,o.ranges)&&sameText(i,o));
 const fresh=after.issues.filter(i=>i.broken&&!i.inOriginal);
 return {ok:!fresh.length,fresh};
}

const rangeText=r=>r.map(([a,b])=>a===b?`${a}px`:`${a}–${b}px`).join(', ');

/** Sweeps the page (and the original), writes RESPONSIVE.md, responsive.json and a screenshot where each break starts. */
export async function responsiveCheck(target,{compare,out='ui-refiner-responsive',timeoutMs,shots=true,sweep}={}){
 const dir=path.resolve(out);await fs.mkdir(dir,{recursive:true});
 const run=async(t,shoot)=>{
  const s=await sweepPage(t,{timeoutMs,sweep});
  try{
   const sum=summarise(s.widths);
   if(shoot)for(const [n,i] of sum.issues.filter(i=>i.broken).slice(0,8).entries()){
    const w=i.ranges[0][0];await s.page.setViewportSize({width:w,height:w<768?844:900});await settle(s.page);
    const file=`break-${n+1}-${i.type}-${w}.png`;await s.page.screenshot({path:path.join(dir,file),fullPage:true}).catch(()=>{});i.shot=file;
   }
   return {url:s.url,widths:s.widths.length,...sum};
  }finally{await s.browser.close();}
 };
 const after=await run(target,shots),before=compare?await run(compare,false):null;
 const verdict=compareSweeps(after,before);
 const result={target,compare:compare??null,sweep:{...SWEEP,...sweep},measured:after.widths,ok:verdict.ok,fresh:verdict.fresh.length,issues:after.issues,switches:after.switches,
  original:before?{issues:before.issues,switches:before.switches}:null};
 await fs.writeFile(path.join(dir,'responsive.json'),JSON.stringify(result,null,1)+'\n');
 await fs.writeFile(path.join(dir,'RESPONSIVE.md'),renderResponsive(result));
 return {...result,dir};
}

export function renderResponsive(r){
 const s=r.sweep,L=[`# Responsive sweep`,'',`${r.target}, narrowed from ${s.from} to ${s.to}px in ${s.step}px steps (${r.measured} widths measured, boundaries to the pixel)${r.compare?`; compared with ${r.compare}`:''}.`,'',
  r.ok?(r.compare?'**No new breaks**: every break below the original had at the same widths too.':'**No breaks.**'):`**${r.fresh} break${r.fresh>1?'s':''}${r.compare?' the original did not have':''}.**`,''];
 const broken=r.issues.filter(i=>i.broken),review=r.issues.filter(i=>!i.broken);
 if(broken.length){L.push('## Breaks','','| Kind | Element | Widths | | Fix |','|---|---|---|---|---|');
  for(const i of broken)L.push(`| ${i.type} | ${i.element.replace(/\|/g,'\\|')}${i.by?` (${i.by}px out)`:''} | ${rangeText(i.ranges)} | ${r.compare?(i.inOriginal?'original too':'**new**'):''}${i.shot?` [shot](${i.shot})`:''} | ${i.fix} |`);L.push('');}
 if(review.length){L.push('## To review','',...review.map(i=>`- ${i.type}: ${i.element} at ${rangeText(i.ranges)}`),'',`Fix: ${FIXES['label-wrap']}`,'');}
 if(r.switches.length){L.push('## Where the layout switches','',...r.switches.map(x=>`- ${x.width}px and up: ${x.from}; below: ${x.below}`),'');}
 return L.join('\n');
}
