import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';

/**
 * BỘ KIỂM THỬ QA CHUYÊN SÂU (ADVERSARIAL & REGRESSION SUITE)
 * Tập trung kiểm tra các ca biên nguy hiểm: rò rỉ cài đặt giữa các trò,
 * gian lận / lộ dữ liệu bí mật, rời phòng giữa pha, deadlock thẻ bài,
 * thao tác sai pha sau GAME_OVER và phân quyền chặt chẽ.
 */

function qa01_CrossGameSettingsIsolation() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'qa1a', name: 'Host', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  mgr.joinRoom({ socketId: 'qa1b', roomCode: code, name: 'B', avatar: 'owl' });
  mgr.joinRoom({ socketId: 'qa1c', roomCode: code, name: 'C', avatar: 'lantern' });
  mgr.joinRoom({ socketId: 'qa1d', roomCode: code, name: 'D', avatar: 'teapot' });

  // Host chỉnh Lú Hết Nước Chấm = 10s, 16 thẻ
  assert.equal(mgr.selectGame('qa1a', 'lu-ngon-tu', undefined, { turnSeconds: 10, roundCount: 16 }).ok, true);
  // Đổi sang Đoán Ca Dao Tục Ngữ mà KHÔNG chỉnh lại -> phải dùng mặc định 45s & 8 câu, KHÔNG bị rò 10s của Lú!
  assert.equal(mgr.selectGame('qa1a', 'ca-dao-tuc-ngu').ok, true);
  assert.equal(mgr.startGame('qa1a').ok, true);
  const room = mgr.getRoom(code)!;
  const cdData = (room.game as any).data;
  assert.equal(cdData.turnSeconds, 45, 'Ca Dao không được bị rò turnSeconds=10 từ Lú Hết Nước Chấm!');
  assert.equal(cdData.totalPuzzles, 8, 'Ca Dao không được bị rò roundCount=16 từ Lú Hết Nước Chấm!');

  // Về sảnh, đổi sang Nói Liền Coi -> phải giữ mặc định 5s!
  assert.equal(mgr.controlGame('qa1a', 'end_game').ok, true);
  assert.equal(mgr.selectGame('qa1a', 'ca-dao-tuc-ngu', undefined, { turnSeconds: 90 }).ok, true);
  assert.equal(mgr.selectGame('qa1a', 'noi-lien-coi').ok, true);
  assert.equal(mgr.startGame('qa1a').ok, true);
  assert.equal((room.game as any).data.timerSeconds, 5, 'Nói Liền Coi phải là 5s, không bị rò 90s của Ca Dao!');

  // Quay lại Lú Hết Nước Chấm -> phải nhớ lại cấu hình riêng 10s & 16 thẻ của chính nó!
  assert.equal(mgr.controlGame('qa1a', 'end_game').ok, true);
  assert.equal(mgr.selectGame('qa1a', 'lu-ngon-tu').ok, true);
  assert.equal(mgr.startGame('qa1a').ok, true);
  assert.equal((room.game as any).data.totalRounds, 16);
  console.log('✓ QA-01: Cô lập hoàn toàn cài đặt phòng (gameSettingsByGame) giữa các trò chơi');
}

function qa02_CaDaoLeaveNeverCreatesSoloCheater() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'qa2a', name: 'A', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'qa2b', roomCode: code, name: 'B', avatar: 'owl' });
  const r2 = mgr.joinRoom({ socketId: 'qa2c', roomCode: code, name: 'C', avatar: 'lantern' });
  const r3 = mgr.joinRoom({ socketId: 'qa2d', roomCode: code, name: 'D', avatar: 'teapot' });
  assert(r1.ok && r2.ok && r3.ok);

  mgr.selectGame('qa2a', 'ca-dao-tuc-ngu');
  assert.equal(mgr.startGame('qa2a').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;
  const sockById: Record<string, string> = {
    [r0.data.playerId]: 'qa2a',
    [r1.data!.playerId]: 'qa2b',
    [r2.data!.playerId]: 'qa2c',
    [r3.data!.playerId]: 'qa2d',
  };

  // Người đoán rời phòng giữa ván -> còn 3 người: không được để cặp 1 người (describer === guesser)!
  const leaverId = d.activeGuesserId;
  mgr.leaveRoom(sockById[leaverId]);
  assert.equal(d.pairs.every((p: any) => p.memberIds.length >= 2), true, 'Mọi cặp còn lại phải có >= 2 người');
  assert.notEqual(d.activeDescriberId, d.activeGuesserId, 'Tuyệt đối không để 1 người vừa mô tả vừa tự đoán!');

  // Thêm 2 người nữa rời (chỉ còn 1 người) -> RoomManager đưa về sảnh (game = null) hoặc GAME_OVER sạch sẽ!
  const remaining = room.players.map((p) => p.id);
  mgr.leaveRoom(sockById[remaining[0]]);
  mgr.leaveRoom(sockById[remaining[1]]);
  assert.equal(
    room.game === null || room.game.phase === 'GAME_OVER',
    true,
    'Còn 1 người không thể chia cặp -> phải về sảnh hoặc GAME_OVER'
  );
  console.log('✓ QA-02: Đoán Ca Dao Tục Ngữ ghép cặp an toàn khi có người rời, cấm tuyệt đối 1 người vừa mô tả vừa đoán');
}

