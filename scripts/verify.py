"""Review a closed inventory before any transfer. Never emit matched content."""
import argparse
from pathlib import Path
from html.parser import HTMLParser
import hashlib
import re
import subprocess
import sys
import tempfile
import unicodedata
import zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import ROOT, ARTIFACT, build, guide, RX_SHA, LAB_SHA, DX_SHA

FILES = frozenset("""
.github/workflows/verify.yml .github/PULL_REQUEST_TEMPLATE.md .gitignore README.md AGENTS.md SECURITY.md
LICENSE LICENSES/0BSD.txt LICENSES/CC0-1.0.txt THIRD_PARTY_NOTICES.md
docs/quick-start.md docs/imports.md docs/privacy.md
docs/rebuild-enrichment.md docs/download-labs-conditions-medicines.md docs/download-clinical.md
docs/download-genes-and-terms.md resources/enrichment-inputs.json scripts/rebuild_enrichment.py tests/test_rebuild_enrichment.py
clinical/kidney.md examples/synthetic/README.md
examples/synthetic/example.csv examples/synthetic/observation.json
scripts/gut_case.py tests/test_gut_case.py docs/gut-case.md
scripts/review_dates.py scripts/enrich_demo.py docs/fictional-reports.md
scripts/pages.py scripts/prepare.py scripts/documents.py scripts/fhir.py scripts/practice.py src/practice.js
qa/deps/package.json qa/deps/package-lock.json qa/workflow.cjs qa/clinical.cjs qa/xdm.cjs qa/cda.cjs qa/cda-notes.cjs qa/cda-results.cjs qa/cda-batch.cjs tests/cda-intake.cjs tests/cda-retained.cjs qa/cda-reconciliation.cjs src/xdm.js src/cda-notes.js src/cda-results.js src/cda.js qa/full-record.cjs qa/review.cjs qa/correction.cjs qa/family.cjs qa/stress.cjs docs/browser-checks.md
src/withdraw.js tests/withdraw.cjs src/combine.js tests/combine.cjs tests/automatic.cjs
src/mobile.js src/mobile.css qa/mobile.cjs src/brief.js tests/brief.cjs src/intake.css
src/agent.js scripts/agent.py tests/test_agent.py docs/local-agent.md
scripts/provider_index.py scripts/device_index.py scripts/clinical_index.py resources/clinical.json src/clinical.js tests/clinical.cjs tests/clinical-wide.cjs tests/intake.cjs tests/passages.cjs tests/relationships.cjs docs/clinical-reference.md scripts/condition_index.py resources/conditions.b64 tests/conditions.cjs scripts/lab_index.py resources/labs.b64 tests/lab-reference.cjs scripts/rx_index.py resources/rxnames.b64 src/enrich.js tests/enrich.cjs docs/enrichment-review.md src/localmap.js tests/localmap.cjs docs/localmap.md
scripts/combine.py tests/test_combine.py docs/multi-source.md
src/treatments.js tests/treatments.cjs docs/treatments.md
tests/test_documents.py tests/test_fhir.py
src/dimensions.js src/ledger.js src/package.js src/metrics.js src/episodes.js src/episodes.css
src/estimates.js src/insights.js src/insights.css
tests/ledger.cjs tests/dimensions.cjs tests/metrics.cjs tests/episodes.cjs tests/estimates.cjs
tests/handoff.cjs tests/roundtrip.cjs tests/insights.cjs
docs/documents.md docs/fhir.md docs/metrics.md docs/episodes.md docs/dimensions.md docs/intake.md docs/estimates.md docs/enrichment.md
scripts/rehearse.py scripts/save-rehearsal.cjs docs/rehearse.md docs/rehearsal-01-gut.md docs/rehearsal-02-move.md docs/rehearsal-03-heart.md tests/test_rehearsal.py scripts/hosted-intake.js
scripts/build.py scripts/kit.py docs/preview.md docs/pilot.md examples/two-providers/1-North.json examples/two-providers/1-South.json examples/two-providers/2-North-update.json scripts/verify.py scripts/portals.py scripts/guide.py
src/index.html src/style.css src/import.js src/fhir.js tests/fhir.cjs src/catalog.js
src/onboarding.js src/app.js src/protect.js src/portable.js src/saving.js tests/saving.cjs tests/protect.cjs tests/portable.cjs src/chart.js src/vault.js
src/plot.js src/plot.css src/trends.js src/trends.css src/analysis.js src/analysis.css
src/care.js src/care.css src/journey.js src/journey.css src/notebook.js src/notebook.css
clinical/groups.md resources/index.json resources/INDEX.md resources/portals.json docs/portals.md
tests/trends.cjs tests/plot.cjs tests/analysis.cjs tests/catalog.cjs tests/metadata.cjs tests/care.cjs tests/notebook.cjs
tests/release.cjs START-HERE.md PROMPT.txt CONTRIBUTING.md docs/agent-workflow.md docs/release-checks.md
tests/import.cjs tests/vault.cjs tests/chart.cjs tests/integration.cjs
""".split())
GALLERY_MANIFEST = 'gallery/MANIFEST.sha256'
GALLERY_ENTRY = re.compile(r'([a-f0-9]{64})  ([A-Za-z0-9_][A-Za-z0-9_.-]*(?:/[A-Za-z0-9_][A-Za-z0-9_.-]*)*)')
PATTERNS = {
    'email': r'[\w.%+-]+@[\w.-]+\.[a-z]{2,}',
    'phone': r'(?<!\d)(?:\+?1[\s.-]?)?\(?[2-9]\d{2}\)?[ .-]\d{3}[ .-]\d{4}(?!\d)',
    'identifier': r'\b\d{3}-\d{2}-\d{4}\b|\b(?:mrn|dob|ssn|account number|birth date)\s*[:=#]\s*[\w-]{3,}',
    'key material': r'----[-]BEGIN [A-Z ]*PRIVATE KEY|(?:gh[pousr]_|github_pat_|sk-live-|AKIA)[a-z0-9_+-]{16,}',
    'host path': r'(?:[a-z]:[\\/]+users[\\/]|/(?:Users|home|private/tmp|var/folders)/|file://[a-z/])',
    'opaque content': r'[A-Za-z0-9+/]{160,}={0,2}|data:[\w.+-]+/[\w.+-]+;base64,',
    'bidi override': r'[\u202a-\u202e\u2066-\u2069]',
}
BLOCK_JS = re.compile(
    r'\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|eval|(?-i:Function)|'
    r'localStorage|sessionStorage|indexedDB|cookieStore|serviceWorker|WebTransport|RTCPeerConnection|'
    r'BroadcastChannel|SharedWorker|postMessage|document\s*\.\s*(?:cookie|write))\b'
    r'|\.innerHTML\s*=|\.outerHTML\s*=|\.insertAdjacentHTML\b|\bimport\s*\(', re.I)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def check_apis(text):
    # Permit only these three reviewed messages on the private reader channel.
    for statement in ("self.postMessage({decoded});",
                      "self.postMessage({problem:error.message || 'Check the selected export.'});",
                      "reader.postMessage({raw,options});"):
        text = text.replace(statement, '', 1)
    require(not BLOCK_JS.search(text), 'sensitive API in application code')


