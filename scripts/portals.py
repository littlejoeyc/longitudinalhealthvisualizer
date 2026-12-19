# SPDX-License-Identifier: 0BSD
"""Generate the short and detailed portal guides from reviewed local data."""
import argparse
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BEGIN = '## Find your portal'
END = '## Get a copy another way'


def source_link(item):
    prefix = {'vendor': 'Vendor', 'practice': 'Practice'}[item['type']]
    return f"[{prefix} · {item['label']}]({item['url']})"


def file_path(name):
    path = ROOT / name
    if path.is_symlink() or path.resolve() != path:
        raise ValueError('Expected a regular local path')
    return path


def load():
    data = json.loads(file_path('resources/portals.json').read_text(encoding='utf-8'))
    routes = data['routes']
    if data['schema'] != 1 or [r['id'] for r in routes] != list(range(1, 11)):
        raise ValueError('Check the portal schema and route numbers')
    urls = [data['selection']['url'], data['help']]
    for r in routes:
        if r['liveTested'] is not False or not r['sources'] or r['reviewed'] != data['reviewed']:
            raise ValueError('Review evidence and scope for every portal')
        urls.extend(s['url'] for s in r['sources'])
    for url in urls:
        parts = urlsplit(url)
        if (parts.scheme != 'https' or not parts.hostname or parts.username or parts.password
                or parts.query or any(c in url for c in '()<> \n\r\t')):
            raise ValueError('Expected a public reference link')
    return data


def short_guide(data):
    guide = file_path('START-HERE.md').read_text(encoding='utf-8')
    if guide.count(BEGIN) != 1 or guide.count(END) != 1 or guide.index(BEGIN) >= guide.index(END):
        raise ValueError('Missing or ambiguous portal headings')
    reviewed = date.fromisoformat(data['reviewed'])
    months = 'January February March April May June July August September October November December'.split()
    checked = f'{months[reviewed.month-1]} {reviewed.day}, {reviewed.year}'
    paragraphs = [
        f'**I’m not sure.** Look for the app name or the practice’s portal name. When unsure, ask the office which system it uses. These examples come from public guides reviewed {checked}. We did not test live accounts. Local menus can differ.'
    ]
    paragraphs.append('**Choose the right file.** Supported FHIR R4 JSON and prepared packages open under **EHR files**. For the viewer’s CSV template use the results CSV option. A trusted local helper can prepare supported CDA XML, XDM ZIP or HL7 ORU files. Read a PDF or photo alongside the viewer and enter only clear results manually. Do not rename a file to change its format.')
    for route in data['routes']:
        links = []
        for source in route['sources']:
            if source['type'] == 'practice':
                label = 'Practice example'
                if route['id'] == 3:
                    label = 'App example' if 'app' in source['label'] else 'Web example'
            elif route['id'] == 7:
                label = 'Closure notice'
            elif links:
                continue
            else:
                label = 'Vendor guide'
            links.append(f"[{label}]({source['url']})")
        paragraphs.append(f"**{route['id']}. {route['name']}** {route['short']} " + ' · '.join(links))
    return guide.split(BEGIN)[0] + BEGIN + '\n\n' + '\n\n'.join(paragraphs) + '\n\n' + END + guide.split(END)[1]


def long_guide(data):
    lines = [
        '# Download a copy of your records',
        f"{data['release']} · Public instructions reviewed {data['reviewed']} · No live accounts tested",
        'Use your provider’s usual app or website. The links below lead to public help outside the viewer. Sign in privately, check the organization and choose the correct person. If you need proxy access, ask the practice how to set it up.',
        '**I’m not sure.** Match the name in the app or on the portal. If the practice uses its own name, ask the office which guide applies. Similar names can lead to different systems.',
        'Choose a copy for yourself. If an address, recipient or transfer appears, back out. A menu called Send may contain a download option. Use it only if the next action clearly saves a local copy. Choose a private destination and check whether it syncs elsewhere.',
        'For an assistant, this guide grants no access to a portal or file. Give one instruction at a time. Ask only for menu labels. Never request a login, code, screenshot, passphrase, invitation or private link. Leave sign-in, requests and sending to the person. Stop after two unsuccessful attempts and refer them to official help.',
        '**Choose the right file.** Supported FHIR R4 JSON and prepared packages open under **EHR files**. For the viewer’s CSV template use the results CSV option. A trusted local helper can prepare supported CDA XML, XDM ZIP or HL7 ORU files. Read a PDF or photo alongside the viewer and enter only clear results manually. Do not rename a file to change its format.',
        '## Find the name you see',
        '\n'.join(f"- **{r['id']}** · {r['name']}" for r in data['routes']),
        'Labels and file formats can vary by practice, version and access level. A practice example describes one installation. Where an app step is unclear, try the provider’s browser portal. A missing item can still be pending, restricted or held elsewhere.'
    ]
    for r in data['routes']:
        links = ' · '.join(source_link(s) for s in r['sources'])
        if any(s['evidence'] == 'indexed public text' for s in r['sources']):
            names = ', '.join(s['label'] for s in r['sources'] if s['evidence'] == 'indexed public text')
            links += f'\n\nWe could only review indexed public text for {names}. The link may have changed.'
        lines.extend([
            f"## {r['id']}. {r['name']}",
            r['prerequisite'],
            f"**In the app** · {r['app']}",
            f"**In a browser** · {r['browser']} {r['next']}",
            f"**What to expect** · {r['expected']}",
            f"**File options** · {' · '.join(r['formats'])}",
            f"**Still waiting?** {r['pending']}",
            f"**When to stop** · {r['stop']} {r['fallback']}",
            links
        ])
    lines.extend([
        '## If you need another route',
        'Ask for the records that answer your question. For trends, request dated values, units, reference intervals and corrections. For a transfer, ask about discharge summaries, reports and pending tests. A medication order alone cannot show which doses were given.',
        'Check the person, dates, delivery method, destination, forms and costs before submitting a request yourself. Look for a confirmation and check its status before trying again. For a link that expired, use the provider’s official channel to request a fresh copy.',
        '> Please send me a copy of [records] for [dates] through your secure portal. Please include any corrections. If available, I would like a readable copy and a file for software. Please let me know about fees or forms first.',
        'Keep the original in a private folder for one person. Check the actual dates and any gaps. For paper, photos or unsupported files, enter one clearly readable result at a time. Keep uncertain dates or recollections in notes. See [supported imports](imports.md).',
        '## How we chose the routes',
        f"The [US office-based physician survey]({data['selection']['url']}) lists ten named developers in Appendix Table 2 for 2024. It measures physicians’ primary systems. It cannot tell us which portals families use or whether a practice enables a feature. See the [federal guide to requesting records]({data['help']}).",
        'See the [structured index](../resources/portals.json) for alternate names and source evidence. The instructions are original. The linked guides and marks belong to their publishers. No endorsement is implied.'
    ])
    return '\n\n'.join(lines) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true', help='fail on any difference')
    mode.add_argument('--write', action='store_true', help='refresh both portal guides')
    args = parser.parse_args()
    data = load()
    outputs = {'START-HERE.md': short_guide(data), 'docs/portals.md': long_guide(data)}
    for name, content in outputs.items():
        path = file_path(name)
        if args.write:
            path.write_bytes(content.encode('utf-8'))
        elif not path.is_file() or path.read_bytes() != content.encode('utf-8'):
            raise SystemExit('Portal text needs review in ' + name)


if __name__ == '__main__':
    main()
