import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';

function runUnitEdgeCases() {
  console.log('Kiểm thử Edge-Case & Bug Regression trực tiếp trên RoomManager...');
  const rm = new RoomManager();

  // 1. Trùng tên tự đánh số + Giới hạn tối đa 12 người
  const created = rm.createRoom({ socketId: 's1', name: 'Minh Anh', avatar: 'fox' });
  assert.equal(created.ok, true);
  const code = created.data!.roomCode;

  const j2 = rm.joinRoom({ socketId: 's2', roomCode: code, name: 'Minh Anh', avatar: 'owl' });
  const j3 = rm.joinRoom({ socketId: 's3', roomCode: code, name: 'minh anh', avatar: 'lantern' });
  assert.equal(j2.ok, true);
  assert.equal(j3.ok, true);

  const room = rm.getRoom(code)!;
  assert.deepEqual(
    room.players.map((p) => p.name),
    ['Minh Anh', 'Minh Anh (2)', 'minh anh (3)']
  );
  console.log('✓ Xử lý trùng tên tự động thêm hậu tố (2), (3)');

  // Đổ đầy tới 12 người và kiểm tra người thứ 13 bị chặn ROOM_FULL
  for (let i = 4; i <= 12; i++) {
    const r = rm.joinRoom({ socketId: `s${i}`, roomCode: code, name: `Bạn ${i}`, avatar: 'pine' });
    assert.equal(r.ok, true);
  }
  const j13 = rm.joinRoom({ socketId: 's13', roomCode: code, name: 'Người 13', avatar: 'tent' });
  assert.equal(j13.ok, false);
  assert.equal(j13.code, 'ROOM_FULL');
  console.log('✓ Giới hạn 12 người hoạt động đúng (chặn người thứ 13)');

  // 2. Tự động chuyển quyền chủ phòng khi chủ phòng mất mạng quá 90 giây
  const prevHostId = room.hostId;
  rm.handleDisconnect('s1');
  const tickEarly = rm.tick(Date.now() + 30_000);
  assert.equal(tickEarly.length, 0, 'Chưa quá 90s thì chưa chuyển chủ phòng');
  const tickLate = rm.tick(Date.now() + 95_000);
  assert.equal(tickLate.length, 1);
  assert.notEqual(room.hostId, prevHostId);
  assert.equal(room.hostId, room.players[1].id);
  console.log('✓ Tự động chuyển quyền chủ phòng sau 90 giây mất kết nối');

  // 3. Mật mã đồng đội: hết đồng hồ trên server tự chuyển sang TURN_SUMMARY + xóa từ bí mật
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
  assert.equal(rm2.handleGameAction('a1', { type: 'start_turn' }).ok, true);

  const room2 = rm2.getRoom(code2)!;
  assert.equal(room2.game?.phase, 'DESCRIBING');
  const expiredUpdates = rm2.tick(Date.now() + 65_000);
  assert.equal(expiredUpdates.length, 1);
  assert.equal(room2.game?.phase, 'TURN_SUMMARY');
  console.log('✓ Hết đồng hồ 60s Mật mã đồng đội tự kết thúc lượt trên server');

  // 4. Người chơi rời phòng giữa ván Mật mã đồng đội (từ 4 xuống 3 người) -> tự về sảnh an toàn
  rm2.leaveRoom('a4');
  assert.equal(room2.status, 'lobby');
  assert.equal(room2.game, null);
  console.log('✓ Rời phòng giữa ván khiến thiếu người tự đưa về sảnh an toàn, không kẹt');

  // 5. Dữ liệu đầu vào sai (tên rỗng, mã phòng không tồn tại, tự bầu mình trong Kẻ lạc quẻ)
  const bad1 = rm2.createRoom({ socketId: 'bad1', name: '   ', avatar: 'fox' });
  assert.equal(bad1.ok, false);
  if (!bad1.ok) assert.equal(bad1.code, 'INVALID_INPUT');

  const bad2 = rm2.joinRoom({ socketId: 'bad2', roomCode: 'XXXXXX', name: 'Test', avatar: 'fox' });
  assert.equal(bad2.ok, false);
  if (!bad2.ok) assert.equal(bad2.code, 'ROOM_NOT_FOUND');

  rm2.selectGame('a1', 'odd-one-out');
  assert.equal(rm2.startGame('a1').ok, true);
  rm2.handleGameAction('a1', { type: 'ack_word' });
  rm2.handleGameAction('a2', { type: 'ack_word' });
  rm2.handleGameAction('a3', { type: 'ack_word' });
  // Chuyển qua hết 3 lượt mô tả -> VOTING
  rm2.handleGameAction('a1', { type: 'finish_describe' });
  rm2.handleGameAction('a1', { type: 'finish_describe' });
  rm2.handleGameAction('a1', { type: 'finish_describe' });
  const room2After = rm2.getRoom(code2)!;
  assert.equal(room2After.game?.phase, 'VOTING');
  const selfVote = rm2.handleGameAction('a1', {
    type: 'vote_suspect',
    payload: { targetId: c2.data!.playerId },
  });
  assert.equal(selfVote.ok, false);
  if (!selfVote.ok) assert.equal(selfVote.code, 'INVALID_INPUT');
  console.log('✓ Chặn đầu vào sai & tự bầu chính mình trong Kẻ lạc quẻ');

  console.log('\nTẤT CẢ EDGE-CASE & BUG REGRESSION ĐỀU ĐẠT!');
}

runUnitEdgeCases();
