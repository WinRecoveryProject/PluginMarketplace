import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {packageRoot,route} from '../src/registry.mjs';
import {checkMatrix} from '../src/consolidation/check.mjs';

const C=path.join(packageRoot,'references/consolidation');
const MODES=path.join(packageRoot,'skills/studio-handoff/modes');
const readJson=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const lfHash=buf=>createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex');

test('shared handoff modes match the hashes pinned for Studio and DevSuite',async()=>{
 const pinned=(await readJson(path.join(C,'shared-handoff-modes.json'))).files;
 for(const m of ['handoff.md','resume.md'])assert.ok(m in pinned,m);
 for(const [file,hash] of Object.entries(pinned))assert.equal(lfHash(await fs.readFile(path.join(MODES,file))),hash,file);
});

test('shared handoff modes carry no package links or package-only skill names',async()=>{
 for(const file of Object.keys((await readJson(path.join(C,'shared-handoff-modes.json'))).files).filter(f=>f.endsWith('.md'))){
  const text=(await fs.readFile(path.join(MODES,file),'utf8')).replace(/<a id="[^"]*"><\/a>/g,'');
  assert.doesNotMatch(text,/\]\(\.\.\/|skills\/|studio-|devsuite-|policy\.md/,file);
 }
});

test('handoff matrix covers every capability of the merged skills',async()=>{
 const m=await readJson(path.join(C,'handoff-matrix.json'));
 const r=await checkMatrix(m,{repoRoot:packageRoot});
 assert.deepEqual(r.errors,[]);assert.equal(r.counts.unmapped,0);
 assert.deepEqual(m.entries.filter(e=>e.status==='dropped').map(e=>e.id),[]);
 assert.deepEqual(m.sources.map(s=>s.id).sort(),['devsuite.devsuite-handoff','studio.handoff']);
});

test('every handoff trigger routes to studio-handoff and its mode',async()=>{
 const m=await readJson(path.join(C,'handoff-matrix.json'));const misses=[];
 for(const e of m.entries.filter(e=>e.kind==='trigger'&&(e.target??'').includes('skills/studio-handoff/SKILL.md#mode-'))){
  const want=e.target.split('#mode-')[1],r=await route(e.text);
  if(r.selected!=='studio-handoff'||r.mode!==want)misses.push(`${e.id}: got ${r.selected}/${r.mode}, want studio-handoff/${want}`);
 }
 assert.deepEqual(misses,[]);
});

test('common handoff requests route to studio-handoff',async()=>{
 for(const [request,mode] of [['save progress','handoff'],['write a handoff for a fresh session','handoff'],['resume the interrupted work','resume'],['genoptag det afbrudte arbejde','resume']]){
  const r=await route(request);assert.deepEqual([r.selected,r.mode],['studio-handoff',mode],request);
 }
});

test('no Studio skill still refers to the removed handoff skill',async()=>{
 const walk=async d=>{const out=[];for(const e of await fs.readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())out.push(...await walk(p));else if(p.endsWith('.md'))out.push(p);}return out;};
 const hits=[];
 for(const file of await walk(path.join(packageRoot,'skills'))){
  if(file.includes(`${path.sep}studio-handoff${path.sep}modes${path.sep}`))continue;
  const text=await fs.readFile(file,'utf8');
  // "handoff" is also an ordinary word; only skill-name forms count.
  for(const re of [/(\.\.\/|skills\/)handoff\//,/`handoff`/,/\bhandoff skill\b/,/(^|[^\w-])\/handoff\b/])if(re.test(text))hits.push(`${path.relative(packageRoot,file)}: ${re}`);
 }
 assert.deepEqual(hits,[]);
});
