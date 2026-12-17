import React, { useEffect, useState } from 'react';
import { audioEngine } from '../lib/audioEngine';
import { loadMotionLevel } from '../lib/motionPrefs';

/**
 * Khoảnh khắc cùng mở kết quả (3, 2, 1 → Mở!) cho các trò bình chọn kín.
 * Ngắn gọn (~1.5 giây), có nút "Mở ngay" để bỏ qua bất kỳ lúc nào.
 */
export function useRevealCountdown(isRevealPhase: boolean, revealKey: string) {
  const [step, setStep] = useState<number>(0); // 3 -> 2 -> 1 -> 0 (mở)
  const [doneKey, setDoneKey] = useState<string>('');

  useEffect(() => {
    if (!isRevealPhase) {
      setStep(0);
      return;
    }
    if (doneKey === revealKey) {
      setStep(0);
      return;
    }
    // Khi người dùng bật giảm chuyển động / Hiệu ứng: Tắt -> mở trực tiếp
    if (loadMotionLevel() === 'off') {
      setStep(0);
      setDoneKey(revealKey);
      return;
    }

    setStep(3);
    audioEngine.playSfx('tick');

    const t1 = window.setTimeout(() => {
      setStep(2);
      audioEngine.playSfx('tick');
    }, 520);

    const t2 = window.setTimeout(() => {
      setStep(1);
      audioEngine.playSfx('tick');
    }, 1040);

    const t3 = window.setTimeout(() => {
      setStep(0);
      setDoneKey(revealKey);
      audioEngine.playSfx('vote_reveal');
    }, 1560);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isRevealPhase, revealKey, doneKey]);

  const skip = () => {
    setStep(0);
    setDoneKey(revealKey);
    audioEngine.playSfx('vote_reveal');
  };

  return {
    countingDown: isRevealPhase && step > 0,
    step,
    skip,
  };
}

interface RevealCountdownCardProps {
  step: number;
  onSkip: () => void;
  label?: string;
}

export const RevealCountdownCard: React.FC<RevealCountdownCardProps> = ({
  step,
  onSkip,
  label = 'Cả hội sẵn sàng mở kết quả chưa…',
}) => {
  return (
    <article className="hoi-printed-card" aria-live="assertive">
      <div
        className="hoi-printed-card-inner"
        style={{
          padding: '28px 18px',
          textAlign: 'center',
          display: 'grid',
          justifyItems: 'center',
          gap: 12,
        }}
      >
        <span className="stamp stamp-mustard">Cùng mở kết quả</span>
        <div
          key={step}
          className="font-display"
          style={{
            width: 86,
            height: 86,
            borderRadius: '50%',
            backgroundColor: '#294C42',
            color: '#FAF5EC',
            border: '2.5px solid #D6AD54',
            display: 'grid',
            placeItems: 'center',
            fontSize: 44,
            fontWeight: 800,
            lineHeight: 1,
            boxShadow: '0 6px 18px rgba(41, 37, 31, 0.16)',
            animation: 'hoiCardEnter 0.22s ease-out both',
          }}
        >
          {step}
        </div>
        <p style={{ fontSize: 14, color: 'var(--ink-secondary)', fontWeight: 500 }}>{label}</p>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onSkip}
          style={{ minHeight: 34, fontSize: 13 }}
        >
          Mở ngay
        </button>
      </div>
    </article>
  );
};
