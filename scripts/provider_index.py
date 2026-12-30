# SPDX-License-Identifier: 0BSD
"""Build block-searchable NPPES reference. No clinician names or addresses."""
from pathlib import Path
import base64, collections, csv, gzip, io, json, re, sys, unicodedata, zipfile

def display_risk(value):
    """Classify contact and ID-shaped display text, without guessing ownership."""
    value = unicodedata.normalize('NFKC', value).strip()
    if '@' in value and re.search(r'[\w%+.-]+@[\w.-]+\.[a-z]{2,}', value, re.I):
        return 'email'
    if not re.search(r'\d', value):
        return ''
    if re.search(r'(?<!\d)(?:\+?1[ .-]?)?(?:\([2-9]\d{2}\) *|[2-9]\d{2}[ .-])\d{3}[ .-]\d{4}(?!\d)', value):
        return 'formatted phone'
    if re.fullmatch(r'(?:\+?1)?[2-9]\d{2}[2-9]\d{6}', value):
        return 'unformatted phone'
    if re.search(r'(?<!\d)\d{3}[- ]\d{2}[- ]\d{4}(?!\d)', value):
        return 'formatted ID'
    return ''


def display_name(value):
    return '[Label withheld]' if display_risk(value) else value


def var(n):
    while n>=128:
        yield (n&127)|128
        n >>= 7
    yield n

def check(n):
    return (24+sum(sum(divmod(int(d)*(2-i%2),10)) for i,d in enumerate(n[:9]))+int(n[9]))%10==0

def pack(data):
    # Normalize gzip OS byte across Python versions and platforms.
    packed = gzip.compress(data, 6, mtime=0)
    return base64.b64encode(packed[:9] + b'\xff' + packed[10:]).decode()

def build(zipname, target):
    combos = {}
    freq = collections.Counter()
    dates = {'':0}
    parents = {'':0}
    rows = []
    with zipfile.ZipFile(zipname) as z:
        name, = [x for x in z.namelist() if x.startswith('npidata_pfile') and 'header' not in x]
        f=csv.reader(io.TextIOWrapper(z.open(name),encoding='utf-8-sig',newline=''))
        header=next(f)
        assert header[309]=='Parent Organization LBN' and header[47]=='Healthcare Provider Taxonomy Code_1'
        for r in f:
            if len(r[0])!=10 or not check(r[0]): raise ValueError('NPI check failed')
            combo=' '.join([r[1] or '-',r[308] or '-']+[r[i]+':'+r[i+3] for i in range(47,107,4) if r[i]])
            idx=combos.setdefault(combo,len(combos))
            freq[idx]+=1
            fields=[dates.setdefault(r[i],len(dates)) for i in (36,39,40)]
            fields.extend([int(r[2] or 0),parents.setdefault(r[309],len(parents))])
            while fields and not fields[-1]:fields.pop()
            rows.append((int(r[0][:-1]),idx,bytes(b for x in fields for b in var(x))))
            if len(rows)%1000000==0:print(len(rows),flush=True)
    rows.sort()
    ordered=[x for x,_ in freq.most_common()]
    ranks={v:i for i,v in enumerate(ordered)}
    values=list(combos)
    # Retain every numeric link, including distinct ranks with hidden labels.
    header=[[values[i] for i in ordered],list(dates),[display_name(x) for x in parents]]
    blocks=[]
    for off in range(0,len(rows),65536):
        chunk=rows[off:off+65536]
        prev=chunk[0][0]
        columns=[bytearray() for _ in range(4)]
        for n,idx,data in chunk:
            columns[0].extend(var(n-prev))
            columns[1].extend(var(ranks[idx]))
            columns[2].append(len(data))
            columns[3].extend(data)
            prev=n
        blocks.append([chunk[0][0],len(chunk),*[len(b) for b in columns[:2]],pack(b''.join(columns))])
    Path(target).write_text(json.dumps([pack(json.dumps(header,separators=(',',':')).encode()),blocks],separators=(',',':')))
    print(len(rows),len(combos),Path(target).stat().st_size)

if __name__=='__main__':build(*sys.argv[1:])
