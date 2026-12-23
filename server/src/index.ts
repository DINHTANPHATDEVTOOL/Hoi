import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { createRoomStoreFromEnv } from './persistence.js';
import type { GameId, RoomInternal } from './types.js';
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

interface ChatMessageItem {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  text: string;
  time: number;
  isSpectator: boolean;
  deadChannel?: boolean;
}

/**
 * Tách Chat & Voice người đã bị loại trong Đêm Ở Hội (Ma Sói):
 * - Khi ván đang diễn ra (chưa GAME_OVER), người đã bị loại (hoặc khán giả) chỉ gửi Chat/Voice
 *   cho những người đã bị loại khác & khán giả — tuyệt đối không truyền cho người còn sống!
 */
function isMaSoiDeadOrSpectator(room: RoomInternal, playerId: string): boolean {
  if (!room.game || room.game.gameId !== 'dem-o-hoi' || room.game.phase === 'GAME_OVER') {
    return false;
  }
  const d = room.game.data as Record<string, any>;
  const aliveIds = (d.aliveIds as string[]) ?? [];
  return !aliveIds.includes(playerId);
}

function canDeliverMaSoiComm(room: RoomInternal, senderId: string, receiverId: string): boolean {
  if (!room.game || room.game.gameId !== 'dem-o-hoi' || room.game.phase === 'GAME_OVER') {
    return true;
  }
  const senderDead = isMaSoiDeadOrSpectator(room, senderId);
  if (!senderDead) return true; // Người sống nói/nhắn -> cả bàn nghe/thấy
  return isMaSoiDeadOrSpectator(room, receiverId); // Người đã bị loại -> chỉ người đã bị loại/khán giả nghe/thấy
}

type VoiceMode = 'open' | 'ptt' | 'listen' | 'deaf';
interface VoicePeerInfo {
  mode: VoiceMode;
  speaking: boolean;
  voiceSessionId: string;
}

const VALID_REACTIONS = new Set(['clap', 'cheers', 'laugh', 'flame', 'heart', 'spark']);
const VALID_VOICE_MODES = new Set<VoiceMode>(['open', 'ptt', 'listen', 'deaf']);

const chatHistoryByRoom = new Map<string, ChatMessageItem[]>();
const voiceStateByRoom = new Map<string, Map<string, VoicePeerInfo>>();

function broadcastVoicePeers(room: RoomInternal) {
  const roomVoice = voiceStateByRoom.get(room.code);
  const peers: Record<string, VoicePeerInfo> = {};
  if (roomVoice) {
    for (const p of room.players) {
      if (!p.connected) continue;
      const v = roomVoice.get(p.id);
      if (v) peers[p.id] = v;
    }
  }
  for (const player of room.players) {
    if (!player.socketId || !player.connected) continue;
    io.to(player.socketId).emit('voice:peers', { peers });
  }
}

function sendRoomSocialInit(socketId: string, room: RoomInternal) {
  const history = chatHistoryByRoom.get(room.code) ?? [];
  io.to(socketId).emit('room:chat_history', { messages: history });
  broadcastVoicePeers(room);
}

