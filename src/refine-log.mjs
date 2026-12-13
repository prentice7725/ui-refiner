import {randomUUID} from 'node:crypto';
// Memory across refines, so the agent does not hand every client the same page.
// `deal` assigns three different hero structures before the mocks are built, avoiding the ones
// chosen recently for other projects; `record` stores the direction the person picked.
// The log is per user, not per project: pages of one site should share a system, different
// clients should not. Default location: ~/.ui-refiner/refine-log.json (UI_REFINER_HOME overrides).
import fs from 'node:fs/promises';
import os from 'node:os';
import {loadMaterials,dealMaterials} from './materials.mjs';
import {ALLOW_FILE,addAllow} from './allow.mjs';
import path from 'node:path';
import {readPrefs,activePrefs,avoidSets} from './preferences.mjs';

export const DEAL_FILE='DEAL.json';
export const SHEET_JSON='DIRECTIONS.json';

/** Hero structures the agent can be dealt. Keys match heroSkeleton() so a built mock can be checked against its deal. */
export const HERO_STRUCTURES={
 'left+panel':'Headline on the left, the signature element as a panel beside it.',
 'right+panel':'Mirrored split: the signature element on the left, the headline on the right.',
 'left+media':'Headline on the left beside a real photo or product shot.',
 'full-bleed':'A real photo or product shot fills the first screen; the headline sits on or directly under it. Without client photos, use credited stand-ins from `ui-refiner photos`.',
 'wide+stacked':'One very large headline across the full width; the signature element follows below.',
 'center+stacked':'A short centred headline; the signature element follows below at full width.',
 'left+stacked':'Headline in a narrow left column; the signature element runs full width below it.',
 'below-fold':'Images first: real photos, products or listings with pictures run the full width of the first screen and fill most of it, as on human-made sites that open without a headline (most of them are image-led). The one-line claim and the main action sit on the images or in a short band right under them, and the claim is the largest text on the screen. Never a text column beside a half-width photo: that is a split, another structure. Not a text, table or dashboard board; without real images, use another structure.'
};

export function logPath(file){return file||path.join(process.env.UI_REFINER_HOME||path.join(os.homedir(),'.ui-refiner'),'refine-log.json');}
export async function readLog(file){try{const j=JSON.parse(await fs.readFile(logPath(file),'utf8'));return Array.isArray(j.entries)?j.entries:[];}catch{return [];}}
async function writeLog(entries,file){const f=logPath(file);await fs.mkdir(path.dirname(f),{recursive:true});await fs.writeFile(f,JSON.stringify({schemaVersion:1,entries},null,1)+'\n');return f;}

/** The project a directions folder belongs to: its parent folder. */
export const projectOf=dir=>path.dirname(path.resolve(dir));
const others=(entries,project)=>entries.filter(e=>e.project!==project);

/**
 * Picks `n` different hero structures, least recently chosen for other projects first.
 * `human` (optional) maps structure keys to their share on human-made sites; among equally fresh
 * structures the more common human ones come first. Ties are broken by `seed` so a re-deal can differ.
 */
