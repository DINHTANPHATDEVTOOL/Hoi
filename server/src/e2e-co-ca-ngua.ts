import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';
import {
  getLegalMoves,
  type CaNguaData,
} from './coCaNguaGame.js';
import type { GenericGameInternalState } from './types.js';

process.env.TEST_ALLOW_RIGGED_ROLL = '1';

function act(mgr: RoomManager, sock: string, type: string, payload?: Record<string, any>) {
  return mgr.handleGameAction(sock, { type, payload, actionId: payload?.actionId });
}

function createCaNguaRoom(mgr: RoomManager, prefix: string, count: number) {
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
  assert.equal(mgr.selectGame(socks[0], 'co-ca-ngua').ok, true);
  assert.equal(mgr.startGame(socks[0]).ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as GenericGameInternalState).data as unknown as CaNguaData;
  return { code, room, d, ids, socks };
}

function runCaNguaTests() {
  const mgr = new RoomManager();
  const { room, d } = createCaNguaRoom(mgr, 'cn_', 2);
  // 2 người ngồi 2 góc đối diện: red (0) & yellow (28)
  assert.deepEqual(
    d.seats.map((s) => s.color),
    ['red', 'yellow']
  );

  const p0Id = d.seats[0].playerId;
  const sockOf = (pid: string) => room.players.find((p) => p.id === pid)!.socketId!;

  // 1) Xuất quân bằng 1 và 6; không xuất được bằng 4; không dùng lại xúc xắc sau khi xuất
  d.activeSeatIndex = 0;
  assert.equal(getLegalMoves(d, p0Id, 4).length, 0, 'Ra 4 khi cả 4 ngựa ở bãi -> không có nước đi');
  assert.equal(getLegalMoves(d, p0Id, 1).length, 4, 'Ra 1 được xuất 1 trong 4 ngựa');
  assert.equal(getLegalMoves(d, p0Id, 6).length, 4, 'Ra 6 được xuất 1 trong 4 ngựa');

  assert.equal(
    act(mgr, sockOf(p0Id), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testRoll: 1 }).ok,
    true
  );
  const rollId1 = d.rollId!;
  const deployMove = d.legalMoves[0];
  assert.equal(deployMove.kind, 'deploy');
  assert.deepEqual(deployMove.destination, { zone: 'track', progress: 0 });
  assert.equal(
    act(mgr, sockOf(p0Id), 'choose_move', {
      matchId: d.matchId,
      turnId: d.turnId,
      rollId: rollId1,
      legalMoveId: deployMove.id,
    }).ok,
    true
  );
  // Sau khi xuất bằng 1 -> đã sang lượt người tiếp theo (không đi tiếp bằng con 1 vừa tung)
  assert.equal(d.activeSeatIndex, 1);
  // Nước đi của lần tung trước bị từ chối
  assert.equal(
    act(mgr, sockOf(p0Id), 'choose_move', {
      matchId: d.matchId,
      turnId: d.turnId,
      rollId: rollId1,
      legalMoveId: deployMove.id,
    }).ok,
    false
  );

  // 2) Xuất bị chặn bởi quân mình; xuất đá quân đối phương
  const red1 = d.horses.find((h) => h.id === 'red-1')!;
  const yel1 = d.horses.find((h) => h.id === 'yellow-1')!;
  red1.pos = { zone: 'track', progress: 0 };
  const movesWithOwnStart = getLegalMoves(d, p0Id, 6);
  assert.equal(
    movesWithOwnStart.some((m) => m.kind === 'deploy'),
    false,
    'Ô xuất phát có quân mình -> không được xuất chồng'
  );
  // Đặt quân vàng tại ô xuất phát của đỏ (tile 0 => yellow progress = 28)
  red1.pos = { zone: 'yard' };
  yel1.pos = { zone: 'track', progress: 28 };
  const deployKickMoves = getLegalMoves(d, p0Id, 6);
  assert.equal(deployKickMoves[0].capturedHorseId, 'yellow-1', 'Xuất quân tại ô có đối thủ phải đá đối thủ');

  // 3) Đi đúng bước, không vượt quân trung gian, đá đúng khoảng cách, không đứng chồng quân mình
  red1.pos = { zone: 'track', progress: 2 };
  yel1.pos = { zone: 'track', progress: 34 }; // physical tile = (28+34)%56 = 6 -> cách red1 đúng 4 ô!
  assert.equal(
    getLegalMoves(d, p0Id, 4).find((m) => m.horseId === 'red-1')?.capturedHorseId,
    'yellow-1',
    'Đối thủ cách 4 ô, ra 4 -> đá được'
  );
  assert.equal(
    getLegalMoves(d, p0Id, 5).find((m) => m.horseId === 'red-1'),
    undefined,
    'Đối thủ cách 4 ô, ra 5 -> bị cản, không nhảy qua'
  );
  assert.deepEqual(
    getLegalMoves(d, p0Id, 3).find((m) => m.horseId === 'red-1')?.destination,
    { zone: 'track', progress: 5 },
    'Đối thủ cách 4 ô, ra 3 -> đi 3 ô dừng trước đối thủ'
  );
  const red2 = d.horses.find((h) => h.id === 'red-2')!;
  red2.pos = { zone: 'track', progress: 6 }; // quân mình cách 4 ô
  yel1.pos = { zone: 'yard' };
  assert.equal(
    getLegalMoves(d, p0Id, 4).find((m) => m.horseId === 'red-1'),
    undefined,
    'Quân mình cách 4 ô -> không đứng chồng'
  );
  assert.equal(
    getLegalMoves(d, p0Id, 5).find((m) => m.horseId === 'red-1'),
    undefined,
    'Quân mình ở ô trung gian -> không vượt qua'
  );

  // 4) Đến đúng cửa (progress = 55), không vượt cửa; từ cửa vào bậc n; từ bậc k chỉ lên k+1; khóa 6-5-4-3
  red2.pos = { zone: 'yard' };
  red1.pos = { zone: 'track', progress: 52 }; // cách cửa 3 bước
  assert.deepEqual(
    getLegalMoves(d, p0Id, 3).find((m) => m.horseId === 'red-1')?.destination,
    { zone: 'track', progress: 55 }
  );
  assert.equal(
    getLegalMoves(d, p0Id, 5).find((m) => m.horseId === 'red-1'),
    undefined,
    'Cách cửa 3 bước, ra 5 -> không vượt cửa'
  );

  // Đứng cửa (55) -> ra 6 vào bậc 6 và khóa finished!
  red1.pos = { zone: 'track', progress: 55 };
  const enter6 = getLegalMoves(d, p0Id, 6).find((m) => m.horseId === 'red-1')!;
  assert.equal(enter6.kind, 'enter_home');
  assert.equal(enter6.willFinish, true);
  assert.deepEqual(enter6.destination, { zone: 'finished', rank: 6 });

  // Khóa red1 ở 6, đưa red2 vào bậc 2 -> chỉ ra 3 mới lên 3, không nhảy thẳng lên 5 hay 6
  red1.pos = { zone: 'finished', rank: 6 };
  red2.pos = { zone: 'home', rank: 2 };
  assert.equal(getLegalMoves(d, p0Id, 1).find((m) => m.horseId === 'red-2'), undefined);
  assert.equal(getLegalMoves(d, p0Id, 4).find((m) => m.horseId === 'red-2'), undefined);
  assert.deepEqual(
    getLegalMoves(d, p0Id, 3).find((m) => m.horseId === 'red-2')?.destination,
    { zone: 'home', rank: 3 }
  );
  // Bậc 4 ra 5 -> lên 5 & khóa đích (vì red1 đã khóa 6 nên targetHomeRank = 5!)
  red2.pos = { zone: 'home', rank: 4 };
  const climb5 = getLegalMoves(d, p0Id, 5).find((m) => m.horseId === 'red-2')!;
  assert.equal(climb5.willFinish, true);
  assert.deepEqual(climb5.destination, { zone: 'finished', rank: 5 });

  // 5) Ra 6 nhưng không có nước hợp lệ -> vẫn được tung tiếp!
  d.activeSeatIndex = 0;
  room.game!.phase = 'AWAIT_ROLL';
  red1.pos = { zone: 'finished', rank: 6 };
  red2.pos = { zone: 'finished', rank: 5 };
  d.horses.find((h) => h.id === 'red-3')!.pos = { zone: 'finished', rank: 4 };
  d.horses.find((h) => h.id === 'red-4')!.pos = { zone: 'track', progress: 55 }; // đứng cửa, targetHomeRank=3 -> ra 6 không đi được
  assert.equal(
    act(mgr, sockOf(p0Id), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testRoll: 6 }).ok,
    true
  );
  assert.equal(d.activeSeatIndex, 0, 'Ra 6 không có nước vẫn được giữ lượt tung tiếp');
  assert.equal(room.game!.phase, 'AWAIT_ROLL');

  // 6) Đưa ngựa cuối vào bậc 3 -> thắng 2 người (GAME_OVER)
  assert.equal(
    act(mgr, sockOf(p0Id), 'roll_dice', { matchId: d.matchId, turnId: d.turnId, testRoll: 3 }).ok,
    true
  );
  const winMove = d.legalMoves.find((m) => m.horseId === 'red-4')!;
  assert.equal(winMove.willFinish, true);
  assert.equal(
    act(mgr, sockOf(p0Id), 'choose_move', {
      matchId: d.matchId,
      turnId: d.turnId,
      rollId: d.rollId,
      legalMoveId: winMove.id,
    }).ok,
    true
  );
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.finishOrder[0], p0Id);

  // 7) 3 người chơi phân hạng: người về nhất được bỏ qua lượt
  const r3 = createCaNguaRoom(mgr, 'cn3_', 3);
  const firstId = r3.d.seats[0].playerId;
  r3.d.activeSeatIndex = 0;
  const fHorses = r3.d.horses.filter((h) => h.ownerId === firstId);
  fHorses[0].pos = { zone: 'finished', rank: 6 };
  fHorses[1].pos = { zone: 'finished', rank: 5 };
  fHorses[2].pos = { zone: 'finished', rank: 4 };
  fHorses[3].pos = { zone: 'track', progress: 55 };
  const sFirst = r3.room.players.find((p) => p.id === firstId)!.socketId!;
  assert.equal(
    act(mgr, sFirst, 'roll_dice', { matchId: r3.d.matchId, turnId: r3.d.turnId, testRoll: 3 }).ok,
    true
  );
  assert.equal(
    act(mgr, sFirst, 'choose_move', {
      matchId: r3.d.matchId,
      turnId: r3.d.turnId,
      rollId: r3.d.rollId,
      legalMoveId: r3.d.legalMoves[0].id,
    }).ok,
    true
  );
  assert.equal(r3.room.game!.phase, 'AWAIT_ROLL', '3 người phân hạng -> chưa kết thúc, tiếp tục giữa 2 người còn lại');
  assert.equal(r3.d.finishOrder[0], firstId);
  assert.notEqual(r3.d.seats[r3.d.activeSeatIndex].playerId, firstId, 'Người về nhất phải được bỏ qua lượt');

  // 8) 5 người trong phòng -> 4 người ngồi bàn, người thứ 5 ngồi xem
  const r5 = createCaNguaRoom(mgr, 'cn5_', 5);
  assert.equal(r5.d.seats.length, 4);
  assert.equal(r5.room.players.filter((p) => p.participating).length, 4);
  assert.equal(r5.room.players.filter((p) => !p.participating).length, 1);

  console.log('✓ #30 Cờ Cá Ngựa — Ngựa Về Hội: đủ 18 tiêu chí luật 56 ô, xuất 1/6, cản, đá, cửa chuồng, xếp 6-5-4-3, phân hạng & chống thao tác cũ!');
}

runCaNguaTests();
