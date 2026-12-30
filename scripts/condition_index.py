# SPDX-License-Identifier: 0BSD
"""Compile public condition references offline. Only the pinned editions are accepted."""
from pathlib import Path
import base64, collections, gzip, hashlib, re, struct, sys, zipfile, zlib
import xml.etree.ElementTree as ET

PINS={
 'tab.zip':'99b5c2be16ff53eab861cc0be4b1dacba27f687b8ff4bc700679944355037ee0',
 'icd.zip':'91c6c9d1117764ce72375a0f3a5493b1725dafbc1ab283b55799076c9e194965',
 'orpha.xml':'ac15922c32b6cb61aad3a6a6e9087dcab51fbd337d41ffd4d59a914715c09174',
 'hp.obo':'af1b95a96840e915d9560005d736443c106d3fc6274f1e88b4536e8089ea53b4',
 'mg.gz':'8363fe4ece03328a347c7d486421002620050f842eaebfe7bbdd8251569b2af0',
 'mappings.gz':'41f3f6cecc341b9114c0ebc2863578757b26c8c87c06756721ad07a2e4d516b3'
}
def build(folder):
    for name,h in PINS.items():
        if hashlib.sha256((folder/name).read_bytes()).hexdigest()!=h:raise ValueError(name)
    rows={}
    def emit(key,*fields):
        if key in rows or any(re.search(r'[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]',v) for v in fields):
            raise ValueError('Review '+key)
        rows[key]='\t'.join([key,*fields])
    def read(name,suffix):
        with zipfile.ZipFile(folder/name) as z:
            key,=[k for k in z.namelist() if k.endswith(suffix)]
            return z.read(key)
    # Keep the exact order-file identifier. Use the tabular parent only after a code match.
    tab=ET.fromstring(read('tab.zip','tabular_-2027.xml'))
    ancestry={}
    def walk(node,parents):
        for d in node.findall('diag'):
            code=d.findtext('name')
            path=parents+[code+' '+d.findtext('desc')]
            ancestry[code.replace('.','')]=path
            walk(d,path)
    for ch in tab.findall('chapter'):
        for section in ch.findall('section'):
            walk(section,['Chapter '+ch.findtext('name')+' · '+ch.findtext('desc'),section.findtext('desc')])
    leaves=dict(line.split(None,1) for line in read('icd.zip','codes_2027.txt').decode('utf-8-sig').splitlines())
    verified=0
    for line in read('icd.zip','order_2027.txt').decode('utf-8-sig').splitlines():
        code,label=line[6:13].strip(),line[77:].strip()
        if (line[14]=='1')!=(code in leaves):raise ValueError(code)
        if code in leaves:
            if leaves[code].strip()!=label:raise ValueError('Description '+code)
            verified+=1
        p=code
        while len(p)>3 and p not in ancestry:p=p[:-1]
        parent=ancestry[p][:-1] if p==code else ancestry[p]
        emit('I'+code,label,line[14],*parent)
    if verified!=74879:raise ValueError('Check current code list')
    del tab,ancestry,leaves
    for _,d in ET.iterparse(folder/'orpha.xml'):
        if d.tag!='Disorder':continue
        if d.findtext('Active')=='true':
            emit('O'+d.findtext('OrphaCode'),d.findtext('Name'),d.findtext('DisorderType/Name') or '',
                 ' · '.join(v.text for v in d.findall('SynonymList/Synonym') if v.text))
        d.clear()
    # Search projection only. Preserve source names, exact synonym text and direct is_a links.
    hp={}
    for part in (folder/'hp.obo').read_text().split('\n[Term]\n')[1:]:
        if '\nis_obsolete: true' in part:continue
        k=re.search(r'^id: HP:(\d+)$',part,re.M)
        if not k:continue
        name=re.search(r'^name: (.+)$',part,re.M)[1]
        aliases=re.findall(r'^synonym: "(.*)" EXACT ',part,re.M)
        parents=re.findall(r'^is_a: HP:(\d+)',part,re.M)
        hp[k[1]]=name,aliases,parents
    for k,(name,aliases,parents) in hp.items():
        emit('H'+k,name,' · '.join(aliases),' · '.join('HP:'+p+' '+hp[p][0] for p in parents))
    # Keep only public HPO, Orphanet and Mondo links. Never use an unsourced preferred label.
    links=collections.defaultdict(set)
    for line in gzip.open(folder/'mappings.gz','rt'):
        cui,_,key,source,*_=line.split('|')
        if source=='MedGen':links[cui].add('U'+key)
        if source=='HPO' and key.startswith('HP:'):links[cui].add('H'+key[3:])
        if source=='Orphanet' and key.startswith('Orphanet_'):links[cui].add('O'+key[9:])
        if source=='MONDO' and key.startswith('MONDO:'):links[cui].add('M'+key[6:])
    mondo=collections.defaultdict(set)
    for line in gzip.open(folder/'mg.gz','rt'):
        a=line.split('|')
        if a[8]=='MONDO' and a[9]=='PT' and a[12]=='N' and a[7].startswith('MONDO:'):
            m='M'+a[7][6:]
            if m in links[a[0]]:mondo[m].add(a[11])
    for k,v in sorted(mondo.items()):
        if len(v)==1:emit(k,next(iter(v)))
    for cui,group in sorted(links.items()):
        uid=[k for k in group if k.startswith('U')]
        ids=sorted(k for k in group if k in rows and k[0] in 'HOM')
        if ids and len(uid)==1:emit('G'+cui,uid[0],*ids)
    print(collections.Counter(k[0] for k in rows),verified)
    raw=('\n'.join(rows.values())+'\n').encode()
    enc=zlib.compressobj(9,zlib.DEFLATED,-15)
    packed=bytes.fromhex('1f8b08000000000002ff')+enc.compress(raw)+enc.flush()+struct.pack('<II',zlib.crc32(raw),len(raw))
    if gzip.decompress(packed)!=raw:raise ValueError('Compression mismatch')
    out=base64.b64encode(packed)
    print(len(raw),len(out),hashlib.sha256(out).hexdigest())
    return out

if __name__=='__main__':
    (Path(__file__).resolve().parents[1]/'resources/conditions.b64').write_bytes(build(Path(sys.argv[1])))
