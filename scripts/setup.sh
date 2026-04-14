#!/bin/bash
#
# VPS Panel - First-time setup script
#
# Prerequisites:
#   - Docker and Docker Compose installed and running
#   - Node.js 20+ installed
#
# Usage:
#   chmod +x scripts/setup.sh
#   ./scripts/setup.sh
#

set -e

echo "=== VPS Panel Setup ==="
echo ""

# 1. Copy env if not exists
if [ ! -f .env ]; then
  echo "[1/5] Creating .env from .env.example..."
  cp .env.example .env
  echo "  -> .env created. Edit it with your production values."
else
  echo "[1/5] .env already exists. Skipping."
fi

# 2. Start PostgreSQL
echo ""
echo "[2/5] Starting PostgreSQL..."
docker compose up -d postgres
echo "  -> Waiting for PostgreSQL to be ready..."
sleep 3

# Wait for healthy
for i in {1..30}; do
  if docker compose exec postgres pg_isready -U vps_panel > /dev/null 2>&1; then
    echo "  -> PostgreSQL is ready!"
    break
  fi
  if [ $i -eq 30 ]; then
    echo "  -> ERROR: PostgreSQL failed to start."
    exit 1
  fi
  sleep 1
done

# 3. Install dependencies
echo ""
echo "[3/5] Installing dependencies..."
npm install

# 4. Push schema to database
echo ""
echo "[4/5] Pushing database schema..."
npx drizzle-kit push

# 5. Seed admin user
echo ""
echo "[5/5] Seeding admin user..."
npx tsx scripts/seed.ts

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Start the dev server with:"
echo "  npm run dev"
echo ""
echo "Then open http://localhost:3000/login"
echo "  Email:    admin@vpspanel.local"
echo "  Password: admin123456"
echo ""
echo "IMPORTANT: Change the default password and configure 2FA!"
