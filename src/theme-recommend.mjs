// theme recommend: which of the themes suit a page, and which do not and why, from what the page is and what it has.
// Every reason is read from measurements, never from a word list written by hand:
// - its purpose family and trade, from its words (src/trade-guess.mjs, learned from the measured sites' text);
// - for each theme, the measured sites it was built from (its cell in data/archetypes): which trades they are, and
//   how many photographs, how much text and how many menu items they carry, against what the page has;
// - the page's brand colour against each theme's ground.
// It recommends up to three and lists every other theme with the one reason that rules it out or ranks it lower.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {launchBrowser} from '../vendor/lintapple/src/browser.js';
import {scanTarget} from './scan.mjs';
import {collectBrand} from './brand.mjs';
import {ARCHETYPES_DIR,FAMILIES,NAMES,familyOf} from './impression.mjs';
import {loadReference,measurePage} from './similarity.mjs';
import {listThemes,THEMES_DIR,rootTokens,contrast,parseHex} from './theme-starter.mjs';
import {guessFamily,loadLexicon} from './trade-guess.mjs';

const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const q=(s,p)=>s.length?s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]:null;
const lg=v=>Math.log1p(Math.max(0,v||0));
const pct=v=>`${Math.round(v*100)}%`;
// What a page has that a theme needs, as the measured sites of the theme carry it.
const MATERIAL=[['photos','photographs'],['textLen','characters of text'],['navCount','menu items']];
const PHOTO_ARCHETYPES=['photo-led','dark cinematic'];
const photosUnmeasured=page=>page.images&&page.images.broken>=3&&page.images.broken>=page.images.all*.3?`${page.images.broken} of ${page.images.all} images did not load`:null;

/** The themes with the measured sites each was built from: its cell (country, family, archetype) in data/archetypes. */
export async function themeProfiles({ref=loadReference(),dir=THEMES_DIR,archetypes=ARCHETYPES_DIR}={}){
 const assign=JSON.parse(await fs.readFile(path.join(archetypes,'clusters.json'),'utf8')).assign,out=[];
 for(const t of await listThemes(dir)){
  const md=await fs.readFile(path.join(dir,t.id,'theme.md'),'utf8').catch(()=>'');
  const cell=/spec-(KR|JP)-([a-z]+)-(\d)/.exec(md);if(!cell)continue;
  const [,country,family,k]=cell,members=ref.rows.filter(r=>r.country===country&&familyOf(r.trade)===family&&assign[r.id]===Number(k));
  const pool=ref.rows.filter(r=>r.country===country&&familyOf(r.trade)===family);
  const trades={};for(const r of members)trades[r.trade]=(trades[r.trade]||0)+1;
  const material={};for(const [f] of MATERIAL){const s=members.map(r=>r[f]??0).sort((a,b)=>a-b);material[f]=[.1,.25,.5,.75,.9].map(p=>q(s,p));}
  const css=await fs.readFile(path.join(dir,t.id,'theme.css'),'utf8').catch(()=>''),tokens=rootTokens(css);
  // The ground text and colour sit on: the dark ground of a dark theme, otherwise the light one.
  const dark=Number(k)===1,ground=[tokens['--night'],tokens['--ground']].map(parseHex).filter(Boolean).sort((a,b)=>dark?lum(a)-lum(b):lum(b)-lum(a))[0]||'#ffffff';
  out.push({id:t.id,basis:t.basis,country,family,archetype:NAMES[k],sites:members.length,
   trades:Object.fromEntries(Object.entries(trades).sort((a,b)=>b[1]-a[1]).map(([tr,n])=>[tr,Math.round(n/members.length*100)/100])),
   familyTrades:Object.fromEntries(Object.entries(pool.reduce((m,r)=>(m[r.trade]=(m[r.trade]||0)+1,m),{})).map(([tr,n])=>[tr,n/pool.length])),
   material,ground});
 }
 return out;
}
const lum=h=>{const [r,g,b]=hexRgb(h);return .2126*r+.7152*g+.0722*b;};

/** What the page is and has: its words (scan), the measured material, its brand colour and first-screen actions. */
async function readPage(target,{timeoutMs=45000}={}){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ui-refiner-recommend-'));
 try{
  const page=await measurePage(target,{dir,timeoutMs});
  const browser=await launchBrowser({timeout:timeoutMs});
  try{
   const p=await (await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'})).newPage();
   await p.goto(scanTarget(target),{waitUntil:'load',timeout:timeoutMs});
   await p.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});
   page.brand=await p.evaluate(collectBrand,{full:true});
   // Images that did not load (a saved copy without its image folder, a blocked host) leave the photographs unmeasured.
   page.images=await p.evaluate(()=>{const i=[...document.images];return {all:i.length,broken:i.filter(x=>x.complete&&!x.naturalWidth).length};});
  }finally{await browser.close();}
  return page;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}

