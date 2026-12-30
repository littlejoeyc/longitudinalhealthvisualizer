# SPDX-License-Identifier: 0BSD
"""Verify the shipped reference data or reproduce it offline from public inputs."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile

import build

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'resources/enrichment-inputs.json'
EXPECTED = {'labs.b64': build.LAB_SHA, 'conditions.b64': build.DX_SHA,
            'rxnames.b64': build.RX_SHA, 'clinical.json': build.CLINICAL_SHA}
COMPILERS = ('provider', 'device', 'lab', 'condition', 'rx', 'clinical')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def manifest():
    data = json.loads(MANIFEST.read_bytes())
    require(data['schema'] == 1 and data['viewer'] == build.VERSION, 'Unknown input catalog')
    inputs = data['inputs']
    require(len(inputs) == data['input_count'] == 141, 'Incomplete input list')
    require(sum(r['bytes'] for r in inputs) == data['input_bytes'], 'Input size mismatch')
    require({k: r['sha256'] for k, r in data['outputs'].items()} == EXPECTED, 'Output pins differ')
    seen = set()
    for row in inputs:
        name = row['path']
        require(re.fullmatch(r'[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)?', name)
                and all(x not in ('.', '..') for x in name.split('/'))
                and name.casefold() not in seen, 'Invalid or duplicate relative name')
        seen.add(name.casefold())
        require(re.fullmatch(r'[a-f0-9]{64}', row['sha256']) and row['bytes'] > 0
                and row['url'].startswith('https://') and row['source'] and row['edition']
                and row['how'], 'Invalid entry for ' + name)
    return data


def matches(path, record):
    if path.is_symlink() or not path.is_file() or path.stat().st_size != record['bytes']:
        return False
    with path.open('rb') as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1048576), b''):
            digest.update(block)
    return digest.hexdigest() == record['sha256']


def check_outputs(folder, data):
    for name, spec in data['outputs'].items():
        require(matches(folder / name, spec), 'Output differs from the reviewed snapshot: ' + name)
        print(name, spec['sha256'], flush=True)


def check_inputs(folder, data, stage=None):
    errors = []
    for row in data['inputs']:
        name = row['path']
        source = folder / PurePosixPath(name)
        if source.is_symlink() or source.parent.is_symlink() or not source.is_file():
            errors.append('Missing or linked: ' + name)
            continue
        if source.stat().st_size != row['bytes']:
            errors.append('Different size: ' + name)
            continue
        if stage is not None:
            target = stage / name
            target.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(source, target)
            source = target
        if not matches(source, row):
            errors.append('Different SHA-256: ' + name)
    require(not errors, '\n'.join(errors) + '\nUse the matching editions listed in the input catalog.')
    print('Verified', len(data['inputs']), 'input files.', flush=True)


def outside(path):
    path = path.resolve()
    require(path != ROOT and ROOT not in path.parents, 'Keep inputs and outputs outside this checkout.')
    return path


def reproduce(folder, destination, data):
    out = outside(destination)
    require(not destination.is_symlink() and not out.exists(), 'Choose a new output folder.')
    require(out.parent.is_dir(), 'Create the output parent directory first.')
    require(folder != out and folder not in out.parents, 'Use a separate output location.')
    # Only verified copies can reach a compiler. Stale intermediates are never read.
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        work = Path(tmp)
        inputs, scripts, result = work / 'inputs', work / 'scripts', work / 'resources'
        scripts.mkdir()
        result.mkdir()
        check_inputs(folder, data, inputs)
        for name in COMPILERS:
            compiler = name + '_index.py'
            shutil.copyfile(ROOT / 'scripts' / compiler, scripts / compiler)
        refs = inputs / 'refs'
        tasks = [
            ('provider', refs / 'npi.zip', refs / 'provider'),
            ('device', refs / 'udi.zip', refs / 'devices'),
            ('lab', inputs / 'labs'), ('condition', inputs / 'dx'), ('rx', inputs),
            ('clinical', refs, inputs / 'genbench', result / 'clinical.json'),
        ]
        for task, *args in tasks:
            print('Building', task, flush=True)
            subprocess.run([sys.executable, '-E', '-s', '-B', '-X', 'utf8',
                            scripts / (task + '_index.py'), *args], cwd=work, check=True)
        check_outputs(result, data)
        require(not out.exists(), 'Output destination already exists.')
        result.rename(out)
    print('All four rebuilt files match the viewer pins.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check-bundled', action='store_true', help='Verify all four supplied files')
    mode.add_argument('--check-inputs', type=Path, metavar='DIR', help='Audit original downloads only')
    mode.add_argument('--inputs', type=Path, metavar='DIR', help='Rebuild from checked offline inputs')
    parser.add_argument('--output', type=Path, help='New external folder for a complete rebuild')
    args = parser.parse_args()
    if bool(args.inputs) != bool(args.output):
        parser.error('Use --inputs and --output together.')
    data = manifest()
    if args.check_bundled:
        check_outputs(ROOT / 'resources', data)
    elif args.check_inputs:
        check_inputs(outside(args.check_inputs), data)
    else:
        reproduce(outside(args.inputs), args.output, data)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
