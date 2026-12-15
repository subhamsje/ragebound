import { supabase } from '../lib/supabase';

export interface CloudProgress {
  unlockedLevel: number;
  completedLevels: number[];
  totalDeaths: number;
  bestDeaths: Record<number, number>;
}

function toPseudoEmail(username: string): string {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${clean}@ragebound.local`;
}

export async function signUpWithUsername(
  username: string,
  password: string,
  email?: string
) {
  if (!supabase) throw new Error('Cloud save is not configured.');
  const clean = username.trim();
  if (clean.length < 3) throw new Error('Username must be at least 3 characters.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');

  const authEmail = email && email.trim().includes('@') ? email.trim() : toPseudoEmail(clean);

  const { data, error } = await supabase.auth.signUp({
    email: authEmail,
    password,
    options: { data: { username: clean } },
  });
  if (error) throw error;
  return data.user;
}

export async function signInWithUsername(identifier: string, password: string) {
  if (!supabase) throw new Error('Cloud save is not configured.');
  const trimmed = identifier.trim();
  const authEmail = trimmed.includes('@') ? trimmed : toPseudoEmail(trimmed);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });
  if (error) throw error;
  return data.user;
}

export async function sendPasswordOtp(email: string) {
  if (!supabase) throw new Error('Cloud save is not configured.');
  const cleanEmail = email.trim();
  if (!cleanEmail.includes('@')) {
    throw new Error('Please enter a valid Gmail / email address.');
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: { shouldCreateUser: false },
  });
  if (error) throw error;
}

export async function verifyOtpAndResetPassword(
  email: string,
  otp: string,
  newPassword: string
) {
  if (!supabase) throw new Error('Cloud save is not configured.');
  if (newPassword.length < 6) throw new Error('New password must be at least 6 characters.');

  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: otp.trim(),
    type: 'email',
  });
  if (error) throw error;

  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (updateErr) throw updateErr;

  return data.user;
}

export async function signOutCloud() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchCloudProgress(userId: string): Promise<CloudProgress | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('player_progress')
    .select('unlocked_level, completed_levels, total_deaths, best_deaths')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    unlockedLevel: data.unlocked_level ?? 1,
    completedLevels: data.completed_levels ?? [],
    totalDeaths: data.total_deaths ?? 0,
    bestDeaths: (data.best_deaths as Record<number, number>) ?? {},
  };
}

export async function saveCloudProgress(
  userId: string,
  username: string,
  progress: CloudProgress
) {
  if (!supabase) return;
  await supabase.from('player_progress').upsert(
    {
      user_id: userId,
      username,
      unlocked_level: progress.unlockedLevel,
      completed_levels: progress.completedLevels,
      total_deaths: progress.totalDeaths,
      best_deaths: progress.bestDeaths,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
}
