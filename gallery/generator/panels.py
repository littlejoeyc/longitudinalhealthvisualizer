# SPDX-License-Identifier: 0BSD
"""Create fictional lab reports for the three example courses.

All profiles and variations below are authored story defaults. They cannot
determine a reference interval, a flag, a diagnosis or a treatment response.
Use a specific authored value whenever a measurement matters to the story.
"""
from hashlib import sha256


_CELLS = dict(neut='Neutrophil', lymph='Lymphocyte', mono='Monocyte',
              eos='Eosinophil', baso='Basophil')
_BMP = 'na k cl co2 bun cr glucose ca'
_GAS = 'ph pco2 hco3'
_GASES = {'gas': 'Capillary', 'agas': 'Arterial', 'vgas': 'Venous'}
_GROUPS = {
    'cbc': ('Complete blood count', 'wbc hb hct rbc mcv mch mchc rdw plt mpv'),
    'diff': ('White cell differential', ' '.join(_CELLS) + ' ' +
             ' '.join('abs_' + cell for cell in _CELLS)),
    'bmp': ('Basic metabolic panel', _BMP),
    'cmp': ('Comprehensive metabolic panel', _BMP + ' albumin protein bili ast alt alp'),
    'gas': ('Capillary blood gas', _GAS),
    'agas': ('Arterial blood gas', _GAS + ' po2'),
    'vgas': ('Venous blood gas', _GAS),
}

# Labels and units describe only these fictional reports.
_TESTS = {
    'wbc': ('White blood cells', '10³/µL'),
    'hb': ('Hemoglobin', 'g/dL'),
    'hct': ('Hematocrit', '%'),
    'rbc': ('Red blood cells', '10⁶/µL'),
    'mcv': ('Mean corpuscular volume', 'fL'),
    'mch': ('Mean corpuscular hemoglobin', 'pg'),
    'mchc': ('Mean corpuscular hemoglobin concentration', 'g/dL'),
    'rdw': ('Red cell distribution width', '%'),
    'plt': ('Platelets', '10³/µL'),
    'mpv': ('Mean platelet volume', 'fL'),
    'retic': ('Reticulocyte percentage', '%'),
    'na': ('Sodium', 'mmol/L'),
    'k': ('Potassium', 'mmol/L'),
    'cl': ('Chloride', 'mmol/L'),
    'co2': ('Total CO2', 'mmol/L'),
    'bun': ('Blood urea nitrogen', 'mg/dL'),
    'cr': ('Creatinine', 'mg/dL'),
    'glucose': ('Glucose', 'mg/dL'),
    'ca': ('Calcium', 'mg/dL'),
    'albumin': ('Albumin', 'g/dL'),
    'protein': ('Total protein', 'g/dL'),
    'bili': ('Bilirubin, total', 'mg/dL'),
    'direct_bili': ('Bilirubin, direct', 'mg/dL'),
    'ast': ('AST', 'U/L'),
    'alt': ('ALT', 'U/L'),
    'alp': ('Alkaline phosphatase', 'U/L'),
    'mg': ('Magnesium', 'mg/dL'),
    'phos': ('Phosphorus', 'mg/dL'),
    'crp': ('C-reactive protein', 'mg/L'),
    'esr': ('Erythrocyte sedimentation rate', 'mm/h'),
    'ferritin': ('Ferritin', 'ng/mL'),
    'iron': ('Iron', 'µg/dL'),
    'tibc': ('Total iron-binding capacity', 'µg/dL'),
    'vitd': ('25-hydroxyvitamin D', 'ng/mL'),
    'ph': ('pH', 'pH'),
    'pco2': ('pCO2', 'mmHg'),
    'hco3': ('Bicarbonate (calculated)', 'mmol/L'),
    'po2': ('pO2', 'mmHg'),
    'lactate': ('Lactate', 'mmol/L'),
    'inr': ('INR', 'ratio'),
    'pt': ('Prothrombin time', 's'),
    'ptt': ('Activated partial thromboplastin time', 's'),
    'fibrinogen': ('Fibrinogen', 'mg/dL'),
    'bnp': ('BNP', 'pg/mL'),
    'troponin': ('High-sensitivity troponin I', 'ng/L'),
}
for _key, _noun in _CELLS.items():
    _TESTS[_key] = (_noun + 's %', '%')
    _TESTS['abs_' + _key] = ('Absolute ' + _noun.lower() + ' count', '10³/µL')

