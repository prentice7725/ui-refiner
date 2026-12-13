// Which purpose family (place, care, public, shop, business, creative) a page's words belong to, learned from the
// visible text of the 2,326 measured Korean and Japanese sites (scripts/archetypes/lexicon.mjs builds
// data/archetypes/lexicon.json). Korean and Japanese are cut into character pairs, other scripts into words, so one
// model reads both languages and no word list is written by hand.
import fs from 'node:fs';
import path from 'node:path';
import {ARCHETYPES_DIR,FAMILIES} from './impression.mjs';

const CJK=/[぀-ヿ㐀-鿿가-힣]+/g,LATIN=/[a-z][a-z'-]{2,}/g;

/** The distinct tokens of a text: pairs of Hangul, kana or kanji characters, and Latin words of three letters or more. */
export function tokens(text){
 const s=String(text||'').normalize('NFKC').toLowerCase(),out=new Set();
 for(const run of s.match(CJK)||[])for(let i=0;i+1<run.length;i++)out.add(run.slice(i,i+2));
 for(const w of s.match(LATIN)||[])out.add(w);
 return out;
}

// A seeded generator, so the committed lexicon rebuilds the same from the same scans.
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;};

/**
 * Multinomial logistic regression over the tokens each page has (present or not, scaled by 1/sqrt of their count).
 * Cross-validated on the measured sites by scripts/archetypes/lexicon.mjs --cv (figures in data/archetypes/README.md).
 * Naive Bayes on the same tokens put the right family first on 62% of pages; this model on about 84%.
 */
export function trainLexicon(docs,{classes=Object.keys(FAMILIES),label=d=>d.family,minDf=3,l2=1e-3,epochs=30,lr=.5,keep=8000,seed=7}={}){
 const fams=classes,K=fams.length,df=new Map();
 for(const d of docs)for(const t of d.tokens)df.set(t,(df.get(t)||0)+1);
 const W=new Map();for(const [t,c] of df)if(c>=minDf)W.set(t,new Float64Array(K));
 const b=new Float64Array(K),rand=rng(seed),idx=docs.map((_,i)=>i),ys=docs.map(d=>fams.indexOf(label(d))),toks=docs.map(d=>[...d.tokens].filter(t=>W.has(t)));
 for(let e=0;e<epochs;e++){
  for(let i=idx.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]];}
  const a=lr/(1+e*.2);
  for(const i of idx){
   const ts=toks[i],x=1/Math.sqrt(ts.length||1),z=Array.from(b);
   for(const t of ts){const w=W.get(t);for(let k=0;k<K;k++)z[k]+=w[k]*x;}
   const p=softmax(z);
   for(let k=0;k<K;k++){const g=p[k]-(k===ys[i]?1:0);b[k]-=a*g;for(const t of ts){const w=W.get(t);w[k]-=a*(g*x+l2*w[k]);}}
  }
 }
 const kept=[...W].map(([t,w])=>[t,w,Math.max(...w.map(Math.abs))]).sort((p,q)=>q[2]-p[2]).slice(0,keep);
 const r=v=>Math.round(v*1000)/1000;
 return {classes:fams,sites:docs.length,bias:Array.from(b,r),weights:Object.fromEntries(kept.map(([t,w])=>[t,Array.from(w,r)]))};
}

const softmax=z=>{const mx=Math.max(...z),e=z.map(v=>Math.exp(v-mx)),s=e.reduce((a,c)=>a+c,0);return e.map(v=>v/s);};

/** Families from most to least likely for a text, each with its probability; hits counts the tokens the lexicon knows. */
export function guessFamily(text,lex){
 const ts=[...tokens(text)].filter(t=>lex.weights[t]),x=1/Math.sqrt(ts.length||1),z=[...lex.bias];
 // Weights are an array per token while training, a sparse {class index: weight} once stored.
 for(const t of ts)for(const [k,v] of Object.entries(lex.weights[t]))z[k]+=v*x;
 const p=softmax(z);
 return {hits:ts.length,ranked:lex.classes.map((name,k)=>({name,share:Math.round(p[k]*100)/100})).sort((a,c)=>c.share-a.share)};
}

let cached=null;
/** The stored models: {family, trade}, each {classes, bias, weights}. */
export function loadLexicon(dir=ARCHETYPES_DIR){
 if(!cached||cached.dir!==dir)cached={dir,lex:JSON.parse(fs.readFileSync(path.join(dir,'lexicon.json'),'utf8'))};
 return cached.lex;
}
