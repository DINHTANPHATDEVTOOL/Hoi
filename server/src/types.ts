export type AvatarId =
  | 'fox'
  | 'owl'
  | 'lantern'
  | 'teapot'
  | 'tent'
  | 'pine'
  | 'compass'
  | 'notebook'
  | 'beret'
  | 'glasses'
  | 'buns'
  | 'scarf';

export type GameId =
  | 'truth-or-dare'
  | 'most-likely'
  | 'how-well'
  | 'two-truths'
  | 'anonymous-box'
  | 'untold-stories'
  | 'team-cipher'
  | 'odd-one-out'
  | 'pick-dont-dodge'
  | 'trip-missions'
  | 'tien-len'
  | 'xi-dach'
  | 'doi-sac'
  | 'tin-hay-xao'
  | 'ai-la-thu-pham'
  | 'mat-thu-quan-nho'
  | 'dem-o-hoi'
  | 'ua-ve-gi-vay'
  | 'meo-quay'
  | 'lu-ngon-tu'
  | 'ca-dao-tuc-ngu'
  | 'khong-phai-tai-tao'
  | 'dien-toi-ben'
  | 'cung-tao-khong'
  | 'noi-lien-coi'
  | 'chot-don-cai-nay'
  | 'gianh-mic-di'
  | 'nhiem-vu-trong-ban'
  | 'co-ty-phu'
  | 'co-ca-ngua';

export type TodMode = 'truth' | 'dare';
export type TodLevel = 'nhe-nhang' | 'sau-sac' | 'lay-loi';
export type TodPhase = 'CHOOSING' | 'PERFORMING' | 'ROUND_SUMMARY' | 'GAME_OVER';
export type ReactionKey = 'clap' | 'cheers' | 'spark';

export interface TodCard {
  id: string;
  mode: TodMode;
  level: TodLevel;
  levelLabel: string;
  prompt: string;
  note: string;
}

export interface TodConfig {
  level: TodLevel;
  timerSeconds: 60 | 90 | 0;
  totalRounds: 6 | 8 | 12 | 16;
  rerollsPerPlayer: number;
}

export interface GameRoomSettings {
  /** Số vòng / số câu đố (6 | 8 | 10 | 12 | 16) */
  roundCount?: number;
  /** Thời gian mỗi lượt tính bằng giây */
  turnSeconds?: number;
  /** Số lượt tối đa mỗi câu đố (Ca Dao: 2 | 3) */
  maxAttempts?: number;
  /** Chế độ Ủa, vẽ gì vậy? */
  uaVeMode?: 'quick' | 'full';
  /** Tắt nhiệm vụ hành động trong Nhiệm Vụ Trong Bàn (quán nhỏ) */
  disableActionMissions?: boolean;
  /** Cờ Tỷ Phú: bật hỗ trợ web tự thu tiền thuê (true) hay Classic chủ đất bấm đòi (false) */
  tyPhuAutoRent?: boolean;
  /** Cờ Cá Ngựa: chơi tiếp phân hạng (true) hay về nhất thắng ngay (false) */
  caNguaPlayForRanking?: boolean;
  /** Cờ Cá Ngựa: bắt buộc đá nếu có nước đá */
  caNguaMandatoryKick?: boolean;
}

export interface RoomPlayerInternal {
  id: string;
  sessionToken: string;
  socketId: string | null;
  name: string;
  avatar: AvatarId;
  isReady: boolean;
  connected: boolean;
  participating: boolean;
  joinedAt: number;
  disconnectedAt: number | null;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  participating: boolean;
}

export interface TodRoundRecord {
  round: number;
  playerId: string;
  playerName: string;
  mode: TodMode;
  cardId: string;
  outcome: 'completed' | 'skipped';
}

export interface TodInternalState {
  gameId: 'truth-or-dare';
  phase: TodPhase;
  round: number;
  totalRounds: number;
  turnQueue: string[];
  turnIndex: number;
  activePlayerId: string;
  chosenMode: TodMode | null;
  currentCard: TodCard | null;
  usedCardIds: string[];
  rerollsByPlayer: Record<string, number>;
  confirmations: string[];
  reactions: Record<ReactionKey, number>;
  reactedBy: Record<string, ReactionKey[]>;
  lastOutcome: 'completed' | 'skipped' | null;
  endsAt: number | null;
  pausedRemainingMs: number | null;
  paused: boolean;
  history: TodRoundRecord[];
}

