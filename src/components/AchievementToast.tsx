import { useEffect, useState, useMemo } from 'react';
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
    '--sparkle-x': `${10 + Math.random() * 80}%`,
    '--sparkle-y': `${10 + Math.random() * 80}%`,
    '--sparkle-delay': `${index * 200}ms`,
  } as React.CSSProperties), [index]);
  return <span className="toast-sparkle" style={style} />;
}

export function AchievementToast({ achievement, onClose }: Props) {
  const [visible, setVisible] = useState(false);
  const [bursting, setBursting] = useState(false);

  const particles = useMemo(() =>
    Array.from({ length: 12 }, (_, i) => ({
      id: i,
      angle: (360 / 12) * i,
      distance: 40 + Math.random() * 30,
      delay: Math.random() * 100,
    })), []);

  useEffect(() => {
    const enterTimeout = setTimeout(() => {
      setVisible(true);
      setBursting(true);
    }, 50);

    const burstEndTimeout = setTimeout(() => setBursting(false), 800);
    const exitTimeout = setTimeout(() => setVisible(false), 2700);
    const closeTimeout = setTimeout(() => onClose(), 3000);

    return () => {
      clearTimeout(enterTimeout);
      clearTimeout(burstEndTimeout);
      clearTimeout(exitTimeout);
      clearTimeout(closeTimeout);
    };
  }, [achievement, onClose]);

  return (
    <div className={`achievement-toast ${visible ? 'show' : ''}`}>
      <div className={`toast-glow-ring ${bursting ? 'burst' : ''}`} />
      <div className={`toast-particles ${bursting ? 'active' : ''}`}>
        {particles.map(p => (
          <Particle key={p.id} delay={p.delay} angle={p.angle} distance={p.distance} />
        ))}
      </div>
      <span className={`toast-emoji ${bursting ? 'bounce' : ''}`}>{achievement.emoji}</span>
      <div className="toast-content">
        <div className="toast-title">🎯 成就解锁: {achievement.name}</div>
        <div className="toast-desc">{achievement.description}</div>
      </div>
      <div className="toast-sparkles">
        {Array.from({ length: 5 }, (_, i) => (
          <Sparkle key={i} index={i} />
        ))}
      </div>
    </div>
  );
}
