import { useState, useMemo, useRef, useEffect, RefObject } from 'react';
import { Search, Filter, Plus, BookOpen, Star, Megaphone, ChevronLeft, ChevronRight, Eye, Heart, Compass } from 'lucide-react';
import { Book, FEATURES_CONFIG } from '../types';
import BookCover from './BookCover';
import BookCarousel3D from './BookCarousel3D';

interface HomeViewProps {
  books: Book[];
  isLoading?: boolean;
  onSelectBook: (id: string) => void;
  onResumeBook?: (bookId: string, chapterIdx: number) => void;
  onNavigate: (view: string) => void;
  userRole: 'admin' | 'leitor';
  currentUser: any;
  onLoginTrigger: () => void;
  selectedGenre?: string;
  onSelectGenre?: (genre: string) => void;
}

function BookCardSkeleton() {
  return (
    <div className="flex flex-col items-center animate-pulse">
      <div className="w-[140px] h-[200px] bg-[#22252C] rounded-xl border border-[#2D3139]/45 mb-4" />
      <div className="w-28 h-4 bg-[#232731] rounded-full mb-2" />
      <div className="w-20 h-3 bg-[#1A1D23] rounded-full mb-2.5" />
      <div className="w-14 h-5 bg-[#232731] rounded-lg" />
    </div>
  );
}

const EXPLORAR_COLUMNS = [
  ["Romance", "Fantasia", "Ação", "Mistério", "Lobisomens", "Terror", "Ficção histórica", "Espiritual"],
  ["Fanfic", "Outros gêneros", "Ficção geral", "Suspense", "Humor", "Não ficção", "Poesia"],
  ["Ficção adolescente", "Conto", "Literatura feminina", "Aventura", "Vampiros", "Ficção científica", "Paranormal", "Clássicos"]
];

