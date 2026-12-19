import { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, ChevronLeft, ChevronRight, Settings2, BookOpen, 
  Play, Pause, Square, Volume2, Sparkles, Lock, VolumeX 
} from 'lucide-react';
import { Book, ReaderSettings, UserProfile } from '../types';
import Lens from './Lens';
import BookCommentsSection from './BookCommentsSection';

interface ChapterReadViewProps {
  book: Book;
  chapterIdx: number;
  onBack: () => void;
  onNavigateChapter: (idx: number) => void;
  userProfile?: UserProfile | null;
  onOpenSubscription?: () => void;
  onCompleteBook?: (bookId: string) => void;
  currentUser?: any;
  userRole?: 'admin' | 'leitor';
  onLoginTrigger?: () => void;
}

export default function ChapterReadView({
  book,
  chapterIdx,
  onBack,
  onNavigateChapter,
  userProfile,
  onOpenSubscription,
  onCompleteBook,
  currentUser,
  userRole = 'leitor',
  onLoginTrigger = () => {},
}: ChapterReadViewProps) {
  const chapter = book.chapters[chapterIdx];

  const [settings, setSettings] = useState<ReaderSettings>({
    fontSize: 'lg',
    readingTheme: 'paper',
    fontFamily: 'serif',
  });

  const [showSettings, setShowSettings] = useState(false);
  const [enableLens, setEnableLens] = useState(false);
  const [zoomFactor, setZoomFactor] = useState(1.75);
  const [lensSize, setLensSize] = useState(150);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isImmersiveMode, setIsImmersiveMode] = useState(false);

  // Sync isImmersiveMode class to document body to hide headers and footers smoothly
  useEffect(() => {
    if (isImmersiveMode) {
      document.body.classList.add('immersive-reading-mode');
      // Request fullscreen (F11-like behavior)
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch((err) => {
          console.error("Error attempting to enable full-screen mode:", err);
        });
      }
    } else {
      document.body.classList.remove('immersive-reading-mode');
      // Exit fullscreen if active
      if (document.fullscreenElement) {
        document.exitFullscreen().catch((err) => {
          console.error("Error attempting to exit full-screen mode:", err);
        });
      }
    }
    return () => {
      document.body.classList.remove('immersive-reading-mode');
      if (document.fullscreenElement) {
        document.exitFullscreen().catch((err) => {
          console.error("Error attempting to exit full-screen mode on cleanup:", err);
        });
      }
    };
  }, [isImmersiveMode]);

  // Monitor document scrolling to calculate progress of current chapter
  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const totalScrollable = docHeight - winHeight;
      if (totalScrollable > 0) {
        const percentage = (window.scrollY / totalScrollable) * 100;
        setScrollProgress(Math.min(100, Math.max(0, percentage)));
      } else {
        setScrollProgress(0);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Run immediately to capture initial position
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [chapterIdx, book.id]);

  // Text-To-Speech (TTS) states
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [ttsSpeed, setTtsSpeed] = useState<number>(1);
  const [showTtsAlert, setShowTtsAlert] = useState(false);
  const [selectedElevenVoice, setSelectedElevenVoice] = useState<string>('ZP7ctTmcovXNUmOj695o');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isBrowserFallbackRef = useRef<boolean>(false);
  const [isUsingNativeFallback, setIsUsingNativeFallback] = useState<boolean>(false);
  const [ttsErrorMessage, setTtsErrorMessage] = useState<string | null>(null);
  const [isElevenLabsFallbackActive, setIsElevenLabsFallbackActive] = useState<boolean>(false);

  // Strip html markup tags for clean speech synthesis reading
  const stripHtml = (htmlContent: string): string => {
    if (!htmlContent) return '';
    return htmlContent
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Automated voice cancellation safety trigger
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [chapterIdx]);

  const startBrowserSpeech = (cleanText: string) => {
    try {
      stopSpeech();
      isBrowserFallbackRef.current = true;
      setIsUsingNativeFallback(true);
      setIsSpeaking(true);
      setIsPaused(false);

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'pt-BR';
      utterance.rate = ttsSpeed;

      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find(v => v.lang.startsWith('pt-BR')) || voices.find(v => v.lang.startsWith('pt')) || voices[0];
      if (ptVoice) {
        utterance.voice = ptVoice;
      }

      utterance.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        setIsUsingNativeFallback(false);
        isBrowserFallbackRef.current = false;
      };

      utterance.onerror = (e) => {
        console.error("Browser SpeechSynthesis error:", e);
        setIsSpeaking(false);
        setIsPaused(false);
        setIsUsingNativeFallback(false);
        isBrowserFallbackRef.current = false;
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.error("Fallback speech error:", err);
      setIsSpeaking(false);
      setIsPaused(false);
      setIsUsingNativeFallback(false);
      isBrowserFallbackRef.current = false;
    }
  };

  const startSpeech = async () => {
    // Check Premium Status
    if (!userProfile?.subscriptionPlan) {
      setShowTtsAlert(true);
      setTimeout(() => setShowTtsAlert(false), 8000);
      if (onOpenSubscription) onOpenSubscription();
      return;
    }

    // Stop former speech
    stopSpeech();
    setTtsErrorMessage(null);
    setIsElevenLabsFallbackActive(false);

    const cleanText = `${chapter.title}. ${stripHtml(chapter.content || '')}`;
    if (!cleanText) return;

    // ElevenLabs Neural Audio stream player
    setIsGenerating(true);
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: cleanText,
          voiceId: selectedElevenVoice
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.details || errData.error || "Erro ao sintetizar no ElevenLabs");
      }

      // Check if fallback header was set by the server
      if (response.headers.get("X-ElevenLabs-Fallback") === "true") {
        setIsElevenLabsFallbackActive(true);
      }

      const blob = await response.blob();
      const audioUrl = URL.createObjectURL(blob);
      
      const audio = new Audio(audioUrl);
      audio.playbackRate = ttsSpeed;

      audio.onplay = () => {
        setIsSpeaking(true);
        setIsPaused(false);
      };

      audio.onpause = () => {
        setIsPaused(true);
      };

      audio.onended = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };

      audio.onerror = (e) => {
        console.error("Audio error:", e);
        setTtsErrorMessage("Falha de reprodução de áudio de alta qualidade. Revertendo para áudio do sistema.");
        setIsUsingNativeFallback(true);
        startBrowserSpeech(cleanText);
      };

      audioRef.current = audio;
      setIsSpeaking(true);
      setIsPaused(false);
      audio.play();
    } catch (err: any) {
      console.error("Elevenlabs error:", err);
      setTtsErrorMessage(err.message || String(err));
      // Seamlessly fall back to native browser speech synthesis
      setIsUsingNativeFallback(true);
      startBrowserSpeech(cleanText);
    } finally {
      setIsGenerating(false);
    }
  };

  const pauseSpeech = () => {
    if (isBrowserFallbackRef.current) {
      if (isSpeaking && !isPaused) {
        window.speechSynthesis.pause();
        setIsPaused(true);
      } else if (isSpeaking && isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      }
      return;
    }
    const audio = audioRef.current;
    if (audio) {
      if (isSpeaking && !isPaused) {
        audio.pause();
        setIsPaused(true);
      } else if (isSpeaking && isPaused) {
        audio.play();
        setIsPaused(false);
      }
    }
  };

  const stopSpeech = () => {
    if (isBrowserFallbackRef.current) {
      window.speechSynthesis.cancel();
      isBrowserFallbackRef.current = false;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setIsUsingNativeFallback(false);
  };

  // Adjust Speeds on play
  const handleChangeSpeed = (speed: number) => {
    setTtsSpeed(speed);
    if (isSpeaking) {
      if (isBrowserFallbackRef.current) {
        const cleanText = `${chapter.title}. ${stripHtml(chapter.content || '')}`;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'pt-BR';
        utterance.rate = speed;
        const voices = window.speechSynthesis.getVoices();
        const ptVoice = voices.find(v => v.lang.startsWith('pt-BR')) || voices.find(v => v.lang.startsWith('pt')) || voices[0];
        if (ptVoice) utterance.voice = ptVoice;
        utterance.onend = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          setIsUsingNativeFallback(false);
          isBrowserFallbackRef.current = false;
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          setIsUsingNativeFallback(false);
          isBrowserFallbackRef.current = false;
        };
        window.speechSynthesis.speak(utterance);
      } else if (audioRef.current) {
        audioRef.current.playbackRate = speed;
      }
    }
  };

  // Auto-save reading progress to localStorage
  useEffect(() => {
    if (book && book.id && chapter) {
      try {
        const historyJSON = localStorage.getItem('readerBook_readingHistory');
        let history = historyJSON ? JSON.parse(historyJSON) : {};
        
        history[book.id] = {
          bookId: book.id,
          chapterIdx: chapterIdx,
          chapterTitle: chapter.title,
          timestamp: new Date().toISOString()
        };
        
        localStorage.setItem('readerBook_readingHistory', JSON.stringify(history));
      } catch (err) {
        console.error("Failed to save reading history:", err);
      }
    }
  }, [book.id, chapterIdx, chapter?.title]);

  // Always start at the top of the page when opening a chapter or navigating
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [chapterIdx, book?.id]);

  const themeStyles = {
    paper: 'bg-[#0A0B0D] text-[#E2E8F0] border-[#2D3139]',
    light: 'bg-[#F4F6F8] text-gray-900 border-gray-200',
    dark: 'bg-[#050506] text-[#A0AEC0] border-[#1F2228]',
    sepia: 'bg-[#0F1115] text-[#CBB26A] border-[#2D3139]',
  };

  const fontStyles = {
    serif: 'font-serif tracking-normal leading-relaxed',
    sans: 'font-sans tracking-wide leading-relaxed',
    mono: 'font-mono tracking-normal leading-loose text-sm',
  };

  const sizeStyles = {
    sm: 'text-sm md:text-base',
    md: 'text-base md:text-lg',
    lg: 'text-lg md:text-xl',
    xl: 'text-xl md:text-2xl',
    '2xl': 'text-2.5xl md:text-3xl',
  };

  if (!chapter) return null;

  const isDarkBase = settings.readingTheme === 'dark' || settings.readingTheme === 'paper' || settings.readingTheme === 'sepia';

  return (
    <div className={`min-h-screen py-10 transition-colors duration-300 ${themeStyles[settings.readingTheme]}`}>
      {/* HEADER NAV */}
      <nav className={`fixed left-0 right-0 z-40 px-6 py-2.5 flex items-center justify-between border-b shadow-sm transition-all duration-300 backdrop-blur-md bg-opacity-95 ${
        isImmersiveMode ? 'top-0' : 'top-14'
      } ${
        isDarkBase 
          ? 'bg-[#0F1115]/95 border-[#2D3139] text-[#E2E8F0]' 
          : 'bg-[#fffdf7]/95 border-gray-200 text-gray-900'
      }`}>
        <button
          onClick={onBack}
          id="btn-reader-back-to-book"
          className="flex items-center gap-2 text-xs font-semibold hover:text-[#CBB26A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao livro</span>
        </button>

        <div className="text-center max-w-[40%] truncate hidden sm:block">
          <span className="text-[10px] tracking-widest uppercase block opacity-60">
            {book.title}
          </span>
          <span className="font-serif text-xs font-semibold truncate block text-[#CBB26A]">
            {chapter.title}
          </span>
        </div>

        {/* AUDIO TTS CONTROLLER INTEGRATED IN HEADER */}
        <div className="flex items-center gap-1.5 bg-black/45 border border-[#2D3139]/50 rounded-xl p-1 px-1.5 select-none relative">
          <span className="text-[9px] font-bold text-gray-400 block px-1.5 uppercase tracking-wider">AUDIOBOOK:</span>
          
          {isSpeaking ? (
            <div className="flex items-center gap-1">
              <button 
                onClick={pauseSpeech}
                className="p-1 px-2 rounded-lg bg-amber-500 text-black hover:brightness-110 cursor-pointer text-[10px] font-black uppercase flex items-center gap-1"
                title="Pause / Resume voice"
              >
                {isPaused ? <Play className="w-2.5 h-2.5 fill-current" /> : <Pause className="w-2.5 h-2.5 fill-current" />}
                <span>{isPaused ? "Retomar" : "Pausar"}</span>
              </button>
              <button 
                onClick={stopSpeech}
                className="p-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                title="Stop narrative"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
              </button>
            </div>
          ) : (
            <button
              onClick={startSpeech}
              disabled={isGenerating}
              className="py-1 px-2.5 rounded-lg bg-[#CBB26A] hover:bg-[#b59e5e] text-black font-semibold text-[10px] flex items-center gap-1 cursor-pointer tracking-wider disabled:opacity-60"
              title="Speak Chapter"
            >
              {isGenerating ? (
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-black border-t-transparent animate-spin inline-block" />
                  <span>Gerando...</span>
                </span>
              ) : (
                <>
                  {!userProfile?.subscriptionPlan ? <Lock className="w-2.5 h-2.5" /> : <Volume2 className="w-2.5 h-2.5" />}
                  <span>{userProfile?.subscriptionPlan ? "Voz Premium" : "Ativar Voz"}</span>
                </>
              )}
            </button>
          )}

          {/* Picker of active premium narrator voice */}
          <div className="hidden lg:flex items-center border-l border-[#2D3139]/60 pl-2 ml-0.5 max-w-[130px]">
            <select
              value={selectedElevenVoice}
              onChange={(e) => {
                setSelectedElevenVoice(e.target.value);
                if (isSpeaking) {
                  setTimeout(() => {
                    startSpeech();
                  }, 80);
                }
              }}
              className="bg-transparent border-none text-[9px] font-bold text-[#CBB26A] focus:outline-none max-w-[120px] cursor-pointer font-sans"
              title="Mudar voz do narrador"
            >
              <option value="ZP7ctTmcovXNUmOj695o" className="bg-[#0F1115] text-[#E2E8F0]">🎙️ Carla (Biblioteca)</option>
              <option value="WrT2M515LQuE5m5EYh0W" className="bg-[#0F1115] text-[#E2E8F0]">🎙️ James (Biblioteca)</option>
              <option value="jBpfuIE2acHA8zU7ThTy" className="bg-[#0F1115] text-[#E2E8F0]">🎙️ Gigi (Grátis)</option>
              <option value="nPczCgIiI2sXxxtv4Y6Z" className="bg-[#0F1115] text-[#E2E8F0]">🎙️ Brian (Grátis)</option>
            </select>
          </div>

          {/* Speed tuning pills inside player */}
          <div className="hidden md:flex items-center gap-1 border-l border-[#2D3139]/60 pl-1.5 ml-1">
            <button
              onClick={() => handleChangeSpeed(1.0)}
              className={`p-0.5 px-1.5 rounded text-[9px] font-mono font-bold ${ttsSpeed === 1.0 ? 'bg-[#CBB26A] text-black' : 'text-gray-400 hover:text-white'}`}
            >
              1.0x
            </button>
            <button
              onClick={() => handleChangeSpeed(1.25)}
              className={`p-0.5 px-1.5 rounded text-[9px] font-mono font-bold ${ttsSpeed === 1.25 ? 'bg-[#CBB26A] text-black' : 'text-gray-400 hover:text-white'}`}
            >
              1.25x
            </button>
            <button
              onClick={() => handleChangeSpeed(1.5)}
              className={`p-0.5 px-1.5 rounded text-[9px] font-mono font-bold ${ttsSpeed === 1.5 ? 'bg-[#CBB26A] text-black' : 'text-gray-400 hover:text-white'}`}
            >
              1.5x
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsImmersiveMode(!isImmersiveMode)}
            className={`flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded border transition-all duration-300 cursor-pointer ${
              isImmersiveMode 
                ? 'bg-[#CBB26A] text-black border-[#CBB26A] font-bold shadow-md hover:brightness-110' 
                : 'border-current/30 hover:text-[#CBB26A] hover:border-[#CBB26A]'
            }`}
            title={isImmersiveMode ? "Desativar Modo Leitura Imersiva" : "Ativar Modo Leitura Imersiva"}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isImmersiveMode ? 'Modo Imersivo ON' : 'Modo Imersivo'}</span>
            <span className="md:hidden">{isImmersiveMode ? 'Imersivo ON' : 'Imersivo'}</span>
          </button>

          <button
            onClick={() => setShowSettings(!showSettings)}
            id="btn-toggle-reader-settings"
            className="flex items-center gap-1 text-xs font-semibold py-1.5 px-3 rounded border border-current/30 hover:text-[#CBB26A] hover:border-[#CBB26A] transition-colors cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Formato</span>
          </button>
        </div>

        {/* Barra de progresso horizontal baseada no scroll da página */}
        <div 
          className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[#CBB26A] via-[#E6D4A5] to-[#CBB26A] transition-all duration-75 ease-out shadow-[0_1px_5px_rgba(203,178,106,0.4)]"
          style={{ width: `${scrollProgress}%` }}
        />
      </nav>

      {/* RENDER ALERTS */}
      {showTtsAlert && (
        <div className="fixed top-28 left-6 right-6 md:left-auto md:right-6 z-50 p-4 rounded-xl bg-orange-950/90 border border-orange-500/40 text-stone-200 text-xs font-sans max-w-sm shadow-xl flex items-start gap-2.5 animate-bounce">
          <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-white mb-0.5">Voz do Premium Club</h4>
            <p className="leading-normal">
              O recurso de Audiolivro Narrador TTS é exclusivo do Club Premium! Assine para escutar capítulos inteiros com áudio fluido em seu celular ou PC.
            </p>
          </div>
        </div>
      )}

      {/* FLOAT WAVE VISUALIZER BADGE WHEN COMMENCING SPEECH */}
      {isSpeaking && !isPaused && (
        <div className="fixed bottom-6 left-6 z-40 bg-[#12141C] border border-[#2D3139]/80 rounded-xl p-3 shadow-lg flex items-center gap-3 animate-fade-in text-xs font-mono font-bold text-[#E2E8F0]">
          <span className={`w-2.5 h-2.5 ${isUsingNativeFallback ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400 animate-ping'} rounded-full shrink-0`} />
          <div className="flex flex-col">
            <span className={`text-[10px] ${isUsingNativeFallback ? 'text-amber-400' : 'text-emerald-400'}`}>
              {isUsingNativeFallback ? 'LEITURA NATIVA ATIVA' : 'NARRADOR IA ATIVO'}
            </span>
            <span className="text-[9px] text-gray-400 font-sans">
              {isUsingNativeFallback ? 'Voz padrão do navegador' : `Premium ElevenLabs ${ttsSpeed}x`}
            </span>
          </div>

          <div className="flex items-center gap-0.5 ml-2 h-4">
            <div className="w-[2px] bg-[#CBB26A] h-3 rounded-full animate-bounce" style={{ animationDelay: '0.1s', animationDuration: '0.7s'}} />
            <div className="w-[2px] bg-[#CBB26A] h-4 rounded-full animate-bounce" style={{ animationDelay: '0.3s', animationDuration: '0.5s'}} />
            <div className="w-[2px] bg-[#CBB26A] h-2 rounded-full animate-bounce" style={{ animationDelay: '0.5s', animationDuration: '0.9s'}} />
            <div className="w-[2px] bg-[#CBB26A] h-4 rounded-full animate-bounce" style={{ animationDelay: '0.2s', animationDuration: '0.6s'}} />
          </div>
        </div>
      )}

      {showSettings && (
        <div className={`fixed top-28 right-6 z-50 p-5 rounded-xl shadow-xl max-w-[280px] border font-sans text-xs ${
          isDarkBase
            ? 'bg-[#1A1D23] border-[#2D3139] text-[#E2E8F0]'
            : 'bg-[#fffdf7] border-gray-200 text-gray-900'
        }`}>
          <div className="mb-4">
            <span className="block font-bold tracking-wider uppercase mb-2 opacity-80">Paleta de Fundo</span>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => setSettings(p => ({ ...p, readingTheme: 'paper' }))}
                className={`py-1 rounded border text-center font-semibold text-[10px] cursor-pointer ${
                  settings.readingTheme === 'paper' ? 'ring-2 ring-[#CBB26A] border-transparent' : 'border-[#2D3139]'
                } bg-[#0A0B0D] text-[#E2E8F0]`}
              >
                Noite
              </button>
              <button
                onClick={() => setSettings(p => ({ ...p, readingTheme: 'light' }))}
                className={`py-1 rounded border text-center font-semibold text-[10px] cursor-pointer ${
                  settings.readingTheme === 'light' ? 'ring-2 ring-[#CBB26A] border-transparent' : 'border-gray-300'
                } bg-[#F4F6F8] text-gray-900`}
              >
                Claro
              </button>
              <button
                onClick={() => setSettings(p => ({ ...p, readingTheme: 'dark' }))}
                className={`py-1 rounded border text-center font-semibold text-[10px] cursor-pointer ${
                  settings.readingTheme === 'dark' ? 'ring-2 ring-[#CBB26A] border-transparent' : 'border-[#1F2228]'
                } bg-[#050506] text-[#A0AEC0]`}
              >
                Penumbra
              </button>
              <button
                onClick={() => setSettings(p => ({ ...p, readingTheme: 'sepia' }))}
                className={`py-1 rounded border text-center font-semibold text-[10px] cursor-pointer ${
                  settings.readingTheme === 'sepia' ? 'ring-2 ring-[#CBB26A] border-transparent' : 'border-[#2D3139]'
                } bg-[#0F1115] text-[#CBB26A]`}
              >
                Estúdio
              </button>
            </div>
          </div>

          <div className="mb-4">
            <span className="block font-bold tracking-wider uppercase mb-2 opacity-80">Tipografia</span>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setSettings(p => ({ ...p, fontFamily: 'serif' }))}
                className={`py-1 rounded border font-serif cursor-pointer text-center ${
                  settings.fontFamily === 'serif' ? 'border-[#CBB26A] bg-[#CBB26A]/15 text-[#CBB26A] font-bold' : 'border-current/20'
                }`}
              >
                Serif
              </button>
              <button
                onClick={() => setSettings(p => ({ ...p, fontFamily: 'sans' }))}
                className={`py-1 rounded border font-sans cursor-pointer text-center ${
                  settings.fontFamily === 'sans' ? 'border-[#CBB26A] bg-[#CBB26A]/15 text-[#CBB26A] font-bold' : 'border-current/20'
                }`}
              >
                Sans
              </button>
              <button
                onClick={() => setSettings(p => ({ ...p, fontFamily: 'mono' }))}
                className={`py-1 rounded border font-mono cursor-pointer text-center ${
                  settings.fontFamily === 'mono' ? 'border-[#CBB26A] bg-[#CBB26A]/15 text-[#CBB26A] font-bold' : 'border-current/20'
                }`}
              >
                Mono
              </button>
            </div>
          </div>

          <div>
            <span className="block font-bold tracking-wider uppercase mb-2 opacity-80">Tamanho da Letra</span>
            <div className="flex justify-between gap-1">
              {(['sm', 'md', 'lg', 'xl', '2xl'] as const).map(sz => (
                <button
                  key={sz}
                  onClick={() => setSettings(p => ({ ...p, fontSize: sz }))}
                  className={`flex-1 py-1 rounded text-center border uppercase text-[10px] cursor-pointer ${
                    settings.fontSize === sz ? 'bg-[#CBB26A]/20 border-[#CBB26A] text-[#CBB26A] font-bold' : 'border-current/10 hover:bg-current/5'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Reading Lens Tools */}
          <div className="mt-4 pt-4 border-t border-current/10">
            <span className="block font-bold tracking-wider uppercase mb-2 opacity-80 flex items-center gap-1.5 text-xs">
              <span>Lupa de Leitura</span>
              <span className="bg-[#CBB26A] text-[#0A0B0D] text-[8px] font-mono font-bold px-1 rounded animate-pulse">MAG UI</span>
            </span>
            <div className="flex items-center justify-between gap-2 mb-2.5 bg-[#101217]/40 p-2 rounded border border-[#2D3139]/40">
              <span className="text-[10px] font-medium opacity-80">Ativar lente zoom</span>
              <button
                onClick={() => setEnableLens(!enableLens)}
                className={`w-9 h-5 rounded-full p-0.5 transition-all cursor-pointer ${
                  enableLens ? 'bg-[#CBB26A]' : 'bg-[#2D3139]/80'
                }`}
              >
                <div className={`w-4 h-4 bg-[#0A0B0D] rounded-full transition-all ${
                  enableLens ? 'translate-x-4' : 'translate-x-0'
                }`} />
              </button>
            </div>
            
            {enableLens && (
              <div className="space-y-3 mt-1.5">
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="opacity-70">Ampliação:</span>
                    <span className="text-[#CBB26A] font-bold font-mono">{zoomFactor.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="1.5"
                    max="3"
                    step="0.25"
                    value={zoomFactor}
                    onChange={(e) => setZoomFactor(parseFloat(e.target.value))}
                    className="w-full accent-[#CBB26A] bg-[#1E212B] h-1 rounded-sm cursor-pointer"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="opacity-70">Tamanho da Lente:</span>
                    <span className="text-[#CBB26A] font-bold font-mono">{lensSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="110"
                    max="200"
                    step="10"
                    value={lensSize}
                    onChange={(e) => setLensSize(parseInt(e.target.value, 10))}
                    className="w-full accent-[#CBB26A] bg-[#1E212B] h-1 rounded-sm cursor-pointer"
                  />
                </div>
                <div className="text-[9px] text-[#CBB26A] italic opacity-85 leading-tight font-sans">
                  * Passe o mouse ou arraste o dedo sobre o conteúdo para ampliar as letras.
                </div>
              </div>
            )}
          </div>


        </div>
      )}

      {/* Floating zoom badge */}
      {!enableLens && (
        <div className="fixed bottom-6 right-6 z-40">
          <button
            onClick={() => {
              setEnableLens(true);
              setShowSettings(true);
            }}
            className="flex items-center gap-2 bg-[#13151E] hover:bg-[#CBB26A]/20 text-[#CBB26A] border border-[#CBB26A]/40 hover:border-[#CBB26A] py-2 px-4 rounded-full shadow-lg backdrop-blur text-xs font-semibold hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <span>🔍 Ativar Lupa</span>
          </button>
        </div>
      )}

      <div className={`max-w-2xl mx-auto px-6 ${isImmersiveMode ? 'pt-16' : 'pt-24'} pb-16`}>
        <article className={`editor-content-render ${fontStyles[settings.fontFamily]} ${sizeStyles[settings.fontSize]}`}>
          <header className="text-center mb-12 border-b border-current/10 pb-8">
            <span className="uppercase text-xs tracking-[0.2em] font-sans font-bold text-[#CBB26A] block mb-2">
              Capítulo {chapterIdx + 1}
            </span>
            <h1 className="font-serif text-3xl md:text-4.5xl font-bold tracking-tight leading-loose">
              {chapter.title}
            </h1>
            <div className="w-12 h-[2px] bg-[#CBB26A]/60 mx-auto mt-4"></div>
          </header>

          <Lens
            isActive={enableLens}
            zoomFactor={zoomFactor}
            lensSize={lensSize}
            theme={settings.readingTheme}
          >
            <div 
              id="reader-main-content"
              className={`prose max-w-none break-words ${settings.readingTheme === 'light' ? 'text-gray-900' : 'text-[#E2E8F0]'}`}
              dangerouslySetInnerHTML={{ __html: chapter.content || '<p><em>Capítulo sem conteúdo.</em></p>' }}
            />
          </Lens>

          <div className="flex justify-center items-center gap-2 mt-16 text-[#CBB26A] opacity-50 text-xs">
            <span className="w-8 h-[1px] bg-current"></span>
            <span>Finis</span>
            <span className="w-8 h-[1px] bg-current"></span>
          </div>
        </article>

        <section className="flex items-center justify-between border-t border-current/10 pt-8 mt-12 font-sans text-xs sm:text-sm">
          {chapterIdx > 0 ? (
            <button
              onClick={() => { onNavigateChapter(chapterIdx - 1); window.scrollTo(0, 0); }}
              id="btn-reader-prev-chapter"
              className="flex items-center gap-1.5 py-2 px-3.5 rounded border border-current/20 hover:bg-current/5 hover:text-[#CBB26A] transition-colors cursor-pointer font-medium"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>
          ) : (
            <span />
          )}

          <div className="text-center text-xs opacity-60 font-medium">
            {chapterIdx + 1} de {book.chapters.length} cap.
          </div>

          {chapterIdx < book.chapters.length - 1 ? (
            <button
              onClick={() => { onNavigateChapter(chapterIdx + 1); window.scrollTo(0, 0); }}
              id="btn-reader-next-chapter"
              className="flex items-center gap-1.5 py-2 px-3.5 rounded bg-[#CBB26A]/85 text-[#0A0B0D] hover:bg-[#CBB26A] transition-all cursor-pointer font-bold"
            >
              <span>Próximo</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => {
                if (onCompleteBook) onCompleteBook(book.id);
                onBack();
              }}
              id="btn-reader-finish-book"
              className="flex items-center gap-1.5 py-2 px-3.5 rounded bg-[#CBB26A] text-[#0A0B0D] hover:bg-[#CBB26A]/95 hover:scale-[1.02] shadow transition-all cursor-pointer"
            >
              <span>Concluir</span>
              <BookOpen className="w-4 h-4" />
            </button>
          )}
        </section>

        {/* Chapter specific comments section */}
        <div className="max-w-4xl mx-auto mt-16 pb-12 text-[#E2E8F0]" id="chapter-comments-addon-section">
          <BookCommentsSection 
            book={book}
            currentUser={currentUser}
            userProfile={userProfile}
            onLoginTrigger={onLoginTrigger}
            userRole={userRole}
            chapterIndex={chapterIdx}
          />
        </div>
      </div>
    </div>
  );
}
