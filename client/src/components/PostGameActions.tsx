import React, { useMemo, useRef, useState } from 'react';
import { GAMES, type GameId } from '../data/games';
import { getSocket } from '../lib/socket';
import type { ClientRoomSnapshot } from '../lib/types';
import { IconCheck, IconShuffle, IconSpark } from './icons/HoiIcons';
import { SessionRecapModal, type RecapAward } from './SessionRecapModal';

const REQUEST_TIMEOUT_MS = 8_000;

interface ServerAck {
  ok: boolean;
  message?: string;
  started?: boolean;
}

function emitWithTimeout(
  event: string,
  payload: Record<string, unknown>
): Promise<ServerAck> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          ok: false,
          message: 'Mạng phản hồi chậm, thử bấm lại một lần nữa nha.',
        });
      }
    }, REQUEST_TIMEOUT_MS);

    getSocket().emit(event, payload, (res: ServerAck | undefined) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(res ?? { ok: false, message: 'Không nhận được phản hồi từ máy chủ.' });
      }
    });
  });
}

interface PostGameActionsProps {
  snapshot: ClientRoomSnapshot;
  currentGameId: GameId;
  awards?: RecapAward[];
  onBackToLobby: () => void;
}

/**
 * Khu vực hành động cuối ván:
 * 1) Cả hội bầu trò chơi tiếp theo (gợi ý 3 trò hợp số người đang có, đồng bộ realtime).
 * 2) Chủ bàn bấm 1 chạm sang trò nhiều phiếu nhất hoặc về sảnh.
 * 3) Nút lưu ảnh kỷ niệm buổi chơi (PNG 1080x1350 phong cách poster HỘI).
 */
/** Các trò đã đặt nút "Chơi tiếp ván mới" (new_round) riêng ngay phía trên PostGameActions */
const GAMES_WITH_OWN_REPLAY = new Set<GameId>([
  'tien-len',
  'xi-dach',
  'doi-sac',
  'tin-hay-xao',
  'ai-la-thu-pham',
  'mat-thu-quan-nho',
  'dem-o-hoi',
  'ua-ve-gi-vay',
  'meo-quay',
  'lu-ngon-tu',
  'ca-dao-tuc-ngu',
  'khong-phai-tai-tao',
  'dien-toi-ben',
  'cung-tao-khong',
  'noi-lien-coi',
  'chot-don-cai-nay',
  'gianh-mic-di',
  'nhiem-vu-trong-ban',
  'co-ty-phu',
  'co-ca-ngua',
]);

