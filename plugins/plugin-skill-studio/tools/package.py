"""Stage and prove deterministic local runtime archives. No installs or publication."""
from pathlib import Path
import argparse
import fnmatch
import hashlib
import json
import os
import stat
import subprocess
import sys
import tempfile
import zipfile

ROOT=Path(__file__).resolve().parents[1]
ENGINE=ROOT/'skills/studio-build/scripts'
ENV={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','PYTHONIOENCODING':'utf-8'}
MEMBERS=['plugin.json','.codex-plugin','package.json','README.md','LICENSE','THIRD_PARTY_NOTICES.md',
         'PRIVACY.md','TERMS.md','SUPPORT.md','AGENTS.md','assets','references','skills','scripts','src','schemas','tools']
IGNORED=('__pycache__','*.pyc','*.pyo','.git')

def _identity_time(info):
    # On Windows (Python 3.12+), os.stat/lstat report creation time as st_ctime while os.fstat on an
    # open handle reports the last metadata change, so st_ctime never matches across the two calls.
    # st_birthtime_ns is consistent for both and still changes when a file is replaced.
    if os.name=='nt' and hasattr(info,'st_birthtime_ns'):return info.st_birthtime_ns
    return getattr(info,'st_ctime_ns',int(info.st_ctime*1_000_000_000))

def _signature(info):
    return (info.st_dev,info.st_ino,info.st_mode,info.st_size,
            getattr(info,'st_mtime_ns',int(info.st_mtime*1_000_000_000)),
            _identity_time(info))

def _reparse(info):
    marker=getattr(stat,'FILE_ATTRIBUTE_REPARSE_POINT',0x400)
    return bool(getattr(info,'st_file_attributes',0)&marker)

def _check_member(info,rel):
    if stat.S_ISLNK(info.st_mode) or _reparse(info):
        raise ValueError(f'Unsafe source member {rel}: links or reparse points are not allowed')
    if not (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode)):
        raise ValueError(f'Unsafe source member {rel}: only directories and regular files are allowed')

def _same(info,expected,rel):
    _check_member(info,rel)
    if _signature(info)!=_signature(expected):
        raise ValueError(f'Source member changed while staging: {rel}')

def _ignored(name):
    return any(fnmatch.fnmatch(name,pattern) for pattern in IGNORED)

def _open_flags(*,directory=False):
    flags=(os.O_RDONLY|getattr(os,'O_BINARY',0)|getattr(os,'O_CLOEXEC',0)|
           getattr(os,'O_NOFOLLOW',0)|getattr(os,'O_NONBLOCK',0))
    if directory:flags|=getattr(os,'O_DIRECTORY',0)
    return flags

DIR_FDS=(hasattr(os,'O_NOFOLLOW') and os.open in os.supports_dir_fd and
         os.stat in os.supports_dir_fd and os.listdir in os.supports_fd)

def _scan_at(parent,name,rel,entries,ignore):
    try:info=os.stat(name,dir_fd=parent,follow_symlinks=False)
    except FileNotFoundError:raise ValueError(f'Source member changed while staging: {rel}') from None
    _check_member(info,rel)
    entries[rel]=info
    if not stat.S_ISDIR(info.st_mode):return
    try:handle=os.open(name,_open_flags(directory=True),dir_fd=parent)
    except OSError as exc:raise ValueError(f'Cannot safely open source directory {rel}: {exc}') from exc
    try:
        _same(os.fstat(handle),info,rel)
        for child in sorted(os.listdir(handle)):
            if ignore and _ignored(child):continue
            _scan_at(handle,child,rel/child,entries,ignore)
        _same(os.fstat(handle),info,rel)
    finally:os.close(handle)

def _scan_path(path,rel,entries,ignore):
    try:info=path.lstat()
    except FileNotFoundError:raise ValueError(f'Source member changed while staging: {rel}') from None
    _check_member(info,rel)
    entries[rel]=info
    if not stat.S_ISDIR(info.st_mode):return
    try:names=sorted(os.listdir(path))
    except OSError as exc:raise ValueError(f'Cannot safely list source directory {rel}: {exc}') from exc
    for child in names:
        if ignore and _ignored(child):continue
        _scan_path(path/child,rel/child,entries,ignore)
    _same(path.lstat(),info,rel)

