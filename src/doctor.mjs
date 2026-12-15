import fs from 'node:fs/promises';
import path from 'node:path';
import {staticAuditPath,probeChromium} from './execute.mjs';
import {verifyVendor,sutaCopyDrift,repoRoot} from './vendor.mjs';
import {browserRoutes,resolveInside} from './config.mjs';
import {loadValueExceptions} from './value-exceptions.mjs';
export async function doctor({root,config,probe=probeChromium}){
 const lines=[`Preset: ${config.preset} | Locale: ${config.locale||'en-US'} | Node ${process.versions.node}`];let errors=0;
 const drift=await verifyVendor();if(drift.length){errors++;lines.push(`Vendor integrity: ERROR (${drift.join(', ')})`);}else lines.push('Vendor integrity: SHA-256 verified');
 for(const [name,required,file] of [['suta-audit',config.static.enabled,staticAuditPath(config,root)],['ui-policy',config.browser.enabled,path.resolve(root,config.browser.policyPath)],['SOT',!!config.sot.path,config.sot.path?path.resolve(root,config.sot.path):null]]){
  if(!required){lines.push(`${name}: N/A`);continue;}
  try{await fs.access(file);lines.push(`${name}: installed (${file})`);}catch{errors++;lines.push(`${name}: MISSING (${file})`);}
 }
 if(config.static.enabled&&staticAuditPath(config,root).split(path.sep).includes('node_modules')){errors++;lines.push('suta native TS cannot execute from node_modules; use tools/ui-refiner. A compiled npm distribution is not supported.');}
 const copied=await sutaCopyDrift(root);
 if(copied?.length)lines.push(`WARNING: installed suta guidance copy differs in ${copied.length} files. Refresh the guidance after review. Runtime source: ${staticAuditPath(config,root)}`);
 if(config.static.auditPath!=='bundled')lines.push('WARNING: static.auditPath overrides the bundled runtime. Set it to "bundled" to use the maintained source; copies can become stale.');
 try{const values=await loadValueExceptions(config,root);if(config.gate.valueExceptionsPath)lines.push(`Reviewed value exceptions: ${values.exceptions.length}`);}catch(e){errors++;lines.push(`Value exceptions: ERROR — ${e.message}`);}
 if(config.browser.enabled){try{await probe({timeout:Math.min(config.browser.timeoutMs,15000)});lines.push('Chromium: launch OK');}catch(e){errors++;lines.push(`Chromium: ERROR — ${e.message}`);}}
 if(config.browser.enabled){
  const routes=browserRoutes(config);lines.push(`Browser routes: ${routes.length} explicit target(s); only configured routes are covered`);
  for(const file of new Set(routes.map(r=>r.interactionsPath).filter(Boolean))){
   try{await fs.access(resolveInside(root,file,'route.interactionsPath'));lines.push(`Interaction plan: installed (${file})`);}catch(e){errors++;lines.push(`Interaction plan: ERROR (${file}) — ${e.message}`);}
  }
 }
 const [major,minor]=process.versions.node.split('.').map(Number);if(config.static.enabled&&(major<22||major===22&&minor<18)){errors++;lines.push('Node >=22.18 required for suta native TS.');}
 return {lines,errors};
}

// Data and reference files the commands read at run time. A missing or unreadable one breaks a command later with a
// less helpful error, so doctor names it up front.
export const RUNTIME_FILES=['data/archetypes/features.jsonl','data/archetypes/clusters.json','data/archetypes/lexicon.json','data/archetypes/trades.json','data/archetypes/purpose.json','data/ja-reference/sites.json','data/hero-reference/human.json','data/colour-reference/human.json','data/genre-reference/human.json','data/type-pairs.json','skills/ui-refiner-agent/SKILL.md','skills/ui-refiner-agent/reference/themes/README.md','commands/ui-refine.md','commands/ui-review.md'];
export async function checkRuntimeFiles(root=repoRoot,files=RUNTIME_FILES){
 const problems=[];
 for(const file of files){
  let text;try{text=await fs.readFile(path.join(root,file),'utf8');}catch{problems.push(`${file}: missing`);continue;}
  try{if(file.endsWith('.jsonl')){const rows=text.split('\n').filter(Boolean);if(!rows.length)throw Error('empty');JSON.parse(rows[0]);JSON.parse(rows.at(-1));}else if(file.endsWith('.json'))JSON.parse(text);else if(!text.trim())throw Error('empty');}
  catch(e){problems.push(`${file}: unreadable (${e.message})`);}
 }
 return problems;
}
// Readiness for the commands that need no config (scan, evaluate, the themes). Every check runs, so one report lists
// everything to fix. errors counts the failed checks.
export async function scanDoctor({root=repoRoot,probe=probeChromium,files=RUNTIME_FILES}={}){
 const lines=[`Scan readiness · Node ${process.versions.node}`];let errors=0;
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major<22||major===22&&minor<18){errors++;lines.push('Node: ERROR — install Node.js 22.18 or later.');}else lines.push('Node: OK');
 try{await probe();lines.push('Chromium: launch OK');}
 catch(error){errors++;lines.push(`Chromium: ERROR — ${error.message}`,'  Run npm ci and npx playwright install chromium in the UI Refiner checkout.');}
 const missing=await checkRuntimeFiles(root,files);
 if(missing.length){errors++;lines.push(`Data files: ERROR — ${missing.length} of ${files.length}`,...missing.map(m=>'  '+m),'  Reinstall UI Refiner or restore these files from the repository.');}
 else lines.push(`Data files: ${files.length} present`);
 try{const drift=await verifyVendor(root);if(drift.length){errors++;lines.push(`Vendor integrity: ERROR (${drift.join(', ')})`);}else lines.push('Vendor integrity: SHA-256 verified');}
 catch(e){errors++;lines.push(`Vendor integrity: ERROR — ${e.message}`);}
 lines.push(errors?`Not ready: ${errors} check(s) failed.`:'Ready: ui-refiner scan <URL or HTML file>');
 return {lines,errors};
}
