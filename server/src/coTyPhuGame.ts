import crypto from 'node:crypto';
import type { GenericGameInternalState, RoomInternal } from './types.js';
import {
  BANK_INITIAL_HOTELS,
  BANK_INITIAL_HOUSES,
  BOARD_SPACES,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  GO_SALARY,
  JAIL_FINE,
  JAIL_INDEX,
  PROPERTIES,
  RAILROADS,
  RAILROAD_RENTS,
  STARTING_CASH,
  TY_PHU_TOKENS,
  UTILITIES,
  getSpaceAssetMeta,
  isOwnableSpace,
  type ColorGroupId,
  type TyPhuCard,
  type TyPhuTokenId,
} from './data/coTyPhuData.js';

/**
 * 🏙️ #29 CỜ TỶ PHÚ — PHỐ HỘI (Monopoly Classic C1009)
 * - 2–6 người trực tiếp chơi (còn lại ngồi xem), 40 ô, 1.500 ₫H ban đầu, 2 xúc xắc.
 * - Đủ Đấu giá bắt buộc, Xây/Bán nhà đều theo kho hữu hạn (32 nhà / 12 khách sạn),
 *   Thế chấp & Chuộc (+10%), Nhà giam (VISITING vs IN_JAIL), Giao dịch hai bên có tradeId/version,
 *   Xử lý nợ (obligationId) và Phá sản (phân biệt nợ người chơi vs nợ ngân hàng).
 */

export type TyPhuPhase =
  | 'JAIL_CHOICE'
  | 'AWAIT_ROLL'
  | 'PURCHASE_DECISION'
  | 'AUCTION'
  | 'DEBT_RESOLUTION'
  | 'TURN_FINISH'
  | 'GAME_OVER';

export interface TyPhuPlayerState {
  playerId: string;
  token: TyPhuTokenId;
  cash: number;
  position: number; // 0..39
  jailState: 'FREE' | 'VISITING' | 'IN_JAIL';
  jailTurns: number; // 0..3
  bankrupt: boolean;
  getOutOfJailCards: Array<'chance' | 'community'>;
}

export interface OwnedAsset {
  spaceIndex: number;
  ownerId: string;
  mortgaged: boolean;
  /** 0 = đất trống, 1..4 = số nhà, 5 = khách sạn */
  level: number;
}

export interface AuctionState {
  auctionId: string;
  spaceIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  endsAt: number;
  minIncrement: number;
  /** Nếu đấu giá từ phá sản với ngân hàng, sau khi xong đấu giá tiếp tài sản kế */
  afterFinish: 'TURN_CHECK' | 'NEXT_BANKRUPTCY_AUCTION';
}

export interface DebtObligation {
  obligationId: string;
  debtorId: string;
  creditorId: string | 'bank';
  amount: number;
  reason: string;
  paid: boolean;
  afterPaid?: 'MOVE_AFTER_JAIL' | 'NONE';
  pendingJailDiceSum?: number;
}

export interface TradeOffer {
  tradeId: string;
  version: number;
  fromId: string;
  toId: string;
  offerCash: number;
  requestCash: number;
  offerSpaces: number[];
  requestSpaces: number[];
  offerJailCards: number;
  requestJailCards: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: number;
}

export interface PendingRentClaim {
  claimId: string;
  tenantId: string;
  ownerId: string;
  spaceIndex: number;
  amount: number;
  claimed: boolean;
}

export interface LedgerEntry {
  id: string;
  at: number;
  text: string;
}

export interface TyPhuData {
  matchId: string;
  turnId: string;
  /** Hỗ trợ web (tự thu tiền thuê) vs Classic (chủ đất bấm đòi tiền thuê trước khi người tiếp theo tung) */
  autoCollectRent: boolean;
  playerOrder: string[];
  players: Record<string, TyPhuPlayerState>;
  activeTurnIndex: number;
  consecutiveDoubles: number;
  hasRolledThisTurn: boolean;
  canRollAgain: boolean;
  lastDice: [number, number] | null;
  assets: Record<number, OwnedAsset>;
  bankHouses: number;
  bankHotels: number;
  chanceDeck: TyPhuCard[];
  communityDeck: TyPhuCard[];
  lastDrawnCard: TyPhuCard | null;
  pendingPurchaseSpace: number | null;
  auction: AuctionState | null;
  bankruptcyAuctionQueue: number[];
  pendingObligations: DebtObligation[];
  phaseBeforeDebt?: TyPhuPhase | null;
  auctionPausedRemainingMs?: number | null;
  pendingRentClaim: PendingRentClaim | null;
  trades: Record<string, TradeOffer>;
  ledger: LedgerEntry[];
  disconnectedPlayerIds: string[];
  winnerId: string | null;
  lastActionNote: string;
  processedActionIds: string[];
}

const AUCTION_INITIAL_MS = 15_000;
const AUCTION_EXTEND_MS = 5_000;
const MAX_ACTION_IDS = 200;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function recordActionId(d: TyPhuData, actionId?: string): boolean {
  if (!actionId || typeof actionId !== 'string') return true;
  if (d.processedActionIds.includes(actionId)) return false;
  d.processedActionIds.push(actionId);
  if (d.processedActionIds.length > MAX_ACTION_IDS) {
    d.processedActionIds.splice(0, d.processedActionIds.length - MAX_ACTION_IDS);
  }
  return true;
}

function addLedger(d: TyPhuData, text: string): void {
  d.ledger.unshift({
    id: `lg-${crypto.randomBytes(3).toString('hex')}`,
    at: Date.now(),
    text,
  });
  if (d.ledger.length > 40) d.ledger.length = 40;
  d.lastActionNote = text;
}

function nameOf(room: RoomInternal, playerId: string): string {
  return room.players.find((p) => p.id === playerId)?.name ?? 'Người chơi';
}

function getActivePlayers(d: TyPhuData): TyPhuPlayerState[] {
  return d.playerOrder.map((id) => d.players[id]).filter((p) => p && !p.bankrupt);
}

function getColorGroupSpaces(groupId: ColorGroupId): number[] {
  return PROPERTIES.filter((p) => p.groupId === groupId).map((p) => p.boardIndex);
}

export function ownsFullColorGroup(
  d: TyPhuData,
  playerId: string,
  groupId: ColorGroupId
): boolean {
  const indices = getColorGroupSpaces(groupId);
  return indices.every((idx) => d.assets[idx]?.ownerId === playerId);
}

function groupHasAnyMortgage(d: TyPhuData, groupId: ColorGroupId): boolean {
  return getColorGroupSpaces(groupId).some((idx) => d.assets[idx]?.mortgaged);
}

function groupHasAnyBuilding(d: TyPhuData, groupId: ColorGroupId): boolean {
  return getColorGroupSpaces(groupId).some((idx) => (d.assets[idx]?.level ?? 0) > 0);
}

export function calculateRent(
  d: TyPhuData,
  spaceIndex: number,
  diceSum: number,
  specialRule?: 'double_railroad' | 'ten_x_dice'
): number {
  const asset = d.assets[spaceIndex];
  if (!asset || asset.mortgaged) return 0;
  const sp = BOARD_SPACES[spaceIndex];
  if (!sp) return 0;

  if (sp.kind === 'property') {
    const r = sp.property.rent;
    if (asset.level === 5) return r.hotel;
    if (asset.level === 4) return r.fourHouses;
    if (asset.level === 3) return r.threeHouses;
    if (asset.level === 2) return r.twoHouses;
    if (asset.level === 1) return r.oneHouse;
    if (ownsFullColorGroup(d, asset.ownerId, sp.property.groupId)) {
      return r.fullColorSet;
    }
    return r.base;
  }

  if (sp.kind === 'railroad') {
    const ownedCount = RAILROADS.filter((rr) => d.assets[rr.boardIndex]?.ownerId === asset.ownerId).length;
    const base = RAILROAD_RENTS[Math.min(4, Math.max(1, ownedCount))];
    return specialRule === 'double_railroad' ? base * 2 : base;
  }

  if (sp.kind === 'utility') {
    if (specialRule === 'ten_x_dice') return diceSum * 10;
    const ownedCount = UTILITIES.filter((ut) => d.assets[ut.boardIndex]?.ownerId === asset.ownerId).length;
    return diceSum * (ownedCount >= 2 ? 10 : 4);
  }

  return 0;
}

function checkWinnerIfReady(
  room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState
): boolean {
  // Chỉ xét thắng sau khi hoàn tất nghĩa vụ & đấu giá phá sản
  if (d.auction || d.bankruptcyAuctionQueue.length > 0 || d.pendingObligations.some((o) => !o.paid)) {
    return false;
  }
  const alive = getActivePlayers(d);
  if (alive.length <= 1) {
    d.winnerId = alive[0]?.playerId ?? null;
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    if (d.winnerId) {
      addLedger(d, `🏆 ${nameOf(room, d.winnerId)} là tỷ phú cuối cùng của Phố Hội!`);
    }
    return true;
  }
  return false;
}

