#!/usr/bin/env python3
"""
sync_dmf.py - Headless ETL Pipeline for DMF Hydrocarbon Data Sync
Executed via GitHub Actions (scheduled / workflow_dispatch) or CLI.
Extracts, validates, cleans, maps, and normalizes domestic production & sales data.
Outputs clean static JSON for Next.js frontend and Excel flat tables for PTIT analysts.
"""

import os
import sys
import re
import io
import json
import glob
import time
import hashlib
import calendar
import datetime
import math
from pathlib import Path

import openpyxl
import numpy as np
import pandas as pd

# Ensure UTF-8 stdout for Windows consoles
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def clean_for_json(data):
    """Recursively clean data structures to ensure 100% valid JSON (no NaN or Infinity)."""
    if isinstance(data, dict):
        return {k: clean_for_json(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [clean_for_json(v) for v in data]
    elif isinstance(data, float):
        if math.isnan(data) or math.isinf(data):
            return 0.0
        return data
    elif pd.isna(data):
        return None
    return data

# Path configurations
SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent

# Input Master Files
MASTER_MAPPING_FILE = REPO_ROOT / "master_mapping.xlsx"
SALE_MAPPING_FILE = REPO_ROOT / "sale_master_mapping.xlsx"
FANG_MASTER_JSON = REPO_ROOT / "fang_production_master.json"

# Output Locations
DATA_DIR = REPO_ROOT / "data"
FRONTEND_DATA_DIR = REPO_ROOT / "frontend" / "public" / "data"
STANDALONE_PUBLIC_DATA_DIR = Path("D:/ptit-dashboard-next/public/data")
STANDALONE_DATA_DIR = Path("D:/ptit-dashboard-next/data")
EXCEL_OUTPUT_DIR = REPO_ROOT / "output"

PRODUCTION_JSON = DATA_DIR / "production_master.json"
SALES_JSON = DATA_DIR / "sales_master.json"
MANIFEST_JSON = DATA_DIR / "sync_manifest.json"

EXCEL_PROD_OUTPUT = EXCEL_OUTPUT_DIR / "petroleum_production_flat_table.xlsx"
EXCEL_SALE_OUTPUT = EXCEL_OUTPUT_DIR / "petroleum_sale_flat_table.xlsx"

# Import live stream module if in path
sys.path.insert(0, str(REPO_ROOT))
try:
    import dmf_live_stream as dmf
except ImportError:
    dmf = None
try:
    import field_mapping
except ImportError:
    field_mapping = None

# Thai Month References
THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
]
MONTH_ORDER = {m: i + 1 for i, m in enumerate(THAI_MONTHS)}
DAYS_IN_MONTH = {
    'มกราคม': 31, 'กุมภาพันธ์': 28, 'มีนาคม': 31, 'เมษายน': 30,
    'พฤษภาคม': 31, 'มิถุนายน': 30, 'กรกฎาคม': 31, 'สิงหาคม': 31,
    'กันยายน': 30, 'ตุลาคม': 31, 'พฤศจิกายน': 30, 'ธันวาคม': 31
}

def get_days_in_month(month_name, year_val=2569):
    """Accurate days count with leap-year (29 Feb) handling."""
    try:
        y_int = int(year_val)
        y_ce = y_int - 543 if y_int > 2400 else y_int
    except Exception:
        y_ce = 2026
    m_clean = str(month_name).strip()
    if m_clean == 'กุมภาพันธ์':
        if (y_ce % 4 == 0 and y_ce % 100 != 0) or (y_ce % 400 == 0):
            return 29
        return 28
    return DAYS_IN_MONTH.get(m_clean, 30)

def clean_number(val):
    if val is None or val == '':
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        clean_str = re.sub(r'[, \t\n]', '', val)
        try:
            return float(clean_str)
        except ValueError:
            return 0.0
    return 0.0

def normalize_text(text):
    if not text:
        return ''
    return re.sub(r'\s+', ' ', str(text)).strip()

# DMF sometimes spaces a block code ("G 8/50" in Apr-Aug 2568); join it so it is the same field as "G8/50"
BLOCK_CODE_SPACE_RE = re.compile(r'\b([A-Z]{1,3})\s+(\d+[A-Z]?/\d+)')

def normalize_code(text):
    return BLOCK_CODE_SPACE_RE.sub(r'\1\2', normalize_text(text))

def normalize_production_codes(df):
    """Apply normalize_code to rows already in the year cache (parsed before the rule existed)."""
    if df.empty:
        return df
    df = df.copy()
    for col in ('แปลง_ไฟล์ดิบ', 'แหล่ง_ไฟล์ดิบ'):
        df[col] = df[col].map(normalize_code)
    df['Lookup_Key'] = df['พื้นที่'].astype(str) + '_' + df['แปลง_ไฟล์ดิบ'] + '_' + df['แหล่ง_ไฟล์ดิบ']
    return df

def get_merged_cell_value(ws, row, col):
    for rng in ws.merged_cells.ranges:
        if row >= rng.min_row and row <= rng.max_row and col >= rng.min_col and col <= rng.max_col:
            return ws.cell(rng.min_row, rng.min_col).value
    return ws.cell(row, col).value

def load_master_mapping():
    if os.path.exists(MASTER_MAPPING_FILE):
        return pd.read_excel(MASTER_MAPPING_FILE)
    cols = [
        "Lookup_Key", "พื้นที่", "แปลง_ไฟล์ดิบ", "แหล่ง_ไฟล์ดิบ",
        "PTIT_Region", "PTIT_Operator_Field", "PTIT_Order",
        "ผู้ดำเนินการ", "แอ่งปิโตรเลียม", "ประเภทสัญญา"
    ]
    return pd.DataFrame(columns=cols)

def load_sale_master_mapping():
    if os.path.exists(SALE_MAPPING_FILE):
        return pd.read_excel(SALE_MAPPING_FILE)
    cols = ["แหล่ง_ไฟล์ดิบ", "พื้นที่", "ผู้ดำเนินการ", "แอ่งปิโตรเลียม", "ประเภทสัญญา", "หมายเหตุ"]
    return pd.DataFrame(columns=cols)

def load_fang_master():
    """Fang monthly crude (BPD) from fang_production_master.json, the single source written by the web admin page.

    A missing or malformed file stops the run on purpose: carrying on would publish Fang as 0 or as stale
    figures, while a failed run leaves the last good data on the site and shows red in GitHub Actions."""
    if not os.path.exists(FANG_MASTER_JSON):
        raise RuntimeError(f"fang_production_master.json not found at {FANG_MASTER_JSON}; stopping so no wrong Fang figures are published")
    try:
        with open(FANG_MASTER_JSON, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception as ex:
        raise RuntimeError(f"fang_production_master.json is not valid JSON ({ex}); stopping so no wrong Fang figures are published") from ex

    if not isinstance(data, dict) or not data:
        raise RuntimeError("fang_production_master.json must be an object of years; stopping")
    clean = {}
    for year, months in data.items():
        if not str(year).isdigit() or not isinstance(months, dict):
            raise RuntimeError(f"fang_production_master.json: bad year entry {year!r}; stopping")
        clean[str(year)] = {}
        for month, value in months.items():
            if month not in MONTH_ORDER:
                raise RuntimeError(f"fang_production_master.json: unknown month {month!r} in {year}; stopping")
            try:
                number = float(value)
            except (TypeError, ValueError) as ex:
                raise RuntimeError(f"fang_production_master.json: {month} {year} is not a number ({value!r}); stopping") from ex
            if not math.isfinite(number) or number < 0:
                raise RuntimeError(f"fang_production_master.json: {month} {year} must be 0 or more ({value!r}); stopping")
            clean[str(year)][month] = number
    return clean

def inject_fang_to_dataframe(df_source):
    if df_source is None or df_source.empty:
        return df_source
    df_clean = df_source[df_source.get('ผู้ดำเนินการ', '') != 'Defence Energy Department'].copy()
    fang_data = load_fang_master()
    fang_rows = []
    years_in_data = [str(y) for y in df_clean['ปี'].dropna().unique().tolist()] if 'ปี' in df_clean.columns else ['2569']

    for y_str in years_in_data:
        y_fang = fang_data.get(y_str, {})
        for m_name, m_ord in MONTH_ORDER.items():
            val = float(y_fang.get(m_name, 0.0))
            if val > 0:
                y_val = int(y_str) if y_str.isdigit() else y_str
                days_cnt = get_days_in_month(m_name, y_val)
                fang_rows.append({
                    'ปี': y_val,
                    'เดือน': m_name,
                    'ลำดับเดือน': m_ord,
                    'พื้นที่': 'บนบก',
                    'PTIT_Region': 'Onshore',
                    'PTIT_Operator_Field': 'Defence Energy Department / Fang',
                    'PTIT_Order': 13,
                    'ผู้ดำเนินการ': 'Defence Energy Department',
                    'แอ่งปิโตรเลียม': 'Fang Basin',
                    'ประเภทสัญญา': 'DEDP',
                    'ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)': 0.0,
                    'ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': 0.0,
                    'ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)': 0.0,
                    'ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': 0.0,
                    'น้ำมันดิบ (บาร์เรล/วัน)': val,
                    'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': val,
                    'จำนวนวันที่ผลิต': days_cnt,
                    'หมายเหตุ': 'ข้อมูลจากกรมการพลังงานทหาร (DEDP)',
                    'แปลง_ไฟล์ดิบ': 'Fang',
                    'แหล่ง_ไฟล์ดิบ': 'Fang',
                    'Lookup_Key': 'บนบก_Fang_Fang',
                    'ไฟล์ที่มา': 'DEDP_Fang_Verified'
                })

    if fang_rows:
        df_fang = pd.DataFrame(fang_rows)
        for col in df_clean.columns:
            if col not in df_fang.columns:
                df_fang[col] = None
        return pd.concat([df_clean, df_fang], ignore_index=True)
    return df_clean

def parse_excel_file(file_input, filename_label):
    wb = openpyxl.load_workbook(file_input, data_only=True)
    ws = wb.active

    header_row_idx = None
    for r in range(1, min(30, ws.max_row + 1)):
        row_values = [normalize_text(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        if any('พื้นที่' in v for v in row_values) and any('แปลง' in v for v in row_values):
            header_row_idx = r
            break

    if header_row_idx is None:
        raise ValueError(f"ไม่พบหัวตารางในไฟล์ {filename_label}")

    month_name, year_val = '', '2569'
    dmf_updated = ''
    for r in range(1, header_row_idx):
        for c in range(1, ws.max_column + 1):
            val = str(ws.cell(r, c).value or '')
            if not dmf_updated and ('ปรับปรุง' in val or 'แก้ไข' in val):
                dmf_updated = normalize_text(val)
            match = re.search(r'เดือน\s*([^\s]+)\s*ปี\s*(\d+)', val)
            if match and not month_name:
                month_name, year_val = match.group(1), match.group(2)

    col_map = {}
    for c in range(1, ws.max_column + 1):
        top = get_merged_cell_value(ws, header_row_idx - 1, c)
        top = normalize_text(top)
        sub = normalize_text(ws.cell(header_row_idx, c).value)
        full = f"{top} {sub}".strip()

        if 'พื้นที่' in sub:
            col_map['area'] = c
        elif 'แปลง' in sub:
            col_map['block'] = c
        elif 'แหล่ง' in sub:
            col_map['field'] = c
        elif 'จำนวนวัน' in sub or 'วันผลิต' in sub or 'days' in sub.lower():
            col_map['days'] = c
        elif 'หมายเหตุ' in sub:
            col_map['notes'] = c
        elif 'เทียบเท่า' in full or 'เทียบเท่า' in sub:
            if 'เหลว' in full or 'คอนเดนเสท' in full:
                col_map['cond_boed'] = c
            elif 'ก๊าซ' in full:
                col_map['gas_boed'] = c
        elif 'น้ำมันดิบ' in full and 'เทียบเท่า' not in full:
            col_map['crude_bpd'] = c
        elif 'ก๊าซ' in full and any(u in full for u in ['ล้านลบ', 'mmscfd']):
            col_map['gas_mmscfd'] = c
        elif ('เหลว' in full or 'คอนเดนเสท' in full) and 'เทียบเท่า' not in full:
            col_map['cond_bpd'] = c

    area_col = col_map.get('area', 1)
    block_col = col_map.get('block', 2)
    field_col = col_map.get('field', 3)

    records = []
    for r in range(header_row_idx + 1, ws.max_row + 1):
        area_val = normalize_text(ws.cell(r, area_col).value)
        if not area_val or any(k in area_val for k in ['รวมอัตรา', 'รายงานปริมาณ', 'หมายเหตุ']):
            continue

        raw_block = normalize_code(ws.cell(r, block_col).value)
        raw_field = normalize_code(ws.cell(r, field_col).value)

        gas_mmscfd = clean_number(ws.cell(r, col_map.get('gas_mmscfd')).value) if 'gas_mmscfd' in col_map else 0.0
        gas_boed = clean_number(ws.cell(r, col_map.get('gas_boed')).value) if 'gas_boed' in col_map else 0.0
        cond_bpd = clean_number(ws.cell(r, col_map.get('cond_bpd')).value) if 'cond_bpd' in col_map else 0.0
        cond_boed = clean_number(ws.cell(r, col_map.get('cond_boed')).value) if 'cond_boed' in col_map else 0.0
        crude_bpd = clean_number(ws.cell(r, col_map.get('crude_bpd')).value) if 'crude_bpd' in col_map else 0.0
        total_boed = gas_boed + cond_boed + crude_bpd

        days = clean_number(ws.cell(r, col_map.get('days')).value) if 'days' in col_map else 0.0
        notes = normalize_text(ws.cell(r, col_map.get('notes')).value) if 'notes' in col_map else ''

        records.append({
            'Lookup_Key': f"{area_val}_{raw_block}_{raw_field}",
            'ปี': int(year_val) if year_val.isdigit() else year_val,
            'เดือน': month_name,
            'ลำดับเดือน': MONTH_ORDER.get(month_name, 99),
            'พื้นที่': area_val,
            'แปลง_ไฟล์ดิบ': raw_block,
            'แหล่ง_ไฟล์ดิบ': raw_field,
            'ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)': gas_mmscfd,
            'ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': gas_boed,
            'ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)': cond_bpd,
            'ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': cond_boed,
            'น้ำมันดิบ (บาร์เรล/วัน)': crude_bpd,
            'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': total_boed,
            'จำนวนวันที่ผลิต': int(days) if days else 0,
            'หมายเหตุ': notes,
            'ไฟล์ที่มา': filename_label
        })

    df = pd.DataFrame(records)
    # Read by collect_monthly for the revision log; not stored in the data
    df.attrs['dmf_updated'] = dmf_updated
    return df

def parse_sales_file(file_input, filename_label):
    wb = openpyxl.load_workbook(file_input, data_only=True)
    ws = wb.active

    row2_val = str(ws.cell(2, 1).value or '')
    month_name, year_val = '', '2569'
    for m in THAI_MONTHS:
        if m in row2_val:
            month_name = m
            break
    ymatch = re.search(r'(\d{4})', row2_val)
    if ymatch:
        year_val = ymatch.group(1)

    days_cnt = get_days_in_month(month_name, year_val)
    current_product = None
    records = []

    for r in range(4, ws.max_row + 1):
        c1 = str(ws.cell(r, 1).value or '').strip()
        c2 = ws.cell(r, 2).value
        c3 = ws.cell(r, 3).value
        c4 = ws.cell(r, 4).value
        c5 = ws.cell(r, 5).value

        if c1 in ['ก๊าซธรรมชาติ', 'ก๊าซธรรมชาติเหลว', 'น้ำมันดิบ']:
            current_product = c1
            continue

        if not c1 or c1 in ['แหล่ง', 'รวมทั้งหมด'] or 'ปริมาณ' in str(c2) or 'ล้าน' in str(c2) or 'บาร์เรล' in str(c2):
            continue

        prod_type = current_product
        if 'LPG' in c1:
            prod_type = 'ก๊าซปิโตรเลียมเหลว (LPG)'

        val = clean_number(c4)
        royalty = clean_number(c5)

        mmscf = None
        mmbtu = None
        bbl = None
        kg = None
        rate_daily_vol = None
        rate_daily_heat = None
        rate_daily_bpd = None
        wellhead_price = 0.0
        wellhead_unit = ''
        wellhead_gas_mmscf = None
        heating_val = None

        if prod_type == 'ก๊าซธรรมชาติ':
            mmscf = clean_number(c2)
            mmbtu = clean_number(c3)
            rate_daily_vol = mmscf / days_cnt if days_cnt > 0 else 0.0
            rate_daily_heat = mmbtu / days_cnt if days_cnt > 0 else 0.0
            wellhead_price = val / mmbtu if mmbtu > 0 else 0.0
            wellhead_unit = 'บาท/MMBTU'
            wellhead_gas_mmscf = val / mmscf if mmscf > 0 else 0.0
            heating_val = mmbtu / mmscf if mmscf > 0 else 0.0
            unit_str = 'ล้าน ลบ.ฟุต & ล้านบีทียู'
            v_main = mmscf

        elif prod_type == 'ก๊าซปิโตรเลียมเหลว (LPG)':
            c3_val = clean_number(c3)
            c2_val = clean_number(c2)
            kg = c3_val if c3_val > 0 else c2_val
            rate_daily_vol = kg / days_cnt if days_cnt > 0 else 0.0
            wellhead_price = val / kg if kg > 0 else 0.0
            wellhead_unit = 'บาท/กก.'
            unit_str = 'กิโลกรัม'
            v_main = kg

        elif prod_type in ['ก๊าซธรรมชาติเหลว', 'น้ำมันดิบ']:
            bbl = clean_number(c2)
            rate_daily_bpd = bbl / days_cnt if days_cnt > 0 else 0.0
            wellhead_price = val / bbl if bbl > 0 else 0.0
            wellhead_unit = 'บาท/บาร์เรล'
            unit_str = 'บาร์เรล'
            v_main = bbl

        royalty_pct = (royalty / val * 100) if val > 0 else 0.0

        rec = {
            'ปี': year_val,
            'เดือน': month_name,
            'ลำดับเดือน': MONTH_ORDER.get(month_name, 99),
            'ประเภทปิโตรเลียม': prod_type,
            'แหล่ง_ไฟล์ดิบ': c1,
            'หน่วยปริมาณ': unit_str,
            'ปริมาณการขาย_หน่วยหลัก': v_main,
            'ปริมาณการขาย_MMSCF': mmscf,
            'ปริมาณการขาย_MMBTU': mmbtu,
            'ปริมาณการขาย_บาร์เรล': bbl,
            'ปริมาณการขาย_กิโลกรัม': kg,
            'ปริมาณการขายเฉลี่ย_MMSCFD': rate_daily_vol if prod_type == 'ก๊าซธรรมชาติ' else None,
            'ปริมาณความร้อนเฉลี่ย_MMBTUD': rate_daily_heat if prod_type == 'ก๊าซธรรมชาติ' else None,
            'ปริมาณการขายเฉลี่ย_BPD': rate_daily_bpd if prod_type in ['ก๊าซธรรมชาติเหลว', 'น้ำมันดิบ'] else None,
            'ค่าความร้อน_Heating_Value_BTU_per_SCF': heating_val,
            'มูลค่าการขาย_บาท': val,
            'ค่าภาคหลวง_บาท': royalty,
            'ราคาปากหลุม_Wellhead_Price': wellhead_price,
            'หน่วยราคาปากหลุม': wellhead_unit,
            'ราคาปากหลุม_ก๊าซ_บาทต่อMMSCF': wellhead_gas_mmscf,
            'อัตราค่าภาคหลวงที่แท้จริง_Pct': royalty_pct,
            'ราคาเฉลี่ยต่อหน่วย_บาท': wellhead_price,
            'ไฟล์ที่มา': filename_label
        }
        records.append(rec)

    return pd.DataFrame(records)


# DMF sales files list each crude field's total sales (domestic + export), then repeat the exported part in a
# separate table at the bottom ("1) บัวหลวง ส่งออกน้ำมันดิบ"). Those rows are a subset of the field rows, so they
# are folded into the field row as columns instead of being kept as extra rows (which double counted export).
EXPORT_ROW_RE = re.compile(r'^\s*\d+\s*\)\s*(.+?)\s*ส่งออก\S*\s*$')
EXPORT_COLUMNS = {
    'ส่งออก_บาร์เรล': 'ปริมาณการขาย_บาร์เรล',
    'ส่งออก_มูลค่า_บาท': 'มูลค่าการขาย_บาท',
    'ส่งออก_ค่าภาคหลวง_บาท': 'ค่าภาคหลวง_บาท',
}
DOMESTIC_COLUMNS = {
    'ในประเทศ_บาร์เรล': 'ส่งออก_บาร์เรล',
    'ในประเทศ_มูลค่า_บาท': 'ส่งออก_มูลค่า_บาท',
    'ในประเทศ_ค่าภาคหลวง_บาท': 'ส่งออก_ค่าภาคหลวง_บาท',
}
CRUDE = 'น้ำมันดิบ'


def field_key(name):
    return re.sub(r'\s+', '', str(name or ''))


def fold_sales_exports(df):
    """Move export-table rows onto their crude field row as ส่งออก_* columns and add ในประเทศ_* = total − export."""
    if df is None or df.empty:
        return df
    names = df['แหล่ง_ไฟล์ดิบ'].fillna('').astype(str)
    export_field = names.str.extract(EXPORT_ROW_RE)[0]
    is_export = export_field.notna()
    exports = df[is_export].assign(_field=export_field[is_export])
    out = df[~is_export].copy().reset_index(drop=True)

    crude = out['ประเภทปิโตรเลียม'] == CRUDE
    for col in EXPORT_COLUMNS:
        out[col] = np.where(crude, 0.0, np.nan)
    index = {(str(r['ปี']), int(r['ลำดับเดือน']), field_key(r['แหล่ง_ไฟล์ดิบ'])): i
             for i, r in out[crude].iterrows()}

    extra, unmatched, over = [], [], []
    for _, r in exports.iterrows():
        values = {col: float(r[src] or 0.0) for col, src in EXPORT_COLUMNS.items()}
        if not any(values.values()):
            continue  # an empty line in the export table
        key = (str(r['ปี']), int(r['ลำดับเดือน']), field_key(r['_field']))
        i = index.get(key)
        if i is None:
            # No field row to attach to: keep it as an export-only crude row so the volume is not lost
            row = r.drop(labels=['_field']).to_dict()
            row['แหล่ง_ไฟล์ดิบ'] = r['_field']
            row.update(values)
            extra.append(row)
            unmatched.append(f"{key[1]}/{key[0]} {r['_field']}")
            continue
        for col, v in values.items():
            out.at[i, col] += v
        if out.at[i, 'ส่งออก_บาร์เรล'] > float(out.at[i, 'ปริมาณการขาย_บาร์เรล'] or 0.0) + 0.5:
            over.append(f"{key[1]}/{key[0]} {r['_field']}")

    if extra:
        out = pd.concat([out, pd.DataFrame(extra)], ignore_index=True)
    is_crude = out['ประเภทปิโตรเลียม'] == CRUDE
    for col, export_col in DOMESTIC_COLUMNS.items():
        total = out[EXPORT_COLUMNS[export_col]].fillna(0.0)
        out[col] = np.where(is_crude, total - out[export_col].fillna(0.0), np.nan)

    print(f"   [SALE] Export rows folded into field rows: {int(is_export.sum())} "
          f"(export-only rows kept {len(extra)})")
    if unmatched:
        print(f"   [WARN] Export rows without a matching crude field: {', '.join(unmatched[:20])}")
    if over:
        print(f"   [WARN] Export larger than the field's total sales: {', '.join(over[:20])}")
    return out


def build_12month_matrix(df_wide, metric_col, days_dict):
    """
    Construct official PTIT 12-month matrix format with monthly columns,
    daily average, and cumulative total for a given metric.
    """
    active_months = [m for m in THAI_MONTHS if m in df_wide['เดือน'].unique()]
    
    # Pivot: Index = [PTIT_Region, PTIT_Operator_Field, PTIT_Order], Columns = เดือน
    pivot_df = df_wide.pivot_table(
        index=['PTIT_Region', 'PTIT_Operator_Field', 'PTIT_Order'],
        columns='เดือน',
        values=metric_col,
        aggfunc='sum'
    ).reset_index()

    # Re-order columns
    col_order = ['PTIT_Region', 'PTIT_Operator_Field', 'PTIT_Order'] + [m for m in THAI_MONTHS if m in pivot_df.columns]
    pivot_df = pivot_df[[c for c in col_order if c in pivot_df.columns]]
    
    # Calculate Year Average and Cumulative Total
    month_cols = [m for m in THAI_MONTHS if m in pivot_df.columns]
    total_active_days = sum(days_dict.get(m, 30) for m in month_cols)
    
    def calc_row_stats(row):
        total_vol = 0.0
        for m in month_cols:
            val = row.get(m, 0.0)
            if pd.notna(val):
                days = days_dict.get(m, 30)
                total_vol += float(val) * days
        avg_rate = total_vol / total_active_days if total_active_days > 0 else 0.0
        # For gas: BCF (Billion cubic feet) / For liquids: MMbbl (Million barrels)
        cum_metric = (total_vol / 1000.0) if 'ล้าน' in metric_col else (total_vol / 1_000_000.0)
        return pd.Series({'เฉลี่ยทั้งปี': avg_rate, 'สะสมทั้งปี': cum_metric})

    stats_df = pivot_df.apply(calc_row_stats, axis=1)
    pivot_df['เฉลี่ยทั้งปี'] = stats_df['เฉลี่ยทั้งปี']
    pivot_df['สะสมทั้งปี'] = stats_df['สะสมทั้งปี']

    # Sort by PTIT_Region (Onshore first), then PTIT_Order
    pivot_df['is_onshore'] = pivot_df['PTIT_Region'].apply(lambda x: 0 if str(x).strip().lower() == 'onshore' else 1)
    pivot_df = pivot_df.sort_values(by=['is_onshore', 'PTIT_Order']).drop(columns=['is_onshore'])
    pivot_df = pivot_df.fillna(0.0)
    
    return pivot_df


# ---------------------------------------------------------------------------
# Multi-year sync: per-year cache of parsed DMF files + per-year outputs
# ---------------------------------------------------------------------------
CACHE_DIR = DATA_DIR / "cache"
YEARS_INDEX_NAME = "years_index.json"
# DMF ปรับตัวเลขย้อนหลังได้ จึงดาวน์โหลดปีล่าสุดและปีก่อนหน้าใหม่ทุกครั้ง ส่วนปีเก่ากว่านั้นใช้แคช
RECENT_YEARS_REFRESH = 2
FULL_REFRESH = os.environ.get('FORCE_REFRESH', '').strip().lower() in ('1', 'true', 'yes')
DOWNLOAD_DELAY_SEC = float(os.environ.get('DMF_DOWNLOAD_DELAY', '0.5'))


def df_to_columnar(df):
    """Compact JSON layout {columns, rows} — avoids repeating Thai keys on every record."""
    clean = df.copy()
    for col in clean.select_dtypes(include=['float', 'int']).columns:
        clean[col] = clean[col].fillna(0.0)
    clean = clean.astype(object).where(pd.notna(clean), '')
    return clean_for_json({'columns': list(clean.columns), 'rows': clean.values.tolist()})


def columnar_to_df(payload):
    return pd.DataFrame(payload.get('rows', []), columns=payload.get('columns', []))


def write_json(path, payload, compact=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        if compact:
            json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
        else:
            json.dump(payload, f, ensure_ascii=False, indent=2)


def load_year_cache(kind):
    """{year_be: DataFrame} of raw parsed records cached from previous runs."""
    out = {}
    for p in sorted((CACHE_DIR / kind).glob('*.json')):
        if p.stem.isdigit():
            try:
                with open(p, 'r', encoding='utf-8') as f:
                    out[int(p.stem)] = columnar_to_df(json.load(f))
            except Exception as ex:
                print(f"   [WARN] Corrupt cache {p.name}: {ex}")
    return out


def collect_monthly(kind, items, fetch_fn, parse_fn, year_is_str):
    """
    items: [(year_be, month, dmf_year_arg)]. Downloads months missing from the cache, plus every month of the
    most recent RECENT_YEARS_REFRESH years (or everything when FULL_REFRESH). Returns all raw records.
    """
    cache = load_year_cache(kind)
    if items:
        latest_year = max(y for y, _, _ in items)
        refresh_years = set(range(latest_year - RECENT_YEARS_REFRESH + 1, latest_year + 1))
    else:
        print(f"   [{kind}] No DMF inventory — using {len(cache)} cached years only")
        refresh_years = set()
    changed, failed, downloaded = set(), [], 0

    for y_be, m_num, dmf_year in sorted(items):
        cached = cache.get(y_be)
        has_month = cached is not None and not cached.empty and (cached['ลำดับเดือน'].astype(int) == m_num).any()
        if has_month and not FULL_REFRESH and y_be not in refresh_years:
            continue
        try:
            buf, fname = fetch_fn(dmf_year, m_num)
            df_m = parse_fn(buf, f"DMF_{fname}")
            downloaded += 1
        except Exception as ex:
            failed.append(f"{m_num}/{y_be}")
            print(f"   [WARN] {kind} {m_num}/{y_be}: {ex}")
            continue
        finally:
            time.sleep(DOWNLOAD_DELAY_SEC)
        if df_m.empty:
            failed.append(f"{m_num}/{y_be}")
            print(f"   [WARN] {kind} {m_num}/{y_be}: file parsed to 0 rows — keeping cached data")
            continue
        # Trust the DMF URL for the period; the sheet title is only a cross-check
        parsed_months = set(df_m['ลำดับเดือน'].astype(int))
        if parsed_months != {m_num}:
            print(f"   [WARN] {kind} {m_num}/{y_be}: sheet says month {sorted(parsed_months)} — using URL month")
        df_m['ลำดับเดือน'] = m_num
        df_m['เดือน'] = THAI_MONTHS[m_num - 1]
        df_m['ปี'] = str(y_be) if year_is_str else y_be
        base = cache.get(y_be)
        if kind == 'production' and y_be in refresh_years and base is not None and not base.empty:
            old_month = base[base['ลำดับเดือน'].astype(int) == m_num]
            if not old_month.empty:
                revision = month_revision(old_month, df_m, y_be, m_num)
                if revision:
                    revision['dmf_updated'] = df_m.attrs.get('dmf_updated', '')
                    revision['source_file'] = fname
                    REVISIONS_FOUND.append(revision)
                    print(f"   [REVISED] {kind} {m_num}/{y_be}: DMF changed {revision['change_count']} values")
        if base is not None and not base.empty:
            base = base[base['ลำดับเดือน'].astype(int) != m_num]
            df_m = pd.concat([base, df_m], ignore_index=True)
        cache[y_be] = df_m.sort_values('ลำดับเดือน', kind='stable').reset_index(drop=True)
        changed.add(y_be)
        # Persist after every month so an interrupted backfill resumes where it stopped
        write_json(CACHE_DIR / kind / f"{y_be}.json", df_to_columnar(cache[y_be]), compact=True)
        print(f"   [OK] {kind} {m_num}/{y_be}: {len(df_m) - (len(base) if base is not None else 0)} rows", flush=True)

    print(f"   [{kind}] {len(cache)} years in cache · downloaded {downloaded} files · "
          f"updated years {sorted(changed) or '-'} · failed {len(failed)}")
    if failed:
        print(f"   [{kind}] failed months: {', '.join(failed[:40])}{' ...' if len(failed) > 40 else ''}")

    frames = []
    for df in cache.values():
        if df.empty:
            continue
        df = df.copy()
        df['ปี'] = df['ปี'].astype(int).astype(str) if year_is_str else df['ปี'].astype(int)
        df['ลำดับเดือน'] = df['ลำดับเดือน'].astype(int)
        frames.append(df)
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


UPLOADS_DIR = DATA_DIR / "uploads" / "production"
UPLOAD_SETTINGS_JSON = DATA_DIR / "uploads" / "production_settings.json"
UPLOAD_STATUS_NAME = "upload_status.json"
PRODUCT_COLUMNS = {
    'gas_mmscfd': 'ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)',
    'condensate_bpd': 'ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)',
    'crude_bpd': 'น้ำมันดิบ (บาร์เรล/วัน)',
    'total_boed': 'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)',
}


def load_production_uploads():
    """Admin-uploaded months (data/uploads/production/YYYY-MM.json, written by the web admin page)."""
    uploads = []
    for p in sorted(UPLOADS_DIR.glob('*.json')):
        try:
            with open(p, 'r', encoding='utf-8') as f:
                payload = json.load(f)
            year, month = int(payload['year']), int(payload['month'])
            if not payload.get('rows') or not 1 <= month <= 12:
                raise ValueError('no rows or bad month')
            uploads.append((year, month, payload))
        except Exception as ex:
            print(f"   [WARN] Skipping upload {p.name}: {ex}")
    settings = {}
    if UPLOAD_SETTINGS_JSON.exists():
        try:
            with open(UPLOAD_SETTINGS_JSON, 'r', encoding='utf-8') as f:
                settings = json.load(f).get('use', {}) or {}
        except Exception as ex:
            print(f"   [WARN] {UPLOAD_SETTINGS_JSON.name} unreadable, every month falls back to DMF: {ex}")
    return uploads, settings


def upload_frame(year, month, payload):
    """Upload rows in the same raw layout parse_excel_file produces."""
    label = f"UPLOAD_{payload.get('source_file') or f'{year}-{month:02d}.csv'}"
    records = []
    for r in payload['rows']:
        area, block, field = (normalize_text(r.get(k)) for k in ('area', 'block', 'field'))
        gas_boed, cond_boed, crude = (clean_number(r.get(k)) for k in ('gas_boed', 'cond_boed', 'crude_bpd'))
        days = clean_number(r.get('days'))
        records.append({
            'Lookup_Key': f"{area}_{block}_{field}",
            'ปี': year,
            'เดือน': THAI_MONTHS[month - 1],
            'ลำดับเดือน': month,
            'พื้นที่': area,
            'แปลง_ไฟล์ดิบ': block,
            'แหล่ง_ไฟล์ดิบ': field,
            'ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)': clean_number(r.get('gas_mmscfd')),
            'ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': gas_boed,
            'ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)': clean_number(r.get('cond_bpd')),
            'ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': cond_boed,
            'น้ำมันดิบ (บาร์เรล/วัน)': crude,
            'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)': gas_boed + cond_boed + crude,
            'จำนวนวันที่ผลิต': int(days) if days else 0,
            'หมายเหตุ': normalize_text(r.get('notes')),
            'ไฟล์ที่มา': label,
        })
    return pd.DataFrame(records)


def month_totals(df, year, month):
    """National daily rates of one month: sum(rate x producing days) / calendar days, as DMF totals it."""
    calendar_days = get_days_in_month(THAI_MONTHS[month - 1], year)
    days = df['จำนวนวันที่ผลิต'].astype(float)
    days = days.where((days > 0) & (days <= calendar_days), calendar_days)
    return {key: round(float((df[col].astype(float) * days).sum()) / calendar_days, 4) for key, col in PRODUCT_COLUMNS.items()}


def compare_upload(df_dmf, df_up):
    """Fields whose rate or producing days differ, plus fields found on one side only."""
    def per_field(df):
        out = {}
        for _, r in df.iterrows():
            entry = out.setdefault(r['Lookup_Key'], {
                'area': r['พื้นที่'], 'block': r['แปลง_ไฟล์ดิบ'], 'field': r['แหล่ง_ไฟล์ดิบ'],
                'boed': 0.0, 'gas': 0.0, 'days': [],
            })
            entry['boed'] += float(r['รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)'] or 0)
            entry['gas'] += float(r['ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)'] or 0)
            entry['days'].append(int(float(r['จำนวนวันที่ผลิต'] or 0)))
        return out

    def close(a, b):
        return abs(a - b) <= max(0.011, abs(b) * 0.0005)

    dmf_fields, up_fields = per_field(df_dmf), per_field(df_up)
    diffs = []
    for key in sorted(set(dmf_fields) | set(up_fields)):
        d, u = dmf_fields.get(key), up_fields.get(key)
        base = d or u
        item = {'area': base['area'], 'block': base['block'], 'field': base['field'],
                'dmf_boed': round(d['boed'], 2) if d else None, 'upload_boed': round(u['boed'], 2) if u else None}
        if not d or not u:
            item['issue'] = 'only_upload' if u else 'only_dmf'
        elif not close(u['boed'], d['boed']) or not close(u['gas'], d['gas']):
            item['issue'] = 'value'
        elif sorted(u['days']) != sorted(d['days']):
            item['issue'] = 'days'
        else:
            continue
        diffs.append(item)
    return diffs


REVISIONS_NAME = "dmf_revisions.json"
REVISIONS_JSON = DATA_DIR / REVISIONS_NAME
REVISIONS_FOUND = []
REVISION_COLUMNS = [
    'ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)',
    'ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)',
    'ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)',
    'ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)',
    'น้ำมันดิบ (บาร์เรล/วัน)',
    'จำนวนวันที่ผลิต',
]


def month_revision(old, new, year, month):
    """
    What DMF changed in a month it had already published: values per field (rows of a field are paired in order of
    producing days), plus fields added or removed. Returns None when nothing changed.
    """
    def by_field(df):
        out = {}
        for _, r in df.iterrows():
            out.setdefault(str(r.get('Lookup_Key', '')), []).append(r)
        for rows in out.values():
            rows.sort(key=lambda r: float(r.get('จำนวนวันที่ผลิต') or 0))
        return out

    def num(r, col):
        try:
            return float(r.get(col) or 0)
        except (TypeError, ValueError):
            return 0.0

    def boed(rows):
        return round(sum(num(r, 'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)') for r in rows), 2)

    before, after = by_field(old), by_field(new)
    changes = []
    for key in sorted(set(before) | set(after)):
        a, b = before.get(key, []), after.get(key, [])
        base = (a or b)[0]
        ident = {'area': normalize_text(base.get('พื้นที่')), 'block': normalize_text(base.get('แปลง_ไฟล์ดิบ')),
                 'field': normalize_text(base.get('แหล่ง_ไฟล์ดิบ'))}
        if not a or not b or len(a) != len(b):
            change = 'added' if not a else 'removed' if not b else 'rows'
            changes.append({**ident, 'change': change, 'column': 'รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)',
                            'before': boed(a) if a else None, 'after': boed(b) if b else None})
            continue
        for ra, rb in zip(a, b):
            for col in REVISION_COLUMNS:
                va, vb = num(ra, col), num(rb, col)
                if abs(va - vb) > max(0.005, abs(va) * 1e-7):
                    changes.append({**ident, 'change': 'value', 'column': col, 'days': int(num(rb, 'จำนวนวันที่ผลิต')),
                                    'before': round(va, 4), 'after': round(vb, 4)})
    if not changes:
        return None
    return {
        'detected_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'kind': 'production',
        'key': f"{year}-{month:02d}",
        'year': year,
        'month': month,
        'change_count': len(changes),
        'changes': changes[:300],
        'total_boed_before': month_totals(old, year, month)['total_boed'],
        'total_boed_after': month_totals(new, year, month)['total_boed'],
    }


def update_revision_log():
    """Appends this run's revisions to data/dmf_revisions.json and returns the whole log (oldest first)."""
    log = []
    if REVISIONS_JSON.exists():
        try:
            with open(REVISIONS_JSON, 'r', encoding='utf-8') as f:
                log = json.load(f).get('entries', [])
        except Exception as ex:
            print(f"   [WARN] {REVISIONS_NAME} unreadable, starting a new log: {ex}")
    log.extend(REVISIONS_FOUND)
    print(f"   [REVISIONS] {len(REVISIONS_FOUND)} months revised by DMF this run · {len(log)} in the log")
    return log


def apply_production_uploads(df_raw, revisions=()):
    """
    Puts admin-uploaded months into the raw production data. DMF wins by default: an upload fills a month DMF
    has not published, or replaces DMF only when the admin ticked "use upload" for that month. Every run compares
    each upload with DMF again, so a month DMF publishes later is checked automatically.
    """
    uploads, settings = load_production_uploads()
    status = {'checked_at': datetime.datetime.now().isoformat(), 'months': []}
    for year, month, payload in uploads:
        key = f"{year}-{month:02d}"
        df_up = upload_frame(year, month, payload)
        if df_raw.empty:
            in_month = pd.Series(dtype=bool)
            df_dmf = pd.DataFrame()
        else:
            in_month = (df_raw['ปี'].astype(int) == year) & (df_raw['ลำดับเดือน'].astype(int) == month)
            df_dmf = df_raw[in_month]
            df_dmf = df_dmf[df_dmf['ไฟล์ที่มา'].astype(str).str.startswith('DMF_')]
        preference = settings.get(key, 'dmf')
        used = 'upload' if df_dmf.empty or preference == 'upload' else 'dmf'
        diffs = compare_upload(df_dmf, df_up) if not df_dmf.empty else []
        if used == 'upload':
            rest = df_raw[~in_month] if not df_raw.empty else df_raw
            df_raw = pd.concat([rest, df_up], ignore_index=True)
        status['months'].append({
            'key': key, 'year': year, 'month': month,
            'source_file': payload.get('source_file'),
            'uploaded_at': payload.get('uploaded_at'),
            'uploaded_by': payload.get('uploaded_by'),
            'preference': preference, 'used': used, 'dmf_available': not df_dmf.empty,
            'upload_rows': len(df_up), 'dmf_rows': len(df_dmf),
            'upload_totals': month_totals(df_up, year, month),
            'dmf_totals': month_totals(df_dmf, year, month) if not df_dmf.empty else None,
            'differences': diffs[:100], 'difference_count': len(diffs),
        })
        # DMF changed this month after the admin uploaded it: worth a second look when the upload is in use
        later = [r for r in revisions if r.get('key') == key and str(r.get('detected_at', '')) > str(payload.get('uploaded_at') or '')]
        status['months'][-1]['dmf_revised_after_upload'] = [
            {'detected_at': r['detected_at'], 'change_count': r['change_count'], 'dmf_updated': r.get('dmf_updated', '')} for r in later
        ]
        if later and used == 'upload':
            print(f"   [WARN] {key}: DMF revised this month after the upload that is in use")
        note = 'DMF not published yet' if df_dmf.empty else f"{len(diffs)} field differences vs DMF"
        print(f"   [UPLOAD] {key}: using {used.upper()} ({note})")
    return df_raw, status


def discover_inventory():
    """All-years DMF inventory -> ([(year_be, month, arg)], [(year_be, month, arg)], is_live)."""
    if dmf is None:
        return [], [], False
    print("[DMF] Discovering every year/month published on dmf.go.th ...")
    inv = dmf.get_dmf_all_years_inventory()
    for err in inv.get('errors', []):
        print(f"   [WARN] inventory: {err}")
    if not inv.get('production') and not inv.get('sales'):
        print("   [WARN] All-years discovery failed; falling back to current-year inventory")
        inv = dmf.get_dmf_online_inventory(timeout=10)
    prod = [(int(i['year_be']), int(i['month']), int(i['year_be'])) for i in inv.get('production', [])]
    sales = [(int(i['year_ce']) + 543, int(i['month']), int(i['year_ce'])) for i in inv.get('sales', [])]
    return prod, sales, bool(inv.get('is_live'))


def local_file_items():
    """Last-resort fallback when DMF is unreachable and no cache exists: files bundled in the repo."""
    prod, sales = [], []
    for pf in sorted(glob.glob(str(REPO_ROOT / "createpetroleum_*_*.xlsx"))):
        m = re.search(r'createpetroleum_(\d{4})_(\d+)\.xlsx', os.path.basename(pf))
        if m:
            prod.append((int(m.group(1)), int(m.group(2)), int(m.group(1))))
    for sf in sorted(glob.glob(str(REPO_ROOT / "Sale" / "salevalue_*_*.xlsx"))):
        m = re.search(r'salevalue_(\d{4})_(\d+)\.xlsx', os.path.basename(sf))
        if m:
            sales.append((int(m.group(1)) + 543, int(m.group(2)), int(m.group(1))))
    return prod, sales


def fetch_production(year_be, m_num):
    if dmf:
        return dmf.stream_dmf_production_bytes(year_be, m_num)
    loc = REPO_ROOT / f"createpetroleum_{year_be}_{m_num}.xlsx"
    with open(loc, 'rb') as f:
        return io.BytesIO(f.read()), loc.name


def fetch_sales(year_ce, m_num):
    if dmf:
        return dmf.stream_dmf_sales_bytes(year_ce, m_num)
    loc = REPO_ROOT / "Sale" / f"salevalue_{year_ce}_{m_num:02d}.xlsx"
    with open(loc, 'rb') as f:
        return io.BytesIO(f.read()), loc.name


def enrich_production(df_raw_prod, df_master):
    master_cols = ['Lookup_Key', 'PTIT_Region', 'PTIT_Operator_Field', 'PTIT_Order', 'ผู้ดำเนินการ', 'แอ่งปิโตรเลียม', 'ประเภทสัญญา']
    master_cols = [c for c in master_cols if c in df_master.columns]
    master = df_master[master_cols].drop_duplicates('Lookup_Key')
    df = pd.merge(df_raw_prod, master, on='Lookup_Key', how='left')

    unmapped = df.loc[df['PTIT_Region'].isna(), 'Lookup_Key'].nunique()
    if unmapped:
        print(f"   [INFO] {unmapped} field keys are not in master_mapping.xlsx (region inferred from พื้นที่)")
    # Older fields are often missing from master_mapping — infer region from DMF's own area column
    area_region = df['พื้นที่'].map(lambda a: 'Onshore' if 'บนบก' in str(a) else 'Offshore')
    df['PTIT_Region'] = df['PTIT_Region'].fillna(area_region)
    df['PTIT_Operator_Field'] = df['PTIT_Operator_Field'].fillna(df['แหล่ง_ไฟล์ดิบ'])
    for col in ['ผู้ดำเนินการ', 'แอ่งปิโตรเลียม', 'ประเภทสัญญา']:
        df[col] = df[col].fillna('ยังไม่ระบุ')
    df['PTIT_Order'] = df['PTIT_Order'].fillna(99).astype(int)

    df = inject_fang_to_dataframe(df)
    df = apply_operator_history_production(df, load_operator_periods())

    # Tracking group across renames/splits — confirmed rows of field_group_mapping.xlsx only
    lookup = field_mapping.confirmed_group_lookup(field_mapping.load_mapping()) if field_mapping else {}
    names = df['แหล่ง_ไฟล์ดิบ'].fillna('').astype(str).str.strip()
    df['กลุ่มติดตาม'] = names.map(lambda n: lookup.get(n, n))
    return df.sort_values(
        by=['ปี', 'ลำดับเดือน', 'พื้นที่', 'PTIT_Order'],
        ascending=[True, True, False, True]
    ).reset_index(drop=True)


def frame_for_json(df):
    out = df.copy()
    for col in out.select_dtypes(include=['float', 'int']).columns:
        out[col] = out[col].fillna(0.0)
    return out.fillna('')


def build_production_payload(df_year):
    """Same schema as the original single-year production_master.json."""
    active_months = [m for m in THAI_MONTHS if m in df_year['เดือน'].unique()]
    year_be = int(df_year['ปี'].iloc[0])
    days_dict = {m: get_days_in_month(m, year_be) for m in active_months}

    metrics_map = {
        'gas_mmscfd': ('ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)', 'MMSCFD'),
        'condensate_bpd': ('ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)', 'BPD'),
        'crude_bpd': ('น้ำมันดิบ (บาร์เรล/วัน)', 'BPD'),
        'total_boed': ('รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)', 'BOED')
    }
    matrices = {}
    for m_key, (col_name, unit_lbl) in metrics_map.items():
        if col_name in df_year.columns:
            mat_df = build_12month_matrix(df_year, col_name, days_dict)
            matrices[m_key] = {'column_name': col_name, 'unit': unit_lbl, 'rows': mat_df.to_dict(orient='records')}

    latest_month = active_months[-1]
    latest_df = df_year[df_year['เดือน'] == latest_month]
    kpis = {
        'latest_month': latest_month,
        'reporting_year_be': year_be,
        'reporting_year_ce': year_be - 543,
        'active_months': active_months,
        'latest_gas_mmscfd': round(float(latest_df['ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)'].sum()), 2),
        'latest_cond_bpd': round(float(latest_df['ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)'].sum()), 2),
        'latest_crude_bpd': round(float(latest_df['น้ำมันดิบ (บาร์เรล/วัน)'].sum()), 2),
        'latest_boed': round(float(latest_df['รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)'].sum()), 2),
        'total_active_fields': int(df_year['PTIT_Operator_Field'].nunique()),
        'total_concessions': int(df_year['แปลง_ไฟล์ดิบ'].nunique()),
        'total_operators': int(df_year['ผู้ดำเนินการ'].nunique())
    }

    return clean_for_json({
        'metadata': {
            'title': 'PTIT Focus Statistics - Domestic Petroleum Production',
            'source': 'Department of Mineral Fuels (DMF), Defence Energy Department (DEDP)',
            'publisher': 'Petroleum Institute of Thailand',
            'sync_timestamp': datetime.datetime.now().isoformat(),
            'record_count': len(df_year),
            'active_months': active_months
        },
        'kpis': kpis,
        'matrices': matrices,
        'flat_records': frame_for_json(df_year).to_dict(orient='records')
    })


SALE_FIELD_NAMES_JSON = DATA_DIR / "sale_field_names.json"
OPERATOR_HISTORY_JSON = REPO_ROOT / "frontend" / "src" / "data" / "operator_history.json"


def load_operator_periods():
    """Operator periods edited on the admin page (the one operator source for production and sales)."""
    try:
        with open(OPERATOR_HISTORY_JSON, 'r', encoding='utf-8') as f:
            return json.load(f).get('periods', [])
    except FileNotFoundError:
        print(f"   [WARN] {OPERATOR_HISTORY_JSON.name} not found; operators stay as in the mapping files")
        return []
    except Exception as ex:
        print(f"   [WARN] Could not read {OPERATOR_HISTORY_JSON.name}: {ex}")
        return []


def _ym(text, default):
    m = re.match(r'^(\d{4})-(\d{2})$', str(text or ''))
    return int(m.group(1)) * 100 + int(m.group(2)) if m else default


def _without_operator(group_name):
    name = str(group_name or '')
    at = name.find(' / ')
    return name if at < 0 else name[at + 3:].strip()


def _period_index(periods, keys):
    """key -> periods sorted by start; a period is listed under each of its key fields."""
    index = {}
    for p in periods:
        for key in keys:
            k = str(p.get(key) or '').strip()
            if k:
                index.setdefault(k, []).append(p)
    for lst in index.values():
        lst.sort(key=lambda p: _ym(p.get('from'), 0))
    return index


def _period_for(lst, stamp):
    inside = [p for p in lst if _ym(p.get('from'), 0) <= stamp <= _ym(p.get('to'), 999912)]
    # a confirmed period beats a draft one for the same month
    return next((p for p in inside if p.get('status') != 'draft'), inside[0] if inside else None)


def apply_operator_history_production(df, periods):
    """Same rule as the site (operator-periods.ts applyOperatorPeriods): match on the DMF field name."""
    index = _period_index(periods, ['field'])
    if not index or df.empty:
        return df
    stamps = df['ปี'].astype(int) * 100 + df['ลำดับเดือน'].astype(int)
    ops, groups, changed = [], [], 0
    for field, stamp, op, group in zip(df['แหล่ง_ไฟล์ดิบ'].astype(str).str.strip(), stamps, df['ผู้ดำเนินการ'], df['PTIT_Operator_Field']):
        p = _period_for(index.get(field, []), stamp)
        if p:
            new_group = f"{p['operator']} / {_without_operator(group or field)}"
            changed += new_group != group
            op, group = p['operator'], new_group
        ops.append(op)
        groups.append(group)
    df['ผู้ดำเนินการ'] = ops
    df['PTIT_Operator_Field'] = groups
    print(f"   [INFO] operator_history: {changed} production rows took the operator of their month")
    return df


def apply_operator_history_sales(df, periods):
    """Same rule as the site (applySalesOperatorPeriods): match on the PTIT English name or the DMF field name."""
    index = _period_index(periods, ['fieldEn', 'field'])
    if not index or df.empty:
        df['ผู้ดำเนินการ_สถานะ'] = 'mapping'
        return df
    stamps = df['ปี'].astype(int) * 100 + df['ลำดับเดือน'].astype(int)
    ops, groups, status, changed = [], [], [], 0
    for fe, raw, stamp, op, group in zip(df['Field_EN'].astype(str).str.strip(), df['แหล่ง_ไฟล์ดิบ'].astype(str).str.strip(),
                                         stamps, df['ผู้ดำเนินการ'], df['Operator_Field_EN']):
        p = _period_for(index.get(fe, []) + index.get(raw, []), stamp)
        if p:
            new_group = f"{p['operator']} / {fe or raw}"
            changed += new_group != group
            op, group = p['operator'], new_group
        ops.append(op)
        groups.append(group)
        status.append('mapping' if not p else 'draft' if p.get('status') == 'draft' else 'confirmed')
    df['ผู้ดำเนินการ'] = ops
    df['Operator_Field_EN'] = groups
    df['ผู้ดำเนินการ_สถานะ'] = status
    print(f"   [INFO] operator_history: {changed} sales rows took the operator of their month")
    return df


def load_sale_field_names():
    """Thai DMF field name -> PTIT English name, area and report order (from the PTIT Sale workbooks)."""
    try:
        with open(SALE_FIELD_NAMES_JSON, 'r', encoding='utf-8') as f:
            return json.load(f).get('fields', {})
    except FileNotFoundError:
        return {}
    except Exception as ex:
        print(f"   [WARN] Could not read {SALE_FIELD_NAMES_JSON.name}: {ex}")
        return {}


def add_ptit_field_names(df):
    names = load_sale_field_names()
    raw = df['แหล่ง_ไฟล์ดิบ'].astype(str)
    info = raw.map(lambda n: names.get(n) or names.get(n.strip()) or {})
    df['Field_EN'] = [i.get('field_en') or n for i, n in zip(info, raw)]
    df['PTIT_Area'] = [i.get('area') or ('Onshore' if a == 'บนบก' else 'Offshore' if a == 'ในทะเล' else '')
                       for i, a in zip(info, df['พื้นที่'])]
    df['PTIT_Order'] = [int(i.get('order', 999)) for i in info]
    df['ชื่ออังกฤษ_ที่มา'] = [i.get('source', 'ไม่มีในตารางชื่อ') for i in info]
    df['Operator_Field_EN'] = [f"{op} / {fe}" if op and op != 'ไม่ระบุ' else fe
                               for op, fe in zip(df['ผู้ดำเนินการ'], df['Field_EN'])]
    unnamed = sorted(set(raw[info.map(len) == 0]))
    if unnamed:
        print(f"   [WARN] {len(unnamed)} sales fields lack a PTIT English name: {', '.join(unnamed[:20])}")
    return df


def enrich_sales(df_raw_sales, df_sale_master):
    master = df_sale_master.drop_duplicates('แหล่ง_ไฟล์ดิบ') if 'แหล่ง_ไฟล์ดิบ' in df_sale_master.columns else df_sale_master
    df = pd.merge(df_raw_sales, master, on='แหล่ง_ไฟล์ดิบ', how='left')
    for col in ['พื้นที่', 'ผู้ดำเนินการ', 'แอ่งปิโตรเลียม', 'ประเภทสัญญา']:
        if col not in df.columns:
            df[col] = None
        df[col] = df[col].fillna('ไม่ระบุ')
    df = add_ptit_field_names(df)
    df = apply_operator_history_sales(df, load_operator_periods())
    df['_y'] = df['ปี'].astype(int)
    df = df.sort_values(['_y', 'ลำดับเดือน', 'ประเภทปิโตรเลียม', 'แหล่ง_ไฟล์ดิบ']).drop(columns=['_y'])
    return df.reset_index(drop=True)


def build_sales_payload(df_year):
    total_val_thb = float(df_year['มูลค่าการขาย_บาท'].sum())
    total_royalty_thb = float(df_year['ค่าภาคหลวง_บาท'].sum())
    avg_royalty_pct = (total_royalty_thb / total_val_thb * 100) if total_val_thb > 0 else 0.0
    return clean_for_json({
        'metadata': {
            'title': 'PTIT Focus Statistics - Domestic Petroleum Sales & Royalty',
            'source': 'Department of Mineral Fuels (DMF)',
            'publisher': 'Petroleum Institute of Thailand',
            'sync_timestamp': datetime.datetime.now().isoformat(),
            'record_count': len(df_year)
        },
        'kpis': {
            'total_sales_value_thb': total_val_thb,
            'total_sales_value_million_thb': round(total_val_thb / 1_000_000.0, 2),
            'total_royalty_thb': total_royalty_thb,
            'total_royalty_million_thb': round(total_royalty_thb / 1_000_000.0, 2),
            'effective_royalty_rate_pct': round(avg_royalty_pct, 2)
        },
        'flat_records': frame_for_json(df_year).to_dict(orient='records')
    })


def build_export_summary(df_sales):
    """Crude oil sales per year split into export and domestic (for the long-run trend on the Sales page)."""
    crude = df_sales[df_sales['ประเภทปิโตรเลียม'] == CRUDE]
    cols = ['ปริมาณการขาย_บาร์เรล', 'มูลค่าการขาย_บาท', 'ค่าภาคหลวง_บาท', *EXPORT_COLUMNS, *DOMESTIC_COLUMNS]
    years = []
    for y, g in crude.groupby(crude['ปี'].astype(int)):
        sums = {c: float(g[c].fillna(0.0).sum()) for c in cols if c in g.columns}
        exporters = g[g['ส่งออก_บาร์เรล'].fillna(0.0) > 0]['แหล่ง_ไฟล์ดิบ'].nunique()
        years.append({'year': int(y), 'months': sorted({int(m) for m in g['ลำดับเดือน']}),
                      'export_fields': int(exporters), **sums})
    return clean_for_json({
        'generated': datetime.datetime.now().isoformat(),
        'note': 'น้ำมันดิบ: ยอดขายของแหล่ง (รวมส่งออก) · ส่งออกจากตารางส่งออกท้ายไฟล์ DMF · ในประเทศ = รวม − ส่งออก',
        'years': years,
    })


GAS = 'ก๊าซธรรมชาติ'
CONDENSATE = 'ก๊าซธรรมชาติเหลว'


def build_sales_summary(df_sales):
    """Monthly national totals for the executive Sales page (gas, condensate, crude; LPG left out).

    Lets the page draw multi-year trends without loading every year's file.
    """
    def total(g, col):
        return float(g[col].fillna(0.0).sum()) if col in g.columns else 0.0

    months = []
    for (y, m), g in df_sales.groupby([df_sales['ปี'].astype(int), df_sales['ลำดับเดือน'].astype(int)]):
        gas = g[g['ประเภทปิโตรเลียม'] == GAS]
        cond = g[g['ประเภทปิโตรเลียม'] == CONDENSATE]
        crude = g[g['ประเภทปิโตรเลียม'] == CRUDE]
        row = {
            'year': int(y), 'month': int(m),
            'days': calendar.monthrange(int(y) - 543, int(m))[1],
            'gas_mmscf': total(gas, 'ปริมาณการขาย_MMSCF'),
            'gas_mmbtu': total(gas, 'ปริมาณการขาย_MMBTU'),
            'gas_value': total(gas, 'มูลค่าการขาย_บาท'),
            'gas_royalty': total(gas, 'ค่าภาคหลวง_บาท'),
            'cond_bbl': total(cond, 'ปริมาณการขาย_บาร์เรล'),
            'cond_value': total(cond, 'มูลค่าการขาย_บาท'),
            'cond_royalty': total(cond, 'ค่าภาคหลวง_บาท'),
            'crude_bbl': total(crude, 'ปริมาณการขาย_บาร์เรล'),
            'crude_export_bbl': total(crude, 'ส่งออก_บาร์เรล'),
            'crude_value': total(crude, 'มูลค่าการขาย_บาท'),
            'crude_export_value': total(crude, 'ส่งออก_มูลค่า_บาท'),
            'crude_royalty': total(crude, 'ค่าภาคหลวง_บาท'),
        }
        row['value'] = row['gas_value'] + row['cond_value'] + row['crude_value']
        row['royalty'] = row['gas_royalty'] + row['cond_royalty'] + row['crude_royalty']
        months.append(row)
    return clean_for_json({
        'generated': datetime.datetime.now().isoformat(),
        'note': 'ยอดรวมทั้งประเทศรายเดือน: ก๊าซธรรมชาติ คอนเดนเสท และน้ำมันดิบ (ไม่รวม LPG) · หน่วย MMSCF, MMBTU, บาร์เรล, บาท',
        'months': months,
    })


def build_sales_field_annual(df_sales):
    """Sales value per field per year, split by product (gas, condensate, crude; LPG left out).

    Feeds the concentration charts (top-3 share, HHI) on the Sales analysis tab without loading
    every year's field-level file. Each entry is [gas, condensate, crude, area, contract] with the
    field's area and contract type from its latest row that year, so the page can filter by them.
    """
    df = df_sales[df_sales['ประเภทปิโตรเลียม'].isin([GAS, CONDENSATE, CRUDE])].copy()
    df['_y'] = df['ปี'].astype(int)
    df['_f'] = df['แหล่ง_ไฟล์ดิบ'].astype(str)
    df['_v'] = df['มูลค่าการขาย_บาท'].fillna(0.0)
    value = df.pivot_table(index=['_y', '_f'], columns='ประเภทปิโตรเลียม', values='_v', aggfunc='sum', fill_value=0.0)
    latest = df.sort_values('ลำดับเดือน').groupby(['_y', '_f'])[['พื้นที่', 'ประเภทสัญญา']].last()
    years = {}
    for (y, field), row in value.iterrows():
        parts = [round(float(row.get(p, 0.0))) for p in (GAS, CONDENSATE, CRUDE)]
        if any(parts):
            area, contract = latest.loc[(y, field)]
            years.setdefault(str(y), {})[field] = parts + [str(area or ''), str(contract or '')]
    months = df.groupby('_y')['ลำดับเดือน'].apply(lambda s: len({int(v) for v in s}))
    return clean_for_json({
        'generated': datetime.datetime.now().isoformat(),
        'note': 'มูลค่าขายรายแหล่งรายปี (บาท) ไม่รวม LPG · [ก๊าซ, คอนเดนเสท, น้ำมันดิบ, พื้นที่, ประเภทสัญญา] · months = จำนวนเดือนที่มีข้อมูลในปีนั้น',
        'months': {str(y): int(n) for y, n in months.items()},
        'years': years,
    })


def build_sales_vs_production(df_prod, df_sales):
    """Monthly produced and sold volumes per area for the "sales vs production" page (LPG left out).

    Each month holds three rows (offshore, onshore, area not given), each
    [produced gas MMSCF, condensate bbl, crude bbl, sold gas MMSCF, condensate bbl, crude bbl].
    Produced volume = daily rate x producing days, so a field that changed hands mid-month
    (one row per part) is not counted twice; the same rule as month_totals. Fang (DEDP) is left
    out because the DMF sales files do not include it. The two files name fields differently,
    so the page compares nationally and by area only.
    """
    areas = {'ในทะเล': 0, 'บนบก': 1}
    months = {}

    def cell(year, month, area):
        key = str(int(year) * 100 + int(month))
        return months.setdefault(key, [[0.0] * 6 for _ in range(3)])[areas.get(area, 2)]

    prod = df_prod[df_prod['ประเภทสัญญา'] != 'DEDP']
    for (y, m, area), g in prod.groupby(['ปี', 'ลำดับเดือน', 'พื้นที่'], dropna=False):
        cal = get_days_in_month(THAI_MONTHS[int(m) - 1], int(y))
        days = g['จำนวนวันที่ผลิต'].astype(float)
        days = days.where((days > 0) & (days <= cal), cal)
        c = cell(y, m, area)
        for k, col in enumerate([PRODUCT_COLUMNS[c] for c in ('gas_mmscfd', 'condensate_bpd', 'crude_bpd')]):
            c[k] += float((g[col].astype(float).fillna(0.0) * days).sum())
    sales = df_sales[df_sales['ประเภทปิโตรเลียม'].isin([GAS, CONDENSATE, CRUDE])]
    for (y, m, area, kind), g in sales.groupby(['ปี', 'ลำดับเดือน', 'พื้นที่', 'ประเภทปิโตรเลียม'], dropna=False):
        col = 'ปริมาณการขาย_MMSCF' if kind == GAS else 'ปริมาณการขาย_บาร์เรล'
        cell(y, m, area)[3 + [GAS, CONDENSATE, CRUDE].index(kind)] += float(g[col].fillna(0.0).sum())
    sold = [int(k) for k, v in months.items() if any(sum(a[3:]) for a in v)]
    made = [int(k) for k, v in months.items() if any(sum(a[:3]) for a in v)]
    return clean_for_json({
        'generated': datetime.datetime.now().isoformat(),
        'note': 'ต่อเดือน: [ผลิตก๊าซ MMSCF, คอนเดนเสท บาร์เรล, น้ำมันดิบ บาร์เรล, ขายก๊าซ MMSCF, คอนเดนเสท, น้ำมันดิบ] × [ในทะเล, บนบก, ไม่ระบุ] · ผลิต = อัตราต่อวัน × วันที่ผลิต · ไม่รวมฝาง (DEDP) และ LPG',
        'months': {k: [[round(x, 1) for x in a] for a in months[k]] for k in sorted(months)},
        'lastSale': max(sold) if sold else None,
        'lastProd': max(made) if made else None,
    })


def months_by_year(df):
    if df is None or df.empty:
        return {}
    grp = df.groupby(df['ปี'].astype(int))['ลำดับเดือน'].apply(lambda s: sorted({int(v) for v in s}))
    return {str(y): months for y, months in grp.sort_index(ascending=False).items()}


def write_excel(path, sheets):
    try:
        with pd.ExcelWriter(path, engine='openpyxl') as writer:
            for name, frame in sheets.items():
                frame.to_excel(writer, sheet_name=name, index=False)
        print(f"   [OK] Wrote Excel: {path}")
    except Exception as ex:
        print(f"   [WARN] Could not write Excel {path.name}: {ex}")


def run_etl():
    print("[START] PTIT Hydrocarbon ETL Pipeline (all DMF years)...")
    print(f"   Full refresh: {FULL_REFRESH}")
    t0 = time.time()

    for d in (DATA_DIR, FRONTEND_DATA_DIR, EXCEL_OUTPUT_DIR):
        d.mkdir(parents=True, exist_ok=True)

    # 1. Discover what DMF has published (every year)
    prod_items, sale_items, is_live = discover_inventory()
    print(f"   DMF Status: {'ONLINE (Live Portal)' if is_live else 'OFFLINE / FALLBACK'}")
    print(f"   Production months on DMF: {len(prod_items)} · Sales months on DMF: {len(sale_items)}")
    if not prod_items and not (CACHE_DIR / 'production').exists():
        prod_items = local_file_items()[0]
    if not sale_items and not (CACHE_DIR / 'sales').exists():
        sale_items = local_file_items()[1]

    # 2. Extract (cached per year) & transform
    print("[PROD] Collecting production months...")
    df_raw_prod = normalize_production_codes(
        collect_monthly('production', prod_items, fetch_production, parse_excel_file, year_is_str=False))
    # Admin uploads (CSV from the web admin page): fill months DMF lacks, or replace where the admin chose so
    revision_log = update_revision_log()
    df_raw_prod, upload_status = apply_production_uploads(df_raw_prod, revision_log)
    print("[SALE] Collecting sales months...")
    df_raw_sales = fold_sales_exports(
        collect_monthly('sales', sale_items, fetch_sales, parse_sales_file, year_is_str=True))

    target_dirs = [DATA_DIR, FRONTEND_DATA_DIR]
    public_dirs = [FRONTEND_DATA_DIR]
    skip_standalone = os.environ.get('PTIT_SKIP_STANDALONE', '').strip() == '1'
    if STANDALONE_PUBLIC_DATA_DIR.parent.parent.exists() and not skip_standalone:
        target_dirs.extend([STANDALONE_PUBLIC_DATA_DIR, STANDALONE_DATA_DIR])
        public_dirs.append(STANDALONE_PUBLIC_DATA_DIR)

    prod_result, sales_result = {}, {}
    df_prod, df_sales = pd.DataFrame(), pd.DataFrame()

    if not df_raw_prod.empty:
        df_master = load_master_mapping()
        df_prod = enrich_production(df_raw_prod, df_master)
        latest_prod_year = int(df_prod['ปี'].max())
        df_latest = df_prod[df_prod['ปี'] == latest_prod_year].reset_index(drop=True)
        prod_result = build_production_payload(df_latest)
        write_excel(EXCEL_PROD_OUTPUT, {'Flat_Wide': df_latest, 'Master_Mapping': df_master})
        write_excel(EXCEL_OUTPUT_DIR / "petroleum_production_flat_table_all_years.xlsx",
                    {'Flat_Wide_All_Years': df_prod, 'Master_Mapping': df_master})
        for pub in public_dirs:
            for y, df_y in df_prod.groupby('ปี'):
                write_json(pub / 'production' / f"{int(y)}.json", df_to_columnar(frame_for_json(df_y)), compact=True)

    if not df_raw_sales.empty:
        df_sale_master = load_sale_master_mapping()
        df_sales = enrich_sales(df_raw_sales, df_sale_master)
        sale_years = df_sales['ปี'].astype(int)
        latest_sale_year = int(sale_years.max())
        df_latest_s = df_sales[sale_years == latest_sale_year].reset_index(drop=True)
        sales_result = build_sales_payload(df_latest_s)
        write_excel(EXCEL_SALE_OUTPUT, {'Sale_Flat_Table': df_latest_s, 'Sale_Master_Mapping': df_sale_master})
        write_excel(EXCEL_OUTPUT_DIR / "petroleum_sale_flat_table_all_years.xlsx",
                    {'Sale_Flat_All_Years': df_sales, 'Sale_Master_Mapping': df_sale_master})
        export_summary = build_export_summary(df_sales)
        sales_summary = build_sales_summary(df_sales)
        field_annual = build_sales_field_annual(df_sales)
        for pub in public_dirs:
            for y, df_y in df_sales.groupby(sale_years):
                write_json(pub / 'sales' / f"{int(y)}.json", df_to_columnar(frame_for_json(df_y)), compact=True)
            write_json(pub / 'sales_export_summary.json', export_summary)
            write_json(pub / 'sales_summary.json', sales_summary, compact=True)
            write_json(pub / 'sales_field_annual.json', field_annual, compact=True)
    if not df_prod.empty and not df_sales.empty:
        sales_vs_production = build_sales_vs_production(df_prod, df_sales)
        for pub in public_dirs:
            write_json(pub / 'sales_vs_production_summary.json', sales_vs_production, compact=True)

    # 3. Latest-year masters (same schema as before) + index of every available year
    years_index = {
        'generated': datetime.datetime.now().isoformat(),
        'production': months_by_year(df_prod),
        'sales': months_by_year(df_sales),
    }
    for target_dir in target_dirs:
        try:
            write_json(target_dir / "production_master.json", prod_result)
            write_json(target_dir / "sales_master.json", sales_result)
            write_json(target_dir / YEARS_INDEX_NAME, years_index)
            write_json(target_dir / UPLOAD_STATUS_NAME, upload_status)
            write_json(target_dir / REVISIONS_NAME, {'entries': revision_log})
            if field_mapping:
                df_map = field_mapping.merge_with_inventory(field_mapping.load_mapping(), field_mapping.field_inventory())
                write_json(target_dir / "field_groups.json", field_mapping.public_payload(df_map))
        except Exception as ex:
            print(f"   [WARN] Could not write JSON to {target_dir}: {ex}")

    manifest = {
        'timestamp': datetime.datetime.now().isoformat(),
        'execution_duration_sec': round(time.time() - t0, 2),
        'status': 'success',
        'is_live_dmf': is_live,
        'production_records': len(prod_result.get('flat_records', [])),
        'sales_records': len(sales_result.get('flat_records', [])),
        'production_years': len(years_index['production']),
        'sales_years': len(years_index['sales']),
        'production_records_all_years': len(df_prod),
        'sales_records_all_years': len(df_sales),
        'latest_production_month': prod_result.get('kpis', {}).get('latest_month', 'N/A'),
        'checksum_prod': hashlib.md5(json.dumps(prod_result).encode('utf-8')).hexdigest(),
        'checksum_sale': hashlib.md5(json.dumps(sales_result).encode('utf-8')).hexdigest()
    }
    for target_dir in target_dirs:
        try:
            write_json(target_dir / "sync_manifest.json", manifest)
        except Exception as ex:
            print(f"   [WARN] Could not write manifest to {target_dir}: {ex}")

    print(f"[SUCCESS] ETL Pipeline completed in {manifest['execution_duration_sec']}s!")
    print(f"   Production: {manifest['production_years']} years, {len(df_prod)} records")
    print(f"   Sales: {manifest['sales_years']} years, {len(df_sales)} records")


if __name__ == '__main__':
    run_etl()
