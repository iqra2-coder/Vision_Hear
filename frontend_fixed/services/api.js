/**
 * VisionHear API Service
 * Central axios instance + all API calls
 */
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Update this URL ──────────────────────────────────────────────────────────
export const API_BASE_URL = 'http://localhost:8000';
// ────────────────────────────────────────────────────────────────────────────

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request if present
api.interceptors.request.use(async (config) => {
  try {
    const token = await AsyncStorage.getItem('auth_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (_) {}
  return config;
});

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: async ({ name, email, password, role }) => {
    const { data } = await api.post('/api/auth/register', { name, email, password, role });
    return data;
  },
  login: async ({ email, password }) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    return data;
  },
  guestLogin: async () => {
    const { data } = await api.post('/api/auth/guest');
    return data;
  },
};

// ── Eye module ────────────────────────────────────────────────────────────────
export const eyeAPI = {
  predict: async (imageUri, userId, skipValidation = false) => {
    const form = new FormData();
    form.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'eye_image.jpg',
    });
    if (userId) form.append('user_id', String(userId));
    form.append('skip_validation', skipValidation ? 'true' : 'false');

    const { data } = await api.post('/api/eye/predict', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 90000,
    });
    return data;
  },
};

// ── Ear module ────────────────────────────────────────────────────────────────
export const earAPI = {
  predict: async (imageUri, userId, skipValidation = false) => {
    const form = new FormData();
    form.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'ear_image.jpg',
    });
    if (userId) form.append('user_id', String(userId));
    form.append('skip_validation', skipValidation ? 'true' : 'false');

    const { data } = await api.post('/api/ear/predict', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 90000,
    });
    return data;
  },
};

// ── History ───────────────────────────────────────────────────────────────────
export const historyAPI = {
  getHistory: async (userId, scanType) => {
    const params = {};
    if (userId) params.user_id = userId;
    if (scanType) params.scan_type = scanType;
    const { data } = await api.get('/api/history/', { params });
    return data;
  },
  getScan: async (scanId) => {
    const { data } = await api.get(`/api/history/${scanId}`);
    return data;
  },
  updateScan: async (scanId, updates) => {
    const { data } = await api.patch(`/api/history/${scanId}`, updates);
    return data;
  },
  deleteScan: async (scanId) => {
    const { data } = await api.delete(`/api/history/${scanId}`);
    return data;
  },
};

// ── Heatmap ───────────────────────────────────────────────────────────────────
export const heatmapAPI = {
  getHeatmap: async (scanId) => {
    const { data } = await api.get(`/api/heatmap/${scanId}`);
    return data;
  },
};

export default api;