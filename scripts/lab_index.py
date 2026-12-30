# SPDX-License-Identifier: 0BSD
"""Build the read-only laboratory search data from public LOINC 2.83 inputs."""
import base64
import collections
import csv
import gzip
import hashlib
from pathlib import Path
import re
import sys
import zlib
import struct

PINS = {
    'Loinc.csv':'ff6748e3030710af59f5892f1e69b7ae75a35d8c573a329194bf35179dfa7118',
    'LoincTableCore.csv':'7d267bad9820cf439964b1ac59ec19bb9e0e801977236d653c7799da860f5c3e',
    'panels.gz':'0cfbbb4e091ce24da2a4be4fe27a131522675f385acd74ac437c43b8db6b9546'
}
FIELDS='LOINC_NUM LONG_COMMON_NAME SHORTNAME COMPONENT PROPERTY TIME_ASPCT SYSTEM SCALE_TYP METHOD_TYP CLASS STATUS EXAMPLE_UCUM_UNITS EXAMPLE_UNITS ORDER_OBS PanelType DisplayName RELATEDNAMES2 UNITSREQUIRED VersionFirstReleased VersionLastChanged'.split()
# Project browsing hints only. Never infer a treating specialist or a diagnosis.
BROWSE={
    'MICRO':'Microbiology · Infectious disease','ALLERGY':'Allergy and immunology',
    'DRUG/TOX':'Clinical pharmacy · Toxicology','DRUGDOSE':'Clinical pharmacy',
    'HEM/BC':'Hematology','SERO':'Serology · Immunology','COAG':'Hematology',
    'ABXBACT':'Microbiology · Infectious disease','UA':'Urinalysis · Nephrology · Urology',
    'HLA':'Transplant immunology','BLDBK':'Transfusion medicine','PATH':'Pathology',
    'FERT':'Reproductive medicine','MOLPATH':'Molecular pathology · Genetics',
    'CELLMARK':'Cell markers · Immunology','CYTO':'Cytology · Pathology',
    'CHEM':'Clinical chemistry'
}

def verified(folder):
    for name,expected in PINS.items():
        if hashlib.sha256((folder/name).read_bytes()).hexdigest()!=expected:raise ValueError(name)
    def read(name):
        with (folder/name).open(newline='',encoding='utf-8-sig') as f:
            return {r['LOINC_NUM']:r for r in csv.DictReader(f)}
    table=read('Loinc.csv')
    core=read('LoincTableCore.csv')
    if len(core)!=112405 or table.keys()!=core.keys():raise ValueError('Release count')
    for code,row in core.items():
        if any(table[code][k]!=v for k,v in row.items()):raise ValueError('Core field mismatch')
    return {k:r for k,r in table.items() if r['CLASSTYPE']=='1' and
            not r['EXTERNAL_COPYRIGHT_NOTICE'] and not r['EXTERNAL_COPYRIGHT_LINK']}

def build(folder):
    labs=verified(folder)
    if len(labs)!=69641:raise ValueError('Lab population')
    nodes=collections.defaultdict(dict)
    with gzip.open(folder/'panels.gz','rt') as feed:
        for line in feed:
            m=re.match(r'<urn:uuid:([^>]+)> <[^>]+#annotated(Source|Target)> <http://loinc.org/rdf/([0-9-]+)>',line)
            if m:nodes[m[1]][m[2]]=m[3]
    if len(nodes)!=32774:raise ValueError('Panel graph')
    parents=collections.defaultdict(set)
    for pair in nodes.values():
        p,c=pair['Source'],pair['Target']
        if p in labs and c in labs and c!=p:parents[c].add(p)
    def panel_names(ids):
        return ' | '.join(k+' '+labs[k]['LONG_COMMON_NAME'] for k in sorted(ids))
    def ancestors(k):
        seen={k}|parents.get(k,set())
        more=set()
        todo=list(seen)
        while todo:
            for parent in parents.get(todo.pop(),()):
                if parent not in seen:
                    seen.add(parent)
                    more.add(parent)
                    todo.append(parent)
        return more
    lines=['\t'.join(FIELDS+['ProjectBrowse','DirectPanels','OuterPanels'])]
    for k,v in sorted(labs.items(),key=lambda i:(i[1]['CLASS'],i[1]['COMPONENT'],i[1]['SYSTEM'],i[0])):
        group=BROWSE.get(v['CLASS'].removeprefix('PANEL.').split('.')[0],'')
        row=[v[f] for f in FIELDS]+[group,panel_names(parents.get(k,())),panel_names(ancestors(k))]
        if any(re.search(r'[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]',s) for s in row):raise ValueError(k)
        lines.append('\t'.join(row))
    raw=('\n'.join(lines)+'\n').encode()
    enc=zlib.compressobj(9,zlib.DEFLATED,-15)
    compressed=bytes.fromhex('1f8b08000000000002ff')+enc.compress(raw)+enc.flush()+struct.pack('<II',zlib.crc32(raw),len(raw))
    if gzip.decompress(compressed)!=raw:raise ValueError('Index round trip')
    result=base64.b64encode(compressed)
    print(len(labs),sum(map(len,parents.values())),len(parents),len(raw),len(result),hashlib.sha256(result).hexdigest())
    return result

if __name__=='__main__':
    (Path(__file__).resolve().parents[1]/'resources/labs.b64').write_bytes(build(Path(sys.argv[1])))
