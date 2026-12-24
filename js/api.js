// طبقة البيانات: ESPN (أساسي) + TheSportsDB (للدوريات العربية) مع تخزين مؤقت على الجهاز
import { LEAGUE_MAP, enFromAr } from './catalog.js';

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
const ESPN2 = 'https://site.api.espn.com/apis/v2/sports/soccer/';
const TSDB = 'https://www.thesportsdb.com/api/v1/json/123/';

const MIN = 60e3, HOUR = 60 * MIN;
const mem = new Map();
const inflight = new Map();

function cacheGet(key, ttl) {
  const m = mem.get(key);
  if (m && Date.now() - m.t < ttl) return m.v;
  try {
    const s = JSON.parse(localStorage.getItem('c:' + key) || 'null');
    if (s && Date.now() - s.t < ttl) { mem.set(key, s); return s.v; }
  } catch {}
  return undefined;
}
// تحديث النسخة المحفوظة بالنتائج المباشرة حتى لا يفتح التطبيق على حالة قديمة
function mergeCache(key, list) {
  const v = cacheStale(key); if (!v?.length || !list.length) return;
  const have = new Set(v.map(x => x.id));
  const e = { t: mem.get(key)?.t ?? 0, v: dedupe([...v, ...list.filter(x => have.has(x.id))]) };
  if (!e.t) try { e.t = JSON.parse(localStorage.getItem('c:' + key)).t; } catch {}
  mem.set(key, e);
  try { localStorage.setItem('c:' + key, JSON.stringify(e)); } catch {}
}
// زر «تحديث»: إسقاط بيانات المباريات من الذاكرة والجهاز (مع إبقاء الفرق والشعارات)
export function clearMatches() {
  const hit = (k) => /^(m|d|s|t2|t3|tr2|tr3|ts|st):/.test(k);
  for (const k of [...mem.keys()]) if (hit(k)) mem.delete(k);
  for (const k of Object.keys(localStorage)) if (k.startsWith('c:') && hit(k.slice(2))) localStorage.removeItem(k);
  forced = Date.now(); setTimeout(() => { forced = 0; }, 60e3);
}
function cacheStale(key) {
  const m = mem.get(key); if (m) return m.v;
  try { return JSON.parse(localStorage.getItem('c:' + key) || 'null')?.v; } catch { return undefined; }
}
function cacheSet(key, v, persist = true) {
  const e = { t: Date.now(), v };
  mem.set(key, e);
  if (!persist) return;
  try { localStorage.setItem('c:' + key, JSON.stringify(e)); }
  catch { pruneCache(); try { localStorage.setItem('c:' + key, JSON.stringify(e)); } catch {} }
}
function pruneCache() {
  const ks = Object.keys(localStorage).filter(k => k.startsWith('c:'));
  ks.map(k => { try { return [k, JSON.parse(localStorage.getItem(k)).t]; } catch { return [k, 0]; } })
    .sort((a, b) => a[1] - b[1]).slice(0, Math.ceil(ks.length / 2)).forEach(([k]) => localStorage.removeItem(k));
}

