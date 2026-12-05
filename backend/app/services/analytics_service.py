"""Analytics service — revenue, top products, ABV, low-stock alerts."""
import datetime
from typing import List, Dict, Any, Optional, Tuple

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoice import Invoice, InvoiceItem
from app.models.product import Product

# (lookback_timedelta, bucket_timedelta)
TIMELINE_PRESETS: Dict[str, Tuple[datetime.timedelta, datetime.timedelta]] = {
    "30m": (datetime.timedelta(hours=6), datetime.timedelta(minutes=30)),
    "1h": (datetime.timedelta(hours=24), datetime.timedelta(hours=1)),
    "6h": (datetime.timedelta(hours=48), datetime.timedelta(hours=6)),
    "7d": (datetime.timedelta(days=7), datetime.timedelta(days=1)),
    "14d": (datetime.timedelta(days=14), datetime.timedelta(days=1)),
    "30d": (datetime.timedelta(days=30), datetime.timedelta(days=1)),
}


def _floor_utc_timestamp(dt: datetime.datetime, bucket_size: datetime.timedelta) -> datetime.datetime:
    """Floor a UTC datetime to the start of its fixed-size bucket."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    else:
        dt = dt.astimezone(datetime.timezone.utc)
    bucket_seconds = int(bucket_size.total_seconds())
    epoch_seconds = int(dt.timestamp())
    floored = (epoch_seconds // bucket_seconds) * bucket_seconds
    return datetime.datetime.fromtimestamp(floored, tz=datetime.timezone.utc)


class AnalyticsService:
    @staticmethod
    async def revenue_timeline(db: AsyncSession, range_key: str = "30d") -> List[Dict[str, Any]]:
        """Return zero-filled revenue buckets across 30m, 1h, 6h, 7d, 14d, or 30d timelines."""
        if range_key not in TIMELINE_PRESETS:
            range_key = "30d"

        lookback, bucket_size = TIMELINE_PRESETS[range_key]
        now = datetime.datetime.now(datetime.timezone.utc)
        start_bucket = _floor_utc_timestamp(now - lookback, bucket_size)
        end_bucket = _floor_utc_timestamp(now, bucket_size)

        stmt = (
            select(Invoice.created_at, Invoice.total_paise)
            .where(Invoice.created_at >= start_bucket)
            .order_by(Invoice.created_at.asc())
        )
        result = await db.execute(stmt)
        rows = result.fetchall()

        buckets: Dict[datetime.datetime, Dict[str, int]] = {}
        cursor = start_bucket
        while cursor <= end_bucket:
            buckets[cursor] = {"revenue_paise": 0, "invoice_count": 0}
            cursor += bucket_size

        for created_at, total_paise in rows:
            if created_at is None:
                continue
            b_start = _floor_utc_timestamp(created_at, bucket_size)
            if b_start in buckets:
                buckets[b_start]["revenue_paise"] += int(total_paise or 0)
                buckets[b_start]["invoice_count"] += 1

        is_intraday = bucket_size < datetime.timedelta(days=1)
        output: List[Dict[str, Any]] = []
        for b_start in sorted(buckets.keys()):
            entry = buckets[b_start]
            output.append(
                {
                    "bucket_start": b_start.isoformat(),
                    "label": b_start.strftime("%Y-%m-%d %H:%M") if is_intraday else b_start.strftime("%Y-%m-%d"),
                    "revenue_paise": entry["revenue_paise"],
                    "invoice_count": entry["invoice_count"],
                }
            )
        return output

    @staticmethod
    async def daily_revenue(db: AsyncSession, days: int = 30) -> List[Dict[str, Any]]:
        """Return daily revenue (total_paise) and invoice count for the last `days` days."""
        cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
        # SQLite and Postgres both support strftime / date_trunc differently;
        # use func.date() which works on both (SQLite returns ISO string, Postgres returns date)
        stmt = (
            select(
                func.date(Invoice.created_at).label("day"),
                func.sum(Invoice.total_paise).label("revenue_paise"),
                func.count(Invoice.id).label("invoice_count"),
            )
            .where(Invoice.created_at >= cutoff)
            .group_by(func.date(Invoice.created_at))
            .order_by(func.date(Invoice.created_at).asc())
        )
        result = await db.execute(stmt)
        rows = result.fetchall()
        return [
            {
                "day": str(row.day),
                "revenue_paise": row.revenue_paise or 0,
                "invoice_count": row.invoice_count or 0,
            }
            for row in rows
        ]

    @staticmethod
    async def top_products(db: AsyncSession, limit: int = 10) -> List[Dict[str, Any]]:
        """Return top products by quantity sold and revenue generated."""
        stmt = (
            select(
                InvoiceItem.product_id,
                InvoiceItem.product_name,
                InvoiceItem.product_sku,
                func.sum(InvoiceItem.quantity).label("total_qty"),
                func.sum(InvoiceItem.line_total_paise).label("total_revenue_paise"),
            )
            .group_by(
                InvoiceItem.product_id,
                InvoiceItem.product_name,
                InvoiceItem.product_sku,
            )
            .order_by(func.sum(InvoiceItem.quantity).desc())
            .limit(limit)
        )
        result = await db.execute(stmt)
        rows = result.fetchall()
        return [
            {
                "product_id": row.product_id,
                "product_name": row.product_name,
                "product_sku": row.product_sku,
                "total_qty": row.total_qty or 0,
                "total_revenue_paise": row.total_revenue_paise or 0,
            }
            for row in rows
        ]

    @staticmethod
    async def summary_kpis(
        db: AsyncSession, days: int = 30, hours: Optional[int] = None
    ) -> Dict[str, Any]:
        """Return total revenue, invoice count, and average basket value for period."""
        now = datetime.datetime.now(datetime.timezone.utc)
        cutoff = now - (
            datetime.timedelta(hours=hours) if hours is not None else datetime.timedelta(days=days)
        )
        stmt = select(
            func.count(Invoice.id).label("invoice_count"),
            func.sum(Invoice.total_paise).label("total_revenue_paise"),
            func.avg(Invoice.total_paise).label("avg_basket_paise"),
        ).where(Invoice.created_at >= cutoff)
        result = await db.execute(stmt)
        row = result.fetchone()
        return {
            "period_days": days,
            "period_hours": hours,
            "invoice_count": row.invoice_count or 0,
            "total_revenue_paise": int(row.total_revenue_paise or 0),
            "avg_basket_value_paise": int(row.avg_basket_paise or 0),
        }

    @staticmethod
    async def low_stock_alerts(db: AsyncSession) -> List[Dict[str, Any]]:
        """Return products where stock <= reorder_level."""
        stmt = (
            select(Product)
            .where(and_(Product.stock <= Product.reorder_level, Product.is_active == True))
            .order_by(Product.stock.asc())
        )
        result = await db.execute(stmt)
        products = result.scalars().all()
        return [
            {
                "id": p.id,
                "name": p.name,
                "sku": p.sku,
                "stock": p.stock,
                "reorder_level": p.reorder_level,
                "category": p.category,
            }
            for p in products
        ]