# Rescan changed bytes. Identical copies in the source, blank viewer and rebuilt
# file share one complete inspection within this process.
from functools import lru_cache

@lru_cache(maxsize=1)
def scan_labs(packed):
    import base64, gzip
    raw=gzip.decompress(base64.b64decode(packed,validate=True)).decode('utf-8')
    rows=raw.splitlines()
    require(len(rows)==69642 and rows[0].startswith('LOINC_NUM\tLONG_COMMON_NAME') and
            all(r.count('\t')==22 and re.match(r'^\d+-\d\t',r) for r in rows[1:]),'invalid laboratory terms')
    norm=unicodedata.normalize('NFKC',raw)
    for reason,rule in PATTERNS.items():
        require(not re.search(rule,norm,re.I),'laboratory reference needs review for '+reason)


@lru_cache(maxsize=1)
def scan_conditions(packed):
    import base64, gzip
    raw=gzip.decompress(base64.b64decode(packed,validate=True)).decode('utf-8')
    rows=raw.splitlines()
    require(len(rows)==193659 and all(re.match(r'^[IHOMG][A-Z0-9]+\t[^\t]+',r) for r in rows),'invalid condition terms')
    norm=unicodedata.normalize('NFKC',raw)
    for reason,rule in PATTERNS.items():
        require(not re.search(rule,norm,re.I),'condition reference needs review for '+reason)


