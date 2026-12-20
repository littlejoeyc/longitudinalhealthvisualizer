"""Build a single HTML file using only reviewed, fixed inputs."""
import base64
import hashlib
import json
from pathlib import Path
import sys
import guide

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.2.0-preview.14'
ARTIFACT = f'LongitudinalHealthVisualizer-v{VERSION}.html'
MODULES = ('import.js', 'fhir.js', 'vault.js', 'chart.js', 'catalog.js', 'agent.js',
           'plot.js', 'analysis.js', 'trends.js', 'notebook.js', 'care.js', 'journey.js',
           'dimensions.js', 'ledger.js', 'withdraw.js', 'combine.js', 'package.js', 'metrics.js', 'episodes.js',
           'estimates.js', 'treatments.js', 'localmap.js', 'insights.js', 'mobile.js', 'brief.js', 'protect.js', 'portable.js', 'saving.js', 'onboarding.js', 'app.js')
STYLES = ('style.css', 'plot.css', 'analysis.css', 'trends.css', 'notebook.css', 'care.css', 'journey.css',
          'episodes.css', 'insights.css', 'intake.css', 'mobile.css')


def text(name):
    p = ROOT / 'src' / name
    if not p.is_file() or p.is_symlink() or p.resolve().parent != ROOT / 'src':
        raise ValueError('Expected a local source file')
    return p.read_text('utf-8')


def render(gallery=False):
    html = text('index.html')
    script = "\n(function () {\n'use strict';\n" + '\n;\n'.join(
        text(f) for f in MODULES) + "\n})();\n"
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
            updated = re.sub(r'LongitudinalHealthVisualizer-v[0-9.]+-preview[.][0-9]+[.]html', ARTIFACT, original)
            if name == 'START-HERE.md':
                updated = re.sub(r'```text\n.*?```', lambda _: '```text\n' + prompt + '```', updated, flags=re.S)
            if original != updated:
                (ROOT/name).write_text(updated, encoding='utf-8')
        sys.exit(0)
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 -B scripts/build.py NEW_OUTPUT_DIRECTORY')
    print(build(Path(sys.argv[1])), ARTIFACT)