function getCommittedAuctionBid(d: TyPhuData, playerId: string): number {
  return d.auction && d.auction.highestBidderId === playerId ? d.auction.highestBid : 0;
}

function getAvailableCash(d: TyPhuData, playerId: string): number {
  const p = d.players[playerId];
  if (!p) return 0;
  return Math.max(0, p.cash - getCommittedAuctionBid(d, playerId));
}

function parseNonNegInt(raw: unknown, max = 1_000_000): number | null {
  if (raw === undefined || raw === null) return 0;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0 || raw > max) {
    return null;
  }
  return raw;
}

function queueObligation(
  d: TyPhuData,
  game: GenericGameInternalState,
  room: RoomInternal,
  debtorId: string,
  creditorId: string | 'bank',
  amount: number,
  reason: string,
  opts?: { afterPaid?: 'MOVE_AFTER_JAIL' | 'NONE'; pendingJailDiceSum?: number; allowAutoPay?: boolean }
): boolean {
  if (amount <= 0) return true;
  const debtor = d.players[debtorId];
  if (!debtor || debtor.bankrupt) return true;

  // Nếu đủ tiền mặt khả dụng (không tính tiền đang giữ giá đấu giá) -> thanh toán nguyên tử luôn
  if (
    opts?.allowAutoPay !== false &&
    getAvailableCash(d, debtorId) >= amount &&
    d.pendingObligations.length === 0
  ) {
    debtor.cash -= amount;
    if (creditorId !== 'bank' && d.players[creditorId] && !d.players[creditorId].bankrupt) {
      d.players[creditorId].cash += amount;
    }
    addLedger(
      d,
      `${nameOf(room, debtorId)} trả ${amount} ₫H (${reason}).`
    );
    return true;
  }

  // Lưu lại pha đang xử lý trước khi chuyển sang nợ để phục hồi đúng sau thanh toán
  // Nếu đang trong AUCTION, đóng băng thời gian còn lại của phiên đấu giá
  if (game.phase !== 'DEBT_RESOLUTION') {
    d.phaseBeforeDebt = game.phase as TyPhuPhase;
    if (game.phase === 'AUCTION' && d.auction) {
      d.auctionPausedRemainingMs = Math.max(1000, d.auction.endsAt - Date.now());
    }
  }

  // Thiếu tiền -> đưa vào hàng đợi xử lý nợ (KHÔNG tự phá sản!)
  const ob: DebtObligation = {
    obligationId: `ob-${crypto.randomBytes(4).toString('hex')}`,
    debtorId,
    creditorId,
    amount,
    reason,
    paid: false,
    afterPaid: opts?.afterPaid ?? 'NONE',
    pendingJailDiceSum: opts?.pendingJailDiceSum,
  };
  d.pendingObligations.push(ob);
  game.phase = 'DEBT_RESOLUTION';
  game.endsAt = null;
  addLedger(
    d,
    `${nameOf(room, debtorId)} cần xoay ${amount} ₫H (${reason}) — hãy bán nhà, thế chấp hoặc giao dịch!`
  );
  return false;
}

function sendPlayerToJail(room: RoomInternal, d: TyPhuData, game: GenericGameInternalState, playerId: string, reason: string): void {
  const p = d.players[playerId];
  if (!p) return;
  p.position = JAIL_INDEX;
  p.jailState = 'IN_JAIL';
  p.jailTurns = 0;
  d.canRollAgain = false;
  d.consecutiveDoubles = 0;
  d.pendingPurchaseSpace = null;
  addLedger(d, `${nameOf(room, playerId)} vào Nhà giam (${reason}) — kết thúc lượt.`);
  game.phase = 'TURN_FINISH';
}

function openAuction(
  _room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState,
  spaceIndex: number,
  afterFinish: 'TURN_CHECK' | 'NEXT_BANKRUPTCY_AUCTION'
): void {
  const meta = getSpaceAssetMeta(spaceIndex);
  const now = Date.now();
  d.pendingPurchaseSpace = null;
  d.auction = {
    auctionId: `auc-${crypto.randomBytes(4).toString('hex')}`,
    spaceIndex,
    highestBid: 0,
    highestBidderId: null,
    passedPlayerIds: [],
    endsAt: now + AUCTION_INITIAL_MS,
    minIncrement: 10,
    afterFinish,
  };
  game.phase = 'AUCTION';
  game.endsAt = d.auction.endsAt;
  addLedger(
    d,
    `🔨 Mở đấu giá ${meta?.name ?? `Ô #${spaceIndex}`} (giá khởi điểm từ 10 ₫H, 15 giây)!`
  );
}

function finishTurnOrContinue(
  room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState
): void {
  if (checkWinnerIfReady(room, d, game)) return;
  if (d.pendingObligations.some((o) => !o.paid)) {
    game.phase = 'DEBT_RESOLUTION';
    return;
  }
  // Phục hồi đúng pha trước khi xử lý nợ (ưu tiên khôi phục phiên AUCTION đang tạm dừng nếu có)
  const prev = d.phaseBeforeDebt ?? null;
  d.phaseBeforeDebt = null;
  if (prev === 'AUCTION' && d.auction) {
    const remMs = Math.max(1000, d.auctionPausedRemainingMs ?? AUCTION_INITIAL_MS);
    d.auctionPausedRemainingMs = null;
    d.auction.endsAt = Date.now() + remMs;
    game.phase = 'AUCTION';
    game.endsAt = d.auction.endsAt;
    const aliveIds = getActivePlayers(d).map((pl) => pl.playerId);
    const remaining = aliveIds.filter((id) => !d.auction!.passedPlayerIds.includes(id));
    if (
      remaining.length === 0 ||
      (remaining.length === 1 && remaining[0] === d.auction.highestBidderId)
    ) {
      finalizeAuction(room, d, game);
    }
    return;
  }

  const activeId = d.playerOrder[d.activeTurnIndex];
  const p = d.players[activeId];
  // Nếu người giữ lượt đã phá sản (ví dụ sau đấu giá tài sản phá sản với ngân hàng) -> chuyển lượt sang người còn chơi kế tiếp!
  if (!p || p.bankrupt) {
    advanceToNextTurn(room, d, game);
    return;
  }

  if (
    prev === 'PURCHASE_DECISION' &&
    d.pendingPurchaseSpace !== null &&
    !d.assets[d.pendingPurchaseSpace]
  ) {
    game.phase = 'PURCHASE_DECISION';
    game.endsAt = null;
    return;
  }
  if (prev === 'JAIL_CHOICE' && p.jailState === 'IN_JAIL' && !d.hasRolledThisTurn) {
    game.phase = 'JAIL_CHOICE';
    game.endsAt = null;
    return;
  }
  if (prev === 'AWAIT_ROLL' && !d.hasRolledThisTurn) {
    game.phase = 'AWAIT_ROLL';
    game.endsAt = null;
    return;
  }

  if (p.jailState !== 'IN_JAIL' && d.canRollAgain) {
    game.phase = 'AWAIT_ROLL';
    game.endsAt = null;
  } else {
    game.phase = 'TURN_FINISH';
    game.endsAt = null;
  }
}

function resolveSpaceLanding(
  room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState,
  playerId: string,
  diceSum: number,
  specialRentRule?: 'double_railroad' | 'ten_x_dice'
): void {
  const p = d.players[playerId];
  if (!p || p.bankrupt) return;
  const sp = BOARD_SPACES[p.position];
  if (!sp) return;

  if (sp.kind === 'go' || sp.kind === 'free_parking' || sp.kind === 'jail') {
    if (sp.kind === 'jail' && p.jailState === 'FREE') {
      p.jailState = 'VISITING';
    }
    finishTurnOrContinue(room, d, game);
    return;
  }

  if (sp.kind === 'go_to_jail') {
    sendPlayerToJail(room, d, game, playerId, 'dừng tại ô Đi thẳng vào nhà giam');
    return;
  }

  if (sp.kind === 'tax') {
    const paid = queueObligation(d, game, room, playerId, 'bank', sp.amount, sp.name);
    if (paid) finishTurnOrContinue(room, d, game);
    return;
  }

  if (sp.kind === 'chance' || sp.kind === 'community') {
    drawAndResolveCard(room, d, game, playerId, sp.kind, diceSum);
    return;
  }

  if (isOwnableSpace(sp)) {
    const asset = d.assets[sp.index];
    if (!asset) {
      // Đất chưa có chủ -> PURCHASE_DECISION (Mua hoặc Đưa ra đấu giá)
      d.pendingPurchaseSpace = sp.index;
      game.phase = 'PURCHASE_DECISION';
      game.endsAt = null;
      return;
    }
    if (asset.ownerId === playerId || asset.mortgaged || d.players[asset.ownerId]?.bankrupt) {
      finishTurnOrContinue(room, d, game);
      return;
    }

    const rent = calculateRent(d, sp.index, diceSum, specialRentRule);
    if (rent <= 0) {
      finishTurnOrContinue(room, d, game);
      return;
    }

    if (d.autoCollectRent) {
      const meta = getSpaceAssetMeta(sp.index);
      const paid = queueObligation(
        d,
        game,
        room,
        playerId,
        asset.ownerId,
        rent,
        `tiền thuê ${meta?.name ?? ''} cho ${nameOf(room, asset.ownerId)}`
      );
      if (paid) finishTurnOrContinue(room, d, game);
    } else {
      // Classic: tạo sự kiện pendingRentClaim để chủ đất chủ động bấm Đòi tiền thuê trước khi người sau tung xúc xắc
      d.pendingRentClaim = {
        claimId: `rc-${crypto.randomBytes(3).toString('hex')}`,
        tenantId: playerId,
        ownerId: asset.ownerId,
        spaceIndex: sp.index,
        amount: rent,
        claimed: false,
      };
      finishTurnOrContinue(room, d, game);
    }
  }
}