export function dealStructures(entries,project,{n=3,seed=0,human=null,noPhoto=false,avoid=null}={}){
 const recent=others(entries,project).slice(-12).reverse();
 const keys=keepEnough(Object.keys(HERO_STRUCTURES).filter(k=>!(noPhoto&&PHOTO.has(k))),avoid,n);
 const age=k=>{const i=recent.findIndex(e=>e.hero===k);return i<0?Infinity:i;};
 const jitter=k=>{let h=seed+7;for(const c of k)h=(h*31+c.charCodeAt(0))>>>0;return h%997;};
 // Among equally fresh structures, ones common on human-made sites come first, with some randomness so deals vary.
 const weight=k=>(human?.[k]??0)*(0.6+0.8*jitter(k)/997);
 const out_=k=>avoid?.has(k)?1:0; // the person's avoided structures stay last even when they are needed to reach n
 const order=keys.sort((a,b)=>(out_(a)-out_(b))||(age(b)-age(a))||(weight(b)-weight(a))||(jitter(a)-jitter(b)));
 // Spread the deal over structure families first, so three "headline then signature below" variants are not dealt together.
 const out=[],fams=new Set();
 for(const k of order)if(out.length<n&&!fams.has(FAMILY[k])){out.push(k);fams.add(FAMILY[k]);}
 for(const k of order)if(out.length<n&&!out.includes(k))out.push(k);
 return out;
}
/** Leaves out the avoided values, unless that would leave fewer than `n`: then the avoided ones go last. */
export function keepEnough(list,avoid,n=1,key=x=>x){
 if(!avoid?.size)return list;
 const kept=list.filter(x=>!avoid.has(key(x)));
 return kept.length>=n?kept:[...kept,...list.filter(x=>avoid.has(key(x)))];
}
// Structures that need a photo or product shot (human first screens without a headline are mostly image-led). With no client photos, deal them only when stand-ins
// (ui-refiner photos) are acceptable; --no-photo removes them.
const PHOTO=new Set(['full-bleed','left+media','below-fold']);
export const FAMILY={'left+panel':'split','right+panel':'split','left+media':'split','full-bleed':'image','wide+stacked':'stacked','center+stacked':'stacked','left+stacked':'stacked','below-fold':'image'};

/** Share of each hero structure on human-made sites (data/hero-reference/human.json), overall or for one page kind. */
export async function humanHeroShare(kind){try{const j=JSON.parse(await fs.readFile(new URL('../data/hero-reference/human.json',import.meta.url),'utf8'));return (kind&&j.byKind?.[kind]?.share)||j.share;}catch{return null;}}
/**
 * Accent families human sites of this kind use (data/colour-reference/human.json, measured on 552 Korean, Japanese
 * and English sites in November 2026), as weights for the colour deal. Korean and Japanese pages use their own
 * country's figures when 15 or more sites of that kind were measured.
 */
export async function humanColours(kind,lang){
 try{
  const j=JSON.parse(await fs.readFile(new URL('../data/colour-reference/human.json',import.meta.url),'utf8'));
  const c=lang==='ko'?'KR':lang==='ja'?'JP':null,local=c&&kind&&j.byKind?.[`${kind}/${c}`];
  return ((local?.sites>=15&&local)||(kind&&j.byKind?.[kind])||(c&&j.byCountry?.[c])||j.all).accent;
 }catch{return null;}
}
/**
 * What human-made sites of one trade do in the page's country (data/genre-reference/human.json: hero structure,
 * first-screen ground, accent family, type; Korean and Japanese sites only). Returns {trades, entry}: the known
 * trades, and the figures for this trade and language, or null when too few sites were measured.
 */
export async function humanTrade(trade,lang){
 try{
  const j=JSON.parse(await fs.readFile(new URL('../data/genre-reference/human.json',import.meta.url),'utf8')),c=lang==='ko'?'KR':lang==='ja'?'JP':null;
  return {trades:Object.keys(j.trades||{}),entry:(c&&j.byTrade?.[`${trade}/${c}`])?{country:c,...j.byTrade[`${trade}/${c}`]}:null};
 }catch{return {trades:[],entry:null};}
}
export const PAGE_KINDS=['software','service','place','public','company','studio','media'];
/** Page character, chosen before the deal; it narrows the surfaces and faces (data/type-pairs.json "tones"). */
export const PAGE_TONES=['calm','warm','technical','bold'];
async function typeLibrary(){return JSON.parse(await fs.readFile(new URL('../data/type-pairs.json',import.meta.url),'utf8'));}
const hash=(seed,k)=>{let h=seed+7;for(const c of String(k))h=(h*31+c.charCodeAt(0))>>>0;return h%997;};
const lc=x=>String(x||'').toLowerCase();

/** Hue family of an rgb accent, matching the families in data/type-pairs.json. */
export function accentFamily(rgb){
 if(!rgb)return null;const [r,g,b]=rgb.map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2;
 if(d<.08||l<.12)return 'ink';const sat=d/(1-Math.abs(2*l-1));let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;
 if(sat<.35&&h>=12&&h<45)return 'brown';
 return h<15||h>=345?'red':h<35?'orange':h<62?'amber':h<150?'green':h<192?'teal':h<230?'blue':h<292?'indigo':'pink';
}

