import { REGIONS, LEAGUES, LEAGUE_MAP, DEFAULT_LEAGUES, THEMES, TIMEZONES, TEAM_AR, teamName, addNames } from './catalog.js';
import * as api from './api.js';
import * as store from './store.js';
import * as notify from './notify.js';
import * as sync from './sync.js';
import { LEAGUE_INFO } from './leagueinfo.js';

export const VERSION = '1.9.1';

/* ======================= أدوات ======================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = () => store.get();
const tz = () => (S().tz === 'auto' ? undefined : S().tz);
const loc = () => (S().digits === 'latn' ? 'ar-EG-u-nu-latn' : 'ar-EG');
const num = (n) => (n == null || n === '' ? '' : new Intl.NumberFormat(loc()).format(n));
const fmt = (d, o) => new Intl.DateTimeFormat(loc(), { timeZone: tz(), ...o }).format(new Date(d));
const timeOf = (d) => fmt(d, { hour: 'numeric', minute: '2-digit' });
const ymdOf = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
const ymdUTC = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (ymd, n) => ymdUTC(new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5));
const ymOf = (ymd) => +ymd.slice(0, 7).replace('-', '');
const today = () => ymdOf(Date.now());
const dayLabel = (ymd) => {
  const t = today();
  if (ymd === t) return 'اليوم';
  if (ymd === addDays(t, 1)) return 'غدًا';
  if (ymd === addDays(t, -1)) return 'أمس';
  return new Intl.DateTimeFormat(loc(), { timeZone: 'UTC', weekday: 'long' }).format(new Date(ymd + 'T12:00:00Z'));
};
const dayNum = (ymd) => new Intl.DateTimeFormat(loc(), { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(ymd + 'T12:00:00Z'));
// لون اليوم: اليوم بلون التطبيق، والمستقبل بتدرّج أخضر، والماضي بتدرّج بنفسجي — يخفت كلما ابتعد اليوم
const dayOffset = (ymd) => Math.round((Date.parse(ymd + 'T12:00:00Z') - Date.parse(today() + 'T12:00:00Z')) / 864e5);
function dayStyle(ymd) {
  const o = dayOffset(ymd);
  if (o === 0) return '--dc:var(--accent);--dk:var(--accent-ink);--dp:22%';
  const n = Math.min(Math.abs(o), 7);
  const hue = o > 0 ? 150 : 265;                 // أخضر للقادم، بنفسجي للماضي
  const light = 42 + n * 3, sat = 72 - n * 5;     // الأقرب أعمق لونًا
  return `--dc:hsl(${hue} ${sat}% ${light}%);--dk:#fff;--dp:${Math.max(6, 24 - n * 3)}%`;
}
const fullDate = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function flagOf(f = '') {
  const cps = [...f].map(c => c.codePointAt(0));
  let code = '';
  if (cps.length === 2 && cps.every(c => c >= 0x1F1E6 && c <= 0x1F1FF)) code = cps.map(c => String.fromCharCode(c - 0x1F1E6 + 97)).join('');
  else if (cps[0] === 0x1F3F4 && cps.length > 3) { const t = cps.slice(1, -1).map(c => String.fromCharCode(c - 0xE0000)).join(''); code = t.slice(0, 2) + '-' + t.slice(2); }
  return code ? `<img class="flagimg" src="https://flagcdn.com/w40/${code}.png" alt="" loading="lazy">` : f;
}

function logo(url, size = 64) {
  if (!url) return '';
  const m = url.match(/^https:\/\/a\.espncdn\.com(\/i\/.+\.png)$/);
  if (m) return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${size}&h=${size}`;
  if (/thesportsdb\.com\/images/.test(url) && !/\/(tiny|small)$/.test(url)) return url + '/tiny';
  return url;
}
function teamLogo(t, size = 64, cls = 'tlogo') {
  const initial = esc((teamName(t.name) || '?').trim().charAt(0));
  const url = t.logo || logoFor(t.name) || t.logo2;
  if (!url && t.name) wantLogo(t.name);
  return `<span class="${cls}" data-n="${esc(norm(t.name))}" data-s="${size}">${url ? `<img src="${esc(logo(url, size))}" alt="" loading="lazy" onerror="this.remove()">` : ''}<i>${initial}</i></span>`;
}

/* ---------- الشعارات المفقودة ---------- */
// نتعلم الشعار من أي مصدر ظهر فيه الفريق (ESPN أو TheSportsDB أو فرقي)، ثم نبحث عن الباقي بالاسم
const LOGOS = new Map();
const learnLogo = (name, url) => { const k = norm(name); if (k && url && !LOGOS.has(k)) LOGOS.set(k, url); };
const logoFor = (name) => LOGOS.get(norm(name)) || '';
const missing = new Map(); // norm → الاسم الأصلي
const triedLogo = new Set();
let logoTimer;
function wantLogo(name) {
  const k = norm(name); if (!k || triedLogo.has(k)) return;
  missing.set(k, name);
  clearTimeout(logoTimer); logoTimer = setTimeout(fillLogos, 1200);
}
async function fillLogos() {
  // البحث المباشر لفرقي المفضلة فقط (الباقي من ملف data/logos.json) — TheSportsDB محدود الطلبات
  const mineSet = followedNames();
  for (const k of missing.keys()) if (!mineSet.has(k)) missing.delete(k);
  const queue = [...missing.entries()].slice(0, 6);
  for (const [k, name] of queue) {
    missing.delete(k); triedLogo.add(k);
    const url = await api.findLogo(name, sameTeam).catch(() => { triedLogo.delete(k); return ''; });
    if (!url) continue;
    learnLogo(name, url);
    document.querySelectorAll(`.tlogo[data-n="${CSS.escape(k)}"]`).forEach(el => {
      if (el.querySelector('img')) return;
      el.insertAdjacentHTML('afterbegin', `<img src="${esc(logo(url, +el.dataset.s || 64))}" alt="" onerror="this.remove()">`);
    });
  }
  if (missing.size) { clearTimeout(logoTimer); logoTimer = setTimeout(fillLogos, 1500); }
}

const toastEl = () => $('#toast');
let toastT;
function toast(msg, ms = 2600) {
  const el = toastEl(); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}

/* ======================= مخزن المباريات ======================= */
const DB = new Map();
// مطابقة الفرق بين المصدرين بالاسم (المعرّفات تختلف بين ESPN و TheSportsDB)
const STOP = new Set(['fc', 'sc', 'cf', 'ac', 'cd', 'cs', 'as', 'us', 'rc', 'sd', 'ud', 'afc', 'club', 'sporting', 'al', 'el', 'de', 'the']);
const WORDS = new Map();
const words = (n = '') => {
  let w = WORDS.get(n);
  if (!w) {
    w = n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(x => x && !STOP.has(x));
    WORDS.set(n, w);
  }
  return w;
};
const norm = (n) => words(n).join(' ');
// نفس الفريق؟ تطابق تام أو تشابه كبير في الكلمات ("CD Primeiro de Agosto" = "Primeiro de Agosto")
function sameTeam(a, b) {
  const A = words(a), B = words(b);
  if (!A.length || !B.length) return false;
  if (A.join(' ') === B.join(' ')) return true;
  const common = A.filter(w => B.includes(w)).length;
  return common / Math.min(A.length, B.length) >= 0.75;
}
const sharesWord = (a, b) => { const B = words(b); return words(a).some(w => B.includes(w)); };
const tOf = (m) => (m._t ??= Date.parse(m.date));
// نفس المباراة مكررة (من مصدرين، أو بمعرّفين مختلفين):
// - نفس الفريقين (ولو انعكس صاحب الأرض) بفارق أقل من 6 ساعات
// - أو فريق مطابق تمامًا والخصم مكتوب بشكل مختلف ("ASKO Kara" / "ASC Kara") بفارق أقل من 3 ساعات — الفريق لا يلعب مباراتين معًا
function sameMatch(a, b) {
  if (a.id === b.id) return false;
  const dt = Math.abs(tOf(a) - tOf(b));
  if (dt >= 6 * 3600e3) return false;
  const H = sameTeam(a.home.name, b.home.name), A = sameTeam(a.away.name, b.away.name);
  if (H && A) return true;
  if (sameTeam(a.home.name, b.away.name) && sameTeam(a.away.name, b.home.name)) return true;
  if (dt >= 3 * 3600e3) return false;
  const sameLg = a.league === b.league;
  return (H && (sameLg || sharesWord(a.away.name, b.away.name))) || (A && (sameLg || sharesWord(a.home.name, b.home.name)));
}
// أي النسختين نُبقي: ESPN أغنى بالبيانات، ومن نفس المصدر الأحدث وصولًا
const keepOld = (o, m) => o.src !== m.src && o.src === 'espn';
function addMatches(list) {
  if (!list?.length) return;
  for (const m of api.dedupe([...list.map(x => DB.get(x.id)).filter(Boolean), ...list])) {
    learnLogo(m.home.name, m.home.logo); learnLogo(m.away.name, m.away.logo);
    let skip = false;
    for (const [id, o] of DB) {
      if (id === m.id || Math.abs(tOf(o) - tOf(m)) >= 6 * 3600e3 || !sameMatch(o, m)) continue;
      if (keepOld(o, m)) { skip = true; break; }
      DB.delete(id);
    }
    if (!skip) DB.set(m.id, m);
  }
}
// المواعيد تقتصر على البطولات التي اختارها المستخدم في «بطولاتي»
const activeLeagues = () => S().leagues.filter(id => LEAGUE_MAP[id]);
const inMyLeagues = (m) => S().leagues.includes(m.league);
// تنبيهات فرقي تقتصر على البطولات المختارة (التذكير اليدوي بمباراة معيّنة يعمل دائمًا)
const notifies = (m) => inMyLeagues(m) && isMine(m);
// بدأ موعدها ولم تصل حالتها من المصدر بعد (الدوري المصري وكأس مصر بلا بث مباشر للنتائج)
const LIVE_SPAN = 135 * 60e3;
const awaiting = (m) => m.state === 'pre' && Date.now() >= tOf(m);
const isLive = (m) => m.state === 'in' || (awaiting(m) && Date.now() - tOf(m) < LIVE_SPAN);
// ESPN يقسّم الأيام بتوقيت نيويورك، فمباراة بعد منتصف الليل تتبع اليوم السابق عنده
const espnDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d)).replace(/-/g, '');
let mineNames = { sig: '', set: new Set() };
function followedNames() {
  const sig = Object.keys(S().teams).join();
  if (mineNames.sig !== sig) mineNames = { sig, set: new Set(Object.values(S().teams).map(t => norm(t.name))) };
  return mineNames.set;
}
const isTeamMine = (m, side) => store.isFollowedTeam(m.src, m[side].id) || followedNames().has(norm(m[side].name));
const isMine = (m) => isTeamMine(m, 'home') || isTeamMine(m, 'away');

