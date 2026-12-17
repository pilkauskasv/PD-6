import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { GeoPointItem, SavedPlaceRecord } from '../types/meteo';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  savedPlaces: SavedPlaceRecord[];
  savedPlaceCodes: Record<string, boolean>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toggleSavePlace: (item: GeoPointItem) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

const SAFE_PLACE_CODE = /^[a-z0-9-]{1,100}$/;
const SAFE_COUNTRY_CODE = /^[A-Z]{2,8}$/;

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceRecord[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSavedPlaces([]);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    const collectionPath = `users/${uid}/savedPlaces`;
    const savedQuery = query(
      collection(db, collectionPath),
      where('ownerId', '==', uid),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      savedQuery,
      (snapshot) => {
        const items: SavedPlaceRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            typeof data.placeCode === 'string' &&
            typeof data.name === 'string' &&
            typeof data.latitude === 'number' &&
            typeof data.longitude === 'number'
          ) {
            items.push({
              ownerId: String(data.ownerId ?? uid),
              placeCode: data.placeCode,
              name: data.name,
              kind: data.kind === 'station' ? 'station' : 'place',
              administrativeDivision: String(data.administrativeDivision ?? ''),
              countryCode: String(data.countryCode ?? 'LT'),
              latitude: data.latitude,
              longitude: data.longitude,
            });
          }
        });
        items.sort((a, b) => a.name.localeCompare(b.name, 'lt'));
        setSavedPlaces(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Nepavyko prisijungti per Google paskyrą.';
      if (!message.includes('auth/popup-closed-by-user')) {
        setAuthError('Prisijungimas nutrauktas arba užblokuotas naršyklėje.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const savedPlaceCodes = useMemo(() => {
    const dict: Record<string, boolean> = {};
    for (const item of savedPlaces) {
      dict[`${item.kind}:${item.placeCode}`] = true;
    }
    return dict;
  }, [savedPlaces]);

  const toggleSavePlace = useCallback(
    async (item: GeoPointItem) => {
      if (!uid) return;
      const normalizedCode = item.code.trim().toLowerCase().slice(0, 100);
      if (!SAFE_PLACE_CODE.test(normalizedCode)) {
        throw new Error('Netinkamas vietovės kodas išsaugojimui.');
      }

      const docPath = `users/${uid}/savedPlaces/${normalizedCode}`;
      const docRef = doc(db, 'users', uid, 'savedPlaces', normalizedCode);
      const isAlreadySaved = Boolean(
        savedPlaceCodes[`${item.kind}:${normalizedCode}`]
      );

      if (isAlreadySaved) {
        try {
          await deleteDoc(docRef);
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
        return;
      }

      const safeCountry = SAFE_COUNTRY_CODE.test(item.countryCode)
        ? item.countryCode
        : 'LT';

      try {
        await setDoc(docRef, {
          ownerId: uid,
          placeCode: normalizedCode,
          name: item.name.trim().slice(0, 160),
          kind: item.kind,
          administrativeDivision: item.administrativeDivision
            .trim()
            .slice(0, 160),
          countryCode: safeCountry,
          latitude: item.latitude,
          longitude: item.longitude,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    [uid, savedPlaceCodes]
  );

  const value = useMemo(
    () => ({
      user,
      authReady,
      isSigningIn,
      authError,
      savedPlaces,
      savedPlaceCodes,
      signInWithGoogle,
      signOutUser,
      toggleSavePlace,
    }),
    [
      user,
      authReady,
      isSigningIn,
      authError,
      savedPlaces,
      savedPlaceCodes,
      signInWithGoogle,
      signOutUser,
      toggleSavePlace,
    ]
  );

  return (
    <FirebaseContext.Provider value={value}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
