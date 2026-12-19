import { useState, useEffect } from 'react';
import { 
  Plus, BookOpen, Trash2, Edit, Eye, FolderOpen, Globe, Lock, Star, 
  Megaphone, Heart, Shield, Users, Search, DollarSign, Zap, Award, Check, X, Sparkles,
  Bell, TrendingUp, Coins, MessageSquare, Settings, Activity, CheckCircle, BarChart2,
  Download, Upload
} from 'lucide-react';
import { Book, FEATURES_CONFIG, UserProfile, SubscriptionPlanType } from '../types';
import BookCover from './BookCover';
import { 
  fetchAllUserProfilesFirestore, 
  updateUserProfileFirestore, 
  fetchAllCommentsFirestore, 
  deleteCommentFirestore,
  updateBookFirestore
} from '../utils/firebase';

interface AdminViewProps {
  books: Book[];
  onSelectBook: (id: string) => void;
  onAddBook: () => void;
  onEditBook: (book: Book) => void;
  onDeleteBook: (id: string) => void;
  onAddChapter: (bookId: string) => void;
  onExport: () => void;
  onImport: () => void;
  currentUser: any;
  onPromoteClick: (book: Book) => void;
  onTogglePublish: (bookId: string, isPublic: boolean) => void;
  onSendNotification?: (title: string, content: string) => Promise<void>;
  notifications?: any[];
  onDeleteNotification?: (id: string) => Promise<void>;
}

