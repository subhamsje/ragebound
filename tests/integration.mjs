import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

// Load .env manually
const envPath = path.resolve('.env');
const env = {};
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const [k, ...rest] = line.split('=');
  if (k && rest.length) env[k.trim()] = rest.join('=').trim();
}

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const clientA = createClient(url, key, { auth: { persistSession: false } });
const clientB = createClient(url, key, { auth: { persistSession: false } });

const ts = Date.now();
const userAName = `testa_${ts}`;
const userBName = `testb_${ts}`;
const pass = 'TestPass123!';

async function run() {
  console.log('1. Registering User A and User B...');
  const { data: regA, error: errA } = await clientA.auth.signUp({
    email: `${userAName}@ragebound.local`,
    password: pass,
    options: { data: { username: userAName } },
  });
  if (errA || !regA.user) throw new Error(`User A signup failed: ${errA?.message}`);

  const { data: regB, error: errB } = await clientB.auth.signUp({
    email: `${userBName}@ragebound.local`,
    password: pass,
    options: { data: { username: userBName } },
  });
  if (errB || !regB.user) throw new Error(`User B signup failed: ${errB?.message}`);

  const idA = regA.user.id;
  const idB = regB.user.id;
  console.log(`   User A: ${userAName} (${idA})`);
  console.log(`   User B: ${userBName} (${idB})`);

  // Upsert player_progress so username lookup works
  await clientA.from('player_progress').upsert({ user_id: idA, username: userAName });
  await clientB.from('player_progress').upsert({ user_id: idB, username: userBName });

  console.log('2. Testing username lookup & Friend Request...');
  const { data: foundB } = await clientA
    .from('player_progress')
    .select('user_id, username')
    .ilike('username', userBName)
    .maybeSingle();
  if (!foundB || foundB.user_id !== idB) throw new Error('Username lookup failed');

  const { data: freq, error: freqErr } = await clientA
    .from('friend_requests')
    .insert({
      sender_id: idA,
      sender_username: userAName,
      receiver_id: idB,
      receiver_username: userBName,
      status: 'pending',
    })
    .select()
    .single();
  if (freqErr || !freq) throw new Error(`Friend request failed: ${freqErr?.message}`);

  const { error: accErr } = await clientB
    .from('friend_requests')
    .update({ status: 'accepted' })
    .eq('id', freq.id);
  if (accErr) throw new Error(`Friend accept failed: ${accErr.message}`);
  console.log('   Friend request sent and accepted.');

  console.log('3. Testing DM persistence...');
  const dmChannel = [idA, idB].sort().join('__');
  const { error: dmErr } = await clientA.from('chat_messages').insert({
    channel_id: dmChannel,
    sender_id: idA,
    sender_username: userAName,
    content: 'Hello from User A!',
  });
  if (dmErr) throw new Error(`DM insert failed: ${dmErr.message}`);

  const { data: dmHistory } = await clientB
    .from('chat_messages')
    .select('*')
    .eq('channel_id', dmChannel);
  if (!dmHistory || dmHistory.length !== 1 || dmHistory[0].content !== 'Hello from User A!') {
    throw new Error('User B did not receive persisted DM');
  }
  console.log('   DM persisted and retrieved by User B.');

  console.log('4. Testing Server, Channel, Invite, and Messaging...');
  const { data: srv, error: srvErr } = await clientA
    .from('servers')
    .insert({ name: `Srv_${ts}`, owner_id: idA })
    .select()
    .single();
  if (srvErr || !srv) throw new Error(`Server create failed: ${srvErr?.message}`);

  await clientA.from('server_members').insert({
    server_id: srv.id,
    user_id: idA,
    username: userAName,
    role: 'owner',
  });

  const { data: ch } = await clientA
    .from('channels')
    .insert({ server_id: srv.id, name: 'general', topic: 'Test' })
    .select()
    .single();
  if (!ch) throw new Error('Channel create failed');

  const code = `DC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  await clientA.from('invitations').insert({ code, server_id: srv.id, created_by: idA });

  const { data: inv } = await clientB.from('invitations').select('*').eq('code', code).single();
  if (!inv) throw new Error('User B could not find invite');

  await clientB.from('server_members').insert({
    server_id: inv.server_id,
    user_id: idB,
    username: userBName,
    role: 'member',
  });

  await clientB.from('chat_messages').insert({
    channel_id: ch.id,
    sender_id: idB,
    sender_username: userBName,
    content: 'User B joined the server!',
  });

  const { data: chMsgs } = await clientA
    .from('chat_messages')
    .select('*')
    .eq('channel_id', ch.id);
  if (!chMsgs || chMsgs.length !== 1) throw new Error('Server channel message missing');
  console.log('   Server, channel, invite, and messaging verified.');

  console.log('ALL INTEGRATION TESTS PASSED!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
