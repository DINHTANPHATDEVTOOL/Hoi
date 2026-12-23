import type { PlayingCardData } from '../components/PlayingCard';

export type TienLenSortMode = 'asc' | 'pairs' | 'straight';

export interface ClientTienLenCombo {
  type: 'single' | 'pair' | 'triple' | 'quad' | 'straight' | 'double_seq';
  length: number;
  highPower: number;
  cards: PlayingCardData[];
}

const RANK_ORDER: Record<string, number> = {
  '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  J: 11, Q: 12, K: 13, A: 14, '2': 15,
};

const SUIT_ORDER: Record<string, number> = { S: 0, C: 1, D: 2, H: 3 };

export function tlRankVal(rank: string): number {
  return RANK_ORDER[rank] ?? 0;
}

export function tlPower(card: PlayingCardData): number {
  return tlRankVal(card.rank) * 4 + (SUIT_ORDER[card.suit] ?? 0);
}

function sortAsc(cards: PlayingCardData[]): PlayingCardData[] {
  return [...cards].sort((a, b) => tlPower(a) - tlPower(b));
}

export function evaluateClientCombo(cards: PlayingCardData[]): ClientTienLenCombo | null {
  if (cards.length === 0) return null;
  const sorted = sortAsc(cards);
  const n = sorted.length;
  const ranks = sorted.map((c) => tlRankVal(c.rank));
  const highPower = tlPower(sorted[n - 1]);

  if (n === 1) return { type: 'single', length: 1, highPower, cards: sorted };
  if (n === 2 && ranks[0] === ranks[1]) return { type: 'pair', length: 2, highPower, cards: sorted };
  if (n === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return { type: 'triple', length: 3, highPower, cards: sorted };
  }
  if (n === 4 && ranks.every((r) => r === ranks[0])) {
    return { type: 'quad', length: 4, highPower, cards: sorted };
  }
  if (n >= 3 && !ranks.includes(15)) {
    let ok = true;
    for (let i = 1; i < n; i++) {
      if (ranks[i] !== ranks[i - 1] + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return { type: 'straight', length: n, highPower, cards: sorted };
  }
  if (n >= 6 && n % 2 === 0 && !ranks.includes(15)) {
    let ok = true;
    for (let i = 0; i < n; i += 2) {
      if (ranks[i] !== ranks[i + 1]) ok = false;
      if (i > 0 && ranks[i] !== ranks[i - 2] + 1) ok = false;
    }
    if (ok) return { type: 'double_seq', length: n / 2, highPower, cards: sorted };
  }
  return null;
}

export function canBeatClient(
  prev: { type: string; length: number; highPower: number; cards?: PlayingCardData[] },
  next: ClientTienLenCombo
): boolean {
  const prevIsSingleTwo = prev.type === 'single' && Math.floor(prev.highPower / 4) === 15;
  const prevIsPairTwo = prev.type === 'pair' && Math.floor(prev.highPower / 4) === 15;

  if (prev.type === next.type && prev.length === next.length) {
    return next.highPower > prev.highPower;
  }
  if (prevIsSingleTwo) {
    return next.type === 'quad' || (next.type === 'double_seq' && next.length >= 3);
  }
  if (prevIsPairTwo) {
    return next.type === 'quad' || (next.type === 'double_seq' && next.length >= 4);
  }
  if (prev.type === 'double_seq' && prev.length === 3) {
    return next.type === 'quad' || (next.type === 'double_seq' && next.length >= 4);
  }
  if (prev.type === 'quad') {
    return next.type === 'double_seq' && next.length >= 4;
  }
  return false;
}

/**
 * Sắp xếp tay bài Tiến Lên theo 3 chế độ:
 * - 'asc': Tăng dần 3 -> 2
 * - 'pairs': Gom Tứ quý -> Sám cô -> Đôi -> Lá lẻ
 * - 'straight': Ưu tiên rút các Sảnh dài (3+ lá, không có 2) lên trước, phần dư gom đôi/lẻ
 */
export function sortTienLenHandByMode(
  hand: PlayingCardData[],
  mode: TienLenSortMode
): PlayingCardData[] {
  const asc = sortAsc(hand);
  if (mode === 'asc') return asc;

  if (mode === 'pairs') {
    const byRank = new Map<number, PlayingCardData[]>();
    for (const c of asc) {
      const r = tlRankVal(c.rank);
      const list = byRank.get(r) ?? [];
      list.push(c);
      byRank.set(r, list);
    }
    const quads: PlayingCardData[] = [];
    const triples: PlayingCardData[] = [];
    const pairs: PlayingCardData[] = [];
    const singles: PlayingCardData[] = [];
    const sortedRanks = Array.from(byRank.keys()).sort((a, b) => a - b);
    for (const r of sortedRanks) {
      const grp = byRank.get(r)!;
      if (grp.length === 4) quads.push(...grp);
      else if (grp.length === 3) triples.push(...grp);
      else if (grp.length === 2) pairs.push(...grp);
      else singles.push(...grp);
    }
    return [...quads, ...triples, ...pairs, ...singles];
  }

  // mode === 'straight'
  const remaining = [...asc];
  const straightCards: PlayingCardData[] = [];

  while (true) {
    const nonTwos = remaining.filter((c) => tlRankVal(c.rank) < 15);
    const byRank = new Map<number, PlayingCardData[]>();
    for (const c of nonTwos) {
      const r = tlRankVal(c.rank);
      const arr = byRank.get(r) ?? [];
      arr.push(c);
      byRank.set(r, arr);
    }
    const uniqueRanks = Array.from(byRank.keys()).sort((a, b) => a - b);
    let bestRun: number[] = [];
    let curRun: number[] = [];
    for (const r of uniqueRanks) {
      if (curRun.length === 0 || r === curRun[curRun.length - 1] + 1) {
        curRun.push(r);
      } else {
        if (curRun.length > bestRun.length) bestRun = curRun;
        curRun = [r];
      }
    }
    if (curRun.length > bestRun.length) bestRun = curRun;
    if (bestRun.length < 3) break;

    for (const r of bestRun) {
      const picked = byRank.get(r)![0];
      straightCards.push(picked);
      const idx = remaining.findIndex((c) => c.id === picked.id);
      if (idx >= 0) remaining.splice(idx, 1);
    }
  }

  return [...straightCards, ...sortTienLenHandByMode(remaining, 'pairs')];
}

/** Sinh toàn bộ ứng viên bộ bài theo loại cụ thể từ tay bài */
function buildRankMap(hand: PlayingCardData[]): Map<number, PlayingCardData[]> {
  const m = new Map<number, PlayingCardData[]>();
  for (const c of sortAsc(hand)) {
    const r = tlRankVal(c.rank);
    const arr = m.get(r) ?? [];
    arr.push(c);
    m.set(r, arr);
  }
  return m;
}

function findStraightsOfLength(
  hand: PlayingCardData[],
  len: number,
  mustContainId?: string
): ClientTienLenCombo[] {
  const byRank = buildRankMap(hand.filter((c) => tlRankVal(c.rank) < 15));
  const ranks = Array.from(byRank.keys()).sort((a, b) => a - b);
  const results: ClientTienLenCombo[] = [];

  for (let i = 0; i <= ranks.length - len; i++) {
    const run = ranks.slice(i, i + len);
    let consecutive = true;
    for (let j = 1; j < run.length; j++) {
      if (run[j] !== run[j - 1] + 1) {
        consecutive = false;
        break;
      }
    }
    if (!consecutive) continue;

    // Với mỗi bậc trong sảnh, ưu tiên lấy lá mustContainId nếu trùng bậc;
    // với bậc cao nhất của sảnh, thử tất cả các lá của bậc đó để lấy cả chất mạnh nhất (chặn sảnh cùng bậc)
    const highRank = run[run.length - 1];
    const highCandidates = byRank.get(highRank)!;

    for (const highCard of highCandidates) {
      const picked: PlayingCardData[] = [];
      for (let j = 0; j < run.length - 1; j++) {
        const grp = byRank.get(run[j])!;
        const forced = mustContainId ? grp.find((c) => c.id === mustContainId) : undefined;
        picked.push(forced ?? grp[0]);
      }
      picked.push(highCard);
      if (mustContainId && !picked.some((c) => c.id === mustContainId)) continue;
      const combo = evaluateClientCombo(picked);
      if (combo) results.push(combo);
    }
  }
  return results.sort((a, b) => a.highPower - b.highPower);
}

function findQuads(hand: PlayingCardData[], mustContainId?: string): ClientTienLenCombo[] {
  const byRank = buildRankMap(hand);
  const out: ClientTienLenCombo[] = [];
  for (const grp of byRank.values()) {
    if (grp.length === 4) {
      if (mustContainId && !grp.some((c) => c.id === mustContainId)) continue;
      const combo = evaluateClientCombo(grp);
      if (combo) out.push(combo);
    }
  }
  return out.sort((a, b) => a.highPower - b.highPower);
}

function findDoubleSeqs(
  hand: PlayingCardData[],
  pairLen: number,
  mustContainId?: string
): ClientTienLenCombo[] {
  const byRank = buildRankMap(hand.filter((c) => tlRankVal(c.rank) < 15));
  const pairRanks = Array.from(byRank.entries())
    .filter(([, grp]) => grp.length >= 2)
    .map(([r]) => r)
    .sort((a, b) => a - b);

  const out: ClientTienLenCombo[] = [];
  for (let i = 0; i <= pairRanks.length - pairLen; i++) {
    const run = pairRanks.slice(i, i + pairLen);
    let ok = true;
    for (let j = 1; j < run.length; j++) {
      if (run[j] !== run[j - 1] + 1) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const picked: PlayingCardData[] = [];
    for (const r of run) {
      const grp = byRank.get(r)!;
      const forced = mustContainId ? grp.find((c) => c.id === mustContainId) : undefined;
      if (forced) {
        const other = grp.find((c) => c.id !== forced.id)!;
        picked.push(forced, other);
      } else {
        picked.push(grp[0], grp[1]);
      }
    }
    if (mustContainId && !picked.some((c) => c.id === mustContainId)) continue;
    const combo = evaluateClientCombo(picked);
    if (combo) out.push(combo);
  }
  return out.sort((a, b) => a.highPower - b.highPower);
}

function findPairsOrTriples(
  hand: PlayingCardData[],
  size: 2 | 3,
  mustContainId?: string
): ClientTienLenCombo[] {
  const byRank = buildRankMap(hand);
  const out: ClientTienLenCombo[] = [];
  for (const grp of byRank.values()) {
    if (grp.length < size) continue;
    if (size === 2) {
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          const sub = [grp[i], grp[j]];
          if (mustContainId && !sub.some((c) => c.id === mustContainId)) continue;
          const combo = evaluateClientCombo(sub);
          if (combo) out.push(combo);
        }
      }
    } else {
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          for (let k = j + 1; k < grp.length; k++) {
            const sub = [grp[i], grp[j], grp[k]];
            if (mustContainId && !sub.some((c) => c.id === mustContainId)) continue;
            const combo = evaluateClientCombo(sub);
            if (combo) out.push(combo);
          }
        }
      }
    }
  }
  return out.sort((a, b) => a.highPower - b.highPower);
}

