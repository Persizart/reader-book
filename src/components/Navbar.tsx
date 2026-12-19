import { BookOpen, LogIn, LogOut, Megaphone, ChevronDown, Sun, Check, PenTool, Bell, Award } from 'lucide-react';
import { User } from 'firebase/auth';
import { useState, useEffect, useRef } from 'react';
import Logo from './Logo';
import { FEATURES_CONFIG, UserProfile } from '../types';
import { PremiumBadge } from './PremiumBadge';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  currentUser: User | null;
  onLoginTrigger: () => void;
  onLogout: () => void;
  selectedGenre?: string;
  onSelectGenre?: (genre: string) => void;
  visualTheme?: 'dark' | 'oled' | 'sepia' | 'light';
  onSelectTheme?: (theme: 'dark' | 'oled' | 'sepia' | 'light') => void;
  isSmoothCursorActive?: boolean;
  onToggleSmoothCursor?: () => void;
  isMeteorsActive?: boolean;
  onToggleMeteors?: () => void;
  userProfile?: UserProfile | null;
  onOpenSubscription?: () => void;
  notificationCount?: number;
}

const EXPLORAR_COLUMNS = [
  ["Romance", "Fantasia", "Ação", "Mistério", "Lobisomens", "Terror", "Ficção histórica", "Espiritual"],
  ["Fanfic", "Outros gêneros", "Ficção geral", "Suspense", "Humor", "Não ficção", "Poesia"],
  ["Ficção adolescente", "Conto", "Literatura feminina", "Aventura", "Vampiros", "Ficção científica", "Paranormal", "Clássicos"]
];

