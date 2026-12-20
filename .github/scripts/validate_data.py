"""
Post-sync data checks for the PTIT Focus dashboard.

Runs after sync_dmf.py and before the bot commits. Two levels:

  ERROR  rules that must always hold (structure, sums, unit identities).
         Any error makes the script exit 1, so the workflow stops and the
         previous, good data stays on the site.
  WARN   plausibility checks on the newest months only (jumps, missing big
         fields, odd heating values, stale data). They never block; they
         are listed in the job summary for a person to look at.

Usage:
  python .github/scripts/validate_data.py              # check, exit 1 on errors
  python .github/scripts/validate_data.py --history    # replay the WARN rules on
                                                       # every month (calibration)
"""

from __future__ import annotations

import calendar
import collections
import datetime as dt
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(os.environ.get("VALIDATE_DATA_DIR") or ROOT / "frontend" / "public" / "data")

GAS, COND, CRUDE = "ก๊าซธรรมชาติ", "ก๊าซธรรมชาติเหลว", "น้ำมันดิบ"
P_GAS = "ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)"
P_GAS_BOE = "ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"
P_COND = "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)"
P_COND_BOE = "ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"
P_CRUDE = "น้ำมันดิบ (บาร์เรล/วัน)"
P_BOE = "รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"

# Month-on-month change (per day) above which the national total is flagged.
# Calibrated on 2566-2569: crude and condensate move by the cargo, so they swing
# far more than gas. Tune with --history.
JUMP_LIMITS = {
    "sales": {"gas_mmscf": 20, "cond_bbl": 75, "crude_bbl": 75, "value": 40},
    "production": {P_GAS: 15, P_COND: 40, P_CRUDE: 40, P_BOE: 15},
}
RECENT_MONTHS = 2          # WARN rules look at this many newest months
BIG_FIELD_SHARE = 0.03     # a field this big last month should not vanish
HEATING_RANGE = (500, 2000)  # BTU/SCF sanity range, gas rows with at least 1 MMSCF
HEATING_SHIFT = 15         # % away from the field's own 12-month median
WELLHEAD_JUMP = 50         # % change of a field's own gas price, month on month
STALE_MONTHS = 4           # newest month older than this vs today -> warn

errors: list[str] = []
warnings: list[str] = []


def num(v) -> float:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else 0.0


def load(name: str):
    try:
        with open(DATA / name, encoding="utf-8") as f:
            return json.load(f)
    except Exception as exc:  # noqa: BLE001 - report any unreadable file
        errors.append(f"อ่านไฟล์ `{name}` ไม่ได้: {exc}")
        return None


def columnar(name: str) -> list[dict]:
    d = load(name)
    if not d:
        return []
    cols = d.get("columns", [])
    return [dict(zip(cols, r)) for r in d.get("rows", [])]


def ym(r) -> tuple[int, int]:
    return int(r["ปี"]), int(r["ลำดับเดือน"])


def label(k: tuple[int, int]) -> str:
    return f"{k[1]:02d}/{k[0]}"


def pct(a: float, b: float) -> float | None:
    return None if a == 0 else (b / a - 1) * 100


# ---------------------------------------------------------------- loading
def load_dataset(kind: str, master_name: str) -> list[dict]:
    """Latest year comes from the master file (what the site uses); older years
    from the per-year files. Also checks the two copies of the latest year agree."""
    master = load(master_name)
    recs = list((master or {}).get("flat_records", []))
    master_years = {str(int(r["ปี"])) for r in recs}
    for f in sorted((DATA / kind).glob("*.json")):
        year_rows = columnar(f"{kind}/{f.name}")
        if f.stem in master_years:
            if len(year_rows) != sum(1 for r in recs if str(int(r["ปี"])) == f.stem):
                errors.append(f"{kind}: ปี {f.stem} ใน `{master_name}` กับ `{kind}/{f.name}` มีจำนวนแถวไม่เท่ากัน")
            continue
        if not year_rows:
            errors.append(f"{kind}: ไฟล์ `{kind}/{f.name}` ไม่มีข้อมูล")
        recs += year_rows
    return recs