def review_text(name, data):
    require(len(data) <= (100_000_000 if Path(name).name==ARTIFACT else 60_000_000 if name=="resources/clinical.json" else 5_000_000 if Path(name).name in ('labs.b64','conditions.b64') else 3_200_000 if Path(name).name=='rxnames.b64' else 2_000_000) and b'\0' not in data, 'unexpected binary or size')
    text = data.decode('utf-8')
    inspect = text
    if name=='resources/rxnames.b64' or Path(name).name==ARTIFACT:
        # Only the exact pinned public index can be compressed. Scan its
        # decompressed names and every remaining character of the viewer.
        import base64, gzip
        packed=read_source(ROOT/'resources/rxnames.b64')
        require(hashlib.sha256(packed).hexdigest()==RX_SHA,'unrecognized medication index')
        raw=gzip.decompress(base64.b64decode(packed,validate=True)).decode('utf-8')
        require(sum(line.startswith('R\t') for line in raw.splitlines())==82013 and
                all(re.fullmatch(r'[RSMENHBA]\t[A-Z0-9-]+(?:\t[^\x00-\x1f]*)+', line) for line in raw.splitlines()),'invalid medication data')
        inspect=text.replace(packed.decode('ascii'),raw,1)
    if name=='resources/conditions.b64' or Path(name).name==ARTIFACT:
        packed=read_source(ROOT/'resources/conditions.b64')
        require(hashlib.sha256(packed).hexdigest()==DX_SHA,'unrecognized condition index')
        scan_conditions(packed)
        inspect=inspect.replace(packed.decode('ascii'),'[verified condition data]',1)
    if name=='resources/labs.b64' or Path(name).name==ARTIFACT:
        packed=read_source(ROOT/'resources/labs.b64')
        require(hashlib.sha256(packed).hexdigest()==LAB_SHA,'unrecognized laboratory index')
        scan_labs(packed)
        inspect=inspect.replace(packed.decode('ascii'),'[verified laboratory data]',1)
    if name=='resources/clinical.json' or Path(name).name==ARTIFACT:
        from build import CLINICAL_SHA
        index=read_source(ROOT/'resources/clinical.json')
        require(hashlib.sha256(index).hexdigest()==CLINICAL_SHA,'clinical digest')
        inspect=inspect.replace(index.decode('ascii'),'[pinned public clinical reference]',1)
    norm = unicodedata.normalize('NFKC', inspect)
    for reason, rule in PATTERNS.items():
        require(not re.search(rule, norm, re.I), name + ' needs review for ' + reason)
    if name.startswith('src/') and name.endswith('.js'):
        check_apis(text) if name == 'src/app.js' else require(not BLOCK_JS.search(text), name + ' uses a sensitive API')
    return text


def read_source(path):
    require(not path.is_symlink() and path.is_file(), 'expected a regular source file')
    stat = path.stat()
    require(stat.st_nlink == 1, 'unexpected hard link')
    require(stat.st_size <= (100_000_000 if path.name==ARTIFACT else 60_000_000 if path.name=="clinical.json" else 5_000_000 if path.name in ('labs.b64','conditions.b64') else 3_200_000 if path.name=='rxnames.b64' else 2_000_000), 'unexpected file size')
    return path.read_bytes()


def gallery_inventory(required):
    """The separate gallery allowlist uses paths relative to its own root."""
    gallery = ROOT / 'gallery'
    require(not gallery.is_symlink(), 'linked gallery')
    if not gallery.exists():
        require(not required, 'gallery required for the complete release')
        return {}
    require(gallery.is_dir(), 'expected a gallery directory')
    raw = read_source(ROOT / GALLERY_MANIFEST)
    text = review_text(GALLERY_MANIFEST, raw)
    entries = parse_gallery_entries(text)
    require({'gallery/README.md', 'gallery/LICENSE', 'gallery/THIRD_PARTY_NOTICES.md',
             'gallery/LICENSES/0BSD.txt', 'gallery/LICENSES/CC0-1.0.txt', 'gallery/shared/PROMPT.txt',
             'gallery/build.py', 'gallery/tests/cases.cjs', 'gallery/pack.py'} <= entries.keys(),
            'incomplete gallery manifest')
    entries[GALLERY_MANIFEST] = hashlib.sha256(raw).hexdigest()
    return entries


