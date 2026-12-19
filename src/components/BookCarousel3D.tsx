import { useState, useEffect, useRef, MouseEvent, TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, Star, Eye, Heart } from 'lucide-react';
import { Book } from '../types';
import BookCover from './BookCover';
import { motion, AnimatePresence } from 'motion/react';

interface BookCarousel3DProps {
  books: Book[];
  onSelectBook: (id: string) => void;
}

export default function BookCarousel3D({ books, onSelectBook }: BookCarousel3DProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasInitializedIndex, setHasInitializedIndex] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [dragDiff, setDragDiff] = useState(0);

  const carouselRef = useRef<HTMLDivElement>(null);

  // Filter books to only display public ones AND sort by popularity: high views and likes first!
  const carouselBooks = [...books]
    .filter(b => b.isPublic !== false)
    .sort((a, b) => {
      const popularityA = (a.likesCount || 0) + (a.viewsCount || 0);
      const popularityB = (b.likesCount || 0) + (b.viewsCount || 0);
      return popularityB - popularityA; // Descending
    });

  useEffect(() => {
    if (carouselBooks.length > 0 && !hasInitializedIndex) {
      setActiveIndex(Math.floor(carouselBooks.length / 2));
      setHasInitializedIndex(true);
    }
  }, [carouselBooks.length, hasInitializedIndex]);

  useEffect(() => {
    // If the active index is out of bounds due to books length change, reset it
    if (activeIndex >= carouselBooks.length) {
      setActiveIndex(Math.max(0, carouselBooks.length - 1));
    }
  }, [carouselBooks.length, activeIndex]);

  if (carouselBooks.length === 0) return null;

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % carouselBooks.length);
  };

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + carouselBooks.length) % carouselBooks.length);
  };

  // Drag Handlers - Mouse
  const handleMouseDown = (e: MouseEvent) => {
    setIsDragging(true);
    setStartX(e.clientX);
    setDragDiff(0);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    const diff = e.clientX - startX;
    setDragDiff(diff);
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    if (dragDiff > 50) {
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (dragDiff < -50) {
      setActiveIndex((prev) => Math.min(carouselBooks.length - 1, prev + 1));
    }
    setIsDragging(false);
    setDragDiff(0);
  };

  // Drag Handlers - Touch
  const handleTouchStart = (e: TouchEvent) => {
    setIsDragging(true);
    setStartX(e.touches[0].clientX);
    setDragDiff(0);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;
    const diff = e.touches[0].clientX - startX;
    setDragDiff(diff);
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    if (dragDiff > 40) {
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (dragDiff < -40) {
      setActiveIndex((prev) => Math.min(carouselBooks.length - 1, prev + 1));
    }
    setIsDragging(false);
    setDragDiff(0);
  };

  // Handle global mouse up to stop drag if released outside
  useEffect(() => {
    const handleGlobalUp = () => {
      if (isDragging) {
        setIsDragging(false);
        setDragDiff(0);
      }
    };
    window.addEventListener('mouseup', handleGlobalUp);
    return () => window.removeEventListener('mouseup', handleGlobalUp);
  }, [isDragging]);

  const currentBook = carouselBooks[activeIndex] || carouselBooks[0];

  return (
    <section className="relative w-full max-w-5xl mx-auto py-12 px-4 flex flex-col items-center overflow-hidden" id="3d-book-carousel">
      {/* Decorative background lights */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-gradient-to-r from-[#CBB26A]/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none"></div>

      <div className="text-center mb-8">
        <h2 className="font-serif text-lg md:text-xl font-bold text-white tracking-wide">
          Obras Mais Populares
        </h2>
      </div>

      {/* The 3D Coverflow Container with Perspective */}
      <div 
        ref={carouselRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-[380px] md:h-[450px] flex items-center justify-center select-none overflow-hidden cursor-grab active:cursor-grabbing"
        style={{ perspective: '1200px' }}
      >
        {/* Navigation Arrows */}
        <button
          onClick={(e) => { e.stopPropagation(); handlePrev(); }}
          className="absolute left-2 md:left-6 z-50 p-2.5 rounded-full bg-[#101217]/85 hover:bg-[#CBB26A] text-gray-400 hover:text-black border border-[#2D3139]/80 shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center"
          aria-label="Anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          onClick={(e) => { e.stopPropagation(); handleNext(); }}
          className="absolute right-2 md:right-6 z-50 p-2.5 rounded-full bg-[#101217]/85 hover:bg-[#CBB26A] text-gray-400 hover:text-black border border-[#2D3139]/80 shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center"
          aria-label="Próximo"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Outer transform-style layout */}
        <div 
          className="relative w-full h-full flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {carouselBooks.map((book, index) => {
            const offset = index - activeIndex;
            const absOffset = Math.abs(offset);

            // Hide cards too far off screen to preserve beautiful space and speed
            if (absOffset > 4) return null;

            // Apply dragging dynamics on the active slide and adjacent ones
            const baseTranslateX = offset * 180;
            const activeDragModifier = isDragging ? dragDiff * 0.4 : 0;
            const translateX = baseTranslateX + activeDragModifier;
            const rotateY = offset * -35; 
            const scale = offset === 0 ? 1 : 0.8;
            const zIndex = 100 - absOffset;
            const opacity = absOffset > 3 ? 0 : 1;

            return (
              <div
                key={book.id}
                onClick={(e) => {
                  if (offset === 0) {
                    onSelectBook(book.id);
                  } else {
                    e.stopPropagation();
                    setActiveIndex(index);
                  }
                }}
                className={`absolute w-[240px] h-[350px] md:w-[250px] md:h-[380px] rounded-2xl cursor-pointer transition-all duration-300 select-none shadow-[0_15px_40px_rgba(0,0,0,0.3)] ${
                  offset === 0 ? 'ring-2 ring-[#CBB26A]/50' : 'brightness-75 hover:brightness-100 duration-150'
                }`}
                style={{
                  left: '50%',
                  top: '50%',
                  transform: `translate(-50%, -50%) translateX(${translateX}px) rotateY(${rotateY}deg) scale(${scale})`,
                  zIndex: zIndex,
                  opacity: opacity,
                  transformOrigin: 'center center',
                  transformStyle: 'preserve-3d',
                }}
              >
                <div className="relative w-full h-full rounded-2xl overflow-hidden">
                  <BookCover 
                    book={book} 
                    size="lg" 
                    className="w-full h-full object-cover rounded-2xl pointer-events-none" 
                  />
                  
                  {/* Subtle lighting spine on the left edge of each book cover */}
                  <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/40 via-black/15 to-transparent pointer-events-none rounded-l-2xl"></div>
                  
                  {/* Glass highlight overlay for centered card */}
                  {offset === 0 && (
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/10 opacity-70 pointer-events-none" />
                  )}

                  {/* Ribbon or Badge indicators on the book itself for likes/votes */}
                  {offset === 0 && (
                    <div className="absolute top-3 left-3 bg-[#101217]/95 text-[#CBB26A] text-[9px] font-mono px-2 py-0.5 rounded border border-[#CBB26A]/30 flex items-center gap-1 shadow z-10 font-bold backdrop-blur">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      <span>{activeIndex + 1}º Destaque</span>
                    </div>
                  )}

                  {book.isFeatured && (
                    <span className="absolute top-3 right-3 bg-gradient-to-tr from-[#CBB26A] to-amber-400 p-1.5 rounded-full shadow border border-white/10 z-10 animate-pulse">
                      <Star className="w-3.5 h-3.5 text-[#0A0B0D] fill-current" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Highlighted Focused Book Information Details below the 3D deck */}
      {currentBook && (
        <AnimatePresence mode="wait">
          <motion.div
            key={currentBook.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25 }}
            className="text-center mt-6 max-w-xl px-4 flex flex-col items-center"
          >
            <span className="text-[10px] uppercase tracking-wider bg-[#1E212B] text-[#CBB26A] border border-[#CBB26A]/30 px-3 py-1 rounded-full font-bold font-mono">
              {currentBook.genre || 'Literatura Geral'}
            </span>
            
            <h3 className="font-serif font-black text-xl md:text-2xl text-white mt-3 select-text leading-tight hover:text-[#CBB26A] cursor-pointer transition-colors" onClick={() => onSelectBook(currentBook.id)}>
              {currentBook.title}
            </h3>

            {currentBook.creatorName && (
              <p className="text-xs text-gray-400 font-sans mt-1">
                Escrito por <span className="text-gray-200 font-semibold">{currentBook.creatorName}</span>
              </p>
            )}

            {/* Metrics Row */}
            <div className="flex gap-3 sm:gap-4 items-center justify-center mt-3 mb-2 text-xs text-gray-300 font-mono">
              <span className="flex items-center gap-1.5 bg-[#151720] border border-[#2D3139]/60 px-3 py-1 rounded-lg text-gray-300 font-medium select-none">
                <Eye className="w-3.5 h-3.5 text-white" />
                <span>{(currentBook.viewsCount || 0).toLocaleString()}</span>
              </span>
              <span className="flex items-center gap-1.5 bg-[#151720] border border-[#2D3139]/60 px-3 py-1 rounded-lg text-gray-300 font-medium select-none">
                <Heart className="w-3.5 h-3.5 text-white fill-white" />
                <span>{(currentBook.likesCount || 0).toLocaleString()}</span>
              </span>
            </div>

            <p className="text-xs md:text-sm text-[#A0AEC0] mt-1 line-clamp-2 max-w-lg font-sans leading-relaxed text-center italic select-text">
              "{currentBook.description || 'Nenhuma sinopse fornecida pelo autor ainda.'}"
            </p>

            <button
              onClick={() => onSelectBook(currentBook.id)}
              className="mt-5 flex items-center gap-2 bg-gradient-to-r from-[#CBB26A] to-[#B69A56] hover:from-[#d9be73] hover:to-[#cbb26a] active:scale-95 text-[#0A0B0D] font-sans font-bold text-xs md:text-sm py-2 px-6 rounded-lg shadow-md hover:shadow-[#CBB26A]/20 border border-transparent transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Abrir Livro e Começar a Ler</span>
            </button>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Decorative Navigation Slide Dots */}
      <div className="flex gap-1.5 mt-8 items-center justify-center">
        {carouselBooks.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setActiveIndex(idx)}
            className={`transition-all duration-300 rounded-full cursor-pointer ${
              idx === activeIndex 
                ? 'w-7 h-2 bg-[#CBB26A]' 
                : 'w-2 h-2 bg-[#2D3139]/80 hover:bg-[#CBB26A]/45'
            }`}
            aria-label={`Ir para obra ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
