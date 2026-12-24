// تسجيل الدخول بحساب جوجل ومزامنة اختيارات المستخدم بين أجهزته (Supabase)
import * as store from './store.js';

const SUPABASE_URL = 'https://uakmtakkctlkjvuityug.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qHWTZdtAJgTlYMmYuGq2mA_6nE8nX-J'; // مفتاح عام مخصص للتطبيقات (ليس سريًا)
const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
const META = 'hadaf.sync.v1'; // { uid, cloudAt, sig }
export const ENABLED = true;  // يُفعَّل بعد تجهيز جدول hd_profiles وعنوان الرجوع في Supabase

let client = null, user = null, pushTimer = null, applying = false;
const listeners = new Set();
export const onChange = (f) => (listeners.add(f), () => listeners.delete(f));
const emit = (type) => listeners.forEach(f => f(type));

export const currentUser = () => user;
export const profile = () => user && {
  name: user.user_metadata?.full_name || user.user_metadata?.name || user.email,
  email: user.email, avatar: user.user_metadata?.avatar_url || user.user_metadata?.picture || '',
};

const meta = () => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
const setMeta = (m) => { try { localStorage.setItem(META, JSON.stringify({ ...meta(), ...m })); } catch {} };

// الحقول التي تنتقل مع المستخدم (الإذن بالإشعارات خاص بكل جهاز فلا يُزامَن)
function pick(s) {
  const { enabled, ...notify } = s.notify || {};
  return { onboarded: s.onboarded, leagues: s.leagues, teams: s.teams, teamOrder: s.teamOrder, theme: s.theme, tz: s.tz, digits: s.digits, notify, reminders: s.reminders };
}
const sig = (o) => JSON.stringify(o);

async function getClient() {
  if (client) return client;
  const { createClient } = await import(SDK);
  client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  return client;
}

export async function init() {
  if (!ENABLED) return;
  // لا نحمّل المكتبة إلا إذا كان المستخدم مسجّلًا أو عائدًا من جوجل
  const returning = new URLSearchParams(location.search).has('code');
  const hasSession = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k));
  if (!returning && !hasSession) return;
  try {
    const c = await getClient();
    c.auth.onAuthStateChange((ev, session) => {
      const was = user?.id;
      user = session?.user || null;
      if (user && user.id !== was) setTimeout(() => pull(true), 0);
      if (!user && was) emit('signedout');
    });
    const { data } = await c.auth.getSession();
    user = data.session?.user || null;
    if (returning) history.replaceState(history.state, '', location.pathname + (location.hash || '#/matches'));
    if (user) await pull(true);
  } catch (e) { console.warn('sync init', e); emit('error'); }
}

export async function signIn() {
  const c = await getClient();
  const { error } = await c.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

export async function signOut() {
  const c = await getClient();
  await c.auth.signOut();
  user = null;
  localStorage.removeItem(META);
  emit('signedout');
}

// جلب الاختيارات من الحساب
export async function pull(first = false) {
  if (!user) return;
  const c = await getClient();
  const { data, error } = await c.from('hd_profiles').select('state, updated_at').eq('user_id', user.id).maybeSingle();
  if (error) { console.warn('pull', error); emit('error'); return; }
  const m = meta();
  const local = pick(store.get());
  const newDevice = m.uid !== user.id;
  if (!data) { await push(); emit('synced'); return; }      // أول مرة لهذا الحساب: نرفع ما على الجهاز
  const cloud = data.state || {};
  const cloudAt = Date.parse(data.updated_at);
  const localDirty = m.sig && m.sig !== sig(local);       // تعديلات على الجهاز لم تُرفع بعد
  let next;
  if (newDevice) {
    // جهاز جديد على هذا الحساب: ندمج متابعات الجهاز مع الحساب
    const hasLocal = store.get().onboarded && (local.leagues.length || Object.keys(local.teams).length);
    next = hasLocal ? {
      ...cloud,
      leagues: [...new Set([...(cloud.leagues || []), ...local.leagues])],
      teams: { ...local.teams, ...(cloud.teams || {}) },
      teamOrder: [...new Set([...(cloud.teamOrder || []), ...(local.teamOrder || [])])],
      reminders: { ...local.reminders, ...(cloud.reminders || {}) },
      onboarded: true,
    } : cloud;
  } else if (localDirty && !(cloudAt > (m.cloudAt || 0))) {
    await push(); return;                                  // الجهاز أحدث
  } else if (cloudAt > (m.cloudAt || 0)) {
    next = cloud;                                          // الحساب أحدث (تعديل من جهاز آخر)
  } else return;
  apply(next);
  setMeta({ uid: user.id, cloudAt });
  if (newDevice && sig(pick(store.get())) !== sig(cloud)) await push();
  else setMeta({ sig: sig(pick(store.get())) });
  emit('synced');
}

function apply(cloud) {
  applying = true;
  const s = store.get();
  store.set({
    onboarded: cloud.onboarded ?? s.onboarded, leagues: cloud.leagues || s.leagues, teams: cloud.teams || s.teams, teamOrder: cloud.teamOrder || s.teamOrder,
    theme: cloud.theme || s.theme, tz: cloud.tz || s.tz, digits: cloud.digits || s.digits,
    notify: { ...s.notify, ...(cloud.notify || {}), enabled: s.notify.enabled }, reminders: cloud.reminders || s.reminders,
  });
  applying = false;
}

// رفع الاختيارات إلى الحساب
export async function push() {
  if (!user) return;
  clearTimeout(pushTimer);
  const c = await getClient();
  const state = pick(store.get());
  const { data, error } = await c.from('hd_profiles')
    .upsert({ user_id: user.id, state, updated_at: new Date().toISOString() }).select('updated_at').single();
  if (error) { console.warn('push', error); emit('error'); return; }
  setMeta({ uid: user.id, cloudAt: Date.parse(data.updated_at), sig: sig(state) });
}

// أي تعديل على الاختيارات يُرفع تلقائيًا بعد ثانيتين
store.subscribe((s) => {
  if (!user || applying) return;
  if (sig(pick(s)) === meta().sig) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 2000);
});

// عند العودة للتطبيق نجلب أي تعديل من جهاز آخر
document.addEventListener('visibilitychange', () => { if (!document.hidden && user) pull().catch(() => {}); });
