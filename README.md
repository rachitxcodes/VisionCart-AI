# VisionCart AI 🛒⚡
**Real-Time Computer-Vision Retail Checkout and Inventory Platform**

VisionCart AI replaces traditional manual barcode scanning with automated, real-time computer-vision product recognition. Powered by the custom YOLO11 Nano V2 model, FastAPI, and React, VisionCart AI captures video frames from a cashier's webcam, tracks and stabilizes detected items with temporal frame smoothing, maps detections to inventory records, and completes checkouts backed by atomic inventory synchronization.

**Key Features at a Glance:**
- 🔐 **JWT Auth** with Admin and Cashier roles, route guards, and 403 enforcement
- 📦 **Product & Inventory CRUD** (Admin): categories, SKUs, stock adjustments with full audit ledger, reorder alerts
- 🎥 **Live CV Checkout** (Cashier): webcam stream → YOLO11 V2 inference → bounding-box overlay → auto-cart building
- 🧾 **GST-Compliant Invoicing**: CGST/SGST split, integer paise precision, unique sequential invoice numbers, PDF download
- 🔒 **Atomic Inventory Sync**: `SELECT FOR UPDATE` row locks, all-or-nothing rollback, idempotency keys prevent double deductions
- 📊 **Admin Analytics Dashboard**: daily revenue chart, top products, KPIs, low-stock alerts (Recharts)
- 📖 **Help Center & Guide Hub** (`/guide`): role-aware step-by-step guides, feature cards, FAQ accordion, live search, contextual "?" links throughout the UI
- 🐳 **One-command Docker startup** with automatic migrations and demo seed data

---

## 🚀 Quick Start

