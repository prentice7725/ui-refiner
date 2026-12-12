// k-means on standardized impression features.
//   node scripts/archetypes/cluster.mjs [k...]   prints silhouette and sizes per k (default 5–12)
//   node scripts/archetypes/cluster.mjs 8 --write  also writes data/archetypes/clusters-k8-candidate.json
// The themes rest on data/archetypes/clusters.json, the k=8 run of November 2026; a new run is only a candidate,
// because its archetype indices and names would not match the themes. New sites join that run with assign.mjs.
import fs from 'node:fs';
import {readFeatures,file} from './lib.mjs';

const rows=readFeatures();
// The features, weights and standardization are shared with `ui-refiner similarity` (src/impression.mjs).
import {F,raw,standardizer,d2} from '../../src/impression.mjs';
export {F,raw,standardizer,d2};

const run=process.argv[1]?.replace(/\\/g,'/').endsWith('archetypes/cluster.mjs');
if(run){
 const X0=rows.map(raw),z=standardizer(rows),X=X0.map(z);
 let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const kmeans=(k,inits=12)=>{let best=null;
  for(let t=0;t<inits;t++){// k-means++
   const C=[X[Math.floor(rnd()*X.length)]];while(C.length<k){const ds=X.map(x=>Math.min(...C.map(c=>d2(x,c))));const tot=ds.reduce((a,b)=>a+b,0);let r=rnd()*tot,i=0;while((r-=ds[i])>0)i++;C.push(X[i]);}
   const A=new Array(X.length).fill(0);
   for(let it=0;it<60;it++){let moved=0;for(let i=0;i<X.length;i++){let bi=0,bd=Infinity;for(let c=0;c<k;c++){const d=d2(X[i],C[c]);if(d<bd){bd=d;bi=c;}}if(A[i]!==bi){A[i]=bi;moved++;}}
    for(let c=0;c<k;c++){const m=X.filter((_,i)=>A[i]===c);if(m.length)C[c]=m[0].map((_,j)=>m.reduce((s,x)=>s+x[j],0)/m.length);}if(!moved)break;}
   const sse=X.reduce((s,x,i)=>s+d2(x,C[A[i]]),0);if(!best||sse<best.sse)best={A,C,sse};}
  return best;};
 const silhouette=(A,k,n=600)=>{const idx=[...X.keys()].sort(()=>rnd()-.5).slice(0,n);let s=0;
  for(const i of idx){const by=new Array(k).fill(0),cnt=new Array(k).fill(0);for(const j of idx){if(i===j)continue;by[A[j]]+=Math.sqrt(d2(X[i],X[j]));cnt[A[j]]++;}
   const a=by[A[i]]/Math.max(1,cnt[A[i]]);let b=Infinity;for(let c=0;c<k;c++)if(c!==A[i]&&cnt[c])b=Math.min(b,by[c]/cnt[c]);s+=(b-a)/Math.max(a,b);}return s/idx.length;};
 const ks=process.argv.slice(2).filter(a=>/^\d+$/.test(a)).map(Number),write=process.argv.includes('--write');
 for(const k of ks.length?ks:[5,6,7,8,9,10,11,12]){
  seed=k*101;const r=kmeans(k);const sizes=new Array(k).fill(0);r.A.forEach(a=>sizes[a]++);
  console.log(`k=${k} silhouette=${silhouette(r.A,k).toFixed(3)} sizes=${sizes.sort((a,b)=>b-a).join(',')}`);
  if(write&&ks.length===1){
   const out=[...Array(k).keys()].map(c=>({cluster:c,n:r.A.filter(a=>a===c).length,profile:Object.fromEntries(F.map(([name],j)=>{const m=rows.map((_,i)=>i).filter(i=>r.A[i]===c);return [name,+(m.reduce((s,i)=>s+X0[i][j],0)/m.length).toFixed(3)];}))}));
   fs.writeFileSync(file(`clusters-k${k}-candidate.json`),JSON.stringify({k,features:F.map(f=>f[0]),base:rows.map(r=>r.id),assign:Object.fromEntries(rows.map((row,i)=>[row.id,r.A[i]])),clusters:out},null,1)+'\n');
  }
 }
}
