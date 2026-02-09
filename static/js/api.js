/** Fetch helpers for the Flask API. */

export async function uploadImage(file) {
    const fd = new FormData();
    fd.append("image", file);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
}

export async function generateSTL(params) {
    const r = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.blob();
}

export async function fetchPreview(params) {
    const r = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
}