function drawAndResolveCard(
  room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState,
  playerId: string,
  deckType: 'chance' | 'community',
  diceSum: number
): void {
  const deck = deckType === 'chance' ? d.chanceDeck : d.communityDeck;
  const card = deck.shift();
  if (!card) {
    finishTurnOrContinue(room, d, game);
    return;
  }

  d.lastDrawnCard = card;
  const p = d.players[playerId];
  const pName = nameOf(room, playerId);

  // Thẻ ra tù miễn phí được lấy ra khỏi bộ khi giữ; các thẻ khác trả xuống đáy bộ (không xáo lại!)
  if (card.effect.type === 'KEEP_JAIL_FREE_CARD') {
    p.getOutOfJailCards.push(deckType);
    addLedger(d, `${pName} rút thẻ “${card.title}” và giữ Thẻ ra tù miễn phí.`);
    finishTurnOrContinue(room, d, game);
    return;
  }

  deck.push(card);
  const eff = card.effect;

  switch (eff.type) {
    case 'BANK_TRANSFER': {
      if (eff.amount >= 0) {
        p.cash += eff.amount;
        addLedger(d, `${pName} rút “${card.title}”: nhận ${eff.amount} ₫H.`);
        finishTurnOrContinue(room, d, game);
      } else {
        const paid = queueObligation(d, game, room, playerId, 'bank', -eff.amount, card.title);
        if (paid) finishTurnOrContinue(room, d, game);
      }
      return;
    }

    case 'GO_TO_JAIL': {
      sendPlayerToJail(room, d, game, playerId, `thẻ ${card.title}`);
      return;
    }

    case 'MOVE_TO': {
      const passedGo = eff.collectGo && eff.destination < p.position;
      p.position = eff.destination;
      if (passedGo || (eff.collectGo && eff.destination === 0)) {
        p.cash += GO_SALARY;
        addLedger(d, `${pName} rút “${card.title}” và nhận ${GO_SALARY} ₫H qua Xuất phát.`);
      } else {
        addLedger(d, `${pName} rút “${card.title}”.`);
      }
      resolveSpaceLanding(room, d, game, playerId, diceSum);
      return;
    }

    case 'MOVE_BACK': {
      // Đi lùi KHÔNG nhận tiền Xuất phát!
      p.position = (p.position - eff.steps + 40) % 40;
      addLedger(d, `${pName} rút “${card.title}”: lùi ${eff.steps} ô.`);
      resolveSpaceLanding(room, d, game, playerId, diceSum);
      return;
    }

    case 'MOVE_NEAREST': {
      const targets =
        eff.target === 'railroad'
          ? RAILROADS.map((r) => r.boardIndex)
          : UTILITIES.map((u) => u.boardIndex);
      let dest = targets.find((idx) => idx > p.position);
      let passedGo = false;
      if (dest === undefined) {
        dest = targets[0];
        passedGo = true;
      }
      p.position = dest;
      if (passedGo) {
        p.cash += GO_SALARY;
      }
      addLedger(d, `${pName} rút “${card.title}” → tới ô #${dest}.`);
      resolveSpaceLanding(room, d, game, playerId, diceSum, eff.rentRule);
      return;
    }

    case 'BUILDING_REPAIRS': {
      let houses = 0;
      let hotels = 0;
      for (const a of Object.values(d.assets)) {
        if (a.ownerId !== playerId) continue;
        if (a.level === 5) hotels += 1;
        else if (a.level > 0) houses += a.level;
      }
      const total = houses * eff.perHouse + hotels * eff.perHotel;
      if (total <= 0) {
        addLedger(d, `${pName} rút “${card.title}” (chưa có công trình, 0 ₫H).`);
        finishTurnOrContinue(room, d, game);
      } else {
        const paid = queueObligation(d, game, room, playerId, 'bank', total, card.title);
        if (paid) finishTurnOrContinue(room, d, game);
      }
      return;
    }

    case 'PLAYER_TRANSFERS': {
      const others = getActivePlayers(d).filter((op) => op.playerId !== playerId);
      if (eff.direction === 'collect') {
        for (const op of others) {
          queueObligation(d, game, room, op.playerId, playerId, eff.amount, card.title);
        }
        if (!d.pendingObligations.some((o) => !o.paid)) {
          finishTurnOrContinue(room, d, game);
        }
      } else {
        // Trả từng người chơi theo thứ tự lượt rõ ràng
        for (const op of others) {
          queueObligation(d, game, room, playerId, op.playerId, eff.amount, card.title);
        }
        if (!d.pendingObligations.some((o) => !o.paid)) {
          finishTurnOrContinue(room, d, game);
        }
      }
      return;
    }
  }
}

function finalizeAuction(
  room: RoomInternal,
  d: TyPhuData,
  game: GenericGameInternalState
): void {
  const auc = d.auction;
  if (!auc) return;
  const meta = getSpaceAssetMeta(auc.spaceIndex);
  const afterFinish = auc.afterFinish;
  d.auction = null;
  game.endsAt = null;

  if (auc.highestBidderId && auc.highestBid > 0) {
    const winner = d.players[auc.highestBidderId];
    if (winner && !winner.bankrupt && winner.cash >= auc.highestBid) {
      winner.cash -= auc.highestBid;
      d.assets[auc.spaceIndex] = {
        spaceIndex: auc.spaceIndex,
        ownerId: winner.playerId,
        mortgaged: false,
        level: 0,
      };
      addLedger(
        d,
        `🔨 ${nameOf(room, winner.playerId)} thắng đấu giá ${meta?.name ?? ''} với giá ${auc.highestBid} ₫H!`
      );
    }
  } else {
    addLedger(d, `🔨 Không ai trả giá — ${meta?.name ?? ''} vẫn thuộc ngân hàng.`);
  }

  if (afterFinish === 'NEXT_BANKRUPTCY_AUCTION' && d.bankruptcyAuctionQueue.length > 0) {
    const nextSpace = d.bankruptcyAuctionQueue.shift()!;
    openAuction(room, d, game, nextSpace, 'NEXT_BANKRUPTCY_AUCTION');
    return;
  }

  finishTurnOrContinue(room, d, game);
}

function advanceToNextTurn(room: RoomInternal, d: TyPhuData, game: GenericGameInternalState): void {
  if (checkWinnerIfReady(room, d, game)) return;
  const n = d.playerOrder.length;
  for (let step = 1; step <= n; step++) {
    const idx = (d.activeTurnIndex + step) % n;
    const pid = d.playerOrder[idx];
    if (d.players[pid] && !d.players[pid].bankrupt) {
      d.activeTurnIndex = idx;
      break;
    }
  }
  d.turnId = `${d.matchId}:t${crypto.randomBytes(3).toString('hex')}`;
  d.consecutiveDoubles = 0;
  d.hasRolledThisTurn = false;
  d.canRollAgain = false;
  d.pendingPurchaseSpace = null;
  d.lastDrawnCard = null;
  const nextP = d.players[d.playerOrder[d.activeTurnIndex]];
  game.phase = nextP.jailState === 'IN_JAIL' ? 'JAIL_CHOICE' : 'AWAIT_ROLL';
  game.endsAt = null;
}

