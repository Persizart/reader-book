import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  theme?: 'light' | 'dark';
}

export default function Logo({
  className = '',
  size = 'md',
  showText = true,
  theme = 'dark',
}: LogoProps) {
  // Size mapping
  const symbolSizes = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-20 h-20',
    xl: 'w-32 h-32',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl',
    xl: 'text-5xl',
  };

  const isLight = theme === 'light';
  const textColorClass = isLight ? 'text-stone-900' : 'text-white';
  const subtextColorClass = isLight ? 'text-stone-500' : 'text-[#A0AEC0]';

  return (
    <div className={`flex flex-col items-center justify-center ${className}`} id="readerbook-logo">
      {/* Logo SVG symbol */}
      <div className={`${symbolSizes[size]} relative select-none animate-fade-in`}>
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full fill-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Sparkles / Stars (Gold #CBB26A) */}
          <path
            d="M 68 25 Q 68 29 72 29 Q 68 29 68 33 Q 68 29 64 29 Q 68 29 68 25 Z"
            fill="#CBB26A"
          />
          <path
            d="M 59 14 Q 59 17 62 17 Q 59 17 59 20 Q 59 17 56 17 Q 59 17 59 14 Z"
            fill="#CBB26A"
          />
          <path
            d="M 76 36 Q 76 39 79 39 Q 76 39 76 42 Q 76 39 73 39 Q 76 39 76 36 Z"
            fill="#CBB26A"
          />

          {/* Letter R Main Body (Color white/charcoal depending on theme) */}
          {/* Left vertical stem with top serif */}
          <path
            d="M 28 15 L 43 15 M 35 15 L 35 58"
            stroke={isLight ? '#1C1917' : '#FFFFFF'}
            strokeWidth="5"
            strokeLinecap="round"
          />
          
          {/* Left top serif curve detail */}
          <path
            d="M 28 15 C 31 15 32 17 32 20"
            stroke={isLight ? '#1C1917' : '#FFFFFF'}
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* R Loop/Bowl */}
          <path
            d="M 35 15 C 55 15 54 38 35 38"
            stroke={isLight ? '#1C1917' : '#FFFFFF'}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* R Leg / Tail (Sweeping bottom leg) */}
          <path
            d="M 35 38 L 41 38 C 48 38 52 46 58 56 C 63 64 68 69 75 68"
            stroke={isLight ? '#1C1917' : '#FFFFFF'}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Fountain Pen Nib at the bottom of the left stem */}
          {/* Gold collar/ring */}
          <rect
            x="31.5"
            y="57"
            width="7"
            height="3"
            rx="0.5"
            fill="#CBB26A"
          />

          {/* Nib steel/gold body pointing down */}
          <path
            d="M 31.5 60 L 38.5 60 L 37.5 73 L 35 79 L 32.5 73 Z"
            fill={isLight ? '#1C1917' : '#FFFFFF'}
          />
          {/* Nib shadow/detail */}
          <path
            d="M 35 60 L 38.5 60 L 37.5 73 L 35 79 Z"
            fill={isLight ? '#334155' : '#CBD5E1'}
            opacity="0.35"
          />
          {/* Breathing hole */}
          <circle cx="35" cy="67" r="0.75" fill={isLight ? '#FFFFFF' : '#13151C'} />
          {/* Slit */}
          <line
            x1="35"
            y1="67.75"
            x2="35"
            y2="79"
            stroke={isLight ? '#FFFFFF' : '#13151C'}
            strokeWidth="0.5"
          />

          {/* Open Book in the middle crossbar of R */}
          {/* Book pages */}
          <path
            d="M 23 37 C 28 35 32 37 35 39 C 38 37 42 35 47 37 L 47 42 C 42 40 38 42 35 44 C 32 42 28 40 23 42 Z"
            fill="#CBB26A"
          />
          {/* Central spine line */}
          <line
            x1="35"
            y1="39"
            x2="35"
            y2="44"
            stroke={isLight ? '#1C1917' : '#13151C'}
            strokeWidth="0.75"
          />
        </svg>
      </div>

      {showText && (
        <div className="text-center mt-4 select-none animate-fade-in">
          <h1 className={`font-serif font-bold ${textSizes[size]} tracking-tight leading-none`}>
            <span className={textColorClass}>Reader</span>
            <span className="text-[#CBB26A] font-medium ml-1">Book</span>
          </h1>
          
          {/* Gold separator with central diamond */}
          <div className="flex items-center justify-center gap-3 my-2.5 opacity-85">
            <div className="h-[1px] w-12 bg-gradient-to-r from-transparent to-[#CBB26A]" />
            <div className="w-1.5 h-1.5 rotate-45 bg-[#CBB26A]" />
            <div className="h-[1px] w-12 bg-gradient-to-l from-transparent to-[#CBB26A]" />
          </div>

          <p className="text-[9px] uppercase tracking-[0.25em] font-sans font-semibold text-[#CBB26A]/95">
            Escreva. Inspire. Transforme.
          </p>
        </div>
      )}
    </div>
  );
}
