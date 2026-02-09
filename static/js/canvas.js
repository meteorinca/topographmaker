/**
 * Canvas manager – draws the uploaded image and handles rectangle selection
 * via mouse drag, touch, and manual coordinate input.
 */

export class CanvasManager {
    constructor(canvasEl) {
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext("2d");
        this.img = null;
        this.imgScale = 1;
        this.offX = 0;
        this.offY = 0;
        this.selections = { scale: null, map: null };
        this.mode = null;           // "scale" | "map"
        this.dragging = false;
        this.dragStart = null;
        this.dragCur = null;
        this.onSelect = null;       // callback(mode, rect)
        this._bind();
    }

    /* ── Image loading ─────────────────────────────────────── */

    loadImage(url) {
        return new Promise((resolve) => {
            const img = new window.Image();
            img.onload = () => {
                this.img = img;
                this._fit();
                this.redraw();
                resolve();
            };
            img.src = url;
        });
    }

    _fit() {
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        this.imgScale = Math.min(cw / this.img.width, ch / this.img.height);
        this.offX = (cw - this.img.width * this.imgScale) / 2;
        this.offY = (ch - this.img.height * this.imgScale) / 2;
    }

    /* ── Coordinate transforms ─────────────────────────────── */

    _c2i(cx, cy) {
        return {
            x: (cx - this.offX) / this.imgScale,
            y: (cy - this.offY) / this.imgScale,
        };
    }

    _i2c(ix, iy) {
        return {
            x: ix * this.imgScale + this.offX,
            y: iy * this.imgScale + this.offY,
        };
    }

    /* ── Mode ───────────────────────────────────────────────── */

    setMode(m) { this.mode = m; }

    /* ── Events ─────────────────────────────────────────────── */

    _bind() {
        const c = this.canvas;
        c.addEventListener("mousedown", (e) => this._down(e));
        c.addEventListener("mousemove", (e) => this._move(e));
        c.addEventListener("mouseup", (e) => this._up(e));
        c.addEventListener("touchstart", (e) => { e.preventDefault(); this._down(e.touches[0]); }, { passive: false });
        c.addEventListener("touchmove", (e) => { e.preventDefault(); this._move(e.touches[0]); }, { passive: false });
        c.addEventListener("touchend", (e) => { e.preventDefault(); this._up(e.changedTouches[0]); }, { passive: false });
    }

    _pos(e) {
        const r = this.canvas.getBoundingClientRect();
        const sx = this.canvas.width / r.width;
        const sy = this.canvas.height / r.height;
        return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
    }

    _down(e) {
        if (!this.mode || !this.img) return;
        this.dragging = true;
        this.dragStart = this._pos(e);
        this.dragCur = this.dragStart;
    }

    _move(e) {
        if (!this.dragging) return;
        this.dragCur = this._pos(e);
        this.redraw();
    }

    _up(e) {
        if (!this.dragging) return;
        this.dragging = false;
        this.dragCur = this._pos(e);

        const s = this._c2i(this.dragStart.x, this.dragStart.y);
        const en = this._c2i(this.dragCur.x, this.dragCur.y);
        const rect = {
            x1: Math.round(Math.min(s.x, en.x)),
            y1: Math.round(Math.min(s.y, en.y)),
            x2: Math.round(Math.max(s.x, en.x)),
            y2: Math.round(Math.max(s.y, en.y)),
        };
        if (rect.x2 - rect.x1 < 4 || rect.y2 - rect.y1 < 4) return;
        this.selections[this.mode] = rect;
        this.redraw();
        if (this.onSelect) this.onSelect(this.mode, rect);
    }

    /* ── Manual coordinate setter ───────────────────────────── */

    setRect(mode, rect) {
        this.selections[mode] = rect;
        this.redraw();
    }

    /* ── Resize helper ──────────────────────────────────────── */

    resize(w, h) {
        this.canvas.width = w;
        this.canvas.height = h;
        if (this.img) this._fit();
        this.redraw();
    }

    /* ── Drawing ────────────────────────────────────────────── */

    redraw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.img) {
            ctx.drawImage(this.img, this.offX, this.offY,
                this.img.width * this.imgScale, this.img.height * this.imgScale);
        }

        // Saved selections
        if (this.selections.scale) this._drawRect(this.selections.scale, "#ff9500", "Scale");
        if (this.selections.map) this._drawRect(this.selections.map, "#4f8ff7", "Map");

        // Active drag
        if (this.dragging && this.dragCur) {
            const col = this.mode === "scale" ? "#ff9500" : "#4f8ff7";
            const a = this.dragStart, b = this.dragCur;
            ctx.save();
            ctx.strokeStyle = col; ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
            ctx.setLineDash([]);
            ctx.fillStyle = col + "22";
            ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
            ctx.restore();
        }
    }

    _drawRect(rect, color, label) {
        const ctx = this.ctx;
        const tl = this._i2c(rect.x1, rect.y1);
        const br = this._i2c(rect.x2, rect.y2);
        const w = br.x - tl.x, h = br.y - tl.y;
        ctx.save();
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.setLineDash([7, 4]);
        ctx.strokeRect(tl.x, tl.y, w, h);
        ctx.setLineDash([]);
        ctx.fillStyle = color + "18";
        ctx.fillRect(tl.x, tl.y, w, h);
        // label
        ctx.fillStyle = color;
        ctx.font = "bold 13px Inter, sans-serif";
        ctx.fillText(label, tl.x + 5, tl.y - 5);
        ctx.restore();
    }
}
