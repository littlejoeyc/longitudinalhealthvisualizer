"""Build a single HTML file using only reviewed, fixed inputs."""
import base64
import hashlib
import json
from pathlib import Path
import sys
import guide

ROOT = Path(__file__).resolve().parents[1]
VERSION = '1.0.0-rc.4'
ARTIFACT = f'LongitudinalHealthVisualizer-v{VERSION}.html'
MODULES = ('import.js', 'fhir.js', 'vault.js', 'chart.js', 'catalog.js', 'agent.js',
           'plot.js', 'analysis.js', 'trends.js', 'notebook.js', 'care.js', 'journey.js',
           'dimensions.js', 'ledger.js', 'withdraw.js', 'combine.js', 'xdm.js', 'cda-notes.js', 'cda-results.js', 'cda.js', 'package.js', 'metrics.js', 'episodes.js',
           'estimates.js', 'treatments.js', 'localmap.js', 'insights.js', 'mobile.js', 'brief.js', 'protect.js', 'portable.js', 'saving.js', 'onboarding.js', 'enrich.js', 'clinical.js', 'app.js')
STYLES = ('style.css', 'plot.css', 'analysis.css', 'trends.css', 'notebook.css', 'care.css', 'journey.css',
          'episodes.css', 'insights.css', 'intake.css', 'mobile.css')


CLINICAL_SHA = '8db02e149b551cf45ae5f3ad9d11558bc75f4fe2c785dbbf9ef9bfd99c240f68'
DX_SHA = '5a3342e1c5028a94705726370936005a402e505b4589a6d5f7095d5d99dbd1c4'
LAB_SHA = '5562d7662c845eeb8c743b8b822e24faa28a3ca5e15c8cd47ef58c7609c0dcc3'
RX_SHA = 'cbbfe991a8ada995abb1844ed602acf560fac2f3333a463a76ccc98821f9482d'


def text(name):
    p = ROOT / 'src' / name
    if not p.is_file() or p.is_symlink() or p.resolve().parent != ROOT / 'src':
        raise ValueError('Expected a local source file')
    return p.read_text('utf-8')


def render(gallery=False):
    html = text('index.html')
    script = "\n(function () {\n'use strict';\n" + '\n;\n'.join(
        text(f) for f in MODULES) + "\n})();\n"
    clinical = (ROOT/'resources/clinical.json').read_bytes()
    if hashlib.sha256(clinical).hexdigest() != CLINICAL_SHA:
        raise ValueError('Unexpected clinical reference')
    script = script.replace('/*@@CLINICAL@@*/ null','null' if gallery else clinical.decode('ascii'))
    conditions = (ROOT/'resources/conditions.b64').read_bytes()
    if hashlib.sha256(conditions).hexdigest() != DX_SHA:
        raise ValueError('Unexpected condition reference')
    script = script.replace('@@DXDATA@@','' if gallery else conditions.decode('ascii'))
    labs = (ROOT/'resources/labs.b64').read_bytes()
    if hashlib.sha256(labs).hexdigest() != LAB_SHA:
        raise ValueError('Check the pinned laboratory index')
    script = script.replace('@@LABDATA@@','' if gallery else labs.decode('ascii'))
    names = (ROOT/'resources/rxnames.b64').read_bytes()
    if hashlib.sha256(names).hexdigest() != RX_SHA:
        raise ValueError('Check the pinned medication index')
    script = script.replace('@@RXNAMES@@', '' if gallery else names.decode('ascii'))
    if not gallery:
        # Expose fixed module factories to the local worker without duplicating
        # the reader code or executing text taken from an import.
        for module in ('Fhir', 'Ledger', 'PackageReview'):
            start = 'const ' + module + ' = (() => {'
            if script.count(start) != 1:
                raise ValueError('Reader factory changed')
            prefix, body = script.split(start)
            source, end = body.split('\n})();', 1)
            script = (prefix + 'const make' + module + ' = () => {' + source +
                      '\n};\nconst ' + module + ' = make' + module + '();' + end)
        html = html.replace("frame-src 'none'", "frame-src 'none'; worker-src blob:")
    # Only editorial portal instructions are bundled. No patient or account inputs.
    import portals
    routes = [{k:r[k] for k in ('name','formats','prerequisite','browser','app','next','expected','pending','stop','fallback','update')}
              for r in portals.load()['routes']]
    token = '/*@@LOCAL_ROUTES@@*/ []'
    if script.count(token) != 1:
        raise ValueError('Expected exactly one route directory')
    script = script.replace(token,json.dumps(routes,ensure_ascii=False).replace('<',r'\u003c'))
    style = chr(10).join(text(f) for f in STYLES)
    # A saved dashboard needs neither the sample histories nor a second
    # viewer. Keep the program and stylesheet fixed independently of the UI.
    marker = "/*@@PORTABLE_SHELL@@*/ ''"
    shell = html[:html.index('<div id="entry">')] + """<section class="panel stack locked-home">
        <p class="eyebrow">Private dashboard · Saved copy</p>
        <h1>Unlock your dashboard</h1>
        <p>Use the password for this file. Check that this is the copy you want to update. Stop screen sharing before entering your password.</p>
        <div><button type="button" class="btn primary" data-action="unlock">Unlock dashboard</button></div>
        <p class="muted">Locked. After unlocking, enable AutoSave if available or save a new encrypted copy.</p>
      </section>
    </div>
    <div id="lhv-data" hidden>@@SEALED@@</div>
    """ + html[html.index('<div id="dashboard"'):]
    shell = shell.replace('@@STYLE@@',style).replace('@@SCRIPT@@','@@CLIENT@@')
    shell = shell.replace("script-src 'unsafe-inline'", "script-src 'sha256-@@DIGEST@@'")
    if script.count(marker) != 1 or any(shell.count('@@'+k+'@@') != 1 for k in ('CLIENT','DIGEST','SEALED')):
        raise ValueError('Check the protected file template')
    script = script.replace(marker,json.dumps(shell,ensure_ascii=False).replace('<',r'\u003c'))
    if gallery or (ROOT/'gallery').is_dir():
        import practice
        html, script, style = practice.adapt(html, script, style, text('practice.js'), gallery)
    if '</script' in script.lower():
        raise ValueError('Invalid script input')
    for marker, value in [('STYLE', style),
                          ('SCRIPT', script)]:
        token = '@@' + marker + '@@'
        if html.count(token) != 1:
            raise ValueError('Missing or ambiguous template marker')
        html = html.replace(token, value)
    # Bind the inline code to its exact bytes, including template whitespace.
    if html.count('<script>') != 1 or html.count('</script>') != 1:
        raise ValueError('Unexpected script element')
    content = html.split('<script>')[1].split('</script>')[0]
    digest = base64.b64encode(hashlib.sha256(content.encode()).digest()).decode()
    insecure = "script-src 'unsafe-inline'"
    if html.count(insecure) != 1:
        raise ValueError('Unexpected template policy')
    html = html.replace(insecure, "script-src 'sha256-" + digest + "'")
    return html.encode('utf-8')


