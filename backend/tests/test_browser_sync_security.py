import uuid
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.config import Settings, settings
from app.core.database import AsyncSessionLocal
from app.main import app
from app.models.product import Product
from app.seed_yolo_v2_products import MODEL_V2_CLASS_MANIFEST, PRODUCTS


def test_neon_ssl_url_normalization(monkeypatch):
    monkeypatch.delenv("SYNC_DATABASE_URL", raising=False)
    neon_url = (
        "postgresql://neondb_owner:secret@ep-cool-rain-123.us-east-2.aws.neon.tech"
        "/neondb?sslmode=require&channel_binding=require"
    )
    s = Settings(_env_file=None, DATABASE_URL=neon_url)
    assert (
        s.DATABASE_URL
        == "postgresql+asyncpg://neondb_owner:secret@ep-cool-rain-123.us-east-2.aws.neon.tech/neondb"
    )
    assert s.async_database_connect_args == {"ssl": "require"}
    assert s.SYNC_DATABASE_URL.startswith("postgresql+psycopg2://")


def test_v2_manifest_matches_products_catalog():
    assert len(MODEL_V2_CLASS_MANIFEST) == 18
    assert set(MODEL_V2_CLASS_MANIFEST.keys()) == {row[0] for row in PRODUCTS}


@pytest.mark.asyncio
async def test_browser_detections_cart_sync_checkout_and_untrusted_input_validation(monkeypatch):
    # Ensure the V2 demo product (amul_butter / V2-DEMO-001) exists in the DB even when only seed.py ran
    async with AsyncSessionLocal() as db:
        existing = (
            await db.execute(select(Product).where(Product.detector_class == "amul_butter"))
        ).scalar_one_or_none()
        if existing is None:
            _, name, category, sku, price_paise, stock = next(
                row for row in PRODUCTS if row[0] == "amul_butter"
            )
            db.add(
                Product(
                    sku=sku,
                    name=name,
                    category=category,
                    price_paise=price_paise,
                    gst_rate=0,
                    stock=stock,
                    reorder_level=10,
                    detector_class="amul_butter",
                    is_active=True,
                )
            )
            await db.commit()

    transport = ASGITransport(app=app)
    session_id = f"browser_sec_{uuid.uuid4().hex[:8]}"

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Unauthenticated access rejected
        unauth = await client.post("/api/cart/sync", json={"detected_classes": ["amul_butter"]})
        assert unauth.status_code == 401

        # 2. Authenticate as cashier
        login = await client.post(
            "/api/auth/login",
            json={"email": settings.SEED_CASHIER_EMAIL, "password": settings.SEED_CASHIER_PASSWORD},
        )
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        await client.post(f"/api/cart/clear?session_id={session_id}", headers=headers)

        # 3. Reject out-of-range confidence, excessive detections, and excessive manual quantity
        bad_conf = await client.post(
            "/api/cart/sync",
            json={
                "session_id": session_id,
                "detections": [{"class_name": "amul_butter", "confidence": 1.8}],
            },
            headers=headers,
        )
        assert bad_conf.status_code == 422

        too_many = await client.post(
            "/api/cart/sync",
            json={
                "session_id": session_id,
                "detections": [{"class_name": "amul_butter", "confidence": 0.9}] * 51,
            },
            headers=headers,
        )
        assert too_many.status_code == 422

        bad_qty = await client.post(
            f"/api/cart/item?session_id={session_id}",
            json={"product_id": 1, "quantity": 999},
            headers=headers,
        )
        assert bad_qty.status_code == 422

        # 4. Spoofed price_paise/product_id in browser payload MUST be ignored; DB price (6500) used
        spoofed_payload = {
            "session_id": session_id,
            "frame_width": 640,
            "frame_height": 480,
            "detected_classes": ["amul_butter", "unknown_nonexistent_sku"],
            "detections": [
                {
                    "class_id": 8,
                    "class_name": "amul_butter",
                    "confidence": 0.88,
                    "product_id": 999999,
                    "price_paise": 1,
                    "box": {"x1": 100.0, "y1": 80.0, "x2": 320.0, "y2": 260.0},
                },
                {
                    "class_id": 99,
                    "class_name": "unknown_nonexistent_sku",
                    "confidence": 0.95,
                    "box": {"x1": 10.0, "y1": 10.0, "x2": 50.0, "y2": 50.0},
                },
            ],
        }
        cart_data = None
        for _ in range(3):
            resp = await client.post("/api/cart/sync", json=spoofed_payload, headers=headers)
            assert resp.status_code == 200
            cart_data = resp.json()

        assert cart_data["total_items"] == 1
        assert len(cart_data["items"]) == 1
        amul_item = cart_data["items"][0]
        assert amul_item["sku"] == "V2-DEMO-001"
        assert amul_item["unit_price_paise"] == 6500
        assert amul_item["line_total_paise"] == 6500

        # 5. Checkout using DB product ID & price updates stock cleanly
        before_stock = amul_item["available_stock"]
        chk = await client.post(
            "/api/checkout",
            json={
                "session_id": session_id,
                "idempotency_key": f"chk_browser_{uuid.uuid4().hex}",
                "items": [{"product_id": amul_item["product_id"], "quantity": 1}],
            },
            headers=headers,
        )
        assert chk.status_code == 201
        inv = chk.json()
        assert inv["total_paise"] == 6500

        prod_after = await client.get(f"/api/products/{amul_item['product_id']}", headers=headers)
        assert prod_after.status_code == 200
        assert prod_after.json()["stock"] == before_stock - 1

        # 6. DETECTOR_MODE=client returns 503 cleanly on backend detect routes
        monkeypatch.setattr(settings, "DETECTOR_MODE", "client")
        disabled_resp = await client.post(
            "/api/detection/detect-base64",
            json={"image": "data:image/jpeg;base64,/9j/4AAQ"},
            headers=headers,
        )
        assert disabled_resp.status_code == 503
