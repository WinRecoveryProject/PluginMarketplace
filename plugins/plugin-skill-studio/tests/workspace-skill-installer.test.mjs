import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {packageRoot} from '../src/registry.mjs';

const installer=path.join(packageRoot,'skills/studio-build/scripts/install_host_workspace_skill.py');
const sourceSkill=path.join(packageRoot,'skills/workspace-operator/SKILL.md');
const python=process.env.PYTHON??(process.platform==='win32'?'python':'python3');

function install(root){
 return spawnSync(python,['-B',installer,root],{encoding:'utf8',windowsHide:true});
}

async function fixture(t,name){
 const base=await fs.mkdtemp(path.join(os.tmpdir(),`pss-workspace-installer-${name}-`));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const plugin=path.join(base,'plugin'),outside=path.join(base,'outside');
 await fs.mkdir(plugin);await fs.mkdir(outside);await fs.writeFile(path.join(outside,'sentinel'),'keep');
 return {plugin,outside};
}

async function assertUntouched(outside){
 assert.deepEqual(await fs.readdir(outside),['sentinel']);
 assert.equal(await fs.readFile(path.join(outside,'sentinel'),'utf8'),'keep');
}

test('workspace Skill installer rejects a linked skills directory without external writes',async t=>{
 const {plugin,outside}=await fixture(t,'skills-link');
 await fs.symlink(outside,path.join(plugin,'skills'),process.platform==='win32'?'junction':'dir');
 const result=install(plugin);
 assert.notEqual(result.status,0,result.stdout);
 assert.match(result.stderr,/linked or reparse-point destination/);
 await assertUntouched(outside);
});

test('workspace Skill installer rejects a linked target without external writes',async t=>{
 const {plugin,outside}=await fixture(t,'target-link');
 const skills=path.join(plugin,'skills');await fs.mkdir(skills);
 await fs.symlink(outside,path.join(skills,'workspace-operator'),process.platform==='win32'?'junction':'dir');
 const result=install(plugin);
 assert.notEqual(result.status,0,result.stdout);
 assert.match(result.stderr,/linked or reparse-point destination/);
 await assertUntouched(outside);
});

test('workspace Skill installer preserves normal, idempotent, and customized targets',async t=>{
 const {plugin}=await fixture(t,'legitimate');
 const first=install(plugin);assert.equal(first.status,0,first.stderr);
 assert.equal(
  await fs.readFile(path.join(plugin,'skills/workspace-operator/SKILL.md'),'utf8'),
  await fs.readFile(sourceSkill,'utf8'),
 );
 const second=install(plugin);assert.equal(second.status,0,second.stderr);assert.match(second.stdout,/already current/);

 const customized=path.join(path.dirname(plugin),'customized');
 const customSkill=path.join(customized,'skills/workspace-operator');
 await fs.mkdir(customSkill,{recursive:true});await fs.writeFile(path.join(customSkill,'SKILL.md'),'custom\n');
 const refused=install(customized);assert.notEqual(refused.status,0,refused.stdout);assert.match(refused.stderr,/refusing to overwrite customized Skill/);
 assert.equal(await fs.readFile(path.join(customSkill,'SKILL.md'),'utf8'),'custom\n');
});