/** Pure scoring of the themes for a page that has been read; exported for tests. */
export function rankThemes(page,profiles,lex,{trade,memory}={}){
 // Family and trade: from the words, unless the person named them.
 const named=trade?(FAMILIES[trade]?{family:trade}:familyOf(trade)?{family:familyOf(trade),trade}:null):null;
 if(trade&&!named)throw new Error(`Unknown trade or family "${trade}": one of ${Object.keys(FAMILIES).join(', ')} or a trade of theirs`);
 const families=named?[{name:named.family,share:1}]:guessFamily(page.text,lex.family).ranked;
 const pFamily=f=>families.find(x=>x.name===f)?.share??0;
 const tradeRanked=named?.trade?[{name:named.trade,share:1}]:guessFamily(page.text,lex.trade).ranked;
 const brand=page.brand?.colours?.[0]?.colour||null;
 const scored=profiles.map(t=>{
  const pf=pFamily(t.family);
  // The trades of the family, renormalised: how much this theme's sites are the trade the page reads as.
  const inFamily=tradeRanked.filter(x=>familyOf(x.name)===t.family),sum=inFamily.reduce((a,x)=>a+x.share,0)||1;
  const tradeFit=inFamily.reduce((a,x)=>a+x.share/sum*((t.trades[x.name]||0)/(t.familyTrades[x.name]||1)),0);
  const topTrade=inFamily.length?inFamily[0].name:null;
  const material=MATERIAL.map(([f,word])=>{
   const v=page.row?.[f]??0,[p10,p25,,p75,p90]=t.material[f],iqr=Math.max(.35,lg(p75)-lg(p25));
   const off=Math.max(0,(lg(p25)-lg(v))/iqr,(lg(v)-lg(p75))/iqr);
   return {feature:f,word,value:v,range:[p25,p75],outer:[p10,p90],off:Math.round(off*100)/100,side:v<p10?'below':v>p90?'above':null};
  });
  const unmeasured=photosUnmeasured(page);if(unmeasured)material[0]={...material[0],off:0,side:null,unmeasured};
  const pen=material.reduce((a,m)=>a+Math.min(2,m.off),0);
  // The catalogue's rule (themes README, "Choosing a theme"): photo-led and dark cinematic need the client's photographs.
  const lacksPhotos=!unmeasured&&PHOTO_ARCHETYPES.includes(t.archetype)&&(page.row?.photos??0)<3;
  const brandContrast=brand?Math.round(contrast(hexRgb(brand),hexRgb(t.ground))*10)/10:null;
  const score=Math.log(Math.max(pf,.001))+.6*Math.log(Math.max(tradeFit,.1))-.5*pen-(lacksPhotos?2:0);
  // The project's memory (src/memory.mjs): what the person approved or turned down for this client, with their words.
  const rejected=memory?.rejected?.find(e=>e.axis==='theme'&&e.value===t.id)||null,approved=memory?.approved?.find(e=>e.axis==='theme'&&e.value===t.id)||null;
  return {theme:t.id,rejected,approved,family:t.family,archetype:t.archetype,measuredIn:t.country,sites:t.sites,pFamily:pf,tradeFit:Math.round(tradeFit*100)/100,topTrade,
   tradeShare:topTrade?t.trades[topTrade]||0:0,familyShare:topTrade?Math.round((t.familyTrades[topTrade]||0)*100)/100:0,material,lacksPhotos,brand,brandContrast,ground:t.ground,score:Math.round(score*100)/100};
 }).sort((a,b)=>b.score-a.score);
 const ok=s=>s.pFamily>=.1&&!s.lacksPhotos&&!s.rejected;
 let recommended=scored.filter(ok).slice(0,3);
 // When every theme of the page's family needs photographs it lacks, the catalogue says to fetch credited stand-ins
 // first and choose with them in hand: recommend that family's themes on that condition rather than none of them.
 const top=families[0]?.name;
 if(!recommended.some(s=>s.family===top)){
  const cond=scored.filter(s=>s.family===top&&s.lacksPhotos&&!s.rejected).map(s=>({...s,needsPhotos:true}));
  recommended=[...cond,...recommended].slice(0,3);
 }
 // A theme the person approved for this project goes first, whatever the measurements say; they are still listed.
 const chosen=scored.find(s=>s.approved&&!s.rejected);
 if(chosen)recommended=[chosen,...recommended.filter(s=>s.theme!==chosen.theme)].slice(0,3);
 const best=recommended[0];
 for(const s of recommended)s.reasons=reasonsFor(s);
 const picked=new Set(recommended.map(s=>s.theme)),others=scored.filter(s=>!picked.has(s.theme)).map(s=>({...s,reason:whyNot(s,best)}));
 return {family:families.slice(0,3),trade:tradeRanked.slice(0,3),named:!!named,brand,material:Object.fromEntries(MATERIAL.map(([f])=>[f,page.row?.[f]??0])),
  actions:page.brand?.actions||{},photosUnmeasured:photosUnmeasured(page),recommended,others};
}

