// Firebase Web App configuration — project: babyreel-4f83b
export const firebaseConfig = {
  apiKey: "AIzaSyBSmDFevqsS2v3Fj-NIb4A_Q7wdrTQyKkA",
  authDomain: "babyreel-4f83b.firebaseapp.com",
  projectId: "babyreel-4f83b",
  storageBucket: "babyreel-4f83b.firebasestorage.app",
  messagingSenderId: "282151356918",
  appId: "1:282151356918:web:b1b501bf2d8a930b63dfd7",
  measurementId: "G-YW0YK2HDS4"
};

// Firebase App Check reCAPTCHA site key (public key, safe in client code).
// appCheckProvider must match what is registered in Firebase Console > App Check > Apps:
//   "v3"         -> reCAPTCHA v3 (classic key, looks like 6Lc...AAAAAA...)
//   "enterprise" -> reCAPTCHA Enterprise key
export const appCheckSiteKey = "6LcIbj4uAAAAAA3BJeTACy3983Rld-5rxMQWkxf9";
export const appCheckProvider = "enterprise";
export const firebaseReady = !Object.values(firebaseConfig).some(v =>
  String(v).includes("PASTE_") || String(v).includes("YOUR_PROJECT_ID")
);
