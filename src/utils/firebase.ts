import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  getDocs, 
  doc, 
  getDoc,
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy,
  getDocFromServer,
  where,
  limit
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Book, UserInteraction, UserProfile, BookComment } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId); /* CRITICAL */
export const auth = getAuth();
export const storage = getStorage(app);

// Test connection on boot as mandated by SKILL.md
export function checkIfQuotaExceeded(error: unknown): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('exceeded')) {
    localStorage.setItem('readerbook_firestore_quota_exceeded', 'true');
    window.dispatchEvent(new Event('readerbook_firestore_quota_update'));
  }
}

async function testConnection() {
  try {
    // Attempt to query the public 'books' collection (limit 1) which is permitted by rules
    const booksQuery = query(collection(db, 'books'), limit(1));
    await getDocs(booksQuery);
    
    // Connection successful and quota is fine! Reset flag
    localStorage.setItem('readerbook_firestore_quota_exceeded', 'false');
    window.dispatchEvent(new Event('readerbook_firestore_quota_update'));
  } catch (error) {
    checkIfQuotaExceeded(error);
    const errMsg = error instanceof Error ? error.message : String(error);
    const isQuotaError = errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('exceeded');
    if (!isQuotaError) {
      localStorage.setItem('readerbook_firestore_quota_exceeded', 'false');
      window.dispatchEvent(new Event('readerbook_firestore_quota_update'));
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration or network status.");
    }
  }
}
testConnection();

// Operation types for error handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Global firestore error mapper matching our Skill standards
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  checkIfQuotaExceeded(error);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Sign-In with Google handler
export async function logInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    console.error("Error signing in with Google:", error);
    throw error;
  }
}

// Register with Email/Password handler
export async function signUpWithEmail(email: string, password: string, displayName: string): Promise<User | null> {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (result.user) {
      // First update the Auth profile's display name
      await updateProfile(result.user, { displayName });
      // Force immediate creation/synchronization of the Firestore user profile
      await fetchUserProfileFirestore(result.user.uid, email, displayName);
    }
    return result.user;
  } catch (error) {
    console.error("Error signing up with email:", error);
    throw error;
  }
}

// Sign-in with Email/Password handler
export async function signInWithEmail(email: string, password: string): Promise<User | null> {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch (error) {
    console.error("Error signing in with email:", error);
    throw error;
  }
}

// Log out handler
export async function logOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
  }
}

// Firestore operations for Books
const BOOKS_COLLECTION = 'books';

/**
 * Fetch all books from Firestore/PostgreSQL ordered by createdAt descending
 */
