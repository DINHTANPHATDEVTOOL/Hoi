import crypto from 'node:crypto';
import {
  GAME_PLAYER_LIMITS,
  type ActionResult,
  type AvatarId,
  type ClientRoomSnapshot,
  type GameId,
  type GameRoomSettings,
  type RoomInternal,
  type RoomPlayerInternal,
  type TodCard,
  type TodConfig,
  type TodMode,
} from './types.js';
import { TRUTH_OR_DARE_DECK } from './data/truthOrDareDeck.js';
import {
  admitLateJoinerTripMissions,
  buildExtraGameView,
  handleExtraGameAction,
  handlePlayerLeftExtraGame,
  initExtraGame,
  skipStuckTurnExtraGame,
} from './extraGames.js';
import { deserializeRoom, serializeRoom, type SerializedRoom } from './persistence.js';
import { tickMaSoiTimer } from './maSoiGame.js';
import { tickUaVeTimer } from './uaVeGiVayGame.js';
import { tickMeoQuayTimer } from './meoQuayGame.js';
import { tickLuNgonTuTimer } from './luNgonTuGame.js';
import { tickCaDaoTimer } from './caDaoTucNguGame.js';
import { tickNoiLienCoiTimer } from './noiLienCoiGame.js';
import {
  handleChotDonPlayerDisconnect,
  handleChotDonPlayerReconnect,
  tickChotDonTimer,
} from './chotDonGame.js';
import { tickGianhMicTimer } from './gianhMicGame.js';
import {
  handleNhiemVuLateJoin,
  tickNhiemVuTrongBanTimer,
} from './nhiemVuTrongBanGame.js';
import {
  handleCaNguaPlayerDisconnect,
  handleCaNguaPlayerReconnect,
} from './coCaNguaGame.js';
import {
  handleTyPhuPlayerDisconnect,
  handleTyPhuPlayerReconnect,
  tickTyPhuTimer,
} from './coTyPhuGame.js';
import { isValidGameId } from './validation.js';

const HOST_TRANSFER_MS = Number(process.env.HOST_TRANSFER_MS ?? 90_000);
const ROOM_IDLE_MS = Number(process.env.ROOM_IDLE_TIMEOUT_MINUTES ?? 120) * 60_000;
const TRIP_ROOM_IDLE_MS = 48 * 60 * 60_000;
const ROOM_ABANDON_MS = 30 * 60_000;
const MAX_PROCESSED_ACTIONS = 500;

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MAX_PLAYERS = 12;
const FINISHED_GAME_PHASES = new Set(['GAME_OVER', 'CLOSING', 'SETTLEMENT']);

