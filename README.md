# Baby Reels v7 — Spark Plan Admin Login

यह build Cloud Admin के लिए Firebase Authentication Email/Password इस्तेमाल करता है। Cloud Functions, Secret Manager, App Check site-key dependency और Firebase Storage upload हटाए गए हैं।

## Admin setup (ज़रूरी)

1. Authentication > Users में अपना असली email वाला user बनाएँ, मजबूत password रखें। पुराना `admin@gmail.com` user delete करें।
2. उस user का UID कॉपी करें। Firestore में collection `admins`, document ID = UID (कोई भी field, जैसे `role: "admin"`) बनाएँ।
3. Authentication > Settings > User actions में "Enable create (sign-up)" बंद करें।
4. `firebase deploy --only firestore:rules` चलाएँ।
5. Authentication Users, `advertisements` और `appConfig` में कोई अनजान entry तो नहीं, जाँचें।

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

## Admin page

Admin login अब app के Parent Zone में नहीं है। `admin.html` खोलें (hosting पर `admin.js`, `play.js` भी deploy करें)।