export async function fetchBooksFirestore(): Promise<Book[]> {
  try {
    const res = await fetch('/api/db/books');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const books = await res.json() as Book[];
    localStorage.setItem('readerbook_books_all_cache', JSON.stringify(books));
    return books;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn("fetchBooksFirestore fallback to local cache. Error:", error);
    const cached = localStorage.getItem('readerbook_books_all_cache');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Fetch public books only (where isPublic is true)
 */
export async function fetchPublicBooksFirestore(): Promise<Book[]> {
  try {
    const res = await fetch('/api/db/books?isPublic=true');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const books = await res.json() as Book[];
    localStorage.setItem('readerbook_books_public_cache', JSON.stringify(books));
    return books;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn("fetchPublicBooksFirestore fallback to local cache. Error:", error);
    const cached = localStorage.getItem('readerbook_books_public_cache');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Fetch user's own books (where creatorId matches current user's UID)
 */
export async function fetchUserBooksFirestore(userId: string): Promise<Book[]> {
  try {
    const res = await fetch(`/api/db/books?creatorId=${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const books = await res.json() as Book[];
    localStorage.setItem(`readerbook_books_user_cache_${userId}`, JSON.stringify(books));
    return books;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn(`fetchUserBooksFirestore for ${userId} fallback to local cache. Error:`, error);
    const cached = localStorage.getItem(`readerbook_books_user_cache_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Fetch a single book by ID
 */
export async function fetchBookFirestore(bookId: string): Promise<Book | null> {
  try {
    const res = await fetch(`/api/db/books/${encodeURIComponent(bookId)}`);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const book = await res.json() as Book;
    localStorage.setItem(`readerbook_book_cache_${bookId}`, JSON.stringify(book));
    return book;
  } catch (error) {
    console.warn(`fetchBookFirestore for ${bookId} fallback to local cache. Error:`, error);
    const cached = localStorage.getItem(`readerbook_book_cache_${bookId}`);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    // Try public cache fallback
    const publicCached = localStorage.getItem('readerbook_books_public_cache');
    if (publicCached) {
      try {
        const booksList = JSON.parse(publicCached);
        if (Array.isArray(booksList)) {
          const matched = booksList.find((b: any) => b.id === bookId);
          if (matched) return matched;
        }
      } catch (_) {}
    }
    return null;
  }
}

/**
 * Save / Create a new book document in SQL
 */
export async function createBookFirestore(book: Book): Promise<void> {
  // Optimistically/immediately update caches to reflect creation
  try {
    localStorage.setItem(`readerbook_book_cache_${book.id}`, JSON.stringify(book));
    if (book.creatorId) {
      const uKey = `readerbook_books_user_cache_${book.creatorId}`;
      const pre = localStorage.getItem(uKey);
      let list = pre ? JSON.parse(pre) : [];
      if (!Array.isArray(list)) list = [];
      const filtered = list.filter((b: any) => b.id !== book.id);
      localStorage.setItem(uKey, JSON.stringify([book, ...filtered]));
    }
    if (book.isPublic) {
      const pKey = 'readerbook_books_public_cache';
      const pre = localStorage.getItem(pKey);
      let list = pre ? JSON.parse(pre) : [];
      if (!Array.isArray(list)) list = [];
      const filtered = list.filter((b: any) => b.id !== book.id);
      localStorage.setItem(pKey, JSON.stringify([book, ...filtered]));
    }
  } catch (_) {}

  try {
    const res = await fetch('/api/db/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ book }),
    });
    if (!res.ok) {
      let errDetail = `Server returned ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) {
          errDetail = errJson.error;
        }
      } catch (_) {}
      throw new Error(errDetail);
    }
  } catch (error: any) {
    console.error("Error creating book. Saved to local cache. Reason:", error);
    throw error;
  }
}

/**
 * Update an existing book document in SQL
 */
export async function updateBookFirestore(bookId: string, updatedBook: Partial<Book>): Promise<void> {
  // Optimistically/immediately update caches
  try {
    const cachedKey = `readerbook_book_cache_${bookId}`;
    const preBookStr = localStorage.getItem(cachedKey);
    if (preBookStr) {
      const preBook = JSON.parse(preBookStr);
      const merged = { ...preBook, ...updatedBook };
      localStorage.setItem(cachedKey, JSON.stringify(merged));
      
      if (merged.creatorId) {
        const uKey = `readerbook_books_user_cache_${merged.creatorId}`;
        const uPre = localStorage.getItem(uKey);
        if (uPre) {
          const list = JSON.parse(uPre);
          if (Array.isArray(list)) {
            const idx = list.findIndex((b: any) => b.id === bookId);
            if (idx !== -1) {
              list[idx] = merged;
              localStorage.setItem(uKey, JSON.stringify(list));
            }
          }
        }
      }
      
      const pKey = 'readerbook_books_public_cache';
      const pPre = localStorage.getItem(pKey);
      if (pPre) {
        const list = JSON.parse(pPre);
        if (Array.isArray(list)) {
          const idx = list.findIndex((b: any) => b.id === bookId);
          if (idx !== -1) {
            if (merged.isPublic === false) {
              list.splice(idx, 1);
            } else {
              list[idx] = merged;
            }
            localStorage.setItem(pKey, JSON.stringify(list));
          } else if (merged.isPublic) {
            localStorage.setItem(pKey, JSON.stringify([merged, ...list]));
          }
        }
      }
    }
  } catch (_) {}

  try {
    const res = await fetch(`/api/db/books/${encodeURIComponent(bookId)}/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedBook }),
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error updating book in remote SQL. Using local fallback. Reason:", error);
  }
}

/**
 * Delete a book document from SQL
 */
export async function deleteBookFirestore(bookId: string): Promise<void> {
  // Eagerly remove from cache
  try {
    localStorage.removeItem(`readerbook_book_cache_${bookId}`);
    const pKey = 'readerbook_books_public_cache';
    const pPre = localStorage.getItem(pKey);
    if (pPre) {
      try {
        const list = JSON.parse(pPre);
        if (Array.isArray(list)) {
          localStorage.setItem(pKey, JSON.stringify(list.filter((b: any) => b.id !== bookId)));
        }
      } catch (_) {}
    }
  } catch (_) {}

  try {
    const res = await fetch(`/api/db/books/${encodeURIComponent(bookId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error deleting book in SQL. Cleaned local state. Reason:", error);
  }
}

// Firestore operations for User Interactions
const INTERACTIONS_COLLECTION = 'interactions';

/**
 * Fetch all interactions for a specific user
 */
export async function fetchUserInteractionsFirestore(userId: string): Promise<UserInteraction[]> {
  try {
    const res = await fetch(`/api/db/interactions?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const interactions = await res.json() as UserInteraction[];
    localStorage.setItem(`readerbook_interactions_user_cache_${userId}`, JSON.stringify(interactions));
    return interactions;
  } catch (error) {
    console.warn(`fetchUserInteractionsFirestore for user ${userId} failed, returning local cache.`, error);
    const cached = localStorage.getItem(`readerbook_interactions_user_cache_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Fetch all interactions for a specific book
 */
export async function fetchBookInteractionsFirestore(bookId: string): Promise<UserInteraction[]> {
  try {
    const res = await fetch(`/api/db/interactions?bookId=${encodeURIComponent(bookId)}`);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const interactions = await res.json() as UserInteraction[];
    localStorage.setItem(`readerbook_interactions_book_cache_${bookId}`, JSON.stringify(interactions));
    return interactions;
  } catch (error) {
    console.warn(`fetchBookInteractionsFirestore for book ${bookId} failed, returning local cache.`, error);
    const cached = localStorage.getItem(`readerbook_interactions_book_cache_${bookId}`);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Add an interaction
 */
export async function createInteractionFirestore(interaction: UserInteraction): Promise<void> {
  try {
    if (interaction.userId) {
      const uKey = `readerbook_interactions_user_cache_${interaction.userId}`;
      const pre = localStorage.getItem(uKey);
      const list = pre ? JSON.parse(pre) : [];
      if (Array.isArray(list)) {
        localStorage.setItem(uKey, JSON.stringify([interaction, ...list.filter((i: any) => i.id !== interaction.id)]));
      }
    }
    if (interaction.bookId) {
      const bKey = `readerbook_interactions_book_cache_${interaction.bookId}`;
      const pre = localStorage.getItem(bKey);
      const list = pre ? JSON.parse(pre) : [];
      if (Array.isArray(list)) {
        localStorage.setItem(bKey, JSON.stringify([interaction, ...list.filter((i: any) => i.id !== interaction.id)]));
      }
    }
  } catch (_) {}

  try {
    const res = await fetch('/api/db/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interaction }),
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error creating interaction on SQL, updated local cache. Reason:", error);
  }
}

/**
 * Delete an interaction
 */
export async function deleteInteractionFirestore(interactionId: string): Promise<void> {
  try {
    const res = await fetch(`/api/db/interactions/${encodeURIComponent(interactionId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error deleting interaction on remote SQL. Reason:", error);
  }
}

/**
 * Update user profile display name
 */
export async function updateUserDisplayName(displayName: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Nenhum usuário autenticado para atualizar.");
  }
  await updateProfile(user, { displayName });
}

/**
 * Update user profile photo URL
 */
export async function updateUserPhotoURL(photoURL: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Nenhum usuário autenticado para atualizar.");
  }
  
  if (!photoURL.startsWith('data:')) {
    try {
      await updateProfile(user, { photoURL });
    } catch (e) {
      console.warn("Could not update Firebase Auth photoURL, ignoring (might be too long).");
    }
  }
}

// Firestore operations for User Profiles
const PROFILES_COLLECTION = 'user_profiles';

/**
 * Fetch a user profile or create a default one if it doesn't exist yet
 */
export async function fetchUserProfileFirestore(userId: string, email?: string, displayName?: string): Promise<UserProfile> {
  const cacheKey = `readerbook_user_profile_cache_${userId}`;
  try {
    const res = await fetch(`/api/db/users/${encodeURIComponent(userId)}`);
    if (res.status === 404) {
      // Create defaults
      const defaults = getFallbackProfiles();
      const matched = defaults.find(p => p.id === userId || (email && p.email.toLowerCase() === email.toLowerCase()));

      const defaultProfile: UserProfile = matched ? {
        ...matched,
        id: userId,
        email: email || matched.email,
        displayName: displayName || matched.displayName || auth.currentUser?.displayName || 'Leitor'
      } : {
        id: userId,
        email: email || '',
        displayName: displayName || auth.currentUser?.displayName || 'Leitor',
        photoURL: auth.currentUser?.photoURL || '',
        subscriptionPlan: null,
        subscriptionExpiresAt: null,
        availableBoostsCount: 0,
        customBadge: null,
        purchasedBookIds: [],
        earnings: 0,
        walletBalance: 200,
        themePreference: 'dark'
      };

      // save to DB
      const saveRes = await fetch('/api/db/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: defaultProfile }),
      });
      if (!saveRes.ok) throw new Error(`Save Defaults failed: ${saveRes.status}`);
      const savedProfile = await saveRes.json() as UserProfile;
      localStorage.setItem(cacheKey, JSON.stringify(savedProfile));
      return savedProfile;
    }

    if (!res.ok) throw new Error(`Server status ${res.status}`);
    const profileData = await res.json() as UserProfile;

    let needsDbUpdate = false;
    let updatedProfile = { ...profileData };

    if (profileData.subscriptionPlan && profileData.subscriptionExpiresAt) {
      const expiresTime = new Date(profileData.subscriptionExpiresAt).getTime();
      if (expiresTime < Date.now()) {
        updatedProfile.subscriptionPlan = null;
        updatedProfile.customBadge = null;
        needsDbUpdate = true;
        console.log(`[Subscription Manager] Premium subscription expired for user ${userId}. Automatically resetting database fields.`);
      }
    }

    const needsUpdateEmail = email && profileData.email !== email;
    const needsUpdateName = displayName && profileData.displayName !== displayName;
    
    if (needsUpdateEmail) {
      updatedProfile.email = email;
      needsDbUpdate = true;
    }
    if (needsUpdateName) {
      updatedProfile.displayName = displayName;
      needsDbUpdate = true;
    }
    
    if (needsDbUpdate) {
      const saveUpdate = await fetch(`/api/db/users/${encodeURIComponent(userId)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedProfile }),
      });
      if (saveUpdate.ok) {
        const resultProfile = await saveUpdate.json() as UserProfile;
        localStorage.setItem(cacheKey, JSON.stringify(resultProfile));
        return resultProfile;
      }
    }

    localStorage.setItem(cacheKey, JSON.stringify(profileData));
    return profileData;
  } catch (error) {
    console.error("Error in fetchUserProfileFirestore, loading from local profile cache. Error:", error);
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return parsed as UserProfile;
        }
      } catch (_) {}
    }

    // fallback
    try {
      const allCachedStr = localStorage.getItem('readerbook_all_profiles_cache');
      let list: UserProfile[] = [];
      if (allCachedStr) {
        list = JSON.parse(allCachedStr);
      } else {
        list = getFallbackProfiles();
        localStorage.setItem('readerbook_all_profiles_cache', JSON.stringify(list));
      }

      const queryEmail = (email || '').toLowerCase();
      const found = list.find((p) => p.id === userId || (p.email && p.email.toLowerCase() === queryEmail));
      if (found) {
        const mergedFound = {
          ...found,
          id: userId,
          email: email || found.email,
          displayName: displayName || found.displayName
        };
        localStorage.setItem(cacheKey, JSON.stringify(mergedFound));
        return mergedFound;
      }
    } catch (_) {}

    const freshProfile: UserProfile = {
      id: userId,
      email: email || '',
      displayName: displayName || '',
      subscriptionPlan: null,
      subscriptionExpiresAt: null,
      availableBoostsCount: 0,
      customBadge: null,
      purchasedBookIds: [],
      earnings: 0,
      walletBalance: 200,
      themePreference: 'dark'
    };
    localStorage.setItem(cacheKey, JSON.stringify(freshProfile));
    return freshProfile;
  }
}

/**
 * Utility helper to generate high quality default profiles when Firebase is offline or premium quota exceeded.
 */
function getFallbackProfiles(): UserProfile[] {
  const currentUserId = auth.currentUser?.uid || 'guest_user';
  const currentUserEmail = auth.currentUser?.email || 'xandyomg@outlook.com.br';
  const currentDisplayName = auth.currentUser?.displayName || 'Xandyomg';

  const defaults: UserProfile[] = [
    {
      id: 'pPI7fUL1gPUMCUvqlsC9Gwp',
      email: 'xandyomg@outlook.com.br',
      displayName: 'Xandyomg',
      photoURL: '',
      subscriptionPlan: 'ruby',
      subscriptionExpiresAt: '2099-12-31T23:59:59.000Z',
      availableBoostsCount: 99,
      customBadge: 'ruby',
      purchasedBookIds: [],
      earnings: 1540,
      walletBalance: 1000,
      themePreference: 'dark'
    },
    {
      id: 'n3r2hbrUJqdSzFG3cprJwoeZ',
      email: 'alexpersi2001@gmail.com',
      displayName: 'Alex Persi (Gmail)',
      photoURL: '',
      subscriptionPlan: 'silver',
      subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      availableBoostsCount: 2,
      customBadge: 'bronze',
      purchasedBookIds: ['demo1'],
      earnings: 0,
      walletBalance: 120,
      themePreference: 'dark'
    },
    {
      id: 'hqmcnHP8FMPSNpTthMolph',
      email: 'mayanantos522@gmail.com',
      displayName: 'Mayana Santos',
      photoURL: '',
      subscriptionPlan: 'diamond',
      subscriptionExpiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(),
      availableBoostsCount: 15,
      customBadge: 'diamond',
      purchasedBookIds: [],
      earnings: 480,
      walletBalance: 320,
      themePreference: 'dark'
    },
    {
      id: 'SPFflwFoAbXzwsqpFRGOF2jo',
      email: 'alexpersi2001@outlook.com',
      displayName: 'Alex Persi (Outlook)',
      photoURL: '',
      subscriptionPlan: null,
      subscriptionExpiresAt: null,
      availableBoostsCount: 0,
      customBadge: null,
      purchasedBookIds: [],
      earnings: 0,
      walletBalance: 40,
      themePreference: 'light'
    },
    {
      id: 'fdQnTuqyaOB9KTRt4Euhr10',
      email: 'antonioleesilvalima@gmail.com',
      displayName: 'Antonio Lee Silva',
      photoURL: '',
      subscriptionPlan: 'ruby',
      subscriptionExpiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      availableBoostsCount: 5,
      customBadge: 'silver',
      purchasedBookIds: ['demo1', 'demo2'],
      earnings: 0,
      walletBalance: 85,
      themePreference: 'dark'
    },
    {
      id: 'RWvfPbsKOOWYzXONe5dq7',
      email: 'aespaminhasbebes@gmail.com',
      displayName: 'Ana Espa',
      photoURL: '',
      subscriptionPlan: 'silver',
      subscriptionExpiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
      availableBoostsCount: 1,
      customBadge: 'bronze',
      purchasedBookIds: [],
      earnings: 0,
      walletBalance: 50,
      themePreference: 'dark'
    },
    {
      id: 'Lcc6q8tXWaTWrIe6nnwiCo1q',
      email: 'homemaranhacalvo@hotmail.com',
      displayName: 'Homem Aranha Calvo',
      photoURL: '',
      subscriptionPlan: 'diamond',
      subscriptionExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
      availableBoostsCount: 8,
      customBadge: 'diamond',
      purchasedBookIds: [],
      earnings: 0,
      walletBalance: 150,
      themePreference: 'dark'
    },
    {
      id: 'HV8xoNC93iWJuNyRUb5TYK',
      email: 'thorcaelho@hotmail.com',
      displayName: 'Thor Coelho',
      photoURL: '',
      subscriptionPlan: null,
      subscriptionExpiresAt: null,
      availableBoostsCount: 0,
      customBadge: null,
      purchasedBookIds: [],
      earnings: 0,
      walletBalance: 15,
      themePreference: 'dark'
    }
  ];

  const existingIndex = defaults.findIndex(
    (d) => d.id === currentUserId || d.email.toLowerCase() === currentUserEmail.toLowerCase()
  );
  if (existingIndex !== -1) {
    defaults[existingIndex] = {
      ...defaults[existingIndex],
      id: currentUserId,
      email: currentUserEmail,
      displayName: currentDisplayName,
      photoURL: auth.currentUser?.photoURL || ''
    };
  }

  return defaults;
}

/**
 * Fetch all user profiles (Admin restricted operation)
 */
export async function fetchAllUserProfilesFirestore(): Promise<UserProfile[]> {
  try {
    const res = await fetch('/api/db/users');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const list = await res.json() as UserProfile[];

    if (list.length === 0) {
      const defaults = getFallbackProfiles();
      localStorage.setItem('readerbook_all_profiles_cache', JSON.stringify(defaults));
      
      // Auto-seed to database
      for (const p of defaults) {
        try {
          await fetch('/api/db/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ profile: p }),
          });
        } catch (e) {
          console.warn("Seeding user profile failed for:", p.id, e);
        }
      }
      return defaults;
    }

    localStorage.setItem('readerbook_all_profiles_cache', JSON.stringify(list));
    return list;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn("fetchAllUserProfilesFirestore failed, returning local cache. Error:", error);
    const cached = localStorage.getItem('readerbook_all_profiles_cache');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (_) {}
    }
    
    // No cache found, let's generate & store the beautiful default list
    const defaults = getFallbackProfiles();
    localStorage.setItem('readerbook_all_profiles_cache', JSON.stringify(defaults));
    return defaults;
  }
}

/**
 * Update user profile
 */
export async function updateUserProfileFirestore(userId: string, updatedProfile: Partial<UserProfile>): Promise<void> {
  const cacheKey = `readerbook_user_profile_cache_${userId}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    let currentProfile = {};
    if (cached) {
      try { currentProfile = JSON.parse(cached); } catch (_) {}
    }
    const merged = { ...currentProfile, ...updatedProfile, id: userId };
    localStorage.setItem(cacheKey, JSON.stringify(merged));
  } catch (_) {}

  try {
    const res = await fetch(`/api/db/users/${encodeURIComponent(userId)}/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedProfile }),
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error updating user profile. Reason:", error);
  }
}

// Book Comments
const COMMENTS_COLLECTION = 'comments';

/**
 * Fetch all comments across the entire system for global moderation
 */
export async function fetchAllCommentsFirestore(): Promise<BookComment[]> {
  try {
    const res = await fetch('/api/db/comments/all');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const comments = await res.json() as BookComment[];
    localStorage.setItem('readerbook_comments_all_cache', JSON.stringify(comments));
    return comments;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn("fetchAllCommentsFirestore failed, returning local cache. Error:", error);
    const cached = localStorage.getItem('readerbook_comments_all_cache');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Fetch all comments for a specific book ordered by creation time (older first)
 * and optionally filtered by chapter index
 */
export async function fetchBookCommentsFirestore(bookId: string, chapterIndex?: number): Promise<BookComment[]> {
  try {
    let url = `/api/db/comments?bookId=${encodeURIComponent(bookId)}`;
    if (chapterIndex !== undefined) {
      url += `&chapterIndex=${chapterIndex}`;
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const comments = await res.json() as BookComment[];
    localStorage.setItem(`readerbook_comments_book_cache_${bookId}`, JSON.stringify(comments));
    return comments;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn(`fetchBookCommentsFirestore for ${bookId} failed, returning local cache. Error:`, error);
    const cached = localStorage.getItem(`readerbook_comments_book_cache_${bookId}`);
    if (cached) {
      try {
        const sorted = JSON.parse(cached);
        if (Array.isArray(sorted)) {
          if (chapterIndex !== undefined) {
            return sorted.filter(c => c.chapterIndex === chapterIndex);
          } else {
            return sorted.filter(c => c.chapterIndex === undefined || c.chapterIndex === null);
          }
        }
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Add / Create a new comment in SQL
 */
export async function createCommentFirestore(comment: BookComment): Promise<void> {
  try {
    const cacheKey = `readerbook_comments_book_cache_${comment.bookId}`;
    const pre = localStorage.getItem(cacheKey);
    let list = pre ? JSON.parse(pre) : [];
    if (!Array.isArray(list)) list = [];
    list.unshift(comment);
    localStorage.setItem(cacheKey, JSON.stringify(list));
  } catch (_) {}

  try {
    const res = await fetch('/api/db/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comment }),
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error creating comment, updated local cache. Reason:", error);
  }
}

/**
 * Delete a comment in SQL
 */
export async function deleteCommentFirestore(commentId: string): Promise<void> {
  try {
    const res = await fetch(`/api/db/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error deleting comment. Reason:", error);
  }
}

// Global notifications channel
const NOTIFICATIONS_COLLECTION = 'notifications';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  senderName?: string;
  senderId?: string;
}

/**
 * Fetch all notifications ordered by creation date descending
 */
export async function fetchNotificationsFirestore(): Promise<AppNotification[]> {
  try {
    const res = await fetch('/api/db/notifications');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const notificationsList = await res.json() as AppNotification[];
    localStorage.setItem('readerbook_notifications_cache', JSON.stringify(notificationsList));
    return notificationsList;
  } catch (error) {
    checkIfQuotaExceeded(error);
    console.warn("fetchNotificationsFirestore failed, returning local cache. Error:", error);
    const cached = localStorage.getItem('readerbook_notifications_cache');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
    return [];
  }
}

/**
 * Add a new notification broadcast to SQL
 */
export async function createNotificationFirestore(notif: AppNotification): Promise<void> {
  try {
    const pre = localStorage.getItem('readerbook_notifications_cache');
    let list = pre ? JSON.parse(pre) : [];
    if (!Array.isArray(list)) list = [];
    localStorage.setItem('readerbook_notifications_cache', JSON.stringify([notif, ...list.filter((n: any) => n.id !== notif.id)]));
  } catch (_) {}

  try {
    const res = await fetch('/api/db/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notification: notif }),
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error creating notification, updated local copy. Reason:", error);
  }
}

/**
 * Delete an existing notification from SQL by its ID
 */
export async function deleteNotificationFirestore(id: string): Promise<void> {
  try {
    const pre = localStorage.getItem('readerbook_notifications_cache');
    if (pre) {
      const list = JSON.parse(pre);
      if (Array.isArray(list)) {
        localStorage.setItem('readerbook_notifications_cache', JSON.stringify(list.filter((n: any) => n.id !== id)));
      }
    }
  } catch (_) {}

  try {
    const res = await fetch(`/api/db/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
  } catch (error) {
    console.error("Error deleting notification from remote SQL, updated local copy. Reason:", error);
  }
}

