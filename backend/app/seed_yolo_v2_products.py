"""Dry-run-first import for the VisionCart YOLO11 V2 product classes.

Run from the backend directory with:
    python -m app.seed_yolo_v2_products

Only run with --apply --confirm-demo-values after reviewing the proposed seed values.
"""

import argparse
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SyncSessionLocal
from app.models.product import Product, StockAdjustment
from app.services.detector_service import resolve_model_path


MODEL_V2_CLASS_MANIFEST: Dict[str, int] = {
    "Britannia_cake_gobbles_choco": 0,
    "Cadbury_dairy_milk": 1,
    "Coca_cola_can": 2,
    "Diet_coke_can": 3,
    "Everyuth_walnut_scrub": 4,
    "Fun_flips_masala": 5,
    "Jim_jam": 6,
    "Munch_max": 7,
    "amul_butter": 8,
    "hide_n_seek": 9,
    "knorr_hot_sour": 10,
    "maggie": 11,
    "nestle_kit_kat": 12,
    "nestle_milkybar": 13,
    "parachute_coconut_oil": 14,
    "parle_g_gold": 15,
    "parle_happy_happy": 16,
    "rin_bar": 17,
}


PRODUCTS = [
    ("amul_butter", "Amul Butter", "Dairy", "V2-DEMO-001", 6500, 35),
    ("Britannia_cake_gobbles_choco", "Britannia Gobbles Choco Cake", "Snacks", "V2-DEMO-002", 3500, 30),
    ("Cadbury_dairy_milk", "Cadbury Dairy Milk", "Snacks", "V2-DEMO-003", 4000, 45),
    ("Coca_cola_can", "Coca-Cola Can", "Beverages", "V2-DEMO-004", 4000, 50),
    ("Diet_coke_can", "Diet Coke Can", "Beverages", "V2-DEMO-005", 4000, 35),
    ("Everyuth_walnut_scrub", "Everyuth Walnut Scrub", "Personal Care", "V2-DEMO-006", 11000, 20),
    ("Fun_flips_masala", "Fun Flips Masala", "Snacks", "V2-DEMO-007", 2000, 60),
    ("hide_n_seek", "Hide & Seek Biscuits", "Biscuits", "V2-DEMO-008", 3000, 45),
    ("Jim_jam", "Britannia Jim Jam", "Biscuits", "V2-DEMO-009", 1000, 40),
    ("knorr_hot_sour", "Knorr Hot & Sour Soup", "Packaged Foods", "V2-DEMO-010", 1000, 30),
    ("maggie", "Maggi Noodles", "Packaged Foods", "V2-DEMO-011", 1500, 80),
    ("Munch_max", "Munch Max", "Snacks", "V2-DEMO-012", 2000, 55),
    ("nestle_kit_kat", "Nestlé KitKat", "Snacks", "V2-DEMO-013", 1000, 60),
    ("nestle_milkybar", "Nestlé Milkybar", "Snacks", "V2-DEMO-014", 2000, 50),
    ("parachute_coconut_oil", "Parachute Coconut Oil", "Personal Care", "V2-DEMO-015", 9500, 25),
    ("parle_g_gold", "Parle-G Gold", "Biscuits", "V2-DEMO-016", 1000, 70),
    ("parle_happy_happy", "Parle Happy Happy", "Biscuits", "V2-DEMO-017", 2000, 50),
    ("rin_bar", "Rin Bar", "Home Care", "V2-DEMO-018", 1500, 65),
]


