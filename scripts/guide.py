# SPDX-License-Identifier: 0BSD
"""Render the kit's short guide. Only numbered in-page links are active."""
import base64
import hashlib
from html import escape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = 'START-HERE.html'

STYLE = """
:root {
  color-scheme: light dark;
  --paper:#fbfaf4; --surface:#fffefa; --ink:#163b36; --sub:#4f6862;
  --accent:#086859; --tint:#e2f1e8; --line:#c8dad1; --mark:#ac461e;
  --display:"Iowan Old Style",Palatino,Georgia,serif;
}
@media (prefers-color-scheme:dark) {
  :root {
    --paper:#102824; --surface:#143430; --ink:#f3f6ed; --sub:#bdd2ca;
    --accent:#86e3cd; --tint:#1a4840; --line:#42625c; --mark:#ffb086;
  }
}
* { box-sizing:border-box }
body {
  color:var(--ink); background:var(--paper); margin:0;
  font:1rem/1.6 system-ui,sans-serif; overflow-wrap:anywhere;
}
a { color:var(--accent); text-underline-offset:.2em }
:focus-visible { outline:3px solid var(--mark); outline-offset:3px }
a:hover, summary:hover { color:var(--mark) }
.frame { width:min(69rem,91%); margin:auto }
header { padding:clamp(1.2rem,4vw,3.2rem) 0 1.7rem; border-bottom:1px solid var(--line) }
.brand { display:flex; gap:.7rem; align-items:center; font-weight:650; color:var(--accent) }
.brand::before { content:""; width:1.15rem; height:1.15rem; flex:none; border-radius:80% 0; background:currentColor }
h1 { font:500 clamp(2.2rem,5vw,3.85rem)/1.04 var(--display); letter-spacing:-.04em; margin:.37em 0 }
h1, h2 { text-wrap:pretty }
header p { max-width:67ch; font-size:1.04rem; margin:0 }
header small { color:var(--sub); display:block; margin-top:.8rem }
.layout { display:grid; grid-template-columns:16rem minmax(0,1fr); gap:clamp(1.8rem,5vw,4.8rem) }
aside { position:sticky; top:1rem; align-self:start; margin-top:1.65rem; max-height:92vh; overflow:auto }
aside nav { padding:.45rem }
aside a { display:block; padding:.47rem 0; font-weight:560; font-size:.89rem; text-decoration:none }
aside a:hover { text-decoration:underline }
strong { font-weight:670 }
.label { font-size:.76rem; color:var(--sub); font-weight:720; text-transform:uppercase; letter-spacing:.09em }
.jump { display:none }
section { padding:2.1rem 0; border-bottom:1px solid var(--line) }
section:target h2 { color:var(--accent) }
section > :last-child { margin-bottom:0 }
h2 { margin:0 0 .6em; font-size:clamp(1.35rem,3vw,1.65rem); line-height:1.2; letter-spacing:-.03em }
p, ul, ol { margin:.9em 0 }
ul, ol { padding-inline-start:1.45rem }
li+li { margin-top:.72em }
li::marker { font-weight:650; color:var(--accent) }
blockquote, .prompt {
  margin:1rem 0; background:var(--tint); padding:clamp(.9rem,2.5vw,1.6rem); border-radius:1rem;
}
blockquote { font-family:var(--display); font-size:1.2rem }
blockquote { -webkit-user-select:all; user-select:all }
.prompt label { display:block; color:var(--accent); font-weight:700 }
.prompt p { font-size:.93rem; margin:.25rem 0 .75rem }
.prompt textarea {
  display:block; width:100%; height:14rem; min-height:6rem; resize:vertical;
  font:inherit; color:var(--ink); background:var(--surface); padding:.7rem .85rem;
  border:1px solid var(--sub); border-radius:.5rem; overflow-wrap:anywhere;
}
code { font-size:.91em; white-space:normal; overflow-wrap:anywhere }
details { background:var(--surface); border:1px solid var(--line); border-radius:.7rem; margin:.5rem 0 }
summary { padding:.83rem 1rem; color:var(--accent); cursor:pointer; font-weight:635; line-height:1.35 }
details[open] > summary { padding-bottom:.35rem }
details p { padding:0 1rem; margin:.5rem 0 1rem }
.sources { font-size:.9rem; color:var(--sub); padding:0 1rem 1rem }
.sources code { display:block; margin:.17rem 0 .5rem }
footer { padding:1.5rem 0 2rem; font-size:.93rem }
@media (max-width:52rem) {
  .layout { display:block }
  aside { display:none }
  .jump { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); margin-top:1rem; gap:.45rem }
  .jump a {
    background:var(--surface); display:flex; align-items:center; justify-content:center;
    font-size:.89rem; font-weight:625; border:1px solid var(--line); padding:.58rem .32rem;
    border-radius:.7rem; text-align:center; text-decoration:none; min-height:2.8rem;
  }
  header { padding-bottom:1rem }
  header p { font-size:1rem }
  section { padding:1.6rem 0 }
}
@media print {
  :root { color-scheme:light }
  body { color:black; background:white; font-size:10pt }
  .jump, aside, footer { display:none }
  .layout { display:block }
  header, section { padding:1em 0 }
  .prompt, blockquote { padding:0; background:white }
  .prompt { break-inside:avoid }
  .prompt p { display:none }
  .prompt textarea { height:auto; border:0; padding:0; color:black; background:white; resize:none }
  h1, h2, summary { break-after:avoid }
  details { break-inside:avoid }
  details::details-content { content-visibility:visible }
  details > :not(summary) { display:block !important }
}
"""

