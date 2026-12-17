// What a refine must not lose: link targets, forms and their fields (with the validation the browser
// enforces on them), contact details and the facts (numbers with units, prices, times, dates) shown
// on the page. `keep record` takes the inventory
// before the redesign, `keep check` compares the redesigned page and fails when something went
// missing. Facts that appear only after the redesign are listed too, so invented numbers get a look.
// It also records what makes the page the client's own (src/brand.mjs): a lost or distorted logo, a call, booking,
// purchase or enquiry gone from the first screen, or a pop-up notice moved off the first screen, fails; colours, typefaces, headings, photographs and order are listed
// for review.
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {scanTarget} from './scan.mjs';
import {collectBrand,compareBrand} from './brand.mjs';

/** Runs in the page. Collects targets and facts only, never field values. */
export function collectKeep(){
 // Animated counters show 0 until scrolled into view; read their target figure instead.
 for(const el of document.querySelectorAll('[data-count],[data-target],[data-to],[data-countup],[data-value]')){
  const raw=['count','target','to','countup','value'].map(k=>el.dataset[k]).find(v=>v!=null&&/^-?\d+(\.\d+)?$/.test(v.trim()));
  if(raw==null||el.children.length)continue;
  const n=Number(raw),shown=Number.isInteger(n)?n.toLocaleString('en-US'):raw.trim();
  el.textContent=(el.dataset.prefix||'')+shown+(el.dataset.suffix||'');
 }
 const text=(document.body?.innerText||'').replace(/ /g,' ');
 const abs=v=>{try{const u=new URL(v,location.href);return u.origin===location.origin?u.pathname.replace(/\/index\.html?$/,'/')+u.search+u.hash:u.href;}catch{return v;}};
 const hrefs=[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href').trim()).filter(h=>h&&h!=='#'&&!/^javascript:/i.test(h)).map(h=>/^(tel|mailto):/i.test(h)?h.toLowerCase().replace(/[\s-]/g,''):h.replace(/\/index\.html?(?=$|[?#])/,'/'));
 // In-page anchors may be renamed with the sections; they are reported, not required.
 const links=hrefs.filter(h=>!h.startsWith('#')),anchors=hrefs.filter(h=>h.startsWith('#'));
 const forms=[...document.querySelectorAll('form')].map(f=>({action:f.getAttribute('action')?abs(f.getAttribute('action')):null,method:(f.getAttribute('method')||'get').toLowerCase()}));
 const formOf=el=>el.form?`${(el.form.getAttribute('method')||'get').toLowerCase()} ${el.form.getAttribute('action')?abs(el.form.getAttribute('action')):'(same page)'}`:null;
 // Validation the browser enforces: a redesign that drops it lets bad input through.
 const rules=el=>Object.fromEntries(['pattern','min','max','minlength','maxlength','step','accept'].filter(a=>el.hasAttribute(a)).map(a=>[a,el.getAttribute(a)]));
 // Fields a visitor can reach: site builders leave hidden widgets (colour pickers, editors) in the page,
 // and those are not the page's own fields. A field in a closed <details> counts when the details is shown.
 const reachable=el=>{const d=el.closest('details:not([open])'),t=d||el;return t.getClientRects().length>0&&getComputedStyle(t).visibility!=='hidden';};
 const fields=[...document.querySelectorAll('input,select,textarea')].filter(el=>!['hidden','submit','button','reset','image'].includes((el.getAttribute('type')||'').toLowerCase())&&reachable(el)).map(el=>({name:el.getAttribute('name')||el.id||null,type:(el.getAttribute('type')||el.tagName).toLowerCase(),required:el.required,form:formOf(el),rules:rules(el)}));
 // Facts: figures with an optional currency or unit, times, phone numbers, postcodes.
 const facts=[...new Set((text.match(/(?:[$¥₩€£]\s?)?\d[\d,.:/\-]*\s?(?:%|円|원|万|만|억|分|時間|min|mins|hrs?|hours?|명|人|社|件|km|kg|m²|㎡|년|年|月|日|개|個|点)?/g)||[]).map(s=>s.replace(/\s/g,'')).filter(s=>/[^\d]/.test(s)||s.length>=3))];
 return {url:location.href,links:[...new Set(links)],anchors:[...new Set(anchors)],forms,fields,facts,title:document.title};
}

async function open(browser,target,viewport,timeoutMs){
 const page=await (await browser.newContext({viewport,serviceWorkers:'block'})).newPage();
 await page.goto(scanTarget(target),{waitUntil:'load',timeout:timeoutMs});
 await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});
 return page;
}

