-- ============================================================================
-- SkyGuard AI (SIH26073) - Supabase Postgres Schema & Row-Level Security
-- Run this script in your Supabase SQL Editor to provision production tables.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. User Profiles (linked to Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Operator',
  avatar text,
  role text not null default 'operator' check (role in ('operator', 'admin', 'viewer')),
  plan text not null default 'free' check (plan in ('free', 'pro', 'network')),
  plan_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Automatic Weather Stations
create table if not exists public.stations (
  id text primary key,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  elevation_m double precision not null default 0,
  state text not null,
  status text not null default 'normal' check (status in ('normal', 'warning', 'fault', 'healed', 'offline')),
  owner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. Spatial Neighbors (Precomputed via Haversine, 5 nearest within ~150-250 km)
create table if not exists public.station_neighbors (
  station_id text not null references public.stations(id) on delete cascade,
  neighbor_id text not null references public.stations(id) on delete cascade,
  distance_km double precision not null,
  weight double precision not null,
  primary key (station_id, neighbor_id)
);

-- 4. Seasonal Baselines (station x hour x month x sensor)
create table if not exists public.baselines (
  station_id text not null references public.stations(id) on delete cascade,
  hour smallint not null check (hour >= 0 and hour <= 23),
  month smallint not null check (month >= 1 and month <= 12),
  sensor text not null check (sensor in ('temperature', 'pressure', 'humidity')),
  typical_value double precision not null,
  spread double precision not null,
  updated_at timestamptz not null default now(),
  primary key (station_id, hour, month, sensor)
);

-- 5. Telemetry Readings (Raw + Self-Healed Corrected Values)
create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  station_id text not null references public.stations(id) on delete cascade,
  ts timestamptz not null default now(),
  temperature_c double precision,
  pressure_hpa double precision,
  humidity_pct double precision,
  is_anomaly boolean not null default false,
  event_type text not null default 'normal' check (event_type in ('normal', 'real_event', 'sensor_fault')),
  corrected_json jsonb,
  source text not null default 'simulator'
);

create index if not exists idx_readings_station_ts on public.readings (station_id, ts desc);

-- 6. Detected Anomalies & Explainability Payloads
create table if not exists public.anomalies (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid references public.readings(id) on delete cascade,
  station_id text not null references public.stations(id) on delete cascade,
  type text not null,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  root_cause text not null,
  explanation_json jsonb not null,
  status text not null default 'open' check (status in ('open', 'confirmed', 'false_alarm')),
  created_at timestamptz not null default now()
);

create index if not exists idx_anomalies_station_created on public.anomalies (station_id, created_at desc);

-- 7. Sensor Health & Predictive Maintenance
create table if not exists public.sensor_health (
  station_id text not null references public.stations(id) on delete cascade,
  sensor text not null check (sensor in ('temperature', 'pressure', 'humidity')),
  health_score double precision not null default 100,
  drift_slope double precision not null default 0,
  cusum_score double precision not null default 0,
  days_to_maintenance integer,
  uncertainty_band jsonb,
  updated_at timestamptz not null default now(),
  primary key (station_id, sensor)
);

-- 8. Adaptive Per-Station Detector Weights (Online Learning Loop)
create table if not exists public.detector_weights (
  station_id text not null references public.stations(id) on delete cascade,
  detector text not null check (detector in ('normalPattern', 'faultShape', 'physics', 'isolationForest')),
  weight double precision not null,
  updated_at timestamptz not null default now(),
  primary key (station_id, detector)
);

-- 9. User Alerts Log
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  anomaly_id uuid references public.anomalies(id) on delete cascade,
  channel text not null default 'sse',
  sent_at timestamptz not null default now()
);

-- 10. Subscriptions (Razorpay Test Mode)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('free', 'pro', 'network')),
  razorpay_ref text,
  status text not null default 'active',
  started_at timestamptz not null default now(),
  ends_at timestamptz
);

-- 11. Network Tier API Keys (Hashed)
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Default Key',
  key_hash text not null unique,
  created_at timestamptz not null default now()
);

-- 12. Pro Lab Injected Tests
create table if not exists public.injected_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  scenario text not null,
  params jsonb not null default '{}'::jsonb,
  result_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- Public read on stations, neighbors, baselines, readings, anomalies, sensor_health.
-- Private per-user read/write on profiles, alerts, subscriptions, api_keys, injected_tests.
-- Server uses the Service Role key for ingestion & admin operations.
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.stations enable row level security;
alter table public.station_neighbors enable row level security;
alter table public.baselines enable row level security;
alter table public.readings enable row level security;
alter table public.anomalies enable row level security;
alter table public.sensor_health enable row level security;
alter table public.detector_weights enable row level security;
alter table public.alerts enable row level security;
alter table public.subscriptions enable row level security;
alter table public.api_keys enable row level security;
alter table public.injected_tests enable row level security;

-- Public read policies
create policy "Public read stations" on public.stations for select using (true);
create policy "Public read neighbors" on public.station_neighbors for select using (true);
create policy "Public read baselines" on public.baselines for select using (true);
create policy "Public read readings" on public.readings for select using (true);
create policy "Public read anomalies" on public.anomalies for select using (true);
create policy "Public read sensor_health" on public.sensor_health for select using (true);
create policy "Public read detector_weights" on public.detector_weights for select using (true);

-- User-scoped policies
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);

create policy "Users read own alerts" on public.alerts for select using (auth.uid() = user_id);
create policy "Users read own subscriptions" on public.subscriptions for select using (auth.uid() = user_id);
create policy "Users manage own api keys" on public.api_keys for all using (auth.uid() = user_id);
create policy "Users manage own injected tests" on public.injected_tests for all using (auth.uid() = user_id);
