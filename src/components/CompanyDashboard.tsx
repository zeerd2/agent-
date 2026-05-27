import { useEffect, useRef, useState } from 'react';
import { calculateRating } from '../domain/rating';
import { achievements } from '../data/achievements';
import { AnimatedNumber } from './AnimatedNumber';
import type { GameState } from '../domain/gameState';

interface Props {
  gameState: GameState;
}

function RatingBadge({ rating, title }: { rating: string; title: string }) {
  const [flipping, setFlipping] = useState(false);
  const prevRating = useRef(rating);

  useEffect(() => {
    if (prevRating.current !== rating) {
      setFlipping(true);
      const t = setTimeout(() => setFlipping(false), 500);
      prevRating.current = rating;
      return () => clearTimeout(t);
    }
  }, [rating]);

  return (
    <span className={`rating-badge rating-${rating} ${flipping ? 'rating-flip' : ''}`}>
      {rating} ({title})
    </span>
  );
}

function DashboardItem({ label, children, delay = 0 }: { label: string; children: React.ReactNode; delay?: number }) {
  const [visible, setVisible] = useState(false);
  const [flash, setFlash] = useState(false);
  const prevChildrenRef = useRef(children);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  useEffect(() => {
    if (prevChildrenRef.current !== children) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 600);
      prevChildrenRef.current = children;
      return () => clearTimeout(timer);
    }
  }, [children]);

  return (
    <div
      className={`dashboard-item ${visible ? 'item-enter' : 'item-hidden'} ${flash ? 'item-flash' : ''}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

export function CompanyDashboard({ gameState }: Props) {
  const { funds, sprintCount, projects, completedProjectIds, unlockedAchievementIds, history } = gameState;

  const completedProjects = completedProjectIds.length;
  const totalBugs = projects.reduce((sum, p) => sum + p.bugs, 0);
  const totalTechDebt = projects.reduce((sum, p) => sum + p.techDebt, 0);
  const totalSprintsCost = history.reduce((sum, h) => sum + h.cost, 0);

  const ratingResult = calculateRating({
    completedProjects,
    totalBugs,
    totalTechDebt,
    totalSprintsCost,
    fundsRemaining: funds,
    sprintCount,
  });

  const totalAchievements = achievements.length;
  const unlockedAchievementsCount = unlockedAchievementIds.length;

  const maxFundsLimit = 10000;
  const fundsPercent = Math.min(100, Math.max(0, (funds / maxFundsLimit) * 100));
  const isLowFunds = funds < 1000;

  return (
    <div className="company-dashboard">
      <DashboardItem label="💰 资金:" delay={100}>
        <div className={`funds-bar ${isLowFunds ? 'danger-flash' : ''}`}>
          <div className="funds-bar-fill" style={{ width: `${fundsPercent}%` }}></div>
          <span className="funds-text">
            <AnimatedNumber value={funds} prefix="$" duration={600} />
          </span>
        </div>
      </DashboardItem>

      <DashboardItem label="📊 评级:" delay={200}>
        <RatingBadge rating={ratingResult.rating} title={ratingResult.title} />
      </DashboardItem>

      <DashboardItem label="🏆 成就:" delay={300}>
        <span className="value">
          <AnimatedNumber value={unlockedAchievementsCount} duration={400} /> / {totalAchievements}
        </span>
      </DashboardItem>

      <DashboardItem label="回合 #" delay={400}>
        <span className="value highlight">
          <AnimatedNumber value={sprintCount} duration={400} />
        </span>
      </DashboardItem>
    </div>
  );
}
