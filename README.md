# VisionHear — Complete Setup & Run Guide

## Project Overview
VisionHear is an AI-powered Eye & Ear medical imaging diagnostics app.
- **Frontend**: React Native + Expo SDK 54
- **Backend**: FastAPI + TensorFlow
- **AI Models**: 3 trained H5 models (Eye 4-class, Ear 4-class, Glaucoma Severity 3-class)
- **Database**: SQLite (auto-created on first run)

---

## Folder Structure

```
visionhear/
├── backend/
│   ├── main.py                  ← FastAPI entry point
│   ├── requirements.txt
│   ├── start.sh
│   ├── models/
│   │   ├── eye_model.h5
│   │   ├── glaucoma_severity_model.h5
│   │   └── ear_disease_model.h5
│   ├── db/
│   │   └── database.py          ← SQLAlchemy models + session
│   ├── routes/
│   │   ├── auth.py              ← /api/auth/*
│   │   ├── eye.py               ← /api/eye/predict
│   │   ├── ear.py               ← /api/ear/predict
│   │   ├── history.py           ← /api/history/*
│   │   └── heatmap.py           ← /api/heatmap/*
│   └── utils/
│       ├── model_loader.py      ← loads all 3 models at startup
│       ├── image_validator.py   ← OpenCV-based retina/ear validation
│       ├── heatmap.py           ← Grad-CAM generation
│       └── auth_utils.py        ← bcrypt + JWT helpers
└── frontend_fixed/
    ├── App.js
    ├── package.json
    ├── services/
    │   ├── api.js               ← ALL API calls centralized here
    │   └── ImageClassificationService.js
    └── screens/
        ├── AuthScreen.js        ← Real register/login/guest
        ├── EyeModuleScreenEnhanced.js
        ├── EarModuleScreenEnhanced.js
        ├── PatientHistoryScreen.js
        ├── EnhancedSettingsScreen.js
        ├── SplashScreen.js
        └── TelemedicineScreen.js
```

---

## BACKEND SETUP

### Requirements
- Python 3.10+ (3.11 recommended)
- 4 GB+ RAM (TensorFlow model loading)

### Step 1 — Install dependencies
```bash
cd backend
pip install -r requirements.txt
```

### Step 2 — Verify models are present
```bash
ls models/
# Should show: eye_model.h5, glaucoma_severity_model.h5, ear_disease_model.h5
```

### Step 3 — Start the backend
```bash
chmod +x start.sh
./start.sh
# OR directly:
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at **http://localhost:8000**
API docs: **http://localhost:8000/docs**

### Step 4 — Expose via ngrok (for mobile testing)
```bash
# In a separate terminal:
ngrok http 8000

# Copy the HTTPS URL shown, e.g.:
# https://abc123.ngrok-free.app
```

---

## FRONTEND SETUP

### Requirements
- Node.js 18+
- Expo CLI (`npm install -g @expo/cli`)
- Expo Go app on your Android device (or use USB debugging)

### Step 1 — Install dependencies
```bash
cd frontend_fixed
npm install
```

### Step 2 — Set your ngrok URL
Open `services/api.js` and update line 8:
```js
export const API_BASE_URL = 'https://YOUR_NGROK_URL_HERE';
// Replace with your actual ngrok URL, e.g.:
// export const API_BASE_URL = 'https://abc123.ngrok-free.app';
```

### Step 3 — Start the app
```bash
npx expo start --android
# OR for physical device via USB:
npx expo start
# Then scan QR code with Expo Go app
```

---

## API ENDPOINTS

| Method | Endpoint               | Description                        |
|--------|------------------------|------------------------------------|
| POST   | /api/auth/register     | Register new user                  |
| POST   | /api/auth/login        | Login with email+password          |
| POST   | /api/auth/guest        | Guest login (no credentials)       |
| POST   | /api/eye/predict       | Predict eye disease from image     |
| POST   | /api/ear/predict       | Predict ear disease from image     |
| GET    | /api/history/          | Get scan history (filter by user)  |
| GET    | /api/history/{id}      | Get single scan detail             |
| PATCH  | /api/history/{id}      | Update scan (status, notes)        |
| DELETE | /api/history/{id}      | Delete a scan                      |
| GET    | /api/heatmap/{scan_id} | Get/regenerate heatmap for scan    |
| GET    | /health                | Health check + model status        |
| GET    | /docs                  | Swagger UI (interactive API docs)  |

---

## IMAGE VALIDATION

The backend validates uploaded images before running AI prediction:

**Eye module**: Checks for red/orange channel dominance and brightness distribution typical of fundus/retina photos. Returns HTTP 422 if image is not a valid retina image.

**Ear module**: Checks for circular otoscope field of view, skin tones, and dark border typical of otoscope images. Returns HTTP 422 if image is not a valid ear image.

Both return: `{"error": "invalid_image", "message": "Please upload a valid retina/ear image. <reason>"}`

To skip validation (testing): send `skip_validation=true` in the form data.

---

## AI MODELS

| Model               | Input     | Classes                                              |
|---------------------|-----------|------------------------------------------------------|
| Eye (primary)       | 224×224×3 | Normal, Diabetic Retinopathy, Glaucoma, Cataract     |
| Glaucoma Severity   | 224×224×3 | Mild, Moderate, Severe                               |
| Ear (primary)       | 224×224×3 | Normal, Otitis Media, Ear Infection, Eardrum Damage  |

Models are loaded **once at startup** and reused for all predictions (no reload overhead).

---

## BUGS FIXED

1. **Auth broken** → Real register/login/guest APIs with JWT tokens and bcrypt hashing
2. **Cropping forced** → `allowsEditing: false` set in both gallery and camera pickers
3. **Prediction broken** → Complete prediction pipeline: validate → preprocess → infer → save
4. **Results not showing** → All class probabilities, confidence, severity now returned
5. **Heatmap broken** → Grad-CAM implemented with Conv2D layer detection + fallback
6. **History empty** → SQLite DB with proper CRUD, filter by user/type, real-time refresh
7. **Frontend/backend disconnected** → Central `api.js` with all endpoints properly wired
8. **No image validation** → OpenCV heuristics for retina (red channel, brightness) and ear (circle detection, skin tones)
9. **Performance** → Models loaded once, async FastAPI, images resized before inference
10. **Auth session lost on restart** → `AsyncStorage` token check on app startup
11. **Logout broken** → Clears token from AsyncStorage, returns to auth screen
12. **Settings API URL** → In-app editor for ngrok URL stored in AsyncStorage

---

## TROUBLESHOOTING

**Backend won't start**: Check Python version (`python --version`). Needs 3.10+.

**Models fail to load**: Verify `.h5` files are in `backend/models/`. File names must match exactly.

**App can't connect**: Ensure ngrok is running and the URL in `api.js` is correct (include `https://`).

**Image validation too strict**: Pass `skip_validation: 'true'` in form data, or adjust thresholds in `utils/image_validator.py`.

**Heatmap blank**: If Grad-CAM fails, a simpler saliency map fallback is used. Check backend logs.