async function inventory(target,{timeoutMs=45000}={}){
 const browser=await launchBrowser({timeout:timeoutMs});
 try{
  const page=await open(browser,target,{width:1440,height:900},timeoutMs);
  const inv=await page.evaluate(collectKeep);
  // Walk the page so lazy photographs load, then measure the brand from the top.
  await page.evaluate(async()=>{const max=Math.min(document.documentElement.scrollHeight,30000);for(let y=0;y<max;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,80));}scrollTo(0,0);await new Promise(r=>setTimeout(r,300));});
  await page.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});
  const desktop=await page.evaluate(collectBrand,{full:true});
  const phone=await open(browser,target,{width:390,height:844},timeoutMs);
  const mobile=await phone.evaluate(collectBrand,{full:false});
  return {...inv,brand:{desktop,mobile}};
 }finally{await browser.close();}
}

/** Records the inventory of the page as it is now. */
export async function recordKeep(target,{out='ui-refiner-keep.json',timeoutMs}={}){
 const inv=await inventory(target,{timeoutMs});
 const file=path.resolve(out);await fs.writeFile(file,JSON.stringify({schemaVersion:1,recorded:new Date().toISOString(),target,...inv},null,1)+'\n');
 return {file,inventory:inv};
}

/** Pure comparison, exported for tests. */
export function compareKeep(before,after){
 // Counted, not just looked up: two fields named "phone" become one when either is lost.
 const missing=(a,b)=>{const left=new Map();for(const x of b)left.set(x,(left.get(x)||0)+1);
  return a.filter(x=>{const n=left.get(x)||0;if(n)left.set(x,n-1);return !n;});};
 // Inventories recorded by earlier versions carry no form per field; compare them without it.
 const byForm=before.fields.some(f=>'form' in f);
 const fieldKey=f=>(byForm?`${f.form??'(no form)'} › `:'')+`${f.name??'?'}:${f.type}`;
 const formKey=f=>`${f.method} ${f.action??'(same page)'}`;
 const out={
  links:missing(before.links,after.links),
  forms:missing(before.forms.map(formKey),after.forms.map(formKey)),
  fields:missing(before.fields.map(fieldKey),after.fields.map(fieldKey)),
  validation:weakened(before.fields,after.fields,fieldKey),
  facts:missing(before.facts,after.facts),
  added:missing(after.facts,before.facts),
  anchors:missing(before.anchors||[],after.anchors||[]),
  // Inventories recorded before the brand check have none; record again to get it.
  brand:before.brand&&after.brand?compareBrand(before.brand,after.brand):null
 };
 out.ok=!out.links.length&&!out.forms.length&&!out.fields.length&&!out.validation.length&&!out.facts.length&&!out.brand?.fail.length;
 return out;
}

/** Fields that are still there but accept more than before: required dropped, a pattern or limit removed or changed. */
function weakened(before,after,key){
 const queue=new Map();for(const f of after)(queue.get(key(f))||queue.set(key(f),[]).get(key(f))).push(f);
 const out=[];
 for(const b of before){
  const a=queue.get(key(b))?.shift();if(!a)continue;
  if(b.required&&!a.required)out.push(`${key(b)} required → optional`);
  for(const [attr,value] of Object.entries(b.rules||{}))
   if(a.rules?.[attr]!==value)out.push(`${key(b)} ${attr}="${value}" → ${a.rules?.[attr]==null?'removed':`"${a.rules[attr]}"`}`);
 }
 return out;
}

/** Compares the redesigned page with the recorded inventory. */
export async function checkKeep(target,{from='ui-refiner-keep.json',timeoutMs}={}){
 let before;try{before=JSON.parse(await fs.readFile(path.resolve(from),'utf8'));}catch{throw new Error(`No inventory at ${from}. Run "ui-refiner keep record <page>" before changing the page.`);}
 const result=compareKeep(before,await inventory(target,{timeoutMs}));
 // The Stop-hook gate (scripts/refine-gate-hook.mjs) reads this to know the check ran after the last edit.
 await fs.writeFile(path.join(path.dirname(path.resolve(from)),'ui-refiner-keep-check.json'),JSON.stringify({checkedAt:new Date().toISOString(),target,...result},null,1)+'\n');
 return result;
}
