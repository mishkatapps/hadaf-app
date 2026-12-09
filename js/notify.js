// الإشعارات والتذكيرات وتصدير التقويم
import * as store from './store.js';
import { teamName, LEAGUE_MAP } from './catalog.js';

export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const permission = () => (supported() ? Notification.permission : 'unsupported');

export async function enable() {
  if (!supported()) return 'unsupported';
  const p = await Notification.requestPermission();
  if (p === 'granted') {
    store.set(s => ({ notify: { ...s.notify, enabled: true } }));
    registerPeriodic();
    show('تم تفعيل الإشعارات ✅', 'سننبهك قبل مباريات فرقك وبالنتائج فور انتهائها.', 'hadaf-welcome');
  }
  return p;
}

async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) {
      const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
      if (st.state === 'granted') await reg.periodicSync.register('hadaf-check', { minInterval: 60 * 60 * 1000 });
    }
  } catch {}
}

export async function show(title, body, tag, data = {}) {
  if (permission() !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/badge.png', lang: 'ar', dir: 'rtl', data, vibrate: [120, 60, 120] });
  } catch { try { new Notification(title, { body, tag, icon: 'icons/icon-192.png' }); } catch {} }
}

const fmtTime = (d) => {
  const s = store.get();
  const tz = s.tz === 'auto' ? undefined : s.tz;
  return new Intl.DateTimeFormat(s.digits === 'latn' ? 'ar-EG-u-nu-latn' : 'ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d);
};

export const matchTitle = (m) => `${teamName(m.home.name)} × ${teamName(m.away.name)}`;

function mark(key) {
  store.set(s => {
    const notified = { ...s.notified, [key]: Date.now() };
    // تنظيف القديم
    for (const k in notified) if (Date.now() - notified[k] > 7 * 864e5) delete notified[k];
    return { notified };
  });
}

// يُستدعى دوريًا من التطبيق مع كل المباريات المحمّلة
export function check(matches, isMine) {
  const s = store.get();
  if (!s.notify.enabled || permission() !== 'granted') return;
  const now = Date.now();
  const lead = (s.notify.lead || 30) * 60e3;
  const lastSeen = { ...s.lastSeen };
  let changed = false;
  // ملخص صباحي: مباريات فرقي اليوم (مرة واحدة يوميًا بعد الثامنة صباحًا)
  if (s.notify.teams && isMine) {
    const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: s.tz === 'auto' ? undefined : s.tz }).format(d);
    const day = ymd(new Date());
    const hour = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: s.tz === 'auto' ? undefined : s.tz }).format(new Date());
    if (hour >= 8 && !s.notified['day:' + day]) {
      const todays = matches.filter(m => m.state === 'pre' && isMine(m) && ymd(new Date(m.date)) === day && new Date(m.date) > now)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      if (todays.length) {
        show(todays.length === 1 ? '⚽ مباراة فريقك اليوم' : `⚽ ${todays.length} مباريات لفرقك اليوم`,
          todays.slice(0, 4).map(m => `${fmtTime(new Date(m.date))} — ${matchTitle(m)}`).join('\n'), 'day:' + day, { id: todays[0].id });
        mark('day:' + day);
      }
    }
  }
  for (const m of matches) {
    const followed = s.notify.teams && (isMine ? isMine(m) : (store.isFollowedTeam(m.src, m.home.id) || store.isFollowedTeam(m.src, m.away.id)));
    const manual = !!s.reminders[m.id];
    if (!followed && !manual) continue;
    const t = new Date(m.date).getTime();
    const lg = LEAGUE_MAP[m.league]?.name || '';
    if (m.state === 'pre' && t - now <= lead && t - now > -5 * 60e3 && !s.notified['pre:' + m.id]) {
      const mins = Math.max(1, Math.round((t - now) / 60e3));
      const tv = (LEAGUE_MAP[m.league]?.tv || []).join('، ');
      show(`⏰ بعد ${mins} دقيقة: ${matchTitle(m)}`, `${lg} — الساعة ${fmtTime(new Date(t))}${tv ? ' — على ' + tv : ''}`, 'pre:' + m.id, { id: m.id });
      mark('pre:' + m.id);
    }
    if (s.notify.kickoff && m.state === 'in' && lastSeen[m.id] !== 'in' && !s.notified['ko:' + m.id]) {
      show(`⚽ انطلقت المباراة: ${matchTitle(m)}`, lg, 'ko:' + m.id, { id: m.id });
      mark('ko:' + m.id);
    }
    if (s.notify.results && m.state === 'post' && now - t < 5 * 3600e3 && !s.notified['ft:' + m.id]) {
      show(`🏁 النتيجة النهائية: ${teamName(m.home.name)} ${m.home.score ?? ''} - ${m.away.score ?? ''} ${teamName(m.away.name)}`, lg, 'ft:' + m.id, { id: m.id });
      mark('ft:' + m.id);
    }
    if (lastSeen[m.id] !== m.state) { lastSeen[m.id] = m.state; changed = true; }
  }
  if (changed) {
    for (const k in lastSeen) if (!matches.some(m => m.id === k)) delete lastSeen[k];
    store.set({ lastSeen });
  }
}

export function toggleReminder(m) {
  const reminders = { ...store.get().reminders };
  if (reminders[m.id]) delete reminders[m.id];
  else reminders[m.id] = { at: m.date, title: matchTitle(m), league: m.league };
  store.set({ reminders });
  return !!reminders[m.id];
}

/* ---------- ملف تقويم .ics (تذكير مضمون حتى لو كان التطبيق مغلقًا) ---------- */
const icsDate = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s) => String(s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');

export function buildICS(matches) {
  const lead = store.get().notify.lead || 30;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hadaf//Matches//AR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:مباريات هدف'];
  for (const m of matches) {
    const L = LEAGUE_MAP[m.league];
    const tv = (L?.tv || []).join('، ');
    lines.push('BEGIN:VEVENT', `UID:${m.id}@hadaf`, `DTSTAMP:${icsDate(Date.now())}`, `DTSTART:${icsDate(m.date)}`,
      `DTEND:${icsDate(new Date(m.date).getTime() + 115 * 60e3)}`, `SUMMARY:${esc('⚽ ' + matchTitle(m))}`,
      `DESCRIPTION:${esc([L?.name, tv && 'القنوات: ' + tv].filter(Boolean).join('\n'))}`, `LOCATION:${esc(m.venue)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(matchTitle(m))}`, `TRIGGER:-PT${lead}M`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadICS(matches, name = 'hadaf-matches.ics') {
  const blob = new Blob([buildICS(matches)], { type: 'text/calendar;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
