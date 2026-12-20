import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnBounded} from '../src/spawn-bounded.mjs';

// The limit is generous: a loaded machine can take more than a second just to start node.
test('subprocess output and exit code captured',async()=>{
 const r=await spawnBounded(process.execPath,['-e','console.log("ok")'],{timeoutMs:10000});
 assert.equal(r.code,0);assert.equal(r.stdout.trim(),'ok');assert.equal(r.error,'');
});
test('a hung subprocess is stopped at the time limit',async()=>{
 const r=await spawnBounded(process.execPath,['-e','setInterval(()=>{},1000)'],{timeoutMs:1500});
 assert.equal(r.error,'timeout');
});
