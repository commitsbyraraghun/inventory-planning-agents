"""One-off: turn Microsoft's parquet seed files into JSON, values unchanged.

Usage: python convert_seed.py <folder with .parquet files> <output folder>
"""
import json
import sys
from pathlib import Path

import pyarrow.parquet as pq

SORT_KEYS = {
    "demandhistory": ["productId", "storeId", "weekStart"],
    "externalsignals": ["signalId"],
    "inventory": ["productId", "storeId"],
    "products": ["productId"],
    "replenishmentorders": ["orderId"],
    "stores": ["storeId"],
    "suppliers": ["supplierId"],
}

source, target = Path(sys.argv[1]), Path(sys.argv[2])
target.mkdir(parents=True, exist_ok=True)
for name, keys in SORT_KEYS.items():
    rows = pq.read_table(source / f"{name}.parquet").to_pylist()
    rows.sort(key=lambda row: [row[key] for key in keys])
    lines = ",\n".join(json.dumps(row, ensure_ascii=False) for row in rows)
    (target / f"{name}.json").write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    print(name, len(rows))
