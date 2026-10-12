/* ==========================================================================
   YatSwap landing page - vanilla JavaScript (no libraries)

   1. Helpers
   2. Translations (EN / HI / TA) + language toggle
   3. Mobile nav toggle
   4. Smooth scroll for in-page links
   5. FAQ accordion
   6. Back-to-top button
   7. "Open App" links (reads /config.json)
   8. PNR quick check  -> GET  /api/pnr/:pnr/preview  (fetch + JSON)
   9. Contact form     -> POST /api/contact           (fetch + JSON)
  10. 3D coach background (Sketchfab Viewer API, loaded on demand)
   ========================================================================== */
'use strict';

/* ---------- 1. Helpers ---------- */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/** Create an element with attributes and children - avoids innerHTML for user data. */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  });
  children.flat().forEach((child) => {
    if (child == null) return;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return node;
}

/* ---------- 2. Translations ---------- */
/*
 * English text is read from the HTML itself on load (so the page works
 * without JS). HI and TA override the keys below; anything missing falls
 * back to English. Keys match the data-i18n attributes in index.html.
 */
const I18N = {
  hi: {
    'nav.problem': 'समस्या',
    'nav.how': 'कैसे काम करता है',
    'nav.features': 'विशेषताएँ',
    'nav.pnr': 'पीएनआर जाँच',
    'nav.faq': 'सवाल-जवाब',
    'nav.contact': 'संपर्क',
    'nav.openApp': 'ऐप खोलें',
    'hero.eyebrow': 'भारतीय रेल यात्रियों के लिए',
    'hero.title': 'सहयात्रियों के साथ बर्थ बदलें, सुरक्षित और सहमति से।',
    'hero.lead': 'अपना पीएनआर डालें, बताएँ कि कौन-सी बर्थ चाहिए, और YatSwap उसी ट्रेन में ऐसे कन्फर्म यात्री ढूँढता है जो बदलना चाहते हैं। सीधी अदला-बदली, चेन स्वैप और परिवार को एक साथ लाना, और लोअर बर्थ पहले वरिष्ठ नागरिकों, गर्भवती महिलाओं और दिव्यांगजनों को।',
    'hero.ctaPrimary': 'मुफ़्त शुरू करें',
    'hero.ctaSecondary': 'पीएनआर जाँचें',
    'hero.stat1': 'यात्री प्रति चेन स्वैप',
    'hero.stat2': 'भारतीय भाषाएँ',
    'hero.stat3': 'कोई पैसे वाली अदला-बदली नहीं',
    'hero.caption': 'सीधी अदला-बदली: अपर बर्थ उसे जिसे पसंद है, लोअर बर्थ उसे जिसे ज़रूरत है।',
    'problem.title': 'हर ट्रेन की समस्या',
    'problem.lead': 'बर्थ बुकिंग सिस्टम देता है, ज़रूरत देखकर नहीं।',
    'problem.p1.title': 'गलत बर्थ, गलत व्यक्ति',
    'problem.p1.text': 'वरिष्ठ नागरिकों, गर्भवती महिलाओं और दिव्यांगजनों को अक्सर अपर बर्थ मिलती है।',
    'problem.p2.title': 'परिवार बिछड़ जाते हैं',
    'problem.p2.text': 'साथ बुक किए गए लोग अलग-अलग बे या कोच में पहुँच जाते हैं।',
    'problem.p3.title': 'सुरक्षा की चिंता',
    'problem.p3.text': 'अकेले सफ़र करने वाली महिलाएँ अजनबियों के बीच बैठी होती हैं।',
    'problem.p4.title': 'असहज और धीमा',
    'problem.p4.text': 'कोच में घूमकर अजनबियों से पूछना अक्सर असफल होता है, ख़ासकर भाषा अलग हो तो।',
    'how.title': 'कैसे काम करता है',
    'how.lead': 'खराब बर्थ से बेहतर बर्थ तक, पाँच कदम।',
    'how.s1.title': 'पीएनआर जोड़ें',
    'how.s1.text': 'ट्रेन, कोच, बर्थ और तारीख़ अपने आप आ जाती है। आपका पीएनआर नहीं, सिर्फ़ उसका हैश सहेजा जाता है।',
    'how.s2.title': 'अपनी ज़रूरत बताएँ',
    'how.s2.text': 'कौन-सी बर्थ चलेगी चुनें, चाहें तो अपने कोच में ही रहें या सिर्फ़ महिलाओं से मिलान करें।',
    'how.s3.title': 'मिलान पाएँ',
    'how.s3.text': 'इंजन उसी ट्रेन और तारीख़ पर सीधी और 3-4 यात्रियों की चेन अदला-बदली ढूँढता है।',
    'how.s4.title': 'चैट करें और सहमत हों',
    'how.s4.text': 'सब स्वीकार करते हैं, फिर छिपे नाम वाली चैट में बात करते हैं। फ़ोन नंबर साझा नहीं होते।',
    'how.s5.title': 'बदलें, टीटीई को बताएँ, रेटिंग दें',
    'how.s5.text': 'ट्रेन में बर्थ बदलें, टीटीई को सूचित करें और एक-दूसरे को रेटिंग दें।',
    'features.title': 'विशेषताएँ',
    'features.f1.title': 'पीएनआर से अपने आप जानकारी',
    'features.f2.title': 'कोच मैप',
    'features.f3.title': 'छिपी पहचान वाली चैट',
    'features.f4.title': 'ट्रस्ट स्कोर',
    'features.f5.title': 'महिला सुरक्षा मोड',
    'features.f6.title': 'यात्रा के बाद डेटा हटाया जाता है',
    'unique.title': 'YatSwap अलग क्यों है',
    'unique.u1.title': 'चेन स्वैप',
    'unique.u2.title': 'प्राथमिकता सहायता',
    'unique.u3.title': 'परिवार को साथ लाना',
    'unique.u4.title': 'यात्रीबॉट',
    'unique.demoTitle': 'चेन स्वैप का उदाहरण',
    'unique.chainA': 'LB चाहिए',
    'unique.chainB': 'MB चाहिए',
    'unique.chainC': 'UB चाहिए',
    'unique.chainResult': 'नतीजा: तीनों को मनचाही बर्थ मिली। कोई सीधी जोड़ी नहीं थी।',
    'widget.pnr': 'पीएनआर जाँच',
    'widget.swap': 'बर्थ बदलें',
    'widget.chain': 'चेन स्वैप',
    'widget.family': 'परिवार साथ',
    'widget.bot': 'यात्रीबॉट',
    'pnr.title': 'पीएनआर त्वरित जाँच',
    'pnr.lead': 'देखें कि आपका टिकट अदला-बदली के योग्य है या नहीं। यहाँ सिर्फ़ ट्रेन, क्लास और स्थिति दिखती है।',
    'pnr.label': '10 अंकों का पीएनआर नंबर',
    'pnr.button': 'जाँचें',
    'pnr.hint': 'यह आपके ई-टिकट के ऊपर या IRCTC बुकिंग SMS में मिलेगा।',
    'faq.title': 'अक्सर पूछे जाने वाले सवाल',
    'faq.q1': 'क्या बर्थ बदलने की अनुमति है?',
    'faq.a1': 'यात्री आपसी सहमति और टीटीई की जानकारी में बर्थ बदलते हैं। YatSwap सिर्फ़ इच्छुक यात्री ढूँढने में मदद करता है। बदलने के बाद टीटीई को ज़रूर बताएँ।',
    'faq.q2': 'क्या मैं यहाँ टिकट बेच या ट्रांसफ़र कर सकता हूँ?',
    'faq.a2': 'नहीं। YatSwap कभी टिकट ट्रांसफ़र, दोबारा बिक्री या पैसे वाली अदला-बदली नहीं करता।',
    'faq.q3': 'कौन भाग ले सकता है?',
    'faq.a3': 'सिर्फ़ उसी ट्रेन और तारीख़ के कन्फर्म (CNF) बर्थ वाले यात्री। RAC और वेटिंग टिकट योग्य नहीं हैं।',
    'faq.q4': 'आप कौन-सा डेटा रखते हैं?',
    'faq.a4': 'हम पीएनआर का एकतरफ़ा हैश रखते हैं, पीएनआर नहीं। दूसरे यात्री सिर्फ़ छिपा हुआ नाम देखते हैं। यात्रा के बाद डेटा हटाया जाता है।',
    'faq.q5': 'चेन स्वैप क्या है?',
    'faq.a5': 'जब तीन या चार यात्री हर अगले व्यक्ति की बर्थ चाहते हैं, तो सब एक साथ बदल सकते हैं। सबकी सहमति ज़रूरी है।',
    'contact.title': 'संपर्क करें',
    'contact.lead': 'सवाल, सुझाव या अपने रूट पर YatSwap आज़माना चाहते हैं? हमें संदेश भेजें।',
    'contact.official': 'आधिकारिक नियम, रिफ़ंड या शिकायत के लिए IRCTC या 139 पर संपर्क करें।',
    'contact.legend': 'आपका संदेश',
    'contact.name': 'नाम',
    'contact.email': 'ईमेल',
    'contact.message': 'संदेश',
    'contact.submit': 'संदेश भेजें',
    'footer.about': 'भारतीय रेल यात्रियों के लिए सत्यापित, सहमति-आधारित बर्थ अदला-बदली।',
    'footer.links': 'लिंक',
    'footer.aboutLink': 'निजता और सुरक्षा',
    'footer.projectLink': 'प्रोजेक्ट के बारे में',
    'footer.rulesTitle': 'बुनियादी नियम',
    'footer.rules': 'सिर्फ़ बर्थ की अदला-बदली। कोई टिकट ट्रांसफ़र, बिक्री या पैसा नहीं। टीटीई को हमेशा बताएँ।',
    'footer.project': 'सुरक्षित, समावेशी, सत्यापित बर्थ अदला-बदली',
    'coach.title': '3AC कोच के अंदर देखें',
    'coach.lead': '3-टियर एसी कोच के अंदर घूमकर देखें। हर बे में आमने-सामने छह बर्थ और गलियारे के साथ दो साइड बर्थ होती हैं।',
    'coach.load': '3D में देखें',
    'coach.open': 'Sketchfab पर 3D मॉडल खोलें',
    'coach.hint': 'घुमाकर देखने के लिए खींचें। ज़ूम के लिए स्क्रॉल या पिंच करें।',
    'coach.legendTitle': 'एक बे में बर्थ के प्रकार',
    'coach.lb': 'लोअर: चढ़ना नहीं पड़ता, दिन में बैठने की सीट भी।',
    'coach.mb': 'मिडिल: रात में खुलती है, दिन में ऊपर मोड़ दी जाती है।',
    'coach.ub': 'अपर: सबसे ज़्यादा निजता, सीढ़ी से चढ़ना होता है।',
    'coach.sl': 'साइड लोअर: गलियारे के साथ, दिन में दो सीटें।',
    'coach.su': 'साइड अपर: गलियारे के साथ, साइड लोअर के ऊपर।',
    'coach.creditLabel': '3D मॉडल:',
    'coach.creditBy': 'रचनाकार',
    'coach.creditOn': 'Sketchfab पर',
    'coach.posterAlt': '3AC कोच का अंदरूनी दृश्य: दाईं ओर एक बे में नीली लोअर, मिडिल और अपर बर्थ, बाईं ओर साइड बर्थ, और दरवाज़े तक जाता गलियारा।',
    // dynamic strings used by JS
    'js.pnrRequired': 'कृपया अपना पीएनआर डालें।',
    'js.pnrInvalid': 'पीएनआर ठीक 10 अंकों का होना चाहिए।',
    'js.loading': 'पीएनआर जाँच रहे हैं…',
    'js.eligible': 'अदला-बदली के योग्य',
    'js.ineligible': 'अदला-बदली के योग्य नहीं (सिर्फ़ CNF टिकट)',
    'js.train': 'ट्रेन',
    'js.date': 'तारीख़',
    'js.class': 'क्लास',
    'js.from': 'से',
    'js.to': 'तक',
    'js.status': 'स्थिति',
    'js.continue': 'ऐप में जारी रखें',
    'js.networkError': 'सर्वर से संपर्क नहीं हो सका। कृपया फिर कोशिश करें।',
    'js.nameInvalid': 'नाम कम से कम 2 अक्षरों का हो।',
    'js.emailInvalid': 'कृपया सही ईमेल पता डालें।',
    'js.messageInvalid': 'संदेश 10 से 1000 अक्षरों का हो।',
    'js.sending': 'भेज रहे हैं…',
    'js.sent': 'धन्यवाद! आपका संदेश मिल गया।',
    'js.coachLoading': '3D कोच लोड हो रहा है…',
    'js.coachError': '3D व्यू यहाँ लोड नहीं हो सका। आप इसे Sketchfab पर खोल सकते हैं।',
    'js.coachFrameTitle': 'भारतीय रेल 3AC कोच के अंदर का इंटरैक्टिव 3D मॉडल',
  },

  ta: {
    'nav.problem': 'பிரச்சனை',
    'nav.how': 'எப்படி வேலை செய்கிறது',
    'nav.features': 'அம்சங்கள்',
    'nav.pnr': 'PNR சரிபார்ப்பு',
    'nav.faq': 'கேள்விகள்',
    'nav.contact': 'தொடர்பு',
    'nav.openApp': 'செயலியைத் திற',
    'hero.eyebrow': 'இந்திய ரயில் பயணிகளுக்காக',
    'hero.title': 'சக பயணிகளுடன் பெர்த்தை மாற்றுங்கள், பாதுகாப்பாகவும் சம்மதத்துடனும்.',
    'hero.lead': 'உங்கள் PNR-ஐ உள்ளிட்டு, தேவையான பெர்த்தைச் சொல்லுங்கள். அதே ரயிலில் மாற்ற விரும்பும் உறுதிசெய்யப்பட்ட பயணிகளை YatSwap கண்டுபிடிக்கும். நேரடி மாற்றம், சங்கிலி மாற்றம், குடும்பத்தை ஒன்றிணைத்தல்; கீழ் பெர்த் முதலில் மூத்தோர், கர்ப்பிணிகள், மாற்றுத்திறனாளிகளுக்கு.',
    'hero.ctaPrimary': 'இலவசமாகத் தொடங்குங்கள்',
    'hero.ctaSecondary': 'PNR சரிபார்',
    'hero.stat1': 'சங்கிலி மாற்றத்தில் பயணிகள்',
    'hero.stat2': 'இந்திய மொழிகள்',
    'hero.stat3': 'பணம் கொடுத்து மாற்றம் இல்லை',
    'hero.caption': 'நேரடி மாற்றம்: மேல் பெர்த் விரும்புபவருக்கு, கீழ் பெர்த் தேவைப்படுபவருக்கு.',
    'problem.title': 'ஒவ்வொரு ரயிலிலும் உள்ள பிரச்சனை',
    'problem.lead': 'பெர்த்கள் முன்பதிவு அமைப்பால் ஒதுக்கப்படுகின்றன, தேவையைப் பார்த்து அல்ல.',
    'problem.p1.title': 'தவறான பெர்த், தவறான நபர்',
    'problem.p1.text': 'மூத்தோர், கர்ப்பிணிகள், மாற்றுத்திறனாளிகளுக்கு அடிக்கடி மேல் பெர்த் கிடைக்கிறது.',
    'problem.p2.title': 'குடும்பங்கள் பிரிகின்றன',
    'problem.p2.text': 'ஒன்றாக முன்பதிவு செய்தவர்கள் வேறு வேறு பெட்டிகளில் இருக்கிறார்கள்.',
    'problem.p3.title': 'பாதுகாப்பு கவலை',
    'problem.p3.text': 'தனியாகப் பயணிக்கும் பெண்கள் அந்நியர்களிடையே அமர வேண்டியுள்ளது.',
    'problem.p4.title': 'சங்கடமும் தாமதமும்',
    'problem.p4.text': 'பெட்டி முழுக்க அந்நியர்களிடம் கேட்பது பெரும்பாலும் தோல்வியடைகிறது.',
    'how.title': 'எப்படி வேலை செய்கிறது',
    'how.lead': 'மோசமான பெர்த்திலிருந்து சிறந்த பெர்த்துக்கு ஐந்து படிகள்.',
    'how.s1.title': 'PNR சேர்க்கவும்',
    'how.s1.text': 'ரயில், பெட்டி, பெர்த், தேதி தானாக வரும். உங்கள் PNR-இன் ஹாஷ் மட்டுமே சேமிக்கப்படும்.',
    'how.s2.title': 'தேவையைச் சொல்லுங்கள்',
    'how.s2.text': 'ஏற்கும் பெர்த் வகைகளைத் தேர்ந்தெடுங்கள்; விரும்பினால் அதே பெட்டி அல்லது பெண்களுடன் மட்டும்.',
    'how.s3.title': 'பொருத்தம் பெறுங்கள்',
    'how.s3.text': 'அதே ரயில், தேதியில் நேரடி மற்றும் 3-4 பேர் சங்கிலி மாற்றங்களை இயந்திரம் கண்டுபிடிக்கும்.',
    'how.s4.title': 'அரட்டை செய்து ஒப்புக்கொள்ளுங்கள்',
    'how.s4.text': 'அனைவரும் ஏற்றபின் மறைக்கப்பட்ட பெயருடன் அரட்டை. தொலைபேசி எண் பகிரப்படாது.',
    'how.s5.title': 'மாற்றுங்கள், TTE-க்குத் தெரிவியுங்கள், மதிப்பிடுங்கள்',
    'how.s5.text': 'ரயிலில் பெர்த்தை மாற்றி, TTE-க்குத் தெரிவித்து, ஒருவரையொருவர் மதிப்பிடுங்கள்.',
    'features.title': 'அம்சங்கள்',
    'features.f1.title': 'PNR மூலம் தானியங்கி விவரம்',
    'features.f2.title': 'பெட்டி வரைபடம்',
    'features.f3.title': 'மறைக்கப்பட்ட அரட்டை',
    'features.f4.title': 'நம்பிக்கை மதிப்பெண்',
    'features.f5.title': 'பெண்கள் பாதுகாப்பு முறை',
    'features.f6.title': 'பயணத்திற்குப் பின் தரவு நீக்கம்',
    'unique.title': 'YatSwap ஏன் தனித்துவமானது',
    'unique.u1.title': 'சங்கிலி மாற்றம்',
    'unique.u2.title': 'முன்னுரிமை உதவி',
    'unique.u3.title': 'குடும்பத்தை ஒன்றிணைத்தல்',
    'unique.u4.title': 'யாத்ரிபாட்',
    'unique.demoTitle': 'சங்கிலி மாற்ற உதாரணம்',
    'unique.chainA': 'LB வேண்டும்',
    'unique.chainB': 'MB வேண்டும்',
    'unique.chainC': 'UB வேண்டும்',
    'unique.chainResult': 'முடிவு: மூவருக்கும் விரும்பிய பெர்த் கிடைத்தது. நேரடி ஜோடி இல்லை.',
    'widget.pnr': 'PNR சரிபார்ப்பு',
    'widget.swap': 'பெர்த் மாற்றம்',
    'widget.chain': 'சங்கிலி மாற்றம்',
    'widget.family': 'குடும்பம்',
    'widget.bot': 'யாத்ரிபாட்',
    'pnr.title': 'PNR விரைவு சரிபார்ப்பு',
    'pnr.lead': 'உங்கள் டிக்கெட் மாற்றத்திற்குத் தகுதியானதா எனப் பாருங்கள். ரயில், வகுப்பு, நிலை மட்டுமே காட்டப்படும்.',
    'pnr.label': '10 இலக்க PNR எண்',
    'pnr.button': 'சரிபார்',
    'pnr.hint': 'உங்கள் இ-டிக்கெட்டின் மேலே அல்லது IRCTC முன்பதிவு SMS-இல் இருக்கும்.',
    'faq.title': 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
    'faq.q1': 'பெர்த் மாற்ற அனுமதி உண்டா?',
    'faq.a1': 'பயணிகள் பரஸ்பர சம்மதத்துடனும் TTE அறிவுடனும் பெர்த் மாற்றுகிறார்கள். YatSwap விருப்பமுள்ள பயணியைக் கண்டுபிடிக்க மட்டுமே உதவும். மாற்றிய பின் TTE-க்குத் தெரிவியுங்கள்.',
    'faq.q2': 'இங்கே டிக்கெட்டை விற்கலாமா அல்லது மாற்றலாமா?',
    'faq.a2': 'இல்லை. YatSwap டிக்கெட் மாற்றம், மறுவிற்பனை அல்லது பணம் கொடுத்து மாற்றம் செய்யாது.',
    'faq.q3': 'யார் பங்கேற்கலாம்?',
    'faq.a3': 'அதே ரயில், தேதியில் உறுதிசெய்யப்பட்ட (CNF) பெர்த் உள்ளவர்கள் மட்டும். RAC, WL தகுதியற்றவை.',
    'faq.q4': 'என்ன தரவை வைத்திருக்கிறீர்கள்?',
    'faq.a4': 'PNR அல்ல, அதன் ஒருவழி ஹாஷ் மட்டும். பிறர் மறைக்கப்பட்ட பெயரை மட்டுமே பார்ப்பார்கள். பயணத்திற்குப் பின் தரவு நீக்கப்படும்.',
    'faq.q5': 'சங்கிலி மாற்றம் என்றால் என்ன?',
    'faq.a5': 'மூன்று அல்லது நான்கு பயணிகள் ஒவ்வொருவரும் அடுத்தவரின் பெர்த்தை விரும்பினால், அனைவரும் ஒரே நேரத்தில் மாறலாம். அனைவரின் ஒப்புதல் தேவை.',
    'contact.title': 'தொடர்பு கொள்ளுங்கள்',
    'contact.lead': 'கேள்விகள், கருத்துகள்? எங்களுக்கு செய்தி அனுப்புங்கள்.',
    'contact.official': 'அதிகாரப்பூர்வ விதிகள், பணத்திருப்பம், புகார்களுக்கு IRCTC அல்லது 139.',
    'contact.legend': 'உங்கள் செய்தி',
    'contact.name': 'பெயர்',
    'contact.email': 'மின்னஞ்சல்',
    'contact.message': 'செய்தி',
    'contact.submit': 'செய்தி அனுப்பு',
    'footer.about': 'இந்திய ரயில் பயணிகளுக்கான சரிபார்க்கப்பட்ட, சம்மத அடிப்படையிலான பெர்த் மாற்றம்.',
    'footer.links': 'இணைப்புகள்',
    'footer.aboutLink': 'தனியுரிமையும் பாதுகாப்பும்',
    'footer.projectLink': 'திட்டம் பற்றி',
    'footer.rulesTitle': 'அடிப்படை விதிகள்',
    'footer.rules': 'பெர்த் மாற்றம் மட்டும். டிக்கெட் மாற்றம், விற்பனை, பணம் இல்லை. எப்போதும் TTE-க்குத் தெரிவியுங்கள்.',
    'footer.project': 'பாதுகாப்பான, அனைவருக்குமான, சரிபார்க்கப்பட்ட பெர்த் மாற்றம்',
    'coach.title': '3AC பெட்டிக்குள் சென்று பாருங்கள்',
    'coach.lead': '3-அடுக்கு AC பெட்டியின் உள்ளே சுற்றிப் பாருங்கள். ஒவ்வொரு பகுதியிலும் எதிரெதிரே ஆறு பெர்த்களும், நடைபாதை ஓரம் இரண்டு பக்கவாட்டு பெர்த்களும் உள்ளன.',
    'coach.load': '3D-இல் பார்',
    'coach.open': 'Sketchfab-இல் 3D மாதிரியைத் திற',
    'coach.hint': 'சுற்றிப் பார்க்க இழுக்கவும். பெரிதாக்க ஸ்க்ரோல் அல்லது பிஞ்ச் செய்யவும்.',
    'coach.legendTitle': 'ஒரு பகுதியில் உள்ள பெர்த் வகைகள்',
    'coach.lb': 'கீழ்: ஏற வேண்டியதில்லை, பகலில் இருக்கையாகவும் பயன்படும்.',
    'coach.mb': 'நடு: இரவில் விரிக்கப்படும், பகலில் மடிக்கப்படும்.',
    'coach.ub': 'மேல்: அதிக தனிமை, ஏணியில் ஏற வேண்டும்.',
    'coach.sl': 'பக்கக் கீழ்: நடைபாதை ஓரம், பகலில் இரண்டு இருக்கைகள்.',
    'coach.su': 'பக்க மேல்: நடைபாதை ஓரம், பக்கக் கீழ் பெர்த்துக்கு மேலே.',
    'coach.creditLabel': '3D மாதிரி:',
    'coach.creditBy': 'உருவாக்கியவர்',
    'coach.creditOn': 'Sketchfab-இல்',
    'coach.posterAlt': '3AC பெட்டியின் உட்புறம்: வலதுபுறம் நீல நிற கீழ், நடு, மேல் பெர்த்கள், இடதுபுறம் பக்கவாட்டு பெர்த், கதவு வரை செல்லும் நடைபாதை.',
    'js.pnrRequired': 'உங்கள் PNR-ஐ உள்ளிடவும்.',
    'js.pnrInvalid': 'PNR சரியாக 10 இலக்கங்களாக இருக்க வேண்டும்.',
    'js.loading': 'PNR சரிபார்க்கப்படுகிறது…',
    'js.eligible': 'மாற்றத்திற்குத் தகுதியானது',
    'js.ineligible': 'மாற்றத்திற்குத் தகுதியற்றது (CNF மட்டும்)',
    'js.train': 'ரயில்',
    'js.date': 'தேதி',
    'js.class': 'வகுப்பு',
    'js.from': 'இருந்து',
    'js.to': 'வரை',
    'js.status': 'நிலை',
    'js.continue': 'செயலியில் தொடரவும்',
    'js.networkError': 'சர்வரை அணுக முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    'js.nameInvalid': 'பெயர் குறைந்தது 2 எழுத்துகள் இருக்க வேண்டும்.',
    'js.emailInvalid': 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.',
    'js.messageInvalid': 'செய்தி 10 முதல் 1000 எழுத்துகள் இருக்க வேண்டும்.',
    'js.sending': 'அனுப்பப்படுகிறது…',
    'js.sent': 'நன்றி! உங்கள் செய்தி கிடைத்தது.',
    'js.coachLoading': '3D பெட்டி ஏற்றப்படுகிறது…',
    'js.coachError': '3D காட்சியை இங்கே ஏற்ற முடியவில்லை. Sketchfab-இல் திறந்து பார்க்கலாம்.',
    'js.coachFrameTitle': 'இந்திய ரயில்வே 3AC பெட்டியின் உட்புற ஊடாடும் 3D மாதிரி',
  },
};

/* Minimal-layout copy (overrides older, longer strings with the same key). */
Object.assign(I18N.hi, {
  'lang.label': 'भाषा',
  'hero.eyebrow': 'भारतीय रेल बर्थ अदला-बदली',
  'hero.title': 'बर्थ बदलें, सुरक्षित और सहमति से।',
  'hero.sub': 'अपनी ट्रेन में बर्थ बदलने को तैयार कन्फर्म यात्री खोजें। हमेशा मुफ़्त।',
  'hero.ctaSecondary': 'पीएनआर जाँचें',
  'pnr.short': 'देखें कि आपका टिकट बदला जा सकता है या नहीं।',
  'how.m1': 'ट्रेन, कोच और बर्थ अपने-आप भर जाते हैं।',
  'how.m2': 'वे बर्थ चुनें जो आपको मंज़ूर हैं।',
  'how.m3t': 'बदलें और टीटीई को बताएँ',
  'how.m3': 'ट्रेन में अदला-बदली करें, फिर एक-दूसरे को रेटिंग दें।',
  'feat.title': 'भरोसे के लिए बना',
  'feat.m1': 'आपका नंबर और पूरा नाम निजी रहता है।',
  'feat.m2': 'महिलाएँ सिर्फ़ महिलाओं से मिलान चुन सकती हैं।',
  'feat.t3': 'प्राथमिकता सहायता',
  'feat.m3': 'लोअर बर्थ पहले उन्हें जिन्हें ज़रूरत है।',
  'contact.short': 'सवाल या सुझाव? हमें लिखें।',
  'footer.top': 'ऊपर जाएँ',
  'footer.notIrctc': 'IRCTC या भारतीय रेल से संबद्ध नहीं।',
});
Object.assign(I18N.ta, {
  'lang.label': 'மொழி',
  'hero.eyebrow': 'இந்திய ரயில் பெர்த் பரிமாற்றம்',
  'hero.title': 'பெர்த்தை மாற்றுங்கள், பாதுகாப்பாகவும் சம்மதத்துடனும்.',
  'hero.sub': 'உங்கள் ரயிலில் பெர்த் மாற்ற விரும்பும் உறுதிசெய்யப்பட்ட பயணிகளைக் கண்டறியுங்கள். எப்போதும் இலவசம்.',
  'hero.ctaSecondary': 'PNR சரிபார்',
  'pnr.short': 'உங்கள் டிக்கெட்டை மாற்ற முடியுமா எனப் பாருங்கள்.',
  'how.m1': 'ரயில், பெட்டி, பெர்த் தானாக நிரப்பப்படும்.',
  'how.m2': 'நீங்கள் ஏற்கும் பெர்த்களைத் தேர்ந்தெடுங்கள்.',
  'how.m3t': 'மாற்றி, TTE-க்குத் தெரிவியுங்கள்',
  'how.m3': 'ரயிலில் மாற்றிக்கொண்டு, ஒருவரையொருவர் மதிப்பிடுங்கள்.',
  'feat.title': 'நம்பிக்கைக்காக உருவாக்கப்பட்டது',
  'feat.m1': 'உங்கள் எண்ணும் முழுப் பெயரும் தனிப்பட்டவை.',
  'feat.m2': 'பெண்கள் பெண்களுடன் மட்டும் பொருந்தலாம்.',
  'feat.t3': 'முன்னுரிமை உதவி',
  'feat.m3': 'கீழ் பெர்த் முதலில் தேவைப்படுவோருக்கு.',
  'contact.short': 'கேள்விகள் அல்லது கருத்துகள்? எங்களுக்கு எழுதுங்கள்.',
  'footer.top': 'மேலே செல்',
  'footer.notIrctc': 'IRCTC அல்லது இந்திய ரயில்வேயுடன் தொடர்புடையது அல்ல.',
});

/** English strings that exist only in JS (not in the HTML). */
const EN_DYNAMIC = {
  'js.pnrRequired': 'Please enter your PNR.',
  'js.pnrInvalid': 'PNR must be exactly 10 digits.',
  'js.loading': 'Checking PNR…',
  'js.eligible': 'Eligible for swap',
  'js.ineligible': 'Not eligible for swap (confirmed tickets only)',
  'js.train': 'Train',
  'js.date': 'Date',
  'js.class': 'Class',
  'js.from': 'From',
  'js.to': 'To',
  'js.status': 'Status',
  'js.continue': 'Continue in the app',
  'js.networkError': 'Could not reach the server. Please try again.',
  'js.nameInvalid': 'Name must be at least 2 characters.',
  'js.emailInvalid': 'Please enter a valid email address.',
  'js.messageInvalid': 'Message must be between 10 and 1000 characters.',
  'js.sending': 'Sending…',
  'js.sent': 'Thank you! Your message has been received.',
  'js.coachLoading': 'Loading the 3D coach…',
  'js.coachError': 'The 3D viewer could not load here. You can still open it on Sketchfab.',
  'js.coachFrameTitle': 'Interactive 3D model of an Indian Railways 3AC coach interior',
};

const LANG_KEY = 'yatswap.lang';
let currentLang = 'en';
/** English copy captured from the DOM so we can switch back. */
const EN_FROM_DOM = {};

/** Look a key up in the active language with English fallback. */
function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || EN_FROM_DOM[key] || EN_DYNAMIC[key] || key;
}

