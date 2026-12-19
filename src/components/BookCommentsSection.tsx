import React, { useState, useEffect } from 'react';
import { Trash2, MessageSquare, Send, Award, Sparkles } from 'lucide-react';
import { BookComment, UserProfile, Book, getEffectiveBadge } from '../types';
import { 
  fetchBookCommentsFirestore, 
  createCommentFirestore, 
  deleteCommentFirestore,
  fetchUserProfileFirestore
} from '../utils/firebase';
import { PremiumBadge } from './PremiumBadge';

interface BookCommentsSectionProps {
  book: Book;
  currentUser: any;
  userProfile?: UserProfile | null;
  onLoginTrigger: () => void;
  userRole?: 'admin' | 'leitor';
  chapterIndex?: number; // Optional chapter selector
}

export default function BookCommentsSection({
  book,
  currentUser,
  userProfile,
  onLoginTrigger,
  userRole = 'leitor',
  chapterIndex,
}: BookCommentsSectionProps) {
  const [comments, setComments] = useState<BookComment[]>([]);
  const [commenterProfiles, setCommenterProfiles] = useState<Record<string, UserProfile>>({});
  const [newCommentText, setNewCommentText] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadComments = async () => {
    setLoading(true);
    try {
      const list = await fetchBookCommentsFirestore(book.id, chapterIndex);
      if (list) {
        setComments(list);
        
        // Fetch up-to-date profiles for all unique commenters
        const uniqueUserIds = Array.from(new Set(list.map(c => c.userId)));
        const profilesMap: Record<string, UserProfile> = {};
        await Promise.all(
          uniqueUserIds.map(async (uid) => {
            try {
              const uDoc = await fetchUserProfileFirestore(uid);
              if (uDoc) {
                profilesMap[uid] = uDoc;
              }
            } catch (err) {
              console.error("Erro ao carregar perfil do comentador:", uid, err);
            }
          })
        );
        setCommenterProfiles(prev => ({ ...prev, ...profilesMap }));
      }
    } catch (err) {
      console.error("Erro ao ler comentários:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComments();
  }, [book.id, chapterIndex]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onLoginTrigger();
      return;
    }

    const trimmed = newCommentText.trim();
    if (!trimmed) return;

    if (trimmed.length > 1000) {
      setErrorMsg("O comentário excede o limite de 1000 caracteres.");
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const commentId = `comment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newComment: BookComment = {
      id: commentId,
      bookId: book.id,
      userId: currentUser.uid,
      userName: userProfile?.displayName || currentUser.displayName || 'Leitor Anônimo',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    if (chapterIndex !== undefined) {
      newComment.chapterIndex = chapterIndex;
    }

    const activePhoto = userProfile?.photoURL || currentUser.photoURL;
    if (activePhoto) {
      newComment.userPhoto = activePhoto;
    }

    // Resolve the active subscriber badge based on membership duration (time-based progression)
    const activeBadge = getEffectiveBadge(userProfile);
    if (activeBadge) {
      newComment.userPlan = activeBadge;
    }
    if (userProfile?.customTitle) {
      newComment.userTitle = userProfile.customTitle;
    }

    try {
      await createCommentFirestore(newComment);
      if (currentUser && userProfile) {
        setCommenterProfiles(prev => ({
          ...prev,
          [currentUser.uid]: userProfile
        }));
      }
      setComments(prev => [...prev, newComment]);
      setNewCommentText('');
    } catch (err: any) {
      console.error("Erro ao enviar comentário:", err);
      setErrorMsg("Erro ao publicar comentário. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteCommentFirestore(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
    } catch (err) {
      console.error("Erro ao apagar comentário:", err);
      alert("Erro ao excluir comentário.");
    }
  };

  // Human-readable relative time formatting
  const formatTimeAgo = (isoStr: string) => {
    try {
      const date = new Date(isoStr);
      const diffMs = Date.now() - date.getTime();
      const diffSecs = Math.floor(diffMs / 1000);
      const diffMins = Math.floor(diffSecs / 60);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffSecs < 15) return 'agora mesmo';
      if (diffSecs < 60) return `há ${diffSecs} segundos`;
      if (diffMins < 60) return `há ${diffMins} min`;
      if (diffHours < 24) return `há ${diffHours} ${diffHours === 1 ? 'hora' : 'horas'}`;
      if (diffDays < 7) return `há ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;

      return date.toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  // Define access rights: Can delete if currentUser owns comment, owns book, or is admin
  const canDeleteComment = (cmt: BookComment) => {
    if (!currentUser) return false;
    const isOwner = cmt.userId === currentUser.uid;
    const isBookCreator = book.creatorId === currentUser.uid;
    const isAdmin = userRole === 'admin';
    const result = isAdmin || isOwner || isBookCreator;
    console.log(`canDeleteComment? commentId=${cmt.id}, result=${result}, isOwner=${isOwner}, isBookCreator=${isBookCreator}, isAdmin=${isAdmin}, uid=${currentUser.uid}`);
    return result;
  };

  return (
    <div className="bg-[#13151C] border border-[#2D3139] rounded-2xl p-6 md:p-8 mt-12 shadow-md" id="comments-addon-section">
      <div className="flex items-center gap-2 border-b border-[#2D3139]/50 pb-4 mb-6">
        <MessageSquare className="w-5 h-5 text-[#CBB26A]" />
        <h3 className="font-serif text-lg font-bold text-white font-sans">Comentários e Resenhas ({comments.length})</h3>
      </div>

      {/* Post comment form */}
      <div className="mb-8" id="comment-form-container">
        {currentUser ? (
          <form onSubmit={handleSubmitComment} className="space-y-3.5">
            <div className="flex gap-3.5">
              {/* Render the commenter's smaller Premium Star-Shield Badge if they are a subscriber */}
              {userProfile?.subscriptionPlan ? (
                <div className="shrink-0 pt-0.5 select-none hidden sm:block">
                  <PremiumBadge 
                    plan={userProfile.subscriptionPlan}
                    size="sm"
                  />
                </div>
              ) : (
                <div className="shrink-0 w-8 h-9 rounded-lg bg-neutral-800 border border-neutral-700 flex items-center justify-center text-[10px] font-black font-sans text-neutral-400 hidden sm:flex select-none">
                  {currentUser.displayName ? currentUser.displayName.slice(0, 2).toUpperCase() : 'LE'}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="text-xs text-gray-400 mb-1.5 flex flex-wrap items-center gap-1.5 font-sans">
                  <span>Comentando como</span>
                  <span className={`font-bold ${
                    userProfile?.subscriptionPlan === 'ruby' ? 'text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-red-500 to-[#E11D48] drop-shadow-[0_0_8px_rgba(225,29,72,0.25)] font-extrabold' :
                    userProfile?.subscriptionPlan === 'diamond' ? 'text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 font-bold' :
                    userProfile?.subscriptionPlan === 'silver' ? 'text-transparent bg-clip-text bg-gradient-to-r from-slate-200 via-white to-slate-400 font-bold' :
                    userProfile?.subscriptionPlan === 'bronze' ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-250 to-amber-600 font-bold' :
                    'text-white'
                  }`}>{currentUser.displayName || 'Leitor Anônimo'}</span>
                  {userProfile?.subscriptionPlan && (
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
                      userProfile.subscriptionPlan === 'bronze' ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' :
                      userProfile.subscriptionPlan === 'silver' ? 'text-slate-300 bg-slate-400/10 border-slate-400/20' :
                      userProfile.subscriptionPlan === 'diamond' ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' :
                      'text-rose-400 bg-rose-500/10 border-rose-500/10'
                    }`}>
                      Membro {userProfile.subscriptionPlan === 'bronze' ? 'Bronze' : userProfile.subscriptionPlan === 'silver' ? 'Prata' : userProfile.subscriptionPlan === 'diamond' ? 'Diamante' : 'Rubi'}
                    </span>
                  )}
                  {userProfile?.subscriptionPlan && (userProfile.subscriptionPlan === 'silver' || userProfile.subscriptionPlan === 'ruby' || userProfile.subscriptionPlan === 'diamond') && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[6px] text-[9px] font-black uppercase tracking-wider border border-teal-500/40 bg-teal-500/10 text-teal-300 shadow-[0_0_8px_rgba(20,184,166,0.25)] animate-pulse">
                      <Award className="w-2.5 h-2.5 text-teal-400" />
                      <span>Selo Super Leitor</span>
                    </span>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  maxLength={1000}
                  placeholder="Escreva sua opinião sincera ou elogios ao escritor da obra..."
                  className="w-full bg-[#0F1115] border border-[#2D3139] focus:border-[#CBB26A] focus:ring-1 focus:ring-[#CBB26A] px-4 py-3 rounded-xl text-sm font-sans text-[#E2E8F0] placeholder:text-gray-500 outline-none resize-none transition-all"
                />
              </div>
            </div>

            <div className="flex items-center justify-between font-sans">
              <span className="text-[10px] text-gray-500 font-medium">
                {1000 - newCommentText.length} caracteres restantes
              </span>
              <button
                type="submit"
                disabled={submitting || !newCommentText.trim()}
                className="flex items-center gap-1.5 py-1.5 px-4 rounded-lg bg-[#CBB26A] hover:bg-[#b89e5a] text-black font-bold text-xs shadow-md cursor-pointer transition-transform active:scale-95 disabled:opacity-40"
              >
                <Send className="w-3 h-3 text-black" />
                <span>{submitting ? 'Publicando...' : 'Comentar'}</span>
              </button>
            </div>
            {errorMsg && <p className="text-xs text-rose-400 mt-1 font-sans">{errorMsg}</p>}
          </form>
        ) : (
          <div className="p-4 bg-[#0F1115] border border-dashed border-[#2D3139] rounded-xl text-center">
            <p className="text-xs text-gray-400 mb-3.5 leading-relaxed font-sans">
              Você precisa estar autenticado para deixar um comentário nesta obra e exibir suas insígnias.
            </p>
            <button
              onClick={onLoginTrigger}
              className="py-1.5 px-4 rounded-lg bg-[#CBB26A]/10 border border-[#CBB26A]/40 text-[#CBB26A] hover:bg-[#CBB26A] hover:text-black font-bold text-xs cursor-pointer transition-all active:scale-95"
            >
              Fazer login ou Cadastro
            </button>
          </div>
        )}
      </div>

      {/* CSS Animations style tag for commenter ranks/titles */}
      <style>{`
        @keyframes shimmer-sweep {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes star-twinkle {
          0%, 100% { transform: scale(1) rotate(0deg); }
          50% { transform: scale(1.2) rotate(180deg); filter: drop-shadow(0 0 3px rgba(255,255,255,0.8)); }
        }
        .star-sparkle-spin {
          display: inline-block;
          animation: star-twinkle 3s infinite ease-in-out;
        }
        .cargo-star-badge-bronze {
          background: linear-gradient(135deg, rgba(146, 64, 14, 0.15) 0%, rgba(217, 119, 6, 0.2) 100%);
          border-color: rgba(217, 119, 6, 0.45);
          color: #fbbf24;
          box-shadow: 0 0 10px rgba(217, 119, 6, 0.2);
        }
        .cargo-star-badge-silver {
          background: linear-gradient(135deg, rgba(71, 85, 105, 0.15) 0%, rgba(148, 163, 184, 0.2) 100%);
          border-color: rgba(148, 163, 184, 0.45);
          color: #f1f5f9;
          box-shadow: 0 0 12px rgba(148, 163, 184, 0.25);
        }
        .cargo-star-badge-diamond {
          background: linear-gradient(135deg, rgba(30, 58, 138, 0.2) 0%, rgba(6, 182, 212, 0.25) 100%);
          border-color: rgba(6, 182, 212, 0.5);
          color: #22d3ee;
          box-shadow: 0 0 16px rgba(6, 182, 212, 0.4);
          animation: pulse 2.5s infinite ease-in-out;
        }
        .cargo-star-badge-ruby {
          background: linear-gradient(135deg, rgba(136, 19, 55, 0.25) 0%, rgba(244, 63, 94, 0.2) 100%);
          border-color: rgba(244, 63, 94, 0.55);
          color: #fda4af;
          box-shadow: 0 0 20px rgba(244, 63, 94, 0.55);
          animation: ruby-pulse 2s infinite ease-in-out;
        }
        @keyframes ruby-pulse {
          0%, 100% { box-shadow: 0 0 10px rgba(244, 63, 94, 0.3); }
          50% { box-shadow: 0 0 20px rgba(244, 63, 94, 0.6); }
        }
      `}</style>

      {/* Comments List Container */}
      {loading ? (
        <div className="text-center py-6">
          <div className="w-5 h-5 border-2 border-t-transparent border-[#CBB26A] rounded-full animate-spin mx-auto"></div>
          <p className="text-[10px] text-gray-500 mt-2 font-mono">Processando comentários...</p>
        </div>
      ) : comments.length > 0 ? (
        <div className="space-y-4" id="comments-scroller-list">
          {comments.map((cmt) => {
            const profile = commenterProfiles[cmt.userId];
            const activePhoto = profile?.photoURL || cmt.userPhoto;
            const activeName = profile?.displayName || cmt.userName;
            const activePlan = profile ? getEffectiveBadge(profile) : cmt.userPlan;
            const activeTitle = profile?.customTitle || cmt.userTitle;

            // Generate initials details for beautiful fallback avatar circles
            const firstLetter = activeName ? activeName.charAt(0).toUpperCase() : 'L';
            const colors = [
              'from-purple-600 to-indigo-600',
              'from-blue-600 to-cyan-600',
              'from-emerald-600 to-teal-600',
              'from-rose-600 to-pink-600',
              'from-amber-500 to-orange-600'
            ];
            const colorIdx = (activeName?.length || 0) % colors.length;
            const gradient = colors[colorIdx];

            return (
              <div 
                key={cmt.id}
                className="p-4 bg-[#181B24] border border-[#232731] rounded-xl flex gap-3.5 items-start relative group transition-colors hover:border-[#2D3139]"
                id={`comment-row-${cmt.id}`}
              >
                {/* Left side: Actual user profile picture display (or custom gradient-initials avatar) */}
                {activePhoto ? (
                  <img 
                    src={activePhoto} 
                    referrerPolicy="no-referrer" 
                    className="shrink-0 w-9 h-9 rounded-full object-cover border border-[#2D3139] shadow-inner select-none" 
                    alt={activeName}
                  />
                ) : (
                  <div className={`shrink-0 w-9 h-9 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-xs font-black text-white uppercase shadow-md select-none`}>
                    {firstLetter}
                  </div>
                )}

                {/* Comment main box */}
                <div className="flex-1 min-w-0 pr-6">
                  <div className="flex flex-wrap items-center gap-2 mb-2 font-sans">
                    <span className={`text-xs font-bold ${
                      activePlan === 'ruby' ? 'text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-red-500 to-[#E11D48] drop-shadow-[0_0_8px_rgba(225,29,72,0.25)] font-extrabold' :
                      activePlan === 'diamond' ? 'text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 font-bold' :
                      activePlan === 'silver' ? 'text-transparent bg-clip-text bg-gradient-to-r from-slate-200 via-white to-slate-400' :
                      activePlan === 'bronze' ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-[#FBBF24] to-amber-600' :
                      'text-[#E2E8F0]'
                    }`}>
                      {activeName}
                    </span>
                    
                    {/* Display micro Star-Shield premium badge next to commenter name */}
                    {activePlan && (
                      <div className="shrink-0 select-none overflow-visible w-7 h-7 -my-2 transform scale-75 pt-0.5 flex items-center justify-center">
                        <PremiumBadge 
                          plan={activePlan as any}
                          size="sm"
                        />
                      </div>
                    )}

                    {/* Highly animated, beautiful glowing Cargo/Title with professional star theme */}
                    {activeTitle ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest py-0.5 px-2 rounded-full border border-yellow-500/40 bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-yellow-500/10 text-yellow-300 shadow-[0_0_12px_rgba(234,179,8,0.25)] select-none relative overflow-hidden">
                        <span className="bg-gradient-to-r from-yellow-200 via-amber-200 to-yellow-100 bg-clip-text text-transparent">{activeTitle}</span>
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full" style={{ animation: 'shimmer-sweep 2.5s infinite ease-in-out' }} />
                      </span>
                    ) : (
                      activePlan && (
                        <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest py-0.5 px-2 rounded-full border shadow-sm select-none relative overflow-hidden cargo-star-badge-${activePlan}`}>
                          <span>Membro {activePlan === 'bronze' ? 'Bronze' : activePlan === 'silver' ? 'Prata' : activePlan === 'diamond' ? 'Diamante' : 'Rubi'}</span>
                          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full" style={{ animation: 'shimmer-sweep 3s infinite ease-in-out' }} />
                        </span>
                      )
                    )}

                    {/* Creator / Author role stamp */}
                    {cmt.userId === book.creatorId && (
                      <span className="bg-gradient-to-r from-[#CBB26A]/20 to-[#af9a56]/20 border border-[#CBB26A]/40 text-[#CBB26A] text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-0.5 select-none shadow-[0_0_8px_rgba(203,178,106,0.1)]">
                        Autor
                      </span>
                    )}

                    {/* Highly requested "Super Leitor" seal/badge for Silver, Ruby, and Diamond tiers */}
                    {activePlan && (activePlan === 'silver' || activePlan === 'diamond' || activePlan === 'ruby') && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase tracking-wider py-0.5 px-2 rounded-full border border-teal-500/40 bg-teal-500/10 text-teal-300 shadow-[0_0_8px_rgba(20,184,166,0.25)] select-none animate-pulse">
                        <Award className="w-2.5 h-2.5 text-teal-400" />
                        <span>Super Leitor</span>
                      </span>
                    )}

                    <span className="text-[10px] text-gray-500 font-mono ml-auto">
                      {formatTimeAgo(cmt.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed font-sans whitespace-pre-wrap">
                    {cmt.content}
                  </p>
                </div>

                {/* Comment quick admin or owner delete action */}
                {canDeleteComment(cmt) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteComment(cmt.id);
                    }}
                    className="absolute right-3.5 top-3.5 p-1 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-all cursor-pointer opacity-100 z-50"
                    title="Excluir Comentário"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-10 border border-dashed border-[#232731] rounded-xl bg-[#0F1115]/40 font-sans text-gray-500 space-y-1">
          <p className="text-xs italic">Nenhum comentário enviado ainda.</p>
          <p className="text-[10px]">Escreva seu parecer sincero e incentive o desenvolvimento literário da comunidade!</p>
        </div>
      )}
    </div>
  );
}
