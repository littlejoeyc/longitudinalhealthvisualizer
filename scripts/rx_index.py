# SPDX-License-Identifier: 0BSD
"""Offline compiler. Use only the public editions listed in docs/enrichment-review.md."""
import base64, collections, gzip, hashlib, json, re, sys, zipfile, zlib
import xml.etree.ElementTree as ET
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1]/'resources/rxnames.b64'
PINS = {
    'rx.zip':'aed29ece757239fb5fab943ae4ac779576b781c13631b497ad0f370885389487',
    'Core_MEDRT_XML.zip':'b02c7f44e812e79ed1a87b3e9eb1ab14bb934d987d4fac29751bb5e542c057b6',
    'drug-ndc-0001-of-0001.json.zip':'3283d43ec7f13f3a51787dd8e9ed80b1b46570a1cc104ac662026a7b4d313d29',
    '01022024.rrf':'237f975b13ec04fcfb1b2e8745d4bf9c7c74683577a0bf6b59d6b19437232da1',
    '01062025.rrf':'d38d041250eb8ed7b4a478f1397d0cf6380c7e5bc858f74adbae1ee66c02cdba',
    '01052026.rrf':'eb1bd58d49b2cd36cc901a0a696ef7d15b423c7f4bbfc498e3516f7a8a1559c3',
    '10052026.rrf':'555730c3ff2a981796dc5d649acc482e4685f7a31f7b0442941393ae50dd5209',
    '11022026.rrf':'2e5913f54ee24922c023889b44e38ae0ddab67a3b991ce0fa6b4e2649be755e0'
}

def lines(raw):
    for line in raw:
        if b'|RXNORM|' in line:
            yield line.decode().split('|')

def concepts(raw,aliases=None):
    names={}
    for a in lines(raw):
        if a[1]!='ENG' or a[11]!='RXNORM' or a[16]!='N':continue
        k,t,n=a[0],a[12],a[14]
        if t in ('SY','TMSY','PSN','ET'):
            if aliases is not None:aliases[k].add(n)
        else:
            if names.setdefault(k,(t,n))!=(t,n):raise ValueError('Ambiguous name')
    return names

