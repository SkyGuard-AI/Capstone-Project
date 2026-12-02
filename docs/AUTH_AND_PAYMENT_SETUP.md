# Step-by-Step Guide: Configuring Authentication, Google OAuth & Payments

Follow these exact steps to configure your Supabase database, enable **Google Sign-In**, and verify the **Auth Guard → Tier Selection → Payment Checkout** workflow.

---

## Part 1: Provision Supabase Database & Seed Stations

Your `.env` files are already pointed at your Supabase project:
`https://cxyqigsnegthtxnwjjia.supabase.co`

1. Open your Supabase SQL Editor:  
   https://supabase.com/dashboard/project/cxyqigsnegthtxnwjjia/sql/new
2. Open [`supabase/schema.sql`](../supabase/schema.sql) in your editor, select all (`Cmd + A`), and copy (`Cmd + C`).
3. Paste into the Supabase SQL Editor and click **Run** (bottom right).
4. Verify in **Table Editor** (left sidebar) that all 12 tables exist (`profiles`, `stations`, `station_neighbors`, `baselines`, `readings`, `anomalies`, `sensor_health`, `detector_weights`, `alerts`, `subscriptions`, `api_keys`, `injected_tests`).
5. Push the 30 Indian AWS stations and Haversine neighbor graph into Supabase from your terminal:
   ```bash
   npm run seed
   ```
   *(Expected output: `Supabase sync: { synced: true, stations: 30, neighbors: ... }`)*

---

## Part 2: Enable Working Google Sign-In (Google Cloud + Supabase)

> **Why Google credentials aren't in `.env`:** With Supabase Auth, Google's Client ID and Client Secret are stored inside your Supabase Dashboard. Your React frontend only uses the public `VITE_SUPABASE_ANON_KEY`, and Supabase handles the OAuth handshake securely.

### Step 2A — Create Google OAuth Credentials
1. Go to **Google Cloud Console**: https://console.cloud.google.com/
2. Create a new project (or select an existing one, e.g., `SkyGuard AI`).
3. In the left menu, go to **APIs & Services → OAuth consent screen**:
   - Select **External** → click **Create**.
   - **App name:** `SkyGuard AI`
   - **User support email:** Select your Gmail address.
   - **Developer contact information:** Enter your Gmail address.
   - Click **Save and Continue** through *Scopes*.
   - **IMPORTANT (Test Users step):** Under **Test users**, click **+ Add Users** and add **your own Gmail address** (and any evaluator Gmail addresses). *(Without this, Google blocks login with "App has not completed verification" while in Testing mode!)*
   - Click **Save and Continue → Back to Dashboard**.
4. In the left menu, go to **APIs & Services → Credentials**:
   - Click **+ Create Credentials → OAuth client ID**.
   - **Application type:** `Web application`
   - **Name:** `SkyGuard Supabase OAuth`
   - **Authorized JavaScript origins** (click `+ Add URI`):
     ```text
     http://localhost:5173
     ```
   - **Authorized redirect URIs** (click `+ Add URI` and paste your exact Supabase callback URL):
     ```text
     https://cxyqigsnegthtxnwjjia.supabase.co/auth/v1/callback
     ```
   - Click **Create**.
5. Copy the **Client ID** and **Client Secret** from the popup.

### Step 2B — Connect Google to Supabase
1. Open your Supabase Google Provider settings:  
   https://supabase.com/dashboard/project/cxyqigsnegthtxnwjjia/auth/providers
2. Click **Google** in the provider list.
3. Toggle **Enable Sign in with Google** to **ON**.
4. Paste your **Client ID** and **Client Secret** from Google Cloud.
5. Click **Save**.

### Step 2C — Configure Redirect URLs in Supabase
1. Go to **Authentication → URL Configuration**:  
   https://supabase.com/dashboard/project/cxyqigsnegthtxnwjjia/auth/url-configuration
2. Set **Site URL** to:
   ```text
   http://localhost:5173
   ```
3. Under **Redirect URLs**, click **Add URL** and add:
   ```text
   http://localhost:5173/**
   ```
4. Click **Save**.

*(Tip: While in **Authentication → Providers → Email**, you can also temporarily disable **Confirm email** during capstone demos if you want Email/Password signups to log in immediately without checking inbox confirmation links.)*

---

## Part 3: Configure Razorpay Test Mode (Optional)

The **Payment Checkout Modal** works right now in simulated Test Mode even with blank Razorpay keys. To connect real **Razorpay Test Mode** orders:

1. Sign up/log in at https://dashboard.razorpay.com/ and keep the top toggle on **Test Mode**.
2. Go to **Account & Settings → API Keys → Generate Test Key**.
3. Open [`server/.env`](../server/.env) and paste:
   ```env
   RAZORPAY_KEY_ID=rzp_test_your_key_id
   RAZORPAY_KEY_SECRET=your_test_secret
   ```

---

## Part 4: Start & Test the Complete Flow

1. Start both Backend and Frontend from `/Users/utkarshraj/Desktop/Capstone-Project`:
   ```bash
   npm run dev
   ```
2. Open **http://localhost:5173** in your browser.
3. **Test Auth Security Guard:**
   - Notice you are on the Landing Hero (`Access Mission Control` / `Sign in with Google`). You cannot bypass login to view the dashboard.
   - Verify backend security in another terminal:
     ```bash
     curl http://localhost:4000/api/stations
     ```
     It returns `401 AUTH_REQUIRED`.
4. **Test Google Sign-In:**
   - Click **Sign in with Google** → select your Google account → you are redirected back to `http://localhost:5173` as an authenticated operator.
5. **Test Tier Selection + Payment Flow:**
   - Immediately after login, the **Choose Access Tier** screen appears:
     - **Free Tier (`₹0`)**: Takes you straight into the Command Center (`PRO` features remain locked behind `<ProGate>`).
     - **Pro (`₹499`) or Network (`₹1,999`)**: Opens the **Payment Checkout Modal** → pick UPI / Test Card / Netbanking → click **Pay Securely (Test Mode)** → see the **Payment Successful Receipt & Settings** screen → click **Enter Mission Control Dashboard**.
6. **Verify Billing Receipts:**
   - Open **Billing & Tiers** in the top navigation bar to view your saved transaction ID, order ID, payment method, and active plan status.
