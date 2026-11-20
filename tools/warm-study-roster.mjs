import { createClient } from '@supabase/supabase-js';
import { planningRoster } from '../lib/exam/planning-roster.ts';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const start = Date.now();
const items = await planningRoster(db, true);
console.log(`Validated Study roster: ${items.length} eligible questions in ${((Date.now() - start) / 1000).toFixed(1)} seconds.`);
