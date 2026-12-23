import React from 'react';
import type { GameId } from '../../data/games';

/**
 * 17 bìa trò chơi đồng nhất phong cách minh họa gouache / in giấy ấm áp của HỘI.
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
  'doi-sac': '/art/covers/doi-sac.jpg',
  'tin-hay-xao': '/art/covers/tin-hay-xao.jpg',
  'ai-la-thu-pham': '/art/covers/ai-la-thu-pham.jpg',
  'mat-thu-quan-nho': '/art/covers/mat-thu-quan-nho.jpg',
  'dem-o-hoi': '/art/covers/dem-o-hoi.jpg',
  'ua-ve-gi-vay': '/art/covers/ua-ve-gi-vay.jpg',
  'meo-quay': '/art/covers/meo-quay.jpg',
  'lu-ngon-tu': '/art/covers/lu-ngon-tu.jpg',
  'ca-dao-tuc-ngu': '/art/covers/ca-dao-tuc-ngu.jpg',
  'khong-phai-tai-tao': '/art/covers/khong-phai-tai-tao.jpg',
  'dien-toi-ben': '/art/covers/dien-toi-ben.jpg',
  'cung-tao-khong': '/art/covers/cung-tao-khong.jpg',
  'noi-lien-coi': '/art/covers/noi-lien-coi.jpg',
  'chot-don-cai-nay': '/art/covers/chot-don-cai-nay.jpg',
  'gianh-mic-di': '/art/covers/gianh-mic-di.jpg',
  'nhiem-vu-trong-ban': '/art/covers/nhiem-vu-trong-ban.jpg',
  'co-ty-phu': '/art/covers/co-ty-phu.jpg',
  'co-ca-ngua': '/art/covers/co-ca-ngua.jpg',
};

export const GameCoverArt: React.FC<{
  gameId: GameId;
  className?: string;
}> = ({ gameId, className }) => {
  const src = COVER_SRC[gameId];
  return (
    <div
      className={className}
      style={{
        width: '100%',
        aspectRatio: '7 / 5',
        overflow: 'hidden',
        backgroundColor: '#285847',
        position: 'relative',
      }}
    >
      <img
        src={src}
        alt=""
        loading="lazy"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
    </div>
  );
};
