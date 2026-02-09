"""Topograph Maker – Flask backend."""
import os, uuid
from flask import Flask, render_template, request, jsonify, send_file
from PIL import Image
from processing.heightmap import extract_heightmap
from processing.scale import calculate_scale
from processing.mesh import generate_stl, generate_preview_data

app = Flask(__name__)
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    return send_file(os.path.join(UPLOAD_DIR, filename))


@app.route("/api/upload", methods=["POST"])
def upload():
    f = request.files.get("image")
    if not f or f.filename == "":
        return jsonify(error="No image provided"), 400
    uid = uuid.uuid4().hex[:8]
    ext = os.path.splitext(f.filename)[1] or ".png"
    fname = f"{uid}{ext}"
    path = os.path.join(UPLOAD_DIR, fname)
    f.save(path)
    img = Image.open(path)
    w, h = img.size
    return jsonify(id=uid, filename=fname, width=w, height=h, url=f"/uploads/{fname}")


@app.route("/api/generate", methods=["POST"])
def generate():
    d = request.get_json()
    fname = d["filename"]
    path = os.path.join(UPLOAD_DIR, fname)
    hmap, iscale = extract_heightmap(path, d["map_rect"],
                                      max_resolution=int(d.get("max_resolution", 400)))
    if d.get("invert"):
        hmap = 1.0 - hmap
    model = generate_stl(hmap,
                         float(d.get("px_per_unit", 1)),
                         float(d.get("z_exaggeration", 1)),
                         float(d.get("base_thickness", 2)),
                         iscale)
    out = os.path.join(UPLOAD_DIR, f"{d['id']}_model.stl")
    model.save(out)
    return send_file(out, as_attachment=True, download_name="topograph_model.stl")


@app.route("/api/preview", methods=["POST"])
def preview():
    d = request.get_json()
    path = os.path.join(UPLOAD_DIR, d["filename"])
    hmap, iscale = extract_heightmap(path, d["map_rect"],
                                      max_resolution=int(d.get("max_resolution", 150)))
    if d.get("invert"):
        hmap = 1.0 - hmap
    data = generate_preview_data(hmap,
                                 float(d.get("px_per_unit", 1)),
                                 float(d.get("z_exaggeration", 1)),
                                 float(d.get("base_thickness", 2)),
                                 iscale)
    return jsonify(data)


if __name__ == "__main__":
    app.run(debug=True, port=5001)
