import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {scanDoctor,checkRuntimeFiles,RUNTIME_FILES} from '../src/doctor.mjs';
import {repoRoot} from '../src/vendor.mjs';

const ok=async()=>{};

test('every runtime file the doctor lists is in the checkout and readable',async()=>{
 assert.deepEqual(await checkRuntimeFiles(repoRoot),[]);
 for(const file of RUNTIME_FILES)assert.ok(!path.isAbsolute(file),file);
});

test('scan doctor passes on this checkout when Chromium launches',async()=>{
 const r=await scanDoctor({probe:ok});
 assert.equal(r.errors,0,r.lines.join('\n'));
 assert.match(r.lines.join('\n'),/Data files: \d+ present/);
 assert.match(r.lines.join('\n'),/Vendor integrity: SHA-256 verified/);
 assert.match(r.lines.at(-1),/^Ready:/);
});

test('scan doctor reports every failed check at once, not only the first',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'uir-doctor-'));
 try{
  await fs.mkdir(path.join(root,'data'),{recursive:true});
  await fs.writeFile(path.join(root,'data/broken.json'),'{not json');
  await fs.writeFile(path.join(root,'data/rows.jsonl'),'{"a":1}\n{"a":2}\n');
  const r=await scanDoctor({root,files:['data/broken.json','data/rows.jsonl','data/gone.json'],probe:async()=>{throw Error('no browser');}});
  const text=r.lines.join('\n');
  assert.equal(r.errors,3);  // Chromium, data files, vendor manifest
  assert.match(text,/Chromium: ERROR — no browser/);
  assert.match(text,/data\/broken\.json: unreadable/);
  assert.match(text,/data\/gone\.json: missing/);
  assert.doesNotMatch(text,/rows\.jsonl/);
  assert.match(text,/Vendor integrity: ERROR/);
  assert.match(r.lines.at(-1),/^Not ready: 3 check\(s\) failed\./);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
