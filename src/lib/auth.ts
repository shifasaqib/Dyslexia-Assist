import * as SecureStore from 'expo-secure-store';
import { clearChosenChild } from './child';
import { supabase } from './supabase';

const RESET_KEY = 'password_reset_pending';

export async function setResetPending() {
  await SecureStore.setItemAsync(RESET_KEY, 'yes');
}

export async function clearResetPending() {
  await SecureStore.deleteItemAsync(RESET_KEY);
}

export async function isResetPending() {
  return (await SecureStore.getItemAsync(RESET_KEY)) === 'yes';
}

export type HomeRoute =
  | '/parent-home'
  | '/doctor-home'
  | '/set-pin'
  | '/child-name'
  | '/child-select';

export async function getHomeRoute(userId: string): Promise<HomeRoute | null> {
  const doctor = await supabase.from('doctors').select('id').eq('id', userId).maybeSingle();
  if (doctor.error) throw doctor.error;
  if (doctor.data) return '/doctor-home';

  const parent = await supabase.from('parents').select('id').eq('id', userId).maybeSingle();
  if (parent.error) throw parent.error;
  if (parent.data) return getParentRoute();

  return null;
}

export async function getParentRoute(): Promise<HomeRoute> {
  const pin = await supabase.rpc('has_parent_pin');
  if (pin.error) throw pin.error;
  if (!pin.data) return '/set-pin';

  const kids = await supabase.from('children').select('id', { count: 'exact', head: true });
  if (kids.error) throw kids.error;
  if (!kids.count) return '/child-name';

  return '/child-select';
}

export async function logOut() {
  await clearChosenChild();
  const { error } = await supabase.auth.signOut();
  if (error) {
    await supabase.auth.signOut({ scope: 'local' });
  }
}
