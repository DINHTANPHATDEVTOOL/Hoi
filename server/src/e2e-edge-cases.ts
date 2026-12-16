import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { RoomManager } from './roomManager.js';
import { FileRoomStore } from './persistence.js';
import {
  canBeatTienLen,
  evaluateTienLenCombo,
  evaluateXiDachHand,
  type PlayingCard,
} from './cardGames.js';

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

  // P2: Chuyện chưa từng kể giữ đúng Tầng 1 dù đổi bài vượt số thẻ
  rm2.controlGame(remainingSocket, 'end_game');
  rm2.selectGame(remainingSocket, 'untold-stories');
  assert.equal(rm2.startGame(remainingSocket).ok, true);
  for (let i = 0; i < 8; i++) {
    assert.equal(rm2.handleGameAction(remainingSocket, { type: 'skip_card' }).ok, true);
    const card = rm2.buildClientSnapshot(room2, room2.players[0].id).game!.public.currentCard as { layer: number };
    assert.equal(card.layer, 1, 'Đổi bài nhiều lần vẫn phải giữ đúng Tầng 1');
  }
  console.log('✓ P2: Chuyện chưa từng kể giữ đúng Tầng 1 dù đổi bài vượt số thẻ');

  // P1: Người đứng TRƯỚC nhân vật chính rời phòng -> KHÔNG làm lệch sang người khác
  const rm3 = new RoomManager();
  const c3 = rm3.createRoom({ socketId: 'q1', name: 'An', avatar: 'fox' });
  assert.equal(c3.ok, true);
  if (!c3.ok) return;
  const code3 = c3.data!.roomCode;
  const q2 = rm3.joinRoom({ socketId: 'q2', roomCode: code3, name: 'Bình', avatar: 'owl' });
  rm3.joinRoom({ socketId: 'q3', roomCode: code3, name: 'Chi', avatar: 'lantern' });
  rm3.joinRoom({ socketId: 'q4', roomCode: code3, name: 'Dũng', avatar: 'teapot' });
  assert.equal(q2.ok, true);
  if (!q2.ok) return;
  const binhId = q2.data!.playerId;
  rm3.selectGame('q1', 'how-well');
  assert.equal(rm3.startGame('q1').ok, true);
  // Chơi hết vòng 1 để sang vòng 2 (spotlight là Bình ở index 1)
  for (const s of ['q1', 'q2', 'q3', 'q4']) {
    rm3.handleGameAction(s, { type: 'submit_answer', payload: { optionIndex: 0 } });
  }
  rm3.handleGameAction('q1', { type: 'next_round' });
  const room3 = rm3.getRoom(code3)!;
  assert.equal(rm3.buildClientSnapshot(room3, binhId).game!.public.spotlightId, binhId);
  // An (index 0, đứng trước Bình) rời phòng -> Bình VẪN phải là nhân vật chính!
  rm3.leaveRoom('q1');
  assert.equal(
    rm3.buildClientSnapshot(room3, binhId).game!.public.spotlightId,
    binhId,
    'Người đứng trước rời phòng không được làm lệch nhân vật chính'
  );
  console.log('✓ P1: Người đứng trước rời phòng giữ đúng người giữ lượt (không lệch index)');

  // P1: Người kể Hai thật một giả mất mạng -> chủ mới dùng skip_turn để tiếp tục không bị kẹt
  rm3.controlGame('q2', 'end_game');
  rm3.selectGame('q2', 'two-truths');
  assert.equal(rm3.startGame('q2').ok, true);
  const stBefore = rm3.buildClientSnapshot(room3, binhId).game!.public.storytellerId as string;
  const stSock = room3.players.find((p) => p.id === stBefore)!.socketId!;
  rm3.handleDisconnect(stSock);
  rm3.tick(Date.now() + 95_000); // Tự chuyển chủ nếu người kể là chủ
  const currentHostSock = room3.players.find((p) => p.id === room3.hostId)!.socketId!;
  assert.equal(rm3.controlGame(currentHostSock, 'skip_turn').ok, true);
  const stAfter = rm3.buildClientSnapshot(room3, room3.hostId).game!.public.storytellerId as string;
  assert.notEqual(stAfter, stBefore, 'skip_turn phải chuyển người kể sang người còn online');
  console.log('✓ P1: Người kể mất mạng -> chủ phòng bỏ qua lượt giúp trò tiếp tục không kẹt');

  // P1: Phòng Nhiệm vụ chuyến đi còn người online KHÔNG bị xóa sau 121 phút
  assert.ok(rm.getRoom(code), 'Phòng Nhiệm vụ chuyến đi phải tồn tại');
  rm.tick(Date.now() + 121 * 60_000);
  assert.ok(rm.getRoom(code), 'Phòng Nhiệm vụ chuyến đi còn người online không được bị xóa sau 121 phút');
  console.log('✓ P1: Phòng Nhiệm vụ chuyến đi còn người online không bị xóa sau 121 phút');

  // P2: Thật hay Thách thực thi hết giờ (cả khi gửi thao tác trễ và trong tick())
  const rm4 = new RoomManager();
  const c4 = rm4.createRoom({ socketId: 't1', name: 'Lan', avatar: 'fox' });
  assert.equal(c4.ok, true);
  if (!c4.ok) return;
  const code4 = c4.data!.roomCode;
  const t2 = rm4.joinRoom({ socketId: 't2', roomCode: code4, name: 'Mai', avatar: 'owl' });
  rm4.joinRoom({ socketId: 't3', roomCode: code4, name: 'Nga', avatar: 'lantern' });
  rm4.joinRoom({ socketId: 't4', roomCode: code4, name: 'Oanh', avatar: 'teapot' });
  assert.equal(t2.ok, true);
  if (!t2.ok) return;
  const maiId = t2.data!.playerId;
  assert.equal(rm4.startGame('t1').ok, true);
  const room4 = rm4.getRoom(code4)!;
  // P2: Hàng đợi Lan(t1) -> Mai(t2) -> Nga(t3) -> Oanh(t4): Lan đang giữ lượt rời phòng -> lượt phải sang Mai (không bỏ qua sang Nga!)
  rm4.leaveRoom('t1');
  assert.equal(
    rm4.buildClientSnapshot(room4, maiId).game!.public.activePlayerId,
    maiId,
    'Khi người ở index 0 rời phòng, lượt phải chuyển đúng sang người thứ 2 (Mai)'
  );
  room4.game!.endsAt = Date.now() - 1000;
  const lateTod = rm4.handleGameAction('t2', { type: 'choose_mode', payload: { mode: 'truth' } });
  assert.equal(lateTod.ok, false);
  if (!lateTod.ok) assert.equal(lateTod.code, 'PHASE_CHANGED');
  assert.equal(room4.game!.phase, 'ROUND_SUMMARY');
  console.log('✓ P2: Thật hay Thách không bỏ qua người kế tiếp khi A rời phòng + thực thi hết giờ');

  // P1: Mật mã đồng đội 6 người, lượt 3: đồng đội đứng TRƯỚC người diễn tả rời phòng -> KHÔNG đổi người diễn tả & từ bí mật!
  const rm5 = new RoomManager();
  const c5 = rm5.createRoom({ socketId: 'm1', name: 'P1', avatar: 'fox' });
  assert.equal(c5.ok, true);
  if (!c5.ok) return;
  const code5 = c5.data!.roomCode;
  for (let i = 2; i <= 6; i++) {
    rm5.joinRoom({ socketId: `m${i}`, roomCode: code5, name: `P${i}`, avatar: 'owl' });
  }
  rm5.selectGame('m1', 'team-cipher');
  assert.equal(rm5.startGame('m1').ok, true);
  assert.equal(rm5.handleGameAction('m1', { type: 'begin_turns' }).ok, true);
  const room5 = rm5.getRoom(code5)!;
  // Đi qua lượt 1 và lượt 2 để sang lượt 3 (đội A có describerIdxA = 1, tức người thứ 2 trong teamA!)
  for (let turn = 1; turn <= 2; turn++) {
    const dId = rm5.buildClientSnapshot(room5, c5.data!.playerId).game!.public.describerId as string;
    const dSock = room5.players.find((p) => p.id === dId)!.socketId!;
    assert.equal(rm5.handleGameAction(dSock, { type: 'start_turn' }).ok, true);
    assert.equal(rm5.handleGameAction(dSock, { type: 'end_turn' }).ok, true);
    assert.equal(rm5.handleGameAction('m1', { type: 'next_team_turn' }).ok, true);
  }
  const snapTurn3 = rm5.buildClientSnapshot(room5, c5.data!.playerId);
  const activeDescId = snapTurn3.game!.public.describerId as string;
  const activeDescSock = room5.players.find((p) => p.id === activeDescId)!.socketId!;
  assert.equal(rm5.handleGameAction(activeDescSock, { type: 'start_turn' }).ok, true);
  const secretWordBefore = rm5.buildClientSnapshot(room5, activeDescId).game!.private.currentWord;
  // Tìm đồng đội đứng TRƯỚC người diễn tả trong teamA và cho rời phòng
  const teamA = snapTurn3.game!.public.teamA as string[];
  const beforeTeammateId = teamA[0];
  assert.notEqual(beforeTeammateId, activeDescId);
  const beforeSock = room5.players.find((p) => p.id === beforeTeammateId)!.socketId!;
  rm5.leaveRoom(beforeSock);
  const snapAfterLeave = rm5.buildClientSnapshot(room5, activeDescId);
  assert.equal(snapAfterLeave.game!.public.describerId, activeDescId, 'Người diễn tả phải giữ nguyên!');
  assert.deepEqual(snapAfterLeave.game!.private.currentWord, secretWordBefore, 'Từ bí mật phải giữ nguyên cho đúng người diễn tả!');
  console.log('✓ P1: Mật mã đồng đội giữ nguyên người diễn tả & từ bí mật khi đồng đội đứng trước rời phòng');

  // P2: Join lại chính phòng 1 người đang ở bằng cùng socket -> KHÔNG xóa phòng
  const rm6 = new RoomManager();
  const c6 = rm6.createRoom({ socketId: 'solo1', name: 'Độc Hành', avatar: 'fox' });
  assert.equal(c6.ok, true);
  if (!c6.ok) return;
  const soloCode = c6.data!.roomCode;
  const rejoinSame = rm6.joinRoom({ socketId: 'solo1', roomCode: soloCode, name: 'Độc Hành', avatar: 'fox' });
  assert.equal(rejoinSame.ok, true);
  assert.ok(rm6.getRoom(soloCode), 'Join lại chính phòng 1 người không được xóa phòng!');
  assert.equal(rm6.getRoom(soloCode)!.players.length, 1);
  console.log('✓ P2: Join lại chính phòng 1 người bằng cùng socket không làm mất phòng');

  // P2: Phòng 12 người Bạn hiểu tôi bao nhiêu? -> đủ 12 vòng để cả 12 người làm nhân vật chính
  const rm7 = new RoomManager();
  const c7 = rm7.createRoom({ socketId: 'hw1', name: 'N1', avatar: 'fox' });
  assert.equal(c7.ok, true);
  if (!c7.ok) return;
  const code7 = c7.data!.roomCode;
  for (let i = 2; i <= 12; i++) {
    rm7.joinRoom({ socketId: `hw${i}`, roomCode: code7, name: `N${i}`, avatar: 'owl' });
  }
  rm7.selectGame('hw1', 'how-well');
  assert.equal(rm7.startGame('hw1').ok, true);
  const snap7 = rm7.buildClientSnapshot(rm7.getRoom(code7)!, c7.data!.playerId);
  assert.equal(snap7.game!.public.totalRounds, 12, 'Phòng 12 người phải có đủ 12 vòng làm nhân vật chính');
  console.log('✓ P2: Bạn hiểu tôi bao nhiêu? phòng 12 người có đủ 12 vòng');

  // P2: Ai có khả năng nhất? — phiếu bầu cho người đã rời phòng bị hủy sạch
  const rm8 = new RoomManager();
  const c8 = rm8.createRoom({ socketId: 'ml1', name: 'A', avatar: 'fox' });
  assert.equal(c8.ok, true);
  if (!c8.ok) return;
  const code8 = c8.data!.roomCode;
  rm8.joinRoom({ socketId: 'ml2', roomCode: code8, name: 'B', avatar: 'owl' });
  rm8.joinRoom({ socketId: 'ml3', roomCode: code8, name: 'C', avatar: 'lantern' });
  const jD = rm8.joinRoom({ socketId: 'ml4', roomCode: code8, name: 'D', avatar: 'teapot' });
  assert.equal(jD.ok, true);
  if (!jD.ok) return;
  const idD = jD.data!.playerId;
  rm8.selectGame('ml1', 'most-likely');
  assert.equal(rm8.startGame('ml1').ok, true);
  rm8.handleGameAction('ml1', { type: 'vote', payload: { targetId: idD } });
  rm8.handleGameAction('ml2', { type: 'vote', payload: { targetId: idD } });
  rm8.leaveRoom('ml4'); // D rời phòng -> 2 phiếu bầu cho D phải bị hủy
  const snap8 = rm8.buildClientSnapshot(rm8.getRoom(code8)!, c8.data!.playerId);
  assert.equal((snap8.game!.public.votedPlayerIds as string[]).length, 0, 'Phiếu bầu cho người rời phòng phải bị hủy');
  console.log('✓ P2: Ai có khả năng nhất? hủy phiếu đã bầu cho người rời phòng');

  // P2: Người vào muộn giữa Nhiệm vụ chuyến đi (ACTIVE_TRIP) được cấp ngay 2 nhiệm vụ riêng
  rm8.controlGame('ml1', 'end_game');
  rm8.selectGame('ml1', 'trip-missions');
  assert.equal(rm8.startGame('ml1').ok, true);
  const lateTrip = rm8.joinRoom({ socketId: 'ml_late', roomCode: code8, name: 'Muộn', avatar: 'pine' });
  assert.equal(lateTrip.ok, true);
  if (!lateTrip.ok) return;
  const snapLateTrip = rm8.buildClientSnapshot(rm8.getRoom(code8)!, lateTrip.data!.playerId);
  assert.equal(snapLateTrip.game!.private.waitingNextRound, false);
  assert.equal((snapLateTrip.game!.private.myMissions as unknown[]).length, 2);
  console.log('✓ P2: Người vào muộn Nhiệm vụ chuyến đi nhận ngay 2 mật lệnh riêng');

  // P2: Hộp thư giấu tên — chỉ chủ phòng được chuyển thư, chỉ chủ phòng hoặc người nhận được bỏ qua
  rm8.controlGame('ml1', 'end_game');
  rm8.selectGame('ml1', 'anonymous-box');
  assert.equal(rm8.startGame('ml1').ok, true);
  rm8.handleGameAction('ml2', { type: 'submit_note', payload: { content: 'Thư gửi C', targetName: 'C' } });
  rm8.handleGameAction('ml1', { type: 'close_box' });
  const guestNext = rm8.handleGameAction('ml2', { type: 'next_note' });
  assert.equal(guestNext.ok, false);
  if (!guestNext.ok) assert.equal(guestNext.code, 'NOT_HOST');
  const wrongSkip = rm8.handleGameAction('ml2', { type: 'skip_note' });
  assert.equal(wrongSkip.ok, false);
  if (!wrongSkip.ok) assert.equal(wrongSkip.code, 'NOT_YOUR_TURN');
  const recipientSkip = rm8.handleGameAction('ml3', { type: 'skip_note' }); // C là người nhận -> được bỏ qua!
  assert.equal(recipientSkip.ok, true);
  console.log('✓ P2: Hộp thư giấu tên phân quyền chuyển thư (Chủ phòng) & bỏ qua (Chủ phòng / Người nhận)');

  // 11. Kiểm thử luật Tiến Lên Miền Nam (bộ hợp lệ, chặn, chặt Heo, sảnh không chứa 2)
  const c = (rank: PlayingCard['rank'], suit: PlayingCard['suit']): PlayingCard => ({
    id: `${rank}${suit}`,
    rank,
    suit,
  });
  const heoCo = evaluateTienLenCombo([c('2', 'H')])!;
  const doiHeo = evaluateTienLenCombo([c('2', 'S'), c('2', 'C')])!;
  const baDoiThong = evaluateTienLenCombo([
    c('3', 'S'), c('3', 'C'), c('4', 'S'), c('4', 'D'), c('5', 'C'), c('5', 'H'),
  ])!;
  const tuQuy = evaluateTienLenCombo([c('7', 'S'), c('7', 'C'), c('7', 'D'), c('7', 'H')])!;
  const sanhChuaHai = evaluateTienLenCombo([c('K', 'S'), c('A', 'C'), c('2', 'D')]);
  assert.equal(sanhChuaHai, null, 'Sảnh chứa lá 2 phải không hợp lệ');
  assert.equal(canBeatTienLen(heoCo, baDoiThong), true, '3 đôi thông chặt được Heo Cơ');
  assert.equal(canBeatTienLen(doiHeo, tuQuy), true, 'Tứ quý chặt được Đôi Heo');
  assert.equal(canBeatTienLen(baDoiThong, tuQuy), true, 'Tứ quý chặt được 3 đôi thông');
  console.log('✓ 11. Tiến Lên Miền Nam: kiểm tra bộ hợp lệ, sảnh cấm 2 và luật chặt Heo/Đôi Heo');

  // 12. Kiểm thử luật tính điểm Xì Dách (Xì Bàng, Xì Dách, Ngũ Linh, Quắc)
  assert.equal(evaluateXiDachHand([c('A', 'S'), c('A', 'H')]).category, 'xi_bang');
  assert.equal(evaluateXiDachHand([c('A', 'S'), c('K', 'H')]).category, 'xi_dach');
  assert.equal(
    evaluateXiDachHand([c('2', 'S'), c('3', 'C'), c('4', 'D'), c('5', 'H'), c('6', 'S')]).category,
    'ngu_linh'
  );
  assert.equal(
    evaluateXiDachHand([c('10', 'S'), c('K', 'C'), c('5', 'D')]).category,
    'bust'
  );
  console.log('✓ 12. Xì Dách: tính điểm chuẩn Xì Bàng, Xì Dách, Ngũ Linh và Quắc');

  // 13. Tiến Lên: người giữ lượt rời phòng -> chuyển đúng người kế tiếp tại oldIdx, xóa lastPlay của họ
  const tlMgr = new RoomManager();
  const tlC = tlMgr.createRoom({ socketId: 'tl1', name: 'An', avatar: 'fox' });
  assert.equal(tlC.ok, true);
  if (!tlC.ok || !tlC.data) throw new Error('fail');
  const tlCode = tlC.data.roomCode;
  const tlJ2 = tlMgr.joinRoom({ socketId: 'tl2', roomCode: tlCode, name: 'Bình', avatar: 'owl' });
  const tlJ3 = tlMgr.joinRoom({ socketId: 'tl3', roomCode: tlCode, name: 'Chi', avatar: 'pine' });
  assert.equal(tlJ2.ok && tlJ3.ok, true);
  tlMgr.setReady('tl2', true);
  tlMgr.setReady('tl3', true);
  tlMgr.selectGame('tl1', 'tien-len');
  assert.equal(tlMgr.startGame('tl1').ok, true);
  const tlRoom = tlMgr.getRoom(tlCode)!;
  const tlData = (tlRoom.game as any).data;
  const tlSeated: string[] = [...tlData.seatedIds];
  // Ép activePlayerId là người thứ 2 (index 1) -> khi họ rời phòng, lượt phải sang người thứ 3 (index 2), không nhảy về index 0!
  tlData.activePlayerId = tlSeated[1];
  const sockOfSecond = tlRoom.players.find((p) => p.id === tlSeated[1])!.socketId!;
  tlMgr.leaveRoom(sockOfSecond);
  assert.equal(tlData.activePlayerId, tlSeated[2], 'Khi người thứ 2 rời phòng Tiến Lên, lượt phải sang người thứ 3');
  console.log('✓ 11b. Tiến Lên: người giữ lượt rời phòng chuyển chính xác sang người kế tiếp');

  // 14. Xì Dách: người đứng trước rời phòng không làm lệch lượt + skip_turn ở DEALER_TURN mở xét bài
  const xdMgr = new RoomManager();
  const xdC = xdMgr.createRoom({ socketId: 'xd1', name: 'Cái', avatar: 'fox' });
  assert.equal(xdC.ok, true);
  if (!xdC.ok || !xdC.data) throw new Error('fail');
  const xdCode = xdC.data.roomCode;
  xdMgr.joinRoom({ socketId: 'xd2', roomCode: xdCode, name: 'Con1', avatar: 'owl' });
  xdMgr.joinRoom({ socketId: 'xd3', roomCode: xdCode, name: 'Con2', avatar: 'pine' });
  xdMgr.setReady('xd2', true);
  xdMgr.setReady('xd3', true);
  xdMgr.selectGame('xd1', 'xi-dach');
  assert.equal(xdMgr.startGame('xd1').ok, true);
  const xdRoom = xdMgr.getRoom(xdCode)!;
  const xdGame = xdRoom.game as any;
  const xdData = xdGame.data;
  // Ép sang PLAYERS_TURN với Con2 đang chơi, rồi Con1 (đứng trước) rời phòng -> activeTurnIndex phải vẫn trỏ vào Con2!
  xdGame.phase = 'PLAYERS_TURN';
  xdData.playerStatuses[xdData.playerIds[0]] = 'stood';
  xdData.playerStatuses[xdData.playerIds[1]] = 'playing';
  xdData.activeTurnIndex = 1;
  const con2Id = xdData.playerIds[1];
  xdMgr.leaveRoom('xd2');
  assert.equal(xdData.playerIds[xdData.activeTurnIndex], con2Id, 'Rời phòng trước người đang rút không được làm lệch lượt');
  // Chuyển sang DEALER_TURN và chủ phòng bấm skip_turn -> phải tự xét bài SETTLEMENT
  xdGame.phase = 'DEALER_TURN';
  assert.equal(xdMgr.controlGame('xd1', 'skip_turn').ok, true);
  assert.equal(xdGame.phase, 'SETTLEMENT', 'skip_turn trong DEALER_TURN phải tự động xét bài SETTLEMENT');
  // Nếu chỉ còn 1 người online, new_round phải bị chặn NOT_ENOUGH_PLAYERS
  xdMgr.handleDisconnect('xd3');
  const badNewRound = xdMgr.handleGameAction('xd1', { type: 'new_round' });
  assert.equal(badNewRound.ok, false);
  assert.equal(badNewRound.code, 'NOT_ENOUGH_PLAYERS');
  console.log('✓ 12b. Xì Dách: giữ đúng lượt khi rời phòng, skip_turn xét bài ở DEALER_TURN và chặn new_round < 2 người');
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

    // P1: Vào phòng mới SAI mật khẩu KHÔNG được làm mất phòng cũ!
    const s3 = await connectClient();
    const rPass = await emitAck(s3, 'room:create', { name: 'Chủ B', avatar: 'tent', password: 'secret' });
    assert.equal(rPass.ok, true);
    const codePass = rPass.data.roomCode;

    assert.equal((await emitAck(s2, 'room:join', { roomCode: codeA, name: 'Quốc Bảo', avatar: 'owl' })).ok, true);
    const failJoin = await emitAck(s2, 'room:join', {
      roomCode: codePass,
      name: 'Quốc Bảo',
      avatar: 'owl',
      password: 'wrong',
    });
    assert.equal(failJoin.ok, false);
    assert.equal(failJoin.code, 'WRONG_PASSWORD');
    // s2 VẪN ở phòng A -> s1 có thể bắt đầu Thật hay Thách (đủ 2 người)
    assert.equal((await emitAck(s1, 'room:ready', { ready: true })).ok, true);
    assert.equal((await emitAck(s2, 'room:ready', { ready: true })).ok, true);

    // Sau đó s2 tạo phòng B thành công -> lúc này mới rời phòng A
    const rB = await emitAck(s2, 'room:create', { name: 'Quốc Bảo', avatar: 'owl' });
    assert.equal(rB.ok, true);
    assert.notEqual(rB.data.roomCode, codeA);
    const startA = await emitAck(s1, 'room:start');
    assert.equal(startA.ok, false);
    assert.equal(startA.code, 'NOT_ENOUGH_PLAYERS');
    s3.disconnect();
    console.log('✓ P0/P1 Socket: Chặn name:42/null, vào phòng sai mật khẩu giữ nguyên phòng cũ, tạo phòng mới mới rời phòng cũ');
  } finally {
    s1.disconnect();
    s2.disconnect();
  }
}