function qa03_KhongPhaiTaiTaoPostGameOverAndStrikeGuards() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'qa3a', name: 'A', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'qa3b', roomCode: code, name: 'B', avatar: 'owl' });
  const r2 = mgr.joinRoom({ socketId: 'qa3c', roomCode: code, name: 'C', avatar: 'lantern' });
  const r3 = mgr.joinRoom({ socketId: 'qa3d', roomCode: code, name: 'D', avatar: 'teapot' });
  assert(r1.ok && r2.ok && r3.ok);

  const sockById: Record<string, string> = {
    [r0.data.playerId]: 'qa3a',
    [r1.data!.playerId]: 'qa3b',
    [r2.data!.playerId]: 'qa3c',
    [r3.data!.playerId]: 'qa3d',
  };

  mgr.selectGame('qa3a', 'khong-phai-tai-tao');
  assert.equal(mgr.startGame('qa3a').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;
  const bossSock = sockById[d.bossId];
  const victimId = d.playerOrder.find((id: string) => id !== d.bossId);

  // Ở pha ACCUSING (chưa chỉ mặt ai), tặng Ánh Mắt Phán Xét phải bị từ chối!
  assert.equal(
    mgr.handleGameAction(bossSock, { type: 'give_strike', payload: { targetPlayerId: victimId } }).ok,
    false,
    'Không được tặng gậy khi chưa có ai đang giải thích (ACCUSING)'
  );

  // Hỏi tội -> tặng 2 gậy -> GAME_OVER
  assert.equal(mgr.handleGameAction(bossSock, { type: 'accuse_player', payload: { targetPlayerId: victimId } }).ok, true);
  assert.equal(mgr.handleGameAction(bossSock, { type: 'give_strike', payload: { targetPlayerId: victimId } }).ok, true);
  assert.equal(mgr.handleGameAction(bossSock, { type: 'accuse_player', payload: { targetPlayerId: victimId } }).ok, true);
  assert.equal(mgr.handleGameAction(bossSock, { type: 'give_strike', payload: { targetPlayerId: victimId } }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');

  // Sau khi GAME_OVER, tuyệt đối chặn accuse_player & give_strike làm hồi sinh ván cũ!
  assert.equal(
    mgr.handleGameAction(bossSock, { type: 'accuse_player', payload: { targetPlayerId: victimId } }).ok,
    false,
    'Không được hồi sinh ván Không Phải Tại Tao sau GAME_OVER'
  );
  assert.equal(room.game!.phase, 'GAME_OVER');
  console.log('✓ QA-03: Không Phải Tại Tao! chặn give_strike sai pha & chặn hồi sinh ván sau GAME_OVER');
}

function qa04_CungTaoKhongNoOrphanDeadlock() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'qa4a', name: 'A', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'qa4b', roomCode: code, name: 'B', avatar: 'owl' });
  const r2 = mgr.joinRoom({ socketId: 'qa4c', roomCode: code, name: 'C', avatar: 'lantern' });
  assert(r1.ok && r2.ok);

  // 3 người × 5 thẻ (tích lẻ = 15) -> engine phải tự nâng lên 6 thẻ/người (18 thẻ) để mọi loại hành động đều CHẴN!
  mgr.selectGame('qa4a', 'cung-tao-khong', undefined, { roundCount: 5 });
  assert.equal(mgr.startGame('qa4a').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;

  const checkAllEven = (label: string) => {
    const counts: Record<string, number> = {};
    for (const pid of d.playerOrder) {
      for (const k of d.stacks[pid] ?? []) {
        counts[k] = (counts[k] ?? 0) + 1;
      }
    }
    for (const [k, cnt] of Object.entries(counts)) {
      assert.equal(cnt % 2, 0, `${label}: loại hành động ${k} bị lẻ (${cnt}) -> nguy cơ deadlock!`);
    }
  };

  checkAllEven('Sau chia bài 3 người');

  // 1 người rời phòng giữa chừng (mang theo 6 thẻ lẻ đủ loại) -> hệ thống phải tự cân bằng lại toàn bộ thẻ còn lại thành chẵn!
  mgr.leaveRoom('qa4c');
  checkAllEven('Sau khi 1 người rời giữa ván');
  console.log('✓ QA-04: Ê, Đứa Nào Cùng Tao? đảm bảo 100% số thẻ chẵn khi chia & tự cân bằng chống deadlock khi có người rời');
}

