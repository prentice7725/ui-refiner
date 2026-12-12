// Shared paths and definitions for the archetype pipeline that the themes are measured from.
//
// The raw scans (scan.json and screenshots per site, several GB) are not committed; set
// UI_REFINER_GENRES_RAW to their folder (default local/reference-raw/genres in this checkout, git-ignored, laid out as <COUNTRY-trade>/<host>/).
// Everything derived from them that the themes rest on is small and kept in data/archetypes.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const REPO=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const RAW=process.env.UI_REFINER_GENRES_RAW||path.join(REPO,'local','reference-raw','genres');
export const DATA=path.join(REPO,'data','archetypes');
export const file=name=>path.join(DATA,name);

// Archetype names and purpose families live with the feature definitions in src/impression.mjs.
export {NAMES,FAMILIES,familyOf} from '../../src/impression.mjs';

export const readJson=name=>JSON.parse(fs.readFileSync(file(name),'utf8'));
export const writeJson=(name,value)=>fs.writeFileSync(file(name),JSON.stringify(value,null,1)+'\n');
/** Feature rows (one per measured site), only those with screenshot pixels. */
export const readFeatures=()=>fs.readFileSync(file('features.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(r=>r.px4);
/** The desktop metrics of one site's raw scan, or null when the raw scans are not on this machine. */
export function rawMetrics(id){
 try{const j=JSON.parse(fs.readFileSync(path.join(RAW,id,'scan.json'),'utf8'));return j.raw.find(r=>r.viewport==='desktop').metrics;}
 catch{return null;}
}
export function requireRaw(){
 if(!fs.existsSync(RAW)){console.error(`Raw scans not found at ${RAW}. Set UI_REFINER_GENRES_RAW to the folder of <COUNTRY-trade>/<host>/scan.json.`);process.exit(2);}
}
