import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { RoomManager } from './roomManager.js';

const SERVER_URL = process.env.TEST_SERVER_URL ?? 'http://localhost:3101';

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, { transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck(socket: Socket, event: string, payload?: unknown): Promise<{ ok: boolean; code?: string; data?: any }> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: any) => resolve(res));
    } else {
      socket.emit(event, payload, (res: any) => resolve(res));
    }
  });
}

function runRoomManagerTests() {
  console.log('1. Kiểm thử Unit Edge-Case (P1/P2) trên RoomManager...');
  const rm = new RoomManager();

  // Trùng tên + Giới hạn 12 người + 24 nhiệm vụ KHÔNG TRÙNG
  const c1 = rm.createRoom({ socketId: 's1', name: 'Minh Anh', avatar: 'fox' });
  assert.equal(c1.ok, true);
  if (!c1.ok) return;
  const code = c1.data!.roomCode;

  assert.equal(rm.joinRoom({ socketId: 's2', roomCode: code, name: 'Minh Anh', avatar: 'owl' }).ok, true);
  assert.equal(rm.joinRoom({ socketId: 's3', roomCode: code, name: 'minh anh', avatar: 'lantern' }).ok, true);
  const room = rm.getRoom(code)!;
  assert.deepEqual(
    room.players.map((p) => p.name),
    ['Minh Anh', 'Minh Anh (2)', 'minh anh (3)']
  );

  for (let i = 4; i <= 12; i++) {
    assert.equal(rm.joinRoom({ socketId: `s${i}`, roomCode: code, name: `Bạn ${i}`, avatar: 'pine' }).ok, true);
  }
  const j13 = rm.joinRoom({ socketId: 's13', roomCode: code, name: 'Người 13', avatar: 'tent' });
  assert.equal(j13.ok, false);
  if (!j13.ok) assert.equal(j13.code, 'ROOM_FULL');

  // P2: 12 người chơi Nhiệm vụ chuyến đi -> 24 nhiệm vụ hoàn toàn khác nhau
  assert.equal(rm.selectGame('s1', 'trip-missions').ok, true);
  assert.equal(rm.startGame('s1').ok, true);
  // P1: Không cho bắt đầu lại khi ván đang chạy
  const doubleStart = rm.startGame('s1');
  assert.equal(doubleStart.ok, false);
  if (!doubleStart.ok) assert.equal(doubleStart.code, 'INVALID_PHASE');

  const allMissionTexts = room.players.flatMap((p) => {
    const snap = rm.buildClientSnapshot(room, p.id);
    return (snap.game!.private.myMissions as Array<{ text: string }>).map((m) => m.text);
  });
  assert.equal(allMissionTexts.length, 24);
  assert.equal(new Set(allMissionTexts).size, 24, 'Phòng 12 người phải có 24 nhiệm vụ không trùng');
  console.log('✓ P1/P2: Trùng tên, giới hạn 12 người, chặn double-start, 24 nhiệm vụ không trùng');

  // P1: Tự chuyển chủ phòng sau 90 giây mất mạng
  const prevHostId = room.hostId;
  rm.handleDisconnect('s1');
  assert.equal(rm.tick(Date.now() + 30_000).length, 0);
  assert.equal(rm.tick(Date.now() + 95_000).length, 1);
  assert.notEqual(room.hostId, prevHostId);
  console.log('✓ P1: Tự chuyển chủ phòng sau 90 giây mất kết nối');

  // P1: Hết giờ Mật mã đồng đội -> từ chối cộng điểm ngay cả trước khi tick() chạy
  const rm2 = new RoomManager();
  const c2 = rm2.createRoom({ socketId: 'a1', name: 'An', avatar: 'fox' });
  assert.equal(c2.ok, true);
  if (!c2.ok) return;
  const code2 = c2.data!.roomCode;
  rm2.joinRoom({ socketId: 'a2', roomCode: code2, name: 'Bình', avatar: 'owl' });
  rm2.joinRoom({ socketId: 'a3', roomCode: code2, name: 'Chi', avatar: 'lantern' });
  rm2.joinRoom({ socketId: 'a4', roomCode: code2, name: 'Dũng', avatar: 'teapot' });

  rm2.selectGame('a1', 'team-cipher');
  assert.equal(rm2.startGame('a1').ok, true);
  assert.equal(rm2.handleGameAction('a1', { type: 'begin_turns' }).ok, true);
  const room2 = rm2.getRoom(code2)!;
  const describerId = rm2.buildClientSnapshot(room2, c2.data!.playerId).game!.public.describerId as string;
  const describerSocket = room2.players.find((p) => p.id === describerId)!.socketId!;
  assert.equal(rm2.handleGameAction(describerSocket, { type: 'start_turn' }).ok, true);
  // Ép quá hạn đồng hồ
  room2.game!.endsAt = Date.now() - 1000;
  const lateScore = rm2.handleGameAction(describerSocket, { type: 'word_correct' });
  assert.equal(lateScore.ok, false);
  if (!lateScore.ok) assert.equal(lateScore.code, 'PHASE_CHANGED');
  assert.equal(room2.game!.phase, 'TURN_SUMMARY');
  console.log('✓ P1: Từ chối cộng điểm Mật mã đồng đội sau khi quá hạn 60s');

  // P1: Nhân vật chính Bạn hiểu tôi bao nhiêu? rời phòng giữa vòng -> đổi nhân vật chính, không kẹt
  rm2.controlGame('a1', 'end_game');
  rm2.selectGame('a1', 'how-well');
  assert.equal(rm2.startGame('a1').ok, true);
  const spotBefore = rm2.buildClientSnapshot(room2, c2.data!.playerId).game!.public.spotlightId as string;
  const spotSocket = room2.players.find((p) => p.id === spotBefore)!.socketId!;
  rm2.leaveRoom(spotSocket);
  const remainingSocket = room2.players[0].socketId!;
  const spotAfter = rm2.buildClientSnapshot(room2, room2.players[0].id).game!.public.spotlightId as string;
  assert.notEqual(spotAfter, spotBefore, 'Nhân vật chính phải chuyển sang người còn trong phòng');
  // Mọi người còn lại chọn đáp án -> mở kết quả thành công
  for (const p of room2.players) {
    assert.equal(
      rm2.handleGameAction(p.socketId!, { type: 'submit_answer', payload: { optionIndex: 0 } }).ok,
      true
    );
  }
  assert.equal(room2.game?.phase, 'REVEAL');
  console.log('✓ P1: Nhân vật chính rời phòng trong Bạn hiểu tôi bao nhiêu? không gây kẹt vòng');

  // P2: Hai thật, một giả từ chối lieIndex: 0.5
  rm2.controlGame(remainingSocket, 'end_game');
  rm2.selectGame(remainingSocket, 'two-truths');
  assert.equal(rm2.startGame(remainingSocket).ok, true);
  const storytellerId = rm2.buildClientSnapshot(room2, room2.players[0].id).game!.public.storytellerId as string;
  const storySock = room2.players.find((p) => p.id === storytellerId)!.socketId!;
  const badLie = rm2.handleGameAction(storySock, {
    type: 'submit_statements',
    payload: { statements: ['A', 'B', 'C'], lieIndex: 0.5 },
  });
  assert.equal(badLie.ok, false);
  if (!badLie.ok) assert.equal(badLie.code, 'INVALID_INPUT');
  console.log('✓ P2: Hai thật, một giả chặn lieIndex: 0.5');

  // P2: Giữ đúng tầng trong Chuyện chưa từng kể & đúng mức trong Thật hay Thách
  rm2.controlGame(remainingSocket, 'end_game');
  rm2.selectGame(remainingSocket, 'untold-stories');
  assert.equal(rm2.startGame(remainingSocket).ok, true);
  for (let i = 0; i < 8; i++) {
    assert.equal(rm2.handleGameAction(remainingSocket, { type: 'skip_card' }).ok, true);
    const card = rm2.buildClientSnapshot(room2, room2.players[0].id).game!.public.currentCard as { layer: number };
    assert.equal(card.layer, 1, 'Đổi bài nhiều lần vẫn phải giữ đúng Tầng 1');
  }
  console.log('✓ P2: Chuyện chưa từng kể giữ đúng Tầng 1 dù đổi bài vượt số thẻ');
}

