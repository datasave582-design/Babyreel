# Baby Reels v6 — Cloud Admin Control PWA Starter

यह v4 source पर आधारित upgrade है। इसमें Cloud Admin के लिए Firebase integration scaffold जोड़ा गया है। **यह ZIP अकेले Firebase Project नहीं बनाता और न ही Firebase credentials अपने आप भरता है।** Firebase Console में project बनाकर नीचे दिए चरण पूरे करने होंगे।

## इस build में क्या जोड़ा गया
- Cloud Admin login: 6–12 digit PIN को Firebase callable Cloud Function पर verify किया जाता है; client में PIN hard-code नहीं है।
- Cloud Admin Advertisement Manager: image/video upload, start/end schedule, optional destination link.
- सभी online clients पर Firestore listener से scheduled ad दिखाई देने का आधार.
- Mandatory minimum app-version gate.
- Firestore और Storage security rules: writes केवल `admin` custom claim वाले account को.
- Firebase Functions v2 + Secret Manager PIN verification; App Check enforcement enabled.
- Existing local parent PIN/video features रखे गए हैं.

## Firebase Project बनाना और जोड़ना
1. https://console.firebase.google.com/ खोलें और **Add project** से नया project `baby-reels` (या उपलब्ध नाम) बनाएँ।
2. Project में Web App जोड़ें। Firebase config की values `Project settings > General > Your apps` से कॉपी करें।
3. आपके Firebase Web App की configuration पहले से `firebase-config.js` में जोड़ दी गई है (`babyreel-4f83b`)। App Check के लिए `appCheckSiteKey` में reCAPTCHA Enterprise site key अभी भरनी बाकी है।
4. Firebase Console में Firestore Database और Storage enable करें। Billing plan की जरूरत Firebase की वर्तमान शर्तों के अनुसार पड़ सकती है।
5. Firebase CLI और Node.js 20 install करें, फिर इस project folder में:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   cd functions && npm install && cd ..
   ```
6. Admin PIN को Secret Manager में सेट करें (6–12 अंक; `1234` जैसे कमजोर PIN का उपयोग न करें):
   ```bash
   firebase functions:secrets:set ADMIN_PIN
   ```
7. App Check चालू करें। Firebase Console > App Check में Web app के लिए reCAPTCHA Enterprise provider configure करें और site key को `firebase-config.js` के `appCheckSiteKey` में भरें। `verifyAdminPin` callable पर App Check enforcement चालू है; App Check configure किए बिना Cloud Admin PIN login काम नहीं करेगा।
8. Deploy करें:
   ```bash
   firebase deploy --only firestore:rules,storage,functions
   ```
9. `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `firebase-config.js`, `cloud-admin.js` और icons को HTTPS hosting पर deploy करें।
10. App खोलें, Parent Zone खोलें (पुराने local default PIN `1234` है; इसे local settings में बदलें), फिर Cloud Admin PIN से login करें।

## Admin usage
- Advertisement: title, image/video, optional link, start time और end time दें; publish करें। Schedule समय के अंदर online devices पर ad overlay दिखाई देगा। Client session में उसी ad को एक बार दिखाता है।
- Mandatory update: `5.0.1` जैसे semantic version और force-update checkbox सेट करें। Publish करने के बाद पुराने app version को update gate दिखेगा।
- **महत्वपूर्ण:** Version rule publish करना नए JavaScript/CSS को upload नहीं करता। नया app code बदलने पर hosting पर नई files deploy करनी होंगी और `cloud-admin.js` में `APP_VERSION` तथा `sw.js` cache version भी बढ़ाना होगा। PWA browser द्वारा update process नियंत्रित होता है; हर device पर तत्काल install/refresh की गारंटी नहीं दी जा सकती।

## अभी क्या पूर्ण नहीं है
- यह build Firebase project provision नहीं करता; project config और deployment user को करना होगा।
- मौजूदा video feed अभी पुराने IndexedDB local storage से चलती है। Cloud creator upload, cross-device video library, 200 Permanent + 300 least-viewed rotation और offline cache eviction को अलग backend/data migration के साथ जोड़ना बाकी है।
- Scheduled ad overlay का client-side listener जोड़ा गया है; ad analytics/impressions, campaign reports और push notifications अभी शामिल नहीं हैं।
- PWA mandatory update gate browser/service-worker सीमाओं के अधीन है। App Store/Play Store native APK के forced update का तरीका अलग होगा।

## Child safety
Baby Reels बच्चों (3–8 वर्ष) के लिए है। केवल अधिकार/अनुमति वाली, उम्र-उपयुक्त सामग्री प्रकाशित करें। विज्ञापन भी बच्चों के अनुकूल रखें; behavioral targeting, open redirects और third-party tracking न जोड़ें।

## Existing PWA / Android build
- PWA को HTTPS पर चलाएँ।
- Android wrapper के लिए मौजूदा Capacitor config उपलब्ध है। Android build हेतु `npm install`, `npx cap add android` (पहली बार), `npx cap sync android`, फिर Android Studio में build करें।