# ---------------------------------------------------------------- ERROR rules
def check_structure(kind: str, recs: list[dict], index: dict | None):
    bad = [r for r in recs if not (1 <= int(r["ลำดับเดือน"]) <= 12)]
    if bad:
        errors.append(f"{kind}: ลำดับเดือนนอกช่วง 1–12 จำนวน {len(bad)} แถว")
    if index is None:
        return
    have: dict[str, set[int]] = collections.defaultdict(set)
    for r in recs:
        have[str(int(r["ปี"]))].add(int(r["ลำดับเดือน"]))
    listed = index.get(kind, {})
    for y in sorted(set(have) | set(listed)):
        if sorted(have.get(y, [])) != sorted(listed.get(y, [])):
            errors.append(f"{kind}: `years_index.json` ปี {y} ไม่ตรงกับเดือนที่มีข้อมูลจริง")


def check_production(recs: list[dict]):
    for col in (P_GAS, P_COND, P_CRUDE, P_BOE):
        n = sum(1 for r in recs if num(r.get(col)) < 0)
        if n:
            errors.append(f"production: `{col}` ติดลบ {n} แถว")
    n = sum(
        1 for r in recs
        if abs(num(r[P_GAS_BOE]) + num(r[P_COND_BOE]) + num(r[P_CRUDE]) - num(r[P_BOE])) > 1
    )
    if n:
        errors.append(f"production: BOE รวม ≠ ก๊าซ + คอนเดนเสท + น้ำมันดิบ (BOE) {n} แถว")
    n = [
        r for r in recs
        if not 0 <= num(r.get("จำนวนวันที่ผลิต")) <= calendar.monthrange(int(r["ปี"]) - 543, int(r["ลำดับเดือน"]))[1]
    ]
    if n:
        errors.append(f"production: จำนวนวันที่ผลิตเกินจำนวนวันในเดือน {len(n)} แถว เช่น {n[0]['Lookup_Key']} {label(ym(n[0]))}")


def check_sales(recs: list[dict]):
    for col in ("ปริมาณการขาย_หน่วยหลัก", "ปริมาณการขาย_บาร์เรล", "ปริมาณการขาย_MMSCF", "ส่งออก_บาร์เรล"):
        n = sum(1 for r in recs if num(r.get(col)) < 0)
        if n:
            errors.append(f"sales: `{col}` ติดลบ {n} แถว")
    crude = [r for r in recs if r["ประเภทปิโตรเลียม"] == CRUDE]
    n = sum(1 for r in crude if num(r["ส่งออก_บาร์เรล"]) > num(r["ปริมาณการขาย_บาร์เรล"]) + 0.5)
    if n:
        errors.append(f"sales: ส่งออกมากกว่ายอดขายน้ำมันดิบ {n} แถว")
    n = sum(
        1 for r in crude
        if abs(num(r["ในประเทศ_บาร์เรล"]) + num(r["ส่งออก_บาร์เรล"]) - num(r["ปริมาณการขาย_บาร์เรล"])) > 1
    )
    if n:
        errors.append(f"sales: ในประเทศ + ส่งออก ≠ ยอดขายน้ำมันดิบ {n} แถว")


def national_sales(recs: list[dict]) -> dict:
    agg: dict = collections.defaultdict(lambda: collections.defaultdict(float))
    for r in recs:
        t = r["ประเภทปิโตรเลียม"]
        if "LPG" in t:
            continue  # LPG is outside every executive total
        a = agg[ym(r)]
        if t == GAS:
            a["gas_mmscf"] += num(r["ปริมาณการขาย_MMSCF"])
            a["gas_value"] += num(r["มูลค่าการขาย_บาท"])
        elif t == COND:
            a["cond_bbl"] += num(r["ปริมาณการขาย_บาร์เรล"])
            a["cond_value"] += num(r["มูลค่าการขาย_บาท"])
        elif t == CRUDE:
            a["crude_bbl"] += num(r["ปริมาณการขาย_บาร์เรล"])
            a["crude_export_bbl"] += num(r["ส่งออก_บาร์เรล"])
            a["crude_value"] += num(r["มูลค่าการขาย_บาท"])
        a["value"] += num(r["มูลค่าการขาย_บาท"])
        a["royalty"] += num(r["ค่าภาคหลวง_บาท"])
    return agg


