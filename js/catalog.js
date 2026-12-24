// كتالوج البطولات — المصدر: espn (مجاني بلا مفتاح) أو tsdb (TheSportsDB المجاني)
// tv: القنوات الناقلة في المنطقة العربية (تقديرية حسب حقوق البث المعروفة — عدّلها هنا عند تغيّر الحقوق)

export const REGIONS = [
  { id: 'intl', name: 'دولية ومنتخبات', icon: '🌍' },
  { id: 'arab', name: 'الدوريات العربية', icon: '🌙' },
  { id: 'europe', name: 'أوروبا', icon: '🇪🇺' },
  { id: 'africa', name: 'أفريقيا', icon: '🌍' },
  { id: 'asia', name: 'آسيا', icon: '🌏' },
  { id: 'latam', name: 'أمريكا اللاتينية', icon: '🌎' },
  { id: 'namerica', name: 'أمريكا الشمالية', icon: '🌎' },
];

const BEIN = ['beIN SPORTS'];

export const LEAGUES = [
  // دولية
  { id: 'fifa.world', name: 'كأس العالم', region: 'intl', flag: '🏆', type: 'nations', tv: BEIN },
  { id: 'fifa.worldq.caf', name: 'تصفيات كأس العالم - أفريقيا', region: 'intl', flag: '🌍', type: 'nations' },
  { id: 'fifa.worldq.afc', name: 'تصفيات كأس العالم - آسيا', region: 'intl', flag: '🌏', type: 'nations' },
  { id: 'fifa.worldq.uefa', name: 'تصفيات كأس العالم - أوروبا', region: 'intl', flag: '🇪🇺', type: 'nations' },
  { id: 'fifa.worldq.conmebol', name: 'تصفيات كأس العالم - أمريكا الجنوبية', region: 'intl', flag: '🌎', type: 'nations' },
  { id: 'fifa.worldq.concacaf', name: 'تصفيات كأس العالم - الكونكاكاف', region: 'intl', flag: '🌎', type: 'nations' },
  { id: 'fifa.friendly', name: 'مباريات ودية دولية', region: 'intl', flag: '🤝', type: 'nations' },
  { id: 'fifa.cwc', name: 'كأس العالم للأندية', region: 'intl', flag: '🏆' },
  { id: 'fifa.world.u20', name: 'كأس العالم للشباب', region: 'intl', flag: '🏆', type: 'nations' },
  { id: 'fifa.world.u17', name: 'كأس العالم للناشئين', region: 'intl', flag: '🏆', type: 'nations' },
  { id: 'global.gulf_cup', name: 'كأس الخليج العربي', region: 'intl', flag: '🌙', type: 'nations' },

  // عربية
  { id: 'egy.1', tsdb: '4829', tsdbName: 'Egyptian Premier League', src: 'tsdb', name: 'الدوري المصري الممتاز', region: 'arab', flag: '🇪🇬', tv: ['ON Time Sports'] },
  { id: 'egy.ecup', src: 'static', file: 'data/egypt-cup.json', name: 'كأس مصر', region: 'arab', flag: '🇪🇬', tv: ['ON Sport'] },
  { id: 'egy.cup', tsdb: '5185', tsdbName: 'Egypt League Cup', src: 'tsdb', name: 'كأس الرابطة المصرية', region: 'arab', flag: '🇪🇬', tv: ['ON Time Sports'] },
  { id: 'ksa.1', name: 'دوري روشن السعودي', region: 'arab', flag: '🇸🇦', tv: ['ثمانية', 'SSC'] },
  { id: 'ksa.kings.cup', name: 'كأس خادم الحرمين الشريفين', region: 'arab', flag: '🇸🇦', tv: ['SSC'] },
  { id: 'mar.1', tsdb: '4520', tsdbName: 'Moroccan Championship', src: 'tsdb', name: 'البطولة المغربية', region: 'arab', flag: '🇲🇦', tv: ['الرياضية المغربية'] },
  { id: 'tun.1', tsdb: '4828', tsdbName: 'Tunisian Ligue 1', src: 'tsdb', name: 'الرابطة التونسية المحترفة', region: 'arab', flag: '🇹🇳', tv: ['الوطنية التونسية'] },
  { id: 'alg.1', tsdb: '4753', tsdbName: 'Algerian Ligue 1', src: 'tsdb', name: 'الرابطة الجزائرية المحترفة', region: 'arab', flag: '🇩🇿', tv: ['التلفزيون الجزائري'] },
  { id: 'qat.1', tsdb: '4663', tsdbName: 'Qatar Stars League', src: 'tsdb', name: 'دوري نجوم قطر', region: 'arab', flag: '🇶🇦', tv: ['الكأس'] },

  // أوروبا
  { id: 'uefa.champions', name: 'دوري أبطال أوروبا', region: 'europe', flag: '⭐', tv: BEIN },
  { id: 'uefa.europa', name: 'الدوري الأوروبي', region: 'europe', flag: '🟠', tv: BEIN },
  { id: 'uefa.europa.conf', name: 'دوري المؤتمر الأوروبي', region: 'europe', flag: '🟢', tv: BEIN },
  { id: 'uefa.nations', name: 'دوري الأمم الأوروبية', region: 'europe', flag: '🇪🇺', type: 'nations' },
  { id: 'uefa.euro', name: 'كأس الأمم الأوروبية', region: 'europe', flag: '🇪🇺', type: 'nations', tv: BEIN },
  { id: 'eng.1', name: 'الدوري الإنجليزي الممتاز', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', tv: BEIN },
  { id: 'eng.fa', name: 'كأس الاتحاد الإنجليزي', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'eng.league_cup', name: 'كأس الرابطة الإنجليزية', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'eng.2', name: 'دوري البطولة الإنجليزية', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'esp.1', name: 'الدوري الإسباني', region: 'europe', flag: '🇪🇸' },
  { id: 'esp.copa_del_rey', name: 'كأس ملك إسبانيا', region: 'europe', flag: '🇪🇸' },
  { id: 'ita.1', name: 'الدوري الإيطالي', region: 'europe', flag: '🇮🇹' },
  { id: 'ita.coppa_italia', name: 'كأس إيطاليا', region: 'europe', flag: '🇮🇹' },
  { id: 'ger.1', name: 'الدوري الألماني', region: 'europe', flag: '🇩🇪' },
  { id: 'ger.dfb_pokal', name: 'كأس ألمانيا', region: 'europe', flag: '🇩🇪' },
  { id: 'fra.1', name: 'الدوري الفرنسي', region: 'europe', flag: '🇫🇷', tv: BEIN },
  { id: 'fra.coupe_de_france', name: 'كأس فرنسا', region: 'europe', flag: '🇫🇷' },
  { id: 'por.1', name: 'الدوري البرتغالي', region: 'europe', flag: '🇵🇹' },
  { id: 'ned.1', name: 'الدوري الهولندي', region: 'europe', flag: '🇳🇱' },
  { id: 'tur.1', name: 'الدوري التركي', region: 'europe', flag: '🇹🇷' },
  { id: 'bel.1', name: 'الدوري البلجيكي', region: 'europe', flag: '🇧🇪' },
  { id: 'sco.1', name: 'الدوري الاسكتلندي', region: 'europe', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿' },

  // أفريقيا
  { id: 'caf.champions', name: 'دوري أبطال أفريقيا', region: 'africa', flag: '🏆', tv: BEIN },
  { id: 'caf.confed', name: 'كأس الكونفدرالية الأفريقية', region: 'africa', flag: '🏆', tv: BEIN },
  { id: 'caf.nations', name: 'كأس الأمم الأفريقية', region: 'africa', flag: '🌍', type: 'nations', tv: BEIN },
  { id: 'caf.nations_qual', name: 'تصفيات كأس الأمم الأفريقية', region: 'africa', flag: '🌍', type: 'nations' },
  { id: 'caf.championship', name: 'بطولة أمم أفريقيا للمحليين', region: 'africa', flag: '🌍', type: 'nations' },
  { id: 'rsa.1', name: 'الدوري الجنوب أفريقي', region: 'africa', flag: '🇿🇦' },

  // آسيا
  { id: 'afc.champions', name: 'دوري أبطال آسيا للنخبة', region: 'asia', flag: '🏆' },
  { id: 'afc.asian.cup', name: 'كأس آسيا', region: 'asia', flag: '🌏', type: 'nations' },
  { id: 'afc.cupq', name: 'تصفيات كأس آسيا', region: 'asia', flag: '🌏', type: 'nations' },
  { id: 'jpn.1', name: 'الدوري الياباني', region: 'asia', flag: '🇯🇵' },
  { id: 'aus.1', name: 'الدوري الأسترالي', region: 'asia', flag: '🇦🇺' },
  { id: 'ind.1', name: 'الدوري الهندي', region: 'asia', flag: '🇮🇳' },

  // أمريكا اللاتينية
  { id: 'conmebol.libertadores', name: 'كأس ليبرتادوريس', region: 'latam', flag: '🏆' },
  { id: 'conmebol.sudamericana', name: 'كوبا سودأمريكانا', region: 'latam', flag: '🏆' },
  { id: 'conmebol.america', name: 'كوبا أمريكا', region: 'latam', flag: '🌎', type: 'nations' },
  { id: 'bra.1', name: 'الدوري البرازيلي', region: 'latam', flag: '🇧🇷' },
  { id: 'bra.copa_do_brazil', name: 'كأس البرازيل', region: 'latam', flag: '🇧🇷' },
  { id: 'arg.1', name: 'الدوري الأرجنتيني', region: 'latam', flag: '🇦🇷' },
  { id: 'col.1', name: 'الدوري الكولومبي', region: 'latam', flag: '🇨🇴' },
  { id: 'chi.1', name: 'الدوري التشيلي', region: 'latam', flag: '🇨🇱' },
  { id: 'uru.1', name: 'الدوري الأوروغوياني', region: 'latam', flag: '🇺🇾' },
  { id: 'per.1', name: 'الدوري البيروفي', region: 'latam', flag: '🇵🇪' },
  { id: 'ecu.1', name: 'الدوري الإكوادوري', region: 'latam', flag: '🇪🇨' },

  // أمريكا الشمالية
  { id: 'usa.1', name: 'الدوري الأمريكي MLS', region: 'namerica', flag: '🇺🇸' },
  { id: 'mex.1', name: 'الدوري المكسيكي', region: 'namerica', flag: '🇲🇽' },
  { id: 'concacaf.nations.league', name: 'دوري أمم الكونكاكاف', region: 'namerica', flag: '🌎', type: 'nations' },
];

export const LEAGUE_MAP = Object.fromEntries(LEAGUES.map(l => [l.id, l]));
// بطولات TheSportsDB التي نعرفها بالاسم (قد يلعب الفريق في بطولة قارية)
export const TSDB_NAMES = [
  [/CAF Champions/i, 'caf.champions'], [/CAF Confed/i, 'caf.confed'], [/Africa Cup of Nations Qual/i, 'caf.nations_qual'],
  [/Africa Cup of Nations/i, 'caf.nations'], [/World Cup Qual.*Africa|WC Qual.*CAF/i, 'fifa.worldq.caf'], [/FIFA Club World/i, 'fifa.cwc'],
  [/FIFA World Cup/i, 'fifa.world'], [/AFC Champions/i, 'afc.champions'], [/Arab Cup|Arab Club/i, null], [/Friendl/i, 'fifa.friendly'],
];
// الاختيارات الافتراضية لأي مستخدم جديد (اختيارات صاحب التطبيق وترتيبه حسب الأهمية)
export const DEFAULT_LEAGUES = ['egy.cup', 'egy.1', 'egy.ecup', 'uefa.champions', 'eng.1', 'esp.1', 'caf.champions', 'eng.league_cup', 'eng.fa', 'uefa.europa', 'uefa.europa.conf', 'uefa.nations', 'uefa.euro', 'fifa.world', 'esp.copa_del_rey', 'ger.1', 'ger.dfb_pokal', 'fra.coupe_de_france', 'fra.1', 'ita.coppa_italia', 'caf.confed', 'caf.nations', 'caf.nations_qual', 'conmebol.sudamericana', 'fifa.worldq.caf', 'fifa.worldq.uefa', 'fifa.friendly', 'fifa.cwc', 'tur.1'];
export const DEFAULT_TEAMS = [
  { id: '138995', src: 'tsdb', league: 'egy.1', name: 'Al Ahly', logo: 'https://r2.thesportsdb.com/images/media/team/badge/x8753q1751421890.png' },
  { id: '86', src: 'espn', league: 'esp.1', name: 'Real Madrid', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
  { id: '83', src: 'espn', league: 'esp.1', name: 'Barcelona', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png' },
  { id: '360', src: 'espn', league: 'eng.1', name: 'Manchester United', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png' },
  { id: '364', src: 'espn', league: 'eng.1', name: 'Liverpool', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' },
  { id: '8392', src: 'espn', league: 'caf.champions', name: 'Zamalek', logo: '' },
  { id: '160', src: 'espn', league: 'uefa.champions', name: 'Paris Saint-Germain', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png' },
  { id: '997', src: 'espn', league: 'tur.1', name: 'Trabzonspor', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/997.png' },
  { id: '367', src: 'espn', league: 'eng.1', name: 'Tottenham Hotspur', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png' },
  { id: '132', src: 'espn', league: 'uefa.champions', name: 'Bayern Munich', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png' },
  { id: '359', src: 'espn', league: 'eng.1', name: 'Arsenal', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
  { id: '363', src: 'espn', league: 'eng.1', name: 'Chelsea', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
  { id: '382', src: 'espn', league: 'eng.1', name: 'Manchester City', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png' },
  { id: '1068', src: 'espn', league: 'esp.1', name: 'Atlético Madrid', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png' },
  { id: '20220', src: 'espn', league: 'caf.champions', name: 'Pyramids FC', logo: '' },
];

// أسماء عربية لأشهر الأندية والمنتخبات (المفتاح: الاسم الإنجليزي كما يصل من المصدر)
export const TEAM_AR = {
  // إنجلترا
  'Arsenal': 'آرسنال', 'Chelsea': 'تشيلسي', 'Liverpool': 'ليفربول', 'Manchester City': 'مانشستر سيتي',
  'Manchester United': 'مانشستر يونايتد', 'Tottenham Hotspur': 'توتنهام', 'Newcastle United': 'نيوكاسل',
  'Aston Villa': 'أستون فيلا', 'West Ham United': 'وست هام', 'Everton': 'إيفرتون', 'Brighton & Hove Albion': 'برايتون',
  'Crystal Palace': 'كريستال بالاس', 'Fulham': 'فولهام', 'Brentford': 'برينتفورد', 'Wolverhampton Wanderers': 'وولفرهامبتون',
  'Nottingham Forest': 'نوتنغهام فورست', 'AFC Bournemouth': 'بورنموث', 'Leeds United': 'ليدز يونايتد', 'Sunderland': 'سندرلاند',
  'Burnley': 'بيرنلي', 'Leicester City': 'ليستر سيتي', 'Ipswich Town': 'إبسويتش', 'Coventry City': 'كوفنتري سيتي', 'Hull City': 'هال سيتي', 'Middlesbrough': 'ميدلسبره', 'Norwich City': 'نورويتش', 'Watford': 'واتفورد', 'West Bromwich Albion': 'وست بروميتش', 'Southampton': 'ساوثهامبتون',
  // إسبانيا
  'Real Madrid': 'ريال مدريد', 'Barcelona': 'برشلونة', 'Atlético Madrid': 'أتلتيكو مدريد', 'Atletico Madrid': 'أتلتيكو مدريد',
  'Sevilla': 'إشبيلية', 'Real Betis': 'ريال بيتيس', 'Valencia': 'فالنسيا', 'Villarreal': 'فياريال', 'Real Sociedad': 'ريال سوسيداد',
  'Athletic Club': 'أتلتيك بلباو', 'Girona': 'جيرونا', 'Celta Vigo': 'سيلتا فيغو', 'Osasuna': 'أوساسونا', 'Getafe': 'خيتافي',
  // إيطاليا
  'Juventus': 'يوفنتوس', 'AC Milan': 'ميلان', 'Internazionale': 'إنتر ميلان', 'Inter Milan': 'إنتر ميلان', 'Napoli': 'نابولي',
  'AS Roma': 'روما', 'Roma': 'روما', 'Lazio': 'لاتسيو', 'Atalanta': 'أتالانتا', 'Fiorentina': 'فيورنتينا', 'Bologna': 'بولونيا', 'Torino': 'تورينو',
  // ألمانيا
  'Bayern Munich': 'بايرن ميونخ', 'Borussia Dortmund': 'بوروسيا دورتموند', 'Bayer Leverkusen': 'باير ليفركوزن',
  'RB Leipzig': 'لايبزيغ', 'Eintracht Frankfurt': 'آينتراخت فرانكفورت', 'VfB Stuttgart': 'شتوتغارت', 'Borussia Mönchengladbach': 'مونشنغلادباخ',
  'VfL Wolfsburg': 'فولفسبورغ', 'SC Freiburg': 'فرايبورغ',
  // فرنسا
  'Paris Saint-Germain': 'باريس سان جيرمان', 'Marseille': 'مارسيليا', 'Lyon': 'ليون', 'Monaco': 'موناكو', 'AS Monaco': 'موناكو',
  'Lille': 'ليل', 'Nice': 'نيس', 'Lens': 'لانس', 'Rennes': 'رين', 'Stade Rennais': 'رين',
  // أخرى أوروبا
  'Benfica': 'بنفيكا', 'Porto': 'بورتو', 'FC Porto': 'بورتو', 'Sporting CP': 'سبورتنغ لشبونة', 'Ajax': 'أياكس', 'Ajax Amsterdam': 'أياكس',
  'PSV Eindhoven': 'آيندهوفن', 'Feyenoord': 'فينورد', 'Galatasaray': 'غلطة سراي', 'Fenerbahce': 'فنربخشة', 'Fenerbahçe': 'فنربخشة',
  'Besiktas': 'بشكتاش', 'Celtic': 'سيلتيك', 'Rangers': 'رينجرز', 'Club Brugge': 'كلوب بروج',
  // السعودية
  'Al Hilal': 'الهلال', 'Al-Hilal': 'الهلال', 'Al Nassr': 'النصر', 'Al-Nassr': 'النصر', 'Al Ittihad': 'الاتحاد', 'Al-Ittihad': 'الاتحاد',
  'Al Ahli': 'الأهلي السعودي', 'Al-Ahli': 'الأهلي السعودي', 'Al Shabab': 'الشباب', 'Al Ettifaq': 'الاتفاق', 'Al Taawoun': 'التعاون',
  'Al Qadsiah': 'القادسية', 'Al Fateh': 'الفتح', 'Al Fayha': 'الفيحاء', 'Al Khaleej': 'الخليج', 'Al Raed': 'الرائد', 'Damac': 'ضمك',
  'Al Okhdood': 'الأخدود', 'Al Riyadh': 'الرياض', 'Al Kholood': 'الخلود', 'Al Najma': 'النجمة', 'Al Hazem': 'الحزم', 'NEOM': 'نيوم',
  // مصر
  'Al Ahly': 'الأهلي', 'Al Ahly SC': 'الأهلي', 'Zamalek': 'الزمالك', 'Zamalek SC': 'الزمالك', 'Pyramids': 'بيراميدز', 'Pyramids FC': 'بيراميدز',
  'Al Masry': 'المصري', 'Ismaily': 'الإسماعيلي', 'Ismaily SC': 'الإسماعيلي', 'Future FC': 'مودرن سبورت', 'Modern Sport': 'مودرن سبورت',
  'ENPPI': 'إنبي', 'Smouha': 'سموحة', 'Al Ittihad Alexandria': 'الاتحاد السكندري', 'El Gouna': 'الجونة', 'Ceramica Cleopatra': 'سيراميكا كليوباترا',
  'Pharco': 'فاركو', 'Wadi Degla': 'وادي دجلة', "Tala'ea El Gaish": 'طلائع الجيش', 'El Mokawloon': 'المقاولون العرب', 'Arab Contractors': 'المقاولون العرب',
  'National Bank of Egypt': 'البنك الأهلي', 'ZED': 'زد', 'ZED FC': 'زد', 'Ghazl El Mahalla': 'غزل المحلة', 'Petrojet': 'بتروجت', 'El Gouna FC': 'الجونة',
  'Haras El Hodoud': 'حرس الحدود', 'Al-Mokawloon al-Arab': 'المقاولون العرب', 'Abou Qir Fertilizers': 'أبو قير للأسمدة', 'Asyut Petroleum': 'بترول أسيوط', 'El Qanah': 'القناة', 'Aswan SC': 'أسوان', 'Aswan': 'أسوان', 'El Dakhleya': 'الداخلية', 'Misr Lel Makkasa': 'مصر المقاصة', 'Ittihad Alexandria': 'الاتحاد السكندري', 'Kahraba Ismailia': 'كهرباء الإسماعيلية', 'Al Mokawloon Al Arab': 'المقاولون العرب',
  // شمال أفريقيا
  'Wydad Casablanca': 'الوداد', 'Wydad AC': 'الوداد', 'Raja Casablanca': 'الرجاء', 'Raja CA': 'الرجاء', 'AS FAR': 'الجيش الملكي', 'RS Berkane': 'نهضة بركان',
  'Esperance de Tunis': 'الترجي', 'Espérance de Tunis': 'الترجي', 'Etoile du Sahel': 'النجم الساحلي', 'Club Africain': 'الإفريقي', 'CS Sfaxien': 'الصفاقسي',
  'MC Alger': 'مولودية الجزائر', 'CR Belouizdad': 'شباب بلوزداد', 'JS Kabylie': 'شبيبة القبائل', 'USM Alger': 'اتحاد العاصمة',
  'Mamelodi Sundowns': 'صن داونز', 'Orlando Pirates': 'أورلاندو بايرتس', 'Kaizer Chiefs': 'كايزر تشيفز', 'TP Mazembe': 'مازيمبي',
  'Al Sadd': 'السد', 'Al Duhail': 'الدحيل', 'Al Rayyan': 'الريان', 'Al Gharafa': 'الغرافة', 'Al Ain': 'العين', 'Shabab Al Ahli': 'شباب الأهلي',
  // أمريكا
  'Inter Miami CF': 'إنتر ميامي', 'LA Galaxy': 'لوس أنجلوس جالاكسي', 'Flamengo': 'فلامنغو', 'Palmeiras': 'بالميراس', 'Boca Juniors': 'بوكا جونيورز',
  'River Plate': 'ريفر بليت', 'Corinthians': 'كورينثيانز', 'São Paulo': 'ساو باولو', 'Santos': 'سانتوس', 'Fluminense': 'فلومينينسي',
  'Botafogo': 'بوتافوغو', 'Club América': 'كلوب أمريكا', 'Monterrey': 'مونتيري',
  // منتخبات
  'Egypt': 'مصر', 'Saudi Arabia': 'السعودية', 'Morocco': 'المغرب', 'Algeria': 'الجزائر', 'Tunisia': 'تونس', 'Qatar': 'قطر',
  'United Arab Emirates': 'الإمارات', 'Iraq': 'العراق', 'Jordan': 'الأردن', 'Syria': 'سوريا', 'Lebanon': 'لبنان', 'Palestine': 'فلسطين',
  'Kuwait': 'الكويت', 'Oman': 'عُمان', 'Bahrain': 'البحرين', 'Yemen': 'اليمن', 'Libya': 'ليبيا', 'Sudan': 'السودان', 'Mauritania': 'موريتانيا',
  'Comoros': 'جزر القمر', 'Brazil': 'البرازيل', 'Argentina': 'الأرجنتين', 'France': 'فرنسا', 'England': 'إنجلترا', 'Spain': 'إسبانيا',
  'Germany': 'ألمانيا', 'Italy': 'إيطاليا', 'Portugal': 'البرتغال', 'Netherlands': 'هولندا', 'Belgium': 'بلجيكا', 'Croatia': 'كرواتيا',
  'Uruguay': 'الأوروغواي', 'Colombia': 'كولومبيا', 'Mexico': 'المكسيك', 'USA': 'الولايات المتحدة', 'United States': 'الولايات المتحدة',
  'Canada': 'كندا', 'Japan': 'اليابان', 'South Korea': 'كوريا الجنوبية', 'Australia': 'أستراليا', 'Iran': 'إيران', 'Senegal': 'السنغال',
  'Nigeria': 'نيجيريا', 'Ghana': 'غانا', 'Cameroon': 'الكاميرون', 'Ivory Coast': 'كوت ديفوار', "Côte d'Ivoire": 'كوت ديفوار',
  'Mali': 'مالي', 'South Africa': 'جنوب أفريقيا', 'Switzerland': 'سويسرا', 'Denmark': 'الدنمارك', 'Poland': 'بولندا', 'Turkey': 'تركيا',
  'Türkiye': 'تركيا', 'Ecuador': 'الإكوادور', 'Chile': 'تشيلي', 'Peru': 'بيرو', 'Paraguay': 'باراغواي', 'Scotland': 'اسكتلندا', 'Wales': 'ويلز',
  'Austria': 'النمسا', 'Norway': 'النرويج', 'Sweden': 'السويد', 'Serbia': 'صربيا', 'Ukraine': 'أوكرانيا', 'Czechia': 'التشيك', 'Hungary': 'المجر',
};

// القاموس الكامل (data/teams-ar.json) يُحمَّل عند البدء؛ الأسماء المكتوبة يدويًا أعلاه لها الأولوية
const STOPW = new Set(['fc', 'sc', 'cf', 'ac', 'cd', 'ca', 'cs', 'as', 'us', 'rc', 'sd', 'ud', 'afc', 'sk', 'fk', 'club', 'de', 'the']);
const nkey = (n = '') => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ')
  .split(/\s+/).filter(w => w && !STOPW.has(w)).join(' ');
const NORM = new Map(); // اسم مُطبَّع ← الاسم العربي (لمطابقة "CD Primeiro de Agosto" مع "Primeiro de Agosto")
const indexName = (k, v) => { const n = nkey(k); if (n && !NORM.has(n)) NORM.set(n, v); };
export function addNames(dict) {
  for (const k in TEAM_AR) indexName(k, TEAM_AR[k]);
  for (const k in dict) { if (!(k in TEAM_AR)) TEAM_AR[k] = dict[k]; indexName(k, TEAM_AR[k]); }
}
const stripSuffix = (n) => n?.replace(/\s+(FC|SC|CF|AC|CD|SK|FK|AFC)$/, '').replace(/^(FC|CD|CA|AC|SC|AS)\s+/, '');
const base = (n) => TEAM_AR[n] || TEAM_AR[stripSuffix(n)] || NORM.get(nkey(n));
// أنماط عامة: فرق الشباب، والمباريات التي لم يتحدد طرفاها بعد
const PATTERNS = [
  [/^(.+?) U-?(17|19|20|21|23)$/, (m, t, a) => `${teamName(t)} تحت ${a} سنة`],
  [/^Group ([A-L]) Winner$/, (m, g) => `متصدر المجموعة ${g}`],
  [/^Group ([A-L]) 2nd Place$/, (m, g) => `وصيف المجموعة ${g}`],
  [/^3rd Place Group ([A-L/]+)$/, (m, g) => `ثالث المجموعة ${g}`],
  [/^Round of (\d+) (\d+) Winner$/, (m, r, i) => `الفائز ${i} من دور الـ${r}`],
  [/^(Quarterfinal|Semifinal) (\d+) (Winner|Loser)$/, (m, r, i, w) => `${w === 'Winner' ? 'الفائز' : 'الخاسر'} من ${r === 'Semifinal' ? 'نصف النهائي' : 'ربع النهائي'} ${i}`],
  [/^TBD.*$/, () => 'يُحدد لاحقًا'],
];
// الاسم الإنجليزي من الاسم العربي (لبيانات يلا كورة) حتى تُطابَق الفرق المتابَعة وتظهر شعاراتها
const arKey = (s = '') => s.normalize('NFKD').replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/^نادي\s+/, '').replace(/\s+(الرياضي|للاسمده|للأسمدة)$/, '').replace(/[^ء-ي0-9]/g, '');
let AR_EN = null, arSize = 0;
export function enFromAr(ar) {
  const size = Object.keys(TEAM_AR).length;
  if (!AR_EN || size !== arSize) {
    AR_EN = new Map(); arSize = size;
    for (const [en, a] of Object.entries(TEAM_AR)) { const k = arKey(a); if (k && !AR_EN.has(k)) AR_EN.set(k, en); }
  }
  return AR_EN.get(arKey(ar)) || '';
}

export function teamName(n) {
  if (!n) return n;
  const b = base(n); if (b) return b;
  for (const [re, f] of PATTERNS) { const m = n.match(re); if (m) return f(...m); }
  return n;
}

export const TIMEZONES = [
  ['auto', 'توقيت جهازي'], ['Africa/Cairo', 'القاهرة'], ['Asia/Riyadh', 'الرياض / الكويت / الدوحة'], ['Asia/Dubai', 'دبي / مسقط'],
  ['Africa/Casablanca', 'الدار البيضاء'], ['Africa/Algiers', 'الجزائر / تونس'], ['Asia/Baghdad', 'بغداد'], ['Asia/Amman', 'عمّان / دمشق / بيروت'],
  ['Europe/London', 'لندن'], ['Europe/Berlin', 'برلين / باريس'], ['America/New_York', 'نيويورك'],
];

export const THEMES = [
  { id: 'night', name: 'ليلي', sw: ['#0b1220', '#22c55e'] },
  { id: 'day', name: 'نهاري', sw: ['#f5f7fb', '#16a34a'] },
  { id: 'pitch', name: 'الملعب', sw: ['#0d3b23', '#a3e635'] },
  { id: 'gold', name: 'ذهبي', sw: ['#0c0c0c', '#eab308'] },
  { id: 'royal', name: 'أزرق ملكي', sw: ['#0a1740', '#38bdf8'] },
  { id: 'maroon', name: 'عنابي', sw: ['#2a0a14', '#f43f5e'] },
  { id: 'auto', name: 'تلقائي', sw: ['#0b1220', '#f5f7fb'] },
];
