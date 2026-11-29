import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {packageRoot,route} from '../src/registry.mjs';
import {checkMatrix} from '../src/consolidation/check.mjs';

const C=path.join(packageRoot,'references/consolidation');
const MODES=path.join(packageRoot,'skills/studio-research/modes');
const readJson=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const lfHash=buf=>createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex');
const REMOVED=['research','research-systematically'];

test('shared research modes match the hashes pinned for Studio and DevSuite',async()=>{
 const pinned=(await readJson(path.join(C,'shared-research-modes.json'))).files;
 assert.deepEqual(Object.keys(pinned).sort(),['note.md','systematic.md']);
 for(const [file,hash] of Object.entries(pinned))assert.equal(lfHash(await fs.readFile(path.join(MODES,file))),hash,file);
});

test('shared research modes carry no package links or package-only skill names',async()=>{
 for(const file of Object.keys((await readJson(path.join(C,'shared-research-modes.json'))).files)){
  const text=(await fs.readFile(path.join(MODES,file),'utf8')).replace(/<a id="[^"]*"><\/a>/g,'');
  assert.doesNotMatch(text,/\]\(\.\.\/|skills\/|studio-|devsuite-|policy\.md|communicate-clearly|automate-ui/,file);
 }
});

test('the shared spec-run mode no longer names the removed research skill',async()=>{
 const text=await fs.readFile(path.join(packageRoot,'skills/studio-execute/modes/spec-run.md'),'utf8');
 assert.doesNotMatch(text,/`research`/);
});

test('research matrix covers every capability of the merged skills',async()=>{
 const m=await readJson(path.join(C,'research-matrix.json'));
 const r=await checkMatrix(m,{repoRoot:packageRoot});
 assert.deepEqual(r.errors,[]);assert.equal(r.counts.unmapped,0);
 assert.deepEqual(m.entries.filter(e=>e.status==='dropped').map(e=>e.id),[]);
 assert.deepEqual(m.sources.map(s=>s.id).sort(),['studio.research','studio.research-systematically']);
});

test('every research trigger routes to studio-research and its mode',async()=>{
 const m=await readJson(path.join(C,'research-matrix.json'));const misses=[];
 for(const e of m.entries.filter(e=>e.kind==='trigger'&&(e.target??'').includes('skills/studio-research/SKILL.md#mode-'))){
  const want=e.target.split('#mode-')[1],r=await route(e.text);
  if(r.selected!=='studio-research'||r.mode!==want)misses.push(`${e.id}: got ${r.selected}/${r.mode}, want studio-research/${want}`);
 }
 assert.deepEqual(misses,[]);
});

test('common research requests route to studio-research',async()=>{
 for(const [request,mode] of [['look into this library','note'],['research the third-party API docs','note'],
  ['compare these two libraries with a bounded experiment','systematic'],['verify the SDK facts against version-matched documentation','systematic']]){
  const r=await route(request);assert.deepEqual([r.selected,r.mode],['studio-research',mode],request);
 }
});

test('no Studio skill still refers to a removed research skill',async()=>{
 const walk=async d=>{const out=[];for(const e of await fs.readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())out.push(...await walk(p));else if(p.endsWith('.md'))out.push(p);}return out;};
 const hits=[];
 for(const file of await walk(path.join(packageRoot,'skills'))){
  if(file.includes(`${path.sep}studio-research${path.sep}modes${path.sep}`))continue;
  // "research" is also an ordinary word, and a decision-ticket type listed as `research`, `prototype`, ...
  // in the planning map and the tracker conventions; only skill-name forms count.
  const text=(await fs.readFile(file,'utf8')).replace(/<a id="[^"]*"><\/a>/g,'');
  for(const name of REMOVED){
   const forms=[new RegExp(`(\\.\\./|skills/)${name}/`),new RegExp(`\\b${name} skill\\b`),new RegExp('`'+name+'`(?![/,] ?`prototype`)')];
   if(name!=='research')forms.push(new RegExp(`(?<![\\w/.#"\`-])${name}(?![\\w.:-])`));
   if(forms.some(re=>re.test(text)))hits.push(`${path.relative(packageRoot,file)}: ${name}`);
  }
 }
 assert.deepEqual(hits,[]);
});
