import {createVisualCandidate,approveVisualCandidate} from './visual-baseline.mjs';
import {exportHtmlBundle,exportSarif} from './exporters.mjs';
import {reportToSarif} from './sarif.mjs';
import {renderOfflineReport} from './offline-report.mjs';
import {recordPreservation} from './preservation.mjs';
import {ruleCatalog,workflowGuide} from './rule-catalog.mjs';
import {createReviewPacket,validateDesignReview} from './design-review.mjs';
import {loadGuidanceCorpus,makeSuggestions} from './repair-guidance.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import {initProject,loadConfig} from './config.mjs';
import {runGate,exitCode,baselineFromReport} from './gate.mjs';
import {doctor,scanDoctor} from './doctor.mjs';
import {upstreamCheck} from './vendor.mjs';
import {presets} from './presets.mjs';
import {scanUrl,scanLangs} from './scan.mjs';
import {compareDirections,verifyApplied} from './directions.mjs';
import {dealDirections,recordChoice,readLog} from './refine-log.mjs';
import {addPref,removePref,readPrefs,suggestPrefs,AXES} from './preferences.mjs';
import {loadMaterials} from './materials.mjs';
import {fetchStandIns} from './photos.mjs';
import {recordKeep,checkKeep} from './keep.mjs';
import {stressPage} from './stress.mjs';
import {listThemes,themeStarter,THEMES_DIR,rootTokens,brandTokens} from './theme-starter.mjs';
import {recommendThemes} from './theme-recommend.mjs';
import {responsiveCheck} from './responsive.mjs';
import {evaluatePage,AXIS_NAMES} from './evaluate.mjs';
import {recordTasks,checkTasks,readProjectTasks,addProjectTask,removeProjectTask,tasksFor} from './tasks.mjs';
import {MEMORY_DIR,findProject,readMemory,addDecision,retireDecision,recordBrand,addHistory,rejectedPrefs,approvedValue,AXES as MEMORY_AXES} from './memory.mjs';
import {ALLOW_FILE,readProjectAllow,addAllow,removeAllow} from './allow.mjs';
import {extractSystem,checkSystem} from './site-system.mjs';
import {similarity} from './similarity.mjs';

