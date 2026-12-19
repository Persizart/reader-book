import React from 'react';
import { Lock } from 'lucide-react';
import { SubscriptionPlanType } from '../types';

interface PremiumBadgeProps {
  plan: SubscriptionPlanType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showLockedFallback?: boolean;
  onClick?: () => void;
}

export const PremiumBadge: React.FC<PremiumBadgeProps> = ({
  plan,
  size = 'md',
  className = '',
  showLockedFallback = false,
  onClick,
}) => {
  const dimensions = {
    sm: 'w-8 h-9',
    md: 'w-12 h-14',
    lg: 'w-20 h-23',
  };

  // If the user has no premium plan and we don't want a locked fallback, return null!
  if (!plan) {
    if (!showLockedFallback) return null;
  }

  const p = plan || 'bronze'; // default fallback for locked visualization
  const isLocked = !plan;

  // Unique gradient identifiers to prevent SVG element collisions
  const gradShieldBody = `shield-body-${p}`;
  const gradShieldBorder = `shield-border-${p}`;
  const gradStarLeft = `star-left-${p}`;
  const gradStarRight = `star-right-${p}`;
  const gradWings = `wings-grad-${p}`;

  return (
    <div 
      className={`relative flex items-center justify-center select-none shrink-0 ${dimensions[size]} ${className}`} 
      id={`premium-badge-${p}`}
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <svg
        viewBox="0 0 100 115"
        className="w-full h-full overflow-visible"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* 1. BRONZE GRADIENTS */}
          {p === 'bronze' && (
            <>
              {/* Dark red background of shield */}
              <linearGradient id={gradShieldBody} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#2d3139' : '#5c0d0d'} />
                <stop offset="100%" stopColor={isLocked ? '#12141c' : '#220000'} />
              </linearGradient>
              {/* Copper/Bronze shield border */}
              <linearGradient id={gradShieldBorder} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#5c6370' : '#d97706'} />
                <stop offset="30%" stopColor={isLocked ? '#8e9aa8' : '#f59e0b'} />
                <stop offset="50%" stopColor={isLocked ? '#cbd5e1' : '#fffbeb'} />
                <stop offset="70%" stopColor={isLocked ? '#4b5563' : '#b45309'} />
                <stop offset="100%" stopColor={isLocked ? '#1f2937' : '#78350f'} />
              </linearGradient>
              {/* Faceted Bronze Star facets */}
              <linearGradient id={gradStarLeft} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id={gradStarRight} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#92400e" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </>
          )}

          {/* 2. SILVER GRADIENTS */}
          {p === 'silver' && (
            <>
              {/* Burgundy/Cherry background of shield */}
              <linearGradient id={gradShieldBody} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#2d3139' : '#881337'} />
                <stop offset="100%" stopColor={isLocked ? '#12141c' : '#31000a'} />
              </linearGradient>
              {/* Metallic Silver shield border */}
              <linearGradient id={gradShieldBorder} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#475569' : '#94a3b8'} />
                <stop offset="30%" stopColor={isLocked ? '#94a3b8' : '#e2e8f0'} />
                <stop offset="50%" stopColor={isLocked ? '#cbd5e1' : '#ffffff'} />
                <stop offset="70%" stopColor={isLocked ? '#475569' : '#64748b'} />
                <stop offset="100%" stopColor={isLocked ? '#1e293b' : '#334155'} />
              </linearGradient>
              {/* Silver Star facets */}
              <linearGradient id={gradStarLeft} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f1f5f9" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id={gradStarRight} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              {/* Silver Wings */}
              <linearGradient id={gradWings} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="50%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>
            </>
          )}

          {/* 3. DIAMOND GRADIENTS */}
          {p === 'diamond' && (
            <>
              {/* Deep Blue-Purplish background of shield */}
              <linearGradient id={gradShieldBody} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#2d3139' : '#0f172a'} />
                <stop offset="100%" stopColor={isLocked ? '#12141c' : '#1e1b4b'} />
              </linearGradient>
              {/* Golden/Cyan luxury neon border */}
              <linearGradient id={gradShieldBorder} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#5c6370' : '#eab308'} />
                <stop offset="25%" stopColor={isLocked ? '#cbd5e1' : '#38bdf8'} />
                <stop offset="50%" stopColor={isLocked ? '#ffffff' : '#06b6d4'} />
                <stop offset="75%" stopColor={isLocked ? '#4b5563' : '#3b82f6'} />
                <stop offset="100%" stopColor={isLocked ? '#1f2937' : '#1d4ed8'} />
              </linearGradient>
              {/* Shiny Cyan Crystal Star facets */}
              <linearGradient id={gradStarLeft} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="50%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
              <linearGradient id={gradStarRight} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#172554" />
              </linearGradient>
              {/* Cyan Crystal Ornaments */}
              <linearGradient id={gradWings} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
            </>
          )}

          {/* 4. RUBY GRADIENTS */}
          {p === 'ruby' && (
            <>
              {/* High Contrast Charcoal/Jet Black shield background */}
              <linearGradient id={gradShieldBody} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#2d3139' : '#1e293b'} />
                <stop offset="100%" stopColor={isLocked ? '#12141c' : '#020617'} />
              </linearGradient>
              {/* Burnished Gold heavy border */}
              <linearGradient id={gradShieldBorder} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isLocked ? '#475569' : '#fef08a'} />
                <stop offset="30%" stopColor={isLocked ? '#cbd5e1' : '#facc15'} />
                <stop offset="50%" stopColor={isLocked ? '#ffffff' : '#eab308'} />
                <stop offset="70%" stopColor={isLocked ? '#475569' : '#ca8a04'} />
                <stop offset="100%" stopColor={isLocked ? '#1e293b' : '#854d0e'} />
              </linearGradient>
              {/* Glowing Laser Ruby Star facets */}
              <linearGradient id={gradStarLeft} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffe4e6" />
                <stop offset="40%" stopColor="#fda4af" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
              <linearGradient id={gradStarRight} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#be123c" />
                <stop offset="100%" stopColor="#4c0519" />
              </linearGradient>
              {/* Golden Fire Wings */}
              <linearGradient id={gradWings} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#facc15" />
                <stop offset="50%" stopColor="#ea580c" />
                <stop offset="100%" stopColor="#7c2d12" />
              </linearGradient>
            </>
          )}

          {/* Shine Sweep Gradient */}
          <linearGradient id={`shine-grad-${p}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0)" />
            <stop offset="25%" stopColor="rgba(255, 255, 255, 0)" />
            <stop offset="50%" stopColor="rgba(255, 255, 255, 0.65)" />
            <stop offset="75%" stopColor="rgba(255, 255, 255, 0)" />
            <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
          </linearGradient>

          {/* Clip path for the shine inside the shield body */}
          <clipPath id={`shield-clip-${p}`}>
            <path d="M 50,24 C 60,20 68,22 75,22 C 78,44 77,70 66,84 C 57,95 50,100 50,100 C 50,100 43,95 34,84 C 23,70 22,44 25,22 C 32,22 40,20 50,24 Z" />
          </clipPath>

          {/* Embedded Stylesheet for shiny, premium glowing effects */}
          <style>{`
            @keyframes sweep-${p} {
              0% { transform: translateX(-80px) skewX(-25deg); }
              35%, 100% { transform: translateX(180px) skewX(-25deg); }
            }
            @keyframes sparkle-glow-slow-${p} {
              0%, 100% { transform: scale(0.2) rotate(0deg); opacity: 0.15; }
              50% { transform: scale(1.15) rotate(45deg); opacity: 0.95; filter: drop-shadow(0 0 3px ${
                p === 'bronze' ? '#fbbf24' :
                p === 'silver' ? '#f1f5f9' :
                p === 'diamond' ? '#38bdf8' : '#fda4af'
              }); }
            }
            @keyframes sparkle-glow-fast-${p} {
              0%, 100% { transform: scale(0.15) rotate(0deg); opacity: 0.1; }
              50% { transform: scale(1.1) rotate(-45deg); opacity: 0.9; filter: drop-shadow(0 0 3px ${
                p === 'bronze' ? '#d97706' :
                p === 'silver' ? '#cbd5e1' :
                p === 'diamond' ? '#06b6d4' : '#f43f5e'
              }); }
            }
            @keyframes shield-pulsate-${p} {
              0%, 100% { filter: drop-shadow(0 0 1.5px ${
                p === 'bronze' ? 'rgba(217,119,6,0.25)' :
                p === 'silver' ? 'rgba(226,232,240,0.25)' :
                p === 'diamond' ? 'rgba(6,182,212,0.35)' : 'rgba(244,63,94,0.45)'
              }); }
              50% { filter: drop-shadow(0 0 6px ${
                p === 'bronze' ? 'rgba(217,119,6,0.6)' :
                p === 'silver' ? 'rgba(226,232,240,0.6)' :
                p === 'diamond' ? 'rgba(6,182,212,0.75)' : 'rgba(244,63,94,0.9)'
              }); }
            }
            .shine-bar-${p} {
              animation: sweep-${p} 3.8s ease-in-out infinite;
              mix-blend-mode: overlay;
            }
            .sparkle-slow-${p} {
              animation: sparkle-glow-slow-${p} 2.6s infinite ease-in-out;
              transform-origin: 72px 32px;
            }
            .sparkle-fast-${p} {
              animation: sparkle-glow-fast-${p} 1.9s infinite ease-in-out;
              animation-delay: 0.7s;
              transform-origin: 28px 75px;
            }
            .pulse-shield-${p} {
              animation: shield-pulsate-${p} 3.2s infinite ease-in-out;
            }
          `}</style>

          {/* Core shadows for depth */}
          <filter id="badge-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* ========================================== */}
        {/* BACKGROUND WING ORNAMENTS (EXACTLY AS FOTO) */}
        {/* ========================================== */}

        {/* SILVER (Wings behind) */}
        {p === 'silver' && (
          <g opacity={isLocked ? 0.35 : 1}>
            {/* Left Silver wing feathers */}
            <path d="M 23,38 C -2,22 -8,46 12,66 C 18,72 24,74 25,60 Z" fill={`url(#${gradWings})`} stroke="#475569" strokeWidth="1" />
            <path d="M 23,48 C 5,38 3,55 16,70" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.5" />
            <path d="M 23,54 C 10,48 8,62 18,73" fill="none" stroke="#475569" strokeWidth="0.8" opacity="0.6" />

            {/* Right Silver wing feathers */}
            <path d="M 77,38 C 102,22 108,46 88,66 C 82,72 76,74 75,60 Z" fill={`url(#${gradWings})`} stroke="#475569" strokeWidth="1" />
            <path d="M 77,48 C 95,38 97,55 84,70" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.5" />
            <path d="M 77,54 C 90,48 92,62 82,73" fill="none" stroke="#475569" strokeWidth="0.8" opacity="0.6" />
          </g>
        )}

        {/* DIAMOND (Golden + Cyan rays and leaves behind) */}
        {p === 'diamond' && (
          <g opacity={isLocked ? 0.3 : 1}>
            {/* Left elegant cyan/gold leaves backing */}
            <path d="M 22,34 C 4,24 -4,50 12,68 C 10,54 13,44 22,34 Z" fill="#eab308" stroke="#854d0e" strokeWidth="1" />
            <path d="M 22,46 C 0,44 2,75 18,80 C 14,68 18,58 22,46 Z" fill={`url(#${gradWings})`} stroke="#1d4ed8" strokeWidth="1" />
            
            {/* Right elegant cyan/gold leaves backing */}
            <path d="M 78,34 C 96,24 104,50 88,68 C 90,54 87,44 78,34 Z" fill="#eab308" stroke="#854d0e" strokeWidth="1" />
            <path d="M 78,46 C 100,44 98,75 82,80 C 86,68 82,58 78,46 Z" fill={`url(#${gradWings})`} stroke="#1d4ed8" strokeWidth="1" />

            {/* Bottom support plate of Diamond badge (gold/cyan collar) */}
            <path d="M 35,92 L 50,111 L 65,92 C 60,98 40,98 35,92 Z" fill="#eab308" stroke="#ca8a04" strokeWidth="1" />
          </g>
        )}

        {/* RUBY (Heavy Golden-Orange flames/wings backing) */}
        {p === 'ruby' && (
          <g opacity={isLocked ? 0.3 : 1}>
            {/* Complex overlapping gold/bronze outer wings */}
            {/* Left side structures */}
            <path d="M 18,26 L 4,28 L 8,38 L 18,48 Z" fill={`url(#${gradWings})`} stroke="#7c2d12" strokeWidth="1.2" />
            <path d="M 17,40 L -2,42 L 3,55 L 17,62 Z" fill={`url(#${gradWings})`} stroke="#7c2d12" strokeWidth="1.2" />
            <path d="M 18,54 L 0,62 L 5,74 L 20,74 Z" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
            <path d="M 19,68 L 7,81 L 15,88 L 22,82 Z" fill="#78350f" stroke="#451a03" strokeWidth="1.2" />

            {/* Right side structures */}
            <path d="M 82,26 L 96,28 L 92,38 L 82,48 Z" fill={`url(#${gradWings})`} stroke="#7c2d12" strokeWidth="1.2" />
            <path d="M 83,40 L 102,42 L 97,55 L 83,62 Z" fill={`url(#${gradWings})`} stroke="#7c2d12" strokeWidth="1.2" />
            <path d="M 82,54 L 100,62 L 95,74 L 80,74 Z" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
            <path d="M 81,68 L 93,81 L 85,88 L 78,82 Z" fill="#78350f" stroke="#451a03" strokeWidth="1.2" />

            {/* Bottom ruby star support element */}
            <path d="M 38,94 L 50,111 L 62,94 Z" fill="#7c2d12" stroke="#ea580c" />
            {/* Small green gem placeholder as in picture (bottom star centerpiece) */}
            <circle cx="50" cy="100" r="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1" />
          </g>
        )}

        {/* ========================================== */}
        {/* SHIELD STRUCTURE (OUTER + INNER CHAIR) */}
        {/* ========================================== */}

        {/* 1. Outer Heavy Frame Shield */}
        <path
          d="M 50,19 C 62,15 72,18 80,18 C 84,42 82,72 70,88 C 60,100 50,105 50,105 C 50,105 40,100 30,88 C 18,72 16,42 20,18 C 28,18 38,15 50,19 Z"
          fill={`url(#${gradShieldBorder})`}
          stroke={isLocked ? '#374151' : p === 'ruby' ? '#78350f' : p === 'diamond' ? '#1e3a8a' : '#1e293b'}
          strokeWidth="2.5"
          strokeLinejoin="round"
          className={!isLocked ? `pulse-shield-${p}` : undefined}
          filter={!isLocked && (p === 'diamond' || p === 'ruby') ? 'url(#badge-glow)' : undefined}
        />

        {/* 2. Inner Shield Filling */}
        <path
          d="M 50,24 C 60,20 68,22 75,22 C 78,44 77,70 66,84 C 57,95 50,100 50,100 C 50,100 43,95 34,84 C 23,70 22,44 25,22 C 32,22 40,20 50,24 Z"
          fill={`url(#${gradShieldBody})`}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Shiny Sweep Overlay with mask */}
        {!isLocked && (
          <g clipPath={`url(#shield-clip-${p})`}>
            <rect
              x="-60"
              y="-15"
              width="55"
              height="145"
              fill={`url(#shine-grad-${p})`}
              className={`shine-bar-${p}`}
            />
          </g>
        )}

        {/* Sparkling 4-point Stars */}
        {!isLocked && (
          <>
            <path
              d="M 72,26 Q 72,32 78,32 Q 72,32 72,38 Q 72,32 66,32 Q 72,32 72,26 Z"
              fill="white"
              className={`sparkle-slow-${p}`}
            />
            <path
              d="M 28,69 Q 28,75 34,75 Q 28,75 28,81 Q 28,75 22,75 Q 28,75 28,69 Z"
              fill="white"
              className={`sparkle-fast-${p}`}
            />
          </>
        )}

        {/* ========================================== */}
        {/* 3D FACETED INTERIOR STAR (EXACTLY AS FOTO) */}
        {/* ========================================== */}
        {!isLocked ? (
          <g id="3d-star" filter="drop-shadow(0px 3px 6px rgba(0,0,0,0.65))">
            {/* Outer vertices calculations:
                Center complex is at (50, 52).
                We draw 10 distinct triangular faces to form a faceted 3D metallic gem-star.
                V1_top = (50, 27)
                V2_tr  = (73.8, 44.3)
                V3_br  = (64.7, 72.2)
                V4_bl  = (35.3, 72.2)
                V5_tl  = (26.2, 44.3)

                Valleys (Inners):
                I1 = (55.9, 43.9)
                I2 = (55.9, 60.1)
                I3 = (50, 62)
                I4 = (44.1, 60.1)
                I5 = (44.1, 43.9)
            */}

            {/* TIP 1 (TOP) */}
            {/* Top-Left facet of top tip */}
            <polygon points="50,52 50,27 44.1,43.9" fill={`url(#${gradStarLeft})`} />
            {/* Top-Right facet of top tip */}
            <polygon points="50,52 50,27 55.9,43.9" fill={`url(#${gradStarRight})`} />

            {/* TIP 2 (TOP-RIGHT) */}
            {/* Upper facet of right tip */}
            <polygon points="50,52 55.9,43.9 73.8,44.3" fill={`url(#${gradStarLeft})`} />
            {/* Lower facet of right tip */}
            <polygon points="50,52 55.9,60.1 73.8,44.3" fill={`url(#${gradStarRight})`} />

            {/* TIP 3 (BOTTOM-RIGHT) */}
            {/* Right facet of bottom-right tip */}
            <polygon points="50,52 55.9,60.1 64.7,72.2" fill={`url(#${gradStarLeft})`} />
            {/* Left facet of bottom-right tip */}
            <polygon points="50,52 50,62 64.7,72.2" fill={`url(#${gradStarRight})`} />

            {/* TIP 4 (BOTTOM-LEFT) */}
            {/* Right facet of bottom-left tip */}
            <polygon points="50,52 50,62 35.3,72.2" fill={`url(#${gradStarLeft})`} />
            {/* Left facet of bottom-left tip */}
            <polygon points="50,52 44.1,60.1 35.3,72.2" fill={`url(#${gradStarRight})`} />

            {/* TIP 5 (TOP-LEFT) */}
            {/* Lower facet of left tip */}
            <polygon points="50,52 44.1,60.1 26.2,44.3" fill={`url(#${gradStarLeft})`} />
            {/* Upper facet of left tip */}
            <polygon points="50,52 44.1,43.9 26.2,44.3" fill={`url(#${gradStarRight})`} />

            {/* Special diamond core center overlay if Ruby or Diamond to resemble picture! */}
            {(p === 'ruby' || p === 'diamond') && (
              <polygon
                points="50,47 54,52 50,57 46,52"
                fill={p === 'ruby' ? '#fbbf24' : '#ffffff'}
                opacity="0.8"
              />
            )}
          </g>
        ) : (
          /* Star placeholder if locked */
          <g opacity="0.12">
            <polygon points="50,27 55.9,43.9 73.8,44.3 55.9,60.1 64.7,72.2 50,62 35.3,72.2 44.1,60.1 26.2,44.3 44.1,43.9" fill="#9ca3af" />
          </g>
        )}
      </svg>

      {/* Floating lock icon if locked */}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-gray-950/80 p-0.5 rounded-full border border-gray-800 shadow-md">
            <Lock className="w-2.5 h-2.5 text-gray-500" />
          </div>
        </div>
      )}
    </div>
  );
};
