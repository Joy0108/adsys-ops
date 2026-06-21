# -*- coding: utf-8 -*-
"""One-time extractor: messy Old_unorganised_data/* -> clean lib/db/seed-data.json.

Run: python scripts/extract_seed.py
The TS seed (lib/db/seed.ts) consumes the JSON; it never touches xlsx.
"""
import csv, json, os, re
from datetime import datetime
import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "Old_unorganised _data")
OUT = os.path.join(ROOT, "lib", "db", "seed-data.json")

def num(v):
    if v is None: return None
    if isinstance(v, (int, float)): return float(v)
    s = str(v).strip().replace(",", "")
    m = re.search(r"-?\d+(\.\d+)?", s)
    return float(m.group()) if m else None

def iso(v):
    if v is None or v == "": return None
    if isinstance(v, datetime): return v.date().isoformat()
    s = str(v).strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d-%b-%y", "%d-%b-%Y", "%d/%m/%Y", "%b %Y"):
        try: return datetime.strptime(s, fmt).date().isoformat()
        except ValueError: pass
    return None

def split_qty(s):
    """'8 packs' -> (8.0, 'packs'); '2 bottles' -> (2.0,'bottles')."""
    if s is None: return (None, None)
    s = str(s).strip()
    m = re.match(r"^\s*(-?\d+(?:\.\d+)?)\s*(.*)$", s)
    if m: return (float(m.group(1)), (m.group(2).strip() or None))
    return (None, s or None)

# ---------------------------------------------------------------- users / depts
DEPARTMENTS = [
    {"name": "ISO / QMS", "color": "#6366f1"},
    {"name": "JCDC Prep", "color": "#ec4899"},
    {"name": "Procurement & Payments", "color": "#f59e0b"},
    {"name": "Grants & Finance", "color": "#10b981"},
    {"name": "Business / Ops", "color": "#3b82f6"},
    {"name": "R&D", "color": "#8b5cf6"},
    {"name": "Lab", "color": "#14b8a6"},
]

USERS = [
    {"key": "admin",    "name": "Admin (You)",     "email": "support@adsys.in", "role": "admin",       "dept": None},
    {"key": "hardik",   "name": "Hardik",          "email": None, "role": "manager",     "dept": "Business / Ops"},
    {"key": "jyotish",  "name": "Jyotish",         "email": None, "role": "finance",     "dept": "Grants & Finance"},
    {"key": "shubham",  "name": "Shubham",         "email": None, "role": "procurement", "dept": "R&D"},
    {"key": "abhishek", "name": "Abhishek",        "email": None, "role": "inventory",   "dept": "Lab"},
    {"key": "ishta",    "name": "Ishta",           "email": None, "role": "inventory",   "dept": "Lab"},
    {"key": "tejendra", "name": "Tejendra",        "email": None, "role": "inventory",   "dept": "Lab"},
    {"key": "sonel",    "name": "Sonel",           "email": None, "role": "member",      "dept": "R&D"},
    {"key": "aadi",     "name": "Aadi",            "email": None, "role": "member",      "dept": "ISO / QMS"},
    {"key": "manish",   "name": "Manish Sajnani",  "email": None, "role": "member",      "dept": "R&D"},
]

NAME2KEY = {
    "aadi": "aadi", "abhishek": "abhishek", "ishta": "ishta", "hardik": "hardik",
    "shubham": "shubham", "sonel": "sonel", "tejendra": "tejendra", "jyotish": "jyotish",
    "manish": "manish", "manish s.": "manish", "manish sajnani": "manish",
}

def owner_key(owner_text):
    if not owner_text: return None
    first = re.split(r"[/,&]", owner_text)[0].strip().lower()
    return NAME2KEY.get(first) or NAME2KEY.get(first.split()[0] if first else "")

STATUS_MAP = {
    "to do": "todo", "todo": "todo", "in progress": "in_progress",
    "waiting": "waiting", "delayed": "delayed", "done": "done", "blocked": "blocked",
}
PRIO_MAP = {"low": "low", "medium": "medium", "high": "high", "urgent": "urgent"}

# ---------------------------------------------------------------- work items (CSV)
work_items = []
csv_path = os.path.join(DATA, "Adsys Tracker.xlsx - Task Board.csv")
cur_dept = "Business / Ops"
with open(csv_path, newline="", encoding="utf-8") as f:
    rows = list(csv.reader(f))
header = rows[0]
for r in rows[1:]:
    if not any(c.strip() for c in r): continue
    c0 = r[0].strip()
    rest = [c.strip() for c in r[1:]]
    # section header row: "ISO / QMS  (46)" with empty rest
    m = re.match(r"^(.*?)\s*\(\d+\)\s*$", c0)
    if m and not any(rest):
        cur_dept = m.group(1).strip()
        continue
    title = c0
    if not title: continue
    owner_text = r[1].strip() if len(r) > 1 else ""
    prio = (r[2].strip().lower() if len(r) > 2 else "medium")
    status = (r[3].strip().lower() if len(r) > 3 else "to do")
    due = iso(r[4]) if len(r) > 4 else None
    notes = r[6].strip() if len(r) > 6 else ""
    work_items.append({
        "title": title,
        "ownerText": owner_text or None,
        "ownerKey": owner_key(owner_text),
        "department": cur_dept,
        "priority": PRIO_MAP.get(prio, "medium"),
        "status": STATUS_MAP.get(status, "todo"),
        "dueDate": due,
        "notes": notes or None,
    })

