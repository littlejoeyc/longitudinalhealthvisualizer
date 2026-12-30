# SPDX-License-Identifier: 0BSD
"""Generate independent compressed sections. Inputs are public dictionaries only."""
import csv, gzip, io, itertools, json, re, sys, tarfile, zipfile, html
import xml.etree.ElementTree as ET
from pathlib import Path
from device_index import encode
from provider_index import pack

def tabel(path,sep='\t'):
    with path.open(encoding='utf-8-sig',newline='') as f:
        yield from csv.reader(f,delimiter=sep)

def select(rows,fields):
    return [[r[i].strip() for i in fields] for r in rows]

def genes(g):
    source=list(tabel(g/'hg'))[1:]
    ids={r[17] for r in source}
    with gzip.open(g/'nc.gz','rt') as f:
        extra=select((r for r in csv.reader(f,delimiter='\t') if r[0]=='9606' and
                      r[1] not in ids and r[9]!='biological-region'),[1,2,4,6,7,8,9])
    pairs=[[r[k] for k in ('genesymbol','drugid','guidelineid','version','cpiclevel')]
           for r in json.loads((g/'cp').read_text()) if not r['removed'] and r['cpiclevel'] in ['A','B']
           and r['guidelineid'] and r['usedforrecommendation']]
    return [select(source,[0,1,2,3,4,6,7,8,9,10,11,12,17,18,22,24,51]),
            list(tabel(g/'wd'))[1:],extra,list(tabel(g/'cg',','))[6:],pairs]

def zread(z,suffix):
    with zipfile.ZipFile(z) as f:
        name,=[n for n in f.namelist() if n.endswith(suffix)]
        return f.read(name)

def procedures(d):
    def ahrq(n,start):
        rows=list(csv.reader(io.StringIO(zread(d/n,'.csv').decode('cp1252'))))[start:]
        return {r[0].strip("'"):[x.strip("'") for x in r[1:]] for r in rows if r}
    cats=ahrq('ccsr.zip',1)
    classes=ahrq('pcl.zip',2)
    out={}
    for t in ET.fromstring(zread(d/'pcs.zip','tables_2027.xml')).findall('pcsTable'):
        for row in t.findall('pcsRow'):
            axes=t.findall('axis')+row.findall('axis')
            for cells in itertools.product(*(a.findall('label') for a in axes)):
                code=''.join(x.get('code') for x in cells)
                out[code]=[a.findtext('title')+' · '+''.join(x.itertext()) for a,x in zip(axes,cells)]
    assert len(out)==79256
    for k,r in cats.items():
        if not re.fullmatch("[0-9A-Z]{7}",k):continue
        out.setdefault(k,['Historical',r[0]]).extend(r[1:]+classes.get(k,[])[1:])
    hc={}
    for line in zread(d/'hc.zip','ANWEB_09232026.txt').decode('cp1252').splitlines():
        code=line[:5]
        if re.fullmatch('[A-CE-Z][0-9]{4}',code):
            hc.setdefault(code,[]).append(line[11:91].strip())
    for row in csv.DictReader((d/'rbcs.csv').open(encoding='cp1252')):
        key=row['HCPCS_Cd']
        if key in hc and row['RBCS_Latest_Assignment']=='1':
            hc[key].append(' · RBCS 2026 · '+' · '.join(row[k] for k in ('RBCS_Id','RBCS_Cat_Desc','RBCS_Subcat_Desc','RBCS_Family_Desc')))
    return [sorted(out.items()),[(k,' '.join(v)) for k,v in sorted(hc.items())]]