async function runLiveSocketP0Tests() {
  console.log('2. Kiểm thử P0/P1 trực tiếp qua Socket.IO thật (chống crash & chuyển phòng)...');
  const s1 = await connectClient();
  const s2 = await connectClient();
  try {
    // P0: Gửi sai kiểu dữ liệu (name: 42, null, password: 123) -> server KHÔNG sập
    const rNum = await emitAck(s1, 'room:create', { name: 42 });
    assert.equal(rNum.ok, false);
    assert.equal(rNum.code, 'INVALID_INPUT');

    const rNull = await emitAck(s1, 'room:create', null);
    assert.equal(rNull.ok, false);
    assert.equal(rNull.code, 'INVALID_INPUT');

    // Tạo phòng A hợp lệ -> kiểm tra server vẫn sống hoàn toàn
    const rA = await emitAck(s1, 'room:create', { name: 'Minh Anh', avatar: 'fox' });
    assert.equal(rA.ok, true);
    const codeA = rA.data.roomCode;

    // P1: Chọn mã trò không tồn tại & cấu hình sai -> bị chặn INVALID_INPUT
    const badGame = await emitAck(s1, 'room:select_game', { gameId: 'khong-ton-tai' });
    assert.equal(badGame.ok, false);
    assert.equal(badGame.code, 'INVALID_INPUT');

    const badCfg = await emitAck(s1, 'room:select_game', {
      gameId: 'truth-or-dare',
      todConfig: { timerSeconds: 999 },
    });
    assert.equal(badCfg.ok, false);
    assert.equal(badCfg.code, 'INVALID_INPUT');

    // P1: s2 vào phòng A, sau đó dùng chính socket s2 tạo phòng B -> tự rời phòng A, không để lại người ảo
    assert.equal((await emitAck(s2, 'room:join', { roomCode: codeA, name: 'Quốc Bảo', avatar: 'owl' })).ok, true);
    const rB = await emitAck(s2, 'room:create', { name: 'Quốc Bảo', avatar: 'owl' });
    assert.equal(rB.ok, true);
    assert.notEqual(rB.data.roomCode, codeA);
    // Phòng A giờ chỉ còn 1 người (s1) nên bắt đầu Thật hay Thách phải báo NOT_ENOUGH_PLAYERS
    const startA = await emitAck(s1, 'room:start');
    assert.equal(startA.ok, false);
    assert.equal(startA.code, 'NOT_ENOUGH_PLAYERS');
    console.log('✓ P0/P1 Socket: Chặn name:42/null, chặn gameId/config sai, tự rời phòng cũ khi tạo phòng mới');
  } finally {
    s1.disconnect();
    s2.disconnect();
  }
}

async function main() {
  runRoomManagerTests();
  await runLiveSocketP0Tests();
  console.log('\nTẤT CẢ KIỂM THỬ P0/P1/P2 ĐỀU ĐẠT!');
}

main().catch((err) => {
  console.error('Lỗi kiểm thử P0/P1/P2:', err);
  process.exit(1);
});