const help=`UI Refiner 1.0.0 — de-AI web design review and UI quality gate
  ui-refiner scan <url|host|file> [--out ui-refiner-scan] [--lang auto|ko|ja|en] [--locale ja-JP] [--source src] [--compare previous-scan-dir|scan.json | --no-compare] [--json]
      zero-config design review of any page; report language follows the page unless --lang or UI_REFINER_LANG is set;
      a rescan of the same page into the same --out folder is compared with the previous scan automatically
  ui-refiner directions <folder of .html mocks> [--lang auto|ko|ja|en] [--json]
      scans each design-direction mock and writes DIRECTIONS.html and DIRECTIONS.md side by side, so a person can choose one;
      warns when mocks share a surface, type pair or hero layout, ignore their deal, or repeat a choice made for another project
  ui-refiner directions deal <folder> [--kind software|service|place|public|company|studio|media] [--trade <trade>] [--tone calm|warm|technical|bold] [--lang en|ja|ko] [--no-photo] [--log file] [--seed n] [--json]
      assigns each of three mocks a hero structure (as common on human-made sites of that kind) and a material
      (a finished look: ground, colours, faces, surfaces, controls) that fits the tone and kind, avoiding what was chosen
      recently for other projects;
      --no-photo skips structures that need a real photo; --seed fixes the draw (for benchmarks: two runs with one
      seed differ only in their inputs)
  ui-refiner directions record <folder> --pick A|B|C [--page name] [--said "the person's words"] [--log file]
      remembers the picked direction (default log: ~/.ui-refiner/refine-log.json, or UI_REFINER_HOME)
  ui-refiner prefer add <axis> <value> --said "the person's words" [--kind kind] | prefer remove <axis> <value> [--kind kind]
  ui-refiner prefer list | prefer suggest [--log file]
      the person's taste as things directions deal leaves out (axes: hero, face, accent, surface, material), kept next
      to the refine log; suggest lists their recorded words and looks shown 3+ times and never picked, to ask about
  ui-refiner directions verify <folder> <applied page> [--pick A|B|C] [--json]
      checks that the applied page kept the chosen mock's hero structure, surface and type (exit 1 on drift)
  ui-refiner system extract <main page> [--dir folder] [--json]
      measures the picked main page (type, sizes, colours, main button, box radius, rules, content width) and writes
      ui-refiner-system.json and DESIGN_SYSTEM.md next to it (or in --dir), to build the site's other pages from
  ui-refiner system check <page> [more pages] [--system ui-refiner-system.json] [--json]
      lists where other pages of the site leave that design (exit 1 on drift)
  ui-refiner photos "<subject>" [--out assets/stand-in] [--count 6] [--orientation landscape|portrait|any] [--lang en|ja|ko] [--page index.html] [--no-optimise] [--json]
      saves openly licensed stand-in photographs from Wikimedia Commons with credits.json and a footer credit line;
      mark each on the page with data-stand-in, never present it as the client's own, replace it with real photos;
      each photo is saved as WebP at 640, 1024 and 1600px with a ready <img srcset> line (--no-optimise keeps the download)
  ui-refiner responsive <page|url> [--compare <original>] [--out ui-refiner-responsive] [--json]
      narrows the page from 1920 to 320px in 10px steps and records every break with the exact widths where it
      starts and ends: the page scrolling sideways (and what sticks out), text or controls on each other (a nav
      collision in the header), text cut by its box; labels on two lines are listed for review, and the widths where
      the layout switches. Fails (exit 1) on a break; with --compare, only on a break the original did not have at
      those widths
  ui-refiner evaluate <page> [--original <page|url>] [--trade <family|trade>] [--out ui-refiner-evaluate] [--json]
      six axes judged apart, with no total: AI look (scan), visual craft (contrast, breaks from 1920 to 320px,
      font sizes against measured sites, alignment and spacing against the original), brand (logo, first-screen
      actions), distinctiveness (theme sample, measured sites), usability (the visitors' tasks) and function (links,
      forms, fields, figures). Brand, usability and function need --original. Fails (exit 1) when an axis has a problem
  ui-refiner tasks record <original> [--trade <family|trade>] [--out ui-refiner-tasks.json]
  ui-refiner tasks check <page> [--from ui-refiner-tasks.json] [--json]
      what visitors come to do (see the opening hours, call from a phone, start a booking, find the address or the
      parking, see the rooms or products...) for the page's trade family, guessed from its words or named, plus the
      project's own tasks: record finds each answer on the original, on the page or one link away, with the clicks and
      screens it takes at 390 and 1440px; check fails (exit 1) when the redesign has lost a task the original served,
      and lists more clicks or a deeper scroll for review
  ui-refiner tasks add <id> --goal "what the visitor wants" [--answer "words|other words"] [--via "link words"] | tasks remove <id>
      a task of this project's own, kept in .ui-refiner/tasks.json
  ui-refiner memory show [--json]
  ui-refiner memory approve|reject <axis> <value> --said "the person's words" [--reason "why"] | memory retire <axis> <value>
      the project's memory in .ui-refiner/ (found above a local page or the working directory, up to the repository
      root): brand.json (the original's logo, colour, typefaces and first-screen actions, written by keep record),
      decisions and rejected patterns (only with the person's words), history (keep check, theme recommend and theme
      starter runs). Axes: theme, colour, hero, face, accent, surface, material. theme recommend leaves out rejected
      themes and puts an approved one first; theme starter takes an approved colour and face (else the measured colour)
      when --brand and --face are not given; directions deal leaves out rejected patterns
  ui-refiner allow add <signal> --reason "why it is deliberate" [--file .ui-refiner/allow.json]
  ui-refiner allow remove <signal> | ui-refiner allow list
      keeps a list of AI-look signals this project uses on purpose (a brand typeface, a brand accent); the scan reports
      them without scoring them. Baseline quality issues cannot be allowed
  ui-refiner keep record <page> [--out ui-refiner-keep.json]
  ui-refiner keep check <page> [--from ui-refiner-keep.json] [--json]
      records link targets, forms, fields, contact links and facts before a redesign, then fails (exit 1) when the
      redesigned page lost any of them; facts that appear only afterwards are listed to check they are real;
      also records the client's own look at 1440 and 390px: a logo gone or stretched, a call, booking, purchase
      or enquiry gone from the first screen, or a pop-up notice moved off the first screen, fails; brand colours, typefaces, headings, photographs' shapes and the
      order of headings that changed are listed for review
  ui-refiner stress <page|url> [--out ui-refiner-stress] [--lang ko|ja|en] [--json]
      swaps realistic worst-case values (long labels and headings, long emails and URLs, big numbers) into the
      rendered text at 320, 390 and 1440px and lists what broke with the usual fix (exit 1 when something broke)
  ui-refiner theme list [--json]
  ui-refiner theme recommend <page|url> [--trade <trade|family>] [--json]
      reads what the page is (its purpose family and trade, learned from the words of the measured sites) and what it
      has (photographs, text, menu items, brand colour), and recommends up to three themes with the measurements
      behind each; every other theme is listed with the reason it is ruled out or ranks lower
  ui-refiner theme starter <theme> [--out ui-refiner-theme] [--brand "#rrggbb"] [--face "Typeface name"] [--lang ko|ja] [--variant statement] [--json]
      copies a measured Korean or Japanese theme (theme.css, theme.md) and writes brand.css, which puts the client's
      colour and typeface on the theme's tokens, and STARTER.md, which lists the photographs the theme needs with
      their place and ratio; with --brand it renders the theme's sample in that colour and lists the text and buttons
      whose contrast the colour broke at 1440 and 390px, each with the nearest shade that passes (a warning; exit 0);
      a theme can be used for either language: --lang swaps its faces, line height and line breaking when the page
      is not in the language the theme was measured in; --variant statement also copies the theme's stand-out
      variant (statement.css, three themes so far) for a client who wants to look unlike its neighbours
  ui-refiner similarity <page|url|folder> [more] [--out ui-refiner-similarity] [--theme <theme> [--variant statement]] [--trade <trade|family>] [--country KR|JP] [--lang ko|ja|en] [--json]
      places each page among the 2,326 measured KR/JP sites (23 features of the rendered page and its screenshot) and
      reports how alike the pages are with each other, with the sample of the theme each started from (found from
      the theme.css it links, or --theme), and with the measured sites of its trade (or the theme's family): nearest
      sites, archetype, typical or standing out; distances read against how close measured sites are to their
      nearest neighbour; writes similarity.json, SIMILARITY.md and a side-by-side sheet similarity.html in the first
      page's language or --lang (advisory; exit 0)
  ui-refiner init [--preset${presets.join('|')}] [--dir path] [--locale en-US|ko-KR|ja-JP]
  ui-refiner check [--config ui-refiner.config.json] [--url http://127.0.0.1:5173] [--changed-only] [--base ref]
  ui-refiner review packet --from report.json --out review-folder
  ui-refiner review validate --from review.json --report report.json [--out validated.json]
  ui-refiner guidance --query "keyboard focus" [--limit 3] [--json]
  ui-refiner rules [--json]
  ui-refiner guide audit|critique|polish|harden [--json]
  ui-refiner preserve record --from report.json --out preservation-reference.json
  ui-refiner export html|sarif --from report.json --out destination
  ui-refiner check [--format json|sarif|html|markdown]
  ui-refiner doctor [--config ui-refiner.config.json]
  ui-refiner upstream check
  ui-refiner baseline create --from artifacts/ui-refiner/report.json --out ui-refiner.baseline.json
  ui-refiner visual candidate --from artifacts/ui-refiner/report.json --out visual-candidate
  ui-refiner visual approve --from visual-candidate/manifest.json --out ui-visual-baseline
Exit 0: automated checks pass (manual visual review may remain), 1: findings, 2: infrastructure/error/uncovered, 3: scoped pass only (never full approval)`;
function parse(args){const out={_:[]};for(let i=0;i<args.length;i++){
  const a=args[i];if(!a.startsWith('--')){out._.push(a);continue;}
  if(a==='--changed-only'){out.changedOnly=true;continue;}
  if(a==='--json'){out.json=true;continue;}
  if(a==='--no-compare'){out.noCompare=true;continue;}
  if(a==='--no-photo'){out.noPhoto=true;continue;}
  if(a==='--no-optimise'){out.noOptimise=true;continue;}
  if(a==='--help'){out.help=true;continue;}
  if(!['--preset','--dir','--config','--url','--from','--out','--locale','--base','--format','--report','--query','--limit','--lang','--source','--compare','--pick','--page','--log','--kind','--trade','--tone','--count','--orientation','--system','--reason','--file','--seed','--said','--brand','--face','--variant','--theme','--country','--goal','--answer','--via','--need','--original'].includes(a))throw new Error(`Unknown flag ${a}`);
  const value=args[++i];if(!value||value.startsWith('--'))throw new Error(`Missing value for ${a}`);
  const key=a.slice(2);if(out[key])throw new Error(`Duplicate flag ${a}`);out[key]=value;
}return out;}
try{
  const args=parse(process.argv.slice(2));
  const [command,sub]=args._;
  if((command==='scan'&&args.help)||(command==='help'&&sub==='scan')){
    console.log(help.split('  ui-refiner directions')[0]+'  Examples:\n    ui-refiner scan http://localhost:5173 --lang ko\n    ui-refiner scan examples/ai-slop-landing.html\n  Open <out>/DESIGN_REVIEW.md (default: ui-refiner-scan/DESIGN_REVIEW.md).');
  }else if(!command||args.help||command==='help'){console.log(help);process.exitCode=0;}
  else if(command==='scan'&&args._.length===2){
    // --lang wins over UI_REFINER_LANG; without either the report follows the page language.
    const lang=args.lang||process.env.UI_REFINER_LANG||'auto';
    if(lang!=='auto'&&!scanLangs.includes(lang))throw Error(`${args.lang?'--lang':'UI_REFINER_LANG'} must be auto or one of ${scanLangs.join(', ')}`);
    if(args.compare&&args.noCompare)throw Error('Use either --compare or --no-compare');
    const {result,dir}=await scanUrl(sub,{out:args.out||'ui-refiner-scan',lang,locale:args.locale||null,source:args.source||null,compare:args.noCompare?null:args.compare||'auto',grade:true});
    const c=result.comparison,delta=n=>n>0?`+${n}`:`${n}`;
    if(args.json)console.log(JSON.stringify(result,null,2));
    else console.log(`[SCAN] AI-look ${result.aiLook.score}/100 (${result.aiLook.band}); verdict=${result.aiLook.verdict==='ai'?'looks AI-made':result.aiLook.verdict==='unclear'?'unclear':'does not look AI-made'}; signals=${result.aiLook.signals.map(s=>s.id).join(',')||'none'}; quality issues=${result.quality.reduce((n,q)=>n+q.count,0)};${result.japanese.japanese?` ja-typography=${result.japanese.issues.map(i=>i.id).join(',')||'ok'};`:''} report=${result.lang};${c?` vs ${c.mode==='auto'?'last scan':'previous'} ${c.previous.score}→${c.current.score} (${delta(c.scoreDelta)}), resolved=${c.signals.resolved.length}, new=${c.signals.added.length}${c.warnings.length?`, warnings=${c.warnings.join(',')}`:''};`:''} ${path.join(dir,'DESIGN_REVIEW.md')}`);
  }
  else if(command==='allow'&&['add','remove','list'].includes(sub)){
    const file=path.resolve(args.file||ALLOW_FILE);
    if(sub==='add'&&args._.length===3){const r=await addAllow(file,{signal:args._[2],reason:args.reason});console.log(`[ALLOW] ${args._[2]}: ${r.allow.at(-1).reason} → ${r.file}`);}
    else if(sub==='remove'&&args._.length===3){const r=await removeAllow(file,args._[2]);console.log(`[ALLOW] removed ${args._[2]} → ${r.file}`);}
    else if(sub==='list'&&args._.length===2){const a=await readProjectAllow(file);console.log(a.length?a.map(e=>`${e.signal}: ${e.reason}`).join('\n'):`No allowed signals (${file})`);}
    else throw Error('Usage: ui-refiner allow add <signal> --reason "…" | allow remove <signal> | allow list');
  }
  else if(command==='keep'&&sub==='record'&&args._.length===3){
    const r=await recordKeep(args._[2],{out:args.out||'ui-refiner-keep.json'});
    const brandFile=await recordBrand(findProject(args._[2]),{target:args._[2],brand:r.inventory.brand});
    console.log(`[KEEP] ${r.inventory.links.length} links, ${r.inventory.forms.length} forms, ${r.inventory.fields.length} fields, ${r.inventory.facts.length} facts → ${r.file}`+(brandFile?`\n[MEMORY] the original's logo, colour, typefaces and first-screen actions → ${brandFile}`:''));
  }
  else if(command==='keep'&&sub==='check'&&args._.length===3){
    const r=await checkKeep(args._[2],{from:args.from||'ui-refiner-keep.json'});
    await addHistory(findProject(args._[2]),'keep-check',{target:args._[2],ok:r.ok,lost:Object.fromEntries(['links','forms','fields','validation','facts'].map(k=>[k,r[k].length])),brandFail:r.brand?.fail??null,review:r.brand?.review.length??null});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else{const part=(k,label)=>r[k].length?`\n  ${label}: ${r[k].join(', ')}`:'';console.log((r.ok?`[KEPT] links, forms, fields and facts are all still there${r.brand?', and so are the logo, the first-screen actions and notices':''}`:'[LOST] the redesign dropped:')+part('links','links')+part('forms','forms')+part('fields','fields')+part('validation','validation loosened')+part('facts','facts')
      +(r.brand?.fail.length?r.brand.fail.map(f=>`\n  ${f}`).join(''):'')+(r.added.length?`\n  new facts to confirm (not on the original page): ${r.added.join(', ')}`:'')
      +(r.brand?.review.length?`\n[REVIEW] the client's own look, changed by the redesign (decide with the person; not a failure):${r.brand.review.map(x=>`\n  ${x}`).join('')}`:'')
      +(r.brand?'':'\n[NOTE] the inventory has no brand record (recorded by an earlier version); run keep record on the original again to check the logo, first-screen actions and notices'));}
    process.exitCode=r.ok?0:1;
  }
  else if(command==='stress'&&args._.length===2){
    const r=await stressPage(sub,{out:args.out||'ui-refiner-stress',lang:args.lang&&args.lang!=='auto'?args.lang:undefined});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log((r.findings.length?r.findings.map((f,i)=>`${i+1}. [${f.severity.toUpperCase()}] ${f.width}px ${f.kind}: ${f.type}${f.element?` — ${f.element}`:''}${f.value?` → “${f.value}”`:''}${f.with?` (on “${f.with}”)`:''}\n   fix: ${f.fix}`).join('\n'):'[HELD] nothing broke with worst-case values')
      +`\n[TESTED] ${Object.entries(r.tested).map(([k,n])=>`${k} ${n}`).join(', ')} (${r.lang}, ${r.widths.join('/')}px)\n[STRESS] ${path.join(r.dir,'STRESS.md')}`);
    process.exitCode=r.broken?1:0;
  }
  else if(command==='theme'&&sub==='list'&&args._.length===2){
    const themes=await listThemes();
    console.log(args.json?JSON.stringify(themes,null,2):themes.map(t=>`${t.id.padEnd(24)} ${t.basis} (${t.sites} sites)${t.variants.length?` · variant: ${t.variants.join(', ')}`:''}`).join('\n'));
  }
  else if(command==='theme'&&sub==='recommend'&&args._.length===3){
    const root=findProject(args._[2]),memory=await readMemory(root);
    const r=await recommendThemes(args._[2],{trade:args.trade,memory});
    await addHistory(root,'theme-recommend',{target:args._[2],family:r.family[0]?.name??null,trade:r.trade[0]?.name??null,recommended:r.recommended.map(t=>t.theme)});
    const pc=v=>`${Math.round(v*100)}%`,acts=Object.entries(r.actions).map(([k,v])=>`${k} “${v[0]}”`).join(', ');
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log([
      r.named?`[PURPOSE] ${r.family[0].name}${r.trade[0]?.name!==r.family[0].name?` · ${r.trade[0].name}`:''} (given)`
       :`[PURPOSE] ${r.family.map(f=>`${f.name} ${pc(f.share)}`).join(', ')} · trade ${r.trade.map(f=>`${f.name} ${pc(f.share)}`).join(', ')} (from the page's words)`,
      `[PAGE] ${r.photosUnmeasured?`photographs not measured (${r.photosUnmeasured})`:`${r.material.photos} photographs`}, ${r.material.textLen} characters of text, ${r.material.navCount} menu items${r.brand?`; brand colour ${r.brand}`:''}${acts?`; first screen: ${acts}`:''}`,
      ...r.recommended.map((t,i)=>`[RECOMMEND ${i+1}] ${t.theme} (measured in ${t.measuredIn}, ${t.archetype})\n${t.reasons.map(x=>`  ${x}`).join('\n')}`),
      r.recommended.length?'':'[RECOMMEND] none fits: name the trade with --trade, or start from the directions (SKILL.md)',
      memory.approved.length||memory.rejected.length?`[MEMORY] ${memory.dir}: ${memory.approved.filter(e=>e.axis==='theme').length} theme(s) approved, ${memory.rejected.filter(e=>e.axis==='theme').length} turned down`:'',
      `[NOT] ${r.others.length} other themes:\n${r.others.map(t=>`  ${t.theme}: ${t.reason}`).join('\n')}`,
      r.check?`[CHECK] confirm in the client's content: ${r.check}`:'',
      r.recommended[0]?`[NEXT] ui-refiner theme starter ${r.recommended[0].theme}${r.brand?` --brand "${r.brand}"`:''}`:''
     ].filter(Boolean).join('\n'));
  }
  else if(command==='theme'&&sub==='starter'&&args._.length===3){
    // The project's memory fills what the flags leave out: an approved colour (else the original's measured colour, when
    // the theme has a colour of its own to replace) and an approved face. A theme the person turned down is warned about.
    const root=findProject(null),memory=await readMemory(root),notes=[];
    let brand=args.brand,face=args.face;
    const hasColour=!!brandTokens(rootTokens(await fs.readFile(path.join(THEMES_DIR,args._[2],'theme.css'),'utf8').catch(()=>'')));
    if(brand===undefined&&hasColour){const v=approvedValue(memory,'colour'),m=memory.brand?.colour;
      if(v){brand=v;notes.push(`brand colour ${v} approved for this project`);}else if(m){brand=m;notes.push(`brand colour ${m} measured on the original by keep record (${memory.brand.measuredFrom}); approve another with memory approve colour`);}}
    if(face===undefined){const v=approvedValue(memory,'face');if(v){face=v;notes.push(`typeface ${v} approved for this project`);}}
    const turned=memory.rejected.find(e=>e.axis==='theme'&&e.value===args._[2]);
    const r=await themeStarter(args._[2],{out:args.out||'ui-refiner-theme',brand,face,lang:args.lang,variant:args.variant});
    await addHistory(root,'theme-starter',{theme:r.theme.id,variant:args.variant??null,brand:brand??null,face:face??null,out:r.dir});
    if(!args.json){for(const n of notes)console.log(`[MEMORY] ${n}`);if(turned)console.log(`[WARN] ${r.theme.id} was turned down for this project on ${turned.date}: “${turned.said}”`);}
    if(args.json)console.log(JSON.stringify(r,null,2));
    else{
      const c=r.contrast;
      console.log(`[THEME] ${r.theme.id} in ${r.dir} (${r.files.join(', ')})`
        +(r.backup?`\n[WARN] changed since the last run, copied to ${r.backup.dir} before being replaced: ${r.backup.files.join(', ')}`:'')
        +(r.language?`\n[LANG] ${r.language.from} → ${r.language.to}: ${Object.keys(r.language.tokens).join(', ')}`:'')
        +(r.tokens?'\n[BRAND] '+Object.entries(r.tokens).map(([k,v])=>`${k} ${v}`).join(', '):'')
        +(r.literal?`\n[WARN] theme.css writes the theme colour ${r.literal} time(s) outside the tokens; brand.css does not reach those`:'')
        +(c?.skipped?`\n[WARN] contrast not checked: ${c.skipped}`:'')
        +(c?.failures?.length?'\n'+c.failures.map((f,i)=>`${i+1}. [CONTRAST] ${f.kind} ${f.element}${f.text?` “${f.text}”`:''}: ${f.colour} on ${f.on} is ${f.ratio}:1, needs ${f.needs}:1${f.fix?`\n   fix: ${f.fix}`:''}`).join('\n'):'')
        +(c&&!c.skipped&&!c.failures.length?`\n[CONTRAST] ${c.checked} changed colours still meet WCAG AA at ${c.widths.join(' and ')}px`:'')
        +`\n[PHOTOS] ${r.photos.length} photograph slots listed in ${path.join(r.dir,'STARTER.md')}`);
    }
  }
  else if(command==='similarity'&&args._.length>=2){
    const r=await similarity(args._.slice(1),{out:args.out,theme:args.theme,variant:args.variant,trade:args.trade,country:args.country,lang:args.lang});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else{
      const n=t=>/^file:/i.test(t)?decodeURIComponent(t.split('/').slice(-2).join('/')):t;
      const say={'too-close':'too close',close:'close',distinct:'distinct'};
      const line=p=>`${p.distance} ${say[p.verdict]}${p.shared.length?` · shared: ${p.shared.map(t=>`${t.id} ${t.value}`).join(', ')}`:''}`;
      console.log([`[SCALE] measured sites: half have a neighbour within ${r.scale.median}; too close < ${r.scale.tooClose}, close < ${r.scale.close}`,
        ...r.pairs.filter(p=>p.verdict!=='distinct').map(p=>`[SIMILAR] ${n(p.a)} ↔ ${n(p.b)}: ${line(p)}`),
        ...(r.pairs.some(p=>p.verdict==='distinct')?[`[PAIRS] ${r.pairs.filter(p=>p.verdict==='distinct').length} of ${r.pairs.length} pairs distinct; the closest of them ${n(r.pairs.find(p=>p.verdict==='distinct').a)} ↔ ${n(r.pairs.find(p=>p.verdict==='distinct').b)} at ${r.pairs.find(p=>p.verdict==='distinct').distance}`]:[]),
        ...r.themes.map(t=>`[THEME] ${n(t.a)} vs ${t.theme}${t.variant?` (${t.variant})`:''} sample: ${line(t)}`),
        ...r.places.map(p=>`[TRADE] ${n(p.target)}: ${p.archetype.name}; ${p.reading==='stands-out'?'stands out':p.reading} among ${p.sites} ${p.country} ${p.trade??'sites'} (${p.typical}%); nearest ${p.nearest.map(x=>`${x.id} ${x.distance}`).join(', ')}`),
        `→ ${path.join(r.dir,'SIMILARITY.md')} · ${path.join(r.dir,'similarity.html')}`].join('\n'));
    }
  }
  else if(command==='photos'&&args._.length===2){
    const r=await fetchStandIns(sub,{out:args.out||'assets/stand-in',count:args.count?Number(args.count):6,orientation:args.orientation||'landscape',lang:args.lang&&args.lang!=='auto'?args.lang:'en',optimise:!args.noOptimise,page:args.page});
    const kb=n=>`${Math.round(n/1024)} KB`;
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log(r.photos.map(p=>`${p.file}  ${p.width}x${p.height}  ${p.author} (${p.licence})  ${p.source}`+(p.variants?`\n  WebP ${p.variants.map(v=>`${v.width}w ${kb(v.bytes)}`).join(', ')} (was ${kb(p.originalBytes)})\n  ${p.img}`:'')).join('\n')
      +`\n[PHOTOS] ${r.photos.length} stand-ins in ${r.dir} (credits.json)`+(r.optimiseSkipped?`\n[WARN] ${r.optimiseSkipped}`:'')
      +(r.photos.some(p=>p.variants)?`\nThe <img> paths are relative to ${r.base}; a page in another folder (a mock in refine-directions/) needs them adjusted, or pass --page <its html file>.\nUse each photo through its <img> line: keep srcset, width and height, set sizes to the width the photo really takes in the layout (for example "(min-width: 64em) 50vw, 100vw"), add fetchpriority="high" to the first-screen photo and loading="lazy" to the rest, and write a generic alt.`:'')
      +`\nCredit line for the footer:\n${r.credit}`);
  }
  else if(command==='responsive'&&args._.length===2){
    const r=await responsiveCheck(sub,{compare:args.compare,out:args.out||'ui-refiner-responsive'});
    const rt=x=>x.map(([a,b])=>a===b?`${a}px`:`${a}–${b}px`).join(', ');
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log([
      `[SWEEP] ${r.sweep.from}→${r.sweep.to}px every ${r.sweep.step}px, ${r.measured} widths measured, boundaries to the pixel${r.compare?`; compared with ${r.compare}`:''}`,
      ...r.issues.filter(i=>i.broken).map(i=>`[${r.compare?(i.inOriginal?'ORIGINAL TOO':'NEW'):'BREAK'}] ${i.type} at ${rt(i.ranges)}: ${i.element}${i.by?` (${i.by}px out)`:''}`),
      ...r.issues.filter(i=>!i.broken).map(i=>`[REVIEW] ${i.type} at ${rt(i.ranges)}: ${i.element}`),
      ...r.switches.map(x=>`[LAYOUT] ${x.width}px: ${x.below} below, ${x.from} from here up`),
      r.ok?`[OK] ${r.compare?'no break the original did not have':'no breaks'}`:`[FAIL] ${r.fresh} break(s)${r.compare?' the original did not have':''}`,
      `→ ${path.join(r.dir,'RESPONSIVE.md')}`].join('\n'));
    process.exitCode=r.ok?0:1;
  }
  else if(command==='evaluate'&&args._.length===2){
    const r=await evaluatePage(sub,{original:args.original,trade:args.trade,out:args.out||'ui-refiner-evaluate',log:s=>process.stderr.write(`… ${s}\n`)});
    await addHistory(findProject(sub),'evaluate',{target:sub,original:args.original??null,ok:r.ok,axes:Object.fromEntries(r.axes.map(a=>[a.id,a.status]))});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log([...r.axes.map(a=>`[${a.status.toUpperCase()}] ${AXIS_NAMES[a.id]}: ${a.notes.join('; ')}`),
      r.ok?'[OK] no axis has a problem':`[FAIL] ${r.axes.filter(a=>a.status==='problem').map(a=>AXIS_NAMES[a.id]).join(', ')}`,
      `→ ${path.join(r.dir,'EVALUATION.md')}`].join('\n'));
    process.exitCode=r.ok?0:1;
  }
  else if(command==='tasks'&&(sub==='record'||sub==='check')&&args._.length===3){
    const root=findProject(args._[2]),projectTasks=await readProjectTasks(path.join(root,MEMORY_DIR));
    const where=v=>!v?'—':v.how==='page'?`${v.clicks?'behind a click, ':''}${v.screens} screens down`:`${v.clicks} click${v.clicks>1?'s (menu button, then the link)':''} via “${v.text}”`;
    if(sub==='record'){
      const r=await recordTasks(args._[2],{out:args.out||'ui-refiner-tasks.json',trade:args.trade,projectTasks});
      console.log([`[FAMILY] ${r.family} (${r.familyFrom})`,
        ...r.tasks.map(t=>t.served?`[TASK] ${t.id}: ${t.goal} — phone ${where(t.mobile)}${t.desktop!==undefined?`; desktop ${where(t.desktop)}`:''}${t.source==='project'?' (project)':''}`:`[SKIP] ${t.id}: ${t.goal} — the original does not serve it`),
        `→ ${r.file}`].join('\n'));
    }else{
      const r=await checkTasks(args._[2],{from:args.from||'ui-refiner-tasks.json',projectTasks});
      await addHistory(root,'tasks-check',{target:args._[2],ok:r.ok,lost:r.lost.map(t=>t.id),review:r.review.map(t=>t.id)});
      const views=t=>Object.entries(t.views).map(([vp,v])=>`${vp==='mobile'?'phone':'desktop'} ${where(v.was)} → ${where(v.is)}`).join('; ');
      if(args.json)console.log(JSON.stringify(r,null,2));
      else console.log([...r.rows.map(t=>`[${t.status==='lost'?'LOST':t.status==='kept'?'KEPT':'REVIEW'}] ${t.id}: ${t.goal} — ${views(t)}`),
        ...(r.skipped.length?[`[SKIP] not served by the original: ${r.skipped.join(', ')}`]:[]),
        r.ok?`[OK] every task the original served can still be done`:`[FAIL] ${r.lost.length} task(s) the original served can no longer be done on this page`].join('\n'));
      process.exitCode=r.ok?0:1;
    }
  }
  else if(command==='tasks'&&sub==='add'&&args._.length===3){
    const dir=path.join(findProject(null),MEMORY_DIR),t=await addProjectTask(dir,{id:args._[2],goal:args.goal,answer:args.answer,via:args.via,need:args.need});
    console.log(`[TASKS] ${t.id}: ${t.goal} → ${path.join(dir,'tasks.json')}`);
  }
  else if(command==='tasks'&&sub==='remove'&&args._.length===3){
    const dir=path.join(findProject(null),MEMORY_DIR);
    if(!await removeProjectTask(dir,args._[2]))throw new Error(`no project task ${args._[2]} in ${path.join(dir,'tasks.json')}`);
    console.log(`[TASKS] removed ${args._[2]}`);
  }
  else if(command==='memory'&&sub==='show'&&args._.length===2){
    const m=await readMemory(findProject(null));
    if(args.json)console.log(JSON.stringify(m,null,2));
    else if(!m.exists)console.log(`[MEMORY] none yet for ${m.root}: keep record writes the original's brand; memory approve|reject records decisions with the person's words`);
    else{const e=x=>`${x.axis} ${x.value}  ${x.date}  “${x.said}”${x.reason?` (${x.reason})`:''}`,b=m.brand;
      console.log([`[MEMORY] ${m.dir}`,
        b?`[BRAND] measured on ${b.measuredFrom} (${b.date}): logo ${b.logo?(b.logo.file||b.logo.name||b.logo.kind):'none found'}; colour ${b.colour||'none clear'}${b.faces.length?`; typefaces ${b.faces.join(', ')}`:''}; first screen ${Object.keys(b.actions.desktop).join(', ')||'no actions'}`:'[BRAND] not recorded: run keep record on the original',
        ...m.approved.map(x=>`[APPROVED] ${e(x)}`),...m.rejected.map(x=>`[TURNED DOWN] ${e(x)}`),
        ...(await readProjectTasks(m.dir)).map(t=>`[TASK] ${t.id}: ${t.goal}${t.answer?` (answer “${t.answer}”)`:''}${t.via?` (via “${t.via}”)`:''}`),
        ...m.history.map(h=>`[HISTORY] ${h.date.slice(0,16).replace('T',' ')} ${h.command}${h.theme?` ${h.theme}`:''}${h.recommended?` → ${h.recommended.join(', ')}`:''}${h.ok!=null?` → ${h.ok?'kept':'lost'}`:''}`),
        m.retired?`(${m.retired} retired or replaced entries kept in the files)`:''].filter(Boolean).join('\n'));}
  }
  else if(command==='memory'&&['approve','reject'].includes(sub)&&args._.length===4){
    const r=await addDecision(findProject(null),{verdict:sub,axis:args._[2],value:args._[3],said:args.said,reason:args.reason,themes:(await listThemes()).map(t=>t.id),materials:(await loadMaterials()).map(m=>m.slug)});
    console.log(`[MEMORY] ${sub==='approve'?'approved':'turned down'} ${r.entry.axis} ${r.entry.value} — “${r.entry.said}” → ${r.file}${r.ended?`\n[MEMORY] ended the earlier ${sub==='approve'?'rejection':'approval'} of it`:''}`);
  }
  else if(command==='memory'&&sub==='retire'&&args._.length===4){
    const r=await retireDecision(findProject(null),{axis:args._[2],value:args._[3]});
    console.log(r.retired?`[MEMORY] retired ${r.retired} entr${r.retired>1?'ies':'y'}`:`[MEMORY] no active entry for ${args._[2]} ${args._[3]} (axes: ${Object.keys(MEMORY_AXES).join(', ')})`);
  }
  else if(command==='prefer'&&sub==='add'&&args._.length===4){
    const r=await addPref(args._[2],args._[3],{said:args.said,kind:args.kind,log:args.log,materials:(await loadMaterials()).map(m=>m.slug)});
    console.log(`[PREFER] avoid ${r.entry.axis} ${r.entry.value}${r.entry.kind?` on ${r.entry.kind} pages`:''} — "${r.entry.said}" → ${r.file}`);
  }
  else if(command==='prefer'&&sub==='remove'&&args._.length===4){
    const r=await removePref(args._[2],args._[3],{kind:args.kind,log:args.log});
    console.log(r.retired?`[PREFER] retired ${r.retired} → ${r.file}`:`[PREFER] no active entry for ${args._[2]} ${args._[3]}`);
  }
  else if(command==='prefer'&&sub==='list'&&args._.length===2){
    const active=(await readPrefs(undefined,args.log)).filter(p=>p.status==='active');
    if(args.json)console.log(JSON.stringify(active,null,2));
    else console.log(active.length?active.map(p=>`${p.axis} ${p.value}${p.kind?` (${p.kind})`:''}  ${p.date}  "${p.said}"`).join('\n'):`[PREFER] none recorded (axes: ${Object.keys(AXES).join(', ')})`);
  }
  else if(command==='prefer'&&sub==='suggest'&&args._.length===2){
    const r=suggestPrefs(await readLog(args.log),await readPrefs(undefined,args.log));
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log([...r.said.map(s=>`[SAID] ${s.date} ${s.page} (picked ${s.pick}): "${s.said}"`),...r.neverPicked.map(s=>`[NEVER PICKED] ${s.axis} ${s.value}: shown ${s.rejected} times, never picked`)].join('\n')
      +(r.said.length||r.neverPicked.length?`\nAsk the person before adding any of these; add only what they confirm, with their words: ui-refiner prefer add <axis> <value> --said "…"`:'[PREFER] nothing to suggest'));
  }
  else if(command==='directions'&&sub==='deal'&&args._.length===3){
    if(args.seed!=null&&!/^\d+$/.test(String(args.seed)))throw new Error('--seed must be a whole number');
    // The person's preferences and this project's rejected patterns are both left out of the deal.
    const projectRejected=rejectedPrefs(await readMemory(findProject(null,path.dirname(path.resolve(args._[2])))));
    const r=await dealDirections(args._[2],{...(args.seed!=null?{seed:Number(args.seed)}:{}),log:args.log,noPhoto:!!args.noPhoto,kind:args.kind,trade:args.trade,tone:args.tone,lang:args.lang&&args.lang!=='auto'?args.lang:'en',
      ...(projectRejected.length?{prefs:[...(await readPrefs(undefined,args.log)),...projectRejected]}:{})});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log((r.trade?(r.tradeMeasured?`[TRADE] ${r.trade}: A follows ${r.structures[0].measured.sites} human-made sites of this trade in ${r.structures[0].measured.country}\n`:`[TRADE] ${r.trade}: too few sites of this trade measured for this language; A follows the page kind\n`):'')+(r.tone?`[TONE] ${r.tone}: ${r.toneBrief}
`:'')+r.structures.map(d=>`${d.label} · ${d.lane}: ${d.key} — ${d.brief}${d.humanShare!=null?` (${Math.round(d.humanShare*100)}% of human-made sites of this kind)`:''}${d.surface?`
   surface: ${d.surface.brief}`:''}${d.accent?`
   colour: ${d.accent.family} — ${d.accent.brief}`:''}${d.material?`
   material: ${d.material.name} — ${d.material.brief}
   material file: ${d.material.file}${d.alternate?`
   alternate, if that one does not suit this client: ${d.alternate.name} — ${d.alternate.file}`:''}`:''}
   read: ${d.file}`).join('\n')+(r.preferences.length?`\n[PREFERENCES] left out for this person: ${r.preferences.map(p=>`${p.axis} ${p.value}${p.kind?` (${p.kind})`:''} — "${p.said}"`).join('; ')}`:'')+`\n[AVOID FACES] ${r.avoidFaces.join(', ')}\n[LANES] build each direction in its own subagent, which reads only its lane file\n[DEAL] ${r.file}`);
  }
  else if(command==='directions'&&sub==='record'&&args._.length===3){
    if(!args.pick)throw Error('directions record requires --pick');
    const r=await recordChoice(args._[2],{pick:args.pick,page:args.page,log:args.log,said:args.said});
    console.log(`[RECORD] ${r.entry.label} ${r.entry.hero??'-'} ${(r.entry.fonts||[]).join(' + ')||'-'} → ${r.file}`+
      (r.entry.rejected.length?`\n[NOT PICKED] ${r.entry.rejected.map(d=>`${d.label} ${d.hero??'-'}`).join(', ')}`:'')+
      (r.entry.said?`\n[SAID] "${r.entry.said}"`:'')+(r.allowed?`\n[ALLOW] the familiar direction's plain typeface is recorded as deliberate → ${r.allowed}`:''));
  }
  else if(command==='system'&&sub==='extract'&&args._.length===3){
    const r=await extractSystem(args._[2],{dir:args.dir});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log(`[SYSTEM] ${r.system.fonts.heading??'-'} / ${r.system.fonts.body??'-'}, accent ${r.system.accentFamily??'ink'}, button radius ${r.system.button?.radius??'-'}px, width ${r.system.content??'-'}px → ${r.markdown}`);
  }
  else if(command==='system'&&sub==='check'&&args._.length>=3){
    const r=await checkSystem(args._.slice(2),{system:args.system});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else for(const x of r.results)console.log(x.drift.length?`[DRIFT] ${x.page}: ${x.drift.map(d=>`${d.id} ${d.want} → ${d.got}`).join('; ')}`:`[SYSTEM] ${x.page}: keeps the design`);
    process.exitCode=r.results.some(x=>x.drift.length)?1:0;
  }
  else if(command==='directions'&&sub==='verify'&&args._.length===4){
    const r=await verifyApplied(args._[2],args._[3],{pick:args.pick,log:args.log});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log(r.drift.length?`[DRIFT] ${r.label}: ${r.drift.map(d=>`${d.id} ${d.chosen} → ${d.applied}`).join('; ')}`:`[VERIFY] ${r.label}: hero ${r.applied.hero}, surface and type kept`);
    if(r.problems?.length)console.log(`[FIRST SCREEN] ${r.problems.join(', ')}: the first screen needs a one-line claim, not dwarfed by other text, the main action, and a photo or a large product screen showing one readable scene`);
    if(r.habits?.includes('stat-strip'))console.log('[HABIT] stat-strip: a row of big figures side by side. In benchmark round 16 all three set judges named it as a habit shared across unrelated clients; keep a figure only where it is the client’s point, as a sentence, a table or a timetable');
    for(const l of r.loading||[])console.log(l.id==='blocking-font-css'
      ?`[LOADING] blocking-font-css: ${l.items.join(', ')} blocks the first paint. Load it without blocking, keeping preconnect and display=swap: <link rel="stylesheet" href="…" media="print" onload="this.media='all'"> followed by <noscript><link rel="stylesheet" href="…"></noscript>`
      :`[LOADING] stand-in-no-srcset: ${l.items.join(', ')} has no srcset. Use the <img> line \`ui-refiner photos\` printed (srcset, width, height) and set sizes to the width the photo takes`);
    process.exitCode=r.drift.length||r.problems?.length||r.loading?.length?1:0;
  }
  else if(command==='directions'&&args._.length===2){
    const lang=args.lang||process.env.UI_REFINER_LANG||'auto';
    if(lang!=='auto'&&!scanLangs.includes(lang))throw Error(`${args.lang?'--lang':'UI_REFINER_LANG'} must be auto or one of ${scanLangs.join(', ')}`);
    const r=await compareDirections(sub,{lang,log:args.log});
    if(args.json)console.log(JSON.stringify(r,null,2));
    else console.log(`[DIRECTIONS] ${r.items.map(d=>`${d.label}=${d.file} (AI-look ${d.score}, quality ${d.quality}${d.ja!=null?`, ja ${d.ja}`:''})`).join("; ")}${r.warnings.length?`; warnings=${r.warnings.map(w=>w.id+(w.a?`(${w.a},${w.b})`:"")).join(",")}`:""}${r.notes?.length?`; note=white-run (prefer ${r.notes[0].a})`:""}; ${r.html}`);
  }
  else if(command==='guidance'&&args._.length===1){
    if(!args.query)throw Error('guidance requires --query');const limit=args.limit===undefined?3:Number(args.limit);const corpus=await loadGuidanceCorpus();const suggestions=makeSuggestions(corpus,args.query,limit);console.log(JSON.stringify({schemaVersion:1,advisory:true,blocking:false,query:args.query,status:suggestions.length?'matched':'no-match',suggestions},null,2));
  }
  else if(command==='rules'&&args._.length===1){const result=await ruleCatalog();console.log(args.json||args.format==='json'?JSON.stringify(result,null,2):result.rules.map(r=>r.engine+'/'+r.id+' ['+r.domain+'] '+r.phases.join('+')+' — '+r.enforcement).join('\n'));}
  else if(command==='guide'&&args._.length===2){const result=workflowGuide(sub);console.log(args.json||args.format==='json'?JSON.stringify(result,null,2):result.goal+'\n\n'+result.required.map(s=>'- '+s).join('\n'));}
  else if(command==='init'&&args._.length===1){
    const root=path.resolve(args.dir||'.');const statuses=await initProject(root,args.preset||'web',args.locale||'en-US');console.log(statuses.join('\n'));console.log('Configure SOT; use bundled source of both auditors, then run ui-refiner check.');
  }else if(command==='check'&&args._.length===1){
    const {root,config,file}=await loadConfig(args.config);
    if(args.format&&!["json","sarif","html","markdown"].includes(args.format))throw Error("Unknown output format");
    if(args.url)config.browser.url=args.url;
    const report=await runGate({root,config,configFile:file,changedOnly:!!args.changedOnly,baseRef:args.base});
    if(args.format)console.log(args.format==='json'?JSON.stringify(report,null,2):args.format==='sarif'?JSON.stringify(reportToSarif(report),null,2):args.format==='html'?renderOfflineReport(report):await fs.readFile(path.join(root,config.reportDir,'report.md'),'utf8'));
    else console.log(`[${report.status}] new blockers=${report.summary.blockers}, findings=${report.summary.total}, visual=${report.visual?.status||'not-requested'}; ${path.join(root,config.reportDir,'report.md')}`);
    for(const s of report.stages)if(s.error)console.error(`[${s.engine}] ${s.error}`);
    process.exitCode=exitCode(report);
  }else if(command==='review'&&['packet','validate'].includes(sub)&&args._.length===2){
    if(!args.from||sub==='packet'&&!args.out||sub==='validate'&&!args.report)throw Error('review requires --from and packet --out / validate --report');
    const result=sub==='packet'?await createReviewPacket(args.from,args.out):await validateDesignReview(args.from,args.report);
    if(sub==='validate'&&args.out)await fs.writeFile(args.out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result,null,2));
  }else if(command==='preserve'&&sub==='record'&&args._.length===2){
    if(!args.from||!args.out)throw Error('preserve record requires --from and --out');
    const value=await recordPreservation(args.from,args.out);console.log('Recorded '+value.entries.length+' inventories. Review the preservation reference before enforcing.');
  }else if(command==='export'&&['html','sarif'].includes(sub)&&args._.length===2){
    if(!args.from||!args.out)throw Error('export requires --from and --out');
    const report=await (sub==='html'?exportHtmlBundle:exportSarif)(args.from,args.out);
    console.log('Exported '+sub+'; original verdict '+report.status+'; exit '+exitCode(report));process.exitCode=exitCode(report);
  }else if(command==='doctor'&&args._.length===1){
    const hasConfig=args.config||await fs.stat('ui-refiner.config.json').then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
    const result=hasConfig?await doctor(await loadConfig(args.config)):await scanDoctor();console.log(result.lines.join('\n'));process.exitCode=result.errors?2:0;
  }else if(command==='upstream'&&sub==='check'&&args._.length===2){
    for(const row of await upstreamCheck())console.log(`${row.name}: ${row.status} — pinned=${row.pinned} HEAD=${row.head}`);
  }else if(command==='visual'&&['candidate','approve'].includes(sub)&&args._.length===2){
    if(!args.from||!args.out)throw Error('visual '+sub+' requires --from and --out');
    const manifest=await (sub==='candidate'?createVisualCandidate:approveVisualCandidate)(args.from,args.out);
    console.log('Visual '+manifest.kind+': '+manifest.entries.length+' images. '+(sub==='candidate'?'Review images and environment before visual approve.':'Approved image manifest written; check never updates it.'));
  }else if(command==='baseline'&&sub==='create'&&args._.length===2){
    if(!args.from||!args.out)throw new Error('baseline create requires --from and --out');
    const count=await baselineFromReport(args.from,args.out);
    console.log(`Baseline created: ${count} finding IDs. Review this suppression list before using it.`);
  }else throw new Error(help);
}catch(e){console.error(`UI Refiner: ${e.message}`);process.exitCode=2;}
