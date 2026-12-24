// Service Worker — يعمل بدون إنترنت، ويحدّث التطبيق تلقائيًا، ويرسل إشعارات الخلفية
// عند نشر إصدار جديد: غيّر رقم VERSION هنا وفي js/app.js
const VERSION = '1.9.1';
const SHELL = `hadaf-shell-${VERSION}`;
const IMG = 'hadaf-img';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/api.js', 'js/catalog.js', 'js/store.js', 'js/notify.js', 'js/sync.js', 'js/leagueinfo.js', 'data/teams-ar.json', 'data/logos.json',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-180.png', 'icons/badge.png', 'icons/mishkat.jpg'];

self.addEventListener('install', (e) => {
  // cache:'reload' يتجاوز ذاكرة المتصفح فنخزّن ملفات هذا الإصدار بالضبط
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
    // أثناء النشر قد تصل نسخة قديمة من app.js مع sw.js الجديد: نرفض التثبيت ليُعاد لاحقًا بدل خلط إصدارين
    if (!(await (await c.match('js/app.js')).text()).includes(`VERSION = '${VERSION}'`)) { await caches.delete(SHELL); throw new Error('mixed versions'); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('hadaf-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ملفات التطبيق: من المخزن فورًا (بدء سريع). كل إصدار جديد يُثبَّت بملفاته كاملة ثم يعيد التطبيق تحميل نفسه تلقائيًا
  if (url.origin === location.origin) {
    const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
    if (req.mode === 'navigate' || FILES.includes(path || './')) {
      e.respondWith(caches.open(SHELL).then(c => c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }))
        .then(hit => hit || fetch(req)).catch(() => fetch(req)));
      return;
    }
    // cache:'no-cache' يتجاوز ذاكرة المتصفح (10 دقائق على GitHub Pages) فيصل كل تحديث فورًا
    const fresh = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' });
    e.respondWith(fresh.then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(SHELL).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }

  // الشعارات والخطوط: من المخزن أولًا
  if (/espncdn\.com|flagcdn\.com|thesportsdb\.com\/images|fonts\.(googleapis|gstatic)\.com/.test(url.host + url.pathname)) {
    e.respondWith(caches.open(IMG).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }).catch(() => fetch(req)));
  }
  // بيانات المباريات: يتولاها التطبيق مع تخزينه المؤقت
});

/* ---------- إشعارات الخلفية (أندرويد/كروم عند تثبيت التطبيق) ---------- */
async function readState() {
  try { const r = await (await caches.open('hadaf-state')).match('/__state'); return r ? r.json() : null; } catch { return null; }
}
async function readSent() {
  try { const r = await (await caches.open('hadaf-state')).match('/__sent'); return r ? r.json() : {}; } catch { return {}; }
}
async function writeSent(obj) {
  const c = await caches.open('hadaf-state');
  await c.put('/__sent', new Response(JSON.stringify(obj)));
}

