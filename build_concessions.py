"""Converts the DMF rights-holder spreadsheet into the JSON used by the web page.

Source: https://www.dmf.go.th/list/data/index/menu/593035/groupid/1
Yearly update: save the new file in data/dmf_holders/ and run
    python build_concessions.py data/dmf_holders/<file>.xlsx <as-of date YYYY-MM-DD>
"""
import json
import re
import sys
from collections import Counter

import openpyxl

OUTPUT = "frontend/src/data/concessions.json"
SOURCE_URL = "https://www.dmf.go.th/list/data/index/menu/593035/groupid/1"


def clean(value):
    return " ".join(str(value or "").split())


def company_key(name):
    """One key per company: DMF spells the same company in slightly different ways."""
    key = name.lower().replace("limited", "ltd")
    key = re.sub(r"b ?8[ /]32", "b832", key)
    return re.sub(r"[^a-z0-9ก-๙]", "", key)


def main(path, as_of):
    sheet = openpyxl.load_workbook(path, data_only=True).worksheets[0]
    header = [clean(c.value) for c in sheet[1]]
    expected = ["Contract. No.", "Block", "Area", "Contractor(s)"]
    if header[:4] != expected:
        raise SystemExit(f"Unexpected columns {header[:4]}; check the new file layout")

    rows = []
    for values in sheet.iter_rows(min_row=2, values_only=True):
        contract, block, area, name, name_th, share, kind, _round, issued, status, remark = (
            list(values) + [None] * 11
        )[:11]
        if not clean(block) or not clean(name):
            continue
        stars = len(clean(name)) - len(clean(name).lstrip("*"))
        rows.append(
            {
                "contract": clean(contract),
                "block": clean(block).rstrip("#"),
                "area": "Onshore" if clean(area) == "Onshore" else "Offshore",
                "name": clean(name).lstrip("*"),
                "nameTh": clean(name_th).lstrip("*"),
                "stars": stars,
                "share": round(float(share), 4),
                "type": clean(kind),
                "issued": issued.strftime("%Y-%m-%d") if hasattr(issued, "strftime") else clean(issued),
                "remark": clean(remark),
            }
        )

    spellings = Counter(r["name"] for r in rows)
    display = {}
    for name, _count in spellings.most_common():
        display.setdefault(company_key(name), name)

    blocks = {}
    for r in rows:
        key = (r["block"], r["remark"])
        block = blocks.get(key)
        if block is None:
            block = blocks[key] = {
                "id": f"{r['block']}|{r['remark']}",
                "block": r["block"],
                "contract": r["contract"],
                "area": r["area"],
                "type": r["type"],
                "issued": r["issued"],
                "remark": r["remark"],
                "holders": [],
            }
        block["contract"] = block["contract"] or r["contract"]
        block["holders"].append(
            {
                "name": display[company_key(r["name"])],
                "nameTh": r["nameTh"],
                "share": r["share"],
                "operator": r["stars"] == 1,
            }
        )

    problems = []
    for block in blocks.values():
        holders = block["holders"]
        operators = [h for h in holders if h["operator"]]
        # "marked": DMF's "*"; "sole": only one holder; "unknown": left blank rather than guessed
        if operators:
            block["operatorBasis"] = "marked"
        elif len(holders) == 1:
            holders[0]["operator"] = True
            block["operatorBasis"] = "sole"
        else:
            block["operatorBasis"] = "unknown"
        holders.sort(key=lambda h: -h["share"])
        total = sum(h["share"] for h in holders)
        if abs(total - 100) > 0.05 or len(operators) > 1:
            problems.append(f"{block['id']}: shares {total:.2f}, operators {len(operators)}")

    payload = {"asOf": as_of, "sourceUrl": SOURCE_URL, "blocks": list(blocks.values())}
    with open(OUTPUT, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=1)
        handle.write("\n")

    print(f"{len(rows)} holder rows -> {len(blocks)} blocks, {len(display)} companies -> {OUTPUT}")
    print("check:", problems or "every block sums to 100% with at most one marked operator")
    print("companies:", sorted(display.values()))
    print("operator unknown:", [b["id"] for b in blocks.values() if b["operatorBasis"] == "unknown"])


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