def check_sales_summary(summary: dict | None, agg: dict):
    if summary is None:
        return
    months = {(m["year"], m["month"]): m for m in summary.get("months", [])}
    if set(months) != set(agg):
        missing = sorted(set(agg) - set(months))
        extra = sorted(set(months) - set(agg))
        errors.append(
            "sales_summary: เดือนไม่ตรงกับข้อมูลรายแหล่ง"
            + (f" ขาด {', '.join(map(label, missing[:5]))}" if missing else "")
            + (f" เกิน {', '.join(map(label, extra[:5]))}" if extra else "")
        )
    for k, m in sorted(months.items()):
        a = agg.get(k, {})
        for f in ("gas_mmscf", "gas_value", "cond_bbl", "cond_value", "crude_bbl",
                  "crude_export_bbl", "crude_value", "value", "royalty"):
            if abs(m[f] - a.get(f, 0)) > max(1.0, abs(m[f]) * 1e-6):
                errors.append(f"sales_summary {label(k)}: `{f}` = {m[f]:,.2f} แต่ผลรวมรายแหล่ง = {a.get(f, 0):,.2f}")
                break
        if abs(m["value"] - m["gas_value"] - m["cond_value"] - m["crude_value"]) > 1:
            errors.append(f"sales_summary {label(k)}: มูลค่ารวม ≠ ก๊าซ + คอนเดนเสท + น้ำมันดิบ")
        if m.get("days") != calendar.monthrange(k[0] - 543, k[1])[1]:
            errors.append(f"sales_summary {label(k)}: จำนวนวัน {m.get('days')} ไม่ตรงกับปฏิทิน")


def check_field_annual(fa: dict | None, agg: dict):
    """sales_field_annual.json: each year's field values add up to the national sales value."""
    if fa is None:
        return
    years: dict = collections.defaultdict(float)
    months: dict = collections.defaultdict(int)
    for (y, _m), a in agg.items():
        years[y] += a.get("value", 0.0)
        months[y] += 1
    got = {int(y): v for y, v in fa.get("years", {}).items()}
    if set(got) != set(years):
        errors.append("sales_field_annual: ปีในไฟล์ไม่ตรงกับปีที่มีข้อมูลการขาย")
    for y, fields in got.items():
        total = sum(sum(v[:3]) for v in fields.values())  # [gas, condensate, crude, area, contract]
        # Each field's 3 product values are rounded to whole baht: up to 1.5 baht off per field
        if abs(total - years.get(y, 0.0)) > max(len(fields) * 2, 1):
            errors.append(f"sales_field_annual {y}: ผลรวมรายแหล่ง {total:,.0f} ≠ ยอดขายทั้งประเทศ {years.get(y, 0.0):,.0f}")
        if int(fa.get("months", {}).get(str(y), 0)) != months.get(y, 0):
            errors.append(f"sales_field_annual {y}: จำนวนเดือนไม่ตรงกับข้อมูล")


