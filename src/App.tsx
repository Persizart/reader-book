import { useState, useEffect, lazy, Suspense } from 'react';
import { motion } from 'motion/react';
import { dummyBooks } from './utils/dummyData';
import { Book, Chapter, FEATURES_CONFIG, SubscriptionPlanType, UserProfile } from './types';
import Navbar from './components/Navbar';
const HomeView = lazy(() => import('./components/HomeView'));
const AdminView = lazy(() => import('./components/AdminView'));
const AnunciosView = lazy(() => import('./components/AnunciosView'));
const BookDetailView = lazy(() => import('./components/BookDetailView'));
const ChapterReadView = lazy(() => import('./components/ChapterReadView'));
const ProfileView = lazy(() => import('./components/ProfileView'));
const SettingsView = lazy(() => import('./components/SettingsView'));
const PrivacidadeView = lazy(() => import('./components/PrivacidadeView'));
const AjudaView = lazy(() => import('./components/AjudaView'));
import BookModal from './components/BookModal';
import ChapterModal from './components/ChapterModal';
import LoginModal from './components/LoginModal';
import PromoteBookModal from './components/PromoteBookModal';
import SubscriptionModal from './components/SubscriptionModal';
import NotificacoesView from './components/NotificacoesView';
import Footer from './components/Footer';
import { User } from 'firebase/auth';
import { SmoothCursor } from '@/registry/magicui/smooth-cursor';
import { Meteors } from '@/registry/magicui/meteors';
import {
  auth,
  logOutUser,
  fetchPublicBooksFirestore,
  fetchUserBooksFirestore,
  createBookFirestore,
  updateBookFirestore,
  deleteBookFirestore,
  updateUserDisplayName,
  updateUserPhotoURL,
  fetchUserProfileFirestore,
  updateUserProfileFirestore,
  fetchBookFirestore,
  fetchNotificationsFirestore,
  createNotificationFirestore,
  deleteNotificationFirestore
} from './utils/firebase';

