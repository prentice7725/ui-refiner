// The impression features the themes were measured on: stored scan metrics plus pixel statistics of the desktop
// screenshot, 23 of them weighted into one vector (data/archetypes). Shared by the archetype pipeline
// (scripts/archetypes), which built data/archetypes/features.jsonl from 2,326 measured KR/JP sites, and by
// `ui-refiner similarity`, which places any page in the same space.
import fs from 'node:fs';
import {PNG} from 'pngjs';
import {fileURLToPath} from 'node:url';

export const ARCHETYPES_DIR=fileURLToPath(new URL('../data/archetypes/',import.meta.url));

// The eight impression archetypes, in the index order of the k=8 run of November 2026.
export const NAMES={0:'short & small',1:'dark cinematic',2:'white quiet',3:'dense portal',4:'photo-led',5:'big type',6:'standard corporate',7:'bold colour'};

// Purpose families: trades grouped by what a visitor comes to do.
export const FAMILIES={
 place:{label:'장소·체험 (가서 머물고 먹고 보는 곳)',trades:['inn','tourism','restaurant','wedding','event','wellness']},
 care:{label:'진료·돌봄 (예약하고 찾아가는 곳)',trades:['dental','skin','kmed','hospital','care','beauty','salon','fitness','kids']},
 public:{label:'기관·정보 (찾아보고 신청하는 곳)',trades:['gov','org','university','academy','culture','media','finance']},
 shop:{label:'상품·쇼핑 (고르고 사는 곳)',trades:['ec','fashion','cosmetics','food','farm']},
 business:{label:'기업·B2B (믿고 맡기는 회사)',trades:['corp','maker','logistics','software','builder','realestate','car','tax','local','hiring','interior']},
 creative:{label:'창작·엔터 (보여 주는 곳)',trades:['design','game','architecture','photo','illustration']}
};
export const familyOf=trade=>Object.entries(FAMILIES).find(([,f])=>f.trades.includes(trade))?.[0];

