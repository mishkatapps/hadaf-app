// حالة المستخدم: البطولات والفرق المتابَعة والإعدادات — تُحفظ على الجهاز
const KEY = 'hadaf.state.v1';

const DEFAULTS = {
  v: 2,
  onboarded: false,
  leagues: [],              // معرفات البطولات المتابعة
  teams: {},                // { teamKey: { id, src, league, name, logo } }
  theme: 'night',
  tz: 'auto',
  digits: 'latn',           // latn = 012 (الافتراضي) ، arab = ٠١٢
  notify: { enabled: false, lead: 30, teams: true, results: true, kickoff: true },
  reminders: {},            // { matchId: { at, title, body } } تذكيرات يدوية
  notified: {},             // { key: ts } لمنع التكرار
  lastSeen: {},             // { matchId: state } لرصد انتهاء المباريات
};

let state = load();
const subs = new Set();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) {
      if (!s.v) { s.digits = 'latn'; s.v = 2; } // ترحيل: الأرقام الإنجليزية أصبحت الافتراضي
      return { ...DEFAULTS, ...s, notify: { ...DEFAULTS.notify, ...(s.notify || {}) } };
    }
  } catch {}
  return structuredClone(DEFAULTS);
}

export const get = () => state;

export function set(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  persist();
  subs.forEach(f => f(state));
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  // نسخة للـ Service Worker (لإشعارات الخلفية)
  if ('caches' in window) {
    caches.open('hadaf-state').then(c => c.put('/__state', new Response(JSON.stringify({
      leagues: state.leagues, teams: state.teams, notify: state.notify, notified: state.notified,
    }), { headers: { 'content-type': 'application/json' } }))).catch(() => {});
  }
}

export const subscribe = (f) => (subs.add(f), () => subs.delete(f));

export const teamKey = (t) => `${t.src || 'espn'}:${t.id}`;
export const isFollowedTeam = (src, id) => !!state.teams[`${src}:${id}`];

export function toggleTeam(t) {
  const k = teamKey(t);
  const teams = { ...state.teams };
  if (teams[k]) delete teams[k]; else teams[k] = { id: t.id, src: t.src || 'espn', league: t.league, name: t.name, logo: t.logo };
  set({ teams });
}

export function toggleLeague(id) {
  const leagues = state.leagues.includes(id) ? state.leagues.filter(x => x !== id) : [...state.leagues, id];
  set({ leagues });
}

export function exportState() { return JSON.stringify(state, null, 2); }
export function reset() { localStorage.removeItem(KEY); state = structuredClone(DEFAULTS); persist(); subs.forEach(f => f(state)); }
