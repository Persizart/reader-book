import { useState, useEffect } from 'react';
import { 
  ArrowLeft, BookOpen, Edit3, Trash2, Plus, Play, Calendar, Star, Globe, 
  Lock, Heart, Bookmark, Download, Tag, Coins, LockKeyhole, AlertCircle, 
  Sparkles, TrendingUp, ShieldAlert, Check, FileText 
} from 'lucide-react';
import { Book, UserInteraction, UserProfile } from '../types';
import BookCover from './BookCover';
import { 
  fetchBookInteractionsFirestore, 
  createInteractionFirestore, 
  deleteInteractionFirestore, 
  updateBookFirestore 
} from '../utils/firebase';
import BookCommentsSection from './BookCommentsSection';

interface BookDetailViewProps {
  book: Book;
  onBack: () => void;
  onReadChapter: (chapterIdx: number) => void;
  onAddChapter: () => void;
  onEditChapter: (chapterIdx: number) => void;
  onDeleteChapter: (chapterIdx: number) => void;
  onEditBook: () => void;
  userRole: 'admin' | 'leitor';
  currentUser: any;
  onLoginTrigger: () => void;
  onUpdateBook?: (updatedBook: Book) => void;
  userProfile?: UserProfile | null;
  onBuyBook?: (book: Book) => Promise<void>;
  onOpenSubscription?: () => void;
}