const loadedMonths = new Map(); // المفتاح ← وقت التحميل
const errors = new Set();
const monthsFor = (ymds) => { const months = new Set(); ymds.forEach(d => [-1, 0, 1].forEach(o => months.add(ymOf(addDays(d, o))))); return months; };
// عرض فوري من آخر بيانات محفوظة على الجهاز، ثم تحديثها من الشبكة
function primeDates(ymds) {
  for (const lg of activeLeagues()) for (const ym of monthsFor(ymds)) { const v = api.peekLeagueMonth(lg, ym); if (v) addMatches(v); }
  for (const t of Object.values(S().teams)) { const v = api.peekTeam(t); if (v) addMatches(v); }
}
async function ensureDates(ymds, onEach) {
  const months = monthsFor(ymds);
  const jobs = [];
  for (const lg of activeLeagues()) for (const ym of months) {
    const k = lg + ':' + ym;
    if (Date.now() - (loadedMonths.get(k) || 0) < 10 * 60e3 && LEAGUE_MAP[lg].src && LEAGUE_MAP[lg].src !== 'espn') continue;
    jobs.push(api.leagueMonth(lg, ym).then(r => { loadedMonths.set(k, Date.now()); errors.delete(lg); addMatches(r); onEach?.(); }).catch(() => errors.add(lg)));
  }
  await Promise.all(jobs);
}
Object.values(S().teams).forEach(t => learnLogo(t.name, t.logo));
async function ensureTeams() {
  await Promise.all(Object.values(S().teams).map(t => api.teamSchedule(t).then(addMatches).catch(() => {})));
}

/* ======================= الحالة والتوجيه ======================= */
const ui = { date: today(), filter: 'all', leagueTab: 'fixtures', teamTab: 'next', loading: false };

function route() {
  const [, view = 'matches', ...args] = (location.hash || '#/matches').split('/');
  return { view, args: args.map(decodeURIComponent) };
}
/* زر الرجوع في الهاتف: سجل التنقل دائمًا مدخلان [حارس][الصفحة الحالية].
   الرجوع يصل إلى الحارس فلا يخرج من التطبيق: يغلق النافذة المفتوحة، أو يعود للصفحة الرئيسية. */
const HOME = '#/matches';
let curHash = location.hash || HOME;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushTop = () => { if (!history.state?.top) history.pushState({ top: 1 }, '', curHash); };
function onRoute() { ui.sorting = null; closeSheet(); render(); window.scrollTo(0, 0); }
function go(h) { curHash = h; history.replaceState(history.state, '', h); onRoute(); }
function initBack() {
  if (!history.state?.top) { history.replaceState({ guard: 1 }, ''); pushTop(); }
  document.addEventListener('pointerup', pushTop, true);
}
window.addEventListener('popstate', (e) => {
  if (!e.state?.guard) return;
  if ($('#onboard.open')) { pushTop(); if (obStep > 0) { obStep--; drawOnboarding(); } return; }
  if ($('#sheet.open')) { pushTop(); closeSheet(); return; }
  const atHome = curHash.startsWith(HOME) && ui.date === today() && ui.filter === 'all';
  if (!atHome) { curHash = HOME; ui.date = today(); ui.filter = 'all'; pushTop(); onRoute(); return; }
  window.scrollTo(0, 0);
  if (standalone()) return pushTop();
  // داخل تبويب متصفح: ضغطة ثانية خلال ثانيتين تغادر الصفحة
  toast('اضغط رجوع مرة أخرى للخروج', 2000); setTimeout(pushTop, 2000);
});
window.addEventListener('hashchange', () => {
  if ((location.hash || HOME) === curHash || history.state?.guard) return;
  curHash = location.hash || HOME; history.replaceState({ top: 1 }, ''); onRoute();
});

function setActiveNav(view) {
  const map = { team: 'teams', league: 'leagues' };
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (map[view] || view)));
}

async function render() {
  const { view, args } = route();
  setActiveNav(view);
  const el = $('#view');
  el.removeAttribute('style'); el.classList.remove('dayview');
  const titles = { matches: 'المباريات', teams: 'فرقي', leagues: 'البطولات', settings: 'الإعدادات', team: 'الفريق', league: 'البطولة' };
  $('#pageTitle').textContent = titles[view] || 'هدف';
  if (view === 'matches') return renderMatches(el);
  if (view === 'teams') return renderTeams(el);
  if (view === 'team') return renderTeam(el, args);
  if (view === 'leagues') return renderLeagues(el);
  if (view === 'league') return renderLeague(el, args[0]);
  if (view === 'settings') return renderSettings(el);
  go(HOME);
}

/* ======================= بطاقة المباراة ======================= */
function statusHTML(m) {
  if (m.state === 'in') {
    const ht = /HALFTIME|HALF_TIME/.test(m.statusName) || m.detail === 'HT';
    return `<span class="live-dot"></span><b class="clock">${ht ? 'استراحة' : esc(m.clock || { '1H': 'الشوط الأول', '2H': 'الشوط الثاني', ET: 'وقت إضافي', P: 'ركلات الترجيح' }[m.detail] || m.detail || 'مباشر')}</b>`;
  }
  if (m.state === 'post') return `<span class="st">${/PEN|SHOOTOUT/.test(m.statusName) ? 'انتهت بركلات الترجيح' : /AET|EXTRA/.test(m.statusName) ? 'بعد التمديد' : 'انتهت'}</span>`;
  if (m.state === 'off') return `<span class="st warn">${/POSTP/.test(m.statusName) ? 'مؤجلة' : 'ملغاة'}</span>`;
  if (awaiting(m)) return isLive(m) ? '<span class="live-dot"></span><b class="clock">بدأت · بانتظار النتيجة</b>' : '<span class="st">بانتظار النتيجة</span>';
  return `<span class="st">${dayLabel(ymdOf(m.date)) === 'اليوم' ? 'اليوم' : esc(dayNum(ymdOf(m.date)))}</span>`;
}

function centerHTML(m) {
  if (m.state === 'in' || m.state === 'post') {
    const pens = m.home.pens != null && m.away.pens != null ? `<small class="pens">(${num(m.home.pens)} - ${num(m.away.pens)})</small>` : '';
    return `<div class="score"><span class="${m.home.winner ? 'w' : ''}">${num(m.home.score ?? 0)}</span><em>-</em><span class="${m.away.winner ? 'w' : ''}">${num(m.away.score ?? 0)}</span></div>${pens}`;
  }
  return `<div class="ko">${esc(timeOf(m.date))}</div>`;
}

function channelsShort(m) {
  const ar = LEAGUE_MAP[m.league]?.tv || [];
  const list = [...ar, ...m.tv.map(t => t.name)].filter((v, i, a) => a.indexOf(v) === i);
  return list.length ? `<span class="tv">📺 ${esc(list.slice(0, 2).join(' · '))}${list.length > 2 ? ' +' + num(list.length - 2) : ''}</span>` : '';
}

