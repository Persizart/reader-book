import React, { useState, useRef, useEffect } from 'react';
import { X, Image, Trash2, Save, BookOpen } from 'lucide-react';
import { Book } from '../types';
import axios from 'axios';

interface BookModalProps {
  book: Book | null;
  onClose: () => void;
  onSave: (bookData: { title: string; genre: string; description: string; cover: string | null; pdfUrl?: string; chapters?: Array<{ title: string; content: string }>; isPublic?: boolean }, shouldPromote: boolean) => Promise<any> | any;
}

const GENRES = [
  'Ação',
  'Aventura',
  'Clássicos',
  'Conto',
  'Espiritual',
  'Fanfic',
  'Fantasia',
  'Ficção adolescente',
  'Ficção científica',
  'Ficção geral',
  'Ficção histórica',
  'Humor',
  'Literatura feminina',
  'Lobisomens',
  'Mistério',
  'Não ficção',
  'Outros gêneros',
  'Paranormal',
  'Poesia',
  'Romance',
  'Suspense',
  'Terror',
  'Vampiros'
];

export default function BookModal({ book, onClose, onSave }: BookModalProps) {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Romance');
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [generatedChapters, setGeneratedChapters] = useState<Array<{ title: string; content: string }> | undefined>(book?.chapters);
  const [generatingChapters, setGeneratingChapters] = useState(false);
  const [shouldPromote, setShouldPromote] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  
  const [epubUploading, setEpubUploading] = useState(false);
  const [epubName, setEpubName] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const epubInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setGenre(book.genre || 'Romance');
      setDescription(book.description || '');
      setCover(book.cover || null);
      setShouldPromote(!!book.isFeatured);
      setIsPublic(!!book.isPublic);
    } else {
      setTitle('');
      setGenre('Romance');
      setDescription('');
      setCover(null);
      setShouldPromote(false);
      setIsPublic(true);
    }
  }, [book]);

  const handleEpubUpload = async (file: File) => {
    if (!file) return;
    const isEpub = file.name.toLowerCase().endsWith('.epub') || file.type === 'application/epub+zip';
    if (!isEpub) {
      setErrorMessage('Por favor, envie um arquivo no formato EPUB.');
      return;
    }
    
    setEpubUploading(true);
    setErrorMessage('');
    setEpubName(file.name);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const { data } = await axios.post('/api/parse-epub', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (data.title) {
        setTitle(data.title);
      }
      if (data.chapters && data.chapters.length > 0) {
        setGeneratedChapters(data.chapters);
      } else {
        setErrorMessage('EPUB analisado, mas nenhum capítulo com conteúdo foi extraído.');
      }
    } catch (e: any) {
      console.error(e);
      const errMsg = e.response?.data?.error || e.message || 'Erro de conexão';
      setErrorMessage(`Falha ao ler o arquivo EPUB: ${errMsg}`);
    } finally {
      setEpubUploading(false);
    }
  };

  const compressImage = (file: File, maxWidth = 200, maxHeight = 300, quality = 0.5): Promise<{ dataUrl: string; blob: Blob }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const originalDataUrl = e.target?.result as string;
        const img = document.createElement('img');
        
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            if (width > height) {
              if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              }
            } else {
              if (height > maxHeight) {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ dataUrl: originalDataUrl, blob: file });
              return;
            }

            ctx.drawImage(img, 0, 0, width, height);
            
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            
            try {
              canvas.toBlob((blob) => {
                if (blob) {
                  resolve({ dataUrl, blob });
                } else {
                  resolve({ dataUrl, blob: file });
                }
              }, 'image/jpeg', quality);
            } catch (blobErr) {
              console.warn("canvas.toBlob failed, resolving with original file:", blobErr);
              resolve({ dataUrl, blob: file });
            }
          } catch (canvasErr) {
            console.warn("Canvas compression failed, falling back to original file:", canvasErr);
            resolve({ dataUrl: originalDataUrl, blob: file });
          }
        };

        img.onerror = () => {
          console.warn("Image onload failed, resolving with original file");
          resolve({ dataUrl: originalDataUrl, blob: file });
        };

        img.src = originalDataUrl;
      };

      reader.onerror = () => {
        console.warn("FileReader failed, resolving empty error state");
        resolve({ dataUrl: '', blob: file });
      };

      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    
    setErrorMessage('');
    setUploadingCover(true);
    
    try {
      // Compress first to optimize memory and keep within the <1MB Firestore limit
      const { dataUrl } = await compressImage(file);
      if (dataUrl) {
        setCover(dataUrl);
      } else {
        // Fallback: read original file as base64 DataURL directly
        const reader = new FileReader();
        reader.onload = (e) => {
          setCover(e.target?.result as string);
        };
        reader.readAsDataURL(file);
      }
    } catch (err: any) {
      console.error("Erro ao processar imagem:", err);
      // Ultimate absolute fallback: read the file as DataURL directly
      const reader = new FileReader();
      reader.onload = (e) => {
        setCover(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMessage('O título da obra é obrigatório.');
      return;
    }
    
    setIsSaving(true);
    setErrorMessage('');
    
    try {
      const success = await onSave({
        title: title.trim(),
        genre,
        description: description.trim(),
        cover,
        pdfUrl: book?.pdfUrl,
        chapters: generatedChapters,
        isPublic,
      }, shouldPromote);
      
      if (success === false) {
        setIsSaving(false);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Erro ao salvar alteração.');
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#0A0B0D]/90 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div 
        className="bg-[#1A1D23] border border-[#2D3139] w-full max-w-2xl rounded-2xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] text-[#E2E8F0]"
        id="book-modal-container"
      >
        <header className="flex items-center justify-between p-5 border-b border-[#2D3139] bg-[#0F1115]">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-[#E2E8F0]">
            {book ? `Editar Obra: ${book.title}` : 'Começar Nova História'}
          </h2>
          <button
            onClick={onClose}
            disabled={isSaving}
            id="btn-close-book-modal"
            className={`p-1 transition-all ${
              isSaving
                ? 'text-gray-600 cursor-not-allowed'
                : 'text-[#A0AEC0] hover:text-[#E2E8F0] hover:bg-[#2D3139] rounded-full cursor-pointer'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 flex flex-col md:flex-row gap-6">
          <div className="md:w-1/3 flex flex-col items-center gap-6">
            <div className="flex flex-col items-center">
                <span className="block text-xs font-bold uppercase tracking-widest text-[#CBB26A] mb-2 font-sans self-start">
                  Capa do Livro
                </span>
                <div
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-40 h-56 border-2 border-dashed border-[#2D3139] hover:border-[#CBB26A] rounded-xl flex flex-col items-center justify-center p-4 text-center cursor-pointer bg-[#0F1115] group relative overflow-hidden transition-all shadow-inner"
                  id="cover-dropzone-uploader"
                >
                  {uploadingCover ? (
                    <div className="flex flex-col items-center">
                      <div className="w-6 h-6 border-2 border-[#CBB26A] border-t-transparent rounded-full animate-spin mb-2" />
                      <span className="text-[10px] text-amber-500 font-semibold animate-pulse">Enviando capa...</span>
                    </div>
                  ) : cover ? (
                    <>
                      <img src={cover} alt="Preview" className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-[#0A0B0D]/70 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <span className="text-white text-xs font-semibold">Alterar Capa</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center">
                      <div className="h-10 w-10 bg-[#1A1D23] rounded-full flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                        <Image className="w-5 h-5 text-[#CBB26A]" />
                      </div>
                      <span className="text-xs text-[#A0AEC0] font-semibold">Arraste a capa</span>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />
            </div>

            <div className="flex flex-col items-center w-full gap-4">
                <div className="w-full">
                    <span className="block text-xs font-bold uppercase tracking-widest text-[#CBB26A] mb-2 font-sans self-start">
                      Arquivo EPUB (Opcional)
                    </span>
                    
                    <div 
                        onClick={() => epubInputRef.current?.click()}
                        className="w-full border-2 border-dashed border-[#2D3139] hover:border-[#CBB26A] rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-[#0F1115] transition-all"
                    >
                        {epubUploading ? (
                            <span className="text-xs text-amber-500 font-semibold animate-pulse">Lendo ePUB...</span>
                        ) : epubName ? (
                             <div className="flex items-center gap-2 text-emerald-400">
                                 <BookOpen className="w-5 h-5"/>
                                 <span className="text-xs font-semibold truncate max-w-[120px]">EPUB carregado</span>
                             </div>
                        ) : (
                             <div className="flex flex-col items-center">
                                 <BookOpen className="w-6 h-6 text-[#A0AEC0] mb-1"/>
                                 <span className="text-xs text-[#A0AEC0] font-semibold">EPUB completo</span>
                             </div>
                        )}
                    </div>
                    <input
                      type="file"
                      ref={epubInputRef}
                      onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleEpubUpload(file);
                      }}
                      accept=".epub,application/epub+zip"
                      className="hidden"
                    />
                </div>

                {generatedChapters && generatedChapters.length > 0 && (
                  <div className="w-full bg-[#0F1115] border border-[#2D3139] rounded-xl p-3 flex flex-col gap-2 relative overflow-hidden transition-all">
                    <div className="flex justify-between items-center border-b border-[#2D3139] pb-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 font-sans">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        {generatedChapters.length} {generatedChapters.length === 1 ? 'Capítulo' : 'Capítulos'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setGeneratedChapters(undefined);
                          setEpubName(null);
                        }}
                        className="text-[9px] text-[#CBB26A] hover:text-white transition-colors font-bold font-sans cursor-pointer uppercase tracking-wider bg-transparent border-none outline-none"
                      >
                        Limpar
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto pr-1 flex flex-col gap-1 scrollbar-thin">
                      {generatedChapters.map((ch, idx) => {
                        const words = ch.wordCount || ch.content.split(/\s+/).filter(Boolean).length;
                        return (
                          <div key={`idx-${idx}`} className="flex items-center justify-between py-1 px-2 hover:bg-[#1A1D23] bg-[#16191E]/30 rounded-lg transition-colors border border-transparent hover:border-[#2D3139]/30">
                            <span className="text-[11px] font-serif italic truncate max-w-[115px] text-gray-300">
                              {idx + 1}. {ch.title}
                            </span>
                            <span className="text-[9px] font-mono text-[#CBB26A]/80 shrink-0">
                              {words} pal.
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            <div className="form-group">
              <label htmlFor="book-title-input" className="block text-xs font-bold uppercase tracking-widest text-[#CBB26A] mb-1.5 font-sans">
                Título *
              </label>
              <input
                type="text"
                id="book-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Insira o nome de sua nova criação..."
                className="w-full px-3.5 py-2 border border-[#2D3139] rounded-lg bg-[#1A1D23] text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all font-serif italic text-base"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="book-genre-select" className="block text-xs font-bold uppercase tracking-widest text-[#CBB26A] mb-1.5 font-sans">
                Gênero Literário
              </label>
              <select
                id="book-genre-select"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3.5 py-2 border border-[#2D3139] rounded-lg bg-[#1A1D23] text-sm text-[#E2E8F0] focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all cursor-pointer"
              >
                {GENRES.map(g => (
                  <option key={g} value={g} className="bg-[#1A1D23] text-[#E2E8F0]">{g}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="book-synopsis-textarea" className="block text-xs font-bold uppercase tracking-widest text-[#CBB26A] mb-1.5 font-sans">
                Sinopse / Sobre a Obra
              </label>
              <textarea
                id="book-synopsis-textarea"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Escreva uma bela introdução ou sinopse da história que prenda os seus leitores..."
                className="w-full px-3.5 py-2 border border-[#2D3139] rounded-lg bg-[#1A1D23] text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all font-serif resize-none"
              />
            </div>

            <div className="form-group bg-[#0F1115] p-3.5 rounded-xl border border-[#2D3139] transition-all mt-1">
              <label className="text-xs font-bold uppercase tracking-widest text-[#CBB26A] block mb-2 font-sans">
                Visibilidade da Obra (Publicação)
              </label>
              <div className="flex items-center gap-3 justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold text-[#E2E8F0] flex items-center gap-1.5">
                    {isPublic ? 'Público / Publicado' : 'Privado / Rascunho'}
                  </span>
                  <span className="text-[10px] text-[#A0AEC0] max-w-sm font-sans leading-relaxed">
                    {isPublic 
                      ? 'Qualquer visitante da plataforma poderá descobrir, avaliar e ler os capítulos desta obra.' 
                      : 'Somente você (como autor) poderá ver e acessar esta obra.'}
                  </span>
                </div>
                <button
                  type="button"
                  id="btn-toggle-modal-ispublic"
                  onClick={() => setIsPublic(!isPublic)}
                  className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isPublic ? 'bg-emerald-500' : 'bg-[#2D3139]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      isPublic ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>



            {errorMessage && (
              <p className="text-xs text-red-400 bg-red-950/30 border border-red-900/50 p-2.5 rounded-lg font-medium leading-relaxed animate-pulse">
                {errorMessage}
              </p>
            )}
          </div>
        </form>

        <footer className="p-4 border-t border-[#2D3139] bg-[#0F1115] flex items-center justify-end gap-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className={`px-4 py-2 text-sm font-medium border border-[#2D3139] rounded-lg transition-all ${
              isSaving
                ? 'text-gray-600 border-gray-800 cursor-not-allowed bg-transparent'
                : 'text-[#A0AEC0] hover:bg-[#2D3139] hover:text-[#E2E8F0] cursor-pointer'
            }`}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            id="btn-submit-book-modal"
            className={`flex items-center gap-2 font-bold text-sm py-2 px-5 rounded-lg shadow-md transition-all ${
              isSaving
                ? 'bg-amber-600/70 text-amber-100 cursor-not-allowed'
                : 'bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] cursor-pointer'
            }`}
          >
            {isSaving ? (
              <>
                <svg className="animate-spin h-4 w-4 text-amber-100" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>{book ? 'Salvando Edição...' : 'Postando Obra...'}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{book ? 'Salvar Edição' : 'Gerar Livro'}</span>
              </>
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}