/**
 * Type pairings for n directions: one per voice, suited to the page kind and script, avoiding pairings
 * whose faces were picked recently for other projects; overused faces go last.
 */
export function dealType(pairs,entries,project,{n=3,seed=0,kind,script='latin'}={}){
 const recent=new Set(others(entries,project).slice(-8).flatMap(e=>(e.fonts||[]).map(lc)));
 const pool=pairs.filter(p=>p.script===script);
 const score=p=>(p.overused?4:0)+(recent.has(lc(p.display))||recent.has(lc(p.text))?2:0)+(kind&&p.kinds.length&&!p.kinds.includes(kind)?1:0);
 const order=[...pool].sort((x,y)=>score(x)-score(y)||hash(seed,x.id)-hash(seed,y.id));
 const out=[],voices=new Set();
 for(const p of order)if(out.length<n&&!voices.has(p.voice)){out.push(p);voices.add(p.voice);}
 for(const p of order)if(out.length<n&&!out.includes(p))out.push(p);
 return out.map(({id,voice,display,text})=>({id,voice,display,text}));
}

/**
 * The colour a direction reads as: its ground when that is a clear colour, otherwise its accent. In benchmark round 14
 * three pages used the same forest-green ground while their buttons were yellow or blue, so only the accent was checked
 * and all three set judges named "deep forest green" as the shared habit.
 */
export function leadColour(d){
 const bg=d?.bg;
 if(bg&&!whiteish(bg)){const f=accentFamily(bg);const [r,g,b]=bg.map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,s=mx===mn?0:(mx-mn)/(1-Math.abs(2*l-1));if(f&&f!=='ink'&&s>=.2)return bg;}
 return d?.accent??null;
}

/** Accent hue families for n directions, distinct, avoiding families picked recently elsewhere (ground or accent); indigo last. */
export function dealAccents(families,entries,project,{n=3,seed=0,weights}={}){
 const recent=others(entries,project).slice(-4).flatMap(e=>[accentFamily(leadColour(e)),accentFamily(e.accent)]).filter(Boolean);
 const score=k=>(k==='indigo'?4:0)+(recent.includes(k)?2:0);
 // Within the same penalty, families human sites of the kind use more often come first more often (a weighted draw:
 // u^(1/w)). The square root and the floor keep rarer families in play, so a set does not all go blue.
 const draw=k=>weights?((hash(seed,k)+1)/998)**(1/(Math.sqrt(weights[k]||0)+.15)):1-hash(seed,k)/997;
 return [...families].sort((x,y)=>score(x)-score(y)||draw(y)-draw(x)).slice(0,n);
}

/**
 * Surfaces: plain white for most; one direction gets a white page carried by a photo or product screen, or more
 * rarely a brand, dark or paper ground. Measured on 552 Korean, Japanese and English sites (data/colour-reference),
 * only about 2% of first screens use a full-colour ground and 5% a dark one; 52% open on a photo, and 85% of the light
 * ones are pure white (1% a warm cream). In benchmark round 16, when the odd direction was mostly paper, agents chose
 * it on 3 of 7 pages and all three set judges named the cream body as the set's shared habit.
 * Software pages get no dark ground: in benchmark round 12 all three judges read the dark dashboard with a neon
 * accent as a crypto or dev-tool template and ranked both Korean software pages 4th or 5th of 5.
 * Calm and warm pages get no dark ground either.
 */
/**
 * Colour families for n directions, within what fits the tone (data/type-pairs.json tones.*.accents), and a brand
 * ground only in a family that suits a full-colour ground (tones.*.brandGround). In benchmark round 15 any family
 * could be dealt: a budgeting app came out brown, and a full red food-bank hero and a magenta hiring page read heavy,
 * so per-page ranks fell by more than one place for Claude and Gemini.
 */