function matchCard(m, { showLeague = false, showDate = false } = {}) {
  const mine = isMine(m);
  const rem = !!S().reminders[m.id];
  const L = leagueOf(m);
  return `<article class="match s-${m.state}${mine ? ' mine' : ''}" data-act="match" data-id="${m.id}" tabindex="0">
    <div class="side home">${teamLogo(m.home)}<span class="tn${m.home.winner ? ' w' : ''}">${esc(teamName(m.home.name))}</span>${isTeamMine(m, 'home') ? '<b class="star">★</b>' : ''}</div>
    <div class="mid">${centerHTML(m)}<div class="status">${statusHTML(m)}</div></div>
    <div class="side away">${teamLogo(m.away)}<span class="tn${m.away.winner ? ' w' : ''}">${esc(teamName(m.away.name))}</span>${isTeamMine(m, 'away') ? '<b class="star">★</b>' : ''}</div>
    <div class="meta">
      ${showLeague && L ? `<span class="lg">${flagOf(L.flag)} ${esc(L.name)}</span>` : ''}
      ${showDate ? `<span>${esc(fmt(m.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</span>` : ''}
      ${channelsShort(m)}
      ${m.state === 'pre' && !awaiting(m) ? `<button class="bell${rem || (mine && inMyLeagues(m) && S().notify.enabled) ? ' on' : ''}" data-act="bell" data-id="${m.id}" aria-label="تذكير">${rem || (mine && inMyLeagues(m) && S().notify.enabled) ? '🔔' : '🔕'}</button>` : ''}
    </div>
  </article>`;
}

function leagueHeader(id, count, name = '') {
  const L = LEAGUE_MAP[id];
  if (!L) return `<div class="lghead plain"><span class="flag">🏆</span><span>${esc(name || 'بطولات أخرى')}</span><small>${num(count)}</small></div>`;
  return `<a class="lghead" href="#/league/${encodeURIComponent(id)}"><span class="flag">${flagOf(L.flag)}</span><span>${esc(L.name)}</span><small>${num(count)}</small><span class="chev">‹</span></a>`;
}

const leagueOf = (m) => LEAGUE_MAP[m.league] || (m.leagueName ? { id: null, name: m.leagueName, flag: '🏆' } : null);

const skeleton = (n = 4) => `<div class="skel-list">${'<div class="skel"></div>'.repeat(n)}</div>`;

/* ======================= صفحة المباريات ======================= */
async function renderMatches(el) {
  if (!activeLeagues().length) {
    el.innerHTML = emptyState('🏟️', 'لم تختر أي بطولة بعد', 'اختر البطولات والفرق التي تتابعها لتظهر مبارياتها هنا.', '<button class="btn primary" data-act="onboard">ابدأ الاختيار</button>');
    return;
  }
  const days = []; for (let i = -3; i <= 7; i++) days.push(addDays(today(), i));
  primeDates([ui.date]);
  const draw = () => {
    const all = [...DB.values()].filter(m => inMyLeagues(m) && ymdOf(m.date) === ui.date);
    const live = all.filter(isLive);
    let list = ui.filter === 'mine' ? all.filter(isMine) : ui.filter === 'live' ? live : all;
    const mine = list.filter(isMine);
    // البطولات بترتيب أهميتها عند المستخدم، ثم ترتيب الكتالوج
    const myL = S().leagues, cat = LEAGUES.map(l => l.id);
    const lgRank = (id) => { const i = myL.indexOf(id); if (i >= 0) return i; const j = cat.indexOf(id); return j >= 0 ? 1000 + j : 9999; };
    const groups = {};
    const showFeatured = mine.length && ui.filter === 'all';
    list.filter(m => !(showFeatured && isMine(m))).forEach(m => (groups[m.league] ||= []).push(m));
    const keys = Object.keys(groups).sort((a, b) => lgRank(a) - lgRank(b));
    // مباريات فرقي: الفريق الأهم أولًا ثم حسب الموعد
    mine.sort((a, b) => teamRank(a) - teamRank(b) || tOf(a) - tOf(b));
    el.setAttribute('style', dayStyle(ui.date)); el.classList.add('dayview');
    el.innerHTML = `
      <div class="datebar" role="tablist">
        ${days.map(d => `<button class="day tinted${d === ui.date ? ' active' : ''}${d === today() ? ' today' : ''}${d < today() ? ' past' : ''}" style="${dayStyle(d)}" data-act="day" data-d="${d}"><b>${esc(dayLabel(d))}</b><small>${esc(dayNum(d))}</small></button>`).join('')}
        <label class="day pick" title="اختر تاريخًا">📅<input type="date" data-act="pickdate" value="${ui.date}"></label>
      </div>
      <div class="chips">
        <button class="chip${ui.filter === 'all' ? ' on' : ''}" data-act="filter" data-f="all">الكل <small>${num(all.length)}</small></button>
        <button class="chip${ui.filter === 'mine' ? ' on' : ''}" data-act="filter" data-f="mine">★ فرقي <small>${num(all.filter(isMine).length)}</small></button>
        <button class="chip live${ui.filter === 'live' ? ' on' : ''}" data-act="filter" data-f="live"><span class="live-dot"></span> مباشر <small>${num(live.length)}</small></button>
      </div>
      ${notifyBanner()}
      <div class="daytitle" style="${dayStyle(ui.date)}"><span class="dtag">${esc(dayLabel(ui.date))}</span>${esc(fullDate(ui.date + 'T12:00:00Z'))}${ui.loading && list.length ? ' <span class="upd">· جارٍ التحديث…</span>' : ''}</div>
      ${showFeatured ? `<section class="group featured"><div class="lghead plain"><span class="flag">★</span><span>مباريات فرقك</span><small>${num(mine.length)}</small></div>${mine.map(m => matchCard(m, { showLeague: true })).join('')}</section>` : ''}
      ${keys.map(k => `<section class="group">${leagueHeader(k, groups[k].length, groups[k][0].leagueName)}${groups[k].map(m => matchCard(m)).join('')}</section>`).join('')}
      ${!list.length && !ui.loading ? emptyState(ui.filter === 'live' ? '📡' : '📭', ui.filter === 'live' ? 'لا توجد مباريات مباشرة الآن' : 'لا توجد مباريات في هذا اليوم', 'ضمن بطولاتك المختارة.', '<a class="btn" href="#/leagues">إضافة بطولات</a>') : ''}
      ${ui.loading && !list.length ? skeleton() : ''}
      ${errors.size ? `<p class="err">تعذّر تحميل بعض البطولات (${esc([...errors].map(e => LEAGUE_MAP[e]?.name).join('، '))}). تحقق من الاتصال ثم اسحب للتحديث.</p>` : ''}`;
    el.querySelector('.day.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  ui.loading = true;
  draw(); renderSide();
  // نعرض كل بطولة فور وصولها بدل انتظار أبطأ مصدر
  const date = ui.date; let pend;
  const progress = () => { if (pend) return; pend = setTimeout(() => { pend = null; if (route().view === 'matches' && ui.date === date && !$('#sheet.open')) { draw(); renderSide(); } }, 250); };
  await ensureDates([ui.date], progress);
  clearTimeout(pend);
  ui.loading = false;
  if (route().view === 'matches') draw();
  renderSide();
}

// دعوة لتفعيل تنبيهات الفرق المفضلة (تظهر فقط لمن يتابع فرقًا ولم يفعّلها)
function notifyBanner() {
  const p = notify.permission();
  if (!Object.keys(S().teams).length || (S().notify.enabled && p === 'granted') || p === 'denied' || p === 'unsupported' || ui.hideBanner) return '';
  return `<div class="nbanner"><span>🔔</span><div><b>تنبيهات فرقك المفضلة</b><small>قبل المباراة، وعند انطلاقها، وبالنتيجة النهائية، وملخص مباريات اليوم — ضمن بطولاتك المختارة.</small></div>
    <button class="btn primary" data-act="enablenotify">تفعيل</button><button class="x" data-act="hidebanner" aria-label="إخفاء">✕</button></div>`;
}

/* ======================= فرقي ======================= */
function teamRank(m) {
  const ts = store.orderedTeams();
  for (let i = 0; i < ts.length; i++) if (sideOf(m, ts[i])) return i;
  return 9999;
}
const sideOf = (m, t) => (m.src === t.src && m.home.id === t.id) || sameTeam(m.home.name, t.name) ? 'home'
  : (m.src === t.src && m.away.id === t.id) || sameTeam(m.away.name, t.name) ? 'away' : null;
function teamSummary(t) {
  const ms = [...DB.values()].filter(m => sideOf(m, t));
  const next = ms.filter(m => m.state === 'pre' || m.state === 'in').sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  const last = ms.filter(m => m.state === 'post').sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  return { next, last, ms };
}
function resultBadge(m, t) {
  const home = sideOf(m, t) === 'home';
  const a = +(home ? m.home.score : m.away.score), b = +(home ? m.away.score : m.home.score);
  const r = a > b || (a === b && (home ? m.home.winner : m.away.winner)) ? ['w', 'فوز'] : a < b || (a === b && (home ? m.away.winner : m.home.winner)) ? ['l', 'خسارة'] : ['d', 'تعادل'];
  return `<b class="res ${r[0]}">${r[1]}</b>`;
}

async function renderTeams(el) {
  const teams = store.orderedTeams();
  if (!teams.length) {
    el.innerHTML = emptyState('⭐', 'لا تتابع أي فريق بعد', 'أضف فرقك المفضلة ومنتخبك لتصلك مواعيد مبارياتهم وتنبيهاتهم.', '<button class="btn primary" data-act="addteams">+ إضافة فرق</button>');
    return;
  }
  if (ui.sorting === 'teams') { el.innerHTML = sortList('teams'); return; }
  primeDates([today()]);
  const draw = () => {
    el.innerHTML = `<div class="toolbar">${teams.length > 1 ? '<button class="btn" data-act="sortmode" data-k="teams">↕ رتّب حسب الأهمية</button>' : ''}<button class="btn primary" data-act="addteams">+ إضافة فرق</button></div>
    <div class="team-grid">${teams.map(t => {
      const { next, last } = teamSummary(t);
      const L = LEAGUE_MAP[t.league];
      return `<a class="team-card" href="#/team/${t.src}/${encodeURIComponent(t.id)}/${encodeURIComponent(t.league)}">
        <div class="tc-head">${teamLogo(t, 96, 'tlogo lg')}<div><h3>${esc(teamName(t.name))}</h3><small>${L ? flagOf(L.flag) + ' ' + esc(L.name) : ''}</small></div></div>
        <div class="tc-row"><span class="lbl">المباراة القادمة</span>${next ? `<span>${esc(fmt(next.date, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${esc(timeOf(next.date))}</span><span class="vs">ضد ${esc(teamName((sideOf(next, t) === 'home' ? next.away : next.home).name))}</span>` : '<span class="muted">—</span>'}</div>
        <div class="tc-row"><span class="lbl">آخر نتيجة</span>${last ? `<span>${resultBadge(last, t)} ${num(last.home.score)} - ${num(last.away.score)}</span><span class="vs">ضد ${esc(teamName((sideOf(last, t) === 'home' ? last.away : last.home).name))}</span>` : '<span class="muted">—</span>'}</div>
      </a>`;
    }).join('')}</div>`;
  };
  draw();
  await ensureTeams();
  if (route().view === 'teams') draw();
}

async function renderTeam(el, [src, id, league]) {
  const t = S().teams[`${src}:${id}`] || { src, id, league, name: '', logo: '' };
  el.innerHTML = skeleton(5);
  let list = [];
  try { list = await api.teamSchedule(t); addMatches(list); } catch { }
  if (!t.name) { const f = list.find(m => m.home.id === id || m.away.id === id); if (f) { const s = f.home.id === id ? f.home : f.away; t.name = s.name; t.logo = s.logo; } }
  const ms = [...DB.values()].filter(m => sideOf(m, t));
  const followed = !!S().teams[`${src}:${id}`];
  const next = ms.filter(m => m.state !== 'post').sort((a, b) => new Date(a.date) - new Date(b.date));
  const past = ms.filter(m => m.state === 'post').sort((a, b) => new Date(b.date) - new Date(a.date));
  const cur = ui.teamTab === 'next' ? next : past;
  $('#pageTitle').textContent = teamName(t.name) || 'الفريق';
  el.innerHTML = `<div class="hero">${teamLogo(t, 128, 'tlogo xl')}<div><h2>${esc(teamName(t.name))}</h2><small>${esc(LEAGUE_MAP[league]?.name || '')}</small></div>
      <button class="btn ${followed ? '' : 'primary'}" data-act="followteam" data-src="${src}" data-id="${esc(id)}" data-league="${esc(league)}" data-name="${esc(t.name)}" data-logo="${esc(t.logo)}">${followed ? '✓ أتابعه' : '+ متابعة'}</button></div>
    <div class="tabs"><button class="${ui.teamTab === 'next' ? 'on' : ''}" data-act="teamtab" data-t="next">القادمة (${num(next.length)})</button><button class="${ui.teamTab === 'past' ? 'on' : ''}" data-act="teamtab" data-t="past">النتائج (${num(past.length)})</button></div>
    ${cur.length ? cur.map(m => matchCard(m, { showLeague: true, showDate: true })).join('') : emptyState('📭', 'لا توجد مباريات', ui.teamTab === 'next' ? 'لم تُعلن مواعيد قادمة بعد.' : 'لا توجد نتائج متاحة.')}
    ${src === 'tsdb' ? '<p class="note">ملاحظة: بيانات هذا الدوري من مصدر مجاني محدود، وقد لا تظهر كل المباريات.</p>' : ''}`;
}

/* ======================= ترتيب الفرق والبطولات حسب الأهمية ======================= */
function sortList(kind) {
  const isT = kind === 'teams';
  const items = isT ? store.orderedTeams().map(t => ({ key: store.teamKey(t), name: teamName(t.name), icon: teamLogo(t, 64, 'tlogo sm'), sub: LEAGUE_MAP[t.league]?.name || '' }))
    : S().leagues.map(id => LEAGUE_MAP[id]).filter(Boolean).map(L => ({ key: L.id, name: L.name, icon: `<span class="flag">${flagOf(L.flag)}</span>`, sub: REGIONS.find(r => r.id === L.region)?.name || '' }));
  const n = items.length;
  return `<section class="card sortbox"><div class="sort-head"><div><h3>${isT ? '⭐ رتّب فرقك' : '🏆 رتّب بطولاتك'} حسب الأهمية</h3>
      <p class="muted small">الأعلى يظهر أولًا في صفحة المباريات${isT ? ' وفي «مباريات فرقك»' : ''}. استخدم الأسهم${matchMedia('(pointer:fine)').matches ? ' أو اسحب العنصر وأفلته' : ''}، ويمكنك التغيير في أي وقت.</p></div>
      <button class="btn primary" data-act="sortdone">✓ تم</button></div>
    <ol class="sortlist" data-kind="${kind}">${items.map((x, i) => `<li draggable="true" data-key="${esc(x.key)}">
      <b class="rank">${num(i + 1)}</b>${x.icon}<div class="nm"><span>${esc(x.name)}</span><small>${esc(x.sub)}</small></div>
      <div class="mv"><button data-act="move" data-kind="${kind}" data-key="${esc(x.key)}" data-d="top" ${i === 0 ? 'disabled' : ''} aria-label="إلى الأعلى" title="إلى الأعلى">⤒</button>
      <button data-act="move" data-kind="${kind}" data-key="${esc(x.key)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="أعلى" title="أعلى">▲</button>
      <button data-act="move" data-kind="${kind}" data-key="${esc(x.key)}" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="أسفل" title="أسفل">▼</button></div></li>`).join('')}</ol></section>`;
}
function moveItem(kind, key, d, to) {
  if (kind === 'teams') store.moveTeam(key, d, to); else store.moveLeague(key, d, to);
  const y = window.scrollY; render(); window.scrollTo(0, y);
}
// السحب والإفلات (للحاسب)
let dragKey = null;
document.addEventListener('dragstart', (ev) => { const li = ev.target.closest?.('.sortlist li'); if (!li) return; dragKey = li.dataset.key; li.classList.add('dragging'); ev.dataTransfer.effectAllowed = 'move'; });
document.addEventListener('dragend', (ev) => { ev.target.closest?.('.sortlist li')?.classList.remove('dragging'); document.querySelectorAll('.sortlist li.over').forEach(x => x.classList.remove('over')); });
document.addEventListener('dragover', (ev) => { const li = ev.target.closest?.('.sortlist li'); if (!li || !dragKey) return; ev.preventDefault(); document.querySelectorAll('.sortlist li.over').forEach(x => x !== li && x.classList.remove('over')); li.classList.add('over'); });
document.addEventListener('drop', (ev) => {
  const li = ev.target.closest?.('.sortlist li'); if (!li || !dragKey) return; ev.preventDefault();
  const list = li.parentElement, keys = [...list.children].map(x => x.dataset.key);
  const to = keys.indexOf(li.dataset.key), k = dragKey; dragKey = null;
  if (to >= 0 && k !== li.dataset.key) moveItem(list.dataset.kind, k, 0, to);
});

/* ======================= البطولات ======================= */
function renderLeagues(el) {
  const mine = S().leagues;
  el.innerHTML = `
    ${ui.sorting === 'leagues' ? sortList('leagues') : ''}
    ${mine.length && ui.sorting !== 'leagues' ? `<div class="sec-row"><h3 class="sec">بطولاتي</h3>${mine.length > 1 ? '<button class="btn" data-act="sortmode" data-k="leagues">↕ رتّب حسب الأهمية</button>' : ''}</div><div class="lg-grid">${mine.map(id => LEAGUE_MAP[id]).filter(Boolean).map(L => `<a class="lg-card on" href="#/league/${encodeURIComponent(L.id)}"><span class="flag">${flagOf(L.flag)}</span><span>${esc(L.name)}</span></a>`).join('')}</div>` : ''}
    <h3 class="sec">استكشف واختر</h3>
    <input class="search" type="search" placeholder="ابحث عن بطولة…" data-act="lgsearch">
    <div id="lgList">${leagueChooser()}</div>`;
}
function leagueChooser(q = '') {
  const mine = S().leagues;
  return REGIONS.map(r => {
    const ls = LEAGUES.filter(l => l.region === r.id && (!q || l.name.includes(q) || l.id.includes(q.toLowerCase())));
    if (!ls.length) return '';
    return `<details class="region" ${q || r.id === 'arab' || r.id === 'europe' ? 'open' : ''}><summary>${flagOf(r.icon)} ${esc(r.name)} <small>${num(ls.filter(l => mine.includes(l.id)).length)}/${num(ls.length)}</small></summary>
      <div class="pick-grid">${ls.map(l => `<button class="pick${mine.includes(l.id) ? ' on' : ''}" data-act="togglelg" data-id="${l.id}"><span class="flag">${flagOf(l.flag)}</span><span>${esc(l.name)}</span>${l.type === 'nations' ? '<small class="tag">منتخبات</small>' : ''}<b class="ck">✓</b></button>`).join('')}</div></details>`;
  }).join('');
}

async function renderLeague(el, id) {
  const L = LEAGUE_MAP[id];
  if (!L) { go('#/leagues'); return; }
  $('#pageTitle').textContent = L.name;
  const followed = S().leagues.includes(id);
  const tabs = [['fixtures', 'المباريات'], ['results', 'النتائج'], ...(L.src && L.src !== 'espn' ? [] : [['table', 'الترتيب']]), ['teams', 'الفرق'], ['info', 'عن البطولة']];
  if (!tabs.some(t => t[0] === ui.leagueTab)) ui.leagueTab = 'fixtures';
  el.innerHTML = `<div class="hero"><span class="flag xl">${flagOf(L.flag)}</span><div><h2>${esc(L.name)}</h2><small>${esc(REGIONS.find(r => r.id === L.region)?.name || '')}${L.tv ? ' · 📺 ' + esc(L.tv.join('، ')) : ''}</small></div>
    <button class="btn ${followed ? '' : 'primary'}" data-act="togglelg" data-id="${id}" data-refresh="1">${followed ? '✓ أتابعها' : '+ متابعة'}</button></div>
    <div class="tabs">${tabs.map(([k, n]) => `<button class="${ui.leagueTab === k ? 'on' : ''}" data-act="lgtab" data-t="${k}">${n}</button>`).join('')}</div>
    <div id="lgBody">${skeleton()}</div>`;
  const body = $('#lgBody');
  try {
    if (ui.leagueTab === 'info') { await leagueInfo(body, id, L); return; }
    if (ui.leagueTab === 'table') {
      const groups = await api.standings(id);
      body.innerHTML = groups?.length ? groups.map(g => `<div class="table-wrap">${groups.length > 1 ? `<h4>${esc(g.name)}</h4>` : ''}<table class="standings"><thead><tr><th>#</th><th class="tl">الفريق</th><th>لعب</th><th>ف</th><th>ت</th><th>خ</th><th>±</th><th>نقاط</th></tr></thead><tbody>
        ${g.rows.map(r => `<tr class="${store.isFollowedTeam('espn', r.id) ? 'mine' : ''}" style="${r.note ? `--qc:${esc(r.note)}` : ''}"><td class="rk">${num(r.rank)}</td><td class="tl"><a href="#/team/espn/${r.id}/${encodeURIComponent(id)}">${teamLogo(r, 40, 'tlogo sm')}${esc(teamName(r.name))}</a></td><td>${num(r.p)}</td><td>${num(r.w)}</td><td>${num(r.d)}</td><td>${num(r.l)}</td><td dir="ltr">${esc(r.gd)}</td><td><b>${num(r.pts)}</b></td></tr>`).join('')}
        </tbody></table></div>`).join('') : emptyState('📊', 'الترتيب غير متاح', 'هذه البطولة لا تحتوي جدول ترتيب حاليًا.');
      return;
    }
    if (ui.leagueTab === 'teams') {
      const teams = await api.leagueTeams(id);
      body.innerHTML = teams.length ? `<div class="pick-grid teams">${teams.map(t => teamPickBtn(t)).join('')}</div>` : emptyState('👥', 'لا توجد فرق', 'تعذر تحميل قائمة الفرق.');
      return;
    }
    const t = today(); const ym = ymOf(t);
    const months = ui.leagueTab === 'fixtures' ? [ym, ymOf(addDays(t, 31)), ymOf(addDays(t, 62))] : [ym, ymOf(addDays(t, -31)), ymOf(addDays(t, -62))];
    const res = await Promise.allSettled(months.map(m => api.leagueMonth(id, m)));
    res.forEach(r => r.value && addMatches(r.value));
    const ms = [...DB.values()].filter(m => m.league === id);
    const list = ui.leagueTab === 'fixtures'
      ? ms.filter(m => m.state !== 'post').sort((a, b) => new Date(a.date) - new Date(b.date))
      : ms.filter(m => m.state === 'post').sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!list.length) { body.innerHTML = emptyState('📭', ui.leagueTab === 'fixtures' ? 'لا توجد مباريات قادمة معلنة' : 'لا توجد نتائج حديثة', 'قد تكون البطولة خارج موسمها حاليًا.'); return; }
    const byDay = {}; list.forEach(m => (byDay[ymdOf(m.date)] ||= []).push(m));
    body.innerHTML = Object.entries(byDay).map(([d, arr]) => `<section class="group"><div class="lghead plain"><span>${esc(dayLabel(d))}</span><small>${esc(fullDate(d + 'T12:00:00Z'))}</small></div>${arr.map(m => matchCard(m)).join('')}</section>`).join('');
  } catch { body.innerHTML = emptyState('⚠️', 'تعذّر التحميل', 'تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.', `<button class="btn" data-act="lgtab" data-t="${ui.leagueTab}">إعادة المحاولة</button>`); }
}

async function leagueInfo(body, id, L) {
  const I = LEAGUE_INFO[id];
  const region = REGIONS.find(r => r.id === L.region)?.name || '';
  const facts = [...(I?.facts || []), ['المنطقة', region], ...(L.type === 'nations' ? [['النوع', 'بطولة منتخبات']] : [])];
  const draw = (extra = '') => {
    body.innerHTML = `<section class="card info">
      ${I?.about ? `<p class="lead">${esc(I.about)}</p>` : ''}
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${I?.format ? `<h4>📋 نظام البطولة</h4><p>${esc(I.format)}</p>` : ''}
      ${I?.prize ? `<h4>🏅 ماذا يكسب البطل؟</h4><p>${esc(I.prize)}</p>` : ''}
      ${L.tv?.length ? `<h4>📺 القنوات الناقلة عربيًا</h4><p>${L.tv.map(c => `<span class="ch">${esc(c)}</span>`).join(' ')}</p>` : ''}
      ${extra}
      ${I?.note ? `<p class="note">${esc(I.note)}</p>` : ''}
      ${!I ? '<p class="muted small">لا تتوفر نبذة مفصّلة عن هذه البطولة بعد.</p>' : ''}
    </section>`;
  };
  draw();
  if (L.src && L.src !== 'espn') return;
  // من البيانات الحية: صدارة الترتيب
  const groups = await api.standings(id).catch(() => null);
  const g = groups?.[0];
  if (!g?.rows?.length || groups.length > 1) return;
  const top = g.rows.slice(0, 3);
  draw(`<h4>📊 الصدارة الآن</h4><ol class="toplist">${top.map(r => `<li>${teamLogo(r, 40, 'tlogo sm')}<span>${esc(teamName(r.name))}</span><b>${num(r.pts)} نقطة</b></li>`).join('')}</ol>
    <button class="btn" data-act="lgtab" data-t="table">الترتيب الكامل</button>`);
}

function teamPickBtn(t) {
  const on = store.isFollowedTeam(t.src, t.id);
  return `<button class="pick team${on ? ' on' : ''}" data-act="pickteam" data-src="${t.src}" data-id="${esc(t.id)}" data-league="${esc(t.league)}" data-name="${esc(t.name)}" data-logo="${esc(t.logo)}">${teamLogo(t, 64, 'tlogo sm')}<span>${esc(teamName(t.name))}</span><b class="ck">✓</b></button>`;
}

/* ======================= الإعدادات ======================= */
function renderSettings(el) {
  const s = S();
  const perm = notify.permission();
  const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  el.innerHTML = `
  ${sync.ENABLED ? accountCard() : ''}
  <section class="card"><h3>🎨 المظهر</h3>
    <div class="themes">${THEMES.map(t => `<button class="theme${s.theme === t.id ? ' on' : ''}" data-act="theme" data-t="${t.id}"><span class="sw" style="background:linear-gradient(135deg, ${t.sw[0]} 55%, ${t.sw[1]} 55%)"></span>${t.name}</button>`).join('')}</div>
    <label class="row"><span>الأرقام</span><select data-act="digits"><option value="latn" ${s.digits === 'latn' ? 'selected' : ''}>إنجليزية 123</option><option value="arab" ${s.digits === 'arab' ? 'selected' : ''}>عربية ١٢٣</option></select></label>
    <label class="row"><span>المنطقة الزمنية</span><select data-act="tz">${TIMEZONES.map(([v, n]) => `<option value="${v}" ${s.tz === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  </section>

  <section class="card"><h3>🔔 الإشعارات</h3>
    ${perm === 'unsupported' ? '<p class="note">متصفحك لا يدعم الإشعارات. على آيفون: افتح التطبيق من الشاشة الرئيسية بعد "إضافة إلى الشاشة الرئيسية".</p>'
      : perm === 'denied' ? '<p class="note warn">الإشعارات محظورة لهذا الموقع. فعّلها من إعدادات المتصفح ثم أعد المحاولة.</p>'
      : s.notify.enabled && perm === 'granted' ? '<p class="ok">✅ الإشعارات مفعّلة</p>'
      : '<button class="btn primary block" data-act="enablenotify">تفعيل الإشعارات</button>'}
    <label class="row"><span>التنبيه قبل المباراة</span><select data-act="lead">${[10, 15, 30, 60, 120, 180].map(v => `<option value="${v}" ${s.notify.lead === v ? 'selected' : ''}>${v < 60 ? num(v) + ' دقيقة' : v === 60 ? 'ساعة' : num(v / 60) + ' ساعات'}</option>`).join('')}</select></label>
    <label class="row"><span>كل مباريات فرقي تلقائيًا</span><input type="checkbox" class="sw-toggle" data-act="ntoggle" data-k="teams" ${s.notify.teams ? 'checked' : ''}></label>
    <label class="row"><span>عند انطلاق المباراة</span><input type="checkbox" class="sw-toggle" data-act="ntoggle" data-k="kickoff" ${s.notify.kickoff ? 'checked' : ''}></label>
    <label class="row"><span>النتيجة النهائية</span><input type="checkbox" class="sw-toggle" data-act="ntoggle" data-k="results" ${s.notify.results ? 'checked' : ''}></label>
    <button class="btn block" data-act="testnotify">إرسال إشعار تجريبي</button>
    <div class="divider"></div>
    <p class="note">📅 <b>تذكير مضمون حتى والتطبيق مغلق:</b> أضف مباريات فرقك إلى تقويم هاتفك مع منبّه قبل كل مباراة.</p>
    <button class="btn block" data-act="ics">إضافة مباريات فرقي إلى التقويم</button>
  </section>

  <section class="card"><h3>⚽ متابعاتي</h3>
    <p class="muted">${num(s.leagues.length)} بطولة · ${num(Object.keys(s.teams).length)} فريق</p>
    <div class="btn-row"><a class="btn" href="#/leagues">إدارة البطولات</a><button class="btn" data-act="addteams">إدارة الفرق</button><button class="btn" data-act="onboard">إعادة الإعداد</button><button class="btn" data-act="copyprefs">📋 نسخ اختياراتي</button></div>
  </section>

  <section class="card"><h3>📲 التطبيق</h3>
    ${isStandalone ? '<p class="ok">✅ التطبيق مثبّت على جهازك</p>' : `<button class="btn primary block" data-act="install" ${installPrompt ? '' : 'hidden'}>تثبيت التطبيق على الجهاز</button>
      <p class="note">للتثبيت: <b>أندرويد/كروم</b>: القائمة ⋮ ← "تثبيت التطبيق". <b>آيفون/سفاري</b>: زر المشاركة ← "إضافة إلى الشاشة الرئيسية". <b>الحاسب</b>: أيقونة التثبيت في شريط العنوان.</p>`}
    <p class="muted">الإصدار ${VERSION} — يتحدّث التطبيق تلقائيًا عند توفر إصدار جديد دون حاجة لإعادة التثبيت.</p>
    <button class="btn" data-act="update">البحث عن تحديث</button>
    <button class="btn danger" data-act="reset">مسح بياناتي</button>
  </section>

  <section class="card about"><h3>ℹ️ حول</h3>
    <a class="mishkat" href="https://mishkatapps.github.io/" target="_blank" rel="noopener"><img src="icons/mishkat.jpg" alt="مشكاة — Mishkat Apps" width="340" height="325" loading="lazy">
      <div><small>من تطبيقات</small><b>مشكاة</b><span>برمجيات نافعة للهاتف والحاسب</span><em>زُر موقع مشكاة ↗</em></div></a>
    <p class="muted">«هدف» تطبيق مجاني لمواعيد ونتائج المباريات. مصادر البيانات: ESPN و TheSportsDB. القنوات الناقلة عربيًا تقديرية حسب حقوق البث المعروفة وقد تختلف، أما القنوات الدولية فتأتي من المصدر مباشرة.</p>
  </section>`;
}

function accountCard() {
  const p = sync.profile();
  if (!p) return `<section class="card account"><h3>👤 حسابك</h3>
    <p class="muted">سجّل الدخول بحساب جوجل لتُحفظ فرقك وبطولاتك وإعداداتك في حسابك، وتجدها كما هي على هاتفك وحاسبك وأي جهاز جديد.</p>
    <button class="btn google block" data-act="signin">${GOOGLE_G} تسجيل الدخول بحساب جوجل</button></section>`;
  return `<section class="card account"><h3>👤 حسابك</h3>
    <div class="acc-row">${p.avatar ? `<img class="avatar" src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer">` : '<span class="avatar">👤</span>'}
      <div><b>${esc(p.name)}</b><small class="muted">${esc(p.email || '')}</small></div></div>
    <p class="ok">☁️ اختياراتك محفوظة في حسابك وتتزامن تلقائيًا</p>
    <button class="btn" data-act="signout">تسجيل الخروج</button></section>`;
}
const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

/* ======================= لوحة جانبية (الحاسب) ======================= */
function renderSide() {
  const side = $('#side'); if (!side || getComputedStyle(side).display === 'none') return;
  const now = Date.now();
  const live = [...DB.values()].filter(m => isLive(m) && inMyLeagues(m));
  const up = [...DB.values()].filter(m => inMyLeagues(m) && isMine(m) && m.state === 'pre' && new Date(m.date) > now).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 6);
  side.innerHTML = `<h3><span class="live-dot"></span> مباشر الآن</h3>${live.length ? live.slice(0, 8).map(m => matchCard(m, { showLeague: true })).join('') : '<p class="muted">لا توجد مباريات مباشرة.</p>'}
    <h3>★ قادم لفرقك</h3>${up.length ? up.map(m => matchCard(m, { showLeague: true, showDate: true })).join('') : '<p class="muted">تابع فرقًا لتظهر مبارياتها القادمة هنا.</p>'}`;
}

/* ======================= تفاصيل المباراة ======================= */
function openMatch(id) {
  const m = DB.get(id); if (!m) return;
  const L = leagueOf(m);
  const rem = !!S().reminders[m.id];
  const goals = (side) => m.events.filter(e => e.team === m[side].id).map(e => `<li>${e.red ? '🟥' : '⚽'} ${esc(e.player)} <small>${esc(e.min)}${e.pen ? ' (ج)' : ''}${e.og ? ' (عكسي)' : ''}</small></li>`).join('');
  const intl = m.tv.filter(t => !(L?.tv || []).includes(t.name));
  openSheet(`
    <div class="md-league">${L ? (L.id ? `<a href="#/league/${encodeURIComponent(L.id)}" data-act="closesheet">${flagOf(L.flag)} ${esc(L.name)}</a>` : `🏆 ${esc(L.name)}`) : ''}${m.note ? ` · ${esc(m.note)}` : ''}</div>
    <div class="md-head s-${m.state}">
      <a class="md-team" href="#/team/${m.src}/${encodeURIComponent(m.home.id)}/${encodeURIComponent(m.league)}" data-act="closesheet">${teamLogo(m.home, 128, 'tlogo xl')}<b>${esc(teamName(m.home.name))}</b></a>
      <div class="md-mid">${centerHTML(m)}<div class="status">${statusHTML(m)}</div></div>
      <a class="md-team" href="#/team/${m.src}/${encodeURIComponent(m.away.id)}/${encodeURIComponent(m.league)}" data-act="closesheet">${teamLogo(m.away, 128, 'tlogo xl')}<b>${esc(teamName(m.away.name))}</b></a>
    </div>
    ${m.events.length ? `<div class="md-goals"><ul>${goals('home')}</ul><ul>${goals('away')}</ul></div>` : ''}
    <dl class="md-info">
      <div><dt>📅 الموعد</dt><dd>${esc(fullDate(m.date))} — ${esc(timeOf(m.date))}</dd></div>
      ${m.venue ? `<div><dt>🏟️ الملعب</dt><dd>${esc(m.venue)}${m.city ? '، ' + esc(m.city) : ''}</dd></div>` : ''}
      <div><dt>📺 عربيًا</dt><dd>${L?.tv?.length ? L.tv.map(c => `<span class="ch">${esc(c)}</span>`).join('') : '<span class="muted">غير معروف</span>'}</dd></div>
      ${intl.length ? `<div><dt>🌐 دوليًا</dt><dd>${intl.map(t => `<span class="ch alt">${esc(t.name)}${t.region ? ` <small>${esc(t.region)}</small>` : ''}</span>`).join('')}</dd></div>` : ''}
    </dl>
    <div class="btn-row">
      ${m.state === 'pre' ? `<button class="btn ${rem ? '' : 'primary'}" data-act="bell" data-id="${m.id}" data-sheet="1">${rem ? '🔔 التذكير مفعّل' : '🔔 ذكّرني'}</button>
      <button class="btn" data-act="icsone" data-id="${m.id}">📅 أضف للتقويم</button>` : ''}
      <button class="btn" data-act="share" data-id="${m.id}">↗ مشاركة</button>
    </div>
    <p class="note small">القنوات العربية تقديرية حسب حقوق البث المعروفة.</p>`);
}

function openSheet(html) {
  const sh = $('#sheet');
  sh.querySelector('.sheet-body').innerHTML = html;
  sh.classList.add('open'); document.body.classList.add('noscroll');
}
function closeSheet() {
  const sh = $('#sheet'); if (!sh.classList.contains('open')) return;
  const wasPicker = !!sh.querySelector('#tpList');
  sh.classList.remove('open'); document.body.classList.remove('noscroll');
  if (wasPicker) { render(); boot2(); }
}

/* ======================= منتقي الفرق ======================= */
async function openTeamPicker(target = null) {
  const leagues = activeLeagues().length ? activeLeagues() : DEFAULT_LEAGUES;
  const html = `<h2>اختر فرقك ومنتخباتك</h2>
    <p class="muted">اختر بطولة ثم اضغط على الفرق التي تتابعها.</p>
    <div class="lg-tabs">${leagues.map((id, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-act="tplg" data-id="${id}">${flagOf(LEAGUE_MAP[id].flag)} ${esc(LEAGUE_MAP[id].name)}</button>`).join('')}</div>
    <input class="search" type="search" placeholder="ابحث عن فريق…" data-act="tpsearch">
    <div id="tpList">${skeleton(3)}</div>
    ${target ? '' : '<div class="sheet-foot"><button class="btn primary block" data-act="closesheet">تم</button></div>'}`;
  if (target) target.innerHTML = html; else openSheet(html);
  loadPickerLeague(leagues[0]);
}
let tpTeams = [], tpLeague = null, tpExtra = [], tpTimer;
async function loadPickerLeague(id) {
  const box = $('#tpList'); if (!box) return;
  tpLeague = id; tpExtra = [];
  box.innerHTML = skeleton(3);
  let list = [];
  try { list = await api.leagueTeams(id); } catch { }
  if (tpLeague !== id) return;
  tpTeams = list;
  list.forEach(t => learnLogo(t.name, t.logo));
  drawPicker();
}
function drawPicker(q = $('[data-act=tpsearch]')?.value || '') {
  const box = $('#tpList'); if (!box) return;
  const ql = q.trim().toLowerCase();
  const pool = [...tpTeams, ...tpExtra.filter(x => !tpTeams.some(t => t.id === x.id))];
  const list = pool.filter(t => !ql || t.name.toLowerCase().includes(ql) || teamName(t.name).includes(q.trim()) || tpExtra.includes(t));
  const isTsdb = LEAGUE_MAP[tpLeague]?.src === 'tsdb';
  box.innerHTML = (list.length ? `<div class="pick-grid teams">${list.map(teamPickBtn).join('')}</div>` : emptyState('🔍', 'لا توجد نتائج', pool.length ? 'جرّب اسمًا آخر.' : 'تعذّر تحميل الفرق لهذه البطولة.'))
    + (isTsdb && !ql ? '<p class="note">لا تجد فريقك؟ اكتب اسمه في البحث (مثل: الزمالك أو Zamalek) وسنبحث عنه.</p>' : '');
  // بحث عن بُعد للدوريات ذات القوائم الجزئية
  clearTimeout(tpTimer);
  if (isTsdb && q.trim().length >= 3) tpTimer = setTimeout(async () => {
    const term = q.trim();
    const en = /[a-z]/i.test(term) ? [term] : Object.entries(TEAM_AR).filter(([, ar]) => ar.includes(term)).map(([enName]) => enName).slice(0, 3);
    const found = [];
    for (const t of en) { try { found.push(...await api.searchTeams(t, tpLeague)); } catch { } }
    if (($('[data-act=tpsearch]')?.value || '') !== q) return;
    tpExtra = found.filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
    if (tpExtra.length) {
      const pool2 = [...tpExtra, ...tpTeams.filter(t => !tpExtra.some(x => x.id === t.id) && (t.name.toLowerCase().includes(ql) || teamName(t.name).includes(term)))];
      box.innerHTML = `<div class="pick-grid teams">${pool2.map(teamPickBtn).join('')}</div>`;
    }
  }, 450);
}

/* ======================= الإعداد الأول ======================= */
let obStep = 0;
function openOnboarding() {
  obStep = 0;
  if (!S().leagues.length) store.set({ leagues: [...DEFAULT_LEAGUES] });
  $('#onboard').classList.add('open');
  drawOnboarding();
}
function drawOnboarding() {
  const ob = $('#onboard .ob-body');
  const dots = `<div class="ob-dots">${[0, 1, 2, 3].map(i => `<i class="${i === obStep ? 'on' : ''}"></i>`).join('')}</div>`;
  if (obStep === 0) ob.innerHTML = `<div class="ob-hero"><div class="brand-mark big">⚽</div><h1>أهلًا بك في «هدف»</h1>
      <p>مواعيد مباريات فرقك ومنتخبك، النتائج لحظة بلحظة، والقنوات الناقلة — في مكان واحد.</p>
      <ul class="ob-feats"><li>🌍 بطولات أوروبا وأفريقيا وآسيا وأمريكا اللاتينية والدوريات العربية</li><li>🔴 نتائج مباشرة</li><li>📺 القنوات الناقلة</li><li>🔔 تنبيهات قبل المباريات</li><li>🎨 ثيمات متعددة</li></ul></div>
      ${dots}<button class="btn primary block lg" data-act="obnext">لنبدأ</button>
      ${!sync.ENABLED ? '' : sync.profile() ? `<p class="ok center">☁️ مسجّل باسم ${esc(sync.profile().name)}</p>` : `<button class="btn google block lg" data-act="signin">${GOOGLE_G} لديك حساب؟ الدخول بجوجل لاستعادة اختياراتك</button>
      <p class="muted center small">التسجيل اختياري — يحفظ فرقك في حسابك لتجدها على أي جهاز.</p>`}`;
  if (obStep === 1) ob.innerHTML = `<h2>1. اختر البطولات والدول</h2><p class="muted">اخترنا لك بعض البطولات الشائعة — عدّل كما تشاء.</p>
      <input class="search" type="search" placeholder="ابحث عن بطولة أو دولة…" data-act="lgsearch">
      <div id="lgList">${leagueChooser()}</div>
      <div class="ob-foot">${dots}<button class="btn" data-act="obback">رجوع</button><button class="btn primary" data-act="obnext">التالي (${num(S().leagues.length)})</button></div>`;
  if (obStep === 2) {
    ob.innerHTML = `<div id="obTeams"></div><div class="ob-foot">${dots}<button class="btn" data-act="obback">رجوع</button><button class="btn primary" data-act="obnext">التالي (${num(Object.keys(S().teams).length)} فريق)</button></div>`;
    openTeamPicker($('#obTeams'));
  }
  if (obStep === 3) ob.innerHTML = `<h2>3. المظهر والتنبيهات</h2>
      <div class="themes">${THEMES.map(t => `<button class="theme${S().theme === t.id ? ' on' : ''}" data-act="theme" data-t="${t.id}"><span class="sw" style="background:linear-gradient(135deg, ${t.sw[0]} 55%, ${t.sw[1]} 55%)"></span>${t.name}</button>`).join('')}</div>
      <div class="card inset"><h3>🔔 تنبيهات المباريات</h3><p class="muted">نرسل لك تنبيهًا قبل مباريات فرقك في بطولاتك المختارة، وعند انتهائها بالنتيجة.</p>
      ${notify.permission() === 'granted' && S().notify.enabled ? '<p class="ok">✅ مفعّلة</p>' : '<button class="btn primary block" data-act="enablenotify">تفعيل الإشعارات</button>'}</div>
      <div class="ob-foot">${dots}<button class="btn" data-act="obback">رجوع</button><button class="btn primary" data-act="obdone">ابدأ المشاهدة ⚽</button></div>`;
}

/* ======================= الأحداث ======================= */
function applyTheme() {
  let t = S().theme;
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night';
  document.documentElement.dataset.theme = t;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $('meta[name=theme-color]')?.setAttribute('content', bg || '#0b1220');
  try { localStorage.setItem('hadaf.theme', t); } catch {}
}

document.addEventListener('click', async (ev) => {
  const a = ev.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act, d = a.dataset;
  if (['pickdate', 'lgsearch', 'tpsearch', 'digits', 'tz', 'lead', 'ntoggle'].includes(act)) return;
  if (act === 'match') { if (ev.target.closest('[data-act=bell]')) return; return openMatch(d.id); }
  if (act === 'bell') {
    ev.stopPropagation();
    const m = DB.get(d.id); if (!m) return;
    if (notify.permission() !== 'granted' || !S().notify.enabled) {
      const p = await notify.enable();
      if (p !== 'granted') { toast(p === 'unsupported' ? 'الإشعارات غير مدعومة هنا — استخدم «أضف للتقويم»' : 'لم يُسمح بالإشعارات'); return; }
    }
    const on = notify.toggleReminder(m);
    toast(on ? `🔔 سنذكّرك قبل ${num(S().notify.lead)} دقيقة` : 'تم إلغاء التذكير');
    if (d.sheet) openMatch(m.id); render();
    return;
  }
  if (act === 'day') { ui.date = d.d; return render(); }
  if (act === 'copyprefs') {
    const s = S();
    const txt = JSON.stringify({ leagues: s.leagues, teams: store.orderedTeams(), theme: s.theme, digits: s.digits, tz: s.tz, notify: { lead: s.notify.lead, teams: s.notify.teams, kickoff: s.notify.kickoff, results: s.notify.results } });
    try { await navigator.clipboard.writeText(txt); toast('📋 تم نسخ اختياراتك — الصقها حيث تريد', 3000); }
    catch { prompt('انسخ النص التالي:', txt); }
    return;
  }
  if (act === 'sortmode') { ui.sorting = d.k; return render(); }
  if (act === 'sortdone') { ui.sorting = null; toast('✓ تم حفظ الترتيب', 1500); return render(); }
  if (act === 'move') { ev.preventDefault(); return moveItem(d.kind, d.key, d.d === 'top' ? 'top' : +d.d); }
  if (act === 'hidebanner') { ui.hideBanner = true; a.closest('.nbanner')?.remove(); return; }
  if (act === 'filter') { ui.filter = d.f; return render(); }
  if (act === 'closesheet') return closeSheet();
  if (act === 'onboard') { closeSheet(); return openOnboarding(); }
  if (act === 'addteams') return openTeamPicker();
  if (act === 'togglelg') {
    store.toggleLeague(d.id);
    a.classList.toggle('on');
    if ($('#onboard.open')) { drawOnboarding(); return; }
    if (d.refresh || route().view === 'leagues') render();
    return;
  }
  if (act === 'pickteam' || act === 'followteam') {
    store.toggleTeam({ id: d.id, src: d.src, league: d.league, name: d.name, logo: d.logo });
    if (!S().leagues.includes(d.league) && store.isFollowedTeam(d.src, d.id) && act === 'pickteam') { /* فريق من بطولة غير متابعة يُضاف ضمنيًا */ }
    if (act === 'pickteam') { a.classList.toggle('on'); if ($('#onboard.open')) $('#onboard .ob-foot .btn.primary').textContent = `التالي (${num(Object.keys(S().teams).length)} فريق)`; }
    else render();
    toast(store.isFollowedTeam(d.src, d.id) ? `★ تمت متابعة ${teamName(d.name)}` : `تم إلغاء متابعة ${teamName(d.name)}`, 1500);
    return;
  }
  if (act === 'tplg') { document.querySelectorAll('[data-act=tplg]').forEach(b => b.classList.toggle('on', b === a)); return loadPickerLeague(d.id); }
  if (act === 'lgtab') { ui.leagueTab = d.t; return render(); }
  if (act === 'teamtab') { ui.teamTab = d.t; return render(); }
  if (act === 'theme') { store.set({ theme: d.t }); applyTheme(); document.querySelectorAll('[data-act=theme]').forEach(b => b.classList.toggle('on', b.dataset.t === d.t)); return; }
  if (act === 'enablenotify') {
    const p = await notify.enable();
    toast(p === 'granted' ? '✅ تم تفعيل الإشعارات' : p === 'unsupported' ? 'غير مدعومة — على آيفون ثبّت التطبيق على الشاشة الرئيسية أولًا' : 'تم رفض الإذن من المتصفح', 3500);
    if ($('#onboard.open')) drawOnboarding(); else render();
    return;
  }
  if (act === 'testnotify') {
    if (notify.permission() !== 'granted') { toast('فعّل الإشعارات أولًا'); return; }
    notify.show('⚽ إشعار تجريبي من «هدف»', 'هكذا ستصلك تنبيهات مباريات فرقك.', 'test'); return;
  }
  if (act === 'ics' || act === 'icsone') {
    let ms;
    if (act === 'icsone') ms = [DB.get(d.id)].filter(Boolean);
    else { await ensureTeams(); ms = [...DB.values()].filter(m => m.state === 'pre' && new Date(m.date) > Date.now() && (notifies(m) || S().reminders[m.id])); }
    if (!ms.length) { toast('لا توجد مباريات قادمة لفرقك حاليًا'); return; }
    notify.downloadICS(ms, act === 'icsone' ? 'match.ics' : 'hadaf-my-teams.ics');
    toast(`📅 تم تجهيز ${num(ms.length)} مباراة — افتح الملف لإضافتها للتقويم`, 3500); return;
  }
  if (act === 'share') {
    const m = DB.get(d.id); if (!m) return;
    const text = `${notify.matchTitle(m)} — ${LEAGUE_MAP[m.league]?.name || ''}\n${m.state === 'pre' ? fullDate(m.date) + ' ' + timeOf(m.date) : `${num(m.home.score)} - ${num(m.away.score)}`}`;
    if (navigator.share) navigator.share({ title: 'هدف', text, url: location.origin + location.pathname }).catch(() => {});
    else { navigator.clipboard?.writeText(text); toast('تم نسخ التفاصيل'); }
    return;
  }
  if (act === 'install') { if (installPrompt) { installPrompt.prompt(); installPrompt = null; render(); } return; }
  if (act === 'update') {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) { toast('التحديث التلقائي غير متاح هنا'); return; }
    await reg.update(); toast(reg.installing || reg.waiting ? 'جارٍ تنزيل التحديث…' : `أنت على أحدث إصدار (${VERSION})`); return;
  }
  if (act === 'reset') {
    if (!confirm('سيتم مسح متابعاتك وإعداداتك من هذا الجهاز. متابعة؟')) return;
    store.reset(); Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k));
    go(HOME); location.reload(); return;
  }
  if (act === 'refresh') { a.classList.add('spin'); DB.clear(); loadedMonths.clear(); api.clearMatches(); await render(); await liveTick(); a.classList.remove('spin'); toast('تم التحديث'); return; }
  if (act === 'signin') {
    a.disabled = true; toast('جارٍ فتح صفحة جوجل…');
    try { await sync.signIn(); } catch (e) { a.disabled = false; toast('تعذّر تسجيل الدخول، حاول مرة أخرى', 3500); }
    return;
  }
  if (act === 'signout') {
    if (!confirm('تسجيل الخروج؟ ستبقى اختياراتك على هذا الجهاز ومحفوظة في حسابك.')) return;
    await sync.signOut(); toast('تم تسجيل الخروج'); render(); return;
  }
  if (act === 'obnext') { obStep++; return drawOnboarding(); }
  if (act === 'obback') { obStep = Math.max(0, obStep - 1); return drawOnboarding(); }
  if (act === 'obdone') { store.set({ onboarded: true }); $('#onboard').classList.remove('open'); go(HOME); boot2(); return; }
});

document.addEventListener('input', (ev) => {
  const a = ev.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'lgsearch') $('#lgList').innerHTML = leagueChooser(a.value.trim());
  if (a.dataset.act === 'tpsearch') drawPicker(a.value);
});
document.addEventListener('change', (ev) => {
  const a = ev.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'pickdate' && a.value) { ui.date = a.value; render(); }
  if (act === 'digits') { store.set({ digits: a.value }); render(); }
  if (act === 'tz') { store.set({ tz: a.value }); ui.date = today(); render(); }
  if (act === 'lead') store.set(s => ({ notify: { ...s.notify, lead: +a.value } }));
  if (act === 'ntoggle') store.set(s => ({ notify: { ...s.notify, [a.dataset.k]: a.checked } }));
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') closeSheet();
  if (ev.key === 'Enter' && ev.target.matches('.match')) openMatch(ev.target.dataset.id);
});
$('#sheet').addEventListener('click', (ev) => { if (ev.target.id === 'sheet' || ev.target.closest('.sheet-close')) closeSheet(); });
// روابط التطبيق الداخلية تستبدل الصفحة الحالية بدل تكديس سجل الرجوع
document.addEventListener('click', (ev) => {
  const l = ev.target.closest('a[href^="#/"]');
  if (!l || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  ev.preventDefault(); go(l.getAttribute('href'));
});

function emptyState(icon, title, text, action = '') {
  return `<div class="empty"><div class="ei">${icon}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}

/* ======================= التحديث المباشر والإشعارات ======================= */
let liveTimer;
let ticking = false;
async function liveTick() {
  if (ticking) return;
  ticking = true;
  try { await liveTickRun(); } finally { ticking = false; }
}
async function liveTickRun() {
  const now = Date.now();
  const jobs = new Map();
  for (const m of DB.values()) {
    if (!(inMyLeagues(m) || isMine(m))) continue;
    const t = new Date(m.date).getTime();
    const hot = m.state === 'in' || (m.state === 'pre' && t - now < 15 * 60e3 && now - t < 3 * 3600e3);
    if (hot && m.src === 'espn' && LEAGUE_MAP[m.league]) jobs.set(m.league + ':' + espnDay(m.date), () => api.leagueDay(m.league, espnDay(m.date)));
    if (hot && m.src === 'yk') jobs.set(m.league, () => api.leagueDay(m.league));
    // TheSportsDB: جولة الدوري كاملة بطلب واحد؛ وما ليس له جولة نجلبه من جدول الفريق المتابَع
    if (m.src === 'tsdb' && (m.state === 'pre' || m.state === 'in') && now > t && now - t < 5 * 3600e3) {
      if (m.round && m.season && LEAGUE_MAP[m.league]?.tsdb) jobs.set(`r:${m.league}:${m.round}`, () => api.tsdbLive(m));
      else for (const tm of Object.values(S().teams)) if (tm.src === 'tsdb' && sideOf(m, tm)) jobs.set('team:' + tm.id, () => api.teamSchedule(tm, 10 * 60e3));
    }
  }
  const done = async () => {
    const v = route().view;
    if (!$('#sheet.open') && !$('#onboard.open') && !ui.sorting && (v === 'matches' || v === 'team' || v === 'league')) {
      const y = window.scrollY; await render(); window.scrollTo(0, y);
    } else renderSide();
    liveStatus();
  };
  // كل مصدر يُعرض فور وصوله: TheSportsDB أبطأ (طلباته بالتتابع) فلا ننتظره
  const slow = [...jobs].filter(([k]) => /^(r|team):/.test(k)), fast = [...jobs].filter(([k]) => !/^(r|team):/.test(k));
  await Promise.all([fast, slow].filter(g => g.length).map(g => Promise.allSettled(g.map(([, f]) => f().then(addMatches))).then(done)));
  if (!jobs.size) liveStatus();
}
function liveStatus() {
  $('#liveBadge').hidden = ![...DB.values()].some(m => isLive(m) && inMyLeagues(m));
  notify.check([...DB.values()], notifies);
}

/* ======================= التثبيت والتحديث التلقائي ======================= */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (route().view === 'settings') render(); });

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    setInterval(() => reg.update().catch(() => {}), 30 * 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return; } // أول تثبيت فقط، وليس تحديثًا
    if (reloading) return;
    reloading = true;
    toast('✨ تم تحديث التطبيق إلى إصدار جديد', 1800);
    setTimeout(() => location.reload(), 1200);
  });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'open' && e.data.id) setTimeout(() => openMatch(e.data.id), 600); });
}

/* ======================= الإقلاع ======================= */
function boot2() {
  store.persist();
  ensureTeams().then(() => {
    const v = route().view;
    if (!$('#sheet.open') && !$('#onboard.open') && (v === 'matches' || v === 'teams')) render(); else renderSide();
    notify.check([...DB.values()], notifies);
  });
  clearInterval(liveTimer);
  liveTimer = setInterval(liveTick, 45e3);
  setTimeout(liveTick, 300); setTimeout(liveTick, 6000);
}

sync.onChange((type) => {
  if (type === 'synced') {
    applyTheme();
    if (S().onboarded && $('#onboard.open')) { $('#onboard').classList.remove('open'); toast(`☁️ أهلًا ${sync.profile()?.name || ''} — تم استعادة اختياراتك`, 3000); }
    else if ($('#onboard.open')) drawOnboarding();
    DB.clear(); loadedMonths.clear();
    render(); if (S().onboarded) boot2();
  }
  if (type === 'error') toast('تعذّرت مزامنة حسابك — ستبقى اختياراتك على هذا الجهاز', 3500);
  if (type === 'signedout' && route().view === 'settings') render();
});
// قاموس أسماء الفرق بالعربية: يُخزَّن على الجهاز فيُطبَّق فورًا، ونحدّثه في الخلفية
let namesReady = false;
try { const n = JSON.parse(localStorage.getItem('hadaf.names') || 'null'); if (n?.v === VERSION) { addNames(n.d); namesReady = true; } } catch {}
const namesP = fetch('data/teams-ar.json').then(r => r.json()).then(d => {
  addNames(d);
  try { localStorage.setItem('hadaf.names', JSON.stringify({ v: VERSION, d })); } catch {}
  if (!namesReady) { namesReady = true; if (!$('#sheet.open') && !$('#onboard.open')) render(); }
}).catch(() => {});
if (!namesReady) await Promise.race([namesP, new Promise(r => setTimeout(r, 600))]);
// شعارات الفرق التي لا يوفرها ESPN (مُعدّة مسبقًا من TheSportsDB)
fetch('data/logos.json').then(r => r.json()).then(d => {
  for (const [n, u] of Object.entries(d)) learnLogo(n, u);
  document.querySelectorAll('.tlogo[data-n]:not(:has(img))').forEach(el => {
    const u = LOGOS.get(el.dataset.n); if (u) el.insertAdjacentHTML('afterbegin', `<img src="${esc(logo(u, +el.dataset.s || 64))}" alt="" onerror="this.remove()">`);
  });
}).catch(() => {});
sync.init();
initBack();

applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
registerSW();
$('#ver').textContent = 'v' + VERSION;
const params = new URLSearchParams(location.search);
if (!S().onboarded) openOnboarding();
render();
if (S().onboarded) boot2();
if (params.get('match')) setTimeout(() => openMatch(params.get('match')), 1500);
// إذا بقي التطبيق مفتوحًا لليوم التالي ننقل "اليوم" تلقائيًا
let lastToday = today();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (today() !== lastToday) { if (ui.date === lastToday) ui.date = today(); lastToday = today(); render(); }
  liveTick();
});