export const PostGameActions: React.FC<PostGameActionsProps> = ({
  snapshot,
  currentGameId,
  awards = [],
  onBackToLobby,
}) => {
  const [recapOpen, setRecapOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const switchActionIdRef = useRef<string>(
    `next_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  const isHost = snapshot.me.isHost;
  const connectedCount = snapshot.players.filter((p) => p.connected).length;
  const activePlayerIds = useMemo(
    () => new Set(snapshot.players.map((p) => p.id)),
    [snapshot.players]
  );
  const votes = useMemo(() => {
    const raw = snapshot.room.nextGameVotes ?? {};
    const filtered: Record<string, GameId> = {};
    for (const [pid, gid] of Object.entries(raw)) {
      if (activePlayerIds.has(pid)) {
        filtered[pid] = gid;
      }
    }
    return filtered;
  }, [snapshot.room.nextGameVotes, activePlayerIds]);
  const myVote = votes[snapshot.me.playerId] ?? null;

  // Gợi ý 3 trò phù hợp với số người đang có, khác trò vừa chơi
  const suggestions = useMemo(() => {
    const eligible = GAMES.filter(
      (g) =>
        g.id !== currentGameId &&
        g.playableNow &&
        connectedCount >= g.minPlayers &&
        connectedCount <= g.maxPlayers
    );
    const pool = eligible.length >= 3 ? eligible : GAMES.filter((g) => g.id !== currentGameId);
    // Ưu tiên chọn đa dạng thể loại (1 tiệc/bình chọn, 1 tâm sự/bí mật, 1 bài/tranh luận)
    const picked: typeof GAMES = [];
    const usedCats = new Set<string>();
    for (const g of pool) {
      if (picked.length >= 3) break;
      if (!usedCats.has(g.category)) {
        picked.push(g);
        usedCats.add(g.category);
      }
    }
    for (const g of pool) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.id === g.id)) picked.push(g);
    }
    return picked;
  }, [currentGameId, connectedCount]);

  // Đếm phiếu bầu từng trò
  const voteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(votes).forEach((gid) => {
      counts[gid] = (counts[gid] ?? 0) + 1;
    });
    return counts;
  }, [votes]);

  const topVotedGame = useMemo(() => {
    let best = suggestions[0];
    let maxVotes = -1;
    for (const g of suggestions) {
      const c = voteCounts[g.id] ?? 0;
      if (c > maxVotes) {
        maxVotes = c;
        best = g;
      }
    }
    return { game: best, count: Math.max(0, maxVotes) };
  }, [suggestions, voteCounts]);

  const handleVote = async (gameId: GameId) => {
    setActionError(null);
    const res = await emitWithTimeout('room:vote_next_game', { gameId });
    if (!res.ok && res.message) {
      setActionError(res.message);
    }
  };

  const handlePlayNext = async (gameId: GameId) => {
    if (switching) return;
    setActionError(null);
    setSwitching(true);
    const res = await emitWithTimeout('room:play_next_game', {
      gameId,
      actionId: switchActionIdRef.current,
    });
    setSwitching(false);
    if (!res.ok) {
      setActionError(res.message ?? 'Không chuyển sang trò mới được, thử lại nha.');
      // Cho phép thử lại với mã mới nếu lỗi mạng tạm thời, trừ lỗi đã bắt đầu
      switchActionIdRef.current = `next_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
  };

  return (
    <div style={{ display: 'grid', gap: 14, marginTop: 6 }}>
      {/* Bầu chọn trò chơi tiếp theo */}
      <div
        style={{
          padding: '14px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'rgba(250, 245, 236, 0.92)',
          border: '1px solid var(--border-ink-mid)',
          color: 'var(--ink-primary)',
          display: 'grid',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Chơi tiếp trò nào giờ?</span>
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Gợi ý cho {connectedCount} người
          </span>
        </div>

        <div style={{ display: 'grid', gap: 7 }}>
          {suggestions.map((g) => {
            const count = voteCounts[g.id] ?? 0;
            const votedByMe = myVote === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleVote(g.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 10,
                  textAlign: 'left',
                  border: votedByMe
                    ? '1.75px solid var(--pine)'
                    : '1px solid var(--border-ink)',
                  backgroundColor: votedByMe ? 'var(--pine-tint)' : 'var(--bg-card)',
                  color: 'var(--ink-primary)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{g.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                    {g.tagline}
                  </div>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 9px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    backgroundColor: count > 0 ? 'var(--pine)' : 'var(--bg-paper-deep)',
                    color: count > 0 ? '#FAF5EC' : 'var(--ink-muted)',
                  }}
                >
                  {votedByMe && <IconCheck size={12} />}
                  {count} phiếu
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Nút hành động chính */}
      <div style={{ display: 'grid', gap: 8 }}>
        {actionError && (
          <p
            role="alert"
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--terracotta-dark)',
              backgroundColor: 'rgba(250, 245, 236, 0.94)',
              padding: '8px 10px',
              borderRadius: 10,
              textAlign: 'center',
            }}
          >
            {actionError}
          </p>
        )}
        {isHost && !GAMES_WITH_OWN_REPLAY.has(currentGameId) && (
          <button
            type="button"
            className="btn btn-coral btn-block"
            disabled={switching}
            onClick={() => handlePlayNext(currentGameId)}
          >
            <IconShuffle size={17} />
            {switching ? 'Đang mở ván mới…' : 'Chơi lại ván mới'}
          </button>
        )}

        {isHost && topVotedGame.game && (
          <button
            type="button"
            className="btn btn-pine btn-block"
            disabled={switching}
            onClick={() => handlePlayNext(topVotedGame.game.id)}
          >
            {switching
              ? 'Đang mở trò mới…'
              : topVotedGame.count > 0
                ? `Chơi ngay • ${topVotedGame.game.name} (${topVotedGame.count} phiếu)`
                : `Chơi tiếp • ${topVotedGame.game.name}`}
          </button>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: isHost ? '1fr 1fr' : '1fr', gap: 8 }}>
          <button
            type="button"
            className="btn btn-paper"
            onClick={() => setRecapOpen(true)}
          >
            <IconSpark size={16} />
            Lưu ảnh kỷ niệm
          </button>

          {isHost && (
            <button
              type="button"
              className="btn btn-paper"
              onClick={onBackToLobby}
            >
              Về sảnh chọn trò
            </button>
          )}
        </div>

        {!isHost && (
          <p style={{ fontSize: 12.5, textAlign: 'center', opacity: 0.8 }}>
            Bấm bầu trò bạn thích phía trên — chờ chủ bàn mở ván tiếp theo nha!
          </p>
        )}
      </div>

      <SessionRecapModal
        open={recapOpen}
        onClose={() => setRecapOpen(false)}
        gameId={currentGameId}
        roomCode={snapshot.room.code}
        players={snapshot.players}
        awards={awards}
      />
    </div>
  );
};
