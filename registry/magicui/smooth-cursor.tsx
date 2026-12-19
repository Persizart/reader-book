import React, { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";

export function SmoothCursor() {
  const [isTouch, setIsTouch] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // Use refs for full performance synchronisation inside RAF chemistry
  const targetRef = useRef({ x: -100, y: -100 });
  const currentRef = useRef({ x: -100, y: -100, rotate: -22.5 });
  const [pose, setPose] = useState({ x: -100, y: -100, rotate: -22.5 });

  useEffect(() => {
    if (!isTouch) {
      document.documentElement.classList.add("custom-cursor-active");
    }
    return () => {
      document.documentElement.classList.remove("custom-cursor-active");
    };
  }, [isTouch]);

  useEffect(() => {
    // Check if touch device
    const checkTouch = () => {
      setIsTouch(
        "ontouchstart" in window ||
          navigator.maxTouchPoints > 0
      );
    };
    checkTouch();

    const handleMouseMove = (e: MouseEvent) => {
      targetRef.current = { x: e.clientX, y: e.clientY };
      if (!isVisible) setIsVisible(true);
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    const handleMouseEnter = () => {
      setIsVisible(true);
    };

    // Hover state over interactive elements to expand pointer ring smoothly
    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.closest("button") ||
          target.closest("a") ||
          target.closest(".cursor-pointer") ||
          window.getComputedStyle(target).cursor === "pointer")
      ) {
        setIsHovered(true);
      } else {
        setIsHovered(false);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("mouseenter", handleMouseEnter);
    window.addEventListener("mouseover", handleMouseOver);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("mouseenter", handleMouseEnter);
      window.removeEventListener("mouseover", handleMouseOver);
    };
  }, [isVisible]);

  // Dynamic Flight Physics loop updated 60 times/sec
  useEffect(() => {
    if (isTouch || !isVisible) return;

    let animId: number;
    
    const updatePhysics = () => {
      const target = targetRef.current;
      const current = currentRef.current;

      // Distance to target
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const dist = Math.hypot(dx, dy);

      // Interpolate position with high-precision drag coefficient (like air resistance)
      // Low weight means slow turns, high weight means direct snap
      const dragFactor = isHovered ? 0.22 : 0.16;
      current.x += dx * dragFactor;
      current.y += dy * dragFactor;

      let targetRotate = current.rotate;

      if (dist > 1.5) {
        // Point vector angle: Math.atan2(dy, dx) returns angle where 0 is right.
        // Arrow points UP in SVG, which is -90 degrees.
        // Add 90 degrees so 0 degrees vector (moving right) rotates it 90 degrees right.
        targetRotate = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
      } else {
        // Settle back to default upright angle when still
        const defaultAngle = isHovered ? -15 : -22.5;
        targetRotate = defaultAngle;
      }

      // Smooth wrap rotation delta (shortest path around the circle)
      let rotateDiff = targetRotate - current.rotate;
      while (rotateDiff < -180) rotateDiff += 360;
      while (rotateDiff > 180) rotateDiff -= 360;

      // Rotate with a custom spring stiffness
      const rotationStep = 0.18;
      current.rotate += rotateDiff * rotationStep;

      setPose({
        x: current.x,
        y: current.y,
        rotate: current.rotate,
      });

      animId = requestAnimationFrame(updatePhysics);
    };

    animId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animId);
  }, [isTouch, isVisible, isHovered]);

  if (isTouch || !isVisible) return null;

  return (
    <>
      {/* Sleek Custom Rounded Airplane / Arrowhead Pointer Cursor */}
      <motion.div
        style={{
          x: pose.x,
          y: pose.y,
          translateX: "-12px",
          translateY: "-2px",
          transformOrigin: "12px 2px",
          rotate: pose.rotate,
        }}
        animate={{
          scale: isHovered ? 1.25 : 1,
        }}
        transition={{ 
          type: "spring", 
          stiffness: 450, 
          damping: 24,
          mass: 0.15
        }}
        className="fixed top-0 left-0 pointer-events-none z-[99999] hidden md:block"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer elegant glow matching user's image styling */}
          <path
            d="M12 2L4 18.5C3.5 19.4 4.2 20.5 5.2 20.5H10.5L12 17.5L13.5 21H18.8C19.8 20.5 20.5 19.4 20 18.5L12 2Z"
            stroke={isHovered ? "rgba(203, 178, 106, 0.6)" : "rgba(226, 232, 240, 0.35)"}
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="blur-[2px] transition-colors duration-200"
          />
          {/* Main High-contrast Silver/Gold Outline */}
          <path
            d="M12 2L4 18.5C3.5 19.4 4.2 20.5 5.2 20.5H10.5L12 17.5L13.5 21H18.8C19.8 20.5 20.5 19.4 20 18.5L12 2Z"
            stroke={isHovered ? "#CBB26A" : "#E2E8F0"}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="rgba(8, 9, 12, 0.92)"
            className="transition-colors duration-200"
          />
        </svg>
      </motion.div>
    </>
  );
}

export function SmoothCursorDemo() {
  return (
    <>
      <span className="hidden md:block">Move your mouse around</span>
      <span className="block md:hidden">
        SmoothCursor is disabled on touch devices
      </span>
      <SmoothCursor />
    </>
  );
}