export default function Navbar({ 
  currentView, 
  onNavigate, 
  currentUser,
  onLoginTrigger,
  onLogout,
  selectedGenre = 'Todos',
  onSelectGenre,
  visualTheme = 'dark',
  onSelectTheme,
  isSmoothCursorActive = false,
  onToggleSmoothCursor,
  isMeteorsActive = false,
  onToggleMeteors,
  userProfile,
  onOpenSubscription,
  notificationCount = 0,
}: NavbarProps) {
  const finalPhotoURL = userProfile?.photoURL || currentUser?.photoURL;
  const finalDisplayName = userProfile?.displayName || currentUser?.displayName || 'Leitor';

  const [isExplorarOpen, setIsExplorarOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isEscreverOpen, setIsEscreverOpen] = useState(false);
  
  const explorarRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const escreverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (explorarRef.current && !explorarRef.current.contains(event.target as Node)) {
        setIsExplorarOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) {
        setIsThemeOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
      if (escreverRef.current && !escreverRef.current.contains(event.target as Node)) {
        setIsEscreverOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-[#02020d] bg-opacity-95 text-[var(--color-ink-value)] py-3 px-2 sm:px-6 flex items-center justify-between border-b border-[var(--color-border-value)]/80 shadow-md">
      <div className="flex items-center gap-1.5 sm:gap-6">
        <div 
          onClick={() => {
            if (onSelectGenre) onSelectGenre('Todos');
            onNavigate('home');
          }} 
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (onToggleSmoothCursor) onToggleSmoothCursor();
          }}
          className="flex items-center gap-2.5 cursor-pointer select-none group transition-all duration-300"
          id="nav-brand-container"
          title="ReaderBook Club"
        >
          <Logo size="sm" showText={false} className="duration-300 group-hover:scale-105" />
          <span className="font-serif text-base sm:text-xl tracking-wide font-bold text-white">
            Reader<span className="text-[#CBB26A] italic font-normal font-serif">Book</span>
          </span>
        </div>

        {/* Explorar Dropdown (Wattpad-Style Columns Layout) */}
        <div className="relative" ref={explorarRef} id="nav-explorar-dropdown">
          <button
            onClick={() => setIsExplorarOpen(!isExplorarOpen)}
            className={`flex items-center gap-1 px-2 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              isExplorarOpen ? 'text-[#CBB26A] bg-white/5' : 'text-[var(--color-ink-value)]/90 hover:text-[var(--color-ink-value)]'
            }`}
          >
            <span>Explorar</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isExplorarOpen ? 'rotate-180' : ''}`} />
          </button>

          {isExplorarOpen && (
            <div className="absolute left-0 mt-2.5 w-[560px] max-w-[calc(100vw-2rem)] bg-[var(--color-card-value)] border border-[var(--color-border-value)] p-4 sm:p-5 rounded-xl sm:rounded-2xl shadow-2xl z-50 flex flex-col sm:flex-row gap-4 sm:gap-6 animate-fade-in text-left">
              <div className="hidden sm:flex w-[30%] shrink-0 pr-4 border-r border-[var(--color-border-value)]/60 flex-col justify-start">
                <span className="text-[10px] uppercase font-serif tracking-[0.2em] font-extrabold text-[#CBB26A] mb-2">Temas</span>
                <span className="text-sm font-serif font-bold text-[var(--color-ink-value)] mb-1">Explorar Acervo</span>
                <p className="text-[10px] text-gray-400 font-sans leading-relaxed">
                  Escolha um gênero para desbravar histórias criadas de forma independente na rede.
                </p>
              </div>
              <div className="flex-1 grid grid-cols-2 xs:grid-cols-3 gap-x-2 sm:gap-x-4 gap-y-1 max-h-[60vh] overflow-y-auto pr-1">
                {EXPLORAR_COLUMNS.flat().map((genre) => (
                  <button
                    key={genre}
                    onClick={() => {
                      if (onSelectGenre) {
                        onSelectGenre(genre);
                      }
                      onNavigate('home');
                      setIsExplorarOpen(false);
                    }}
                    className={`text-left text-[11px] sm:text-xs font-sans transition-all py-1 px-1.5 rounded hover:bg-[#151822] hover:text-[#CBB26A] cursor-pointer truncate ${
                      selectedGenre === genre ? 'text-[#CBB26A] font-semibold bg-[#151822]/40' : 'text-gray-300'
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-3">
        <button
          id="btn-nav-home"
          onClick={() => {
            if (onSelectGenre) onSelectGenre('Todos');
            onNavigate('home');
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (onToggleMeteors) onToggleMeteors();
          }}
          className={`flex items-center gap-2 px-2 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
            currentView === 'home' || currentView === 'book' || currentView === 'chapter'
              ? 'text-[#CBB26A]'
              : 'text-gray-300 hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0 hidden" />
          <span className="hidden sm:inline">Início</span>
        </button>

        {/* Escrever Dropdown */}
        <div className="relative" ref={escreverRef} id="nav-escrever-dropdown">
          <button
            onClick={() => {
              if (!currentUser) {
                onLoginTrigger();
              } else {
                setIsEscreverOpen(!isEscreverOpen);
              }
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer relative bg-[#02020d] ${
              currentView === 'admin'
                ? 'text-[#CBB26A]'
                : 'text-gray-400 hover:text-[var(--color-ink-value)]'
            }`}
          >
            <PenTool className="w-4 h-4 shrink-0 text-[#CBB26A]/80 hidden" />
            <span className="hidden sm:inline">
              {currentUser?.email?.toLowerCase() === 'xandyomg@outlook.com.br' ? 'Painel Admin' : 'Escrever'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 shrink-0" />
          </button>

          {isEscreverOpen && currentUser && (
            <div className="absolute left-0 mt-2.5 w-48 bg-[var(--color-card-value)] border border-[var(--color-border-value)] p-1.5 rounded-xl shadow-2xl z-50 animate-fade-in text-left">
              <button
                onClick={() => {
                  onNavigate('admin');
                  setIsEscreverOpen(false);
                }}
                className="flex items-center gap-2 w-full text-xs font-semibold px-3 py-2 rounded-lg text-left text-[var(--color-ink-value)] hover:bg-[#CBB26A]/10 hover:text-[#CBB26A] transition-all cursor-pointer"
              >
                <span>Minhas histórias</span>
              </button>
              <button
                onClick={() => {
                  onNavigate('admin');
                  setIsEscreverOpen(false);
                }}
                className="flex items-center gap-2 w-full text-xs font-medium px-3 py-2 rounded-lg text-left text-gray-400 hover:bg-[#CBB26A]/5 hover:text-white transition-all cursor-pointer"
              >
                <span>Criar uma nova história</span>
              </button>
              <div className="h-[1px] bg-[var(--color-border-value)]/60 my-1"></div>
              <button
                onClick={() => {
                  onNavigate('notificacoes');
                  setIsEscreverOpen(false);
                }}
                className="flex items-center gap-2 w-full text-[10px] font-medium px-3 py-1.5 rounded-lg text-left text-gray-500 hover:text-[#CBB26A] transition-all cursor-pointer"
              >
                <span>Diretrizes do Escritor</span>
              </button>
            </div>
          )}
        </div>

        {FEATURES_CONFIG.enableAdsTab && (
          <button
            id="btn-nav-anuncios"
            onClick={() => onNavigate('anuncios')}
            className={`flex items-center gap-2 px-2 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer relative ${
              currentView === 'anuncios'
                ? 'text-[#CBB26A]'
                : 'text-gray-400 hover:text-[#E2E8F0]'
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Anúncios</span>
          </button>
        )}

        <div ref={profileRef} className="relative flex items-center pr-2">
          {currentUser ? (
            <div className="flex items-center gap-2 sm:gap-4">
              {!userProfile?.subscriptionPlan ? (
                <button
                  onClick={onOpenSubscription}
                  className={`hidden sm:flex items-center gap-1.5 py-2 px-5 font-bold rounded-full transition-all cursor-pointer shrink-0 text-xs sm:text-sm ${
                    visualTheme === 'light'
                      ? 'bg-[#F1EDFD] text-[#5A20DF] hover:bg-[#E5DCFC]'
                      : 'bg-[#5A20DF]/20 text-[#C3A9FC] border border-[#5A20DF]/30 hover:bg-[#5A20DF]/30'
                  }`}
                >
                  <span>Experimente Premium</span>
                </button>
              ) : (
                <PremiumBadge 
                  plan={userProfile.subscriptionPlan}
                  size="sm"
                  onClick={onOpenSubscription}
                  className="hover:scale-105 active:scale-95 transition-transform"
                />
              )}

              <div 
                onClick={() => setIsProfileOpen(!isProfileOpen)} 
                className="flex items-center gap-1 select-none cursor-pointer transition-all duration-200 relative hover:opacity-90 py-1"
                id="btn-nav-profile"
              >
                {finalPhotoURL ? (
                  <img 
                    src={finalPhotoURL} 
                    alt={finalDisplayName} 
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-gray-200/50 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#CBB26A] text-[#0A0B0D] font-bold text-xs flex items-center justify-center shadow-inner">
                    {finalDisplayName ? finalDisplayName[0].toUpperCase() : 'A'}
                  </div>
                )}
                <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-200 ${isProfileOpen ? 'rotate-180' : ''}`} />
              </div>

              {/* Floating Profile Options Dropdown Menu */}
              {isProfileOpen && (
                <div className="absolute right-0 top-full mt-2.5 w-56 bg-[var(--color-card-value)] border border-[var(--color-border-value)] rounded-xl shadow-2xl z-50 animate-fade-in text-left overflow-hidden py-1">
                  
                  {/* Option 1: Meu Perfil */}
                  <button
                    onClick={() => {
                      onNavigate('profile');
                      setIsProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/95 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer block"
                  >
                    Meu perfil
                  </button>

                  {/* Option: Atualizações */}
                  <button
                    onClick={() => {
                      onNavigate('notificacoes');
                      setIsProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer flex items-center justify-between"
                  >
                    <span>Atualizações</span>
                    {notificationCount > 0 && (
                      <span className="text-[10px] bg-amber-500/10 text-amber-500 font-bold px-1.5 py-0.5 rounded-full">
                        {notificationCount}
                      </span>
                    )}
                  </button>

                  {/* Option 4: Biblioteca */}
                  <button
                    onClick={() => {
                      onNavigate('profile');
                      setIsProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer block"
                  >
                    Biblioteca
                  </button>

                  <div className="border-t border-[var(--color-border-value)]/70 my-1"></div>

                  {/* Option 5: Idioma: Português */}
                  <div className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer flex justify-between items-center"
                    onClick={() => {
                      alert("O idioma padrão do aplicativo é Português (Brasil).");
                    }}
                  >
                    <span>Idioma: Português</span>
                  </div>

                  {/* Option: Aparência */}
                  <div 
                    onClick={(e) => {
                      e.stopPropagation();
                      const themes: ('dark' | 'oled' | 'sepia' | 'light')[] = ['dark', 'oled', 'sepia', 'light'];
                      const nextIdx = (themes.indexOf(visualTheme) + 1) % themes.length;
                      if (onSelectTheme) onSelectTheme(themes[nextIdx]);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer flex justify-between items-center select-none"
                  >
                    <span>Aparência: {
                      visualTheme === 'dark' ? 'Santuário' :
                      visualTheme === 'oled' ? 'Breu OLED' :
                      visualTheme === 'sepia' ? 'Papiro' : 'Biblioteca'
                    }</span>
                  </div>

                  {/* Option 6: Ajuda */}
                  <button
                    onClick={() => {
                      onNavigate('ajuda');
                      setIsProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer block"
                  >
                    Ajuda
                  </button>

                  {/* Option 7: Configurações */}
                  <button
                    onClick={() => {
                      onNavigate('settings');
                      setIsProfileOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-[var(--color-ink-value)]/90 hover:bg-gray-500/10 hover:text-[var(--color-ink-value)] transition-all cursor-pointer block"
                  >
                    Configurações
                  </button>

                  {/* Extra Option for Admin Panel inside settings for easy access */}
                  {currentUser.email?.toLowerCase() === 'xandyomg@outlook.com.br' && (
                    <button
                      onClick={() => {
                        onNavigate('admin');
                        setIsProfileOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 text-xs sm:text-sm font-bold text-[#CBB26A] hover:bg-[#CBB26A]/10 transition-all cursor-pointer block border-t border-[var(--color-border-value)]/40 mt-1 pt-1"
                    >
                      Painel Admin
                    </button>
                  )}

                  {/* Option 8: Fazer logout */}
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-xs sm:text-sm font-medium text-rose-400 hover:bg-rose-500/15 border-t border-[var(--color-border-value)]/50 mt-1 transition-all cursor-pointer block"
                  >
                    Fazer logout
                  </button>

                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-3">
              <button
                onClick={() => {
                  const themes: ('dark' | 'oled' | 'sepia' | 'light')[] = ['dark', 'oled', 'sepia', 'light'];
                  const nextIdx = (themes.indexOf(visualTheme) + 1) % themes.length;
                  if (onSelectTheme) onSelectTheme(themes[nextIdx]);
                }}
                className="p-1.5 rounded-lg transition-all cursor-pointer text-gray-400 hover:text-[var(--color-ink-value)] hover:bg-gray-500/10"
                title={`Mudar aparência (Atual: ${
                  visualTheme === 'dark' ? 'Santuário' :
                  visualTheme === 'oled' ? 'Breu OLED' :
                  visualTheme === 'sepia' ? 'Papiro' : 'Biblioteca'
                })`}
              >
                <Sun className="w-4 h-4" />
              </button>

              <button
                onClick={onLoginTrigger}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#CBB26A] to-[#BFA156] text-[#0A0B0D] text-xs font-bold rounded-lg hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer shadow-md"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Entrar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
