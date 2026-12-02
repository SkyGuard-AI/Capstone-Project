# SkyGuard AI — Complete Step-by-Step Setup & Launch Guide

This guide walks you through setting up every external platform (Google Gemini Free API, Supabase Postgres & Google OAuth, Razorpay Test Mode, Open-Meteo), configuring your `.env` files, seeding the database, and starting both the **Backend** and **Frontend**.

> **Zero-Config Note:** SkyGuard AI is built with a resilient fallback architecture. Even before you paste Supabase or Gemini keys, the app runs locally in **Local Seeded Mode** with all 30 Indian AWS stations, Haversine spatial consensus, live SSE stream, and demo user tiers. Follow the steps below to wire the live cloud services!

---

## Step 1: Get Your Free Google Gemini API Key

SkyGuard AI uses Google's **Gemini Free API** (`gemini-2.5-flash`) for the **AI Meteorological Co-Pilot**, natural-language anomaly diagnostics, and shift handover briefings.

1. Go to **Google AI Studio**: [https://aistudio.google.com/](https://aistudio.google.com/)
2. Sign in with your Google account.
3. In the left sidebar (or top bar), click **Get API key** -> **Create API key**.
4. Choose **Create API key in new project** (or select an existing Google Cloud project).
5. Copy the generated key (starts with `AIza...`).
6. Open [`server/.env`](../server/.env) and paste it:
   ```env
   GEMINI_API_KEY=AIzaYourCopiedKeyHere
   GEMINI_MODEL=gemini-2.5-flash
   ```

*(The Gemini API free tier gives you generous daily/minute requests for `gemini-2.5-flash` at zero cost — no billing card required for basic free-tier usage.)*

---

## Step 2: Create & Configure Supabase (Database + Auth + Google Login)

Supabase provides **PostgreSQL**, **Row-Level Security (RLS)**, and **Authentication (Email/Password + Google OAuth)**.

### 2A. Create the Supabase Project
1. Go to [https://supabase.com/](https://supabase.com/) and click **Start your project** (sign in with GitHub).
2. Click **New Project**.
3. Choose your Organization, set:
   - **Name:** `skyguard-ai`
   - **Database Password:** You can use your recorded password from `projectDetails.txt` (`ojuyX1RqQktft60k`) or generate a strong one and save it safely.
   - **Region:** `South Asia (Mumbai)` (`ap-south-1`) for lowest latency in India.
4. Click **Create new project** and wait ~1–2 minutes for provisioning.

### 2B. Run the Database Schema & RLS Policies
1. In your Supabase Dashboard, click **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open [`supabase/schema.sql`](../supabase/schema.sql) from this repository, copy the **entire contents**, paste it into the SQL Editor, and click **Run** (bottom right).
4. Verify in **Table Editor** (left sidebar) that all tables exist:
   `profiles`, `stations`, `station_neighbors`, `baselines`, `readings`, `anomalies`, `sensor_health`, `detector_weights`, `alerts`, `subscriptions`, `api_keys`, `injected_tests`.

### 2C. Copy Your Supabase URL & API Keys
1. In the Supabase Dashboard, go to **Project Settings** (gear icon, bottom left) -> **API** (or **Data API** / **API Keys**).
2. Copy these values:
   - **Project URL** (looks like `https://xxxxxxxxxxxx.supabase.co`)
   - **anon / public key** (safe for frontend browser)
   - **service_role / secret key** (KEEP SECRET — backend only!)
3. Go to **Project Settings** -> **API** -> **JWT Settings** and copy the **JWT Secret**.
4. Paste them into [`server/.env`](../server/.env):
   ```env
   SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
   SUPABASE_JWT_SECRET=your_jwt_secret_here
   ```
5. Paste the public keys into [`client/.env`](../client/.env):
   ```env
   VITE_API_URL=http://localhost:4000
   VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your_anon_public_key_here
   ```

### 2D. Enable Google OAuth Login in Supabase
1. Go to [Google Cloud Console](https://console.cloud.google.com/) -> Create/select a project -> **APIs & Services** -> **OAuth consent screen** (choose **External**, fill App Name `SkyGuard AI`, your email, and save).
2. Go to **Credentials** -> **Create Credentials** -> **OAuth client ID** -> **Web application**.
3. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173`
4. Under **Authorized redirect URIs**, paste your Supabase callback URL:
   - `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
   *(You can also copy this exact callback URL directly from Supabase -> **Authentication** -> **Providers** -> **Google**).*
5. Copy the **Client ID** and **Client Secret** from Google Cloud.
6. In Supabase Dashboard -> **Authentication** -> **Providers** -> **Google**:
   - Toggle **Enable Sign in with Google** ON.
   - Paste **Client ID** and **Client Secret** -> **Save**.
7. In Supabase -> **Authentication** -> **URL Configuration**:
   - Set **Site URL** to `http://localhost:5173`
   - Add `http://localhost:5173/**` to **Redirect URLs**.

---

## Step 3: Set Up Razorpay Test Mode (Optional — Subscription Upgrade Demo)

SkyGuard AI's Pricing page works out-of-the-box with a simulated Test Mode checkout, or you can connect real **Razorpay Test Mode** keys:

1. Sign up at [https://dashboard.razorpay.com/](https://dashboard.razorpay.com/).
2. Ensure the top toggle is set to **Test Mode** (not Live Mode).
3. Go to **Account & Settings** -> **API Keys** -> **Generate Test Key**.
4. Copy **Key Id** (`rzp_test_...`) and **Key Secret**.
5. Paste them into [`server/.env`](../server/.env):
   ```env
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxx
   RAZORPAY_KEY_SECRET=your_test_secret_here
   ```
6. *(Optional Webhook)* Under **Developers** -> **Webhooks**, point a webhook to `<your-public-backend-url>/api/billing/webhook` for `payment.captured` and paste the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.

---

## Step 4: Open-Meteo Weather API (No Account Required)

SkyGuard AI uses [Open-Meteo](https://open-meteo.com/) for live multi-station Indian weather telemetry and city geocoding:
- **Zero API key needed** (free for non-commercial use up to 10,000 calls/day).
- The backend automatically batches all 30+ stations into **1 HTTP call every 15 minutes**, caches the result in memory, and displays the required `Weather data by Open-Meteo.com` attribution in the UI.

---

## Step 5: Install Dependencies, Seed & Start the Project

Open your terminal in the project root (`/Users/utkarshraj/Desktop/Capstone-Project`):

### 1. Install all dependencies (Backend + Frontend)
```bash
npm run install:all
```

### 2. Run the AI Engine Unit Tests (Verify Everything Passes)
```bash
npm test
```

### 3. Push Initial 30 Stations & Haversine Neighbors to Supabase
*(Only needed once you've added Supabase keys in `server/.env`)*
```bash
npm run seed
```

### 4. Start Both Backend & Frontend Together
```bash
npm run dev
```
- **Frontend UI:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:4000/health](http://localhost:4000/health)

#### Or Start Backend & Frontend in Separate Terminals
```bash
# Terminal 1 (Backend on port 4000)
npm run dev:server

# Terminal 2 (Frontend on port 5173)
npm run dev:client
```

---

## Step 6: Verify Everything Works (3-Minute Demo Flow)

1. Open [http://localhost:5173](http://localhost:5173) -> see the rotating **3D Earth & India AWS Globe** Hero -> click **Explore Live Demo**.
2. On the **Command Center**, verify all 30 stations are live (SSE badge shows `LIVE SSE`).
3. Click **Simulate 5-Station Heatwave** -> verify AI-2 Spatial Consensus marks it as **REAL EVENT** (Amber) with zero false fault alarms.
4. Click **Inject 55°C Spike (Ludhiana)** -> watch the red 3D shockwave ring & camera fly-to, then inspect **SHAP Attribution**, **Self-Healed (~21°C) value**, and click **Gemini AI Diagnostic**.
5. Open **Maintenance** (Pro) -> inspect **Patiala AWS** drifting at `+0.086°C/day` (~6 days to recalibration).
6. Mark an alert as **False Alarm** -> watch the per-station detector weights adapt live!
7. Open **Anomaly Lab** -> click **Run 100-Fault Accuracy Benchmark** to view Precision, Recall, F1, and Latency metrics.
