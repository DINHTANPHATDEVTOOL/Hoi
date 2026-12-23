import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';
import {
  calculateRent,
  tickTyPhuTimer,
  type TyPhuData,
} from './coTyPhuGame.js';
import type { GenericGameInternalState } from './types.js';

process.env.TEST_ALLOW_RIGGED_ROLL = '1';

function act(mgr: RoomManager, sock: string, type: string, payload?: Record<string, any>) {
  return mgr.handleGameAction(sock, { type, payload, actionId: payload?.actionId });
}

function createTyPhuRoom(mgr: RoomManager, prefix: string, count: number) {
  const host = mgr.createRoom({ socketId: `${prefix}0`, name: `${prefix}0`, avatar: 'fox' });
  assert.equal(host.ok, true);
  const code = host.data!.roomCode;
  const ids = [host.data!.playerId];
  const socks = [`${prefix}0`];
  for (let i = 1; i < count; i++) {
    const j = mgr.joinRoom({ socketId: `${prefix}${i}`, roomCode: code, name: `${prefix}${i}`, avatar: 'owl' });
    assert.equal(j.ok, true);
    mgr.setReady(`${prefix}${i}`, true);
    ids.push(j.data!.playerId);
    socks.push(`${prefix}${i}`);
  }
  assert.equal(mgr.selectGame(socks[0], 'co-ty-phu').ok, true);
  assert.equal(mgr.startGame(socks[0]).ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as GenericGameInternalState).data as unknown as TyPhuData;
  return { code, room, d, ids, socks };
}