async function runPersistenceRestartTest() {
  const tmpFile = path.join(os.tmpdir(), `hoi-persist-test-${Date.now()}.json`);
  const store = new FileRoomStore(tmpFile);
  try {
    const mgr1 = new RoomManager();
    const r1 = mgr1.createRoom({ socketId: 'p1', name: 'Minh Anh', avatar: 'fox' });
    assert.equal(r1.ok, true);
    if (!r1.ok || !r1.data) throw new Error('create failed');
    const code = r1.data.roomCode;
    const token1 = r1.data.sessionToken;

    const r2 = mgr1.joinRoom({ socketId: 'p2', roomCode: code, name: 'Quốc Bảo', avatar: 'owl' });
    assert.equal(r2.ok, true);
    if (!r2.ok || !r2.data) throw new Error('join failed');
    const token2 = r2.data.sessionToken;

    mgr1.setReady('p2', true);
    mgr1.selectGame('p1', 'tien-len');
    assert.equal(mgr1.startGame('p1').ok, true);

    // Lưu trạng thái xuống đĩa (mô phỏng trước khi server restart)
    await store.saveAll(mgr1.exportRoomsForStorage());

    // Tạo RoomManager hoàn toàn mới (mô phỏng server vừa khởi động lại)
    const mgr2 = new RoomManager();
    const loaded = await store.loadAll();
    const restoredCount = mgr2.restoreRoomsFromStorage(loaded);
    assert.equal(restoredCount, 1, 'Phải khôi phục đúng 1 phòng sau khi restart');

    // Hai người chơi kết nối lại bằng sessionToken cũ -> giữ nguyên ván Tiến Lên & 13 lá bài
    const rec1 = mgr2.reconnectRoom({ socketId: 'new-p1', roomCode: code, sessionToken: token1 });
    const rec2 = mgr2.reconnectRoom({ socketId: 'new-p2', roomCode: code, sessionToken: token2 });
    assert.equal(rec1.ok && rec2.ok, true);
    const snap1 = mgr2.buildClientSnapshot(mgr2.getRoom(code)!, r1.data.playerId);
    assert.equal(snap1.room.status, 'playing');
    assert.equal((snap1.game?.public as any)?.gameId, 'tien-len');
    assert.equal(((snap1.game?.private as any)?.myHand as unknown[]).length, 13);
    console.log('✓ Persistence: Lưu snapshot nguyên tử & khôi phục trọn vẹn phòng + ván Tiến Lên sau khi restart server');
  } finally {
    await fs.rm(tmpFile, { force: true });
  }
}

async function main() {
  runRoomManagerTests();
  await runPersistenceRestartTest();
  await runLiveSocketP0Tests();
  console.log('\nTẤT CẢ KIỂM THỬ P0/P1/P2 ĐỀU ĐẠT!');
}

main().catch((err) => {
  console.error('Lỗi kiểm thử P0/P1/P2:', err);
  process.exit(1);
});
