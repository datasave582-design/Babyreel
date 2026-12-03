# Baby Reels v7 — Spark Plan Admin Login

यह build Cloud Admin के लिए Firebase Authentication Email/Password इस्तेमाल करता है। Cloud Functions, Secret Manager, App Check site-key dependency और Firebase Storage upload हटाए गए हैं।

## Admin Email

अधिकृत Admin Email: `admin@gmail.com`

## Firebase setup (बिना Billing / Spark plan)

1. Firebase Console में Authentication > Sign-in method > Email/Password enable करें।
2. Authentication > Users में `admin@gmail.com` यूजर बनाएँ और मजबूत Password सेट करें। Password किसी के साथ साझा न करें।
3. Firestore Database बनाकर `firestore.rules` deploy करें। CLI deploy: `firebase deploy --only firestore:rules` (या Console में Rules paste/publish करें)।
4. Hosting पर `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `firebase-config.js`, `cloud-admin.js` और icons deploy करें।
5. Parent Zone खोलें, अपने डिवाइस का Parent PIN डालें, फिर Cloud Admin में `admin@gmail.com` और Firebase में बनाया Password डालकर लॉगिन करें।

## Security

- Firestore rules में केवल Firebase Auth token के `email == admin@gmail.com` वाले signed-in user को admin writes मिलते हैं।
- Admin Email client UI में भी allowlist है; असली सुरक्षा Firestore Security Rules लागू करते हैं।
- Firebase Console में इस email का user केवल अपने नियंत्रण वाले खाते के रूप में बनाएँ। अन्य लोगों को इस account का Password न दें।
- Local Parent PIN और Cloud Admin Login अलग हैं। Local Parent PIN इसी डिवाइस पर वीडियो/settings नियंत्रण करता है।

## Spark plan limitations

- Cloud Functions और Secret Manager इस्तेमाल नहीं होते।
- Firebase Storage Spark plan पर उपलब्ध नहीं है। इसलिए Cloud Advertisement में file upload हटाकर HTTPS media URL देना होगा। Media को किसी अलग HTTPS hosting पर रखें।
- Firestore और Firebase Hosting Spark plan के no-cost quotas के अंदर उपलब्ध हैं; सीमा पार होने पर सेवा उस महीने के लिए रुक सकती है।
- मौजूदा local video library IndexedDB में डिवाइस पर ही रहती है।

## Deploy rules

```bash
firebase deploy --only firestore:rules
```

Android wrapper के लिए Capacitor config मौजूद है।