### 1. One-Command Startup (Docker Compose)
The entire stack (PostgreSQL, FastAPI Backend, React Frontend) runs out of the box with automatic database migrations and demo seed data:
```bash
docker compose up --build
```
- **Cashier & Admin Web Portal:** [http://localhost:3000](http://localhost:3000) (or [http://localhost:5173](http://localhost:5173) in local dev)
- **FastAPI Interactive Docs (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check Endpoint:** [http://localhost:8000/health](http://localhost:8000/health)

### 2. Demo Credentials
The automated database seed initializes the following pre-configured accounts:

| Role | Email | Password | Access Privileges |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@visioncart.local` | `Admin@1234` | Catalog CRUD, Stock Adjustments, Low-Stock Alerts, Analytics |
| **Cashier** | `cashier@visioncart.local` | `Cashier@1234` | Live CV Checkout, Cart Editing, Invoicing & PDF Generation |

### 3. Local Development (Without Docker)

#### Backend Setup
```bash
# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\Activate.ps1

# Install dependencies
pip install -r backend/requirements.txt

# Run migrations and seed data (SQLite default for local dev)
alembic upgrade head
python -m app.seed

# Start backend server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

---

## 🏛️ System Architecture

### High-Level Architecture Diagram
```mermaid
flowchart TD
    subgraph Client["Cashier / Admin Browser"]
        UI["React 18 + TailwindCSS + Recharts"]
        Cam["Webcam Stream (3-5 FPS Canvas)"]
        UI --> Cam
    end

    subgraph ReverseProxy["Nginx / Gateway"]
        Nginx["Reverse Proxy (Port 3000/80)"]
    end

    subgraph Backend["FastAPI Backend (Port 8000)"]
        Router["API Routers (Auth, Products, Detection, Checkout, Analytics)"]
        AuthSvc["Auth Service (JWT + Bcrypt)"]
        CVSvc["Detector Service (YOLO11 V2 / Mock Mode)"]
        CartSvc["Cart Aggregator & Temporal Smoother"]
        OrderSvc["Checkout & GST Engine"]
        PDFSvc["PDF Generator (ReportLab)"]

        Router --> AuthSvc
        Router --> CVSvc
        Router --> CartSvc
        Router --> OrderSvc
        Router --> PDFSvc
    end

    subgraph Database["PostgreSQL / SQLite Database"]
        PG[(Relational DB: Users, Products, Invoices, Line Items, Idempotency)]
    end

    Client --> Nginx
    Nginx --> UI
    Nginx --> Router
    OrderSvc -->|"SELECT ... FOR UPDATE (Row Locking)"| PG
    AuthSvc --> PG
    CartSvc --> PG
```

### Entity-Relationship Diagram (ERD)
```mermaid
erDiagram
    User ||--o{ Invoice : processes
    Invoice ||--|{ InvoiceItem : contains
    Product ||--o{ InvoiceItem : billed_in
    Product ||--o{ StockAdjustment : logged_in
    User ||--o{ StockAdjustment : performed_by
    Invoice ||--o| IdempotencyKey : guarded_by

    User {
        int id PK
        string email UK
        string hashed_password
        string full_name
        string role "ADMIN | CASHIER"
        boolean is_active
        datetime created_at
    }

    Product {
        int id PK
        string sku UK
        string name
        string category
        int price_paise "Integer Paise"
        int gst_rate "0, 5, 12, 18, 28"
        int stock "Units in stock"
        int reorder_level
        string detector_class "COCO / Custom class"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    Invoice {
        int id PK
        string invoice_number UK
        int cashier_id FK
        int subtotal_paise
        int cgst_paise
        int sgst_paise
        int total_paise
        int rounding_paise
        string status "COMPLETED | CANCELLED"
        datetime created_at
    }

    InvoiceItem {
        int id PK
        int invoice_id FK
        int product_id FK
        string product_name
        string product_sku
        int unit_price_paise
        int quantity
        int gst_rate
        int taxable_value_paise
        int cgst_paise
        int sgst_paise
        int line_total_paise
    }

    StockAdjustment {
        int id PK
        int product_id FK
        int user_id FK
        int previous_stock
        int new_stock
        int quantity_change
        string reason
        datetime created_at
    }

    IdempotencyKey {
        string key PK
        int invoice_id FK
        string request_hash
        datetime created_at
    }
```

---

## 🔄 End-to-End Checkout Flow
1. **Live Camera Capture:** The browser captures webcam frames about 3.3 times per second and POSTs base64 JPEG payloads to `/api/detection/detect-base64`.
2. **Object Detection:** The backend `DetectorService` runs the configured YOLO model (YOLO11 Nano V2 by default in container deployment, or deterministic mock if `DETECTOR_MODE=mock`) on CPU/GPU, producing bounding boxes, class names, and confidence scores.
3. **Cart Synchronization:** The browser sends detections to `/api/cart/sync`; the backend matches active catalog records and confirms additions after $N=3$ consecutive frames. Counts do not grow from repeated frames, and camera absence does not remove items.
4. **Manual Corrections:** The cashier can adjust item quantities, add products manually from catalog search, or remove false positives on the touchscreen UI.
5. **Atomic Checkout with Idempotency:**
   - The cashier clicks **Pay & Checkout**. The request sends an `idempotency_key` (UUID v4) and the cart items to `/api/checkout`.
   - The backend begins an atomic database transaction.
   - It selects all referenced product inventory records using `SELECT ... FOR UPDATE` ordered by `product.id ASC`. Sorting strictly prevents circular deadlocks during concurrent multi-cashier checkouts.
   - If requested quantity exceeds available stock for any product, the transaction raises an HTTP 400 error and rolls back completely (no partial deductions).
   - Each product's stock is decremented in-place.
   - A sequential invoice number (`INV-YYYYMMDD-XXXX`) is issued, line items are computed with line-level GST splits, and an invoice record is committed.
   - The `IdempotencyKey` record links the key to the generated invoice. Retried requests with the identical idempotency key return the existing invoice with HTTP 200 without duplicate deductions.
6. **GST Invoicing & PDF Generation:** A downloadable PDF invoice is rendered via ReportLab with taxable values, CGST/SGST breakdown, and business tax details.

---

## 🧠 Key Concepts & Engineering Principles

### 1. YOLO Real-Time Inference Flow
VisionCart AI uses the Ultralytics YOLO11 Nano V2 weights at
`computer_vision/models/VisionCart_18SKU_V2_best.pt`. The backend resolves relative
`MODEL_PATH` values from the repository root and reuses one lazily loaded model for
inference. Set `DETECTOR_MODE=yolo` to enable it; `DETECTOR_MODE=mock` remains available
for development and tests. The default confidence threshold is configurable with
`CONFIDENCE_THRESHOLD` (0.35).
```mermaid
flowchart LR
    Frame["Webcam Frame (Base64 JPEG)"] --> Decode["OpenCV Resilient Decoding"]
    Decode --> Preprocess["RGB Normalize (640x480)"]
    Preprocess --> Model["YOLO11 V2 Inference"]
    Model --> Filter["Confidence Filter (>= 0.35)"]
    Filter --> NMS["Non-Maximum Suppression (NMS)"]
    NMS --> Map["Catalog Class Mapping"]
    Map --> Output["Detections + Bounding Boxes"]
```
- **Polymorphism:** The detector conforms to an abstract `Detector` base class. When `DETECTOR_MODE=mock`, deterministic detection fixtures are returned instantly, enabling fast CI/CD and offline development.
- **Hardware Acceleration:** PyTorch automatically selects CUDA if an NVIDIA GPU is detected; otherwise, it falls back cleanly to multi-threaded CPU inference.

### 2. Temporal Frame Smoothing & Flicker Suppression
In high-frequency video streams (3-5 FPS), raw object detectors fluctuate due to lighting, motion blur, and minor occlusions. VisionCart AI implements count-level hysteresis:
- **Appearance Confirmation ($N = 3$):** An item must be detected in at least $N$ consecutive video frames before it is officially added to the customer's cart.
- **Absence Decay ($M = 5$):** If an item is momentarily blocked or removed from the frame, it is retained in the cart for $M$ missing frames before decaying.
- **Manual Overrides:** Cashiers can manually increment, decrement, or delete items. Manual edits set an override state that takes absolute precedence over detector inputs.

### 3. GST Invoicing Engine & Integer Paise Precision
All currency values are stored as 64-bit integer paise ($1\text{ Rupee} = 100\text{ Paise}$) to eliminate binary floating-point roundoff errors ($0.1 + 0.2 \neq 0.3$).
For each line item with quantity $Q$, unit price $P$ (paise), and GST rate $R\%$:
$$\text{Taxable Value} = Q \times P$$
$$\text{CGST} = \text{round}\left(\text{Taxable Value} \times \frac{R / 2}{100}\right)$$
$$\text{SGST} = \text{round}\left(\text{Taxable Value} \times \frac{R / 2}{100}\right)$$
$$\text{Line Total} = \text{Taxable Value} + \text{CGST} + \text{SGST}$$
$$\text{Grand Total} = \sum \text{Line Totals} + \text{Rounding Adjustment}$$
This guarantees statutory compliance with the Central Goods and Services Tax (CGST) and State Goods and Services Tax (SGST) 50/50 split rules.

### 4. Atomic Inventory Sync & Idempotent Transactions
Checkout operations execute inside an atomic database transaction:
1. **Deadlock-Free Row Locking:** Catalog product rows are fetched via `SELECT ... FOR UPDATE` sorted strictly in ascending numerical order by `Product.id`. This enforces a global lock hierarchy and eliminates circular wait deadlocks between concurrent cashier checkouts.
2. **All-or-Nothing Stock Deduction:** If requested quantity exceeds physical inventory for any item, an HTTP 400 exception is raised and the transaction rolls back completely (zero partial deductions).
3. **Idempotency Protection:** Clients transmit a unique `idempotency_key` (UUID v4) with each checkout. If a network timeout occurs and the request is retried, the backend detects the existing key in `idempotency_records` and returns the previously generated invoice without re-deducting inventory.

---

## 📡 REST API Reference

### Authentication (`/api/auth`)
- `POST /api/auth/login`: Authenticate email and password, returns JWT bearer token and user object.
- `GET /api/auth/me`: Get current logged-in user profile (`require_cashier_or_admin`).

### Products & Inventory (`/api/products`)
- `GET /api/products`: List active products with optional `?search=` and `?category=` filters.
- `GET /api/products/{id}`: Retrieve product details.
- `POST /api/products`: Create new catalog product (**Admin Only**).
- `PUT /api/products/{id}`: Update product fields (**Admin Only**).
- `DELETE /api/products/{id}`: Soft-delete / deactivate product (**Admin Only**).
- `POST /api/products/{id}/adjust-stock`: Apply `ADD`, `DEDUCT`, or `SET` inventory adjustment with reason audit trail (**Admin Only**).
- `GET /api/products/{id}/adjustments`: Retrieve historical stock adjustment audit log (**Admin Only**).
- `GET /api/products/low-stock`: Retrieve all products at or below reorder threshold (**Admin Only**).

### Computer Vision Detection (`/api/detection`)
- `POST /api/detection/detect`: Multipart image file upload. Rate limit: 120/min.
- `POST /api/detection/detect-base64`: Base64 JPEG frame payload. Rate limit: 240/min.

### Cart & Temporal Smoothing (`/api/cart`)
- `POST /api/cart/sync`: Ingest raw detections for a session, apply smoothing hysteresis, and return updated cart.
- `GET /api/cart?session_id=...`: Retrieve current cart summary and tax splits.
- `POST /api/cart/items`: Manually add or update item quantity.
- `DELETE /api/cart/items/{product_id}`: Remove item from session cart.
- `DELETE /api/cart`: Clear entire session cart.

### Checkout & Invoicing (`/api/checkout`)
- `POST /api/checkout`: Execute atomic checkout with row locks, stock deduction, and invoice generation.
- `GET /api/checkout/{id}`: Retrieve invoice by ID with line items.
- `GET /api/checkout/number/{invoice_number}`: Retrieve invoice by invoice number.
- `GET /api/checkout/{id}/pdf`: Download printable ReportLab PDF tax invoice.

### Analytics (`/api/analytics`) — **Admin Only**
- `GET /api/analytics/daily-revenue?days=30`: Daily revenue and invoice counts over rolling period.
- `GET /api/analytics/top-products?limit=10`: Top-selling items by quantity and revenue.
- `GET /api/analytics/kpis?days=30`: Aggregated revenue, invoice count, and average basket value.
- `GET /api/analytics/low-stock`: Critical replenishment alerts.

### Help Center & Guide Hub
- `GET /guide`: Role-aware Help Center. Displays 6 feature cards, 9 step-by-step how-to guides (role-ordered), live search filter, FAQ accordion, and contextual About section. Accessible to both Admin and Cashier roles. No API backend; served as a React SPA route.

---

## 🎯 Fine-Tuning Guide (Custom Retail Dataset)

VisionCart AI can be fine-tuned on custom store items (e.g., specific cereal boxes, beverage cans, or produce).

### 1. Dataset Directory Structure
Organize your dataset following standard YOLOv8 format:
```
datasets/retail_products/
  ├── data.yaml
  ├── images/
  │   ├── train/  # Training images (.jpg, .png)
  │   └── val/    # Validation images
  └── labels/
      ├── train/  # YOLO format txt labels (class x_center y_center width height)
      └── val/
```

### 2. Configure `ml/data.yaml`
```yaml
path: ../datasets/retail_products
train: images/train
val: images/val

names:
  0: cereal_box
  1: soda_can
  2: milk_carton
  3: bread_loaf
```

### 3. Run Fine-Tuning
Execute the standalone fine-tuning script provided in `ml/train.py`:
```bash
python ml/train.py \
  --data ml/data.yaml \
  --model yolov8n.pt \
  --epochs 50 \
  --imgsz 640 \
  --batch 16 \
  --output ml/weights/best.pt
```

### 4. Deploy Custom Weights
Drop your fine-tuned weights file into `ml/weights/` and update your `.env`:
```bash
MODEL_PATH=ml/weights/best.pt
DETECTOR_MODE=yolo
```
Update each product's `detector_class` in the Admin Products dashboard to match your custom class names. No backend code modifications are required.

---

## 🧪 Testing & Quality Assurance

### Run Backend Pytest Suite
```bash
# Run all 24 backend tests
$env:PYTHONPATH="backend"; .\.venv\Scripts\pytest backend\tests\ -v

# Run concurrency and idempotency tests specifically
$env:PYTHONPATH="backend"; .\.venv\Scripts\pytest backend\tests\test_concurrency.py -v
```

### Run Frontend Vitest & Build
```bash
# Run Vitest test suite (9 tests: App smoke + GuideHub unit tests)
npm test --prefix frontend

# Run production asset build
npm run build --prefix frontend
```

### Run Full QA Automation Script
```bash
# 31 API-level integration checks (30 PASS / 0 FAIL / 1 UNVERIFIED)
# Requires backend running on port 8000 and DATABASE_URL set
$env:PYTHONPATH="backend"
python scripts/comprehensive_qa.py
```
> **Note:** The PostgreSQL row-locking concurrency test remains UNVERIFIED because Docker Desktop is not available on the development host. All other 30 checks pass end-to-end.

---

## 🔧 Troubleshooting Guide

| Issue | Likely Cause | Solution |
| :--- | :--- | :--- |
| **Camera not working in browser** | Browser permissions blocked or non-HTTPS/non-localhost origin | Allow webcam permissions in browser settings. For testing without camera hardware, click **Simulate Feed** in the Cashier POS station. |
| **"Insufficient stock" error on checkout** | Physical catalog inventory has been depleted | Open Admin Products (`/admin/products`), click **Adjust Stock**, and select `ADD` to restock the item. |
| **Port 8000 or 5173 already in use** | Another process is holding the port | Change `PORT` in `.env` or terminate the lingering process via `netstat -ano \| findstr :8000`. |
| **Model download timeout on fresh container start** | Network restriction downloading `yolov8n.pt` | Set `DETECTOR_MODE=mock` in `.env` for instantaneous offline execution. |
| **Docker Desktop not running** | `docker compose up` fails immediately | Start Docker Desktop first. Or run locally: activate `.venv`, run migrations, seed, and start uvicorn + `npm run dev` (see Local Development section). |
| **PowerShell execution policy error** | Scripts blocked on Windows | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once in an admin PowerShell. |
| **Camera permission denied in browser** | Browser blocks webcam access | Click the address-bar lock icon > Camera > Allow. Alternatively, use the **Simulate Feed** button on the Cashier POS to demo without a webcam. |

---

## 🔭 Known Limitations & Future Improvements
1. **Single-Store Scope:** Current architecture operates on a single-store inventory. Future releases will support multi-store tenancy and warehouse transfers.
2. **Weight-Based Produce:** Bulk items sold by weight (e.g. loose potatoes) currently require manual quantity input. Integrating digital RS-232 / USB scales is on the roadmap.
3. **Edge Deployment:** Exporting the YOLOv8 model to TensorRT or ONNX Runtime with INT8 quantization will further drop inference latency below 15ms per frame on edge devices (Jetson Orin / Raspberry Pi 5).
