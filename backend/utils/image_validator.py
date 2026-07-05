"""
Image validation using OpenCV.
Strictly checks if image is valid retina/fundus or ear/otoscope image.
"""
import logging
import cv2
import numpy as np

logger = logging.getLogger(__name__)


def is_valid_retina_image(image_path: str) -> tuple:
    try:
        img = cv2.imread(image_path)
        if img is None:
            return False, "Cannot read image file"

        h, w = img.shape[:2]
        total_pixels = h * w

        b, g, r = cv2.split(img)
        mean_r = float(np.mean(r))
        mean_g = float(np.mean(g))
        mean_b = float(np.mean(b))

        if mean_r < mean_g or mean_r < mean_b:
            return False, "Please upload a valid retina image (red channel too low)"

        if mean_r - mean_b < 15:
            return False, "Please upload a valid retina image (not enough red-blue contrast)"

        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        mask1 = cv2.inRange(hsv, (0, 40, 40), (25, 255, 255))
        mask2 = cv2.inRange(hsv, (155, 40, 40), (180, 255, 255))
        orange_red_pct = (cv2.countNonZero(mask1) + cv2.countNonZero(mask2)) / total_pixels

        if orange_red_pct < 0.08:
            return False, "Please upload a valid retina image (insufficient retinal color tones)"

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        mean_gray = float(np.mean(gray))
        std_gray = float(np.std(gray))

        if mean_gray > 200:
            return False, "Please upload a valid retina image (image too bright/white)"

        if std_gray < 20:
            return False, "Please upload a valid retina image (image too uniform)"

        dark_pixels = np.sum(gray < 30) / total_pixels
        if dark_pixels < 0.05:
            return False, "Please upload a valid retina image (no dark background detected)"

        return True, "Valid retina image"

    except Exception as exc:
        logger.error(f"Retina validation error: {exc}")
        return False, f"Validation error: {str(exc)}"


def is_valid_ear_image(image_path: str) -> tuple:
    try:
        img = cv2.imread(image_path)
        if img is None:
            return False, "Cannot read image file"

        h, w = img.shape[:2]
        total_pixels = h * w

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        mean_brightness = float(np.mean(gray))

        # Basic brightness check
        if mean_brightness < 15:
            return False, "Please upload a valid ear image (image too dark)"
        if mean_brightness > 230:
            return False, "Please upload a valid ear image (image too bright)"

        # ── Check 1: Circular otoscope field ──────────────────────────────
        blurred = cv2.GaussianBlur(gray, (15, 15), 0)
        circles = cv2.HoughCircles(
            blurred,
            cv2.HOUGH_GRADIENT,
            dp=1.2,
            minDist=int(min(h, w) * 0.3),
            param1=80,
            param2=35,
            minRadius=int(min(h, w) * 0.25),   # raised: circle must be large
            maxRadius=int(min(h, w) * 0.65),
        )
        has_circle = circles is not None

        # ── Check 2: Dark border (otoscope vignette) ─────────────────────
        edge_top    = float(np.mean(gray[:int(h * 0.15), :]))
        edge_bottom = float(np.mean(gray[int(h * 0.85):, :]))
        edge_left   = float(np.mean(gray[:, :int(w * 0.15)]))
        edge_right  = float(np.mean(gray[:, int(w * 0.85):]))
        center      = float(np.mean(gray[int(h * 0.25):int(h * 0.75), int(w * 0.25):int(w * 0.75)]))
        avg_edge    = (edge_top + edge_bottom + edge_left + edge_right) / 4
        has_dark_border = avg_edge < center * 0.65   # stricter: was 0.75

        # ── Check 3: Skin/canal tone — stricter threshold ─────────────────
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        mask_skin = cv2.inRange(hsv, (0, 15, 60), (22, 180, 255))
        skin_pct = cv2.countNonZero(mask_skin) / total_pixels
        has_skin = skin_pct > 0.18   # raised: was 0.06/0.10

        # ── Check 4: Low saturation inside canal ─────────────────────────
        s_channel = hsv[:, :, 1]
        mean_sat = float(np.mean(s_channel))
        low_saturation = mean_sat < 80   # ear canal is mostly desaturated

        # ── Check 5: Not a plain photo (enough texture) ──────────────────
        std_gray = float(np.std(gray))
        has_texture = std_gray > 25

        # Count how many strong indicators are present
        score = sum([
            has_circle,        # most reliable: otoscope circular field
            has_dark_border,   # vignette border
            has_skin,          # skin/canal tones
            low_saturation,    # ear canal desaturated
            has_texture,       # not a blank image
        ])

        # Must have circular field + at least 2 other indicators
        if has_circle and score >= 3:
            return True, "Valid ear/otoscope image"

        # Without circle, need all other 4 indicators
        if not has_circle and score >= 4:
            return True, "Valid ear image (no circle but strong indicators)"

        return False, "Please upload a valid ear otoscope image. Use an image taken with an otoscope device."

    except Exception as exc:
        logger.error(f"Ear validation error: {exc}")
        return False, f"Validation error: {str(exc)}"


def validate_image(image_path: str, module_type: str) -> tuple:
    if module_type == "eye":
        return is_valid_retina_image(image_path)
    elif module_type == "ear":
        return is_valid_ear_image(image_path)
    return True, "OK"
