#!/usr/bin/env bash
# VisionHear Backend - Start script
# Run from the backend/ directory

set -e
cd "$(dirname "$0")"

echo "=== VisionHear Backend ==="
echo "Starting server on http://0.0.0.0:8000"
echo ""

# Optional: set env vars before launching
# export SECRET_KEY="change-me-in-production"
# export DATABASE_URL="sqlite:///./visionhear.db"

python -m uvicorn main:app \
  --host 0.0.0.0 \
  --port 8000 \
  --reload \
  --log-level info
