import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {packageRoot} from '../src/registry.mjs';

const read=relative=>fs.readFile(path.join(packageRoot,relative),'utf8');

test('worktree setup and baseline commands require exact authorization',async()=>{
 const text=await read('skills/studio-git/modes/worktree.md');
 assert.match(text,/Worktree consent authorizes only worktree creation\./);
 assert.match(text,/Declining worktree creation does not authorize setup or test execution\./);
 assert.match(text,/repository-controlled lifecycle, build, hook, and helper code it can execute/);
 assert.match(text,/Get explicit authorization for that exact baseline command separately from worktree and setup authorization\./);
 assert.doesNotMatch(text,/Auto-detect and run appropriate setup/);
 assert.doesNotMatch(text,/Then run setup and baseline tests in place/);
});

test('pre-commit installation, hook execution, and commit stay separately gated',async()=>{
 const text=await read('skills/setup-pre-commit/SKILL.md');
 assert.match(text,/The request to configure hooks does not itself authorize installation or command execution\./);
 assert.match(text,/Do not use `npx`, `pnpx`, `bunx`, or any executor that can download a missing package\./);
 assert.match(text,/A Git commit requires a second, distinct confirmation/);
 assert.match(text,/leave the changes unstaged and uncommitted/);
 assert.doesNotMatch(text,/Mandatory Smoke-Test Commit/);
 assert.doesNotMatch(text,/run `git commit -m/);
});