function applyLanguage(lang) {
  currentLang = lang === 'en' || I18N[lang] ? lang : 'en';
  document.documentElement.lang = currentLang;

  $$('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  $$('[data-i18n-alt]').forEach((node) => node.setAttribute('alt', t(node.dataset.i18nAlt)));

  const select = $('#langSelect');
  if (select) select.value = currentLang;

  try { localStorage.setItem(LANG_KEY, currentLang); } catch (_) { /* private mode */ }

  // Re-render a visible PNR result in the new language.
  if (lastPnrPayload) renderPnrResult(lastPnrPayload);
  // Same for the 3D coach status line and iframe title.
  refreshCoachText();
}

function initLanguage() {
  $$('[data-i18n]').forEach((node) => { EN_FROM_DOM[node.dataset.i18n] = node.textContent.trim(); });
  $$('[data-i18n-alt]').forEach((node) => { EN_FROM_DOM[node.dataset.i18nAlt] = node.getAttribute('alt'); });

  const select = $('#langSelect');
  if (select) select.addEventListener('change', () => applyLanguage(select.value));

  let saved = 'en';
  try { saved = localStorage.getItem(LANG_KEY) || 'en'; } catch (_) { /* ignore */ }
  if (saved !== 'en') applyLanguage(saved);
}

/* ---------- 3. Mobile nav toggle ---------- */
function initNav() {
  const toggle = $('#navToggle');
  const nav = $('#primaryNav');

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

  // Close after choosing a link, on Escape, or when clicking outside.
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
}

/* ---------- 4. Smooth scroll ---------- */
function initSmoothScroll() {
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Move focus for keyboard users without jumping the page again.
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      history.replaceState(null, '', id);
    });
  });
}

