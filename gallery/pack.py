# SPDX-License-Identifier: 0BSD
"""Recheck a closed source inventory, validate output, and compare two independent rebuilds."""
import base64, hashlib, io, json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parent
HTML='dist/Family_Health_Demos_V4.html'
CASES=('gut','move','heart')
FILES=set('LICENSE LICENSES/0BSD.txt LICENSES/CC0-1.0.txt README.md THIRD_PARTY_NOTICES.md build.py compiler.py host.py pack.py generator/__init__.py generator/course.py generator/panels.py tests/__init__.py tests/browser.js tests/cases.cjs tests/panels.py docs/earlier-sources.md data/coverage.json'.split())
FILES.add(HTML)
for k in CASES:
    FILES.update([f'generator/{k}.py',f'docs/{k}.md',f'tests/{k}.py',f'src/{k}.svg'])
    for suffix in ['notes','results','history','encounters']:
        FILES.add(f'data/{k}-{suffix}.csv')
        if suffix in ['notes','results']: FILES.add(f'anchors/{k}-{suffix}.csv')
for k in 'gallery journey showcase'.split():
    FILES.update([f'src/{k}.js',f'src/{k}.css'])
FILES.update('shared/'+filename for filename in 'PROMPT.txt analysis.css analysis.js app.js care.css care.js catalog.js chart.js import.js index.html notebook.css notebook.js plot.css plot.js style.css trends.css trends.js vault.js'.split())
def digest(b):return hashlib.sha256(b).hexdigest()
class Audit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts=0
    def handle_starttag(self,tag,attrs):
        assert tag not in {'form','input','iframe','embed','frame','object','link','img','image','video','audio','base','foreignobject'}
        self.scripts+=int(tag=='script')
        for key,value in attrs:
            assert not key.startswith('on') and key not in {'src','srcset','action','formaction','poster'}
            if key.endswith('href'):assert value.startswith('#')
def reviewed():
    assert __debug__
    material={}
    for name in sorted(FILES):
        path=ROOT/name
        assert path.resolve()==path and path.is_file() and path.stat().st_nlink==1
        raw=path.read_bytes()
        text=raw.decode('utf-8')
        assert not re.search(r'\x00|\b[\w.+-]+@[\w.-]+\.\w+|/(Users|home|private/tmp|var/folders)/|file://[a-z/]|-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----|github_pat_[a-z0-9]{8}|[\u202a-\u202e]',text,re.I),name
        material[name]=raw
    page=material[HTML].decode('utf-8')
    audit=Audit()
    audit.feed(page);audit.close()
    assert audit.scripts==1 and page.count('<script>')==page.count('</script>')==1
    code=page.split('<script>')[1].split('</script>')[0].encode()
    assert "script-src 'sha256-"+base64.b64encode(hashlib.sha256(code).digest()).decode()+"'" in page
    assert all(key+" 'none'" in page for key in ['default-src','connect-src','form-action','base-uri','object-src','frame-src'])
    subprocess.run(['node','--check'],input=code,check=True)
    coverage=json.loads(material['data/coverage.json'])
    assert sum(k['labs'] for k in coverage.values())==6892
    assert sum(k['visits'] for k in coverage.values())==398
    return material
def archive(files):
    stream=io.BytesIO()
    with zipfile.ZipFile(stream,'w') as z:
        for name,raw in sorted(files.items()):
            entry=zipfile.ZipInfo(name,(1980,1,1,0,0,0))
            entry.external_attr=0o100644 << 16
            entry.create_system=3
            entry.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(entry,raw)
    return stream.getvalue()
def main():
    source=reviewed()
    checks=''.join(digest(b)+'  '+n+'\n' for n,b in source.items()).encode()
    if sys.argv[1:]==['--verify']:
        assert (ROOT/'SHA256SUMS.txt').read_bytes()==checks
    else:
        assert len(sys.argv)==3 and sys.argv[1]=='--package'
        (ROOT/'SHA256SUMS.txt').write_bytes(checks)
    source['SHA256SUMS.txt']=checks
    raw=archive(source)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert set(z.namelist())==set(source) and not z.testzip()
        for seed in [31,97]:
            with tempfile.TemporaryDirectory() as folder:
                dest=Path(folder)
                z.extractall(dest)
                for n in source:
                    if n==HTML or n.startswith('data/'): (dest/n).unlink()
                import os
                subprocess.run([sys.executable,'-B','build.py'],cwd=folder,check=True,stdout=subprocess.DEVNULL,
                               env={**os.environ,'PYTHONHASHSEED':str(seed)})
                second={name:(dest/name).read_bytes() for name in source}
                assert source==second and archive(second)==raw
    if sys.argv[1]=='--package':
        target=Path(sys.argv[2])
        assert ROOT not in target.resolve().parents
        with target.open('xb') as f:f.write(raw)
    print(len(source),'members, two fresh source builds and both archives identical',digest(raw))
if __name__=='__main__':
    if not __debug__:raise SystemExit('Run with assertions enabled')
    main()
