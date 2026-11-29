import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {packageRoot} from '../src/registry.mjs';

const packager=path.join(packageRoot,'skills/studio-build/scripts/package_plugin.py');
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
const harness=`
import importlib.util
import json
import sys

spec = importlib.util.spec_from_file_location("studio_package_plugin", sys.argv[1])
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
module.validate_plugin = lambda root, exclusions: {
    "ok": True,
    "architecture": "skills-only",
    "version": "1.0.0",
    "skills": ["fixture"],
    "exclusions": exclusions,
}
try:
    print(json.dumps(module.build_archive(sys.argv[2], sys.argv[3])))
except Exception as exc:
    print(json.dumps({"ok": False, "errors": [str(exc)]}))
    raise SystemExit(1)
`;

function build(root,output){
 return spawnSync(python,['-B','-c',harness,packager,root,output],{encoding:'utf8',windowsHide:true});
}

test('package publication owns temporary and final paths',async t=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'studio-package-security-'));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const root=path.join(base,'plugin'),destination=path.join(base,'destination');
 await fs.mkdir(root);await fs.mkdir(destination);await fs.writeFile(path.join(root,'payload.txt'),'fixture');
 const victim=path.join(base,'victim.txt'),output=path.join(destination,'plugin.zip');
 await fs.writeFile(victim,'preserve me');
 try{await fs.symlink(victim,`${output}.tmp`);}
 catch(error){if(['EACCES','ENOTSUP','EPERM'].includes(error.code)){t.skip('File symlinks are unavailable');return;}throw error;}

 const built=build(root,output);
 assert.equal(built.status,0,built.stderr||built.stdout);
 const report=JSON.parse(built.stdout);
 assert.equal(report.ok,true);assert.equal(report.entries,1);
 assert.equal(await fs.readFile(victim,'utf8'),'preserve me');
 assert.equal((await fs.lstat(`${output}.tmp`)).isSymbolicLink(),true);

 const secondOutput=path.join(destination,'plugin-second.zip');
 const repeated=build(root,secondOutput);
 assert.equal(repeated.status,0,repeated.stderr||repeated.stdout);
 assert.deepEqual(await fs.readFile(secondOutput),await fs.readFile(output));

 const linkedOutput=path.join(destination,'linked.zip');
 await fs.symlink(victim,linkedOutput);
 const refused=build(root,linkedOutput);
 assert.notEqual(refused.status,0);
 assert.match(refused.stdout,/refusing to replace existing output ZIP/);
 assert.equal(await fs.readFile(victim,'utf8'),'preserve me');
 assert.deepEqual((await fs.readdir(destination)).filter(name=>name.startsWith('.plugin-package-')),[]);
});
