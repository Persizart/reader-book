import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, Mail, Heart, Star, Bookmark, BookOpen, AlertCircle, Calendar, 
  Edit2, Check, X, Wallet, Sparkles, TrendingUp, Zap, HelpCircle,
  Trophy, Award, Shield, Lock, Upload
} from 'lucide-react';
import { Book, UserInteraction, UserProfile, SubscriptionPlanType } from '../types';
import BookCover from './BookCover';
import { fetchUserInteractionsFirestore, updateBookFirestore } from '../utils/firebase';
import { BadgeHexagon } from './BadgeHexagon';
import { PremiumBadge } from './PremiumBadge';

interface ProfileViewProps {
  currentUser: any;
  books: Book[];
  onSelectBook: (id: string) => void;
  onNavigate: (view: string) => void;
  onLoginTrigger: () => void;
  onUpdateDisplayName?: (newName: string) => Promise<void>;
  userProfile?: UserProfile | null;
  onOpenSubscription?: () => void;
  onAddFunds?: (amount: number) => Promise<void>;
  onBoostBook?: (bookId: string) => Promise<void>;
  onEquipTitle?: (title: string | null) => Promise<void>;
  onUpdateProfile?: (updated: UserProfile) => Promise<void>;
  onUpdatePhotoURL?: (photoURL: string) => Promise<void>;
}

