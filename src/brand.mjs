// What makes a page the client's own, for `keep record` / `keep check`: the logo, the actions a visitor comes for
// (call, book, buy, ask) on the first screen at desktop and phone width, the brand colours, the typefaces, the
// headings (names of products and services), the photographs' shapes and the order of the headings.
// A redesign changes most of these on purpose, so only three things fail: the logo gone or distorted, an action
// that was on the first screen no longer there, and a pop-up notice the owner put on the first screen (this month's
// hours, a closure) moved off it. The rest is a review list for the person.

/** Runs in the page. `full` adds colours, typefaces, headings, photographs and the page text (desktop only). */
export function collectBrand({full=true}={}){
 // From the very top: a theme's scroll-behavior: smooth would still be travelling back after a walk down the page.
 scrollTo({top:0,left:0,behavior:'instant'});
 const H=innerHeight,clean=t=>String(t||'').replace(/\s+/g,' ').trim(),r2=v=>Math.round(v*100)/100;
 const shown=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>.05;};
 const fileOf=v=>{try{return decodeURIComponent(new URL(v,location.href).pathname.split('/').pop())||null;}catch{return null;}};
 const homeUrl=new URL('./',location.href).href.replace(/index\.html?$/,'');
 // A link to an anchor on the page (a skip link such as 본문 바로가기) is not a link home.
 const isHome=a=>{const h=(a.getAttribute('href')||'').trim();if(!h||h.startsWith('#'))return false;try{const u=new URL(h,location.href);u.hash='';u.search='';return u.href.replace(/index\.html?$/,'')===homeUrl||u.origin===location.origin&&u.pathname==='/';}catch{return false;}};
 const word=/logo|brand|ロゴ|로고|(^|[\s_-])ci($|[\s_-])|site-?(title|name)/i;
 // A data: URL is the picture itself, not its name: a long one contains "logo" or "brand" by chance.
 const own=el=>[el.getAttribute('alt'),el.getAttribute('class')?.baseVal??el.getAttribute('class'),el.id,/^data:/i.test(el.getAttribute('src')||'')?'':el.getAttribute('src'),el.getAttribute('aria-label'),el.getAttribute('title')].filter(Boolean).join(' ');
 // The logo: an image near the top whose own name or whose link says logo, or the image in the link home.
 let logo=null,best=0;
 for(const el of document.querySelectorAll('img,svg,[role="img"]')){
  if(el.closest('svg')&&el.closest('svg')!==el||!shown(el))continue;
  const r=el.getBoundingClientRect();if(r.top+scrollY>Math.max(260,H*.35)||r.width<40||r.height<16||r.width>innerWidth*.6)continue;
  // A tall picture near the top is a hero photo, even inside the link home, unless its own name says logo.
  if(r.height>160&&!word.test(own(el)))continue;
  const wrap=el.closest('a,[class*="logo"],[id*="logo"],[class*="brand"]'),link=el.closest('a');
  const score=(word.test(own(el))?3:0)+(wrap&&word.test(`${wrap.className?.baseVal??wrap.className} ${wrap.id}`)?2:0)+(link&&isHome(link)?2:0)+(el.closest('header,[role="banner"]')?1:0);
  if(score>best&&score>=2){best=score;
   const img=el.tagName==='IMG'?el:null;
   logo={kind:el.tagName.toLowerCase()==='img'?'img':'svg',file:img?fileOf(img.currentSrc||img.src):fileOf(el.querySelector('use')?.getAttribute('href')||''),
    name:clean(el.getAttribute('alt')||el.getAttribute('aria-label')||el.getAttribute('title')||link?.getAttribute('aria-label')||'').slice(0,60)||null,
    width:Math.round(r.width),height:Math.round(r.height),ratio:r2(r.width/r.height),natural:img&&img.naturalWidth&&img.naturalHeight?r2(img.naturalWidth/img.naturalHeight):null,fit:getComputedStyle(el).objectFit||null};}
 }
 if(!logo){const a=[...document.querySelectorAll('a[href]')].find(a=>isHome(a)&&shown(a)&&a.getBoundingClientRect().top+scrollY<Math.max(260,H*.35)&&clean(a.innerText).length>=2&&clean(a.innerText).length<=40);
  if(a)logo={kind:'text',name:clean(a.innerText),file:null,width:null,height:null,ratio:null,natural:null,fit:null};}
 // Actions a visitor comes for, on the first screen (sticky bars included: the page is at the top).
 const KINDS=[['book',/예약|예매|予約|ご予約|\bbook(?!mark)|reserv|appointment/i],['buy',/구매|구입|주문|장바구니|購入|注文|カート|買い物|buy\b|cart|order now|shop now/i],
  ['contact',/문의|상담|お問い?合わ?せ|問合せ|相談|資料請求|見積|contact|inquir|enquir|quote/i],['call',/전화|電話|call\b|\btel\b/i]];
 const actions={};
 for(const el of document.querySelectorAll('a[href],button,input[type="submit"],input[type="button"],[role="button"]')){
  if(!shown(el))continue;const r=el.getBoundingClientRect();
  // Page position, unless the element rides in a fixed or sticky bar, which is on every screen.
  let bar=false;for(let p=el;p&&p!==document.body;p=p.parentElement)if(/fixed|sticky/.test(getComputedStyle(p).position)){bar=true;break;}
  const top=bar?r.top:r.top+scrollY;if(top>=H||top+r.height<=0)continue;
  const href=el.getAttribute('href')||'',label=clean(el.innerText||el.value||el.getAttribute('aria-label')||el.getAttribute('title')).slice(0,60);
  const kind=/^tel:/i.test(href)?'call':KINDS.find(([,re])=>re.test(label)||re.test(href.replace(/^https?:\/\/[^/]+/,'')))?.[0];
  if(kind&&label)(actions[kind]||=[]).includes(label)||(actions[kind]||=[]).push(label);
 }
 // Notices the owner put on the first screen: a pop-up over the page (this month's hours, a closure), and a line
 // that says it is a notice. Both are matched later by their images or words, so a restyled notice still counts.
 const onFirst=r=>r.top<H&&r.bottom>0&&r.width>0;
 const filesIn=el=>[...el.querySelectorAll('img')].filter(shown).map(i=>fileOf(i.currentSrc||i.src)).filter(Boolean);
 const POP=/pop|modal|layer|notice|dialog|lightbox|팝업|공지/i,NOT_POP=/cookie|consent|gdpr|chat|talk|toast/i;
 const NOTE=/공지|알림|휴진|휴무|휴원|진료\s*일정|お知らせ|休診|休業|休館|臨時|notice|announcement/i;
 const all=[...document.body.querySelectorAll('*')].slice(0,6000),found=[];
 for(const el of all){
  if(found.some(n=>n.el.contains(el)))continue;
  const s=getComputedStyle(el);if(!/fixed|absolute/.test(s.position)||!shown(el))continue;
  const r=el.getBoundingClientRect();if(r.width<150||r.height<100||!onFirst(r))continue;
  const name=[el.id,el.getAttribute('class')?.baseVal??el.getAttribute('class'),el.getAttribute('role'),el.tagName==='DIALOG'?'dialog':'',el.getAttribute('aria-modal')==='true'?'modal':''].filter(Boolean).join(' ');
  if(!POP.test(name)||NOT_POP.test(name)||el.querySelectorAll('a[href]').length>4)continue;
  const images=filesIn(el).slice(0,6),text=clean(el.innerText).slice(0,80);
  if(images.length||text.length>=8)found.push({el,kind:'pop-up',images,text});
 }
 for(const el of all){
  const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ');
  if(!NOTE.test(own)||el.closest('a,button,nav,select,label')||!shown(el)||found.some(n=>n.el.contains(el)))continue;
  const r=el.getBoundingClientRect(),text=clean(el.innerText);if(!onFirst(r)||text.length<4||text.length>160)continue;
  found.push({el,kind:'line',images:[],text});
 }
 // What the first screen shows, to find those notices on a redesign; and every image, to tell moved from gone.
 const screen={images:[],text:''};
 for(const i of document.images)if(shown(i)&&onFirst(i.getBoundingClientRect())){const f=fileOf(i.currentSrc||i.src);if(f&&!screen.images.includes(f))screen.images.push(f);}
 for(const el of all){if(screen.text.length>8000)break;
  const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('');
  if(own.trim()&&shown(el)&&onFirst(el.getBoundingClientRect()))screen.text+=own.replace(/\s/g,'');}
 const out={logo,actions,notices:found.map(({el,...n})=>n),screen,images:[...new Set([...document.images].filter(shown).map(i=>fileOf(i.currentSrc||i.src)).filter(Boolean))].slice(0,400)};
 if(!full)return out;
 // Brand colours: saturated colours weighted by the area they fill (backgrounds) or the text they colour.
 const rgb=v=>{const m=/rgba?\(([^)]+)\)/.exec(v||'');if(!m)return null;const p=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return p.length>3&&p[3]<.5?null:p.slice(0,3);};
 const sat=c=>{const mx=Math.max(...c)/255,mn=Math.min(...c)/255,l=(mx+mn)/2,s=mx===mn?0:(mx-mn)/(1-Math.abs(2*l-1));return s>.3&&l>.12&&l<.88;};
 const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),q=c=>c.map(v=>Math.round(v/8)*8>255?255:Math.round(v/8)*8);
 const weight=new Map();let total=0;
 for(const el of [...document.body.querySelectorAll('*')].slice(0,4000)){
  if(!shown(el))continue;const s=getComputedStyle(el),r=el.getBoundingClientRect();
  const bg=rgb(s.backgroundColor),fg=rgb(s.color),text=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join('').length;
  if(bg&&sat(bg)){const w=Math.min(r.width*r.height,innerWidth*H)/400;weight.set(hex(q(bg)),(weight.get(hex(q(bg)))||0)+w);total+=w;}
  if(fg&&text&&sat(fg)){const w=text*2;weight.set(hex(q(fg)),(weight.get(hex(q(fg)))||0)+w);total+=w;}
 }
 out.colours=[...weight].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([colour,w])=>({colour,share:r2(w/(total||1))}));
 const generic=/^(sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|arial|helvetica|times new roman|meiryo|メイリオ|yu gothic|游ゴシック|hiragino.*|malgun gothic|맑은 고딕|apple sd gothic neo|segoe ui|roboto)$/i;
 // Typefaces the text is set in (first family of each element with text, by amount of text), not every font a site
 // builder preloads; a face under 5% of the text is left out.
 const loaded=new Set([...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/["']/g,'').trim().toLowerCase()));
 const used=new Map();let chars=0;
 for(const el of [...document.body.querySelectorAll('*')].slice(0,4000)){
  const n=[...el.childNodes].filter(x=>x.nodeType===3).map(x=>x.textContent.trim()).join('').length;if(!n||!shown(el))continue;
  const face=getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g,'').trim();chars+=n;used.set(face,(used.get(face)||0)+n);}
 out.faces=[...used].filter(([f,n])=>n/(chars||1)>=.05&&loaded.has(f.toLowerCase())&&!generic.test(f)&&!/icon|awesome|material|symbol|glyph|dashicons/i.test(f)).sort((a,b)=>b[1]-a[1]).map(([f])=>f);
 out.headings=[...document.querySelectorAll('h1,h2,h3')].filter(shown).map(h=>({level:Number(h.tagName[1]),text:clean(h.innerText)})).filter(h=>h.text.length>=2&&h.text.length<=80).slice(0,60);
 out.photos=[...document.querySelectorAll('img')].filter(i=>shown(i)&&i.naturalWidth&&i.naturalHeight).map(i=>({i,r:i.getBoundingClientRect()})).filter(({r})=>r.width>=200&&r.height>=120&&r.width*r.height>=40000)
  .map(({i,r})=>({file:fileOf(i.currentSrc||i.src),ratio:r2(r.width/r.height),natural:r2(i.naturalWidth/i.naturalHeight)})).filter(p=>p.file&&p.file!==logo?.file).slice(0,60);
 out.text=clean(document.body?.innerText).replace(/\s/g,'').slice(0,60000);
 return out;
}

const dist=(a,b)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const x=p(a),y=p(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]);};
const off=(a,b,tol)=>a!=null&&b!=null&&Math.abs(a/b-1)>tol;
const squash=t=>String(t).replace(/\s/g,'');
const quote=t=>`“${t}”`;
const short=t=>t&&t.length>40?t.slice(0,37)+'…':t;

