import { Megaphone, Star, Globe, Lock, Plus, LogIn, ArrowUpRight, CheckCircle, Layout, TrendingUp, Users } from 'lucide-react';
import { Book } from '../types';
import BookCover from './BookCover';

interface AnunciosViewProps {
  books: Book[];
  currentUser: any;
  onLoginTrigger: () => void;
  onPromoteClick: (book: Book) => void;
  onNavigate: (view: string) => void;
}

export default function AnunciosView({
  books,
  currentUser,
  onLoginTrigger,
  onPromoteClick,
  onNavigate,
}: AnunciosViewProps) {
  const myBooks = currentUser ? books.filter((b) => b.creatorId === currentUser.uid) : [];

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-8 animate-fade-in text-[#E2E8F0]" id="anuncios-panel-container">
      <div className="text-center md:text-left mb-8">
        <span className="text-[#CBB26A] text-[10px] font-bold tracking-[0.25em] uppercase mb-1 block">
          Espaço Publicitário de Autores
        </span>
        <h2 className="font-serif text-3.5xl font-semibold text-white tracking-tight">
          Campanhas e Anúncios de Destaque
        </h2>
        <p className="text-sm text-[#A0AEC0] mt-1.5 max-w-2xl leading-relaxed">
          Amplie o alcance de suas criações literárias. Promova seus rascunhos públicos ou obras terminadas diretamente no painel de destaques da página inicial para milhares de leitores.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl shadow-md">
          <div className="h-10 w-10 bg-[#CBB26A]/10 rounded-xl flex items-center justify-center text-[#CBB26A] mb-4">
            <Layout className="w-5 h-5" />
          </div>
          <h4 className="font-serif text-base font-bold text-white">Posicionamento Superior</h4>
          <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">
            Seu livro aparece na seção de recomendados logo abaixo do cabeçalho de boas-vindas, garantindo que seja a primeira história clicada.
          </p>
        </div>

        <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl shadow-md">
          <div className="h-10 w-10 bg-[#CBB26A]/10 rounded-xl flex items-center justify-center text-[#CBB26A] mb-4">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h4 className="font-serif text-base font-bold text-white">Borda de Destaque</h4>
          <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">
            Ganhe uma moldura dourada e selo interativo personalizado em todos os feeds públicos da plataforma, aumentando a confiabilidade.
          </p>
        </div>

        <div className="bg-[#13151C] border border-[#2D3139] p-5 rounded-xl shadow-md">
          <div className="h-10 w-10 bg-[#CBB26A]/10 rounded-xl flex items-center justify-center text-[#CBB26A] mb-4">
            <Users className="w-5 h-5" />
          </div>
          <h4 className="font-serif text-base font-bold text-white">Leituras Recorrentes</h4>
          <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">
            Autores que anunciam na plataforma experimentam um crescimento acentuado na taxa de conversão e engajamento por leitores semanais.
          </p>
        </div>
      </section>

      {!currentUser ? (
        <div className="border border-[#2D3139] bg-[#0F1115] rounded-xl p-8 text-center max-w-xl mx-auto shadow-lg space-y-5">
          <Megaphone className="w-12 h-12 text-[#CBB26A] mx-auto opacity-75" />
          <div className="space-y-1.5">
            <h3 className="font-serif text-lg font-bold text-white">
              Pronto para colocar sua obra em destaque?
            </h3>
            <p className="text-xs text-[#A0AEC0] leading-relaxed max-w-sm mx-auto">
              Faça login em sua conta de escritor para selecionar uma de suas obras publicadas e iniciar uma campanha publicitária simples.
            </p>
          </div>
          <button
            onClick={onLoginTrigger}
            className="inline-flex items-center gap-2 bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] font-bold text-xs py-2.5 px-6 rounded-lg shadow cursor-pointer transition-all active:scale-[0.98]"
          >
            <LogIn className="w-4 h-4" />
            <span>Acessar Minha Workspace</span>
          </button>
        </div>
      ) : (
        <div className="border border-[#2D3139] bg-[#0F1115] rounded-xl p-6 sm:p-8 shadow-inner">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-[#2D3139]/50">
            <div>
              <h3 className="font-serif text-md font-bold text-white flex items-center gap-2">
                <span>Gerenciar Minhas Campanhas</span>
              </h3>
              <p className="text-xs text-[#A0AEC0] mt-0.5">Associe planos de destaque para qualquer uma de suas obras publicadas</p>
            </div>
            
            <button
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 text-xs text-[#CBB26A] bg-[#CBB26A]/10 border border-[#CBB26A]/30 py-2 px-3.5 rounded-lg font-bold hover:bg-[#CBB26A]/20 transition-all cursor-pointer"
            >
              <span>Nova Obra</span>
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {myBooks.length > 0 ? (
            <div className="flex flex-col gap-4">
              {myBooks.map((b) => {
                const isFeaturedActive = !!b.isFeatured;
                const isPublic = b.isPublic !== false;

                return (
                  <div
                    key={b.id}
                    className="p-4 bg-[#13151C] border border-[#2D3139] rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4 hover:border-[#CBB26A]/35 transition-all"
                  >
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                      <div className="shrink-0">
                        <BookCover book={b} size="sm" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-serif font-bold text-sm sm:text-base text-white truncate">
                          {b.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-400 mt-1">
                          <span className="font-bold text-[#CBB26A]">{b.genre || 'Poesia'}</span>
                          <span>•</span>
                          <span>{b.chapters?.length || 0} capítulos</span>
                          <span>•</span>
                          {isPublic ? (
                            <span className="text-emerald-400 flex items-center gap-0.5">
                              <Globe className="w-3 h-3" /> Público
                            </span>
                          ) : (
                            <span className="text-amber-400 flex items-center gap-0.5" title="Sua obra precisa estar publicada para que as pessoas possam ler">
                              <Lock className="w-3 h-3" /> Rascunho Privado
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="w-full sm:w-auto flex justify-end shrink-0 select-none">
                      {isFeaturedActive ? (
                        <div className="flex items-center gap-1.5 bg-emerald-950/40 text-emerald-400 border border-emerald-800/40 px-3 py-1.5 rounded-lg text-xs font-semibold">
                          <CheckCircle className="w-4 h-4 text-emerald-400" />
                          <span>Destaque Ativo</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            if (!isPublic) {
                              alert("Esta obra está salva em rascunho privado. Recomendamos publicá-la primeiro no menu 'Escrever' para que os leitores consigam acessá-la ao clicar no anúncio.");
                            }
                            onPromoteClick(b);
                          }}
                          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-[#CBB26A] to-[#B69A56] hover:from-[#d6bd7a] hover:to-[#cbb26a] text-[#0A0B0D] font-bold text-xs py-2 px-4 rounded-lg transition-colors cursor-pointer shadow-sm active:scale-95"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Impulsionar Obra</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 border border-dashed border-[#2D3139] rounded-xl bg-[#13151C]/50 space-y-3">
              <p className="text-xs text-gray-400 font-sans">
                Você ainda não possui obras criadas ou rascunhos para anunciar.
              </p>
              <button
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1.5 bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] text-xs font-bold py-2 px-4 rounded-lg cursor-pointer transition-all active:scale-95"
              >
                <span>Escrever Primeiro Livro</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