# ---------------------------------------------------------------- procurement xlsx
wb = openpyxl.load_workbook(os.path.join(DATA, "Procurement_Adsys.xlsx"), data_only=True)

# vendors
vendors = []
ws = wb["VENDORS"]
hdr = [str(c.value).strip() if c.value else "" for c in ws[1]]
for row in ws.iter_rows(min_row=2, values_only=True):
    name = row[0]
    if not name or not str(name).strip(): continue
    vendors.append({
        "name": str(name).strip(),
        "contactPerson": (str(row[1]).strip() if len(row) > 1 and row[1] else None),
        "phone": (str(row[2]).strip() if len(row) > 2 and row[2] else None),
        "email": (str(row[3]).strip() if len(row) > 3 and row[3] else None),
        "city": (str(row[4]).strip() if len(row) > 4 and row[4] else None),
        "defaultPaymentTerms": (str(row[5]).strip() if len(row) > 5 and row[5] else None),
        "leadTimeDays": int(num(row[6])) if len(row) > 6 and num(row[6]) is not None else None,
        "notes": (str(row[7]).strip() if len(row) > 7 and row[7] else None),
    })
# de-dup by lowercased name (keep first)
seen = set(); _v = []
for v in vendors:
    k = v["name"].lower()
    if k in seen: continue
    seen.add(k); _v.append(v)
vendors = _v

# items master
items = []
ws = wb["ITEMS MASTER"]
for row in ws.iter_rows(min_row=2, values_only=True):
    sku, name = row[0], row[1]
    if not name or not str(name).strip(): continue
    items.append({
        "sku": (str(sku).strip() if sku else None),
        "name": str(name).strip(),
        "category": (str(row[2]).strip() if len(row) > 2 and row[2] else None),
        "unit": (str(row[3]).strip() if len(row) > 3 and row[3] else None),
        "stdPrice": num(row[4]) if len(row) > 4 else None,
        "preferredVendor": (str(row[5]).strip() if len(row) > 5 and row[5] else None),
        "specs": (str(row[6]).strip() if len(row) > 6 and row[6] else None),
    })

# purchase orders (PROCUREMENT)
purchase_orders = []
ws = wb["PROCUREMENT"]
H = {str(c.value).strip(): i for i, c in enumerate(ws[1]) if c.value}
def g(row, key):
    i = H.get(key)
    return row[i] if i is not None and i < len(row) else None
for row in ws.iter_rows(min_row=2, values_only=True):
    item = g(row, "Item / Product Name")
    if not item or not str(item).strip(): continue
    delivery = (str(g(row, "Delivery Status") or "")).strip().lower()
    received = iso(g(row, "Date Received"))
    approved = (str(g(row, "Approved?") or "")).strip().lower()
    if delivery == "delivered" or received: status = "delivered"
    elif approved in ("yes", "approved", "true"): status = "ordered"
    else: status = "draft"
    purchase_orders.append({
        "zohoPoId": (str(g(row, "Zoho PO ID")).strip() if g(row, "Zoho PO ID") else None),
        "itemText": str(item).strip(),
        "qty": num(g(row, "Qty")),
        "unit": (str(g(row, "Unit")).strip() if g(row, "Unit") else None),
        "vendorName": (str(g(row, "Vendor")).strip() if g(row, "Vendor") else None),
        "poDate": iso(g(row, "PO Date")),
        "unitCost": num(g(row, "Unit Cost (₹)")),
        "totalValue": num(g(row, "Total Value (₹)")),
        "paymentTerms": (str(g(row, "Payment Terms")).strip() if g(row, "Payment Terms") else None),
        "pocText": (str(g(row, "POC")).strip() if g(row, "POC") else None),
        "leadTimeDays": int(num(g(row, "Lead Time (Days)"))) if num(g(row, "Lead Time (Days)")) is not None else None,
        "expDelivery": iso(g(row, "Exp. Delivery")),
        "deliveredOn": received,
        "status": status,
    })
wb.close()

