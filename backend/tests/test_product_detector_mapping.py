import pytest
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.models.product import Product
from app.services.product_service import ProductService


@pytest.mark.asyncio
async def test_detector_class_lookup_is_case_insensitive_and_ignores_inactive_products():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Product.__table__.create)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with session_factory() as db:
        active = Product(
            sku="MAP-ACTIVE",
            name="Cake",
            category="Snacks",
            price_paise=100,
            gst_rate=18,
            stock=10,
            reorder_level=2,
            detector_class="Britannia_cake_gobbles_choco",
            is_active=True,
        )
        inactive = Product(
            sku="MAP-INACTIVE",
            name="Inactive cake",
            category="Snacks",
            price_paise=100,
            gst_rate=18,
            stock=10,
            reorder_level=2,
            detector_class="inactive_class",
            is_active=False,
        )
        db.add_all([active, inactive])
        await db.commit()

        found = await ProductService.get_product_by_detector_class(
            db, "britannia_CAKE_gobbles_choco"
        )
        missing = await ProductService.get_product_by_detector_class(db, "inactive_class")

        assert found is not None
        assert found.id == active.id
        assert missing is None

    await engine.dispose()


@pytest.mark.asyncio
async def test_detector_class_lookup_rejects_duplicate_active_mappings():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Product.__table__.create)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with session_factory() as db:
        db.add_all(
            [
                Product(
                    sku=f"MAP-DUP-{number}",
                    name=f"Cake {number}",
                    category="Snacks",
                    price_paise=100,
                    gst_rate=18,
                    stock=10,
                    reorder_level=2,
                    detector_class=class_name,
                    is_active=True,
                )
                for number, class_name in enumerate(
                    ["Britannia_cake_gobbles_choco", "britannia_cake_gobbles_choco"]
                )
            ]
        )
        await db.commit()

        with pytest.raises(HTTPException) as error:
            await ProductService.get_product_by_detector_class(
                db, "Britannia_cake_gobbles_choco"
            )
        assert error.value.status_code == 409

    await engine.dispose()