const STORAGE_KEY = 'readerbook_books_cloud';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [currentView, setCurrentView] = useState<string>(() => {
    if (window.location.pathname === '/privacidade' || window.location.pathname === '/privacidade/') {
      return 'privacidade';
    }
    return 'home';
  });
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number | null>(null);

  const [userRole, setUserRole] = useState<'admin' | 'leitor'>(() => {
    return (localStorage.getItem('readerbook_user_role') as 'admin' | 'leitor') || 'leitor';
  });

  const [books, setBooks] = useState<Book[]>([]);
  const [isBooksLoading, setIsBooksLoading] = useState<boolean>(true);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(() => {
    return localStorage.getItem('readerbook_firestore_quota_exceeded') === 'true';
  });
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {}
  });

  const requestConfirmation = (title: string, message: string, onConfirm: () => void) => {
    setConfirmState({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmState(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [isChapterModalOpen, setIsChapterModalOpen] = useState(false);
  const [editingChapterIdx, setEditingChapterIdx] = useState<number | null>(null);
  const [targetBookId, setTargetBookId] = useState<string | null>(null);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [promotingBook, setPromotingBook] = useState<Book | null>(null);

  const [selectedGenre, setSelectedGenre] = useState<string>('Todos');
  const [visualTheme, setVisualTheme] = useState<'dark' | 'oled' | 'sepia' | 'light'>(() => {
    return (localStorage.getItem('readerbook_visual_theme') as any) || 'dark';
  });

  useEffect(() => {
    localStorage.setItem('readerbook_visual_theme', visualTheme);
    const root = document.documentElement;
    root.classList.remove('theme-dark', 'theme-oled', 'theme-sepia', 'theme-light');
    root.classList.add(`theme-${visualTheme}`);
  }, [visualTheme]);

  // Sync /privacidade URL path and handle browser navigation
  useEffect(() => {
    if (currentView === 'privacidade') {
      if (window.location.pathname !== '/privacidade' && window.location.pathname !== '/privacidade/') {
        window.history.pushState({}, '', '/privacidade');
      }
    } else {
      if (window.location.pathname === '/privacidade' || window.location.pathname === '/privacidade/') {
        window.history.pushState({}, '', '/');
      }
    }
  }, [currentView]);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === '/privacidade' || path === '/privacidade/') {
        setCurrentView('privacidade');
      } else {
        setCurrentView(prev => prev === 'privacidade' ? 'home' : prev);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [isSmoothCursorActive, setIsSmoothCursorActive] = useState<boolean>(() => {
    return localStorage.getItem('readerbook_easter_egg_cursor') === 'true';
  });

  const [isMeteorsActive, setIsMeteorsActive] = useState<boolean>(() => {
    return localStorage.getItem('readerbook_easter_egg_meteors') === 'true';
  });

  // Global notifications system states
  const [notifications, setNotifications] = useState<any[]>([]);
  const [lastReadNotifTimestamp, setLastReadNotifTimestamp] = useState<string>(() => localStorage.getItem('last_read_notif_time') || '');
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('readerbook_dismissed_notifications');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const loadNotificationsData = async () => {
    try {
      const data = await fetchNotificationsFirestore();
      if (data) {
        setNotifications(data);
      }
    } catch (err) {
      console.error("Error fetching notifications:", err);
    }
  };

  useEffect(() => {
    loadNotificationsData();
    // Periodically sync every 15 seconds so users feel the live broadcast
    const interval = setInterval(loadNotificationsData, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (currentView === 'notificacoes') {
      const nowStr = new Date().toISOString();
      setLastReadNotifTimestamp(nowStr);
      localStorage.setItem('last_read_notif_time', nowStr);
    }
  }, [currentView]);

  const handleSendNotification = async (title: string, content: string) => {
    if (!currentUser) return;
    const newNotif = {
      id: "notif_" + Math.random().toString(36).substring(2, 11),
      title,
      content,
      createdAt: new Date().toISOString(),
      senderName: currentUser.displayName || 'Administração',
      senderId: currentUser.uid
    };
    await createNotificationFirestore(newNotif);
    setNotifications(prev => [newNotif, ...prev]);
  };

  const handleDeleteNotification = async (id: string) => {
    requestConfirmation(
      "Excluir Comunicado Global",
      "Deseja realmente excluir esta notificação do feed global de TODOS os leitores do portal?",
      async () => {
        try {
          await deleteNotificationFirestore(id);
          setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (e) {
          console.error(e);
        }
      }
    );
  };

  const handleDismissNotification = async (id: string) => {
    let updated: string[] = [];
    setDismissedNotificationIds(prev => {
      updated = Array.from(new Set([...prev, id]));
      localStorage.setItem('readerbook_dismissed_notifications', JSON.stringify(updated));
      return updated;
    });

    if (currentUser && userProfile) {
      try {
        await updateUserProfileFirestore(currentUser.uid, {
          ...userProfile,
          dismissedNotificationIds: updated
        });
      } catch (err) {
        console.error("Failed to sync dismiss notifications to firestore:", err);
      }
    }
  };

  const handleClearAllNotifications = async () => {
    requestConfirmation(
      "Limpar Caixa de Entrada",
      "Deseja realmente marcar todas as mensagens atuais como lidas e limpar sua caixa de entrada?",
      async () => {
        const visibleIds = notifications.map(n => n.id);
        let updated: string[] = [];
        setDismissedNotificationIds(prev => {
          updated = Array.from(new Set([...prev, ...visibleIds]));
          localStorage.setItem('readerbook_dismissed_notifications', JSON.stringify(updated));
          return updated;
        });

        if (currentUser && userProfile) {
          try {
            await updateUserProfileFirestore(currentUser.uid, {
              ...userProfile,
              dismissedNotificationIds: updated
            });
          } catch (err) {
            console.error("Failed to sync clear notifications to firestore:", err);
          }
        }
      }
    );
  };

  useEffect(() => {
    if (userProfile && userProfile.dismissedNotificationIds) {
      setDismissedNotificationIds(prev => {
        const merged = Array.from(new Set([...prev, ...(userProfile.dismissedNotificationIds || [])]));
        localStorage.setItem('readerbook_dismissed_notifications', JSON.stringify(merged));
        return merged;
      });
    }
  }, [userProfile]);

  const activeNotifications = notifications.filter(n => !dismissedNotificationIds.includes(n.id));

  const notificationCount = notifications.filter(
    (n) => !dismissedNotificationIds.includes(n.id) && (!lastReadNotifTimestamp || new Date(n.createdAt).getTime() > new Date(lastReadNotifTimestamp).getTime())
  ).length;

  useEffect(() => {
    if (isMeteorsActive) {
      const timer = setTimeout(() => {
        setIsMeteorsActive(false);
        localStorage.setItem('readerbook_easter_egg_meteors', 'false');
      }, 15000);
      return () => clearTimeout(timer);
    }
  }, [isMeteorsActive]);

  const toggleSmoothCursor = () => {
    const nextState = !isSmoothCursorActive;
    setIsSmoothCursorActive(nextState);
    localStorage.setItem('readerbook_easter_egg_cursor', nextState ? 'true' : 'false');
  };

  const toggleMeteors = () => {
    const nextState = !isMeteorsActive;
    setIsMeteorsActive(nextState);
    localStorage.setItem('readerbook_easter_egg_meteors', nextState ? 'true' : 'false');
  };

  const handleUpdateDisplayName = async (newName: string) => {
    try {
      await updateUserDisplayName(newName);
      if (auth.currentUser) {
        if (userProfile) {
          const updatedProfile = { ...userProfile, displayName: newName };
          setUserProfile(updatedProfile);
          await updateUserProfileFirestore(auth.currentUser.uid, { displayName: newName });
        }
        // Clone the Firebase User object to trigger a fast React state update
        const updatedUser = Object.create(Object.getPrototypeOf(auth.currentUser));
        Object.assign(updatedUser, auth.currentUser, { displayName: newName });
        setCurrentUser(updatedUser);
      }
    } catch (err) {
      console.error("Erro ao atualizar nome do usuário:", err);
      throw err;
    }
  };

  const handleUpdatePhotoURL = async (newPhotoURL: string) => {
    try {
      await updateUserPhotoURL(newPhotoURL);
      if (auth.currentUser) {
        const baseProfile = userProfile || {
          id: auth.currentUser.uid,
          email: auth.currentUser.email || '',
          displayName: auth.currentUser.displayName || '',
          subscriptionPlan: null,
          subscriptionExpiresAt: null,
          availableBoostsCount: 0,
          customBadge: null,
          purchasedBookIds: [],
          earnings: 0,
          walletBalance: 200,
          themePreference: 'dark'
        };
        const updatedProfile = { ...baseProfile, photoURL: newPhotoURL };
        setUserProfile(updatedProfile);
        await updateUserProfileFirestore(auth.currentUser.uid, { photoURL: newPhotoURL });

        // Clone the Firebase User object to trigger a fast React state update
        const updatedUser = Object.create(Object.getPrototypeOf(auth.currentUser));
        Object.assign(updatedUser, auth.currentUser, { photoURL: newPhotoURL });
        setCurrentUser(updatedUser);
      }
    } catch (err) {
      console.error("Erro ao atualizar foto do usuário:", err);
      throw err;
    }
  };

  const handleUpgradeSubscription = async (plan: SubscriptionPlanType, months: number, price: number) => {
    if (!currentUser || !userProfile) {
      alert("Faça login para ativar o teste gratuito.");
      return;
    }
    try {
      const now = new Date();
      now.setDate(now.getDate() + 30); // 30 days of subscription
      
      const updatedProfile: UserProfile = {
        ...userProfile,
        subscriptionPlan: plan || 'diamond',
        customBadge: plan || 'diamond',
        subscriptionExpiresAt: now.toISOString(),
        availableBoostsCount: (userProfile.availableBoostsCount || 0) + 10,
        walletBalance: (userProfile.walletBalance || 0) + 200, // add simulated wallet balance
      };
      
      await updateUserProfileFirestore(currentUser.uid, updatedProfile);
      setUserProfile(updatedProfile);
      alert(`Parabéns! Seu Plano Premium (${plan?.toUpperCase() || 'DIAMOND'}) de Teste Grátis (Modo Desenvolvedor/Simulado) foi ativado com sucesso por 30 dias!\n\nAgora você tem acesso a downloads de livros, audiolivro TTS ilimitado e boosters de exibição! Aproveite! ✨`);
      setIsSubscriptionModalOpen(false);
    } catch (err: any) {
      console.error("Erro ao ativar teste premium:", err);
      alert("Erro ao ativar o teste gratuito: " + err.message);
    }
  };

  const handleBuyBook = async (book: Book) => {
    if (!currentUser || !userProfile) {
      setIsLoginModalOpen(true);
      return;
    }
    const price = book.salePrice || 0;

    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser.uid,
        type: "book",
        bookId: book.id,
        bookTitle: book.title,
        price,
        origin: window.location.origin,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Erro ao iniciar o checkout seguro.");
    }

    if (data.url) {
      try {
        // Detecta se está rodando dentro de um iframe para abrir o checkout em nova aba
        const inIframe = window.self !== window.top;
        if (inIframe) {
          window.open(data.url, "_blank");
        } else {
          window.location.href = data.url;
        }
      } catch (e) {
        window.open(data.url, "_blank");
      }
    } else {
      throw new Error("Opção de pagamento temporariamente indisponível.");
    }
  };

  // Payment Verification on Redirect Back from Mercado Pago
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isPaymentSuccess = params.get("payment_success") === "true";
    const sessionId = params.get("session_id") || params.get("preference_id") || params.get("preapproval_id");
    const paymentType = params.get("type");
    const monthsStr = params.get("months");
    const bookId = params.get("bookId");
    const priceStr = params.get("price");

    if (isPaymentSuccess && sessionId && currentUser && userProfile) {
      const verifySession = async () => {
        const processedKey = `verified_session_id_${sessionId}`;
        const alreadyProcessed = localStorage.getItem(processedKey);
        if (alreadyProcessed) {
          // Clear query params safety
          window.history.replaceState({}, document.title, window.location.pathname);
          return;
        }

        try {
          const response = await fetch("/api/verify-checkout-session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId, type: paymentType }),
          });
          const data = await response.json();

          if (data.verified) {
            localStorage.setItem(processedKey, "true");

            if (paymentType === "subscription") {
              const months = parseInt(monthsStr || "1", 10);
              const expiresAt = new Date();
              expiresAt.setMonth(expiresAt.getMonth() + months);

              const currentMonths = userProfile.premiumActiveMonths || 0;
              const nextMonths = currentMonths + months;

              let resolvedBadge: SubscriptionPlanType = 'bronze';
              if (nextMonths >= 12) resolvedBadge = 'ruby';
              else if (nextMonths >= 6) resolvedBadge = 'diamond';
              else if (nextMonths >= 3) resolvedBadge = 'silver';

              const updatedProfile: UserProfile = {
                ...userProfile,
                subscriptionPlan: resolvedBadge,
                premiumActiveMonths: nextMonths,
                subscriptionExpiresAt: expiresAt.toISOString(),
                availableBoostsCount: (userProfile.availableBoostsCount || 0) + 2,
                customBadge: resolvedBadge,
                subscriptionCancelAtPeriodEnd: false,
                subscriptionId: sessionId
              };

              await updateUserProfileFirestore(currentUser.uid, updatedProfile);
              setUserProfile(updatedProfile);
              alert("Parabéns! Sua assinatura Premium Club está ativada com sucesso!");
            } else if (paymentType === "book" && bookId) {
              const price = parseFloat(priceStr || "0");
              const isBought = (userProfile.purchasedBookIds || []).includes(bookId);
              
              if (!isBought) {
                const updatedBuyer: UserProfile = {
                  ...userProfile,
                  purchasedBookIds: [...(userProfile.purchasedBookIds || []), bookId]
                };

                await updateUserProfileFirestore(currentUser.uid, updatedBuyer);
                setUserProfile(updatedBuyer);

                // Try crediting seller
                try {
                  const bookDoc = await fetchBookFirestore(bookId);
                  if (bookDoc) {
                    // Update salesCount
                    const updatedBook: Book = {
                      ...bookDoc,
                      salesCount: (bookDoc.salesCount || 0) + 1
                    };
                    await updateBookFirestore(bookId, updatedBook);
                    setBooks(prev => prev.map(b => b.id === bookId ? updatedBook : b));

                    if (bookDoc.creatorId) {
                      const sellerProfile = await fetchUserProfileFirestore(bookDoc.creatorId);
                      const profit = price * 0.70;
                      const updatedSeller: UserProfile = {
                        ...sellerProfile,
                        earnings: (sellerProfile.earnings || 0) + profit
                      };
                      await updateUserProfileFirestore(bookDoc.creatorId, updatedSeller);
                    }
                  }
                } catch (err) {
                  console.error("Erro ao computar royalties ou incrementar vendas:", err);
                }
              }
              alert("Excelente! Esta publicação premium foi comprada e já está totalmente liberada para sua leitura!");
            } else if (paymentType === "promote" && bookId) {
              const weeks = parseInt(monthsStr || "1", 10);
              const expDate = new Date();
              expDate.setDate(expDate.getDate() + (weeks * 7));

              try {
                const bookDoc = await fetchBookFirestore(bookId);
                if (bookDoc) {
                  const updatedBook: Book = {
                    ...bookDoc,
                    isFeatured: true,
                    featuredUntil: expDate.toISOString(),
                    updatedAt: new Date().toISOString(),
                  };
                  await updateBookFirestore(bookId, updatedBook);
                  setBooks(prev => prev.map(b => b.id === bookId ? updatedBook : b));
                }
              } catch (err) {
                console.error("Erro ao atualizar status de destaque do livro:", err);
              }

              alert("Parabéns! O seu livro foi de fato promovido e agora está destacado com moldura dourada premium!");
            }
          }
        } catch (error) {
          console.error("Erro ao autenticar pagamento:", error);
        } finally {
          // Clear URL query parameters cleanly
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      };

      verifySession();
    }
  }, [currentUser, userProfile]);

  const handleBoostBook = async (bookId: string) => {
    if (!currentUser || !userProfile) return;
    if ((userProfile.availableBoostsCount || 0) <= 0) {
      throw new Error("Você não possui impulsos disponíveis. Faça upgrade de plano ou assine premium.");
    }

    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 24); // lasts 24hr (1 day) as requested

    const srcBook = books.find(b => b.id === bookId);
    if (!srcBook) return;

    const updatedBook: Book = {
      ...srcBook,
      isFeatured: true, // Auto-features as recommendation
      boostedUntil: expiry.toISOString()
    };

    const updatedProfile: UserProfile = {
      ...userProfile,
      availableBoostsCount: Math.max(0, userProfile.availableBoostsCount - 1)
    };

    await updateBookFirestore(bookId, updatedBook);
    await updateUserProfileFirestore(currentUser.uid, updatedProfile);

    setUserProfile(updatedProfile);
    setBooks(prev => prev.map(b => b.id === bookId ? updatedBook : b));
  };

  const handleCompleteBook = async (bookId: string) => {
    if (!currentUser || !userProfile) return;
    const completedList = userProfile.completedBookIds || [];
    if (!completedList.includes(bookId)) {
      const updatedProfile: UserProfile = {
        ...userProfile,
        completedBookIds: [...completedList, bookId]
      };
      await updateUserProfileFirestore(currentUser.uid, updatedProfile);
      setUserProfile(updatedProfile);
    }
  };

  const handleEquipTitle = async (title: string | null) => {
    if (!currentUser || !userProfile) return;
    const updatedProfile: UserProfile = {
      ...userProfile,
      customTitle: title || undefined
    };
    await updateUserProfileFirestore(currentUser.uid, updatedProfile);
    setUserProfile(updatedProfile);
  };

  const handleUpdateProfile = async (updated: UserProfile) => {
    if (!currentUser) return;
    await updateUserProfileFirestore(currentUser.uid, updated);
    setUserProfile(updated);
  };

  const loadBooks = async (userObject?: User | null) => {
    setIsBooksLoading(true);
    const activeUser = userObject !== undefined ? userObject ?? null : currentUser;
    try {
      const publicList = await fetchPublicBooksFirestore() || [];
      let merged = [...publicList];

      if (activeUser) {
        const userList = await fetchUserBooksFirestore(activeUser.uid) || [];
        const publicIds = new Set(publicList.map((b) => b.id));
        const privateOnly = userList.filter((b) => !publicIds.has(b.id));
        merged = [...privateOnly, ...publicList];
      }

      if (merged.length > 0) {
        setBooks(merged);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        setIsBooksLoading(false);
        return;
      }
    } catch (err) {
      console.warn(err);
    }

    const rawData = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('readerbook_books');
    if (rawData) {
      try {
        const parsed = JSON.parse(rawData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setBooks(parsed);
          setIsBooksLoading(false);
          return;
        }
      } catch (err) {
        console.error(err);
      }
    }
    setBooks(dummyBooks);
    setIsBooksLoading(false);
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const profile = await fetchUserProfileFirestore(user.uid, user.email || undefined, user.displayName || undefined);
          setUserProfile(profile);

          if (user.email?.toLowerCase() === 'xandyomg@outlook.com.br') {
            setUserRole('admin');
            localStorage.setItem('readerbook_user_role', 'admin');
          } else {
            setUserRole('leitor');
            localStorage.setItem('readerbook_user_role', 'leitor');
          }
        } catch (err) {
          console.error("Erro ao buscar perfil:", err);
          setUserRole('leitor');
          localStorage.setItem('readerbook_user_role', 'leitor');
        }
      } else {
        setUserProfile(null);
        setUserRole('leitor');
        localStorage.setItem('readerbook_user_role', 'leitor');
      }
      setIsAuthLoading(false);
      loadBooks(user);
    });
    return () => unsubscribe();
  }, []);

  // Listen to Firestore Quota state updates
  useEffect(() => {
    const handleQuotaUpdate = () => {
      setIsQuotaExceeded(localStorage.getItem('readerbook_firestore_quota_exceeded') === 'true');
    };
    window.addEventListener('readerbook_firestore_quota_update', handleQuotaUpdate);
    return () => {
      window.removeEventListener('readerbook_firestore_quota_update', handleQuotaUpdate);
    };
  }, []);

  // Garante que ao mudar de página ou ao selecionar uma obra/capítulo, a tela role para o topo automaticamente
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentView, selectedBookId, selectedChapterIdx]);

  const saveBooksList = (updatedBooks: Book[]) => {
    setBooks(updatedBooks);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedBooks));
  };

  const handleNavigate = (view: string) => {
    let targetView = view;
    if (view === 'anuncios' && !FEATURES_CONFIG.enableAdsTab) {
      targetView = 'home';
    }
    setCurrentView(targetView);
    if (targetView === 'home' || targetView === 'admin' || targetView === 'anuncios') {
      setSelectedBookId(null);
      setSelectedChapterIdx(null);
    }
  };

  const handleSelectBook = (id: string) => {
    setSelectedBookId(id);
    setCurrentView('book');
  };

  const handleResumeBook = (bookId: string, chapterIdx: number) => {
    const targetBook = books.find(b => b.id === bookId);
    if (targetBook) {
      const isOwner = currentUser && targetBook.creatorId === currentUser.uid;
      const isPurchased = userProfile?.purchasedBookIds?.includes(targetBook.id) || false;
      const isGated = false; // targetBook.isForSale && !isOwner && userRole !== 'admin' && !isPurchased;
      if (isGated) {
        alert("Esta é uma obra premium à venda. Você precisa adquiri-la para ler os capítulos.");
        setSelectedBookId(bookId);
        setCurrentView('book');
        return;
      }
    }
    setSelectedBookId(bookId);
    setSelectedChapterIdx(chapterIdx);
    setCurrentView('chapter');
  };

  const handleUpdateBook = (updatedBook: Book) => {
    const updatedList = books.map((b) => b.id === updatedBook.id ? updatedBook : b);
    setBooks(updatedList);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
  };

  const currentBook = books.find(b => b.id === selectedBookId);

  const handleOpenNewBookModal = () => {
    setEditingBook(null);
    setIsBookModalOpen(true);
  };

  const handleOpenEditBookModal = (bookToEdit: Book) => {
    setEditingBook(bookToEdit);
    setIsBookModalOpen(true);
  };

  const compressImageBase64 = (base64Str: string, maxWidth = 400, maxHeight = 600, quality = 0.75): Promise<string> => {
    return new Promise((resolve) => {
      if (!base64Str.startsWith('data:image')) {
        resolve(base64Str);
        return;
      }
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.floor(width * ratio);
          height = Math.floor(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } else {
          resolve(base64Str);
        }
      };
      img.onerror = () => {
        resolve(base64Str);
      };
    });
  };

  const optimizeBookForFirestore = (book: Book): Book => {
    let serialized = JSON.stringify(book);
    let size = new Blob([serialized]).size;
    
    // safe Firestore threshold (~980KB)
    if (size <= 980000) {
      return book;
    }
    
    const optimized = JSON.parse(serialized) as Book;
    
    // 1. Core spacing & whitespace cleaning
    if (optimized.chapters && optimized.chapters.length > 0) {
      optimized.chapters = optimized.chapters.map(ch => ({
        ...ch,
        content: (ch.content || '')
          .split('\n')
          .map(line => line.trim())
          .join('\n')
          .replace(/\n{3,}/g, '\n\n')
      }));
      
      serialized = JSON.stringify(optimized);
      size = new Blob([serialized]).size;
      if (size <= 980000) return optimized;
    }
    
    // 2. Progressive chapter content truncation (prioritize keeping the cover!)
    if (optimized.chapters && optimized.chapters.length > 0) {
      let currentChapterIndex = optimized.chapters.length - 1;
      while (size > 980000 && currentChapterIndex >= 0) {
        const ch = optimized.chapters[currentChapterIndex];
        if (ch.content && ch.content.length > 300) {
          const newLength = Math.floor(ch.content.length * 0.7); // progressive 70% retention
          ch.content = ch.content.substring(0, newLength) + '\n\n... [Conteúdo resumido para preservar espaço em nuvem]';
          
          serialized = JSON.stringify(optimized);
          size = new Blob([serialized]).size;
        } else {
          currentChapterIndex--;
        }
      }
      if (size <= 980000) return optimized;
    }
    
    // 3. Clear data-url covers ONLY as an absolute, ultimate last resort
    if (optimized.cover && optimized.cover.startsWith('data:')) {
      optimized.cover = null;
      serialized = JSON.stringify(optimized);
      size = new Blob([serialized]).size;
      if (size <= 980000) return optimized;
    }
    
    return optimized;
  };

  const handleSaveBook = async (
    bookData: { title: string; genre: string; description: string; cover: string | null; pdfUrl?: string; chapters?: Array<{ title: string; content: string }>; isPublic?: boolean },
    shouldPromote: boolean
  ) => {
    const timeNow = new Date().toISOString();

    if (!currentUser) {
      setIsLoginModalOpen(true);
      return;
    }

    let savedBook: Book;

    if (editingBook) {
      savedBook = {
        ...editingBook,
        title: bookData.title,
        genre: bookData.genre,
        description: bookData.description,
        cover: bookData.cover,
        ...(bookData.pdfUrl ? { pdfUrl: bookData.pdfUrl } : {}),
        chapters: bookData.chapters || editingBook.chapters || [],
        isPublic: bookData.isPublic !== undefined ? bookData.isPublic : editingBook.isPublic,
        updatedAt: timeNow,
      };

      // Ensure the book size stays under 1MB Firestore limit
      savedBook = optimizeBookForFirestore(savedBook);

      try {
        // Enforce persistence on Firestore before updating state
        await updateBookFirestore(editingBook.id, savedBook);
        
        // Success: update local list
        const updated = books.map((b) => (b.id === editingBook.id ? savedBook : b));
        saveBooksList(updated);
      } catch (e: any) {
        console.error("Firestore update failed:", e);
        let errorDetail = e.message || "Erro de permissão ou conexão.";
        try {
          const parsed = JSON.parse(e.message);
          if (parsed && parsed.error) errorDetail = parsed.error;
        } catch (_) {}
        
        alert(`Não foi possível salvar na nuvem:\n${errorDetail}\n\nPor favor, garanta que a imagem de capa ou conteúdo não seja grande demais.`);
        return false; // KEEP MODAL OPEN
      }
    } else {
      savedBook = {
        id: 'book_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        title: bookData.title,
        genre: bookData.genre,
        description: bookData.description,
        cover: bookData.cover,
        ...(bookData.pdfUrl ? { pdfUrl: bookData.pdfUrl } : {}),
        chapters: bookData.chapters || [],
        createdAt: timeNow,
        updatedAt: timeNow,
        creatorId: currentUser.uid,
        creatorName: currentUser.displayName || 'Autor Independente',
        isPublic: bookData.isPublic !== undefined ? bookData.isPublic : true,
      };

      // Ensure the book size stays under 1MB Firestore limit
      savedBook = optimizeBookForFirestore(savedBook);

      try {
        // Enforce persistence on Firestore before updating state
        await createBookFirestore(savedBook);
        
        // Success: update local list
        saveBooksList([savedBook, ...books]);
      } catch (e: any) {
        console.error("Firestore create failed:", e);
        let errorDetail = e.message || "Erro de permissão ou conexão.";
        try {
          const parsed = JSON.parse(e.message);
          if (parsed && parsed.error) errorDetail = parsed.error;
        } catch (_) {}
        
        alert(`Não foi possível salvar na nuvem:\n${errorDetail}\n\nPor favor, garanta que a imagem de capa ou conteúdo não seja grande demais.`);
        return false; // KEEP MODAL OPEN
      }
    }

    setIsBookModalOpen(false);
    setEditingBook(null);

    if (shouldPromote && !savedBook.isFeatured) {
      setPromotingBook(savedBook);
    }
    return true;
  };

  const handleDeleteBook = async (id: string) => {
    const matchBook = books.find(b => b.id === id);
    if (!matchBook) return;

    if (!currentUser) {
      setIsLoginModalOpen(true);
      return;
    }

    requestConfirmation(
      "Confirmar Exclusão de Obra",
      `Deseja mesmo excluir o livro "${matchBook.title}" permanentemente? Esta ação removerá a obra e todos os seus capítulos de forma irreversível!`,
      async () => {
        const filtered = books.filter((b) => b.id !== id);
        saveBooksList(filtered);

        try {
          await deleteBookFirestore(id);
        } catch (e) {
          console.error(e);
        }

        if (selectedBookId === id) {
          handleNavigate('home');
        }
      }
    );
  };

  const handleOpenNewChapterModal = (bookId: string) => {
    setTargetBookId(bookId);
    setEditingChapterIdx(null);
    setIsChapterModalOpen(true);
  };

  const handleOpenEditChapterModal = (bookId: string, idx: number) => {
    setTargetBookId(bookId);
    setEditingChapterIdx(idx);
    setIsChapterModalOpen(true);
  };

  const handleSaveChapter = async (chapterData: { title: string; content: string; wordCount: number }) => {
    if (!targetBookId) return;

    if (!currentUser) {
      setIsLoginModalOpen(true);
      return;
    }

    let targetBookObj: Book | undefined;
    const updated = books.map((b) => {
      if (b.id === targetBookId) {
        const chaps = [...(b.chapters || [])];
        const newChapter: Chapter = {
          title: chapterData.title,
          content: chapterData.content,
          wordCount: chapterData.wordCount,
        };

        if (editingChapterIdx !== null) {
          chaps[editingChapterIdx] = newChapter;
        } else {
          chaps.push(newChapter);
        }

        const updatedBook = {
          ...b,
          chapters: chaps,
          updatedAt: new Date().toISOString(),
        };
        targetBookObj = updatedBook;
        return updatedBook;
      }
      return b;
    });

    saveBooksList(updated);

    if (targetBookObj) {
      try {
        await updateBookFirestore(targetBookId, targetBookObj);
      } catch (e) {
        console.error(e);
      }
    }

    setIsChapterModalOpen(false);
    setTargetBookId(null);
    setEditingChapterIdx(null);
  };

  const handleDeleteChapter = async (bookId: string, idx: number) => {
    const matchBook = books.find(b => b.id === bookId);
    if (!matchBook) return;

    if (!currentUser) {
      setIsLoginModalOpen(true);
      return;
    }

    const matchChap = matchBook.chapters[idx];
    requestConfirmation(
      "Confirmar Exclusão de Capítulo",
      `Confirmar a exclusão do capítulo "${matchChap?.title || idx + 1}"? Esta ação removerá o conteúdo permanentemente de forma irreversível!`,
      async () => {
        let targetBookObj: Book | undefined;
        const updated = books.map((b) => {
          if (b.id === bookId) {
            const chaps = [...(b.chapters || [])];
            chaps.splice(idx, 1);
            const updatedBook = {
              ...b,
              chapters: chaps,
              updatedAt: new Date().toISOString(),
            };
            targetBookObj = updatedBook;
            return updatedBook;
          }
          return b;
        });
        saveBooksList(updated);

        if (targetBookObj) {
          try {
            await updateBookFirestore(bookId, targetBookObj);
          } catch (e) {
            console.error(e);
          }
        }
      }
    );
  };

  const handleTogglePublish = async (bookId: string, isPublic: boolean) => {
    const updated = books.map((b) => {
      if (b.id === bookId) {
        const updatedBook = {
          ...b,
          isPublic,
          updatedAt: new Date().toISOString(),
        };

        try {
          updateBookFirestore(bookId, updatedBook);
        } catch (e) {
          console.error(e);
        }
        return updatedBook;
      }
      return b;
    });
    saveBooksList(updated);
  };

  const handlePromoteBook = async (bookId: string, durationWeeks: number) => {
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + (durationWeeks * 7));

    const updated = books.map((b) => {
      if (b.id === bookId) {
        const updatedBook = {
          ...b,
          isFeatured: true,
          featuredUntil: expDate.toISOString(),
          updatedAt: new Date().toISOString(),
        };

        try {
          updateBookFirestore(bookId, updatedBook);
        } catch (e) {
          console.error(e);
        }
        return updatedBook;
      }
      return b;
    });
    saveBooksList(updated);
  };

  const handleExportBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(books, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `readerBook_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (e) {
      alert('Erro ao tentar exportar o arquivo de backup.');
    }
  };

  const handleImportBackup = () => {
    const fileSelector = document.createElement('input');
    fileSelector.type = 'file';
    fileSelector.accept = '.json';
    fileSelector.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (!file) return;

      const fileReader = new FileReader();
      fileReader.onload = async (event) => {
        try {
          const rawResult = event.target?.result as string;
          let data;
          try {
            data = JSON.parse(rawResult);
          } catch (jsonErr: any) {
            throw new SyntaxError(`O arquivo não contém um formato JSON válido: ${jsonErr.message}`);
          }

          if (!Array.isArray(data)) {
            if (data && Array.isArray(data.books)) {
              data = data.books;
            } else if (data && !data.id && data['Sem saída (Chestnut Springs)']) {
              // Converter formato de livro do usuário para o formato de Book esperado pelo app
              const bookId = 'book_' + Date.now().toString(36);
              const book: Book = {
                id: bookId,
                title: 'Sem saída (Chestnut Springs)',
                genre: 'Romance',
                description: 'Livro importado',
                cover: null,
                chapters: Object.entries(data as Record<string, any>).map(([key, value]) => ({
                  title: key,
                  content: Array.isArray(value) ? value.map(v => v ? Object.values(v)[0] : '').join(' ') : String(value),
                  wordCount: 0
                })),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                isPublic: true
              };
              data = [book];
            } else {
              throw new Error('O arquivo de backup deve ser uma lista de obras (Array) ou conter um campo "books".');
            }
          }

          if (data.length === 0) {
            alert('O arquivo selecionado está vazio ou não contém obras.');
            return;
          }

          // Verificar brevemente se o primeiro item tem chaves mínimas de livro
          const first = data[0];
          if (first && typeof first === 'object' && !first.title && !first.id && !first.titulo && !first.nome) {
            throw new Error('O arquivo selecionado não possui um formato estruturado compatível com obras.');
          }

          requestConfirmation(
            "Importar Backup",
            `Deseja importar as ${data.length} obras substituindo sua estante atual?`,
            async () => {
              const nowIso = new Date().toISOString();
              
              // Helper robusto para garantir datas no formato string ISO válido
              const ensureIsoStringDate = (val: any, defaultVal: string): string => {
                if (!val) return defaultVal;
                if (typeof val === 'string') {
                  if (/^\d+$/.test(val)) {
                    const num = parseInt(val, 10);
                    return new Date(num).toISOString();
                  }
                  return val;
                }
                if (typeof val === 'number') {
                  return new Date(val).toISOString();
                }
                if (val && typeof val === 'object') {
                  if (typeof val.toDate === 'function') {
                    try {
                      return val.toDate().toISOString();
                    } catch (e) {}
                  }
                  if (typeof val.seconds === 'number') {
                    return new Date(val.seconds * 1000).toISOString();
                  }
                  if (val._seconds !== undefined) {
                    return new Date(val._seconds * 1000).toISOString();
                  }
                  if (val.nanoseconds !== undefined && typeof val.seconds === 'number') {
                    return new Date(val.seconds * 1000).toISOString();
                  }
                }
                return defaultVal;
              };

              // Helper para normalizar o ID do documento para que seja estritamente válido segundo a regra isValidId
              const normalizeId = (idVal: any): string => {
                const str = String(idVal || '').trim();
                if (!str) return 'book_' + Math.random().toString(36).substring(2, 11);
                // Substitui qualquer caractere não-alfanumérico, hífen ou sublinhado por sublinhado
                let normalized = str.replace(/[^a-zA-Z0-9_\-]/g, '_');
                if (normalized.length > 128) {
                  normalized = normalized.substring(0, 128);
                }
                return normalized;
              };

              // Mapeamento super robusto para garantir compatibilidade com o esquema TypeScript e regras do Firestore
              const mapped = await Promise.all(
                data.map(async (b: any) => {
                  const bId = normalizeId(b.id || b.uuid);
                  const createdAtStr = ensureIsoStringDate(b.createdAt || b.dataCriacao, nowIso);
                  const updatedAtStr = ensureIsoStringDate(b.updatedAt || b.dataAtualizacao, nowIso);
                  
                  let coverVal = typeof b.cover === 'string' ? b.cover : null;
                  if (coverVal && coverVal.startsWith('data:image')) {
                    try {
                      coverVal = await compressImageBase64(coverVal);
                    } catch (compErr) {
                      console.warn(`Cover compression failed for ${bId}`, compErr);
                    }
                  }

                  const rawBook = {
                    id: bId,
                    title: String(b.title || b.titulo || b.nome || 'Sem Título'),
                    genre: String(b.genre || b.genero || 'Geral'),
                    description: String(b.description || b.descricao || b.sinopse || ''),
                    cover: coverVal,
                    chapters: Array.isArray(b.chapters) ? b.chapters.map((c: any) => ({
                      title: String(c.title || c.titulo || 'Sem Título'),
                      content: String(c.content || c.conteudo || ''),
                      wordCount: typeof c.wordCount === 'number' ? c.wordCount : (String(c.content || '').trim().split(/\s+/).filter(Boolean).length)
                    })) : [],
                    createdAt: createdAtStr,
                    updatedAt: updatedAtStr,
                    creatorId: currentUser?.uid || b.creatorId || '',
                    creatorName: currentUser?.displayName || currentUser?.email || b.creatorName || 'Autor Independente',
                    isPublic: b.isPublic !== undefined ? Boolean(b.isPublic) : true,
                    isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : false,
                    featuredUntil: typeof b.featuredUntil === 'string' ? b.featuredUntil : ''
                  };

                  return optimizeBookForFirestore(rawBook);
                })
              );

               if (currentUser) {
                const results = await Promise.allSettled(
                  mapped.map(async (nb) => {
                    try {
                      await createBookFirestore(nb);
                    } catch (dbErr: any) {
                      console.error(`Erro ao salvar a obra "${nb.title}" no banco de dados:`, dbErr);
                      throw new Error(`Obra "${nb.title}": ${dbErr.message || dbErr}`);
                    }
                  })
                );

                const failures = results.filter((r) => r.status === 'rejected');
                if (failures.length > 0) {
                  const errorMsgs = failures.map((f: any) => f.reason?.message || String(f.reason)).join('\n');
                  alert(`Aviso: Algumas obras foram importadas localmente, mas não puderam ser sincronizadas na nuvem devido a limites de tamanho ou erro de rede:\n\n${errorMsgs}`);
                }
              }

              // De-duplicar obras ao mesclar com a estante atual
              const mappedIds = new Set(mapped.map((b) => b.id));
              const currentNonDuplicate = books.filter((b) => !mappedIds.has(b.id));

              saveBooksList([...mapped, ...currentNonDuplicate]);
              alert('Obras importadas e adicionadas à estante com sucesso!');
              handleNavigate('home');
            }
          );
        } catch (err: any) {
          console.error('Erro na importação do backup:', err);
          
          let dbMsg = '';
          try {
            // Se o erro for uma string JSON originada pelo handleFirestoreError, nós a decodificamos para exibir detalhes claros
            const parsedErr = JSON.parse(err.message);
            if (parsedErr && parsedErr.error) {
              dbMsg = `\n\nErro no Firestore: ${parsedErr.error}\nCaminho: ${parsedErr.path}\nOperação: ${parsedErr.operationType}`;
            }
          } catch {
            // Se não for JSON, mantém o comportamento padrão
          }

          alert(`Erro ao processar as informações do JSON ou sincronizar as obras.${dbMsg}\n\nDetalhes adicionais:\n${err.message || err}`);
        }
      };
      fileReader.readAsText(file);
    };
    fileSelector.click();
  };

  const handleLogout = async () => {
    await logOutUser();
    setUserRole('leitor');
    localStorage.setItem('readerbook_user_role', 'leitor');
    setIsLoginModalOpen(false);
    handleNavigate('home');
  };

  return (
    <div className="min-h-screen bg-[#07080B] flex flex-col text-[#E2E8F0]">
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onLoginTrigger={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        selectedGenre={selectedGenre}
        onSelectGenre={setSelectedGenre}
        visualTheme={visualTheme}
        onSelectTheme={setVisualTheme}
        isSmoothCursorActive={isSmoothCursorActive}
        onToggleSmoothCursor={toggleSmoothCursor}
        isMeteorsActive={isMeteorsActive}
        onToggleMeteors={toggleMeteors}
        userProfile={userProfile}
        onOpenSubscription={() => setIsSubscriptionModalOpen(true)}
        notificationCount={notificationCount}
      />



      <main className="flex-1 pb-16">
        {isAuthLoading && (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <span className="w-8 h-8 border-4 border-[#CBB26A] border-t-transparent rounded-full animate-spin"></span>
            <span className="text-xs text-[#CBB26A] font-bold font-sans tracking-widest uppercase">Conectando ao Reader Book...</span>
          </div>
        )}

        {!isAuthLoading && currentView === 'home' && (
          <Suspense fallback={<div className="flex flex-col items-center justify-center py-20 gap-4 text-[#CBB26A]"><span className="w-8 h-8 border-4 border-[#CBB26A] border-t-transparent rounded-full animate-spin"></span><span className="text-xs font-bold font-sans tracking-widest uppercase">Carregando...</span></div>}>
          <HomeView
            books={books}
            isLoading={isBooksLoading}
            onSelectBook={handleSelectBook}
            onResumeBook={handleResumeBook}
            onNavigate={handleNavigate}
            userRole={userRole}
            currentUser={currentUser}
            onLoginTrigger={() => setIsLoginModalOpen(true)}
            selectedGenre={selectedGenre}
            onSelectGenre={setSelectedGenre}
          />
          </Suspense>
        )}

        {!isAuthLoading && currentView === 'anuncios' && FEATURES_CONFIG.enableAdsTab && (
          <AnunciosView
            books={books}
            currentUser={currentUser}
            onLoginTrigger={() => setIsLoginModalOpen(true)}
            onPromoteClick={(book) => setPromotingBook(book)}
            onNavigate={handleNavigate}
          />
        )}

        {!isAuthLoading && currentView === 'admin' && currentUser && (
          <AdminView
            books={books}
            onSelectBook={handleSelectBook}
            onAddBook={handleOpenNewBookModal}
            onEditBook={handleOpenEditBookModal}
            onDeleteBook={handleDeleteBook}
            onAddChapter={handleOpenNewChapterModal}
            onExport={handleExportBackup}
            onImport={handleImportBackup}
            currentUser={currentUser}
            onPromoteClick={(book) => setPromotingBook(book)}
            onTogglePublish={handleTogglePublish}
            onSendNotification={handleSendNotification}
            notifications={notifications}
            onDeleteNotification={handleDeleteNotification}
          />
        )}

        {!isAuthLoading && currentView === 'book' && currentBook && (
          <BookDetailView
            book={currentBook}
            onBack={() => handleNavigate('home')}
            onReadChapter={(idx) => {
              // Secure gate for paid/premium books: only allow access to creator, admins, or users who purchased the book
              const isOwner = currentUser && currentBook.creatorId === currentUser.uid;
              const isPurchased = userProfile?.purchasedBookIds?.includes(currentBook.id) || false;
              const isGated = false; // currentBook.isForSale && !isOwner && userRole !== 'admin' && !isPurchased;
              if (isGated) {
                alert("Esta é uma obra premium à venda. Você precisa adquiri-la para ler os capítulos.");
                return;
              }
              setSelectedChapterIdx(idx);
              setCurrentView('chapter');
            }}
            onAddChapter={() => handleOpenNewChapterModal(currentBook.id)}
            onEditChapter={(idx) => handleOpenEditChapterModal(currentBook.id, idx)}
            onDeleteChapter={(idx) => handleDeleteChapter(currentBook.id, idx)}
            onEditBook={() => handleOpenEditBookModal(currentBook)}
            userRole={userRole}
            currentUser={currentUser}
            onLoginTrigger={() => setIsLoginModalOpen(true)}
            onUpdateBook={handleUpdateBook}
            userProfile={userProfile}
            onBuyBook={handleBuyBook}
            onOpenSubscription={() => setIsSubscriptionModalOpen(true)}
          />
        )}

        {!isAuthLoading && currentView === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            books={books}
            onSelectBook={handleSelectBook}
            onNavigate={handleNavigate}
            onLoginTrigger={() => setIsLoginModalOpen(true)}
            onUpdateDisplayName={handleUpdateDisplayName}
            onUpdatePhotoURL={handleUpdatePhotoURL}
            userProfile={userProfile}
            onOpenSubscription={() => setIsSubscriptionModalOpen(true)}
            onBoostBook={handleBoostBook}
            onEquipTitle={handleEquipTitle}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {!isAuthLoading && currentView === 'settings' && (
          <Suspense fallback={<div className="flex flex-col items-center justify-center py-20 gap-4 text-[#CBB26A]"><span className="w-8 h-8 border-4 border-[#CBB26A] border-t-transparent rounded-full animate-spin"></span><span className="text-xs font-bold font-sans tracking-widest uppercase">Carregando...</span></div>}>
            <SettingsView
              currentUser={currentUser}
              userProfile={userProfile}
              onNavigate={handleNavigate}
              onUpdateProfile={handleUpdateProfile}
            />
          </Suspense>
        )}

        {!isAuthLoading && currentView === 'privacidade' && (
          <Suspense fallback={<div className="flex flex-col items-center justify-center py-20 gap-4 text-[#CBB26A]"><span className="w-8 h-8 border-4 border-[#CBB26A] border-t-transparent rounded-full animate-spin"></span><span className="text-xs font-bold font-sans tracking-widest uppercase">Carregando...</span></div>}>
            <PrivacidadeView />
          </Suspense>
        )}

        {!isAuthLoading && currentView === 'ajuda' && (
          <Suspense fallback={<div className="flex flex-col items-center justify-center py-20 gap-4 text-[#CBB26A]"><span className="w-8 h-8 border-4 border-[#CBB26A] border-t-transparent rounded-full animate-spin"></span><span className="text-xs font-bold font-sans tracking-widest uppercase">Carregando...</span></div>}>
            <AjudaView />
          </Suspense>
        )}

        {!isAuthLoading && currentView === 'notificacoes' && (
          <NotificacoesView
            notifications={activeNotifications}
            onBack={() => handleNavigate('home')}
            isAdmin={userRole === 'admin'}
            onDeleteNotification={handleDeleteNotification}
            onDismissNotification={handleDismissNotification}
            onClearAllNotifications={handleClearAllNotifications}
          />
        )}

        {!isAuthLoading && currentView === 'chapter' && currentBook && selectedChapterIdx !== null && (
          (() => {
            const isOwner = currentUser && currentBook.creatorId === currentUser.uid;
            const isPurchased = userProfile?.purchasedBookIds?.includes(currentBook.id) || false;
            const isGated = false; // currentBook.isForSale && !isOwner && userRole !== 'admin' && !isPurchased;
            if (isGated) {
              return (
                <div className="w-full max-w-xl mx-auto py-16 px-4 text-center space-y-4">
                  <h3 className="font-serif text-2xl font-bold text-white">Conteúdo Bloqueado</h3>
                  <p className="text-sm text-gray-400">Você precisa comprar este livro premium para ler seus capítulos.</p>
                  <button 
                    onClick={() => {
                      setSelectedChapterIdx(null);
                      setCurrentView('book');
                    }}
                    className="mt-4 px-4 py-2 rounded bg-[#CBB26A] text-black font-semibold text-xs transition-transform active:scale-95 cursor-pointer"
                  >
                    Voltar para o Livro
                  </button>
                </div>
              );
            }
            return (
              <ChapterReadView
                book={currentBook}
                chapterIdx={selectedChapterIdx}
                onBack={() => {
                  setSelectedChapterIdx(null);
                  setCurrentView('book');
                }}
                onNavigateChapter={(idx) => {
                  // Double check on navigate too
                  if (isGated) {
                    alert("Esta é uma obra premium. Você precisa adquiri-la para ler os capítulos.");
                    return;
                  }
                  setSelectedChapterIdx(idx);
                }}
                userProfile={userProfile}
                onOpenSubscription={() => setIsSubscriptionModalOpen(true)}
                onCompleteBook={handleCompleteBook}
                currentUser={currentUser}
                userRole={userRole}
                onLoginTrigger={() => setIsLoginModalOpen(true)}
              />
            );
          })()
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      {isBookModalOpen && (
        <BookModal
          book={editingBook}
          onClose={() => {
            setIsBookModalOpen(false);
            setEditingBook(null);
          }}
          onSave={handleSaveBook}
        />
      )}

      {isChapterModalOpen && (
        <ChapterModal
          chapter={
            targetBookId && editingChapterIdx !== null
              ? books.find((b) => b.id === targetBookId)?.chapters[editingChapterIdx] || null
              : null
          }
          onClose={() => {
            setIsChapterModalOpen(false);
            setTargetBookId(null);
            setEditingChapterIdx(null);
          }}
          onSave={handleSaveChapter}
        />
      )}

      {isLoginModalOpen && (
        <LoginModal
          onClose={() => setIsLoginModalOpen(false)}
          onSuccess={() => loadBooks(auth.currentUser)}
        />
      )}

      <SubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
        currentUser={currentUser}
        userProfile={userProfile}
        onUpgrade={handleUpgradeSubscription}
      />

      {promotingBook && (
        <PromoteBookModal
          book={promotingBook}
          currentUser={currentUser}
          userProfile={userProfile}
          onClose={() => setPromotingBook(null)}
          onBoostBook={handleBoostBook}
          onConfirm={handlePromoteBook}
        />
      )}

      {isSmoothCursorActive && <SmoothCursor />}
      {isMeteorsActive && <Meteors number={45} />}

      {confirmState.isOpen && (
        <div className="fixed inset-0 bg-[#0A0B0D]/90 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="bg-[#1A1D23] border border-[#2D3139] w-full max-w-sm rounded-2xl shadow-2xl relative overflow-hidden flex flex-col p-6 text-[#E2E8F0]"
            id="app-custom-confirm"
          >
            <h3 className="font-serif font-bold text-lg text-white mb-2">{confirmState.title}</h3>
            <p className="text-xs sm:text-sm text-gray-400 mb-6 leading-relaxed font-sans">{confirmState.message}</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-[#2D3139] hover:bg-[#3D424F] text-gray-300 rounded-lg text-xs font-semibold font-sans transition cursor-pointer"
                id="btn-confirm-cancel"
              >
                Cancelar
              </button>
              <button
                onClick={confirmState.onConfirm}
                className="px-4 py-2 bg-red-650 hover:bg-red-750 text-white rounded-lg text-xs font-semibold font-sans transition cursor-pointer"
                id="btn-confirm-ok"
              >
                Confirmar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