export function toneColours(lib,toneDef,surf,entries,project,{n=3,seed=0,weights}={}){
 const all=Object.keys(lib.accents),pool=toneDef?.accents?.length?toneDef.accents.filter(f=>all.includes(f)):all;
 const acc=dealAccents(pool,entries,project,{n,seed,weights});
 const bi=surf.indexOf('brand');
 if(bi>=0){
  const ground=(toneDef?.brandGround??pool).filter(f=>f!=='ink');
  if(!ground.includes(acc[bi])){
   const j=acc.findIndex(f=>ground.includes(f));
   if(j>=0)[acc[bi],acc[j]]=[acc[j],acc[bi]];
   else acc[bi]=dealAccents(ground.filter(f=>!acc.includes(f)),entries,project,{n:1,seed,weights})[0]??acc[bi];
  }
 }
 return acc;
}

export function dealSurfaces(n=3,seed=0,{kind,tone}={}){
 // A dark ground also needs a tone that carries it: in round 13 a dark food-bank page read "cold for a community food bank".
 const dark=kind!=='software'&&(!tone||tone==='technical'||tone==='bold');
 const r=hash(seed,'surface')%20,odd=r<3?'brand':dark&&r<8?'dark':r<10?'paper':'image',at=hash(seed,'slot')%n;
 return Array.from({length:n},(_,i)=>i===at?odd:'white');
}

/**
 * Faces to avoid: the overused ones in data/type-pairs.json, those picked recently for other projects, and display
 * faces that fight the page's tone (condensed or ultra-heavy faces on a calm or warm page: in the November 2026
 * benchmarks judges called condensed capitals "harsh" on a family dental page and Dela Gothic One hard to read).
 */
export function avoidFaces(pairs,entries,project,toneDef,prefFaces=[]){
 const out=new Set(pairs.filter(p=>p.overused).flatMap(p=>[p.display,p.text]));
 if(toneDef){for(const p of pairs)if(toneDef.avoidVoices.includes(p.voice))out.add(p.display);for(const f of toneDef.avoidFaces)out.add(f);}
 for(const e of others(entries,project).slice(-8))for(const f of e.fonts||[])out.add(f);
 for(const f of prefFaces)out.add(f);
 return [...out];
}

/**
 * The three directions a refine offers, each built from a different source so they start apart:
 * - familiar: what human-made sites of this kind do, from the measurements in data/ (hero structures of 406 sites,
 *   colours of 548 Korean, Japanese and English sites). Reads as a real site of its kind; the least surprising.
 * - tailored: benchmark round 12. A structure and a ground are dealt; colour, type and the look come from this
 *   client's own content. In the round-18 pilot it gave the most varied sets and ranked at or near the top per page.
 * - bold: one material (src/materials.mjs), a finished look taken from a physical thing. The most distinctive per
 *   page in the pilot, and the one judges were most split on.
 * Through round 17 all three directions were built from the same guidance and differed only in dealt parts; in the
 * pilot, three subagents that could not see each other still chose the same world and the same faces.
 */
export const LANES={familiar:'reference/lanes/familiar.md',tailored:'reference/lanes/tailored.md',bold:'reference/lanes/bold.md'};
const LANE_DIR=new URL('../skills/ui-refiner-agent/',import.meta.url);
const laneFile=lane=>path.resolve(decodeURIComponent(new URL(LANES[lane],LANE_DIR).pathname.replace(/^\/(?=[A-Za-z]:)/,'')));