_BLOOD = set((_GROUPS['cbc'][1] + ' ' + _GROUPS['diff'][1] + ' retic esr').split())
_PLASMA = {'inr', 'pt', 'ptt', 'fibrinogen', 'bnp', 'troponin', 'lactate'}
_GAS_KEYS = {'ph', 'pco2', 'hco3', 'po2'}
_PANEL_ONLY = (_GAS_KEYS | set(_GROUPS['diff'][1].split()) |
               {'hct', 'rbc', 'mcv', 'mch', 'mchc', 'rdw', 'mpv', 'protein'})

# An author chooses a profile by stage. These fictional centers are neither
# cutoffs nor published population estimates. Override for changes within a stage.
_STAGES = ('preterm', 'newborn', 'infant', 'child', 'teen')
# Each tuple gives the five story centers, then maximum variation and decimals.
_DEFAULTS = {
    'hb': (14.2, 16.3, 11.6, 12.8, 13.6, .5, 1),
    'mcv': (108, 103, 83, 84, 88, 2, 0),
    'rdw': (16.1, 15.7, 13.7, 13.0, 12.8, .6, 1),
    'wbc': (11.6, 14.3, 9.8, 7.7, 6.9, 1.7, 1),
    'plt': (224, 257, 321, 295, 265, 47, 0),
    'mpv': (10.4, 10.1, 9.6, 9.9, 10.1, .7, 1),
    'neut': (51, 55, 33, 49, 56, 6, 1),
    'mono': (9, 8, 8, 7, 7, 1.8, 1),
    'eos': (2, 2, 2.2, 2.4, 2.2, 1.3, 1),
    'baso': (.4, .4, .4, .5, .5, .3, 1),
    'retic': (5.9, 4.4, 1.7, 1.3, 1.4, .4, 1),
    'na': (137, 138, 138, 139, 139, 2, 0),
    'k': (4.5, 4.6, 4.4, 4.2, 4.1, .4, 1),
    'co2': (21, 22, 22, 24, 24, 1.5, 0),
    'bun': (13, 10, 9, 12, 13, 3, 0),
    'cr': (.61, .52, .29, .46, .69, .06, 2),
    'glucose': (82, 78, 87, 90, 91, 10, 0),
    'ca': (9.1, 9.3, 9.7, 9.6, 9.5, .3, 1),
    'albumin': (3.0, 3.4, 4.0, 4.2, 4.3, .2, 1),
    'bili': (3.6, 3.1, .5, .5, .6, .2, 1),
    'direct_bili': (.3, .3, .1, .1, .1, .05, 1),
    'ast': (36, 39, 34, 26, 21, 5, 0),
    'alt': (15, 16, 18, 17, 18, 4, 0),
    'alp': (255, 199, 243, 210, 112, 24, 0),
    'mg': (2.1, 2.0, 2.0, 2.0, 2.0, .2, 1),
    'phos': (5.5, 5.9, 5.6, 4.8, 4.0, .4, 1),
    'crp': (1.3, 1.6, 1.1, 1.4, 1.5, 1, 1),
    'esr': (3, 4, 6, 7, 8, 3, 0),
    'ferritin': (139, 151, 55, 41, 48, 11, 0),
    'iron': (131, 143, 56, 80, 90, 13, 0),
    'tibc': (238, 254, 305, 333, 330, 28, 0),
    'vitd': (32, 31, 34, 35, 34, 4, 0),
    'lactate': (1.6, 1.6, 1.3, 1.2, 1.1, .4, 1),
    'inr': (1.23, 1.17, 1.05, 1.03, 1.02, .06, 2),
    'ptt': (46, 39, 34, 30, 30, 3, 1),
    'fibrinogen': (209, 232, 265, 283, 286, 35, 0),
    'bnp': (152, 127, 42, 27, 24, 8, 0),
    'troponin': (16, 15, 7, 4, 4, 2, 0),
}