async function cached(key, ttl, fn, persist = true) {
  const hit = cacheGet(key, ttl);
  if (hit !== undefined) return hit;
  if (inflight.has(key)) return inflight.get(key);
  const p = fn().then(v => { cacheSet(key, v, persist); return v; })
    .catch(err => { const s = cacheStale(key); if (s !== undefined) return s; throw err; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// TheSportsDB المجاني محدود بعدد الطلبات في الدقيقة — نرسلها بالتتابع، والنتائج الجارية قبل غيرها
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const queue = []; let pumping = false;
async function pump() {
  if (pumping) return;
  pumping = true;
  while (queue.length) {
    const job = queue.shift();
    try { job.ok(await getJSON(TSDB + job.path)); }
    catch (e) {
      // تجاوز الحد يرجع 429 بلا ترويسة CORS فيظهر للمتصفح كـ "Failed to fetch" — ننتظر ونعيد مرة
      if (!job.again && /429|fetch|NetworkError|Load failed/i.test(e.message) && navigator.onLine !== false) {
        job.again = true; queue.unshift(job); await sleep(15000); continue;
      }
      job.fail(e);
    }
    await sleep(2500);
  }
  pumping = false;
}
// ردود TheSportsDB تحمل max-age=4 ساعات فيعيد المتصفح نتيجة قديمة؛ رقم الفترة في الرابط يضمن بيانات حديثة.
// نضيفه حيث تلزم الحداثة فقط، لأن الطلبات غير المخزّنة عندهم هي التي تستهلك الحد
let forced = 0;
function tsdbJSON(path, { fresh = 0, urgent = false } = {}) {
  if (fresh || forced) path += `&_=${Math.max(fresh ? Math.floor(Date.now() / fresh) * fresh : 0, forced)}`;
  return new Promise((ok, fail) => { queue[urgent ? 'unshift' : 'push']({ path, ok, fail }); pump(); });
}

/* ---------- التحويل إلى نموذج موحّد ---------- */
const scoreOf = (s) => (s == null ? null : typeof s === 'object' ? (s.displayValue ?? s.value ?? null) : s);

function fromEspn(e, league) {
  const c = e.competitions?.[0] || {};
  const st = c.status?.type || e.status?.type || {};
  const status = c.status || e.status || {};
  const side = (ha) => {
    const t = (c.competitors || []).find(x => x.homeAway === ha) || {};
    const tm = t.team || {};
    return {
      id: tm.id, name: tm.displayName || tm.name || '؟', short: tm.abbreviation,
      logo: tm.logo || tm.logos?.[0]?.href || '', score: scoreOf(t.score), winner: !!t.winner,
      pens: t.shootoutScore ?? null,
    };
  };
  const tv = [];
  (c.geoBroadcasts || []).forEach(b => { const n = b.media?.shortName; if (n && !tv.some(x => x.name === n)) tv.push({ name: n, region: (b.region || '').toUpperCase(), type: b.type?.shortName }); });
  if (!tv.length) (c.broadcasts || []).forEach(b => (b.names || []).forEach(n => tv.push({ name: n, region: '' })));
  const events = (c.details || []).filter(d => d.scoringPlay || d.redCard).map(d => ({
    min: d.clock?.displayValue || '', team: d.team?.id, player: d.athletesInvolved?.[0]?.displayName || d.athletesInvolved?.[0]?.shortName || '',
    goal: !!d.scoringPlay, red: !!d.redCard, pen: !!d.penaltyKick, og: !!d.ownGoal,
  }));
  let state = st.state || 'pre';
  if (/POSTPONED|CANCELED|SUSPENDED|ABANDONED/.test(st.name || '')) state = 'off';
  return {
    id: 'e' + e.id, eid: e.id, src: 'espn', league, date: e.date || c.date,
    state, completed: !!st.completed, detail: st.shortDetail || st.detail || '', statusName: st.name || '',
    clock: status.displayClock || '', home: side('home'), away: side('away'),
    venue: c.venue?.fullName || e.venue?.displayName || '', city: c.venue?.address?.city || '',
    note: c.notes?.[0]?.headline || '', tv, events,
  };
}

// تحديد البطولة الحقيقية لمباريات TheSportsDB (قد يلعب الفريق في بطولة قارية)
const TSDB_NAMES = [
  [/CAF Champions/i, 'caf.champions'], [/CAF Confed/i, 'caf.confed'], [/Africa Cup of Nations Qual/i, 'caf.nations_qual'],
  [/Africa Cup of Nations/i, 'caf.nations'], [/World Cup Qual.*Africa|WC Qual.*CAF/i, 'fifa.worldq.caf'], [/FIFA Club World/i, 'fifa.cwc'],
  [/FIFA World Cup/i, 'fifa.world'], [/AFC Champions/i, 'afc.champions'], [/Arab Cup|Arab Club/i, null], [/Friendl/i, 'fifa.friendly'],
];
function tsdbLeagueOf(e, fallback) {
  const known = Object.values(LEAGUE_MAP).find(l => l.tsdb && l.tsdb === e.idLeague);
  if (known) return [known.id, ''];
  for (const [re, id] of TSDB_NAMES) if (re.test(e.strLeague || '')) return id ? [id, ''] : ['x:' + e.idLeague, e.strLeague];
  if (e.strLeague) return ['x:' + e.idLeague, e.strLeague];
  return [fallback, ''];
}

function fromTsdb(e, fallbackLeague) {
  const [league, leagueName] = tsdbLeagueOf(e, fallbackLeague);
  let iso = e.strTimestamp ? e.strTimestamp.replace(' ', 'T') : `${e.dateEvent}T${(e.strTime || '00:00:00').slice(0, 8)}`;
  if (!/[zZ]|[+-]\d\d:?\d\d$/.test(iso)) iso += 'Z';
  const s = (e.strStatus || '').toUpperCase();
  const hs = e.intHomeScore, as = e.intAwayScore;
  let state = 'pre';
  if (/FT|AET|PEN|FINISHED/.test(s)) state = 'post';
  else if (/1H|2H|HT|ET|LIVE|BT|P$/.test(s) && s !== 'NS') state = 'in';
  else if (/POSTP|CANC|ABD|SUSP/.test(s)) state = 'off';
  else if (hs != null && hs !== '' && new Date(iso) < Date.now() - 2 * HOUR) state = 'post';
  return {
    id: 't' + e.idEvent, eid: e.idEvent, src: 'tsdb', league, leagueName, date: iso,
    state, completed: state === 'post', detail: state === 'post' ? 'FT' : (state === 'in' ? s : ''), statusName: s, clock: e.strProgress || '',
    home: { id: e.idHomeTeam, name: e.strHomeTeam, logo: e.strHomeTeamBadge || '', score: hs ?? null, winner: state === 'post' && +hs > +as },
    away: { id: e.idAwayTeam, name: e.strAwayTeam, logo: e.strAwayTeamBadge || '', score: as ?? null, winner: state === 'post' && +as > +hs },
    round: +e.intRound || 0, season: e.strSeason || '', tsdb: e.idLeague,
    venue: e.strVenue || '', city: e.strCity || '', note: e.intRound ? `الجولة ${e.intRound}` : '',
    tv: e.strTVStation ? [{ name: e.strTVStation, region: '' }] : [], events: [],
  };
}

/* ---------- بطولات من ملف ثابت يحدّثه GitHub Actions (كأس مصر من يلا كورة) ---------- */
function fromStatic(x, league) {
  const side = (s) => {
    const en = enFromAr(s.name);
    return { id: 'y:' + (en || s.name), name: en || s.name, logo: '', logo2: s.logo || '', score: s.score ?? null, winner: false };
  };
  const home = side(x.home), away = side(x.away);
  if (x.state === 'post' && home.score != null && away.score != null) { home.winner = +home.score > +away.score; away.winner = +away.score > +home.score; }
  return {
    id: 'y' + x.id, eid: x.id, src: 'yk', league, date: x.date, state: x.state, completed: x.state === 'post',
    detail: x.state === 'post' ? 'FT' : '', statusName: x.state === 'off' ? (/تأجيل|مؤجل/.test(x.status) ? 'POSTPONED' : 'CANCELED') : '', clock: '',
    home, away, venue: '', city: '', note: x.round || '', tv: x.tv ? [{ name: x.tv, region: '' }] : [], events: [],
  };
}
async function staticLeague(leagueId, ttl = 30 * MIN) {
  const L = LEAGUE_MAP[leagueId];
  return cached(`s:${leagueId}`, ttl, async () => {
    const r = await fetch(L.file, { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return ((await r.json()).matches || []).map(x => fromStatic(x, leagueId));
  });
}

/* ---------- قراءة فورية من المخزن (للبدء السريع قبل وصول الشبكة) ---------- */
export function peekLeagueMonth(leagueId, ym) {
  const L = LEAGUE_MAP[leagueId];
  if (!L) return undefined;
  return cacheStale(L.src === 'tsdb' ? `t3:${leagueId}` : L.src === 'static' ? `s:${leagueId}` : `m:${leagueId}:${ym}`);
}
export const peekTeam = (team) => cacheStale(`ts:${team.src}:${team.id}`);

/* ---------- واجهات عامة ---------- */
const ymNow = () => { const d = new Date(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };

export async function leagueMonth(leagueId, ym /* 202612 */) {
  const L = LEAGUE_MAP[leagueId];
  if (!L) return [];
  if (L.src === 'tsdb') return tsdbLeague(leagueId);
  if (L.src === 'static') return staticLeague(leagueId);
  const cur = ymNow();
  const ttl = ym < cur ? 12 * HOUR : ym === cur ? 10 * MIN : HOUR;
  return cached(`m:${leagueId}:${ym}`, ttl, async () => {
    const d = await getJSON(`${ESPN}${leagueId}/scoreboard?dates=${ym}&limit=500`);
    return (d.events || []).map(e => fromEspn(e, leagueId));
  });
}

// تحديث سريع لمباريات يوم واحد (للمباشر)
export async function leagueDay(leagueId, ymd /* 20261129 */) {
  const L = LEAGUE_MAP[leagueId];
  if (L?.src === 'static') return staticLeague(leagueId, 2 * MIN);
  if (!L || L.src !== 'espn' && L.src) return leagueMonth(leagueId);
  return cached(`d:${leagueId}:${ymd}`, 40e3, async () => {
    const d = await getJSON(`${ESPN}${leagueId}/scoreboard?dates=${ymd}`);
    const list = (d.events || []).map(e => fromEspn(e, leagueId));
    mergeCache(`m:${leagueId}:${ymd.slice(0, 6)}`, list);
    return list;
  }, false);
}

// نتائج جولة جارية من TheSportsDB (طلب واحد لكل مباريات الجولة) كل 3 دقائق
export async function tsdbLive(m) {
  return cached(`d:tsdb:${m.tsdb}:${m.season}:${m.round}`, 2.5 * MIN, async () => {
    const d = await tsdbJSON(`eventsround.php?id=${m.tsdb}&r=${m.round}&s=${encodeURIComponent(m.season)}`, { fresh: 3 * MIN, urgent: true });
    const list = (d.events || []).map(e => fromTsdb(e, m.league));
    mergeCache(`t3:${m.league}`, list);
    return list;
  }, false);
}

// الموسم الحالي للدوري
async function tsdbSeason(L) {
  return cached(`tsn:${L.id}`, 24 * HOUR, async () => {
    const s = (await tsdbJSON(`lookupleague.php?id=${L.tsdb}`)).leagues?.[0]?.strCurrentSeason;
    if (!s) throw new Error('no season');
    return s;
  });
}
// جولة كاملة من الدوري (كل المباريات)
async function tsdbRound(L, season, r, fresh = 0) {
  return cached(`tr3:${L.id}:${season}:${r}`, HOUR, async () =>
    ((await tsdbJSON(`eventsround.php?id=${L.tsdb}&r=${r}&s=${encodeURIComponent(season)}`, { fresh })).events || []).map(e => fromTsdb(e, L.id)));
}

async function tsdbLeague(leagueId) {
  const L = LEAGUE_MAP[leagueId];
  return cached(`t3:${leagueId}`, 30 * MIN, async () => {
    const nextEv = (await tsdbJSON(`eventsnextleague.php?id=${L.tsdb}`, { fresh: 30 * MIN })).events || [];
    // نهاية الموسم أو توقف: لا مباريات قادمة فنعتمد على آخر ما لُعب
    const pastEv = nextEv.length ? [] : (await tsdbJSON(`eventspastleague.php?id=${L.tsdb}`, { fresh: 30 * MIN }).catch(() => ({}))).events || [];
    const base = [...nextEv, ...pastEv].filter(Boolean);
    // الجولة الحالية (بيانات حديثة) ← ثم السابقة والقادمتان
    const cur = +(nextEv[0]?.intRound || 0) || (+(pastEv[0]?.intRound || 0) + 1) || 0;
    const season = base[0]?.strSeason || await tsdbSeason(L).catch(() => '');
    const rounds = [];
    if (cur && season) for (const r of [cur, cur - 1, cur + 1, cur + 2]) if (r >= 1) rounds.push(...await tsdbRound(L, season, r, r === cur ? 30 * MIN : 0).catch(e => { if (r === cur) throw e; return []; }));
    // الأحدث يفوز في dedupe: بيانات «القادمة/السابقة» الطازجة تأتي أخيرًا لتغلب نسخة جولة قديمة من الكاش (مواعيد مؤجلة/معدّلة)
    return dedupe([...rounds, ...base.map(e => fromTsdb(e, leagueId))]);
  });
}

export async function leagueTeams(leagueId) {
  const L = LEAGUE_MAP[leagueId];
  if (!L) return [];
  if (L.src === 'static') {
    const teams = new Map();
    (await staticLeague(leagueId)).forEach(m => [m.home, m.away].forEach(s => { if (!teams.has(s.id)) teams.set(s.id, { id: s.id, name: s.name, logo: s.logo2, src: 'yk', league: leagueId }); }));
    return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
  return cached(`tm:${leagueId}`, 7 * 24 * HOUR, async () => {
    if (L.src === 'tsdb') {
      // كل فرق الدوري من الجولة الأولى للموسم (جولة كاملة) + مباريات الجولات الحالية
      const teams = [];
      const season = await tsdbSeason(L).catch(() => '');
      const r1 = season ? await tsdbRound(L, season, 1).catch(() => []) : [];
      const ms = [...r1, ...await tsdbLeague(leagueId).catch(() => [])];
      ms.forEach(m => [m.home, m.away].forEach(s => { if (s.id && !teams.some(t => t.id === s.id)) teams.push({ id: s.id, name: s.name, logo: s.logo, src: 'tsdb', league: leagueId }); }));
      if (teams.length < 6) { // احتياطي: قائمة البحث الجزئية
        const d = await tsdbJSON(`search_all_teams.php?l=${encodeURIComponent(L.tsdbName || '')}`).catch(() => ({}));
        (d.teams || []).filter(t => t.idLeague === L.tsdb).forEach(t => { if (!teams.some(x => x.id === t.idTeam)) teams.push(tsdbTeam(t, leagueId)); });
      }
      if (!teams.length) throw new Error('no teams');
      return teams.sort((a, b) => a.name.localeCompare(b.name));
    }
    // نقطة /teams لا تسمح بالطلب من المتصفح (CORS) — نجمع الفرق من جدول الترتيب ومباريات الأشهر القريبة
    const teams = new Map();
    const add = (id, name, logo) => { if (id && name && !teams.has(id)) teams.set(id, { id, name, logo: logo || '', src: 'espn', league: leagueId }); };
    const st = await standings(leagueId).catch(() => null);
    (st || []).forEach(g => g.rows.forEach(r => add(r.id, r.name, r.logo)));
    const d = new Date(), ym = (o) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + o, 1)); return x.getUTCFullYear() * 100 + x.getUTCMonth() + 1; };
    const months = teams.size >= 8 ? [] : [0, -1, 1, -2, -3, -4];
    const res = await Promise.allSettled(months.map(o => leagueMonth(leagueId, ym(o))));
    res.forEach(r => (r.value || []).forEach(m => { add(m.home.id, m.home.name, m.home.logo); add(m.away.id, m.away.name, m.away.logo); }));
    if (!teams.size) throw new Error('no teams'); // لا نخزّن قائمة فارغة
    return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name));
  });
}

const tsdbTeam = (t, leagueId) => {
  const known = Object.values(LEAGUE_MAP).find(l => l.tsdb && (l.tsdb === t.idLeague || l.tsdb === t.idLeague2));
  return { id: t.idTeam, name: t.strTeam, logo: t.strBadge || t.strTeamBadge || '', src: 'tsdb', league: known?.id || leagueId };
};

// بحث بالاسم (للدوريات العربية ذات البيانات المحدودة)
export async function searchTeams(q, leagueId) {
  const key = q.trim().toLowerCase();
  if (key.length < 3) return [];
  return cached(`sq:${key}`, 24 * HOUR, async () => {
    const d = await tsdbJSON(`searchteams.php?t=${encodeURIComponent(key)}`);
    return (d.teams || []).filter(t => t.strSport === 'Soccer').map(t => tsdbTeam(t, leagueId));
  });
}

// شعار فريق مفقود: نبحث عنه في TheSportsDB بالاسم ونحفظ النتيجة 30 يومًا (حتى الفشل، كي لا نكرر الطلب)
export async function findLogo(name, match) {
  const key = String(name || '').trim().toLowerCase();
  if (key.length < 2) return '';
  return cached(`lg:${key}`, 30 * 24 * HOUR, async () => {
    const tries = [key, key.replace(/^(fc|sc|ac|as|asc|cs|cd|club|al|el)\s+/i, '').replace(/\s+(fc|sc|sfc)$/i, '')].filter((v, i, a) => v.length > 2 && a.indexOf(v) === i);
    for (const q of tries) {
      const d = await tsdbJSON(`searchteams.php?t=${encodeURIComponent(q)}`); // الفشل لا يُخزَّن فنعيد المحاولة لاحقًا
      const ts = (d?.teams || []).filter(t => t.strSport === 'Soccer' && (t.strBadge || t.strTeamBadge));
      const hit = ts.find(t => match(t.strTeam, name) || (t.strTeamAlternate || '').split(',').some(a => match(a, name)));
      if (hit) return hit.strBadge || hit.strTeamBadge;
      if (ts.length) break; // وُجدت فرق ولا يطابقنا أيّها
    }
    return '';
  });
}

export async function teamSchedule(team, ttl = 20 * MIN) {
  if (team.src === 'yk') return (await staticLeague(team.league)).filter(m => m.home.id === team.id || m.away.id === team.id);
  return cached(`ts:${team.src}:${team.id}`, ttl, async () => {
    if (team.src === 'tsdb') {
      const [n, l] = await Promise.allSettled([tsdbJSON(`eventsnext.php?id=${team.id}`, { fresh: ttl < 20 * MIN && ttl }), tsdbJSON(`eventslast.php?id=${team.id}`, { fresh: ttl < 20 * MIN && ttl })]);
      const evs = [...(n.value?.events || []), ...(l.value?.results || l.value?.events || [])];
      return evs.filter(Boolean).map(e => fromTsdb(e, team.league));
    }
    const base = `${ESPN}${team.league}/teams/${team.id}/schedule`;
    const [f, r] = await Promise.allSettled([getJSON(base + '?fixture=true'), getJSON(base)]);
    const out = [];
    for (const res of [f, r]) for (const e of res.value?.events || []) {
      const lg = e.league?.slug && LEAGUE_MAP[e.league.slug] ? e.league.slug : (e.league?.slug || team.league);
      const m = fromEspn(e, lg);
      if (!LEAGUE_MAP[lg]) m.leagueName = e.league?.name || '';
      out.push(m);
    }
    if (!out.length && f.status === 'rejected') throw f.reason;
    return out;
  });
}

export async function standings(leagueId) {
  const L = LEAGUE_MAP[leagueId];
  if (!L || (L.src && L.src !== 'espn')) return null;
  return cached(`st:${leagueId}`, 30 * MIN, async () => {
    const d = await getJSON(`${ESPN2}${leagueId}/standings`);
    const groups = (d.children || [d]).map(g => ({
      name: g.name || '',
      rows: (g.standings?.entries || []).map(en => {
        const s = Object.fromEntries((en.stats || []).map(x => [x.name, x.displayValue ?? x.value]));
        return { id: en.team.id, name: en.team.displayName, logo: en.team.logos?.[0]?.href || '', rank: +s.rank || 0,
          p: s.gamesPlayed, w: s.wins, d: s.ties, l: s.losses, gd: s.pointDifferential, pts: s.points, note: en.note?.color || '' };
      }).sort((a, b) => a.rank - b.rank),
    })).filter(g => g.rows.length);
    return groups;
  });
}

// يجمع كل الأحداث وينظّفها من التكرار
export function dedupe(list) {
  const m = new Map();
  // الأحدث في القائمة يفوز (نضع بيانات المباشر في النهاية)، مع الإبقاء على الأهداف إن غابت
  for (const x of list) {
    const p = m.get(x.id);
    if (!p) { m.set(x.id, x); continue; }
    const rank = s => ({ pre: 0, off: 0, in: 1, post: 2 }[s] ?? 0);
    const newer = rank(x.state) >= rank(p.state) ? x : p;
    const other = newer === x ? p : x;
    m.set(x.id, { ...newer, events: newer.events.length ? newer.events : other.events, tv: newer.tv.length ? newer.tv : other.tv });
  }
  return [...m.values()].sort((a, b) => new Date(a.date) - new Date(b.date));
}