def words(d):
    names=set()
    concepts=[]
    for _,node in ET.iterparse(d/'meshfull'):
        if node.tag!='DescriptorRecord':continue
        for c in node.findall('ConceptList/Concept'):
            words=[t.findtext('String') for t in c.findall('TermList/Term')]
            names.update(s.lower() for s in words)
            concepts.append([node.findtext('DescriptorUI'),c.findtext('ConceptUI'),*words])
        node.clear()
    med=[]
    for t in ET.parse(d/'mplus').getroot():
        if t.get('language')=='English':
            med.append([t.get('id'),t.get('title'),*[x.text for x in t.findall('also-called') if x.text]])
            names.update(s.lower() for s in med[-1][1:])
    def lex(f):
        with (d/f).open() as stream:
            for line in stream:yield line.rstrip().split('|')
    keys={r[1] for r in lex('LRABR') if r[4].lower() in names}
    abbrev=sorted(set((r[1],r[4]) for r in lex('LRABR') if r[1] in keys))
    spell=[r[1:3] for r in lex('LRSPL') if r[2].lower() in names]
    plural=[[r[1],r[5]] for r in lex('LRAGR') if r[2]=='noun' and 'plur' in r[3] and r[5].lower() in names]
    return [concepts,med,abbrev,spell,plural]

def anatomy(d):
    out=[]
    for block in (d/'uberon').read_text().split('[Term]\n')[1:]:
        if 'is_obsolete: true' in block or not block.startswith('id: UBERON:'):continue
        name=re.search('^name: (.+)',block,re.M)[1]
        if re.search(r'\bgill\b|\bfin ray\b',name):continue
        out.append([block.splitlines()[0][4:],name,*re.findall('^synonym: "(.+?)" EXACT',block,re.M),
                    *re.findall('^(?:is_a: |relationship: part_of )UBERON:[0-9]+',block,re.M),
                    *re.findall('^xref: (FMA:[0-9]+)',block,re.M)])
    return out

def dictionaries(d):
    def pipe(f):
        return [[v.strip() for v in r] for r in tabel(d/f,'|') if r]
    products=json.loads(zread(d/'fda.zip','.json'))['results']
    fda=[[r.get(k,'') for k in ('product_code','device_name','device_class','medical_specialty_description','implant_flag','definition')] for r in products]
    vaccines=[select(pipe('cvx'),[0,1,2,4]),select(pipe('mvx'),[0,1,3]),pipe('VG'),pipe('TRADENAME'),
              pipe('cvx_vis'),select(pipe('get_all_ndc_display2')[1:],[0,11,18,2])]
    with tarfile.open(d/'sdoh.tgz') as f:
        categories=json.load(f.extractfile('package/ValueSet-SDOHCC-ValueSetSDOHCategory.json'))['compose']['include'][0]['concept']
    pos=[[code,html.unescape(re.sub('<.*?>','',label)).strip()] for code,label in
         re.findall('<th scope="row">([0-9]{2})</th><td>(.*?)</td>',(d/'pos').read_text(),re.S)]
    return [fda,vaccines,categories,pos]

def main(d,g,dest):
    sections={}
    for name,fn in [('clinical',dictionaries),('genes',lambda _:genes(g)),('anatomy',anatomy),('procedures',procedures),('words',words)]:
        data=fn(d)
        sections[name]=encode(data)
        print(name,len(sections[name]),len(data) if name=='anatomy' else list(map(len,data)),flush=True)
    social={}
    with (d.parent/'labs/Loinc.csv').open(encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            if row['EXTERNAL_COPYRIGHT_LINK'] or row['EXTERNAL_COPYRIGHT_NOTICE']:continue
            category=row['CLASS']
            if category.endswith('SURVEY.SDOH'):social[row['LOINC_NUM']]='Social screening'
            elif category.startswith(('NUTRITION&DIET','PANEL.NUTRITION&DIET')):social[row['LOINC_NUM']]='Nutrition'
    sections['social']=social
    sections['ucum']=pack((d/'ucum.xml').read_bytes())
    for name in ('devices','provider'):
        sections[name]=json.loads((d/name).read_bytes())
    dest.write_text(json.dumps(sections,separators=(',',':')))
    print(dest.stat().st_size)
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
