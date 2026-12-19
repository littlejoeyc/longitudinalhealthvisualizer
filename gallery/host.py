# SPDX-License-Identifier: 0BSD
"""Stage or verify the two public Cloudflare Pages files. No network access."""
import argparse
import base64
import hashlib
from pathlib import Path
import re

from build import collect, profile
from compiler import render
from pack import CASES, HTML, reviewed

REPOSITORY = 'https://github.com/littlejoeyc/longitudinalhealthvisualizer'


def public_files():
    # Only the checked, read-only fictional gallery can become the site.
    page = reviewed()[HTML]
    if page != render([profile(collect(key)) for key in CASES]):
        raise ValueError('Gallery differs from a fresh build. Run build.py before staging.')
    html = page.decode('utf-8')
    head, code = html.split('<script>')
    code, _ = code.split('</script>')
    digest = base64.b64encode(hashlib.sha256(code.encode('utf-8')).digest()).decode('ascii')
    policy = ("default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" + digest +
              "'; img-src data: blob:; connect-src 'none'; form-action 'none'; "
              "base-uri 'none'; object-src 'none'; frame-src 'none'")
    assert re.findall('<meta http-equiv="Content-Security-Policy" content="([^"]+)">', head) == [policy]
    assert 'frame-ancestors' not in head
    assert '<title>Timeline gallery</title>' in head
    assert code.count("href:'" + REPOSITORY + "', rel:'noreferrer'") == 1
    assert html.count(REPOSITORY) == 2  # Single link and the plain-text starter message.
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
    files = public_files()
    if dest.is_symlink():
        raise ValueError('Use a dedicated directory, without symlinks.')
    if not check:
        dest.mkdir(exist_ok=True)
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
    if not __debug__:
        raise SystemExit('Run with assertions enabled.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify existing files without writing')
    parser.add_argument('directory', type=Path, help='dedicated deployment directory')
    args = parser.parse_args()
    stage(args.directory, args.check)