export default function HomeView({ 
  books, 
  isLoading = false,
  onSelectBook, 
  onResumeBook,
  onNavigate, 
  userRole, 
  currentUser, 
  onLoginTrigger,
  selectedGenre: passedSelectedGenre,
  onSelectGenre
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [localSelectedGenre, setLocalSelectedGenre] = useState('Todos');
  const [readingHistory, setReadingHistory] = useState<any[]>([]);
  const [isAllThemesOpen, setIsAllThemesOpen] = useState(false);

  // Integrate props seamlessly fallbacking to local states
  const selectedGenre = passedSelectedGenre !== undefined ? passedSelectedGenre : localSelectedGenre;
  const setSelectedGenre = onSelectGenre !== undefined ? onSelectGenre : setLocalSelectedGenre;

  const choicesRef = useRef<HTMLDivElement>(null);
  const recsRef = useRef<HTMLDivElement>(null);

  // Load reading history on mount/book list updates
  useEffect(() => {
    try {
      const historyJSON = localStorage.getItem('readerBook_readingHistory');
      if (historyJSON) {
        const parsed = JSON.parse(historyJSON);
        const sorted = Object.values(parsed)
          .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setReadingHistory(sorted);
      }
    } catch (err) {
      console.error("Failed to load reading history:", err);
    }
  }, [books]);

  const publicBooks = useMemo(() => {
    return books.filter(b => b.isPublic !== false);
  }, [books]);

  const totalChapters = useMemo(() => {
    return publicBooks.reduce((sum, b) => sum + (b.chapters?.length || 0), 0);
  }, [publicBooks]);

  const totalWords = useMemo(() => {
    return publicBooks.reduce((sum, b) => {
      const chaps = b.chapters || [];
      return sum + chaps.reduce((cSum, c) => cSum + (c.wordCount || 0), 0);
    }, 0);
  }, [publicBooks]);

  const genres = useMemo(() => {
    const list = new Set<string>();
    publicBooks.forEach(b => {
      if (b.genre) list.add(b.genre);
    });
    return ['Todos', ...Array.from(list)];
  }, [publicBooks]);

  const filteredBooks = useMemo(() => {
    return publicBooks.filter(b => {
      const matchesSearch = b.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            b.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGenre = selectedGenre === 'Todos' || b.genre === selectedGenre;
      return matchesSearch && matchesGenre;
    });
  }, [publicBooks, searchQuery, selectedGenre]);

  // Horizontal scroll helpers
  const handleScroll = (ref: RefObject<HTMLDivElement | null>, direction: 'left' | 'right') => {
    if (ref.current) {
      const scrollAmount = direction === 'left' ? -380 : 380;
      ref.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // 1. "Continue Lendo" data preparation
  // Find the actual active book matches from our current book list
  const activeHistoryBooks = useMemo(() => {
    return readingHistory
      .map(hist => {
        const matchingBook = books.find(b => b.id === hist.bookId);
        if (!matchingBook) return null;
        return {
          book: matchingBook,
          chapterIdx: hist.chapterIdx,
          chapterTitle: hist.chapterTitle,
          timestamp: hist.timestamp
        };
      })
      .filter(Boolean) as Array<{ book: Book, chapterIdx: number, chapterTitle: string, timestamp: string }>;
  }, [readingHistory, books]);

  // Primary active book to render on the left of "Continue Lendo"
  // If there's none in history, fallback to our first public book as a smart recommendation!
  const primaryContinueBook = activeHistoryBooks[0] || (publicBooks[0] ? {
    book: publicBooks[0],
    chapterIdx: 0,
    chapterTitle: publicBooks[0].chapters?.[0]?.title || 'Primeiro Capítulo',
    isRecommendation: true
  } : null);

  // 2. "As melhores escolhas para você" (Asymmetric dynamic layout matching user uploaded bento grid)
  // Sort books by popularity (or likes) for "Melhores Escolhas"
  const bestChoicesBooks = useMemo(() => {
    return [...publicBooks]
      .sort((a, b) => ((b.likesCount || 0) + (b.viewsCount || 0)) - ((a.likesCount || 0) + (a.viewsCount || 0)));
  }, [publicBooks]);

  // Construct alternating columns: Column 0: Single Large, Column 1: Stacked Small, Column 2: Single Large...
  const bentoColumns = useMemo(() => {
    const cols: Array<{ type: 'single' | 'stacked', items: Book[] }> = [];
    let idx = 0;
    while (idx < bestChoicesBooks.length) {
      if (cols.length % 2 === 0) {
        // Even indices: single prominent card
        cols.push({
          type: 'single',
          items: [bestChoicesBooks[idx]]
        });
        idx += 1;
      } else {
        // Odd indices: two smaller stacked cards
        cols.push({
          type: 'stacked',
          items: [bestChoicesBooks[idx], bestChoicesBooks[idx + 1]].filter(Boolean)
        });
        idx += 2;
      }
    }
    return cols;
  }, [bestChoicesBooks]);

  const [globalBanner, setGlobalBanner] = useState<string | null>(null);

  useEffect(() => {
    try {
      const banner = localStorage.getItem('readerbook_global_banner');
      const isDismissed = localStorage.getItem('readerbook_global_banner_dismissed') === banner;
      if (banner && !isDismissed) {
        setGlobalBanner(banner);
      } else {
        setGlobalBanner(null);
      }
    } catch {
      setGlobalBanner(null);
    }
  }, []);

  const handleDismissBanner = () => {
    if (globalBanner) {
      localStorage.setItem('readerbook_global_banner_dismissed', globalBanner);
      setGlobalBanner(null);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8 md:py-12 animate-fade-in text-[#E2E8F0] space-y-16">
      {/* Platform Broadcast Announcement Banner */}
      {globalBanner && (
        <div className="bg-gradient-to-r from-yellow-950/40 via-[#12141C] to-yellow-950/40 border border-[#CBB26A]/40 rounded-2xl p-4.5 text-xs text-[#E2E8F0] flex items-center justify-between gap-4 shadow-lg animate-fade-in relative overflow-hidden" id="admin-broadcast-banner-home">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-[#CBB26A]"></div>
          <div className="flex items-center gap-3 pl-2 select-none">
            <div className="bg-[#CBB26A]/20 p-2 rounded-xl border border-[#CBB26A]/45 shrink-0">
              <Megaphone className="w-4 h-4 text-[#CBB26A]" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase font-mono tracking-widest text-[#CBB26A] block mb-0.5">MENSAGEM DO PORTAL</span>
              <p className="text-gray-200 font-medium leading-relaxed">{globalBanner}</p>
            </div>
          </div>
          <button 
            onClick={handleDismissBanner}
            className="p-1 px-2.5 rounded-lg border border-[#2D3139] hover:border-gray-500 bg-[#12141C] hover:bg-[#1A1D23] text-gray-400 hover:text-white transition cursor-pointer text-[10px] uppercase font-bold shrink-0"
            title="Ignorar aviso"
          >
            <span>Fechar</span>
          </button>
        </div>
      )}

      {/* 1. Hero Section */}
      <section className="text-center relative py-6 mb-4" id="library-hero">
        <span className="text-[#CBB26A] text-xs font-bold tracking-[0.25em] uppercase mb-3 block">
          Plataforma Literária de Autores Independentes
        </span>
        <h1 className="font-serif text-2.5xl sm:text-4xl text-[#E2E8F0] font-semibold tracking-tight leading-normal">
          Reader <span className="text-[#CBB26A] italic font-normal">Book</span>
        </h1>
        <p className="mt-3 text-[#A0AEC0] text-sm max-w-xl mx-auto font-sans leading-relaxed">
          O santuário de novos talentos. Publique suas criações literárias na nuvem, conquiste leitores de forma sustentável e explore infinitas jornadas.
        </p>
      </section>

      {/* Explorar Todo o Acervo Section (Repositioned here between Hero and Popular Books) */}
      <section className="space-y-6 border-b border-[#2D3139]/30 pb-10" id="library-search-panel">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="font-serif text-lg font-bold text-white tracking-wide">Explorar Todo o Acervo</h2>
            <p className="text-xs text-gray-400 mt-0.5">Navegue detalhadamente por todas as obras registradas usando filtros rápidos</p>
          </div>
          <div className="h-[1px] flex-1 bg-[#2D3139]/40 hidden sm:block"></div>
        </div>

        {publicBooks.length > 0 && (
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-[#0F1115] border border-[#2D3139] p-4 rounded-xl shadow-sm" id="search-filter-panel">
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]/70" />
              <input
                type="text"
                id="library-search"
                placeholder="Pesquisar títulos, sinopses ou autores..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#1A1D23] border border-[#2D3139] rounded-lg text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto flex-1 md:flex-initial justify-end">
              <button
                onClick={() => setIsAllThemesOpen(!isAllThemesOpen)}
                className={`p-2 rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isAllThemesOpen 
                    ? 'border-[#CBB26A]/50 bg-[#CBB26A]/10 text-[#CBB26A]' 
                    : 'border-[#2D3139] bg-[#1A1D23] text-[#A0AEC0] hover:text-white hover:border-[#CBB26A]/30'
                }`}
                title="Abrir todos os Gêneros / Temas"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span className="text-xs font-semibold">Ver Temas</span>
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Gêneros / Temas Catalog Drawer */}
        {isAllThemesOpen && (
          <div className="bg-[#0F1115] border border-[#2D3139] rounded-xl p-5 md:p-6 shadow-xl animate-fade-in space-y-4" id="all-genres-themes-selector">
            <div className="flex justify-between items-center pb-2 border-b border-[#2D3139]/40">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#CBB26A]" />
                <h3 className="font-serif text-sm font-bold text-white">Todos os Gêneros e Temas</h3>
              </div>
              <button 
                onClick={() => setIsAllThemesOpen(false)}
                className="text-xs text-gray-400 hover:text-[#CBB26A] cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 animate-fade-in">
              {['Todos', ...EXPLORAR_COLUMNS.flat()].map((genreName) => (
                <button
                  key={genreName}
                  onClick={() => {
                    setSelectedGenre(genreName);
                    setIsAllThemesOpen(false);
                    const target = document.getElementById('library-search-panel');
                    if (target) {
                      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className={`text-left text-xs font-sans p-2 rounded-lg cursor-pointer border transition-all truncate ${
                    selectedGenre === genreName
                      ? 'bg-[#CBB26A]/20 border-[#CBB26A] text-[#CBB26A] font-semibold'
                      : 'bg-[#1A1D23] border-[#2D3139] text-[#A0AEC0] hover:text-white hover:bg-[#252a33]'
                  }`}
                >
                  {genreName}
                </button>
              ))}
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-y-10 gap-x-6">
            {Array.from({ length: 10 }).map((_, idx) => (
              <BookCardSkeleton key={`skeleton-${idx}`} />
            ))}
          </div>
        ) : filteredBooks.length > 0 ? (
          <div className="grid grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-y-10 gap-x-6">
            {filteredBooks.map(book => (
              <div
                key={book.id}
                onClick={() => onSelectBook(book.id)}
                className="group cursor-pointer flex flex-col items-center animate-fade-in"
                id={`book-shelf-card-${book.id}`}
              >
                <div className="mb-4 relative">
                  <BookCover book={book} size="md" />
                  {book.isFeatured && (
                    <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-tr from-[#CBB26A] to-amber-400 p-1 rounded-full shadow border border-white/10" title="Destaque">
                      <Star className="w-3 h-3 text-[#0A0B0D] fill-current" />
                    </span>
                  )}
                </div>
                <div className="text-center w-full max-w-[176px]">
                  <h3 className="font-serif font-bold text-sm text-[#E2E8F0] leading-snug group-hover:text-[#CBB26A] transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                  {book.creatorName ? (
                    <p className="text-[10px] text-gray-400 font-sans mt-1">Por <span className="text-gray-300">{book.creatorName}</span></p>
                  ) : (
                    <p className="text-[10px] text-gray-500 font-sans mt-1">Autor Independente</p>
                  )}
                  <div className="flex gap-1.5 justify-center items-center mt-1.5">
                    <span className="text-[10px] tracking-wide font-medium bg-[#0F1115] text-[#CBB26A] border border-[#2D3139] px-2 py-0.5 rounded capitalize">
                      {book.genre || 'Poesia'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A0AEC0]/85 mt-1">
                    {book.chapters?.length || 0} capítulos
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-[#2D3139] bg-[#1A1D23] rounded-2xl py-16 px-6 text-center shadow-inner" id="library-empty-box">
            <div className="h-16 w-16 bg-[#0F1115] rounded-full flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8 text-[#CBB26A] opacity-80" />
            </div>
            <h2 className="font-serif text-xl font-bold text-[#E2E8F0]">
              {publicBooks.length === 0 ? 'Nenhuma publicação pública na plataforma' : 'Nenhuma história encontrada'}
            </h2>
            <p className="mt-2 text-[#A0AEC0] text-sm max-w-md mx-auto leading-relaxed">
              {publicBooks.length === 0 
                ? 'Todos os autores ainda possuem rascunhos privados ou nenhuma obra foi publicada na nuvem de acervo geral.'
                : 'Nenhuma história corresponde aos seus termos de pesquisa. Tente buscar por outros gêneros ou limpar o campo.'}
            </p>

            <div className="mt-6 flex justify-center gap-3">
              {publicBooks.length === 0 ? (
                currentUser ? (
                  <button
                    id="btn-empty-add-book"
                    onClick={() => onNavigate('admin')}
                    className="flex items-center gap-2 bg-[#CBB26A] hover:bg-[#b89e5a] active:scale-95 text-[#0A0B0D] font-sans font-semibold text-sm py-2.5 px-6 rounded-lg shadow-md transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Iniciar Minha Biblioteca</span>
                  </button>
                ) : (
                  <button
                    onClick={onLoginTrigger}
                    className="flex items-center gap-2 bg-[#CBB26A] hover:bg-[#b89e5a] active:scale-95 text-[#0A0B0D] font-sans font-semibold text-sm py-2.5 px-6 rounded-lg shadow-md transition-all cursor-pointer"
                  >
                    <span>Criar Sua Conta de Autor</span>
                  </button>
                )
              ) : (
                <button
                  onClick={() => { setSearchQuery(''); setSelectedGenre('Todos'); }}
                  className="bg-[#0F1115] hover:bg-[#2D3139] text-[#E2E8F0] font-sans font-medium text-sm py-2 px-4 rounded-lg transition-all cursor-pointer"
                >
                  Ver Todas as Histórias
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. 3D Coverflow Billboard Section */}
      {publicBooks.length > 0 && (
        <BookCarousel3D books={publicBooks} onSelectBook={onSelectBook} />
      )}

      {/* 3. "CONTINUE LENDO" Shelf (Reproduces layout from user-provided mockup) */}
      <section className="space-y-6" id="continue-reading-shelf">
        <h2 className="font-serif text-lg md:text-xl font-bold text-white tracking-wide">
          Continue lendo
        </h2>

        {/* 3D Bookshelf Layout */}
        <div className="relative pt-6 pb-6 mt-2">
          {/* Shelf Base Background (Wooden/Sleek look) */}
          <div className="absolute bottom-[24px] left-0 right-0 h-4 bg-gradient-to-b from-[#1C1F2D] to-[#0A0B0D] border-t-2 border-[#2D3139]/80 rounded-t-md shadow-[0_20px_30px_rgba(0,0,0,0.8)] z-0" />
          <div className="absolute bottom-[10px] left-4 right-4 h-3 bg-black/60 blur-md z-0" />

          {/* Scrollable Books Container */}
          <div className="relative z-10 flex gap-6 sm:gap-10 overflow-x-auto no-scrollbar snap-x snap-mandatory px-6 pb-2 pt-4 items-end min-h-[240px] bg-[#040404]">
            {activeHistoryBooks.length > 0 ? (
              activeHistoryBooks.map((item, idx) => (
                <div 
                  key={item.book.id + idx}
                  onClick={() => {
                    if (onResumeBook && item.book.chapters?.length) {
                      onResumeBook(item.book.id, item.chapterIdx);
                    } else {
                      onSelectBook(item.book.id);
                    }
                  }}
                  className="snap-center flex-shrink-0 flex flex-col items-center relative group/book cursor-pointer transition-transform duration-300 hover:-translate-y-4"
                >
                  {/* Book Cover with 3D shadow and perspective */}
                  <div className="relative shadow-[-10px_10px_20px_rgba(0,0,0,0.7)] group-hover:shadow-[-5px_20px_30px_rgba(0,0,0,0.9)] transition-all duration-300 transform-gpu group-hover:-rotate-y-12 perspective-1000">
                    <BookCover book={item.book} size="md" className="w-[110px] h-[165px] sm:w-[130px] sm:h-[195px] object-cover rounded-sm border-r border-[#2D3139]/50" />
                    
                    {/* Spine highlight for 3D effect */}
                    <div className="absolute inset-y-0 left-0 w-1 bg-white/20 rounded-l-sm blur-[1px]" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-sm pointer-events-none" />
                  </div>
                  
                  {/* Info Panel under the book */}
                  <div className="w-[110px] sm:w-[130px] text-center mt-3 p-2 bg-[#02020d] border border-[#2D3139]/50 rounded-lg shadow-sm backdrop-blur-sm group-hover:border-[#CBB26A]/40 transition-colors">
                    <h3 className="font-serif font-bold text-xs text-white truncate group-hover:text-[#CBB26A] transition-colors mb-1">
                      {item.book.title}
                    </h3>
                    <p className="text-[9px] uppercase tracking-wider text-[#CBB26A] font-bold">
                      Capítulo {item.chapterIdx + 1}
                    </p>
                  </div>
                </div>
              ))
            ) : primaryContinueBook ? (
               <div 
                  onClick={() => {
                    if (onResumeBook && primaryContinueBook.book.chapters?.length) {
                      onResumeBook(primaryContinueBook.book.id, primaryContinueBook.chapterIdx);
                    } else {
                      onSelectBook(primaryContinueBook.book.id);
                    }
                  }}
                  className="snap-center flex-shrink-0 flex flex-col items-center relative group/book cursor-pointer transition-transform duration-300 hover:-translate-y-4"
                >
                  {/* Book Cover with 3D shadow and perspective */}
                  <div className="relative shadow-[-10px_10px_20px_rgba(0,0,0,0.7)] group-hover:shadow-[-5px_20px_30px_rgba(0,0,0,0.9)] transition-all duration-300 transform-gpu group-hover:-rotate-y-12 perspective-1000">
                    <BookCover book={primaryContinueBook.book} size="md" className="w-[110px] h-[165px] sm:w-[130px] sm:h-[195px] object-cover rounded-sm border-r border-[#2D3139]/50" />
                    
                    {/* Spine highlight for 3D effect */}
                    <div className="absolute inset-y-0 left-0 w-1 bg-white/20 rounded-l-sm blur-[1px]" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-sm pointer-events-none" />
                  </div>
                  
                  {/* Info Panel under the book */}
                  <div className="w-[110px] sm:w-[130px] text-center mt-3 p-2 bg-[#02020d] border border-[#2D3139]/50 rounded-lg shadow-sm backdrop-blur-sm group-hover:border-[#CBB26A]/40 transition-colors">
                    <h3 className="font-serif font-bold text-xs text-white truncate group-hover:text-[#CBB26A] transition-colors mb-1">
                      {primaryContinueBook.book.title}
                    </h3>
                    <p className="text-[9px] uppercase tracking-wider text-green-400 font-bold">
                      Recomendado
                    </p>
                  </div>
                </div>
            ) : (
              <div className="w-full flex flex-col items-center justify-center text-center text-gray-500 text-xs py-10 px-4">
                <p className="mb-4">As histórias que você está lendo aparecerão aqui na sua estante.</p>
                <button
                  onClick={() => {
                    document.getElementById('library-search-panel')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 bg-[#13151E] hover:bg-[#1C1F2E] active:scale-95 text-[#CBB26A] hover:text-white font-sans font-bold text-xs py-2.5 px-6 rounded-full border border-[#CBB26A]/40 hover:border-[#CBB26A] shadow transition-all cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Explorar histórias</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. "AS MELHORES ESCOLHAS PARA VOCÊ" Bento Slider Shelf (Dynamic Covers flow with Slider arrows) */}
      {bestChoicesBooks.length > 0 && (
        <section className="space-y-4 relative group/slider" id="best-choices-slider-shelf">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="font-serif text-lg md:text-xl font-bold text-white tracking-wide">
                As melhores escolhas para você
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">As obras mais recomendadas e valorizadas da rede de autores independentes</p>
            </div>

            {/* Slider triggers */}
            <div className="flex gap-1.5">
              <button 
                onClick={() => handleScroll(choicesRef, 'left')}
                className="p-2 rounded-full border border-[#2D3139] bg-[#0A0B0D] text-gray-400 hover:text-[#CBB26A] hover:bg-[#161821] hover:border-[#CBB26A]/50 transition-all cursor-pointer"
                aria-label="Scroll anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={() => handleScroll(choicesRef, 'right')}
                className="p-2 rounded-full border border-[#2D3139] bg-[#0A0B0D] text-gray-400 hover:text-[#CBB26A] hover:bg-[#161821] hover:border-[#CBB26A]/50 transition-all cursor-pointer"
                aria-label="Scroll próximo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Asymmetric Bento Coverflow Slider wrapper */}
          <div 
            ref={choicesRef}
            className="w-full flex gap-4 overflow-x-auto select-none no-scrollbar py-3 scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            {bentoColumns.map((col, colIdx) => {
              if (col.type === 'single') {
                const book = col.items[0];
                if (!book) return null;
                return (
                  <div 
                    key={`bento-single-${book.id}-${colIdx}`}
                    onClick={() => onSelectBook(book.id)}
                    className="flex-shrink-0 w-44 md:w-52 flex flex-col group cursor-pointer"
                  >
                    <div className="relative mb-3 flex-grow shadow-lg group-hover:shadow-[#CBB26A]/5 transition-all group-hover:-translate-y-1">
                      <BookCover book={book} size="lg" className="w-full h-[240px] md:h-[290px] rounded-xl object-cover" />
                      {book.isFeatured && (
                        <span className="absolute top-2.5 right-2.5 bg-gradient-to-tr from-[#CBB26A] to-amber-400 p-1 rounded-full shadow-md border border-white/10 z-10 animate-pulse">
                          <Star className="w-3.5 h-3.5 text-[#0A0B0D] fill-current" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 pr-1 text-center">
                      <h3 className="font-serif font-bold text-xs md:text-sm text-[#E2E8F0] group-hover:text-[#CBB26A] transition-colors truncate">
                        {book.title}
                      </h3>
                      <p className="text-[10px] text-gray-400 truncate mt-0.5">{book.creatorName || 'Autor Independente'}</p>
                    </div>
                  </div>
                );
              } else {
                // Stacked covers (two items)
                return (
                  <div 
                    key={`bento-stacked-col-${colIdx}`}
                    className="flex-shrink-0 w-36 md:w-[155px] flex flex-col justify-between gap-4"
                  >
                    {col.items.map((book, subIdx) => (
                      <div 
                        key={`bento-stacked-${book.id}-${subIdx}`}
                        onClick={() => onSelectBook(book.id)}
                        className="flex flex-col group cursor-pointer w-full"
                      >
                        <div className="relative mb-2 shadow-md group-hover:shadow-[#CBB26A]/5 transition-all group-hover:-translate-y-0.5">
                          <BookCover book={book} size="sm" className="w-full h-[105px] md:h-[128px] rounded-lg object-cover" />
                          <div className="absolute top-1.5 left-1.5 bg-[#101217]/90 text-[8px] font-mono px-1.5 py-0.25 rounded border border-[#CBB26A]/20 flex items-center gap-0.5">
                            <Heart className="w-2 h-2 text-white fill-white" />
                            <span className="text-white">{(book.likesCount || 0)}</span>
                          </div>
                        </div>
                        <div className="min-w-0 text-center">
                          <h4 className="font-serif font-bold text-[11px] text-[#E2E8F0] group-hover:text-[#CBB26A] transition-colors truncate">
                            {book.title}
                          </h4>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }
            })}
          </div>
        </section>
      )}

      {/* 5. "RECOMENDAÇÕES PARA VOCÊ" Shelf (Netflix-style scrollable shelf) */}
      {publicBooks.length > 0 && (
        <section className="space-y-4 relative group/slider" id="recomms-slider-shelf">
          <div className="flex justify-between items-end">
            <div>
              <h2 className="font-serif text-lg md:text-xl font-bold text-white tracking-wide">
                Recomendações para você
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">Obras recomendadas fresquinhas direto das escrivaninhas das nossas estrelas</p>
            </div>

            {/* Scroll Triggers */}
            <div className="flex gap-1.5">
              <button 
                onClick={() => handleScroll(recsRef, 'left')}
                className="p-2 rounded-full border border-[#2D3139] bg-[#0A0B0D] text-gray-400 hover:text-[#CBB26A] hover:bg-[#161821] hover:border-[#CBB26A]/50 transition-all cursor-pointer"
                aria-label="Scroll anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={() => handleScroll(recsRef, 'right')}
                className="p-2 rounded-full border border-[#2D3139] bg-[#0A0B0D] text-gray-400 hover:text-[#CBB26A] hover:bg-[#161821] hover:border-[#CBB26A]/50 transition-all cursor-pointer"
                aria-label="Scroll próximo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div 
            ref={recsRef}
            className="w-full flex gap-5 overflow-x-auto select-none no-scrollbar py-2 scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            {publicBooks.map(book => (
              <div 
                key={`recs-card-${book.id}`}
                onClick={() => onSelectBook(book.id)}
                className="flex-shrink-0 w-36 md:w-44 flex flex-col group cursor-pointer"
              >
                <div className="relative mb-3 shadow-md group-hover:shadow-[#CBB26A]/5 transition-all group-hover:-translate-y-1">
                  <BookCover book={book} size="md" className="w-full h-[180px] md:h-[225px] rounded-xl object-cover" />
                  <div className="absolute bottom-2.5 right-2.5 bg-[#101217]/90 text-[9px] font-mono px-2 py-0.5 rounded border border-[#2D3139] flex items-center gap-1">
                    <Eye className="w-2.5 h-2.5 text-white" />
                    <span className="text-gray-300">{(book.viewsCount || 0).toLocaleString()}</span>
                  </div>
                </div>
                <div className="min-w-0 pr-1 text-center">
                  <h3 className="font-serif font-bold text-xs md:text-sm text-[#E2E8F0] group-hover:text-[#CBB26A] transition-colors truncate">
                    {book.title}
                  </h3>
                  <p className="text-[10px] text-[#CBB26A] font-semibold mt-0.5 uppercase tracking-wide text-[9px] font-mono bg-[#1C1F2E]/80 inline-block px-2 py-0.25 rounded border border-[#CBB26A]/10">
                    {book.genre || 'Poesia'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
