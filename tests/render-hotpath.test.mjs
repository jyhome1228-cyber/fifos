import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

// Measure the actual module, including the outer renderer's lexical scope.
// Source character counts are not a reliable proxy for V8 register pressure.
test('match frame and player stages fit the local V8 optimizing compiler budget',t=>{
 const file=fileURLToPath(new URL('../game/match-3d.mjs',import.meta.url));
 const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8',maxBuffer:16*1024*1024});
 const flags=run('--v8-options');
 const limit=Number(flags.match(/default: --max-optimized-bytecode-size=(\d+)/)?.[1]);
 if(!limit||!flags.includes('--print-bytecode-filter'))return t.skip('V8 bytecode diagnostics unavailable');
 for(const name of ['draw','stagePlayer','poseVisiblePlayer']){
  const dump=run('--no-lazy','--print-bytecode','--print-bytecode-filter='+name,file);
  const size=Number(dump.match(/Bytecode length:\s*(\d+)/)?.[1]);
  assert.ok(size>0&&size<=limit,`${name} bytecode length ${size} exceeds budget ${limit} or was unavailable`);
  t.diagnostic(`${name} ${size} / ${limit} bytes`);
 }
});
