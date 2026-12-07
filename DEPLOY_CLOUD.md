# Perch Loyalty — Free Cloud Deploy Guide (Neon + Render + Cloudflare Pages)

## 1. Free Database: Neon PostgreSQL (No Credit Card)
1. Go to https://neon.tech and create a free account.
2. Create a new project (e.g. `perch-loyalty`).
3. Copy the **Connection string** (starts with `postgresql://...`).

## 2. Free Backend: Render Web Service (No Credit Card)
1. Push this repo (`perch-loyalty`) to GitHub.
2. Go to https://render.com -> **New +** -> **Blueprint** (select your GitHub repo so it reads `render.yaml`), OR **New +** -> **Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables on Render:
   - `PYTHON_VERSION` = `3.12.8`
   - `DATABASE_URL` = *(paste your Neon connection string)*
   - `PERCH_SECRET_KEY` = *(auto-generated or any long random string)*
   - `CORS_ORIGINS` = `*`
   - `PUBLIC_APP_URL` = *(set after Step 3 below, e.g. `https://perch-loyalty.pages.dev`)*
4. After deploy finishes, test: `https://<your-render-service>.onrender.com/api/health`
   - Expected response: `{"status":"ok","database":"postgresql"}`

## 3. Free Customer Web Frontend: Cloudflare Pages (No Credit Card)
1. Go to https://dash.cloudflare.com -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Select your GitHub repo and configure:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add Environment Variables:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com`
   - `VITE_PUBLIC_APP_URL` = `https://<your-pages-project>.pages.dev`
4. Deploy! Now go back to Render and set `PUBLIC_APP_URL` to your `https://<your-pages-project>.pages.dev` URL.

## 4. Build Windows PC Software (`.exe` Installer)
1. Create `frontend/.env.production` with your live Cloud URLs:
   ```env
   VITE_API_URL=https://<your-render-service>.onrender.com
   VITE_PUBLIC_APP_URL=https://<your-pages-project>.pages.dev
   ```
2. Install desktop dependencies and build the Windows installer:
   ```powershell
   cd desktop
   npm install
   npm run dist
   ```
3. Your installable setup `.exe` will be created inside `desktop/release/`.

