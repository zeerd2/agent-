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
      <div className="dashboard-item funds-container">
        <span className="label">💰 资金:</span>
        <div className={`funds-bar ${isLowFunds ? 'danger-flash' : ''}`}>
          <div className="funds-bar-fill" style={{ width: `${fundsPercent}%` }}></div>
          <span className="funds-text">
            <AnimatedNumber value={funds} prefix="$" duration={600} />
          </span>
        </div>
      </div>

      <div className="dashboard-item">
        <span className="label">📊 评级:</span>
        <RatingBadge rating={ratingResult.rating} title={ratingResult.title} />
      </div>

      <div className="dashboard-item">
        <span className="label">🏆 成就:</span>
        <span className="value">
          <AnimatedNumber value={unlockedAchievementsCount} duration={400} /> / {totalAchievements}
        </span>
      </div>

      <div className="dashboard-item">
        <span className="label">回合 #</span>
        <span className="value highlight">
          <AnimatedNumber value={sprintCount} duration={400} />
        </span>
      </div>
    </div>
  );
}
