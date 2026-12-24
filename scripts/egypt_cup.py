"""يبني data/egypt-cup.json من صفحات «كأس مصر» على يلا كورة (يُشغَّل تلقائيًا من GitHub Actions).

لا يحتاج مكتبات خارجية. لا يكتب الملف إلا إذا تغيّرت المباريات فعلًا (لتجنّب commits بلا داعٍ).
الاستخدام: python scripts/egypt_cup.py data/egypt-cup.json
"""
import html, json, re, sys, time, urllib.request
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

BASE = 'https://www.yallakora.com'
FIXTURES = BASE + '/tour-fixtures/111/%d9%83%d8%a3%d8%b3-%d9%85%d8%b5%d8%b1'
CAIRO = ZoneInfo('Africa/Cairo')
UA = {'User-Agent': 'Mozilla/5.0 (compatible; HadafFixturesBot/1.0; +https://mishkatapps.github.io/hadaf-app/)'}


def get(url):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:
            print('retry', url, e, file=sys.stderr)
            time.sleep(10 * (i + 1))
    raise SystemExit('fetch failed: ' + url)


def text(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()


def pick(pattern, s, flags=re.S):
    m = re.search(pattern, s, flags)
    return m.group(1) if m else ''


def to_iso(daymonth, hhmm, now):
    """'18-11' + '17:00' بتوقيت القاهرة ← ISO بتوقيت UTC، مع اختيار السنة الأقرب لليوم."""
    m = re.search(r'(\d{1,2})-(\d{1,2})', daymonth)
    if not m:
        return None
    d, mo = int(m.group(1)), int(m.group(2))
    h, mi = (int(x) for x in (hhmm or '00:00').split(':')[:2]) if re.match(r'\d{1,2}:\d{2}', hhmm or '') else (0, 0)
    best = None
    for y in (now.year - 1, now.year, now.year + 1):
        try:
            dt = datetime(y, mo, d, h, mi, tzinfo=CAIRO)
        except ValueError:
            continue
        if best is None or abs((dt - now).total_seconds()) < abs((best - now).total_seconds()):
            best = dt
    return best.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%MZ') if best else None


def logo(block):
    u = pick(r'<img[^>]+src="([^"]+)"', block)
    return u.replace('\\', '/') if u and 'Generic' not in u else ''


def parse_round(page, round_name, now):
    out = []
    items = re.split(r'<div class="([^"]*\bliItem\b[^"]*)">', page)
    # items: [قبل، class1، محتوى1، class2، محتوى2 ...]
    for cls, body in zip(items[1::2], items[2::2]):
        mid = pick(r'/match/(\d+)/', body)
        if not mid:
            continue
        a = pick(r'<div class="teams teamA">(.*?)</div>', body)
        b = pick(r'<div class="teams teamB">(.*?)</div>', body)
        date_raw = pick(r'<div class="date">(.*?)<span>', body)
        hhmm = text(pick(r'<div class="date">.*?<span>(.*?)</span>', body))
        status = text(pick(r'<div class="matchStatus">(.*?)</div>', body))
        scores = [text(x) for x in re.findall(r'<span class="score">(.*?)</span>', pick(r'<div class="MResult">(.*?)</div>', body))]
        iso = to_iso(text(date_raw), hhmm, now)
        if not iso:
            continue
        c = cls.lower()
        if 'finish' in c or 'انته' in status:
            state = 'post'
        elif 'live' in c or 'now' in c or 'جارية' in status or 'الشوط' in status:
            state = 'in'
        elif 'تأجيل' in status or 'مؤجل' in status or 'إلغاء' in status or 'ملغ' in status:
            state = 'off'
        else:
            state = 'pre'
        sc = lambda i: (int(scores[i]) if i < len(scores) and scores[i].isdigit() else None)
        hs, as_ = sc(0), sc(1)
        out.append({
            'id': mid, 'date': iso, 'state': state, 'status': status, 'round': round_name,
            'tv': text(pick(r'<div class="channel[^"]*">(.*?)</div>', body)),
            'home': {'name': text(pick(r'<p>(.*?)</p>', a)), 'logo': logo(a), 'score': hs},
            'away': {'name': text(pick(r'<p>(.*?)</p>', b)), 'logo': logo(b), 'score': as_},
        })
    return out


def has_live(path):
    """هل توجد مباراة غير منتهية بدأت خلال آخر 4 ساعات (أو تبدأ خلال 10 دقائق)؟"""
    now = datetime.now(timezone.utc)
    with open(path, encoding='utf-8') as f:
        ms = json.load(f)['matches']
    ago = [(now - datetime.fromisoformat(m['date'].replace('Z', '+00:00'))).total_seconds() for m in ms if m['state'] not in ('post', 'off')]
    return any(-600 <= s <= 4 * 3600 for s in ago)


def main(path):
    now = datetime.now(CAIRO)
    first = get(FIXTURES)
    rounds = re.findall(r'<a href="([^"]*fixtures[^"]*roundid=(\d+)[^"]*)"[^>]*>(.*?)</a>', first, re.S)
    seen, matches = set(), {}
    for href, rid, name in rounds:
        if rid in seen:
            continue
        seen.add(rid)
        page = get(BASE + html.unescape(href).split('#')[0])
        time.sleep(1.5)
        for m in parse_round(page, text(name), now):
            matches[m['id']] = m
    if not matches:
        raise SystemExit('no matches parsed — page layout may have changed')
    data = {'source': 'yallakora.com', 'competition': 'كأس مصر',
            'matches': sorted(matches.values(), key=lambda m: (m['date'], m['id']))}
    try:
        old = json.load(open(path, encoding='utf-8'))
    except Exception:
        old = None
    if old and old.get('matches') == data['matches']:
        print('no change', len(data['matches']))
        return
    data['updated'] = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('written', len(data['matches']), 'matches in', len(seen), 'rounds')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--if-live']
    target = args[0] if args else 'data/egypt-cup.json'
    if '--if-live' in sys.argv and not has_live(target):
        print('no live cup match')
        sys.exit(0)
    main(target)