export function createTyPhuState(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.participating && p.connected);
  // Tối đa 6 người trực tiếp chơi, còn lại ngồi xem
  const seated = connected.slice(0, 6);
  const seatedIds = new Set(seated.map((p) => p.id));
  for (const p of room.players) {
    p.participating = seatedIds.has(p.id);
  }

  const playerOrder = shuffle(seated.map((p) => p.id));
  const players: Record<string, TyPhuPlayerState> = {};
  playerOrder.forEach((pid, idx) => {
    players[pid] = {
      playerId: pid,
      token: TY_PHU_TOKENS[idx % TY_PHU_TOKENS.length].id,
      cash: STARTING_CASH,
      position: 0,
      jailState: 'FREE',
      jailTurns: 0,
      bankrupt: false,
      getOutOfJailCards: [],
    };
  });

  const matchId = `tp-${crypto.randomBytes(4).toString('hex')}`;
  const gs = room.gameSettingsByGame?.['co-ty-phu'] ?? {};
  const autoCollectRent = gs.tyPhuAutoRent !== undefined ? Boolean(gs.tyPhuAutoRent) : true;

  const data: TyPhuData = {
    matchId,
    turnId: `${matchId}:t0`,
    autoCollectRent,
    playerOrder,
    players,
    activeTurnIndex: 0,
    consecutiveDoubles: 0,
    hasRolledThisTurn: false,
    canRollAgain: false,
    lastDice: null,
    assets: {},
    bankHouses: BANK_INITIAL_HOUSES,
    bankHotels: BANK_INITIAL_HOTELS,
    chanceDeck: shuffle(CHANCE_CARDS),
    communityDeck: shuffle(COMMUNITY_CARDS),
    lastDrawnCard: null,
    pendingPurchaseSpace: null,
    auction: null,
    bankruptcyAuctionQueue: [],
    pendingObligations: [],
    pendingRentClaim: null,
    trades: {},
    ledger: [
      {
        id: 'lg-init',
        at: Date.now(),
        text: `Bắt đầu Cờ Tỷ Phú — Phố Hội! Mỗi người nhận ${STARTING_CASH} ₫H. ${nameOf(room, playerOrder[0])} đi trước!`,
      },
    ],
    disconnectedPlayerIds: [],
    winnerId: null,
    lastActionNote: `${nameOf(room, playerOrder[0])} đi lượt đầu tiên!`,
    processedActionIds: [],
  };

  return {
    gameId: 'co-ty-phu',
    phase: 'AWAIT_ROLL',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function rollTwoDice(payload?: Record<string, any>): [number, number] {
  if (
    process.env.TEST_ALLOW_RIGGED_ROLL === '1' &&
    Array.isArray(payload?.testDice) &&
    payload.testDice.length === 2
  ) {
    const [a, b] = payload.testDice;
    if (Number.isInteger(a) && a >= 1 && a <= 6 && Number.isInteger(b) && b >= 1 && b <= 6) {
      return [a, b];
    }
  }
  return [crypto.randomInt(1, 7), crypto.randomInt(1, 7)];
}

function isSpaceLockedInPendingTrade(d: TyPhuData, spaceIndex: number, excludeTradeId?: string): boolean {
  for (const t of Object.values(d.trades)) {
    if (t.status !== 'pending' || t.tradeId === excludeTradeId) continue;
    if (t.offerSpaces.includes(spaceIndex) || t.requestSpaces.includes(spaceIndex)) {
      return true;
    }
  }
  return false;
}

export function handleTyPhuAction(
  room: RoomInternal,
  playerId: string,
  actionType: string,
  payload?: Record<string, any>
): { ok: true; toast?: string } | { ok: false; code: string; message: string } {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ty-phu') {
    return { ok: false, code: 'NO_GAME', message: 'Chưa vào trò Cờ Tỷ Phú.' };
  }
  const d = game.data as unknown as TyPhuData;
  const isHost = room.hostId === playerId;
  const now = Date.now();

  if (typeof payload?.matchId !== 'string' || payload.matchId !== d.matchId) {
    return { ok: false, code: 'STALE_MATCH', message: 'Thiếu hoặc sai mã ván hiện tại.' };
  }
  if (!recordActionId(d, payload?.actionId)) {
    return { ok: true };
  }

  if (actionType === 'new_round') {
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (!isHost) {
      return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới bắt đầu ván mới.' };
    }
    for (const p of room.players) {
      if (p.connected) p.participating = true;
    }
    room.game = createTyPhuState(room);
    return { ok: true, toast: 'Mở ván Cờ Tỷ Phú — Phố Hội mới!' };
  }

  if (game.paused) {
    return { ok: false, code: 'PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  const me = d.players[playerId];
  if (!me || me.bankrupt) {
    return { ok: false, code: 'FORBIDDEN', message: 'Bạn đang ngồi xem hoặc đã phá sản.' };
  }

  const activePlayerId = d.playerOrder[d.activeTurnIndex];
  const isMyTurn = activePlayerId === playerId;

  // --- CÁC HÀNH ĐỘNG NGOÀI LƯỢT ĐƯỢC PHÉP: Đấu giá, Đòi tiền thuê Classic, Xây/Bán/Thế chấp/Chuộc, Giao dịch, Xử lý nợ ---

  if (actionType === 'claim_rent') {
    const rc = d.pendingRentClaim;
    if (!rc || rc.claimed || rc.ownerId !== playerId) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không có khoản tiền thuê nào để yêu cầu.' };
    }
    rc.claimed = true;
    const meta = getSpaceAssetMeta(rc.spaceIndex);
    queueObligation(
      d,
      game,
      room,
      rc.tenantId,
      rc.ownerId,
      rc.amount,
      `tiền thuê ${meta?.name ?? ''} (chủ đất đã đòi)`
    );
    return { ok: true };
  }

  if (actionType === 'place_bid') {
    if (game.phase !== 'AUCTION' || !d.auction) {
      return { ok: false, code: 'WRONG_PHASE', message: 'Hiện không có phiên đấu giá.' };
    }
    if (payload?.auctionId !== d.auction.auctionId) {
      return { ok: false, code: 'STALE_AUCTION', message: 'Phiên đấu giá đã thay đổi.' };
    }
    if (now >= d.auction.endsAt) {
      finalizeAuction(room, d, game);
      return { ok: false, code: 'TIMEOUT', message: 'Phiên đấu giá đã hết giờ.' };
    }
    if (d.auction.passedPlayerIds.includes(playerId)) {
      return { ok: false, code: 'ALREADY_PASSED', message: 'Bạn đã bỏ phiên đấu giá này rồi.' };
    }
    const amount = payload?.amount;
    if (
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      !Number.isInteger(amount) ||
      amount < d.auction.highestBid + d.auction.minIncrement
    ) {
      return {
        ok: false,
        code: 'INVALID_BID',
        message: `Giá phải cao hơn ít nhất ${d.auction.minIncrement} ₫H so với giá hiện tại (${d.auction.highestBid} ₫H).`,
      };
    }
    if (amount > me.cash) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: 'Không được chào giá cao hơn tiền mặt khả dụng.' };
    }

    d.auction.highestBid = amount;
    d.auction.highestBidderId = playerId;
    if (d.auction.endsAt - now < AUCTION_EXTEND_MS) {
      d.auction.endsAt = now + AUCTION_EXTEND_MS;
      game.endsAt = d.auction.endsAt;
    }
    addLedger(d, `🔨 ${nameOf(room, playerId)} ra giá ${amount} ₫H!`);
    return { ok: true };
  }

  if (actionType === 'pass_auction') {
    if (game.phase !== 'AUCTION' || !d.auction) {
      return { ok: false, code: 'WRONG_PHASE', message: 'Hiện không có phiên đấu giá.' };
    }
    if (payload?.auctionId !== d.auction.auctionId) {
      return { ok: false, code: 'STALE_AUCTION', message: 'Phiên đấu giá đã thay đổi.' };
    }
    // Người đang giữ giá cao nhất KHÔNG thể rút lại mức giá đã cam kết!
    if (d.auction.highestBidderId === playerId) {
      return { ok: false, code: 'CANNOT_RETRACT', message: 'Bạn đang giữ giá cao nhất nên không thể rút lại.' };
    }
    if (!d.auction.passedPlayerIds.includes(playerId)) {
      d.auction.passedPlayerIds.push(playerId);
    }

    const aliveIds = getActivePlayers(d).map((p) => p.playerId);
    const remaining = aliveIds.filter((id) => !d.auction!.passedPlayerIds.includes(id));
    if (
      remaining.length === 0 ||
      (remaining.length === 1 && remaining[0] === d.auction.highestBidderId)
    ) {
      finalizeAuction(room, d, game);
    }
    return { ok: true };
  }

  // Xây nhà / nâng khách sạn (tuân thủ xây đều & kho hữu hạn 32 nhà / 12 khách sạn)
  if (actionType === 'build_house') {
    const spaceIndex = Number(payload?.spaceIndex);
    const sp = BOARD_SPACES[spaceIndex];
    const asset = d.assets[spaceIndex];
    if (!sp || sp.kind !== 'property' || !asset || asset.ownerId !== playerId) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không sở hữu thửa đất này.' };
    }
    const groupId = sp.property.groupId;
    if (!ownsFullColorGroup(d, playerId, groupId)) {
      return { ok: false, code: 'INCOMPLETE_GROUP', message: 'Cần sở hữu đủ nhóm màu mới được xây nhà.' };
    }
    if (groupHasAnyMortgage(d, groupId)) {
      return { ok: false, code: 'GROUP_MORTGAGED', message: 'Không thể xây khi trong nhóm màu có đất đang thế chấp.' };
    }
    if (asset.level >= 5) {
      return { ok: false, code: 'MAX_LEVEL', message: 'Thửa đất đã lên Khách sạn rồi.' };
    }
    const groupSpaces = getColorGroupSpaces(groupId);
    const minLevel = Math.min(...groupSpaces.map((idx) => d.assets[idx].level));
    if (asset.level > minLevel) {
      return { ok: false, code: 'UNEVEN_BUILD', message: 'Phải xây đều trên tất cả thửa đất trong nhóm màu.' };
    }
    const cost = sp.property.buildingCost;
    if (getAvailableCash(d, playerId) < cost) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: `Cần ${cost} ₫H tiền khả dụng để xây công trình này.` };
    }

    if (asset.level < 4) {
      if (d.bankHouses <= 0) {
        return { ok: false, code: 'NO_HOUSES_IN_BANK', message: 'Ngân hàng đã hết nhà để xây (kho tối đa 32 nhà).' };
      }
      me.cash -= cost;
      d.bankHouses -= 1;
      asset.level += 1;
      addLedger(d, `🏠 ${nameOf(room, playerId)} xây nhà thứ ${asset.level} tại ${sp.property.name} (-${cost} ₫H).`);
    } else {
      // Nâng từ 4 nhà lên khách sạn (trả 4 nhà về kho, lấy 1 khách sạn)
      if (d.bankHotels <= 0) {
        return { ok: false, code: 'NO_HOTELS_IN_BANK', message: 'Ngân hàng đã hết khách sạn (kho tối đa 12 khách sạn).' };
      }
      me.cash -= cost;
      d.bankHotels -= 1;
      d.bankHouses += 4;
      asset.level = 5;
      addLedger(d, `🏨 ${nameOf(room, playerId)} nâng cấp Khách sạn tại ${sp.property.name} (-${cost} ₫H).`);
    }
    return { ok: true };
  }

  // Bán nhà / hạ khách sạn (tuân thủ bán đều & kiểm tra kho nhà khi hạ khách sạn!)
  if (actionType === 'sell_house') {
    const spaceIndex = Number(payload?.spaceIndex);
    const sp = BOARD_SPACES[spaceIndex];
    const asset = d.assets[spaceIndex];
    if (!sp || sp.kind !== 'property' || !asset || asset.ownerId !== playerId || asset.level <= 0) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Thửa đất này không có công trình để bán.' };
    }
    const groupId = sp.property.groupId;
    const groupSpaces = getColorGroupSpaces(groupId);
    const maxLevel = Math.max(...groupSpaces.map((idx) => d.assets[idx].level));
    if (asset.level < maxLevel) {
      return { ok: false, code: 'UNEVEN_SELL', message: 'Phải bán đều từ thửa đất có nhiều công trình nhất.' };
    }
    const refund = Math.floor(sp.property.buildingCost / 2);

    if (asset.level === 5) {
      if (d.bankHouses >= 4) {
        d.bankHotels += 1;
        d.bankHouses -= 4;
        asset.level = 4;
        me.cash += refund;
        addLedger(d, `${nameOf(room, playerId)} hạ Khách sạn tại ${sp.property.name} (+${refund} ₫H).`);
      } else {
        // Luật Hasbro khi ngân hàng không đủ 4 nhà thay thế: phải bán sạch công trình trên thửa đó về 0 (hoặc bán đủ số nhà hiện có)
        const totalRefund = refund * 5;
        d.bankHotels += 1;
        asset.level = 0;
        me.cash += totalRefund;
        addLedger(
          d,
          `Ngân hàng thiếu nhà thay thế — ${nameOf(room, playerId)} bán toàn bộ công trình tại ${sp.property.name} (+${totalRefund} ₫H).`
        );
      }
    } else {
      asset.level -= 1;
      d.bankHouses += 1;
      me.cash += refund;
      addLedger(d, `${nameOf(room, playerId)} bán 1 nhà tại ${sp.property.name} (+${refund} ₫H).`);
    }
    return { ok: true };
  }

  // Thế chấp / Chuộc thế chấp (+10% lãi)
  if (actionType === 'mortgage_property') {
    const spaceIndex = Number(payload?.spaceIndex);
    const asset = d.assets[spaceIndex];
    const meta = getSpaceAssetMeta(spaceIndex);
    if (!asset || !meta || asset.ownerId !== playerId || asset.mortgaged) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không thể thế chấp tài sản này.' };
    }
    if (meta.groupId && groupHasAnyBuilding(d, meta.groupId)) {
      return { ok: false, code: 'HAS_BUILDINGS', message: 'Phải bán hết nhà/khách sạn trong nhóm màu trước khi thế chấp.' };
    }
    asset.mortgaged = true;
    me.cash += meta.mortgage;
    addLedger(d, `${nameOf(room, playerId)} thế chấp ${meta.name} (+${meta.mortgage} ₫H).`);
    return { ok: true };
  }

  if (actionType === 'unmortgage_property') {
    const spaceIndex = Number(payload?.spaceIndex);
    const asset = d.assets[spaceIndex];
    const meta = getSpaceAssetMeta(spaceIndex);
    if (!asset || !meta || asset.ownerId !== playerId || !asset.mortgaged) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Tài sản này không ở trạng thái thế chấp.' };
    }
    const cost = Math.ceil(meta.mortgage * 1.1);
    if (getAvailableCash(d, playerId) < cost) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: `Cần ${cost} ₫H tiền khả dụng (gồm 10% lãi) để chuộc ${meta.name}.` };
    }
    me.cash -= cost;
    asset.mortgaged = false;
    addLedger(d, `${nameOf(room, playerId)} chuộc lại ${meta.name} (-${cost} ₫H).`);
    return { ok: true };
  }

  // --- GIAO DỊCH HAI BÊN (tradeId + version, không cho khóa trùng tài sản) ---
  if (actionType === 'propose_trade') {
    const toId = typeof payload?.toId === 'string' ? payload.toId : '';
    const target = d.players[toId];
    if (!target || target.bankrupt || toId === playerId) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Đối tác giao dịch không hợp lệ.' };
    }
    const offerCash = parseNonNegInt(payload?.offerCash);
    const requestCash = parseNonNegInt(payload?.requestCash);
    const offerJailCards = parseNonNegInt(payload?.offerJailCards, 4);
    const requestJailCards = parseNonNegInt(payload?.requestJailCards, 4);
    if (offerCash === null || requestCash === null || offerJailCards === null || requestJailCards === null) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Số tiền hoặc số Thẻ ra tù giao dịch phải là số nguyên không âm hợp lệ.' };
    }
    const rawOfferSpaces = Array.isArray(payload?.offerSpaces) ? payload.offerSpaces : [];
    const rawRequestSpaces = Array.isArray(payload?.requestSpaces) ? payload.requestSpaces : [];
    if (
      rawOfferSpaces.some((x) => typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x >= 40) ||
      rawRequestSpaces.some((x) => typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x >= 40)
    ) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Danh sách ô đất giao dịch không hợp lệ.' };
    }
    const offerSpaces = Array.from(new Set(rawOfferSpaces as number[]));
    const requestSpaces = Array.from(new Set(rawRequestSpaces as number[]));

    if (offerCash > getAvailableCash(d, playerId)) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: 'Bạn không đủ tiền mặt khả dụng (không tính tiền đang giữ giá đấu giá).' };
    }
    if (offerJailCards > me.getOutOfJailCards.length) return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không đủ Thẻ ra tù.' };
    if (requestJailCards > target.getOutOfJailCards.length) return { ok: false, code: 'INVALID_INPUT', message: 'Đối phương không đủ Thẻ ra tù.' };

    for (const idx of offerSpaces) {
      const a = d.assets[idx];
      const meta = getSpaceAssetMeta(idx);
      if (!a || !meta || a.ownerId !== playerId) return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không sở hữu tài sản đưa ra.' };
      if (meta.groupId && groupHasAnyBuilding(d, meta.groupId)) return { ok: false, code: 'HAS_BUILDINGS', message: 'Không thể giao dịch đất trong nhóm màu đang có nhà/khách sạn.' };
      if (isSpaceLockedInPendingTrade(d, idx)) return { ok: false, code: 'ASSET_LOCKED', message: 'Tài sản này đang nằm trong một đề nghị giao dịch khác.' };
    }
    for (const idx of requestSpaces) {
      const a = d.assets[idx];
      const meta = getSpaceAssetMeta(idx);
      if (!a || !meta || a.ownerId !== toId) return { ok: false, code: 'INVALID_INPUT', message: 'Đối phương không sở hữu tài sản yêu cầu.' };
      if (meta.groupId && groupHasAnyBuilding(d, meta.groupId)) return { ok: false, code: 'HAS_BUILDINGS', message: 'Không thể giao dịch đất trong nhóm màu đang có nhà/khách sạn.' };
      if (isSpaceLockedInPendingTrade(d, idx)) return { ok: false, code: 'ASSET_LOCKED', message: 'Tài sản yêu cầu đang nằm trong một đề nghị giao dịch khác.' };
    }

    const tradeId = `tr-${crypto.randomBytes(4).toString('hex')}`;
    d.trades[tradeId] = {
      tradeId,
      version: 1,
      fromId: playerId,
      toId,
      offerCash,
      requestCash,
      offerSpaces,
      requestSpaces,
      offerJailCards,
      requestJailCards,
      status: 'pending',
      createdAt: now,
    };
    addLedger(d, `🤝 ${nameOf(room, playerId)} gửi đề nghị giao dịch tới ${nameOf(room, toId)}.`);
    return { ok: true };
  }

  if (actionType === 'accept_trade') {
    const tradeId = typeof payload?.tradeId === 'string' ? payload.tradeId : '';
    const trade = d.trades[tradeId];
    if (!trade || trade.status !== 'pending' || trade.toId !== playerId) {
      return { ok: false, code: 'INVALID_TRADE', message: 'Đề nghị giao dịch không còn hiệu lực.' };
    }
    if (Number(payload?.version) !== trade.version) {
      return { ok: false, code: 'STALE_TRADE', message: 'Đề nghị đã thay đổi phiên bản, hãy kiểm tra lại.' };
    }
    const fromP = d.players[trade.fromId];
    const toP = d.players[trade.toId];
    if (!fromP || !toP || fromP.bankrupt || toP.bankrupt) {
      trade.status = 'cancelled';
      return { ok: false, code: 'INVALID_TRADE', message: 'Một bên không còn trong ván.' };
    }
    // Kiểm tra lại toàn bộ điều kiện tại thời điểm chấp nhận (trừ khoản đang giữ giá đấu giá)!
    if (
      getAvailableCash(d, fromP.playerId) < trade.offerCash ||
      getAvailableCash(d, toP.playerId) < trade.requestCash
    ) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: 'Một bên không còn đủ tiền mặt khả dụng cho giao dịch này.' };
    }
    if (fromP.getOutOfJailCards.length < trade.offerJailCards || toP.getOutOfJailCards.length < trade.requestJailCards) {
      return { ok: false, code: 'INVALID_TRADE', message: 'Số Thẻ ra tù không còn đủ.' };
    }
    for (const idx of trade.offerSpaces) {
      const a = d.assets[idx];
      const meta = getSpaceAssetMeta(idx);
      if (!a || !meta || a.ownerId !== fromP.playerId || (meta.groupId && groupHasAnyBuilding(d, meta.groupId))) {
        return { ok: false, code: 'INVALID_TRADE', message: 'Tài sản đưa ra không còn hợp lệ để chuyển nhượng.' };
      }
    }
    for (const idx of trade.requestSpaces) {
      const a = d.assets[idx];
      const meta = getSpaceAssetMeta(idx);
      if (!a || !meta || a.ownerId !== toP.playerId || (meta.groupId && groupHasAnyBuilding(d, meta.groupId))) {
        return { ok: false, code: 'INVALID_TRADE', message: 'Tài sản yêu cầu không còn hợp lệ để chuyển nhượng.' };
      }
    }

    // Thực hiện chuyển nhượng nguyên tử
    trade.status = 'accepted';
    fromP.cash = fromP.cash - trade.offerCash + trade.requestCash;
    toP.cash = toP.cash - trade.requestCash + trade.offerCash;

    for (const idx of trade.offerSpaces) d.assets[idx].ownerId = toP.playerId;
    for (const idx of trade.requestSpaces) d.assets[idx].ownerId = fromP.playerId;

    for (let i = 0; i < trade.offerJailCards; i++) {
      const c = fromP.getOutOfJailCards.pop();
      if (c) toP.getOutOfJailCards.push(c);
    }
    for (let i = 0; i < trade.requestJailCards; i++) {
      const c = toP.getOutOfJailCards.pop();
      if (c) fromP.getOutOfJailCards.push(c);
    }

    // Phí chuyển nhượng 10% ngân hàng đối với tài sản đang thế chấp (nếu có)
    for (const idx of trade.offerSpaces) {
      if (d.assets[idx].mortgaged) {
        const fee = Math.ceil((getSpaceAssetMeta(idx)?.mortgage ?? 0) * 0.1);
        if (fee > 0) queueObligation(d, game, room, toP.playerId, 'bank', fee, `phí nhận tài sản thế chấp ${getSpaceAssetMeta(idx)?.name}`);
      }
    }
    for (const idx of trade.requestSpaces) {
      if (d.assets[idx].mortgaged) {
        const fee = Math.ceil((getSpaceAssetMeta(idx)?.mortgage ?? 0) * 0.1);
        if (fee > 0) queueObligation(d, game, room, fromP.playerId, 'bank', fee, `phí nhận tài sản thế chấp ${getSpaceAssetMeta(idx)?.name}`);
      }
    }

    addLedger(d, `🤝 ${nameOf(room, fromP.playerId)} & ${nameOf(room, toP.playerId)} chốt giao dịch thành công!`);
    return { ok: true };
  }

  if (actionType === 'reject_trade' || actionType === 'cancel_trade') {
    const tradeId = typeof payload?.tradeId === 'string' ? payload.tradeId : '';
    const trade = d.trades[tradeId];
    if (!trade || trade.status !== 'pending') {
      return { ok: false, code: 'INVALID_TRADE', message: 'Không tìm thấy giao dịch đang chờ.' };
    }
    if (actionType === 'reject_trade' && trade.toId !== playerId) {
      return { ok: false, code: 'FORBIDDEN', message: 'Chỉ bên nhận mới được từ chối.' };
    }
    if (actionType === 'cancel_trade' && trade.fromId !== playerId) {
      return { ok: false, code: 'FORBIDDEN', message: 'Chỉ bên gửi mới được hủy.' };
    }
    trade.status = actionType === 'reject_trade' ? 'rejected' : 'cancelled';
    return { ok: true };
  }

  // --- XỬ LÝ NỢ & PHÁ SẢN (DEBT_RESOLUTION) ---
  if (actionType === 'pay_obligation') {
    if (game.phase !== 'DEBT_RESOLUTION') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Hiện không có khoản nợ cần xử lý.' };
    }
    const obId = typeof payload?.obligationId === 'string' ? payload.obligationId : '';
    const ob = d.pendingObligations.find((o) => o.obligationId === obId && !o.paid);
    if (!ob || ob.debtorId !== playerId) {
      return { ok: false, code: 'INVALID_OBLIGATION', message: 'Khoản nợ không hợp lệ hoặc đã được thanh toán.' };
    }
    if (getAvailableCash(d, playerId) < ob.amount) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: `Bạn mới có ${getAvailableCash(d, playerId)} ₫H khả dụng, cần đủ ${ob.amount} ₫H (hãy bán nhà, thế chấp hoặc giao dịch thêm).` };
    }

    // Thanh toán nguyên tử đúng 1 lần
    ob.paid = true;
    me.cash -= ob.amount;
    if (ob.creditorId !== 'bank' && d.players[ob.creditorId] && !d.players[ob.creditorId].bankrupt) {
      d.players[ob.creditorId].cash += ob.amount;
    }
    d.pendingObligations = d.pendingObligations.filter((o) => !o.paid);
    addLedger(d, `✓ ${nameOf(room, playerId)} đã thanh toán ${ob.amount} ₫H (${ob.reason}).`);

    if (ob.afterPaid === 'MOVE_AFTER_JAIL' && ob.pendingJailDiceSum) {
      me.jailState = 'FREE';
      me.jailTurns = 0;
      const prevPos = me.position;
      me.position = (me.position + ob.pendingJailDiceSum) % 40;
      if (me.position < prevPos) me.cash += GO_SALARY;
      resolveSpaceLanding(room, d, game, playerId, ob.pendingJailDiceSum);
      return { ok: true };
    }

    if (d.pendingObligations.length === 0) {
      finishTurnOrContinue(room, d, game);
    }
    return { ok: true };
  }

  if (actionType === 'declare_bankruptcy') {
    if (game.phase !== 'DEBT_RESOLUTION') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Chỉ tuyên phá sản khi không thể thanh toán nợ.' };
    }
    const ob = d.pendingObligations.find((o) => !o.paid && o.debtorId === playerId);
    if (!ob) {
      return { ok: false, code: 'INVALID_OBLIGATION', message: 'Bạn không có khoản nợ bắt buộc.' };
    }

    me.bankrupt = true;
    d.pendingObligations = d.pendingObligations.filter((o) => o.debtorId !== playerId);

    // Nếu người phá sản đang tham gia hoặc giữ giá cao nhất trong phiên đấu giá đang tạm dừng -> giải phóng bid & đánh dấu bỏ
    if (d.auction) {
      if (d.auction.highestBidderId === playerId) {
        d.auction.highestBidderId = null;
        d.auction.highestBid = 0;
      }
      if (!d.auction.passedPlayerIds.includes(playerId)) {
        d.auction.passedPlayerIds.push(playerId);
      }
    }

    // Hủy mọi giao dịch đang treo liên quan tới người phá sản
    for (const t of Object.values(d.trades)) {
      if (t.status === 'pending' && (t.fromId === playerId || t.toId === playerId)) {
        t.status = 'cancelled';
      }
    }

    // Trả toàn bộ nhà/khách sạn về kho ngân hàng
    for (const a of Object.values(d.assets)) {
      if (a.ownerId !== playerId) continue;
      if (a.level === 5) d.bankHotels += 1;
      else if (a.level > 0) d.bankHouses += a.level;
      a.level = 0;
    }

    if (ob.creditorId !== 'bank' && d.players[ob.creditorId] && !d.players[ob.creditorId].bankrupt) {
      // PHÁ SẢN VỚI NGƯỜI CHƠI: chuyển toàn bộ tiền mặt, Thẻ ra tù và tài sản cho chủ nợ
      const creditor = d.players[ob.creditorId];
      creditor.cash += me.cash;
      me.cash = 0;
      while (me.getOutOfJailCards.length > 0) {
        const c = me.getOutOfJailCards.pop()!;
        creditor.getOutOfJailCards.push(c);
      }
      for (const a of Object.values(d.assets)) {
        if (a.ownerId === playerId) {
          a.ownerId = creditor.playerId;
          if (a.mortgaged) {
            const fee = Math.ceil((getSpaceAssetMeta(a.spaceIndex)?.mortgage ?? 0) * 0.1);
            if (fee > 0) {
              queueObligation(
                d,
                game,
                room,
                creditor.playerId,
                'bank',
                fee,
                `phí chuyển nhượng tài sản thế chấp ${getSpaceAssetMeta(a.spaceIndex)?.name}`
              );
            }
          }
        }
      }
      addLedger(
        d,
        `💥 ${nameOf(room, playerId)} phá sản — toàn bộ tài sản chuyển cho ${nameOf(room, creditor.playerId)}!`
      );
      if (checkWinnerIfReady(room, d, game)) return { ok: true };
      if (d.pendingObligations.length === 0) {
        finishTurnOrContinue(room, d, game);
      }
    } else {
      // PHÁ SẢN VỚI NGÂN HÀNG: trả Thẻ ra tù về bộ thẻ, giải thế chấp và đưa từng tài sản ra đấu giá!
      me.cash = 0;
      while (me.getOutOfJailCards.length > 0) {
        const deckType = me.getOutOfJailCards.pop()!;
        const card = (deckType === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS).find(
          (c) => c.effect.type === 'KEEP_JAIL_FREE_CARD'
        );
        if (card) (deckType === 'chance' ? d.chanceDeck : d.communityDeck).push(card);
      }
      const bankSpaces: number[] = [];
      for (const [idxStr, a] of Object.entries(d.assets)) {
        if (a.ownerId === playerId) {
          const idx = Number(idxStr);
          delete d.assets[idx];
          bankSpaces.push(idx);
        }
      }
      addLedger(
        d,
        `💥 ${nameOf(room, playerId)} phá sản với Ngân hàng! ${bankSpaces.length > 0 ? `Ngân hàng đưa ${bankSpaces.length} tài sản ra đấu giá.` : ''}`
      );

      // Nếu chỉ còn 1 người sống sót -> thắng ngay, khỏi cần đấu giá thêm
      if (getActivePlayers(d).length <= 1) {
        d.bankruptcyAuctionQueue = [];
        checkWinnerIfReady(room, d, game);
        return { ok: true };
      }

      if (bankSpaces.length > 0) {
        d.bankruptcyAuctionQueue.push(...bankSpaces);
        const firstSpace = d.bankruptcyAuctionQueue.shift()!;
        openAuction(room, d, game, firstSpace, 'NEXT_BANKRUPTCY_AUCTION');
      } else {
        advanceToNextTurn(room, d, game);
      }
    }
    return { ok: true };
  }

  // --- CÁC HÀNH ĐỘNG CHỈ DÀNH CHO NGƯỜI GIỮ LƯỢT (bắt buộc turnId!) ---
  if (typeof payload?.turnId !== 'string' || payload.turnId !== d.turnId) {
    return { ok: false, code: 'STALE_TURN', message: 'Thiếu hoặc sai mã lượt hiện tại.' };
  }
  if (!isMyTurn) {
    return { ok: false, code: 'FORBIDDEN', message: 'Chưa tới lượt của bạn.' };
  }

  // Xử lý lựa chọn ra tù (JAIL_CHOICE)
  if (actionType === 'jail_pay') {
    if (game.phase !== 'JAIL_CHOICE' || me.jailState !== 'IN_JAIL') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Bạn không ở trong Nhà giam.' };
    }
    if (me.cash < JAIL_FINE) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: `Cần ${JAIL_FINE} ₫H để nộp phí ra tù.` };
    }
    me.cash -= JAIL_FINE;
    me.jailState = 'FREE';
    me.jailTurns = 0;
    game.phase = 'AWAIT_ROLL';
    addLedger(d, `${nameOf(room, playerId)} trả ${JAIL_FINE} ₫H ra khỏi Nhà giam.`);
    return { ok: true };
  }

  if (actionType === 'jail_use_card') {
    if (game.phase !== 'JAIL_CHOICE' || me.jailState !== 'IN_JAIL') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Bạn không ở trong Nhà giam.' };
    }
    const deckType = me.getOutOfJailCards.pop();
    if (!deckType) {
      return { ok: false, code: 'NO_CARD', message: 'Bạn không có Thẻ ra tù miễn phí.' };
    }
    const card = (deckType === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS).find(
      (c) => c.effect.type === 'KEEP_JAIL_FREE_CARD'
    );
    if (card) (deckType === 'chance' ? d.chanceDeck : d.communityDeck).push(card);
    me.jailState = 'FREE';
    me.jailTurns = 0;
    game.phase = 'AWAIT_ROLL';
    addLedger(d, `${nameOf(room, playerId)} dùng Thẻ ra tù miễn phí!`);
    return { ok: true };
  }

  // Tung xúc xắc (AWAIT_ROLL hoặc JAIL_CHOICE thử tung đôi)
  if (actionType === 'roll_dice') {
    if (game.phase !== 'AWAIT_ROLL' && game.phase !== 'JAIL_CHOICE') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Không thể tung xúc xắc ở bước này.' };
    }
    // Hết cửa sổ đòi tiền thuê của lượt trước (luật Classic)
    d.pendingRentClaim = null;

    const [d1, d2] = rollTwoDice(payload);
    const sum = d1 + d2;
    const isDouble = d1 === d2;
    d.lastDice = [d1, d2];
    d.hasRolledThisTurn = true;

    // Nhánh đang bị giam thử tung đôi
    if (game.phase === 'JAIL_CHOICE' && me.jailState === 'IN_JAIL') {
      me.jailTurns += 1;
      if (isDouble) {
        // Tung đôi để ra tù -> di chuyển theo xúc xắc đó nhưng KHÔNG được tung thêm vì đôi!
        me.jailState = 'FREE';
        me.jailTurns = 0;
        d.canRollAgain = false;
        const prevPos = me.position;
        me.position = (me.position + sum) % 40;
        if (me.position < prevPos) me.cash += GO_SALARY;
        addLedger(d, `${nameOf(room, playerId)} tung đôi (${d1}-${d2}) ra tù và đi ${sum} ô!`);
        resolveSpaceLanding(room, d, game, playerId, sum);
        return { ok: true };
      }
      if (me.jailTurns >= 3) {
        // Lần thử thứ 3 thất bại -> bắt buộc trả 50 ₫H (nếu thiếu tiền vào DEBT_RESOLUTION) rồi mới đi!
        d.canRollAgain = false;
        const paid = queueObligation(d, game, room, playerId, 'bank', JAIL_FINE, 'phí ra tù bắt buộc (lần 3)', {
          afterPaid: 'MOVE_AFTER_JAIL',
          pendingJailDiceSum: sum,
        });
        if (paid) {
          me.jailState = 'FREE';
          me.jailTurns = 0;
          const prevPos = me.position;
          me.position = (me.position + sum) % 40;
          if (me.position < prevPos) me.cash += GO_SALARY;
          addLedger(d, `${nameOf(room, playerId)} trượt lần 3 (${d1}-${d2}), trả ${JAIL_FINE} ₫H và đi ${sum} ô.`);
          resolveSpaceLanding(room, d, game, playerId, sum);
        }
        return { ok: true };
      }
      d.canRollAgain = false;
      addLedger(d, `${nameOf(room, playerId)} tung (${d1}-${d2}) chưa ra đôi (lần ${me.jailTurns}/3).`);
      game.phase = 'TURN_FINISH';
      return { ok: true };
    }

    // Nhánh tung bình thường
    if (isDouble) {
      d.consecutiveDoubles += 1;
      // 3 lần đôi liên tiếp -> vào tù ngay, KHÔNG di chuyển lần thứ 3, KHÔNG nhận tiền Xuất phát!
      if (d.consecutiveDoubles >= 3) {
        sendPlayerToJail(room, d, game, playerId, `tung 3 lần đôi liên tiếp (${d1}-${d2})`);
        return { ok: true };
      }
      d.canRollAgain = true;
    } else {
      d.consecutiveDoubles = 0;
      d.canRollAgain = false;
    }

    const prevPos = me.position;
    me.position = (me.position + sum) % 40;
    if (me.jailState === 'VISITING') me.jailState = 'FREE';
    if (me.position < prevPos || me.position === 0) {
      me.cash += GO_SALARY;
      addLedger(d, `${nameOf(room, playerId)} tung (${d1}-${d2}), qua Xuất phát nhận ${GO_SALARY} ₫H!`);
    } else {
      addLedger(d, `${nameOf(room, playerId)} tung (${d1}-${d2}) đi ${sum} ô.`);
    }

    resolveSpaceLanding(room, d, game, playerId, sum);
    return { ok: true };
  }

  // Mua đất hoặc Đưa ra đấu giá (PURCHASE_DECISION)
  if (actionType === 'buy_property') {
    if (game.phase !== 'PURCHASE_DECISION' || d.pendingPurchaseSpace === null) {
      return { ok: false, code: 'WRONG_PHASE', message: 'Không có tài sản chờ mua.' };
    }
    const idx = d.pendingPurchaseSpace;
    const meta = getSpaceAssetMeta(idx);
    if (!meta || d.assets[idx]) {
      return { ok: false, code: 'ALREADY_OWNED', message: 'Tài sản này đã có chủ.' };
    }
    if (me.cash < meta.price) {
      return { ok: false, code: 'INSUFFICIENT_FUNDS', message: `Cần ${meta.price} ₫H để mua ${meta.name} (bạn có thể xoay tiền hoặc Đưa ra đấu giá).` };
    }
    me.cash -= meta.price;
    d.assets[idx] = { spaceIndex: idx, ownerId: playerId, mortgaged: false, level: 0 };
    d.pendingPurchaseSpace = null;
    addLedger(d, `🏡 ${nameOf(room, playerId)} mua ${meta.name} với giá ${meta.price} ₫H!`);
    finishTurnOrContinue(room, d, game);
    return { ok: true };
  }

  if (actionType === 'decline_purchase') {
    if (game.phase !== 'PURCHASE_DECISION' || d.pendingPurchaseSpace === null) {
      return { ok: false, code: 'WRONG_PHASE', message: 'Không có tài sản chờ quyết định.' };
    }
    // Luật Classic: từ chối mua PHẢI mở đấu giá cho mọi người chưa phá sản (kể cả người vừa từ chối)!
    openAuction(room, d, game, d.pendingPurchaseSpace, 'TURN_CHECK');
    return { ok: true };
  }

  if (actionType === 'end_turn') {
    if (game.phase !== 'TURN_FINISH') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Chưa thể kết thúc lượt khi còn thao tác bắt buộc.' };
    }
    if (d.pendingObligations.some((o) => !o.paid)) {
      return { ok: false, code: 'UNPAID_DEBT', message: 'Cần giải quyết xong nghĩa vụ nợ trước khi kết thúc lượt.' };
    }
    advanceToNextTurn(room, d, game);
    return { ok: true };
  }

  return { ok: false, code: 'UNKNOWN_ACTION', message: 'Hành động không hỗ trợ trong Cờ Tỷ Phú.' };
}

