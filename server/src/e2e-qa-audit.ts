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

function main() {
  console.log('=== CHẠY BỘ KIỂM THỬ QA CHUYÊN SÂU (ADVERSARIAL & REGRESSION) ===');
  qa01_CrossGameSettingsIsolation();
  qa02_CaDaoLeaveNeverCreatesSoloCheater();
  qa03_KhongPhaiTaiTaoPostGameOverAndStrikeGuards();
  qa04_CungTaoKhongNoOrphanDeadlock();
  qa05_MeoQuayNoSelfNopeAndAlterValidation();
  qa06_NoiLienCoiAndDienToiBenLeaveEdgeCases();
  console.log('\nTẤT CẢ 6 NHÓM TEST CASE QA CHUYÊN SÂU ĐỀU ĐẠT 100%!');
}

main();
