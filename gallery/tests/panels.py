# SPDX-License-Identifier: 0BSD
"""Regression checks for the synthetic examples only.

Numerical tolerances below test the internal stories, rounding and panel
construction. They do not define reference ranges or clinical limits.
"""
from collections import defaultdict
from math import isclose
from generator.course import Course


def _minutes(stamp):
    hh, mm = stamp.split(':')[:2]
    return 60 * int(hh) + int(mm)


def _exercise_contract(key):
    """A temporary course verifies defaults, exact overrides and reproducibility."""
    def draw(parts, **options):
        c = Course(key)
        c.lab(None, '2025-01-03', parts, **options)
        return {r['test']: r for r in c.rows}

    for stage in ('preterm', 'newborn', 'infant', 'child', 'teen'):
        first = draw('cbc diff cmp', profile=stage)
        second = draw('cmp cbc diff crp', profile=stage)
        assert len(first) == 10 + 10 + 14
        assert all(second[k] == r for k, r in first.items())
        assert all(r['flag'] == r['low'] == r['high'] == '' for r in first.values())
    for name, sample in [('gas', 'Capillary'), ('agas', 'Arterial'), ('vgas', 'Venous')]:
        rows = draw('lactate hb ' + name, ph=7.40, pco2=40)
        assert all(r['specimen'] == sample + ' whole blood' for r in rows.values())
        assert all(r['panel'] == sample + ' blood gas' for r in rows.values())
        assert rows['Bicarbonate (calculated)']['value'] == '23.9'
        assert ('pO2' in rows) == (name == 'agas')
        assert draw(name + ' cbc')['Hemoglobin']['specimen'] == 'Blood'
    rows = draw('cbc crp ferritin', hb=('9.10', 'L', 11, 15), crp='<2', ferritin=(7, 'L'))
    assert [rows['Hemoglobin'][k] for k in ('value', 'flag', 'low', 'high')] == ['9.10', 'L', '11', '15']
    assert rows['C-reactive protein']['value'] == '<2'
    assert rows['Ferritin']['flag'] == 'L' and not rows['Ferritin']['low']
    for panels, opts in (('bmp cmp', {}), ('cbc hb', {}), ('gas agas', {}),
                         ('diff', {}), ('bmp', {'hb': 13}), ('cbc', {'mch': 800}),
                         ('gas', {'ph': 7.4, 'pco2': 40, 'hco3': 10})):
        try:
            draw(panels, **opts)
        except ValueError:
            continue
        raise AssertionError((panels, opts))


def check(c):
    _exercise_contract(c.key)
    # Preserve the source, visit, time and specimen of each distinct draw.
    samples = defaultdict(dict)
    nearby = defaultdict(list)
    for r in c.rows:
        if not r['_lab'] or r['status'] == 'missing' or not r['time']:
            continue
        draw = tuple(r[k] for k in ('_visit', 'date', 'time', 'source', 'specimen'))
        if r['test'] in ('Bicarbonate (calculated)', 'Total CO2') and r['_visit']:
            nearby[draw[:2]].append((_minutes(r['time']), r['test'], float(r['value'])))
        assert r['test'] not in samples[draw], ('repeated component', draw, r['test'])
        samples[draw][r['test']] = r

    seen_cbc = seen_chemistry = False
    for draw, sample in samples.items():
        def num(name):
            return float(sample[name]['value'])

        def close(name, expected, tolerance):
            assert isclose(num(name), expected, abs_tol=tolerance + 1e-8), (draw, name, expected, num(name))

        if 'Mean corpuscular volume' in sample:
            seen_cbc = True
            assert sum(r['panel'] == 'Complete blood count' for r in sample.values()) == 10, draw
            hb, rbc, hct = num('Hemoglobin'), num('Red blood cells'), num('Hematocrit')
            close('Hematocrit', num('Mean corpuscular volume') * rbc / 10, .05)
            close('Mean corpuscular hemoglobin', 10 * hb / rbc, .05)
            close('Mean corpuscular hemoglobin concentration', 100 * hb / hct, .2)
        if 'Neutrophils %' in sample:
            assert sum(r['panel'] == 'White cell differential' for r in sample.values()) == 10, draw
            cells = ['Neutrophil', 'Lymphocyte', 'Monocyte', 'Eosinophil', 'Basophil']
            percentages = [num(cell + 's %') for cell in cells]
            assert isclose(sum(percentages), 100, abs_tol=.001), draw
            for cell, percent in zip(cells, percentages):
                assert 0 <= percent <= 100, draw
                close('Absolute ' + cell.lower() + ' count', num('White blood cells') * percent / 100, .005)
        if 'Bicarbonate (calculated)' in sample:
            kind = draw[-1].split()[0]
            assert kind in ('Capillary', 'Venous', 'Arterial'), draw
            assert ('pO2' in sample) == (kind == 'Arterial'), draw
            assert sample['pH']['panel'] == kind + ' blood gas', draw
            assert sample['pCO2']['unit'] == 'mmHg', draw
            close('Bicarbonate (calculated)', .03 * num('pCO2') * 10 ** (num('pH') - 6.1), .05)
            if {'Sodium (arterial)', 'Chloride (arterial)'} <= sample.keys():
                gap = num('Sodium (arterial)') - num('Chloride (arterial)') - num('Bicarbonate (calculated)')
                assert 3 <= gap <= 25, (draw, gap)
        for label, size in [('Basic metabolic panel', 8), ('Comprehensive metabolic panel', 14)]:
            if any(r['panel'] == label for r in sample.values()):
                seen_chemistry = True
                assert sum(r['panel'] == label for r in sample.values()) == size, draw
                gap = num('Sodium') - num('Chloride') - num('Total CO2')
                assert 3 <= gap <= 25, (draw, gap)
                if size == 14:
                    assert num('Total protein') > num('Albumin'), draw
        if {'Bilirubin, direct', 'Bilirubin, total'} <= sample.keys():
            assert 0 <= num('Bilirubin, direct') <= num('Bilirubin, total'), draw
        if {'Prothrombin time', 'INR'} <= sample.keys():
            close('INR', num('Prothrombin time') / 12, .1)
        if {'Iron', 'Total iron-binding capacity', 'Transferrin saturation'} <= sample.keys():
            close('Transferrin saturation', 100 * num('Iron') / num('Total iron-binding capacity'), .5)
    assert seen_cbc and seen_chemistry

    # Cross-check nearby results within one documented encounter. Different
    # sources, different specimens and distinct collection times remain separate.
    for encounter, results in nearby.items():
        for minute, label, total in results:
            if label != 'Total CO2':
                continue
            for when, other, bicarb in results:
                if other == 'Bicarbonate (calculated)' and abs(minute - when) <= 90:
                    assert abs(total - bicarb) <= 4, (encounter, minute, when, total, bicarb)