def parse_gallery_entries(text):
    entries = {}
    names = {GALLERY_MANIFEST.casefold()}
    for line in text.removesuffix('\n').split('\n'):
        match = GALLERY_ENTRY.fullmatch(line)
        require(match, 'invalid gallery manifest entry')
        digest, rel = match.groups()
        name = 'gallery/' + rel
        require(name.casefold() not in names, 'duplicate gallery entry')
        names.add(name.casefold())
        entries[name] = digest
    return entries


def inventory(require_gallery=False):
    """Check each path before descending. Keep reviewed bytes for packaging."""
    gallery = gallery_inventory(require_gallery)
    starters = {'offline/'+ARTIFACT, 'offline/'+guide.ARTIFACT} if gallery else set()
    allowed = FILES.union(gallery, starters)
    dirs = {p.as_posix() for f in allowed for p in Path(f).parents if p != Path('.')}
    found = {}
    pending = [ROOT]
    while pending:
        for path in pending.pop().iterdir():
            name = path.relative_to(ROOT).as_posix()
            require(not path.is_symlink(), 'symbolic links are excluded')
            if name == '.git':
                continue
            if path.is_dir():
                require(name in dirs, 'unlisted directory')
                pending.append(path)
                continue
            require(name in allowed, 'unlisted file')
            raw = read_source(path)
            if name in gallery:
                require(hashlib.sha256(raw).hexdigest() == gallery[name], 'gallery digest mismatch')
            review_text(name, raw)
            found[name] = raw
    require(found.keys() == allowed, 'missing release source')
    if gallery:
        require(found['gallery/shared/PROMPT.txt'] == found['PROMPT.txt'], 'gallery prompt differs')
    return dict(sorted(found.items()))


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.policies = []
        self.scripts = 0

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            self.scripts += 1
        require(tag not in {'base', 'iframe', 'object', 'embed', 'link', 'audio', 'video',
                            'source', 'track', 'foreignobject'}, 'unexpected active element')
        for key, val in attrs:
            require(not key.startswith('on'), 'event attribute')
            if key in {'src', 'srcset', 'href', 'xlink:href', 'action', 'formaction', 'ping', 'poster'}:
                require((val or '').startswith('#'), 'external resource')
        if tag == 'meta':
            a = dict(attrs)
            kind = a.get('http-equiv', '').lower()
            require(kind != 'refresh', 'redirect')
            if kind == 'content-security-policy':
                self.policies.append(a.get('content', ''))


def check_page(data):
    html = review_text(ARTIFACT, data)
    d = Document()
    d.feed(html)
    d.close()
    require(len(d.policies) == d.scripts == 1, 'unexpected script or policy count')
    directives = {v.strip() for v in d.policies[0].split(';')}
    for prefix in ['default-src', 'connect-src', 'form-action', 'base-uri', 'object-src', 'frame-src']:
        require(prefix + " 'none'" in directives, 'insufficient policy')
    script = html.split('<script>')[1].split('</script>')[0]
    import base64
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    require("script-src 'sha256-" + digest + "'" in directives, 'script hash mismatch')
    # Compressed data can contain strings resembling API names. Only replace
    # the literal data expression after checking its exact digest and position.
    from build import CLINICAL_SHA
    raw=read_source(ROOT/'resources/clinical.json')
    require(hashlib.sha256(raw).hexdigest()==CLINICAL_SHA,'reference changed')
    literal='const library='+raw.decode('ascii')+';'
    require(script.count(literal)==1 or 'const library=null;' in script,'missing reference')
    check_apis(script.replace(literal,'const library=null;',1))
    require(not re.search(r'@import\s|url\(\s*["\']?\s*(?:https?:|//|data:|file:)', html, re.I),
            'unexpected dependency')
    subprocess.run(['node', '--check'], input=script.encode(), check=True, stderr=subprocess.DEVNULL)