# Support only the markup used in START-HERE.md. Never put source text into
# attributes or create external links, even if the input looks like HTML.
LINK = re.compile(r'\[([^\]\n]+)\]\(([^)\n]+)\)')
TOKEN = re.compile(r'\*\*([^*\n]+)\*\*|`([^`\n]+)`|' + LINK.pattern)
PORTAL = re.compile(r'\*\*(\d+)\. ([^*\n]+)\*\* (.+)')


def source(name):
    path = ROOT / name
    if path.is_symlink() or path.resolve() != path or not path.is_file():
        raise ValueError('Expected a regular guide file')
    return path.read_text(encoding='utf-8')


def inline(text):
    parts = []
    index = 0
    for m in TOKEN.finditer(text):
        parts.append(escape(text[index:m.start()]))
        strong, code, label, path = m.groups()
        if strong:
            parts.append('<strong>' + escape(strong) + '</strong>')
        elif code:
            parts.append('<code>' + escape(code) + '</code>')
        else:
            parts.append(escape(label) + ' (<code>' + escape(path) + '</code>)')
        index = m.end()
    parts.append(escape(text[index:]))
    return ''.join(parts)


def block(text, prompt):
    if text == '```text\n' + prompt + '```':
        # Native read-only selection works offline with no script or clipboard permission.
        rows = len(prompt.splitlines()) + 2
        return ('<div class="prompt"><label for="ai-prompt">Message for your AI</label>'
                '<p id="copy-help">Click inside the box. Press Ctrl+A, then Ctrl+C. '
                'On a Mac, use ⌘A, then ⌘C. On a touch screen, press and hold, '
                'then choose Select All and Copy.</p>'
                f'<textarea id="ai-prompt" aria-describedby="copy-help" readonly rows="{rows}" '
                'spellcheck="false" translate="no">' + escape(prompt) + '</textarea></div>')
    match = PORTAL.fullmatch(text)
    if match:
        number, name, body = match.groups()
        labels = LINK.findall(body)
        sources = ''.join(f'<strong>{escape(label)}</strong><code>{escape(url)}</code>'
                          for label, url in labels)
        route = LINK.sub('', body).rstrip(' ·')
        return (f'<details><summary>{escape(number)}. {escape(name)}</summary>'
                f'<p>{inline(route)}</p><div class="sources">{sources}</div></details>')
    if text.startswith('### '):
        return '<h3>' + escape(text[4:]) + '</h3>'
    if text.startswith('> '):
        return '<blockquote>' + inline(text[2:]) + '</blockquote>'
    for tag, prefix in [('ul', r'- '), ('ol', r'\d+\. ')]:
        if re.match(prefix, text):
            items = ''.join('<li>' + inline(re.sub(prefix, '', row, count=1)) + '</li>'
                            for row in text.splitlines())
            return f'<{tag}>{items}</{tag}>'
    return '<p>' + inline(text) + '</p>'


