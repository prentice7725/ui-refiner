#!/usr/bin/env node
// 사용법: node snapshot-site.mjs <url> <out.html>
// 실제 사이트의 첫 페이지를 로컬 사본으로 저장한다 (실사용 검증용). 브라우저가 그린 그대로의 HTML에서 스크립트를 빼고,
// 불러온 이미지는 out.html 옆 assets/에 파일로, CSS는 <style>로, 글꼴은 그 CSS 안에 data URI로 넣는다.
// 로컬 파일(file://)에서는 다른 사이트의 글꼴이 막히고 이미지가 핫링크 차단에 걸리기 때문이다. 링크·폼·iframe 주소는
// 원래 사이트의 절대 주소로 바꾼다. 스크립트를 빼는 것은 슬라이더나 분석 코드가 다시 돌면서 화면을 바꾸지 않게 하려는 것이다.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {launchBrowser}=await import(new URL('vendor/lintapple/src/browser.js',`file:///${root.replace(/\\/g,'/')}/`).href);
const [url,out]=process.argv.slice(2);
if(!url||!out){console.error('usage: snapshot-site.mjs <url> <out.html>');process.exit(2);}
const dir=path.dirname(path.resolve(out));
const EXT={'image/jpeg':'.jpg','image/png':'.png','image/gif':'.gif','image/webp':'.webp','image/svg+xml':'.svg','image/avif':'.avif','image/x-icon':'.ico','image/vnd.microsoft.icon':'.ico'};
const got=new Map(); // url -> {type, mime, body}
const browser=await launchBrowser({timeout:60000});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('response',async r=>{
  const type=r.request().resourceType();if(!['image','font','stylesheet'].includes(type)||!r.ok())return;
  try{got.set(r.url(),{type,mime:(r.headers()['content-type']||'').split(';')[0].trim(),body:await r.body()});}catch{}
 });
 await page.goto(url,{waitUntil:'load',timeout:60000});
 await page.waitForLoadState('networkidle',{timeout:10000}).catch(()=>{});
 await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,150));}scrollTo(0,0);});
 await page.waitForTimeout(2000);
 // Scroll-reveal libraries (AOS, WOW, sal, ScrollReveal...) keep content at opacity 0 until their script runs.
 // The copy has no scripts, so leave every such element in its revealed state, as a visitor sees it.
 const revealed=await page.evaluate(()=>{let n=0;
  for(const el of document.querySelectorAll('[data-aos],[data-sal],[data-scroll],[data-sr-id],.wow,.aos-init,[class*="fade"],[class*="reveal"],[class*="animate"]')){
   const cs=getComputedStyle(el);if(cs.opacity!=='0'&&cs.visibility!=='hidden')continue;
   el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','visible','important');
   el.style.setProperty('transform','none','important');el.style.setProperty('animation','none','important');el.style.setProperty('transition','none','important');n++;}
  return n;});
 // Images to files, fonts to data URIs.
 await fs.mkdir(path.join(dir,'assets'),{recursive:true});
 const local={};
 for(const [u,x] of got){
  if(x.type==='image'){const name=crypto.createHash('sha1').update(u).digest('hex').slice(0,12)+(EXT[x.mime]||path.extname(new URL(u).pathname).slice(0,5)||'.img');
   await fs.writeFile(path.join(dir,'assets',name),x.body);local[u]='assets/'+name;}
  else if(x.type==='font')local[u]=`data:${x.mime||'font/woff2'};base64,${x.body.toString('base64')}`;
 }
 // CSS text with every url() resolved: to a local copy when the page loaded it, else to the absolute address.
 const fixCss=(css,base)=>css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g,(m,q,ref)=>{
  if(/^(data:|#)/.test(ref))return m;let abs;try{abs=new URL(ref,base).href;}catch{return m;}
  return `url("${local[abs]||abs}")`;}).replace(/@import\s+(['"])([^'"]+)\1/g,(m,q,ref)=>{try{return `@import "${new URL(ref,base).href}"`;}catch{return m;}});
 const sheets={};for(const [u,x] of got)if(x.type==='stylesheet')sheets[u]=fixCss(x.body.toString('utf8'),u);
 const html=await page.evaluate(({local,sheets,inlineBase})=>{
  const abs=v=>{try{return new URL(v,location.href).href;}catch{return v;}};
  const loc=v=>local[abs(v)]||abs(v);
  const fixCss=css=>css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g,(m,q,ref)=>/^(data:|#)/.test(ref)?m:`url("${loc(ref)}")`);
  const doc=document.documentElement.cloneNode(true);
  for(const s of doc.querySelectorAll('script:not([type="application/ld+json"]),noscript,base'))s.remove();
  for(const l of doc.querySelectorAll('link[rel~="stylesheet"][href]')){
   const u=abs(l.getAttribute('href'));if(!sheets[u])continue;
   const st=document.createElement('style');st.dataset.href=u;if(l.media)st.media=l.media;st.textContent=sheets[u];l.replaceWith(st);}
  for(const st of doc.querySelectorAll('style:not([data-href])'))st.textContent=fixCss(st.textContent);
  for(const el of doc.querySelectorAll('[style]'))el.setAttribute('style',fixCss(el.getAttribute('style')));
  for(const img of doc.querySelectorAll('img')){
   const live=[...document.images].find(i=>i.getAttribute('src')===img.getAttribute('src'));
   const src=live?.currentSrc||img.getAttribute('src');if(src)img.setAttribute('src',loc(src));
   img.removeAttribute('srcset');img.removeAttribute('loading');}
  for(const s of doc.querySelectorAll('source[srcset]'))s.remove();
  for(const [sel,attr] of [['a[href]','href'],['form[action]','action'],['iframe[src]','src'],['link[href]','href'],['video[poster]','poster'],['video[src],audio[src]','src']])
   for(const el of doc.querySelectorAll(sel)){const v=el.getAttribute(attr);if(v&&!/^(#|javascript:|mailto:|tel:|data:)/i.test(v))el.setAttribute(attr,attr==='poster'?loc(v):abs(v));}
  const head=doc.querySelector('head');
  for(const m of head.querySelectorAll('meta[charset],meta[http-equiv="Content-Type" i]'))m.remove();
  const m=document.createElement('meta');m.setAttribute('charset','utf-8');head.insertBefore(m,head.firstChild);
  // Where the copy came from, for whoever edits it.
  head.insertBefore(document.createComment(` Saved from ${location.href} `),head.firstChild);
  return '<!DOCTYPE html>\n'+doc.outerHTML;
 },{local,sheets});
 await fs.writeFile(out,html);
 const n=Object.values(local).filter(v=>v.startsWith('assets/')).length;
 console.log(`${url} → ${out} (${Math.round(html.length/1024)} KB, ${n} images, ${Object.keys(sheets).length} stylesheets, ${revealed} reveal elements shown)`);
}finally{await browser.close();}