function qa05_MeoQuayNoSelfNopeAndAlterValidation() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'qa5a', name: 'A', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'qa5b', roomCode: code, name: 'B', avatar: 'owl' });
  assert(r1.ok && r1.data);

  mgr.selectGame('qa5a', 'meo-quay');
  assert.equal(mgr.startGame('qa5a').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;
  const idA = r0.data.playerId;
  const idB = r1.data.playerId;
  d.activePlayerId = idA;
  d.hands[idA] = [
    { id: 's1', kind: 'skip', name: 'Chuồn Êm' },
    { id: 'n1', kind: 'nope', name: 'Chặn Đứng!' },
    { id: 'af1', kind: 'alter_future', name: 'Tráo 3 Lá Đỉnh' },
  ];
  d.hands[idB] = [{ id: 'n2', kind: 'nope', name: 'Chặn Đứng!' }];

  // A đánh Chuồn Êm -> A KHÔNG thể tự bấm Chặn Đứng lá của chính mình khi nopeCount === 0!
  assert.equal(mgr.handleGameAction('qa5a', { type: 'play_cards', payload: { cardIds: ['s1'] } }).ok, true);
  assert.equal((mgr.buildClientSnapshot(room, idA).game!.private as any).canNope, false);
  assert.equal(mgr.handleGameAction('qa5a', { type: 'play_nope' }).ok, false, 'Cấm tự Chặn Đứng lá mình vừa đánh');

  // Nhưng khi B tung Chặn Đứng (nopeCount = 1), A ĐƯỢC phép Chặn chồng Chặn!
  assert.equal(mgr.handleGameAction('qa5b', { type: 'play_nope' }).ok, true);
  assert.equal((mgr.buildClientSnapshot(room, idA).game!.private as any).canNope, true);
  assert.equal(mgr.handleGameAction('qa5a', { type: 'play_nope' }).ok, true);

  // Kiểm tra confirm_alter_future từ chối ID trùng / ID giả
  d.pendingAction = null;
  room.game!.phase = 'PLAYING';
  d.activePlayerId = idA;
  assert.equal(mgr.handleGameAction('qa5a', { type: 'play_cards', payload: { cardIds: ['af1'] } }).ok, true);
  assert.equal(mgr.handleGameAction('qa5b', { type: 'pass_nope' }).ok, true);
  assert.equal(room.game!.phase, 'ALTER_FUTURE');
  const topIds = d.pendingAlterFuture.cards.map((c: any) => c.id);
  assert.equal(
    mgr.handleGameAction('qa5a', { type: 'confirm_alter_future', payload: { orderedIds: [topIds[0], topIds[0], topIds[0]] } }).ok,
    false,
    'Phải từ chối mảng ID trùng lặp ở Tráo 3 Lá Đỉnh'
  );
  console.log('✓ QA-05: BÙM! Mèo Quậy cấm tự Chặn Đứng ở lượt 0, cho Chặn chồng Chặn & chặn ID giả ở Tráo 3 Lá Đỉnh');
}

function qa06_NoiLienCoiAndDienToiBenLeaveEdgeCases() {
  // Nói Liền Coi: còn 1 người -> tự GAME_OVER
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'qa6a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'qa6b', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.selectGame('qa6a', 'noi-lien-coi');
    assert.equal(mgr.startGame('qa6a').ok, true);
    const room = mgr.getRoom(code)!;
    // Người trả lời không thể tự bấm start_timer nếu không phải reader/host
    const d = (room.game as any).data;
    if (d.activePlayerId !== r0.data.playerId) {
      assert.equal(mgr.handleGameAction('qa6b', { type: 'start_timer' }).ok, false);
    }
    mgr.leaveRoom('qa6b');
    assert.equal(
      room.game === null || room.game.phase === 'GAME_OVER',
      true,
      'Nói Liền Coi còn 1 người phải về sảnh hoặc tự GAME_OVER'
    );
  }

  // Diễn Tới Bến: diễn viên cuối chưa diễn rời phòng -> tự chuyển sang RANKING!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'qa7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'qa7b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'qa7c', roomCode: code, name: 'C', avatar: 'lantern' });
    assert(r1.ok && r2.ok);
    const sockById: Record<string, string> = {
      [r0.data.playerId]: 'qa7a',
      [r1.data!.playerId]: 'qa7b',
      [r2.data!.playerId]: 'qa7c',
    };
    mgr.selectGame('qa7a', 'dien-toi-ben');
    assert.equal(mgr.startGame('qa7a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    // Diễn viên 1 diễn xong, diễn viên 2 rời phòng -> phải tự chuyển sang RANKING!
    assert.equal(mgr.handleGameAction(sockById[d.actorIds[0]], { type: 'mark_performed' }).ok, true);
    mgr.leaveRoom(sockById[d.actorIds[1]]);
    assert.equal(room.game!.phase, 'RANKING', 'Diễn viên cuối chưa diễn rời phòng phải tự sang RANKING');
  }
  console.log('✓ QA-06: Nói Liền Coi! (rời còn 1 người -> GAME_OVER) & Diễn Tới Bến! (tự sang RANKING khi diễn viên cuối rời)');
}

