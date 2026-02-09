/**
 * Main app orchestrator – wires up upload, canvas, controls, and preview.
 */
import { CanvasManager } from "./canvas.js";
import { uploadImage, generateSTL, fetchPreview } from "./api.js";

/* ── State ──────────────────────────────────────────────────── */
let imageData = null;     // { id, filename, width, height, url }
let pxPerUnit = 1;
let preview3d = null;     // lazy-loaded Preview3D instance

/* ── DOM refs ───────────────────────────────────────────────── */
const $ = (s) => document.querySelector(s);
const fileInput = $("#file-input");
const browseBtn = $("#browse-btn");
const uploadOverlay = $("#upload-overlay");
const canvasEl = $("#map-canvas");
const steps = document.querySelectorAll("#step-bar .step");

// Scale panel
const panelScale = $("#panel-scale");
const scaleHint = $("#scale-hint");
const scaleCoords = $("#scale-coords");
const scaleDist = $("#scale-distance-group");
const confirmScale = $("#confirm-scale-btn");

// Map panel
const panelMap = $("#panel-map");
const mapHint = $("#map-hint");
const mapCoords = $("#map-coords");
const confirmMap = $("#confirm-map-btn");

// Generate panel
const panelGen = $("#panel-generate");
const zSlider = $("#z-slider");
const zVal = $("#z-val");
const resSlider = $("#res-slider");
const resVal = $("#res-val");
const baseSlider = $("#base-slider");
const baseVal = $("#base-val");
const invertCb = $("#invert-cb");
const previewBtn = $("#preview-btn");
const generateBtn = $("#generate-btn");
const statusMsg = $("#status-msg");
const previewSection = $("#preview-section");
const resetBtn = $("#reset-btn");

/* ── Canvas Manager ─────────────────────────────────────────── */
const cm = new CanvasManager(canvasEl);

cm.onSelect = (mode, rect) => {
    if (mode === "scale") {
        fillCoords("s", rect);
        scaleCoords.classList.remove("hidden");
        scaleDist.classList.remove("hidden");
        scaleHint.textContent = "Scale region selected. Enter the real distance below.";
    }
    if (mode === "map") {
        fillCoords("m", rect);
        mapCoords.classList.remove("hidden");
        confirmMap.classList.remove("hidden");
        mapHint.textContent = "Map region selected. Confirm or re-draw.";
    }
};

/* ── Helpers ─────────────────────────────────────────────────── */

function setStep(n) {
    steps.forEach((s) => {
        const d = +s.dataset.step;
        s.classList.toggle("active", d === n);
        s.classList.toggle("done", d < n);
    });
}

function fillCoords(prefix, r) {
    $(`#${prefix}x1`).value = r.x1;
    $(`#${prefix}y1`).value = r.y1;
    $(`#${prefix}x2`).value = r.x2;
    $(`#${prefix}y2`).value = r.y2;
}

function readCoords(prefix) {
    return {
        x1: +$(`#${prefix}x1`).value,
        y1: +$(`#${prefix}y1`).value,
        x2: +$(`#${prefix}x2`).value,
        y2: +$(`#${prefix}y2`).value,
    };
}

function showStatus(msg) {
    statusMsg.textContent = msg;
    statusMsg.classList.remove("hidden");
}
function hideStatus() { statusMsg.classList.add("hidden"); }

function buildParams() {
    return {
        id: imageData.id,
        filename: imageData.filename,
        map_rect: cm.selections.map,
        z_exaggeration: +zSlider.value,
        px_per_unit: pxPerUnit,
        max_resolution: +resSlider.value,
        base_thickness: +baseSlider.value,
        invert: invertCb.checked,
    };
}

/* ── Upload ─────────────────────────────────────────────────── */

browseBtn.addEventListener("click", () => fileInput.click());
uploadOverlay.addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
uploadOverlay.addEventListener("drop", (e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); });
fileInput.addEventListener("change", () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });

async function handleFile(file) {
    if (!file) return;
    showStatus("Uploading…");
    try {
        imageData = await uploadImage(file);
        uploadOverlay.style.display = "none";
        canvasEl.style.display = "block";
        // Size canvas to container
        const sec = $("#canvas-section");
        cm.resize(sec.clientWidth, sec.clientHeight);
        await cm.loadImage(imageData.url);
        cm.setMode("scale");
        setStep(1);
        resetBtn.classList.remove("hidden");
        hideStatus();
    } catch (err) {
        alert("Upload failed: " + err.message);
        hideStatus();
    }
}

/* ── Scale confirmation ─────────────────────────────────────── */

confirmScale.addEventListener("click", () => {
    const dist = +$("#scale-distance").value;
    if (!dist || dist <= 0) { alert("Enter a valid distance."); return; }
    const rect = cm.selections.scale || readCoords("s");
    if (!rect) { alert("Select the scale bar first."); return; }

    const dx = Math.abs(rect.x2 - rect.x1);
    const dy = Math.abs(rect.y2 - rect.y1);
    pxPerUnit = Math.max(dx, dy) / dist;

    // Advance to step 2
    setStep(2);
    panelScale.classList.add("hidden");
    panelMap.classList.remove("hidden");
    cm.setMode("map");
});

/* ── Map confirmation ───────────────────────────────────────── */

confirmMap.addEventListener("click", () => {
    if (!cm.selections.map) { alert("Select the map region first."); return; }
    setStep(3);
    panelMap.classList.add("hidden");
    panelGen.classList.remove("hidden");
    cm.setMode(null);     // disable further drawing
});

/* ── Sliders ────────────────────────────────────────────────── */

zSlider.addEventListener("input", () => { zVal.textContent = (+zSlider.value).toFixed(1); });
resSlider.addEventListener("input", () => { resVal.textContent = resSlider.value; });
baseSlider.addEventListener("input", () => { baseVal.textContent = (+baseSlider.value).toFixed(1); });

/* ── Generate STL ───────────────────────────────────────────── */

generateBtn.addEventListener("click", async () => {
    showStatus("Generating STL…");
    try {
        const blob = await generateSTL(buildParams());
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "topograph_model.stl";
        a.click();
        showStatus("✓ Download started!");
        setTimeout(hideStatus, 3000);
    } catch (err) {
        alert("Generation failed: " + err.message);
        hideStatus();
    }
});

/* ── Preview ────────────────────────────────────────────────── */

previewBtn.addEventListener("click", async () => {
    showStatus("Building preview…");
    try {
        const data = await fetchPreview(buildParams());
        previewSection.classList.remove("hidden");
        if (!preview3d) {
            const { Preview3D } = await import("./preview3d.js");
            preview3d = new Preview3D($("#preview-canvas"));
        }
        preview3d.loadMesh(data);
        hideStatus();
        previewSection.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
        alert("Preview failed: " + err.message);
        hideStatus();
    }
});

/* ── Reset ──────────────────────────────────────────────────── */

resetBtn.addEventListener("click", () => {
    location.reload();
});

/* ── Resize observer ────────────────────────────────────────── */

new ResizeObserver(() => {
    if (!imageData) return;
    const sec = $("#canvas-section");
    cm.resize(sec.clientWidth, sec.clientHeight);
}).observe($("#canvas-section"));