def build(destination):
    if destination.is_symlink():
        raise ValueError('Choose a real directory')
    out = destination.resolve()
    if out == ROOT or ROOT in out.parents:
        raise ValueError('Choose an empty output directory outside the source tree')
    out.mkdir(mode=0o700, parents=True, exist_ok=True)
    if any(out.iterdir()):
        raise ValueError('Choose a new empty directory')
    data = render()
    (out / ARTIFACT).write_bytes(data)
    digest = hashlib.sha256(data).hexdigest()
    booklet = guide.render()
    (out / guide.ARTIFACT).write_bytes(booklet)
    info = hashlib.sha256(booklet).hexdigest()
    checks = f'{digest}  {ARTIFACT}\n{info}  {guide.ARTIFACT}\n'
    if (ROOT / 'gallery').is_dir():
        import practice
        demo = render(gallery=True)
        (out / practice.NAME).write_bytes(demo)
        checks += f'{hashlib.sha256(demo).hexdigest()}  {practice.NAME}\n'
    (out / 'SHA256SUMS.txt').write_bytes(checks.encode())
    return digest


if __name__ == '__main__':
    if sys.argv[1:] == ['--sync-viewer-names']:
        import re
        prompt = guide.source('PROMPT.txt')
        (ROOT/'gallery/shared/PROMPT.txt').write_text(prompt, encoding='utf-8')
        for name in ('README.md', 'START-HERE.md', 'docs/quick-start.md'):
            original = guide.source(name)
            updated = re.sub(r'LongitudinalHealthVisualizer-v[0-9]+[.][0-9]+[.][0-9]+(?:-(?:preview|rc)[.][0-9]+)?[.]html', ARTIFACT, original)
            if name == 'START-HERE.md':
                updated = re.sub(r'```text\n.*?```', lambda _: '```text\n' + prompt + '```', updated, flags=re.S)
            if original != updated:
                (ROOT/name).write_text(updated, encoding='utf-8')
        sys.exit(0)
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 -B scripts/build.py NEW_OUTPUT_DIRECTORY')
    print(build(Path(sys.argv[1])), ARTIFACT)
