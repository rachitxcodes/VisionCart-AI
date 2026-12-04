import io
import base64
import sys
from types import SimpleNamespace
import numpy as np
from PIL import Image
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.core.config import settings
from app.services.detector_service import Detector, MockDetector, YOLODetector


def create_test_image_bytes(width: int = 640, height: int = 480) -> bytes:
    """Generate a clean synthetic test JPEG image."""
    img_array = np.zeros((height, width, 3), dtype=np.uint8)
    # Add simple colored patches
    img_array[50:200, 50:200] = [255, 255, 0]  # Yellow patch (banana-like)
    img_array[50:350, 300:450] = [0, 100, 255]  # Blue patch (bottle-like)
    img = Image.fromarray(img_array)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
async def cashier_headers():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/auth/login",
            json={"email": settings.SEED_CASHIER_EMAIL, "password": settings.SEED_CASHIER_PASSWORD},
        )
        token = resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}


def test_mock_detector_unit():
    """Verify MockDetector service interface returns valid bounding boxes."""
    detector: Detector = MockDetector()
    synthetic_img = np.zeros((480, 640, 3), dtype=np.uint8)
    detections, inference_time = detector.detect(synthetic_img)

    assert isinstance(detections, list)
    assert len(detections) >= 2
    assert inference_time >= 0

    class_names = [d.class_name for d in detections]
    assert "banana" in class_names
    assert "bottle" in class_names

    for d in detections:
        assert d.confidence >= 0.5
        assert 0 <= d.box.x1 < d.box.x2 <= 640
        assert 0 <= d.box.y1 < d.box.y2 <= 480


def test_yolo_detector_loads_once_and_preserves_model_class_name(tmp_path, monkeypatch):
    weights = tmp_path / "custom.pt"
    weights.write_bytes(b"test weights")
    loaded_paths = []

    class FakeModel:
        names = {
            0: "Britannia_cake_gobbles_choco",
            1: "Cadbury_dairy_milk",
        }

        def __init__(self):
            self.predict_calls = 0
            self.sources = []

        def predict(self, **kwargs):
            self.predict_calls += 1
            self.sources.append(kwargs["source"])
            scalar = lambda value: SimpleNamespace(item=lambda: value)
            boxes = [
                SimpleNamespace(
                    cls=[scalar(class_id)],
                    conf=[scalar(confidence)],
                    xyxy=[SimpleNamespace(tolist=lambda coordinates=coordinates: coordinates)],
                )
                for class_id, confidence, coordinates in (
                    (0, 0.91, [10, 20, 100, 120]),
                    (1, 0.83, [120, 40, 210, 140]),
                )
            ]
            return [SimpleNamespace(boxes=boxes, names=self.names)]

    model = FakeModel()

    def fake_yolo(path):
        loaded_paths.append(path)
        return model

    monkeypatch.setitem(sys.modules, "ultralytics", SimpleNamespace(YOLO=fake_yolo))
    detector = YOLODetector(model_path=str(weights), conf_threshold=0.35)
    image = np.zeros((480, 640, 3), dtype=np.uint8)
    image[0, 0] = [1, 2, 3]

    first, _ = detector.detect(image)
    second, _ = detector.detect(image)

    assert loaded_paths == [str(weights.resolve())]
    assert model.predict_calls == 2
    assert model.sources[0][0, 0].tolist() == [3, 2, 1]
    assert first[0].class_id == 0
    assert first[0].class_name == "Britannia_cake_gobbles_choco"
    assert first[0].confidence == 0.91
    assert first[0].box.x1 == 10
    assert [d.class_name for d in first] == [
        "Britannia_cake_gobbles_choco",
        "Cadbury_dairy_milk",
    ]
    assert second[0].class_name == first[0].class_name


def test_yolo_detector_reports_missing_weights(tmp_path):
    detector = YOLODetector(model_path=str(tmp_path / "missing.pt"))

    with pytest.raises(FileNotFoundError, match="Set MODEL_PATH"):
        _ = detector.model


@pytest.mark.asyncio
async def test_detect_endpoint_multipart_upload(cashier_headers, monkeypatch):
    """Verify POST /api/detection/detect with file upload and catalog enrichment."""
    import app.services.detector_service as ds
    monkeypatch.setattr(ds, "_detector_instance", ds.MockDetector())

    transport = ASGITransport(app=app)
    test_jpeg = create_test_image_bytes(640, 480)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/api/detection/detect",
            files={"file": ("frame.jpg", test_jpeg, "image/jpeg")},
            headers=cashier_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["frame_width"] == 640
        assert data["frame_height"] == 480
        assert "inference_time_ms" in data
        assert len(data["detections"]) >= 2

        # Verify product catalog mapping
        banana_det = next((d for d in data["detections"] if d["class_name"] == "banana"), None)
        assert banana_det is not None
        assert banana_det["product_id"] is not None
        assert banana_det["product_sku"] == "PRD-BAN-001"
        assert banana_det["product_name"] == "Fresh Organic Banana"
        assert banana_det["price_paise"] == 6000
        assert isinstance(banana_det["stock"], int)


@pytest.mark.asyncio
async def test_detect_endpoint_base64(cashier_headers, monkeypatch):
    """Verify POST /api/detection/detect-base64 with webcam data URI."""
    import app.services.detector_service as ds
    monkeypatch.setattr(ds, "_detector_instance", ds.MockDetector())

    transport = ASGITransport(app=app)
    test_jpeg = create_test_image_bytes(320, 240)
    b64_str = "data:image/jpeg;base64," + base64.b64encode(test_jpeg).decode("utf-8")

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/api/detection/detect-base64",
            json={"image": b64_str},
            headers=cashier_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["frame_width"] == 320
        assert data["frame_height"] == 240
        assert len(data["detections"]) >= 2


@pytest.mark.asyncio
async def test_detect_corrupt_image_error(cashier_headers):
    """Verify invalid image data yields clean HTTP 400 response."""
    transport = ASGITransport(app=app)
    corrupt_bytes = b"NOT_A_VALID_JPEG_HEADER"

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/api/detection/detect",
            files={"file": ("bad.jpg", corrupt_bytes, "image/jpeg")},
            headers=cashier_headers,
        )
        assert response.status_code == 400
        assert "Invalid image format" in response.json()["detail"]


@pytest.mark.asyncio
async def test_request_id_tracing_header(cashier_headers):
    """Verify that every response carries an X-Request-ID header for structured tracing."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/health")
        assert resp.status_code == 200
        assert "x-request-id" in resp.headers or "X-Request-ID" in resp.headers
        custom_id = "test-custom-trace-id-123"
        resp_custom = await client.get("/health", headers={"X-Request-ID": custom_id})
        assert resp_custom.headers.get("x-request-id") == custom_id or resp_custom.headers.get("X-Request-ID") == custom_id

