# SPDX-License-Identifier: 0BSD
"""Stage or verify only the reviewed Practice-Gallery.html for Cloudflare Pages, offline."""
import argparse
import base64
import hashlib
from pathlib import Path
import re

import build

# Update only after reviewing the new practice build and testing its read-only UI.
REVIEWED_SHA256 = 'cfb8b233005ce252c9879373ac57ecd36f14bff53c4cdeebeceb9d895d28e031'
REPOSITORY = 'https://github.com/littlejoeyc/longitudinalhealthvisualizer'
NOTICE = 'https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC'


def public_files():
    # Never copy a release directory, the private viewer or the standalone gallery.
    page = build.render(gallery=True)
    if hashlib.sha256(page).hexdigest() != REVIEWED_SHA256:
        raise ValueError('Practice-Gallery.html differs from the reviewed build.')
    markup, code = page.decode('utf-8').split('<script>')
    code, _ = code.split('</script>')
    if ('<title>Practice gallery · Fictional records</title>' not in markup
            or re.findall(r'data-action="([^"]+)"', markup) != ['theme', 'about']
            or re.search(r'<(?:form|input|textarea)\b', markup, re.I)
            or 'mount.replaceChildren(Practice.home(' not in code
            or 'const SamplePage = Object.freeze({hosted:true,' not in code
            or 'const privateActions = galleryOnly || remoteCopy ? undefined' not in code
            or 'start(record,true,profile);' not in code):
        raise ValueError('Expected the fictional gallery in read-only mode.')
    links = re.findall(r"href:\s*'([^']+)',\s*rel:\s*'noreferrer'", code)
    if (code.count('Gallery.privacy(') != 1 or 'Cloudflare processes connection details' not in code
            or links != [REPOSITORY, NOTICE, REPOSITORY + '/releases/download/v1.0.0-rc.4.1/LongitudinalHealthVisualizer-v1.0.0-rc.4.html', REPOSITORY + '/blob/example-03-tetralogy-of-fallot/docs/rehearse.md', NOTICE]):
        raise ValueError('Expected the gallery privacy notice and reviewed no-referrer links.')

    digest = base64.b64encode(hashlib.sha256(code.encode('utf-8')).digest()).decode('ascii')
    policy = ("default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" + digest +
              "'; img-src data: blob:; connect-src 'none'; form-action 'none'; "
              "base-uri 'none'; object-src 'none'; frame-src 'none'")
    if re.findall('<meta http-equiv="Content-Security-Policy" content="([^"]+)">', markup) != [policy]:
        raise ValueError('Unexpected gallery content security policy.')
    headers = f"""/*
  Content-Security-Policy: {policy}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: geolocation=(), camera=(), microphone=()
  X-DNS-Prefetch-Control: off
  Cache-Control: no-cache, no-transform
"""
    return {'index.html': page, '_headers': headers.encode('ascii')}


def stage(dest, check):
    if dest.is_symlink() or dest.resolve().is_relative_to(build.ROOT):
        raise ValueError('Use a dedicated directory outside the source tree, without symlinks.')
    files = public_files()
    if not check:
        dest.mkdir(mode=0o700, exist_ok=True)
        if any(dest.iterdir()):
            raise ValueError('Use an empty directory or --check to verify an existing build.')
        for name, body in files.items():
            with (dest / name).open('xb') as stream:
                stream.write(body)
    if {p.name for p in dest.iterdir()} != set(files):
        raise ValueError('Only index.html and _headers belong in the deployment directory.')
    for name, body in files.items():
        path = dest / name
        if path.is_symlink() or not path.is_file() or path.stat().st_nlink != 1 or path.read_bytes() != body:
            raise ValueError('Unexpected deployment file: ' + name)
        print(hashlib.sha256(body).hexdigest(), name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify existing files without writing')
    parser.add_argument('directory', type=Path, help='dedicated deployment directory')
    args = parser.parse_args()
    stage(args.directory, args.check)
