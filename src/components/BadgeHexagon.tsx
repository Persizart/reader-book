import React from 'react';
import { Lock } from 'lucide-react';

interface BadgeHexagonProps {
  code: string; // e.g. "L1", "L5", "A3"
  isUnlocked: boolean;
  type: 'reader' | 'author';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BadgeHexagon: React.FC<BadgeHexagonProps> = ({
  code,
  isUnlocked,
  type,
  size = 'md',
  className = '',
}) => {
  const dimensions = {
    sm: 'w-12 h-14',
    md: 'w-16 h-18',
    lg: 'w-24 h-26',
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-xl',
  };

  // Determine colors and styles based on type and code
  // Reader: Wings and light/deep Cyan to Amber theme (V3 styled cyan/blue tones)
  // Author: Crowns and majestic Purple to Pink/Yellow theme (R5 styled royal purple tones)
  const gradientId = `grad-${type}-${code.replace(/[^a-zA-Z0-9]/g, '')}`;
  const goldGradId = `gold-grad-${type}-${code}`;
  
  let mainColor = '#06b6d4'; // default cyan
  let secondaryColor = '#3b82f6'; // default blue
  
  if (type === 'reader') {
    if (code === 'L1') {
      mainColor = '#0891b2'; // Cyan dark
      secondaryColor = '#67e8f9'; // Cyan light
    } else if (code === 'L2') {
      mainColor = '#475569'; // Slate dark
      secondaryColor = '#cbd5e1'; // Slate light
    } else if (code === 'L3') {
      mainColor = '#2563eb'; // Blue dark
      secondaryColor = '#93c5fd'; // Blue light
    } else if (code === 'L4') {
      mainColor = '#0d9488'; // Teal
      secondaryColor = '#2dd4bf'; // Emerald
    } else { // L5 / V5 style
      mainColor = '#3b82f6'; // Strong Cyan-Blue
      secondaryColor = '#a5f3fc'; // Sparkling Cyan
    }
  } else { // author
    if (code === 'A1') {
      mainColor = '#b45309'; // Amber-700
      secondaryColor = '#facc15'; // Gold Yellow
    } else if (code === 'A2') {
      mainColor = '#6d28d9'; // Violet
      secondaryColor = '#c084fc'; // Purple
    } else if (code === 'A3') {
      mainColor = '#701a75'; // Fuchsia
      secondaryColor = '#ec4899'; // Pink
    } else if (code === 'A4') {
      mainColor = '#800080'; // Magenta
      secondaryColor = '#f472b6'; // Rose
    } else { // A5 / R5 style
      mainColor = '#4c1d95'; // Majestic Purple-900 (like R5 image)
      secondaryColor = '#c084fc'; // Light purple glow (like R5 image)
    }
  }

  const strokeColor = isUnlocked ? mainColor : '#4b5563';
  const fillColor = isUnlocked ? `url(#${gradientId})` : '#1f2937';
  const accentFill = isUnlocked ? secondaryColor : '#374151';

  return (
    <div className={`relative flex items-center justify-center select-none ${dimensions[size]} ${className}`}>
      <svg
        viewBox="0 0 100 115"
        className="w-full h-full overflow-visible"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isUnlocked ? mainColor : '#374151'} />
            <stop offset="100%" stopColor={isUnlocked ? secondaryColor : '#111827'} />
          </linearGradient>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffd700" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          
          {/* Subtle outer glow filter for unlocked state */}
          {isUnlocked && (
            <filter id={`glow-${gradientId}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          )}
        </defs>

        {/* 1. BACKGROUND ACCENTS & SHAPE DECORATIONS */}
        {/* If author, draw a medieval fantasy crown at the top - very close to R5 visual crown design */}
        {type === 'author' && (
          <path
            d="M 28,24 L 32,5 L 42,16 L 50,3 L 58,16 L 68,5 L 72,24 Z"
            fill={isUnlocked ? 'url(#' + goldGradId + ')' : '#4b5563'}
            stroke={isUnlocked ? '#facc15' : '#374151'}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}

        {/* If reader, draw beautiful dual wings on the left/right of the hexagon - resembling V3 visual style */}
        {type === 'reader' && (
          <g>
            {/* Left Wing */}
            <path
              d="M 16,42 C -2,32 -6,56 12,74 C 7,61 9,48 16,46 Z"
              fill={isUnlocked ? mainColor : '#374151'}
              opacity={isUnlocked ? 0.85 : 0.4}
              stroke={strokeColor}
              strokeWidth="1"
            />
            <path
              d="M 15,48 C -1,42 -4,60 11,70"
              fill="none"
              stroke={isUnlocked ? '#ffffff' : '#4b5563'}
              strokeWidth="0.8"
              opacity="0.6"
            />
            {/* Right Wing */}
            <path
              d="M 84,42 C 102,32 106,56 88,74 C 93,61 91,48 84,46 Z"
              fill={isUnlocked ? mainColor : '#374151'}
              opacity={isUnlocked ? 0.85 : 0.4}
              stroke={strokeColor}
              strokeWidth="1"
            />
            <path
              d="M 85,48 C 101,42 104,60 89,70"
              fill="none"
              stroke={isUnlocked ? '#ffffff' : '#4b5563'}
              strokeWidth="0.8"
              opacity="0.6"
            />
          </g>
        )}

        {/* 2. CHROME OUTER HEXAGON BORDER */}
        <polygon
          points="50,18 85,38 85,78 50,98 15,78 15,38"
          fill="#0a0c10"
          stroke={strokeColor}
          strokeWidth="3.5"
          strokeLinejoin="round"
          filter={isUnlocked ? `url(#glow-${gradientId})` : undefined}
        />

        {/* 3. INNER FILLED SLATE/GLOW HEXAGON */}
        <polygon
          points="50,22 81,40 81,76 50,94 19,76 19,40"
          fill={fillColor}
          stroke={isUnlocked ? 'rgba(255,255,255,0.35)' : '#374151'}
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* 4. DESIGN ACCENTS INSIDE HEXAGON (Geometric details supporting the gaming aesthetics) */}
        <polygon
          points="50,28 75,42 75,72 50,86 25,72 25,42"
          fill="none"
          stroke={accentFill}
          strokeWidth="1.5"
          strokeDasharray="4 2"
          opacity="0.7"
        />

        {/* Little diamond crystal at the bottom core (R5 fantasy diamond look) */}
        {type === 'author' && isUnlocked && (
          <polygon
            points="50,91 55,96 50,101 45,96"
            fill="#ffd700"
            stroke="#ffffff"
            strokeWidth="0.5"
          />
        )}
      </svg>

      {/* Central code text HTML overlay */}
      <span
        style={{
          fontFamily: "'Cinzel', 'Space Grotesk', 'Inter', system-ui, sans-serif",
          letterSpacing: '-0.02em',
          textShadow: isUnlocked ? '0px 2px 4px rgba(0, 0, 0, 0.9), 0px 0px 6px rgba(255,255,255,0.2)' : 'none',
        }}
        className={`absolute top-[48%] left-1/2 -translate-x-1/2 -translate-y-1/2 font-black tracking-tight select-none uppercase ${textSizes[size]} ${
          isUnlocked 
            ? type === 'author' 
              ? 'text-yellow-100 font-serif' 
              : 'text-cyan-50' 
            : 'text-gray-600'
        }`}
      >
        {isUnlocked ? code : ''}
      </span>

      {/* Small floating lock overlay if locked */}
      {!isUnlocked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-gray-950/90 p-1 rounded-full border border-gray-800 shadow-md">
            <Lock className="w-3 h-3 text-gray-500" />
          </div>
        </div>
      )}
    </div>
  );
};