/** The hero structure most human sites of the kind use, drawn by share so clients do not all get the top one. */
export function familiarStructure(human,{seed=0,noPhoto=false,avoid=null}={}){
 const all=Object.keys(HERO_STRUCTURES).filter(k=>!(noPhoto&&PHOTO.has(k))),fresh=all.filter(k=>!avoid?.has(k)),keys=fresh.length?fresh:all,w=k=>Math.max(human?.[k]??0,.02)**2; // squared: lean towards the most common structures
 const total=keys.reduce((n,k)=>n+w(k),0);let r=(hash(seed,'familiar')/997)*total;
 for(const k of keys.sort((a,b)=>w(b)-w(a))){r-=w(k);if(r<=0)return k;}
 return keys[0];
}
/** Ground for the tailored direction: white half the time, otherwise brand, paper or dark. */
export function tailoredSurface(seed=0,{kind,tone,avoid=null}={}){
 const s=tailoredSurfaceDraw(seed,{kind,tone});
 return avoid?.has(s)?'white':s;
}
function tailoredSurfaceDraw(seed=0,{kind,tone}={}){
 // Dark needs a subject that carries it: not software (round 12) and not a calm or warm page (round 13).
 const dark=kind!=='software'&&(!tone||tone==='technical'||tone==='bold'),r=hash(seed,'tailored')%10;
 return r<5?'white':r<7?'brand':r<8?'paper':dark?'dark':'brand';
}

/** A surface the person avoids also rules out the materials built on that ground (materials name grounds their own way). */
const MATERIAL_GROUND={dark:'dark',brand:'colour',paper:'tint'};

/** Writes DEAL.json into the directions folder: one familiar, one tailored and one bold direction (see LANES). */
export async function dealDirections(dir,{log,seed=Date.now()%9973,human,colours,noPhoto=false,kind,tone,lang='en',materials,trade,genre,prefs,prefsFile}={}){
 if(kind&&!PAGE_KINDS.includes(kind))throw new Error(`--kind must be one of ${PAGE_KINDS.join(', ')}`);
 if(tone&&!PAGE_TONES.includes(tone))throw new Error(`--tone must be one of ${PAGE_TONES.join(', ')}`);
 const root=path.resolve(dir);await fs.mkdir(root,{recursive:true});
 const entries=await readLog(log),project=projectOf(root),lib=await typeLibrary(),toneDef=tone?lib.tones[tone]:null;
 // The person's taste (src/preferences.mjs): what applies to this kind is left out of every lane, as far as the pools allow.
 const applied=activePrefs(prefs??await readPrefs(prefsFile,log),kind),av=avoidSets(applied);
 // A trade narrows the familiar direction to what sites of that trade do in the page's country, where enough were measured.
 const g=trade?(genre===undefined?await humanTrade(trade,lang):genre):null;
 if(trade&&g.trades.length&&!g.trades.includes(trade))throw new Error(`--trade must be one of ${g.trades.join(', ')}`);
 const local=g?.entry??null;
 const share=human!==undefined?human:local?.hero?.share??await humanHeroShare(kind),script=lang==='ja'?'ja':lang==='ko'?'ko':'latin';
 // Familiar: the common structure, plain white (carried by a photo when photos are allowed), a common accent.
 const fKey=familiarStructure(share,{seed,noPhoto,avoid:av.hero});
 const weights=colours!==undefined?colours:local?.colour?.accent??await humanColours(kind,lang),pool=keepEnough(toneDef?.accents?.length?toneDef.accents.filter(a=>lib.accents[a]):Object.keys(lib.accents),av.accent,1);
 const fAccent=dealAccents(pool,entries,project,{n:1,seed,weights})[0];
 // Tailored and bold: two more structures, not recently chosen for other projects and not the familiar one's.
 const rest=dealStructures(entries,project,{n:8,seed,human:share,noPhoto,avoid:av.hero}).filter(k=>k!==fKey),otherFam=rest.filter(k=>FAMILY[k]!==FAMILY[fKey]);
 const allMats=materials??await loadMaterials(),avoidMat=m=>av.material.has(m.slug)||[...av.surface].some(g=>MATERIAL_GROUND[g]===m.ground),okMats=allMats.filter(m=>!avoidMat(m));
 const mats=dealMaterials(okMats.length?okMats:allMats,entries,project,{n:2,seed,kind,tone,noPhoto});
 if(!mats.length)throw new Error('No materials found; expected skills/ui-refiner-agent/reference/materials/*.md');
 // The bold structure suits its material: photo-led for one that needs photographs, no photo for one that rarely uses them.
 const m=mats[0],suits=k=>m.photo==='required'?PHOTO.has(k):m.photo==='rare'?!PHOTO.has(k):true;
 const bKey=otherFam.find(suits)??rest.find(suits)??otherFam[0]??rest[0],tKey=otherFam.find(k=>k!==bKey&&FAMILY[k]!==FAMILY[bKey])??rest.find(k=>k!==bKey);
 const surf=tailoredSurface(seed,{kind,tone,avoid:av.surface}),at=(lane,key,extra)=>({lane,file:laneFile(lane),key,brief:HERO_STRUCTURES[key],humanShare:share?.[key]??null,...extra});
 const structures=[
  at('familiar',fKey,{surface:{key:noPhoto?'white':'image',brief:lib.surfaces[noPhoto?'white':'image']},accent:{family:fAccent,brief:lib.accents[fAccent]},...(local?{measured:{trade,country:local.country,sites:local.sites,ground:local.colour?.ground??null,type:local.type}}:{})}),
  at('tailored',tKey,{surface:{key:surf,brief:lib.surfaces[surf]}}),
  at('bold',bKey,{material:{slug:m.slug,name:m.name,brief:m.brief,ground:m.ground,file:m.file},alternate:mats[1]?{slug:mats[1].slug,name:mats[1].name,brief:mats[1].brief,file:mats[1].file}:null})
 ].map((d,i)=>({label:String.fromCharCode(65+i),...d}));
 const deal={schemaVersion:7,kind:kind??null,trade:trade??null,tradeMeasured:trade?!!local:null,tone:tone??null,toneBrief:toneDef?.brief??null,lang,script,avoidFaces:avoidFaces(lib.pairs,entries,project,toneDef,applied.filter(p=>p.axis==='face').map(p=>p.value)),preferences:applied.map(({axis,value,kind,said})=>({axis,value,kind,said})),structures};
 await fs.writeFile(path.join(root,DEAL_FILE),JSON.stringify(deal,null,1)+'\n');
 return {...deal,file:path.join(root,DEAL_FILE)};
}
export async function readDeal(dir){try{return JSON.parse(await fs.readFile(path.join(path.resolve(dir),DEAL_FILE),'utf8'));}catch{return null;}}