/* ---------- 5. FAQ accordion (one panel open at a time) ---------- */
function initAccordion() {
  const triggers = $$('.accordion-trigger');
  triggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      triggers.forEach((other) => {
        other.setAttribute('aria-expanded', 'false');
        $('#' + other.getAttribute('aria-controls')).hidden = true;
      });
      btn.setAttribute('aria-expanded', String(willOpen));
      $('#' + btn.getAttribute('aria-controls')).hidden = !willOpen;
    });
  });
}

/* ---------- 6. Back to top ---------- */
function initBackToTop() {
  const btn = $('#backToTop');
  const footer = $('#siteFooter');
  let footerVisible = false;
  // Hidden near the top and while the footer (which has its own link) is on screen.
  const update = () => { btn.hidden = window.scrollY < 600 || footerVisible; };
  if ('IntersectionObserver' in window && footer) {
    new IntersectionObserver((entries) => {
      footerVisible = entries[0].isIntersecting;
      update();
    }).observe(footer);
  }
  window.addEventListener('scroll', update, { passive: true });
  btn.addEventListener('click', () => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    const main = $('#main');
    main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  });
  update();
}

/* ---------- 7. "Open App" links ---------- */
let appUrl = 'http://localhost:5173';

async function initAppLinks() {
  try {
    const res = await fetch('/config.json', { headers: { Accept: 'application/json' } });
    const json = await res.json();
    if (json.success && json.data.appUrl) appUrl = json.data.appUrl.replace(/\/$/, '');
  } catch (_) { /* keep default */ }

  $$('[data-app-link]').forEach((a) => {
    a.href = appUrl + (a.dataset.appLink || '');
  });
}