def _expand(panels):
    parts = panels.split()
    if not parts or ('diff' in parts and 'cbc' not in parts):
        raise ValueError('Specify a panel and include cbc with diff')
    out = {}
    gas = next((key for key in parts if key in _GASES), None)
    for part in parts:
        if part == 'bilirubin':
            part = 'bili'
        label, keys = _GROUPS.get(part, ('', part))
        for key in keys.split():
            if key in out or key not in _TESTS:
                raise ValueError(f'Unknown or repeated component {key!r} in {panels!r}')
            if not label and key in _PANEL_ONLY:
                raise ValueError(f'{key} needs its parent panel')
            # A standalone bedside Hb joins the gas specimen. The Hb in
            # a concurrent CBC stays with the separate blood count.
            bedside = key == 'lactate' or (key == 'hb' and part == 'hb')
            if gas and (key in _GAS_KEYS or bedside):
                out[key] = (_GROUPS[gas][0], _GASES[gas] + ' whole blood')
            else:
                specimen = 'Blood' if key in _BLOOD else 'Plasma' if key in _PLASMA else 'Serum'
                out[key] = (label, specimen)
    return out, gas


def _unpack(item):
    if not isinstance(item, tuple):
        return item, '', '', ''
    if len(item) not in (2, 4) or item[1] not in ('H', 'L', ''):
        raise ValueError(f'Invalid fictional flag or interval {item!r}')
    return item if len(item) == 4 else item + ('', '')


