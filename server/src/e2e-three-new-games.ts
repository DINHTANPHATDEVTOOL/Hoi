import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';
import {
  type ChotDonData,
} from './chotDonGame.js';
import {
  tickGianhMicTimer,
  type GianhMicData,
} from './gianhMicGame.js';
import {
  tickNhiemVuTrongBanTimer,
  type NhiemVuTrongBanData,
} from './nhiemVuTrongBanGame.js';
import type { GenericGameInternalState } from './types.js';


function act(mgr: RoomManager, socketId: string, type: string, payload?: Record<string, any>) {
  return mgr.handleGameAction(socketId, { type, payload, actionId: payload?.actionId });
}

function createRoomWithPlayers(mgr: RoomManager, prefix: string, count: number) {
  const hostRes = mgr.createRoom({
    socketId: `${prefix}0`,
    name: `${prefix}_P0`,
    avatar: 'fox',
  });
  assert.equal(hostRes.ok, true);
  const code = hostRes.data!.roomCode;
  const ids = [hostRes.data!.playerId];
  const tokens = [hostRes.data!.sessionToken];
  for (let i = 1; i < count; i++) {
    const j = mgr.joinRoom({
      socketId: `${prefix}${i}`,
      roomCode: code,
      name: `${prefix}_P${i}`,
      avatar: 'owl',
    });
    assert.equal(j.ok, true);
    ids.push(j.data!.playerId);
    tokens.push(j.data!.sessionToken);
    mgr.setReady(`${prefix}${i}`, true);
  }
  return { code, ids, tokens, socks: Array.from({ length: count }, (_, i) => `${prefix}${i}`) };
}