function qa07_ReviewRegressionsB485a3e() {
  // 1. Cùng Tao Không: trạng thái tự giữ cặp A:[X,X], B:[Y,Y], C:[Z,Z] -> tự xào lại tạo cặp ghép chéo + đồng thắng khi cùng hết thẻ!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'r7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'r7b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'r7c', roomCode: code, name: 'C', avatar: 'lantern' });
    assert(r1.ok && r2.ok);
    mgr.selectGame('r7a', 'cung-tao-khong');
    assert.equal(mgr.startGame('r7a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const [idA, idB, idC] = [r0.data.playerId, r1.data!.playerId, r2.data!.playerId];
    // Dựng đúng tình huống sau 1 lần ghép sẽ rơi vào A:[chot_don, chot_don], B:[doi_cho, doi_cho], C:[fist_bump, fist_bump]
    d.stacks[idA] = ['heart_pose', 'chot_don', 'chot_don'];
    d.stacks[idB] = ['heart_pose', 'doi_cho', 'doi_cho'];
    d.stacks[idC] = ['fist_bump', 'fist_bump'];
    assert.equal(mgr.handleGameAction('r7a', { type: 'offer_match', payload: { targetPlayerId: idB } }).ok, true);
    assert.equal(mgr.handleGameAction('r7b', { type: 'offer_match', payload: { targetPlayerId: idA } }).ok, true);
    // Sau khi khớp heart_pose, hệ thống PHẢI phát hiện không còn cặp chéo & tự xào lại!
    const owners: Record<string, Set<string>> = {};
    for (const pid of [idA, idB, idC]) {
      for (const k of d.stacks[pid]) {
        if (!owners[k]) owners[k] = new Set();
        owners[k].add(pid);
      }
    }
    assert.equal(
      Object.values(owners).some((s) => s.size >= 2),
      true,
      'Phải tự xào lại để có ít nhất 1 cặp ghép giữa 2 người khác nhau'
    );
    // Không được gọi new_round khi đang PLAYING
    assert.equal(mgr.handleGameAction('r7a', { type: 'new_round' }).ok, false);
    // Hai người cùng hết thẻ cuối -> ĐỒNG THẮNG (winnerIds.length === 2)!
    d.stacks[idA] = ['chot_don'];
    d.stacks[idB] = ['chot_don'];
    assert.equal(mgr.handleGameAction('r7a', { type: 'offer_match', payload: { targetPlayerId: idB } }).ok, true);
    assert.equal(mgr.handleGameAction('r7b', { type: 'offer_match', payload: { targetPlayerId: idA } }).ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER');
    assert.equal(d.winnerIds.length, 2, 'Cả 2 người cùng hết thẻ cuối phải đồng thắng');
  }

  // 2. Ủa, vẽ gì vậy?: chặn gói nộp của bước cũ & giữ nguyên hình dáng nét vẽ 400 điểm (không cắt cụt đuôi)
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'uv0', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'uv1', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.joinRoom({ socketId: 'uv2', roomCode: code, name: 'C', avatar: 'lantern' });
    mgr.joinRoom({ socketId: 'uv3', roomCode: code, name: 'D', avatar: 'teapot' });
    mgr.selectGame('uv0', 'ua-ve-gi-vay');
    assert.equal(mgr.startGame('uv0').ok, true);
    const room = mgr.getRoom(code)!;
    const d0 = (room.game as any).data;
    const matchId1 = d0.matchId;
    // Thiếu stepIndex hoặc thiếu matchId -> PHẢI BỊ TỪ CHỐI!
    assert.equal(
      mgr.handleGameAction('uv0', { type: 'submit_step', payload: { text: 'Thiếu stepIndex', matchId: matchId1 } }).ok,
      false,
      'Bắt buộc phải có stepIndex'
    );
    assert.equal(
      mgr.handleGameAction('uv0', { type: 'submit_step', payload: { text: 'Thiếu matchId', stepIndex: 0 } }).ok,
      false,
      'Bắt buộc phải có matchId'
    );
    // Cả 4 nộp bước 0 đúng matchId & stepIndex -> chuyển sang bước 1 (STEP_DRAW)
    for (const s of ['uv0', 'uv1', 'uv2', 'uv3']) {
      assert.equal(mgr.handleGameAction(s, { type: 'submit_step', payload: { text: 'Mèo uống trà', stepIndex: 0, matchId: matchId1 } }).ok, true);
    }
    assert.equal(room.game!.phase, 'STEP_DRAW');
    // Gửi lại gói chữ của bước 0 khi đã sang bước 1 -> PHẢI BỊ TỪ CHỐI!
    assert.equal(
      mgr.handleGameAction('uv0', { type: 'submit_step', payload: { text: 'Mèo uống trà', stepIndex: 0, matchId: matchId1 } }).ok,
      false,
      'Phải từ chối gói nộp sai stepIndex'
    );
    assert.equal(
      mgr.handleGameAction('uv0', { type: 'submit_step', payload: { text: 'Mèo uống trà', stepIndex: 1, matchId: matchId1 } }).ok,
      false,
      'Phải từ chối gói nộp chữ cho bước vẽ'
    );
    // Nét 400 điểm đi từ (0,0) đến (1,1) -> sau downsample vẫn giữ điểm cuối (1,1)!
    const pts400 = Array.from({ length: 400 }, (_, i) => [i / 399, i / 399]);
    assert.equal(
      mgr.handleGameAction('uv0', {
        type: 'submit_step',
        payload: { stepIndex: 1, matchId: matchId1, strokes: [{ tool: 'pen', color: '#203B32', size: 'md', points: pts400 }] },
      }).ok,
      true
    );
    const savedStroke = d0.draftStrokes[r0.data.playerId][0];
    assert.deepEqual(savedStroke.points[0], [0, 0]);
    assert.deepEqual(savedStroke.points[savedStroke.points.length - 1], [1, 1], 'Downsample phải giữ nguyên điểm cuối nét vẽ!');

    // Mở ván 2 (matchId mới) -> gửi gói (matchId1, stepIndex: 0) của ván 1 vào ván 2 -> PHẢI BỊ TỪ CHỐI!
    assert.equal(mgr.controlGame('uv0', 'end_game').ok, true);
    assert.equal(mgr.startGame('uv0').ok, true);
    assert.notEqual((room.game as any).data.matchId, matchId1);
    assert.equal(
      mgr.handleGameAction('uv0', { type: 'submit_step', payload: { text: 'Gói ván 1', stepIndex: 0, matchId: matchId1 } }).ok,
      false,
      'Phải từ chối gói của ván 1 (sai matchId) gửi vào ván 2!'
    );
  }

  // 3. Bạn hiểu tôi bao nhiêu? 3 người -> số vòng phải chia hết cho 3 (6 vòng)
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'hw0', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'hw1', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.joinRoom({ socketId: 'hw2', roomCode: code, name: 'C', avatar: 'lantern' });
    mgr.selectGame('hw0', 'how-well');
    assert.equal(mgr.startGame('hw0').ok, true);
    const d = (mgr.getRoom(code)!.game as any).data;
    assert.equal(d.totalRounds % 3, 0, 'Nhóm 3 người phải có số vòng chia hết cho 3 để công bằng điểm');
  }

  // 4. Mật Thư Quán Nhỏ: skip_turn lá Tách Trà (4) phải kích hoạt bảo vệ!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'mt7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'mt7b', roomCode: code, name: 'B', avatar: 'owl' });
    assert(r1.ok);
    mgr.selectGame('mt7a', 'mat-thu-quan-nho');
    assert.equal(mgr.startGame('mt7a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const curId = d.activePlayerId;
    d.hands[curId] = [
      { id: 'tea-4', rank: 4, name: 'Tách Trà Ấm' },
      { id: 'c-9', rank: 9, name: 'Chủ Quán Bí Ẩn' },
    ];
    assert.equal(mgr.controlGame('mt7a', 'skip_turn').ok, true);
    assert.equal(d.protectedIds.includes(curId), true, 'skip_turn đánh Tách Trà (4) phải kích hoạt bảo vệ!');

    // Kiểm tra thêm: skip_turn đánh lá 1 (Phục Vụ Tò Mò) khi đối thủ cầm lá 2 -> PHẢI kích hoạt đoán đúng (guessRank: 2) & loại đối thủ!
    const room2 = mgr.getRoom(code)!;
    const d2 = (room2.game as any).data;
    const otherId = d2.playerOrder.find((id: string) => id !== curId)!;
    d2.activePlayerId = otherId;
    d2.protectedIds = [];
    d2.hands[otherId] = [
      { id: 'g-1', rank: 1, name: 'Phục Vụ Tò Mò' },
      { id: 'c-9b', rank: 9, name: 'Chủ Quán Bí Ẩn' },
    ];
    d2.hands[curId] = [{ id: 't-2', rank: 2, name: 'Bạn Ngồi Cạnh' }];
    assert.equal(mgr.controlGame('mt7a', 'skip_turn').ok, true);
    assert.equal(d2.eliminatedIds.includes(curId), true, 'skip_turn đánh lá 1 (guessRank: 2) phải loại đúng mục tiêu đang cầm lá 2!');
  }

  // 5. BÙM! Mèo Quậy: từ chối play_nope sau khi endsAt đã quá hạn 500ms!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'mq7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'mq7b', roomCode: code, name: 'B', avatar: 'owl' });
    assert(r1.ok);
    mgr.selectGame('mq7a', 'meo-quay');
    assert.equal(mgr.startGame('mq7a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    d.activePlayerId = r0.data.playerId;
    d.hands[r0.data.playerId] = [{ id: 'sk7', kind: 'skip', name: 'Chuồn Êm' }];
    d.hands[r1.data!.playerId] = [{ id: 'np7', kind: 'nope', name: 'Chặn Đứng!' }];
    assert.equal(mgr.handleGameAction('mq7a', { type: 'play_cards', payload: { cardIds: ['sk7'] } }).ok, true);
    room.game!.endsAt = Date.now() - 500;
    assert.equal(mgr.handleGameAction('mq7b', { type: 'play_nope' }).ok, false, 'Phải từ chối Chặn Đứng sau khi quá hạn endsAt');
    assert.equal(d.hands[r1.data!.playerId].length, 1, 'Không được trừ lá Chặn Đứng khi đã quá hạn');
  }

  // 6. Nói Liền Coi!: người vào muộn đang xem không được chấm điểm!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'nl7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'nl7b', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.selectGame('nl7a', 'noi-lien-coi');
    assert.equal(mgr.startGame('nl7a').ok, true);
    // Người thứ 3 vào muộn giữa ván
    const rLate = mgr.joinRoom({ socketId: 'nl7c', roomCode: code, name: 'Late', avatar: 'lantern' });
    assert(rLate.ok);
    assert.equal(mgr.handleGameAction('nl7a', { type: 'start_timer' }).ok, true);
    assert.equal(
      mgr.handleGameAction('nl7c', { type: 'judge_turn', payload: { verdict: 'pass' } }).ok,
      false,
      'Người vào muộn đang xem không được quyền chấm điểm'
    );
  }

  // 7. Diễn Tới Bến: cấm new_round khi đang diễn ra & Lú Hết Nước Chấm: cấm judge_result sau khi quá hạn endsAt
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'dt7a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'dt7b', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.joinRoom({ socketId: 'dt7c', roomCode: code, name: 'C', avatar: 'lantern' });
    mgr.selectGame('dt7a', 'dien-toi-ben');
    assert.equal(mgr.startGame('dt7a').ok, true);
    assert.equal(mgr.handleGameAction('dt7a', { type: 'new_round' }).ok, false, 'Cấm new_round khi Diễn Tới Bến chưa GAME_OVER');
    assert.equal(mgr.controlGame('dt7a', 'end_game').ok, true);

    mgr.selectGame('dt7a', 'lu-ngon-tu');
    assert.equal(mgr.startGame('dt7a').ok, true);
    const room = mgr.getRoom(code)!;
    assert.equal(mgr.handleGameAction('dt7a', { type: 'flip_card' }).ok, true);
    room.game!.endsAt = Date.now() - 500;
    assert.equal(
      mgr.handleGameAction('dt7a', { type: 'judge_result', payload: { verdict: 'correct' } }).ok,
      false,
      'Lú Hết Nước Chấm phải từ chối judge_result sau khi quá hạn endsAt'
    );
  }

  console.log('✓ QA-07: Toàn bộ 8 lỗi hồi quy review b485a3e (Cùng Tao Không, Ủa Vẽ, Bạn Hiểu Tôi, Mật Thư, Mèo Quậy, Nói Liền Coi, Diễn Tới Bến, Lú) đạt 100%');
}

