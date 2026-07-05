import { eyeAPI, earAPI } from './api';

class ImageClassificationService {
  static async processImage(imageUri, moduleType, userId = null, skipValidation = false) {
    try {
      let data;
      if (moduleType === 'eye') {
        data = await eyeAPI.predict(imageUri, userId, skipValidation);
      } else {
        data = await earAPI.predict(imageUri, userId, skipValidation);
      }
      return { success: true, data };
    } catch (error) {
      const response = error?.response;
      const detail = response?.data?.detail;

      // 422 = image validation failed (wrong image type)
      if (response?.status === 422) {
        let msg = 'Invalid image uploaded.';
        if (typeof detail === 'string') {
          msg = detail;
        } else if (detail && typeof detail === 'object' && detail.message) {
          msg = detail.message;
        } else if (Array.isArray(detail) && detail.length > 0) {
          // Pydantic validation errors come as array
          msg = detail[0]?.msg || msg;
        }
        return { success: false, validationError: true, error: msg };
      }

      // Network / connection error
      if (!response) {
        return {
          success: false,
          error: 'Cannot connect to server. Make sure backend is running and ADB reverse is set up.',
        };
      }

      // Other server errors
      const msg =
        typeof detail === 'string'
          ? detail
          : error?.message || 'Failed to process image.';
      return { success: false, error: msg };
    }
  }
}

export default ImageClassificationService;
