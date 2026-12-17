import React from 'react';
import type { GameId } from '../../data/games';

/**
 * 12 bìa trò chơi vẽ tay phong cách poster gouache/in giấy của HỘI.
 * Mỗi trò có 1 bức tranh minh họa riêng trong /art/covers/<gameId>.jpg.
 */
const COVER_SRC: Record<GameId, string> = {
  'truth-or-dare': '/art/covers/truth-or-dare.jpg',
  'most-likely': '/art/covers/most-likely.jpg',
  'how-well': '/art/covers/how-well.jpg',
  'two-truths': '/art/covers/two-truths.jpg',
  'anonymous-box': '/art/covers/anonymous-box.jpg',
  'untold-stories': '/art/covers/untold-stories.jpg',
  'team-cipher': '/art/covers/team-cipher.jpg',
  'odd-one-out': '/art/covers/odd-one-out.jpg',
  'pick-dont-dodge': '/art/covers/pick-dont-dodge.jpg',
  'trip-missions': '/art/covers/trip-missions.jpg',
  'tien-len': '/art/covers/tien-len.jpg',
  'xi-dach': '/art/covers/xi-dach.jpg',
};

export const GameCoverArt: React.FC<{
  gameId: GameId;
  className?: string;
}> = ({ gameId, className }) => {
  return (
    <div
      className={className}
      style={{
        width: '100%',
        aspectRatio: '7 / 5',
        overflow: 'hidden',
        backgroundColor: '#294C42',
        position: 'relative',
      }}
    >
      <img
        src={COVER_SRC[gameId]}
        alt=""
        loading="lazy"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center',
          display: 'block',
        }}
      />
    </div>
  );
};
