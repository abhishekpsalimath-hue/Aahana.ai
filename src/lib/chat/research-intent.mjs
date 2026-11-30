const FRESHNESS_PATTERNS = [
  /\\b(?:latest|currently|current|today|tonight|yesterday|this week|this month|recent|breaking|news|as of 20\\d{2}|right now|as of now|as of today|live update|live status|search the web|web search|search online|look online|check online|browse the web|look up online|verify online|on the internet|research|find sources|source links|with sources|cite sources|citations|latest price|current price|new rules|recent studies|new research|developments|announcements|breakthroughs|what happened|what'?s new|deep dive|investigate|verify|evidence|academic papers?|peer-reviewed|official documentation|release notes|version history|this morning|this afternoon|this evening|last night|last week|last month|past 24 hours|past 7 days|up[- ]to[- ]date)\\b/i,
  /\\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\s+20\\d{2}\\b/i,
  /\\b20\\d{2}[-/](?:0?[1-9]|1[0-2])(?:[-/](?:0?[1-9]|[12]\\d|3[01]))?\\b/,
];

const REGIONAL_FRESHNESS = /ಇತ್ತೀಚಿನ|ಇಂದು|ಪ್ರಸ್ತುತ|ಸುದ್ದಿ|ಸಂಶೋಧನೆ|ಮೂಲಗಳೊಂದಿಗೆ|ವೆಬ್ ಹುಡುಕು|ಪರಿಶೀಲಿಸಿ|ಮೂಲಗಳು|ತಾಜಾ|ಇತ್ತೀಚಿನ ಮಾಹಿತಿ|ನಿನ್ನೆ|ಕಳೆದ ರಾತ್ರಿ|ಈ ಬೆಳಿಗ್ಗೆ|ಇಂದು ಬೆಳಿಗ್ಗೆ|ಕಳೆದ ವಾರ|ಕಳೆದ ತಿಂಗಳು|ಇತ್ತೀಚೆಗೆ|ताज़ा|आज|वर्तमान|समाचार|शोध|स्रोतों के साथ|वेब पर खोज|जांचें|साक्ष्य|कल|पिछले सप्ताह|पिछले महीने|आज सुबह|आज शाम|हाल ही में|अभी|சமீபத்திய|இன்று|தற்போதைய|செய்தி|ஆராய்ச்சி|மூலங்களுடன்|தேடுங்கள்|நேற்று|கடந்த வாரம்|கடந்த மாதம்|இன்று காலை|சமீபத்தில்|தற்போது|తాజా|నేడు|ప్రస్తుత|వార్తలు|పరిశోధన|మూలాలతో|వెతకండి|నిన్న|గత వారం|గత నెల|ఈ ఉదయం|ఇటీవల|ప్రస్తుతం|ഏറ്റവും പുതിയ|ഇന്ന്|നിലവിലെ|വാർത്ത|ഗവേഷണം|ഉറവിടങ്ങൾ|തിരയുക|ഇന്നലെ|കഴിഞ്ഞ ആഴ്ച|കഴിഞ്ഞ മാസം|ഇന്ന് രാവിലെ|അടുത്തിടെ|সাম্প্রতিক|আজ|বর্তমান|খবর|গবেষণা|উৎসসহ|খুঁজুন|গতকাল|গত সপ্তাহে|গত মাসে|আজ সকালে|সম্প্রতি|તાજેતરના|આજે|વર્તમાન|સમાચાર|સંશોધન|સ્ત્રોતો સાથે|ગઈકાલે|ગયા અઠવાડિયે|ગયા મહિને|આજે સવારે|તાજેતરમાં|ਤਾਜ਼ਾ|ਅੱਜ|ਮੌਜੂਦਾ|ਖ਼ਬਰਾਂ|ਖੋਜ|ਸਰੋਤਾਂ ਸਮੇਤ|ਕੱਲ੍ਹ|ਪਿਛਲੇ ਹਫ਼ਤੇ|ਅੱਜ ਸਵੇਰੇ|ਹਾਲ ਹੀ ਵਿੱਚ|تازہ ترین|آج|موجودہ|خبریں|تحقیق|ذرائع کے ساتھ|کل|گزشتہ ہفتے|آج صبح|حال ہی میں|أحدث|اليوم|الحالي|أخبار|بحث|مصادر|الليلة الماضية|هذا الصباح|الأسبوع الماضي|الشهر الماضي|مؤخرًا|最新|今天|当前|新闻|研究|来源|昨晚|今天早上|上周|上个月|最近|目前|今日|現在|ニュース|出典|昨夜|今朝|先週|先月|最近|現在|最新|오늘|현재|뉴스|출처|어젯밤|오늘 아침|지난주|지난달|최근|последние|сегодня|текущий|новости|исследования|источники|вчера|прошлой ночью|сегодня утром|на прошлой неделе|недавно|сейчас|último|actualidad|hoy|noticias|investigación|fuentes|anoche|esta mañana|esta tarde|la semana pasada|el mes pasado|recientemente|actualmente|reciente|dernier|aujourd'hui|actualité|nouvelles|recherche|sources|hier soir|ce matin|cet après-midi|la semaine dernière|récemment|actuellement|neueste|heute|aktuell|Nachrichten|Forschung|Quellen|gestern Abend|heute Morgen|letzte Woche|letzten Monat|kürzlich|derzeit/u;

const NEWS_PATTERNS = [
  /\\b(?:news|breaking|headlines|announcements|launched|launch|release|election|results|score|match|market|stocks|weather|forecast|policy update|government update|who won|who is winning|match result|game result|final score|standings|fixtures|schedule|box score|playoff|championship|tournament|latest headlines)\\b/i,
  /ಸುದ್ದಿ|ವಾರ್ತೆ|ಘೋಷಣೆ|ಬಿಡುಗಡೆ|ಚುನಾವಣೆ|ಫಲಿತಾಂಶ|ಮಾರುಕಟ್ಟೆ|ಹವಾಮಾನ/u,
  /समाचार|ख़बर|खबर|घोषणा|जारी|चुनाव|नतीजे|बाज़ार|मौसम/u,
  /செய்தி|அறிவிப்பு|வெளியீடு|தேர்தல்|முடிவுகள்|சந்தை|வானிலை/u,
  /వార్తలు|ప్రకటన|విడుదల|ఎన్నికలు|ఫలితాలు|మార్కెట్|వాతావరణం/u,
  /വാർത്ത|പ്രഖ്യാപനം|പുറത്തിറക്കം|തിരഞ്ഞെടുപ്പ്|ഫലം|വിപണി|കാലാവസ്ഥ/u,
  /খবর|ঘোষণা|প্রকাশ|নির্বাচন|ফলাফল|বাজার|আবহাওয়া/u,
  /સમાચાર|જાહેરાત|પ્રકાશન|ચૂંટણી|પરિણામ|બજાર|હવામાન/u,
  /ਖ਼ਬਰਾਂ|ਐਲਾਨ|ਜਾਰੀ|ਚੋਣ|ਨਤੀਜੇ|ਬਾਜ਼ਾਰ|ਮੌਸਮ/u,
  /أخبار|عاجل|عناوين|إعلان|إطلاق|انتخابات|نتائج|سوق|طقس/u,
  /新闻|头条|公告|发布|选举|结果|市场|天气/u,
  /ニュース|速報|発表|発売|選挙|結果|市場|天気/u,
  /뉴스|속보|발표|출시|선거|결과|시장|날씨/u,
  /новости|срочно|заголовки|объявления|запуск|выборы|результаты|рынок|погода/u,
  /\\b(?:noticias|última hora|titulares|anuncios|lanzamiento|elecciones|resultados|mercado|clima)\\b/i,
  /\\b(?:actualités|dernières nouvelles|annonces|lancement|élections|résultats|marché|météo)\\b/i,
  /\\b(?:Nachrichten|Eilmeldungen|Schlagzeilen|Ankündigungen|Veröffentlichung|Wahlen|Ergebnisse|Markt|Wetter)\\b/i,
];

export function getResearchTopic(prompt) {
  const text = String(prompt || "").trim();
  return NEWS_PATTERNS.some((pattern) => pattern.test(text)) ? "news" : "general";
}

export function shouldSearchWeb(prompt, image = null) {
  if (image) return false;
  const text = String(prompt || "").trim();
  if (!text) return false;
  return FRESHNESS_PATTERNS.some((pattern) => pattern.test(text)) || REGIONAL_FRESHNESS.test(text);
}