/* ---------- Validation helpers (shared by both forms) ---------- */
function showError(input, errorEl, message) {
  errorEl.textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

const PNR_REGEX = /^\d{10}$/;
const EMAIL_REGEX = /^[\w.+-]+@[\w-]+\.[\w.]{2,}$/;

/* ---------- 8. PNR quick check (AJAX GET) ---------- */
let lastPnrPayload = null;

function formatDate(iso) {
  const locale = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN' }[currentLang] || 'en-IN';
  return new Date(iso).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function renderLoading(container) {
  container.setAttribute('aria-busy', 'true');
  container.replaceChildren(
    el('div', { class: 'loader' }, el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('span', { text: t('js.loading') }))
  );
}

function renderError(container, message) {
  lastPnrPayload = null;
  container.setAttribute('aria-busy', 'false');
  container.replaceChildren(
    el('article', { class: 'card result-card is-error', role: 'alert' }, el('p', { text: message }))
  );
}

/** Build the result card from the JSON returned by /api/pnr/:pnr/preview. */
function renderPnrResult(data) {
  const container = $('#pnrResult');
  container.setAttribute('aria-busy', 'false');

  const row = (label, value) => el('div', {}, el('dt', { text: label }), el('dd', {}, value));

  const card = el(
    'article',
    { class: `card result-card${data.eligibleForSwap ? '' : ' is-ineligible'}` },
    el(
      'header',
      { class: 'result-head' },
      el('h3', { text: `${data.trainNo} · ${data.trainName}` }),
      el('span', { class: `status-pill status-${data.bookingStatus}`, text: data.bookingStatus })
    ),
    el(
      'dl',
      { class: 'result-grid' },
      row(t('js.date'), formatDate(data.journeyDate)),
      row(t('js.class'), data.travelClass),
      row(t('js.status'), data.bookingStatus),
      row(t('js.from'), `${data.from.name} (${data.from.code})`),
      row(t('js.to'), `${data.to.name} (${data.to.code})`),
      row('PNR', `******${data.pnrLast4}`)
    ),
    el('p', { class: data.eligibleForSwap ? 'pnr-status-eligible' : 'pnr-status-ineligible', text: data.eligibleForSwap ? t('js.eligible') : t('js.ineligible') }),
    data.eligibleForSwap
      ? el('a', { class: 'btn btn-accent', href: `${appUrl}/journeys/new`, text: t('js.continue') })
      : null
  );

  container.replaceChildren(card);
}

function initPnrCheck() {
  const form = $('#pnrForm');
  const input = $('#pnrInput');
  const errorEl = $('#pnrError');
  const submit = $('#pnrSubmit');
  const result = $('#pnrResult');

  // Keep only digits as the user types (also handles paste).
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 10);
    if (errorEl.textContent) showError(input, errorEl, '');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pnr = input.value.trim();

    if (!pnr) return showError(input, errorEl, t('js.pnrRequired'));
    if (!PNR_REGEX.test(pnr)) return showError(input, errorEl, t('js.pnrInvalid'));
    showError(input, errorEl, '');

    submit.disabled = true;
    renderLoading(result);

    try {
      const res = await fetch(`/api/pnr/${encodeURIComponent(pnr)}/preview`, {
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        renderError(result, json.errors?.[0]?.message || json.message || t('js.networkError'));
        return;
      }
      lastPnrPayload = json.data;
      renderPnrResult(json.data);
    } catch (_) {
      renderError(result, t('js.networkError'));
    } finally {
      submit.disabled = false;
    }
  });
}