function testChotDon() {
  const mgr = new RoomManager();

  // 1) Full 4-player match + security + idempotency + grill requires both + buyer hidden until reveal
  const { code, ids, socks } = createRoomWithPlayers(mgr, 'cd4_', 4);
  assert.equal(mgr.selectGame(socks[0], 'chot-don-cai-nay', undefined, { turnSeconds: 20 }).ok, true);
  assert.equal(mgr.startGame(socks[0]).ok, true);

  const sellersSeen = new Set<string>();
  const buyersSeen = new Set<string>();
  const room = mgr.getRoom(code)!;

  for (let turn = 0; turn < 4; turn++) {
    const d = (room.game as GenericGameInternalState).data as unknown as ChotDonData;
    sellersSeen.add(d.sellerId);
    buyersSeen.add(d.buyerId);
    const sellerIdx = ids.indexOf(d.sellerId);
    const buyerIdx = ids.indexOf(d.buyerId);
    const audIndices = [0, 1, 2, 3].filter((i) => i !== sellerIdx && i !== buyerIdx);

    // Kiểm tra bảo mật snapshot: người bán & khán giả KHÔNG thấy buyerRequirement
    const sellerSnap = mgr.buildClientSnapshot(room, d.sellerId);
    const buyerSnap = mgr.buildClientSnapshot(room, d.buyerId);
    const audSnap = mgr.buildClientSnapshot(room, ids[audIndices[0]]);
    assert.equal(sellerSnap.game!.public.buyerRequirement, null);
    assert.equal(sellerSnap.game!.private.buyerRequirement, null);
    assert.equal(audSnap.game!.private.buyerRequirement, null);
    assert.ok(typeof buyerSnap.game!.private.buyerRequirement === 'string' && buyerSnap.game!.private.buyerRequirement.length > 5);

    // Gói thiếu hoặc sai matchId / turnId bị từ chối
    assert.equal(act(mgr, socks[sellerIdx], 'ready_role', {}).ok, false);
    assert.equal(act(mgr, socks[sellerIdx], 'ready_role', { matchId: d.matchId }).ok, false);
    assert.equal(
      act(mgr, socks[sellerIdx], 'ready_role', { matchId: 'wrong', turnId: d.turnId }).ok,
      false
    );
    assert.equal(
      act(mgr, socks[sellerIdx], 'ready_role', { matchId: d.matchId, turnId: 'stale' }).ok,
      false
    );

    // Nhận vai -> PREPARE
    assert.equal(act(mgr, socks[sellerIdx], 'ready_role', { matchId: d.matchId, turnId: d.turnId, actionId: `r1-${turn}` }).ok, true);
    // Gửi trùng actionId bị RoomManager chặn DUPLICATE_ACTION
    const dupRes = act(mgr, socks[sellerIdx], 'ready_role', { matchId: d.matchId, turnId: d.turnId, actionId: `r1-${turn}` });
    assert.equal(dupRes.ok, false);
    assert.equal(act(mgr, socks[buyerIdx], 'ready_role', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(room.game!.phase, 'PREPARE');

    // Xong sớm -> PITCH
    assert.equal(act(mgr, socks[sellerIdx], 'ready_early', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(act(mgr, socks[buyerIdx], 'ready_early', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(room.game!.phase, 'PITCH');

    // Quảng cáo xong -> GRILL
    assert.equal(act(mgr, socks[sellerIdx], 'finish_pitch', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(room.game!.phase, 'GRILL');

    // Hỏi xoáy: 1 người bấm KHÔNG tự tua; cả hai bấm mới sang BUY_DECISION
    assert.equal(act(mgr, socks[sellerIdx], 'finish_grill', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(room.game!.phase, 'GRILL');
    assert.equal(act(mgr, socks[buyerIdx], 'finish_grill', { matchId: d.matchId, turnId: d.turnId }).ok, true);
    assert.equal(room.game!.phase, 'BUY_DECISION');

    // Người mua chốt kín -> AUDIENCE_VOTE (vẫn giấu buyerDecision!)
    assert.equal(act(mgr, socks[buyerIdx], 'buyer_decide', { matchId: d.matchId, turnId: d.turnId, decision: 'buy' }).ok, true);
    assert.equal(room.game!.phase, 'AUDIENCE_VOTE');
    assert.equal(mgr.buildClientSnapshot(room, d.sellerId).game!.public.buyerDecision, null);

    // Người bán & người mua không được tự bình chọn
    assert.equal(act(mgr, socks[sellerIdx], 'audience_vote', { matchId: d.matchId, turnId: d.turnId, score: 2 }).ok, false);
    assert.equal(act(mgr, socks[buyerIdx], 'audience_vote', { matchId: d.matchId, turnId: d.turnId, score: 2 }).ok, false);

    // Khán giả bình chọn (2 & 1 -> trung bình 1.5 * 50 = 75 điểm); không được vote 2 lần
    assert.equal(act(mgr, socks[audIndices[0]], 'audience_vote', { matchId: d.matchId, turnId: d.turnId, score: 2 }).ok, true);
    assert.equal(act(mgr, socks[audIndices[0]], 'audience_vote', { matchId: d.matchId, turnId: d.turnId, score: 0 }).ok, false);
    assert.equal(act(mgr, socks[audIndices[1]], 'audience_vote', { matchId: d.matchId, turnId: d.turnId, score: 1 }).ok, true);
    assert.equal(room.game!.phase, 'REVEAL');

    const revSnap = mgr.buildClientSnapshot(room, d.sellerId);
    assert.equal(revSnap.game!.public.buyerDecision, 'buy');
    assert.equal(revSnap.game!.public.latestTurnScore, 75);
    assert.ok(typeof revSnap.game!.public.buyerRequirement === 'string');

    // Chủ phòng bấm Gian hàng tiếp theo
    assert.equal(act(mgr, socks[0], 'next_turn', { matchId: d.matchId, turnId: d.turnId }).ok, true);
  }

  assert.equal(sellersSeen.size, 4);
  assert.equal(buyersSeen.size, 4);
  assert.equal(room.game!.phase, 'GAME_OVER');

  // 2) Disconnect pause + reconnect + leave cancels turn without 0 penalty
  const r2 = createRoomWithPlayers(mgr, 'cdDC_', 4);
  mgr.selectGame(r2.socks[0], 'chot-don-cai-nay');
  mgr.startGame(r2.socks[0]);
  const room2 = mgr.getRoom(r2.code)!;
  const d2 = (room2.game as GenericGameInternalState).data as unknown as ChotDonData;
  const sellerIdx2 = r2.ids.indexOf(d2.sellerId);
  const buyerIdx2 = r2.ids.indexOf(d2.buyerId);

  // Hồi quy: CẢ HAI vai chính (người bán & người mua) cùng mất mạng -> 1 người quay lại KHÔNG được chạy tiếp đồng hồ!
  mgr.handleDisconnect(r2.socks[sellerIdx2]);
  mgr.handleDisconnect(r2.socks[buyerIdx2]);
  assert.ok(d2.disconnectPause !== null, 'Mất kết nối ở vai chính phải tạm dừng');
  assert.equal(d2.disconnectPause!.disconnectedPlayerIds.length, 2);

  const recSeller = mgr.reconnectRoom({
    socketId: `${r2.socks[sellerIdx2]}_new`,
    roomCode: r2.code,
    sessionToken: r2.tokens[sellerIdx2],
  });
  assert.equal(recSeller.ok, true);
  assert.ok(d2.disconnectPause !== null, 'Chỉ người bán quay lại trong khi người mua còn offline -> phải tiếp tục tạm dừng');
  assert.deepEqual(d2.disconnectPause!.disconnectedPlayerIds, [d2.buyerId]);

  const recBuyer = mgr.reconnectRoom({
    socketId: `${r2.socks[buyerIdx2]}_new`,
    roomCode: r2.code,
    sessionToken: r2.tokens[buyerIdx2],
  });
  assert.equal(recBuyer.ok, true);
  assert.equal(d2.disconnectPause, null, 'Cả hai vai chính đều quay lại -> tiếp tục lượt');

  // Chuyển sang pha PREPARE (có đồng hồ 15s) để kiểm thử đồng bộ pause thủ công & chờ kết nối theo cả 2 thứ tự
  const sSock2 = `${r2.socks[sellerIdx2]}_new`;
  const bSock2 = `${r2.socks[buyerIdx2]}_new`;
  const hostSock2 = room2.players.find((p) => p.id === room2.hostId)!.socketId!;
  assert.equal(act(mgr, sSock2, 'ready_role', { matchId: d2.matchId, turnId: d2.turnId }).ok, true);
  assert.equal(act(mgr, bSock2, 'ready_role', { matchId: d2.matchId, turnId: d2.turnId }).ok, true);
  assert.equal(room2.game!.phase, 'PREPARE');
  assert.ok(room2.game!.endsAt !== null, 'Pha PREPARE phải có đồng hồ đang chạy');

  // Chọn vai chính KHÔNG phải chủ phòng để test 2 thứ tự pause/mất mạng hoàn toàn tất định (không lệ thuộc random shuffle)
  const roleIdx = sellerIdx2 !== r2.ids.indexOf(room2.hostId) ? sellerIdx2 : buyerIdx2;
  const roleSockInit = `${r2.socks[roleIdx]}_new`;

  // Thứ tự 1: mất mạng -> pause -> reconnect -> resume
  mgr.handleDisconnect(roleSockInit);
  assert.equal(room2.game!.endsAt, null);
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000, 'Mất mạng phải giữ thời gian còn lại');
  assert.equal(mgr.controlGame(hostSock2, 'pause').ok, true);
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000, 'Pause khi đang chờ kết nối KHÔNG được xóa pausedRemainingMs');
  const recA = mgr.reconnectRoom({
    socketId: `${r2.socks[roleIdx]}_a`,
    roomCode: r2.code,
    sessionToken: r2.tokens[roleIdx],
  });
  assert.equal(recA.ok, true);
  assert.equal(d2.disconnectPause, null);
  assert.equal(room2.game!.endsAt, null, 'Reconnect khi vẫn đang pause thủ công -> đồng hồ CHƯA được chạy');
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000);
  assert.equal(mgr.controlGame(hostSock2, 'resume').ok, true);
  assert.ok(room2.game!.endsAt !== null && room2.game!.endsAt > Date.now() + 10_000, 'Resume xong hết mọi lý do tạm dừng -> đồng hồ chạy lại đúng thời gian còn lại');
  assert.equal(room2.game!.pausedRemainingMs, null);

  // Thứ tự 2: pause -> mất mạng -> resume -> reconnect
  assert.equal(mgr.controlGame(hostSock2, 'pause').ok, true);
  assert.equal(room2.game!.endsAt, null);
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000);
  mgr.handleDisconnect(`${r2.socks[roleIdx]}_a`);
  assert.ok(d2.disconnectPause !== null);
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000, 'Mất mạng khi đang pause thủ công KHÔNG được xóa pausedRemainingMs');
  assert.equal(mgr.controlGame(hostSock2, 'resume').ok, true);
  assert.equal(room2.game!.paused, false);
  assert.equal(room2.game!.endsAt, null, 'Resume khi vẫn còn vai chính mất mạng -> đồng hồ CHƯA được chạy');
  assert.ok((room2.game!.pausedRemainingMs ?? 0) > 10_000);
  const recB = mgr.reconnectRoom({
    socketId: `${r2.socks[roleIdx]}_b`,
    roomCode: r2.code,
    sessionToken: r2.tokens[roleIdx],
  });
  assert.equal(recB.ok, true);
  assert.equal(d2.disconnectPause, null);
  assert.ok(room2.game!.endsAt !== null && room2.game!.endsAt > Date.now() + 10_000, 'Reconnect xong hết mọi lý do tạm dừng -> đồng hồ chạy lại đúng thời gian còn lại');
  assert.equal(room2.game!.pausedRemainingMs, null);

  // Rời hẳn phòng -> hủy lượt, không phạt 0 điểm (outcome = 'cancelled', score = null)
  const cancelledSellerId = d2.sellerId;
  mgr.leaveRoom(`${r2.socks[roleIdx]}_b`);
  assert.equal(d2.history.length, 1);
  assert.equal(d2.history[0].outcome, 'cancelled');
  assert.equal(d2.history[0].score, null);
  assert.notEqual(d2.sellerId, cancelledSellerId);

  // Hồi quy Bug #1: nếu người mua kế tiếp đã rời phòng trước đó, người bán kế tiếp VẪN được bán (ghép người mua còn lại!)
  const remainingSellerBeforeSkip = d2.sellerId;
  const curHostSock = room2.players.find((p) => p.id === room2.hostId)!.socketId!;
  assert.equal(mgr.controlGame(curHostSock, 'skip_turn').ok, true);
  assert.notEqual(d2.sellerId, remainingSellerBeforeSkip);
  assert.ok(room2.players.some((p) => p.id === d2.buyerId), 'Người mua mới phải là thành viên còn trong phòng');

  // 3) 12-player fair assignment check
  const r12 = createRoomWithPlayers(mgr, 'cd12_', 12);
  mgr.selectGame(r12.socks[0], 'chot-don-cai-nay');
  assert.equal(mgr.startGame(r12.socks[0]).ok, true);
  const d12 = (mgr.getRoom(r12.code)!.game as GenericGameInternalState).data as unknown as ChotDonData;
  assert.equal(new Set(d12.turnOrder).size, 12);

  console.log('✓ #26 Chốt Đơn Cái Này!: 4 & 12 người công bằng, bí mật kín, chống vote trùng, tạm dừng mất mạng & hủy lượt');
}

function testGianhMic() {
  const mgr = new RoomManager();
  const { code, ids, socks } = createRoomWithPlayers(mgr, 'gm12_', 12);
  assert.equal(mgr.selectGame(socks[0], 'gianh-mic-di', undefined, { roundCount: 4 }).ok, true);
  assert.equal(mgr.startGame(socks[0]).ok, true);

  const room = mgr.getRoom(code)!;
  const d = (room.game as GenericGameInternalState).data as unknown as GianhMicData;

  // 1) READY không lộ từ khóa
  assert.equal(room.game!.phase, 'READY');
  assert.equal(mgr.buildClientSnapshot(room, ids[0]).game!.public.word, null);

  // Hết 3s READY -> OPEN
  tickGianhMicTimer(room, (room.game!.endsAt ?? Date.now()) + 100);
  assert.equal(room.game!.phase, 'OPEN');
  const word1 = mgr.buildClientSnapshot(room, ids[0]).game!.public.word;
  assert.ok(typeof word1 === 'string' && word1.length > 0);

  // 2) Thiếu matchId/roundId bị chặn; 12 người bấm giành mic cùng lúc -> ĐÚNG 1 người thắng, 11 người bị khóa
  assert.equal(act(mgr, socks[0], 'grab_mic', {}).ok, false);
  assert.equal(act(mgr, socks[0], 'grab_mic', { matchId: d.matchId }).ok, false);
  let wins = 0;
  let winnerIdx = -1;
  for (let i = 0; i < 12; i++) {
    const res = act(mgr, socks[i], 'grab_mic', { matchId: d.matchId, roundId: d.roundId });
    if (res.ok) {
      wins += 1;
      winnerIdx = i;
    }
  }
  assert.equal(wins, 1);
  assert.equal(d.micHolderId, ids[winnerIdx]);
  assert.equal(room.game!.phase, 'START_SING');
  const attempt1Id = d.attemptId!;
  assert.ok(attempt1Id);

  // 3) Người giữ mic bấm Bí rồi -> mở cơ hội 2, chính người đó KHÔNG được giành lại ở đề này
  assert.equal(act(mgr, socks[winnerIdx], 'give_up', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt1Id }).ok, true);
  assert.equal(room.game!.phase, 'OPEN');
  assert.equal(d.attempt, 2);
  assert.equal(act(mgr, socks[winnerIdx], 'grab_mic', { matchId: d.matchId, roundId: d.roundId }).ok, false);

  // Người thứ 2 giành mic -> hát -> xong -> xác nhận
  const secondIdx = (winnerIdx + 1) % 12;
  assert.equal(act(mgr, socks[secondIdx], 'grab_mic', { matchId: d.matchId, roundId: d.roundId }).ok, true);
  const attempt2Id = d.attemptId!;
  assert.ok(attempt2Id && attempt2Id !== attempt1Id);
  assert.equal(act(mgr, socks[secondIdx], 'start_singing', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt2Id }).ok, true);
  assert.equal(act(mgr, socks[secondIdx], 'finish_singing', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt2Id }).ok, true);
  assert.equal(room.game!.phase, 'VERIFY');

  // Hồi quy: Phiếu xác nhận bị trễ mang attempt1Id gửi vào lần hát 2 PHẢI bị từ chối!
  assert.equal(
    act(mgr, socks[(secondIdx + 1) % 12], 'verify_vote', {
      matchId: d.matchId,
      roundId: d.roundId,
      attemptId: attempt1Id,
      valid: false,
    }).ok,
    false
  );

  // Không được tự xác nhận
  assert.equal(act(mgr, socks[secondIdx], 'verify_vote', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt2Id, valid: true }).ok, false);

  // Thiếu quorum -> gia hạn 1 lần
  assert.equal(act(mgr, socks[(secondIdx + 1) % 12], 'verify_vote', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt2Id, valid: true }).ok, true);
  const extMsg = tickGianhMicTimer(room, (room.game!.endsAt ?? Date.now()) + 100);
  assert.ok(extMsg && extMsg.includes('gia hạn'));
  assert.equal(room.game!.phase, 'VERIFY');

  // Đủ người vote đồng ý -> +1 điểm & RESULT
  for (let i = 0; i < 12; i++) {
    if (i === secondIdx || i === (secondIdx + 1) % 12) continue;
    act(mgr, socks[i], 'verify_vote', { matchId: d.matchId, roundId: d.roundId, attemptId: attempt2Id, valid: true });
  }
  assert.equal(room.game!.phase, 'RESULT');
  assert.equal(d.scores[ids[secondIdx]], 1);

  // 4) Người giữ mic rời phòng -> trả mic về OPEN
  const r2 = createRoomWithPlayers(mgr, 'gmLeave_', 4);
  mgr.selectGame(r2.socks[0], 'gianh-mic-di');
  mgr.startGame(r2.socks[0]);
  const room2 = mgr.getRoom(r2.code)!;
  const d2 = (room2.game as GenericGameInternalState).data as unknown as GianhMicData;
  tickGianhMicTimer(room2, (room2.game!.endsAt ?? Date.now()) + 100); // -> OPEN
  assert.equal(act(mgr, r2.socks[1], 'grab_mic', { matchId: d2.matchId, roundId: d2.roundId }).ok, true);
  mgr.leaveRoom(r2.socks[1]);
  assert.equal(room2.game!.phase, 'OPEN');
  assert.equal(d2.micHolderId, null);

  // 5) Người vào muộn không được chen đề đang chạy, nhập cuộc từ đề kế tiếp
  const late = mgr.joinRoom({ socketId: 'gmLate', roomCode: r2.code, name: 'VaoMuon', avatar: 'pine' });
  assert.equal(late.ok, true);
  assert.equal(act(mgr, 'gmLate', 'grab_mic', { matchId: d2.matchId, roundId: d2.roundId }).ok, false);

  console.log('✓ #27 Giành Mic Đi!: 12 người giành mic chỉ 1 thắng, giấu từ READY, quorum + gia hạn, rời phòng trả mic, vào muộn đúng luật');
}

