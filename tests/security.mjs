import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const env = {};
for (const line of fs.readFileSync(path.resolve('.env'), 'utf8').split('\n')) {
  const [k, ...rest] = line.split('=');
  if (k && rest.length) env[k.trim()] = rest.join('=').trim();
}

const clientA = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});
const clientB = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});

const ts = Date.now();
const pass = 'SecTest123!';

async function run() {
  const { data: a } = await clientA.auth.signUp({
    email: `seca_${ts}@ragebound.local`,
    password: pass,
  });
  const { data: b } = await clientB.auth.signUp({
    email: `secb_${ts}@ragebound.local`,
    password: pass,
  });
  const idA = a.user.id;
  const idB = b.user.id;

  // 1. User B tries to overwrite User A's progress
  await clientA.from('player_progress').upsert({ user_id: idA, username: `seca_${ts}`, unlocked_level: 1 });
  const { data: idorProg } = await clientB
    .from('player_progress')
    .update({ unlocked_level: 99 })
    .eq('user_id', idA)
    .select();
  if (idorProg && idorProg.length > 0) throw new Error('SECURITY FAIL: User B modified User A progress');
  console.log('PASS: User B blocked from modifying User A progress');

  // 2. User A tries to delete a server owned by User B
  const { data: srvB } = await clientB
    .from('servers')
    .insert({ name: `SecSrv_${ts}`, owner_id: idB })
    .select()
    .single();
  const { data: delSrv } = await clientA.from('servers').delete().eq('id', srvB.id).select();
  if (delSrv && delSrv.length > 0) throw new Error('SECURITY FAIL: User A deleted User B server');
  console.log('PASS: User A blocked from deleting User B server');

  console.log('ALL ADVERSARIAL SECURITY TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