/* ---------- 9. Contact form (AJAX POST) ---------- */
function initContactForm() {
  const form = $('#contactForm');
  const fields = {
    name: { input: $('#cName'), error: $('#cNameError') },
    email: { input: $('#cEmail'), error: $('#cEmailError') },
    message: { input: $('#cMessage'), error: $('#cMessageError') },
  };
  const counter = $('#cMessageCount');
  const status = $('#contactStatus');
  const submit = $('#contactSubmit');

  /** Returns an error message or '' for each field. */
  const rules = {
    name: (v) => (v.trim().length >= 2 && v.trim().length <= 60 ? '' : t('js.nameInvalid')),
    email: (v) => (EMAIL_REGEX.test(v.trim()) ? '' : t('js.emailInvalid')),
    message: (v) => (v.trim().length >= 10 && v.trim().length <= 1000 ? '' : t('js.messageInvalid')),
  };

  const validateField = (name) => {
    const { input, error } = fields[name];
    const message = rules[name](input.value);
    showError(input, error, message);
    return !message;
  };

  // Validate on blur; re-validate live once a field has shown an error.
  Object.keys(fields).forEach((name) => {
    const { input } = fields[name];
    input.addEventListener('blur', () => validateField(name));
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') validateField(name);
    });
  });

  fields.message.input.addEventListener('input', () => {
    counter.textContent = fields.message.input.value.length;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.className = 'form-status';

    const results = Object.keys(fields).map(validateField);
    if (results.includes(false)) {
      // Focus the first invalid field.
      const firstBad = Object.values(fields).find((f) => f.input.getAttribute('aria-invalid') === 'true');
      firstBad?.input.focus();
      return;
    }

    submit.disabled = true;
    status.textContent = t('js.sending');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: fields.name.input.value.trim(),
          email: fields.email.input.value.trim(),
          message: fields.message.input.value.trim(),
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        // Map server-side field errors back onto the inputs.
        (json.errors || []).forEach(({ field, message }) => {
          if (fields[field]) showError(fields[field].input, fields[field].error, message);
        });
        status.textContent = json.message || t('js.networkError');
        status.classList.add('is-error');
        return;
      }

      form.reset();
      counter.textContent = '0';
      status.textContent = t('js.sent');
      status.classList.add('is-success');
    } catch (_) {
      status.textContent = t('js.networkError');
      status.classList.add('is-error');
    } finally {
      submit.disabled = false;
    }
  });
}