const close=(a,b)=>a&&b&&a.every((v,k)=>Math.abs(v-b[k])<=10);
const whiteish=rgb=>Math.min(...rgb)>=247&&Math.max(...rgb)-Math.min(...rgb)<=8;

/** Warnings against the log (other projects only) and against the deal, per direction. */
export function historyWarnings(items,entries,project,deal=null){
 const prev=others(entries,project).slice(-10).reverse(),w=[];
 for(const d of items){
  const assigned=deal?.structures?.find(s=>s.label===d.label);
  if(assigned&&d.hero&&assigned.key!==d.hero)w.push({id:'deal-mismatch',a:d.label,c:assigned.key,d:d.hero});
  if(assigned?.type&&d.fonts?.length&&![assigned.type.display,assigned.type.text].some(f=>d.fonts.map(lc).includes(lc(f))))w.push({id:'deal-type',a:d.label,c:assigned.type.display+' + '+assigned.type.text,d:d.fonts.join(' + ')});
  const lead=leadColour(d);
  if(assigned?.accent&&lead&&accentFamily(lead)!==assigned.accent.family)w.push({id:'deal-accent',a:d.label,c:assigned.accent.family,d:accentFamily(d.accent)});
  const hero=prev.slice(0,3).find(e=>e.hero&&e.hero===d.hero);
  if(hero)w.push({id:'repeat-hero',a:d.label,c:d.hero,page:hero.page});
  const pair=x=>(x||[]).slice(0,2).join(' + ');
  const fonts=d.fonts?.length&&prev.find(e=>pair(e.fonts)===pair(d.fonts));
  if(fonts)w.push({id:'repeat-fonts',a:d.label,c:pair(d.fonts),page:fonts.page});
  const surf=d.bg&&!whiteish(d.bg)&&prev.slice(0,5).find(e=>close(e.bg,d.bg));
  if(surf)w.push({id:'repeat-surface',a:d.label,c:d.bg,page:surf.page});
 const hue=c=>{const [r,g,b]=c.map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d)return null;const h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360;};
  const ah=lead&&hue(lead),acc=ah!=null&&prev.slice(0,3).find(e=>{const el=leadColour(e),eh=el&&hue(el);return eh!=null&&Math.min(Math.abs(eh-ah),360-Math.abs(eh-ah))<=18;});
  if(acc)w.push({id:'repeat-accent',a:d.label,c:lead,page:acc.page});
 }
 return w;
}