/** Pure comparison of two brand inventories ({desktop, mobile}); exported for tests. */
export function compareBrand(before,after){
 const fail=[],review=[];
 for(const vp of ['desktop','mobile']){
  const b=before?.[vp],a=after?.[vp];if(!b||!a)continue;
  // The logo.
  const bl=b.logo,al=a.logo,what=l=>l.kind==='text'?quote(l.name):`${short(l.file)||l.kind}${l.name?` (${l.name})`:''}`;
  if(bl&&bl.kind!=='text'){
   if(!al)fail.push(`logo: no logo on the ${vp} page any more (was ${what(bl)})`);
   else if(al.kind==='text')fail.push(`logo: the ${vp} page sets the name as text, ${quote(al.name)}, in place of the client's logo ${what(bl)}; use the logo file`);
   else{
    const stretched=al.natural&&off(al.ratio,al.natural,.08)&&!['contain','cover','scale-down','none'].includes(al.fit);
    if(stretched)fail.push(`logo: stretched on the ${vp} page, drawn at ${al.ratio}:1 while the file is ${al.natural}:1 (keep its proportions: set only width or height, or object-fit: contain)`);
    // The same file drawn at its own proportions is the same logo, whatever shape the original page forced on it.
    else if(off(al.ratio,bl.ratio,.08)&&!(al.file&&al.file===bl.file&&al.natural&&!off(al.ratio,al.natural,.08)))review.push(`logo: another shape on the ${vp} page (${bl.ratio}:1 → ${al.ratio}:1, ${what(al)}): check it is the client's full logo, not a part of it`);
    else if(al.file&&bl.file&&al.file!==bl.file&&al.name!==bl.name)review.push(`logo: another file on the ${vp} page (${what(bl)} → ${what(al)}): check it is the client's logo`);
    if(al.height&&bl.height&&al.height<bl.height*.6&&al.height<28)review.push(`logo: much smaller on the ${vp} page (${bl.height}px → ${al.height}px high)`);
   }
  }else if(bl&&!al)review.push(`logo: the site name ${quote(bl.name)} no longer links home from the top of the ${vp} page`);
  // Actions on the first screen.
  for(const [kind,labels] of Object.entries(b.actions||{}))
   if(!a.actions?.[kind]?.length)fail.push(`first screen: no ${kind} action on the ${vp} first screen any more (was ${labels.map(quote).join(', ')})`);
  // Notices the owner put on the first screen stay there (inventories recorded before this check have none).
  if(a.screen)for(const n of b.notices||[]){
   const words=squash(n.text).slice(0,40),has=(imgs,text)=>n.images.some(f=>imgs?.includes(f))||words.length>=4&&squash(text||'').includes(words);
   if(has(a.screen.images,a.screen.text))continue;
   const below=has(a.images,after.desktop?.text||a.screen.text);
   const what=n.kind==='pop-up'?`the pop-up ${n.images.length?n.images.slice(0,2).map(short).join(', '):quote(short(n.text))}`:`the notice ${quote(short(n.text))}`;
   (n.kind==='pop-up'?fail:review).push(`first screen: ${what} is no longer on the ${vp} first screen${below?' (it is further down the page)':''}; keep a notice the owner put on the first screen there`);
  }
 }
 const b=before?.desktop,a=after?.desktop;
 if(b?.colours&&a?.colours){
  for(const c of b.colours.filter((c,i)=>i===0||c.share>=.15).slice(0,2))
   if(c.share>=.05&&!a.colours.some(x=>dist(x.colour,c.colour)<=40))review.push(`colour: the brand colour ${c.colour} (${Math.round(c.share*100)}% of the coloured area) is no longer on the page; main colours now ${a.colours.slice(0,3).map(x=>x.colour).join(', ')||'none'}`);
 }
 if(b?.faces&&a?.faces)for(const f of b.faces)if(!a.faces.some(x=>x.toLowerCase()===f.toLowerCase()))review.push(`typeface: ${f} is no longer loaded${a.faces.length?` (now ${a.faces.slice(0,3).join(', ')})`:''}; keep it if it is the client's own`);
 if(b?.headings&&a?.text!=null){
  const gone=b.headings.filter(h=>!a.text.includes(squash(h.text)));
  if(gone.length)review.push(`copy: ${gone.length} heading${gone.length>1?'s':''} of the original no longer appear anywhere on the page: ${gone.slice(0,8).map(h=>quote(h.text)).join(', ')}${gone.length>8?', …':''}`);
  // Order of the headings both pages carry: the products and services the client puts first.
  const at=new Map(),seen=a.headings||[];seen.forEach((h,i)=>at.has(squash(h.text))||at.set(squash(h.text),i));
  const kept=b.headings.filter(h=>at.has(squash(h.text))),moved=[];
  for(let i=0;i+1<kept.length&&moved.length<3;i++)if(at.get(squash(kept[i].text))>at.get(squash(kept[i+1].text)))moved.push(`${quote(kept[i+1].text)} now comes before ${quote(kept[i].text)}`);
  if(moved.length)review.push(`order: ${moved.join('; ')}`);
 }
 if(b?.photos&&a?.photos){
  const now=new Map(a.photos.map(p=>[p.file,p]));
  const reshaped=b.photos.filter(p=>now.has(p.file)&&off(now.get(p.file).ratio,p.ratio,.25)).map(p=>`${p.file} ${p.ratio}:1 → ${now.get(p.file).ratio}:1`);
  if(reshaped.length)review.push(`photographs: cropped to another shape: ${reshaped.slice(0,6).join(', ')}`);
  const unused=[...new Set(b.photos.filter(p=>!now.has(p.file)).map(p=>short(p.file)))];
  if(unused.length&&b.photos.every(p=>!now.has(p.file))&&unused.length>=2)review.push(`photographs: none of the original's ${unused.length} large photographs is used (${unused.slice(0,5).join(', ')}${unused.length>5?', …':''}); use the client's own where they exist`);
  else if(unused.length)review.push(`photographs: ${unused.length} of the original's large photographs not used: ${unused.slice(0,5).join(', ')}${unused.length>5?', …':''}`);
 }
 return {fail,review};
}