/**
 * Tìm tất cả nước đi hợp lệ chặn được `lastPlayCombo` (có thể ràng buộc chứa 1 lá vừa chạm).
 */
function findBeatingCombos(
  hand: PlayingCardData[],
  lastPlayCombo: { type: string; length: number; highPower: number },
  mustContainId?: string
): ClientTienLenCombo[] {
  const candidates: ClientTienLenCombo[] = [];

  if (lastPlayCombo.type === 'single') {
    for (const c of sortAsc(hand)) {
      if (mustContainId && c.id !== mustContainId) continue;
      const combo = evaluateClientCombo([c]);
      if (combo && canBeatClient(lastPlayCombo, combo)) candidates.push(combo);
    }
    // Chặt Heo lẻ bằng Tứ quý hoặc 3/4 đôi thông
    if (Math.floor(lastPlayCombo.highPower / 4) === 15) {
      candidates.push(...findQuads(hand, mustContainId));
      candidates.push(...findDoubleSeqs(hand, 3, mustContainId));
      candidates.push(...findDoubleSeqs(hand, 4, mustContainId));
    }
  } else if (lastPlayCombo.type === 'pair') {
    for (const c of findPairsOrTriples(hand, 2, mustContainId)) {
      if (canBeatClient(lastPlayCombo, c)) candidates.push(c);
    }
    if (Math.floor(lastPlayCombo.highPower / 4) === 15) {
      candidates.push(...findQuads(hand, mustContainId));
      candidates.push(...findDoubleSeqs(hand, 4, mustContainId));
    }
  } else if (lastPlayCombo.type === 'triple') {
    for (const c of findPairsOrTriples(hand, 3, mustContainId)) {
      if (canBeatClient(lastPlayCombo, c)) candidates.push(c);
    }
  } else if (lastPlayCombo.type === 'straight') {
    for (const c of findStraightsOfLength(hand, lastPlayCombo.length, mustContainId)) {
      if (canBeatClient(lastPlayCombo, c)) candidates.push(c);
    }
  } else if (lastPlayCombo.type === 'quad') {
    for (const c of findQuads(hand, mustContainId)) {
      if (canBeatClient(lastPlayCombo, c)) candidates.push(c);
    }
    candidates.push(...findDoubleSeqs(hand, 4, mustContainId));
  } else if (lastPlayCombo.type === 'double_seq') {
    for (const c of findDoubleSeqs(hand, lastPlayCombo.length, mustContainId)) {
      if (canBeatClient(lastPlayCombo, c)) candidates.push(c);
    }
    if (lastPlayCombo.length === 3) {
      candidates.push(...findQuads(hand, mustContainId));
      candidates.push(...findDoubleSeqs(hand, 4, mustContainId));
    }
  }

  return candidates.filter((c) => canBeatClient(lastPlayCombo, c));
}

