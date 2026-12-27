import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '../lib/firebase';
import {
  demoLoginStaff,
  fetchPublicClinic,
  fetchStaffMe,
  getDemoSessionToken,
  setDemoSessionToken,
} from '../lib/api';
import { fetchClinicians, fetchClinicSettings } from '../lib/db';
import {
  getPortalPath,
  parsePortalTarget,
  parseStaffRoute,
  pushUrlPath,
} from '../lib/routes';
import type {
  AppUser,
  ClinicConfig,
  Clinician,
  ClinicService,
  ClinicSettings,
  DoctorProfile,
  Language,
  PortalTarget,
  StaffSession,
  UserRole,
} from '../types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  appUser: AppUser | null;
  staffSession: StaffSession | null;
  isDemoSession: boolean;
  firebaseDemoNote: string | null;
  staffAuthError: string | null;
  authReady: boolean;
  portalTarget: PortalTarget;
  setPortalTarget: (target: PortalTarget) => void;
  publicConfig: ClinicConfig | null;
  publicServices: ClinicService[];
  publicDoctors: DoctorProfile[];
  clinicians: Clinician[];
  clinicSettings: ClinicSettings | null;
  lang: Language;
  setLang: (l: Language) => void;
  signIn: (target?: PortalTarget) => Promise<void>;
  demoSignIn: (email: string, password: string, target: 'admin_login' | 'doctor_login') => Promise<void>;
  signOut: () => Promise<void>;
  clearStaffAuthError: () => void;
  refreshPublicData: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function detectInitialPortal(): PortalTarget {
  if (typeof window === 'undefined') return 'public';
  return parsePortalTarget(window.location.pathname, window.location.hash);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [firebaseDemoNote, setFirebaseDemoNote] = useState<string | null>(null);
  const [staffAuthError, setStaffAuthError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [portalTarget, setPortalTargetState] = useState<PortalTarget>(detectInitialPortal);

  const [publicConfig, setPublicConfig] = useState<ClinicConfig | null>(null);
  const [publicServices, setPublicServices] = useState<ClinicService[]>([]);
  const [publicDoctors, setPublicDoctors] = useState<DoctorProfile[]>([]);
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings | null>(null);

  const [lang, setLangState] = useState<Language>(() => {
    try {
      return localStorage.getItem('gencare_lang') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  const setPortalTarget = useCallback((target: PortalTarget) => {
    setPortalTargetState(target);
    setStaffAuthError(null);
    pushUrlPath(getPortalPath(target));
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPortalTargetState(parsePortalTarget(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem('gencare_lang', next);
    } catch {
      // ignore storage errors
    }
    if (auth.currentUser) {
      updateDoc(doc(db, 'users', auth.currentUser.uid), {
        preferredLanguage: next,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const refreshPublicData = useCallback(async () => {
    try {
      const apiData = await fetchPublicClinic();
      setPublicConfig(apiData.config);
      setPublicServices(apiData.services);
      setPublicDoctors(apiData.doctors);
    } catch (err) {
      console.warn('Public clinic API unavailable:', err);
    }
    try {
      const [docs, settings] = await Promise.all([fetchClinicians(), fetchClinicSettings()]);
      setClinicians(docs);
      setClinicSettings(settings);
    } catch {
      // Firestore clinical metadata optional when not initialized
    }
  }, []);

  const syncFirestoreProfile = useCallback(
    async (user: FirebaseUser, verified: StaffSession): Promise<AppUser> => {
      const isBootstrapAdmin =
        user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      // Keep Firestore role compatible with deployed rules ('super_admin' | 'geneticist')
      const firestoreRole: UserRole =
        verified.role === 'super_admin' || isBootstrapAdmin ? 'super_admin' : 'geneticist';

      const fallbackProfile: AppUser = {
        uid: user.uid,
        email: verified.email,
        displayName: verified.name || user.displayName || verified.email,
        role: firestoreRole,
        status: 'active',
        preferredLanguage: lang,
        ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      };

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const existing = snap.data() as AppUser;
          return {
            ...existing,
            role: firestoreRole,
            status: existing.status || 'active',
          };
        }
        await setDoc(userRef, {
          ...fallbackProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore profile sync skipped:', err);
      }
      return fallbackProfile;
    },
    [lang]
  );

  const verifyStaffAccess = useCallback(
    async (user: FirebaseUser, expectedPortal?: PortalTarget) => {
      setStaffAuthError(null);
      try {
        const { staff } = await fetchStaffMe();
        if (expectedPortal === 'admin_login' && staff.role !== 'super_admin') {
          setStaffSession(null);
          setAppUser(null);
          setStaffAuthError(
            'This account is registered as a Doctor. Please sign in through the Doctor Portal.'
          );
          await firebaseSignOut(auth);
          return;
        }
        setStaffSession(staff);
        const profile = await syncFirestoreProfile(user, staff);
        setAppUser(profile);
        setPortalTargetState('public');
        // Keep current protected staff URL on refresh; redirect login/root to ?next= or /dashboard
        const nextParam = new URLSearchParams(window.location.search).get('next');
        const currentStaffRoute = parseStaffRoute(window.location.pathname);
        if (!currentStaffRoute) {
          const targetRoute = nextParam && parseStaffRoute(nextParam) ? nextParam : '/dashboard';
          pushUrlPath(targetRoute, true);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'This account is not authorized for the staff portal. Contact the Super Admin.';
        setStaffSession(null);
        setAppUser(null);
        setStaffAuthError(msg);
        await firebaseSignOut(auth).catch(() => {});
      }
    },
    [syncFirestoreProfile]
  );

  const refreshUserProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await verifyStaffAccess(auth.currentUser);
  }, [verifyStaffAccess]);

  useEffect(() => {
    void refreshPublicData();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Keep verified Express demo session if this Firebase user matches an active demo login
        const demoTok = getDemoSessionToken();
        if (demoTok) {
          try {
            const { staff } = await fetchStaffMe();
            if (staff.email.toLowerCase() === (user.email || '').toLowerCase()) {
              setStaffSession(staff);
              setIsDemoSession(true);
              setAppUser({
                uid: user.uid,
                email: staff.email,
                displayName: staff.name,
                role: staff.role === 'super_admin' ? 'super_admin' : 'geneticist',
                status: 'active',
                preferredLanguage: lang,
              });
              setAuthReady(true);
              return;
            }
          } catch {
            setDemoSessionToken(null);
          }
        }
        setDemoSessionToken(null);
        setIsDemoSession(false);
        await verifyStaffAccess(user);
      } else {
        // Restore active demo test session if present
        const demoTok = getDemoSessionToken();
        if (demoTok) {
          try {
            const { staff } = await fetchStaffMe();
            setStaffSession(staff);
            setIsDemoSession(true);
            setAppUser({
              uid: staff.uid,
              email: staff.email,
              displayName: staff.name,
              role: staff.role === 'super_admin' ? 'super_admin' : 'geneticist',
              status: 'active',
              preferredLanguage: lang,
            });
          } catch {
            setDemoSessionToken(null);
            setIsDemoSession(false);
            setStaffSession(null);
            setAppUser(null);
          }
        } else {
          setStaffSession(null);
          setAppUser(null);
          setIsDemoSession(false);
        }
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = useCallback(
    async (target?: PortalTarget) => {
      setStaffAuthError(null);
      setDemoSessionToken(null);
      setIsDemoSession(false);
      const nextTarget = target || portalTarget;
      if (target) setPortalTargetState(target);
      const cred = await signInWithPopup(auth, googleProvider);
      await verifyStaffAccess(cred.user, nextTarget);
    },
    [portalTarget, verifyStaffAccess]
  );

  const demoSignIn = useCallback(
    async (email: string, password: string, target: 'admin_login' | 'doctor_login') => {
      setStaffAuthError(null);
      setFirebaseDemoNote(null);
      try {
        const res = await demoLoginStaff(email.trim(), password, target);
        setDemoSessionToken(res.token);
        setStaffSession(res.staff);
        setIsDemoSession(true);

        // Best-effort real Firebase Email/Password auth sync (works once Email/Password is enabled in Firebase Console)
        let firebaseUid = res.staff.uid;
        try {
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          firebaseUid = cred.user.uid;
        } catch (fbErr) {
          const code = (fbErr as { code?: string })?.code || '';
          if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
            try {
              const created = await createUserWithEmailAndPassword(auth, email.trim(), password);
              firebaseUid = created.user.uid;
            } catch (createErr) {
              const createCode = (createErr as { code?: string })?.code || '';
              if (createCode === 'auth/operation-not-allowed') {
                setFirebaseDemoNote('Enable Email/Password in Firebase Console to also sync Firebase Auth for this test account.');
              }
            }
          } else if (code === 'auth/operation-not-allowed') {
            setFirebaseDemoNote('Enable Email/Password in Firebase Console to also sync Firebase Auth for this test account.');
          }
        }

        setAppUser({
          uid: firebaseUid,
          email: res.staff.email,
          displayName: res.staff.name,
          role: res.staff.role === 'super_admin' ? 'super_admin' : 'geneticist',
          status: 'active',
          preferredLanguage: lang,
        });
        setPortalTargetState('public');
        const nextParam = new URLSearchParams(window.location.search).get('next');
        const currentStaffRoute = parseStaffRoute(window.location.pathname);
        if (!currentStaffRoute) {
          const targetRoute = nextParam && parseStaffRoute(nextParam) ? nextParam : '/dashboard';
          pushUrlPath(targetRoute, true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Demo login failed.';
        setStaffAuthError(msg);
        throw err;
      }
    },
    [lang]
  );

  const signOut = useCallback(async () => {
    setDemoSessionToken(null);
    setIsDemoSession(false);
    await firebaseSignOut(auth).catch(() => {});
    setStaffSession(null);
    setAppUser(null);
    setStaffAuthError(null);
    setPortalTarget('public');
  }, [setPortalTarget]);

  const clearStaffAuthError = useCallback(() => setStaffAuthError(null), []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!staffSession) return false;
      if (roles.includes(staffSession.role)) return true;
      if (staffSession.role === 'doctor' && (roles.includes('geneticist') || roles.includes('counselor'))) {
        return true;
      }
      return Boolean(appUser && roles.includes(appUser.role));
    },
    [staffSession, appUser]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        staffSession,
        isDemoSession,
        firebaseDemoNote,
        staffAuthError,
        authReady,
        portalTarget,
        setPortalTarget,
        publicConfig,
        publicServices,
        publicDoctors,
        clinicians,
        clinicSettings,
        lang,
        setLang,
        signIn,
        demoSignIn,
        signOut,
        clearStaffAuthError,
        refreshPublicData,
        refreshUserProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
