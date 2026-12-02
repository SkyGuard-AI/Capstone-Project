# SkyGuard MetOps — Complete From-Scratch Production Deployment Guide

This guide covers deploying **SkyGuard** end-to-end using the industry-standard free stack:
- **Backend (`server/`)** → **Render** (Node.js + Express + SSE + Background Cron + Razorpay + Gemini API)
- **Frontend (`client/`)** → **Vercel** (React + Vite + Tailwind + Three.js)
- **Database & Google OAuth** → **Supabase** (already provisioned at `cxyqigsnegthtxnwjjia`)
- **Payments** → **Razorpay** (Test Mode or Live Mode after KYC)

---

## Phase 1: Push Your Code Safely to GitHub

1. Verify `.env` files and `projectDetails.txt` are **not** staged for commit (they are protected by `.gitignore`):
   ```bash
   git status
   ```
   *(Double check that `server/.env`, `client/.env`, and `projectDetails.txt` do NOT appear in the list!)*

2. Commit and push all code to GitHub:
   ```bash
   git add .
   git commit -m "Complete SkyGuard MetOps platform ready for deployment"
   git push origin main
   ```

---

## Phase 2: Deploy the Backend (`server/`) on Render

1. Go to **https://dashboard.render.com/** and log in with **GitHub**.
2. Click **New + → Web Service**.
3. Connect your `Capstone-Project` GitHub repository.
4. Enter these **exact** build & runtime settings:
   - **Name:** `skyguard-metops-api`
   - **Region:** `Singapore` (closest free region to India)
   - **Branch:** `main`
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/health`
5. Scroll down to **Environment Variables** and add every key from your local [`server/.env`](../server/.env):

   | Key | Value to Enter |
   |---|---|
   | `NODE_ENV` | `production` |
   | `CLIENT_ORIGIN` | `http://localhost:5173` *(we will update this with your Vercel URL in Phase 4!)* |
   | `DEMO_MODE` | `true` |
   | `FETCH_INTERVAL_MIN` | `15` |
   | `SIMULATOR_INTERVAL_MS` | `3500` |
   | `INGEST_API_KEY` | `skyguard-edge-dev-key` |
   | `GEMINI_API_KEY` | *(paste from your `server/.env`)* |
   | `GEMINI_MODEL` | `gemini-2.5-flash` |
   | `SUPABASE_URL` | `https://cxyqigsnegthtxnwjjia.supabase.co` |
   | `SUPABASE_SERVICE_ROLE_KEY` | *(paste your `sb_secret_...` from `server/.env`)* |
   | `SUPABASE_JWT_SECRET` | *(paste from your `server/.env`)* |
   | `RAZORPAY_KEY_ID` | *(paste your `rzp_test_...` or `rzp_live_...`)* |
   | `RAZORPAY_KEY_SECRET` | *(paste your Razorpay secret)* |
   | `RAZORPAY_WEBHOOK_SECRET` | *(leave blank for now; fill in Phase 4D)* |
   | `RAZORPAY_PRO_PRICE_INR` | `499` *(or `1` for ₹1 live testing)* |
   | `RAZORPAY_NETWORK_PRICE_INR` | `1999` *(or `2`)* |

6. Click **Create Web Service** and wait ~2 minutes.
7. Once status says **Live**, copy your public Backend URL (e.g., `https://skyguard-metops-api.onrender.com`).
8. Test it in your browser: open `https://skyguard-metops-api.onrender.com/health` — it should return `{"ok": true, ...}`.

