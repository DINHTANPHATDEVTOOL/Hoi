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

  // === HỒI QUY 5 LỖI QA (commit 6aaf956) ===

  // QA-TP-1: Phá sản với ngân hàng -> đấu giá xong tài sản cuối phải chuyển sang người còn chơi kế tiếp (không kẹt TURN_FINISH ở người phá sản!)
  const r3 = createTyPhuRoom(mgr, 'tp3_', 3);
  const [b0, b1, b2] = r3.d.playerOrder;
  const sB0 = r3.room.players.find((p) => p.id === b0)!.socketId!;
  const sB1 = r3.room.players.find((p) => p.id === b1)!.socketId!;
  const sB2 = r3.room.players.find((p) => p.id === b2)!.socketId!;
  r3.d.assets[1] = { spaceIndex: 1, ownerId: b0, mortgaged: false, level: 0 };
  r3.d.players[b0].cash = 0;
  r3.d.pendingObligations.push({
    obligationId: 'ob-bank-b0',
    debtorId: b0,
    creditorId: 'bank',
    amount: 200,
    reason: 'thuế',
    paid: false,
  });
  r3.room.game!.phase = 'DEBT_RESOLUTION';
  assert.equal(act(mgr, sB0, 'declare_bankruptcy', { matchId: r3.d.matchId }).ok, true);
  assert.equal(r3.room.game!.phase, 'AUCTION');
  assert.equal(act(mgr, sB1, 'place_bid', { matchId: r3.d.matchId, auctionId: r3.d.auction!.auctionId, amount: 20 }).ok, true);
  assert.equal(act(mgr, sB2, 'pass_auction', { matchId: r3.d.matchId, auctionId: r3.d.auction!.auctionId }).ok, true);
  assert.equal(r3.d.auction, null);
  assert.notEqual(r3.d.playerOrder[r3.d.activeTurnIndex], b0, 'Sau đấu giá phá sản phải chuyển lượt khỏi người đã phá sản');
  assert.equal(r3.room.game!.phase, 'AWAIT_ROLL', 'Người kế tiếp phải nhận lượt AWAIT_ROLL');

  // QA-TP-2: Đang ở PURCHASE_DECISION, nhận tài sản thế chấp qua giao dịch -> DEBT_RESOLUTION -> trả phí xong phải phục hồi PURCHASE_DECISION!
  const r4 = createTyPhuRoom(mgr, 'tp4_', 2);
  const [c0, c1] = r4.d.playerOrder;
  const sC0 = r4.room.players.find((p) => p.id === c0)!.socketId!;
  const sC1 = r4.room.players.find((p) => p.id === c1)!.socketId!;
  r4.d.assets[39] = { spaceIndex: 39, ownerId: c1, mortgaged: true, level: 0 }; // mortgage = 200 -> phí 10% = 20
  r4.d.players[c0].cash = 10; // Không đủ 20 để tự trả phí nhận tài sản thế chấp
  assert.equal(act(mgr, sC0, 'roll_dice', { matchId: r4.d.matchId, turnId: r4.d.turnId, testDice: [1, 2] }).ok, true); // Ô #3 (60 ₫H)
  assert.equal(r4.room.game!.phase, 'PURCHASE_DECISION');
  assert.equal(r4.d.pendingPurchaseSpace, 3);
  assert.equal(
    act(mgr, sC1, 'propose_trade', { matchId: r4.d.matchId, toId: c0, offerCash: 0, requestCash: 0, offerSpaces: [39], requestSpaces: [] }).ok,
    true
  );
  const tr4Id = Object.keys(r4.d.trades)[0];
  assert.equal(act(mgr, sC0, 'accept_trade', { matchId: r4.d.matchId, tradeId: tr4Id, version: 1 }).ok, true);
  assert.equal(r4.room.game!.phase, 'DEBT_RESOLUTION');
  r4.d.players[c0].cash = 117; // Xoay tiền đủ trả phí 20 (còn 97)
  assert.equal(
    act(mgr, sC0, 'pay_obligation', { matchId: r4.d.matchId, obligationId: r4.d.pendingObligations[0].obligationId }).ok,
    true
  );
  assert.equal(r4.room.game!.phase, 'PURCHASE_DECISION', 'Sau trả nợ phải phục hồi lại bước PURCHASE_DECISION');
  assert.equal(act(mgr, sC0, 'buy_property', { matchId: r4.d.matchId, turnId: r4.d.turnId }).ok, true);
  assert.equal(r4.d.assets[3]?.ownerId, c0);

  // QA-TP-3: Đồng hồ đấu giá đồng bộ sau Tạm dừng / Tiếp tục
  const r5 = createTyPhuRoom(mgr, 'tp5_', 2);
  const [e0, e1] = r5.d.playerOrder;
  const sE0 = r5.room.players.find((p) => p.id === e0)!.socketId!;
  const sE1 = r5.room.players.find((p) => p.id === e1)!.socketId!;
  const hostSock5 = r5.room.players.find((p) => p.id === r5.room.hostId)!.socketId!;
  act(mgr, sE0, 'roll_dice', { matchId: r5.d.matchId, turnId: r5.d.turnId, testDice: [1, 2] });
  act(mgr, sE0, 'decline_purchase', { matchId: r5.d.matchId, turnId: r5.d.turnId });
  assert.equal(r5.room.game!.phase, 'AUCTION');
  // Tạm dừng khi còn ~15s, giả lập auction.endsAt cũ đã qua 45s trước, sau đó tiếp tục
  assert.equal(mgr.controlGame(hostSock5, 'pause').ok, true);
  r5.d.auction!.endsAt = Date.now() - 45_000;
  assert.equal(mgr.controlGame(hostSock5, 'resume').ok, true);
  assert.equal(r5.d.auction!.endsAt, r5.room.game!.endsAt, 'auction.endsAt phải đồng bộ với game.endsAt sau resume');
  assert.ok(r5.d.auction!.endsAt > Date.now() + 5_000, 'Hạn đấu giá sau resume phải còn thời gian');
  assert.equal(
    act(mgr, sE1, 'place_bid', { matchId: r5.d.matchId, auctionId: r5.d.auction!.auctionId, amount: 20 }).ok,
    true,
    'Phải trả giá được bình thường sau khi tiếp tục'
  );

  // QA-TP-4: Tiền đang giữ giá đấu giá KHÔNG thể tiêu trong giao dịch/xây nhà; chỉ giải phóng khi bị vượt giá
  r5.d.players[e1].cash = 100;
  assert.equal(
    act(mgr, sE1, 'place_bid', { matchId: r5.d.matchId, auctionId: r5.d.auction!.auctionId, amount: 100 }).ok,
    true
  );
  const badSpendTrade = act(mgr, sE1, 'propose_trade', {
    matchId: r5.d.matchId,
    toId: e0,
    offerCash: 50,
    requestCash: 0,
    offerSpaces: [],
    requestSpaces: [],
  });
  assert.equal(badSpendTrade.ok, false, 'Không được dùng tiền đang giữ giá đấu giá để giao dịch');
  assert.ok(badSpendTrade.message?.includes('khả dụng'), 'Phải báo thiếu tiền mặt khả dụng');
  // Khi e0 vượt giá 110 -> tiền 100 của e1 được giải phóng!
  assert.equal(
    act(mgr, sE0, 'place_bid', { matchId: r5.d.matchId, auctionId: r5.d.auction!.auctionId, amount: 110 }).ok,
    true
  );
  assert.equal(
    act(mgr, sE1, 'propose_trade', {
      matchId: r5.d.matchId,
      toId: e0,
      offerCash: 50,
      requestCash: 0,
      offerSpaces: [],
      requestSpaces: [],
    }).ok,
    true,
    'Sau khi bị vượt giá, tiền cam kết phải được giải phóng'
  );

  // QA-TP-5: Chặn dữ liệu giao dịch sai kiểu (offerCash: "abc", NaN, âm, thập phân) không làm hỏng số dư thành NaN
  for (const badVal of ['abc', Number.NaN, -10, 12.5, Infinity]) {
    const res = act(mgr, sE0, 'propose_trade', {
      matchId: r5.d.matchId,
      toId: e1,
      offerCash: badVal,
      requestCash: 0,
      offerSpaces: [],
      requestSpaces: [],
    });
    assert.equal(res.ok, false, `Phải từ chối offerCash=${String(badVal)}`);
    assert.equal(res.code, 'INVALID_INPUT');
  }
  assert.equal(Number.isFinite(r5.d.players[e0].cash), true);
  assert.equal(Number.isFinite(r5.d.players[e1].cash), true);

  // QA-TP-6 & QA-TP-7: Nghĩa vụ phát sinh trong phiên đấu giá -> không kẹt tiền cam kết,
  // từ chối trả khi chỉ có tiền cam kết, cho nhận thêm tiền qua giao dịch để trả nợ,
  // và phục hồi ĐÚNG phiên đấu giá (auctionId, highestBidderId, highestBid, thời gian còn lại)!
  const r6 = createTyPhuRoom(mgr, 'tp6_', 2);
  const [f0, f1] = r6.d.playerOrder;
  const sF0 = r6.room.players.find((p) => p.id === f0)!.socketId!;
  const sF1 = r6.room.players.find((p) => p.id === f1)!.socketId!;
  r6.d.assets[39] = { spaceIndex: 39, ownerId: f1, mortgaged: true, level: 0 }; // mortgage = 200 -> phí 10% = 20
  r6.d.players[f0].cash = 100;
  act(mgr, sF0, 'roll_dice', { matchId: r6.d.matchId, turnId: r6.d.turnId, testDice: [1, 2] }); // Ô #3
  act(mgr, sF0, 'decline_purchase', { matchId: r6.d.matchId, turnId: r6.d.turnId });
  assert.equal(r6.room.game!.phase, 'AUCTION');
  const savedAuctionId = r6.d.auction!.auctionId;
  // f0 trả giá cao nhất 100 (toàn bộ 100 ₫H bị khóa cam kết đấu giá)
  assert.equal(
    act(mgr, sF0, 'place_bid', { matchId: r6.d.matchId, auctionId: savedAuctionId, amount: 100 }).ok,
    true
  );
  // Đặt hạn đấu giá còn ~12s trước khi phát sinh nghĩa vụ
  r6.d.auction!.endsAt = Date.now() + 12_000;
  r6.room.game!.endsAt = r6.d.auction!.endsAt;

  // f1 chuyển tài sản thế chấp #39 cho f0 (phát sinh phí ngân hàng 20 ₫H -> vào DEBT_RESOLUTION, đóng băng đấu giá)
  assert.equal(
    act(mgr, sF1, 'propose_trade', {
      matchId: r6.d.matchId,
      toId: f0,
      offerCash: 0,
      requestCash: 0,
      offerSpaces: [39],
      requestSpaces: [],
    }).ok,
    true
  );
  const tr6a = Object.keys(r6.d.trades)[0];
  assert.equal(act(mgr, sF0, 'accept_trade', { matchId: r6.d.matchId, tradeId: tr6a, version: 1 }).ok, true);
  assert.equal(r6.room.game!.phase, 'DEBT_RESOLUTION', 'Phải chuyển sang xử lý nợ mà không hủy phiên đấu giá');
  assert.equal(r6.d.auction?.auctionId, savedAuctionId, 'Phiên đấu giá vẫn được bảo toàn');

  // Trường hợp thiếu tiền: f0 chỉ có 100 ₫H đang bị khóa bởi bid -> KHÔNG được trả phí 20 ₫H!
  const ob6Id = r6.d.pendingObligations[0].obligationId;
  const failPay = act(mgr, sF0, 'pay_obligation', { matchId: r6.d.matchId, obligationId: ob6Id });
  assert.equal(failPay.ok, false, 'Thiếu tiền khả dụng (tiền đang khóa đấu giá) phải bị từ chối trả nợ');

  // Kiểm tra đồng hồ không tự chốt đấu giá trong lúc đang tạm dừng xử lý nợ
  tickTyPhuTimer(r6.room, Date.now() + 30_000);
  assert.equal(r6.room.game!.phase, 'DEBT_RESOLUTION');
  assert.equal(r6.d.auction?.auctionId, savedAuctionId);

  // Trường hợp được chuyển thêm tiền để trả: f1 gửi 30 ₫H cho f0 qua giao dịch
  assert.equal(
    act(mgr, sF1, 'propose_trade', {
      matchId: r6.d.matchId,
      toId: f0,
      offerCash: 30,
      requestCash: 0,
      offerSpaces: [],
      requestSpaces: [],
    }).ok,
    true
  );
  const tr6b = Object.keys(r6.d.trades).find((id) => id !== tr6a)!;
  assert.equal(act(mgr, sF0, 'accept_trade', { matchId: r6.d.matchId, tradeId: tr6b, version: 1 }).ok, true);
  assert.equal(r6.d.players[f0].cash, 130);

  // Giờ f0 có 30 ₫H khả dụng -> trả nợ 20 ₫H thành công & phục hồi nguyên vẹn phiên đấu giá!
  assert.equal(act(mgr, sF0, 'pay_obligation', { matchId: r6.d.matchId, obligationId: ob6Id }).ok, true);
  assert.equal(r6.d.players[f0].cash, 110);
  assert.equal(r6.room.game!.phase, 'AUCTION', 'Sau trả nợ phải phục hồi đúng pha AUCTION');
  assert.equal(r6.d.auction?.auctionId, savedAuctionId, 'Giữ nguyên mã phiên đấu giá');
  assert.equal(r6.d.auction?.highestBidderId, f0, 'Giữ nguyên người giữ giá cao nhất');
  assert.equal(r6.d.auction?.highestBid, 100, 'Giữ nguyên mức giá cao nhất 100 ₫H');
  assert.equal(r6.d.auction?.endsAt, r6.room.game!.endsAt, 'Đồng bộ endsAt giữa auction và game');
  assert.ok(r6.d.auction!.endsAt > Date.now() + 8_000, 'Phục hồi đúng thời gian còn lại (~12s)');

  // f1 bỏ lượt -> chốt đấu giá thành công, f0 thắng ô #3 và trả đúng 100 ₫H (còn 10 ₫H)
  assert.equal(act(mgr, sF1, 'pass_auction', { matchId: r6.d.matchId, auctionId: savedAuctionId }).ok, true);
  assert.equal(r6.d.auction, null);
  assert.equal(r6.d.assets[3]?.ownerId, f0);
  assert.equal(r6.d.players[f0].cash, 10);

  console.log('✓ #29 Cờ Tỷ Phú — Phố Hội: đủ 15 tiêu chí Classic + 7 ca hồi quy QA (phá sản/đấu giá, phục hồi mua đất & phiên đấu giá sau nợ, pause/resume, khóa tiền bid & validate giao dịch)!');
}

runTyPhuTests();
