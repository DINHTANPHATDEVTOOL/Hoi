import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { createRoomStoreFromEnv } from './persistence.js';
import type { RoomInternal } from './types.js';
import {
  asOptionalString,
  asString,
  isPlainObject,
  isValidAvatar,
  isValidGameId,
  validatePartialTodConfig,
} from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

const PORT = Number(process.env.PORT ?? 3101);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager();
const roomStore = createRoomStoreFromEnv(path.resolve(__dirname, '../data/rooms.snapshot.json'));

// Tự động lưu trạng thái phòng (debounce 250ms) để chống mất phòng khi server khởi động lại
let persistTimer: NodeJS.Timeout | null = null;
function schedulePersist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void roomStore.saveAll(roomManager.exportRoomsForStorage());
  }, 250);
}

async function flushPersist() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  await roomStore.saveAll(roomManager.exportRoomsForStorage());
}

// Rate limiting nhẹ cho tạo phòng & thử mật khẩu sai (chống spam / brute-force)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function broadcastRoomState(room: RoomInternal, toast?: string) {
  schedulePersist();
  for (const player of room.players) {
    if (!player.socketId || !player.connected) continue;
    const snapshot = roomManager.buildClientSnapshot(room, player.id);
    io.to(player.socketId).emit('room:state', snapshot);
    if (toast) {
      io.to(player.socketId).emit('room:toast', { message: toast });
    }
  }
}

function safeAck(ack: unknown, response: unknown) {
  if (typeof ack === 'function') {
    ack(response);
  }
}

function safeHandler<T extends unknown[]>(
  fn: (...args: T) => void
): (...args: T) => void {
  return (...args: T) => {
    try {
      fn(...args);
    } catch (err) {
      console.error('[HỘI server] Lỗi khi xử lý sự kiện socket:', err);
      const lastArg = args[args.length - 1];
      safeAck(lastArg, {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Dữ liệu gửi lên không hợp lệ.',
      });
    }
  };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'hoi-server', storage: roomStore.kind, time: Date.now() });
});

