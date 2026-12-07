# Perch — Digital Loyalty Card SaaS

A full-stack digital loyalty card platform (FastAPI + SQLite + React + Vite + Tailwind CSS) inspired by Perch (`perchtap.com`).

## Features Implemented (Phase 1)

1. **Multi-Merchant SaaS Auth**: Register your own café/shop or 1-click sign in with the seeded **Demo: Nexus Café** (`demo@nexuscafe.com` / `demo1234`).
2. **Home & Counter QR Poster**: Printable counter standee QR (`Scan karke loyalty card paayein`) + live recent activity feed.
3. **Card Design (`01 CARD`)**:
   - Upload custom merchant logo
   - Pick card colour swatches or custom hex
   - Switch between **Stamps**, **Points**, and **Levels (Bronze / Silver / Gold)**
   - Live interactive Mobile Wallet preview
4. **Customer QR Join (`02 JOIN`)**: Zero-app-install mobile onboarding (`/join/:joinCode`) with Name, Email, and marketing opt-in.
5. **Customer Mobile Wallet Pass**: Live auto-syncing pass (`/pass/:passToken`) with personal QR code, offers inbox, simulated nearby Geopush alert, and **Google Wallet / Apple Wallet** pass payload stubs (`wallet_stubs.py`).
6. **Merchant QR Scanner (`03 STAMPS`)**: Camera QR scanner (`html5-qrcode`) + quick customer selector, `+1 Stamp` / `+Points`, `Give reward`, and **60-second duplicate-stamp cooldown** (`"Already stamped a minute ago"`).
7. **Customers Directory**: Searchable customer table with stamps, points, tier, rewards redeemed, and direct pass links.
8. **Messages (`05 OFFERS`)**: Broadcast short offer messages (150-char limit) to opted-in cardholders with live phone lock-screen preview.
9. **Shops - Geopush (`06 NEARBY`)**: Configure shop coordinates, geofence radius, and nearby reminder message with live lock-screen preview.
10. **Reports (`07 REPORTS`)**: 30-day KPIs (`NEW CUSTOMERS`, `STAMPS GIVEN`, `REWARDS`) + 12-week `VISITS PER WEEK` bar chart (`W1`–`W12`).

## How to Run Locally

From `C:\Users\INET\.gemini\antigravity\scratch\perch-loyalty`:

```powershell
.\start.ps1
```

Or run manually in two terminals:

- **Backend (Port 8000)**:
  ```powershell
  cd backend
  .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
  ```
- **Frontend (Port 5173)**:
  ```powershell
  cd frontend
  npm run dev
  ```

Open **http://localhost:5173** in your browser.