/**
 * Chọn nhanh tự động khi người chơi chạm 1 lá (khi đang chưa chọn lá nào):
 * - Nếu trên bàn có bộ (Đôi / Sám / Sảnh / Đôi thông / Heo bị chặt): tự gom luôn cả bộ hợp lệ chứa lá vừa chạm!
 * - Nếu bàn trống (mở vòng tự do):
 *   + Ở chế độ 'pairs': tự gom Đôi / Sám / Tứ quý chứa lá đó
 *   + Ở chế độ 'straight': tự gom Sảnh dài nhất chứa lá đó
 */
export function smartAutoSelectOnTap(
  hand: PlayingCardData[],
  tappedCard: PlayingCardData,
  lastPlayCombo: { type: string; length: number; highPower: number } | null,
  sortMode: TienLenSortMode
): string[] {
  if (lastPlayCombo) {
    const matches = findBeatingCombos(hand, lastPlayCombo, tappedCard.id);
    if (matches.length > 0) {
      return matches[0].cards.map((c) => c.id);
    }
    return [tappedCard.id];
  }

  // Bàn trống -> tự chọn theo chế độ sắp bài đang chọn
  if (sortMode === 'pairs') {
    const sameRank = sortAsc(hand).filter((c) => tlRankVal(c.rank) === tlRankVal(tappedCard.rank));
    if (sameRank.length >= 2) return sameRank.map((c) => c.id);
    return [tappedCard.id];
  }

  if (sortMode === 'straight') {
    // Tìm sảnh dài nhất (từ 12 xuống 3) chứa lá vừa chạm
    for (let len = Math.min(12, hand.length); len >= 3; len--) {
      const straights = findStraightsOfLength(hand, len, tappedCard.id);
      if (straights.length > 0) {
        return straights[0].cards.map((c) => c.id);
      }
    }
    return [tappedCard.id];
  }

  return [tappedCard.id];
}

/**
 * Nút "Gợi ý nước đi" 1 chạm: chọn bộ nhỏ nhất chặn được bàn (hoặc bộ đẹp nhất khi mở vòng).
 */
export function suggestBestPlay(
  hand: PlayingCardData[],
  lastPlayCombo: { type: string; length: number; highPower: number } | null
): string[] {
  if (hand.length === 0) return [];
  if (lastPlayCombo) {
    const matches = findBeatingCombos(hand, lastPlayCombo);
    return matches.length > 0 ? matches[0].cards.map((c) => c.id) : [];
  }

  // Mở vòng tự do: ưu tiên sảnh dài nhất (nếu có), rồi đôi nhỏ nhất, rồi lá nhỏ nhất
  for (let len = Math.min(12, hand.length); len >= 3; len--) {
    const straights = findStraightsOfLength(hand, len);
    if (straights.length > 0) return straights[0].cards.map((c) => c.id);
  }
  const pairs = findPairsOrTriples(hand, 2);
  if (pairs.length > 0) return pairs[0].cards.map((c) => c.id);
  return [sortAsc(hand)[0].id];
}
