#!/usr/bin/env python3
"""
ETL runner for Olist CSV datasets.

Functions:
1) Merge product category translation into products table.
2) Clean abnormal datetime formats in orders table.
3) Build an enriched order-item level dataset for DWD loading.
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Iterable

import pandas as pd


DATETIME_COLUMNS = [
    "order_purchase_timestamp",
    "order_approved_at",
    "order_delivered_carrier_date",
    "order_delivered_customer_date",
    "order_estimated_delivery_date",
]


def normalize_datetime(series: pd.Series) -> pd.Series:
    """Normalize heterogeneous datetime strings to 'YYYY-MM-DD HH:MM:SS'."""
    s = series.astype("string").str.strip().str.strip('"').replace({"": pd.NA, "nan": pd.NA, "None": pd.NA})
    s = s.str.replace("T", " ", regex=False)
    s = s.str.replace("/", "-", regex=False)
    s = s.str.replace("Z", "", regex=False)
    dt = pd.to_datetime(s, errors="coerce", infer_datetime_format=True)
    return dt.dt.strftime("%Y-%m-%d %H:%M:%S")


def read_csv(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, dtype=str)


def required_columns(df: pd.DataFrame, cols: Iterable[str], table_name: str) -> None:
    missing = [c for c in cols if c not in df.columns]
    if missing:
        raise ValueError(f"{table_name} 缺少字段: {missing}")


def run_etl(
    orders_path: Path,
    order_items_path: Path,
    products_path: Path,
    translation_path: Path,
    output_dir: Path,
) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)

    orders = read_csv(orders_path)
    order_items = read_csv(order_items_path)
    products = read_csv(products_path)
    translation = read_csv(translation_path)

    required_columns(
        orders,
        [
            "order_id",
            "customer_id",
            "order_status",
            "order_purchase_timestamp",
        ],
        "orders",
    )
    required_columns(order_items, ["order_id", "order_item_id", "product_id", "price", "freight_value"], "order_items")
    required_columns(products, ["product_id", "product_category_name"], "products")
    required_columns(
        translation,
        ["product_category_name", "product_category_name_english"],
        "product_category_translation",
    )

    # 1) Merge translation into products
    products_enriched = products.merge(
        translation,
        on="product_category_name",
        how="left",
    )
    products_enriched["product_category_name_english"] = products_enriched[
        "product_category_name_english"
    ].fillna("unknown")

    # 2) Clean datetime columns in orders
    for col in DATETIME_COLUMNS:
        if col in orders.columns:
            orders[col] = normalize_datetime(orders[col])

    # 3) Build enriched dataset for DWD load
    dwd_prep = (
        order_items.merge(
            orders[
                [
                    "order_id",
                    "customer_id",
                    "order_status",
                    "order_purchase_timestamp",
                    "order_approved_at",
                    "order_delivered_carrier_date",
                    "order_delivered_customer_date",
                    "order_estimated_delivery_date",
                ]
            ],
            on="order_id",
            how="left",
        )
        .merge(
            products_enriched[["product_id", "product_category_name", "product_category_name_english"]],
            on="product_id",
            how="left",
        )
    )

    dwd_prep["product_category_name_english"] = dwd_prep["product_category_name_english"].fillna("unknown")

    # Numeric cleanup for metrics
    dwd_prep["price"] = pd.to_numeric(dwd_prep["price"], errors="coerce")
    dwd_prep["freight_value"] = pd.to_numeric(dwd_prep["freight_value"], errors="coerce")
    dwd_prep["item_sales_amount"] = dwd_prep["price"]
    dwd_prep["item_pay_amount"] = dwd_prep["price"].fillna(0) + dwd_prep["freight_value"].fillna(0)

    # Mark abnormal orders for audit; Hive DWD SQL will filter these rows.
    purchase_ts = pd.to_datetime(dwd_prep["order_purchase_timestamp"], errors="coerce")
    delivered_ts = pd.to_datetime(dwd_prep["order_delivered_customer_date"], errors="coerce")

    dwd_prep["is_abnormal_order"] = (
        dwd_prep["order_status"].isin(["canceled", "unavailable"]) 
        | purchase_ts.isna()
        | dwd_prep["price"].isna()
        | (dwd_prep["price"] <= 0)
        | dwd_prep["freight_value"].isna()
        | (dwd_prep["freight_value"] < 0)
        | ((~delivered_ts.isna()) & (delivered_ts < purchase_ts))
    ).astype("int")

    # Outputs
    products_enriched.to_csv(output_dir / "products_enriched.csv", index=False)
    orders.to_csv(output_dir / "orders_cleaned.csv", index=False)
    dwd_prep.to_csv(output_dir / "order_items_enriched_clean.csv", index=False)

    abnormal_cnt = int(dwd_prep["is_abnormal_order"].sum())
    print("ETL 完成")
    print(f"输出目录: {output_dir}")
    print(f"products_enriched.csv: {len(products_enriched):,} 行")
    print(f"orders_cleaned.csv: {len(orders):,} 行")
    print(f"order_items_enriched_clean.csv: {len(dwd_prep):,} 行")
    print(f"标记异常订单明细行: {abnormal_cnt:,} 行")


def build_default_paths(project_root: Path) -> dict[str, Path]:
    base = project_root.parent
    return {
        "orders_path": base / "olist_orders_dataset.csv" / "olist_orders_dataset.csv",
        "order_items_path": base / "olist_order_items_dataset.csv" / "olist_order_items_dataset.csv",
        "products_path": base / "olist_products_dataset.csv" / "olist_products_dataset.csv",
        "translation_path": base / "product_category_name_translation.csv",
        "output_dir": project_root / "data" / "processed",
    }


def main() -> None:
    project_root = Path(__file__).resolve().parent
    defaults = build_default_paths(project_root)

    parser = argparse.ArgumentParser(description="Run Olist ETL: merge translation + clean order datetimes")
    parser.add_argument("--orders", type=Path, default=defaults["orders_path"], help="Path to olist_orders_dataset.csv")
    parser.add_argument(
        "--order-items",
        type=Path,
        default=defaults["order_items_path"],
        help="Path to olist_order_items_dataset.csv",
    )
    parser.add_argument("--products", type=Path, default=defaults["products_path"], help="Path to olist_products_dataset.csv")
    parser.add_argument(
        "--translation",
        type=Path,
        default=defaults["translation_path"],
        help="Path to product_category_name_translation.csv",
    )
    parser.add_argument("--output-dir", type=Path, default=defaults["output_dir"], help="Output directory")

    args = parser.parse_args()

    run_etl(
        orders_path=args.orders,
        order_items_path=args.order_items,
        products_path=args.products,
        translation_path=args.translation,
        output_dir=args.output_dir,
    )


if __name__ == "__main__":
    main()
