import { initializeApp } from "firebase/app";
import { 
  initializeFirestore,
  memoryLocalCache,
  collection, 
  doc, 
  setDoc,
  addDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc,
  query, 
  where, 
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  runTransaction,
} from "firebase/firestore";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  onAuthStateChanged,
  signOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
} from "firebase/auth";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyB-6-Yi0lUZsgaECgv5oyXgDbf1-oOxh64",
  authDomain: "claimora-pro-rahul-v2.firebaseapp.com",
  projectId: "claimora-pro-rahul-v2",
  storageBucket: "claimora-pro-rahul-v2.firebasestorage.app",
  messagingSenderId: "718231361493",
  appId: "1:718231361493:web:0094d9ee3619d385760f5c"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore with memoryLocalCache to prevent IndexedDB assertion failures (ID: b815 / ca9 / ve: -1)
export const db = initializeFirestore(app, {
  localCache: memoryLocalCache(),
});

// Initialize Auth & Storage Services
export const auth = getAuth(app);
export const storage = getStorage(app);
export const messaging = getMessaging(app);

// Export Firestore & Auth helpers
export { 
  collection, 
  doc, 
  setDoc,
  addDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc,
  query, 
  where, 
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  runTransaction,
  // Auth
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  // Storage
  ref,
  uploadBytes,
  getDownloadURL,
  // Messaging
  getToken,
  onMessage,
};
