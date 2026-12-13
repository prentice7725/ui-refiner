// Builds data/archetypes/lexicon.json: what the words of a page say about its purpose family and its trade, learned
// from the visible text of the measured sites (the raw scans' desktop metrics.text). `theme recommend` reads it.
//   node scripts/archetypes/lexicon.mjs [--cv]
// --cv first reports five-fold cross-validation of the models as they are stored (rounded, sparse).
import fs from 'node:fs';
import path from 'node:path';
import {RAW,readJson,requireRaw,file} from './lib.mjs';
import {FAMILIES,familyOf} from '../../src/impression.mjs';
import {tokens,trainLexicon,guessFamily} from '../../src/trade-guess.mjs';

requireRaw();
const rows=fs.readFileSync(file('features.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse);
const docs=rows.map(r=>{
 const scan=JSON.parse(fs.readFileSync(path.join(RAW,r.id,'scan.json'),'utf8'));
 const text=scan.raw.find(v=>v.viewport==='desktop')?.metrics?.text||'';
 return {id:r.id,trade:r.trade,family:familyOf(r.trade),tokens:tokens(text),text};
});
const trades=[...new Set(docs.map(d=>d.trade))].sort();
const MODELS={family:{classes:Object.keys(FAMILIES),label:d=>d.family,keep:8000},trade:{classes:trades,label:d=>d.trade,keep:3000}};

// Stored sparse: weights under 0.2 are left out. Cross-validated (2026-12-13), that costs the family model nothing
// (first 83.9% against 84.0%) and the trade model 1.6 points (64.3% against 65.9%), for a file a quarter the size.
const TH=.2;
const store=lex=>({classes:lex.classes,sites:lex.sites,bias:lex.bias.map(v=>Math.round(v*100)/100),
 weights:Object.fromEntries(Object.entries(lex.weights).map(([t,w])=>[t,Object.fromEntries(w.map((v,k)=>[k,Math.round(v*100)/100]).filter(([,v])=>Math.abs(v)>=TH))]).filter(([,w])=>Object.keys(w).length))});

if(process.argv.includes('--cv')){
 for(const [name,m] of Object.entries(MODELS)){
  let first=0,two=0,three=0,sure=0,sureRight=0;
  for(let k=0;k<5;k++){
   const lex=store(trainLexicon(docs.filter((d,i)=>i%5!==k),m));
   docs.forEach((d,i)=>{if(i%5!==k)return;const r=guessFamily(d.text,lex).ranked,want=m.label(d);
    first+=r[0].name===want;two+=r.slice(0,2).some(x=>x.name===want);three+=r.slice(0,3).some(x=>x.name===want);
    if(r[0].share>=.6){sure++;sureRight+=r[0].name===want;}});
  }
  const pc=v=>(100*v/docs.length).toFixed(1)+'%';
  console.log(`${name}: first ${pc(first)}, first two ${pc(two)}, first three ${pc(three)}; share ≥ 0.6 on ${pc(sure)} of pages, right on ${(100*sureRight/sure).toFixed(1)}% of those`);
 }
}
const out={built:new Date().toISOString().slice(0,10),sites:docs.length,source:'visible text of the measured sites (desktop scan)',
 family:store(trainLexicon(docs,MODELS.family)),trade:store(trainLexicon(docs,MODELS.trade))};
fs.writeFileSync(file('lexicon.json'),JSON.stringify(out)+'\n');
console.log(`lexicon.json: ${Object.keys(out.family.weights).length} family tokens, ${Object.keys(out.trade.weights).length} trade tokens, ${Math.round(fs.statSync(file('lexicon.json')).size/1024)} KB`);
