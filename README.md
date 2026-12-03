# Baby Reels — Offline PWA + Android APK starter

## क्या मिलता है
- Instagram Reels जैसा vertical swipe feed
- Parent PIN (पहली बार `1234`; पहली बार में बदलें)
- Parent द्वारा कई वीडियो upload
- वीडियो IndexedDB में इसी डिवाइस पर सेव; बाद में offline playback
- पसंदीदा वीडियो, श्रेणी, daily screen-time reminder/lock
- PWA install support और Android Capacitor wrapper configuration

## चलाने का तरीका (PWA)
1. इस फोल्डर को HTTPS hosting पर publish करें (GitHub Pages भी ठीक है)।
2. Android Chrome में URL खोलें और `Install app` / `Add to Home screen` चुनें।
3. Parent ⚙ में जाकर PIN बदलें और वीडियो upload करें।
4. वीडियो upload पूरा होने के बाद एक बार ऐप खोलकर जाँच लें; फिर airplane mode में offline test करें।

> PWA को `file://` से खोलने पर Service Worker install नहीं होगा। HTTPS या localhost जरूरी है।

## Android APK बनाना
यह source project APK का build-ready wrapper setup देता है; APK बनाने के लिए Android Studio/Node.js वाला कंप्यूटर चाहिए।
1. Node.js LTS और Android Studio install करें।
2. इस project folder में terminal खोलें:
   ```bash
   npm install
   mkdir www
   cp index.html style.css app.js manifest.webmanifest sw.js www/
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
3. Android Studio में Build > Build Bundle(s) / APK(s) > Build APK(s) चुनें।
4. APK Android device में install करें। Play Store पर डालने से पहले privacy policy, content rating, app signing और child-safety review पूरा करें।

## महत्वपूर्ण सीमाएँ
- वीडियो upload इस संस्करण में **उसी फोन/ब्राउज़र के अंदर** IndexedDB में सेव करता है। दूसरे फोन पर अपने आप sync नहीं होता। Cloud sync चाहिए तो Firebase Storage + Firestore और parent authentication जोड़ना होगा।
- वीडियो फाइलें फोन की storage लेती हैं। पर्याप्त खाली जगह रखें; ऐप के data/cache साफ करने या uninstall करने से सेव वीडियो मिट सकती हैं। जरूरी वीडियो की मूल कॉपी अलग रखें।
- यह ऐप YouTube/Instagram से वीडियो डाउनलोड नहीं करता (उनकी शर्तें इसकी अनुमति नहीं देतीं)। 'लिंक से डाउनलोड' सिर्फ अपनी/अनुमति वाली वीडियो के सीधे लिंक (.mp4) के लिए है, और साइट को CORS की अनुमति देनी होती है। केवल माता-पिता द्वारा चुनी/अपलोड की गई वीडियो दिखती हैं।
- 3–6 साल के बच्चों के लिए विज्ञापन, public chat, comments और open web links शामिल नहीं किए गए हैं।
- Daily limit एक साधारण on-device reminder है, मजबूत parental-control/OS-level lock नहीं। बच्चे की डिवाइस पर Android Screen Pinning या Google Family Link का उपयोग करें।
- वीडियो के कॉपीराइट/उपयोग की अनुमति सुनिश्चित करें।


## v2.2 में नया
- YouTube बटन ठीक किया (असली link, popup-block नहीं होता) + YouTube ऐप में खोलने का बटन
- लिंक से वीडियो डाउनलोड (progress bar के साथ)
- श्रेणी chips, अपने-आप अगली वीडियो, double-tap से ❤️
- बचा हुआ समय, आँखों का ब्रेक, '15 मिनट और दें'
- वीडियो का नाम/श्रेणी बदलना
- Service Worker v3: बाहरी लिंक cache नहीं होते

## v2.3 में नया
- YouTube लिंक जोड़ें: आधिकारिक embed player से इसी ऐप में चलता है (इंटरनेट चाहिए, डाउनलोड नहीं)
- YouTube ऐप / गैलरी से सीधे Share → Baby Reels (PWA Install होना ज़रूरी)
- App icons जोड़े (Install और Share के लिए ज़रूरी)


## नए फीचर (v4)
- माता-पिता पैनल में फोन के कैमरे से सीधे वीडियो रिकॉर्ड करके IndexedDB में सेव करने का विकल्प।
- यदि ब्राउज़र लाइव कैमरा रिकॉर्डिंग सपोर्ट न करे, तो फोन के कैमरा ऐप से वीडियो बनाने और वापस सेव करने का विकल्प।
- कैमरा रिकॉर्डिंग के लिए ऐप HTTPS पर खुलना चाहिए और कैमरा/माइक्रोफोन अनुमति देनी होगी।
- वीडियो इस PWA के लोकल ब्राउज़र स्टोरेज में सेव होती है; यह अपने-आप Android Gallery में फाइल नहीं बनाती।
