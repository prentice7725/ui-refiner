// Project memory: what was decided for one client's project, kept in the project as .ui-refiner/ so the next session,
// or the next agent, starts from it instead of from nothing.
//   brand.json             the client's own look as `keep record` measured it on the original (written by the tool)
//   decisions.json         what the person approved, each with their words
//   rejected-patterns.json what the person turned down, each with their words
//   history/               one small JSON per run of keep check, theme recommend and theme starter (written by the tool)
//   allow.json             AI-look signals the project keeps on purpose (src/allow.mjs; ui-refiner-allow.json is still read)
// Facts are recorded by the commands that measure them. Approvals and rejections are recorded only with `memory approve`
// or `memory reject` and the person's own words (--said), as preferences are: nothing the person did not say gets in.
// Entries are never deleted: retiring one keeps it readable with its date. Read by theme recommend (rejected themes are
// left out, an approved one goes first), theme starter (an approved colour or face, else the measured brand colour),
// directions deal (rejected hero structures, faces, accents, surfaces and materials are not dealt) and memory show.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {logPath,cleanSaid} from './refine-log.mjs';
import {validatePref,AXES as PREF_AXES} from './preferences.mjs';
import {parseHex} from './theme-starter.mjs';

export const MEMORY_DIR='.ui-refiner';
export const AXES={theme:'a theme, by id (theme list)',colour:'a brand colour, #rrggbb',...PREF_AXES};
const FILES={approve:'decisions.json',reject:'rejected-patterns.json'};
const HISTORY_KEEP=200;

/** The global folder of the refine log and preferences (~/.ui-refiner): never a project's memory. */
const globalHome=()=>path.resolve(path.dirname(logPath()));
const isLocal=t=>t&&!/^https?:/i.test(t);

/**
 * The project folder whose .ui-refiner/ holds the memory: the nearest one above a local page (or the working
 * directory for a URL), up to the repository root. With none yet, the page's folder (or the working directory).
 */
