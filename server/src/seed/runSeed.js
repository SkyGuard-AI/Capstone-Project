import { store } from '../db/store.js';

async function main() {
  store.init();
  const res = await store.pushStationsToSupabase();
  console.log('[Seed] Initialized 30 Indian AWS stations + Haversine neighbors + 36h history + 14d drift.');
  console.log('[Seed] Supabase sync:', res);
  process.exit(0);
}

main().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