export function tickTyPhuTimer(room: RoomInternal, now: number): string | null {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ty-phu' || game.paused) return null;
  const d = game.data as unknown as TyPhuData;
  if (game.phase === 'AUCTION' && d.auction && now >= d.auction.endsAt) {
    finalizeAuction(room, d, game);
    return d.lastActionNote;
  }
  return null;
}

export function handleTyPhuPlayerDisconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ty-phu' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as TyPhuData;
  if (!d.players[playerId] || d.players[playerId].bankrupt) return false;
  if (!d.disconnectedPlayerIds.includes(playerId)) {
    d.disconnectedPlayerIds.push(playerId);
  }
  return true;
}

export function handleTyPhuPlayerReconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ty-phu') return false;
  const d = game.data as unknown as TyPhuData;
  if (!d.disconnectedPlayerIds.includes(playerId)) return false;
  d.disconnectedPlayerIds = d.disconnectedPlayerIds.filter((id) => id !== playerId);
  return true;
}

export function handleTyPhuPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ty-phu' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as TyPhuData;
  d.disconnectedPlayerIds = d.disconnectedPlayerIds.filter((id) => id !== playerId);

  const p = d.players[playerId];
  if (!p || p.bankrupt) return false;

  // Rời hẳn khỏi phòng -> trả tài sản về ngân hàng (không tự động tuyên phá sản khi chỉ mất mạng tạm thời!)
  p.bankrupt = true;
  p.cash = 0;
  for (const [idxStr, a] of Object.entries(d.assets)) {
    if (a.ownerId === playerId) {
      if (a.level === 5) d.bankHotels += 1;
      else if (a.level > 0) d.bankHouses += a.level;
      delete d.assets[Number(idxStr)];
    }
  }
  d.pendingObligations = d.pendingObligations.filter((o) => o.debtorId !== playerId);
  for (const t of Object.values(d.trades)) {
    if (t.status === 'pending' && (t.fromId === playerId || t.toId === playerId)) {
      t.status = 'cancelled';
    }
  }
  addLedger(d, `${nameOf(room, playerId)} đã rời bàn — tài sản được trả về Ngân hàng.`);

  if (!checkWinnerIfReady(room, d, game)) {
    if (d.playerOrder[d.activeTurnIndex] === playerId) {
      advanceToNextTurn(room, d, game);
    }
  }
  return false;
}

