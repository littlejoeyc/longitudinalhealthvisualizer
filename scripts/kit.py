# SPDX-License-Identifier: 0BSD
"""Rebuild the complete fictional kit. No arbitrary inputs or personal records."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

import build
import pages
import prepare
import verify

ROOT = build.ROOT
RELEASE = 'LongitudinalHealthVisualizer-v' + build.VERSION
PROVIDERS = ('1-North.json', '1-South.json', '2-North-update.json')


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True, timeout=240)


def scenarios():
    """Validate separate fictional charts and their update using the actual import path."""
    program = r"""
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = ['import','catalog','ledger','dimensions','agent','withdraw','vault','fhir','combine','package','brief']
  .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;\n');
const {Review,Ledger,Brief} = vm.runInNewContext(source+'\n;({Review:PackageReview,Ledger,Brief})',
  {crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa},
  {codeGeneration:{strings:false,wasm:false}});
(async()=>{
  const [north,south,update]=await Promise.all(process.argv.slice(1).map(name=>
    Review.decode(fs.readFileSync('examples/two-providers/'+name,'utf8'),{})));
  const first = (await Review.prepare({rows:[],history:[],notes:[]},[north,south])).next;
  assert.equal(first.rows.length,2400);
  assert(Ledger.labeled(first));
  const current = (await Review.prepare(first,[update])).next;
  assert.equal(current.rows.length,2399);
  const rows=current.rows.filter(r=>r.source==='Fictional North laboratory' && r.test==='K, serum')
    .sort((a,b)=>a.date.localeCompare(b.date)).slice(-3);
  assert.equal(rows.length,3);
  assert.equal(rows.at(-1).value,'4.2');
  assert.equal(current.rows.filter(r=>r.source==='Fictional South laboratory').length,1200);
  const again=(await Review.prepare(current,[north,south,update])).next;
  assert.equal(again.rows.length,2399);
  const html=Brief.report(current,rows,[],false);
  assert(html.includes('Fictional practice') && !/<script/i.test(html));
  process.stdout.write(html);
})().catch(e=>{console.error(e);process.exitCode=1});
"""
    return subprocess.check_output(['node','-e',program,*PROVIDERS],cwd=ROOT,timeout=120)


def assemble(files):
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp)/'output'
        build.build(dest)
        kit = {p.name:p.read_bytes() for p in dest.glob('*.html')}
    site=pages.public_files()
    verify.require(kit['Practice-Gallery.html']==site['index.html'], 'site differs')
    kit['Fictional-Specialist-Brief.html']=scenarios()
    for case in prepare.CASES:
        name = 'gut-after' if case == 'gut' else case
        kit['practice-json/'+name+'.json']=prepare.encode(prepare.fixture(case))
    kit['practice-json/gut-before.json']=prepare.encode(prepare.fixture('gut',before=True))
    for name in PROVIDERS:
        kit['two-providers/'+name]=files['examples/two-providers/'+name]
    kit['THIRD_PARTY_NOTICES.md']=files['THIRD_PARTY_NOTICES.md']
    kit['LICENSE']=files['LICENSE']
    for path in ('LICENSES/0BSD.txt','LICENSES/CC0-1.0.txt'):
        kit[path]=files[path]
    kit['RELEASE.md']=files['docs/preview.md']
    kit.update({'source/'+name:body for name,body in files.items()})
    kit['SHA256SUMS.txt']=''.join(hashlib.sha256(b).hexdigest()+'  '+n+chr(10)
                                for n,b in sorted(kit.items())).encode()
    return dict(sorted(kit.items()))


def package(dest):
    if dest.exists() or dest.is_symlink() or dest.resolve().is_relative_to(ROOT):
        raise ValueError('Choose a new ZIP outside the source folder.')
    files=verify.verify(True)
    run(sys.executable,'-B','gallery/pack.py','--verify')
    for case in ('workflow','review','correction','family','full-record','clinical','mobile','xdm','cda-notes','cda-results','cda-batch','cda-reconciliation','cda'):
        run('node','qa/'+case+'.cjs')
    kit=assemble(files)
    verify.require(kit==assemble(files), 'non-reproducible kit')
    verify.require(files==verify.inventory(True), 'source changed')
    with zipfile.ZipFile(dest,'x') as z:
        for name,body in kit.items():
            entry=zipfile.ZipInfo(RELEASE+'/'+name)
            entry.create_system=3
            entry.external_attr=0o100644 << 16
            z.writestr(entry,body,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(dest) as z:
        verify.require(z.testzip() is None and len(z.namelist())==len(kit) and
                       all(z.read(RELEASE+'/'+n)==b for n,b in kit.items()), 'kit mismatch')
    print(hashlib.sha256(dest.read_bytes()).hexdigest(),dest.name)


def revision(tagged=False):
    """Bind the release to a clean checkout without changing Git state."""
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()
    if git('status','--porcelain','--untracked-files=all'):
        raise ValueError('Start from a clean committed checkout.')
    commit = git('rev-parse','HEAD')
    tag = 'v' + build.VERSION
    if tagged and git('rev-parse','--verify','refs/tags/' + tag + '^{commit}') != commit:
        raise ValueError('The version tag points to a different commit.')
    return tag, commit, git('rev-parse','HEAD^{tree}')


def candidate(folder, tagged):
    tag, commit, tree = revision(tagged)
    if folder.resolve().is_relative_to(ROOT):
        raise ValueError('Choose an unused folder outside the repository.')
    folder.mkdir()
    archive = folder / (RELEASE + '.zip')
    package(archive)
    site = pages.public_files()
    artifacts = {archive.name: archive.read_bytes(), 'RELEASE.md': (ROOT/'docs/preview.md').read_bytes()}
    (folder/'RELEASE.md').write_bytes(artifacts['RELEASE.md'])
    evidence = {'offline/'+name:(ROOT/'offline'/name).read_bytes()
                for name in (build.ARTIFACT, build.guide.ARTIFACT)}
    evidence.update({'Pages/'+name:raw for name,raw in site.items()})
    with zipfile.ZipFile(archive) as z:
        for name, raw in evidence.items():
            if name.startswith('offline/'):
                verify.require(z.read(RELEASE+'/'+Path(name).name)==raw,'wrong starter')
        verify.require(z.read(RELEASE+'/Practice-Gallery.html')==site['index.html'],'wrong gallery')
        verify.require(z.read(RELEASE+'/RELEASE.md')==artifacts['RELEASE.md'],'wrong notes')
    verify.require((tag,commit,tree)==revision(tagged),'checkout changed')
    def sums(items):
        return ''.join(hashlib.sha256(raw).hexdigest()+'  '+name+chr(10)
                       for name,raw in sorted(items.items()))
    receipt = 'Version '+tag+chr(10)+'Commit '+commit+chr(10)+'Tree '+tree+chr(10)+sums(evidence)
    artifacts['REVISION.txt'] = receipt.encode()
    (folder/'REVISION.txt').write_bytes(artifacts['REVISION.txt'])
    (folder/'SHA256SUMS.txt').write_text(sums(artifacts),encoding='ascii')


if __name__ == '__main__':
    if len(sys.argv)==3 and sys.argv[1] in ('--candidate','--tagged'):
        candidate(Path(sys.argv[2]),sys.argv[1]=='--tagged')
    elif len(sys.argv)==2 and not sys.argv[1].startswith('--'):
        package(Path(sys.argv[1]))
    else:
        raise SystemExit('Use scripts/kit.py NEW_ZIP or scripts/kit.py [--candidate|--tagged] NEW_FOLDER')
