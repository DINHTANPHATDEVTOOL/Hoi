import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import type { ClientRoomSnapshot } from './types.js';

const SERVER_URL = process.env.TEST_SERVER_URL ?? 'http://localhost:3101';

interface Ack<T = Record<string, unknown>> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, { transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<Ack<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: Ack<T>) => resolve(res));
    } else {
      socket.emit(event, payload, (res: Ack<T>) => resolve(res));
    }
  });
}

function waitForState(
  socket: Socket,
  predicate: (snap: ClientRoomSnapshot) => boolean,
  timeoutMs = 3000
): Promise<ClientRoomSnapshot> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('room:state', handler);
      reject(new Error('Timeout waiting for matching room:state'));
    }, timeoutMs);

    const handler = (snap: ClientRoomSnapshot) => {
      if (predicate(snap)) {
        clearTimeout(timer);
        socket.off('room:state', handler);
        resolve(snap);
      }
    };
    socket.on('room:state', handler);
  });
}

async function run() {
  console.log(`Kết nối kiểm thử E2E tới ${SERVER_URL}...`);

  const host = await connectClient();
  const guest1 = await connectClient();
  const guest2Late = await connectClient();

  try {
    // 1. Tạo phòng có mật khẩu, mã 6 ký tự
    const createRes = await emitAck<{
      roomCode: string;
      playerId: string;
      sessionToken: string;
      snapshot: ClientRoomSnapshot;
    }>(host, 'room:create', {
      name: 'Minh Anh',
      avatar: 'fox',
      password: 'dalat',
    });
    assert.equal(createRes.ok, true);
    const roomCode = createRes.data!.roomCode;
    assert.match(roomCode, /^[A-Z2-9]{6}$/, 'Mã phòng phải đúng 6 ký tự');
    assert.equal(createRes.data!.snapshot.room.hasPassword, true);
    console.log(`✓ Tạo phòng 6 ký tự (${roomCode}) có mật khẩu`);

    // 2. Sai mật khẩu bị từ chối
    const wrongPass = await emitAck(guest1, 'room:join', {
      roomCode,
      name: 'Quốc Bảo',
      avatar: 'owl',
      password: 'sai',
    });
    assert.equal(wrongPass.ok, false);
    assert.equal(wrongPass.code, 'WRONG_PASSWORD');
    console.log('✓ Kiểm tra mật khẩu trên server từ chối mật khẩu sai');

    // 3. Guest 1 vào phòng đúng mật khẩu & bật sẵn sàng
    const hostSeesJoin = waitForState(host, (s) => s.players.length === 2);
    const join1 = await emitAck<{
      playerId: string;
      sessionToken: string;
      snapshot: ClientRoomSnapshot;
    }>(guest1, 'room:join', {
      roomCode,
      name: 'Quốc Bảo',
      avatar: 'owl',
      password: 'dalat',
    });
    assert.equal(join1.ok, true);
    const guest1Token = join1.data!.sessionToken;
    const guest1Id = join1.data!.playerId;
    await hostSeesJoin;

    const readyRes = await emitAck(guest1, 'room:ready', { ready: true });
    assert.equal(readyRes.ok, true);
    console.log('✓ Guest 1 vào phòng và đồng bộ trạng thái sẵn sàng');

    // 4. Guest 1 không được quyền bắt đầu trò
    const forbiddenStart = await emitAck(guest1, 'room:start');
    assert.equal(forbiddenStart.ok, false);
    assert.equal(forbiddenStart.code, 'NOT_HOST');
    console.log('✓ Kiểm tra quyền chủ phòng: thành viên không thể tự bắt đầu');

    // 5. Chủ phòng bắt đầu Thật hay Thách
    const guestSeesStart = waitForState(
      guest1,
      (s) => s.room.status === 'playing' && s.game?.public.phase === 'CHOOSING'
    );
    const startRes = await emitAck(host, 'room:start');
    assert.equal(startRes.ok, true);
    const g1StartSnap = await guestSeesStart;
    assert.equal(g1StartSnap.game?.private.isMyTurn, false);
    console.log('✓ Bắt đầu ván Thật hay Thách đồng bộ 2 thiết bị');

    // 6. Guest 1 thử chọn Thật/Thách khi không phải lượt -> bị chặn
    const outOfTurn = await emitAck(guest1, 'game:action', {
      type: 'choose_mode',
      payload: { mode: 'truth' },
      actionId: 'act-oot-1',
    });
    assert.equal(outOfTurn.ok, false);
    assert.equal(outOfTurn.code, 'NOT_YOUR_TURN');

    // 7. Chủ phòng chọn Thách + kiểm tra chống thao tác trùng (duplicate actionId)
    const guestSeesCard = waitForState(
      guest1,
      (s) => s.game?.public.phase === 'PERFORMING' && Boolean(s.game.public.currentCard)
    );
    const chooseRes = await emitAck(host, 'game:action', {
      type: 'choose_mode',
      payload: { mode: 'dare' },
      actionId: 'act-choose-1',
    });
    assert.equal(chooseRes.ok, true);
    const cardSnap = await guestSeesCard;
    const firstCardId = (cardSnap.game!.public.currentCard as { id: string }).id;

    const dupChoose = await emitAck(host, 'game:action', {
      type: 'choose_mode',
      payload: { mode: 'dare' },
      actionId: 'act-choose-1',
    });
    assert.equal(dupChoose.ok, false);
    assert.equal(dupChoose.code, 'DUPLICATE_ACTION');
    console.log(`✓ Chọn Thách (Lá ${firstCardId}) & chặn thao tác trùng lặp`);

    // 8. Đổi bài 1 lần thành công, lần 2 bị chặn
    const reroll1 = await emitAck(host, 'game:action', {
      type: 'reroll_card',
      actionId: 'act-reroll-1',
    });
    assert.equal(reroll1.ok, true);
    const reroll2 = await emitAck(host, 'game:action', {
      type: 'reroll_card',
      actionId: 'act-reroll-2',
    });
    assert.equal(reroll2.ok, false);
    assert.equal(reroll2.code, 'NO_REROLLS_LEFT');
    console.log('✓ Đổi bài 1 lần đúng giới hạn, lần thứ 2 bị từ chối');

    // 9. Người vào muộn (Guest 2) giữa vòng -> waitingNextRound = true
    const joinLate = await emitAck<{ snapshot: ClientRoomSnapshot }>(guest2Late, 'room:join', {
      roomCode,
      name: 'Thảo Vy',
      avatar: 'lantern',
      password: 'dalat',
    });
    assert.equal(joinLate.ok, true);
    assert.equal(joinLate.data!.snapshot.game?.private.waitingNextRound, true);
    console.log('✓ Người vào muộn giữa vòng ở chế độ chờ vòng kế tiếp');

    // 10. Guest 1 xác nhận & thả phản ứng, sau đó mất mạng và kết nối lại bằng sessionToken
    const confirmRes = await emitAck(guest1, 'game:action', {
      type: 'confirm_other',
      actionId: 'act-confirm-1',
    });
    assert.equal(confirmRes.ok, true);
    const reactRes = await emitAck(guest1, 'game:action', {
      type: 'react',
      payload: { reaction: 'clap' },
      actionId: 'act-react-1',
    });
    assert.equal(reactRes.ok, true);

    const hostSeesDisconnect = waitForState(
      host,
      (s) => s.players.find((p) => p.id === guest1Id)?.connected === false
    );
    guest1.disconnect();
    await hostSeesDisconnect;

    const guest1Reconnected = await connectClient();
    const reconRes = await emitAck<{ snapshot: ClientRoomSnapshot }>(
      guest1Reconnected,
      'room:reconnect',
      { roomCode, sessionToken: guest1Token }
    );
    assert.equal(reconRes.ok, true);
    assert.equal(reconRes.data!.snapshot.me.playerId, guest1Id);
    assert.equal(reconRes.data!.snapshot.game?.private.hasConfirmed, true);
    console.log('✓ Mất mạng và kết nối lại giữ nguyên danh tính & trạng thái');

    // 11. Tạm dừng & tiếp tục
    assert.equal((await emitAck(host, 'room:control', { command: 'pause' })).ok, true);
    const blockedWhenPaused = await emitAck(host, 'game:action', {
      type: 'complete_turn',
      actionId: 'act-paused-1',
    });
    assert.equal(blockedWhenPaused.ok, false);
    assert.equal(blockedWhenPaused.code, 'GAME_PAUSED');
    assert.equal((await emitAck(host, 'room:control', { command: 'resume' })).ok, true);
    console.log('✓ Tạm dừng chặn hành động và tiếp tục hoạt động đúng');

    // 12. Hoàn thành vòng 1 -> sang vòng 2 -> người vào muộn tự động nhập cuộc
    assert.equal(
      (await emitAck(host, 'game:action', { type: 'complete_turn', actionId: 'act-done-1' })).ok,
      true
    );
    const lateNowActive = waitForState(
      guest2Late,
      (s) => s.game?.public.round === 2 && s.game?.private.waitingNextRound === false
    );
    assert.equal(
      (await emitAck(host, 'game:action', { type: 'next_turn', actionId: 'act-next-1' })).ok,
      true
    );
    const round2Snap = await lateNowActive;
    assert.equal(round2Snap.game?.public.activePlayerId, guest1Id);
    console.log('✓ Sang vòng 2: lượt chuyển sang Guest 1 và người vào muộn đã tự động nhập cuộc');

    // 13. Chuyển quyền chủ phòng & kết thúc ván về sảnh
    assert.equal(
      (await emitAck(host, 'room:transfer_host', { targetPlayerId: guest1Id })).ok,
      true
    );
    const backToLobby = waitForState(host, (s) => s.room.status === 'lobby');
    assert.equal(
      (await emitAck(guest1Reconnected, 'room:control', { command: 'end_game' })).ok,
      true
    );
    await backToLobby;
    console.log('✓ Chuyển quyền chủ phòng và kết thúc ván về sảnh phòng mượt mà');

    guest1Reconnected.disconnect();
    console.log('\nTẤT CẢ 13 KỊCH BẢN KIỂM THỬ ĐA PHIÊN ĐỀU ĐẠT!');
  } finally {
    host.disconnect();
    guest1.disconnect();
    guest2Late.disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi kiểm thử E2E:', err);
  process.exit(1);
});