export default function AdminView({
  books,
  onSelectBook,
  onAddBook,
  onEditBook,
  onDeleteBook,
  onAddChapter,
  onExport,
  onImport,
  currentUser,
  onPromoteClick,
  onTogglePublish,
  onSendNotification,
  notifications = [],
  onDeleteNotification,
}: AdminViewProps) {
  const myBooks = books.filter((b) => b.creatorId === currentUser?.uid);

  const bookCount = myBooks.length;
  const chapterCount = myBooks.reduce((sum, b) => sum + (b.chapters?.length || 0), 0);
  const totalWords = myBooks.reduce((sum, b) => {
    return sum + (b.chapters || []).reduce((cSum, c) => cSum + (c.wordCount || 0), 0);
  }, 0);

  // Administration specific tab and database state
  const isAdmin = currentUser?.email?.toLowerCase() === 'xandyomg@outlook.com.br';
  const [adminTab, setAdminTab] = useState<'dashboard' | 'works' | 'users' | 'notifications' | 'analytics' | 'comments' | 'platform_settings'>(() => {
    return (currentUser?.email?.toLowerCase() === 'xandyomg@outlook.com.br') ? 'dashboard' : 'works';
  });
  const [isCreateDropdownOpen, setIsCreateDropdownOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'unified' | 'tabs'>('tabs');
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [profilesError, setProfilesError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBooksQuery, setSearchBooksQuery] = useState('');
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // New administrative feeds
  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [filterAllBooksActive, setFilterAllBooksActive] = useState(false);

  // States for transmitting updates to notifications channel
  const [notifTitle, setNotifTitle] = useState('');
  const [notifContent, setNotifContent] = useState('');
  const [isSendingNotif, setIsSendingNotif] = useState(false);

  // Editing modal state for user profile customization
  const [editingProfile, setEditingProfile] = useState<UserProfile | null>(null);
  const [editPlan, setEditPlan] = useState<SubscriptionPlanType>(null);
  const [editExpiryPreset, setEditExpiryPreset] = useState<'30' | '365' | 'infinite'>('365');
  const [customBadgeName, setCustomBadgeName] = useState<SubscriptionPlanType>(null);
  const [addFundsAmount, setAddFundsAmount] = useState<string>('50');
  const [addBoostsAmount, setAddBoostsAmount] = useState<string>('5');

  // Core announcement banner state
  const [bannerInputText, setBannerInputText] = useState(() => {
    try {
      return localStorage.getItem('readerbook_global_banner') || '';
    } catch {
      return '';
    }
  });

  const isAdminUser = currentUser?.email?.toLowerCase() === 'xandyomg@outlook.com.br';

  useEffect(() => {
    if (isAdminUser) {
      loadAllProfiles();
      loadAllComments();
    }
  }, [currentUser, isAdminUser]);

  const loadAllComments = async () => {
    setLoadingComments(true);
    try {
      const data = await fetchAllCommentsFirestore();
      if (data) {
        setComments(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingComments(false);
    }
  };

  const loadAllProfiles = async () => {
    setLoadingProfiles(true);
    setProfilesError('');
    try {
      const data = await fetchAllUserProfilesFirestore();
      if (data) {
        setProfiles(data);
      }
    } catch (err: any) {
      console.error(err);
      setProfilesError('Não foi possível sincronizar os perfis de usuários com o banco de dados.');
    } finally {
      setLoadingProfiles(false);
    }
  };

  const showFeedback = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 4000);
  };

  const handleUpdateProfile = async (targetUserId: string, updates: Partial<UserProfile>) => {
    try {
      await updateUserProfileFirestore(targetUserId, updates);
      // Synchronize in-memory collection state
      setProfiles(prev => prev.map(p => p.id === targetUserId ? { ...p, ...updates } : p));
      showFeedback('Perfil do leitor atualizado com sucesso no Firestore!');
    } catch (err) {
      console.error("Erro ao gerenciar usuário:", err);
      alert("Falha ao salvar as alterações no banco de dados.");
    }
  };

  const handlePurgeComment = async (commentId: string) => {
    try {
      await deleteCommentFirestore(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
      showFeedback("Comentário expurgado com sucesso!");
    } catch (err) {
      console.error(err);
      alert("Erro ao remover comentário.");
    }
  };

  const handleIncrementBookViews = async (bookId: string, currentViews: number) => {
    try {
      const updatedViews = (currentViews || 0) + 100;
      await updateBookFirestore(bookId, { viewsCount: updatedViews });
      showFeedback(`Sucesso! Adicionamos +100 visualizações de teste ao livro.`);
      // Instantly reload visual tree in half-second
      setTimeout(() => window.location.reload(), 1000);
    } catch (err) {
      console.error(err);
    }
  };

  // Dedicated action to instantly activate Admin's own account with VIP privileges
  const handleGrantSelfPremium = async () => {
    if (!currentUser) return;
    const stats: Partial<UserProfile> = {
      subscriptionPlan: 'diamond',
      customBadge: 'diamond',
      subscriptionExpiresAt: '2099-12-31T23:59:59.000Z', // Lifetime
      availableBoostsCount: 99,
      walletBalance: 1000, // Seed with massive initial balance
    };
    await handleUpdateProfile(currentUser.uid, stats);
    showFeedback('Parabéns! Sua conta administrativa xandyomg@outlook.com.br foi ativada como VIP Diamante Vitalício! ✨');
    // Refresh
    setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  const openEditModal = (p: UserProfile) => {
    setEditingProfile(p);
    setEditPlan(p.subscriptionPlan || null);
    setCustomBadgeName(p.customBadge || null);
    setEditExpiryPreset(p.subscriptionExpiresAt?.includes('2099') ? 'infinite' : '365');
    setAddFundsAmount('50');
    setAddBoostsAmount('5');
  };

  const saveProfileEdits = async () => {
    if (!editingProfile) return;

    let expiresAt: string | null = null;
    if (editPlan) {
      const d = new Date();
      if (editExpiryPreset === '30') {
        d.setDate(d.getDate() + 30);
        expiresAt = d.toISOString();
      } else if (editExpiryPreset === '365') {
        d.setDate(d.getDate() + 365);
        expiresAt = d.toISOString();
      } else {
        expiresAt = '2099-12-31T23:59:59.000Z'; // Lifetime
      }
    }

    const updates: Partial<UserProfile> = {
      subscriptionPlan: editPlan,
      subscriptionExpiresAt: expiresAt,
      customBadge: customBadgeName,
      walletBalance: (editingProfile.walletBalance || 0) + (parseFloat(addFundsAmount) || 0),
      availableBoostsCount: (editingProfile.availableBoostsCount || 0) + (parseInt(addBoostsAmount, 10) || 0)
    };

    await handleUpdateProfile(editingProfile.id, updates);
    setEditingProfile(null);
  };

  const formatDateBR = (isoStr?: string | null) => {
    if (!isoStr) return 'Sem Assinatura';
    try {
      const d = new Date(isoStr);
      if (d.getFullYear() > 2090) return 'Vitalício (Sem validade)';
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return 'Formato inválido';
    }
  };

  const filteredProfiles = profiles.filter((p) => {
    const term = searchQuery.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.id && p.id.toLowerCase().includes(term)) ||
      (p.email && p.email.toLowerCase().includes(term)) ||
      (p.displayName && p.displayName.toLowerCase().includes(term))
    );
  });

  const baseAdminBooks = filterAllBooksActive ? books : myBooks;
  const filteredAdminBooks = baseAdminBooks.filter((b) => {
    const term = searchBooksQuery.toLowerCase().trim();
    if (!term) return true;
    return (
      (b.title && b.title.toLowerCase().includes(term)) ||
      (b.creatorName && b.creatorName.toLowerCase().includes(term))
    );
  });

  const handleTabClick = (tabKey: typeof adminTab) => {
    setAdminTab(tabKey);
    if (viewMode === 'unified') {
      setTimeout(() => {
        const el = document.getElementById(`unified-${tabKey}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 50);
    }
  };

  if (!isAdmin) {
    return (
      <div className="w-full bg-black min-h-screen text-[#E2E8F0] animate-fade-in font-sans pb-12" id="client-library-container">
        {/* Simple clean header matching visual identity */}
        <div className="bg-[#12141C] border-b border-[#2D3139]/30 py-6 px-8 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="text-left">
            <h1 className="font-serif text-2xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#CBB26A]" />
              <span>Minhas Histórias</span>
            </h1>
            <p className="text-xs text-gray-400 mt-1">Gerencie suas obras, publique novos capítulos e configure suas histórias.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <button 
              onClick={onExport}
              className="flex items-center gap-1.5 border border-[#2D3139] bg-[#0F1115]/80 hover:bg-[#1C1F26] text-gray-300 hover:text-white px-4 py-2.5 rounded-lg text-xs transition duration-150 cursor-pointer select-none shadow-sm"
              title="Salvar todas as suas histórias para um arquivo JSON de backup"
            >
              <Download className="w-3.5 h-3.5 text-[#CBB26A]" />
              <span>Salvar Backup JSON</span>
            </button>

            <button 
              onClick={onImport}
              className="flex items-center gap-1.5 border border-[#2D3139] bg-[#0F1115]/80 hover:bg-[#1C1F26] text-gray-300 hover:text-white px-4 py-2.5 rounded-lg text-xs transition duration-150 cursor-pointer select-none shadow-sm"
              title="Restaurar histórias de um arquivo JSON salvo anteriormente"
            >
              <Upload className="w-3.5 h-3.5 text-[#CBB26A]" />
              <span>Restaurar Backup</span>
            </button>

            <button 
              onClick={onAddBook}
              className="flex items-center gap-1.5 bg-gradient-to-b from-[#CBB26A] to-[#B69A56] hover:brightness-110 text-black font-bold px-4 py-2.5 rounded-lg text-xs transition duration-150 cursor-pointer select-none shadow-md lg:ml-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar Nova História</span>
            </button>
          </div>
        </div>

        {/* FEEDBACK POPUP OVERLAY */}
        {actionSuccess && (
          <div className="fixed bottom-6 right-6 z-50 bg-emerald-950/90 border border-emerald-500/30 text-emerald-400 font-bold px-5 py-3 rounded-lg text-xs flex items-center gap-2 animate-bounce shadow-xl">
            <CheckCircle className="w-4 h-4" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* STATS BENTO AND LIST OF WORKS */}
        <div className="w-full max-w-7xl mx-auto p-6 space-y-6">
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-5" id="client-stats-bento">
            <div className="bg-[#13151C] border border-[#2D3139]/60 p-5 rounded-xl flex items-center justify-between shadow-md">
              <div className="text-left">
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">Minhas Obras</span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">{bookCount}</span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <FolderOpen className="w-4.5 h-4.5" />
              </div>
            </div>

            <div className="bg-[#13151C] border border-[#2D3139]/60 p-5 rounded-xl flex items-center justify-between shadow-md">
              <div className="text-left">
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">Total de Capítulos</span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">{chapterCount}</span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <BookOpen className="w-4.5 h-4.5" />
              </div>
            </div>

            <div className="bg-[#13151C] border border-[#2D3139]/60 p-5 rounded-xl flex items-center justify-between shadow-md">
              <div className="text-left">
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">Leituras Registradas</span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">
                  {myBooks.reduce((sum, b) => sum + (b.viewsCount || 0), 0).toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <Eye className="w-4.5 h-4.5" />
              </div>
            </div>
          </section>

          {/* THE COLLECTION GRID / LIST OF BOOKS */}
          <div className="border border-[#2D3139]/60 bg-[#0F1115] rounded-xl overflow-hidden p-4 sm:p-6 shadow-inner">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
              <h3 className="font-serif text-md font-bold text-white flex items-center gap-2 m-0 text-left">
                <span>Biblioteca Literária</span>
                <span className="text-[10px] uppercase font-sans tracking-widest bg-yellow-950/40 text-[#CBB26A] border border-yellow-800/40 px-2 py-0.5 rounded">
                  Público e Rascunho
                </span>
              </h3>
              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="Buscar obra pelo título..."
                  value={searchBooksQuery}
                  onChange={(e) => setSearchBooksQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-[#12141C] border border-[#2D3139] text-xs text-white rounded-xl focus:border-[#CBB26A] focus:ring-1 focus:ring-[#CBB26A] outline-none"
                />
              </div>
            </div>

            {filteredAdminBooks.length > 0 ? (
              <div className="flex flex-col gap-4" id="client-books-collection-rows">
                {filteredAdminBooks.map((b) => {
                  const isPluralPublic = b.isPublic !== false;
                  const hasHighlight = !!b.isFeatured;

                  return (
                    <div
                      key={b.id}
                      className="bg-[#13151C] border border-[#2D3139]/50 hover:border-[#CBB26A]/40 p-4 rounded-xl flex flex-col md:flex-row gap-5 items-center justify-between transition-all font-sans text-left"
                      id={`client-book-row-${b.id}`}
                    >
                      {/* Left/Book Details info */}
                      <div 
                        onClick={() => onSelectBook(b.id)}
                        className="flex items-center gap-4 w-full md:w-auto cursor-pointer"
                      >
                        <div className="shrink-0">
                          <BookCover book={b} size="sm" />
                        </div>
                        <div className="flex-1 min-w-0 text-left">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-serif font-bold text-base text-white hover:text-[#CBB26A] truncate">
                              {b.title}
                            </h4>
                            {hasHighlight && (
                              <span className="flex items-center gap-0.5 bg-[#CBB26A]/10 text-[#CBB26A] border border-[#CBB26A]/40 text-[9px] font-bold px-2 py-0.5 rounded">
                                <Star className="w-2.5 h-2.5 fill-current text-[#CBB26A]" /> Destaque Ativo
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#A0AEC0] mt-1.5">
                            <span className="font-bold text-[#CBB26A] capitalize">{b.genre || 'Poesia'}</span>
                            <span>•</span>
                            <span>{b.chapters?.length || 0} capítulos</span>
                            <span>•</span>
                            {isPluralPublic ? (
                              <span className="flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-800/20">
                                <Globe className="w-3 h-3" /> Público / Publicado
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-amber-400 font-semibold bg-amber-950/20 px-2 py-0.5 rounded border border-amber-800/10">
                                <Lock className="w-3 h-3" /> Privado / Rascunho
                              </span>
                            )}
                            <span>•</span>
                            <span className="text-gray-400 flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" /> {b.viewsCount || 0}
                            </span>
                            <span>•</span>
                            <span className="text-gray-400 flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-red-500/80" /> {b.likesCount || 0}
                            </span>
                          </div>

                          {b.description && (
                            <p className="text-xs text-[#A0AEC0]/85 mt-2 line-clamp-2 max-w-xl italic font-sans dark:text-gray-400">
                              {b.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end border-t border-[#2D3139]/30 pt-4 md:border-none md:pt-0 shrink-0 select-none">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePublish(b.id, !isPluralPublic);
                          }}
                          className={`flex items-center gap-1.5 py-1.5 px-3 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                            isPluralPublic
                              ? 'border-amber-900/40 text-amber-300 hover:bg-amber-900/10'
                              : 'border-emerald-900/40 text-emerald-400 hover:bg-emerald-900/15'
                          }`}
                        >
                          {isPluralPublic ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                          <span>{isPluralPublic ? 'Privatizar' : 'Publicar'}</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPromoteClick(b);
                          }}
                          className="flex items-center gap-1 bg-gradient-to-r from-[#CBB26A]/20 to-[#B69A56]/20 border border-[#CBB26A]/50 hover:from-[#CBB26A]/30 hover:to-[#B69A56]/30 text-[#CBB26A] py-1.5 px-3 rounded text-[11px] font-bold transition-all cursor-pointer shadow-sm"
                        >
                          <Star className="w-3 h-3 text-[#CBB26A]" />
                          <span>Destacar</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBook(b.id);
                          }}
                          className="flex items-center gap-1 py-1.5 px-3 rounded text-[11px] font-semibold border border-[#2D3139] hover:bg-[#0F1115] text-[#E2E8F0] transition-all cursor-pointer"
                        >
                          <Eye className="w-3 h-3 text-gray-400" />
                          <span>Ver</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddChapter(b.id);
                          }}
                          className="flex items-center gap-1 py-1.5 px-3 rounded text-[11px] bg-gradient-to-b from-[#CBB26A] to-[#B69A56] text-[#0A0B0D] font-bold transition-all cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Escrever</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditBook(b);
                          }}
                          className="p-1.5 border border-[#2D3139] hover:bg-[#0F1115] text-[#CBB26A] rounded transition cursor-pointer"
                        >
                          <Edit className="w-3 h-3 font-semibold" />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm("Você tem certeza de que deseja excluir permanentemente esta obra?")) {
                              onDeleteBook(b.id);
                            }
                          }}
                          className="p-1.5 border border-red-950 text-red-500 hover:bg-red-950/20 rounded transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3 font-semibold" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500 font-sans">
                <FolderOpen className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <p className="text-sm font-bold">Nenhuma obra literária publicada.</p>
                <p className="text-xs text-gray-450 mt-1">Primeiro clique em "Criar Nova História" para dar vida ao seu manuscrito!</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#0E1015] min-h-screen text-[#E2E8F0] animate-fade-in font-sans pb-12" id="admin-dashboard-container">
      {/* 1. TOP NAVBAR (PURPLE BLOCK AS IN CAPTURED IMAGE) */}
      <div className="bg-[#050037] text-white flex flex-col sm:flex-row items-center justify-between px-6 py-3.5 text-sm select-none border-b border-purple-900 shadow-md">
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
          <span className="font-bold bg-[#4b3a15] py-1.5 px-4 rounded text-xs border border-purple-800/60 font-serif tracking-wider uppercase text-white shadow-sm shrink-0">
            {isAdmin ? 'Painel Admin' : 'Painel do Escritor'}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1 font-sans font-semibold">
            {isAdmin && (
              <button 
                onClick={() => { setAdminTab('dashboard'); }} 
                className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'dashboard' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
              >
                Dashboard
              </button>
            )}
            <button 
              onClick={() => { setAdminTab('works'); }} 
              className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'works' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
            >
              {isAdmin ? 'Obras (Páginas)' : 'Minhas histórias'}
            </button>
            {isAdmin && (
              <>
                <button 
                  onClick={() => { setAdminTab('notifications'); }} 
                  className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'notifications' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
                >
                  Posts (Notícias)
                </button>
                <button 
                  onClick={() => { setAdminTab('users'); }} 
                  className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'users' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
                >
                  CRM Usuários
                </button>
                <button 
                  onClick={() => { setAdminTab('comments'); }} 
                  className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'comments' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
                >
                  Comentários
                </button>
                <button 
                  onClick={() => { setAdminTab('platform_settings'); }} 
                  className={`px-3 py-1.5 rounded text-xs transition-all duration-200 cursor-pointer ${adminTab === 'platform_settings' ? 'bg-[#4b3a15] shadow-inner text-white' : 'text-purple-200 hover:text-white hover:bg-white/5'}`}
                >
                  Ajustes
                </button>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-sans mt-2 sm:mt-0 text-purple-200 self-end sm:self-center">
          <span>Olá, <strong className="text-white font-bold">{currentUser?.displayName || currentUser?.email || 'Autor'}</strong></span>
          <span className="text-purple-400">|</span>
          <button onClick={() => window.location.reload()} className="text-purple-250 hover:text-white font-bold cursor-pointer underline decoration-dotted transition-all">
            Atualizar Painel
          </button>
        </div>
      </div>

      {/* 2. HEADER STRIP WITH BIG COG ICON & CREATE CONTENT SELECT */}
      <div className="bg-[#0B0D12] border-b border-[#2D3139]/30 py-5 px-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-start sm:items-center gap-3 text-left">
          <div className="bg-purple-900/10 p-2.5 rounded-lg border border-purple-900/20 text-[#A855F7] shrink-0">
            <Settings className="w-7 h-7 text-purple-500 animate-[spin_12s_linear_infinite]" style={{ backgroundColor: '#4b3a15' }} />
          </div>
          <div>
            <h1 className="font-sans text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>Painel Central</span>
              <span className="text-base text-gray-500 font-normal">/ {adminTab.toUpperCase()}</span>
            </h1>
            <p className="text-[11px] text-gray-450 mt-0.5">Módulo de moderação, editor de obras e concessor de Premium Club.</p>
          </div>
        </div>

        {/* Create Content dropdown button */}
        <div className="relative w-full sm:w-auto">
          <button 
            onClick={() => setIsCreateDropdownOpen(!isCreateDropdownOpen)}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-white hover:bg-white/90 text-gray-950 font-bold px-4 py-2 rounded text-xs transition duration-150 cursor-pointer select-none shadow-sm border border-gray-300"
          >
            <span>Create Content</span>
            <span className="text-[9px]">▼</span>
          </button>
          {isCreateDropdownOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-[#161820] border border-[#2D3139] rounded-lg shadow-2xl py-1 z-50 text-left">
              <button 
                onClick={() => { onAddBook(); setIsCreateDropdownOpen(false); }}
                className="w-full text-left px-4 py-2.5 text-xs hover:bg-purple-900/50 hover:text-white text-gray-300 transition-all font-sans font-bold"
              >
                + Escrever Nova Obra
              </button>
              <button 
                onClick={() => { setAdminTab('notifications'); setIsCreateDropdownOpen(false); }}
                className="w-full text-left px-4 py-2.5 text-xs hover:bg-purple-900/50 hover:text-white text-gray-300 transition-all font-sans font-bold"
              >
                + Comunicar Portal (Broadcast)
              </button>
              <button 
                onClick={() => { setAdminTab('platform_settings'); setIsCreateDropdownOpen(false); }}
                className="w-full text-left px-4 py-2.5 text-xs hover:bg-purple-900/50 hover:text-white text-gray-300 transition-all font-sans font-bold"
              >
                + Ajustar Banner Geral
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. LIGHT GREY STRIATION PATH */}
      <div className="bg-[#E4E4E7] py-2 px-8 text-xs text-gray-700 font-sans font-semibold border-b border-gray-300 text-left shadow-sm">
        <span>Dashboard / {adminTab.charAt(0).toUpperCase() + adminTab.slice(1)}</span>
      </div>

      {/* 4. MAIN DUAL COLUMN STRUCTURAL ALIGNMENT */}
      <div className="w-full max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6 p-6">
        
        {/* LEFT COLUMN: SIDEBAR */}
        <div className="space-y-6">
          <div className="bg-[#12141C] border border-[#2D3139]/70 rounded-lg shadow-md overflow-hidden text-left font-sans select-none">
            {isAdmin && (
              <button 
                onClick={() => { setAdminTab('dashboard'); }}
                className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left border-b border-[#2D3139]/50 ${adminTab === 'dashboard' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-300'}`}
              >
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4" />
                  <span>Dashboard</span>
                </div>
              </button>
            )}

            <button 
              onClick={() => { setAdminTab('works'); }}
              className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left border-b border-[#2D3139]/50 ${adminTab === 'works' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-355'}`}
            >
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-400" style={{ backgroundColor: '#4b3a15' }} />
                <span>{isAdmin ? 'Obras (Páginas)' : 'Minhas histórias / Obras'}</span>
              </div>
              <span className="bg-[#161822] text-purple-300 text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border border-purple-500/20">{myBooks.length}</span>
            </button>

            {isAdmin && (
              <>
                <button 
                  onClick={() => { setAdminTab('notifications'); }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left border-b border-[#2D3139]/50 ${adminTab === 'notifications' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-355'}`}
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-purple-400" />
                    <span>Posts (Comunicados)</span>
                  </div>
                  <span className="bg-[#161822] text-purple-300 text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border border-purple-500/20">{notifications.length}</span>
                </button>

                <button 
                  onClick={() => { setAdminTab('users'); }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left border-b border-[#2D3139]/50 ${adminTab === 'users' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-355'}`}
                >
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-purple-400" />
                    <span>Usuários (CRM)</span>
                  </div>
                  <span className="bg-[#161822] text-purple-300 text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border border-purple-500/20">{profiles.length}</span>
                </button>

                <button 
                  onClick={() => { setAdminTab('comments'); }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left border-b border-[#2D3139]/50 ${adminTab === 'comments' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-355'}`}
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-purple-400" />
                    <span>Comentários</span>
                  </div>
                  <span className="bg-[#161822] text-purple-300 text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border border-purple-500/20">{comments.length}</span>
                </button>

                <button 
                  onClick={() => { setAdminTab('platform_settings'); }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold transition-all text-left ${adminTab === 'platform_settings' ? 'bg-[#050037] text-white' : 'hover:bg-white/5 text-gray-355'}`}
                >
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-purple-400" />
                    <span>Ajustes</span>
                  </div>
                </button>
              </>
            )}
          </div>

          {/* Core System stats of disk usage & bandwidth as in captured mock - Admin Only */}
          {isAdmin && (
            <div className="bg-[#12141C] border border-[#2D3139]/70 rounded-lg p-4 font-sans text-left shadow-md">
              <h4 className="text-[10px] font-bold tracking-wider uppercase mb-3 text-gray-400">Recursos do Servidor</h4>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-200 mb-1">
                    <span>Disk Space Used</span>
                    <span>62%</span>
                  </div>
                  <div className="w-full bg-[#0E1015] rounded-full h-3.5 overflow-hidden border border-[#2D3139]/50">
                    <div className="bg-[#050037] h-full rounded-full transition-all duration-500" style={{ width: '62%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-200 mb-1">
                    <span>Bandwidth Used</span>
                    <span>37%</span>
                  </div>
                  <div className="w-full bg-[#0E1015] rounded-full h-3.5 overflow-hidden border border-[#2D3139]/50">
                    <div className="bg-[#050037] h-full rounded-full transition-all duration-500" style={{ width: '37%' }}></div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: CONTENT RENDERER */}
        <div className="md:col-span-3 space-y-6">
          {actionSuccess && (
            <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl p-4 flex items-center gap-2.5 text-xs animate-bounce select-none">
              <Check className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {/* NEW DASHBOARD TAB OVERVIEW */}
          {adminTab === 'dashboard' && isAdminUser && (
            <div className="space-y-6 animate-fade-in text-left">
              {/* WEBSITE OVERVIEW BLOCK */}
              <div className="bg-[#12141C] border border-[#2D3139]/70 rounded-lg shadow-lg overflow-hidden font-sans">
                <div className="bg-[#050037] text-white font-bold py-2.5 px-4 text-xs tracking-wider uppercase border-b border-purple-950 flex items-center justify-between">
                  <span>Website Overview</span>
                  <span className="text-[9px] bg-purple-950/80 px-2 py-0.5 rounded font-mono font-bold tracking-widest text-[#CBB26A]">Live Sync</span>
                </div>
                
                <div className="p-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#0B0D12] border border-[#2D3139]/40 p-4 rounded-lg flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Users className="w-5 h-5 text-purple-400" />
                      <span className="text-xl font-extrabold font-sans text-white">{profiles.length || 203}</span>
                    </div>
                    <span className="text-gray-400 text-[9px] font-bold uppercase tracking-wider">Leitores</span>
                  </div>

                  <div className="bg-[#0B0D12] border border-[#2D3139]/40 p-4 rounded-lg flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-2 mb-1.5">
                      <BookOpen className="w-5 h-5 text-purple-400" />
                      <span className="text-xl font-extrabold font-sans text-white">{books.length || 12}</span>
                    </div>
                    <span className="text-gray-400 text-[9px] font-bold uppercase tracking-wider">Obras</span>
                  </div>

                  <div className="bg-[#0B0D12] border border-[#2D3139]/40 p-4 rounded-lg flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Megaphone className="w-5 h-5 text-purple-400" />
                      <span className="text-xl font-extrabold font-sans text-white">{notifications.length || 33}</span>
                    </div>
                    <span className="text-gray-400 text-[9px] font-bold uppercase tracking-wider">Posts</span>
                  </div>

                  <div className="bg-[#0B0D12] border border-[#2D3139]/40 p-4 rounded-lg flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-2 mb-1.5">
                      <BarChart2 className="w-5 h-5 text-purple-400" />
                      <span className="text-xl font-extrabold font-sans text-white">{(12334 + comments.length).toLocaleString('pt-BR')}</span>
                    </div>
                    <span className="text-gray-400 text-[9px] font-bold uppercase tracking-wider">Visitas</span>
                  </div>
                </div>
              </div>

              {/* LATEST USERS GRAPH TABLE */}
              <div className="bg-[#12141C] border border-[#2D3139]/70 rounded-lg shadow-lg overflow-hidden">
                <div className="bg-gray-900 border-b border-[#2D3139]/60 text-gray-200 font-bold py-2.5 px-4 text-xs tracking-wider uppercase">
                  Latest Users (Últimos Leitores)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#0E1015] border-b border-[#2D3139]/50 uppercase text-[9px] font-bold text-gray-400">
                        <th className="py-2.5 px-4">Nome</th>
                        <th className="py-2.5 px-4">Email</th>
                        <th className="py-2.5 px-4">Clube Premium</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2D3139]/30 text-gray-300">
                      {profiles.slice(0, 5).map((p, idx) => (
                        <tr key={p.id || idx} className="hover:bg-white/5 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-white">{p.displayName || 'Anon Leitor'}</td>
                          <td className="py-2.5 px-4 text-gray-400 font-mono text-[11px]">{p.email || 'N/A'}</td>
                          <td className="py-2.5 px-4">
                            <span className="bg-purple-950/40 text-purple-300 text-[9px] font-bold px-2 py-0.5 rounded border border-purple-500/20 uppercase tracking-wider">
                              {p.subscriptionPlan ? p.subscriptionPlan : 'Free'}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {profiles.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-5 text-center text-gray-500">Iniciando perfis do Firestore...</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RECENT FEEDBACK CHANNELS */}
              <div className="bg-[#12141C] border border-[#2D3139]/70 rounded-lg p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#CBB26A] mb-3 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#CBB26A]" />
                  <span>Moderação de Comentários Mais Recentes</span>
                </h4>
                <div className="space-y-2.5">
                  {comments.slice(0, 3).map((comment, i) => (
                    <div key={comment.id || i} className="bg-[#0B0D12] border border-[#2D3139]/40 p-3 rounded flex items-center justify-between gap-3 text-xs text-gray-300">
                      <div>
                        <span className="text-[10px] text-gray-400 font-bold block">{comment.userName || 'Leitor Anon'}</span>
                        <p className="text-gray-100 mt-0.5">{comment.content}</p>
                      </div>
                      <button 
                        onClick={() => { setAdminTab('comments'); }}
                        className="text-purple-400 text-[10px] font-bold hover:underline shrink-0"
                      >
                        Ir para Moderação →
                      </button>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className="text-xs text-gray-500">Nenhum comentário detectado.</p>
                  )}
                </div>
              </div>
            </div>
          )}


      {/* TAB 4: PLATFORM ANALYTICS */}
      {((viewMode === 'unified') || (adminTab === 'analytics')) && isAdminUser && (
        <section className="space-y-6 pt-6 mt-6 border-t border-[#2D3139]/40 scroll-mt-6" id="unified-analytics">
          <div className="bg-[#13151C] border border-[#2D3139] p-6 rounded-xl">
            <h3 className="font-serif text-lg font-bold text-white mb-4 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-[#CBB26A]" />
              <span>Métricas do Acervo</span>
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#0F1115] p-4 rounded-lg border border-[#2D3139]">
                <span className="text-gray-400 text-xs block mb-1">Total de Obras</span>
                <span className="text-2xl font-bold text-[#CBB26A]">{books.length}</span>
              </div>
              <div className="bg-[#0F1115] p-4 rounded-lg border border-[#2D3139]">
                <span className="text-gray-400 text-xs block mb-1">Total de Views</span>
                <span className="text-2xl font-bold text-[#CBB26A]">{books.reduce((sum, b) => sum + (b.viewsCount || 0), 0)}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: GLOBAL COMMENT MODERATION */}
      {((viewMode === 'unified') || (adminTab === 'comments')) && isAdminUser && (
        <section className="space-y-6 pt-6 mt-6 border-t border-[#2D3139]/40 scroll-mt-6" id="unified-comments">
          <div className="bg-[#13151C] border border-[#2D3139] p-6 rounded-xl">
            <h3 className="font-serif text-lg font-bold text-white mb-4 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-rose-400" />
              <span>Moderação de Comentários</span>
            </h3>
            {loadingComments ? (
              <p className="text-sm text-gray-400">Carregando comentários...</p>
            ) : (
              <div className="space-y-3">
                {comments.map(comment => (
                  <div key={comment.id} className="flex justify-between items-center bg-[#0F1115] p-4 rounded-lg border border-[#2D3139]">
                    <div className="flex-1">
                      <p className="text-xs text-white font-bold">{comment.userName}</p>
                      <p className="text-xs text-gray-300 mt-1">{comment.content}</p>
                    </div>
                    <button
                      onClick={() => handlePurgeComment(comment.id)}
                      className="text-red-400 hover:text-red-300 ml-4"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 6: PLATFORM SETTINGS */}
      {((viewMode === 'unified') || (adminTab === 'platform_settings')) && isAdminUser && (
        <section className="space-y-6 pt-6 mt-6 border-t border-[#2D3139]/40 scroll-mt-6" id="unified-platform_settings">
          <div className="bg-[#13151C] border border-[#2D3139] p-6 rounded-xl">
            <h3 className="font-serif text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#CBB26A]" />
              <span>Configurações do Portal</span>
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 block mb-2">Banner de Anúncio Global</label>
                <input
                  type="text"
                  value={bannerInputText}
                  onChange={(e) => {
                    setBannerInputText(e.target.value);
                    localStorage.setItem('readerbook_global_banner', e.target.value);
                  }}
                  className="w-full bg-[#0F1115] border border-[#2D3139] p-3 rounded-lg text-sm text-white"
                  placeholder="Texto do banner de aviso..."
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 1: USER'S LITERARY WORKS & GLOBAL MODERATION */}
      {((viewMode === 'unified') || (adminTab === 'works')) && (
        <div id="unified-works" className={`scroll-mt-6 ${viewMode === 'unified' ? "pt-6 mt-6 border-t border-[#2D3139]/40" : ""}`}>
          {viewMode === 'unified' && (
            <div className="flex items-center gap-2 mb-4 text-left">
              <BookOpen className="w-5 h-5 text-[#CBB26A]" />
              <h3 className="font-serif text-lg font-bold text-white m-0">Biblioteca & Obras Literárias</h3>
            </div>
          )}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8" id="admin-stats-bento">
            <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl flex items-center justify-between shadow-md">
              <div>
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">
                  {filterAllBooksActive ? "Total de Obras (Portal)" : "Minhas Obras"}
                </span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">
                  {filterAllBooksActive ? books.length : bookCount}
                </span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <FolderOpen className="w-4.5 h-4.5" />
              </div>
            </div>

            <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl flex items-center justify-between shadow-md">
              <div>
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">
                  Total de Capítulos escriturados
                </span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">
                  {filterAllBooksActive ? books.reduce((sum, b) => sum + (b.chapters?.length || 0), 0) : chapterCount}
                </span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <BookOpen className="w-4.5 h-4.5 animate-pulse" />
              </div>
            </div>

            <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl flex items-center justify-between shadow-md font-sans">
              <div>
                <span className="text-[10px] tracking-wider uppercase font-bold text-gray-400 block mb-1 font-sans">
                  Leituras Totais Registradas
                </span>
                <span className="font-['Verdana'] text-[20px] font-extrabold text-[#CBB26A] leading-tight">
                  {(filterAllBooksActive 
                    ? books.reduce((sum, b) => sum + (b.viewsCount || 0), 0) 
                    : myBooks.reduce((sum, b) => sum + (b.viewsCount || 0), 0)
                  ).toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="h-11 w-11 bg-[#0F1115] rounded-xl flex items-center justify-center text-[#CBB26A] border border-[#2D3139]/40">
                <Eye className="w-4.5 h-4.5" />
              </div>
            </div>
          </section>

          {/* GLOBAL MODERATION MODE CONTROLLER FOR SUPERADMIN */}
          {isAdminUser && (
            <div className="mb-6 p-4 bg-yellow-950/20 border border-[#CBB26A]/30 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4" id="global-moderator-toggle-bar">
              <div className="flex items-center gap-3">
                <div className="bg-[#CBB26A]/20 p-2.5 rounded-lg border border-[#CBB26A]/40 shrink-0">
                  <Shield className="w-5 h-5 text-[#CBB26A]" />
                </div>
                <div>
                  <h4 className="font-serif font-bold text-sm text-white flex items-center gap-2">
                    Super-Herói Moderador Ativado
                  </h4>
                  <p className="text-xs text-gray-400 mt-0.5 font-sans">Alternar o escopo de visualização para moderar, gerenciar e editar TODAS as histórias criadas por outros escritores no banco de dados.</p>
                </div>
              </div>

              <button
                onClick={() => setFilterAllBooksActive(!filterAllBooksActive)}
                className={`py-2 px-5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border font-sans ${
                  filterAllBooksActive 
                    ? 'bg-[#CBB26A] text-[#0A0B0D] border-[#CBB26A]' 
                    : 'bg-transparent border-[#2D3139] text-gray-300 hover:bg-white/5'
                }`}
              >
                {filterAllBooksActive ? <CheckCircle className="w-3.5 h-3.5" /> : <Activity className="w-3.5 h-3.5" />}
                <span>{filterAllBooksActive ? "Visualizando ACERVO GLOBAL" : "Visualizar APENAS MEUS LIVROS"}</span>
              </button>
            </div>
          )}

          <div className="border border-[#2D3139] bg-[#0F1115] rounded-xl overflow-hidden p-4 sm:p-6 mb-8 shadow-inner">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
              <h3 className="font-serif text-md font-bold text-white flex items-center gap-2 m-0">
                <span>{filterAllBooksActive ? "Acervo Global Moderado" : "Minhas Obras"}</span>
                <span className="text-[10px] uppercase font-sans tracking-widest bg-yellow-950/40 text-[#CBB26A] border border-yellow-800/40 px-2 py-0.5 rounded">
                  {filterAllBooksActive ? "Moderador Ativo" : "Privado e Público"}
                </span>
              </h3>
              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="Buscar obra pelo título ou autor..."
                  value={searchBooksQuery}
                  onChange={(e) => setSearchBooksQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-[#12141C] border border-[#2D3139] text-xs text-white rounded-xl focus:border-[#CBB26A] focus:ring-1 focus:ring-[#CBB26A] outline-none"
                />
              </div>
            </div>

            {filteredAdminBooks.length > 0 ? (
              <div className="flex flex-col gap-4" id="admin-books-collection-rows">
                {filteredAdminBooks.map((b) => {
                  const isPluralPublic = b.isPublic !== false;
                  const hasHighlight = !!b.isFeatured;

                  return (
                    <div
                      key={b.id}
                      className="bg-[#13151C] border border-[#2D3139] hover:border-[#CBB26A]/40 p-4 rounded-xl flex flex-col md:flex-row gap-5 items-center justify-between transition-all font-sans"
                      id={`book-row-config-${b.id}`}
                    >
                      <div 
                        onClick={() => onSelectBook(b.id)}
                        className="flex items-center gap-4 w-full md:w-auto cursor-pointer"
                      >
                        <div className="shrink-0">
                          <BookCover book={b} size="sm" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-serif font-bold text-base text-white group-hover:text-[#CBB26A] truncate">
                              {b.title}
                            </h4>
                            {hasHighlight && (
                              <span className="flex items-center gap-0.5 bg-[#CBB26A]/10 text-[#CBB26A] border border-[#CBB26A]/40 text-[9px] font-bold px-2 py-0.5 rounded">
                                <Star className="w-2.5 h-2.5 fill-current text-[#CBB26A]" /> DESTAQUE ATIVO
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#A0AEC0] mt-1.5 font-sans">
                            <span className="font-bold text-[#CBB26A] capitalize">{b.genre || 'Poesia'}</span>
                            <span>•</span>
                            <span>{b.chapters?.length || 0} capítulos</span>
                            <span>•</span>
                            {isPluralPublic ? (
                              <span className="flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-800/20">
                                <Globe className="w-3 h-3" /> Público / Publicado
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-amber-400 font-semibold bg-amber-950/20 px-2 py-0.5 rounded border border-amber-800/10">
                                <Lock className="w-3 h-3" /> Privado / Rascunho
                              </span>
                            )}
                            {b.creatorName && (
                              <>
                                <span>•</span>
                                <span className="bg-[#111] px-1.5 py-0.5 rounded text-gray-300 font-mono text-[9px]">Autor: {b.creatorName}</span>
                              </>
                            )}
                            <span>•</span>
                            <span className="text-gray-400 flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" /> {b.viewsCount || 0}
                            </span>
                            <span>•</span>
                            <span className="text-gray-400 flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-red-500/80" /> {b.likesCount || 0}
                            </span>
                          </div>

                          {b.description && (
                            <p className="text-xs text-[#A0AEC0]/85 mt-2 line-clamp-2 max-w-xl italic font-sans dark:text-gray-400">
                              {b.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end border-t border-[#2D3139]/30 pt-4 md:border-none md:pt-0 shrink-0 select-none">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePublish(b.id, !isPluralPublic);
                          }}
                          className={`flex items-center gap-1.5 py-1.5 px-3 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                            isPluralPublic
                              ? 'border-amber-900/40 text-amber-300 hover:bg-amber-900/10'
                              : 'border-emerald-900/40 text-emerald-400 hover:bg-emerald-900/15'
                          }`}
                          title={isPluralPublic ? "Mudar para Privado (Rascunho)" : "Publicar obra no acervo geral"}
                        >
                          {isPluralPublic ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                          <span>{isPluralPublic ? 'Privatizar' : 'Publicar'}</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPromoteClick(b);
                          }}
                          className="flex items-center gap-1 bg-gradient-to-r from-[#CBB26A]/20 to-[#B69A56]/20 border border-[#CBB26A]/50 hover:from-[#CBB26A]/30 hover:to-[#B69A56]/30 text-[#CBB26A] py-1.5 px-3 rounded text-[11px] font-bold transition-all cursor-pointer shadow-sm"
                          title="Promover para Destaque da Semana"
                        >
                          <Star className="w-3 h-3 text-[#CBB26A]" />
                          <span>Destacar</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBook(b.id);
                          }}
                          className="flex items-center gap-1 py-1.5 px-3 rounded text-[11px] font-semibold border border-[#2D3139] hover:bg-[#0F1115] text-[#E2E8F0] transition-all cursor-pointer"
                        >
                          <Eye className="w-3 h-3 text-gray-400" />
                          <span>Ver</span>
                        </button>
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddChapter(b.id);
                          }}
                          className="flex items-center gap-1 py-1.5 px-3 rounded text-[11px] bg-gradient-to-b from-[#CBB26A] to-[#B69A56] text-[#0A0B0D] font-bold transition-all cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Escrever</span>
                        </button>
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditBook(b);
                          }}
                          className="p-1.5 border border-[#2D3139] hover:bg-[#0F1115] text-[#CBB26A] rounded transition cursor-pointer"
                          title="Editar metadados ou preço do livro"
                        >
                          <Edit className="w-3 h-3 font-semibold" />
                        </button>
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteBook(b.id);
                          }}
                          className="p-1.5 border border-[#2D3139] hover:bg-red-950/45 text-red-400 rounded transition cursor-pointer"
                          title="Apagar esta obra"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16 border border-dashed border-[#2D3139] rounded-xl bg-[#13151C]">
                <FolderOpen className="w-12 h-12 text-[#CBB26A] opacity-50 mx-auto mb-3" />
                <p className="text-gray-400 text-sm font-sans">Sua biblioteca particular ainda está vazia.</p>
                <button
                  onClick={onAddBook}
                  className="mt-4 inline-flex items-center gap-2 bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] py-2 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Escrever Meu Primeiro Livro</span>
                </button>
              </div>
            )}
          </div>

          <section className="p-5 border border-[#2D3139] rounded-xl bg-[#13151C]/60 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="max-w-xl">
              <h4 className="font-serif font-bold text-white text-base">
                Salvaguarda de Livros e Capítulos
              </h4>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                Sua conta de usuário no Reader Book mantém todas as suas obras seguras na nuvem do Firebase Firestore. Caso queira extrair rascunhos para leitura offline ou migrar dados entre contas, você pode exportar ou restaurar backups em formato JSON de modo descomplicado.
              </p>
            </div>
            <div className="flex gap-2 shrink-0 justify-start select-none w-full md:w-auto">
              <button
                onClick={onExport}
                className="flex-1 md:flex-none flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg border border-[#CBB26A] hover:bg-[#CBB26A]/10 text-[#CBB26A] font-bold text-xs cursor-pointer transition-colors"
              >
                <span>Salvar Backup</span>
              </button>
              <button
                onClick={onImport}
                className="flex-1 md:flex-none flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg border border-[#2D3139] hover:bg-[#20222B] text-gray-400 hover:text-white font-bold text-xs cursor-pointer transition-colors"
              >
                <span>Restaurar</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: SYSTEM ADMIN USER MANAGEMENT & PREMIUM ACTIVATIONS */}
      {((viewMode === 'unified') || (adminTab === 'users')) && isAdminUser && (
        <section className={`space-y-6 scroll-mt-6 ${viewMode === 'unified' ? "pt-6 mt-6 border-t border-[#2D3139]/40" : ""}`} id="unified-users">
          {viewMode === 'unified' && (
            <div className="flex items-center gap-2 pt-2 text-left">
              <Shield className="w-5 h-5 text-[#CBB26A]" />
              <h3 className="font-serif text-lg font-bold text-white m-0">CRM Premium & Membros do Clube</h3>
            </div>
          )}
          {/* ROOT ADMIN CONTROLLER HERO */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-yellow-950/40 to-slate-900 border border-[#CBB26A]/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="p-1 rounded bg-[#CBB26A] text-[#0A0B0D]">
                  <Shield className="w-4 h-4" />
                </span>
                <span className="font-sans font-bold text-xs tracking-wider text-[#CBB26A] uppercase">Administrador: xandyomg@outlook.com.br</span>
              </div>
              <h3 className="font-serif text-lg font-bold text-white">Privilégios Administrativos Disponibilizados</h3>
              <p className="text-[11px] text-[#A0AEC0] leading-relaxed mt-1">
                Como proprietário do portal literário, você pode conceder ou anular instantaneamente privilégios Premium, adicionar saldos nas carteiras digitais de qualquer leitor, e conceder boosts promocionais de exibição.
              </p>
            </div>
            <button
              onClick={handleGrantSelfPremium}
              className="w-full md:w-auto bg-[#CBB26A] hover:bg-[#b59e5e] text-[#0A0B0D] font-bold text-xs py-2 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-glow hover:scale-[1.02] cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-black" />
              <span>Dar Diamante Vitalício a Mim Mesmo</span>
            </button>
          </div>

          {/* SEARCH & FILTERS ROW */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Filtrar por e-mail, nome de exibição ou ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#12141C] border border-[#2D3139] text-xs text-white rounded-xl focus:border-[#CBB26A] focus:ring-1 focus:ring-[#CBB26A] outline-none"
              />
            </div>
            
            <button
              onClick={loadAllProfiles}
              disabled={loadingProfiles}
              className="w-full sm:w-auto py-2 px-4 bg-[#1C1E26] hover:bg-[#252833] border border-[#2D3139]/70 rounded-xl text-xs font-semibold text-stone-200 transition-all cursor-pointer flex items-center justify-center gap-1"
            >
              <span>{loadingProfiles ? 'Sincronizando...' : 'Atualizar Lista'}</span>
            </button>
          </div>

          {profilesError && (
            <div className="p-4 bg-red-950/20 border border-red-500/20 text-red-200 text-xs rounded-xl">
              {profilesError}
            </div>
          )}

          {/* USER PROFILES LIST CARDS */}
          {loadingProfiles ? (
            <div className="text-center py-16">
              <div className="w-7 h-7 border-2 border-[#CBB26A] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-xs text-gray-400">Varrendo tabelas de perfis no Cloud Firestore...</p>
            </div>
          ) : filteredProfiles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProfiles.map((p) => {
                const isUserAdmin = p.email?.toLowerCase() === 'xandyomg@outlook.com.br';
                const hasPlan = !!p.subscriptionPlan;
                
                return (
                  <div 
                    key={p.id}
                    className="bg-[#12141C] border border-[#2D3139]/80 rounded-2xl p-4 flex flex-col justify-between hover:border-[#CBB26A]/30 transition-all shadow"
                  >
                    <div className="space-y-3">
                      {/* User title headers */}
                      <div className="flex items-start justify-between gap-2 border-b border-[#2D3139]/30 pb-2.5">
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-sm text-white truncate max-w-[200px]">
                            {p.displayName || 'Usuário Sem Nome'}
                          </p>
                          <p className="text-[10px] text-gray-500 font-mono select-all truncate max-w-[190px]">
                            {p.email || 'E-mail não registrado'}
                          </p>
                          <p className="text-[9px] text-gray-600 font-mono mt-0.5 truncate max-w-[190px]">
                            ID: {p.id}
                          </p>
                        </div>

                        {/* Badges indicators */}
                        <div className="flex flex-col items-end gap-1">
                          {isUserAdmin && (
                            <span className="bg-red-500/10 text-red-400 text-[8px] font-bold px-1.5 py-0.5 rounded border border-red-500/20 uppercase tracking-widest leading-none">
                              Super Admin
                            </span>
                          )}
                          
                          {hasPlan ? (
                            <span className={`text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded leading-none ${
                              p.subscriptionPlan === 'silver' ? 'bg-slate-700 text-slate-200' :
                              p.subscriptionPlan === 'bronze' ? 'bg-amber-800 text-amber-200' :
                              p.subscriptionPlan === 'diamond' ? 'bg-[#CBB26A] text-black shadow-glow' :
                              'bg-rose-600 text-white animate-pulse'
                            }`}>
                              Clube {p.subscriptionPlan}
                            </span>
                          ) : (
                            <span className="bg-gray-800 text-gray-400 text-[8px] px-1.5 py-0.5 rounded leading-none">
                              Leitor Standard
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Financial status bento details inside card */}
                      <div className="grid grid-cols-3 gap-2 bg-[#0B0D12] p-2.5 rounded-xl border border-[#2D3139]/30 text-center font-mono select-none">
                        <div>
                          <span className="text-[8px] text-gray-500 block">CARTEIRA</span>
                          <span className="text-xs text-[#E2E8F0] font-bold">R$ {p.walletBalance?.toFixed(2) || '0.00'}</span>
                        </div>
                        <div>
                          <span className="text-[8px] text-gray-500 block font-sans">IMPULSOS</span>
                          <span className="text-xs text-[#CBB26A] font-bold flex items-center justify-center gap-0.5">
                            <Zap className="w-2.5 h-2.5 fill-current" />
                            <span>{p.availableBoostsCount || 0}</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[8px] text-gray-500 block font-sans">VENCIMENTO</span>
                          <span className="text-[9px] text-stone-300 font-bold block truncate max-w-full">
                            {formatDateBR(p.subscriptionExpiresAt)}
                          </span>
                        </div>
                      </div>

                      {/* Display Custom badges if active */}
                      {p.customBadge && (
                        <div className="flex items-center gap-1 px-2.5 py-1 bg-[#CBB26A]/5 rounded-lg border border-[#CBB26A]/20 text-[9px] text-[#CBB26A] font-medium leading-tight">
                          <Award className="w-3.5 h-3.5 text-[#CBB26A] shrink-0" />
                          <span>Distintivo Ativo: <span className="font-extrabold uppercase font-mono">{p.customBadge}</span></span>
                        </div>
                      )}
                    </div>

                    {/* Quick Trigger button */}
                    <div className="mt-4 pt-3.5 border-t border-[#2D3139]/40 flex gap-2">
                      <button
                        onClick={() => openEditModal(p)}
                        className="w-full bg-[#1F222B] hover:bg-[#CBB26A]/20 hover:text-[#CBB26A] border border-[#2D3139] text-xs font-bold py-1.5 px-3 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Conceder Premium / Ajustar Controles</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-20 border border-dashed border-[#2D3139] rounded-2xl bg-[#12141C]">
              <Users className="w-12 h-12 text-gray-500 mx-auto mb-3" />
              <p className="text-sm text-gray-400">Nenhum leitor registrado foi encontrado correspondente aos seus critérios.</p>
              <button
                onClick={loadAllProfiles}
                className="mt-4 py-2 px-4 bg-[#CBB26A] text-[#0A0B0D] font-bold rounded-lg text-xs hover:brightness-110"
              >
                Atualizar banco de dados
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: BROADCAST NOTIFICATIONS AND ANNOUNCEMENTS UPDATES */}
      {((viewMode === 'unified') || (adminTab === 'notifications')) && isAdminUser && (
        <section className={`space-y-6 text-left animate-fade-in scroll-mt-6 ${viewMode === 'unified' ? "pt-6 mt-6 border-t border-[#2D3139]/40" : ""}`} id="unified-notifications">
          {viewMode === 'unified' && (
            <div className="flex items-center gap-2 pt-2 text-left">
              <Megaphone className="w-5 h-5 text-[#CBB26A]" />
              <h3 className="font-serif text-lg font-bold text-white m-0">Broadcast de Notificações</h3>
            </div>
          )}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-[#CBB26A]/10 to-transparent border border-[#CBB26A]/25">
            <h3 className="font-serif text-lg font-bold text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#CBB26A]" />
              <span>Broadcast de Notificações e Comunicados</span>
            </h3>
            <p className="text-xs text-gray-400 mt-1">
              Envie comunicados gerais, novidades técnicas, promoções ou anúncios. Todos os leitores conectados ao portal receberão as notificações na aba de notificações do perfil.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Form Column */}
            <div className="lg:col-span-5 bg-[#0F1115] border border-[#2D3139]/80 p-5 rounded-2xl space-y-4">
              <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-[#CBB26A]">Nova Atualização</h4>
              
              <div className="space-y-1.5">
                <label className="block text-gray-300 font-bold text-[10px] uppercase tracking-wider">Título do Comunicado</label>
                <input 
                  type="text" 
                  placeholder="Ex: Recursos de Áudio Lançados! 🎙️" 
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full bg-[#14161F] border border-[#2D3139] p-3 rounded-xl text-xs text-white outline-none focus:border-[#CBB26A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-300 font-bold text-[10px] uppercase tracking-wider">Conteúdo da Notificação</label>
                <textarea 
                  rows={6}
                  placeholder="Descreva as atualizações em detalhes para os leitores..." 
                  value={notifContent}
                  onChange={(e) => setNotifContent(e.target.value)}
                  className="w-full bg-[#14161F] border border-[#2D3139] p-3 rounded-xl text-xs text-white outline-none focus:border-[#CBB26A] resize-none font-sans leading-relaxed"
                />
              </div>

              <button
                onClick={async () => {
                  if (!notifTitle.trim() || !notifContent.trim()) {
                    alert("Por favor, preencha o título e o conteúdo do comunicado.");
                    return;
                  }
                  setIsSendingNotif(true);
                  try {
                    if (onSendNotification) {
                      await onSendNotification(notifTitle, notifContent);
                      setNotifTitle('');
                      setNotifContent('');
                      showFeedback('Notificação transmitida com sucesso para todos os usuários!');
                    }
                  } catch (err) {
                    console.error(err);
                    alert("Erro ao enviar notificação.");
                  } finally {
                    setIsSendingNotif(false);
                  }
                }}
                disabled={isSendingNotif}
                className="w-full py-2.5 bg-[#CBB26A] hover:bg-[#b59e5e] disabled:bg-[#CBB26A]/40 text-[#0A0B0D] font-bold rounded-xl text-xs cursor-pointer transition-all flex items-center justify-center gap-2"
              >
                {isSendingNotif ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-[#0A0B0D] border-t-transparent rounded-full animate-spin"></span>
                    <span>Transmitindo...</span>
                  </>
                ) : (
                  <>
                    <Megaphone className="w-4 h-4" />
                    <span>Disparar Comunicado</span>
                  </>
                )}
              </button>
            </div>

            {/* List Column */}
            <div className="lg:col-span-7 bg-[#0F1115] border border-[#2D3139]/80 p-5 rounded-2xl flex flex-col">
              <h4 className="font-serif text-sm font-bold text-white uppercase tracking-wider text-gray-400 mb-4 flex items-center justify-between">
                <span>Histórico de Envios</span>
                <span className="text-[10px] bg-[#1C1F2E] text-[#CBB26A] font-mono font-bold px-2.5 py-0.5 rounded border border-gray-800/40">
                  {notifications?.length || 0} enviados
                </span>
              </h4>

              {(!notifications || notifications.length === 0) ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16 text-center border border-dashed border-[#2D3139] rounded-xl bg-[#0A0B0D]/30">
                  <Megaphone className="w-8 h-8 text-gray-650 mb-2" />
                  <p className="text-xs text-gray-500 font-sans">Nenhum comunicado enviado até o momento.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                  {notifications.map((notif) => (
                    <div 
                      key={notif.id}
                      className="p-3.5 rounded-xl border border-[#1E212B] bg-[#12141C] flex justify-between items-start gap-4 hover:border-[#CBB26A]/10 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-xs font-bold text-white truncate">{notif.title}</span>
                          <span className="text-[8.5px] text-gray-500 shrink-0 font-mono">
                            {new Date(notif.createdAt).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 line-clamp-2 leading-relaxed whitespace-pre-wrap font-sans">{notif.content}</p>
                      </div>
                      
                      {onDeleteNotification && (
                        <button
                          onClick={async () => {
                            try {
                              await onDeleteNotification(notif.id);
                              showFeedback('Notificação removida com sucesso!');
                            } catch (err) {
                              console.error(err);
                            }
                          }}
                          className="p-1.5 text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer shrink-0"
                          title="Remover comunicado"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

        </div> {/* Right column end */}
      </div> {/* Dual column grid end */}

      {/* MODAL OF USER PROFILE MODIFICATION (SETTINGS POPUP) */}
      {editingProfile && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in font-sans">
          <div className="bg-[#101217] border border-[#2D3139] rounded-2xl max-w-sm w-full p-6 text-[12px] space-y-4 shadow-2xl relative">
            <button
              onClick={() => setEditingProfile(null)}
              className="absolute top-4 right-4 p-1 hover:bg-white/5 rounded-lg text-gray-500 hover:text-white"
            >
              <X className="w-4.5 h-4.5" />
            </button>

            <div className="border-b border-[#2D3139]/60 pb-3">
              <span className="text-[10px] uppercase tracking-widest text-[#CBB26A] font-bold block mb-0.5">Gerenciador de Assinatura</span>
              <h4 className="text-white font-serif text-base font-bold truncate">{editingProfile.displayName || 'Sem nome'}</h4>
              <p className="text-[10px] text-gray-400 truncate">{editingProfile.email || 'UID: ' + editingProfile.id}</p>
            </div>

            {/* Premium Selector Tier */}
            <div className="space-y-2">
              <label className="block text-gray-300 font-bold uppercase tracking-wider text-[9px]">Ativar Plano Premium</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: null, label: 'Standard (Sem)' },
                  { id: 'bronze', label: 'Bronze' },
                  { id: 'silver', label: 'Silver' },
                  { id: 'diamond', label: 'Diamond' },
                  { id: 'ruby', label: 'Ruby' }
                ].map((tier) => (
                  <button
                    key={tier.id as any}
                    onClick={() => {
                      setEditPlan(tier.id as any);
                      setCustomBadgeName(tier.id as any);
                    }}
                    className={`p-2.5 rounded-lg border text-left flex items-center justify-between font-bold leading-none ${
                      editPlan === tier.id 
                        ? 'bg-[#CBB26A]/20 border-[#CBB26A] text-[#CBB26A]' 
                        : 'bg-[#14161F] border-[#2D3139]/80 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    <span>{tier.label}</span>
                    {editPlan === tier.id && <Check className="w-3.5 h-3.5 text-[#CBB26A]" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Expires Range */}
            {editPlan && (
              <div className="space-y-1.5 animate-fade-in">
                <label className="block text-gray-300 font-bold uppercase tracking-wider text-[9px]">Expiração da Assinatura</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: '30', label: '+30 Dias' },
                    { key: '365', label: '+1 Ano' },
                    { key: 'infinite', label: 'Vitalício' }
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      onClick={() => setEditExpiryPreset(preset.key as any)}
                      className={`py-1.5 px-2.5 rounded-lg border text-center font-bold text-[10px] ${
                        editExpiryPreset === preset.key 
                          ? 'bg-[#CBB26A]/20 border-[#CBB26A] text-[#CBB26A]' 
                          : 'bg-[#14161F] border-[#2D3139]/80 text-gray-400 hover:border-gray-500'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Badge name override */}
            <div className="space-y-1.5">
              <label className="block text-gray-300 font-bold uppercase tracking-wider text-[9px]">Conceder Crachá / Distintivo Ativo</label>
              <select
                value={customBadgeName || ''}
                onChange={(e) => setCustomBadgeName((e.target.value || null) as any)}
                className="w-full bg-[#14161F] border border-[#2D3139]/85 p-2 rounded-xl text-xs text-white outline-none focus:border-[#CBB26A]"
              >
                <option value="">Sem crachá de exibição</option>
                <option value="bronze">Bronze Badge</option>
                <option value="silver">Silver Badge</option>
                <option value="diamond">Diamond Badge</option>
                <option value="ruby">Ruby VIP Badge</option>
              </select>
            </div>

            {/* Seed Financials credits/funds and boosts */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <label className="block text-gray-300 font-bold uppercase tracking-wider text-[9px]">Adicionar Saldo (R$)</label>
                <div className="relative">
                  <DollarSign className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                  <input
                    type="number"
                    min="0"
                    placeholder="0.00"
                    value={addFundsAmount}
                    onChange={(e) => setAddFundsAmount(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#2D3139]/85 pl-7 pr-2.5 py-1.5 rounded-xl text-center text-xs text-white outline-none focus:border-[#CBB26A]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-300 font-bold uppercase tracking-wider text-[9px]">Oferecer Impulsos (Boosts)</label>
                <div className="relative">
                  <Zap className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={addBoostsAmount}
                    onChange={(e) => setAddBoostsAmount(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#2D3139]/85 pl-7 pr-2.5 py-1.5 rounded-xl text-center text-xs text-white outline-none focus:border-[#CBB26A]"
                  />
                </div>
              </div>
            </div>

            {/* Action footer */}
            <div className="flex gap-2.5 pt-3 border-t border-[#2D3139]/50 select-none">
              <button
                onClick={() => setEditingProfile(null)}
                className="flex-1 py-1.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white transition cursor-pointer font-bold duration-200"
              >
                Cancelar
              </button>
              <button
                onClick={saveProfileEdits}
                className="flex-1 py-1.5 rounded-xl bg-[#CBB26A] hover:bg-[#b59e5e] text-[#0A0B0D] font-bold transition cursor-pointer shadow-glow duration-200"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
