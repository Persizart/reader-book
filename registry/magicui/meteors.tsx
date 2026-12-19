import React, { useEffect, useState } from "react";

interface MeteorsProps {
  number?: number;
}

interface MeteorStyle {
  top: string;
  left: string;
  animationDelay: string;
  animationDuration: string;
  width: string;
  height: string;
}

export function Meteors({ number = 35 }: MeteorsProps) {
  const [meteors, setMeteors] = useState<Array<MeteorStyle>>([]);

  useEffect(() => {
    const generated = Array.from({ length: number }).map(() => {
      // Start randomly off the top / top-right of the viewport
      const startLeft = Math.random() * 120 - 10; // -10vw to 110vw to cover all sides
      const delay = Math.random() * 6; // up to 6s delay for smooth constant trickle
      
      // Fluid speed: extremely fast shooting stars (0.6s) to elegant gliders (1.8s)
      const duration = Math.random() * 1.2 + 0.6;
      
      // Dynamic sizes for cinematic depth
      const sizeMultiplier = Math.random();
      const width = `${Math.floor(sizeMultiplier * 80 + 50)}px`; // 50px to 130px tail length
      const height = `${sizeMultiplier * 1.5 + 1}px`; // 1px to 2.5px trail thickness

      return {
        top: "-80px",
        left: `${startLeft}vw`,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
        width,
        height,
      };
    });
    setMeteors(generated);
  }, [number]);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-[9999] h-screen w-screen">
      {meteors.map((style, idx) => (
        <div
          key={`meteor-${idx}`}
          style={{
            top: style.top,
            left: style.left,
            animationDelay: style.animationDelay,
            animationDuration: style.animationDuration,
            width: style.width,
            height: style.height,
          }}
          className="absolute animate-meteor rounded-full bg-gradient-to-r from-white via-white/30 to-transparent pointer-events-none"
        >
          {/* Blazing hot white nucleus at the leading edge (left end) */}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white rounded-full shadow-[0_0_14px_5px_rgba(255,255,255,1),0_0_28px_10px_rgba(255,255,255,0.4)]" />
        </div>
      ))}
    </div>
  );
}
