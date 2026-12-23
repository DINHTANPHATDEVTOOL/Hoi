import type { AvatarId } from '../components/illustrations/Avatars';
import type { GameId, TodLevel, TodMode } from '../data/games';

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
  roundCount?: number;
  turnSeconds?: number;
  maxAttempts?: number;
  uaVeMode?: 'quick' | 'full';
  disableActionMissions?: boolean;
  tyPhuAutoRent?: boolean;
  caNguaPlayForRanking?: boolean;
  caNguaMandatoryKick?: boolean;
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

export interface TodPublicState {
  gameId: 'truth-or-dare';
  phase: TodPhase;
  round: number;
  totalRounds: number;
  activePlayerId: string;
  nextPlayerId: string | null;
  chosenMode: TodMode | null;
  currentCard: TodCard | null;
  confirmations: string[];
  requiredConfirmations: number;
  reactions: Record<ReactionKey, number>;
  lastOutcome: 'completed' | 'skipped' | null;
  endsAt: number | null;
  pausedRemainingMs: number | null;
  paused: boolean;
  history: TodRoundRecord[];
}

export interface TodPrivateState {
  rerollsLeft: number;
  hasConfirmed: boolean;
  myReactions: ReactionKey[];
  isMyTurn: boolean;
  waitingNextRound: boolean;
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
    nextGameVotes?: Record<string, GameId>;
  };
  players: PublicPlayer[];
  game: {
    public: TodPublicState;
    private: TodPrivateState;
  } | null;
}

export interface AckResponse<T = Record<string, unknown>> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}