def canaries():
    samples = ['test' + '@' + 'example.invalid', '555' + '-123-0000', 'MRN' + ': TEST123',
               'gh' + 'p_' + 'x' * 24, '/Us' + 'ers/test', 'A' * 200, chr(0x202e)]
    for value in samples:
        try:
            review_text('probe', value.encode())
        except ValueError:
            continue
        raise ValueError('scanner missed a synthetic marker')
    prefix = '0' * 64 + '  '
    valid = prefix + 'README.md'
    require(parse_gallery_entries(valid) == {'gallery/README.md': '0' * 64}, 'invalid gallery parser')
    for entry in ['../other', '/other', './other', 'a//b', 'a\\b', 'MANIFEST.sha256',
                  '.git/config', ' README.md', 'README.md\n\n', 'README.md\n' + prefix + 'readme.md']:
        try:
            parse_gallery_entries(prefix + entry)
        except ValueError:
            continue
        raise ValueError('invalid gallery path accepted')


def package(path, files):
    require(ROOT not in path.resolve().parents, 'write packages outside source')
    with zipfile.ZipFile(path, 'x') as out:
        for name in files:
            meta = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            meta.create_system = 3
            meta.external_attr = 0o100644 << 16
            out.writestr(meta, files[name])
    with zipfile.ZipFile(path) as out:
        require(out.namelist() == list(files) and out.testzip() is None, 'archive manifest')
        for name in files:
            require(out.read(name) == files[name], 'archive mismatch')


def verify(require_gallery=False):
    canaries()
    files = inventory(require_gallery)
    if GALLERY_MANIFEST in files:
        # A matching manifest alone cannot show how the sample histories were made.
        subprocess.run([sys.executable, '-B', 'gallery/build.py', '--reproduce'],
                       cwd=ROOT, timeout=60, check=True)
    print(len(files), 'approved source paths · scanner self-tests passed', flush=True)
    subprocess.run([sys.executable, "-B", "scripts/portals.py", "--check"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory() as tmp:
        a, b = Path(tmp) / 'first', Path(tmp) / 'second'
        one, two = build(a), build(b)
        require(one == two and (a / ARTIFACT).read_bytes() == (b / ARTIFACT).read_bytes(),
                'builds disagree')
        check_page((a / ARTIFACT).read_bytes())
        if require_gallery or GALLERY_MANIFEST in files:
            for name in (ARTIFACT,guide.ARTIFACT):
                require(files['offline/'+name] == (a / name).read_bytes(),
                        'starter differs from clean build: '+name)
            require(b'<div id="lhv-data" hidden>' not in files['offline/'+ARTIFACT],
                    'a private dashboard must never enter the starter folder')
        require((a / guide.ARTIFACT).read_bytes() == (b / guide.ARTIFACT).read_bytes()
                and (a / 'SHA256SUMS.txt').read_bytes() == (b / 'SHA256SUMS.txt').read_bytes(),
                'guide builds disagree')
        if gallery_inventory(require_gallery):
            demo = 'Practice-Gallery.html'
            require((a / demo).read_bytes() == (b / demo).read_bytes(), 'practice builds disagree')
            check_page((a / demo).read_bytes())
        book = review_text(guide.ARTIFACT, (a / guide.ARTIFACT).read_bytes())
        tree = Document()
        tree.feed(book)
        tree.close()
        require(len(tree.policies) == 1 and not tree.scripts and book.count('<details') >= 10, 'guide check')
        for part in ['default-src', 'script-src', 'connect-src', 'form-action', 'base-uri', 'object-src', 'frame-src']:
            require(part + " 'none'" in tree.policies[0], 'guide policy')
        import base64
        css = book.split('<style>')[1].split('</style>')[0]
        csp = base64.b64encode(hashlib.sha256(css.encode()).digest()).decode()
        require("style-src 'sha256-" + csp + "'" in tree.policies[0], 'guide style mismatch')
        subprocess.run([sys.executable, '-B', '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py'],
                       cwd=ROOT, check=True, timeout=60)
        for test in files:
            if test.startswith('tests/') and test.endswith('.cjs'):
                result = subprocess.run(['node', test], cwd=ROOT, timeout=60,
                                        stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                require(result.returncode == 0, 'failed synthetic suite ' + test)
                print('passed', test)
        print(one, ARTIFACT)
    require(files == inventory(require_gallery), 'source changed during verification')
    print('Review the actual contents and commit metadata separately before publication.')
    return files


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-gallery', action='store_true', help='require the complete repository')
    parser.add_argument('--package', type=Path, metavar='NEW_ARCHIVE_PATH', help='write a new verified source ZIP')
    args = parser.parse_args()
    files = verify(args.require_gallery)
    if args.package:
        package(args.package, files)
