"""
Scale calibration from the user-selected scale-bar rectangle.
Computes a pixels-per-real-world-unit ratio.
"""

import math


def calculate_scale(scale_rect, real_distance, unit="mm"):
    """
    Calculate pixels per real-world unit from the scale rectangle.

    The longest axis of the rectangle is assumed to represent the scale bar.

    Args:
        scale_rect: dict with keys x1, y1, x2, y2 (pixel coordinates).
        real_distance: The real-world distance that the scale bar represents.
        unit: The unit of measurement (e.g., "mm", "km").

    Returns:
        px_per_unit: Number of pixels per real-world unit.
    """
    dx = abs(scale_rect["x2"] - scale_rect["x1"])
    dy = abs(scale_rect["y2"] - scale_rect["y1"])

    # Use the longest axis as the scale reference
    pixel_length = max(dx, dy)

    if pixel_length <= 0:
        raise ValueError("Scale selection is too small")
    if real_distance <= 0:
        raise ValueError("Real distance must be positive")

    px_per_unit = pixel_length / real_distance
    return px_per_unit
