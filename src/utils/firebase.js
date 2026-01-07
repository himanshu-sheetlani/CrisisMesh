import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// TODO: Replace with real config from environmental variables
// For now, we use a placeholder or expect the user to fill this in
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize only if config is present to avoid crashing immediately
let app;
let db;

try {
    if (firebaseConfig.apiKey) {
      app = initializeApp(firebaseConfig);
      db = getFirestore(app);
      console.log("🔥 Firebase initialized");
    } else {
        console.warn("Firebase config missing (VITE_* env vars). Firestore features will be disabled.");
    }
} catch (e) {
    console.error("Firebase initialization failed:", e);
}

export { db };
