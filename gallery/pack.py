# SPDX-License-Identifier: 0BSD
"""Validate the closed inventory of fictional inputs."""
import hashlib, json, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
CASES=('gut','move','heart')
FILES=set('LICENSE LICENSES/0BSD.txt LICENSES/CC0-1.0.txt README.md THIRD_PARTY_NOTICES.md build.py pack.py generator/__init__.py generator/course.py generator/panels.py tests/__init__.py tests/cases.cjs tests/panels.py docs/earlier-sources.md data/coverage.json'.split())
for k in CASES:
    FILES.update([f'generator/{k}.py',f'docs/{k}.md',f'tests/{k}.py',f'src/{k}.svg'])
    for suffix in ['notes','results','history','encounters']:
        FILES.add(f'data/{k}-{suffix}.csv')
        if suffix in ['notes','results']: FILES.add(f'anchors/{k}-{suffix}.csv')
FILES.update(['src/gallery.js','src/gallery.css','shared/PROMPT.txt'])
def digest(b):return hashlib.sha256(b).hexdigest()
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
    coverage=json.loads(material['data/coverage.json'])
    assert sum(k['labs'] for k in coverage.values())==6892
    assert sum(k['visits'] for k in coverage.values())==398
    return material
def main():
    if not __debug__ or sys.argv[1:] not in (['--verify'], ['--refresh']):
        raise SystemExit('Use --verify or --refresh with assertions enabled.')
    files = reviewed()
    for target in ('SHA256SUMS.txt', 'MANIFEST.sha256'):
        body = ''.join(digest(files[n])+'  '+n+chr(10) for n in sorted(files)).encode()
        path = ROOT / target
        if sys.argv[1] == '--refresh':
            if path.is_symlink():
                raise ValueError('Refuse a linked inventory')
            path.write_bytes(body)
        elif path.read_bytes() != body:
            raise ValueError('Review the fictional inventory before rebuilding')
        files[target] = body
if __name__=='__main__':
    main()