def check_sales_vs_production(svp: dict | None, agg: dict, prod: list):
    """sales_vs_production_summary.json: sold volumes match the sales rows, produced volumes match
    the production rows weighted by producing days (Fang/DEDP left out)."""
    if svp is None:
        return
    made: dict = collections.defaultdict(lambda: [0.0, 0.0, 0.0])
    cols = ("ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)", "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)", "น้ำมันดิบ (บาร์เรล/วัน)")
    for r in prod:
        if r.get("ประเภทสัญญา") == "DEDP":
            continue
        y, m = ym(r)
        cal = calendar.monthrange(y - 543, m)[1]
        d = num(r.get("จำนวนวันที่ผลิต"))
        d = d if 0 < d <= cal else cal
        for k, c in enumerate(cols):
            made[(y, m)][k] += num(r.get(c)) * d
    keys = {(int(k) // 100, int(k) % 100) for k in svp.get("months", {})}
    want = set(agg) | {k for k, v in made.items() if any(v)}
    if keys != want:
        errors.append(f"sales_vs_production: เดือนในไฟล์ไม่ตรงกับข้อมูล (ขาด {len(want - keys)} เกิน {len(keys - want)})")
    for key, areas in svp.get("months", {}).items():
        k = (int(key) // 100, int(key) % 100)
        tot = [sum(a[i] for a in areas) for i in range(6)]
        a = agg.get(k, {})
        for i, f in enumerate(("gas_mmscf", "cond_bbl", "crude_bbl")):
            if abs(tot[3 + i] - a.get(f, 0.0)) > max(1.0, abs(a.get(f, 0.0)) * 1e-6):
                errors.append(f"sales_vs_production {label(k)}: ขาย `{f}` = {tot[3 + i]:,.1f} แต่ข้อมูลการขาย = {a.get(f, 0.0):,.1f}")
            if abs(tot[i] - made[k][i]) > max(1.0, made[k][i] * 1e-6):
                errors.append(f"sales_vs_production {label(k)}: ผลิตรายการที่ {i} = {tot[i]:,.1f} แต่ข้อมูลการผลิต = {made[k][i]:,.1f}")
    if svp.get("lastSale") != (max(agg) and max(agg)[0] * 100 + max(agg)[1]):
        errors.append("sales_vs_production: lastSale ไม่ตรงกับเดือนล่าสุดของข้อมูลการขาย")


def check_production_kpis(master: dict | None):
    if not master:
        return
    recs, k = master.get("flat_records", []), master.get("kpis", {})
    if not recs:
        errors.append("production_master: ไม่มีข้อมูลปีล่าสุด")
        return
    last = max(int(r["ลำดับเดือน"]) for r in recs)
    boe = sum(num(r[P_BOE]) for r in recs if int(r["ลำดับเดือน"]) == last)
    if abs(boe - num(k.get("latest_boed"))) > 1:
        errors.append(f"production_master: KPI BOED {num(k.get('latest_boed')):,.2f} ≠ ผลรวมเดือนล่าสุด {boe:,.2f}")
    if int(k.get("reporting_year_be", 0)) != int(recs[0]["ปี"]):
        errors.append("production_master: ปีใน KPI ไม่ตรงกับปีของข้อมูล")


def check_manifest(manifest: dict | None, prod_master: dict | None, sales_master: dict | None,
                   prod_all: list, sales_all: list):
    if not manifest:
        return
    pairs = [
        ("production_records", len((prod_master or {}).get("flat_records", []))),
        ("sales_records", len((sales_master or {}).get("flat_records", []))),
        ("production_records_all_years", len(prod_all)),
        ("sales_records_all_years", len(sales_all)),
    ]
    for key, actual in pairs:
        if manifest.get(key) != actual:
            errors.append(f"sync_manifest: `{key}` = {manifest.get(key)} แต่นับได้ {actual}")
    if manifest.get("status") != "success":
        errors.append(f"sync_manifest: สถานะการซิงก์ = {manifest.get('status')}")


# ---------------------------------------------------------------- WARN rules
def warn_jumps(kind: str, series: dict, months: list, fields: dict):
    for k in months:
        i = ALL_KEYS[kind].index(k)
        if i == 0:
            continue
        prev = ALL_KEYS[kind][i - 1]
        # Sales are monthly totals: compare per day. Production is already a daily rate.
        days = (lambda key: calendar.monthrange(key[0] - 543, key[1])[1]) if kind == "sales" else (lambda key: 1)
        for f, limit in fields.items():
            a = series[prev][f] / days(prev)
            b = series[k][f] / days(k)
            c = pct(a, b)
            if c is not None and abs(c) > limit:
                warnings.append(f"{kind} {label(k)}: `{f}` ทั้งประเทศเปลี่ยน {c:+.1f}% จากเดือนก่อน (เกณฑ์ ±{limit}%)")


def warn_missing_big_fields(kind: str, recs: list[dict], months: list, key: str, measure):
    by_month: dict = collections.defaultdict(lambda: collections.defaultdict(float))
    for r in recs:
        by_month[ym(r)][r[key]] += measure(r)
    for k in months:
        i = ALL_KEYS[kind].index(k)
        if i == 0:
            continue
        prev = by_month[ALL_KEYS[kind][i - 1]]
        total = sum(v for v in prev.values() if v > 0) or 1
        now = {f for f, v in by_month[k].items() if v > 0}
        for field, v in prev.items():
            if v / total < BIG_FIELD_SHARE or field in now:
                continue
            # Production keys are area_block_field: the same block or field under a new
            # key means DMF changed how it reports the field, not that output stopped
            parts = field.split("_")
            renamed = sorted(
                f for f in now
                if kind == "production" and len(parts) >= 3 and len(f.split("_")) >= 3
                and f not in prev and (f.split("_")[1] == parts[1] or f.split("_")[-1] == parts[-1])
            )
            if renamed:
                warnings.append(
                    f"{kind} {label(k)}: รหัส `{field}` เปลี่ยนเป็น {', '.join(f'`{f}`' for f in renamed)}"
                    " — ตรวจว่ากราฟรายแหล่งต่อเนื่อง (Mapping)"
                )
            else:
                warnings.append(f"{kind} {label(k)}: `{field}` หายไป (เดือนก่อนมีสัดส่วน {v / total:.1%})")


def warn_sales_rows(recs: list[dict], months: set):
    by_field_price: dict = collections.defaultdict(dict)
    by_field_hv: dict = collections.defaultdict(dict)
    for r in recs:
        if r["ประเภทปิโตรเลียม"] == GAS and num(r["ปริมาณการขาย_MMSCF"]) >= 1:
            by_field_hv[r["แหล่ง_ไฟล์ดิบ"]][ym(r)] = num(r["ค่าความร้อน_Heating_Value_BTU_per_SCF"])
    for r in recs:
        k = ym(r)
        if r["ประเภทปิโตรเลียม"] == GAS and num(r["ปริมาณการขาย_MMSCF"]) >= 1:
            by_field_price[r["แหล่ง_ไฟล์ดิบ"]][k] = num(r["มูลค่าการขาย_บาท"]) / num(r["ปริมาณการขาย_MMBTU"]) if num(r["ปริมาณการขาย_MMBTU"]) else 0
        if k not in months:
            continue
        if num(r["มูลค่าการขาย_บาท"]) < 0 or num(r["ค่าภาคหลวง_บาท"]) < 0:
            warnings.append(f"sales {label(k)}: `{r['แหล่ง_ไฟล์ดิบ']}` ({r['ประเภทปิโตรเลียม']}) มูลค่าหรือค่าภาคหลวงติดลบ — ตรวจว่าเป็นการปรับย้อนหลังของ DMF")
        if r["ประเภทปิโตรเลียม"] == GAS and num(r["ปริมาณการขาย_MMSCF"]) >= 1:
            hv = num(r["ค่าความร้อน_Heating_Value_BTU_per_SCF"])
            past = sorted([v for kk, v in sorted(by_field_hv[r["แหล่ง_ไฟล์ดิบ"]].items()) if kk < k][-12:])
            median = past[len(past) // 2] if len(past) >= 3 else None
            if not HEATING_RANGE[0] <= hv <= HEATING_RANGE[1]:
                warnings.append(f"sales {label(k)}: `{r['แหล่ง_ไฟล์ดิบ']}` ค่าความร้อนก๊าซ {hv:,.0f} BTU/SCF ผิดปกติ (นอกช่วง {HEATING_RANGE[0]}–{HEATING_RANGE[1]})")
            elif median and abs(hv / median - 1) * 100 > HEATING_SHIFT:
                warnings.append(f"sales {label(k)}: `{r['แหล่ง_ไฟล์ดิบ']}` ค่าความร้อนก๊าซ {hv:,.0f} BTU/SCF ต่างจากค่ากลาง 12 เดือนของแหล่งนี้ ({median:,.0f}) เกิน {HEATING_SHIFT}%")
    keys = ALL_KEYS["sales"]
    for field, prices in by_field_price.items():
        for k in months:
            if k not in prices or keys.index(k) == 0:
                continue
            prev = keys[keys.index(k) - 1]
            c = pct(prices.get(prev, 0), prices[k])
            if c is not None and abs(c) > WELLHEAD_JUMP:
                warnings.append(f"sales {label(k)}: ราคาปากหลุมก๊าซของ `{field}` เปลี่ยน {c:+.0f}% จากเดือนก่อน")


def warn_stale(kind: str):
    if not ALL_KEYS[kind]:
        return
    y, m = ALL_KEYS[kind][-1]
    today = dt.date.today()
    age = (today.year + 543 - y) * 12 + today.month - m
    if age > STALE_MONTHS:
        warnings.append(f"{kind}: เดือนล่าสุดคือ {label((y, m))} ห่างจากวันนี้ {age} เดือน — DMF อาจยังไม่ออกข้อมูลใหม่ หรือการดาวน์โหลดมีปัญหา")


# ---------------------------------------------------------------- main
ALL_KEYS: dict[str, list] = {}


def main() -> int:
    history = "--history" in sys.argv
    index = load("years_index.json")
    prod_master = load("production_master.json")
    sales_master = load("sales_master.json")
    summary = load("sales_summary.json")
    manifest = load("sync_manifest.json")

    prod = load_dataset("production", "production_master.json")
    sales = load_dataset("sales", "sales_master.json")

    check_structure("production", prod, index)
    check_structure("sales", sales, index)
    check_production(prod)
    check_sales(sales)
    agg = national_sales(sales)
    check_sales_summary(summary, agg)
    check_field_annual(load("sales_field_annual.json"), agg)
    check_sales_vs_production(load("sales_vs_production_summary.json"), agg, prod)
    check_production_kpis(prod_master)
    check_manifest(manifest, prod_master, sales_master, prod, sales)

    prod_nat: dict = collections.defaultdict(lambda: collections.defaultdict(float))
    for r in prod:
        for f in JUMP_LIMITS["production"]:
            prod_nat[ym(r)][f] += num(r[f])
    ALL_KEYS["production"] = sorted(prod_nat)
    ALL_KEYS["sales"] = sorted(agg)

    for kind, series, recs, key, measure in (
        ("production", prod_nat, prod, "Lookup_Key", lambda r: num(r[P_BOE])),
        # Gas only: crude and condensate sell by the cargo, so a month without a sale is normal
        ("sales", agg, sales, "แหล่ง_ไฟล์ดิบ",
         lambda r: num(r["มูลค่าการขาย_บาท"]) if r["ประเภทปิโตรเลียม"] == GAS else 0.0),
    ):
        months = ALL_KEYS[kind] if history else ALL_KEYS[kind][-RECENT_MONTHS:]
        warn_jumps(kind, series, months, JUMP_LIMITS[kind])
        warn_missing_big_fields(kind, recs, months, key, measure)
        if kind == "sales":
            warn_sales_rows(recs, set(months))
        if not history:
            warn_stale(kind)

    report(prod, sales, history)
    return 1 if errors else 0


def report(prod: list, sales: list, history: bool):
    latest = lambda k: label(ALL_KEYS[k][-1]) if ALL_KEYS.get(k) else "-"
    lines = [
        "## ตรวจข้อมูลหลังซิงก์",
        "",
        f"ข้อมูลการผลิต {len(prod):,} แถว ถึง {latest('production')} · ข้อมูลการขาย {len(sales):,} แถว ถึง {latest('sales')}",
        "",
    ]
    if errors:
        lines += [f"### ❌ ข้อผิดพลาด {len(errors)} รายการ: ไม่ commit ข้อมูลชุดนี้ เว็บยังใช้ข้อมูลชุดก่อน", ""]
        lines += [f"- {e}" for e in errors[:50]]
        lines.append("")
    else:
        lines += ["### ✅ กติกาความถูกต้องผ่านทั้งหมด", ""]
    scope = "ทุกเดือน (โหมด --history)" if history else f"{RECENT_MONTHS} เดือนล่าสุด"
    if warnings:
        lines += [f"### ⚠️ คำเตือน {len(warnings)} รายการ ({scope}): ข้อมูลขึ้นเว็บตามปกติ ควรเปิดดู", ""]
        lines += [f"- {w}" for w in (warnings if history else warnings[:200])]
    else:
        lines += [f"### ไม่มีคำเตือน ({scope})"]
    text = "\n".join(lines) + "\n"
    sys.stdout.reconfigure(encoding="utf-8")
    print(text)
    summary_file = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_file:
        with open(summary_file, "a", encoding="utf-8") as f:
            f.write(text)


if __name__ == "__main__":
    sys.exit(main())