export default function ProfileView({
  currentUser,
  books,
  onSelectBook,
  onNavigate,
  onLoginTrigger,
  onUpdateDisplayName,
  userProfile,
  onOpenSubscription,
  onAddFunds,
  onBoostBook,
  onEquipTitle,
  onUpdateProfile,
  onUpdatePhotoURL,
}: ProfileViewProps) {
  const finalPhotoURL = userProfile?.photoURL || currentUser?.photoURL;
  const finalDisplayName = userProfile?.displayName || currentUser?.displayName || 'Leitor';

  const [interactions, setInteractions] = useState<UserInteraction[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'saved' | 'favorites' | 'likes' | 'purchased' | 'my_books' | 'achievements'>('saved');

  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(finalDisplayName);
  const [isSavingName, setIsSavingName] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [isChangingPhoto, setIsChangingPhoto] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg('Por segurança, a imagem deve ter menos de 5MB.');
        return;
      }
      setIsSavingPhoto(true);
      setErrorMsg('');
      setSuccessMsg('');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const rawBase64 = event.target?.result as string;
        if (rawBase64) {
          try {
            // Compress image via Canvas
            const img = new Image();
            const imageLoadPromise = new Promise((resolve, reject) => {
              img.onload = resolve;
              img.onerror = reject;
            });
            img.src = rawBase64;
            await imageLoadPromise;
            const canvas = document.createElement('canvas');
            const MAX_SIZE = 256;
            let width = img.width;
            let height = img.height;
            if (width > height) {
              if (width > MAX_SIZE) {
                height = Math.round((height * MAX_SIZE) / width);
                width = MAX_SIZE;
              }
            } else {
              if (height > MAX_SIZE) {
                width = Math.round((width * MAX_SIZE) / height);
                height = MAX_SIZE;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);

            if (onUpdatePhotoURL) {
              await onUpdatePhotoURL(compressedBase64);
            }
            setSuccessMsg('Foto de perfil atualizada com sucesso!');
            setIsChangingPhoto(false);
            setTimeout(() => setSuccessMsg(''), 4000);
          } catch (err) {
            setErrorMsg('Erro ao carregar a imagem. Tente novamente.');
            console.error(err);
          } finally {
            setIsSavingPhoto(false);
          }
        } else {
          setIsSavingPhoto(false);
        }
      };
      reader.onerror = () => {
        setErrorMsg('Erro ao ler o arquivo selecionado.');
        setIsSavingPhoto(false);
      };
      reader.readAsDataURL(file);
    }
  };


  const getBadgeFromTitle = (title: string) => {
    switch (title) {
      case 'Leitor Iniciante': return { code: 'L1', type: 'reader' as const };
      case 'Devorador de Livros': return { code: 'L2', type: 'reader' as const };
      case 'Mago das Letras': return { code: 'L3', type: 'reader' as const };
      case 'Mestre da Biblioteca': return { code: 'L4', type: 'reader' as const };
      case 'Perseus Lendário': return { code: 'L5', type: 'reader' as const };
      case 'Escriba Iniciante': return { code: 'A1', type: 'author' as const };
      case 'Artesão Literário': return { code: 'A2', type: 'author' as const };
      case 'Bardo Glorioso': return { code: 'A3', type: 'author' as const };
      case 'Best Seller': return { code: 'A4', type: 'author' as const };
      case 'Perseus Autoral': return { code: 'A5', type: 'author' as const };
      default: return null;
    }
  };

  useEffect(() => {
    setEditedName(finalDisplayName);
  }, [finalDisplayName]);

  const handleSaveName = async () => {
    const trimmed = editedName.trim();
    if (!trimmed) {
      setErrorMsg('O nome não pode estar vazio.');
      return;
    }
    setIsSavingName(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (onUpdateDisplayName) {
        await onUpdateDisplayName(trimmed);
      }
      setSuccessMsg('Nome atualizado com sucesso!');
      setIsEditingName(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setErrorMsg('Erro ao atualizar o nome. Tente novamente.');
      console.error(err);
    } finally {
      setIsSavingName(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;

    let active = true;
    const loadUserInteractions = async () => {
      setLoading(true);
      try {
        const data = await fetchUserInteractionsFirestore(currentUser.uid);
        if (active && data) {
          setInteractions(data);
        }
      } catch (err) {
        console.error("Erro ao carregar interações do usuário:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUserInteractions();
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Sets of book IDs they interacted with
  const savedIds = useMemo(() => new Set(interactions.filter(i => i.type === 'save').map(i => i.bookId)), [interactions]);
  const favoriteIds = useMemo(() => new Set(interactions.filter(i => i.type === 'favorite').map(i => i.bookId)), [interactions]);
  const likedIds = useMemo(() => new Set(interactions.filter(i => i.type === 'like').map(i => i.bookId)), [interactions]);

  // Book collections matching catalog
  const savedBooks = useMemo(() => books.filter(b => savedIds.has(b.id)), [books, savedIds]);
  const favoriteBooks = useMemo(() => books.filter(b => favoriteIds.has(b.id)), [books, favoriteIds]);
  const likedBooks = useMemo(() => books.filter(b => likedIds.has(b.id)), [books, likedIds]);

  // Purchased books
  const purchasedBooks = useMemo(() => {
    const purchasedIds = new Set(userProfile?.purchasedBookIds || []);
    return books.filter(b => purchasedIds.has(b.id));
  }, [books, userProfile?.purchasedBookIds]);

  // Written books owned by user
  const myWrittenBooks = useMemo(() => {
    if (!currentUser) return [];
    return books.filter(b => b.creatorId === currentUser.uid);
  }, [books, currentUser]);

  const completedCount = userProfile?.completedBookIds?.length || 0;
  const totalAuthorViews = useMemo(() => myWrittenBooks.reduce((sum, b) => sum + (b.viewsCount || 0), 0), [myWrittenBooks]);
  const writtenCount = myWrittenBooks.length;

  const readerAchievements = useMemo(() => [
    {
      id: 'r_1',
      badge: 'L1',
      name: 'Explorador de Enredos',
      desc: 'Concluiu a leitura de 1 livro.',
      target: 1,
      current: completedCount,
      titleToUnlock: 'Leitor Iniciante',
      gradient: 'from-amber-600 via-[#E4A054] to-amber-800',
      iconColor: 'text-amber-500'
    },
    {
      id: 'r_5',
      badge: 'L2',
      name: 'Devorador de Páginas',
      desc: 'Concluiu a leitura de 5 livros.',
      target: 5,
      current: completedCount,
      titleToUnlock: 'Devorador de Livros',
      gradient: 'from-slate-400 via-gray-200 to-slate-500',
      iconColor: 'text-slate-300'
    },
    {
      id: 'r_15',
      badge: 'L3',
      name: 'Erudito Literário',
      desc: 'Concluiu a leitura de 15 livros.',
      target: 15,
      current: completedCount,
      titleToUnlock: 'Mago das Letras',
      gradient: 'from-orange-500 via-yellow-400 to-amber-600',
      iconColor: 'text-amber-400'
    },
    {
      id: 'r_30',
      badge: 'L4',
      name: 'Mestre Bibliotecário',
      desc: 'Concluiu a leitura de 30 livros.',
      target: 30,
      current: completedCount,
      titleToUnlock: 'Mestre da Biblioteca',
      gradient: 'from-cyan-400 via-sky-200 to-blue-500',
      iconColor: 'text-cyan-400'
    },
    {
      id: 'r_50',
      badge: 'L5',
      name: 'Perseus Lendário',
      desc: 'Concluiu a leitura de 50 livros.',
      target: 50,
      current: completedCount,
      titleToUnlock: 'Perseus Lendário',
      gradient: 'from-rose-600 via-red-400 to-[#E11D48]',
      iconColor: 'text-rose-500'
    }
  ], [completedCount]);

  const authorAchievements = useMemo(() => [
    {
      id: 'a_1',
      badge: 'A1',
      name: 'Gênese do Escriba',
      desc: 'Escreveu e publicou pelo menos 1 livro.',
      target: 1,
      current: writtenCount,
      titleToUnlock: 'Escriba Iniciante',
      gradient: 'from-[#CBB26A]/80 via-amber-500 to-[#CBB26A]',
      iconColor: 'text-[#CBB26A]'
    },
    {
      id: 'a_1k',
      badge: 'A2',
      name: 'Artesão das Palavras',
      desc: 'Alcançou 1.000 visualizações totais em suas obras.',
      target: 1000,
      current: totalAuthorViews,
      titleToUnlock: 'Artesão Literário',
      gradient: 'from-indigo-400 via-sky-400 to-blue-600',
      iconColor: 'text-[#CBB26A]'
    },
    {
      id: 'a_5k',
      badge: 'A3',
      name: 'Bardo Glorioso',
      desc: 'Alcançou 5.000 visualizações totais em suas obras.',
      target: 5000,
      current: totalAuthorViews,
      titleToUnlock: 'Bardo Glorioso',
      gradient: 'from-purple-500 via-pink-400 to-[#CBB26A]',
      iconColor: 'text-purple-400'
    },
    {
      id: 'a_10k',
      badge: 'A4',
      name: 'Best-Seller Consagrado',
      desc: 'Alcançou 10.000 visualizações totais em suas obras.',
      target: 10000,
      current: totalAuthorViews,
      titleToUnlock: 'Best Seller',
      gradient: 'from-amber-400 via-yellow-200 to-amber-600',
      iconColor: 'text-[#CBB26A]'
    },
    {
      id: 'a_25k',
      badge: 'A5',
      name: 'Perseus Literário',
      desc: 'Alcançou 25.000 visualizações totais em suas obras.',
      target: 25000,
      current: totalAuthorViews,
      titleToUnlock: 'Perseus Autoral',
      gradient: 'from-orange-600 via-red-500 to-[#CBB26A]',
      iconColor: 'text-orange-500'
    }
  ], [writtenCount, totalAuthorViews]);

  const activeBooks = useMemo(() => {
    if (activeTab === 'saved') return savedBooks;
    if (activeTab === 'favorites') return favoriteBooks;
    if (activeTab === 'likes') return likedBooks;
    if (activeTab === 'purchased') return purchasedBooks;
    return myWrittenBooks;
  }, [activeTab, savedBooks, favoriteBooks, likedBooks, purchasedBooks, myWrittenBooks]);

  // Check if a book currently has an active boost
  const getBoostTimeLeft = (boostedUntilStr?: string) => {
    if (!boostedUntilStr) return null;
    const expiry = new Date(boostedUntilStr).getTime();
    const now = new Date().getTime();
    if (expiry <= now) return null;

    const diffMs = expiry - now;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.round((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m restantes`;
  };

  if (!currentUser) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-16 text-center animate-fade-in" id="profile-unauth-view">
        <div className="bg-[#13151C] border border-[#2D3139] p-8 rounded-2xl shadow-lg">
          <div className="h-16 w-16 bg-[#CBB26A]/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-[#CBB26A]/20">
            <User className="w-8 h-8 text-[#CBB26A]" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-white mb-2">Acesse Seu Perfil</h2>
          <p className="text-sm text-gray-400 mb-6 leading-relaxed">
            Faça login para salvar suas leituras favoritas, registrar curtidas e colecionar obras em sua biblioteca pessoal e customizada.
          </p>
          <button
            onClick={onLoginTrigger}
            className="w-full bg-gradient-to-r from-[#CBB26A] to-[#BFA156] text-[#0A0B0D] font-sans font-bold text-sm py-3 px-6 rounded-xl hover:brightness-110 active:scale-98 transition-all cursor-pointer shadow-md"
          >
            Entrar / Criar Conta
          </button>
        </div>
      </div>
    );
  }

  // Visual classes according to subscription tier
  const subPlanName = userProfile?.subscriptionPlan;
  const badgeGradient = 
    subPlanName === 'silver' ? 'from-slate-400 via-gray-200 to-slate-500' :
    subPlanName === 'bronze' ? 'from-amber-600 via-[#E4A054] to-amber-800' :
    subPlanName === 'diamond' ? 'from-cyan-400 via-sky-200 to-blue-500 animate-pulse' :
    subPlanName === 'ruby' ? 'from-rose-600 via-red-400 to-[#E11D48] animate-pulse' :
    '';

  const badgeGlow = 
    subPlanName === 'silver' ? 'shadow-[0_0_15px_rgba(200,200,200,0.35)]' :
    subPlanName === 'bronze' ? 'shadow-[0_0_15px_rgba(228,160,84,0.3)]' :
    subPlanName === 'diamond' ? 'shadow-[0_0_20px_rgba(56,189,248,0.5)] border-cyan-400/40' :
    subPlanName === 'ruby' ? 'shadow-[0_0_25px_rgba(244,63,94,0.6)] border-rose-500/40' :
    '';

  const sectionBorderAndShadow = 
    subPlanName === 'ruby' ? 'border-rose-500/40 shadow-[0_0_30px_rgba(244,63,94,0.18)] bg-gradient-to-r from-[#1A0B0E]/60 via-[#090911] to-[#12070A]/60' :
    subPlanName === 'diamond' ? 'border-cyan-500/40 shadow-[0_0_30px_rgba(6,182,212,0.18)] bg-gradient-to-r from-[#0E1B26]/60 via-[#090911] to-[#0D151D]/60' :
    subPlanName === 'silver' ? 'border-slate-400/30 shadow-[0_0_20px_rgba(203,213,225,0.08)] bg-gradient-to-r from-[#17181F]/60 via-[#090911] to-[#131418]/60' :
    subPlanName === 'bronze' ? 'border-amber-600/30 shadow-[0_0_20px_rgba(217,119,6,0.08)] bg-gradient-to-r from-[#1C160F]/60 via-[#090911] to-[#15110B]/60' :
    'border-[#2D3139] shadow-sm bg-[#090911]';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-8 md:py-12 animate-fade-in text-[#E2E8F0]" id="profile-view-container">
      {/* Profile Header Block */}
      <section className={`border rounded-2xl p-6 md:p-8 mb-8 flex flex-col md:flex-row gap-6 items-center md:items-start text-center md:text-left relative overflow-hidden transition-all duration-300 ${sectionBorderAndShadow}`}>
        <div className="absolute top-0 right-0 w-48 h-48 bg-[#CBB26A]/5 rounded-full blur-3xl -z-10"></div>
        
        <div className="shrink-0 select-none relative flex flex-col items-center">
          <div className={`relative group rounded-full overflow-hidden border-2 w-24 h-24 md:w-28 md:h-28 transition-all duration-300 ${
            subPlanName === 'ruby' ? 'border-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.4)]' :
            subPlanName === 'diamond' ? 'border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]' :
            subPlanName === 'silver' ? 'border-slate-300 shadow-[0_0_10px_rgba(203,213,225,0.2)]' :
            subPlanName === 'bronze' ? 'border-amber-500 shadow-[0_0_10px_rgba(217,119,6,0.2)]' :
            'border-[#CBB26A]'
          }`}>
            {finalPhotoURL ? (
              <img
                src={finalPhotoURL}
                alt={finalDisplayName}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-tr from-[#CBB26A] to-amber-500 text-[#0A0B0D] font-serif font-black text-4xl flex items-center justify-center uppercase ${badgeGlow}`}>
                {finalDisplayName ? finalDisplayName[0] : currentUser.email ? currentUser.email[0] : 'U'}
              </div>
            )}
            
            <button
              onClick={() => setIsChangingPhoto(!isChangingPhoto)}
              className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer text-white"
              title="Alterar foto de perfil"
            >
              <Edit2 className="w-5 h-5 text-[#CBB26A] mb-1" />
              <span className="text-[9px] uppercase font-bold tracking-wider">Alterar</span>
            </button>
          </div>
 
          <button
            onClick={() => setIsChangingPhoto(!isChangingPhoto)}
            className="mt-2 text-[10px] text-gray-400 hover:text-[#CBB26A] font-medium uppercase tracking-wider transition-colors bg-white/5 hover:bg-white/10 px-2.5 py-1 rounded-md cursor-pointer"
          >
            Editar Foto
          </button>
 
          {subPlanName && (
            <div className="absolute top-16 -right-2 md:top-20 md:-right-1">
              <PremiumBadge plan={subPlanName} size="sm" />
            </div>
          )}
        </div>

        {/* User Info details */}
        <div className="flex-1 space-y-3 w-full animate-fade-in text-left">
          <div className="flex flex-wrap gap-2 items-center justify-center md:justify-start">
            <span className={`text-[9px] uppercase font-bold tracking-[0.2em] px-2.5 py-1 rounded inline-block ${
              subPlanName 
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20' 
                : 'bg-[#2D3139]/50 text-gray-400'
            }`}>
              {subPlanName ? `${subPlanName} Premium Club` : 'Membro Leitor standard'}
            </span>
          </div>

          {isEditingName ? (
            <div className="flex items-center justify-center md:justify-start gap-2 mt-2 max-w-sm mx-auto md:mx-0" id="edit-display-name-container">
              <input
                type="text"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                disabled={isSavingName}
                maxLength={40}
                className="bg-[#181A22] border border-[#CBB26A]/40 focus:border-[#CBB26A] focus:ring-1 focus:ring-[#CBB26A] text-white px-3 py-1.5 rounded-lg text-sm font-sans outline-none w-full"
                placeholder="Seu nome..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                }}
                autoFocus
              />
              <button
                onClick={handleSaveName}
                className="p-2 bg-[#CBB26A] hover:bg-[#CBB26A]/95 text-[#0A0B0D] rounded-lg transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
                title="Salvar"
              >
                <Check className="w-4 h-4 text-black" />
              </button>
              <button
                onClick={() => setIsEditingName(false)}
                className="p-2 bg-[#2D3139] hover:bg-red-500 hover:text-white text-gray-400 rounded-lg cursor-pointer"
                title="Cancelar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row items-center justify-center md:justify-start gap-2 mt-2">
              <h1 className={`font-serif text-3xl font-bold leading-none select-text ${
                subPlanName === 'ruby' ? 'text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-red-500 to-[#E11D48] drop-shadow-[0_0_12px_rgba(225,29,72,0.3)] font-black' :
                subPlanName === 'diamond' ? 'text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 drop-shadow-[0_0_10px_rgba(6,182,212,0.25)] font-bold' :
                subPlanName === 'silver' ? 'text-transparent bg-clip-text bg-gradient-to-r from-[#E2E8F0] via-slate-100 to-[#94A3B8] font-bold' :
                subPlanName === 'bronze' ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-[#FBBF24] to-amber-600 font-bold' :
                'text-white'
              }`}>
                {finalDisplayName}
              </h1>
              <button
                onClick={() => setIsEditingName(true)}
                className="p-1 px-2 opacity-60 hover:opacity-100 text-gray-400 hover:text-[#CBB26A] hover:bg-[#CBB26A]/10 rounded border border-[#2D3139] hover:border-[#CBB26A]/30 transition-all cursor-pointer flex items-center gap-1 text-[9px] font-bold uppercase"
              >
                <Edit2 className="w-2.5 h-2.5" />
                <span>Alterar</span>
              </button>
            </div>
          )}

          {subPlanName ? (
            <div className="flex justify-center md:justify-start items-center gap-2.5 mt-2.5" id="profile-premium-badge-section">
              <PremiumBadge 
                plan={subPlanName}
                size="sm"
                className="shrink-0 -my-1"
              />
              <span className={`inline-flex border text-[10px] font-black uppercase tracking-wider py-1.5 px-3 rounded-lg items-center gap-1.5 ${
                subPlanName === 'bronze' ? 'text-amber-400 bg-amber-500/10 border-amber-500/30' :
                subPlanName === 'silver' ? 'text-slate-300 bg-slate-400/10 border-slate-400/30' :
                subPlanName === 'diamond' ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30 animate-pulse' :
                'text-rose-400 bg-rose-500/10 border-rose-500/30 animate-pulse'
              }`}>
                <Trophy className="w-3.5 h-3.5" />
                <span>Plano Ativo: {subPlanName === 'bronze' ? 'Bronze' : subPlanName === 'silver' ? 'Prata' : subPlanName === 'diamond' ? 'Diamante' : 'Rubi'}</span>
              </span>
            </div>
          ) : userProfile?.customTitle ? (
            <div className="flex justify-center md:justify-start items-center gap-2.5 mt-2.5">
              {(() => {
                const bInfo = getBadgeFromTitle(userProfile.customTitle);
                return bInfo ? (
                  <BadgeHexagon 
                    code={bInfo.code}
                    isUnlocked={true}
                    type={bInfo.type}
                    size="sm"
                    className="shrink-0 -my-1"
                  />
                ) : null;
              })()}
              <span className="inline-flex bg-amber-500/10 border border-amber-500/35 text-amber-400 text-[10px] font-black uppercase tracking-wider py-1.5 px-3 rounded-lg items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Cargo Equipado: {userProfile.customTitle}</span>
              </span>
            </div>
          ) : null}

          {/* Profile pic changer dropdown */}
          {isChangingPhoto && (
            <div className="mt-4 bg-[#181A22] border border-[#2D3139] p-5 rounded-xl max-w-md w-full animate-fade-in text-left shadow-lg relative" id="change-avatar-container">
              <h4 className="text-[11px] font-bold text-gray-400 mb-4 uppercase tracking-widest flex items-center justify-between">
                <span>Alterar Imagem de Perfil</span>
                <button 
                  onClick={() => setIsChangingPhoto(false)} 
                  className="text-xs text-[#CBB26A] hover:underline cursor-pointer"
                >
                  Fechar
                </button>
              </h4>
              
              {/* Drag-and-drop or manual upload zone with hidden file input */}
              <div className="mb-4">
                <label className="border border-dashed border-[#2D3139] hover:border-[#CBB26A] bg-[#0F1115] hover:bg-[#151822] rounded-xl p-5 text-center cursor-pointer transition-all flex flex-col items-center justify-center group relative min-h-[100px]">
                  <Upload className="w-5 h-5 text-[#CBB26A] mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-semibold text-gray-300">Carregar arquivo de imagem</span>
                  <span className="text-[10px] text-gray-500 mt-1">Clique para selecionar do computador (máx 2MB)</span>
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleFileChange}
                    disabled={isSavingPhoto}
                  />
                </label>
              </div>
            </div>
          )}

          {errorMsg && <p className="text-xs text-rose-400 font-sans mt-2">{errorMsg}</p>}
          {successMsg && <p className="text-xs text-[#CBB26A] font-sans mt-2">{successMsg}</p>}

          <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-gray-400 mt-2.5 font-sans">
            <Mail className="w-3.5 h-3.5 text-[#CBB26A]/80" />
            <span>{currentUser.email}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-xs font-sans text-gray-400 pt-3.5 border-t border-[#2D3139]/40">
            <div className="flex items-center gap-1.5 bg-[#0F1115] border border-[#2D3139] py-1 px-2.5 rounded-lg">
              <Bookmark className="w-3 h-3 text-[#CBB26A]" />
              <span><strong>{savedBooks.length}</strong> salvas</span>
            </div>
            <div className="flex items-center gap-1.5 bg-[#0F1115] border border-[#2D3139] py-1 px-2.5 rounded-lg">
              <Star className="w-3 h-3 text-amber-400" />
              <span><strong>{favoriteBooks.length}</strong> favoritas</span>
            </div>
            <div className="flex items-center gap-1.5 bg-[#0F1115] border border-[#2D3139] py-1 px-2.5 rounded-lg">
              <Heart className="w-3 h-3 text-rose-500 fill-current" />
              <span><strong>{likedBooks.length}</strong> curtidos</span>
            </div>
          </div>
        </div>
      </section>

      {/* Subscription Card Section */}
      <section className="max-w-xl mx-auto w-full mb-10">
        {/* PREMIUM CLUB CARD */}
        <div className="bg-black border border-[#2D3139] p-6 rounded-2xl flex flex-col justify-between relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-serif text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <span>Assinatura Premium Club</span>
              </h3>
              {subPlanName && (
                <span className={`text-[9px] font-bold tracking-widest uppercase bg-gradient-to-r ${badgeGradient} text-black px-2 mt-0.5 py-0.5 rounded-md`}>
                  Nível {subPlanName} Active
                </span>
              )}
            </div>

            {subPlanName ? (
              <div className="space-y-2.5 text-xs font-sans text-gray-300">
                <p>
                  Sua conta possui acesso aos benefícios <span className="text-amber-400 font-bold uppercase">{subPlanName}</span> ativos.
                </p>
                <div className="bg-[#0B0C10] p-3 rounded-xl border border-[#2D3139] space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-gray-400">Impulsos para obras disponíveis:</span>
                    <span className="font-bold text-emerald-400 font-mono flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      {userProfile?.availableBoostsCount || 0} boost(s)
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-gray-400">Insígnia de Perfil:</span>
                    <span className={`font-bold uppercase tracking-wider bg-gradient-to-r ${badgeGradient} bg-clip-text text-transparent`}>
                      {subPlanName} Ativada
                    </span>
                  </div>
                  {userProfile?.subscriptionExpiresAt && (
                    <div className="flex justify-between items-center text-[11px] pt-1 border-t border-[#2D3139]/40 text-gray-500">
                      <span>Próxima renovação:</span>
                      <span>{new Date(userProfile.subscriptionExpiresAt).toLocaleDateString("pt-BR")}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-400 leading-relaxed font-sans">
                Você atualmente está no plano gratuito. Faça o upgrade para ler audiolivros TTS, baixar obras em .epub/.pdf e impulsionar seus livros literários para todos os leitores!
              </p>
            )}
          </div>

          <div className="mt-6">
            <button
              onClick={onOpenSubscription}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 hover:from-amber-400 to-[#CBB26A] text-[#0A0B0D] font-sans font-bold text-xs tracking-wider uppercase rounded-xl shadow-md cursor-pointer transition-transform active:scale-98 flex items-center justify-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-black" />
              <span>{subPlanName ? "Ver ou Alterar Plano Premium" : "Fazer Upgrade para Premium - R$ 19,90/mês"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Tabs list with Bought Books and Written Books additions */}
      <section className="space-y-6">
        <div className="border-b border-[#2D3139] flex flex-wrap gap-1 md:gap-4 scrollbar-hidden overflow-x-auto justify-start select-none">
          <button
            onClick={() => setActiveTab('saved')}
            className={`pb-3 text-xs md:text-sm font-semibold relative transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'saved' ? 'text-[#CBB26A]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Biblioteca Privada ({savedBooks.length})</span>
            {activeTab === 'saved' && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CBB26A]" />}
          </button>

          <button
            onClick={() => setActiveTab('favorites')}
            className={`pb-3 text-xs md:text-sm font-semibold relative transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'favorites' ? 'text-[#CBB26A]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Meus Favoritos ({favoriteBooks.length})</span>
            {activeTab === 'favorites' && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CBB26A]" />}
          </button>

          <button
            onClick={() => setActiveTab('purchased')}
            className={`pb-3 text-xs md:text-sm font-semibold relative transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'purchased' ? 'text-[#CBB26A]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Livros Comprados ({purchasedBooks.length})</span>
            {activeTab === 'purchased' && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CBB26A]" />}
          </button>

          <button
            onClick={() => setActiveTab('my_books')}
            className={`pb-3 text-xs md:text-sm font-semibold relative transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'my_books' ? 'text-[#CBB26A]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Minhas Obras ({myWrittenBooks.length})</span>
            {activeTab === 'my_books' && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CBB26A]" />}
          </button>

          <button
            onClick={() => setActiveTab('achievements')}
            className={`pb-3 text-xs md:text-sm font-semibold relative transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'achievements' ? 'text-[#CBB26A]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>Conquistas & Cargos</span>
            {activeTab === 'achievements' && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#CBB26A]" />}
          </button>
        </div>

        {/* Content Box Content */}
        {activeTab === 'achievements' ? (
          <div className="space-y-8 animate-fade-in text-left text-[#E2E8F0]" id="achievements-tab-content">
            
            {/* Stat Cards Row / Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#12141C] border border-[#2D3139] p-5 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                  <Bookmark className="w-6 h-6 border-none" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider font-sans">Livros Concluídos</span>
                  <p className="font-['Verdana'] text-[20px] font-bold text-white">{completedCount}</p>
                </div>
              </div>

              <div className="bg-[#12141C] border border-[#2D3139] p-5 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-xl">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider font-sans">Visualizações Totais</span>
                  <p className="font-['Verdana'] text-[20px] font-bold text-white">{totalAuthorViews.toLocaleString('pt-BR')} views</p>
                </div>
              </div>

              <div className="bg-[#12141C] border border-[#2D3139] p-5 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider font-sans">Livros Publicados</span>
                  <p className="font-['Verdana'] text-[20px] font-bold text-white">{writtenCount} obras</p>
                </div>
              </div>
            </div>

            {/* Achievements split grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Left column: Reader Achievements */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-[#2D3139]/40">
                  <Trophy className="w-5 h-5 text-[#CBB26A]" />
                  <h3 className="font-serif text-lg font-bold text-white">Insígnias de Leitor Contumaz</h3>
                </div>

                <div className="space-y-4">
                  {readerAchievements.map((ach) => {
                    const isUnlocked = ach.current >= ach.target;
                    const isEquipped = userProfile?.customTitle === ach.titleToUnlock;
                    const progressPercent = Math.min(100, (ach.current / ach.target) * 100);

                    return (
                      <div 
                        key={ach.id} 
                        className={`bg-[#12141C] p-4 rounded-2xl border transition-all relative overflow-hidden flex flex-col sm:flex-row gap-4 items-center sm:items-start ${
                          isEquipped 
                            ? 'border-[#CBB26A] shadow-[0_0_15px_rgba(203,178,106,0.15)] bg-gradient-to-br from-[#12141C] to-[#1e1c14]' 
                            : isUnlocked 
                              ? 'border-[#2D3139] hover:border-gray-500/40' 
                              : 'border-[#1E212B] opacity-75'
                        }`}
                      >
                        {/* Custom visual badge emblem! */}
                        <div className="shrink-0 relative select-none">
                          <BadgeHexagon 
                            code={ach.badge}
                            isUnlocked={isUnlocked}
                            type="reader"
                            size="md"
                          />
                          
                          {isEquipped && (
                            <span className="absolute -top-1 -right-1 bg-emerald-500 text-black p-0.5 rounded-full border-2 border-[#12141C]" title="Equipado">
                              <Check className="w-3 h-3 text-black font-extrabold" />
                            </span>
                          )}
                        </div>

                        {/* Middle detailed segment */}
                        <div className="flex-1 min-w-0 text-center sm:text-left">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 justify-center sm:justify-start">
                            <h4 className="font-serif font-bold text-[#E2E8F0] text-sm truncate">
                              {ach.name}
                            </h4>
                            {isUnlocked && (
                              <span className="px-1.5 py-0.5 text-[8px] font-black uppercase font-sans tracking-wide bg-emerald-500/10 text-emerald-400 rounded-md border border-emerald-500/20 max-w-max mx-auto sm:mx-0">
                                Desbloqueada
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-1 leading-normal font-sans">
                            {ach.desc}
                          </p>

                          {/* Progress slider bar */}
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-[10px] font-sans text-gray-400 mb-1">
                              <span>Progresso</span>
                              <span>{ach.current} / {ach.target} {ach.target === 1 ? 'livro' : 'livros'}</span>
                            </div>
                            <div className="w-full bg-[#181A22] h-1.5 rounded-full border border-white/5 overflow-hidden">
                              <div 
                                className={`h-full bg-gradient-to-r ${ach.gradient} transition-all duration-300`}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-[#1E212B]/40 text-[10px] text-gray-500 font-sans flex items-center justify-center sm:justify-start gap-1">
                            <span>Cargo Concedido:</span>
                            <span className="text-amber-400/90 font-semibold">{ach.titleToUnlock}</span>
                          </div>
                        </div>

                        {/* Equippable Actions */}
                        <div className="shrink-0 pt-2 sm:pt-0">
                          {isUnlocked ? (
                            isEquipped ? (
                              <button
                                onClick={async () => {
                                  if (onEquipTitle) await onEquipTitle(null);
                                }}
                                className="py-1 px-2.5 rounded-lg border border-[#2D3139] hover:bg-rose-950/20 text-[10px] font-semibold text-rose-400 hover:text-rose-300 active:scale-95 transition-all cursor-pointer"
                              >
                                Desequipar
                              </button>
                            ) : (
                              <button
                                onClick={async () => {
                                  if (onEquipTitle) await onEquipTitle(ach.titleToUnlock);
                                }}
                                className="py-1 px-2.5 rounded-lg bg-[#CBB26A] text-black font-semibold text-[10px] hover:scale-[1.02] shadow active:scale-98 transition-all cursor-pointer"
                              >
                                Equipar Cargo
                              </button>
                            )
                          ) : (
                            <div className="flex items-center gap-1 text-[10px] text-gray-500 font-medium font-sans">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Bloqueado</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right column: Author achievements */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-[#2D3139]/40">
                  <Shield className="w-5 h-5 text-[#CBB26A]" />
                  <h3 className="font-serif text-lg font-bold text-white">Insígnias de Autor Consagrado</h3>
                </div>

                <div className="space-y-4">
                  {authorAchievements.map((ach) => {
                    const isUnlocked = ach.current >= ach.target;
                    const isEquipped = userProfile?.customTitle === ach.titleToUnlock;
                    const progressPercent = Math.min(100, (ach.current / ach.target) * 100);

                    return (
                      <div 
                        key={ach.id} 
                        className={`bg-[#12141C] p-4 rounded-2xl border transition-all relative overflow-hidden flex flex-col sm:flex-row gap-4 items-center sm:items-start ${
                          isEquipped 
                            ? 'border-[#CBB26A] shadow-[0_0_15px_rgba(203,178,106,0.15)] bg-gradient-to-br from-[#12141C] to-[#1e1c14]' 
                            : isUnlocked 
                              ? 'border-[#2D3139] hover:border-gray-500/40' 
                              : 'border-[#1E212B] opacity-75'
                        }`}
                      >
                        {/* Custom visual badge emblem! */}
                        <div className="shrink-0 relative select-none">
                          <BadgeHexagon 
                            code={ach.badge}
                            isUnlocked={isUnlocked}
                            type="author"
                            size="md"
                          />
                          
                          {isEquipped && (
                            <span className="absolute -top-1 -right-1 bg-emerald-500 text-black p-0.5 rounded-full border-2 border-[#12141C]" title="Equipado">
                              <Check className="w-3 h-3 text-black font-extrabold" />
                            </span>
                          )}
                        </div>

                        {/* Middle detailed segment */}
                        <div className="flex-1 min-w-0 text-center sm:text-left font-sans">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 justify-center sm:justify-start">
                            <h4 className="font-serif font-bold text-[#E2E8F0] text-sm truncate">
                              {ach.name}
                            </h4>
                            {isUnlocked && (
                              <span className="px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide bg-teal-500/10 text-teal-400 rounded-md border border-teal-500/20 max-w-max mx-auto sm:mx-0">
                                Desbloqueada
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-1 leading-normal font-sans">
                            {ach.desc}
                          </p>

                          {/* Progress slider bar */}
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-[10px] font-sans text-gray-400 mb-1">
                              <span>Progresso</span>
                              <span>
                                {ach.current.toLocaleString('pt-BR')} / {ach.target.toLocaleString('pt-BR')}{' '}
                                {ach.id === 'a_1' ? 'obra' : 'views'}
                              </span>
                            </div>
                            <div className="w-full bg-[#181A22] h-1.5 rounded-full border border-white/5 overflow-hidden">
                              <div 
                                className={`h-full bg-gradient-to-r ${ach.gradient} transition-all duration-300`}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-[#1E212B]/40 text-[10px] text-gray-500 font-sans flex items-center justify-center sm:justify-start gap-1">
                            <span>Cargo Concedido:</span>
                            <span className="text-amber-400/90 font-semibold">{ach.titleToUnlock}</span>
                          </div>
                        </div>

                        {/* Equippable Actions */}
                        <div className="shrink-0 pt-2 sm:pt-0">
                          {isUnlocked ? (
                            isEquipped ? (
                              <button
                                onClick={async () => {
                                  if (onEquipTitle) await onEquipTitle(null);
                                }}
                                className="py-1 px-2.5 rounded-lg border border-[#2D3139] hover:bg-rose-950/20 text-[10px] font-semibold text-rose-400 hover:text-rose-300 active:scale-95 transition-all cursor-pointer"
                              >
                                Desequipar
                              </button>
                            ) : (
                              <button
                                onClick={async () => {
                                  if (onEquipTitle) await onEquipTitle(ach.titleToUnlock);
                                }}
                                className="py-1 px-2.5 rounded-lg bg-[#CBB26A] text-black font-semibold text-[10px] hover:scale-[1.02] shadow active:scale-98 transition-all cursor-pointer"
                              >
                                Equipar Cargo
                              </button>
                            )
                          ) : (
                            <div className="flex items-center gap-1 text-[10px] text-gray-500 font-medium font-sans">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Bloqueado</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>
        ) : loading ? (
          <div className="py-12 text-center" id="profile-interactions-loading">
            <div className="w-6 h-6 border-2 border-t-transparent border-[#CBB26A] rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-xs text-gray-500 font-mono">Carregando acervo literário particular...</p>
          </div>
        ) : activeBooks.length > 0 ? (
          <div>
            {activeTab === 'my_books' ? (
              /* EXCLUSIVE AUTHORING VIEW CONTROLLING PREMIUM BOOSTS, VIEWS AND SALE STATUSES */
              <div className="space-y-4">
                {activeBooks.map(book => {
                  const isBoosted = getBoostTimeLeft(book.boostedUntil);
                  const hasViewsToSell = (book.viewsCount || 0) >= 10000;
                  return (
                    <div 
                      key={book.id} 
                      className="bg-[#12141C] border border-[#2D3139] p-5 rounded-2xl flex flex-col md:flex-row gap-5 items-center justify-between"
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left flex-1">
                        <div onClick={() => onSelectBook(book.id)} className="cursor-pointer">
                          <BookCover book={book} size="sm" />
                        </div>
                        <div>
                          <h4 
                            onClick={() => onSelectBook(book.id)} 
                            className="font-serif text-lg font-bold text-white hover:text-[#CBB26A] cursor-pointer transition-colors"
                          >
                            {book.title}
                          </h4>
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-gray-400 mt-1 font-sans">
                            <span className="bg-[#0F1115] px-2.5 py-0.5 rounded border border-[#2D3139]">
                              Gênero: {book.genre}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-sky-400 font-medium">
                              <TrendingUp className="w-3.5 h-3.5" />
                              {(book.viewsCount || 0).toLocaleString()} Visualizações
                            </span>
                            {book.isForSale && (
                              <>
                                <span>•</span>
                                <span className="bg-emerald-950/20 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 rounded text-[10px] font-bold">
                                  À VENDA: R$ {book.salePrice?.toFixed(2)}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Detailed view info */}
                          <div className="mt-2 text-[11px] text-gray-500 font-sans leading-relaxed">
                            Gerencie seus capítulos, metadados e impulsione sua obra em destaque para alcançar mais leitores na comunidade!
                          </div>
                        </div>
                      </div>

                      {/* Premium Boost Control */}
                      <div className="flex flex-col gap-2 shrink-0 w-full sm:w-auto">
                        <button
                          onClick={async () => {
                            try {
                              if (onBoostBook) await onBoostBook(book.id);
                            } catch (err: any) {
                              alert(err.message);
                            }
                          }}
                          className={`w-full py-1.5 px-4 rounded-lg text-xs font-bold font-sans uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                            isBoosted
                              ? 'bg-emerald-950/40 border border-emerald-900/50 text-emerald-400'
                              : 'bg-[#CBB26A] hover:bg-[#b59e5e] text-black shadow-sm'
                          }`}
                          title={isBoosted ? "Sua obra está impulsionada" : "Utilizar 1 boost do seu plano para fixar obra em destaque por 1 dia"}
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>{isBoosted ? "Impulsionado" : "Impulsionar Obra"}</span>
                        </button>

                        {isBoosted && (
                          <span className="text-[10px] text-center text-emerald-400 font-mono font-bold animate-pulse">
                            ☇ Destaque ativo por {isBoosted}
                          </span>
                        )}

                        <button
                          onClick={() => onSelectBook(book.id)}
                          className="w-full py-2 bg-[#0F1115] border border-[#2D3139] hover:bg-[#1E2129] px-4 rounded-lg text-xs text-stone-300 hover:text-white font-semibold transition-all mt-1"
                        >
                          Ver Detalhes do Livro
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* DEFAULT SHELF GRID VIEW */
              <div className="grid grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-y-10 gap-x-6" id="profile-library-grid">
                {activeBooks.map(book => (
                  <div
                    key={book.id}
                    onClick={() => onSelectBook(book.id)}
                    className="group cursor-pointer flex flex-col items-center"
                    id={`profile-book-shelf-${book.id}`}
                  >
                    <div className="mb-4 relative">
                      <BookCover book={book} size="md" />
                      {book.isForSale && (
                        <span className="absolute -top-2 -left-2 bg-emerald-600 text-black font-mono font-extrabold text-[9px] p-1 rounded-md shadow-lg border border-[#0A0B0D]">
                          PREMIUM
                        </span>
                      )}
                    </div>
                    <div className="text-center w-full max-w-[176px]">
                      <h3 className="font-serif font-bold text-sm text-[#E2E8F0] leading-snug group-hover:text-[#CBB26A] transition-colors line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="text-[10px] text-gray-400 font-sans mt-1">
                        Por <span className="text-gray-300">{book.creatorName || "Autor Independente"}</span>
                      </p>
                      <span className="text-[10px] font-sans text-gray-500 block mt-1">
                        {book.chapters?.length || 0} capítulos
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="border border-dashed border-[#2D3139] bg-black rounded-2xl py-12 px-4 text-center shadow-inner" id="profile-library-empty">
            <AlertCircle className="w-8 h-8 text-[#CBB26A] mx-auto mb-3 opacity-60" />
            <h3 className="font-serif text-lg font-bold text-[#E2E8F0]">Nenhuma obra nesta categoria</h3>
            <p className="mt-1.5 text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
              {activeTab === 'saved' && "Você ainda não salvou nenhuma obra. Salve livros para guardá-los em sua estante particular!"}
              {activeTab === 'favorites' && "Favorite suas leituras de preferência na página de detalhes de cada livro!"}
              {activeTab === 'purchased' && "Livros comprados aparecerão aqui. Compre-os no botão de paywall das histórias à venda."}
              {activeTab === 'my_books' && "Você ainda não escreveu nenhum livro. Vá nas configurações ou no painel de administrador e crie seu primeiro manuscrito!"}
            </p>
            <button
              onClick={() => onNavigate('home')}
              className="mt-4 px-3.5 py-1.5 bg-[#0F1115] border border-[#2D3139] hover:bg-[#2D3139] text-[#CBB26A] hover:text-white font-sans font-medium text-xs rounded-lg transition-all cursor-pointer"
            >
              Explorar Livros Públicos
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