def _snapshot(root,members=None,*,ignore=False):
    try:root_info=root.lstat()
    except OSError as exc:raise ValueError(f'Cannot inspect candidate root: {exc}') from exc
    _check_member(root_info,Path('.'))
    if not stat.S_ISDIR(root_info.st_mode):raise ValueError('Candidate root must be a directory')
    entries={}
    if DIR_FDS:
        try:handle=os.open(root,_open_flags(directory=True))
        except OSError as exc:raise ValueError(f'Cannot safely open candidate root: {exc}') from exc
        try:
            _same(os.fstat(handle),root_info,Path('.'))
            names=sorted(os.listdir(handle)) if members is None else list(members)
            for name in names:
                rel=Path(name)
                if len(rel.parts)!=1 or rel.name!=name:raise ValueError(f'Invalid package member: {name}')
                if ignore and _ignored(name):continue
                try:os.stat(name,dir_fd=handle,follow_symlinks=False)
                except FileNotFoundError:
                    if members is not None:continue
                    raise ValueError(f'Source member changed while staging: {rel}') from None
                _scan_at(handle,name,rel,entries,ignore)
            _same(os.fstat(handle),root_info,Path('.'))
        finally:os.close(handle)
    else:
        names=sorted(os.listdir(root)) if members is None else list(members)
        for name in names:
            rel=Path(name)
            if len(rel.parts)!=1 or rel.name!=name:raise ValueError(f'Invalid package member: {name}')
            if ignore and _ignored(name):continue
            try:(root/name).lstat()
            except FileNotFoundError:
                if members is not None:continue
                raise ValueError(f'Source member changed while staging: {rel}') from None
            _scan_path(root/name,rel,entries,ignore)
        _same(root.lstat(),root_info,Path('.'))
    return root_info,entries

def _assert_snapshot(before,after):
    before_root,before_entries=before;after_root,after_entries=after
    if _signature(before_root)!=_signature(after_root) or before_entries.keys()!=after_entries.keys():
        raise ValueError('Candidate source changed while staging')
    for rel,expected in before_entries.items():_same(after_entries[rel],expected,rel)

def _open_source(root,snapshot,rel):
    root_info,entries=snapshot;expected=entries[rel]
    if DIR_FDS:
        directory=os.open(root,_open_flags(directory=True))
        try:
            _same(os.fstat(directory),root_info,Path('.'))
            current=Path()
            for part in rel.parts[:-1]:
                current=current/part
                next_directory=os.open(part,_open_flags(directory=True),dir_fd=directory)
                try:_same(os.fstat(next_directory),entries[current],current)
                except Exception:
                    os.close(next_directory)
                    raise
                os.close(directory);directory=next_directory
            handle=os.open(rel.name,_open_flags(),dir_fd=directory)
            try:_same(os.fstat(handle),expected,rel)
            except Exception:
                os.close(handle)
                raise
            return handle
        finally:os.close(directory)
    _same(root.lstat(),root_info,Path('.'))
    current=root
    current_rel=Path()
    for part in rel.parts[:-1]:
        current=current/part;current_rel=current_rel/part
        _same(current.lstat(),entries[current_rel],current_rel)
    source=root/rel
    _same(source.lstat(),expected,rel)
    handle=os.open(source,_open_flags())
    try:
        _same(os.fstat(handle),expected,rel)
        _same(source.lstat(),expected,rel)
        return handle
    except Exception:
        os.close(handle)
        raise

def _metadata(target,info):
    os.chmod(target,stat.S_IMODE(info.st_mode))
    os.utime(target,ns=(info.st_atime_ns,info.st_mtime_ns))

def _copy_regular(root,stage,snapshot,rel):
    expected=snapshot[1][rel];target=stage/rel
    handle=_open_source(root,snapshot,rel);digest=hashlib.sha256()
    try:
        with target.open('xb') as output:
            while True:
                chunk=os.read(handle,1024*1024)
                if not chunk:break
                output.write(chunk);digest.update(chunk)
        _same(os.fstat(handle),expected,rel)
    finally:os.close(handle)
    _metadata(target,expected)
    return digest.digest()

def _digest_regular(path,expected,rel):
    handle=os.open(path,_open_flags());digest=hashlib.sha256()
    try:
        _same(os.fstat(handle),expected,rel)
        while True:
            chunk=os.read(handle,1024*1024)
            if not chunk:break
            digest.update(chunk)
        _same(os.fstat(handle),expected,rel)
    finally:os.close(handle)
    return digest.digest()

def _verify_stage(source,staged,digests,stage):
    source_entries=source[1];staged_entries=staged[1]
    if source_entries.keys()!=staged_entries.keys():raise ValueError('Staged package members differ from the verified source')
    for rel,expected in source_entries.items():
        actual=staged_entries[rel]
        if stat.S_IFMT(expected.st_mode)!=stat.S_IFMT(actual.st_mode):
            raise ValueError(f'Staged package member type changed: {rel}')
        if stat.S_ISREG(expected.st_mode):
            if expected.st_size!=actual.st_size or stat.S_IMODE(expected.st_mode)!=stat.S_IMODE(actual.st_mode):
                raise ValueError(f'Staged package member metadata changed: {rel}')
            if _digest_regular(stage/rel,actual,rel)!=digests[rel]:
                raise ValueError(f'Staged package member content changed: {rel}')