export default function BookDetailView({
  book,
  onBack,
  onReadChapter,
  onAddChapter,
  onEditChapter,
  onDeleteChapter,
  onEditBook,
  userRole,
  currentUser,
  onLoginTrigger,
  onUpdateBook,
  userProfile,
  onBuyBook,
  onOpenSubscription,
}: BookDetailViewProps) {
  const chapters = book.chapters || [];
  const isOwner = currentUser && book.creatorId === currentUser.uid;
  const canManage = isOwner || userRole === 'admin';

  const [interactions, setInteractions] = useState<UserInteraction[]>([]);
  const [loadingInteractions, setLoadingInteractions] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [isVisibilityLoading, setIsVisibilityLoading] = useState(false);

  const handleToggleVisibility = async () => {
    if (!currentUser || isVisibilityLoading) return;
    setIsVisibilityLoading(true);
    const nextPublicState = !book.isPublic;
    
    const updatedBook: Book = {
      ...book,
      isPublic: nextPublicState,
      updatedAt: new Date().toISOString()
    };

    try {
      await updateBookFirestore(book.id, updatedBook);
      if (onUpdateBook) {
        onUpdateBook(updatedBook);
      }
    } catch (err: any) {
      console.error("Erro ao alternar visibilidade:", err);
      alert("Falha ao salvar a nova visibilidade na nuvem.");
    } finally {
      setIsVisibilityLoading(false);
    }
  };

  // Author Sales Setup states
  const [isForSale, setIsForSale] = useState(book.isForSale || false);
  const [salePrice, setSalePrice] = useState<number>(book.salePrice || 19.90);
  const [salesSaving, setSalesSaving] = useState(false);
  const [salesMessage, setSalesMessage] = useState("");

  const [buyLoading, setBuyLoading] = useState(false);
  const [buyError, setBuyError] = useState("");

  // Helper to strip HTML markup for plain text downloads
  const stripHtml = (html: string) => {
    const tmp = document.createElement("DIV");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  useEffect(() => {
    let active = true;
    const loadInteractions = async () => {
      setLoadingInteractions(true);
      try {
        const data = await fetchBookInteractionsFirestore(book.id);
        if (active && data) {
          setInteractions(data);
        }
      } catch (err) {
        console.error("Erro ao carregar interações do livro:", err);
      } finally {
        if (active) setLoadingInteractions(false);
      }
    };
    loadInteractions();
    return () => { active = false; };
  }, [book.id]);

  // Hook to automatically increment views once on display
  useEffect(() => {
    const incrementView = async () => {
      try {
        const nextViews = (book.viewsCount || 0) + 1;
        const updatedBook = { ...book, viewsCount: nextViews };
        
        if (onUpdateBook) {
          onUpdateBook(updatedBook);
        }
        await updateBookFirestore(book.id, updatedBook);
      } catch (error) {
        console.error("Failed to increment viewsCount on book:", error);
      }
    };

    incrementView();
  }, [book.id]);

  const handleToggle = async (type: 'like' | 'favorite' | 'save') => {
    if (!currentUser) {
      onLoginTrigger();
      return;
    }

    const interactionId = `${currentUser.uid}_${book.id}_${type}`;
    const existing = interactions.find(i => i.id === interactionId);

    if (existing) {
      const updated = interactions.filter(i => i.id !== interactionId);
      setInteractions(updated);
      try {
        await deleteInteractionFirestore(interactionId);
        if (type === 'like') {
          const nextLikes = Math.max(0, (book.likesCount || 0) - 1);
          const updatedBook = { ...book, likesCount: nextLikes };
          if (onUpdateBook) onUpdateBook(updatedBook);
          await updateBookFirestore(book.id, updatedBook);
        }
      } catch (err) {
        console.error("Erro ao apagar interação:", err);
        setInteractions([...updated, existing]);
      }
    } else {
      const newInteraction: UserInteraction = {
        id: interactionId,
        userId: currentUser.uid,
        bookId: book.id,
        type,
        createdAt: new Date().toISOString()
      };
      const updated = [...interactions, newInteraction];
      setInteractions(updated);
      try {
        await createInteractionFirestore(newInteraction);
        if (type === 'like') {
          const nextLikes = (book.likesCount || 0) + 1;
          const updatedBook = { ...book, likesCount: nextLikes };
          if (onUpdateBook) onUpdateBook(updatedBook);
          await updateBookFirestore(book.id, updatedBook);
        }
      } catch (err) {
        console.error("Erro ao salvar interação:", err);
        setInteractions(interactions.filter(i => i.id !== interactionId));
      }
    }
  };

  // EPUB/PDF Premium File Downloader Trigger
  const handleDownloadFile = (format: 'epub' | 'pdf') => {
    if (!userProfile?.subscriptionPlan) {
      // Prompt modal
      if (onOpenSubscription) onOpenSubscription();
      return;
    }

    if (format === 'epub') {
        const titleClean = book.title.toUpperCase();
        const headers = `
=============================================
             ${titleClean}
=============================================
Autor: ${book.creatorName || 'Autor Independente'}
Gênero: ${book.genre || 'Geral'}
Exportado em: ${new Date().toLocaleDateString('pt-BR')}
Formato: EPUB
Licença: DRM Free - Premium Club ReaderBook

------------------ SINOPSE ------------------
${book.description || 'Sem sinopse.'}

=============================================
`;

        const body = chapters.map((ch, i) => `
---------------------------------------------
CAPÍTULO ${i + 1}: ${ch.title.toUpperCase()}
---------------------------------------------
${stripHtml(ch.content || 'Este capítulo não contém conteúdo.')}
`).join('\n\n');

        const finalFileText = headers + body;
        const blob = new Blob([finalFileText], { type: 'application/epub+zip;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `${book.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_readerbook.epub`;
        link.click();
        URL.revokeObjectURL(url);
    } else {
        setPdfLoading(true);

        import('jspdf').then(async ({ jsPDF }) => {
            const html2canvas = (await import('html2canvas')).default;
            
            const pdf = new jsPDF('p', 'mm', 'a4');
            const canvasPageHeight = (794 * 297) / 210;

            const prepareHtmlContent = async (htmlContent: string) => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(htmlContent, 'text/html');
                const imgs = Array.from(doc.querySelectorAll('img'));
                
                for (const img of imgs) {
                    const src = img.getAttribute('src');
                    if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
                        try {
                            const res = await fetch(src, { mode: 'cors' });
                            if (res.ok) {
                                const blob = await res.blob();
                                const base64 = await new Promise<string>((resolve, reject) => {
                                    const reader = new FileReader();
                                    reader.onloadend = () => resolve(reader.result as string);
                                    reader.onerror = reject;
                                    reader.readAsDataURL(blob);
                                });
                                img.setAttribute('src', base64);
                            }
                        } catch (err) {
                            console.warn("Failed to convert image to base64, setting crossorigin:", src, err);
                            img.setAttribute('crossorigin', 'anonymous');
                        }
                    }
                }
                return doc.body.innerHTML;
            };

            const container = document.createElement('div');
            container.style.position = 'absolute';
            container.style.left = '-9999px';
            container.style.top = '0';
            container.style.width = '794px';
            container.style.backgroundColor = '#ffffff';
            container.style.color = '#111827';
            container.style.fontFamily = '"Inter", "Helvetica Neue", Arial, sans-serif';
            container.style.fontSize = '15px';
            container.style.lineHeight = '1.7';
            container.style.boxSizing = 'border-box';
            document.body.appendChild(container);

            let isFirstPage = true;

            const appendCanvasToPdf = (canvas: HTMLCanvasElement) => {
                let remainingHeight = canvas.height;
                let sourceY = 0;
                
                while (remainingHeight > 0) {
                    if (!isFirstPage) {
                        pdf.addPage();
                    }
                    isFirstPage = false;
                    
                    const sliceHeight = Math.min(canvasPageHeight, remainingHeight);
                    
                    const pageCanvas = document.createElement('canvas');
                    pageCanvas.width = canvas.width;
                    pageCanvas.height = sliceHeight;
                    
                    const ctx = pageCanvas.getContext('2d');
                    if (ctx) {
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
                        ctx.drawImage(
                            canvas,
                            0, sourceY,
                            canvas.width, sliceHeight,
                            0, 0,
                            canvas.width, sliceHeight
                        );
                    }
                    
                    const imgData = pageCanvas.toDataURL('image/jpeg', 0.9);
                    const destHeightMm = (sliceHeight * 210) / canvas.width;
                    pdf.addImage(imgData, 'JPEG', 0, 0, 210, destHeightMm, undefined, 'FAST');
                    
                    remainingHeight -= sliceHeight;
                    sourceY += sliceHeight;
                }
            };

            try {
                // COVER PAGE
                container.innerHTML = `
                    <div style="padding: 60px 50px; display: flex; flex-direction: column; justify-content: center; min-height: 1050px; box-sizing: border-box;">
                        <div style="border: 2px solid #CBB26A; padding: 40px; display: flex; flex-direction: column; justify-content: space-between; flex-grow: 1; height: 100%;">
                            <div style="margin-top: 60px; text-align: center;">
                                <h1 style="font-size: 38px; font-weight: 800; color: #111827; margin: 0 0 15px 0; line-height: 1.2; font-family: sans-serif; letter-spacing: -0.02em;">
                                    ${book.title}
                                </h1>
                                <p style="font-size: 18px; color: #CBB26A; font-weight: 600; margin: 0; text-transform: uppercase; letter-spacing: 0.1em;">
                                    ${book.genre || 'Geral'}
                                </p>
                            </div>
                            
                            <div style="text-align: center; margin: 80px 0;">
                                <p style="font-size: 14px; text-transform: uppercase; color: #6B7280; letter-spacing: 0.15em; margin: 0 0 10px 0;">Escrito por</p>
                                <p style="font-size: 20px; font-weight: 700; color: #1F2937; margin: 0;">
                                    ${book.creatorName || 'Autor Independente'}
                                </p>
                            </div>

                            <div style="margin-bottom: 60px;">
                                <h3 style="font-size: 14px; text-transform: uppercase; color: #CBB26A; font-weight: 700; letter-spacing: 0.05em; border-bottom: 1px solid #E5E7EB; padding-bottom: 8px; margin: 0 0 15px 0;">
                                    Sinopse
                                </h3>
                                <p style="font-size: 14px; color: #4B5563; line-height: 1.6; margin: 0; text-align: justify; white-space: pre-line;">
                                    ${book.description || 'Sem descrição.'}
                                </p>
                            </div>

                            <div style="text-align: center; border-top: 1px solid #E5E7EB; padding-top: 20px; font-size: 11px; color: #9CA3AF; display: flex; justify-content: space-between; align-items: center;">
                                <span>Exportado em: ${new Date().toLocaleDateString('pt-BR')}</span>
                                <span style="font-weight: bold; color: #CBB26A; letter-spacing: 0.05em;">CLUB PREMIUM - READERBOOK</span>
                            </div>
                        </div>
                    </div>
                `;

                // Render Cover Page
                const coverCanvas = await html2canvas(container, {
                    useCORS: true,
                    allowTaint: true,
                    scale: 1.5,
                    logging: false,
                });
                appendCanvasToPdf(coverCanvas);

                // CHAPTERS
                for (let i = 0; i < chapters.length; i++) {
                    const ch = chapters[i];
                    
                    // Convert images to base64
                    const parsedContent = await prepareHtmlContent(ch.content || '');

                    container.innerHTML = `
                        <div style="padding: 60px 50px; min-height: 1050px; box-sizing: border-box; display: flex; flex-direction: column;">
                            <div style="border-bottom: 1px solid #E5E7EB; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-end;">
                                <span style="font-size: 12px; font-weight: bold; color: #CBB26A; text-transform: uppercase; letter-spacing: 0.05em;">
                                    ${book.title}
                                </span>
                                <span style="font-size: 11px; color: #9CA3AF;">
                                    Capítulo ${i + 1} de ${chapters.length}
                                </span>
                            </div>
                            
                            <h2 style="font-size: 26px; font-weight: 800; color: #111827; margin: 0 0 35px 0; font-family: sans-serif; border-left: 4px solid #CBB26A; padding-left: 15px; line-height: 1.2;">
                                Capítulo ${i + 1}: ${ch.title}
                            </h2>
                            
                            <div style="color: #374151; font-size: 15px; line-height: 1.8; text-align: justify; flex-grow: 1;" class="pdf-chapter-rich-content">
                                ${parsedContent || '<p style="color: #9CA3AF; font-style: italic;">Este capítulo não contém conteúdo.</p>'}
                            </div>
                            
                            <div style="margin-top: 40px; border-top: 1px dashed #E5E7EB; padding-top: 15px; text-align: center; font-size: 11px; color: #9CA3AF;">
                                ReaderBook Premium • Página do Capítulo ${i + 1}
                            </div>
                        </div>
                    `;

                    const styleTag = document.createElement('style');
                    styleTag.innerHTML = `
                        .pdf-chapter-rich-content p {
                            margin-top: 0;
                            margin-bottom: 16px;
                            text-indent: 0;
                        }
                        .pdf-chapter-rich-content img {
                            display: block;
                            max-width: 100%;
                            height: auto;
                            margin: 25px auto;
                            border-radius: 8px;
                            box-shadow: 0 4px 12px rgba(0,0,0,0.08);
                        }
                        .pdf-chapter-rich-content h1, .pdf-chapter-rich-content h2, .pdf-chapter-rich-content h3 {
                            color: #111827;
                            font-weight: 700;
                            margin-top: 24px;
                            margin-bottom: 12px;
                        }
                        .pdf-chapter-rich-content ul, .pdf-chapter-rich-content ol {
                            margin-top: 0;
                            margin-bottom: 16px;
                            padding-left: 24px;
                        }
                        .pdf-chapter-rich-content li {
                            margin-bottom: 6px;
                        }
                        .pdf-chapter-rich-content blockquote {
                            margin: 20px 0;
                            padding: 10px 20px;
                            border-left: 4px solid #D1D5DB;
                            background-color: #F9FAFB;
                            color: #4B5563;
                            font-style: italic;
                        }
                        .pdf-chapter-rich-content strong {
                            color: #111827;
                            font-weight: 700;
                        }
                        .pdf-chapter-rich-content em {
                            font-style: italic;
                        }
                    `;
                    container.appendChild(styleTag);

                    const chapterCanvas = await html2canvas(container, {
                        useCORS: true,
                        allowTaint: true,
                        scale: 1.5,
                        logging: false,
                    });
                    appendCanvasToPdf(chapterCanvas);
                }

                pdf.save(`${book.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_readerbook.pdf`);
                
            } catch (err) {
                console.error("Error generating PDF:", err);
            } finally {
                if (document.body.contains(container)) {
                    document.body.removeChild(container);
                }
                setPdfLoading(false);
            }
        });
    }
  };

  // Author Configuration Updates
  const handleSaveSalesSettings = async () => {
    setSalesSaving(true);
    setSalesMessage("");
    try {
      const updated = {
        ...book,
        isForSale,
        salePrice: Number(salePrice)
      };
      await updateBookFirestore(book.id, updated);
      if (onUpdateBook) onUpdateBook(updated);
      setSalesMessage("Configurações de vendas atualizadas com sucesso!");
      setTimeout(() => setSalesMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setSalesMessage("Falha ao atualizar parâmetros de venda.");
    } finally {
      setSalesSaving(false);
    }
  };

  // Purchase volume transaction handler
  const handlePurchaseBook = async () => {
    if (!currentUser) {
      onLoginTrigger();
      return;
    }
    setBuyLoading(true);
    setBuyError("");
    try {
      if (onBuyBook) {
        await onBuyBook(book);
      }
    } catch (err: any) {
      setBuyError(err.message || "Erro desconhecido ao comprar.");
    } finally {
      setBuyLoading(false);
    }
  };

  const hasLiked = currentUser ? interactions.some(i => i.type === 'like' && i.userId === currentUser.uid) : false;
  const hasFavorited = currentUser ? interactions.some(i => i.type === 'favorite' && i.userId === currentUser.uid) : false;
  const hasSaved = currentUser ? interactions.some(i => i.type === 'save' && i.userId === currentUser.uid) : false;

  const likeCount = interactions.filter(i => i.type === 'like').length;
  const favoriteCount = interactions.filter(i => i.type === 'favorite').length;
  const saveCount = interactions.filter(i => i.type === 'save').length;

  const formatDate = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  };

  const totalWords = chapters.reduce((sum, ch) => sum + (ch.wordCount || 0), 0);
  const estReadingTime = Math.ceil(totalWords / 200);

  // Check paywall block
  const isPurchased = userProfile?.purchasedBookIds?.includes(book.id) || false;
  const isGated = false; // book.isForSale && !isOwner && userRole !== 'admin' && !isPurchased;

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8 animate-fade-in text-[#E2E8F0]" id={`book-detail-view-${book.id}`}>
      <button
        onClick={onBack}
        id="btn-back-to-library"
        className="flex items-center gap-2 text-sm text-[#A0AEC0] hover:text-[#CBB26A] transition-colors mb-8 group cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Voltar</span>
      </button>

      <section className="bg-[#13151C] border border-[#2D3139] rounded-2xl p-6 md:p-10 mb-8 shadow-lg relative overflow-hidden">
        {/* Abstract design elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#CBB26A]/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="flex flex-col md:flex-row gap-8 items-start relative z-10">
          <div className="mx-auto md:mx-0 shrink-0 select-none">
            <div className="relative">
              <BookCover book={book} size="lg" />
              {book.isFeatured && (
                <span className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-500 to-rose-500 p-1.5 rounded-full shadow-lg border border-[#0A0B0D]" title="Em Destaque">
                  <TrendingUp className="w-3.5 h-3.5 text-black" />
                </span>
              )}
            </div>
            
            {canManage && (
              <button
                onClick={onEditBook}
                id="btn-edit-book-meta"
                className="mt-4 w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-lg bg-[#0F1115] border border-[#2D3139] text-[#E2E8F0] hover:bg-[#2D3139] hover:text-white transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#CBB26A]" />
                <span>Editar metadados</span>
              </button>
            )}
          </div>

          <div className="flex-1 w-full text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-2">
              <span className="text-xs uppercase tracking-wider font-semibold text-[#CBB26A] bg-[#CBB26A]/10 px-2.5 py-1 rounded">
                {book.genre || 'Poesia'}
              </span>
              
              {isOwner && (
                book.isPublic === false ? (
                  <button
                    onClick={handleToggleVisibility}
                    disabled={isVisibilityLoading}
                    title="Esta obra está privada. Clique para publicá-la para todos os leitores."
                    className="text-[11px] font-semibold text-amber-400 bg-amber-950/25 px-2.5 py-1 rounded border border-amber-900/20 flex items-center gap-1 hover:bg-amber-900/40 hover:text-amber-300 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isVisibilityLoading ? (
                      <span className="w-3 h-3 border border-amber-400 border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    <span>Privado / Rascunho (Clique para Publicar)</span>
                  </button>
                ) : (
                  <button
                    onClick={handleToggleVisibility}
                    disabled={isVisibilityLoading}
                    title="Esta obra está pública. Clique para torná-la privada (apenas para você)."
                    className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/20 px-2.5 py-1 rounded border border-emerald-900/20 flex items-center gap-1 hover:bg-emerald-950/40 hover:text-emerald-300 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isVisibilityLoading ? (
                      <span className="w-3 h-3 border border-emerald-400 border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      <Globe className="w-3 h-3" />
                    )}
                    <span>Público / Publicado (Clique para Ocultar)</span>
                  </button>
                )
              )}

              {chapters.length > 0 && (
                <span className="text-xs text-[#A0AEC0] bg-[#0F1115] border border-[#2D3139] px-2 py-1 rounded">
                  {chapters.length} cap.
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl md:text-4.5xl font-bold text-white tracking-tight leading-tight">
              {book.title}
            </h1>

            {book.creatorName && (
              <p className="text-xs text-gray-400 mt-1 font-sans">
                Por <span className="text-[#CBB26A] font-medium">{book.creatorName}</span>
              </p>
            )}

            <div className="flex items-center justify-center md:justify-start gap-4 text-xs text-gray-400 mt-2 mb-4">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#CBB26A]" />
                <span>Criado em: {formatDate(book.createdAt)}</span>
              </span>
              <span className="flex items-center gap-1 text-sky-400 font-mono font-bold">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{(book.viewsCount || 0).toLocaleString()} views</span>
              </span>
            </div>

            {/* Premium EPUB / PDF download panel */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-5 select-none" id="premium-export-downloads">
              <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block mr-1">Baixar Digital:</span>
              
              {book.pdfUrl && (
                <a
                  href={`/api/pdf-proxy?url=${encodeURIComponent(book.pdfUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border bg-[#14161F] hover:bg-neutral-800 border-neutral-800 text-neutral-400 hover:text-white"
                  title="Ler PDF"
                >
                  <FileText className="w-3 h-3" />
                  <span>Ler PDF</span>
                </a>
              )}
              
              <button
                onClick={() => handleDownloadFile('epub')}
                className={`py-1 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                  userProfile?.subscriptionPlan
                    ? 'bg-amber-600/10 hover:bg-amber-600/20 border-amber-500/40 text-amber-400'
                    : 'bg-[#14161F] hover:bg-neutral-800 border-neutral-800 text-neutral-400 hover:text-white'
                }`}
                title={userProfile?.subscriptionPlan ? "Download as .epub file" : "Funcionalidade exclusiva do Club Premium"}
              >
                <Download className="w-3 h-3" />
                <span>ePUB format</span>
              </button>

              <button
                onClick={() => handleDownloadFile('pdf')}
                disabled={pdfLoading}
                className={`py-1 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                  userProfile?.subscriptionPlan
                    ? pdfLoading
                      ? 'bg-amber-600/25 border-amber-500/20 text-amber-400/50 cursor-not-allowed clickable-disabled'
                      : 'bg-amber-600/10 hover:bg-amber-600/20 border-amber-500/40 text-amber-400'
                    : 'bg-[#14161F] hover:bg-neutral-800 border-neutral-800 text-neutral-400 hover:text-white'
                }`}
                title={userProfile?.subscriptionPlan ? "Download as formatted .pdf text" : "Funcionalidade exclusiva do Club Premium"}
              >
                {pdfLoading ? (
                  <>
                    <span className="w-3 h-3 border-2 border-amber-400 border-t-white rounded-full animate-spin"></span>
                    <span>Gerando PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3 h-3" />
                    <span>PDF layout</span>
                  </>
                )}
              </button>

              {!userProfile?.subscriptionPlan && (
                <span 
                  onClick={onOpenSubscription}
                  className="text-[9px] text-[#CBB26A] hover:underline cursor-pointer flex items-center gap-1 font-mono hover:brightness-110 ml-1 animate-pulse"
                >
                  (★ Clique para liberar)
                </span>
              )}
            </div>

            {/* Interaction Action Row (Like, Favorite, Save) */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-3.5 mb-5 select-none" id="reader-interactions-row">
              <button
                id="btn-like-book"
                onClick={() => handleToggle('like')}
                disabled={loadingInteractions}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all duration-200 ${
                  hasLiked 
                    ? 'bg-rose-500/10 border-rose-500/35 text-rose-400 hover:bg-rose-500/20 shadow-xs' 
                    : 'bg-[#101217] border-[#2D3139] text-[#A0AEC0] hover:text-[#E2E8F0] hover:border-white/20'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 transition-transform duration-350 ${hasLiked ? 'fill-rose-500 text-rose-500 scale-110 animate-pulse' : ''}`} />
                <span>Curtir</span>
                <span className="font-mono text-[10px] px-1.5 py-0.25 bg-[#000000]/30 rounded-full">{likeCount}</span>
              </button>

              <button
                id="btn-favorite-book"
                onClick={() => handleToggle('favorite')}
                disabled={loadingInteractions}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all duration-200 ${
                  hasFavorited 
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-400 hover:bg-amber-500/20 shadow-xs' 
                    : 'bg-[#101217] border-[#2D3139] text-[#A0AEC0] hover:text-[#E2E8F0] hover:border-white/20'
                }`}
              >
                <Star className={`w-3.5 h-3.5 transition-transform duration-350 ${hasFavorited ? 'fill-amber-400 text-amber-400 scale-110' : ''}`} />
                <span>Favoritar</span>
                <span className="font-mono text-[10px] px-1.5 py-0.25 bg-[#000000]/30 rounded-full">{favoriteCount}</span>
              </button>

              <button
                id="btn-save-book"
                onClick={() => handleToggle('save')}
                disabled={loadingInteractions}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all duration-200 ${
                  hasSaved 
                    ? 'bg-[#CBB26A]/10 border-[#CBB26A]/35 text-[#CBB26A] hover:bg-[#CBB26A]/20 shadow-xs' 
                    : 'bg-[#101217] border-[#2D3139] text-[#A0AEC0] hover:text-[#E2E8F0] hover:border-white/20'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 transition-transform duration-350 ${hasSaved ? 'fill-[#CBB26A] text-[#CBB26A] scale-110' : ''}`} />
                <span>Salvar</span>
                <span className="font-mono text-[10px] px-1.5 py-0.25 bg-[#000000]/30 rounded-full">{saveCount}</span>
              </button>
            </div>

            <div className="border-t border-[#2D3139]/60 pt-4 mt-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#CBB26A]/90 mb-2 font-sans">
                Sinopse / Descrição
              </h2>
              <p className="text-sm md:text-base text-[#E2E8F0]/95 italic font-serif leading-relaxed whitespace-pre-wrap text-left">
                {book.description || 'Nenhuma sinopse fornecida para esta obra.'}
              </p>
            </div>

            {chapters.length > 0 && (
              <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t border-[#2D3139]/40 text-xs text-[#A0AEC0]">
                <div>
                  <span className="font-semibold text-white">Total de Palavras:</span> {totalWords.toLocaleString('pt-BR')}
                </div>
                <div className="hidden sm:block text-[#2D3139]">|</div>
                <div>
                  <span className="font-semibold text-white">Tempo de Leitura:</span> {estReadingTime} min
                </div>
              </div>
            )}
          </div>
        </div>
      </section>



      {/* GATEWAY PAYWALL BLOCK (REPLACES SUMMARY IF BOOK IS FOR SALE AND READER DOES NOT OWN IT) */}
      {isGated ? (
        <section className="bg-[#13151C] border border-[#2D3139] p-6 md:p-8 rounded-2xl shadow-xl mb-12 relative overflow-hidden" id="paywall-checkout-container">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#CBB26A]/5 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 items-stretch">
            {/* Esquerda: Detalhes, Benefícios e Garantias */}
            <div className="md:col-span-3 flex flex-col justify-between space-y-6">
              <div className="space-y-4 text-left">
                <span className="text-[9px] uppercase font-bold tracking-[0.25em] text-[#CBB26A] bg-[#CBB26A]/10 px-2.5 py-1 rounded inline-block">
                  Aquisição Única de Obra Digital
                </span>
                
                <h3 className="font-serif text-2xl md:text-3xl font-black text-white leading-tight">
                  Adquira o Acesso Completo
                </h3>
                
                <p className="text-xs md:text-sm text-gray-400 leading-relaxed font-sans">
                  Esta é uma publicação exclusiva de <strong className="text-white font-medium">{book.creatorName || "Autor Independente"}</strong>. 
                  Ao adquirir o volume digital, você desbloqueia o sumário completo e todos os capítulos deste livro por tempo ilimitado.
                </p>
              </div>

              {/* Grid de benefícios */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-2 text-left font-sans">
                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#CBB26A]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-[#CBB26A]" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-gray-200">Acesso Vitalício</h5>
                    <p className="text-[10px] text-gray-400 mt-0.5">Leia quando quiser, sem prazos ou de forma offline.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#CBB26A]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-[#CBB26A]" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-gray-200">Apoio Direto ao Autor</h5>
                    <p className="text-[10px] text-gray-400 mt-0.5">70% do valor líquido é transferido direto para o criador.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#CBB26A]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-[#CBB26A]" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-gray-200">Formatos Extras</h5>
                    <p className="text-[10px] text-gray-400 mt-0.5">Liberdade para baixar em formato EPUB e PDF na sua área.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-[#CBB26A]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-[#CBB26A]" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-gray-200">Leitura Sem Distrações</h5>
                    <p className="text-[10px] text-gray-400 mt-0.5">Leitura limpa, 100% livre de publicidades ou banners.</p>
                  </div>
                </div>
              </div>

              {/* Informação sobre o autor ou nota de rodapé discreta */}
              <div className="pt-4 border-t border-[#2D3139]/40 text-[10px] text-gray-500 font-sans flex items-center gap-2 text-left">
                <Sparkles className="w-3.5 h-3.5 text-[#CBB26A]/60 shrink-0 hidden" />
                <span>Leitura autenticada e transação integrada garantida pelo ReaderBook Club.</span>
              </div>
            </div>

            {/* Direita: Checkout Resumo & Checkout Button */}
            <div className="md:col-span-2 bg-[#181A22] border border-[#2D3139]/70 rounded-xl p-5 md:p-6 flex flex-col justify-between space-y-5 text-left">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest font-sans">Resumo do Pedido</span>
                  <Lock className="w-3.5 h-3.5 text-gray-500" />
                </div>
                
                <div className="border-b border-[#2D3139] pb-3">
                  <h4 className="text-[10px] text-gray-400 font-sans uppercase tracking-wider">Item e Licença</h4>
                  <p className="text-sm font-bold text-white font-serif truncate mt-1">
                    {book.title}
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-baseline font-sans">
                    <span className="text-xs text-gray-400">Preço do Volume:</span>
                    <span className="text-2xl font-serif font-black text-[#CBB26A]">R$ {book.salePrice?.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-gray-500 font-sans">
                    <span>Taxas de Processamento:</span>
                    <span className="text-[#CBB26A]">Isentas</span>
                  </div>
                </div>
              </div>

              {buyError && (
                <p className="text-xs text-rose-400 bg-rose-950/20 border border-rose-900/40 p-2.5 rounded-lg font-sans">
                  {buyError}
                </p>
              )}

              <div className="space-y-3.5">
                <button
                  onClick={handlePurchaseBook}
                  disabled={buyLoading}
                  className="w-full py-3 bg-[#CBB26A] hover:bg-[#DBC17A] disabled:bg-[#1C1D24] text-[#0A0B0D] font-bold text-xs uppercase tracking-widest rounded-lg shadow-md transition-all active:scale-[0.98] disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer font-sans"
                >
                  {buyLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-[#0A0B0D]/30 border-t-[#0A0B0D] rounded-full animate-spin"></div>
                      <span>Processando...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 fill-current" />
                      <span>Confirmar Compra</span>
                    </>
                  )}
                </button>

                <div className="space-y-2.5 pt-1.5 font-sans">
                  <div className="flex justify-center items-center gap-2 text-gray-500 text-[9px] font-medium uppercase tracking-wider">
                    <span className="flex items-center gap-0.5">🔒 SSL</span>
                    <span>•</span>
                    <span className="flex items-center gap-0.5">⚡ PIX / CARTÃO / BOLETO</span>
                    <span>•</span>
                    <span>CHECKOUT</span>
                  </div>
                  
                  {/* Bandeiras de pagamento desenhadas elegantemente com classes Tailwind CSS */}
                  <div className="flex items-center justify-center gap-2 opacity-50 hover:opacity-75 transition-opacity py-0.5 select-none pointer-events-none">
                    <div className="px-1.5 py-0.5 border border-gray-700 rounded text-[7px] font-extrabold tracking-wider text-gray-400 uppercase">Pix</div>
                    <div className="px-1.5 py-0.5 border border-gray-700 rounded text-[7px] font-semibold italic text-gray-400">VISA</div>
                    <div className="px-1.5 py-0.5 border border-gray-700 rounded text-[7px] font-semibold text-gray-400">MC</div>
                    <div className="px-1.5 py-0.5 border border-gray-700 rounded text-[7px] font-bold text-gray-400 leading-none">checkout</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* STANDARD SUMARIO RENDER */
        <section className="mb-12">
          <div className="flex items-center justify-between border-b border-[#2D3139] pb-4 mb-6">
            <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#CBB26A]" />
              <span>Sumário de Capítulos</span>
            </h2>
            {canManage && (
              <button
                id="btn-add-chapter-detail"
                onClick={onAddChapter}
                className="flex items-center gap-1.5 text-xs font-bold bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] py-2 px-3.5 rounded-lg shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Capítulo</span>
              </button>
            )}
          </div>

          {chapters.length > 0 ? (
            <div className="flex flex-col gap-3.5" id="chapters-detail-list">
              {chapters.map((c, idx) => (
                <div
                  key={idx}
                  className="group flex items-center justify-between p-4 bg-[#13151C] border border-[#2D3139] hover:border-[#CBB26A]/50 rounded-xl shadow-xs transition-all hover:translate-x-1"
                  id={`chapter-row-detail-${idx}`}
                >
                  <div 
                    onClick={() => onReadChapter(idx)}
                    className="flex-1 cursor-pointer pr-4"
                  >
                    <p className="font-serif text-base font-semibold text-[#E2E8F0] group-hover:text-[#CBB26A] transition-colors">
                      Capítulo {idx + 1}: {c.title}
                    </p>
                    <div className="flex items-center gap-3.5 text-xs text-[#A0AEC0] mt-1.5 font-sans">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 opacity-60 text-[#CBB26A]" />
                        {c.wordCount || 0} palavras
                      </span>
                      <span className="text-[#CBB26A]/70">•</span>
                      <span>Leitura de ~{Math.ceil((c.wordCount || 0) / 200)} min</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 select-none shrink-0 border-l border-[#2D3139]/40 pl-4">
                    {canManage ? (
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          onClick={() => onReadChapter(idx)}
                          title="Ler este capítulo"
                          className="p-1.5 hover:bg-[#0F1115] text-[#CBB26A] rounded-md transition-all cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                        <button
                          onClick={() => onEditChapter(idx)}
                          title="Editar capítulo"
                          className="p-1.5 hover:bg-[#0F1115] text-[#CBB26A] rounded-md transition-all cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteChapter(idx)}
                          title="Excluir capítulo"
                          className="p-1.5 hover:bg-red-950/40 text-red-400 rounded-md transition-all cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => onReadChapter(idx)}
                        className="flex items-center gap-1.5 py-1.5 px-3 rounded bg-[#CBB26A]/10 border border-[#CBB26A]/30 text-[#CBB26A] hover:bg-[#CBB26A] hover:text-[#0A0B0D] transition-all cursor-pointer font-bold text-xs"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Ler</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 px-4 border border-dashed border-[#2D3139] rounded-xl bg-[#13151C]/60">
              <p className="text-sm text-gray-400 italic">
                Este livro ainda não possui capítulos escritos.
              </p>
              {canManage ? (
                <button
                  onClick={onAddChapter}
                  className="mt-4 flex items-center gap-1.5 bg-[#0F1115] hover:bg-[#2D3139] border border-[#2D3139] text-xs text-white font-semibold py-2 px-4 rounded-lg mx-auto transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#CBB26A]" />
                  <span>Escrever Capítulo Um</span>
                </button>
              ) : (
                <p className="text-xs text-gray-500 mt-2 font-mono">
                  Aguarde o autor publicar os primeiros capítulos desta história.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Seção de Comentários e Insígnias de Conquistas */}
      <BookCommentsSection 
        book={book}
        currentUser={currentUser}
        userProfile={userProfile}
        onLoginTrigger={onLoginTrigger}
        userRole={userRole}
      />
    </div>
  );
}