const range=m=>`${m.range[0]}–${m.range[1]}`;
function reasonsFor(s){
 const r=s.approved?[`approved for this project on ${s.approved.date}: “${s.approved.said}”`]:[];
 if(s.needsPhotos)r.push(`only with photographs: the page has ${s.material[0].value}; fetch credited stand-ins of the client's kind of place first (ui-refiner photos "<plain subject>"), or use the client's own`);
 r.push(`purpose: the page reads as ${s.family}${s.pFamily<1?` (${pct(s.pFamily)})`:''}; this theme was measured on ${s.sites} ${s.family} sites (${s.measuredIn}, ${s.archetype})`);
 if(s.topTrade)r.push(s.tradeShare?`trade: ${pct(s.tradeShare)} of its sites are ${s.topTrade}, the trade the page reads as (${pct(s.familyShare)} of the family's sites in ${s.measuredIn})`:`trade: none of its measured sites are ${s.topTrade}, the trade the page reads as`);
 for(const m of s.material)r.push(m.unmeasured?`${m.word}: not measured (${m.unmeasured}); check the client has the photographs this theme needs, its sites carry ${range(m)}`:m.off?`${m.word}: the page has ${m.value}, its sites ${range(m)} (middle half)${m.side?`; ${m.side} nine in ten of them`:''}`:`${m.word}: ${m.value}, within its sites' ${range(m)}`);
 if(s.brandContrast!=null&&s.brandContrast<3)r.push(`brand colour ${s.brand} is ${s.brandContrast}:1 on its ground ${s.ground}: keep it for fills and buttons, not text (theme starter --brand lists where)`);
 return r;
}
function whyNot(s,best){
 if(s.rejected)return `turned down for this project on ${s.rejected.date}: “${s.rejected.said}”`;
 if(s.pFamily<.1)return `serves ${s.family}; the page reads as ${best?.family??'another family'}`;
 if(s.lacksPhotos){const m=s.material[0];return `needs photographs (${s.archetype}): its sites carry ${range(m)}, the page has ${m.value}; only with the client's own photographs or credited stand-ins of the same kind`;}
 const worst=[...s.material].sort((a,b)=>b.off-a.off)[0];
 if(worst.off>=1)return `fits the page's material less: ${worst.word} ${worst.value}, its sites ${range(worst)}`;
 if(s.topTrade&&best?.family===s.family&&s.tradeFit<best.tradeFit)return `fewer of its sites are ${s.topTrade} (${pct(s.tradeShare)}) than ${best.theme}'s (${pct(best.tradeShare)})`;
 return `ranks below ${best?.theme}`;
}

/** Reads a page and ranks the themes. */
export async function recommendThemes(target,{trade,timeoutMs,lexicon=loadLexicon(),memory}={}){
 const [page,profiles]=await Promise.all([readPage(target,{timeoutMs}),themeProfiles()]);
 const r=rankThemes(page,profiles,lexicon,{trade,memory});
 return {target,url:page.url,lang:page.lang,...r,check:await betweenThemes(r.recommended[0]?.family)};
}

/** The catalogue's line on choosing between the themes of one family: what to confirm in the client's content. */
export async function betweenThemes(family,dir=THEMES_DIR){
 if(!family)return null;
 const md=await fs.readFile(path.join(dir,'README.md'),'utf8').catch(()=>'');
 return md.split(/\r?\n/).find(l=>l.startsWith(`- **${family}.**`))?.replace(/^- \*\*[a-z]+\.\*\* /,'')??null;
}