/* ---------- 10. 3D coach background (Sketchfab, loaded on demand) ---------- */
/*
 * The hero background is the live 3D coach. The HTML ships only a poster
 * image; after the page loads, the Viewer API script (pinned with SRI)
 * and a decorative iframe (no pointer events, no focus, no viewer UI) are
 * added behind the hero text. The camera then drifts on its own: a very
 * slow pan left and right with a longer zoom in and out over it, so the
 * motion never repeats on an obvious beat. Nobody has to drag anything.
 * Any failure keeps the poster with the same drift in CSS.
 */
const COACH = {
  uid: '8f30ebeee5d4467e8995fb016a7e18bb',
  version: '1.12.1',
  src: 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js',
  integrity: 'sha384-9zoKPFaCdLZWOanLWfvsW1wp8ElBsVLSumafwhJrv3OzVRd41q3iDZmXhWiinYP5',
  // Sketchfab does not always call `error` when WebGL is unusable, so give up after this.
  readyTimeoutMs: 60000,
  // Automatic drift. Long periods + small amplitudes = calm background motion.
  panDegrees: 7, // how far left and right of the start view the camera swings
  panSeconds: 60, // one full left -> right -> left swing
  zoomFactor: 0.82, // closest eye distance relative to the start view
  zoomSeconds: 44, // one full zoom in and out
  driftFps: 30, // camera updates per second (plenty for motion this slow)
};

