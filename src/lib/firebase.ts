import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import type { GameMode, LeaderboardEntry, PlayerStats } from '../game/types';

export const firebaseConfig = {
  apiKey: 'AIzaSyB1ZArOthYmVh1L3tfh7A9POAUwQMCyLMQ',
  authDomain: 'riyad-studio-5d310.firebaseapp.com',
  projectId: 'riyad-studio-5d310',
  storageBucket: 'riyad-studio-5d310.firebasestorage.app',
  messagingSenderId: '760621016668',
  appId: '1:760621016668:web:efccda16dd324b6773e899',
  measurementId: 'G-2880E6ZD0E',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Safely initialize Analytics only when browser supports it
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {
      // Ignore analytics errors in restricted/offline sandboxes
    });
}

const LOCAL_STATS_KEY = 'gemgrid_local_stats_v1';
const LOCAL_BOARD_KEY = 'gemgrid_local_leaderboard_v1';

export function getFriendlyAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Try again or create an account.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password or Google sign-in in your Firebase Authentication console.';
    case 'auth/unauthorized-domain':
      return 'Add this website domain to Firebase Authentication → Settings → Authorized domains.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by the browser. Use Email sign-in or allow pop-ups.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete sign-in. Please try again.';
  }
}

export function loadLocalStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) {
      return { bestScore: 0, totalGems: 0, gamesPlayed: 0, highestStage: 1 };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      totalGems: typeof parsed.totalGems === 'number' ? parsed.totalGems : 0,
      gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
      highestStage: typeof parsed.highestStage === 'number' ? parsed.highestStage : 1,
    };
  } catch {
    return { bestScore: 0, totalGems: 0, gamesPlayed: 0, highestStage: 1 };
  }
}

export function saveLocalStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_BOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(entries.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function signInEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function signUpEmail(
  displayName: string,
  email: string,
  password: string
): Promise<User> {
  const trimmedName = displayName.trim() || 'Player';
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, { displayName: trimmedName });
  await syncUserProfile(credential.user, loadLocalStats());
  return credential.user;
}

export async function signInGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  const merged = await fetchUserStats(credential.user.uid);
  await syncUserProfile(credential.user, merged);
  return credential.user;
}

export async function logOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function sanitizeDisplayName(raw: string | null | undefined, email?: string | null): string {
  const base = (raw || email?.split('@')[0] || 'Player').trim();
  return (base || 'Player').slice(0, 40);
}

function sanitizePhotoURL(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500) return null;
  if (raw.startsWith('https://') || raw.startsWith('http://')) return raw;
  return null;
}

function clampInt(value: number, min: number, max: number): number {
  const safe = Number.isFinite(value) ? Math.floor(value) : min;
  return Math.max(min, Math.min(max, safe));
}

export async function fetchUserStats(uid: string): Promise<PlayerStats> {
  const local = loadLocalStats();
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return local;
    }
    const data = snap.data();
    const merged: PlayerStats = {
      bestScore: Math.max(local.bestScore, Number(data.bestScore || 0)),
      totalGems: Math.max(local.totalGems, Number(data.totalGems || 0)),
      gamesPlayed: Math.max(local.gamesPlayed, Number(data.gamesPlayed || 0)),
      highestStage: Math.max(local.highestStage, Number(data.highestStage || 1)),
    };
    saveLocalStats(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function syncUserProfile(user: User, stats: PlayerStats): Promise<boolean> {
  try {
    const ref = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(ref);
    const prev = existingSnap.exists() ? existingSnap.data() : null;

    await setDoc(
      ref,
      {
        uid: user.uid,
        displayName: sanitizeDisplayName(user.displayName, user.email),
        email: (user.email || '').slice(0, 120),
        photoURL: sanitizePhotoURL(user.photoURL),
        bestScore: clampInt(Math.max(Number(prev?.bestScore || 0), stats.bestScore), 0, 10000000),
        totalGems: clampInt(Math.max(Number(prev?.totalGems || 0), stats.totalGems), 0, 1000000),
        gamesPlayed: clampInt(Math.max(Number(prev?.gamesPlayed || 0), stats.gamesPlayed), 0, 1000000),
        highestStage: clampInt(Math.max(Number(prev?.highestStage || 1), stats.highestStage), 1, 10000),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function recordGameResult(
  user: User | null,
  result: {
    score: number;
    gems: number;
    mode: GameMode;
    stage: number;
  }
): Promise<{ stats: PlayerStats; syncedToCloud: boolean }> {
  const prev = loadLocalStats();
  const next: PlayerStats = {
    bestScore: Math.max(prev.bestScore, result.score),
    totalGems: prev.totalGems + result.gems,
    gamesPlayed: prev.gamesPlayed + 1,
    highestStage: Math.max(prev.highestStage, result.stage),
  };
  saveLocalStats(next);

  const playerName = sanitizeDisplayName(user?.displayName, user?.email);
  const entryId = user?.uid || 'local-guest';

  // Always update local leaderboard cache so offline/unconfigured projects still show rankings
  const localBoard = loadLocalLeaderboard();
  const existingIdx = localBoard.findIndex((item) => item.id === entryId);
  const updatedEntry: LeaderboardEntry = {
    id: entryId,
    displayName: playerName,
    bestScore:
      existingIdx >= 0 ? Math.max(localBoard[existingIdx].bestScore, result.score) : result.score,
    totalGems: next.totalGems,
    mode: result.mode,
    stage: next.highestStage,
    updatedAt: Date.now(),
    isLocal: !user,
  };
  if (existingIdx >= 0) {
    localBoard[existingIdx] = updatedEntry;
  } else {
    localBoard.push(updatedEntry);
  }
  localBoard.sort((a, b) => b.bestScore - a.bestScore);
  saveLocalLeaderboard(localBoard);

  if (!user) {
    return { stats: next, syncedToCloud: false };
  }

  let synced = false;
  try {
    await syncUserProfile(user, next);
    const lbRef = doc(db, 'leaderboard', user.uid);
    const existingSnap = await getDoc(lbRef);
    const prevRemote = existingSnap.exists() ? existingSnap.data() : null;

    await setDoc(
      lbRef,
      {
        uid: user.uid,
        displayName: playerName,
        photoURL: sanitizePhotoURL(user.photoURL),
        bestScore: clampInt(Math.max(Number(prevRemote?.bestScore || 0), next.bestScore), 0, 10000000),
        totalGems: clampInt(Math.max(Number(prevRemote?.totalGems || 0), next.totalGems), 0, 1000000),
        mode: result.mode === 'gem-hunt' ? 'gem-hunt' : 'classic',
        stage: clampInt(Math.max(Number(prevRemote?.stage || 1), next.highestStage), 1, 10000),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    synced = true;
  } catch {
    synced = false;
  }

  return { stats: next, syncedToCloud: synced };
}

export async function fetchLeaderboard(maxItems = 15): Promise<{
  entries: LeaderboardEntry[];
  source: 'cloud' | 'local';
}> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('bestScore', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const entries: LeaderboardEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          displayName: String(data.displayName || 'Player'),
          photoURL: data.photoURL ? String(data.photoURL) : undefined,
          bestScore: Number(data.bestScore || 0),
          totalGems: Number(data.totalGems || 0),
          mode: data.mode === 'gem-hunt' ? 'gem-hunt' : 'classic',
          stage: Number(data.stage || 1),
          updatedAt:
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now(),
        };
      });
      return { entries, source: 'cloud' };
    }
  } catch {
    // Fall back gracefully to local rankings if Firestore rules aren't configured yet
  }

  return { entries: loadLocalLeaderboard(), source: 'local' };
}