def render():
    guide, prompt = source('START-HERE.md'), source('PROMPT.txt')
    fence = '```text\n' + prompt + '```'
    if not prompt.strip() or guide.count(fence) != 1 or guide.count('```') != 2:
        raise ValueError('Check the guide and prompt together')
    # Protect the prompt's line breaks while parsing ordinary paragraphs.
    marker = '\x00'
    if marker in guide:
        raise ValueError('Unexpected guide input')
    # In the extracted kit the matching viewer is already beside this guide.
    start = guide.index('### Step 1 — Download the viewer')
    end = guide.index('### Step 2 — Open the viewer', start)
    filename = re.search(r'\(offline/(LongitudinalHealthVisualizer-v[0-9]+[.][0-9]+[.][0-9]+(?:-(?:preview|rc)[.][0-9]+)?[.]html)\)',guide[start:end])
    if not filename:
        raise ValueError('Missing viewer download in the guide')
    guide = (guide[:start] + '### Step 1 — Find the viewer\n\n'
             'If you extracted the complete kit, the blank viewer is next to this guide. '
             'If you downloaded the repository ZIP, look in the offline folder. '
             'The filename is `' + filename[1] + '`. If you only have this guide, '
             'open the project on GitHub and choose Get the blank template → Download raw file.\n\n'
             + guide[end:])
    intro, *parts = guide.replace(fence, marker).split('\n## ')
    title, subtitle, intro_text = intro.strip().split('\n\n', 2)
    brand, version = subtitle.split(' · ', 1)
    title = escape(title.removeprefix('# '))
    sections = []
    links = {}
    for i, part in enumerate(parts, 1):
        heading, body = part.strip().split('\n\n', 1)
        anchor = 'guide-' + str(i)
        links[heading] = anchor
        content = '\n'.join(block(fence if t == marker else t, prompt) for t in body.split('\n\n'))
        sections.append(f'<section id="{anchor}"><h2>{escape(heading)}</h2>{content}</section>')
    if len(links) != len(parts):
        raise ValueError('Duplicate heading')
    nav = ''.join(f'<a href="#{anchor}">{escape(name)}</a>' for name, anchor in links.items())
    shortcuts = [('Download and open the blank viewer', 'Open the viewer'), ('Save, reopen and update', 'Return to a file'),
                 ('Read a chart', 'Read a chart'), ('Find your portal', 'Portal guide'),
                 ('Check what came through', 'Check records'), ('Copy the AI prompt', 'AI prompt')]
    jump = ''.join(f'<a href="#{links[key]}">{label}</a>' for key, label in shortcuts)
    digest = base64.b64encode(hashlib.sha256(STYLE.encode('utf-8')).digest()).decode('ascii')
    policy = ("default-src 'none'; script-src 'none'; object-src 'none'; connect-src 'none'; "
              "base-uri 'none'; form-action 'none'; frame-src 'none'; style-src 'sha256-" + digest + "'")
    html = f"""<!doctype html>
<html lang="en-US"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no,email=no,address=no,date=no,url=no">
<title>{title} · {escape(brand)}</title>
<style>{STYLE}</style>
</head><body id="top"><div class="frame">
<header><div class="brand">{escape(brand)}</div>
<h1>{title}</h1><p>{inline(intro_text)}</p><small>{escape(version)}</small>
<nav class="jump" aria-label="Shortcuts">{jump}</nav></header>
<div class="layout">
<aside><nav aria-label="In this guide"><div class="label">In this guide</div>{nav}</nav></aside>
<main>{''.join(sections)}<footer><a href="#top">Back to the top</a></footer></main>
</div></div></body></html>
"""
    return html.encode('utf-8')
