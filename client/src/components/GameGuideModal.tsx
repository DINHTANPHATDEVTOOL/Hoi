import React, { useEffect, useRef } from 'react';
import { GAMES, type GameId } from '../data/games';
import { GAME_GUIDES } from '../data/gameGuides';
import { audioEngine } from '../lib/audioEngine';
import { GameCoverArt } from './illustrations/GameCovers';
import { IconBookHelp, IconClose } from './icons/HoiIcons';

interface GameGuideButtonProps {
  gameId: GameId;
  label?: string;
}

/**
 * Nút "Hướng dẫn" + hộp thoại luật chơi trực quan có thể mở ngay trên Sảnh phòng hoặc trong lúc đang chơi.
 */
export const GameGuideButton: React.FC<GameGuideButtonProps> = ({
  gameId,
  label = 'Hướng dẫn',
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const game = GAMES.find((g) => g.id === gameId) ?? GAMES[0];
  const guide = GAME_GUIDES[gameId];

  useEffect(() => {
    return () => {
      audioEngine.setGuideOpen(false);
    };
  }, []);

  const openGuide = () => {
    audioEngine.setGuideOpen(true);
    dialogRef.current?.showModal();
  };

  const closeGuide = () => {
    dialogRef.current?.close();
    audioEngine.setGuideOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={openGuide}
        aria-label={`Xem hướng dẫn trò ${game.name}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0 10px' }}
      >
        <IconBookHelp size={16} />
        <span>{label}</span>
      </button>

      <dialog
        ref={dialogRef}
        className="hoi-dialog"
        onClose={() => audioEngine.setGuideOpen(false)}
      >
        <div className="dialog-inner" style={{ display: 'grid', gap: 14 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="stamp stamp-mustard" style={{ padding: '2px 8px' }}>
                Trò {game.number}
              </span>
              <h2 style={{ fontSize: 19, lineHeight: 1.2 }}>{game.name}</h2>
            </div>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999, flexShrink: 0 }}
              onClick={closeGuide}
              aria-label="Đóng hướng dẫn"
            >
              <IconClose size={18} />
            </button>
          </div>

          {/* Ảnh bìa + thông số nhanh */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '76px 1fr',
              gap: 12,
              alignItems: 'center',
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-ink)',
            }}
          >
            <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-ink-mid)' }}>
              <GameCoverArt gameId={gameId} />
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              <p style={{ fontSize: 13.5, color: 'var(--ink-primary)', fontWeight: 500, lineHeight: 1.4 }}>
                {guide.summary}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
                  {game.players} • {game.duration}
                </span>
              </div>
            </div>
          </div>

          {/* Các bước chơi */}
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--pine)' }}>
              CÁCH CHƠI
            </div>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
              {guide.steps.map((step, idx) => (
                <li
                  key={idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '24px 1fr',
                    gap: 8,
                    alignItems: 'start',
                    fontSize: 14,
                    lineHeight: 1.48,
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      backgroundColor: 'var(--pine)',
                      color: '#FAF5EC',
                      fontSize: 12.5,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                      marginTop: 1,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Lưu ý & mẹo chơi */}
          <div
            style={{
              padding: '11px 13px',
              borderRadius: 12,
              backgroundColor: 'var(--bg-paper-deep)',
              border: '1px dashed var(--border-ink-mid)',
              display: 'grid',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--terracotta-dark)' }}>
              LƯU Ý QUAN TRỌNG
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              {guide.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            className="btn btn-pine btn-block"
            onClick={() => dialogRef.current?.close()}
          >
            Đã hiểu, quay lại bàn chơi
          </button>
        </div>
      </dialog>
    </>
  );
};