io.on('connection', (socket) => {
  const clientIp = socket.handshake.address || socket.id;

  socket.on(
    'room:create',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!checkRateLimit(`create:${clientIp}`, 15, 60_000)) {
        safeAck(ack, {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Bạn tạo phòng quá nhanh, vui lòng thử lại sau ít phút.',
        });
        return;
      }
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu tạo phòng không hợp lệ.' });
        return;
      }

      const name = asString(payload.name, 20);
      const password = asOptionalString(payload.password, 32);
      if (!name || password === null) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Tên hiển thị hoặc mật khẩu không hợp lệ.' });
        return;
      }
      const avatar = isValidAvatar(payload.avatar) ? payload.avatar : 'fox';

      const result = roomManager.createRoom({
        socketId: socket.id,
        name,
        avatar,
        password,
      });

      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }

      if (result.data.oldRoomLeft?.room) {
        broadcastRoomState(
          result.data.oldRoomLeft.room,
          `${result.data.oldRoomLeft.playerName} đã rời bàn chơi.`
        );
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        safeAck(ack, {
          ok: true,
          data: {
            roomCode: result.data.roomCode,
            playerId: result.data.playerId,
            sessionToken: result.data.sessionToken,
            snapshot,
          },
        });
        broadcastRoomState(room);
      }
    })
  );

  socket.on(
    'room:join',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu vào phòng không hợp lệ.' });
        return;
      }

      const roomCode = asString(payload.roomCode, 10);
      const name = asString(payload.name, 20);
      const password = asOptionalString(payload.password, 32);
      if (!roomCode || !name || password === null) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Mã phòng, tên hoặc mật khẩu không hợp lệ.' });
        return;
      }
      if (!checkRateLimit(`join:${clientIp}:${roomCode.toUpperCase()}`, 25, 60_000)) {
        safeAck(ack, {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Bạn thử vào phòng quá nhiều lần, vui lòng chờ một lát.',
        });
        return;
      }
      const avatar = isValidAvatar(payload.avatar) ? payload.avatar : 'owl';

      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomCode,
        name,
        avatar,
        password,
      });

      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }

      if (result.data.oldRoomLeft?.room) {
        broadcastRoomState(
          result.data.oldRoomLeft.room,
          `${result.data.oldRoomLeft.playerName} đã rời bàn chơi.`
        );
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        safeAck(ack, {
          ok: true,
          data: {
            roomCode: result.data.roomCode,
            playerId: result.data.playerId,
            sessionToken: result.data.sessionToken,
            snapshot,
          },
        });
        broadcastRoomState(room, `${name} vừa ngồi vào bàn chơi.`);
      }
    })
  );

  socket.on(
    'room:reconnect',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu kết nối lại không hợp lệ.' });
        return;
      }
      const roomCode = asString(payload.roomCode, 10);
      const sessionToken = asString(payload.sessionToken, 128);
      if (!roomCode || !sessionToken) {
        safeAck(ack, { ok: false, code: 'INVALID_SESSION', message: 'Phiên kết nối không hợp lệ.' });
        return;
      }

      const result = roomManager.reconnectRoom({
        socketId: socket.id,
        roomCode,
        sessionToken,
      });

      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        safeAck(ack, { ok: true, data: { ...result.data, snapshot } });
        broadcastRoomState(room);
      }
    })
  );

  socket.on(
    'room:leave',
    safeHandler((ack?: unknown) => {
      const left = roomManager.leaveRoom(socket.id);
      if (left?.room) {
        broadcastRoomState(left.room, `${left.playerName} đã rời bàn chơi.`);
      } else if (left) {
        schedulePersist();
      }
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:ready',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload) || typeof payload.ready !== 'boolean') {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Trạng thái sẵn sàng không hợp lệ.' });
        return;
      }
      const result = roomManager.setReady(socket.id, payload.ready);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(result.data.room);
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:select_game',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload) || !isValidGameId(payload.gameId)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Mã trò chơi không hợp lệ.' });
        return;
      }
      const cfgCheck = validatePartialTodConfig(payload.todConfig);
      if (!cfgCheck.ok) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: cfgCheck.message });
        return;
      }
      const result = roomManager.selectGame(socket.id, payload.gameId, cfgCheck.value);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(result.data.room);
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:transfer_host',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu chuyển quyền không hợp lệ.' });
        return;
      }
      const targetPlayerId = asString(payload.targetPlayerId, 64);
      if (!targetPlayerId) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Không rõ người nhận quyền.' });
        return;
      }
      const result = roomManager.transferHost(socket.id, targetPlayerId);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(
        result.data.room,
        `Quyền chủ phòng đã chuyển cho ${result.data.newHostName}.`
      );
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:start',
    safeHandler((ack?: unknown) => {
      const result = roomManager.startGame(socket.id);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(result.data.room, 'Ván chơi mới đã bắt đầu!');
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:control',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Lệnh điều khiển không hợp lệ.' });
        return;
      }
      const cmd = payload.command;
      if (cmd !== 'pause' && cmd !== 'resume' && cmd !== 'end_game' && cmd !== 'skip_turn') {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Lệnh điều khiển không hợp lệ.' });
        return;
      }
      const result = roomManager.controlGame(socket.id, cmd);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      const msgMap = {
        pause: 'Chủ phòng đã tạm dừng ván chơi.',
        resume: 'Ván chơi tiếp tục.',
        end_game: 'Đã kết thúc ván và quay về sảnh phòng.',
        skip_turn: 'Chủ phòng đã chuyển sang lượt tiếp theo.',
      };
      broadcastRoomState(result.data.room, msgMap[cmd]);
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'game:action',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ.' });
        return;
      }
      const type = asString(payload.type, 40);
      const actionId = asOptionalString(payload.actionId, 80);
      if (!type || actionId === null) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ.' });
        return;
      }
      const innerPayload = isPlainObject(payload.payload) ? payload.payload : {};

      const result = roomManager.handleGameAction(socket.id, {
        type,
        payload: innerPayload,
        actionId,
      });

      if (!result.ok) {
        // Nếu hết giờ dẫn tới PHASE_CHANGED, vẫn đồng bộ snapshot mới nhất cho cả phòng
        if (result.code === 'PHASE_CHANGED') {
          const member = roomManager.getMemberBySocket(socket.id);
          if (member) broadcastRoomState(member.room, 'Hết giờ! Kết thúc lượt diễn tả.');
        }
        safeAck(ack, result);
        return;
      }
      if (result.data) {
        broadcastRoomState(result.data.room);
      }
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'disconnect',
    safeHandler(() => {
      const info = roomManager.handleDisconnect(socket.id);
      if (info) {
        broadcastRoomState(info.room, `${info.playerName} tạm mất kết nối…`);
      }
    })
  );
});

// Kiểm tra đồng hồ, tự chuyển chủ phòng và dọn phòng bỏ hoang mỗi giây
setInterval(() => {
  const updates = roomManager.tick();
  for (const u of updates) {
    broadcastRoomState(u.room, u.toast);
  }
}, 1000);

// Phục vụ bản build production của client (Single-service deployment)
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

async function boot() {
  const saved = await roomStore.loadAll();
  const restoredCount = roomManager.restoreRoomsFromStorage(saved);
  httpServer.listen(PORT, () => {
    console.log(
      `[HỘI server] listening on http://localhost:${PORT} (storage: ${roomStore.kind}, restored: ${restoredCount})`
    );
  });
}

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    void flushPersist().finally(() => process.exit(0));
  });
}

void boot();
