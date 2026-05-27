import { useEffect, useState, useMemo, useCallback } from 'react';
import type { Achievement } from '../domain/achievement';

interface Props {
  achievement: Achievement;
  onClose: () => void;
}

function Particle({ delay, angle, distance }: { delay: number; angle: number; distance: number }) {
  const style = useMemo(() => ({
    '--angle': `${angle}deg`,
    '--distance': `${distance}px`,
    animationDelay: `${delay}ms`,
  } as React.CSSProperties), [delay, angle, distance]);
  return <span className="toast-particle" style={style} />;
}

function Sparkle({ index }: { index: number }) {
  const style = useMemo(() => ({
    '--sparkle-x': `${10 + (index * 17) % 80}%`,
    '--sparkle-y': `${10 + (index * 23) % 80}%`,
    '--sparkle-delay': `${index * 200}ms`,
  } as React.CSSProperties), [index]);
  return <span className="toast-sparkle" style={style} />;
}

function Confetti({ index }: { index: number }) {
  const style = useMemo(() => ({
    '--confetti-x': `${(index * 3.3) % 100}%`,
    '--confetti-delay': `${(index * 17) % 500}ms`,
    '--confetti-rotation': `${(index * 73) % 360}deg`,
    '--confetti-size': `${4 + (index * 7) % 6}px`,
    '--confetti-color': ['#ff00ff', '#00f0ff', '#00ff88', '#ffd700', '#ff3366'][index % 5],
  } as React.CSSProperties), [index]);
  return <span className="celebration-confetti" style={style} />;
}

function LightRay({ index, total }: { index: number; total: number }) {
  const angle = (360 / total) * index;
  const style = useMemo(() => ({
    transform: `rotate(${angle}deg)`,
    animationDelay: `${(index * 30) % 200}ms`,
  } as React.CSSProperties), [angle, index]);
  return <span className="light-ray" style={style} />;
}

function Streak({ index }: { index: number }) {
  const style = useMemo(() => ({
    top: `${15 + (index * 23) % 70}%`,
    left: `${10 + (index * 17) % 80}%`,
    animationDelay: `${100 + index * 80}ms`,
    background: ['#00ff88', '#00f0ff', '#ffd700'][index % 3],
  } as React.CSSProperties), [index]);
  return <span className="toast-streak active" style={style} />;
}

export function AchievementToast({ achievement, onClose }: Props) {
  const [visible, setVisible] = useState(false);
  const [bursting, setBursting] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);

  const particles = useMemo(() =>
    Array.from({ length: 12 }, (_, i) => ({
      id: i,
      angle: (360 / 12) * i,
      distance: 40 + (i * 13) % 30,
      delay: (i * 7) % 100,
    })), []);

  const triggerShake = useCallback(() => {
    const appEl = document.querySelector('.app');
    if (appEl) {
      appEl.classList.add('screen-shake');
      setTimeout(() => appEl.classList.remove('screen-shake'), 400);
    }
  }, []);

  useEffect(() => {
    const enterTimeout = setTimeout(() => {
      setVisible(true);
      setBursting(true);
      triggerShake();
    }, 50);

    const burstEndTimeout = setTimeout(() => setBursting(false), 800);
    const overlayTimeout = setTimeout(() => setShowOverlay(false), 1800);
    const exitTimeout = setTimeout(() => setVisible(false), 3000);
    const closeTimeout = setTimeout(() => onClose(), 3500);

    return () => {
      clearTimeout(enterTimeout);
      clearTimeout(burstEndTimeout);
      clearTimeout(overlayTimeout);
      clearTimeout(exitTimeout);
      clearTimeout(closeTimeout);
    };
  }, [achievement, onClose, triggerShake]);

  return (
    <>
      {/* Full-screen celebration overlay */}
      {showOverlay && (
        <div className="celebration-overlay">
          <div className="celebration-flash" />
          {/* Light burst rays */}
          <div className="light-burst">
            {Array.from({ length: 12 }, (_, i) => (
              <LightRay key={i} index={i} total={12} />
            ))}
          </div>
          {Array.from({ length: 30 }, (_, i) => (
            <Confetti key={i} index={i} />
          ))}
        </div>
      )}

      {/* Toast notification */}
      <div className={`achievement-toast ${visible ? 'show' : ''}`}>
        <div className={`toast-glow-ring ${bursting ? 'burst' : ''}`} />
        <div className="toast-glow-aura" />
        <div className="toast-shimmer-sweep" />
        <div className={`toast-particles ${bursting ? 'active' : ''}`}>
          {particles.map(p => (
            <Particle key={p.id} delay={p.delay} angle={p.angle} distance={p.distance} />
          ))}
        </div>
        <span className={`toast-emoji badge-reveal ${bursting ? 'bounce' : ''}`}>
          {achievement.emoji}
        </span>
        <div className="toast-content">
          <div className="toast-title">🎯 成就解锁: {achievement.name}</div>
          <div className="toast-desc">{achievement.description}</div>
        </div>
        <div className="toast-sparkles">
          {Array.from({ length: 5 }, (_, i) => (
            <Sparkle key={i} index={i} />
          ))}
        </div>
        {/* Streaking stars */}
        {Array.from({ length: 4 }, (_, i) => (
          <Streak key={i} index={i} />
        ))}
      </div>
    </>
  );
}