def build(folder):
    for file,digest in PINS.items():
        if hashlib.sha256((folder/file).read_bytes()).hexdigest()!=digest:raise ValueError(file)
    sets=lambda:collections.defaultdict(set)
    aliases,rel,ndcs,epc,packages,atc,classes=map(lambda _:sets(),range(7))
    rows=[]
    def emit(*cols):
        if any(re.search(r'[\x00-\x1f]',v) for v in cols):raise ValueError('Control character')
        rows.append('\t'.join(cols))
    with zipfile.ZipFile(folder/'rx.zip') as z:
        names=concepts(z.open('rrf/RXNCONSO.RRF'),aliases)
        for a in lines(z.open('rrf/RXNREL.RRF')):
            if a[10]=='RXNORM' and a[0] in names and a[4] in names and a[7] in (
                    'has_ingredient','has_precise_ingredient','has_dose_form','tradename_of','consists_of','contains'):
                rel[a[4],a[7]].add(a[0])
        for a in lines(z.open('rrf/RXNSAT.RRF')):
            if a[9]!='RXNORM' or a[11]!='N':continue
            if a[8]=='RXN_STRENGTH':rel[a[0],'strength'].add(a[10])
            if a[8]=='NDC':ndcs[a[10]].add(a[0])
    products={k for k,(t,n) in names.items() if t in ('SCD','SBD')}
    if len(names)!=82013 or len(products)!=20265:raise ValueError('Unexpected release')
    def one(vals):
        if len(vals)!=1:raise ValueError('Missing or ambiguous link')
        return next(iter(vals))
    with zipfile.ZipFile(folder/'drug-ndc-0001-of-0001.json.zip') as z:
        directory=json.loads(z.read(one(z.namelist())))
    if directory['meta']['last_updated']!='2026-12-18':raise ValueError('NDC edition')
    # Require independent agreement between the Directory and RxNorm for each package.
    blocked=set()
    for record in directory['results']:
        if record.get('product_type')!='HUMAN PRESCRIPTION DRUG':continue
        ids=set(record.get('openfda',{}).get('rxcui',[]))
        product=record['product_ndc']
        if not ids & products:
            blocked.add(product)
            continue
        for p in record.get('packaging',[]):
            package=p.get('package_ndc','')
            if not package.startswith(product+'-') or not re.fullmatch(r'\d{4,5}-\d{3,4}-\d{1,2}',package):continue
            a,b,c=package.split('-')
            padded=a.zfill(5)+b.zfill(4)+c.zfill(2)
            matched=ndcs.get(padded,set())
            if len(matched)==1 and matched<=ids and matched<=products:
                k=one(matched)
                packages[product,k].add(c)
                epc[k].update(v for v in record.get('pharm_class',[]) if v.endswith(' [EPC]'))
    del directory
    with zipfile.ZipFile(folder/'Core_MEDRT_XML.zip') as z:
        xml=z.read('Core_MEDRT_2026.11.02_XML.xml')
    for a in ET.fromstring(xml).findall('association'):
        if (a.findtext('name')=='Parent Of' and a.findtext('from_namespace')=='MED-RT'
                and a.findtext('to_namespace')=='RxNorm' and a.findtext('from_name').endswith(' [EPC]')
                and any(q.findtext('name')=='Authority' and q.findtext('value')=='FDASPL' for q in a.findall('qualifier'))):
            classes[a.findtext('to_code')].add((a.findtext('from_code'),a.findtext('from_name'),'FDASPL'))
        if a.findtext('from_namespace')!='RxNorm' or a.findtext('to_namespace')!='MED-RT':continue
        if a.findtext('name') not in ('has_MoA','has_PE','has_TC'):continue
        k=a.findtext('from_code')
        if k not in names:continue
        auth=','.join(sorted({q.findtext('value') for q in a.findall('qualifier') if q.findtext('name')=='Authority'}))
        classes[k].add((a.findtext('to_code'),a.findtext('to_name'),auth))
    if json.loads((folder/'atc/ver').read_bytes())['relaSourceVersion']!='1.2026.9':raise ValueError('ATCPROD edition')
    groups=json.loads((folder/'atcall').read_bytes())['rxclassMinConceptList']['rxclassMinConcept']
    for group in groups:
        code=group['classId']
        if not re.fullmatch('[A-Z][0-9]{2}',code):continue
        data=json.loads((folder/'atc'/code).read_bytes())
        for item in (data.get('drugMemberGroup') or {}).get('drugMember',[]):
            drug=item['minConcept']
            k=drug['rxcui']
            if k in names and names[k]==(drug['tty'],drug['name']):
                atc[k].add(code)
    counts=collections.Counter()
    for k in sorted(names,key=lambda x:names[x][1]):
        t,n=names[k]
        cols=['R',k,t,n]
        if k in products:
            g=k if t=='SCD' else one([v for v in rel[k,'tradename_of'] if names[v][0]=='SCD'])
            components=[]
            link=set()
            for c in sorted(rel[g,'consists_of']):
                if names[c][0]!='SCDC':continue
                ing=one(rel[c,'has_ingredient'])
                precise=one(rel[c,'has_precise_ingredient']) if rel[c,'has_precise_ingredient'] else ''
                components.append(','.join([c,ing,precise,one(rel[c,'strength'])]))
                link.update([ing,precise])
            if not components:raise ValueError('Empty product')
            codes=atc[k]|atc[g]
            cols.extend([g,one(rel[k,'has_dose_form']),';'.join(components),one(codes) if len(codes)==1 else ''])
            counts['ATC']+=bool(cols[-1])
            counts['EPC']+=bool(epc[k])
            counts['any EPC']+=bool(epc[k]) or any(v.endswith('[EPC]') for i in link|{k} for _,v,_ in classes[i])
            for suffix in ('[TC]','[MoA]','[PE]','[EPC]'):
                counts[suffix]+=any(v.endswith(suffix) for i in link|{k} for _,v,_ in classes[i])
        emit(*cols)
    for k in sorted(names):
        for alias in sorted(aliases[k]-{names[k][1]}):emit('S',k,alias)
        for c,n,a in sorted(classes[k]):emit('M',k,c,n,a)
        for n in sorted(epc[k]):emit('E',k,n)
        if names[k][0] in ('BPCK','GPCK'):
            for member in sorted(rel[k,'contains']&products):emit('B',k,member)
    for group in groups:
        if re.fullmatch('[A-Z][0-9]{2}',group['classId']):
            emit('A',group['classId'],group['className'])
    multiple=sets()
    for p,k in packages:multiple[p].add(k)
    for (p,k),suffixes in sorted(packages.items()):
        if p not in blocked and len(multiple[p])==1:
            emit('N',p,k,','.join(sorted(suffixes)))
            counts['packages']+=len(suffixes)
    prior={}
    for file in PINS:
        if file.endswith('.rrf'):
            for k,(t,n) in concepts((folder/file).read_bytes().splitlines()).items():
                if k not in names:prior[k]=(file[4:8]+'-'+file[:2]+'-'+file[2:4],n)
    for k in sorted(prior):emit('H',k,*prior[k])
    print(counts,collections.Counter(row[0] for row in rows))
    raw=('\n'.join(rows)+'\n').encode()
    # No platform-specific gzip header.
    encoder=zlib.compressobj(9,zlib.DEFLATED,-15)
    from struct import pack
    payload=bytes.fromhex('1f8b08000000000002ff')+encoder.compress(raw)+encoder.flush()+pack('<II',zlib.crc32(raw),len(raw))
    if gzip.decompress(payload)!=raw:raise ValueError('Round trip')
    return base64.b64encode(payload)

if __name__=='__main__':
    out=build(Path(sys.argv[1]))
    print(len(out),hashlib.sha256(out).hexdigest())
    TARGET.write_bytes(out)