*(Note: On Render's Free tier, the server sleeps after 15 minutes of inactivity and wakes up in ~30 seconds on the first request.)*

---

## Phase 3: Deploy the Frontend (`client/`) on Vercel

1. Go to **https://vercel.com/** and log in with **GitHub**.
2. Click **Add New... → Project** and import your `Capstone-Project` repository.
3. Configure these **exact** settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** Click **Edit** and select **`client`**
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add these 3 keys:

   | Key | Value to Enter |
   |---|---|
   | `VITE_API_URL` | `https://skyguard-metops-api.onrender.com` *(your exact Render URL from Phase 2, no trailing slash!)* |
   | `VITE_SUPABASE_URL` | `https://cxyqigsnegthtxnwjjia.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | *(paste your `sb_publishable_...` from `client/.env`)* |

5. Click **Deploy** and wait ~1 minute.
6. Copy your live Vercel URL (e.g., `https://skyguard-metops.vercel.app`).

---

## Phase 4: Update Redirects, CORS & Webhooks (Makes Auth & Payments Work Live!)

Now connect your live Vercel & Render URLs across all 4 dashboards:

### 4A. Update Render CORS (`CLIENT_ORIGIN`)
1. Go back to **Render Dashboard → `skyguard-metops-api` → Environment**.
2. Update `CLIENT_ORIGIN` to include **both** your live Vercel URL and localhost:
   ```text
   https://skyguard-metops.vercel.app,http://localhost:5173
   ```
3. Save changes (Render restarts automatically).

### 4B. Update Supabase Auth URLs
1. Open **Supabase → Authentication → URL Configuration**:  
   https://supabase.com/dashboard/project/cxyqigsnegthtxnwjjia/auth/url-configuration
2. Set **Site URL** to your live Vercel domain:
   ```text
   https://skyguard-metops.vercel.app
   ```
3. Under **Redirect URLs**, keep `http://localhost:5173/**` AND add:
   ```text
   https://skyguard-metops.vercel.app/**
   ```
4. Click **Save**.
5. *(If you haven't seeded Supabase yet)* run `npm run seed` from your local terminal once so the 30 stations exist in Postgres.

### 4C. Update Google Cloud Console (For Live Google Login)
1. Open **Google Cloud Console → APIs & Services → Credentials → Your OAuth 2.0 Client ID**.
2. Under **Authorized JavaScript origins**, keep `http://localhost:5173` AND add:
   ```text
   https://skyguard-metops.vercel.app
   ```
3. **Authorized redirect URIs** stays unchanged:
   ```text
   https://cxyqigsnegthtxnwjjia.supabase.co/auth/v1/callback
   ```
4. Click **Save**.

### 4D. Configure Razorpay Webhook (And Live Payments if Desired)
1. Open **Razorpay Dashboard → Account & Settings → Webhooks → + Add New Webhook**:
   - **Webhook URL:** `https://skyguard-metops-api.onrender.com/api/billing/webhook`
   - **Secret:** Choose a strong secret (e.g., `skyguard_wh_prod_2026`)
   - **Active Events:** Check **`payment.captured`**
   - Save, and add `RAZORPAY_WEBHOOK_SECRET=skyguard_wh_prod_2026` in **Render → Environment**.
2. **To switch from Test Mode to Real Money Payments:**
   - Submit your live `https://skyguard-metops.vercel.app` URL in Razorpay KYC activation.
   - Once approved, toggle Razorpay to **Live Mode**, generate `rzp_live_...` keys, and update `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_PRO_PRICE_INR=1` in Render.

---

## Phase 5: Live Production Verification Checklist

Open your live Vercel URL (`https://skyguard-metops.vercel.app`) and test in order:
1. **Home Page & Auth Guard:** Confirm the 3D Earth loads in Light Earth Mode, theme toggle switches to Dark Mode, and clicking **Mission Control** requires Login.
2. **Google Login:** Click **Login with Google** → verify redirect returns smoothly to your Vercel app and opens **Choose Access Tier**.
3. **Tier Selection & Razorpay:** Select **Pro** → click **Pay with Razorpay** → complete payment → verify the **animated receipt** prints and **Save Receipt** downloads cleanly.
4. **Dashboard & Weather Assistant:** Confirm **Pro Access** badge appears in the top bar, search a city (e.g., `Ludhiana`) and close the drawer cleanly, click the bottom-right **Leaf Weather Assistant**, and test **Simulate 5-Station Heatwave** + **Inject 55°C Spike**.