/**
 * Pick-time note, not a warning: when the last `run` picks for other projects were all plain white,
 * point at the dealt non-white directions. Human sites are white 82% of the time, so one white pick is
 * normal; a run of them is how round 9 put 8 of 8 pages on white and read as one template.
 */
export function pickNotes(items,entries,project,run=4){
 const prev=others(entries,project).filter(e=>e.bg).slice(-run),odd=items.filter(d=>d.bg&&!whiteish(d.bg)).map(d=>d.label);
 return prev.length===run&&prev.every(e=>whiteish(e.bg))&&odd.length&&odd.length<items.length?[{id:'white-run',n:run,a:odd.join(', ')}]:[];
}

/** What a familiar page is allowed: its one plain typeface is the direction, not a tell. */
export const FAMILIAR_TYPE={signal:'generic-type',reason:'familiar direction: one plain, widely used family on purpose'};

/** The person's own words about the pick, kept verbatim as data: control characters dropped, at most 500 characters. */
export function cleanSaid(said){
 if(said==null)return null;
 const s=String(said).replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
 return s?[...s].slice(0,500).join(''):null;
}

/** What a direction looked like, for the log: the same fields as a pick, without project or date. */
const lookOf=(item,deal)=>{const dealt=deal?.structures?.find(x=>x.label===item.label);
 return {label:item.label,lane:dealt?.lane??null,material:dealt?.material?(item.material??dealt.material.slug):null,concept:item.note?.concept??null,hero:item.hero??null,fonts:item.fonts??[],bg:item.bg??null,accent:item.accent??null};};

/**
 * Appends the picked direction (by label) from the last `directions` run to the log, with the directions shown but not
 * picked (`rejected`) and, when given, the person's own words about the choice (`said`). Only the pick's own fields feed
 * later deals; the rejected looks were never shipped, so they do not count as repeats across clients. Picking the familiar
 * direction also writes its plain typeface into the project's .ui-refiner/allow.json, so later scans report it without scoring it.
 */
export async function recordChoice(dir,{pick,page,log,said}={}){
 const root=path.resolve(dir);
 let sheet;try{sheet=JSON.parse(await fs.readFile(path.join(root,SHEET_JSON),'utf8'));}catch{throw new Error(`Run "ui-refiner directions ${dir}" first; ${SHEET_JSON} is missing.`);}
 const item=sheet.items.find(d=>d.label===String(pick||'').toUpperCase());
 if(!item)throw new Error(`--pick must be one of ${sheet.items.map(d=>d.label).join(', ')}`);
 const entries=await readLog(log),deal=await readDeal(root);
 const {label,...look}=lookOf(item,deal);
 const entry={lane:look.lane,material:look.material,date:new Date().toISOString().slice(0,10),project:projectOf(root),page:page||path.basename(projectOf(root)),label,concept:look.concept,hero:look.hero,fonts:look.fonts,bg:look.bg,accent:look.accent,
  said:cleanSaid(said),rejected:sheet.items.filter(d=>d.label!==item.label).map(d=>lookOf(d,deal))};
 entries.push(entry);
 await fs.writeFile(path.join(root,'PICK.json'),JSON.stringify({...entry,selectionId:randomUUID()},null,1)+'\n');
 const allowed=entry.lane==='familiar'?(await addAllow(path.join(projectOf(root),ALLOW_FILE),FAMILIAR_TYPE)).file:null;
 return {entry,allowed,file:await writeLog(entries.slice(-200),log)};
}
