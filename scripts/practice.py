# SPDX-License-Identifier: 0BSD
"""Build a local gallery from reviewed examples through the same package and viewer."""
from html import escape
import json
import subprocess
import sys

from prepare import CASES, ROOT, fixture

NAME = 'Practice-Gallery.html'


def profiles(hosted=False):
    # Bind every embedded table to fresh output from the fictional generator.
    # No personal inputs, paths or import capabilities are exposed by this screen.
    program = """
from build import Course,NAMES,importlib,profile,dump,data_files
from hashlib import sha256
profiles=[]
for k in NAMES:
    c=Course(k)
    importlib.import_module('generator.'+k).build(c)
    source=profile(c)
    fingerprints = {n:sha256(b).hexdigest() for n,b in data_files(c).items()}
    profiles.append({'fingerprints':fingerprints, **{name:source[name] for name in ('key','title','question','summary','stats','stories','focus')}})
print(dump(profiles))
"""
    raw = subprocess.check_output([sys.executable, '-B', '-c', program], cwd=ROOT/'gallery')
    output = json.loads(raw)
    if tuple(p['key'] for p in output) != CASES:
        raise ValueError('Unexpected gallery inventory')
    for p in output:
        key = p['key']
        expected = p.pop('fingerprints')
        if hosted:
            # Use the exact same independently reproduced Python handoff as
            # the encrypted rehearsal. Keep the uncompressed source metadata
            # and verified navigation labels, including the earlier correction.
            from rehearse import canonical
            wrapper = canonical(key, expected=expected)
            p['intake'] = wrapper['package']
            p['labels'] = wrapper['labels']
            p['prior'] = canonical(key, before=True, expected=expected) if key == 'gut' else None
            p['stats'] = {field:p['stats'][field] for field in ('first','last','labs','dates')}
            p['stats']['visits'] = len(wrapper['package']['encounters'])
            continue
        data = fixture(key, expected=expected)
        observations = data.pop('results')
        names = list(observations[0]['row'])
        p['stats'] = {field:p['stats'][field] for field in ('first','last','labs','dates')}
        p['stats']['visits'] = len(data['encounters'])
        dictionary, items, extras, variants = {}, [], [], {}
        for item in observations:
            row, meta = item['row'], item['meta']
            ids = [dictionary.setdefault(row[name], len(dictionary)) for name in names]
            items.append(ids + [meta.get('visitId', ''), int(meta['lab']), meta['id']])
            extra = {k:v for k,v in meta.items() if k not in
                     ('id', 'document', 'locator', 'lab', 'revision', 'visitId')}
            extras.append(variants.setdefault(json.dumps(extra, sort_keys=True), len(variants)))
        prior = None
        if key == 'gut':
            earlier = fixture(key, before=True, expected=expected)
            prior, = (a for a, b in zip(earlier['results'], observations) if a != b)
        p['intake'] = dict(data, columns=names, values=list(dictionary), items=items, prior=prior,
                           extras=extras, extraValues=[json.loads(k) for k in variants])
    return output


def adapt(html, script, style, module, hosted=True):
    source = ROOT/'gallery'/'src'
    def read(filename):
        f = source/filename
        if not f.is_file() or f.resolve() != f:
            raise ValueError('Missing local gallery input')
        return f.read_text(encoding='utf-8')

    if hosted:
        # Only the hosted gallery changes; the distributed blank template
        # and its own built-in practices remain byte-for-byte reproducible.
        start = module.index('    const {values,columns,items,prior,extras,extraValues,...rest}=p.intake;')
        end = module.index('    const keys=new Set();', start)
        module = module[:start] + (ROOT/'scripts'/'hosted-intake.js').read_text('utf-8') + '\n' + module[end:]
    items = json.dumps(profiles(hosted), ensure_ascii=False, separators=(',', ':'))
    items = items.replace('<', r'\u003c').replace(chr(8232), r'\u2028').replace(chr(8233), r'\u2029')
    practice = module.replace('/*@@CASES@@*/ []', items)
    marker = 'const Client = (() => {'
    if script.count(marker) != 1 or '@@CASES@@' in practice:
        raise ValueError('Check the practice client template')
    prompt = json.dumps((ROOT/'PROMPT.txt').read_text('utf-8'),ensure_ascii=False).replace('<',r'\u003c')
    gallery_source = read('gallery.js')
    if hosted:
        old = 'Explore fictional examples here. To use your own records, download the blank viewer on a computer.'
        new = 'Explore the three fictional records enriched with our offline Python kit. To use your own records, download the blank viewer on a computer.'
        if gallery_source.count(old) != 1:
            raise ValueError('Expected one hosted introduction')
        gallery_source = gallery_source.replace(old, new)
        gallery_source = gallery_source.replace(
            'On GitHub, select Download raw file [the down arrow near the upper right of the file panel]. ',
            'The download is approximately 62 MB. ',
        ).replace(
            '/blob/main/offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html',
            '/releases/download/v1.0.0-rc.4.1/LongitudinalHealthVisualizer-v1.0.0-rc.4.html',
        ).replace(
            "class:'btn primary', target:'_blank'}, 'Download the blank viewer on GitHub ↗'",
            "class:'btn primary'}, 'Download the blank viewer (62 MB)'",
        )
        gallery_source = gallery_source.replace(
            '/blob/main/START-HERE.md',
            '/blob/example-03-tetralogy-of-fallot/docs/rehearse.md',
        ).replace('Read the Version 1 guide', 'Read the guide and Python examples')
    gallery = ('/*LHV-SAMPLES-BEGIN*/\nconst SamplePage = Object.freeze({hosted:' +
               json.dumps(hosted) + ',prompt:' + prompt + '});\n' + gallery_source +
               '\n;\n' + practice + '\n;\n/*LHV-SAMPLES-END*/')
    script = script.replace(marker, gallery + marker)
    art = ''.join('<template id="art-'+k+'">'+read(k+'.svg')+'</template>' for k in CASES)
    if hosted:
        # Keep the public introduction identical to the opening README quote.
        quote = (ROOT/'README.md').read_text('utf-8').split('\n\n', 2)[1]
        if not quote.startswith('> ') or '\n' in quote:
            raise ValueError('Expected one opening README statement')
        notice = '<p class="project-notice">' + escape(quote[2:]) + '</p>'
        style += """
.project-notice {
  margin: 1.15rem 0 0; padding: .85rem 1.15rem;
  background: var(--faint); color: var(--ink); border-inline-start: 3px solid var(--teal);
  font-size: .98rem; line-height: 1.55; text-wrap: pretty;
}
main:has(#welcome[hidden]) .project-notice { display: none; }
"""
        html = html[:html.index('<div id="welcome">')] + notice + '<div id="welcome"></div>\n    ' + html[html.index('<div id="dashboard"'):]
        html = html.replace('<title>Longitudinal Health Visualizer</title>', '<title>Practice gallery · Fictional records</title>')
        html = html.replace('Works offline', 'Fictional examples').replace('About this tool', 'About these examples')
    html = html.replace('<div id="welcome">', art+'<div id="welcome">')
    return html, script, style + '\n' + read('gallery.css')
