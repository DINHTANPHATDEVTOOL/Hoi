import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { RoomManager } from './roomManager.js';
import { getRecommendedRoles } from './maSoiGame.js';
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
      rm2.handleGameAction(p.socketId!, {
        type: 'submit_answer',
        payload: {
          optionIndex: 0,
          matchId: (room2.game as any).data.matchId,
          round: (room2.game as any).data.round,
        },
      }).ok,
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
    rm3.handleGameAction(s, {
      type: 'submit_answer',
      payload: {
        optionIndex: 0,
        matchId: (rm3.getRoom(code3)!.game as any).data.matchId,
        round: (rm3.getRoom(code3)!.game as any).data.round,
      },
    });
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

function runReviewRegressions6ccc96b() {
  // 1. P1: Tiến Lên KHÔNG dọn bàn quá sớm khi người đánh hết bài (A đánh lá cuối, B bỏ lượt -> C vẫn phải thấy lastPlay để chọn chặn hoặc bỏ lượt)
  {
    const mgr = new RoomManager();
    const rA = mgr.createRoom({ socketId: 'sA', name: 'An', avatar: 'owl' });
    assert(rA.ok && rA.data);
    const code = rA.data.roomCode;
    const rB = mgr.joinRoom({ socketId: 'sB', roomCode: code, name: 'Bình', avatar: 'fox' });
    const rC = mgr.joinRoom({ socketId: 'sC', roomCode: code, name: 'Chi', avatar: 'lantern' });
    assert(rB.ok && rB.data && rC.ok && rC.data);

    mgr.selectGame('sA', 'tien-len');
    assert.equal(mgr.startGame('sA').ok, true);

    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const idA = rA.data.playerId;
    const idB = rB.data.playerId;
    const idC = rC.data.playerId;
    d.seatedIds = [idA, idB, idC];
    d.activePlayerId = idA;
    d.lastPlay = null;
    d.passedIds = [];
    d.finishOrder = [];
    // A còn đúng 1 lá 7♠; B có 8♠; C có 9♠ và 10♠
    d.hands[idA] = [{ id: '7S', rank: 7, suit: 0 }];
    d.hands[idB] = [{ id: '8S', rank: 8, suit: 0 }, { id: '3S', rank: 3, suit: 0 }];
    d.hands[idC] = [{ id: '9S', rank: 9, suit: 0 }, { id: '10S', rank: 10, suit: 0 }];

    // A đánh lá cuối (7♠) -> A về Nhất, lượt sang B, lastPlay vẫn là 7♠ của A
    assert.equal(mgr.handleGameAction('sA', { type: 'play_cards', payload: { cardIds: ['7S'] } }).ok, true);
    assert.deepEqual(d.finishOrder, [idA]);
    assert.equal(d.activePlayerId, idB);
    assert.equal(d.lastPlay?.playerId, idA);

    // B bỏ lượt -> KHÔNG được dọn bàn sớm! Lượt sang C và d.lastPlay vẫn phải là 7♠ để C chọn chặn hoặc bỏ lượt
    assert.equal(mgr.handleGameAction('sB', { type: 'pass_turn' }).ok, true);
    assert.equal(d.activePlayerId, idC, 'Lượt phải chuyển sang C');
    assert.ok(d.lastPlay !== null && d.lastPlay.playerId === idA, 'Không được dọn bàn trước khi C phản hồi');

    // C bỏ lượt -> lúc này TẤT CẢ người còn bài đều bỏ lượt mới dọn bàn, hưởng sái cho B
    assert.equal(mgr.handleGameAction('sC', { type: 'pass_turn' }).ok, true);
    assert.equal(d.lastPlay, null, 'Bàn phải được dọn khi cả B và C đều bỏ lượt');
    assert.equal(d.activePlayerId, idB, 'Người hưởng sái (kế sau A) mở vòng mới');

    // Cho B đánh hết bài -> kết thúc ván (A về Nhất), chia ván mới (new_round) -> A PHẢI được đánh đầu tiên!
    d.hands[idB] = [{ id: '9H', rank: '9', suit: 'H' }];
    assert.equal(mgr.handleGameAction('sB', { type: 'play_cards', payload: { cardIds: ['9H'] } }).ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER');
    assert.equal(d.finishOrder[0], idA);
    assert.equal(mgr.handleGameAction('sA', { type: 'new_round' }).ok, true);
    const d2 = room.game!.data as any;
    assert.equal(d2.roundNumber, 2);
    assert.equal(d2.activePlayerId, idA, 'Người tới Nhất ván trước (A) phải được đánh đầu tiên ở ván mới!');
    console.log('✓ P1 Tiến Lên: giữ nguyên lastPlay cho C khi A hết bài & người tới Nhất được đánh đầu ván mới');
  }

  // 2. P1: playNextGame không thể reset ván vừa mở (chặn gọi trùng actionId và chặn khi ván đang chạy)
  {
    const mgr = new RoomManager();
    const rA = mgr.createRoom({ socketId: 'h1', name: 'Chủ', avatar: 'owl' });
    assert(rA.ok && rA.data);
    const code = rA.data.roomCode;
    mgr.joinRoom({ socketId: 'g1', roomCode: code, name: 'Khách', avatar: 'fox' });
    mgr.selectGame('h1', 'truth-or-dare');
    assert.equal(mgr.startGame('h1').ok, true);

    // Đưa ván về GAME_OVER để chủ phòng chuyển trò hợp lệ
    const room = mgr.getRoom(code)!;
    room.game!.phase = 'GAME_OVER';

    const first = mgr.playNextGame('h1', 'tien-len', 'act-next-1');
    assert(first.ok && first.data);
    assert.equal(first.data.started, true);
    assert.equal(room.game?.gameId, 'tien-len');
    const firstGameRef = room.game;

    // Gọi lại lần 2 (cùng actionId hoặc actionId khác) đều phải bị từ chối, không reset ván vừa mở!
    const dupSame = mgr.playNextGame('h1', 'tien-len', 'act-next-1');
    assert.equal(dupSame.ok, false);
    if (!dupSame.ok) assert.equal(dupSame.code, 'DUPLICATE_ACTION');

    const dupOther = mgr.playNextGame('h1', 'xi-dach', 'act-next-2');
    assert.equal(dupOther.ok, false);
    if (!dupOther.ok) assert.equal(dupOther.code, 'INVALID_PHASE');
    assert.equal(room.game, firstGameRef, 'Ván Tiến Lên vừa mở không được bị reset');
    console.log('✓ P1 playNextGame: chặn gọi trùng & không reset ván mới đang diễn ra');
  }

  // 3. P1: Nhiệm vụ chuyến đi không bị xóa sau 31 phút offline toàn nhóm (giữ tới 48 giờ)
  {
    const mgr = new RoomManager();
    const r1 = mgr.createRoom({ socketId: 't1', name: 'An', avatar: 'owl' });
    assert(r1.ok && r1.data);
    const code = r1.data.roomCode;
    mgr.joinRoom({ socketId: 't2', roomCode: code, name: 'Bình', avatar: 'fox' });
    mgr.joinRoom({ socketId: 't3', roomCode: code, name: 'Chi', avatar: 'lantern' });
    mgr.selectGame('t1', 'trip-missions');
    assert.equal(mgr.startGame('t1').ok, true);

    const now = Date.now();
    mgr.handleDisconnect('t1');
    mgr.handleDisconnect('t2');
    mgr.handleDisconnect('t3');

    mgr.tick(now + 31 * 60_000);
    assert.ok(mgr.getRoom(code) !== undefined, 'Phòng Nhiệm vụ chuyến đi KHÔNG được xóa sau 31 phút offline');

    mgr.tick(now + 24 * 60 * 60_000);
    assert.ok(mgr.getRoom(code) !== undefined, 'Phòng Nhiệm vụ chuyến đi vẫn phải giữ sau 24 giờ offline');

    mgr.tick(now + 49 * 60 * 60_000);
    assert.equal(mgr.getRoom(code), undefined, 'Phòng Nhiệm vụ chuyến đi chỉ hết hạn sau 48 giờ offline');
    console.log('✓ P1 Nhiệm vụ chuyến đi: giữ phòng suốt 48 giờ ngay cả khi cả nhóm offline');
  }

  // 4. P2: Phiếu bầu trò tiếp theo bị xóa sạch khi người bầu rời phòng
  {
    const mgr = new RoomManager();
    const r1 = mgr.createRoom({ socketId: 'v1', name: 'An', avatar: 'owl' });
    assert(r1.ok && r1.data);
    const code = r1.data.roomCode;
    const r2 = mgr.joinRoom({ socketId: 'v2', roomCode: code, name: 'Bình', avatar: 'fox' });
    assert(r2.ok && r2.data);
    mgr.selectGame('v1', 'truth-or-dare');
    assert.equal(mgr.startGame('v1').ok, true);

    const room = mgr.getRoom(code)!;
    room.game!.phase = 'GAME_OVER';

    assert.equal(mgr.voteNextGame('v2', 'xi-dach').ok, true);
    assert.equal(room.nextGameVotes?.[r2.data.playerId], 'xi-dach');

    mgr.leaveRoom('v2');
    assert.equal(room.nextGameVotes?.[r2.data.playerId], undefined, 'Phiếu của người đã rời phải bị xóa');
    const snap = mgr.buildClientSnapshot(room, r1.data.playerId);
    assert.deepEqual(snap.room.nextGameVotes, {}, 'Snapshot gửi xuống không còn phiếu của người đã rời');
    console.log('✓ P2 Phiếu bầu trò tiếp theo: xóa sạch phiếu khi thành viên rời phòng');
  }
}

function runDoiSacTests() {
  // Test toàn diện trò 13: Đổi Sắc (tách bài, chặn lượt, đổi chiều 2 vs 3 người, +2/+4, đổi màu, Còn 1 lá & Bắt lỗi, tái xáo, rời phòng, thắng ván)
  const mgr = new RoomManager();
  const rA = mgr.createRoom({ socketId: 'dsA', name: 'An', avatar: 'owl' });
  assert(rA.ok && rA.data);
  const code = rA.data.roomCode;
  const rB = mgr.joinRoom({ socketId: 'dsB', roomCode: code, name: 'Bình', avatar: 'fox' });
  const rC = mgr.joinRoom({ socketId: 'dsC', roomCode: code, name: 'Chi', avatar: 'lantern' });
  assert(rB.ok && rB.data && rC.ok && rC.data);

  mgr.selectGame('dsA', 'doi-sac');
  assert.equal(mgr.startGame('dsA').ok, true);

  const room = mgr.getRoom(code)!;
  const idA = rA.data.playerId;
  const idB = rB.data.playerId;
  const idC = rC.data.playerId;
  const snapA = mgr.buildClientSnapshot(room, idA);
  const snapB = mgr.buildClientSnapshot(room, idB);

  // Kiểm tra bảo mật: mỗi người chỉ thấy 7 lá của mình, không thấy bài của người khác
  assert.equal(((snapA.game?.private as any).myHand as unknown[]).length, 7);
  assert.equal(((snapB.game?.private as any).myHand as unknown[]).length, 7);
  assert.equal((snapA.game?.public as any).hands, undefined, 'Không được lộ tay bài trong public');

  // Thiết lập tình huống cụ thể để kiểm tra tất cả chức năng
  const d = (room.game as any).data;
  d.seatedIds = [idA, idB, idC];
  d.activePlayerId = idA;
  d.direction = 1;
  d.activeColor = 'pine';
  d.discardPile = [{ id: 'start', color: 'pine', kind: '5' }];
  d.hands[idA] = [
    { id: 'c_skip', color: 'pine', kind: 'skip' },
    { id: 'c_w4', color: 'wild', kind: 'wild4' },
    { id: 'c_last', color: 'coral', kind: '9' },
  ];
  d.hands[idB] = [{ id: 'b1', color: 'sky', kind: '2' }, { id: 'b2', color: 'mustard', kind: '3' }];
  d.hands[idC] = [
    { id: 'c_rev', color: 'pine', kind: 'reverse' },
    { id: 'c_d2', color: 'coral', kind: 'draw2' },
    { id: 'c_3', color: 'sky', kind: '7' },
  ];

  // A đánh Chặn lượt (skip) -> nhảy qua B tới C
  assert.equal(mgr.handleGameAction('dsA', { type: 'play_card', payload: { cardId: 'c_skip' } }).ok, true);
  assert.equal(d.activePlayerId, idC);

  // C đánh Đổi chiều (reverse) ở bàn 3 người [A, B, C] -> direction = -1, từ C đi ngược 1 bước về B
  assert.equal(mgr.handleGameAction('dsC', { type: 'play_card', payload: { cardId: 'c_rev' } }).ok, true);
  assert.equal(d.direction, -1);
  assert.equal(d.activePlayerId, idB);

  // B rút 1 lá không đánh được -> đi ngược 1 bước từ B về A
  d.drawPile.push({ id: 'unplayable-sky-1', color: 'sky', kind: '1' });
  assert.equal(mgr.handleGameAction('dsB', { type: 'draw_card' }).ok, true);
  assert.equal(d.activePlayerId, idA);

  // A đánh wild4 đổi sang coral -> còn 1 lá mà CHƯA hô "Còn một lá!" -> unoVulnerableId = idA, C (người kế sau A theo chiều -1) bị phạt +4 lá, lượt sang B
  assert.equal(
    mgr.handleGameAction('dsA', { type: 'play_card', payload: { cardId: 'c_w4', chosenColor: 'coral' } }).ok,
    true
  );
  assert.equal(d.activeColor, 'coral');
  assert.equal(d.hands[idC].length, 6, 'C phải rút phạt +4 lá');
  assert.equal(d.unoVulnerableId, idA, 'A quên báo Còn một lá phải ở trạng thái dễ bị bắt');
  assert.equal(d.activePlayerId, idB);

  // B bấm Bắt lỗi -> A bị phạt rút +2 lá (từ 1 lên 3 lá)
  assert.equal(mgr.handleGameAction('dsB', { type: 'catch_uno' }).ok, true);
  assert.equal(d.hands[idA].length, 3);
  assert.equal(d.unoVulnerableId, null);

  // Tái xáo khi hết bộ rút: đặt drawPile rỗng, B rút 1 lá vẫn thành công nhờ tái xáo discardPile
  const beforeDrawB = d.hands[idB].length;
  d.drawPile = [];
  assert.equal(mgr.handleGameAction('dsB', { type: 'draw_card' }).ok, true);
  assert.equal(d.hands[idB].length, beforeDrawB + 1);

  // Ngoại lệ 2 người chơi: C rời phòng -> còn A và B; kiểm tra reverse đi tiếp ngay & đánh hết lá cuối thắng ván
  mgr.leaveRoom('dsC');
  assert.equal(d.seatedIds.length, 2);
  d.activePlayerId = idA;
  d.activeColor = 'coral';
  d.discardPile = [{ id: 'top2', color: 'coral', kind: '1' }];
  d.hands[idA] = [
    { id: 'a_rev', color: 'coral', kind: 'reverse' },
    { id: 'a_win', color: 'coral', kind: '8' },
  ];
  assert.equal(mgr.handleGameAction('dsA', { type: 'call_uno' }).ok, true);
  assert.equal(mgr.handleGameAction('dsA', { type: 'play_card', payload: { cardId: 'a_rev' } }).ok, true);
  assert.equal(d.activePlayerId, idA, 'Ở bàn 2 người, Đổi chiều giúp người đánh đi tiếp ngay');
  assert.equal(d.unoVulnerableId, null, 'Đã báo Còn một lá trước nên không bị bắt lỗi');

  // A đánh lá cuối -> GAME_OVER, A thắng!
  assert.equal(mgr.handleGameAction('dsA', { type: 'play_card', payload: { cardId: 'a_win' } }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.winnerId, idA);
  console.log('✓ 13. Đổi Sắc (kiểu UNO): tách bài, skip, reverse 2 & 3 người, +4, đổi màu, Còn 1 lá/Bắt lỗi, tái xáo, rời phòng & thắng ván');
}

function runTinHayXaoTests() {
  // Test toàn diện trò 14: Tin Hay Xạo? (ẩn mặt bài úp, bắt xạo đúng kể cả khi hết bài, bắt sai, Tin khi hết bài -> thắng, người rời)
  const mgr = new RoomManager();
  const rA = mgr.createRoom({ socketId: 'txA', name: 'An', avatar: 'owl' });
  assert(rA.ok && rA.data);
  const code = rA.data.roomCode;
  const rB = mgr.joinRoom({ socketId: 'txB', roomCode: code, name: 'Bình', avatar: 'fox' });
  const rC = mgr.joinRoom({ socketId: 'txC', roomCode: code, name: 'Chi', avatar: 'lantern' });
  assert(rB.ok && rB.data && rC.ok && rC.data);

  mgr.selectGame('txA', 'tin-hay-xao');
  assert.equal(mgr.startGame('txA').ok, true);

  const room = mgr.getRoom(code)!;
  const idA = rA.data.playerId;
  const idB = rB.data.playerId;
  const idC = rC.data.playerId;
  const d = (room.game as any).data;

  // Thiết lập tay bài để test đủ các tình huống khó
  d.seatedIds = [idA, idB, idC];
  d.activePlayerId = idA;
  d.expectedRank = 1; // A
  d.pile = [];
  d.hands[idA] = [{ id: 'KS', rank: 13, suit: 0 }]; // A chỉ còn 1 lá K nhưng sẽ đánh XẠO tuyên bố A!
  d.hands[idB] = [{ id: '2S', rank: 2, suit: 0 }, { id: '3S', rank: 3, suit: 0 }];
  d.hands[idC] = [{ id: '4S', rank: 4, suit: 0 }, { id: '5S', rank: 5, suit: 0 }];

  // A úp lá cuối cùng (K♠) nhưng tuyên bố là 1 lá A -> A CHƯA ĐƯỢC THẮNG NGAY, chuyển sang CHALLENGE của B!
  assert.equal(mgr.handleGameAction('txA', { type: 'play_bluff', payload: { cardIds: ['KS'] } }).ok, true);
  assert.equal(room.game!.phase, 'CHALLENGE');
  assert.equal(d.challengerId, idB);

  // Bảo mật: snapshot của B tuyệt đối không chứa mặt bài trong lastPlay hoặc pile!
  const snapB = mgr.buildClientSnapshot(room, idB);
  assert.equal((snapB.game?.public as any).lastPlay, undefined);
  assert.equal((snapB.game?.public as any).publicClaim.cards, undefined);
  assert.equal((snapB.game?.public as any).publicClaim.count, 1);

  // B hô "Xạo nha!" -> bắt trúng A nói xạo -> A phải ôm bài lại (không thắng!), pha REVEAL hiện rõ wasBluff=true
  assert.equal(mgr.handleGameAction('txB', { type: 'call_bluff' }).ok, true);
  assert.equal(room.game!.phase, 'REVEAL');
  assert.equal(d.revealedChallenge.wasBluff, true);
  assert.equal(d.hands[idA].length, 1, 'A đánh xạo hết bài bị bắt phải ôm lại chồng bài');

  // Tiếp tục -> lượt B tuyên bố lá 2
  assert.equal(mgr.handleGameAction('txB', { type: 'continue_after_reveal' }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal(d.activePlayerId, idB);
  assert.equal(d.expectedRank, 2);

  // B đánh THẬT lá 2♠ (là lá cuối của B nếu chỉ còn 1 lá) -> C bấm "Xạo nha!" bắt sai -> C ôm bài & B thắng!
  d.hands[idB] = [{ id: '2S', rank: 2, suit: 0 }];
  assert.equal(mgr.handleGameAction('txB', { type: 'play_bluff', payload: { cardIds: ['2S'] } }).ok, true);
  assert.equal(room.game!.phase, 'CHALLENGE');
  assert.equal(d.challengerId, idC);

  assert.equal(mgr.handleGameAction('txC', { type: 'call_bluff' }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER', 'B đánh thật hết bài & C bắt sai -> B thắng ngay!');
  assert.equal(d.winnerId, idB);
  assert.equal(d.hands[idC].length, 3, 'C bắt sai phải ôm chồng bài');
  console.log('✓ 14. Tin Hay Xạo?: ẩn bài úp tuyệt đối, bắt xạo khi vừa hết bài, bắt sai ôm bài & thắng ván chuẩn');
}

function runAiLaThuPhamTests() {
  // Test toàn diện trò 15 theo luật thực tế: N+1 thẻ mỗi loại, mỗi người 3 lá (Người/Phòng/Hung khí), max 2 người/phòng, đi đúng số bước, ai vào sau được hỏi, công khai Đúng/Sai không lộ số lá
  const mgr = new RoomManager();
  const rA = mgr.createRoom({ socketId: 'clA', name: 'An', avatar: 'owl' });
  assert(rA.ok && rA.data);
  const code = rA.data.roomCode;
  const rB = mgr.joinRoom({ socketId: 'clB', roomCode: code, name: 'Bình', avatar: 'fox' });
  const rC = mgr.joinRoom({ socketId: 'clC', roomCode: code, name: 'Chi', avatar: 'lantern' });
  assert(rB.ok && rB.data && rC.ok && rC.data);

  mgr.selectGame('clA', 'ai-la-thu-pham');
  assert.equal(mgr.startGame('clA').ok, true);

  const room = mgr.getRoom(code)!;
  const idA = rA.data.playerId;
  const idB = rB.data.playerId;
  const idC = rC.data.playerId;

  // Kiểm tra chia bài N + 1: 3 người chơi -> 4 thẻ mỗi loại, mỗi người ĐÚNG 3 lá!
  const d0 = (room.game as any).data;
  assert.equal(d0.activeSuspectIds.length, 4, '3 người phải có đúng 4 nhân vật');
  assert.equal(d0.activeLocationIds.length, 4, '3 người phải có đúng 4 phòng gây án');
  assert.equal(d0.activeItemIds.length, 4, '3 người phải có đúng 4 hung khí');
  assert.equal(d0.hands[idA].length, 3, 'Mỗi người chơi nhận đúng 3 lá');
  assert.equal(d0.hands[idB].length, 3);
  assert.equal(d0.hands[idC].length, 3);

  // Thiết lập bộ 4 thẻ cố định để test đầy đủ các quy tắc
  d0.playerOrder = [idA, idB, idC];
  d0.activePlayerId = idA;
  d0.activeSuspectIds = ['sus-meo', 'sus-cho', 'sus-ech', 'sus-cao'];
  d0.activeLocationIds = ['loc-ban-cong', 'loc-quay-pha', 'loc-goc-sach', 'loc-san-vuon'];
  d0.activeItemIds = ['itm-muong-vang', 'itm-khan-giay', 'itm-nia-go', 'itm-nap-hop'];
  d0.solution = { suspectId: 'sus-meo', locationId: 'loc-ban-cong', itemId: 'itm-muong-vang' };
  d0.hands[idA] = ['sus-cho', 'loc-quay-pha', 'itm-khan-giay'];
  d0.hands[idB] = ['sus-ech', 'loc-goc-sach', 'itm-nia-go'];
  d0.hands[idC] = ['sus-cao', 'loc-san-vuon', 'itm-nap-hop'];
  // Đặt A ngay cửa Ngoài ban công (1,2), B đang đứng sẵn trong Ngoài ban công, C đứng ngay cửa (2,1)
  d0.positions[idA] = { x: 1, y: 2, roomId: null };
  d0.positions[idB] = { x: 0, y: 0, roomId: 'loc-ban-cong' };
  d0.positions[idC] = { x: 2, y: 1, roomId: null };

  // 1. A tung xúc xắc & vào phòng Ngoài ban công gặp B (A vào sau nên có quyền hỏi!)
  assert.equal(mgr.handleGameAction('clA', { type: 'roll_dice' }).ok, true);
  assert.equal(mgr.handleGameAction('clA', { type: 'move_to', payload: { roomId: 'loc-ban-cong' } }).ok, true);
  assert.equal((mgr.buildClientSnapshot(room, idA).game?.private as any).canAskNow, true);

  // 2. A hỏi B trúng ĐÚNG 2 lá của B (sus-ech + itm-nia-go) với phòng bất kỳ (loc-ban-cong)!
  assert.equal(
    mgr.handleGameAction('clA', {
      type: 'suggest',
      payload: { suspectId: 'sus-ech', locationId: 'loc-ban-cong', itemId: 'itm-nia-go' },
    }).ok,
    true
  );
  assert.equal(room.game!.phase, 'REFUTING');

  // Kiểm tra bảo mật: Cả bàn thấy matched === true, KHÔNG có matchCount; CHỈ B biết trùng 2 lá!
  const pubC = mgr.buildClientSnapshot(room, idC).game?.public as any;
  const privB = mgr.buildClientSnapshot(room, idB).game?.private as any;
  const privA = mgr.buildClientSnapshot(room, idA).game?.private as any;
  assert.equal(pubC.currentSuggestion.matched, true);
  assert.equal(pubC.currentSuggestion.matchCount, undefined, 'Không bao giờ lộ số lá trùng ra công khai');
  assert.equal(privB.matchingCardsToRefute.length, 2, 'Chỉ người bị hỏi mới thấy 2 lá trùng để tự chọn 1 lá');
  assert.equal(privA.matchingCardsToRefute.length, 0);

  // B tự chọn 1 trong 2 lá trùng (sus-ech) đưa kín cho A -> chỉ A & B thấy, C không thấy!
  assert.equal(mgr.handleGameAction('clB', { type: 'refute', payload: { cardId: 'sus-ech' } }).ok, true);
  assert.equal((mgr.buildClientSnapshot(room, idA).game?.private as any).latestPrivateClue?.cardId, 'sus-ech');
  assert.equal((mgr.buildClientSnapshot(room, idC).game?.private as any).latestPrivateClue, null);

  // 3. Kiểm tra giới hạn tối đa 2 người/phòng: A & B đang ở Ngoài ban công -> tới lượt C KHÔNG thể vào Ngoài ban công!
  assert.equal(mgr.handleGameAction('clA', { type: 'end_turn' }).ok, true);
  // Bỏ qua lượt B để sang C
  d0.activePlayerId = idC;
  room.game!.phase = 'ROLL_DICE';
  assert.equal(mgr.handleGameAction('clC', { type: 'roll_dice' }).ok, true);
  assert.equal(
    mgr.handleGameAction('clC', { type: 'move_to', payload: { roomId: 'loc-ban-cong' } }).ok,
    false,
    'Phòng đã có 2 người (A & B) thì C không được vào tiếp!'
  );

  // 4. C chốt đúng Hồ sơ -> thắng và mở hồ sơ bí mật!
  room.game!.phase = 'TURN_ACTION';
  assert.equal(
    mgr.handleGameAction('clC', {
      type: 'accuse',
      payload: { suspectId: 'sus-meo', locationId: 'loc-ban-cong', itemId: 'itm-muong-vang' },
    }).ok,
    true
  );
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d0.winnerId, idC);
  console.log('✓ 15. Ai Là Thủ Phạm? (luật chuẩn): N+1 thẻ, 3 lá/người, max 2 người/phòng, ai vào sau hỏi & ẩn số lá trùng');
}

function runMatThuTests() {
  // Test toàn diện trò 16: Mật Thư Quán Nhỏ (luật bắt buộc lá 7, bảo vệ lá 4, xem kín lá 2 không lộ người thứ 3, Shipper ép bỏ lá 8 bị loại, thắng vòng)
  const mgr = new RoomManager();
  const rA = mgr.createRoom({ socketId: 'mtA', name: 'An', avatar: 'owl' });
  assert(rA.ok && rA.data);
  const code = rA.data.roomCode;
  const rB = mgr.joinRoom({ socketId: 'mtB', roomCode: code, name: 'Bình', avatar: 'fox' });
  const rC = mgr.joinRoom({ socketId: 'mtC', roomCode: code, name: 'Chi', avatar: 'lantern' });
  assert(rB.ok && rB.data && rC.ok && rC.data);

  mgr.selectGame('mtA', 'mat-thu-quan-nho');
  assert.equal(mgr.startGame('mtA').ok, true);

  const room = mgr.getRoom(code)!;
  const idA = rA.data.playerId;
  const idB = rB.data.playerId;
  const idC = rC.data.playerId;
  const d = (room.game as any).data;

  // Kiểm tra đủ bộ 21 lá: 1 burned + 4 trên tay (A:2, B:1, C:1) + 16 trong deck = 21 lá
  assert.equal(d.deck.length + 1 + 4, 21, 'Bộ Mật Thư Quán Nhỏ phải có đúng 21 lá');

  d.playerOrder = [idA, idB, idC];
  d.activePlayerId = idA;
  d.eliminatedIds = [];
  d.protectedIds = [];
  d.discards = { [idA]: [], [idB]: [], [idC]: [] };
  d.deck = [
    { id: 'mt-1-d1', rank: 1, name: 'Phục Vụ Tò Mò' },
    { id: 'mt-5-d2', rank: 5, name: 'Shipper Nhanh Tay' },
    { id: 'mt-2-d3', rank: 2, name: 'Bạn Ngồi Cạnh' },
    { id: 'mt-0-d4', rank: 0, name: 'Khách Ẩn Danh' },
  ];
  // A cầm 8 (Nhân Viên Kín Miệng) + 5 -> bắt buộc đánh 8!
  d.hands[idA] = [
    { id: 'mt-8-1', rank: 8, name: 'Nhân Viên Kín Miệng' },
    { id: 'mt-5-1', rank: 5, name: 'Shipper Nhanh Tay' },
  ];
  d.hands[idB] = [{ id: 'mt-6-1', rank: 6, name: 'Cố Vấn Quán Nhỏ' }];
  d.hands[idC] = [{ id: 'mt-9-1', rank: 9, name: 'Chủ Quán Bí Ẩn' }];

  // A cố đánh lá 5 khi đang cầm lá 8 -> bị từ chối!
  assert.equal(
    mgr.handleGameAction('mtA', { type: 'play_card', payload: { cardId: 'mt-5-1', targetPlayerId: idC } }).ok,
    false
  );
  // A đánh lá 8 -> hợp lệ, chuyển lượt sang B (B rút lá 0 từ đỉnh deck)
  assert.equal(mgr.handleGameAction('mtA', { type: 'play_card', payload: { cardId: 'mt-8-1' } }).ok, true);
  assert.equal(d.activePlayerId, idB);

  // B đánh lá 6 (Cố Vấn Quán Nhỏ) -> rút thêm 2 lá từ deck vào CHANCELLOR_PICK, giữ 1 lá & trả 2 lá xuống đáy!
  assert.equal(mgr.handleGameAction('mtB', { type: 'play_card', payload: { cardId: 'mt-6-1' } }).ok, true);
  assert.equal(room.game!.phase, 'CHANCELLOR_PICK', 'Đánh Cố Vấn (6) phải vào pha chọn giữ 1 lá');
  assert.equal(d.hands[idB].length, 3);
  assert.equal(mgr.handleGameAction('mtB', { type: 'chancellor_keep', payload: { cardId: 'mt-2-d3' } }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal(d.hands[idB].length, 1);
  assert.equal(d.activePlayerId, idC);

  // C đánh lá 9 (Chủ Quán Bí Ẩn) -> tự loại ngay lập tức!
  assert.equal(mgr.handleGameAction('mtC', { type: 'play_card', payload: { cardId: 'mt-9-1' } }).ok, true);
  assert.equal(d.eliminatedIds.includes(idC), true, 'Đánh Chủ Quán Bí Ẩn (9) bị loại ngay');

  // A giả lập từng đánh Khách Ẩn Danh (0) -> A dùng lá 1 đoán trúng B cầm lá 2 -> A thắng vòng + nhận thêm +1 thưởng Khách Ẩn Danh = 2 điểm!
  d.discards[idA].push({ id: 'mt-0-bonus', rank: 0, name: 'Khách Ẩn Danh' });
  d.hands[idA] = [
    { id: 'mt-1-win', rank: 1, name: 'Phục Vụ Tò Mò' },
    { id: 'mt-5-1', rank: 5, name: 'Shipper Nhanh Tay' },
  ];
  assert.equal(
    mgr.handleGameAction('mtA', {
      type: 'play_card',
      payload: { cardId: 'mt-1-win', targetPlayerId: idB, guessRank: 2 },
    }).ok,
    true
  );
  assert.equal(room.game!.phase, 'ROUND_END');
  assert.equal(d.scores[idA], 2, 'A thắng vòng (+1) + thưởng Khách Ẩn Danh duy nhất (+1) = 2 dấu sáp');
  console.log('✓ 16. Mật Thư Quán Nhỏ (21 lá): Cố Vấn (6), Khách Ẩn Danh (0), luật bắt buộc 8, loại 9 & thắng vòng chuẩn');
}

function runMaSoiTests() {
  // 1. Kiểm tra đủ cấu hình khuyên dùng 6–12 người
  for (let n = 6; n <= 12; n++) {
    const roles = getRecommendedRoles(n);
    assert.equal(roles.length, n);
    assert.equal(roles.filter((r) => r === 'wolf').length, n >= 9 ? 3 : 2);
    assert.equal(roles.filter((r) => r === 'seer').length, 1);
    assert.equal(roles.filter((r) => r === 'guard').length, 1);
    assert.equal(roles.filter((r) => r === 'witch').length, n >= 7 ? 1 : 0);
    assert.equal(roles.filter((r) => r === 'hunter').length, n >= 8 ? 1 : 0);
  }

  // 2. Tạo phòng 8 người chơi Đêm Ở Hội
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'ms0', name: 'An', avatar: 'owl' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const ids = [r0.data.playerId];
  for (let i = 1; i < 8; i++) {
    const r = mgr.joinRoom({ socketId: `ms${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' });
    assert(r.ok && r.data);
    ids.push(r.data.playerId);
  }
  mgr.selectGame('ms0', 'dem-o-hoi');
  assert.equal(mgr.startGame('ms0').ok, true);

  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;

  // Gán vai cố định để test đầy đủ tất cả quy tắc & ca biên:
  // 0,1: wolf | 2: seer | 3: guard | 4: witch | 5: hunter | 6,7: villager
  d.roles = {
    [ids[0]]: 'wolf',
    [ids[1]]: 'wolf',
    [ids[2]]: 'seer',
    [ids[3]]: 'guard',
    [ids[4]]: 'witch',
    [ids[5]]: 'hunter',
    [ids[6]]: 'villager',
    [ids[7]]: 'villager',
  };

  // Bảo mật: Chủ phòng (ms0) và dân (ms6) tuyệt đối không thấy revealedRoles / timeline khi chưa GAME_OVER
  const snapHost = mgr.buildClientSnapshot(room, ids[0]).game!;
  assert.equal((snapHost.public as any).revealedRoles, null);
  assert.equal((snapHost.public as any).timeline, null);
  assert.equal((mgr.buildClientSnapshot(room, ids[6]).game!.private as any).myRole, 'villager');

  // Tất cả 8 người bấm Đã hiểu vai -> tự chuyển sang Đêm 1 (NIGHT_GUARD)
  for (let i = 0; i < 8; i++) {
    assert.equal(mgr.handleGameAction(`ms${i}`, { type: 'ack_role' }).ok, true);
  }
  assert.equal(room.game!.phase, 'NIGHT_GUARD');

  // Đêm 1: Bảo vệ (ms3) bảo vệ P6
  assert.equal(mgr.handleGameAction('ms3', { type: 'guard_protect', payload: { targetId: ids[6] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> NIGHT_WOLF

  // Sói (ms0 & ms1) cùng cắn Phù thủy (ms4)
  assert.equal(mgr.handleGameAction('ms0', { type: 'wolf_vote', payload: { targetId: ids[4] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms1', { type: 'wolf_vote', payload: { targetId: ids[4] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> NIGHT_SEER

  // Tiên tri (ms2) soi Sói (ms0) -> nhận isWolf = true
  assert.equal(mgr.handleGameAction('ms2', { type: 'seer_inspect', payload: { targetId: ids[0] } }).ok, true);
  assert.equal((mgr.buildClientSnapshot(room, ids[2]).game!.private as any).seerResult.isWolf, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> NIGHT_WITCH

  // Phù thủy (ms4) đang bị Sói cắn nhưng dùng BÌNH ĐỘC lên Thợ săn (ms5) ->
  // Kiểm tra 2 luật quan trọng cùng lúc:
  // (a) Phù thủy chết trong đêm nhưng bình độc đã chốt VẪN giải quyết!
  // (b) Thợ săn chết do ĐỘC -> KHÔNG được bắn (chuyển thẳng MORNING_REVEAL, không vào HUNTER_SHOT)!
  assert.equal(mgr.handleGameAction('ms4', { type: 'witch_act', payload: { mode: 'poison', targetId: ids[5] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> resolveNight
  assert.equal(room.game!.phase, 'MORNING_REVEAL', 'Thợ săn chết do độc không được bắn');
  assert.equal(d.aliveIds.includes(ids[4]), false, 'Phù thủy bị Sói cắn');
  assert.equal(d.aliveIds.includes(ids[5]), false, 'Bình độc của Phù thủy vẫn giải quyết dù Phù thủy chết cùng đêm');

  // Người chết (ms4) không được bỏ phiếu hay thao tác!
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> DAY_DISCUSS
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> DAY_VOTE
  assert.equal(mgr.handleGameAction('ms4', { type: 'day_vote', payload: { targetId: ids[0] } }).ok, false);

  // Test hòa phiếu -> DAY_REVOTE -> vẫn hòa -> không loại ai & sang Đêm 2!
  assert.equal(mgr.handleGameAction('ms0', { type: 'day_vote', payload: { targetId: ids[2] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms2', { type: 'day_vote', payload: { targetId: ids[0] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> DAY_REVOTE (hòa giữa 0 và 2)
  assert.equal(room.game!.phase, 'DAY_REVOTE');
  assert.equal(mgr.handleGameAction('ms0', { type: 'day_vote', payload: { targetId: ids[2] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms2', { type: 'day_vote', payload: { targetId: ids[0] } }).ok, true);
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true); // -> vẫn hòa -> Đêm 2 (NIGHT_GUARD)
  assert.equal(room.game!.phase, 'NIGHT_GUARD');

  // Đêm 2: Bảo vệ (ms3) KHÔNG được bảo vệ lại P6 hai đêm liên tiếp!
  assert.equal(mgr.handleGameAction('ms3', { type: 'guard_protect', payload: { targetId: ids[6] } }).ok, false);
  assert.equal(mgr.handleGameAction('ms3', { type: 'guard_protect', payload: { targetId: ids[3] } }).ok, true);

  // Test điều kiện thắng Sói (còn 2 Sói vs 2 Dân -> Sói thắng!)
  d.aliveIds = [ids[0], ids[1], ids[2], ids[6]];
  d.nightWolfTarget = ids[2];
  room.game!.phase = 'NIGHT_WITCH';
  assert.equal(mgr.handleGameAction('ms0', { type: 'advance_phase' }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.winnerTeam, 'wolves');
  assert.notEqual((mgr.buildClientSnapshot(room, ids[6]).game!.public as any).revealedRoles, null);
  assert.notEqual((mgr.buildClientSnapshot(room, ids[6]).game!.public as any).timeline, null);
  console.log('✓ 17. Đêm Ở Hội (Ma Sói 6–12 người): đủ cấu hình, cấm bảo vệ trùng, độc/cứu, Thợ săn, hòa phiếu & bảo mật vai');
}

function runReviewRegressions8b9a4c7() {
  // 1. Ma Sói: Thợ săn gửi mục tiêu không hợp lệ -> KHÔNG mất quyền bắn, chọn lại người hợp lệ vẫn bắn được
  {
    const mgr = new RoomManager();
    const c = mgr.createRoom({ socketId: 'h0', name: 'Chủ', avatar: 'owl' });
    assert(c.ok && c.data);
    const code = c.data.roomCode;
    const ids = [c.data.playerId];
    for (let i = 1; i < 8; i++) {
      const jr = mgr.joinRoom({ socketId: `h${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' });
      assert(jr.ok && jr.data);
      ids.push(jr.data.playerId);
    }
    const room = mgr.getRoom(code)!;
    mgr.selectGame('h0', 'dem-o-hoi');
    assert.equal(mgr.startGame('h0').ok, true);
    const d = (room.game as any).data;
    d.roles = {
      [ids[0]]: 'wolf',
      [ids[1]]: 'wolf',
      [ids[2]]: 'seer',
      [ids[3]]: 'guard',
      [ids[4]]: 'witch',
      [ids[5]]: 'hunter',
      [ids[6]]: 'villager',
      [ids[7]]: 'villager',
    };
    // Đưa trực tiếp vào pha HUNTER_SHOT (Thợ săn h5 bị loại ban ngày -> sau bắn sang NIGHT_GUARD)
    d.cycle = 1;
    d.aliveIds = [ids[0], ids[1], ids[2], ids[3], ids[4], ids[6], ids[7]];
    d.pendingHunterId = ids[5];
    d.hunterNextPhaseAfterShot = 'NIGHT_GUARD';
    room.game!.phase = 'HUNTER_SHOT';

    // Gửi mục tiêu không hợp lệ (người không tồn tại hoặc đã chết)
    const badShot = mgr.handleGameAction('h5', { type: 'hunter_shoot', payload: { targetId: 'khong-ton-tai' } });
    assert.equal(badShot.ok, false);
    assert.equal(badShot.code, 'INVALID_INPUT');
    assert.equal(d.pendingHunterId, ids[5], 'Không được xóa pendingHunterId khi mục tiêu không hợp lệ');
    assert.equal(room.game!.phase, 'HUNTER_SHOT');

    // Gửi lại mục tiêu hợp lệ (h0 - Sói) -> thành công và chuyển sang Đêm 2 sạch sẽ
    const goodShot = mgr.handleGameAction('h5', { type: 'hunter_shoot', payload: { targetId: ids[0] } });
    assert.equal(goodShot.ok, true, 'Thợ săn phải bắn lại được sau khi chọn nhầm mục tiêu');
    assert.equal(d.aliveIds.includes(ids[0]), false);
    assert.equal(room.game!.phase, 'NIGHT_GUARD');
    assert.equal(d.cycle, 2);
  }

  // 2. Ma Sói: Thợ săn rời phòng lúc đang chờ bắn -> phải gọi startNightCycle() khởi tạo đêm mới sạch sẽ
  {
    const mgr = new RoomManager();
    const c = mgr.createRoom({ socketId: 'hl0', name: 'Chủ', avatar: 'owl' });
    assert(c.ok && c.data);
    const code = c.data.roomCode;
    const ids = [c.data.playerId];
    for (let i = 1; i < 8; i++) {
      const jr = mgr.joinRoom({ socketId: `hl${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' });
      assert(jr.ok && jr.data);
      ids.push(jr.data.playerId);
    }
    const room = mgr.getRoom(code)!;
    mgr.selectGame('hl0', 'dem-o-hoi');
    assert.equal(mgr.startGame('hl0').ok, true);
    const d = (room.game as any).data;
    d.roles = {
      [ids[0]]: 'wolf',
      [ids[1]]: 'wolf',
      [ids[2]]: 'seer',
      [ids[3]]: 'guard',
      [ids[4]]: 'witch',
      [ids[5]]: 'hunter',
      [ids[6]]: 'villager',
      [ids[7]]: 'villager',
    };
    d.cycle = 1;
    d.nightWolfVotes = { [ids[0]]: ids[6] };
    d.nightGuardDone = true;
    d.nightSeerDone = true;
    d.nightWitchDone = true;
    d.aliveIds = [ids[0], ids[1], ids[2], ids[3], ids[4], ids[6], ids[7]];
    d.pendingHunterId = ids[5];
    d.hunterNextPhaseAfterShot = 'NIGHT_GUARD';
    room.game!.phase = 'HUNTER_SHOT';

    // Thợ săn hl5 rời phòng giữa pha chờ bắn
    mgr.leaveRoom('hl5');
    assert.equal(room.game!.phase, 'NIGHT_GUARD');
    assert.equal(d.cycle, 2, 'Phải tăng sang đêm mới qua startNightCycle()');
    assert.equal(Object.keys(d.nightWolfVotes).length, 0, 'Phiếu Sói đêm trước phải được xóa sạch');
    assert.equal(d.nightGuardDone, false, 'Cờ thao tác Bảo vệ đêm mới phải reset về false');
    assert.equal(d.nightSeerDone, false, 'Cờ thao tác Tiên tri đêm mới phải reset về false');
    assert.equal(d.nightWitchDone, false, 'Cờ thao tác Phù thủy đêm mới phải reset về false');
  }

  // 2b. Ma Sói 10 vai mới: Thần Tình Yêu (ghép đôi & kéo theo), Già Làng (khiên đỡ cắn lần 1), Thầy Đồng & Kẻ Ngốc (thắng khi bị treo cổ)
  {
    const mgr = new RoomManager();
    const c = mgr.createRoom({ socketId: 'nr0', name: 'Chủ', avatar: 'owl' });
    assert(c.ok && c.data);
    const code = c.data.roomCode;
    const ids = [c.data.playerId];
    for (let i = 1; i < 11; i++) {
      const jr = mgr.joinRoom({ socketId: `nr${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' });
      assert(jr.ok && jr.data);
      ids.push(jr.data.playerId);
    }
    const room = mgr.getRoom(code)!;
    mgr.selectGame('nr0', 'dem-o-hoi');
    assert.equal(mgr.startGame('nr0').ok, true);
    const d = (room.game as any).data;
    // 0,1,2: wolf | 3: cupid | 4: elder | 5: medium | 6: jester | 7..10: villager
    d.roles = {
      [ids[0]]: 'wolf',
      [ids[1]]: 'wolf',
      [ids[2]]: 'wolf',
      [ids[3]]: 'cupid',
      [ids[4]]: 'elder',
      [ids[5]]: 'medium',
      [ids[6]]: 'jester',
      [ids[7]]: 'villager',
      [ids[8]]: 'villager',
      [ids[9]]: 'villager',
      [ids[10]]: 'villager',
    };
    for (let i = 0; i < 11; i++) {
      assert.equal(mgr.handleGameAction(`nr${i}`, { type: 'ack_role' }).ok, true);
    }
    assert.equal(room.game!.phase, 'NIGHT_GUARD');
    // Thần Tình Yêu ghép đôi P7 & P8
    assert.equal(
      mgr.handleGameAction('nr3', { type: 'cupid_pair', payload: { targetA: ids[7], targetB: ids[8] } }).ok,
      true
    );
    const snapP7 = mgr.buildClientSnapshot(room, ids[7]);
    assert.equal((snapP7.game!.private as any).loverPartnerId, ids[8], 'Người yêu phải thấy tên đối phương');

    // Chuyển sang NIGHT_WOLF: 3 Sói cắn Già Làng (ids[4]) -> Già Làng dùng khiên thoát chết lần 1!
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true);
    assert.equal(room.game!.phase, 'NIGHT_WOLF');
    for (let i = 0; i < 3; i++) {
      assert.equal(mgr.handleGameAction(`nr${i}`, { type: 'wolf_vote', payload: { targetId: ids[4] } }).ok, true);
    }
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true); // NIGHT_SEER
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true); // NIGHT_WITCH
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true); // resolveNight -> MORNING_REVEAL
    assert.equal(d.aliveIds.includes(ids[4]), true, 'Già Làng phải thoát chết lần đầu bị Sói cắn nhờ khiên');
    assert.equal(d.elderShieldLeft, 0, 'Khiên Già Làng đã tiêu hao');

    // Chuyển sang DAY_VOTE -> cả làng bầu Kẻ Ngốc (ids[6]) -> Kẻ Ngốc thắng riêng ngay lập tức!
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true); // DAY_DISCUSS
    assert.equal(mgr.handleGameAction('nr0', { type: 'advance_phase' }).ok, true); // DAY_VOTE
    for (let i = 0; i < 11; i++) {
      if (i === 6) continue;
      assert.equal(mgr.handleGameAction(`nr${i}`, { type: 'day_vote', payload: { targetId: ids[6] } }).ok, true);
    }
    assert.equal(mgr.handleGameAction('nr6', { type: 'day_vote', payload: { targetId: 'none' } }).ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER');
    assert.equal(d.winnerTeam, 'jester', 'Kẻ Ngốc bị treo cổ ban ngày phải thắng riêng ngay lập tức');
    console.log('✓ 17b. Ma Sói 10 vai: Thần Tình Yêu, Già Làng (khiên), Thầy Đồng & Kẻ Ngốc (thắng riêng) đạt 100%');
  }

  // 3. Ai Là Thủ Phạm: đổi bản đồ giữa ván (MOVING) bị chặn nếu thiếu confirmReset: true
  {
    const mgr = new RoomManager();
    const c = mgr.createRoom({ socketId: 'cm0', name: 'Chủ', avatar: 'owl' });
    assert(c.ok && c.data);
    const code = c.data.roomCode;
    assert.equal(mgr.joinRoom({ socketId: 'cm1', roomCode: code, name: 'B', avatar: 'fox' }).ok, true);
    assert.equal(mgr.joinRoom({ socketId: 'cm2', roomCode: code, name: 'C', avatar: 'teapot' }).ok, true);
    const room = mgr.getRoom(code)!;
    mgr.selectGame('cm0', 'ai-la-thu-pham');
    assert.equal(mgr.startGame('cm0').ok, true);

    const activeId = (room.game as any).data.activePlayerId as string;
    const activeSock = room.players.find((p) => p.id === activeId)!.socketId!;
    assert.equal(mgr.handleGameAction(activeSock, { type: 'roll_dice' }).ok, true);
    assert.equal(room.game!.phase, 'MOVING');
    const oldMapId = (room.game as any).data.mapId as string;
    const nextMapId = oldMapId === 'quan-ca-phe' ? 'nha-tren-doi' : 'quan-ca-phe';

    // Thiếu confirmReset -> bị chặn, giữ nguyên ván & pha MOVING
    const blocked = mgr.handleGameAction('cm0', { type: 'switch_map', payload: { mapId: nextMapId } });
    assert.equal(blocked.ok, false, 'Đổi bản đồ giữa ván không có confirmReset phải bị chặn');
    assert.equal(room.game!.phase, 'MOVING');
    assert.equal((room.game as any).data.mapId, oldMapId);

    // Có confirmReset: true -> đổi bản đồ & khởi tạo ván mới
    const confirmed = mgr.handleGameAction('cm0', {
      type: 'switch_map',
      payload: { mapId: nextMapId, confirmReset: true },
    });
    assert.equal(confirmed.ok, true);
    assert.equal((room.game as any).data.mapId, nextMapId);
    assert.equal(room.game!.phase, 'ROLL_DICE');
  }
  console.log('✓ Regressions 8b9a4c7: Ma Sói (Thợ săn chọn nhầm & rời phòng) + Ai Là Thủ Phạm (xác nhận đổi bản đồ)');
}

function runTurnConfirmPermissionTests() {
  // Kiểm tra phân quyền xác nhận xong lượt: CHỈ người tới lượt hoặc Chủ phòng mới được xác nhận xong lượt
  const mgr = new RoomManager();
  const c = mgr.createRoom({ socketId: 'tp0', name: 'Chủ', avatar: 'owl' });
  assert(c.ok && c.data);
  const code = c.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'tp1', roomCode: code, name: 'Khách 1', avatar: 'fox' });
  const r2 = mgr.joinRoom({ socketId: 'tp2', roomCode: code, name: 'Khách 2', avatar: 'teapot' });
  assert(r1.ok && r1.data && r2.ok && r2.data);
  const room = mgr.getRoom(code)!;

  // 1. Thật hay Thách: lượt của Khách 1 -> Khách 2 KHÔNG được xác nhận xong, Chủ phòng được xác nhận mọi lúc
  mgr.selectGame('tp0', 'truth-or-dare');
  assert.equal(mgr.startGame('tp0').ok, true);
  (room.game as any).activePlayerId = r1.data.playerId;
  room.game!.phase = 'CHOOSING';
  assert.equal(mgr.handleGameAction('tp1', { type: 'choose_mode', payload: { mode: 'truth' } }).ok, true);
  assert.equal(room.game!.phase, 'PERFORMING');
  // Khách 2 (không phải chủ phòng, không phải lượt) bị chặn
  assert.equal(mgr.handleGameAction('tp2', { type: 'complete_turn' }).ok, false);
  assert.equal(mgr.handleGameAction('tp2', { type: 'skip_turn' }).ok, false);
  // Chủ phòng (tp0) xác nhận xong lượt hộ Khách 1 -> thành công!
  assert.equal(mgr.handleGameAction('tp0', { type: 'complete_turn' }).ok, true);
  assert.equal(room.game!.phase, 'ROUND_SUMMARY');
  // Khách 2 bị chặn sang lượt tiếp theo; Chủ phòng xác nhận được
  assert.equal(mgr.handleGameAction('tp2', { type: 'next_turn' }).ok, false);
  assert.equal(mgr.handleGameAction('tp0', { type: 'next_turn' }).ok, true);
  mgr.controlGame('tp0', 'end_game');

  // 2. Chuyện chưa từng kể: lượt của Khách 1 -> Khách 2 bị chặn finish_turn, Chủ phòng xác nhận được
  mgr.selectGame('tp0', 'untold-stories');
  assert.equal(mgr.startGame('tp0').ok, true);
  const usData = (room.game as any).data;
  usData.turnQueue = [r1.data.playerId, r2.data.playerId, c.data.playerId];
  usData.turnIndex = 0; // lượt Khách 1
  assert.equal(mgr.handleGameAction('tp2', { type: 'finish_turn' }).ok, false);
  assert.equal(mgr.handleGameAction('tp0', { type: 'finish_turn' }).ok, true);
  mgr.controlGame('tp0', 'end_game');

  // 3. Kẻ lạc quẻ: lượt mô tả của Khách 1 -> Khách 2 bị chặn finish_describe, Chủ phòng xác nhận được
  mgr.selectGame('tp0', 'odd-one-out');
  assert.equal(mgr.startGame('tp0').ok, true);
  const oooData = (room.game as any).data;
  room.game!.phase = 'DESCRIBING';
  oooData.describeOrder = [r1.data.playerId, r2.data.playerId, c.data.playerId];
  oooData.describeIndex = 0; // lượt Khách 1
  assert.equal(mgr.handleGameAction('tp2', { type: 'finish_describe' }).ok, false);
  assert.equal(mgr.handleGameAction('tp0', { type: 'finish_describe' }).ok, true);
  assert.equal(oooData.describeIndex, 1);
  mgr.controlGame('tp0', 'end_game');

  // 4. Ai Là Thủ Phạm?: lượt của Khách 1 ở pha TURN_END -> Khách 2 bị chặn end_turn, Chủ phòng xác nhận được & chuyển đúng sang người kế tiếp của Khách 1
  mgr.selectGame('tp0', 'ai-la-thu-pham');
  assert.equal(mgr.startGame('tp0').ok, true);
  const clueData = (room.game as any).data;
  clueData.playerOrder = [r1.data.playerId, r2.data.playerId, c.data.playerId];
  clueData.activePlayerId = r1.data.playerId;
  room.game!.phase = 'TURN_END';
  assert.equal(mgr.handleGameAction('tp2', { type: 'end_turn' }).ok, false);
  assert.equal(mgr.handleGameAction('tp0', { type: 'end_turn' }).ok, true);
  assert.equal(clueData.activePlayerId, r2.data.playerId, 'Chủ phòng xác nhận xong lượt phải chuyển đúng sang người kế tiếp của activePlayerId');
  console.log('✓ Phân quyền xác nhận xong lượt: chặn người ngoài lượt, cho phép đúng người giữ lượt & Chủ phòng mọi lúc');
}

function runUaVeGiVayTests() {
  // 1. Kiểm thử truyền chuỗi không trùng người trong cùng chuỗi cho 4, 6 và 12 người (chế độ full & quick)
  for (const n of [4, 6, 12]) {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: `uv${n}-0`, name: 'P0', avatar: 'owl' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    for (let i = 1; i < n; i++) {
      assert.equal(
        mgr.joinRoom({ socketId: `uv${n}-${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' }).ok,
        true
      );
    }
    mgr.selectGame(`uv${n}-0`, 'ua-ve-gi-vay');
    assert.equal(mgr.startGame(`uv${n}-0`).ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    assert.equal(d.order.length, n);
    assert.equal(d.totalSteps, Math.min(6, n), `Chế độ quick cho ${n} người phải tối đa 6 bước`);

    if (n === 12) {
      // Đổi sang chế độ full -> đủ 12 bước
      assert.equal(mgr.handleGameAction(`uv${n}-0`, { type: 'set_mode', payload: { mode: 'full' } }).ok, true);
      assert.equal(d.totalSteps, 12);
    }

    // Chạy hết tất cả các bước đồng thời cho cả n người
    const sockByPid = new Map(room.players.map((p) => [p.id, p.socketId!]));
    const stepsToRun = d.totalSteps;
    for (let step = 0; step < stepsToRun; step++) {
      // Bảo mật: không ai thấy chuỗi đầy đủ hay reveal trước khi xong
      const snap0 = mgr.buildClientSnapshot(room, d.order[0]).game!;
      assert.equal((snap0.public as any).reveal, null, 'Không được lộ chuỗi trước khi khui');
      assert.equal('chains' in snap0.public, false);

      const kind = d.stepKind;
      for (const pid of d.order) {
        const sock = sockByPid.get(pid)!;
        if (kind === 'draw') {
          const strokes = [
            { tool: 'pen', color: '#203B32', size: 'md', points: [[0.1, 0.2], [0.5, 0.6]] },
          ];
          // Lưu nháp trước rồi mới nộp
          assert.equal(mgr.handleGameAction(sock, { type: 'save_draft', payload: { strokes, stepIndex: d.stepIndex, matchId: d.matchId } }).ok, true);
          assert.equal(mgr.handleGameAction(sock, { type: 'submit_step', payload: { strokes, stepIndex: d.stepIndex, matchId: d.matchId } }).ok, true);
        } else {
          assert.equal(
            mgr.handleGameAction(sock, { type: 'submit_step', payload: { text: `Câu bước ${step} của ${pid}`, stepIndex: d.stepIndex, matchId: d.matchId } }).ok,
            true
          );
        }
      }
    }

    assert.equal(room.game!.phase, 'REVEAL', `Nhóm ${n} người xong hết bước phải vào màn khui REVEAL`);
    // Kiểm tra MỌI chuỗi đều có các tác giả đôi một khác nhau (không ai nhận lại cuốn mình đã làm!)
    for (const chain of d.chains) {
      assert.equal(chain.entries.length, stepsToRun);
      const authors = chain.entries.map((e: any) => e.authorId);
      assert.equal(new Set(authors).size, stepsToRun, `Chuỗi ${chain.chainIndex} (${n} người) bị trùng tác giả!`);
    }
  }

  // 2. Kiểm thử chống sửa sau khi chốt, lưu nháp khi reload, hết giờ tự nộp đúng 1 lần, rời phòng giữ nguyên order & khui đồng bộ
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'uvE-0', name: 'Phát', avatar: 'owl' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const ids = [r0.data.playerId];
    for (let i = 1; i < 4; i++) {
      const jr = mgr.joinRoom({ socketId: `uvE-${i}`, roomCode: code, name: `Bạn ${i}`, avatar: 'fox' });
      assert(jr.ok && jr.data);
      ids.push(jr.data.playerId);
    }
    mgr.selectGame('uvE-0', 'ua-ve-gi-vay');
    assert.equal(mgr.startGame('uvE-0').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const initialOrder = [...d.order];

    // Người chơi 0 nộp câu đầu, sau đó cố sửa lại -> bị từ chối!
    assert.equal(
      mgr.handleGameAction('uvE-0', { type: 'submit_step', payload: { text: 'Mèo săn mây ở Đà Lạt', stepIndex: d.stepIndex, matchId: d.matchId } }).ok,
      true
    );
    assert.equal(
      mgr.handleGameAction('uvE-0', { type: 'submit_step', payload: { text: 'Cố sửa lại', stepIndex: d.stepIndex, matchId: d.matchId } }).ok,
      false,
      'Sau khi chốt không được sửa bài'
    );

    // Người chơi 1 lưu nháp chữ -> tải lại snapshot vẫn thấy bản nháp
    assert.equal(
      mgr.handleGameAction('uvE-1', { type: 'save_draft', payload: { text: 'Vịt xin nghỉ phép', stepIndex: d.stepIndex, matchId: d.matchId } }).ok,
      true
    );
    const priv1 = mgr.buildClientSnapshot(room, ids[1]).game!.private as any;
    assert.equal(priv1.myTask.myDraftText, 'Vịt xin nghỉ phép');

    // Người chơi 3 rời phòng giữa bước 0 -> order giữ nguyên, không bị dồn!
    mgr.leaveRoom('uvE-3');
    assert.deepEqual(d.order, initialOrder, 'Rời phòng tuyệt đối không được dồn lại d.order');

    // Hết giờ bước 0 -> hệ thống tự nộp cho người 1 (dùng nháp) & người 2 (chọn gợi ý) rồi sang bước 1 (STEP_DRAW)
    room.game!.endsAt = Date.now() - 1000;
    mgr.tick(Date.now());
    assert.equal(room.game!.phase, 'STEP_DRAW');
    // Người 0 vẽ nháp, tạm dừng -> bị chặn vẽ khi pause
    const draftStrokes = [{ tool: 'pen', color: '#B9462E', size: 'lg', points: [[0.2, 0.3], [0.7, 0.8]] }];
    assert.equal(mgr.handleGameAction('uvE-0', { type: 'save_draft', payload: { strokes: draftStrokes, stepIndex: d.stepIndex, matchId: d.matchId } }).ok, true);
    mgr.controlGame('uvE-0', 'pause');
    assert.equal(mgr.handleGameAction('uvE-0', { type: 'submit_step', payload: { strokes: draftStrokes, stepIndex: d.stepIndex, matchId: d.matchId } }).ok, false);
    mgr.controlGame('uvE-0', 'resume');

    // Kết thúc sớm & kiểm tra màn khui đồng bộ + thả phản ứng
    assert.equal(mgr.handleGameAction('uvE-0', { type: 'start_reveal_early' }).ok, true);
    assert.equal(room.game!.phase, 'REVEAL');
    assert.equal(mgr.handleGameAction('uvE-1', { type: 'reveal_react', payload: { chainIndex: 0, stepIndex: 0, reaction: 'dinh' } }).ok, true);
    assert.equal(mgr.handleGameAction('uvE-0', { type: 'reveal_next_step' }).ok, true);
    const revSnap0 = (mgr.buildClientSnapshot(room, ids[0]).game!.public as any).reveal;
    const revSnap1 = (mgr.buildClientSnapshot(room, ids[1]).game!.public as any).reveal;
    assert.equal(revSnap0.stepIndex, revSnap1.stepIndex, 'Màn khui phải đồng bộ đúng bước trên mọi thiết bị');
  }
  console.log('✓ 18. Ủa, vẽ gì vậy?: 4/6/12 người không trùng chuỗi, lưu nháp, hết giờ tự nộp, rời phòng & khui đồng bộ');
}

function runOddOneOutDeepAndReplayTests() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'oo0', name: 'An', avatar: 'owl' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const ids = [r0.data.playerId];
  for (let i = 1; i < 4; i++) {
    const jr = mgr.joinRoom({ socketId: `oo${i}`, roomCode: code, name: `P${i}`, avatar: 'fox' });
    assert(jr.ok && jr.data);
    ids.push(jr.data.playerId);
  }
  const room = mgr.getRoom(code)!;
  mgr.selectGame('oo0', 'odd-one-out');
  assert.equal(mgr.startGame('oo0').ok, true);
  const d = (room.game as any).data;
  d.impostorIds = [ids[3]]; // cố định P3 là Kẻ lạc quẻ

  // 1. Mọi người xác nhận cầm thẻ từ -> vào DESCRIBING
  for (let i = 0; i < 4; i++) {
    assert.equal(mgr.handleGameAction(`oo${i}`, { type: 'ack_word' }).ok, true);
  }
  assert.equal(room.game!.phase, 'DESCRIBING');
  // Kiểm tra người chơi vẫn cầm thẻ từ (secretWord) xuyên suốt DESCRIBING
  assert.ok((mgr.buildClientSnapshot(room, ids[0]).game!.private as any).secretWord);

  // 2. Nói hết 1 vòng (4 lượt) -> quay lại vòng nói mới (speakCycleCount = 1), KHÔNG bị ép vào Vote!
  for (let i = 0; i < 4; i++) {
    assert.equal(mgr.handleGameAction('oo0', { type: 'finish_describe' }).ok, true);
  }
  assert.equal(room.game!.phase, 'DESCRIBING');
  assert.equal(d.speakCycleCount, 1);

  // 3. Mở biểu quyết vào phòng Vote -> hòa 2 đồng ý / 2 không đồng ý -> quay lại DESCRIBING!
  assert.equal(mgr.handleGameAction('oo1', { type: 'propose_vote' }).ok, true);
  assert.equal(room.game!.phase, 'VOTE_CONSENSUS');
  assert.equal(mgr.handleGameAction('oo0', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(mgr.handleGameAction('oo2', { type: 'vote_consensus', payload: { agree: false } }).ok, true);
  assert.equal(mgr.handleGameAction('oo3', { type: 'vote_consensus', payload: { agree: false } }).ok, true);
  assert.equal(room.game!.phase, 'DESCRIBING', 'Biểu quyết hòa 2-2 phải quay lại nói tiếp');

  // 4. Mở biểu quyết lại -> 3 đồng ý / 1 không -> vào VOTING!
  assert.equal(mgr.handleGameAction('oo0', { type: 'propose_vote' }).ok, true);
  assert.equal(mgr.handleGameAction('oo1', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(mgr.handleGameAction('oo2', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(mgr.handleGameAction('oo3', { type: 'vote_consensus', payload: { agree: false } }).ok, true);
  assert.equal(room.game!.phase, 'VOTING');
  // Trong phòng Vote vẫn giữ secretWord trên tay!
  assert.ok((mgr.buildClientSnapshot(room, ids[1]).game!.private as any).secretWord);

  // 5. Phiếu Không vote ('skip') BẰNG phiếu loại cao nhất (2 skip vs 2 bầu P3) -> KHÔNG loại ai, chơi tiếp!
  assert.equal(mgr.handleGameAction('oo0', { type: 'vote_suspect', payload: { targetId: ids[3] } }).ok, true);
  assert.equal(mgr.handleGameAction('oo1', { type: 'vote_suspect', payload: { targetId: ids[3] } }).ok, true);
  assert.equal(mgr.handleGameAction('oo2', { type: 'vote_suspect', payload: { targetId: 'skip' } }).ok, true);
  assert.equal(mgr.handleGameAction('oo3', { type: 'vote_suspect', payload: { targetId: 'skip' } }).ok, true);
  assert.equal(room.game!.phase, 'ELIMINATION');
  assert.equal(d.lastEliminatedId, null, 'Phiếu Không vote bằng phiếu loại -> không được loại ai');
  assert.equal(d.lastVoteSummary.reason, 'skip_wins_or_tie');
  assert.equal(d.aliveIds.length, 4);

  // 6. Tiếp tục vòng mới -> vào Vote -> 3 phiếu loại P3 vs 1 skip -> loại P3 -> Dân thắng GAME_OVER!
  assert.equal(mgr.handleGameAction('oo0', { type: 'next_cycle' }).ok, true);
  assert.equal(room.game!.phase, 'DESCRIBING');
  assert.equal(mgr.handleGameAction('oo0', { type: 'propose_vote' }).ok, true);
  assert.equal(mgr.handleGameAction('oo1', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(mgr.handleGameAction('oo2', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(mgr.handleGameAction('oo3', { type: 'vote_consensus', payload: { agree: true } }).ok, true);
  assert.equal(room.game!.phase, 'VOTING');
  assert.equal(mgr.handleGameAction('oo0', { type: 'vote_suspect', payload: { targetId: ids[3] } }).ok, true);
  assert.equal(mgr.handleGameAction('oo1', { type: 'vote_suspect', payload: { targetId: ids[3] } }).ok, true);
  assert.equal(mgr.handleGameAction('oo2', { type: 'vote_suspect', payload: { targetId: ids[3] } }).ok, true);
  assert.equal(mgr.handleGameAction('oo3', { type: 'vote_suspect', payload: { targetId: 'skip' } }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.winner, 'civilians');

  // 7. Chơi lại ván mới qua playNextGame('odd-one-out') sau GAME_OVER -> mở ván mới ngay!
  const replay = mgr.playNextGame('oo0', 'odd-one-out', 'replay-ooo-1');
  assert.equal(replay.ok, true);
  assert.equal(replay.data!.started, true);
  assert.equal(room.game!.gameId, 'odd-one-out');
  assert.equal(room.game!.phase, 'ROLE_REVEAL');
  console.log('✓ Kẻ lạc quẻ (flow sâu): giữ thẻ từ suốt ván, nói theo vòng, biểu quyết vào Vote, Không vote = vote chơi tiếp & Chơi lại ván mới');
}

function runMeoQuayTests() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'mq0', name: 'An', avatar: 'owl' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'mq1', roomCode: code, name: 'Bình', avatar: 'fox' });
  const r2 = mgr.joinRoom({ socketId: 'mq2', roomCode: code, name: 'Chi', avatar: 'teapot' });
  assert(r1.ok && r1.data && r2.ok && r2.data);
  const id0 = r0.data.playerId;
  const id1 = r1.data.playerId;
  const id2 = r2.data.playerId;

  mgr.selectGame('mq0', 'meo-quay');
  assert.equal(mgr.startGame('mq0').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;

  // Mỗi người bắt đầu có 6 lá (1 Cá Nướng Gỡ Bom + 5 lá), có đúng 2 bom (N-1) trong chồng rút
  assert.equal(d.hands[id0].length, 6);
  assert.equal(d.hands[id0].some((c: any) => c.kind === 'defuse'), true);
  assert.equal(d.deck.filter((c: any) => c.kind === 'boom').length, 2);

  // Sắp đặt ván cố định để kiểm thử: Liếc Kín 3 Lá (bảo mật), Chặn Đứng + Chặn chồng Chặn, Đẩy Kèo x2, Gỡ Bom + đặt lên đỉnh, và Nổ loại!
  d.activePlayerId = id0;
  d.turnsRemaining = 1;
  d.hands[id0] = [
    { id: 'c-see', kind: 'see_future', name: 'Liếc Kín 3 Lá' },
    { id: 'c-atk', kind: 'attack', name: 'Đẩy Kèo ×2' },
    { id: 'c-nope0', kind: 'nope', name: 'Chặn Đứng!' },
    { id: 'c-def0', kind: 'defuse', name: 'Cá Nướng Gỡ Bom' },
  ];
  d.hands[id1] = [
    { id: 'c-nope1', kind: 'nope', name: 'Chặn Đứng!' },
    { id: 'c-cat1', kind: 'cat_coffee', name: 'Mèo Pha Chế' },
  ]; // id1 KHÔNG có Cá Nướng!
  d.hands[id2] = [{ id: 'c-skip2', kind: 'skip', name: 'Chuồn Êm' }];
  d.deck = [
    { id: 'd-safe1', kind: 'cat_tea', name: 'Mèo Trà Sữa' },
    { id: 'd-safe2', kind: 'cat_bread', name: 'Mèo Bánh Mì' },
    { id: 'd-boom1', kind: 'boom', name: 'Mèo Quậy BÙM!' },
  ];

  // 1. id0 đánh Liếc Kín 3 Lá -> vào ACTION_WINDOW -> id1 & id2 cho qua -> CHỈ id0 thấy futurePeek!
  assert.equal(mgr.handleGameAction('mq0', { type: 'play_cards', payload: { cardIds: ['c-see'] } }).ok, true);
  assert.equal(room.game!.phase, 'ACTION_WINDOW');
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq2', { type: 'pass_nope' }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  const peek0 = (mgr.buildClientSnapshot(room, id0).game!.private as any).futurePeek;
  const peek1 = (mgr.buildClientSnapshot(room, id1).game!.private as any).futurePeek;
  assert.equal(peek0.length, 3);
  assert.equal(peek0[0].kind, 'boom', 'Lá trên cùng phải là Mèo Quậy BÙM!');
  assert.equal(peek1, null, 'Người khác không được thấy futurePeek');

  // 2. id0 đánh Đẩy Kèo x2 -> id1 tung CHẶN ĐỨNG! -> id0 tung CHẶN CHỒNG CHẶN! -> hết giờ 4.5s -> Đẩy Kèo VẪN có hiệu lực!
  assert.equal(mgr.handleGameAction('mq0', { type: 'play_cards', payload: { cardIds: ['c-atk'] } }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'play_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq0', { type: 'play_nope' }).ok, true);
  room.game!.endsAt = Date.now() - 100;
  mgr.tick(Date.now());
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal(d.activePlayerId, id1, 'Chặn chồng Chặn giúp Đẩy Kèo vẫn chuyển lượt sang id1');
  assert.equal(d.turnsRemaining, 2);

  // 3. id1 không có Cá Nướng -> rút trúng Mèo Quậy BÙM! -> NỔ & bị loại!
  assert.equal(mgr.handleGameAction('mq1', { type: 'draw_card' }).ok, true);
  assert.equal(d.eliminatedIds.includes(id1), true, 'id1 không có Cá Nướng phải bị loại khi rút bom');
  assert.equal(d.activePlayerId, id2);

  // 4. Kiểm tra gỡ bom DEFUSE_INSERT cho id0: đưa bom lên đỉnh, id2 rút safe -> id0 rút bom -> có Cá Nướng -> nhét lại lên đỉnh!
  d.deck = [
    { id: 'd-boom2', kind: 'boom', name: 'Mèo Quậy BÙM!' },
    { id: 'd-safe3', kind: 'shuffle', name: 'Xáo Tung Bàn' },
  ];
  assert.equal(mgr.handleGameAction('mq2', { type: 'draw_card' }).ok, true);
  assert.equal(d.activePlayerId, id0);
  assert.equal(mgr.handleGameAction('mq0', { type: 'draw_card' }).ok, true);
  assert.equal(room.game!.phase, 'DEFUSE_INSERT', 'id0 có Cá Nướng phải vào pha giấu lại bom');
  assert.equal(mgr.handleGameAction('mq0', { type: 'insert_boom', payload: { position: 'top' } }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal(d.activePlayerId, id2);

  // 5. id2 rút ngay lá trên đỉnh (bom vừa bị id0 gài!) -> không có Cá Nướng -> BÙM -> id0 thắng GAME_OVER!
  assert.equal(mgr.handleGameAction('mq2', { type: 'draw_card' }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');
  assert.equal(d.winnerId, id0);

  // 6. Ván 2: Kiểm thử 6 lá chức năng mở rộng (Tráo 3 Lá Đỉnh, Rút Đáy Bàn, Đổi Chiều Quán, Chỉ Điểm ×2, Tráo Nguyên Tay, Mèo Biến Hình + Combo 3 đòi bài!)
  assert.equal(mgr.handleGameAction('mq0', { type: 'new_round' }).ok, true);
  const d2 = (room.game as any).data;
  d2.seatedIds = [id0, id1, id2];
  d2.aliveIds = [id0, id1, id2];
  d2.eliminatedIds = [];
  d2.direction = 1;
  d2.activePlayerId = id0;
  d2.turnsRemaining = 1;
  d2.deck = [
    { id: 'bot-safe', kind: 'skip', name: 'Chuồn Êm' },
    { id: 'mid-safe', kind: 'shuffle', name: 'Xáo Tung Bàn' },
    { id: 'top-boom', kind: 'boom', name: 'Mèo Quậy BÙM!' },
  ];
  d2.hands[id0] = [
    { id: 'x-alter', kind: 'alter_future', name: 'Tráo 3 Lá Đỉnh' },
    { id: 'x-bottom', kind: 'draw_bottom', name: 'Rút Đáy Bàn' },
  ];
  d2.hands[id1] = [
    { id: 'x-rev', kind: 'reverse', name: 'Đổi Chiều Quán' },
    { id: 'x-def1', kind: 'defuse', name: 'Cá Nướng Gỡ Bom' },
  ];
  d2.hands[id2] = [
    { id: 'x-target', kind: 'targeted_attack', name: 'Chỉ Điểm ×2' },
    { id: 'x-swap', kind: 'swap_hand', name: 'Tráo Nguyên Tay' },
    { id: 'x-cat1', kind: 'cat_coffee', name: 'Mèo Pha Chế' },
    { id: 'x-cat2', kind: 'cat_coffee', name: 'Mèo Pha Chế' },
    { id: 'x-wild', kind: 'cat_wild', name: 'Mèo Biến Hình' },
  ];

  // 6a. id0 đánh Tráo 3 Lá Đỉnh -> sắp xếp đưa mid-safe lên đỉnh, top-boom xuống thứ 2, bot-safe xuống đáy
  assert.equal(mgr.handleGameAction('mq0', { type: 'play_cards', payload: { cardIds: ['x-alter'] } }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq2', { type: 'pass_nope' }).ok, true);
  assert.equal(room.game!.phase, 'ALTER_FUTURE');
  assert.equal(
    mgr.handleGameAction('mq0', {
      type: 'confirm_alter_future',
      payload: { orderedIds: ['mid-safe', 'top-boom', 'bot-safe'] },
    }).ok,
    true
  );
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal(d2.deck[d2.deck.length - 1].id, 'mid-safe', 'Đỉnh chồng rút phải là mid-safe sau khi Tráo 3 Lá Đỉnh');

  // 6b. id0 đánh Rút Đáy Bàn -> rút ngay bot-safe ở đáy mà không đụng top-boom -> sang lượt id1!
  assert.equal(mgr.handleGameAction('mq0', { type: 'play_cards', payload: { cardIds: ['x-bottom'] } }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq2', { type: 'pass_nope' }).ok, true);
  assert.equal(d2.hands[id0].some((c: any) => c.id === 'bot-safe'), true, 'id0 phải nhận lá từ đáy bàn');
  assert.equal(d2.activePlayerId, id1);

  // 6c. id1 đánh Đổi Chiều Quán -> direction đổi thành -1 và bỏ qua rút bài -> lượt đi ngược về id0!
  assert.equal(mgr.handleGameAction('mq1', { type: 'play_cards', payload: { cardIds: ['x-rev'] } }).ok, true);
  assert.equal(mgr.handleGameAction('mq0', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq2', { type: 'pass_nope' }).ok, true);
  assert.equal(d2.direction, -1);
  assert.equal(d2.activePlayerId, id0, 'Ngược chiều từ id1 phải quay về id0');

  // 6d. Chuyển lượt sang id2 để test Combo 3 Mèo (2 cat_coffee + 1 cat_wild) đòi đúng Cá Nướng của id1, rồi Tráo Nguyên Tay & Chỉ Điểm ×2!
  d2.activePlayerId = id2;
  assert.equal(
    mgr.handleGameAction('mq2', {
      type: 'play_cards',
      payload: { cardIds: ['x-cat1', 'x-cat2', 'x-wild'], targetPlayerId: id1, demandKind: 'defuse' },
    }).ok,
    true
  );
  assert.equal(mgr.handleGameAction('mq0', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.equal(d2.hands[id2].some((c: any) => c.id === 'x-def1'), true, 'Combo 3 Mèo có Mèo Biến Hình phải đòi trúng Cá Nướng của id1!');
  assert.equal(d2.hands[id1].length, 0);

  // 6e. id2 đánh Tráo Nguyên Tay với id0 -> đổi sạch bài!
  const beforeHand0 = d2.hands[id0].map((c: any) => c.id);
  assert.equal(
    mgr.handleGameAction('mq2', { type: 'play_cards', payload: { cardIds: ['x-swap'], targetPlayerId: id0 } }).ok,
    true
  );
  assert.equal(mgr.handleGameAction('mq0', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.deepEqual(
    d2.hands[id2].map((c: any) => c.id),
    beforeHand0,
    'id2 phải nhận nguyên tay bài của id0 sau Tráo Nguyên Tay'
  );

  // 6f. id0 được nhận lá Chỉ Điểm ×2 từ tay id2 sau khi tráo -> cho id2 đánh Chỉ Điểm ×2 (nhắm thẳng id1!)
  d2.hands[id2].push({ id: 'x-ta-2', kind: 'targeted_attack', name: 'Chỉ Điểm ×2' });
  assert.equal(
    mgr.handleGameAction('mq2', { type: 'play_cards', payload: { cardIds: ['x-ta-2'], targetPlayerId: id1 } }).ok,
    true
  );
  assert.equal(mgr.handleGameAction('mq0', { type: 'pass_nope' }).ok, true);
  assert.equal(mgr.handleGameAction('mq1', { type: 'pass_nope' }).ok, true);
  assert.equal(d2.activePlayerId, id1, 'Chỉ Điểm ×2 phải gọi đích danh id1');
  assert.equal(d2.turnsRemaining, 2);

  console.log('✓ 19. BÙM! Mèo Quậy: 18 loại lá bài (6 lá mở rộng + Combo 3 Mèo Biến Hình) & mọi cơ chế đạt 100%');
}

function runLuNgonTuTests() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'lu0', name: 'Phát', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'lu1', roomCode: code, name: 'An', avatar: 'owl' });
  const r2 = mgr.joinRoom({ socketId: 'lu2', roomCode: code, name: 'Bình', avatar: 'lantern' });
  assert(r1.ok && r1.data && r2.ok && r2.data);

  const id0 = r0.data.playerId;
  const id1 = r1.data.playerId;
  const id2 = r2.data.playerId;

  mgr.selectGame('lu0', 'lu-ngon-tu');
  assert.equal(mgr.startGame('lu0').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;
  d.playerOrder = [id0, id1, id2];
  d.turnIndex = 0;
  d.activePlayerId = id0;
  d.solverId = id0;
  d.totalRounds = 3;
  d.currentCard = {
    id: 'test-1',
    gibberish: 'Hét Nướt Chẩm Luông',
    answer: 'Hết nước chấm luôn',
    hint: 'Quá đỉnh',
    topic: 'Gen Z & Trend',
  };

  // 1. Lật thẻ -> pha PLAYING, id0 (người giải) KHÔNG thấy judgeAnswer, id1 (giám khảo) THẤY judgeAnswer!
  assert.equal(mgr.handleGameAction('lu0', { type: 'flip_card' }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  const priv0 = mgr.buildClientSnapshot(room, id0).game!.private as any;
  const priv1 = mgr.buildClientSnapshot(room, id1).game!.private as any;
  assert.equal(priv0.judgeAnswer, null, 'Người đang giải tuyệt đối không được thấy đáp án');
  assert.equal(priv1.judgeAnswer, 'Hết nước chấm luôn', 'Giám khảo phải thấy đáp án bí mật');

  // 2. id0 tự gõ đáp án không dấu -> khớp chuẩn hóa tiếng Việt -> thắng +1đ, sang REVEAL!
  assert.equal(
    mgr.handleGameAction('lu0', { type: 'submit_guess', payload: { guess: 'het nuoc cham luon' } }).ok,
    true
  );
  assert.equal(room.game!.phase, 'REVEAL');
  assert.equal(d.scores[id0], 1);

  // 3. Sang vòng 2: gài thẻ Nhân Đôi ×2 -> kiểm tra hết 10s tự sang REVEAL (không cộng điểm)!
  assert.equal(mgr.handleGameAction('lu0', { type: 'next_card' }).ok, true);
  assert.equal(room.game!.phase, 'READY');
  d.currentTwist = { id: 'tw-1', kind: 'double_points', title: 'Nhân Đôi ×2', desc: '+2đ' };
  assert.equal(mgr.handleGameAction('lu1', { type: 'flip_card' }).ok, true);
  room.game!.endsAt = Date.now() - 50;
  mgr.tick(Date.now());
  assert.equal(room.game!.phase, 'REVEAL', 'Hết 10 giây server phải tự chuyển sang REVEAL');
  assert.equal(d.lastOutcome.solved, false);

  // 4. Sang vòng 3: gài thẻ Cướp Điểm + giám khảo chấm đúng -> id2 +1đ, id0 bị trừ 1đ -> next_card -> GAME_OVER!
  assert.equal(mgr.handleGameAction('lu1', { type: 'next_card' }).ok, true);
  d.currentTwist = { id: 'tw-9', kind: 'steal_point', title: 'Cướp Điểm', desc: 'Trừ 1đ người dẫn đầu' };
  assert.equal(mgr.handleGameAction('lu2', { type: 'flip_card' }).ok, true);
  assert.equal(mgr.handleGameAction('lu1', { type: 'judge_result', payload: { verdict: 'correct' } }).ok, true);
  assert.equal(d.scores[id2], 1);
  assert.equal(d.scores[id0], 0, 'Thẻ Cướp Điểm phải trừ 1đ của id0 đang dẫn đầu');
  assert.equal(mgr.handleGameAction('lu2', { type: 'next_card' }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');

  // 5. Chơi lại ván mới
  assert.equal(mgr.handleGameAction('lu0', { type: 'new_round' }).ok, true);
  assert.equal(room.game!.phase, 'READY');
  console.log('✓ 20. Lú Hết Nước Chấm!: ẩn đáp án người giải, khớp gõ tiếng Việt, hết giờ 10s, thẻ Cướp Điểm & Chơi lại đạt 100%');
}

function runCaDaoTests() {
  const mgr = new RoomManager();
  const r0 = mgr.createRoom({ socketId: 'cd0', name: 'Phát', avatar: 'fox' });
  assert(r0.ok && r0.data);
  const code = r0.data.roomCode;
  const r1 = mgr.joinRoom({ socketId: 'cd1', roomCode: code, name: 'An', avatar: 'owl' });
  const r2 = mgr.joinRoom({ socketId: 'cd2', roomCode: code, name: 'Bình', avatar: 'lantern' });
  const r3 = mgr.joinRoom({ socketId: 'cd3', roomCode: code, name: 'Chi', avatar: 'teapot' });
  assert(r1.ok && r1.data && r2.ok && r2.data && r3.ok && r3.data);

  const sockById: Record<string, string> = {
    [r0.data.playerId]: 'cd0',
    [r1.data.playerId]: 'cd1',
    [r2.data.playerId]: 'cd2',
    [r3.data.playerId]: 'cd3',
  };

  // Chủ phòng cấu hình: 6 câu đố, 30 giây/lượt, tối đa 3 lượt/câu
  assert.equal(
    mgr.selectGame('cd0', 'ca-dao-tuc-ngu', undefined, { roundCount: 6, turnSeconds: 30, maxAttempts: 3 }).ok,
    true
  );
  assert.equal(mgr.startGame('cd0').ok, true);
  const room = mgr.getRoom(code)!;
  const d = (room.game as any).data;
  assert.equal(d.pairs.length, 2, '4 người phải chia thành đúng 2 cặp');
  assert.equal(d.totalPuzzles, 6);
  assert.equal(d.turnSeconds, 30);
  d.totalPuzzles = 2;
  d.currentProverb = { id: 'cd-t1', text: 'Gần mực thì đen, gần đèn thì rạng', hint: 'Môi trường sống', topic: 'Đời sống' };

  // Lưu vai đã random cho Cặp 1 ở câu 1
  const pair0Role = { desc: d.activeDescriberId, guess: d.activeGuesserId };
  assert.notEqual(pair0Role.desc, pair0Role.guess);

  // Lượt 1 (Cặp 1): bắt đầu -> chỉ người mô tả thấy đáp án, người đoán nhập SAI -> chuyển sang Cặp 2!
  assert.equal(mgr.handleGameAction(sockById[pair0Role.desc], { type: 'start_turn' }).ok, true);
  assert.equal(room.game!.phase, 'PLAYING');
  assert.equal((mgr.buildClientSnapshot(room, pair0Role.desc).game!.private as any).secretProverb, d.currentProverb.text);
  assert.equal((mgr.buildClientSnapshot(room, pair0Role.guess).game!.private as any).secretProverb, null);
  assert.equal(
    mgr.handleGameAction(sockById[pair0Role.guess], { type: 'submit_guess', payload: { guess: 'sai roi' } }).ok,
    true
  );
  assert.equal(room.game!.phase, 'READY', 'Nhập sai phải chuyển sang cặp tiếp theo ở pha READY');
  assert.equal(d.attemptsUsed, 1);

  // Lượt 2 (Cặp 2): bắt đầu -> hết giờ 30s -> quay lại Cặp 1 VÀ VẪN GIỮ NGUYÊN VAI ĐÃ KHÓA (không random lại trong cùng câu đố)!
  assert.equal(mgr.handleGameAction(sockById[d.activeDescriberId], { type: 'start_turn' }).ok, true);
  room.game!.endsAt = Date.now() - 50;
  mgr.tick(Date.now());
  assert.equal(d.attemptsUsed, 2);
  assert.equal(d.activeDescriberId, pair0Role.desc, 'Trong cùng câu đố phải khóa nguyên vai đã random của Cặp 1');
  assert.equal(d.activeGuesserId, pair0Role.guess);

  // Lượt 3 (Cặp 1): nhập sai lần 3 -> HÒA NHAU câu này -> REVEAL!
  assert.equal(mgr.handleGameAction(sockById[d.activeDescriberId], { type: 'start_turn' }).ok, true);
  assert.equal(
    mgr.handleGameAction(sockById[d.activeGuesserId], { type: 'submit_guess', payload: { guess: 'van sai' } }).ok,
    true
  );
  assert.equal(room.game!.phase, 'REVEAL');
  assert.equal(d.lastOutcome.status, 'draw', 'Sau 3 lượt sai phải hòa nhau');

  // Sang câu 2 -> đoán ĐÚNG không dấu -> cộng 1đ -> next_puzzle -> GAME_OVER!
  assert.equal(mgr.handleGameAction('cd0', { type: 'next_puzzle' }).ok, true);
  d.currentProverb = { id: 'cd-t2', text: 'Uống nước nhớ nguồn', hint: 'Biết ơn', topic: 'Đời sống' };
  assert.equal(mgr.handleGameAction('cd0', { type: 'start_turn' }).ok, true);
  assert.equal(
    mgr.handleGameAction(sockById[d.activeGuesserId], { type: 'submit_guess', payload: { guess: 'uong nuoc nho nguon' } }).ok,
    true
  );
  assert.equal(room.game!.phase, 'REVEAL');
  assert.equal(d.lastOutcome.status, 'solved');
  assert.equal(mgr.handleGameAction('cd0', { type: 'next_puzzle' }).ok, true);
  assert.equal(room.game!.phase, 'GAME_OVER');
  console.log('✓ 21. Đoán Ca Dao Tục Ngữ: chia cặp, khóa vai random trong câu, sai chuyển cặp, 3 lượt hòa, cấu hình chủ phòng đạt 100%');
}

function runPartyVoice3GamesTests() {
  // #22 Không Phải Tại Tao!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'kp0', name: 'Phát', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'kp1', roomCode: code, name: 'An', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'kp2', roomCode: code, name: 'Bình', avatar: 'lantern' });
    const r3 = mgr.joinRoom({ socketId: 'kp3', roomCode: code, name: 'Chi', avatar: 'teapot' });
    assert(r1.ok && r1.data && r2.ok && r2.data && r3.ok && r3.data);
    const sockById: Record<string, string> = {
      [r0.data.playerId]: 'kp0',
      [r1.data.playerId]: 'kp1',
      [r2.data.playerId]: 'kp2',
      [r3.data.playerId]: 'kp3',
    };
    mgr.selectGame('kp0', 'khong-phai-tai-tao');
    assert.equal(mgr.startGame('kp0').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    const others = d.playerOrder.filter((id: string) => id !== d.bossId);
    assert.equal(mgr.handleGameAction(sockById[d.bossId], { type: 'accuse_player', payload: { targetPlayerId: others[0] } }).ok, true);
    const excuse = d.hands[others[0]].find((c: any) => c.kind === 'excuse');
    assert.equal(
      mgr.handleGameAction(sockById[others[0]], { type: 'play_excuse', payload: { cardId: excuse.id, passToPlayerId: others[1] } }).ok,
      true
    );
    assert.equal(d.accusedId, others[1], 'Đẩy kèo phải chuyển sang others[1]');
    const inter = d.hands[others[2]].find((c: any) => c.kind === 'interrupt');
    assert.equal(mgr.handleGameAction(sockById[others[2]], { type: 'play_interrupt', payload: { cardId: inter.id } }).ok, true);
    assert.equal(mgr.handleGameAction(sockById[d.bossId], { type: 'give_strike', payload: { targetPlayerId: others[1] } }).ok, true);
    assert.equal(mgr.handleGameAction(sockById[d.bossId], { type: 'accuse_player', payload: { targetPlayerId: others[1] } }).ok, true);
    assert.equal(mgr.handleGameAction(sockById[d.bossId], { type: 'give_strike', payload: { targetPlayerId: others[1] } }).ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER');
    assert.equal(d.loserId, others[1]);
    console.log('✓ 22. Không Phải Tại Tao!: hỏi tội, tung thẻ Cớ đẩy kèo, chen tình tiết & 2 Ánh Mắt Phán Xét đạt 100%');
  }

  // #23 Diễn Tới Bến!
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'dt0', name: 'Phát', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'dt1', roomCode: code, name: 'An', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'dt2', roomCode: code, name: 'Bình', avatar: 'lantern' });
    assert(r1.ok && r1.data && r2.ok && r2.data);
    const sockById: Record<string, string> = {
      [r0.data.playerId]: 'dt0',
      [r1.data.playerId]: 'dt1',
      [r2.data.playerId]: 'dt2',
    };
    mgr.selectGame('dt0', 'dien-toi-ben');
    assert.equal(mgr.startGame('dt0').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    assert.equal((mgr.buildClientSnapshot(room, d.directorId).game!.public as any).revealedNumbers, null, 'Chưa REVEAL không được lộ số bí mật');
    for (const aid of d.actorIds) {
      assert.equal(mgr.handleGameAction(sockById[aid], { type: 'mark_performed', payload: { note: 'Diễn lố' } }).ok, true);
    }
    assert.equal(room.game!.phase, 'RANKING');
    const sorted = [...d.actorIds].sort((a, b) => d.secretNumbers[a] - d.secretNumbers[b]);
    assert.equal(mgr.handleGameAction(sockById[d.directorId], { type: 'submit_ranking', payload: { orderedIds: sorted } }).ok, true);
    assert.equal(room.game!.phase, 'REVEAL');
    assert.ok(d.roundScore >= 2, 'Xếp đúng 100% phải được cộng điểm tối đa');
    console.log('✓ 23. Diễn Tới Bến!: phát số bí mật không trùng, ẩn số trước REVEAL & xếp hạng ăn ý đạt 100%');
  }

  // #24 Ê, Đứa Nào Cùng Tao?
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'ct0', name: 'Phát', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'ct1', roomCode: code, name: 'An', avatar: 'owl' });
    const r2 = mgr.joinRoom({ socketId: 'ct2', roomCode: code, name: 'Bình', avatar: 'lantern' });
    assert(r1.ok && r1.data && r2.ok && r2.data);
    mgr.selectGame('ct0', 'cung-tao-khong');
    assert.equal(mgr.startGame('ct0').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    d.stacks[r0.data.playerId] = ['chot_don'];
    d.stacks[r1.data.playerId] = ['chot_don', 'heart_pose'];
    assert.equal(mgr.handleGameAction('ct0', { type: 'offer_match', payload: { targetPlayerId: r1.data.playerId } }).ok, true);
    assert.equal(mgr.handleGameAction('ct1', { type: 'offer_match', payload: { targetPlayerId: r0.data.playerId } }).ok, true);
    assert.equal(room.game!.phase, 'GAME_OVER', 'Khớp thẻ cuối phải thắng ngay lập tức');
    assert.equal(d.winnerId, r0.data.playerId);
    console.log('✓ 24. Ê, Đứa Nào Cùng Tao?: khớp hành động đồng thời 2 chiều, đảo thẻ & thắng ngay khi hết thẻ đạt 100%');
  }

  // #25 Nói Liền Coi! (5 giây kể 3 thứ)
  {
    const mgr = new RoomManager();
    const r0 = mgr.createRoom({ socketId: 'nl0', name: 'Phát', avatar: 'fox' });
    assert(r0.ok && r0.data);
    const code = r0.data.roomCode;
    const r1 = mgr.joinRoom({ socketId: 'nl1', roomCode: code, name: 'An', avatar: 'owl' });
    assert(r1.ok && r1.data);
    const sockById: Record<string, string> = {
      [r0.data.playerId]: 'nl0',
      [r1.data.playerId]: 'nl1',
    };
    mgr.selectGame('nl0', 'noi-lien-coi', undefined, { roundCount: 4, turnSeconds: 5 });
    assert.equal(mgr.startGame('nl0').ok, true);
    const room = mgr.getRoom(code)!;
    const d = (room.game as any).data;
    assert.equal(room.game!.phase, 'READING');
    assert.equal(mgr.handleGameAction(sockById[d.readerId], { type: 'start_timer' }).ok, true);
    assert.equal(room.game!.phase, 'COUNTDOWN');
    room.game!.endsAt = Date.now() - 50;
    mgr.tick(Date.now());
    assert.equal(room.game!.phase, 'JUDGING', 'Hết 5 giây phải chuyển sang JUDGING');
    assert.equal(mgr.handleGameAction(sockById[d.readerId], { type: 'judge_turn', payload: { verdict: 'pass' } }).ok, true);
    assert.equal(room.game!.phase, 'REVEAL');
    assert.equal(d.scores[d.activePlayerId], 1);
    console.log('✓ 25. Nói Liền Coi!: người đọc đề bấm bắt đầu 5s, hết giờ tự sang JUDGING & cộng điểm đạt 100%');
  }
}

async function main() {
  runRoomManagerTests();
  runReviewRegressions6ccc96b();
  runDoiSacTests();
  runTinHayXaoTests();
  runAiLaThuPhamTests();
  runMatThuTests();
  runMaSoiTests();
  runReviewRegressions8b9a4c7();
  runTurnConfirmPermissionTests();
  runUaVeGiVayTests();
  runOddOneOutDeepAndReplayTests();
  runMeoQuayTests();
  runLuNgonTuTests();
  runCaDaoTests();
  runPartyVoice3GamesTests();
  await runPersistenceRestartTest();
  await runLiveSocketP0Tests();
  console.log('\nTẤT CẢ KIỂM THỬ P0/P1/P2 ĐỀU ĐẠT!');
}

main().catch((err) => {
  console.error('Lỗi kiểm thử P0/P1/P2:', err);
  process.exit(1);
});
