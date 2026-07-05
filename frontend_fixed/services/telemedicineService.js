/**
 * VisionHear — Telemedicine API Service
 * All real API calls. Zero mock data.
 */

// ── Change this to your machine's IP when testing on Android device ──────────
const BASE_URL = 'http://localhost:8000/api/tele';

const authHeader = (token) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

// ─────────────────────────────────────────────────────────────────────────────
// PATIENT APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get all registered doctors from DB.
 * No auth required.
 */
export const getDoctors = async () => {
  const res = await fetch(`${BASE_URL}/doctors`);
  if (!res.ok) throw new Error('Failed to load doctors');
  return res.json(); // { success, count, doctors: [...] }
};

/**
 * Patient sends a scan report to a doctor.
 * @param {string} token  - patient JWT
 * @param {number} doctorId
 * @param {number} scanId  - from ScanHistory
 * @param {string} scanType - 'eye' | 'ear'
 * @param {string} message - optional note
 */
export const sendReport = async (token, doctorId, scanId, scanType, message = '') => {
  const res = await fetch(`${BASE_URL}/consult`, {
    method: 'POST',
    headers: authHeader(token),
    body: JSON.stringify({
      doctor_id: doctorId,
      scan_id: scanId,
      scan_type: scanType,
      message: message || null,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to send report');
  return data; // { success, message, consultation }
};

/**
 * Get all consultation requests sent by the logged-in patient.
 * Returns status (pending / reviewed) and doctor response once reviewed.
 */
export const getMyRequests = async (token) => {
  const res = await fetch(`${BASE_URL}/my-requests`, {
    headers: authHeader(token),
  });
  if (!res.ok) throw new Error('Failed to load requests');
  return res.json();
  // { success, total, pending_count, reviewed_count, requests: [...] }
};

// ─────────────────────────────────────────────────────────────────────────────
// DOCTOR APIs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Doctor gets all PENDING reports assigned to them.
 */
export const getPendingReports = async (token) => {
  const res = await fetch(`${BASE_URL}/pending-reports`, {
    headers: authHeader(token),
  });
  if (!res.ok) throw new Error('Failed to load pending reports');
  return res.json(); // { success, count, reports: [...] }
};

/**
 * Doctor gets all REVIEWED reports they have already responded to.
 */
export const getReviewedReports = async (token) => {
  const res = await fetch(`${BASE_URL}/reviewed-reports`, {
    headers: authHeader(token),
  });
  if (!res.ok) throw new Error('Failed to load reviewed reports');
  return res.json(); // { success, count, reports: [...] }
};

/**
 * Doctor submits a review for a consultation request.
 * @param {string} token
 * @param {number} requestId  - ConsultationRequest.id
 * @param {string} verdict    - 'confirm' | 'reject' | 'inconclusive'
 * @param {string} recommendation
 * @param {string} notes      - optional
 */
export const submitReview = async (token, requestId, verdict, recommendation, notes = '') => {
  const res = await fetch(`${BASE_URL}/review/${requestId}`, {
    method: 'POST',
    headers: authHeader(token),
    body: JSON.stringify({
      verdict,
      recommendation,
      notes: notes || null,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to submit review');
  return data; // { success, message, consultation }
};

/**
 * Doctor gets their dashboard stats (pending / reviewed counts).
 */
export const getDoctorStats = async (token) => {
  const res = await fetch(`${BASE_URL}/doctor-stats`, {
    headers: authHeader(token),
  });
  if (!res.ok) throw new Error('Failed to load stats');
  return res.json(); // { success, stats: { pending, reviewed, total } }
};
