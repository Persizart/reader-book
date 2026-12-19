import { useState, useRef, ReactNode, MouseEvent, TouchEvent, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LensProps {
  children: ReactNode;
  zoomFactor?: number;
  lensSize?: number;
  isActive?: boolean;
  theme?: 'paper' | 'light' | 'dark' | 'sepia';
}

export default function Lens({ 
  children, 
  zoomFactor = 2, 
  lensSize = 150, 
  isActive = true,
  theme = 'paper'
}: LensProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number | string>('100%');

  // Dynamically watch container size so that the duplicated magnified layout inside perfectly overlays back original text
  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.getBoundingClientRect().width);
      }
    };

    updateSize();
    
    // Resize Observer for robust responsive layout updates
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => observer.disconnect();
  }, [isActive, children]);

  if (!isActive) {
    return <div className="relative w-full">{children}</div>;
  }

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setPosition({ x, y });
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current || e.touches.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const touch = e.touches[0];
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    setPosition({ x, y });
  };

  // Determine elegant border outline styles matching current reading panel theme
  const borderStylesByTheme = {
    paper: 'border-[#CBB26A] shadow-[0_25px_60px_-15px_rgba(203,178,106,0.25)] bg-[#0A0B0D]',
    light: 'border-[#1A1D23] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] bg-white',
    dark: 'border-rose-500/80 shadow-[0_25px_60px_-15px_rgba(244,63,94,0.15)] bg-[#050506]',
    sepia: 'border-[#CBB26A]/80 shadow-[0_25px_60px_-15px_rgba(203,178,106,0.2)] bg-[#0F1115]'
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={() => setIsHovered(true)}
      onTouchEnd={() => setIsHovered(false)}
      className="relative w-full cursor-none overflow-hidden select-text"
    >
      {/* Target Content to Read */}
      <div className="w-full opacity-100 transition-opacity">
        {children}
      </div>

      {/* Magnifying Circular Lens Portal with spring animation */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 24
            }}
            className={`absolute pointer-events-none rounded-full border-3 overflow-hidden z-30 ${borderStylesByTheme[theme]}`}
            style={{
              width: `${lensSize}px`,
              height: `${lensSize}px`,
              left: `${position.x - lensSize / 2}px`,
              top: `${position.y - lensSize / 2}px`,
            }}
          >
            {/* Inner Magnifying Glow Effect */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent rounded-full z-10 pointer-events-none" />
            <div className="absolute inset-0 rounded-full shadow-[inset_0_4px_24px_rgba(0,0,0,0.3)] z-10 pointer-events-none" />

            {/* Scale content relative to tracking position */}
            <div
              className="absolute origin-top-left"
              style={{
                width: typeof containerWidth === 'number' ? `${containerWidth}px` : containerWidth,
                transform: `translate(${-position.x * zoomFactor + lensSize / 2}px, ${-position.y * zoomFactor + lensSize / 2}px) scale(${zoomFactor})`,
                pointerEvents: 'none',
              }}
            >
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