export function buildTyPhuView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, any>; private: Record<string, any> } {
  const d = game.data as unknown as TyPhuData;
  const activePlayerId = d.playerOrder[d.activeTurnIndex] ?? null;
  const me = d.players[viewerId] ?? null;
  const isMyTurn = Boolean(me && !me.bankrupt && activePlayerId === viewerId);

  return {
    public: {
      gameId: 'co-ty-phu',
      matchId: d.matchId,
      turnId: d.turnId,
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      serverNow: Date.now(),
      autoCollectRent: d.autoCollectRent,
      playerOrder: d.playerOrder,
      players: d.players,
      activePlayerId,
      lastDice: d.lastDice,
      canRollAgain: d.canRollAgain,
      assets: d.assets,
      bankHouses: d.bankHouses,
      bankHotels: d.bankHotels,
      // KHÔNG bao giờ gửi thứ tự thẻ chưa rút xuống client!
      lastDrawnCard: d.lastDrawnCard,
      pendingPurchaseSpace: d.pendingPurchaseSpace,
      auction: d.auction,
      pendingObligations: d.pendingObligations.filter((o) => !o.paid),
      pendingRentClaim: d.pendingRentClaim && !d.pendingRentClaim.claimed ? d.pendingRentClaim : null,
      trades: Object.values(d.trades).filter((t) => t.status === 'pending'),
      ledger: d.ledger.slice(0, 15),
      disconnectedPlayerIds: d.disconnectedPlayerIds,
      winnerId: d.winnerId,
      lastActionNote: d.lastActionNote,
    },
    private: {
      seated: Boolean(me),
      isMyTurn,
      bankrupt: Boolean(me?.bankrupt),
      myCash: me?.cash ?? 0,
      myJailCardsCount: me?.getOutOfJailCards.length ?? 0,
    },
  };
}
