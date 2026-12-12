// Per-site features for the impression classification: stored scan metrics plus pixel statistics of the desktop
// screenshot (first screen and first four screens). Writes features.jsonl, one site per line.
// Appends sites not yet in data/archetypes/features.jsonl. node scripts/archetypes/features.mjs
import fs from 'node:fs';import path from 'node:path';import {PNG} from 'pngjs';
import {RAW,file,requireRaw} from './lib.mjs';
import {featureRow,pngSize} from '../../src/impression.mjs';
requireRaw();
const G=RAW,OUT=file('features.jsonl');
const done=new Set();try{for(const l of fs.readFileSync(OUT,'utf8').split('\n'))if(l)done.add(JSON.parse(l).id);}catch{}
const outFd=fs.openSync(OUT,'a');

let count=0;
for(const g of fs.readdirSync(G).filter(x=>/^(KR|JP)-/.test(x)).sort()){
 const country=g.slice(0,2),trade=g.slice(3);
 for(const site of fs.readdirSync(path.join(G,g)).sort()){
  const id=`${g}/${site}`;if(done.has(id))continue;
  const dir=path.join(G,g,site);let j;try{j=JSON.parse(fs.readFileSync(path.join(dir,'scan.json'),'utf8'));}catch{continue;}
  const d=j.raw?.find(r=>r.viewport==='desktop')?.metrics,mo=j.raw?.find(r=>r.viewport==='mobile')?.metrics;if(!d)continue;
  const lang=country==='KR'?'ko':'ja';if(j.lang&&j.lang!==lang)continue;
  const desk=path.join(dir,'scan-desktop.png'),mob=path.join(dir,'scan-mobile.png'),heights={desktop:pngSize(desk)?.h,mobile:pngSize(mob)?.h};
  let desktopPng=null,pxError;try{desktopPng=PNG.sync.read(fs.readFileSync(desk));}catch(e){pxError=String(e.message).slice(0,60);}
  const f={id,country,trade,url:j.url,...featureRow(d,mo,{desktopPng,heights})};if(pxError)f.pxError=pxError;
  fs.writeSync(outFd,JSON.stringify(f)+'\n');if(++count%100===0)console.log(count,id);
 }
}
console.log('done',count);
