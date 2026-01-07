// Firebase client initialization (placeholder)
// TODO: Supply real environment variables and add services as needed.

import { initializeApp, getApps, getApp } from 'firebase/app';
// Uncomment the services you plan to use
import { getFirestore } from 'firebase/firestore';
// import { getAuth } from 'firebase/auth';
// import { getMessaging } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Initialize once per bundle
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Export the app and any enabled services
export { app };
export const db = getFirestore(app);
// export const auth = getAuth(app);
// export const messaging = getMessaging(app);
