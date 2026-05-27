import { useRef, useCallback } from 'react';
import type { Strategy } from '../domain/strategy';
import { useRipple, RippleEffect } from './useRipple';

interface Props {
  strategies: Strategy[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function StrategyCard({ strategy, selected, onSelect }: { strategy: Strategy; selected: boolean; onSelect: (id: string) => void }) {
  const { ripples, pressing, handlePointerDown, handlePointerUp, handlePointerLeave } = useRipple();
  const cardRef = useRef<HTMLDivElement>(null);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    handlePointerDown(e, cardRef.current);
  }, [handlePointerDown]);

  return (
    <div
      ref={cardRef}
      className={`strategy-card ${selected ? 'selected' : ''} ${pressing ? 'pressing' : ''}`}
      onClick={() => onSelect(strategy.id)}
      onPointerDown={onPointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      {ripples.map(ripple => (
        <RippleEffect key={ripple.id} x={ripple.x} y={ripple.y} />
      ))}

      <h4>{strategy.name}</h4>
      <p>{strategy.description}</p>
      <div className="strategy-mods">
        <span className={strategy.modifiers.progressMul >= 1 ? 'positive' : 'negative'}>
          进度: x{strategy.modifiers.progressMul}
        </span>
        <span className={strategy.modifiers.bugMul <= 1 ? 'positive' : 'negative'}>
          Bug: x{strategy.modifiers.bugMul}
        </span>
        <span className={strategy.modifiers.techDebtMul <= 1 ? 'positive' : 'negative'}>
          技术债: x{strategy.modifiers.techDebtMul}
        </span>
        <span className={strategy.modifiers.moraleDelta >= 0 ? 'positive' : 'negative'}>
          士气: {strategy.modifiers.moraleDelta > 0 ? '+' : ''}{strategy.modifiers.moraleDelta}
        </span>
      </div>
    </div>
  );
}

export function StrategySelector({ strategies, selectedId, onSelect }: Props) {
  return (
    <div className="strategy-selector">
      {strategies.map(s => (
        <StrategyCard
          key={s.id}
          strategy={s}
          selected={selectedId === s.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
