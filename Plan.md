# Topograph Maker — Implementation Plan

> **Goal:** A Python-based web application that lets users upload a PNG map image, interactively define a **scale region** and a **map region**, adjust Z-axis exaggeration, and export a 3D-printable model (STL / 3MF).

---

## 1. Technology Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Backend** | Python 3.11+ / Flask | Lightweight, easy to wire up image & mesh processing |
| **Frontend** | Vanilla HTML + CSS + JavaScript (ES Modules) | Per project guidelines; rich UI without framework overhead |
| **Image Processing** | Pillow (PIL), NumPy | Grayscale extraction, cropping, height-map generation |
| **3D Mesh Generation** | NumPy + `numpy-stl` | Build STL meshes from height-map arrays |
| **3MF Export** | `lib3mf` (or `trimesh` with 3MF plugin) | If 3MF proves complex, STL is the primary fallback |
| **Interactive Canvas** | HTML5 `<canvas>` API | Click-drag rectangle selection, touch support |
| **Live 3D Preview** | Three.js (CDN) | Optional live preview of the height-map mesh |
| **Dev Server** | Flask dev server (`flask run`) | Simple single-command startup |

---

## 2. Project Structure

```
topographmaker/
├── Challenge.txt
├── Plan.md
├── requirements.txt
├── app.py                  # Flask entry-point
├── processing/
│   ├── __init__.py
│   ├── heightmap.py        # Image → height-map array
│   ├── mesh.py             # Height-map → STL/3MF
│   └── scale.py            # Scale-region calibration logic
├── static/
│   ├── css/
│   │   └── index.css       # Global styles / design system
│   ├── js/
│   │   ├── app.js          # Main orchestrator
│   │   ├── canvas.js       # Canvas selection logic (click-drag + touch)
│   │   ├── preview3d.js    # Three.js live 3D preview
│   │   └── api.js          # Fetch helpers for backend endpoints
│   └── assets/
│       └── ...             # Icons, fonts, etc.
├── templates/
│   └── index.html          # Single-page app shell
└── uploads/                # Temporary uploaded images (gitignored)
```

---

## 3. Core User Flow

```
┌─────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  1. Upload   │────▶│  2. Define Scale  │────▶│  3. Define Map   │
│   PNG Image  │     │    Region         │     │    Region        │
└─────────────┘     └──────────────────┘     └──────────────────┘
                                                       │
                                                       ▼
                    ┌──────────────────┐     ┌──────────────────┐
                    │  5. Download     │◀────│  4. Preview &    │
                    │  STL / 3MF      │     │  Adjust Z-axis   │
                    └──────────────────┘     └──────────────────┘
```

### Step-by-step Detail

1. **Upload** — Drag-and-drop or file picker. Image is sent to backend, stored temporarily, and returned as a data URL to display on canvas.
2. **Define Scale Region** — User draws a rectangle on the canvas (click-drag or manual coordinate input). A modal / sidebar prompts: *"What real-world distance does this selection represent?"* (e.g., `1 km`). This establishes a px-to-real-world ratio.
3. **Define Map Region** — User draws a second rectangle to crop the area of interest for 3D generation.
4. **Preview & Adjust Z-axis** — A slider controls Z-exaggeration (e.g., 1×–20×). If live preview is enabled, a Three.js viewport renders the mesh in real time. Otherwise a static preview image is shown.
5. **Download** — User clicks *"Generate Model"*. Backend produces the STL (and optionally 3MF) file. Browser triggers a download.

---

## 4. Backend API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/upload` | Accept PNG, store to `uploads/`, return image metadata (dimensions, URL) |
| `POST` | `/api/set-scale` | Receive scale rectangle coords + real-world value → compute px-per-unit |
| `POST` | `/api/generate` | Receive map rectangle coords, Z-exaggeration factor, scale info → return STL/3MF file as download |
| `GET`  | `/api/preview` | (Optional) Return a lightweight mesh preview (JSON vertices/faces for Three.js) |

### Request / Response Sketches

**`POST /api/upload`**
```json
// Request: multipart/form-data with file field "image"
// Response:
{
  "id": "abc123",
  "width": 2048,
  "height": 1536,
  "url": "/uploads/abc123.png"
}
```

**`POST /api/set-scale`**
```json
// Request:
{
  "image_id": "abc123",
  "rect": { "x1": 100, "y1": 200, "x2": 400, "y2": 220 },
  "real_distance": 1.0,
  "unit": "km"
}
// Response:
{
  "px_per_unit": 300.0,
  "unit": "km"
}
```

**`POST /api/generate`**
```json
// Request:
{
  "image_id": "abc123",
  "map_rect": { "x1": 50, "y1": 50, "x2": 1800, "y2": 1400 },
  "z_exaggeration": 5.0,
  "format": "stl",
  "px_per_unit": 300.0
}
// Response: binary STL file download
```

---

## 5. Processing Pipeline (Backend)

### 5a. Height-Map Extraction (`processing/heightmap.py`)

1. Load the uploaded PNG with Pillow.
2. Crop to the user's **map region** rectangle.
3. Convert to grayscale (luminance).
4. Normalize pixel values to 0.0 – 1.0 (float32 NumPy array).
5. Apply optional Gaussian blur to smooth noisy contour lines.
6. Return the 2D height-map array.

### 5b. Scale Calibration (`processing/scale.py`)

1. Receive the scale rectangle pixel coordinates and the real-world distance.
2. Compute the pixel length of the rectangle's longest axis.
3. Derive `px_per_unit` = pixel_length / real_distance.
4. This ratio is used to set the physical size of the final mesh.

### 5c. Mesh Generation (`processing/mesh.py`)