def lab(c, visit, date, panels, time='08:00', source='', profile='child', **values):
    """Append only the requested observations. Reject unused or conflicting inputs."""
    source = source or 'Hospital lab'
    stage = _STAGES.index(profile)
    report, gas = _expand(panels)
    if 'bilirubin' in values:
        if 'bili' in values:
            raise ValueError('Specify bilirubin only once')
        values['bili'] = values.pop('bilirubin')
    unused = values.keys() - report.keys()
    if unused:
        raise ValueError(f'{date} {time} {panels} does not include {sorted(unused)}')
    seed = f'{c.key}|{date}|{time}|{source}|{profile}|'

    def vary(key, center, spread, decimals=0):
        # Independent component keys keep existing values stable across edits.
        raw = sha256((seed + key).encode()).digest()
        offset = 2 * int.from_bytes(raw[:4], 'big') / (2**32 - 1) - 1
        x = center + spread * offset
        return round(x, decimals) if decimals else round(x)

    fields = {k: _unpack(v) for k, v in values.items()}
    nums = {k: v[0] for k, v in fields.items()}
    for k, row in _DEFAULTS.items():
        if k in report and k not in nums:
            nums[k] = vary(k, row[stage], *row[-2:])

    def num(key):
        return float(nums[key])

    def derived(key, calculated):
        if key in nums and abs(num(key) - calculated) > .00001:
            raise ValueError(f'{date} {time} {key} should be {calculated}, received {nums[key]}')
        nums.setdefault(key, calculated)

    if 'cbc' in panels.split():
        # Derive the indices from rounded component values as displayed.
        hb, mcv = num('hb'), num('mcv')
        if min(hb, mcv, float(nums.get('mchc', 1))) <= 0:
            raise ValueError(f'{date} {time} non-positive red cell input')
        if 'mchc' not in nums:
            center = (32.6, 32.7, 33.0, 33.5, 33.6)[stage] - .18 * max(0, 80 - mcv)
            target = vary('mchc', center, .45, 1)
        else:
            target = num('mchc')
        derived('rbc', round(1000 * hb / (target * mcv), 2))
        derived('hct', round(num('rbc') * mcv / 10, 1))
        derived('mch', round(10 * hb / num('rbc'), 1))
        concentration = 100 * hb / num('hct')
        nums.setdefault('mchc', round(concentration, 1))
        if abs(num('mchc') - concentration) > .2:
            raise ValueError(f'{date} {time} inconsistent red cell indices')
        if mcv < 79 and 'rdw' not in values:
            nums['rdw'] = round(num('rdw') + (80 - mcv) * .32, 1)

    if 'lymph' in report:
        other = ('mono', 'eos', 'baso')
        room = 100 - num('neut') - sum(num(k) for k in other if k in values)
        auto = [k for k in other if k not in values]
        total = sum(num(k) for k in auto)
        if auto and room < total + 3:
            for k in auto:
                nums[k] = round(num(k) * max(room, 0) * .6 / total, 1)
        derived('lymph', round(100 - sum(num(k) for k in _CELLS if k != 'lymph'), 2))
        for k in _CELLS:
            if not 0 <= num(k) <= 100:
                raise ValueError(f'{date} {time} invalid differential {k} = {nums[k]}')
            derived('abs_' + k, round(num('wbc') * num(k) / 100, 2))

    if gas:
        early = stage < 2
        ph = {'gas': 7.37, 'agas': 7.40, 'vgas': 7.36}[gas] - (.03 if early else 0)
        nums.setdefault('ph', vary('ph', ph, .02, 2))
        nums.setdefault('pco2', vary('pco2', {'gas': 42, 'agas': 39, 'vgas': 44}[gas], 3))
        if gas == 'agas':
            nums.setdefault('po2', vary('po2', 73 if early else 94, 7))
        derived('hco3', round(.03 * num('pco2') * 10 ** (num('ph') - 6.1), 1))
        if 'co2' in report and 'co2' not in values:
            nums['co2'] = vary('co2', num('hco3') + 1, .7)

    if 'cl' in report and 'cl' not in values:
        # Keep the fictional electrolyte pattern coherent within this draw.
        gap = vary('gap', 11, 2)
        if 'lactate' in nums and not str(nums['lactate']).startswith(('<', '>')):
            gap += max(0, round(num('lactate') - 2))
        nums['cl'] = round(float(nums.get('na', 139)) - float(nums.get('co2', 24)) - gap)
    if 'protein' in report:
        globulin = vary('globulin', (1.8, 1.9, 2.2, 2.7, 2.8)[stage], .3, 1)
        albumin = num('albumin')
        nums.setdefault('protein', round(albumin + globulin, 1))
        if num('protein') <= albumin:
            raise ValueError(f'{date} {time} check total protein and albumin')
    if 'direct_bili' in nums and 'bili' in nums:
        if not any(str(nums[k]).startswith(('<', '>')) for k in ('bili', 'direct_bili')):
            if 'direct_bili' not in values:
                nums['direct_bili'] = min(num('direct_bili'), num('bili'))
            elif 'bili' not in values:
                nums['bili'] = max(num('bili'), round(num('direct_bili') + .4, 1))
            if not 0 <= num('direct_bili') <= num('bili'):
                raise ValueError(f'{date} {time} check direct and total bilirubin')
    if 'inr' in report and 'pt' in values and 'inr' not in values:
        nums['inr'] = round(num('pt') / 12, 2)
    if 'pt' in report and 'pt' not in values:
        # The example lab has a fictional mean normal PT of 12 s and ISI of 1.
        default_inr = vary('inr', _DEFAULTS['inr'][stage], .06, 2)
        nums['pt'] = round(12 * float(nums.get('inr', default_inr)), 1)

    for key, (panel, specimen) in report.items():
        test, unit = _TESTS[key]
        value, flag, low, high = fields.get(key, (nums[key], '', '', ''))
        c.result(visit, date, test, value, unit, source, specimen=specimen, panel=panel,
                 time=time, flag=flag, low=low, high=high, lab=True)