/** Browsers without WebGL can skip straight to the fallback. */
function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch (_) {
    return false;
  }
}

/** Gentle 3AC look, keyed by trimmed material name. Colours are linear RGB. */
const COACH_LOOK = {
  'blue': { color: [0.035, 0.085, 0.24], roughness: 0.55 }, // IR rexine blue, satin
  'white wall': { color: [0.9, 0.87, 0.8] }, // warm off-white laminate
  'border': { color: [0.7, 0.66, 0.58] },
  'table': { color: [0.66, 0.58, 0.46] },
  'door metal': { color: [0.74, 0.73, 0.70] },
  'metal': { color: [0.62, 0.62, 0.64], roughness: 0.3 }, // brushed steel fittings
  'blu+colo floor': { color: [0.05, 0.07, 0.09] },
};

let coachIframe = null;
let sketchfabApiPromise = null;

/** Load the Viewer API script once; a failed attempt can be retried. */
function loadSketchfabApi() {
  if (window.Sketchfab) return Promise.resolve();
  if (sketchfabApiPromise) return sketchfabApiPromise;

  sketchfabApiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => reject(new Error('Sketchfab API timed out')), 15000);
    script.src = COACH.src;
    script.integrity = COACH.integrity;
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.onload = () => {
      clearTimeout(timer);
      if (window.Sketchfab) resolve();
      else reject(new Error('Sketchfab API missing'));
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Sketchfab API failed to load'));
    };
    document.head.append(script);
  }).catch((err) => {
    sketchfabApiPromise = null;
    throw err;
  });
  return sketchfabApiPromise;
}

/** Cleaner image + 3AC colours. Best effort: the untouched model still looks fine. */
function tuneCoach(api) {
  try {
    api.setPostProcessing({ chromaticAberrationEnable: false, vignetteEnable: false });
    api.getMaterialList((err, materials) => {
      if (err || !Array.isArray(materials)) return;
      materials.forEach((material) => {
        const look = COACH_LOOK[String(material.name || '').trim()];
        const ch = material.channels;
        if (!look || !ch) return;
        ['AlbedoPBR', 'DiffuseColor', 'DiffusePBR'].forEach((name) => {
          if (ch[name]) ch[name].color = look.color.slice();
        });
        if (look.roughness != null && ch.RoughnessPBR) {
          ch.RoughnessPBR.enable = true;
          ch.RoughnessPBR.factor = look.roughness;
          if (ch.GlossinessPBR) ch.GlossinessPBR.enable = false;
        }
        api.setMaterial(material);
      });
    });
  } catch (_) { /* keep the default look */ }
}

