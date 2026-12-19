"""Build a single HTML file using only reviewed, fixed inputs."""
import base64
import hashlib
from pathlib import Path
import sys
import guide

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.2.0-preview.5'
ARTIFACT = f'LongitudinalHealthVisualizer-v{VERSION}.html'
MODULES = ('import.js', 'fhir.js', 'vault.js', 'chart.js', 'catalog.js', 'agent.js',
           'plot.js', 'analysis.js', 'trends.js', 'notebook.js', 'care.js', 'journey.js',
           'dimensions.js', 'ledger.js', 'withdraw.js', 'combine.js', 'package.js', 'metrics.js', 'episodes.js',
           'estimates.js', 'treatments.js', 'localmap.js', 'insights.js', 'mobile.js', 'brief.js', 'app.js')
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
    style = chr(10).join(text(f) for f in STYLES)
    if gallery:
        import practice
        html, script, style = practice.adapt(html, script, style, text('practice.js'))
    if '</script' in script.lower():
        raise ValueError('Invalid script input')
    for marker, value in [('STYLE', style),
                          *([] if gallery else [('LANDSCAPE', text('landscape.svg'))]),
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
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 -B scripts/build.py NEW_OUTPUT_DIRECTORY')
    print(build(Path(sys.argv[1])), ARTIFACT)