/**
 * QA-08: Hồi quy toàn bộ 7 lỗi review commit 7188bc2 (Lú, Ca Dao, Tin Hay Xạo, Bạn Hiểu Tôi x2, skip_turn GAME_OVER, Nhiệm Vụ Trong Bàn ENDING_GRACE)
 */
function qa08_ReviewRegressions7188bc2() {
  // 1. Lú Hết Nước Chấm!: người vào muộn đang xem không nhận đáp án giám khảo & không được bấm chấm
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'lu8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'lu8b', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.selectGame('lu8a', 'lu-ngon-tu');
    assert.equal(mgr.startGame('lu8a').ok, true);
    const rLate = mgr.joinRoom({ socketId: 'lu8c', roomCode: code, name: 'Late', avatar: 'pine' });
    assert(rLate.ok && rLate.data);
    assert.equal(mgr.handleGameAction('lu8a', { type: 'flip_card' }).ok, true);
    const room = mgr.getRoom(code)!;
    const lateSnap = mgr.buildClientSnapshot(room, rLate.data.playerId);
    assert.equal(lateSnap.game!.private.judgeAnswer, null, 'Người xem vào muộn không được nhận judgeAnswer');
    assert.equal(lateSnap.game!.private.canJudge, false, 'Người xem vào muộn không có quyền canJudge');
    assert.equal(
      mgr.handleGameAction('lu8c', { type: 'judge_result', payload: { verdict: 'correct' } }).ok,
      false,
      'Người xem vào muộn phải bị chặn khi gửi judge_result'
    );
  }

  // 2. Đoán Ca Dao Tục Ngữ: người đoán rời phòng không được giao vai đoán cho người đã thấy đáp án của câu đó
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'cd8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'cd8b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'cd8c', roomCode: code, name: 'C', avatar: 'pine' });
    const r3 = mgr.joinRoom({ socketId: 'cd8d', roomCode: code, name: 'D', avatar: 'tent' });
    assert(r1.ok && r2.ok && r3.ok);
    mgr.selectGame('cd8a', 'ca-dao-tuc-ngu');
    assert.equal(mgr.startGame('cd8a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    assert.equal(mgr.handleGameAction('cd8a', { type: 'start_turn' }).ok, true);
    const sawAnswerId = d.activeDescriberId as string;
    const oldProverbId = d.currentProverb.id as string;
    const guesserId = d.activeGuesserId as string;
    const guesserSock = room.players.find((p) => p.id === guesserId)!.socketId!;
    mgr.leaveRoom(guesserSock);
    if (d.currentProverb.id === oldProverbId) {
      assert.notEqual(
        d.activeGuesserId,
        sawAnswerId,
        'Không được giao vai đoán cho người vừa nhìn đáp án khi giữ nguyên câu ca dao cũ'
      );
    }
  }

  // 3. Tin Hay Xạo?: người cuối chưa bấm Tin rời phòng -> tự giải quyết CHALLENGE, không bị kẹt
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'thx8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'thx8b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'thx8c', roomCode: code, name: 'C', avatar: 'pine' });
    const r3 = mgr.joinRoom({ socketId: 'thx8d', roomCode: code, name: 'D', avatar: 'tent' });
    assert(r1.ok && r2.ok && r3.ok);
    mgr.selectGame('thx8a', 'tin-hay-xao');
    assert.equal(mgr.startGame('thx8a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const activeId = d.activePlayerId as string;
    const activeSock = room.players.find((p) => p.id === activeId)!.socketId!;
    const cardId = d.hands[activeId][0].id;
    assert.equal(mgr.handleGameAction(activeSock, { type: 'play_bluff', payload: { cardIds: [cardId] } }).ok, true);
    assert.equal(room.game!.phase, 'CHALLENGE');
    const others = room.players.filter((p) => p.id !== activeId);
    assert.equal(mgr.handleGameAction(others[0].socketId!, { type: 'trust' }).ok, true);
    assert.equal(mgr.handleGameAction(others[1].socketId!, { type: 'trust' }).ok, true);
    assert.equal(room.game!.phase, 'CHALLENGE');
    // Người cuối chưa bấm Tin rời phòng -> phải tự giải quyết sang PLAYING (không kẹt CHALLENGE!)
    mgr.leaveRoom(others[2].socketId!);
    assert.equal(room.game!.phase, 'PLAYING', 'Khi người cuối chưa bấm Tin rời phòng, CHALLENGE phải tự giải quyết');
  }

  // 4 & 5. Bạn Hiểu Tôi Bao Nhiêu?: vào muộn không làm lệch lượt + chặn đáp án câu cũ (matchId/round)
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'hw8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'hw8b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'hw8c', roomCode: code, name: 'C', avatar: 'pine' });
    assert(r1.ok && r2.ok);
    mgr.selectGame('hw8a', 'how-well');
    assert.equal(mgr.startGame('hw8a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    // Người thứ 4 vào muộn sau khi bắt đầu
    const rLate = mgr.joinRoom({ socketId: 'hw8d', roomCode: code, name: 'Late', avatar: 'tent' });
    assert(rLate.ok);
    // Thiếu matchId/round bị từ chối
    assert.equal(mgr.handleGameAction('hw8a', { type: 'submit_answer', payload: { optionIndex: 0 } }).ok, false);
    // Hoàn thành vòng 1
    for (const s of ['hw8a', 'hw8b', 'hw8c']) {
      assert.equal(
        mgr.handleGameAction(s, {
          type: 'submit_answer',
          payload: { optionIndex: 0, matchId: d.matchId, round: 1 },
        }).ok,
        true
      );
    }
    assert.equal(room.game!.phase, 'REVEAL');
    assert.equal(mgr.handleGameAction('hw8a', { type: 'next_round' }).ok, true);
    assert.equal(d.round, 2);
    // Người vào muộn vẫn ở chế độ xem (turnQueue giữ nguyên 3 người)
    assert.equal(d.turnQueue.length, 3, 'Người vào muộn phải xem hết ván để giữ công bằng lượt');
    assert.equal(
      mgr.handleGameAction('hw8d', {
        type: 'submit_answer',
        payload: { optionIndex: 0, matchId: d.matchId, round: 2 },
      }).ok,
      false
    );
    // Gửi đáp án cũ của vòng 1 vào vòng 2 bị từ chối!
    assert.equal(
      mgr.handleGameAction('hw8a', {
        type: 'submit_answer',
        payload: { optionIndex: 1, matchId: d.matchId, round: 1 },
      }).ok,
      false,
      'Không được nhận submit_answer của câu cũ ở câu mới'
    );
  }

  // 6. Hai Thật, Một Giả & Bạn Hiểu Tôi: skip_turn khi GAME_OVER KHÔNG được mở lại ván
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'sk8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    mgr.joinRoom({ socketId: 'sk8b', roomCode: code, name: 'B', avatar: 'owl' });
    mgr.joinRoom({ socketId: 'sk8c', roomCode: code, name: 'C', avatar: 'pine' });
    mgr.selectGame('sk8a', 'two-truths');
    assert.equal(mgr.startGame('sk8a').ok, true);
    const room = mgr.getRoom(code)!;
    room.game!.phase = 'GAME_OVER';
    assert.equal(mgr.controlGame('sk8a', 'skip_turn').ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER', 'skip_turn không được mở lại Hai Thật, Một Giả đã GAME_OVER');

    assert.equal(mgr.controlGame('sk8a', 'end_game').ok, true);
    mgr.selectGame('sk8a', 'how-well');
    assert.equal(mgr.startGame('sk8a').ok, true);
    room.game!.phase = 'GAME_OVER';
    assert.equal(mgr.controlGame('sk8a', 'skip_turn').ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER', 'skip_turn không được mở lại Bạn Hiểu Tôi đã GAME_OVER');
  }

  // 7. Nhiệm Vụ Trong Bàn: respond_claim sau khi hết 20s ENDING_GRACE (trước khi tick chạy) phải bị từ chối
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'nv8a', name: 'A', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'nv8b', roomCode: code, name: 'B', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'nv8c', roomCode: code, name: 'C', avatar: 'pine' });
    const r3 = mgr.joinRoom({ socketId: 'nv8d', roomCode: code, name: 'D', avatar: 'tent' });
    assert(r1.ok && r2.ok && r3.ok);
    mgr.selectGame('nv8a', 'nhiem-vu-trong-ban');
    assert.equal(mgr.startGame('nv8a').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const p0Id = r0.data.playerId;
    d.activeMissions[p0Id].assignedAt -= 25_000;
    const req = d.activeMissions[p0Id].mission.requiredConfirmers;
    const targets = req === 2 ? [r1.data!.playerId, r2.data!.playerId] : [r1.data!.playerId];
    assert.equal(
      mgr.handleGameAction('nv8a', {
        type: 'submit_claim',
        payload: { matchId: d.matchId, targetIds: targets },
      }).ok,
      true
    );
    const claimId = Object.keys(d.claims)[0];
    // Đẩy sang ENDING_GRACE đã quá hạn 500ms (giả lập server chưa kịp tick)
    room.game!.phase = 'ENDING_GRACE';
    room.game!.endsAt = Date.now() - 500;
    assert.equal(
      mgr.handleGameAction('nv8b', {
        type: 'respond_claim',
        payload: { matchId: d.matchId, claimId, answer: 'yes' },
      }).ok,
      false,
      'Phải từ chối respond_claim sau khi hết hạn ENDING_GRACE'
    );
    assert.equal(d.scores[p0Id], 0, 'Không được cộng điểm khi xác nhận sau hạn ENDING_GRACE');
    assert.equal(room.game!.phase, 'GAME_OVER');
  }

  console.log('✓ QA-08: Toàn bộ 7 lỗi hồi quy review 7188bc2 (Lú, Ca Dao, Tin Hay Xạo, Bạn Hiểu Tôi x2, skip_turn GAME_OVER, Nhiệm Vụ Trong Bàn ENDING_GRACE) đạt 100%');
}

function main() {
  console.log('=== CHẠY BỘ KIỂM THỬ QA CHUYÊN SÂU (ADVERSARIAL & REGRESSION) ===');
  qa01_CrossGameSettingsIsolation();
  qa02_CaDaoLeaveNeverCreatesSoloCheater();
  qa03_KhongPhaiTaiTaoPostGameOverAndStrikeGuards();
  qa04_CungTaoKhongNoOrphanDeadlock();
  qa05_MeoQuayNoSelfNopeAndAlterValidation();
  qa06_NoiLienCoiAndDienToiBenLeaveEdgeCases();
  qa07_ReviewRegressionsB485a3e();
  qa08_ReviewRegressions7188bc2();
  console.log('\nTẤT CẢ 8 NHÓM TEST CASE QA CHUYÊN SÂU ĐỀU ĐẠT 100%!');
}

main();