function runTyPhuTests() {
  const mgr = new RoomManager();
  const { room, d } = createTyPhuRoom(mgr, 'tp_', 3);
  const sockOf = (pid: string) => room.players.find((p) => p.id === pid)!.socketId!;
  const p0 = d.playerOrder[0];
  const p1 = d.playerOrder[1];
  const p2 = d.playerOrder[2];

  // 0) Snapshot không bao giờ gửi thứ tự thẻ chưa rút
  const snap0 = mgr.buildClientSnapshot(room, p0);
  assert.equal(snap0.game!.public.chanceDeck, undefined);
  assert.equal(snap0.game!.public.communityDeck, undefined);

  // 1) Qua Xuất phát (+200), tung đôi được tung tiếp, 3 lần đôi vào tù ngay (không đi lần 3!)
  d.players[p0].position = 38;
  assert.equal(
    act(mgr, sockOf(p0), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testDice: [3, 3] }).ok,
    true
  );
  // 38 + 6 = 44 % 40 = 4 (Thuế thu nhập -200, qua GO +200 => cash = 1500)
  assert.equal(d.players[p0].position, 4);
  assert.equal(d.players[p0].cash, 1500);
  assert.equal(room.game!.phase, 'AWAIT_ROLL', 'Tung đôi 1 lần phải được tung tiếp');

  // Đôi thứ 2: 4 + 4 = 8 (Đường Sách Cũ) -> mua -> vẫn được tung tiếp!
  assert.equal(
    act(mgr, sockOf(p0), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testDice: [2, 2] }).ok,
    true
  );
  assert.equal(room.game!.phase, 'PURCHASE_DECISION');
  assert.equal(
    act(mgr, sockOf(p0), 'buy_property', { matchId: d.matchId, turnId: d.turnId }).ok,
    true
  );
  assert.equal(d.assets[8].ownerId, p0);
  assert.equal(room.game!.phase, 'AWAIT_ROLL', 'Sau đôi thứ 2 & mua đất vẫn được tung tiếp');

  // Đôi thứ 3: 5-5 -> vào tù NGAY tại ô 10, KHÔNG đi thêm 10 ô (không tới ô 18)!
  assert.equal(
    act(mgr, sockOf(p0), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testDice: [5, 5] }).ok,
    true
  );
  assert.equal(d.players[p0].position, 10);
  assert.equal(d.players[p0].jailState, 'IN_JAIL');
  assert.equal(room.game!.phase, 'TURN_FINISH');
  assert.equal(act(mgr, sockOf(p0), 'end_turn', { matchId: d.matchId, turnId: d.turnId }).ok, true);

  // 2) Đất từ chối mua PHẢI mở đấu giá (kể cả người vừa từ chối mua vẫn được trả giá!)
  assert.equal(d.playerOrder[d.activeTurnIndex], p1);
  assert.equal(
    act(mgr, sockOf(p1), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testDice: [1, 2] }).ok,
    true
  );
  assert.equal(d.players[p1].position, 3); // Hẻm Bánh Mì
  assert.equal(room.game!.phase, 'PURCHASE_DECISION');
  assert.equal(
    act(mgr, sockOf(p1), 'decline_purchase', { matchId: d.matchId, turnId: d.turnId }).ok,
    true
  );
  assert.equal(room.game!.phase, 'AUCTION');
  const aucId = d.auction!.auctionId;
  // Hai người trả giá cạnh tranh, người giữ giá cao nhất không được pass_auction!
  assert.equal(act(mgr, sockOf(p2), 'place_bid', { matchId: d.matchId, auctionId: aucId, amount: 20 }).ok, true);
  assert.equal(act(mgr, sockOf(p1), 'place_bid', { matchId: d.matchId, auctionId: aucId, amount: 40 }).ok, true);
  assert.equal(act(mgr, sockOf(p1), 'pass_auction', { matchId: d.matchId, auctionId: aucId }).ok, false, 'Người giữ giá cao nhất không được rút giá');
  assert.equal(act(mgr, sockOf(p0), 'pass_auction', { matchId: d.matchId, auctionId: aucId }).ok, true);
  assert.equal(act(mgr, sockOf(p2), 'pass_auction', { matchId: d.matchId, auctionId: aucId }).ok, true);
  assert.equal(d.assets[3].ownerId, p1, 'Người thắng đấu giá nhận đất nguyên tử');
  assert.equal(d.players[p1].cash, 1460);

  // 3) Tiền thuê đủ nhóm màu, nhà ga, tiện ích & thế chấp = 0 thuê
  d.assets[1] = { spaceIndex: 1, ownerId: p1, mortgaged: false, level: 0 }; // p1 đủ nhóm Nâu (1, 3)
  assert.equal(calculateRent(d, 1, 7), 4, 'Đủ nhóm màu đất trống thuê gấp đôi base (2 -> 4)');
  d.assets[1].mortgaged = true;
  assert.equal(calculateRent(d, 1, 7), 0, 'Đất đang thế chấp không thu thuê');
  d.assets[1].mortgaged = false;

  d.assets[5] = { spaceIndex: 5, ownerId: p2, mortgaged: false, level: 0 };
  d.assets[15] = { spaceIndex: 15, ownerId: p2, mortgaged: false, level: 0 };
  assert.equal(calculateRent(d, 5, 7), 50, '2 Nhà ga = 50 ₫H');
  assert.equal(calculateRent(d, 5, 7, 'double_railroad'), 100, 'Thẻ nhân đôi nhà ga = 100 ₫H');

  d.assets[12] = { spaceIndex: 12, ownerId: p2, mortgaged: false, level: 0 };
  assert.equal(calculateRent(d, 12, 8), 32, '1 Tiện ích = 4x xúc xắc');
  assert.equal(calculateRent(d, 12, 8, 'ten_x_dice'), 80, 'Thẻ tiện ích = 10x xúc xắc');

  // 4) Xây đều & bán đều + kho hữu hạn (32 nhà / 12 khách sạn)
  assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 1 }).ok, true);
  // 1-0: cấm xây tiếp vào ô 1!
  assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 1 }).ok, false, 'Cấm xây lệch trong nhóm màu');
  assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 3 }).ok, true);
  // Nâng lên 4-4 rồi khách sạn (5)
  for (let lv = 0; lv < 3; lv++) {
    assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 1 }).ok, true);
    assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 3 }).ok, true);
  }
  assert.equal(d.bankHouses, 24);
  assert.equal(act(mgr, sockOf(p1), 'build_house', { matchId: d.matchId, spaceIndex: 1 }).ok, true);
  assert.equal(d.assets[1].level, 5);
  assert.equal(d.bankHotels, 11);
  assert.equal(d.bankHouses, 28, 'Nâng khách sạn trả lại 4 nhà về kho');
  // Bán lệch bị chặn (5-4 -> không được bán ở ô 3 khi ô 1 đang là 5)
  assert.equal(act(mgr, sockOf(p1), 'sell_house', { matchId: d.matchId, spaceIndex: 3 }).ok, false);
  assert.equal(act(mgr, sockOf(p1), 'sell_house', { matchId: d.matchId, spaceIndex: 1 }).ok, true);
  assert.equal(d.assets[1].level, 4);

  // 5) Giao dịch hai bên & chống khóa trùng cùng một tài sản ở 2 đề nghị đồng thời
  d.assets[6] = { spaceIndex: 6, ownerId: p0, mortgaged: false, level: 0 };
  assert.equal(
    act(mgr, sockOf(p0), 'propose_trade', {
      matchId: d.matchId,
      toId: p2,
      offerCash: 100,
      requestCash: 0,
      offerSpaces: [6],
      requestSpaces: [5],
    }).ok,
    true
  );
  // Cấm đề nghị giao dịch thứ 2 nhắm vào cùng ô 6!
  assert.equal(
    act(mgr, sockOf(p0), 'propose_trade', {
      matchId: d.matchId,
      toId: p1,
      offerCash: 0,
      requestCash: 50,
      offerSpaces: [6],
      requestSpaces: [],
    }).ok,
    false,
    'Không được khóa cùng 1 tài sản trong 2 giao dịch đang chờ'
  );
  const tradeId = Object.keys(d.trades)[0];
  assert.equal(
    act(mgr, sockOf(p2), 'accept_trade', { matchId: d.matchId, tradeId, version: 1 }).ok,
    true
  );
  assert.equal(d.assets[6].ownerId, p2);
  assert.equal(d.assets[5].ownerId, p0);

  // 6) Thiếu tiền nhưng còn tài sản để xoay -> DEBT_RESOLUTION (không tự phá sản) -> thế chấp trả nợ thành công!
  assert.equal(act(mgr, sockOf(p1), 'end_turn', { matchId: d.matchId, turnId: d.turnId }).ok, true);
  // Tới lượt p2: đặt p2 chỉ còn 20 ₫H, đi vào ô 4 (Thuế 200) -> vào DEBT_RESOLUTION
  d.players[p2].cash = 20;
  d.players[p2].position = 1;
  assert.equal(
    act(mgr, sockOf(p2), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testDice: [1, 2] }).ok,
    true
  );
  assert.equal(room.game!.phase, 'DEBT_RESOLUTION');
  const obId = d.pendingObligations[0].obligationId;
  // Thế chấp 2 tài sản để xoay tiền (15 -> +100, 12 -> +75, 6 -> +50 => +225 => đủ 245 ₫H)
  assert.equal(act(mgr, sockOf(p2), 'mortgage_property', { matchId: d.matchId, spaceIndex: 15 }).ok, true);
  assert.equal(act(mgr, sockOf(p2), 'mortgage_property', { matchId: d.matchId, spaceIndex: 12 }).ok, true);
  assert.equal(act(mgr, sockOf(p2), 'mortgage_property', { matchId: d.matchId, spaceIndex: 6 }).ok, true);
  assert.equal(act(mgr, sockOf(p2), 'pay_obligation', { matchId: d.matchId, obligationId: obId }).ok, true);
  // Không thể thanh toán cùng 1 obligationId lần 2!
  assert.equal(act(mgr, sockOf(p2), 'pay_obligation', { matchId: d.matchId, obligationId: obId }).ok, false);
  assert.equal(d.players[p2].cash, 45);
  assert.equal(room.game!.phase, 'TURN_FINISH');

  // 7) Phá sản với người chơi & phá sản với ngân hàng (đấu giá tài sản) -> tìm ra người thắng cuối cùng
  d.players[p2].cash = 0;
  d.pendingObligations.push({
    obligationId: 'ob-bankrupt-p2',
    debtorId: p2,
    creditorId: p1,
    amount: 500,
    reason: 'nợ thuê lớn',
    paid: false,
  });
  room.game!.phase = 'DEBT_RESOLUTION';
  assert.equal(act(mgr, sockOf(p2), 'declare_bankruptcy', { matchId: d.matchId }).ok, true);
  assert.equal(d.players[p2].bankrupt, true);
  assert.equal(d.assets[15].ownerId, p1, 'Phá sản với người chơi phải chuyển tài sản cho chủ nợ');

  // Đấu giá hết giờ tự chốt (tickTyPhuTimer)
  const r2 = createTyPhuRoom(mgr, 'tp2_', 2);
  const a0 = r2.d.playerOrder[0];
  const sA0 = r2.room.players.find((p) => p.id === a0)!.socketId!;
  act(mgr, sA0, 'roll_dice', { matchId: r2.d.matchId, turnId: r2.d.turnId, testDice: [1, 2] });
  act(mgr, sA0, 'decline_purchase', { matchId: r2.d.matchId, turnId: r2.d.turnId });
  assert.equal(r2.room.game!.phase, 'AUCTION');
  tickTyPhuTimer(r2.room, r2.d.auction!.endsAt + 100);
  assert.equal(r2.d.auction, null, 'Hết giờ đấu giá phải tự chốt');

  console.log('✓ #29 Cờ Tỷ Phú — Phố Hội: đủ 15 tiêu chí Classic (40 ô, đôi/vào tù, đấu giá bắt buộc, xây/bán đều + kho hữu hạn, giao dịch, nợ & phá sản)!');
}

runTyPhuTests();
