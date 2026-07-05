"""
Grad-CAM heatmap generation — compatible with TF 2.x and standalone Keras.
"""
import logging
import os
import uuid

import cv2
import numpy as np

logger = logging.getLogger(__name__)
HEATMAP_DIR = "heatmaps"


def _get_keras():
    """Return a working keras module regardless of TF version."""
    try:
        import keras
        return keras
    except Exception:
        import tensorflow as tf
        return tf.keras


def _get_tf():
    import tensorflow as tf
    return tf


def generate_gradcam_heatmap(model, image_path: str, pred_index=None, heatmap_dir: str = HEATMAP_DIR):
    """Generate Grad-CAM overlay. Returns saved file path or None."""
    try:
        from PIL import Image
        keras = _get_keras()
        tf = _get_tf()

        os.makedirs(heatmap_dir, exist_ok=True)

        # Preprocess
        img = Image.open(image_path).convert("RGB").resize((224, 224))
        img_arr = np.array(img, dtype=np.float32) / 255.0
        img_tensor = np.expand_dims(img_arr, axis=0)

        # Find last Conv2D layer
        last_conv_layer = None
        for layer in reversed(model.layers):
            if isinstance(layer, keras.layers.Conv2D):
                last_conv_layer = layer.name
                break

        if last_conv_layer is None:
            logger.warning("No Conv2D layer found, using fallback heatmap")
            return _simple_heatmap(image_path, heatmap_dir)

        # Build grad model
        grad_model = keras.models.Model(
            inputs=model.inputs,
            outputs=[model.get_layer(last_conv_layer).output, model.output],
        )

        with tf.GradientTape() as tape:
            conv_outputs, predictions = grad_model(img_tensor, training=False)
            if pred_index is None:
                pred_index = tf.argmax(predictions[0])
            class_channel = predictions[:, pred_index]

        grads = tape.gradient(class_channel, conv_outputs)
        pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
        conv_out = conv_outputs[0]
        heatmap = conv_out @ pooled_grads[..., tf.newaxis]
        heatmap = tf.squeeze(heatmap)
        heatmap = tf.maximum(heatmap, 0) / (tf.math.reduce_max(heatmap) + 1e-8)
        heatmap = heatmap.numpy()

        # Overlay
        original = cv2.imread(image_path)
        if original is None:
            return None
        heatmap_resized = cv2.resize(heatmap, (original.shape[1], original.shape[0]))
        heatmap_colored = cv2.applyColorMap(np.uint8(255 * heatmap_resized), cv2.COLORMAP_JET)
        overlay = cv2.addWeighted(original, 0.6, heatmap_colored, 0.4, 0)

        out_path = os.path.join(heatmap_dir, f"heatmap_{uuid.uuid4().hex[:12]}.png")
        cv2.imwrite(out_path, overlay)
        logger.info(f"Heatmap saved: {out_path}")
        return out_path

    except Exception as exc:
        logger.error(f"Grad-CAM failed: {exc}")
        return _simple_heatmap(image_path, heatmap_dir)


def _simple_heatmap(image_path: str, heatmap_dir: str) -> str | None:
    """Fallback saliency heatmap without Grad-CAM."""
    try:
        original = cv2.imread(image_path)
        if original is None:
            return None
        gray = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY)
        norm = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)
        colored = cv2.applyColorMap(norm, cv2.COLORMAP_JET)
        overlay = cv2.addWeighted(original, 0.55, colored, 0.45, 0)
        out_path = os.path.join(heatmap_dir, f"heatmap_{uuid.uuid4().hex[:12]}.png")
        cv2.imwrite(out_path, overlay)
        return out_path
    except Exception as exc:
        logger.error(f"Simple heatmap failed: {exc}")
        return None