def _stage_candidate(root,stage,members=MEMBERS):
    source=_snapshot(root,members,ignore=True)
    stage.mkdir()
    directories=sorted((rel for rel,info in source[1].items() if stat.S_ISDIR(info.st_mode)),key=lambda rel:len(rel.parts))
    for rel in directories:(stage/rel).mkdir()
    digests={}
    for rel,info in source[1].items():
        if stat.S_ISREG(info.st_mode):digests[rel]=_copy_regular(root,stage,source,rel)
    for rel in reversed(directories):_metadata(stage/rel,source[1][rel])
    _assert_snapshot(source,_snapshot(root,members,ignore=True))
    staged=_snapshot(stage)
    _verify_stage(source,staged,digests,stage)
    return source,digests

def _revalidate_candidate(root,stage,source,digests,members=MEMBERS):
    _assert_snapshot(source,_snapshot(root,members,ignore=True))
    _verify_stage(source,_snapshot(stage),digests,stage)

def run(*args):
    p=subprocess.run(list(map(str,args)),capture_output=True,text=True,encoding='utf-8',env=ENV)
    if p.returncode:
        raise RuntimeError(p.stdout+p.stderr)
    return json.loads(p.stdout)

def build(out):
    out=out.resolve()
    if out==ROOT or ROOT in out.parents:
        raise ValueError('Output must be outside the candidate root')
    if out.exists():
        raise FileExistsError('Refusing existing output directory')
    with tempfile.TemporaryDirectory(prefix='plugin-skill-studio-package-') as tmp:
        stage=Path(tmp)/'stage'
        source,digests=_stage_candidate(ROOT,stage)
        validation=run(sys.executable,'-B',ENGINE/'validate_plugin.py',stage,'--json')
        if not validation['ok']:raise ValueError(validation)
        check=run('node',stage/'scripts/studio.mjs','self-check')
        _revalidate_candidate(ROOT,stage,source,digests)
        manifest=json.loads((stage/'plugin.json').read_text(encoding='utf-8'))
        out.mkdir(parents=True)
        archive=out/f'{manifest["name"]}-{manifest["version"]}.zip'
        first=run(sys.executable,'-B',ENGINE/'package_plugin.py',stage,archive,'--json')
        second=Path(tmp)/'second.zip'
        run(sys.executable,'-B',ENGINE/'package_plugin.py',stage,second,'--json')
        if archive.read_bytes()!=second.read_bytes():raise ValueError('Archive is nondeterministic')
        extraction=Path(tmp)/'extracted'
        with zipfile.ZipFile(archive) as z:
            names=z.namelist()
            assert not any(n.startswith(('tests/','fixtures/','.git/','.github/','.agents/','artifacts/')) for n in names)
            assert not any(n.endswith(('auth.json','.pyc')) for n in names)
            z.extractall(extraction)
        fresh=run(sys.executable,'-B',ENGINE/'validate_plugin.py',extraction,'--json')
        isolated=run('node',extraction/'scripts/studio.mjs','self-check')
        # Static evaluation of a real bundled skill, using only extracted runtime modules.
        sample=run('node',extraction/'scripts/studio.mjs','skill-eval',extraction/'skills/studio-quality')
        for report in (validation,fresh):report.pop('pluginRoot',None)
        report={'package':manifest['name'],'version':manifest['version'],'archive':archive.name,
                'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'bytes':archive.stat().st_size,
                'deterministic':True,'genericValidation':validation,'freshExtractionValidation':fresh,
                'sourceCheck':check,'extractedCheck':isolated,'extractedSkillEval':{'valid':sample['valid'],'readiness':sample['readiness'],'observedUsage':sample['observedUsage']},
                'sourceDependencyRequired':False,'installed':False,'published':False,
                'publicationBlockers':['Public access to the configured repository/document URLs is not verified'],
                'configuredMetadataURLs':{key:manifest['extensions']['com.openai']['interface'].get(key) for key in ['websiteURL','privacyPolicyURL','termsOfServiceURL']}}
        (out/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        (out/'SHA256SUMS').write_text(f'{report["sha256"]}  {archive.name}\n',encoding='utf-8')
        print(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,required=True)
    build(parser.parse_args().out)