/** Re-translate the iframe title after a language change. */
function refreshCoachText() {
  if (coachIframe) coachIframe.title = t('js.coachFrameTitle');
}


/* ----- Automatic camera drift -----
 * The camera orbits a little to the left and right of the model's own
 * starting view while easing in and out. Both are sine waves on different
 * periods, driven frame by frame (duration 0) so the two combine smoothly
 * instead of queueing up as separate camera animations.
 */
const drift = { api: null, target: null, dir: null, up: null, radius: 0, raf: 0, seconds: 0, last: 0 };

const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
const vScale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Rotate `v` around unit axis `k` by `angle` radians (Rodrigues). */
function vRotate(v, k, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const kv = vCross(k, v);
  const kd = vDot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
}

/** Eye position for a moment in the drift. */
function driftEye(seconds) {
  const pan = (COACH.panDegrees * Math.PI / 180) * Math.sin((2 * Math.PI * seconds) / COACH.panSeconds);
  // 0 at the start, so the first move is a slow zoom in from the model's own framing.
  const zoomPhase = 0.5 - 0.5 * Math.cos((2 * Math.PI * seconds) / COACH.zoomSeconds);
  const distance = drift.radius * (1 - (1 - COACH.zoomFactor) * zoomPhase);
  const dir = vRotate(drift.dir, drift.up, pan);
  const t = drift.target;
  return [t[0] + dir[0] * distance, t[1] + dir[1] * distance, t[2] + dir[2] * distance];
}

function driftFrame(now) {
  drift.raf = requestAnimationFrame(driftFrame);
  const step = 1000 / COACH.driftFps;
  if (now - drift.last < step) return;
  // Advance by real time, but ignore long gaps (background tab) so there is no jump.
  drift.seconds += Math.min(now - drift.last, 1000) / 1000;
  drift.last = now;
  drift.api.setCameraLookAt(driftEye(drift.seconds), drift.target, 0);
}

function startCoachDrift() {
  if (!drift.api || drift.raf) return;
  drift.last = performance.now();
  drift.raf = requestAnimationFrame(driftFrame);
}

function stopCoachDrift() {
  cancelAnimationFrame(drift.raf);
  drift.raf = 0;
}

/** Set up the drift from the model's own camera, then start it. */
function startCameraDrift(api) {
  api.getCameraLookAt((err, camera) => {
    if (err || !camera || !camera.position || !camera.target) return;
    const target = camera.target.slice();
    const offset = vSub(camera.position, target);
    const radius = vLen(offset);
    if (!radius) return;
    const dir = vScale(offset, 1 / radius);
    // Sketchfab is Z-up; fall back to Y if this model's view looks straight down it.
    const up = Math.abs(dir[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
    Object.assign(drift, { api, target, dir, up, radius, seconds: 0 });
    startCoachDrift();
    watchHeroVisibility();
  });
}

/** Stop drifting (and save GPU) when the hero is off-screen or the tab is hidden. */
function watchHeroVisibility() {
  const hero = $('#hero');
  let onScreen = true;
  const update = () => {
    if (!onScreen || document.hidden) stopCoachDrift();
    else startCoachDrift();
  };
  if ('IntersectionObserver' in window && hero) {
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      update();
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener('visibilitychange', update);
}

function initCoachViewer() {
  const container = $('#coach');
  if (!container) return;
  const poster = container.querySelector('.coach-poster');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = navigator.connection || {};
  const saveData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');

  // Poster keeps the same slow drift in CSS until (or instead of) the live model.
  const usePoster = () => {
    stopCoachDrift();
    drift.api = null; // nothing can restart the drift once the frame is gone
    if (coachIframe) { coachIframe.remove(); coachIframe = null; }
    container.classList.remove('is-3d-ready');
    if (poster && !reducedMotion) poster.classList.add('is-animated-zoom');
  };
  usePoster();

  if (saveData || !hasWebGL()) return;

  const start = () => loadSketchfabApi().then(() => {
    // Decoration: the poster's alt text already describes the coach, and the
    // frame cannot be used, so keep it out of the tab order and the a11y tree.
    coachIframe = el('iframe', {
      class: 'hero-frame',
      title: t('js.coachFrameTitle'),
      tabindex: '-1',
      'aria-hidden': 'true',
      allow: 'autoplay',
    });
    container.prepend(coachIframe);

    const readyTimer = setTimeout(usePoster, COACH.readyTimeoutMs);

    new window.Sketchfab(COACH.version, coachIframe).init(COACH.uid, {
      autostart: 1,
      preload: 1,
      camera: 0,
      autospin: 0,
      transparent: 0,
      dnt: 1,
      // Nothing to interact with: the camera moves on its own and the frame
      // ignores pointer events, so turn the viewer's own input off too.
      scrollwheel: 0,
      double_click: 0,
      // No viewer UI or hints over the hero.
      ui_animations: 0, ui_annotations: 0, ui_ar: 0, ui_controls: 0, ui_fullscreen: 0,
      ui_general_controls: 0, ui_help: 0, ui_hint: 0, ui_infos: 0, ui_inspector: 0,
      ui_loading: 0, ui_settings: 0, ui_sound: 0, ui_start: 0, ui_stop: 0, ui_vr: 0,
      ui_watermark_link: 0,
      success(api) {
        api.start();
        api.addEventListener('viewerready', () => {
          clearTimeout(readyTimer);
          tuneCoach(api);
          // Let the recolour land before cross-fading from the poster.
          setTimeout(() => {
            container.classList.add('is-3d-ready');
            if (poster) poster.classList.remove('is-animated-zoom');
          }, 600);
          if (!reducedMotion) startCameraDrift(api);
        });
      },
      error() {
        clearTimeout(readyTimer);
        usePoster();
      },
    });
  }).catch(usePoster);

  // Load after first paint so the page is usable straight away.
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', () => setTimeout(start, 300), { once: true });
}

/* ---------- Header: transparent over the hero, solid after scrolling ---------- */
function initHeader() {
  const header = $('.site-header');
  const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  $('#year').textContent = new Date().getFullYear();
  initLanguage();
  initHeader();
  initNav();
  initSmoothScroll();
  initAccordion();
  initBackToTop();
  initAppLinks();
  initPnrCheck();
  initContactForm();
  initCoachViewer();
});
