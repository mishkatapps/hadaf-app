// حالة المستخدم: البطولات والفرق المتابَعة والإعدادات — تُحفظ على الجهاز
import { DEFAULT_LEAGUES, DEFAULT_TEAMS, LEAGUES, TSDB_NAMES } from './catalog.js';
const KEY = 'hadaf.state.v1';

const DEFAULTS = {
  v: 2,
  onboarded: false,
  // المستخدم الجديد يبدأ بالبطولات والفرق الافتراضية بترتيبها (ويعدّلها كما يشاء)
  leagues: [...DEFAULT_LEAGUES],                                                    // معرفات البطولات المتابعة
  teams: Object.fromEntries(DEFAULT_TEAMS.map(t => [`${t.src}:${t.id}`, { ...t }])), // { teamKey: { id, src, league, name, logo } }
  teamOrder: DEFAULT_TEAMS.map(t => `${t.src}:${t.id}`),                            // ترتيب الفرق حسب الأهمية
  theme: 'gold',
  tz: 'auto',
  digits: 'latn',           // latn = 012 (الافتراضي) ، arab = ٠١٢
  notify: { enabled: false, lead: 120, teams: true, results: true, kickoff: true },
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
      // مستخدم قديم: نحافظ على اختياراته كما هي (لا نضيف له الفرق الافتراضية)
      return { ...DEFAULTS, leagues: [], teams: {}, teamOrder: [], ...s, notify: { ...DEFAULTS.notify, ...(s.notify || {}) } };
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
      leagues: state.leagues, teams: state.teams,
      // الـ Service Worker لا يقرأ الكتالوج: نعطيه بطولات ESPN المختارة وخريطة بطولات TheSportsDB
      espn: LEAGUES.filter(l => (!l.src || l.src === 'espn') && state.leagues.includes(l.id)).map(l => l.id),
      tsdbIds: Object.fromEntries(LEAGUES.filter(l => l.tsdb).map(l => [l.tsdb, l.id])),
      tsdbNames: TSDB_NAMES.map(([re, id]) => [re.source, id]), notify: state.notify, notified: state.notified,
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

// الفرق مرتبة حسب أهميتها (الفرق الجديدة تأتي في آخر القائمة)
export function orderedTeams() {
  const keys = Object.keys(state.teams), ord = state.teamOrder || [];
  const rank = (k) => { const i = ord.indexOf(k); return i < 0 ? 1e6 + keys.indexOf(k) : i; };
  return keys.sort((a, b) => rank(a) - rank(b)).map(k => state.teams[k]);
}
// نقل عنصر في قائمة: d = -1 (أعلى) أو 1 (أسفل) أو 'top' أو رقم موضع جديد عبر to
function moved(list, i, d, to) {
  const j = to ?? (d === 'top' ? 0 : i + d);
  if (i < 0 || j < 0 || j >= list.length || i === j) return null;
  const out = [...list]; const [x] = out.splice(i, 1); out.splice(j, 0, x); return out;
}
export function moveTeam(key, d, to) {
  const keys = orderedTeams().map(teamKey);
  const out = moved(keys, keys.indexOf(key), d, to);
  if (out) set({ teamOrder: out });
}
export function moveLeague(id, d, to) {
  const out = moved(state.leagues, state.leagues.indexOf(id), d, to);
  if (out) set({ leagues: out });
}

export function exportState() { return JSON.stringify(state, null, 2); }
export function reset() { localStorage.removeItem(KEY); state = structuredClone(DEFAULTS); persist(); subs.forEach(f => f(state)); }
