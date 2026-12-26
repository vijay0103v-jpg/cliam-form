import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  auth, 
  db, 
  doc, 
  onAuthStateChanged,
  onSnapshot,
  signOut
} from '../services/firebase';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

// Session timeout: 30 minutes of inactivity → auto sign-out
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

// Events that reset the activity timer
const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'touchstart', 'scroll', 'click'];

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionTimerRef = useRef(null);
  const unsubscribeUserRef = useRef(null);

  // Reset session timer on any user activity
  const resetSessionTimer = () => {
    if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
    sessionTimerRef.current = setTimeout(() => {
      console.warn('[AuthContext] Session timed out due to inactivity.');
      signOut(auth);
    }, SESSION_TIMEOUT_MS);
  };

  // Attach/detach activity listeners based on auth state
  const attachActivityListeners = () => {
    ACTIVITY_EVENTS.forEach(event =>
      window.addEventListener(event, resetSessionTimer, { passive: true })
    );
    resetSessionTimer();
  };

  const detachActivityListeners = () => {
    ACTIVITY_EVENTS.forEach(event =>
      window.removeEventListener(event, resetSessionTimer)
    );
    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);

      // Clean up previous user listener
      if (unsubscribeUserRef.current) {
        unsubscribeUserRef.current();
        unsubscribeUserRef.current = null;
      }

      if (user) {
        // Start session timeout tracking
        attachActivityListeners();

        // Sync user profile from Firestore in real-time.
        // NOTE: On new account creation there is a brief race where onAuthStateChanged
        // fires before the Signup.jsx setDoc completes. The onSnapshot listener will
        // see a missing document on its very first callback. We use a retry flag so
        // that the first "missing" callback waits 3 s before marking userData null,
        // giving the Signup write time to propagate.
        let isFirstSnapshot = true;

        unsubscribeUserRef.current = onSnapshot(
          doc(db, 'users', user.uid),
          (docSnapshot) => {
            if (docSnapshot.exists()) {
              setUserData(docSnapshot.data());
              setLoading(false);
              isFirstSnapshot = false;
            } else if (isFirstSnapshot) {
              // Possibly a brand-new account — wait briefly then let the listener
              // pick up the document once the Signup setDoc finishes.
              isFirstSnapshot = false;
              setTimeout(() => setLoading(false), 3000);
            } else {
              console.warn('[AuthContext] No user document found for UID:', user.uid);
              setUserData(null);
              setLoading(false);
            }
          },
          (err) => {
            console.error('[AuthContext] User snapshot error:', err);
            setLoading(false);
          }
        );
      } else {
        detachActivityListeners();
        setUserData(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserRef.current) unsubscribeUserRef.current();
      detachActivityListeners();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = async () => {
    detachActivityListeners();
    await signOut(auth);
  };

  const value = {
    currentUser,
    userData,
    loading,
    signOut: handleSignOut,
    isAdmin:    userData?.role === 'admin',
    isManager:  userData?.role === 'manager' || userData?.role === 'admin',
    isEmployee: userData?.role === 'employee' || !userData?.role,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