# a few OPEN purchase requests so the pipeline shows early stages (real items)
purchase_requests = [
    {"itemText": "CBC cartridges", "qty": 500, "unit": "Nos", "purpose": "JCDC batch", "department": "Lab", "requestedByKey": "abhishek", "urgency": "high", "status": "requested"},
    {"itemText": "Coverslips 24X60mm 0.4 thickness (better vendor)", "qty": 20, "unit": "box", "purpose": "Slide fabrication", "department": "Procurement & Payments", "requestedByKey": "shubham", "urgency": "normal", "status": "in_review"},
    {"itemText": "3M tapes (spec sheet pending)", "qty": 10, "unit": "rolls", "purpose": "Assembly", "department": "Business / Ops", "requestedByKey": "hardik", "urgency": "normal", "status": "requested"},
    {"itemText": "Tri Sodium Citrate Dihydrate", "qty": 2, "unit": "500 gm", "purpose": "Reagent restock", "department": "Lab", "requestedByKey": "abhishek", "urgency": "high", "status": "approved"},
    {"itemText": "Vials (10k)", "qty": 10000, "unit": "Nos", "purpose": "JCDC prep", "department": "JCDC Prep", "requestedByKey": "abhishek", "urgency": "high", "status": "requested"},
]

# ---------------------------------------------------------------- inventory xlsx
inv = []
wb = openpyxl.load_workbook(os.path.join(DATA, "Combined_Inventory_Abhishek.xlsx"), data_only=True)

def last_nonempty(row, start):
    val = None
    for c in row[start:]:
        if c is not None and str(c).strip() != "": val = c
    return val

# Bio Chem Reference: S.No | Name | Ref# | Pack Size | MFG | Expiry | StockOnHand...
ws = wb["Bio Chem Reference"]
for row in ws.iter_rows(min_row=5, values_only=True):
    name = row[1] if len(row) > 1 else None
    if not name or not str(name).strip(): continue
    onhand = num(last_nonempty(row, 6))
    inv.append({
        "name": str(name).strip(), "sku": (str(row[2]).strip() if len(row) > 2 and row[2] else None),
        "category": "Bio Chem", "location": "Rack 1", "packSize": (str(row[3]).strip() if len(row) > 3 and row[3] else None),
        "unit": None, "onHand": onhand if onhand is not None else 0,
        "expiryDate": iso(row[5]) if len(row) > 5 else None,
    })

# Lab Components Rack 2 & 4: header rows repeat; data rows start with S.No number
ws = wb["(Lab Component)Rack 2 & 4 Refer"]
cur_loc = "Rack 2"
for row in ws.iter_rows(min_row=1, values_only=True):
    c0 = str(row[0]).strip() if row[0] is not None else ""
    if "RACK 4" in c0.upper(): cur_loc = "Rack 4"
    elif "RACK 2" in c0.upper(): cur_loc = "Rack 2"
    name = row[1] if len(row) > 1 else None
    if not name or not str(name).strip() or str(name).strip() == "Item Name": continue
    if num(row[0]) is None: continue  # only numbered data rows
    onhand = num(last_nonempty(row, 4))
    inv.append({
        "name": str(name).strip(), "sku": (str(row[2]).strip() if len(row) > 2 and row[2] else None),
        "category": "Lab Component", "location": cur_loc, "packSize": (str(row[3]).strip() if len(row) > 3 and row[3] else None),
        "unit": None, "onHand": onhand if onhand is not None else 0, "expiryDate": None,
    })

# Test Kit Rack 01 / 02 reference: ITEM | Ref# | Quantity | Location  (with shelf header rows)
for sheet, rack in [("(Test Kit) Rack 01 Reference", "Test Kit Rack 1"), ("(Test Kit) Rack 02 Reference", "Test Kit Rack 2")]:
    ws = wb[sheet]
    for row in ws.iter_rows(min_row=1, values_only=True):
        item = row[0] if row else None
        if not item: continue
        s = str(item).strip()
        if not s or s == "ITEM" or s.startswith("Test Kit Fab") or "READ-ONLY" in s or "Shelf" in s and len(str(row[1] or "")) == 0:
            continue
        if s.upper().startswith("TEST KIT") or s.endswith("Shelf 1") or s.endswith("Shelf 2") or s.endswith("Shelf 3") or s.endswith("Shelf 4"):
            continue
        ref = row[1] if len(row) > 1 else None
        qty, unit = split_qty(row[2] if len(row) > 2 else None)
        loc = str(row[3]).strip() if len(row) > 3 and row[3] else rack
        inv.append({
            "name": s, "sku": (str(ref).strip() if ref else None),
            "category": "Test Kit", "location": loc, "packSize": None,
            "unit": unit, "onHand": qty if qty is not None else 0, "expiryDate": None,
        })
wb.close()

# reorder level + base stock: base = onHand; reorder = 1 (so single-unit stock flags low)
for it in inv:
    it["baseStock"] = it["onHand"]
    it["reorderLevel"] = 1

out = {
    "departments": DEPARTMENTS,
    "users": USERS,
    "workItems": work_items,
    "vendors": vendors,
    "itemsMaster": items,
    "purchaseOrders": purchase_orders,
    "purchaseRequests": purchase_requests,
    "inventoryItems": inv,
}

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

print("Wrote", OUT)
for k, v in out.items():
    print(f"  {k}: {len(v)}")