export function findProject(target,cwd=process.cwd()){
 const start=isLocal(target)?path.dirname(path.resolve(cwd,String(target).replace(/^file:\/\//,''))):path.resolve(cwd);
 for(let d=start;;){
  const m=path.join(d,MEMORY_DIR);
  if(path.resolve(m)!==globalHome()&&fss.existsSync(m)&&fss.statSync(m).isDirectory())return d;
  if(fss.existsSync(path.join(d,'.git')))break;
  const up=path.dirname(d);if(up===d)break;d=up;
 }
 return start;
}
const dirOf=root=>path.join(root,MEMORY_DIR);
async function readJson(file,fallback){try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw Error(`${file}: ${e.message}`);}}
async function writeJson(file,value){await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(value,null,1)+'\n');return file;}

/** Checks a value for an axis: themes against the catalogue, colours as hex, the rest as preferences check them. */
export function validateDecision(axis,value,{themes=[],materials=[]}={}){
 if(!AXES[axis])throw Error(`axis must be one of ${Object.keys(AXES).join(', ')}`);
 if(axis==='theme'){const v=String(value||'').trim().toLowerCase();if(themes.length&&!themes.includes(v))throw Error(`Unknown theme ${value}. Themes: ${themes.join(', ')}`);if(!v)throw Error('theme needs a value');return v;}
 if(axis==='colour'){const v=parseHex(value);if(!v)throw Error(`colour needs a hex value such as #0b5cab (got ${value})`);return v;}
 return validatePref(axis,value,{materials});
}

async function entries(root,verdict){const j=await readJson(path.join(dirOf(root),FILES[verdict]),{schemaVersion:1,entries:[]});return Array.isArray(j.entries)?j.entries:[];}
const sameValue=(e,axis,value)=>e.axis===axis&&String(e.value).toLowerCase()===String(value).toLowerCase();

/**
 * Records an approval or a rejection with the person's words. A new entry for the same axis and value replaces the
 * old one of that verdict, and retires the opposite verdict: approving a theme the person once rejected ends the rejection.
 */
export async function addDecision(root,{verdict,axis,value,said,reason,themes,materials}){
 if(!FILES[verdict])throw Error('verdict must be approve or reject');
 const s=cleanSaid(said);if(!s)throw Error(`memory ${verdict} requires --said with the person's own words`);
 const v=validateDecision(axis,value,{themes,materials}),date=new Date().toISOString().slice(0,10);
 const mine=await entries(root,verdict),other=await entries(root,verdict==='approve'?'reject':'approve');
 const entry={id:`${verdict}:${axis}:${v}:${mine.length+1}`,axis,value:v,said:s,...(reason?{reason:String(reason).trim()}:{}),date,status:'active'};
 for(const e of mine)if(e.status==='active'&&sameValue(e,axis,v)){e.status='replaced';e.until=date;e.replacedBy=entry.id;}
 let ended=0;for(const e of other)if(e.status==='active'&&sameValue(e,axis,v)){e.status='retired';e.until=date;e.retiredBy=entry.id;ended++;}
 mine.push(entry);
 const file=await writeJson(path.join(dirOf(root),FILES[verdict]),{schemaVersion:1,entries:mine});
 if(ended)await writeJson(path.join(dirOf(root),FILES[verdict==='approve'?'reject':'approve']),{schemaVersion:1,entries:other});
 return {entry,file,ended};
}

/** Retires the active approvals and rejections for an axis and value. */
export async function retireDecision(root,{axis,value}){
 if(!AXES[axis])throw Error(`axis must be one of ${Object.keys(AXES).join(', ')}`);
 const date=new Date().toISOString().slice(0,10);let n=0;
 for(const verdict of Object.keys(FILES)){
  const list=await entries(root,verdict);let touched=false;
  for(const e of list)if(e.status==='active'&&sameValue(e,axis,String(value).trim())){e.status='retired';e.until=date;n++;touched=true;}
  if(touched)await writeJson(path.join(dirOf(root),FILES[verdict]),{schemaVersion:1,entries:list});
 }
 return {retired:n};
}

/** The client's own look from a keep record inventory (its desktop brand record), as the tool measured it. */
export async function recordBrand(root,{target,brand}){
 const d=brand?.desktop;if(!d)return null;
 const value={schemaVersion:1,measuredFrom:target,date:new Date().toISOString().slice(0,10),
  colour:d.colours?.[0]?.share>=.15?d.colours[0].colour:null,colours:(d.colours||[]).slice(0,4),faces:d.faces||[],
  logo:d.logo?{kind:d.logo.kind,file:d.logo.file,name:d.logo.name,ratio:d.logo.ratio}:null,
  actions:{desktop:d.actions||{},mobile:brand.mobile?.actions||{}}};
 return writeJson(path.join(dirOf(root),'brand.json'),value);
}

/** Appends one run to history/ (a small summary, never the page), keeping the newest few hundred. */
export async function addHistory(root,command,summary){
 const dir=path.join(dirOf(root),'history'),stamp=new Date().toISOString().replace(/[:.]/g,'-');
 // Two runs in the same millisecond get their own files, numbered in order, so neither overwrites the other.
 let n=0;while(fss.existsSync(path.join(dir,`${stamp}-${String(n).padStart(3,'0')}-${command}.json`)))n++;
 const file=await writeJson(path.join(dir,`${stamp}-${String(n).padStart(3,'0')}-${command}.json`),{command,date:new Date().toISOString(),...summary});
 const all=(await fs.readdir(dir)).filter(f=>f.endsWith('.json')).sort();
 for(const f of all.slice(0,Math.max(0,all.length-HISTORY_KEEP)))await fs.rm(path.join(dir,f),{force:true});
 return file;
}

/** Everything the project remembers; `exists` is false when there is no .ui-refiner/ yet. */
export async function readMemory(root,{history=8}={}){
 const dir=dirOf(root),exists=fss.existsSync(dir);
 const [approved,rejected]=await Promise.all(['approve','reject'].map(v=>entries(root,v)));
 let runs=[];
 if(exists){const h=path.join(dir,'history');const names=fss.existsSync(h)?(await fs.readdir(h)).filter(f=>f.endsWith('.json')).sort().slice(-history):[];
  runs=await Promise.all(names.map(f=>readJson(path.join(h,f),null)));}
 return {root,dir,exists,brand:await readJson(path.join(dir,'brand.json'),null),
  approved:approved.filter(e=>e.status==='active'),rejected:rejected.filter(e=>e.status==='active'),
  retired:[...approved,...rejected].filter(e=>e.status!=='active').length,history:runs.filter(Boolean)};
}

/** The project's rejections as preference entries, for the directions deal to leave out. */
export const rejectedPrefs=memory=>memory.rejected.filter(e=>PREF_AXES[e.axis]).map(e=>({axis:e.axis,value:e.value,kind:null,said:e.said,date:e.date,status:'active',source:'project'}));
/** The approved value of an axis, newest first, or null. */
export const approvedValue=(memory,axis)=>memory.approved.filter(e=>e.axis===axis).at(-1)?.value??null;
