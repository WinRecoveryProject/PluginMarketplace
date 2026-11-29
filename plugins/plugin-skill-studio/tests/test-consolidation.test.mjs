import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {packageRoot,route} from '../src/registry.mjs';
import {checkMatrix} from '../src/consolidation/check.mjs';

const C=path.join(packageRoot,'references/consolidation');
const MODES=path.join(packageRoot,'skills/studio-test/modes');
const readJson=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const lfHash=buf=>createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex');
const REMOVED=['tdd','test-driven-development'];

test('shared test modes match the hashes pinned for Studio and DevSuite',async()=>{
 const pinned=(await readJson(path.join(C,'shared-test-modes.json'))).files;
 for(const m of ['tdd.md','cycle.md','qa.md','tdd/mocking.md','tdd/tests.md','cycle/writing-good-tests.md'])assert.ok(m in pinned,m);
 for(const [file,hash] of Object.entries(pinned))assert.equal(lfHash(await fs.readFile(path.join(MODES,file))),hash,file);
});

test('shared test modes carry no package links or package-only skill names',async()=>{
 for(const file of Object.keys((await readJson(path.join(C,'shared-test-modes.json'))).files).filter(f=>f.endsWith('.md'))){
  const text=(await fs.readFile(path.join(MODES,file),'utf8')).replace(/<a id="[^"]*"><\/a>/g,'');
  assert.doesNotMatch(text,/\]\(\.\.\/|skills\/|studio-|devsuite-|policy\.md|codebase-design/,file);
 }
});

test('test matrix covers every capability of the merged skills',async()=>{
 const m=await readJson(path.join(C,'test-matrix.json'));
 const r=await checkMatrix(m,{repoRoot:packageRoot});
 assert.deepEqual(r.errors,[]);assert.equal(r.counts.unmapped,0);
 assert.deepEqual(m.entries.filter(e=>e.status==='dropped').map(e=>e.id),[]);
 assert.deepEqual(m.sources.map(s=>s.id).sort(),['devsuite.devsuite-test','studio.tdd','studio.test-driven-development']);
});

test('every test trigger routes to studio-test and its mode',async()=>{
 const m=await readJson(path.join(C,'test-matrix.json'));const misses=[];
 for(const e of m.entries.filter(e=>e.kind==='trigger'&&(e.target??'').includes('skills/studio-test/SKILL.md#mode-'))){
  const want=e.target.split('#mode-')[1],r=await route(e.text);
  if(r.selected!=='studio-test'||r.mode!==want)misses.push(`${e.id}: got ${r.selected}/${r.mode}, want studio-test/${want}`);
 }
 assert.deepEqual(misses,[]);
});

test('common test requests route to studio-test',async()=>{
 for(const [request,mode] of [['write tests for this','tdd'],['use tdd for this feature','tdd'],['run a recorded red-green-refactor cycle','cycle'],['do a broad QA pass of the user journeys','qa'],['testdrevet udvikling af funktionen','tdd']]){
  const r=await route(request);assert.deepEqual([r.selected,r.mode],['studio-test',mode],request);
 }
});

test('no Studio skill still refers to a removed test skill',async()=>{
 const walk=async d=>{const out=[];for(const e of await fs.readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())out.push(...await walk(p));else if(p.endsWith('.md'))out.push(p);}return out;};
 const hits=[];
 for(const file of await walk(path.join(packageRoot,'skills'))){
  if(file.includes(`${path.sep}studio-test${path.sep}modes${path.sep}`))continue;
  const text=(await fs.readFile(file,'utf8')).replace(/<a id="[^"]*"><\/a>/g,'');
  for(const name of REMOVED){
   // "tdd" is also an ordinary word; only skill-name forms count.
   const forms=[new RegExp(`(\\.\\./|skills/)${name}/`),new RegExp('`'+name+'`'),new RegExp(`\\b${name} skill\\b`)];
   if(name!=='tdd')forms.push(new RegExp(`(?<![\\w/.#"\`-])${name}(?![\\w.:-])`));
   if(forms.some(re=>re.test(text)))hits.push(`${path.relative(packageRoot,file)}: ${name}`);
  }
 }
 assert.deepEqual(hits,[]);
});