function cleanupPlayerVoice(roomCode: string, playerId: string, room: RoomInternal | null) {
  const roomVoice = voiceStateByRoom.get(roomCode);
  if (roomVoice) {
    roomVoice.delete(playerId);
    if (roomVoice.size === 0) voiceStateByRoom.delete(roomCode);
  }
  if (!room) {
    chatHistoryByRoom.delete(roomCode);
    voiceStateByRoom.delete(roomCode);
  } else {
    broadcastVoicePeers(room);
  }
}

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
        const isSpectatorJoin = room.status === 'playing';
        broadcastRoomState(
          room,
          isSpectatorJoin
            ? `${name} vừa vào ngồi xem ván đấu.`
            : `${name} vừa ngồi vào bàn chơi.`
        );
        sendRoomSocialInit(socket.id, room);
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
        sendRoomSocialInit(socket.id, room);
      }
    })
  );

  socket.on(
    'room:leave',
    safeHandler((ack?: unknown) => {
      const before = roomManager.getMemberBySocket(socket.id);
      const left = roomManager.leaveRoom(socket.id);
      if (before) {
        cleanupPlayerVoice(before.room.code, before.player.id, left?.room ?? null);
      }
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
      const rawGs = isPlainObject(payload.gameSettings) ? payload.gameSettings : undefined;
      const cleanGs = rawGs
        ? {
            ...(typeof rawGs.roundCount === 'number' && Number.isInteger(rawGs.roundCount) && rawGs.roundCount >= 4 && rawGs.roundCount <= 20
              ? { roundCount: rawGs.roundCount }
              : {}),
            ...(typeof rawGs.turnSeconds === 'number' && Number.isInteger(rawGs.turnSeconds) && rawGs.turnSeconds >= 5 && rawGs.turnSeconds <= 180
              ? { turnSeconds: rawGs.turnSeconds }
              : {}),
            ...(typeof rawGs.maxAttempts === 'number' && Number.isInteger(rawGs.maxAttempts) && rawGs.maxAttempts >= 2 && rawGs.maxAttempts <= 5
              ? { maxAttempts: rawGs.maxAttempts }
              : {}),
            ...(rawGs.uaVeMode === 'quick' || rawGs.uaVeMode === 'full'
              ? { uaVeMode: rawGs.uaVeMode as 'quick' | 'full' }
              : {}),
            ...(typeof rawGs.disableActionMissions === 'boolean'
              ? { disableActionMissions: rawGs.disableActionMissions }
              : {}),
            ...(typeof rawGs.tyPhuAutoRent === 'boolean'
              ? { tyPhuAutoRent: rawGs.tyPhuAutoRent }
              : {}),
            ...(typeof rawGs.caNguaPlayForRanking === 'boolean'
              ? { caNguaPlayForRanking: rawGs.caNguaPlayForRanking }
              : {}),
            ...(typeof rawGs.caNguaMandatoryKick === 'boolean'
              ? { caNguaMandatoryKick: rawGs.caNguaMandatoryKick }
              : {}),
          }
        : undefined;
      const result = roomManager.selectGame(socket.id, payload.gameId, cfgCheck.value, cleanGs);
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

  // Chỉ định / nhận / nhường quyền phát nhạc nền của bàn (1 thiết bị phát / phòng)
  socket.on(
    'room:music_controller',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu không hợp lệ.' });
        return;
      }
      const rawTarget = payload.targetPlayerId;
      const targetPlayerId =
        rawTarget === null || rawTarget === undefined ? null : asString(rawTarget, 64);
      if (rawTarget !== null && rawTarget !== undefined && !targetPlayerId) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Thành viên không hợp lệ.' });
        return;
      }
      const result = roomManager.setMusicController(socket.id, targetPlayerId);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      const msg = result.data.controllerName
        ? `${result.data.controllerName} đang phụ trách nhạc của bàn.`
        : 'Đã tắt quyền phát nhạc của bàn.';
      broadcastRoomState(result.data.room, msg);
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
    'room:vote_next_game',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu bầu trò không hợp lệ.' });
        return;
      }
      const rawGameId = asString(payload.gameId, 40);
      if (!rawGameId || !isValidGameId(rawGameId)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Trò chơi chưa hợp lệ.' });
        return;
      }
      const gameId: GameId = rawGameId;
      const result = roomManager.voteNextGame(socket.id, gameId);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(result.data.room);
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'room:play_next_game',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Dữ liệu đổi trò không hợp lệ.' });
        return;
      }
      const rawGameId = asString(payload.gameId, 40);
      if (!rawGameId || !isValidGameId(rawGameId)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Trò chơi chưa hợp lệ.' });
        return;
      }
      const actionId = asOptionalString(payload.actionId, 80) ?? undefined;
      const gameId: GameId = rawGameId;
      const result = roomManager.playNextGame(socket.id, gameId, actionId);
      if (!result.ok || !result.data) {
        safeAck(ack, result);
        return;
      }
      broadcastRoomState(
        result.data.room,
        result.data.started
          ? 'Sang trò mới rồi, chơi tiếp thôi!'
          : 'Đã chuyển về sảnh và chọn sẵn trò tiếp theo.'
      );
      safeAck(ack, { ok: true, started: result.data.started });
    })
  );

  socket.on(
    'room:control',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Lệnh điều khiển không hợp lệ.' });
        return;
      }
      const rawCmd = payload.command;
      const cmd = rawCmd === 'return_lobby' ? 'end_game' : rawCmd;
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

  // === CHAT TRỰC TIẾP TRONG PHÒNG ===
  socket.on(
    'room:chat',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!checkRateLimit(`chat:${socket.id}`, 20, 15_000)) {
        safeAck(ack, { ok: false, code: 'RATE_LIMITED', message: 'Bạn nhắn hơi nhanh, chờ một nhịp nhé.' });
        return;
      }
      const member = roomManager.getMemberBySocket(socket.id);
      if (!member) {
        safeAck(ack, { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' });
        return;
      }
      if (!isPlainObject(payload)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Tin nhắn không hợp lệ.' });
        return;
      }
      const text = asString(payload.text, 240);
      if (!text) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Nội dung tin nhắn trống.' });
        return;
      }
      const deadChannel = isMaSoiDeadOrSpectator(member.room, member.player.id);
      const msg: ChatMessageItem = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        playerId: member.player.id,
        playerName: member.player.name,
        avatar: member.player.avatar,
        text,
        time: Date.now(),
        isSpectator: member.room.status === 'playing' && !member.player.participating,
        ...(deadChannel ? { deadChannel: true } : {}),
      };
      // Tin nhắn kênh người đã bị loại không lưu vào lịch sử chung để tránh lộ cho người sống
      if (!deadChannel) {
        const list = chatHistoryByRoom.get(member.room.code) ?? [];
        list.push(msg);
        if (list.length > 60) list.splice(0, list.length - 60);
        chatHistoryByRoom.set(member.room.code, list);
      }

      for (const p of member.room.players) {
        if (!p.socketId || !p.connected) continue;
        if (!canDeliverMaSoiComm(member.room, member.player.id, p.id)) continue;
        io.to(p.socketId).emit('room:chat_message', msg);
      }
      safeAck(ack, { ok: true, data: msg });
    })
  );

  // === THẢ BIỂU CẢM ICON VẼ TAY TRỰC TIẾP ===
  socket.on(
    'room:reaction',
    safeHandler((payload: unknown, ack?: unknown) => {
      if (!checkRateLimit(`react:${socket.id}`, 12, 10_000)) {
        safeAck(ack, { ok: false, code: 'RATE_LIMITED', message: 'Thả biểu cảm từ từ thôi nhé!' });
        return;
      }
      const member = roomManager.getMemberBySocket(socket.id);
      if (!member) {
        safeAck(ack, { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' });
        return;
      }
      if (!isPlainObject(payload) || typeof payload.reaction !== 'string' || !VALID_REACTIONS.has(payload.reaction)) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Biểu cảm không hợp lệ.' });
        return;
      }
      const burst = {
        id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        playerId: member.player.id,
        playerName: member.player.name,
        avatar: member.player.avatar,
        reaction: payload.reaction,
        time: Date.now(),
      };
      for (const p of member.room.players) {
        if (!p.socketId || !p.connected) continue;
        io.to(p.socketId).emit('room:reaction_burst', burst);
      }
      safeAck(ack, { ok: true });
    })
  );

  // === VOICE TRỰC TIẾP (WEBRTC SIGNALING & TRẠNG THÁI MIC) ===
  socket.on(
    'voice:state',
    safeHandler((payload: unknown, ack?: unknown) => {
      const member = roomManager.getMemberBySocket(socket.id);
      if (!member) {
        safeAck(ack, { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' });
        return;
      }
      if (
        !isPlainObject(payload) ||
        typeof payload.mode !== 'string' ||
        !VALID_VOICE_MODES.has(payload.mode as VoiceMode)
      ) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Chế độ voice không hợp lệ.' });
        return;
      }
      const speaking = Boolean(payload.speaking);
      const voiceSessionId =
        typeof payload.voiceSessionId === 'string' && payload.voiceSessionId.trim()
          ? payload.voiceSessionId.trim().slice(0, 64)
          : socket.id;
      let roomVoice = voiceStateByRoom.get(member.room.code);
      if (!roomVoice) {
        roomVoice = new Map();
        voiceStateByRoom.set(member.room.code, roomVoice);
      }
      roomVoice.set(member.player.id, { mode: payload.mode as VoiceMode, speaking, voiceSessionId });
      broadcastVoicePeers(member.room);
      safeAck(ack, { ok: true });
    })
  );

  socket.on(
    'voice:signal',
    safeHandler((payload: unknown, ack?: unknown) => {
      const member = roomManager.getMemberBySocket(socket.id);
      if (!member) {
        safeAck(ack, { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' });
        return;
      }
      if (
        !isPlainObject(payload) ||
        typeof payload.targetPlayerId !== 'string' ||
        !isPlainObject(payload.data)
      ) {
        safeAck(ack, { ok: false, code: 'INVALID_INPUT', message: 'Tín hiệu voice không hợp lệ.' });
        return;
      }
      const target = member.room.players.find(
        (p) => p.id === payload.targetPlayerId && p.connected && p.socketId
      );
      if (!target || !target.socketId) {
        safeAck(ack, { ok: false, code: 'TARGET_OFFLINE', message: 'Người nhận đang ngoại tuyến.' });
        return;
      }
      io.to(target.socketId).emit('voice:signal', {
        fromPlayerId: member.player.id,
        data: payload.data,
      });
      safeAck(ack, { ok: true });
    })
  );

  // Chuyển tiếp gói âm thanh PCM nhẹ qua Socket.IO khi 2 máy bị chặn NAT/4G không nối P2P WebRTC được
  socket.on(
    'voice:relay_pcm',
    safeHandler((payload: unknown) => {
      const member = roomManager.getMemberBySocket(socket.id);
      if (!member || !isPlainObject(payload)) return;
      const sampleRate = Number(payload.sampleRate);
      if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 48000) return;
      const pcm = payload.pcm;
      if (!pcm) return;
      const byteLen =
        pcm instanceof Uint8Array
          ? pcm.byteLength
          : pcm instanceof ArrayBuffer
            ? pcm.byteLength
            : Buffer.isBuffer(pcm)
              ? pcm.byteLength
              : 0;
      if (byteLen === 0 || byteLen > 16_384) return;

      const roomVoice = voiceStateByRoom.get(member.room.code);
      for (const p of member.room.players) {
        if (p.id === member.player.id || !p.connected || !p.socketId) continue;
        if (!canDeliverMaSoiComm(member.room, member.player.id, p.id)) continue;
        const vState = roomVoice?.get(p.id);
        if (!vState || vState.mode === 'deaf') continue;
        io.to(p.socketId).emit('voice:relay_pcm', {
          fromPlayerId: member.player.id,
          sampleRate,
          pcm,
        });
      }
    })
  );

  socket.on(
    'disconnect',
    safeHandler(() => {
      const before = roomManager.getMemberBySocket(socket.id);
      const info = roomManager.handleDisconnect(socket.id);
      if (before) {
        cleanupPlayerVoice(before.room.code, before.player.id, info?.room ?? null);
      }
      if (info) {
        broadcastRoomState(info.room, `${info.playerName} tạm mất kết nối…`);
      }
    })
  );
});

// Kiểm tra đồng hồ, tự chuyển chủ phòng và dọn phòng bỏ hoang mỗi giây
setInterval(() => {
  const beforeCount = roomManager.exportRoomsForStorage().length;
  const updates = roomManager.tick();
  for (const u of updates) {
    broadcastRoomState(u.room, u.toast);
  }
  const afterCount = roomManager.exportRoomsForStorage().length;
  if (afterCount !== beforeCount) {
    schedulePersist();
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
