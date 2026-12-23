import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.js';
import { resolveRoomAudioDirective } from '../../client/src/lib/audioEngine.js';

function testMusicControllerPermissions() {
  const mgr = new RoomManager();
  const host = mgr.createRoom({ socketId: 'm0', name: 'ChuPhong', avatar: 'fox' });
  assert.equal(host.ok, true);
  const code = host.data!.roomCode;
  const hostId = host.data!.playerId;

  const p1 = mgr.joinRoom({ socketId: 'm1', roomCode: code, name: 'Linh', avatar: 'owl' });
  const p2 = mgr.joinRoom({ socketId: 'm2', roomCode: code, name: 'Huy', avatar: 'pine' });
  assert.equal(p1.ok, true);
  assert.equal(p2.ok, true);
  const p1Id = p1.data!.playerId;
  const p2Id = p2.data!.playerId;

  const room = mgr.getRoom(code)!;
  // Mặc định chủ phòng giữ quyền (nhưng phải tự bấm Bật nhạc trên thiết bị)
  assert.equal(room.musicControllerId, hostId);

  // Khách không được tự cướp quyền khi đang có người phụ trách
  assert.equal(mgr.setMusicController('m1', p1Id).ok, false);
  assert.equal(room.musicControllerId, hostId);

  // Chủ phòng chỉ định Linh phụ trách nhạc
  assert.equal(mgr.setMusicController('m0', p1Id).ok, true);
  assert.equal(room.musicControllerId, p1Id);

  // Linh mất kết nối -> KHÔNG tự chuyển quyền sang máy khác!
  mgr.handleDisconnect('m1');
  assert.equal(room.musicControllerId, p1Id, 'Mất kết nối không được tự chuyển quyền phát nhạc sang máy khác');

  // Linh kết nối lại vẫn giữ quyền
  const rec = mgr.reconnectRoom({
    socketId: 'm1_re',
    roomCode: code,
    sessionToken: p1.data!.sessionToken,
  });
  assert.equal(rec.ok, true);
  assert.equal(room.musicControllerId, p1Id);

  // Linh chủ động nhường quyền (null) -> Huy có thể bấm Nhận quyền phát nhạc
  assert.equal(mgr.setMusicController('m1_re', null).ok, true);
  assert.equal(room.musicControllerId, null);
  assert.equal(mgr.setMusicController('m2', p2Id).ok, true);
  assert.equal(room.musicControllerId, p2Id);

  // Huy rời phòng -> dừng quyền phát nhạc của phòng (null), không tự chuyển sang máy khác
  mgr.leaveRoom('m2');
  assert.equal(room.musicControllerId, null, 'Rời phòng phải dừng quyền phát nhạc của phòng');

  console.log('✓ Quyền phụ trách nhạc bàn (1 máy phát/phòng): chỉ định, nhận/nhường, không tự chuyển khi mất mạng, dừng khi rời phòng');
}

function testPhaseAudioMapping() {
  // Rời phòng
  assert.deepEqual(
    resolveRoomAudioDirective({ inRoom: false, allowHeartMusic: true }),
    { category: null, volumeFactor: 0, sfxMuted: false }
  );

  // Sảnh -> lobby
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'lobby', allowHeartMusic: false }).category,
    'lobby'
  );

  // Chốt Đơn: playful ở chuẩn bị, tắt khi nói (PITCH/GRILL), result khi khui
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'chot-don-cai-nay', phase: 'PREPARE', allowHeartMusic: false }).category,
    'playful'
  );
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'chot-don-cai-nay', phase: 'PITCH', allowHeartMusic: false }).category,
    null
  );
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'chot-don-cai-nay', phase: 'GRILL', allowHeartMusic: false }).category,
    null
  );
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'chot-don-cai-nay', phase: 'REVEAL', allowHeartMusic: false }).category,
    'result'
  );

  // Giành Mic: tắt TOÀN BỘ nhạc và hiệu ứng trong mở đề, giành mic, hát và xác nhận
  for (const ph of ['READY', 'OPEN', 'START_SING', 'SINGING', 'VERIFY']) {
    const dir = resolveRoomAudioDirective({
      inRoom: true,
      roomStatus: 'playing',
      gameId: 'gianh-mic-di',
      phase: ph,
      allowHeartMusic: true,
    });
    assert.equal(dir.category, null);
    assert.equal(dir.sfxMuted, true);
  }
  const micRes = resolveRoomAudioDirective({
    inRoom: true,
    roomStatus: 'playing',
    gameId: 'gianh-mic-di',
    phase: 'RESULT',
    allowHeartMusic: false,
  });
  assert.equal(micRes.category, 'result');
  assert.equal(micRes.sfxMuted, false);

  // Trò tâm sự: mặc định tắt, cho phép bật heart rất nhẹ
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'untold-stories', phase: 'ACTIVE', allowHeartMusic: false }).category,
    null
  );
  const heartOn = resolveRoomAudioDirective({
    inRoom: true,
    roomStatus: 'playing',
    gameId: 'untold-stories',
    phase: 'ACTIVE',
    allowHeartMusic: true,
  });
  assert.equal(heartOn.category, 'heart');
  assert.ok(heartOn.volumeFactor <= 0.35);

  // Nhiệm Vụ Trong Bàn: mặc định không phát nền
  const nvActive = resolveRoomAudioDirective({
    inRoom: true,
    roomStatus: 'playing',
    gameId: 'nhiem-vu-trong-ban',
    phase: 'ACTIVE',
    allowHeartMusic: true,
  });
  assert.equal(nvActive.category, null);
  assert.equal(nvActive.sfxMuted, true);

  // Trò ẩn vai -> secret
  assert.equal(
    resolveRoomAudioDirective({ inRoom: true, roomStatus: 'playing', gameId: 'dem-o-hoi', phase: 'NIGHT_GUARD', allowHeartMusic: false }).category,
    'secret'
  );

  console.log('✓ Ánh xạ âm thanh theo phase (lobby / playful / secret / heart / result / tắt Giành Mic & Nhiệm Vụ Trong Bàn) đạt 100%');
}

testMusicControllerPermissions();
testPhaseAudioMapping();
console.log('🎉 PASS 100% — Hệ thống âm thanh HỘI vượt qua toàn bộ kiểm tra quyền & ánh xạ phase!');