function hashPassword(raw: string): string {
  return crypto.createHash('sha256').update(`hoi-room:${raw.trim()}`).digest('hex');
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function generateToken(): string {
  return crypto.randomBytes(18).toString('hex');
}

export class RoomManager {
  private rooms = new Map<string, RoomInternal>();
  private socketToMember = new Map<string, { roomCode: string; playerId: string }>();

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Không thể tạo mã phòng duy nhất');
  }

  public getRoom(code: string): RoomInternal | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  public getMemberBySocket(socketId: string): { room: RoomInternal; player: RoomPlayerInternal } | null {
    const ref = this.socketToMember.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player) return null;
    return { room, player };
  }

  public createRoom(params: {
    socketId: string;
    name: string;
    avatar: AvatarId;
    password?: string;
  }): ActionResult<{
    roomCode: string;
    playerId: string;
    sessionToken: string;
    oldRoomLeft?: { room: RoomInternal | null; playerName: string } | null;
  }> {
    const cleanName = params.name.trim().slice(0, 20);
    if (!cleanName) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Vui lòng nhập tên hiển thị.' };
    }

    // Chỉ rời phòng cũ SAU khi dữ liệu tạo phòng mới đã hợp lệ
    const oldRoomLeft = this.leaveRoom(params.socketId);

    const code = this.generateUniqueCode();
    const playerId = generateId('pl');
    const sessionToken = generateToken();
    const now = Date.now();

    const host: RoomPlayerInternal = {
      id: playerId,
      sessionToken,
      socketId: params.socketId,
      name: cleanName,
      avatar: params.avatar,
      isReady: true,
      connected: true,
      participating: true,
      joinedAt: now,
      disconnectedAt: null,
    };

    const room: RoomInternal = {
      code,
      passwordHash: params.password?.trim() ? hashPassword(params.password) : null,
      hostId: playerId,
      musicControllerId: playerId,
      status: 'lobby',
      selectedGameId: 'truth-or-dare',
      todConfig: {
        level: 'sau-sac',
        timerSeconds: 60,
        totalRounds: 8,
        rerollsPerPlayer: 1,
      },
      gameSettings: {},
      gameSettingsByGame: {},
      players: [host],
      game: null,
      nextGameVotes: {},
      version: 1,
      processedActionIds: new Set(),
      createdAt: now,
      updatedAt: now,
    };

    this.rooms.set(code, room);
    this.socketToMember.set(params.socketId, { roomCode: code, playerId });

    return { ok: true, data: { roomCode: code, playerId, sessionToken, oldRoomLeft } };
  }

  public joinRoom(params: {
    socketId: string;
    roomCode: string;
    name: string;
    avatar: AvatarId;
    password?: string;
  }): ActionResult<{
    roomCode: string;
    playerId: string;
    sessionToken: string;
    oldRoomLeft?: { room: RoomInternal | null; playerName: string } | null;
  }> {
    const code = params.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: `Không thấy bàn ${code}. Kiểm tra lại mã thử nha.` };
    }

    // Nếu socket này ĐÃ ở đúng phòng này rồi, trả nguyên phiên hiện tại (không rời/xóa phòng!)
    const existingMember = this.getMemberBySocket(params.socketId);
    if (existingMember && existingMember.room.code === code) {
      return {
        ok: true,
        data: {
          roomCode: code,
          playerId: existingMember.player.id,
          sessionToken: existingMember.player.sessionToken,
          oldRoomLeft: null,
        },
      };
    }

    if (room.players.length >= MAX_PLAYERS) {
      return { ok: false, code: 'ROOM_FULL', message: 'Phòng đã đủ 12 người chơi.' };
    }

    if (room.passwordHash) {
      const provided = params.password?.trim() ?? '';
      if (!provided || hashPassword(provided) !== room.passwordHash) {
        return { ok: false, code: 'WRONG_PASSWORD', message: 'Mật khẩu chưa đúng rồi, hỏi lại chủ bàn thử nha.' };
      }
    }

    const baseName = params.name.trim().slice(0, 20);
    if (!baseName) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Vui lòng nhập tên hiển thị.' };
    }

    // CHỈ rời phòng cũ sau khi mọi kiểm tra (mã phòng, sức chứa, mật khẩu) của phòng mới đều ĐẠT
    const oldRoomLeft = this.leaveRoom(params.socketId);

    // Nếu trùng tên trong cùng phòng, tự thêm số (2), (3)... để tránh nhầm khi bình chọn
    let cleanName = baseName;
    let suffix = 2;
    while (room.players.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
      const tag = ` (${suffix})`;
      cleanName = `${baseName.slice(0, Math.max(1, 20 - tag.length))}${tag}`;
      suffix += 1;
    }

    const playerId = generateId('pl');
    const sessionToken = generateToken();
    const now = Date.now();
    const isPlaying = room.status === 'playing';

    const player: RoomPlayerInternal = {
      id: playerId,
      sessionToken,
      socketId: params.socketId,
      name: cleanName,
      avatar: params.avatar,
      isReady: false,
      connected: true,
      // Người vào muộn khi ván đang chạy sẽ chờ tham gia ở vòng hợp lệ tiếp theo
      participating: !isPlaying,
      joinedAt: now,
      disconnectedAt: null,
    };

    room.players.push(player);
    // Nếu vào muộn khi Nhiệm vụ chuyến đi đang diễn ra (ACTIVE_TRIP), cấp ngay 2 mật lệnh riêng
    if (isPlaying && room.game?.gameId === 'trip-missions') {
      admitLateJoinerTripMissions(room, player);
    }
    // Nếu vào muộn khi Nhiệm Vụ Trong Bàn còn >= 2 phút, cấp ngay 1 nhiệm vụ bí mật
    if (isPlaying && room.game?.gameId === 'nhiem-vu-trong-ban') {
      handleNhiemVuLateJoin(room, player.id);
    }
    room.version += 1;
    room.updatedAt = now;
    this.socketToMember.set(params.socketId, { roomCode: code, playerId });

    return { ok: true, data: { roomCode: code, playerId, sessionToken, oldRoomLeft } };
  }

  public reconnectRoom(params: {
    socketId: string;
    roomCode: string;
    sessionToken: string;
  }): ActionResult<{ roomCode: string; playerId: string }> {
    const code = params.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }

    const player = room.players.find((p) => p.sessionToken === params.sessionToken);
    if (!player) {
      return { ok: false, code: 'INVALID_SESSION', message: 'Phiên kết nối không hợp lệ.' };
    }

    if (player.socketId && player.socketId !== params.socketId) {
      this.socketToMember.delete(player.socketId);
    }

    player.socketId = params.socketId;
    player.connected = true;
    player.disconnectedAt = null;
    if (room.game?.gameId === 'chot-don-cai-nay') {
      handleChotDonPlayerReconnect(room, player.id);
    } else if (room.game?.gameId === 'co-ca-ngua') {
      handleCaNguaPlayerReconnect(room, player.id);
    } else if (room.game?.gameId === 'co-ty-phu') {
      handleTyPhuPlayerReconnect(room, player.id);
    }
    room.version += 1;
    room.updatedAt = Date.now();

    this.socketToMember.set(params.socketId, { roomCode: code, playerId: player.id });
    return { ok: true, data: { roomCode: code, playerId: player.id } };
  }

  public handleDisconnect(socketId: string): { room: RoomInternal; playerName: string } | null {
    const member = this.getMemberBySocket(socketId);
    if (!member) return null;

    const { room, player } = member;
    this.socketToMember.delete(socketId);

    if (player.socketId === socketId) {
      player.socketId = null;
      player.connected = false;
      player.disconnectedAt = Date.now();
      if (room.game?.gameId === 'chot-don-cai-nay') {
        handleChotDonPlayerDisconnect(room, player.id);
      } else if (room.game?.gameId === 'co-ca-ngua') {
        handleCaNguaPlayerDisconnect(room, player.id);
      } else if (room.game?.gameId === 'co-ty-phu') {
        handleTyPhuPlayerDisconnect(room, player.id);
      }
      room.version += 1;
      room.updatedAt = Date.now();
    }

    return { room, playerName: player.name };
  }

  public leaveRoom(socketId: string): { room: RoomInternal | null; roomCode: string; playerName: string } | null {
    const member = this.getMemberBySocket(socketId);
    if (!member) return null;

    const { room, player } = member;
    this.socketToMember.delete(socketId);

    room.players = room.players.filter((p) => p.id !== player.id);
    if (room.nextGameVotes) {
      delete room.nextGameVotes[player.id];
    }

    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return { room: null, roomCode: room.code, playerName: player.name };
    }

    if (room.hostId === player.id) {
      const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
      room.hostId = nextHost.id;
      nextHost.isReady = true;
    }

    // Rời phòng thì dừng quyền phát nhạc của phòng (không tự chuyển phát sang máy khác)
    if (room.musicControllerId === player.id) {
      room.musicControllerId = null;
    }

    if (room.game) {
      if (room.game.gameId === 'truth-or-dare') {
        const prevActiveId = room.game.activePlayerId;
        const oldIdx = room.game.turnQueue.indexOf(player.id);
        room.game.turnQueue = room.game.turnQueue.filter((id) => id !== player.id);
        if (room.game.turnQueue.length < 2) {
          room.game = null;
          room.status = 'lobby';
        } else if (prevActiveId === player.id) {
          // Khi người đang giữ lượt rời phòng, chuyển chính xác tới người kế tiếp (không bỏ qua B khi A rời!)
          const nextIdx = (oldIdx >= 0 ? oldIdx : 0) % room.game.turnQueue.length;
          this.advanceToNextTurn(room, nextIdx);
        } else {
          // Giữ đúng người giữ lượt nếu người đứng trước họ rời phòng
          const newIdx = room.game.turnQueue.indexOf(prevActiveId);
          if (newIdx >= 0) room.game.turnIndex = newIdx;
        }
      } else {
        handlePlayerLeftExtraGame(room, player.id);
      }
    }

    room.version += 1;
    room.updatedAt = Date.now();
    return { room, roomCode: room.code, playerName: player.name };
  }

  public setReady(socketId: string, ready: boolean): ActionResult<{ room: RoomInternal }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) {
      return { ok: false, code: 'INVALID_SESSION', message: 'Bạn chưa ở trong phòng.' };
    }
    const { room, player } = member;
    if (room.status !== 'lobby') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ đổi trạng thái sẵn sàng ở sảnh.' };
    }
    player.isReady = ready;
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room } };
  }

  public selectGame(
    socketId: string,
    gameId: GameId,
    todConfig?: Partial<TodConfig>,
    gameSettings?: Partial<GameRoomSettings>
  ): ActionResult<{ room: RoomInternal }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    if (room.hostId !== player.id) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới được chọn trò và cấu hình.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hãy kết thúc ván hiện tại trước khi đổi trò.' };
    }
    const prevGameId = room.selectedGameId;
    room.selectedGameId = gameId;
    if (todConfig) {
      room.todConfig = { ...room.todConfig, ...todConfig };
    }
    if (!room.gameSettingsByGame) room.gameSettingsByGame = {};
    if (gameSettings) {
      room.gameSettingsByGame[gameId] = {
        ...(room.gameSettingsByGame[gameId] ?? {}),
        ...gameSettings,
      };
    }
    // Cô lập cài đặt theo từng trò: đổi trò khác sẽ lấy cấu hình riêng của trò đó, không bị rò rỉ thời gian/số vòng từ trò cũ
    room.gameSettings = { ...(room.gameSettingsByGame[gameId] ?? {}) };
    if (prevGameId !== gameId && !gameSettings && !room.gameSettingsByGame[gameId]) {
      room.gameSettings = {};
    }
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room } };
  }

  public transferHost(socketId: string, targetPlayerId: string): ActionResult<{ room: RoomInternal; newHostName: string }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    if (room.hostId !== player.id) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới được chuyển quyền.' };
    }
    const target = room.players.find((p) => p.id === targetPlayerId && p.connected);
    if (!target) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy thành viên đang trực tuyến này.' };
    }
    room.hostId = target.id;
    target.isReady = true;
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room, newHostName: target.name } };
  }

  /**
   * Chỉ định / nhận / nhường quyền phát nhạc nền của bàn.
   * - Trong phòng chỉ có tối đa 1 thiết bị được phép phát nhạc nền (musicControllerId).
   * - Chủ phòng có thể chỉ định bất kỳ thành viên nào (hoặc tắt bằng null).
   * - Người đang phụ trách có thể nhường quyền (null).
   * - Thành viên khác có thể bấm "Nhận quyền phát nhạc" khi bàn chưa có người phụ trách.
   */
  public setMusicController(
    socketId: string,
    targetPlayerId: string | null
  ): ActionResult<{ room: RoomInternal; controllerName: string | null }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    const isHost = room.hostId === player.id;
    const isCurrentController = room.musicControllerId === player.id;

    if (targetPlayerId === null) {
      if (!isHost && !isCurrentController) {
        return {
          ok: false,
          code: 'NOT_HOST',
          message: 'Chỉ chủ phòng hoặc người đang phụ trách nhạc mới dừng quyền phát.',
        };
      }
      room.musicControllerId = null;
      room.version += 1;
      room.updatedAt = Date.now();
      return { ok: true, data: { room, controllerName: null } };
    }

    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy thành viên trong phòng.' };
    }

    const canClaimUnassigned = room.musicControllerId === null && target.id === player.id;
    if (!isHost && !canClaimUnassigned) {
      return {
        ok: false,
        code: 'NOT_HOST',
        message: 'Chỉ chủ phòng mới được chỉ định hoặc chuyển quyền phát nhạc sang máy khác.',
      };
    }

    room.musicControllerId = target.id;
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room, controllerName: target.name } };
  }

  public startGame(socketId: string): ActionResult<{ room: RoomInternal }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    if (room.hostId !== player.id) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới có thể bắt đầu ván.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván chơi đang diễn ra, hãy kết thúc trước khi bắt đầu ván mới.' };
    }
    const limits = GAME_PLAYER_LIMITS[room.selectedGameId];
    const activePlayers = room.players.filter((p) => p.connected);
    if (activePlayers.length < limits.min) {
      return {
        ok: false,
        code: 'NOT_ENOUGH_PLAYERS',
        message: `Cần tối thiểu ${limits.min} người chơi trực tuyến để bắt đầu.`,
      };
    }

    // Mọi người có mặt trong sảnh đều tham gia từ vòng 1
    room.players.forEach((p) => {
      p.participating = p.connected;
    });

    room.status = 'playing';
    room.nextGameVotes = {};
    room.processedActionIds.clear();

    if (room.selectedGameId !== 'truth-or-dare') {
      room.game = initExtraGame(room.selectedGameId, room);
      room.version += 1;
      room.updatedAt = Date.now();
      return { ok: true, data: { room } };
    }

    const queue = activePlayers.map((p) => p.id);
    const rerollsByPlayer: Record<string, number> = {};
    queue.forEach((id) => {
      rerollsByPlayer[id] = room.todConfig.rerollsPerPlayer;
    });

    const chooseTimerMs = room.todConfig.timerSeconds > 0 ? 30_000 : null;

    room.game = {
      gameId: 'truth-or-dare',
      phase: 'CHOOSING',
      round: 1,
      totalRounds: room.todConfig.totalRounds,
      turnQueue: queue,
      turnIndex: 0,
      activePlayerId: queue[0],
      chosenMode: null,
      currentCard: null,
      usedCardIds: [],
      rerollsByPlayer,
      confirmations: [],
      reactions: { clap: 0, cheers: 0, spark: 0 },
      reactedBy: {},
      lastOutcome: null,
      endsAt: chooseTimerMs ? Date.now() + chooseTimerMs : null,
      pausedRemainingMs: null,
      paused: false,
      history: [],
    };
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room } };
  }

  public controlGame(
    socketId: string,
    command: 'pause' | 'resume' | 'end_game' | 'skip_turn'
  ): ActionResult<{ room: RoomInternal }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    if (room.hostId !== player.id) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới có quyền điều khiển ván.' };
    }
    if (!room.game) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa có ván chơi nào đang diễn ra.' };
    }

    const now = Date.now();
    if (command === 'pause') {
      if (!room.game.paused) {
        room.game.paused = true;
        // Chỉ ghi đè pausedRemainingMs khi đồng hồ đang chạy (tránh xóa mất giá trị đang giữ bởi chờ kết nối)
        if (room.game.endsAt !== null) {
          room.game.pausedRemainingMs = Math.max(0, room.game.endsAt - now);
          room.game.endsAt = null;
        }
        if (room.game.gameId === 'nhiem-vu-trong-ban') {
          (room.game.data as Record<string, unknown>).pausedAt = now;
        }
      }
    } else if (command === 'resume') {
      if (room.game.paused) {
        room.game.paused = false;
        const hasDisconnectPause =
          room.game.gameId === 'chot-don-cai-nay' &&
          Boolean((room.game.data as Record<string, unknown>).disconnectPause);
        // Chỉ khởi động lại đồng hồ khi KHÔNG còn lý do tạm dừng nào (cũng không đang chờ kết nối)
        if (!hasDisconnectPause) {
          room.game.endsAt =
            room.game.pausedRemainingMs !== null ? now + room.game.pausedRemainingMs : null;
          room.game.pausedRemainingMs = null;
        }
        // Đồng bộ lại hạn đấu giá Cờ Tỷ Phú sau Tạm dừng/Tiếp tục để server và UI dùng cùng 1 mốc
        if (
          room.game.gameId === 'co-ty-phu' &&
          room.game.phase === 'AUCTION' &&
          room.game.endsAt !== null
        ) {
          const d = room.game.data as Record<string, any>;
          if (d.auction && typeof d.auction === 'object') {
            d.auction.endsAt = room.game.endsAt;
          }
        }
        // Đồng bộ lại mốc hết giờ chính, hạn xác nhận claim và cooldown nhiệm vụ trong Nhiệm Vụ Trong Bàn
        if (room.game.gameId === 'nhiem-vu-trong-ban') {
          const d = room.game.data as Record<string, any>;
          const pausedAt = typeof d.pausedAt === 'number' ? d.pausedAt : null;
          const pauseDelta = pausedAt !== null ? Math.max(0, now - pausedAt) : 0;
          d.pausedAt = null;
          if (room.game.phase === 'ACTIVE' && room.game.endsAt !== null) {
            d.matchEndsAt = room.game.endsAt;
          }
          if (pauseDelta > 0) {
            if (d.claims && typeof d.claims === 'object') {
              for (const claim of Object.values(d.claims as Record<string, { status: string; expiresAt: number }>)) {
                if (claim.status === 'pending') {
                  claim.expiresAt += pauseDelta;
                }
              }
            }
            if (d.activeMissions && typeof d.activeMissions === 'object') {
              for (const slot of Object.values(d.activeMissions as Record<string, { assignedAt: number }>)) {
                slot.assignedAt += pauseDelta;
              }
            }
          }
        }
      }
    } else if (command === 'end_game') {
      room.game = null;
      room.status = 'lobby';
      room.nextGameVotes = {};
      room.players.forEach((p) => {
        p.participating = true;
        p.isReady = p.id === room.hostId;
      });
    } else if (command === 'skip_turn') {
      if (room.game.gameId === 'truth-or-dare') {
        this.finishCurrentTurn(room, 'skipped');
      } else {
        skipStuckTurnExtraGame(room);
      }
    }

    room.version += 1;
    room.updatedAt = now;
    return { ok: true, data: { room } };
  }

  public voteNextGame(
    socketId: string,
    gameId: GameId
  ): ActionResult<{ room: RoomInternal }> {
    const ref = this.socketToMember.get(socketId);
    if (!ref) return { ok: false, code: 'INVALID_SESSION', message: 'Phiên chơi không tồn tại.' };
    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Không thấy bàn này.' };
    const isFinished =
      room.status === 'lobby' ||
      (room.game !== null && FINISHED_GAME_PHASES.has(room.game.phase));
    if (!isFinished) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chờ hết ván này rồi bầu trò tiếp theo nha.' };
    }
    if (!isValidGameId(gameId)) {
      return { ok: false, code: 'GAME_NOT_IMPLEMENTED', message: 'Trò chơi chưa hợp lệ.' };
    }
    if (!room.nextGameVotes) room.nextGameVotes = {};
    if (room.nextGameVotes[ref.playerId] === gameId) {
      delete room.nextGameVotes[ref.playerId];
    } else {
      room.nextGameVotes[ref.playerId] = gameId;
    }
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room } };
  }

  public playNextGame(
    socketId: string,
    gameId: GameId,
    actionId?: string
  ): ActionResult<{ room: RoomInternal; started: boolean }> {
    const ref = this.socketToMember.get(socketId);
    if (!ref) return { ok: false, code: 'INVALID_SESSION', message: 'Phiên chơi không tồn tại.' };
    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Không thấy bàn này.' };
    if (room.hostId !== ref.playerId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ bàn mới chọn bắt đầu trò mới được.' };
    }
    if (actionId && room.processedActionIds.has(actionId)) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Lệnh mở trò mới đã được xử lý rồi.' };
    }
    const canSwitchNow =
      room.status === 'lobby' ||
      (room.game !== null && FINISHED_GAME_PHASES.has(room.game.phase));
    if (!canSwitchNow) {
      return {
        ok: false,
        code: 'INVALID_PHASE',
        message: 'Ván chơi mới đang diễn ra — kết thúc ván hiện tại trước khi chuyển trò.',
      };
    }
    if (!isValidGameId(gameId)) {
      return { ok: false, code: 'GAME_NOT_IMPLEMENTED', message: 'Trò chơi chưa hợp lệ.' };
    }
    room.game = null;
    room.status = 'lobby';
    room.selectedGameId = gameId;
    room.nextGameVotes = {};
    room.players.forEach((p) => {
      p.participating = true;
      p.isReady = p.id === room.hostId;
    });
    const started = this.startGame(socketId);
    if (actionId) {
      room.processedActionIds.add(actionId);
    }
    if (started.ok && started.data) {
      return { ok: true, data: { room: started.data.room, started: true } };
    }
    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room, started: false } };
  }

  private drawCard(room: RoomInternal, mode: TodMode): TodCard {
    const game = room.game!;
    if (game.gameId !== 'truth-or-dare') throw new Error('Invalid game for drawCard');
    // Luôn giữ đúng mức độ người dùng đã chọn, không tự nhảy sang mức khác
    const sameLevelAll = TRUTH_OR_DARE_DECK.filter(
      (c) => c.mode === mode && c.level === room.todConfig.level
    );
    const unused = sameLevelAll.filter((c) => !game.usedCardIds.includes(c.id));
    let pool = unused;
    if (pool.length === 0) {
      // Hết bài cùng mức thì làm mới chỉ trong đúng mức đó (tránh lặp lại lá ngay trước)
      const currentId = game.currentCard?.id;
      game.usedCardIds = game.usedCardIds.filter((id) => !sameLevelAll.some((c) => c.id === id));
      pool = sameLevelAll.filter((c) => c.id !== currentId);
      if (pool.length === 0) pool = sameLevelAll;
    }

    const card = pool[crypto.randomInt(0, pool.length)];
    game.usedCardIds.push(card.id);
    return card;
  }

  private finishCurrentTurn(room: RoomInternal, outcome: 'completed' | 'skipped') {
    const game = room.game;
    if (!game || game.gameId !== 'truth-or-dare') return;
    const activePlayer = room.players.find((p) => p.id === game.activePlayerId);

    game.history.push({
      round: game.round,
      playerId: game.activePlayerId,
      playerName: activePlayer?.name ?? 'Người chơi',
      mode: game.chosenMode ?? 'truth',
      cardId: game.currentCard?.id ?? 'SKIP',
      outcome,
    });
    game.lastOutcome = outcome;
    game.endsAt = null;
    game.pausedRemainingMs = null;
    game.paused = false;

    if (game.round >= game.totalRounds) {
      game.phase = 'GAME_OVER';
    } else {
      game.phase = 'ROUND_SUMMARY';
    }
  }

  private advanceToNextTurn(room: RoomInternal, overrideTurnIndex?: number) {
    const game = room.game;
    if (!game || game.gameId !== 'truth-or-dare') return;

    // Cho người vào muộn gia nhập hàng đợi từ vòng hợp lệ tiếp theo
    room.players.forEach((p) => {
      if (p.connected && !p.participating) {
        p.participating = true;
        if (!game.turnQueue.includes(p.id)) {
          game.turnQueue.push(p.id);
          game.rerollsByPlayer[p.id] = room.todConfig.rerollsPerPlayer;
        }
      }
    });

    if (game.turnQueue.length === 0) {
      game.phase = 'GAME_OVER';
      return;
    }

    game.round += 1;
    if (game.round > game.totalRounds) {
      game.phase = 'GAME_OVER';
      return;
    }

    game.turnIndex =
      overrideTurnIndex !== undefined
        ? overrideTurnIndex % game.turnQueue.length
        : (game.turnIndex + 1) % game.turnQueue.length;
    game.activePlayerId = game.turnQueue[game.turnIndex];
    game.phase = 'CHOOSING';
    game.chosenMode = null;
    game.currentCard = null;
    game.confirmations = [];
    game.reactions = { clap: 0, cheers: 0, spark: 0 };
    game.reactedBy = {};
    game.lastOutcome = null;
    game.paused = false;
    game.pausedRemainingMs = null;
    game.endsAt = room.todConfig.timerSeconds > 0 ? Date.now() + 30_000 : null;
  }

  public handleGameAction(
    socketId: string,
    input: {
      type: string;
      payload?: Record<string, unknown>;
      actionId?: string;
    }
  ): ActionResult<{ room: RoomInternal }> {
    const member = this.getMemberBySocket(socketId);
    if (!member) return { ok: false, code: 'INVALID_SESSION', message: 'Chưa vào phòng.' };
    const { room, player } = member;
    const game = room.game;
    if (!game || room.status !== 'playing') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván chơi chưa bắt đầu.' };
    }

    // Chống gửi thao tác trùng (idempotency) và giới hạn bộ nhớ Set
    if (input.actionId) {
      if (room.processedActionIds.has(input.actionId)) {
        return { ok: false, code: 'DUPLICATE_ACTION', message: 'Thao tác đã được xử lý trước đó.' };
      }
      if (room.processedActionIds.size >= MAX_PROCESSED_ACTIONS) {
        const firstKey = room.processedActionIds.values().next().value;
        if (firstKey) room.processedActionIds.delete(firstKey);
      }
      room.processedActionIds.add(input.actionId);
    }

    if (game.paused) {
      return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
    }

    if (game.gameId !== 'truth-or-dare') {
      const res = handleExtraGameAction(room, player, input.type, input.payload ?? {});
      if (res.ok) {
        room.version += 1;
        room.updatedAt = Date.now();
      }
      return res;
    }

    const isActive = game.activePlayerId === player.id;
    const isHost = room.hostId === player.id;

    // P2: Kiểm tra hết giờ Thật hay Thách trực tiếp trên server trước khi chấp nhận thao tác
    if (
      (game.phase === 'CHOOSING' || game.phase === 'PERFORMING') &&
      game.endsAt !== null &&
      Date.now() >= game.endsAt &&
      (input.type === 'choose_mode' || input.type === 'reroll_card' || input.type === 'complete_turn')
    ) {
      this.finishCurrentTurn(room, 'skipped');
      room.version += 1;
      room.updatedAt = Date.now();
      return { ok: false, code: 'PHASE_CHANGED', message: 'Đã hết giờ cho lượt này.' };
    }

    if (input.type === 'choose_mode') {
      if (game.phase !== 'CHOOSING') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Đã qua giai đoạn chọn Thật hoặc Thách.' };
      }
      if (!isActive) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Hiện không phải lượt của bạn.' };
      }
      const mode = input.payload?.mode;
      if (mode !== 'truth' && mode !== 'dare') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn không hợp lệ.' };
      }

      game.chosenMode = mode;
      game.currentCard = this.drawCard(room, mode);
      game.phase = 'PERFORMING';
      game.confirmations = [];
      game.endsAt =
        room.todConfig.timerSeconds > 0
          ? Date.now() + room.todConfig.timerSeconds * 1000
          : null;
    } else if (input.type === 'reroll_card') {
      if (game.phase !== 'PERFORMING') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Không thể đổi bài lúc này.' };
      }
      if (!isActive) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người giữ lượt mới được đổi bài.' };
      }
      const left = game.rerollsByPlayer[player.id] ?? 0;
      if (left <= 0) {
        return { ok: false, code: 'NO_REROLLS_LEFT', message: 'Bạn đã dùng hết lượt đổi bài.' };
      }
      game.rerollsByPlayer[player.id] = left - 1;
      game.currentCard = this.drawCard(room, game.chosenMode ?? 'truth');
      game.endsAt =
        room.todConfig.timerSeconds > 0
          ? Date.now() + room.todConfig.timerSeconds * 1000
          : null;
    } else if (input.type === 'complete_turn' || input.type === 'skip_turn') {
      if (game.phase !== 'PERFORMING') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Lượt này đã kết thúc.' };
      }
      if (!isActive && !isHost) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người giữ lượt hoặc chủ phòng được kết thúc lượt.' };
      }
      this.finishCurrentTurn(room, input.type === 'complete_turn' ? 'completed' : 'skipped');
    } else if (input.type === 'confirm_other') {
      if (game.phase !== 'PERFORMING') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Không ở giai đoạn thực hiện.' };
      }
      if (isActive || !player.participating) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không thể tự xác nhận lượt này.' };
      }
      if (!game.confirmations.includes(player.id)) {
        game.confirmations.push(player.id);
      }
    } else if (input.type === 'react') {
      if (game.phase !== 'PERFORMING' && game.phase !== 'ROUND_SUMMARY') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Chưa thể thả phản ứng lúc này.' };
      }
      const reaction = input.payload?.reaction;
      if (reaction !== 'clap' && reaction !== 'cheers' && reaction !== 'spark') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Phản ứng không hợp lệ.' };
      }
      const list = game.reactedBy[player.id] ?? [];
      if (!list.includes(reaction)) {
        list.push(reaction);
        game.reactedBy[player.id] = list;
        game.reactions[reaction] += 1;
      }
    } else if (input.type === 'next_turn') {
      if (game.phase !== 'ROUND_SUMMARY') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lúc chuyển lượt.' };
      }
      if (!isActive && !isHost) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Đang chờ chủ phòng hoặc người giữ lượt chuyển tiếp.' };
      }
      this.advanceToNextTurn(room);
    } else {
      return { ok: false, code: 'INVALID_INPUT', message: 'Thao tác không hợp lệ.' };
    }

    room.version += 1;
    room.updatedAt = Date.now();
    return { ok: true, data: { room } };
  }

  /**
   * Vòng kiểm tra định kỳ mỗi giây trên server:
   * 1. Tự kết thúc lượt khi hết đồng hồ Mật mã đồng đội.
   * 2. Tự chuyển quyền chủ phòng nếu chủ phòng mất kết nối quá lâu.
   * 3. Dọn dẹp phòng bỏ hoang không còn ai kết nối.
   */
  public tick(now = Date.now()): Array<{ room: RoomInternal; toast?: string }> {
    const updates: Array<{ room: RoomInternal; toast?: string }> = [];

    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      const isTripRoom =
        room.game?.gameId === 'trip-missions' || room.selectedGameId === 'trip-missions';
      if (!anyConnected) {
        const abandonLimitMs = isTripRoom ? TRIP_ROOM_IDLE_MS : ROOM_ABANDON_MS;
        const allOld = room.players.every(
          (p) => p.disconnectedAt !== null && now - p.disconnectedAt >= abandonLimitMs
        );
        if (allOld) {
          this.rooms.delete(code);
        }
        continue;
      }

      // P1: KHÔNG xóa phòng đang có người kết nối (đặc biệt là Nhiệm vụ chuyến đi chạy cả buổi/ngày).
      // Chỉ dọn phòng không còn ai kết nối (xử lý ở trên) hoặc phòng ở sảnh quá lâu (đã gửi thông báo).
      if (room.status === 'lobby' && !anyConnected && now - room.updatedAt >= ROOM_IDLE_MS) {
        this.rooms.delete(code);
        continue;
      }

      let changed = false;
      let toast: string | undefined;

      // 1. Tự chuyển chủ phòng nếu chủ phòng mất mạng quá HOST_TRANSFER_MS
      const host = room.players.find((p) => p.id === room.hostId);
      if (host && !host.connected && host.disconnectedAt && now - host.disconnectedAt >= HOST_TRANSFER_MS) {
        const nextHost = room.players.find((p) => p.connected);
        if (nextHost) {
          room.hostId = nextHost.id;
          nextHost.isReady = true;
          changed = true;
          toast = `Chủ phòng mất kết nối lâu — quyền chủ phòng chuyển cho ${nextHost.name}.`;
        }
      }

      // 2. Hết đồng hồ lượt trong Thật hay Thách (CHOOSING / PERFORMING)
      if (
        room.game &&
        room.game.gameId === 'truth-or-dare' &&
        (room.game.phase === 'CHOOSING' || room.game.phase === 'PERFORMING') &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        const wasChoosing = room.game.phase === 'CHOOSING';
        this.finishCurrentTurn(room, 'skipped');
        changed = true;
        toast = wasChoosing
          ? 'Hết giờ chọn Thật/Thách — tự động bỏ qua lượt.'
          : 'Đã hết giờ thực hiện lượt này.';
      }

      // 3. Hết đồng hồ lượt diễn tả trong Mật mã đồng đội
      if (
        room.game &&
        room.game.gameId === 'team-cipher' &&
        room.game.phase === 'DESCRIBING' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        room.game.data.currentWord = null;
        room.game.endsAt = null;
        room.game.phase = 'TURN_SUMMARY';
        changed = true;
        toast = 'Hết giờ! Kết thúc lượt diễn tả.';
      }

      // 4. Hết đồng hồ từng pha trong Đêm Ở Hội (Ma Sói)
      if (
        room.game &&
        room.game.gameId === 'dem-o-hoi' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        tickMaSoiTimer(room, now);
        changed = true;
      }

      // 5. Hết đồng hồ từng bước trong Ủa, vẽ gì vậy?
      if (
        room.game &&
        room.game.gameId === 'ua-ve-gi-vay' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        const msg = tickUaVeTimer(room, now);
        if (msg) toast = msg;
        changed = true;
      }

      // 6. Hết cửa sổ phản ứng Chặn Đứng trong BÙM! Mèo Quậy
      if (
        room.game &&
        room.game.gameId === 'meo-quay' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        tickMeoQuayTimer(room, now);
        changed = true;
      }

      // 7. Hết giờ 10 giây trong Lú Hết Nước Chấm!
      if (
        room.game &&
        room.game.gameId === 'lu-ngon-tu' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        tickLuNgonTuTimer(room, now);
        changed = true;
      }

      // 8. Hết giờ lượt đoán trong Đoán Ca Dao Tục Ngữ
      if (
        room.game &&
        room.game.gameId === 'ca-dao-tuc-ngu' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        tickCaDaoTimer(room, now);
        changed = true;
      }

      // 9. Hết giờ 5 giây trong Nói Liền Coi!
      if (
        room.game &&
        room.game.gameId === 'noi-lien-coi' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        tickNoiLienCoiTimer(room, now);
        changed = true;
      }

      // 10. Đồng hồ & thời gian chờ mất kết nối trong Chốt Đơn Cái Này!
      if (room.game && room.game.gameId === 'chot-don-cai-nay' && room.game.phase !== 'GAME_OVER') {
        const msg = tickChotDonTimer(room, now);
        if (msg) {
          toast = msg;
          changed = true;
        }
      }

      // 11. Đồng hồ từng pha trong Giành Mic Đi!
      if (
        room.game &&
        room.game.gameId === 'gianh-mic-di' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        const msg = tickGianhMicTimer(room, now);
        if (msg) toast = msg;
        changed = true;
      }

      // 12. Đồng hồ ván & hết hạn xác nhận trong Nhiệm Vụ Trong Bàn
      if (
        room.game &&
        room.game.gameId === 'nhiem-vu-trong-ban' &&
        !room.game.paused &&
        room.game.phase !== 'GAME_OVER'
      ) {
        const msg = tickNhiemVuTrongBanTimer(room, now);
        if (msg) {
          toast = msg;
          changed = true;
        }
      }

      // 13. Đồng hồ đấu giá trong Cờ Tỷ Phú — Phố Hội
      if (
        room.game &&
        room.game.gameId === 'co-ty-phu' &&
        !room.game.paused &&
        room.game.endsAt !== null &&
        now >= room.game.endsAt
      ) {
        const msg = tickTyPhuTimer(room, now);
        if (msg) toast = msg;
        changed = true;
      }

      if (changed) {
        room.version += 1;
        room.updatedAt = now;
        updates.push({ room, toast });
      }
    }

    return updates;
  }

  public buildClientSnapshot(room: RoomInternal, playerId: string): ClientRoomSnapshot {
    const player = room.players.find((p) => p.id === playerId);
    const isHost = room.hostId === playerId;
    const participating = player?.participating ?? false;

    let gameView: ClientRoomSnapshot['game'] = null;
    if (room.game) {
      if (room.game.gameId !== 'truth-or-dare') {
        gameView = buildExtraGameView(room, room.game, playerId);
      } else {
        const g = room.game;
        const nextIdx = g.turnQueue.length > 0 ? (g.turnIndex + 1) % g.turnQueue.length : 0;
        const otherParticipatingCount = room.players.filter(
          (p) => p.connected && p.participating && p.id !== g.activePlayerId
        ).length;

        gameView = {
          public: {
            gameId: g.gameId,
            phase: g.phase,
            round: g.round,
            totalRounds: g.totalRounds,
            activePlayerId: g.activePlayerId,
            nextPlayerId: g.turnQueue[nextIdx] ?? null,
            chosenMode: g.chosenMode,
            currentCard: g.currentCard,
            confirmations: g.confirmations,
            requiredConfirmations: Math.max(1, Math.ceil(otherParticipatingCount / 2)),
            reactions: g.reactions,
            lastOutcome: g.lastOutcome,
            endsAt: g.endsAt,
            pausedRemainingMs: g.pausedRemainingMs,
            paused: g.paused,
            history: g.history,
          },
          private: {
            rerollsLeft: g.rerollsByPlayer[playerId] ?? 0,
            hasConfirmed: g.confirmations.includes(playerId),
            myReactions: g.reactedBy[playerId] ?? [],
            isMyTurn: g.activePlayerId === playerId,
            waitingNextRound: !participating,
          },
        };
      }
    }

    const memberIds = new Set(room.players.map((p) => p.id));
    const cleanNextGameVotes: Record<string, GameId> = {};
    if (room.nextGameVotes) {
      for (const [pid, gid] of Object.entries(room.nextGameVotes)) {
        if (memberIds.has(pid)) {
          cleanNextGameVotes[pid] = gid;
        }
      }
    }

    return {
      version: room.version,
      serverTime: Date.now(),
      me: {
        playerId,
        isHost,
        participating,
      },
      room: {
        code: room.code,
        hasPassword: Boolean(room.passwordHash),
        hostId: room.hostId,
        musicControllerId: room.musicControllerId ?? null,
        status: room.status,
        selectedGameId: room.selectedGameId,
        todConfig: room.todConfig,
        gameSettings: room.gameSettings ?? {},
        maxPlayers: MAX_PLAYERS,
        nextGameVotes: cleanNextGameVotes,
      },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isHost: p.id === room.hostId,
        isReady: p.isReady,
        connected: p.connected,
        participating: p.participating,
      })),
      game: gameView,
    };
  }

  public exportRoomsForStorage(): SerializedRoom[] {
    return Array.from(this.rooms.values()).map(serializeRoom);
  }

  public restoreRoomsFromStorage(serializedRooms: SerializedRoom[], now = Date.now()): number {
    let restored = 0;
    for (const raw of serializedRooms) {
      if (!raw || typeof raw.code !== 'string' || !Array.isArray(raw.players) || raw.players.length === 0) {
        continue;
      }
      const isTrip = raw.game?.gameId === 'trip-missions';
      const maxIdle = isTrip ? TRIP_ROOM_IDLE_MS : ROOM_IDLE_MS;
      if (now - (raw.updatedAt ?? 0) > maxIdle) {
        continue;
      }
      const room = deserializeRoom(raw, now);
      this.rooms.set(room.code, room);
      restored += 1;
    }
    return restored;
  }
}
