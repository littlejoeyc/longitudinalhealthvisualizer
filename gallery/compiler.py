# SPDX-License-Identifier: 0BSD
"""Build the fictional site from a fixed subset of the same viewer source."""
import base64, hashlib, json, re
from pathlib import Path
from generator.course import KEYS
ROOT=Path(__file__).resolve().parent
FIELDS=list(KEYS)+['_visit','_lab']
def read(f):
    p=ROOT/f
    assert p.is_file() and not p.is_symlink() and ROOT in p.resolve().parents
    return p.read_text('utf-8')
def dump(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace(chr(8232),'\\u2028').replace(chr(8233),'\\u2029')
def between(s,left,right):
    i=s.index(left)
    return s[i:s.index(right,i+len(left))]
def ui():
    a=read('shared/app.js')
    def section(u,v):return between(a,'  '+u,'  '+v)
    helpers='\n'.join([
        section('const byId','const demoAlias'),
        'let busy=false,timer,generation=0;',
        section('function el(', 'const alias ='),
        section('const when =', 'function form('),
        section('function download(', 'async function readFile('),
        section('function summaryOf(', 'function review('),
        section('const selections =','function renderHeader('),
        section('function tour(', 'function methods(')
    ])
    helpers=helpers.replace('function groupRows()', 'function computeGroups()')
    helpers=helpers.replace(between(helpers,'    function newQuestion()', '    if (!picked.size'), '')
    helpers=re.sub("!demo && button\\('Add a visit question', newQuestion, '[a-z]+'\\), ", '',helpers)
    helpers=helpers.replace("Vault.report(rows,", "Vault.report(rows.map(publicRow),")
    helpers=helpers.replace("      summaryOf(row),\n      previous ?", """      summaryOf(row),
      line('Age at collection · '+ageAt(row.date)+' · '+Catalog.group(row)),
      row._visit && button('Open linked encounter',()=>noteDetail(data.notes.find(n=>n.id===row._visit)),'small'),
      previous ?""")
    helpers=helpers.replace('Selections clear on lock. Visit-only questions also clear when you change the record. Save lasting questions in Clinical Notes.', 'Selections clear when you return to the gallery, restart this example or close the file.')
    helpers=helpers.replace('Record notes','Example notes')
    helpers=helpers.replace('This HTML file is unencrypted. Review notes and source details for names or identifying information. Keep the download private.',
                            'This fictional visit brief is unencrypted. Copies may remain on your device, in synced folders or at the printer.')
    helpers=helpers.replace('This unencrypted copy includes the details below. The record alias field, private result comments and history are omitted. Check selected text for identifying details.',
                            'Print brief downloads an unencrypted HTML file with the fictional results and notes you select below.')
    return helpers + "\n  function publicRow({_visit,_lab,...r}){return r;}\n"
def modules():
    intake=read('shared/import.js').split('  function checkedBatch(')[0]+"  return {row,calendar,stage};\n})();"
    vault=read('shared/vault.js')
    vault=vault.split('  function focus(')[0]+between(vault,'  const entities =','  return Object.freeze(')+"  return {report,newId};\n})();"
    catalog=read('shared/catalog.js').split('  function demo()')[0]+"  return {group,search,groups,available};\n})();"
    care=read('shared/care.js').split('  function edit(')[0]+"  return {view,checkReview};\n})();"
    return [intake,vault,catalog,read('shared/chart.js'),read('shared/plot.js'),read('shared/analysis.js'),read('shared/trends.js'),read('shared/notebook.js'),care,read('src/gallery.js'),read('src/journey.js')]
def render(profiles):
    app=read('src/showcase.js')
    for marker,value in [
        ('/*@@HELPERS@@*/',ui()),
        ('/*@@FIELDS@@*/ []',dump(FIELDS)),
        ("/*@@PROMPT@@*/ ''",dump(read('shared/PROMPT.txt'))),
        ('/*@@PACKED@@*/ []',dump(profiles)),
    ]:
        assert app.count(marker)==1, marker
        app=app.replace(marker,value)
    js="\n(()=>{\n'use strict';\n"+'\n;\n'.join(modules()+[app])+'\n})();\n'
    assert '</script' not in js.lower()
    digest=base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
    css='\n'.join(read('shared/'+f+'.css') for f in ['style','plot','analysis','trends','notebook','care'])
    css+='\n'+'\n'.join(read('src/'+f+'.css') for f in ['gallery','journey','showcase'])
    css='\n'.join(line for line in css.split('\n') if 'type="file"' not in line)
    shell=read('shared/index.html')
    shell=re.sub('<title>.*?</title>','<title>Timeline gallery</title>',shell)
    art=''.join('<template id="art-'+k+'">'+read('src/'+k+'.svg')+'</template>' for k in ('gut','move','heart'))
    shell=shell.replace(between(shell,'    <div id="welcome">','    <div id="dashboard"'),'    '+art+'<div id="welcome"></div>\n')
    shell=shell.replace('About this tool','Get the starter prompt').replace('v0.1.0-rc.2','v0.1.0')
    shell=shell.replace('Works offline','Fictional demo').replace('to use this offline file','to explore these examples')
    shell=shell.replace('For organizing records. Ask your care team about medical decisions.','All examples are fictional. Keep personal information out of this gallery.')
    shell=shell.replace("script-src 'unsafe-inline'", "script-src 'sha256-"+digest+"'").replace('<meta charset="utf-8">','<meta charset="utf-8">\n  <meta http-equiv="x-dns-prefetch-control" content="off">')
    page=shell.replace('@@STYLE@@',css).replace('@@SCRIPT@@',js)
    assert page.split('<script>')[1].split('</script>')[0]==js and '@@' not in page
    assert page.count('<meta name="referrer" content="no-referrer">')==1
    assert 'v0.1.0' in page and not re.search(r'v0\.1\.0-rc|release candidate|unpublished',page,re.I)
    assert 'Copies may remain on your device, in synced folders or at the printer.' in js
    bad=re.search(r'XMLHttpRequest|WebSocket|sendBeacon|FileReader|localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\s*\(|\.innerHTML\s*=|https?://localhost|file://|serviceWorker|type=.file.',page,re.I)
    if bad: raise ValueError(page[bad.start()-30:bad.end()+50])
    return page.encode()
