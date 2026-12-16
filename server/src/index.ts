import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import type { AvatarId, GameId, RoomInternal, TodConfig } from './types.js';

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

function broadcastRoomState(room: RoomInternal, toast?: string) {
  for (const player of room.players) {
    if (!player.socketId || !player.connected) continue;
    const snapshot = roomManager.buildClientSnapshot(room, player.id);
    io.to(player.socketId).emit('room:state', snapshot);
    if (toast) {
      io.to(player.socketId).emit('room:toast', { message: toast });
    }
  }
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'hoi-server', time: Date.now() });
});

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: { name: string; avatar: AvatarId; password?: string },
      ack?: (res: unknown) => void
    ) => {
      const result = roomManager.createRoom({
        socketId: socket.id,
        name: payload?.name ?? '',
        avatar: payload?.avatar ?? 'fox',
        password: payload?.password,
      });

      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        ack?.({ ok: true, data: { ...result.data, snapshot } });
        broadcastRoomState(room);
      }
    }
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; name: string; avatar: AvatarId; password?: string },
      ack?: (res: unknown) => void
    ) => {
      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomCode: payload?.roomCode ?? '',
        name: payload?.name ?? '',
        avatar: payload?.avatar ?? 'owl',
        password: payload?.password,
      });

      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        ack?.({ ok: true, data: { ...result.data, snapshot } });
        broadcastRoomState(room, `${payload.name.trim()} vừa vào phòng.`);
      }
    }
  );

  socket.on(
    'room:reconnect',
    (payload: { roomCode: string; sessionToken: string }, ack?: (res: unknown) => void) => {
      const result = roomManager.reconnectRoom({
        socketId: socket.id,
        roomCode: payload?.roomCode ?? '',
        sessionToken: payload?.sessionToken ?? '',
      });

      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }

      const room = roomManager.getRoom(result.data.roomCode);
      if (room) {
        const snapshot = roomManager.buildClientSnapshot(room, result.data.playerId);
        ack?.({ ok: true, data: { ...result.data, snapshot } });
        broadcastRoomState(room);
      }
    }
  );

  socket.on('room:leave', (ack?: (res: unknown) => void) => {
    const left = roomManager.leaveRoom(socket.id);
    if (left?.room) {
      broadcastRoomState(left.room, `${left.playerName} đã rời phòng.`);
    }
    ack?.({ ok: true });
  });

  socket.on('room:ready', (payload: { ready: boolean }, ack?: (res: unknown) => void) => {
    const result = roomManager.setReady(socket.id, Boolean(payload?.ready));
    if (!result.ok || !result.data) {
      ack?.(result);
      return;
    }
    broadcastRoomState(result.data.room);
    ack?.({ ok: true });
  });

  socket.on(
    'room:select_game',
    (
      payload: { gameId: GameId; todConfig?: Partial<TodConfig> },
      ack?: (res: unknown) => void
    ) => {
      const result = roomManager.selectGame(socket.id, payload.gameId, payload.todConfig);
      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }
      broadcastRoomState(result.data.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'room:transfer_host',
    (payload: { targetPlayerId: string }, ack?: (res: unknown) => void) => {
      const result = roomManager.transferHost(socket.id, payload?.targetPlayerId ?? '');
      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }
      broadcastRoomState(
        result.data.room,
        `Quyền chủ phòng đã chuyển cho ${result.data.newHostName}.`
      );
      ack?.({ ok: true });
    }
  );

  socket.on('room:start', (ack?: (res: unknown) => void) => {
    const result = roomManager.startGame(socket.id);
    if (!result.ok || !result.data) {
      ack?.(result);
      return;
    }
    broadcastRoomState(result.data.room, 'Ván chơi mới đã bắt đầu!');
    ack?.({ ok: true });
  });

  socket.on(
    'room:control',
    (
      payload: { command: 'pause' | 'resume' | 'end_game' | 'skip_turn' },
      ack?: (res: unknown) => void
    ) => {
      const result = roomManager.controlGame(socket.id, payload.command);
      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }
      const msgMap = {
        pause: 'Chủ phòng đã tạm dừng ván chơi.',
        resume: 'Ván chơi tiếp tục.',
        end_game: 'Đã kết thúc ván và quay về sảnh phòng.',
        skip_turn: 'Chủ phòng đã chuyển sang lượt tiếp theo.',
      };
      broadcastRoomState(result.data.room, msgMap[payload.command]);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:action',
    (
      payload: {
        type: string;
        payload?: Record<string, unknown>;
        actionId?: string;
      },
      ack?: (res: unknown) => void
    ) => {
      const result = roomManager.handleGameAction(socket.id, payload);
      if (!result.ok || !result.data) {
        ack?.(result);
        return;
      }
      broadcastRoomState(result.data.room);
      ack?.({ ok: true });
    }
  );

  socket.on('disconnect', () => {
    const info = roomManager.handleDisconnect(socket.id);
    if (info) {
      broadcastRoomState(info.room, `${info.playerName} tạm mất kết nối…`);
    }
  });
});

// Kiểm tra đồng hồ và tự chuyển chủ phòng mỗi giây trên server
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

httpServer.listen(PORT, () => {
  console.log(`[HỘI server] listening on http://localhost:${PORT}`);
});
