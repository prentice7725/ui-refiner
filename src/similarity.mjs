// How alike pages look, measured in the impression space the themes were built on (src/impression.mjs: 23 features
// from the rendered page and its desktop screenshot). Three comparisons:
// - the given pages with each other, so a set of clients' pages does not converge on one look;
// - each page with the sample of the theme it started from, so a theme-built page is more than the sample with new words;
// - each page with the measured KR/JP sites of its trade: the nearest ones, its archetype, and how typical it is there.
// Distances are read against the 2,326 measured sites: how close each one is to its own nearest neighbour.
// Advisory: it writes similarity.json, SIMILARITY.md and a side-by-side sheet (similarity.html) and exits 0.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {scanUrl,scanTarget} from './scan.mjs';
import {heroSkeleton,accentOf} from './directions.mjs';
import {accentFamily} from './refine-log.mjs';
import {ARCHETYPES_DIR,NAMES,FAMILIES,featureRow,pngSize,readPng,F,raw,standardizer,d2} from './impression.mjs';
import {THEMES_DIR,VARIANTS} from './theme-starter.mjs';

export const OUT_JSON='similarity.json',OUT_MD='SIMILARITY.md',OUT_HTML='similarity.html';
const REPO=fileURLToPath(new URL('..',import.meta.url));
const RAW=()=>process.env.UI_REFINER_GENRES_RAW||path.join(REPO,'local','reference-raw','genres');
const hex=c=>c?'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''):null;
const quantile=(sorted,q)=>sorted[Math.floor(q*(sorted.length-1))];
const round=v=>Math.round(v*100)/100;