async function backgroundCheck() {
  const st = await readState();
  if (!st?.notify?.enabled) return;
  const all = Object.values(st.teams || {});
  const teams = all.filter(t => t.src === 'espn');
  if (!all.length) return;
  // البطولات المختارة فقط
  const leagues = teams.length ? st.espn || [] : [];
  const picked = (e) => {
    const id = st.tsdbIds?.[e.idLeague] ?? (st.tsdbNames || []).find(([re]) => new RegExp(re, 'i').test(e.strLeague || ''))?.[1];
    return !!id && (st.leagues || []).includes(id);
  };
  const ids = new Set(teams.map(t => String(t.id)));
  const sent = await readSent();
  const now = Date.now();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()).replace(/-/g, ''); // أيام ESPN بتوقيت نيويورك
  const bust = '&_=' + Math.floor(now / 6e5);
  const note = (title, body, tag, id) => self.registration.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/badge.png', dir: 'rtl', lang: 'ar', data: { id } });
  const timeAr = (t) => new Date(t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
  // فرق TheSportsDB (الدوري المصري وغيره): المباراة القادمة والنتيجة الأخيرة
  for (const t of all.filter(x => x.src === 'tsdb')) {
    try {
      const base = 'https://www.thesportsdb.com/api/v1/json/123/';
      const [n, l] = await Promise.all([fetch(`${base}eventsnext.php?id=${t.id}${bust}`).then(r => r.json()).catch(() => ({})), fetch(`${base}eventslast.php?id=${t.id}${bust}`).then(r => r.json()).catch(() => ({}))]);
      for (const e of [...(n.events || []), ...(l.results || [])]) {
        if (!picked(e)) continue;
        let iso = e.strTimestamp ? e.strTimestamp.replace(' ', 'T') : `${e.dateEvent}T${(e.strTime || '00:00:00').slice(0, 8)}`;
        if (!/[zZ]|[+-]\d\d:?\d\d$/.test(iso)) iso += 'Z';
        const tt = Date.parse(iso), key = 't' + e.idEvent, title = `${e.strHomeTeam} × ${e.strAwayTeam}`;
        const done = /FT|AET|PEN|FINISHED/i.test(e.strStatus || '') && e.intHomeScore != null;
        if (!done && tt > now && tt - now < 3 * 3600e3 && !sent['pre:' + key] && !st.notified?.['pre:' + key]) {
          await note(`⚽ اليوم: ${title}`, `الساعة ${timeAr(tt)}`, 'pre:' + key, key); sent['pre:' + key] = now;
        }
        if (done && now - tt < 8 * 3600e3 && st.notify.results && !sent['ft:' + key] && !st.notified?.['ft:' + key]) {
          await note(`🏁 ${e.strHomeTeam} ${e.intHomeScore} - ${e.intAwayScore} ${e.strAwayTeam}`, 'النتيجة النهائية', 'ft:' + key, key); sent['ft:' + key] = now;
        }
      }
    } catch {}
  }
  for (const lg of leagues) {
    try {
      const d = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${ymd}`)).json();
      for (const e of d.events || []) {
        const c = e.competitions?.[0]; if (!c) continue;
        const cs = c.competitors || [];
        if (!cs.some(x => ids.has(String(x.team?.id)))) continue;
        const h = cs.find(x => x.homeAway === 'home')?.team?.displayName, a = cs.find(x => x.homeAway === 'away')?.team?.displayName;
        const t = new Date(e.date).getTime();
        const state = c.status?.type?.state;
        const key = 'e' + e.id;
        if (state === 'pre' && t - now < 3 * 3600e3 && t > now && !sent['pre:' + key] && !st.notified?.['pre:' + key]) {
          const time = new Date(t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
          await self.registration.showNotification(`⚽ اليوم: ${h} × ${a}`, { body: `الساعة ${time}`, tag: 'pre:' + key, icon: 'icons/icon-192.png', badge: 'icons/badge.png', dir: 'rtl', lang: 'ar', data: { id: key } });
          sent['pre:' + key] = now;
        }
        if (state === 'post' && now - t < 6 * 3600e3 && !sent['ft:' + key] && !st.notified?.['ft:' + key] && st.notify.results) {
          const sc = (x) => cs.find(y => y.homeAway === x)?.score ?? '';
          await self.registration.showNotification(`🏁 ${h} ${sc('home')} - ${sc('away')} ${a}`, { body: 'النتيجة النهائية', tag: 'ft:' + key, icon: 'icons/icon-192.png', badge: 'icons/badge.png', dir: 'rtl', lang: 'ar', data: { id: key } });
          sent['ft:' + key] = now;
        }
      }
    } catch {}
  }
  for (const k in sent) if (now - sent[k] > 3 * 864e5) delete sent[k];
  await writeSent(sent);
}

self.addEventListener('periodicsync', (e) => { if (e.tag === 'hadaf-check') e.waitUntil(backgroundCheck()); });

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data?.id;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { await c.focus(); if (id) c.postMessage({ type: 'open', id }); return; }
    await self.clients.openWindow(id ? `./?match=${encodeURIComponent(id)}#/matches` : './');
  })());
});
