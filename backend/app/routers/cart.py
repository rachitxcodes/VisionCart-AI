from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_cashier_or_admin
from app.models.user import User
from app.schemas.cart import CartSummarySchema, ManualCartItemUpdate
from app.services.cart_service import cart_manager

router = APIRouter(prefix="/api/cart", tags=["Cart & Frame Smoothing"])


class IncomingBox(BaseModel):
    model_config = ConfigDict(extra="ignore")

    x1: float = Field(0.0, allow_inf_nan=False)
    y1: float = Field(0.0, allow_inf_nan=False)
    x2: float = Field(0.0, allow_inf_nan=False)
    y2: float = Field(0.0, allow_inf_nan=False)


class IncomingDetectionItem(BaseModel):
    """Untrusted detection item from browser or backend detector; prices/IDs are stripped."""

    model_config = ConfigDict(extra="ignore")

    class_id: Optional[int] = Field(None, ge=0, le=10000)
    class_name: Optional[str] = Field(None, max_length=100)
    name: Optional[str] = Field(None, max_length=100)
    confidence: float = Field(1.0, ge=0.0, le=1.0, allow_inf_nan=False)
    box: Optional[IncomingBox] = None


class SyncDetectionsRequest(BaseModel):
    detected_classes: Optional[List[str]] = Field(None, max_length=50)
    detections: Optional[List[IncomingDetectionItem]] = Field(None, max_length=50)
    session_id: Optional[str] = Field("default", min_length=1, max_length=128)
    frame_width: Optional[int] = Field(640, ge=1, le=8192)
    frame_height: Optional[int] = Field(480, ge=1, le=8192)

    @field_validator("detected_classes")
    @classmethod
    def validate_detected_classes(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return v
        for item in v:
            if len(item) > 100:
                raise ValueError("Detected class name must be at most 100 characters.")
        return v

    def get_classes(self) -> List[str]:
        if self.detected_classes is not None:
            return self.detected_classes
        if self.detections is not None:
            classes = []
            for d in self.detections:
                name = d.class_name or d.name
                if name:
                    classes.append(name)
            return classes
        return []


class DismissCandidateRequest(BaseModel):
    predicted_class: str = Field(..., min_length=1, max_length=100)
    session_id: Optional[str] = Field("default", min_length=1, max_length=128)


@router.post("/sync-frame", response_model=CartSummarySchema)
@router.post("/sync", response_model=CartSummarySchema)
async def sync_frame_detections(
    payload: SyncDetectionsRequest,
    current_user: User = Depends(require_cashier_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Feed detected classes or detection objects from a camera frame into classifier and smoother."""
    sess_id = payload.session_id or "default"
    session_key = f"user_{current_user.id}_{sess_id}"
    return await cart_manager.sync_frame_detections(
        db=db,
        session_id=session_key,
        detected_classes=payload.detected_classes,
        detections=payload.detections,
        frame_width=payload.frame_width or 640,
        frame_height=payload.frame_height or 480,
    )


@router.post("/review-candidate/dismiss")
async def dismiss_review_candidate(
    payload: DismissCandidateRequest,
    current_user: User = Depends(require_cashier_or_admin),
):
    """Dismiss a review candidate so it is not re-offered during the current sale."""
    sess_id = payload.session_id or "default"
    session_key = f"user_{current_user.id}_{sess_id}"
    cart_manager.suppress_candidate(session_key, payload.predicted_class)
    return {"message": f"Candidate '{payload.predicted_class}' dismissed."}


@router.get("", response_model=CartSummarySchema)
async def get_current_cart(
    session_id: str = Query("default"),
    current_user: User = Depends(require_cashier_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve current active cart state for the cashier session."""
    session_key = f"user_{current_user.id}_{session_id}"
    return await cart_manager.get_cart(db=db, session_id=session_key)


@router.post("/item", response_model=CartSummarySchema)
@router.post("/items", response_model=CartSummarySchema)
async def update_cart_item(
    payload: ManualCartItemUpdate,
    session_id: str = Query("default"),
    current_user: User = Depends(require_cashier_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Cashier manually updates an item's quantity or adds a non-detected catalog item."""
    sess_id = payload.session_id or session_id or "default"
    session_key = f"user_{current_user.id}_{sess_id}"
    return await cart_manager.update_item_quantity(
        db=db,
        session_id=session_key,
        product_id=payload.product_id,
        quantity=payload.quantity,
    )


@router.delete("/item/{product_id}", response_model=CartSummarySchema)
@router.delete("/items/{product_id}", response_model=CartSummarySchema)
async def remove_cart_item(
    product_id: int,
    session_id: str = Query("default"),
    current_user: User = Depends(require_cashier_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Remove a product from the active cart."""
    session_key = f"user_{current_user.id}_{session_id}"
    return await cart_manager.update_item_quantity(
        db=db,
        session_id=session_key,
        product_id=product_id,
        quantity=0,
    )


@router.post("/clear")
@router.delete("")
async def clear_cart(
    session_id: str = Query("default"),
    current_user: User = Depends(require_cashier_or_admin),
):
    """Clear active cart and reset temporal smoother state."""
    session_key = f"user_{current_user.id}_{session_id}"
    cart_manager.clear_cart(session_id=session_key)
    return {"message": "Cart cleared successfully."}