let cached=null;
/** The measured sites in the standardized space, their archetype centroids and how far each is from its nearest neighbour. */
export function loadReference(dir=ARCHETYPES_DIR){
 if(cached?.dir===dir)return cached;
 const rows=fss.readFileSync(path.join(dir,'features.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(r=>r.px4);
 const K=JSON.parse(fss.readFileSync(path.join(dir,'clusters.json'),'utf8'));
 const inBase=new Set(K.base),z=standardizer(rows.filter(r=>inBase.has(r.id))),X=rows.map(r=>z(raw(r)));
 const centroid=list=>list[0].map((_,j)=>list.reduce((s,x)=>s+x[j],0)/list.length);
 const C=[...Array(K.k).keys()].map(c=>centroid(X.filter((_,i)=>inBase.has(rows[i].id)&&K.assign[rows[i].id]===c)));
 const nn=X.map((x,i)=>{let best=Infinity;for(let j=0;j<X.length;j++)if(j!==i){const d=d2(x,X[j]);if(d<best)best=d;}return Math.sqrt(best);}).sort((a,b)=>a-b);
 cached={dir,rows,X,z,C,centroid,nn,scale:{tooClose:round(quantile(nn,.05)),close:round(quantile(nn,.25)),median:round(quantile(nn,.5)),sites:rows.length}};
 return cached;
}

/** Share (0–100) of measured sites whose nearest neighbour is farther away than `d`. */
export const closerThan=(d,ref)=>Math.round(100*ref.nn.filter(x=>x>d).length/ref.nn.length);
export const verdictOf=(d,ref)=>d<ref.scale.tooClose?'too-close':d<ref.scale.close?'close':'distinct';

const whiteish=c=>c&&Math.min(...c)>=247&&Math.max(...c)-Math.min(...c)<=8;
/** Look traits two pages share: the levers to pull them apart. A white page is the human norm and is not listed. */
export function sharedTraits(a,b){
 const out=[];
 if(a.hero&&a.hero===b.hero)out.push({id:'hero',value:a.hero});
 if(a.display&&a.display===b.display)out.push({id:'display-font',value:a.display});
 if(a.body&&a.body===b.body&&a.body!==a.display)out.push({id:'body-font',value:a.body});
 if(a.accent&&a.accent===b.accent)out.push({id:'accent',value:a.accent});
 if(a.bg&&b.bg&&!(whiteish(a.bg)&&whiteish(b.bg))&&Math.hypot(...a.bg.map((v,i)=>v-b.bg[i]))<=12)out.push({id:'surface',value:hex(a.bg)});
 return out;
}

/** Features where both pages sit far from the measured middle on the same side: what makes them read alike. */
export function alikeFeatures(xa,xb){
 const out=[];
 for(let j=0;j<F.length;j++){const a=xa[j]/F[j][2],b=xb[j]/F[j][2];
  if(Math.abs(a)>=1&&Math.abs(b)>=1&&Math.sign(a)===Math.sign(b)&&Math.abs(a-b)<.75)out.push({feature:F[j][0],side:a>0?'high':'low',strength:Math.min(Math.abs(a),Math.abs(b))});}
 return out.sort((p,q)=>q.strength-p.strength).slice(0,4).map(({feature,side})=>({feature,side}));
}

export function comparePair(a,b,ref){
 const distance=round(Math.sqrt(d2(a.x,b.x)));
 return {a:a.target,b:b.target,distance,closerThan:closerThan(distance,ref),verdict:verdictOf(distance,ref),shared:sharedTraits(a.look,b.look),alike:alikeFeatures(a.x,b.x)};
}

/** The theme a page was started from: the theme.css it links, through the starter's record or the theme's own file. */
export async function detectTheme(page){
 if(/^https?:/i.test(page))return null;
 const file=page.startsWith('file:')?fileURLToPath(page):path.resolve(page);
 const html=await fs.readFile(file,'utf8').catch(()=>null);if(!html)return null;
 const attr=(tag,name)=>new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`,'i').exec(tag)?.[1];
 const links=[...html.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>/\bstylesheet\b/i.test(attr(t,'rel')||'')&&attr(t,'href'))
  .map(t=>({href:attr(t,'href').split(/[?#]/)[0],
   // A sheet that is linked but switched off (a theme sample keeps its variant at media="not all" until ?variant=…) does not apply.
   on:!/\bdisabled\b/i.test(t.replace(/["'][^"']*["']/g,''))&&(attr(t,'media')||'').trim().toLowerCase()!=='not all'}))
  .filter(l=>!/^[a-z]+:/i.test(l.href));
 const hrefs=links.map(l=>l.href);
 for(const href of hrefs.filter(h=>/(^|\/)theme\.css$/.test(h))){
  const css=path.resolve(path.dirname(file),href),dir=path.dirname(css);
  const linked=new Set(links.filter(l=>l.on).map(l=>path.resolve(path.dirname(file),l.href)));
  const variant=VARIANTS.find(v=>linked.has(path.join(dir,v+'.css')))||null;
  const manifest=JSON.parse(await fs.readFile(path.join(dir,'.ui-refiner-theme.json'),'utf8').catch(()=>'{}'));
  if(manifest.theme)return {id:manifest.theme,variant,via:'starter record'};
  const mine=await fs.readFile(css,'utf8').catch(()=>null);if(mine==null)continue;
  // The same file, else the same title: a copy taken before the theme was edited or renamed keeps its first-line title
  // ("/* 技術企業 · スタンダード (jp-business-corporate) …"), while the id in brackets may have changed since.
  const title=t=>/^\/\*\s*([^(\n]+?)\s*\(/.exec(t)?.[1]??null,themes=[];
  for(const id of await fs.readdir(THEMES_DIR).catch(()=>[])){const t=await fs.readFile(path.join(THEMES_DIR,id,'theme.css'),'utf8').catch(()=>null);if(t!=null)themes.push({id,t});}
  const same=themes.find(x=>x.t===mine);if(same)return {id:same.id,variant,via:'theme.css'};
  const named=title(mine)&&themes.filter(x=>title(x.t)===title(mine));if(named?.length===1)return {id:named[0].id,variant,via:'theme.css title'};
 }
 return null;
}

const SKIP=/^(\.|node_modules$|ui-refiner-|refine-directions$)/;
/** Pages to compare: files and URLs as given; a folder gives its index.html files up to two levels down, else its own .html files. */
export async function collectPages(inputs){
 const out=[];
 for(const input of inputs){
  const st=/^https?:/i.test(input)?null:await fs.stat(input).catch(()=>null);
  if(!st?.isDirectory()){out.push(input);continue;}
  const found=[];
  const walk=async(dir,depth)=>{for(const e of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   if(SKIP.test(e.name))continue;const p=path.join(dir,e.name);
   if(e.isFile()&&e.name==='index.html')found.push(p);else if(e.isDirectory()&&depth<2)await walk(p,depth+1);}};
  await walk(input,0);
  if(!found.length)for(const e of (await fs.readdir(input)).sort())if(/\.html?$/i.test(e))found.push(path.join(input,e));
  if(!found.length)throw new Error(`No pages in ${input}: give .html files, URLs, or folders holding index.html`);
  out.push(...found);
 }
 return [...new Set(out)];
}

const slugOf=(target,i)=>`${i+1}-`+(/^https?:/i.test(target)?new URL(target).hostname:path.basename(path.dirname(path.resolve(target)))+'-'+path.basename(target).replace(/\.\w+$/,'')).replace(/[^\w.-]+/g,'-').slice(0,60);

/** Scans one page and places it in the impression space. */
export async function measurePage(target,{dir,timeoutMs=45000,ref=loadReference()}={}){
 const {result:r}=await scanUrl(target,{out:dir,compare:false,timeoutMs,keepRaw:true});
 const d=r.raw?.find(v=>v.viewport==='desktop')?.metrics,mo=r.raw?.find(v=>v.viewport==='mobile')?.metrics;
 const desk=path.join(dir,'scan-desktop.png');
 if(!d||!fss.existsSync(desk))throw new Error(`Could not measure ${target}${r.views?.find(v=>v.error)?.error?`: ${r.views.find(v=>v.error).error}`:''}`);
 const row=featureRow(d,mo,{desktopPng:readPng(desk),heights:{desktop:pngSize(desk)?.h,mobile:pngSize(path.join(dir,'scan-mobile.png'))?.h}});
 const accent=accentOf(d),x=ref.z(raw(row));
 let archetype=0;for(let c=1;c<ref.C.length;c++)if(d2(x,ref.C[c])<d2(x,ref.C[archetype]))archetype=c;
 return {target,url:r.url,lang:r.lang,text:d.text||'',aiLook:r.aiLook?.score??null,shot:desk,row,x,archetype:{index:archetype,name:NAMES[archetype]},
  look:{hero:heroSkeleton(d.hero)??'below-fold',display:d.system?.fonts?.display??null,body:d.system?.fonts?.body??null,accent:accent?accentFamily(accent):null,bg:d.rootBackground?.rgb??null}};
}

/** Where a page sits among the measured sites of its trade (or family): nearest sites and how typical it is there. */
export function tradePlace(page,ref,{country,trade}){
 const trades=FAMILIES[trade]?.trades??(trade?[trade]:null);
 const pool=ref.rows.map((r,i)=>i).filter(i=>ref.rows[i].country===country&&(!trades||trades.includes(ref.rows[i].trade)));
 if(!pool.length)return null;
 const mid=ref.centroid(pool.map(i=>ref.X[i])),own=Math.sqrt(d2(page.x,mid));
 const typical=Math.round(100*pool.filter(i=>Math.sqrt(d2(ref.X[i],mid))>own).length/pool.length);
 const raws=RAW(),nearest=pool.map(i=>({i,d:Math.sqrt(d2(page.x,ref.X[i]))})).sort((a,b)=>a.d-b.d).slice(0,3).map(({i,d})=>{const r=ref.rows[i],shot=path.join(raws,r.id,'scan-desktop.png');
  return {id:r.id,url:r.url,trade:r.trade,distance:round(d),closerThan:closerThan(d,ref),verdict:verdictOf(d,ref),shot:fss.existsSync(shot)?shot:null};});
 return {target:page.target,country,trade:trade||null,trades:trades||null,sites:pool.length,typical,reading:typical>=75?'typical':typical<=25?'stands-out':'between',nearest};
}

export const knownTrades=(ref=loadReference())=>[...new Set(ref.rows.map(r=>r.trade))].sort();
const countryOf=lang=>lang==='ko'?'KR':lang==='ja'?'JP':null;

export async function similarity(inputs,{out='ui-refiner-similarity',theme,variant,trade,country,timeoutMs=45000,lang}={}){
 if(variant&&!VARIANTS.includes(variant))throw new Error(`--variant takes ${VARIANTS.join(' or ')} (got ${variant})`);
 if(variant&&!theme)throw new Error('--variant needs --theme');
 if(country&&!['KR','JP'].includes(country=country.toUpperCase()))throw new Error(`--country takes KR or JP (got ${country})`);
 const ref=loadReference();
 if(trade&&!FAMILIES[trade]&&!knownTrades(ref).includes(trade))throw new Error(`Unknown trade ${trade}. Families: ${Object.keys(FAMILIES).join(', ')}. Trades: ${knownTrades(ref).join(', ')}`);
 if(theme&&!fss.existsSync(path.join(THEMES_DIR,theme,'sample.html')))throw new Error(`Unknown theme ${theme}`);
 const pages=await collectPages(inputs),root=path.resolve(out);
 for(const p of pages)if(!/^https?:/i.test(p))scanTarget(p);
 await fs.mkdir(root,{recursive:true});
 const measured=[];
 for(const [i,target] of pages.entries())measured.push(await measurePage(target,{dir:path.join(root,'scans',slugOf(target,i)),timeoutMs,ref}));
 const pairs=[];
 for(let i=0;i<measured.length;i++)for(let j=i+1;j<measured.length;j++)pairs.push(comparePair(measured[i],measured[j],ref));
 pairs.sort((a,b)=>a.distance-b.distance);
 // Theme samples, one scan per theme and variant.
 const samples=new Map(),themes=[];
 for(const page of measured){
  const t=theme?{id:theme,variant:variant||null,via:'--theme'}:await detectTheme(page.target);
  if(!t)continue;
  const key=t.id+(t.variant?'?'+t.variant:'');
  if(!samples.has(key)){const target=pathToFileURL(path.join(THEMES_DIR,t.id,'sample.html')).href+(t.variant?`?variant=${t.variant}`:'');
   samples.set(key,await measurePage(target,{dir:path.join(root,'scans','theme-'+t.id+(t.variant?'-'+t.variant:'')),timeoutMs,ref}));}
  const sample=samples.get(key);
  themes.push({theme:t.id,variant:t.variant,via:t.via,sampleShot:sample.shot,...comparePair(page,sample,ref)});
 }
 // Measured sites: the trade given, else the family of the theme the page started from, else all sites of the country.
 const places=[];
 for(const page of measured){
  const c=country||countryOf(page.lang);if(!c)continue;
  const t=trade||themes.find(x=>x.a===page.target)?.theme.split('-')[0];
  const place=tradePlace(page,ref,{country:c,trade:FAMILIES[t]||knownTrades(ref).includes(t)?t:null});
  if(place)places.push({...place,archetype:page.archetype});
 }
 const result={schemaVersion:1,tool:'ui-refiner similarity',advisory:true,measured:new Date().toISOString(),scale:ref.scale,
  pages:measured.map(p=>({target:p.target,url:p.url,lang:p.lang,shot:p.shot,archetype:p.archetype,look:{...p.look,bg:hex(p.look.bg)},aiLook:p.aiLook})),
  pairs,themes,places};
 const reportLang=['ko','ja','en'].includes(lang)?lang:['ko','ja'].includes(measured[0]?.lang)?measured[0].lang:'en';
 await fs.writeFile(path.join(root,OUT_JSON),JSON.stringify(result,null,1)+'\n');
 await fs.writeFile(path.join(root,OUT_MD),renderSimilarityMarkdown(result));
 await fs.writeFile(path.join(root,OUT_HTML),renderSimilarityHtml(result,root,reportLang));
 return {...result,dir:root,files:[OUT_JSON,OUT_MD,OUT_HTML]};
}

// Plain words for a feature far from the measured middle, by side.
const FEATURE_WORDS={
 en:{'photo first screen':['a photograph fills the first screen','no photograph on the first screen'],'photo 4 screens':['photographs run down the page','few photographs down the page'],'full-bleed hero':['a full-bleed hero','a framed hero'],'photos (log)':['many large images','few large images'],
  white:['mostly white','little white'],dark:['dark surfaces','hardly any dark'],lightness:['light overall','dark overall'],colourful:['a lot of colour','little colour'],saturation:['saturated colour','muted colour'],'hue bins':['many hues','one or two hues'],
  edges:['busy detail','calm, few edges'],'elements (log)':['many elements','few elements'],'text (log)':['a lot of text','little text'],'nav items':['a long menu','a short menu'],'card groups':['card grids','no card grids'],screens:['a long page','a short page'],
  'display/body':['big jump from body to display type','small jump from body to display type'],'display px (log)':['very large display type','small display type'],'serif display':['serif headings','sans-serif headings'],centred:['centred text','left-aligned text'],
  radius:['rounded boxes','square boxes'],rounded:['many rounded elements','few rounded elements'],'hairlines (log)':['many thin rules','few rules']},
 ko:{'photo first screen':['첫 화면을 사진이 채움','첫 화면에 사진 없음'],'photo 4 screens':['아래로도 사진이 이어짐','아래쪽에 사진이 적음'],'full-bleed hero':['화면 끝까지 꽉 찬 첫 화면','틀 안에 놓인 첫 화면'],'photos (log)':['큰 이미지가 많음','큰 이미지가 적음'],
  white:['대부분 흰색','흰 면이 적음'],dark:['어두운 면이 많음','어두운 면이 거의 없음'],lightness:['전체가 밝음','전체가 어두움'],colourful:['색이 많음','색이 적음'],saturation:['채도가 높음','채도가 낮음'],'hue bins':['색상 종류가 많음','색상이 한두 가지'],
  edges:['세부가 복잡함','차분하고 경계가 적음'],'elements (log)':['요소가 많음','요소가 적음'],'text (log)':['글이 많음','글이 적음'],'nav items':['메뉴가 김','메뉴가 짧음'],'card groups':['카드 격자','카드 격자 없음'],screens:['페이지가 김','페이지가 짧음'],
  'display/body':['본문과 제목 크기 차가 큼','본문과 제목 크기 차가 작음'],'display px (log)':['제목 글자가 매우 큼','제목 글자가 작음'],'serif display':['명조(세리프) 제목','고딕(산세리프) 제목'],centred:['가운데 정렬','왼쪽 정렬'],
  radius:['둥근 상자','각진 상자'],rounded:['둥근 요소가 많음','둥근 요소가 적음'],'hairlines (log)':['가는 선이 많음','선이 적음']},
 ja:{'photo first screen':['ファーストビューを写真が占める','ファーストビューに写真なし'],'photo 4 screens':['下まで写真が続く','下の方は写真が少ない'],'full-bleed hero':['画面いっぱいのファーストビュー','枠の中のファーストビュー'],'photos (log)':['大きな画像が多い','大きな画像が少ない'],
  white:['ほぼ白','白い面が少ない'],dark:['暗い面が多い','暗い面がほぼない'],lightness:['全体に明るい','全体に暗い'],colourful:['色が多い','色が少ない'],saturation:['彩度が高い','彩度が低い'],'hue bins':['色相が多い','色相が一、二色'],
  edges:['細部が込み入っている','落ち着いて境界が少ない'],'elements (log)':['要素が多い','要素が少ない'],'text (log)':['文字が多い','文字が少ない'],'nav items':['メニューが長い','メニューが短い'],'card groups':['カードのグリッド','カードのグリッドなし'],screens:['ページが長い','ページが短い'],
  'display/body':['本文と見出しの差が大きい','本文と見出しの差が小さい'],'display px (log)':['見出しがとても大きい','見出しが小さい'],'serif display':['明朝（セリフ）の見出し','ゴシック（サンセリフ）の見出し'],centred:['中央揃え','左揃え'],
  radius:['角の丸い箱','角ばった箱'],rounded:['丸い要素が多い','丸い要素が少ない'],'hairlines (log)':['細い罫線が多い','罫線が少ない']}
};
export const featureWords=(a,lang='en')=>(FEATURE_WORDS[lang]||FEATURE_WORDS.en)[a.feature]?.[a.side==='high'?0:1]??a.feature;
const TRAITS={en:{hero:'hero','display-font':'display face','body-font':'body face',accent:'accent',surface:'surface'},
 ko:{hero:'첫 화면 구조','display-font':'제목 서체','body-font':'본문 서체',accent:'강조색',surface:'바탕색'},
 ja:{hero:'ファーストビューの構成','display-font':'見出しの書体','body-font':'本文の書体',accent:'アクセント色',surface:'地の色'}};
const traitText=(t,lang='en')=>`${(TRAITS[lang]||TRAITS.en)[t.id]??t.id} ${t.value}`;
const name=t=>/^file:/i.test(t)?path.basename(path.dirname(fileURLToPath(t)))+'/'+path.basename(fileURLToPath(t)):/^https?:/i.test(t)?t:path.relative(process.cwd(),path.resolve(t)).split(path.sep).join('/')||t;

export function renderSimilarityMarkdown(r){
 const s=r.scale,L=[`# Similarity`,'',`Measured on ${r.measured.slice(0,10)} in the impression space of ${s.sites} measured KR/JP sites (23 features of the rendered page and its desktop screenshot).`,
  `Scale: half of those sites have another site within ${s.median}; only 5% have one within ${s.tooClose} (**too close**), 25% within ${s.close} (**close**).`,''];
 const levers=p=>[...p.shared.map(t=>`the ${t.id} (${t.value})`),...p.alike.map(a=>featureWords(a))];
 if(r.pages.length>1){L.push('## The pages with each other','','| Pages | Distance | Reading | Shared look | Alike in |','|---|---:|---|---|---|');
  for(const p of r.pairs)L.push(`| ${name(p.a)} ↔ ${name(p.b)} | ${p.distance} | ${p.verdict} (closer than ${p.closerThan}% of measured sites are to their nearest) | ${p.shared.map(traitText).join(', ')||'—'} | ${p.alike.map(a=>featureWords(a)).join(', ')||'—'} |`);
  L.push('');
  const near=r.pairs.filter(p=>p.verdict!=='distinct');
  if(near.length){L.push('To tell them apart, change one page on what they share (the levers are listed most decisive first):','');for(const p of near)L.push(`- ${name(p.a)} ↔ ${name(p.b)}: ${levers(p).join('; ')||'no single trait stands out; change the first screen as a whole'}`);L.push('');}
  else L.push('No two pages are closer than measured sites usually are to their nearest neighbour.','');}
 if(r.themes.length){L.push('## Each page with the sample of its theme','','A page built from a theme should keep its skeleton and rules but carry the client\'s own photographs, words and emphasis. Too close to the sample means the page reads as the sample with new words.','','| Page | Theme | Distance | Reading | Shared look | Alike in |','|---|---|---:|---|---|---|');
  for(const t of r.themes)L.push(`| ${name(t.a)} | ${t.theme}${t.variant?` (${t.variant})`:''}, ${t.via} | ${t.distance} | ${t.verdict} | ${t.shared.map(traitText).join(', ')||'—'} | ${t.alike.map(a=>featureWords(a)).join(', ')||'—'} |`);
  L.push('');}
 if(r.places.length){L.push('## Each page among the measured sites of its trade','');
  for(const p of r.places){const where=`${p.country} ${p.trade??'sites'}${p.trades&&p.trades.length>1?` (${p.trades.join(', ')})`:''}`;
   L.push(`- **${name(p.target)}**: archetype ${p.archetype.name}; ${p.reading==='typical'?'typical':p.reading==='stands-out'?'stands out':'between typical and standing out'} among ${p.sites} measured ${where} (closer to their middle than ${p.typical}% of them).`,
    `  Nearest: ${p.nearest.map(n=>`${n.url} (${n.id.split('/')[0]}, ${n.distance}${n.verdict==='too-close'?', too close':''})`).join('; ')}`);}
  L.push('');}
 L.push('Distances are about the overall impression (imagery, colour, density, type, shape), not about copy or structure. Open similarity.html to compare the first screens by eye.','');
 return L.join('\n');
}

const T={
 en:{title:'Similarity',scale:s=>`Half of ${s.sites} measured sites have another within ${s.median}; 5% within ${s.tooClose} (too close), 25% within ${s.close} (close).`,pairs:'The pages with each other',themes:'Each page with its theme sample',places:'Among measured sites of the trade',verdict:{'too-close':'too close',close:'close',distinct:'distinct'},shared:'Shared',alike:'Alike in',sample:'theme sample',typical:{typical:'typical','stands-out':'stands out',between:'between'},archetype:'archetype',none:'—'},
 ko:{title:'디자인 유사도',scale:s=>`실측 사이트 ${s.sites}곳의 절반은 ${s.median} 안에 다른 사이트가 있습니다. ${s.tooClose} 안은 5%(너무 가까움), ${s.close} 안은 25%(가까움)뿐입니다.`,pairs:'결과물끼리',themes:'출발한 테마 샘플과',places:'같은 업종의 실측 사이트 사이에서',verdict:{'too-close':'너무 가까움',close:'가까움',distinct:'구별됨'},shared:'같은 점',alike:'닮은 점',sample:'테마 샘플',typical:{typical:'평범한 편','stands-out':'튀는 편',between:'중간'},archetype:'아키타입',none:'—'},
 ja:{title:'デザインの類似度',scale:s=>`実測サイト${s.sites}件の半数は ${s.median} 以内に別のサイトがあります。${s.tooClose} 以内は5%（近すぎる）、${s.close} 以内は25%（近い）だけです。`,pairs:'成果物どうし',themes:'元にしたテーマのサンプルと',places:'同じ業種の実測サイトの中で',verdict:{'too-close':'近すぎる',close:'近い',distinct:'区別できる'},shared:'共通点',alike:'似ている点',sample:'テーマのサンプル',typical:{typical:'典型的','stands-out':'目立つ',between:'中間'},archetype:'アーキタイプ',none:'—'}
};
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function renderSimilarityHtml(r,root,lang='en'){
 const x=T[lang]||T.en,src=f=>f?esc(path.relative(root,f).startsWith('..')?pathToFileURL(f).href:path.relative(root,f).split(path.sep).join('/')):'';
 const shotOf=t=>r.pages.find(p=>p.target===t)?.shot;
 const card=(label,shot,href)=>`<figure><div class="shot">${shot?`<img src="${src(shot)}" alt="">`:''}</div><figcaption>${href?`<a href="${esc(href)}">${esc(label)}</a>`:esc(label)}</figcaption></figure>`;
 const notes=p=>`<p class="v ${p.verdict}"><strong>${esc(x.verdict[p.verdict])}</strong> · ${p.distance}</p>${p.shared.length?`<p>${x.shared}: ${esc(p.shared.map(t=>traitText(t,lang)).join(', '))}</p>`:''}${p.alike.length?`<p>${x.alike}: ${esc(p.alike.map(a=>featureWords(a,lang)).join(', '))}</p>`:''}`;
 const parts=[];
 if(r.pairs.length)parts.push(`<h2>${x.pairs}</h2>`+r.pairs.slice(0,12).map(p=>`<section class="row">${card(name(p.a),shotOf(p.a))}${card(name(p.b),shotOf(p.b))}<div class="notes">${notes(p)}</div></section>`).join(''));
 if(r.themes.length)parts.push(`<h2>${x.themes}</h2>`+r.themes.map(t=>`<section class="row">${card(name(t.a),shotOf(t.a))}${card(`${t.theme}${t.variant?` (${t.variant})`:''} — ${x.sample}`,t.sampleShot)}<div class="notes">${notes(t)}</div></section>`).join(''));
 if(r.places.length)parts.push(`<h2>${x.places}</h2>`+r.places.map(p=>`<section class="row wide">${card(name(p.target),shotOf(p.target))}${p.nearest.map(n=>card(`${n.id} · ${n.distance}`,n.shot,n.url)).join('')}<div class="notes"><p><strong>${esc(x.typical[p.reading])}</strong> (${p.typical}%) · ${p.country} ${esc(p.trade??'')} ${p.sites}</p><p>${x.archetype}: ${esc(p.archetype.name)}</p></div></section>`).join(''));
 return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x.title}</title><style>
body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#1d232b;background:#f3f4f6}main{max-width:1500px;margin:auto;padding:24px}h1{font-size:24px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 12px}
.row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) 260px;gap:16px;align-items:start;background:#fff;border:1px solid #dde1e6;border-radius:6px;padding:16px;margin-bottom:12px}
.row.wide{grid-template-columns:repeat(4,minmax(0,1fr)) 200px}figure{margin:0;min-width:0}.shot{aspect-ratio:1440/900;overflow:hidden;border:1px solid #dde1e6;background:#fafafa}.shot img{display:block;width:100%}
figcaption{font-size:13px;margin-top:6px;overflow-wrap:anywhere}.notes p{margin:0 0 6px}.v.too-close strong{color:#a3231b}.v.close strong{color:#8a5a00}.v.distinct strong{color:#1f6b3a}
@media(max-width:900px){.row,.row.wide{grid-template-columns:1fr}}</style></head><body><main><h1>${x.title}</h1><p>${esc(x.scale(r.scale))}</p>${parts.join('')}</main></body></html>`;
}
