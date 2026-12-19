# SPDX-License-Identifier: 0BSD
"""Regression checks of invented events and provenance. No clinical cutoffs."""
from collections import defaultdict


def check(c):
    by_test = defaultdict(list)
    for row in c.rows:
        by_test[row["date"], row["test"]].append(row)
        assert row["_visit"] in c.visits
        if row["_lab"] and row["status"] != "missing":
            assert row["specimen"] in {"Blood", "Serum", "Stool"}
            assert row["time"] and row["unit"] and float(row["value"]) >= 0
        if row["source"] == "Family log":
            assert not row["_lab"] and row["test"] == "Pain days"
            assert row["unit"] == "days / 7" and 0 <= int(row["value"]) <= 7

    def observation(day, name):
        rows = by_test[day, name]
        assert len(rows) == 1, (day, name)
        return rows[0]

    # Check every original date, numerical value, unit, source and missing state.
    assert len(c.anchors) == 140
    for prior in c.anchors:
        item = observation(prior["Date"], prior["Measure"])
        assert item["unit"] == prior["Unit"] and item["source"] == prior["Source"]
        assert item["_lab"] == (prior["Measure"] in {"Stool calprotectin", "C-reactive protein", "Hemoglobin"})
        if prior["Status"] == "Report missing":
            assert item["status"] == "missing" and item["time"] == item["value"] == ""
        else:
            assert item["status"] == ("corrected" if prior["Status"] == "Corrected" else "final")
            assert float(item["value"]) == float(prior["Value"])

    assert observation("2023-04-11", "Stool calprotectin")["status"] == "missing"
    july, october = "2023-07-10", "2023-10-10"
    for name, x, y in (("Pain days", 6, 2), ("C-reactive protein", 31, 6),
                       ("Stool calprotectin", 1260, 548), ("Hemoglobin", 10.3, 10.8)):
        before, after = observation(july, name), observation(october, name)
        assert [float(r["value"]) for r in (before, after)] == [x, y]
        assert all(before[k] == after[k] for k in ("unit", "source", "specimen", "panel"))
    assert observation(october, "Stool calprotectin")["flag"] == "H"
    assert len(c.history) == 1
    old, fixed, later = c.history[0], observation(july, "Hemoglobin"), observation("2024-01-10", "Hemoglobin")
    assert all(old[k] == fixed[k] for k in ("test", "source", "date", "time", "unit", "panel", "specimen", "_visit"))
    assert old["value"] == later["value"] == "11.3" and later["status"] == "final"
    assert old["flag"] == fixed["flag"] == later["flag"] == "L"
    assert old["_visit"] != later["_visit"] and fixed["status"] == "corrected"
    assert fixed["value"] == "10.3" and sum(r["status"] == "corrected" for r in c.rows) == 1

    # Separate blood and stool collections. Keep adverse events and outpatient
    # review visible without inflating the number of encounters.
    labs = [r for r in c.rows if r["_lab"] and r["status"] != "missing"]
    timed = {(r["date"], r["time"], "stool" if r["specimen"] == "Stool" else "blood") for r in labs}
    assert len(labs) == 2567
    assert sum(t[2] == "blood" for t in timed) == 70 and sum(t[2] == "stool" for t in timed) == 28
    assert len({r["date"] for r in labs}) == 70
    assert len(c.visits) == 129
    assert all(sum(r["date"].startswith(year) and r["test"] == "Hemoglobin" for r in labs) == 4
               for year in ("2017", "2020", "2021"))
    assert sum(r["date"].startswith("2023") and r["test"] == "Hemoglobin" for r in labs) == 12

    urgent = [v for v in c.visits.values() if v["kind"] in {"Urgent", "Admission", "Emergency"}]
    assert sorted((v["date"], v["end"]) for v in urgent) == [
        ("2022-10-24", "2022-10-24"), ("2023-05-15", "2023-05-17")]
    for v in urgent:
        linked = [n for n in c.notes if n.get("visitId") == v["id"]]
        assert {"Treatment", "Report", "Clinical note"} <= {n["kind"] for n in linked}
    hospital = observation("2023-05-16", "Potassium")["_visit"]
    assert sorted((r["date"], r["time"], r["value"]) for r in labs
                  if r["test"] == "Potassium" and r["_visit"] == hospital) == [
        ("2023-05-15", "12:16", "3.1"), ("2023-05-15", "19:42", "3.6"), ("2023-05-16", "06:28", "3.8")]
    assert observation("2023-05-25", "Potassium")["_visit"] != hospital

    reviews = [n for n in c.notes if "review" in n]
    for entry in reviews:
        details = entry["review"]
        source = c.index[details["evidenceId"]]
        assert source["date"] == entry["date"] and source["kind"] == "Treatment"
        assert source["revision"] == details["evidenceRevision"]
        assert entry["revision"] == details["reviewedRevision"]
        assert details["decision"] and details["monitoring"] and details["followUp"]
    assert {n["review"]["name"] for n in reviews if n["review"]["state"] == "active"} == {"Adalimumab"}
    infusions = sorted(n["date"] for n in c.notes
                       if n.get("topic") == "Infliximab" and n.get("status") == "Administered")
    assert len(infusions) == 34 and infusions[-1] == "2023-06-09"
    assert all(r["date"] in infusions for r in labs if r["test"] == "Infliximab trough")
    assert any(n["date"].startswith("2022") and "shorten the interval" in n["review"]["decision"].lower()
               for n in reviews)
    assert any(n["date"] == "2026-04-08" and n.get("status") == "Open" for n in c.notes)
    for story in c.stories:
        assert any(n.get("visitId") == story["visitId"] and n["kind"] == "Treatment" for n in c.notes)
        assert any(r["_visit"] == story["visitId"] for r in labs)
    start = c.stories[0]["visitId"]
    assert c.visits[start]["date"] == october
    assert any(n.get("visitId") == start and "still" in n["text"] and "tired" in n["text"] for n in c.notes)
    assert any(n.get("visitId") == start and n["date"] == "2023-10-17" and "healing" in n["text"] for n in c.notes)