/** Pixel statistics over rows [y0,y1) with a stride of 2 pixels; 16x16 blocks decide photo-like areas. */
export function pixels(png,y0,y1){
 const {width:W,data:D}=png,h=Math.min(png.height,y1);let n=0,white=0,dark=0,lum=0,lum2=0,sat=0,colorful=0,edge=0;const hues=new Array(12).fill(0);
 const L=(i)=>.2126*D[i]+.7152*D[i+1]+.0722*D[i+2];
 for(let y=y0;y<h;y+=2)for(let x=0;x<W;x+=2){const i=(y*W+x)*4,r=D[i],g=D[i+1],b=D[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=L(i);
  n++;lum+=l;lum2+=l*l;if(mn>=245)white++;if(l<45)dark++;const s=mx?(mx-mn)/mx:0;sat+=s;
  if(s>.35&&mx>80){colorful++;const d=mx-mn;let hh=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;hues[Math.floor(((hh*60+360)%360)/30)]++;}
  if(x+2<W){const j=i+8;if(Math.abs(l-L(j))>40)edge++;}}
 // Photo-like blocks: many distinct colours and real luminance variance.
 let blocks=0,photo=0;
 for(let by=y0;by+16<=h;by+=16)for(let bx=0;bx+16<=W;bx+=16){blocks++;let s=0,s2=0;const seen=new Set();
  for(let y=by;y<by+16;y+=4)for(let x=bx;x<bx+16;x+=4){const i=(y*W+x)*4,l=L(i);s+=l;s2+=l*l;seen.add((D[i]>>4)<<8|(D[i+1]>>4)<<4|(D[i+2]>>4));}
  const m=s/16,v=s2/16-m*m;if(seen.size>=9&&v>120)photo++;}
 const m=lum/n;
 return {white:white/n,dark:dark/n,lum:m/255,lumSd:Math.sqrt(Math.max(0,lum2/n-m*m))/255,sat:sat/n,colorful:colorful/n,hueBins:hues.filter(c=>c>colorful*.08&&c>n*.002).length,edge:edge/n,photo:blocks?photo/blocks:0};
}

const num=v=>Number.isFinite(v)?v:null;

/**
 * One feature row from a scan's raw metrics (desktop `d`, mobile `mo`) and its screenshots: `desktopPng` is the
 * decoded full-page desktop capture (1440 wide), `heights` the page heights of the desktop and mobile captures.
 */
export function featureRow(d,mo,{desktopPng=null,heights={}}={}){
 const f={heroFull:d.hero?.fullBleed?1:0,heroSide:d.hero?.side?.kind||null,heroAlign:d.hero?.align||null,headlineWidth:num(d.hero?.headlineWidth),
  fsMedia:num(d.firstScreen?.media),fsShot:num(d.firstScreen?.shot),fsClaim:d.firstScreen?.claim?1:0,fsClaimRatio:num(d.firstScreen?.claimRatio),fsMaxText:num(d.firstScreen?.maxText),fsAction:d.firstScreen?.action?1:0,
  photos:num(d.system?.photos),navCount:d.system?.nav?.length??0,body:num(d.typography?.body),display:num(d.typography?.display),ratio:num(d.typography?.ratio),fontSizes:num(d.typography?.sizes),weights:num(d.typography?.weights),
  h1w:num(d.system?.weights?.h1),radius:num(d.system?.radius),btnRadius:num(d.system?.button?.radius),hairlines:num(d.system?.hairlines),content:num(d.system?.content),
  cardGroups:d.cardGrids?.count??0,iconBoxes:d.iconBoxes?.count??0,centeredRatio:num(d.centered?.ratio),roundedRatio:num(d.rounding?.ratio),hueBuckets:num(d.hueBuckets),
  gradients:d.gradients?.count??0,glass:d.glass?.count??0,emoji:d.emoji?.count??0,serif:num(d.editorial?.serifDisplay),paper:d.editorial?.paper?1:0,tracked:d.editorial?.tracked??0,
  bg:d.rootBackground?.rgb||null,bgDark:d.rootBackground?.dark?1:0,elements:num(d.total),textLen:(d.text||'').length,labels:(d.labels||[]).length,
  mobileElements:num(mo?.total)};
 f.screens=heights.desktop?Math.min(40,heights.desktop/900):null;f.mobileScreens=heights.mobile?Math.min(60,heights.mobile/844):null;
 if(desktopPng){f.px1=pixels(desktopPng,0,900);f.px4=pixels(desktopPng,0,3600);}
 return f;
}

/** Width and height of a PNG file from its header, without decoding it. */
export function pngSize(file){try{const b=Buffer.alloc(24);const fd=fs.openSync(file,'r');fs.readSync(fd,b,0,24,0);fs.closeSync(fd);return {w:b.readUInt32BE(16),h:b.readUInt32BE(20)};}catch{return null;}}
export const readPng=file=>PNG.sync.read(fs.readFileSync(file));

const lg=v=>Math.log1p(Math.max(0,v||0));
// Feature, extractor, weight. Groups: imagery, colour, density, type, shape.
export const F=[
 ['photo first screen',r=>r.px1.photo,1.2],['photo 4 screens',r=>r.px4.photo,1],['full-bleed hero',r=>r.heroFull,.8],['photos (log)',r=>lg(r.photos),.6],
 ['white',r=>r.px4.white,1],['dark',r=>r.px4.dark,1],['lightness',r=>r.px4.lum,.6],['colourful',r=>r.px4.colorful,1],['saturation',r=>r.px4.sat,.6],['hue bins',r=>r.px4.hueBins,.6],
 ['edges',r=>r.px4.edge,1],['elements (log)',r=>lg(r.elements),.8],['text (log)',r=>lg(r.textLen),.8],['nav items',r=>r.navCount,.5],['card groups',r=>Math.min(6,r.cardGroups),.5],['screens',r=>Math.min(20,r.screens||0),.7],
 ['display/body',r=>Math.min(8,r.ratio||1),.8],['display px (log)',r=>lg(r.display),.6],['serif display',r=>r.serif||0,.7],['centred',r=>r.centeredRatio||0,.6],
 ['radius',r=>Math.min(24,r.radius||0),.4],['rounded',r=>r.roundedRatio||0,.4],['hairlines (log)',r=>lg(r.hairlines),.4]
];
export const raw=r=>F.map(([,f])=>{const v=f(r);return Number.isFinite(v)?v:0;});
/** Standardizes on the given base rows: values clipped at ±3 sd and weighted. */
export function standardizer(base){
 const X0=base.map(raw);
 const mean=F.map((_,j)=>X0.reduce((s,x)=>s+x[j],0)/X0.length),sd=F.map((_,j)=>Math.sqrt(X0.reduce((s,x)=>s+(x[j]-mean[j])**2,0)/X0.length)||1);
 return x=>x.map((v,j)=>Math.max(-3,Math.min(3,(v-mean[j])/sd[j]))*F[j][2]);
}
export const d2=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=(a[i]-b[i])**2;return s;};