export interface GenericGameInternalState {
  gameId: Exclude<GameId, 'truth-or-dare'>;
  phase: string;
  paused: boolean;
  endsAt: number | null;
  pausedRemainingMs: number | null;
  // Toàn bộ dữ liệu nội bộ từng trò (chỉ máy chủ đọc, không bao giờ gửi thẳng xuống client)
  data: Record<string, unknown>;
}

export type AnyGameInternalState = TodInternalState | GenericGameInternalState;

export interface RoomInternal {
  code: string;
  passwordHash: string | null;
  hostId: string;
  /** Thiết bị duy nhất được phép phát nhạc nền của bàn (chủ phòng chỉ định; null = chưa giao ai) */
  musicControllerId: string | null;
  status: 'lobby' | 'playing';
  selectedGameId: GameId;
  todConfig: TodConfig;
  gameSettings?: GameRoomSettings;
  gameSettingsByGame?: Partial<Record<GameId, GameRoomSettings>>;
  players: RoomPlayerInternal[];
  game: AnyGameInternalState | null;
  nextGameVotes?: Record<string, GameId>;
  version: number;
  processedActionIds: Set<string>;
  createdAt: number;
  updatedAt: number;
}

export interface ClientRoomSnapshot {
  version: number;
  serverTime: number;
  me: {
    playerId: string;
    isHost: boolean;
    participating: boolean;
  };
  room: {
    code: string;
    hasPassword: boolean;
    hostId: string;
    musicControllerId: string | null;
    status: 'lobby' | 'playing';
    selectedGameId: GameId;
    todConfig: TodConfig;
    gameSettings?: GameRoomSettings;
    maxPlayers: number;
    nextGameVotes: Record<string, GameId>;
  };
  players: PublicPlayer[];
  game: {
    public: Record<string, unknown>;
    private: Record<string, unknown>;
  } | null;
}

export interface ActionError {
  ok: false;
  code:
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'WRONG_PASSWORD'
    | 'INVALID_SESSION'
    | 'NOT_HOST'
    | 'NOT_ENOUGH_PLAYERS'
    | 'GAME_NOT_IMPLEMENTED'
    | 'INVALID_PHASE'
    | 'NOT_YOUR_TURN'
    | 'DUPLICATE_ACTION'
    | 'NO_REROLLS_LEFT'
    | 'INVALID_INPUT'
    | 'GAME_PAUSED'
    | 'PHASE_CHANGED'
    | 'RATE_LIMITED';
  message: string;
}

export interface ActionSuccess<T = Record<string, unknown>> {
  ok: true;
  data?: T;
}

export type ActionResult<T = Record<string, unknown>> = ActionSuccess<T> | ActionError;

export const GAME_PLAYER_LIMITS: Record<GameId, { min: number; max: number }> = {
  'truth-or-dare': { min: 2, max: 12 },
  'most-likely': { min: 3, max: 12 },
  'how-well': { min: 2, max: 12 },
  'two-truths': { min: 3, max: 12 },
  'anonymous-box': { min: 3, max: 12 },
  'untold-stories': { min: 2, max: 12 },
  'team-cipher': { min: 4, max: 12 },
  'odd-one-out': { min: 3, max: 12 },
  'pick-dont-dodge': { min: 2, max: 12 },
  'trip-missions': { min: 3, max: 12 },
  'tien-len': { min: 2, max: 12 },
  'xi-dach': { min: 2, max: 12 },
  'doi-sac': { min: 2, max: 12 },
  'tin-hay-xao': { min: 3, max: 12 },
  'ai-la-thu-pham': { min: 3, max: 12 },
  'mat-thu-quan-nho': { min: 2, max: 12 },
  'dem-o-hoi': { min: 6, max: 12 },
  'ua-ve-gi-vay': { min: 4, max: 12 },
  'meo-quay': { min: 2, max: 12 },
  'lu-ngon-tu': { min: 2, max: 12 },
  'ca-dao-tuc-ngu': { min: 4, max: 12 },
  'khong-phai-tai-tao': { min: 4, max: 12 },
  'dien-toi-ben': { min: 3, max: 12 },
  'cung-tao-khong': { min: 3, max: 12 },
  'noi-lien-coi': { min: 2, max: 12 },
  'chot-don-cai-nay': { min: 4, max: 12 },
  'gianh-mic-di': { min: 4, max: 12 },
  'nhiem-vu-trong-ban': { min: 4, max: 12 },
  'co-ty-phu': { min: 2, max: 12 },
  'co-ca-ngua': { min: 2, max: 12 },
};
