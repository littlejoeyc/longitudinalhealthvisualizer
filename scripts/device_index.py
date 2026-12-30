# SPDX-License-Identifier: 0BSD
"""Generate bounded DI lookup blocks from the FDA GUDID XML archive."""
import html, re, sys, zipfile, json
from pathlib import Path
from provider_index import display_name, pack, var

def encode(data):
    return pack(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode())

def gtin(id):
    return len(id)==14 and id.isdigit() and sum(int(c)*(1 if i%2 else 3) for i,c in enumerate(id))%10==0

def build(source,dest):
    tags=['deviceId','deviceIdIssuingAgency','brandName','companyName','deviceCommDistributionStatus','MRISafetyStatus']
    regex=[re.compile(b'<'+k.encode()+b'>(.*?)</',re.S) for k in tags]
    rows=[]
    dimensions={}
    with zipfile.ZipFile(source) as z:
        for i,file in enumerate(z.namelist()):
            if i%20==0: print(i,flush=True)
            for blob in z.read(file).split(b'<device xmlns:')[1:]:
                ident,= [p for p in blob.split(b'<identifier>')[1:] if b'<deviceIdType>Primary</' in p.split(b'</identifier>')[0]]
                def read(p):
                    m=p.search(ident if p in regex[:2] else blob)
                    return html.unescape(m[1].decode()).strip() if m else ''
                di,agency,*values=map(read,regex)
                assert di and agency
                product=' '.join(x.decode() for x in re.findall(rb'<productCode>([^<]+)</',blob))
                key=(agency,*values,product)
                dim=dimensions.setdefault(key,len(dimensions))
                rows.append(('0'+di if agency=='GS1' and gtin(di) else '1'+di,dim))
    rows.sort()
    blocks=[]
    start=0
    while start<len(rows):
        end=min(len(rows),start+65536)
        while end<len(rows) and rows[end][0]==rows[end-1][0]: end+=1
        ids=bytearray()
        other=[]
        groups=bytearray()
        prev=0
        last=-1
        for key,v in rows[start:end]:
            if key.startswith('0'):
                x=int(key[1:-1])
                ids.extend(var(x-prev))
                prev=x
            else:other.append(key[1:])
            if v!=last:
                if last!=-1:groups.extend(var(count))
                groups.extend(var(v))
                last=v
                count=0
            count+=1
        groups.extend(var(count))
        blocks.append([rows[start][0],end-start-len(other),pack(ids),encode(other),pack(groups)])
        start=end
    # Filter only display columns after assigning distinct device ranks.
    labels = [[agency, display_name(brand), display_name(company), *rest]
              for agency, brand, company, *rest in dimensions]
    Path(dest).write_text(json.dumps([encode(labels),blocks],separators=(',',':')))
    print(len(rows),len(dimensions),Path(dest).stat().st_size)
if __name__=='__main__':build(*sys.argv[1:])
