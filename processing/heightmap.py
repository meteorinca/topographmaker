"""
Height-map extraction from uploaded PNG images.
Converts a cropped region of a map image into a normalized 2D array
where pixel brightness represents elevation.
"""

import numpy as np
from PIL import Image, ImageFilter


def extract_heightmap(image_path, map_rect, max_resolution=500, blur_radius=1.0):
    """
    Extract a height-map array from the given image within the map rectangle.

    Args:
        image_path: Path to the uploaded image file.
        map_rect: dict with keys x1, y1, x2, y2 (pixel coordinates).
        max_resolution: Maximum dimension (width or height) for the output.
                        Larger images are downsampled for performance.
        blur_radius: Gaussian blur radius to smooth contour-line noise.

    Returns:
        heightmap: 2D numpy float32 array, values in [0, 1].
        image_scale: The downsample scale factor applied.
    """
    img = Image.open(image_path).convert("RGB")

    # Crop to the user-selected map region
    x1 = max(0, int(map_rect["x1"]))
    y1 = max(0, int(map_rect["y1"]))
    x2 = min(img.width, int(map_rect["x2"]))
    y2 = min(img.height, int(map_rect["y2"]))
    cropped = img.crop((x1, y1, x2, y2))

    # Downsample if the cropped region is too large
    w, h = cropped.size
    image_scale = 1.0
    if max(w, h) > max_resolution:
        image_scale = max_resolution / max(w, h)
        new_w = max(1, int(w * image_scale))
        new_h = max(1, int(h * image_scale))
        cropped = cropped.resize((new_w, new_h), Image.LANCZOS)

    # Convert to grayscale (luminance)
    gray = cropped.convert("L")

    # Smooth to reduce noise from contour lines / text
    if blur_radius > 0:
        gray = gray.filter(ImageFilter.GaussianBlur(radius=blur_radius))

    # Normalize to [0, 1] float32
    arr = np.array(gray, dtype=np.float32)
    if arr.max() > arr.min():
        arr = (arr - arr.min()) / (arr.max() - arr.min())
    else:
        arr = np.zeros_like(arr)

    return arr, image_scale
