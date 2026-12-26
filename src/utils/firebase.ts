import { isReaderAdmin } from './admin';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signOut, 
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { 
  getFirestore, Bytes, runTransaction, type DocumentSnapshot,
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

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth();
export const storage = getStorage(app);

export function checkIfQuotaExceeded(error: unknown): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('exceeded')) {
    localStorage.setItem('readerbook_firestore_quota_exceeded', 'true');
    window.dispatchEvent(new Event('readerbook_firestore_quota_update'));
  }
}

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

export async function signUpWithEmail(email: string, password: string, displayName: string): Promise<User | null> {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (result.user) {
      await updateProfile(result.user, { displayName });
      await updateUserProfileFirestore(result.user.uid, {displayName});
    }
    return result.user;
  } catch (error) {
    console.error("Error signing up with email:", error);
    throw error;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User | null> {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch (error) {
    console.error("Error signing in with email:", error);
    throw error;
  }
}

export async function logOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
  }
}

const bookRef = (id: string) => doc(db, 'books', id);
const partRef = (id: string, i: number) => doc(bookRef(id), 'parts', String(i));

async function readBook(snapshot: DocumentSnapshot): Promise<Book> {
  const meta = snapshot.data()!;
  const pieces = await Promise.all(Array.from({ length: meta.parts }, (_, i) => getDocFromServer(partRef(snapshot.id, i))));
  const decoder = new TextDecoder();
  const text = pieces.map(p => {
    const data = p.data();
    if (!data || data.version !== meta.version) throw new Error('Recarregue a obra para obter a versão mais recente.');
    return decoder.decode(data.payload.toUint8Array(), { stream: true });
  }).join('') + decoder.decode();
  return { ...JSON.parse(text), id: snapshot.id, creatorId: meta.creatorId, isPublic: meta.isPublic };
}

async function listBooks(field: string, value: string | boolean): Promise<Book[]> {
  const rows = await getDocs(query(collection(db, 'books'), where(field, '==', value)));
  const results = await Promise.allSettled(rows.docs.map(readBook));
  return results.flatMap(r => {
    if (r.status === 'fulfilled') return [r.value];
    console.error(r.reason);
    return [];
  });
}

export const fetchPublicBooksFirestore = () => listBooks('isPublic', true);
export const fetchUserBooksFirestore = (uid: string) => listBooks('creatorId', uid);
export const fetchBooksFirestore = fetchPublicBooksFirestore;

export async function fetchBookFirestore(id: string): Promise<Book | null> {
  const snap = await getDocFromServer(bookRef(id));
  return snap.exists() ? readBook(snap) : null;
}

async function writeBook(book: Book, create: boolean) {
  const uid = auth.currentUser?.uid;
  if (!uid || (uid !== book.creatorId && (create || !isReaderAdmin(auth.currentUser)))) throw new Error('Somente o autor pode salvar esta obra.');
  const bytes = new TextEncoder().encode(JSON.stringify(book));
  const parts = Math.ceil(bytes.length / 700000);
  if (parts > 12) throw new Error('A obra ultrapassa 8,4 MB com a capa e os anexos. Reduza os arquivos e tente novamente. Nenhum texto foi cortado.');
  const version = crypto.randomUUID();
  await runTransaction(db, async tx => {
    const ref = bookRef(book.id);
    const old = await tx.get(ref);
    if (old.exists() === create) throw new Error('A obra mudou. Atualize a página antes de salvar.');
    const oldParts = old.data()?.parts || 0;
    tx.set(ref, {creatorId: uid, isPublic: book.isPublic === true, version, parts});
    for (let i = 0; i < parts; i++) {
      tx.set(partRef(book.id, i), {version, payload: Bytes.fromUint8Array(bytes.slice(i * 700000, (i + 1) * 700000))});
    }
    for (let i = parts; i < oldParts; i++) tx.delete(partRef(book.id, i));
  });
}

export const createBookFirestore = (book: Book) => writeBook(book, true);

export async function updateBookFirestore(id: string, patch: Partial<Book>) {
  const original = patch.id === id && patch.chapters && patch.creatorId ? patch as Book : await fetchBookFirestore(id);
  if (!original) throw new Error('Obra indisponível.');
  await writeBook({...original, ...patch, id}, false);
}

export async function deleteBookFirestore(id: string) {
  await runTransaction(db, async tx => {
    const ref = bookRef(id);
    const old = await tx.get(ref);
    if (!old.exists()) return;
    for (let i = 0; i < old.data().parts; i++) tx.delete(partRef(id, i));
    tx.delete(ref);
  });
}

const INTERACTIONS_COLLECTION = 'interactions';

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

export async function updateUserDisplayName(displayName: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Nenhum usuário autenticado para atualizar.");
  }
  await updateProfile(user, { displayName });
}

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

const profileRef = (uid: string) => doc(db, 'user_profiles', uid);

export async function fetchUserProfileFirestore(userId: string, email?: string, displayName?: string): Promise<UserProfile> {
  const user = auth.currentUser;
  const base: UserProfile = {id: userId, subscriptionPlan:null, subscriptionExpiresAt:null, availableBoostsCount:0, customBadge:null, purchasedBookIds:[], earnings:0, walletBalance:0};
  if (!user || user.uid !== userId) return base;
  const ref = profileRef(userId);
  const saved = await getDocFromServer(ref);
  const name = displayName || user.displayName || 'Leitor';
  if (!saved.exists()) await setDoc(ref, {}, {merge:true});
  // Keep the private profile in sync with Auth, including older accounts.
  // A pending rules deployment must not prevent users from signing in.
  if ((saved.data()?.email ?? null) !== user.email && auth.currentUser?.uid === userId) {
    try {
      await updateDoc(ref, {email: user.email});
    } catch {
      console.warn('Sincronização de e-mail pendente. Nova tentativa no próximo acesso.');
    }
  }
  return {...base, displayName:name, ...saved.data(), email:user.email || email};
}

export async function fetchAllUserProfilesFirestore(): Promise<UserProfile[]> {
  if (!isReaderAdmin(auth.currentUser)) return auth.currentUser ? [await fetchUserProfileFirestore(auth.currentUser.uid)] : [];
  const admin = auth.currentUser!;
  const profiles = await getDocs(collection(db, 'user_profiles'));
  if (auth.currentUser !== admin || !isReaderAdmin(admin)) return [];
  return profiles.docs.map(row => ({
    subscriptionPlan:null, subscriptionExpiresAt:null, availableBoostsCount:0,
    customBadge:null, purchasedBookIds:[], earnings:0, walletBalance:0,
    ...row.data(), id: row.id,
    email: row.id === admin.uid ? admin.email || undefined : row.data().email || undefined
  }));
}

export async function updateUserProfileFirestore(userId: string, patch: Partial<UserProfile>) {
  if (!isReaderAdmin(auth.currentUser) && auth.currentUser?.uid !== userId) throw new Error('Perfil privado.');
  const fields = ['displayName','photoURL','themePreference','completedBookIds','dismissedNotificationIds','bio','favoriteGenre'];
  if (isReaderAdmin(auth.currentUser)) fields.push('subscriptionPlan','subscriptionExpiresAt','customBadge','walletBalance','availableBoostsCount');
  const data = Object.fromEntries(Object.entries(patch).filter(([k,v]) => fields.includes(k) && v !== undefined));
  if (Object.keys(data).length) await setDoc(profileRef(userId), data, {merge:true});
}

const COMMENTS_COLLECTION = 'comments';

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

const NOTIFICATIONS_COLLECTION = 'notifications';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  senderName?: string;
  senderId?: string;
}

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