function testNhiemVuTrongBan() {
  const mgr = new RoomManager();
  const { code, ids, socks } = createRoomWithPlayers(mgr, 'nv_', 4);
  assert.equal(
    mgr.selectGame(socks[0], 'nhiem-vu-trong-ban', undefined, {
      turnSeconds: 15,
      disableActionMissions: true,
    }).ok,
    true
  );
  assert.equal(mgr.startGame(socks[0]).ok, true);

  const room = mgr.getRoom(code)!;
  const d = (room.game as GenericGameInternalState).data as unknown as NhiemVuTrongBanData;

  // 1) Tắt nhiệm vụ hành động hoạt động đúng & snapshot không rò rỉ nhiệm vụ người khác
  for (const pid of ids) {
    assert.notEqual(d.activeMissions[pid].mission.category, 'action');
    const snap = mgr.buildClientSnapshot(room, pid);
    const snapStr = JSON.stringify(snap.game);
    for (const otherId of ids) {
      if (otherId !== pid) {
        assert.equal(snapStr.includes(d.activeMissions[otherId].mission.id), false);
      }
    }
  }

  // 2) Thiếu matchId bị chặn; cooldown 20s chặn báo hoàn thành ngay lập tức
  const p0Mission = d.activeMissions[ids[0]].mission;
  const targets0 = p0Mission.requiredConfirmers === 2 ? [ids[1], ids[2]] : [ids[1]];
  assert.equal(act(mgr, socks[0], 'submit_claim', { targetIds: targets0 }).ok, false);
  assert.equal(
    act(mgr, socks[0], 'submit_claim', { matchId: d.matchId, targetIds: targets0 }).ok,
    false
  );

  // Lùi assignedAt 25s để vượt cooldown
  d.activeMissions[ids[0]].assignedAt -= 25_000;

  // Không được chọn chính mình
  assert.equal(
    act(mgr, socks[0], 'submit_claim', { matchId: d.matchId, targetIds: [ids[0]] }).ok,
    false
  );

  // 3) Đổi nhiệm vụ miễn phí 1 lần (lần 2 bị từ chối)
  const beforeRerollId = d.activeMissions[ids[3]].mission.id;
  assert.equal(act(mgr, socks[3], 'reroll_mission', { matchId: d.matchId }).ok, true);
  assert.notEqual(d.activeMissions[ids[3]].mission.id, beforeRerollId);
  assert.equal(act(mgr, socks[3], 'reroll_mission', { matchId: d.matchId }).ok, false);

  // 4) Gửi yêu cầu xác nhận & xử lý nguyên tử (không cộng điểm 2 lần)
  assert.equal(
    act(mgr, socks[0], 'submit_claim', { matchId: d.matchId, targetIds: targets0 }).ok,
    true
  );
  // Chỉ 1 yêu cầu chờ xác nhận mỗi người
  assert.equal(
    act(mgr, socks[0], 'submit_claim', { matchId: d.matchId, targetIds: targets0 }).ok,
    false
  );
  const claimId = Object.keys(d.claims)[0];
  for (const tid of targets0) {
    const tIdx = ids.indexOf(tid);
    assert.equal(
      act(mgr, socks[tIdx], 'respond_claim', { matchId: d.matchId, claimId, answer: 'yes' }).ok,
      true
    );
  }
  assert.equal(d.scores[ids[0]], 1);
  // Gửi lặp xác nhận trên claim đã chốt -> từ chối, điểm vẫn là 1
  assert.equal(
    act(mgr, socks[ids.indexOf(targets0[0])], 'respond_claim', {
      matchId: d.matchId,
      claimId,
      answer: 'yes',
    }).ok,
    false
  );
  assert.equal(d.scores[ids[0]], 1);

  // 5) Người vào muộn khi còn >= 2 phút nhận nhiệm vụ ngay
  const lateOk = mgr.joinRoom({ socketId: 'nvLate1', roomCode: code, name: 'LateOK', avatar: 'tent' });
  assert.equal(lateOk.ok, true);
  assert.ok(d.activeMissions[lateOk.data!.playerId], 'Vào muộn còn >= 2 phút phải được nhận nhiệm vụ');

  // 6) Người xác nhận rời phòng -> yêu cầu bị hủy rõ ràng
  d.activeMissions[ids[1]].assignedAt -= 25_000;
  const m1 = d.activeMissions[ids[1]].mission;
  const targets1 = m1.requiredConfirmers === 2 ? [lateOk.data!.playerId, ids[2]] : [lateOk.data!.playerId];
  assert.equal(
    act(mgr, socks[1], 'submit_claim', { matchId: d.matchId, targetIds: targets1 }).ok,
    true
  );
  const claimId1 = Object.values(d.claims).find((c) => c.status === 'pending')!.claimId;
  mgr.leaveRoom('nvLate1');
  assert.equal(d.claims[claimId1].status, 'cancelled');

  // 7) Hết giờ vẫn còn yêu cầu đang chờ -> vào ENDING_GRACE 20s, giải quyết xong mới GAME_OVER & khui nhiệm vụ chưa xong
  d.activeMissions[ids[2]].assignedAt -= 25_000;
  const m2 = d.activeMissions[ids[2]].mission;
  const targets2 = m2.requiredConfirmers === 2 ? [ids[0], ids[1]] : [ids[0]];
  assert.equal(
    act(mgr, socks[2], 'submit_claim', { matchId: d.matchId, targetIds: targets2 }).ok,
    true
  );
  const graceClaimId = Object.values(d.claims).find((c) => c.status === 'pending')!.claimId;

  // Vào muộn khi còn < 2 phút (10 giây cuối) -> chỉ vào xem, đồng thời claim vừa gửi vẫn còn hiệu lực khi hết giờ
  d.matchEndsAt = Date.now() + 10_000;
  const lateSpec = mgr.joinRoom({ socketId: 'nvLate2', roomCode: code, name: 'LateSpec', avatar: 'owl' });
  assert.equal(lateSpec.ok, true);
  assert.equal(d.activeMissions[lateSpec.data!.playerId], undefined);

  // Hồi quy: pause 60s rồi resume phải bù cả d.matchEndsAt, claim.expiresAt và slot.assignedAt!
  const beforePauseEndsAt = d.matchEndsAt;
  const beforeClaimExp = d.claims[graceClaimId].expiresAt;
  const beforeAssignedAt = d.activeMissions[ids[0]].assignedAt;
  assert.equal(mgr.controlGame(socks[0], 'pause').ok, true);
  assert.equal(room.game!.paused, true);
  // Giả lập dừng 60 giây
  d.pausedAt = Date.now() - 60_000;
  room.game!.pausedRemainingMs = Math.max(10_000, beforePauseEndsAt - Date.now()) + 60_000;
  assert.equal(mgr.controlGame(socks[0], 'resume').ok, true);
  assert.ok(d.matchEndsAt >= beforePauseEndsAt + 55_000, 'Resume phải dịch d.matchEndsAt');
  assert.ok(d.claims[graceClaimId].expiresAt >= beforeClaimExp + 55_000, 'Resume phải bù claim.expiresAt theo thời gian tạm dừng');
  assert.ok(d.activeMissions[ids[0]].assignedAt >= beforeAssignedAt + 55_000, 'Resume phải bù assignedAt cho cooldown');

  // Hồi quy: submit_claim sau hạn matchEndsAt (khi server chưa kịp tick rời ACTIVE) PHẢI bị từ chối!
  d.activeMissions[ids[0]].assignedAt = Date.now() - 30_000;
  d.matchEndsAt = Date.now() - 500;
  assert.equal(
    act(mgr, socks[0], 'submit_claim', {
      matchId: d.matchId,
      targetIds: d.activeMissions[ids[0]].mission.requiredConfirmers === 2 ? [ids[1], ids[2]] : [ids[1]],
    }).ok,
    false,
    'Không được nhận submit_claim sau khi đã quá matchEndsAt'
  );

  // Hết giờ chính -> ENDING_GRACE
  tickNhiemVuTrongBanTimer(room, d.matchEndsAt + 100);
  assert.equal(room.game!.phase, 'ENDING_GRACE');

  // Xác nhận yêu cầu cuối -> tự động GAME_OVER & khui uncompletedReveals
  for (const tid of targets2) {
    assert.equal(
      act(mgr, socks[ids.indexOf(tid)], 'respond_claim', {
        matchId: d.matchId,
        claimId: graceClaimId,
        answer: 'yes',
      }).ok,
      true
    );
  }
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.scores[ids[2]], 1);
  assert.ok(d.uncompletedReveals.length > 0, 'Cuối ván phải khui các nhiệm vụ chưa hoàn thành');

  console.log('✓ #28 Nhiệm Vụ Trong Bàn: kín nhiệm vụ, cooldown 20s, xác nhận nguyên tử, hủy khi rời phòng, vào muộn 2p & gia hạn cuối ván 20s');
}

testChotDon();
testGianhMic();
testNhiemVuTrongBan();
console.log('\n🎉 PASS 100% — Cả 3 trò mới (Chốt Đơn Cái Này, Giành Mic Đi, Nhiệm Vụ Trong Bàn) vượt qua mọi tiêu chí nghiệm thu!');
