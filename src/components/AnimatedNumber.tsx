import { useEffect, useRef, useState } from 'react';

interface Props {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedNumber({ value, duration = 500, prefix = '', suffix = '', className = '' }: Props) {
  const [display, setDisplay] = useState(value);
  const [animDir, setAnimDir] = useState<'up' | 'down' | null>(null);
  const prevRef = useRef(value);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    setAnimDir(to > from ? 'up' : 'down');

    const start = performance.now();
    const diff = to - from;

    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + diff * eased));

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
        setAnimDir(null);
      }
    }

    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [value, duration]);

  return (
    <span className={`animated-number ${animDir ? `num-${animDir}` : ''} ${className}`}>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  );
}
