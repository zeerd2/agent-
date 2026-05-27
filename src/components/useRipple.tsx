import { useState, useRef, useCallback } from 'react';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export function useRipple() {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [pressing, setPressing] = useState(false);
  const rippleIdRef = useRef(0);

  const handlePointerDown = useCallback((e: React.PointerEvent, containerEl: HTMLElement | null) => {
    setPressing(true);
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const id = rippleIdRef.current++;
      setRipples(prev => [...prev, { id, x, y }]);
      // Auto-cleanup after animation
      setTimeout(() => {
        setRipples(prev => prev.filter(r => r.id !== id));
      }, 700);
    }
  }, []);

  const handlePointerUp = useCallback(() => {
    setPressing(false);
  }, []);

  const handlePointerLeave = useCallback(() => {
    setPressing(false);
  }, []);

  return { ripples, pressing, handlePointerDown, handlePointerUp, handlePointerLeave };
}

export function RippleEffect({ x, y }: { x: number; y: number }) {
  return (
    <span
      className="ripple-circle"
      style={{ left: x, top: y }}
    />
  );
}