1. Receive the height-map array, `px_per_unit`, and `z_exaggeration`.
2. Build a grid of 3D vertices:
   - `x, y` = pixel position scaled by `1 / px_per_unit`
   - `z` = height_value × z_exaggeration × scale_factor
3. Triangulate the grid into faces (two triangles per quad).
4. Add a **flat base plate** underneath the terrain for printability (closed mesh).
5. Add **side walls** connecting the terrain edge to the base.
6. Export as STL using `numpy-stl`.
7. (Stretch) Export as 3MF using `lib3mf` or `trimesh`.

---

## 6. Frontend Implementation Detail

### 6a. Design System (`static/css/index.css`)

- **Color palette:** Dark-mode primary (`#0d1117`), accent gradient (teal `#00d4aa` → blue `#4f8ff7`), surface cards with glassmorphism.
- **Typography:** Google Fonts — *Inter* for body, *Outfit* for headings.
- **Spacing / radius tokens:** CSS custom properties for consistent design.
- **Micro-animations:** Fade-in on section transitions, pulse on active selection, smooth slider feedback.

### 6b. Canvas Selection (`static/js/canvas.js`)

- Draw uploaded image onto `<canvas>`.
- **Mouse interaction:** `mousedown` → start rect, `mousemove` → draw rubber-band rect, `mouseup` → finalize.
- **Touch interaction:** Same logic via `touchstart / touchmove / touchend`.
- **Manual input:** Four text fields (x1, y1, x2, y2) that sync bidirectionally with canvas overlay.
- Visual indicators: dashed rectangle outline, dimension labels, color-coded (orange for scale, blue for map).

### 6c. Z-Exaggeration Slider

- Range input (1× – 20×) with real-time value display.
- If live preview is active, slider changes trigger a re-render of the Three.js scene via debounced callback.

### 6d. Three.js Live Preview (`static/js/preview3d.js`)

- Render the generated mesh in a `<canvas>` viewport.
- OrbitControls for rotation / zoom.
- Wireframe toggle, lighting controls.
- Fed by the `/api/preview` endpoint returning JSON vertex data.

---

## 7. Implementation Phases

### Phase 1 — Skeleton & Upload (Steps 1-2 of flow)
> **Deliverables:** Flask app running, image upload, canvas display with rectangle selection for scale.

- [ ] Initialize Flask project, `requirements.txt`, folder structure.
- [ ] Create `index.html` with upload area and canvas.
- [ ] Implement `POST /api/upload` endpoint.
- [ ] Build `canvas.js` — draw image, click-drag rectangle selection.
- [ ] Style the page (`index.css`) with dark-mode design system.
- [ ] Wire up scale input modal (real-world distance + unit).

### Phase 2 — Map Selection & Height-Map (Step 3)
> **Deliverables:** Second rectangle selection, backend height-map processing.

- [ ] Add map-region selection mode to canvas (color-coded).
- [ ] Implement `processing/heightmap.py` — crop, grayscale, normalize.
- [ ] Implement `processing/scale.py` — px-per-unit calibration.
- [ ] Add coordinate text inputs with bidirectional sync.
- [ ] Touch event support.

### Phase 3 — Mesh Generation & Download (Steps 4-5)
> **Deliverables:** STL file generation and download.

- [ ] Implement `processing/mesh.py` — grid → triangles → base plate → STL.
- [ ] Implement `POST /api/generate` endpoint.
- [ ] Add Z-exaggeration slider to UI.
- [ ] Wire up "Generate & Download" button.
- [ ] Add loading spinner / progress indicator.

### Phase 4 — Live 3D Preview (Enhancement)
> **Deliverables:** Interactive Three.js preview before download.

- [ ] Implement `GET /api/preview` — return lightweight mesh JSON.
- [ ] Build `preview3d.js` with Three.js scene, OrbitControls.
- [ ] Connect Z-exaggeration slider to live re-render.
- [ ] Add wireframe toggle, lighting adjustments.

### Phase 5 — Polish & 3MF Support (Stretch)
> **Deliverables:** 3MF export, UX polish, error handling.

- [ ] Add 3MF export option (via `lib3mf` or `trimesh`).
- [ ] Comprehensive error handling (bad files, oversized images, etc.).
- [ ] Responsive layout for mobile / tablet.
- [ ] Export settings panel (mesh resolution / simplification).
- [ ] Final UI polish: transitions, toasts, tooltips.

---

## 8. Key Technical Considerations

| Concern | Approach |
|---------|----------|
| **Large images** | Down-sample for canvas display; process at full res on backend. Optionally let user choose output resolution. |
| **Mesh size** | Offer a "resolution" slider (e.g., every Nth pixel) to keep triangle count manageable for 3D printing slicers. |
| **Base plate** | Essential for 3D printing. Set a configurable minimum base thickness (e.g., 2 mm). |
| **Closed mesh** | STL must be watertight for slicers — side walls + base ensure this. |
| **Color in height-map** | Use luminance (weighted grayscale) so colored maps still produce meaningful elevation data. Darker = lower, lighter = higher (configurable invert). |
| **File cleanup** | Periodically clean `uploads/` directory (e.g., files older than 1 hour). |

---

## 9. Dependencies (`requirements.txt`)

```
flask>=3.0
Pillow>=10.0
numpy>=1.26
numpy-stl>=3.1
scipy>=1.12
trimesh>=4.0
gunicorn>=21.2      # production server (optional)
```

---

## 10. Getting Started (Dev)

```bash
# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run development server
flask run --debug --port 5000
```

Open `http://localhost:5000` in a browser.

---

*Plan created: 2026-02-09*