def load_model_classes() -> Dict[str, int]:
    try:
        from ultralytics import YOLO
    except ImportError:
        if settings.DETECTOR_MODE.strip().lower() in ("client", "browser", "disabled"):
            print(
                "[Seed] ultralytics is not installed (lightweight client mode); "
                "using embedded 18-class V2 manifest."
            )
            return dict(MODEL_V2_CLASS_MANIFEST)
        raise

    model_path = resolve_model_path(settings.MODEL_PATH)
    if not model_path.is_file():
        raise FileNotFoundError(
            f"YOLO weights not found at '{model_path}'. Set MODEL_PATH to an existing .pt file."
        )

    model = YOLO(str(model_path))
    names = model.names
    classes = (
        {str(name): int(class_id) for class_id, name in names.items()}
        if isinstance(names, dict)
        else {str(name): class_id for class_id, name in enumerate(names)}
    )
    expected_names = {item[0] for item in PRODUCTS}
    if len(classes) != 18 or set(classes) != expected_names:
        missing = sorted(expected_names - set(classes))
        unexpected = sorted(set(classes) - expected_names)
        raise RuntimeError(
            "The configured weights must contain the expected 18 YOLO classes. "
            f"Found {len(classes)} classes; missing={missing}, unexpected={unexpected}."
        )
    return classes


def prepare_plan(db: Session, classes: Dict[str, int]) -> Tuple[List[Product], List[Product]]:
    existing = db.query(Product).all()
    plan: List[Product] = []
    matched: List[Product] = []

    for detector_class, name, category, sku, price_paise, stock in PRODUCTS:
        matches = [
            product
            for product in existing
            if (product.detector_class or "").strip().lower() == detector_class.lower()
        ]
        if len(matches) > 1:
            raise RuntimeError(
                f"Multiple products already use detector class '{detector_class}'. "
                "Resolve duplicate mappings before importing."
            )
        if matches:
            product = matches[0]
            if not product.is_active:
                raise RuntimeError(
                    f"Product {product.id} mapped to '{detector_class}' is inactive. "
                    "It was not changed; review its status before continuing."
                )
            matched.append(product)
            print(
                f"KEEP class={detector_class} product_id={product.id} "
                f"sku={product.sku} name={product.name}"
            )
            continue

        sku_match = next((product for product in existing if product.sku == sku), None)
        if sku_match:
            raise RuntimeError(
                f"Proposed SKU '{sku}' is already used by product {sku_match.id}; "
                "change the demo SKU before importing."
            )

        product = Product(
            sku=sku,
            name=name,
            category=category,
            price_paise=price_paise,
            gst_rate=0,
            stock=stock,
            reorder_level=10,
            detector_class=detector_class,
            is_active=True,
        )
        plan.append(product)
        print(
            f"ADD class_id={classes[detector_class]} class={detector_class} "
            f"sku={sku} name={name} category={category} "
            f"price_paise={price_paise} gst_rate=0 stock={stock} "
            "reorder_level=10 active=True [DEMO VALUES]"
        )

    print(
        f"Plan: {len(matched)} existing active mappings preserved; "
        f"{len(plan)} products proposed."
    )
    return plan, matched


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Insert missing products (requires explicit placeholder confirmation).",
    )
    parser.add_argument(
        "--confirm-demo-values",
        action="store_true",
        help="Confirm that the listed demo prices, GST, and stock values are acceptable.",
    )
    args = parser.parse_args()

    if args.apply and not args.confirm_demo_values:
        parser.error("--apply requires --confirm-demo-values.")

    classes = load_model_classes()
    print(f"Verified {len(classes)} classes from {resolve_model_path(settings.MODEL_PATH)}.")
    for detector_class, class_id in sorted(classes.items(), key=lambda item: item[1]):
        print(f"MODEL_CLASS {class_id}: {detector_class}")

    db = SyncSessionLocal()
    try:
        plan, _ = prepare_plan(db, classes)
        if not args.apply:
            print("Dry run only. No database changes were made.")
            return

        for product in plan:
            db.add(product)
            db.flush()
            db.add(
                StockAdjustment(
                    product_id=product.id,
                    user_id=None,
                    previous_stock=0,
                    new_stock=product.stock,
                    quantity_change=product.stock,
                    reason="INITIAL_CUSTOM_YOLO_V2_DEMO_SEED",
                )
            )
        db.commit()
        print(f"Inserted {len(plan)} missing YOLO V2 products.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
