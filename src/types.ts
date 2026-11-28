export type GamePhase =
  | 'LOBBY'
  | 'ROUND_INTRO'
  | 'QUESTION_ACTIVE'
  | 'QUESTION_REVEAL'
  | 'LEADERBOARD'
  | 'FELICITATIONS'
  | 'FINAL_PODIUM';

export interface Player {
  id: string;
  name: string;
  roleId: string;
  emoji: string;
  isGroom: boolean;
  isBot?: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  hotSeatMatches: number;
  mostLikelyWins: number;
  connected: boolean;
  joinedAt: number;
  rank?: number;
}

export interface TriviaQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex?: number;
  timeLimitSec: number;
  explanation?: string;
}

export interface MostLikelyQuestion {
  id: string;
  prompt: string;
  timeLimitSec: number;
}

export interface HotSeatQuestion {
  id: string;
  prompt: string;
  options: string[];
  timeLimitSec: number;
}

export interface Candidate {
  id: string;
  name: string;
  emoji: string;
  isGroom: boolean;
  isDefaultGroom: boolean;
  votes?: number;
}

export interface Felicitation {
  id: string;
  authorId: string;
  authorName: string;
  authorEmoji: string;
  tag: string;
  message: string;
  createdAt: number;
  pinned: boolean;
  spotlighted: boolean;
  reactions: {
    heart: number;
    fire: number;
    pray: number;
    laugh: number;
  };
}

export interface CheerEvent {
  id: string;
  playerName: string;
  emoji: string;
  ts: number;
}

export interface SuperlativeAward {
  title: string;
  emoji: string;
  winner: Player;
  stat: string;
}

export interface RoomState {
  code: string;
  phase: GamePhase;
  roundIndex: number;
  roundMeta: {
    id: string;
    index: number;
    title: string;
    shortTitle: string;
    subtitle: string;
    icon: string;
  };
  questionIndex: number;
  totalQuestionsInRound: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  serverNow: number;
  autoReveal: boolean;
  soundMuted: boolean;
  currentQuestion: TriviaQuestion | MostLikelyQuestion | HotSeatQuestion | null;
  candidates: Candidate[];
  players: Player[];
  leaderboard: Player[];
  answeredPlayerIds: string[];
  hasGroomPicked: boolean;
  myGroomChoice: number | null;
  mySubmission: {
    choice: number | string;
    submittedAt: number;
    pointsAwarded?: number;
    correct?: boolean;
    isGroomPick?: boolean;
  } | null;
  lastReveal: any;
  felicitations: Felicitation[];
  cheers: CheerEvent[];
  superlatives: SuperlativeAward[];
  questions?: {
    trivia: TriviaQuestion[];
    mostLikely: MostLikelyQuestion[];
    hotSeat: HotSeatQuestion[];
  };
  hasJoinedGroom: boolean;
}

export type TransportMode = 'server' | 'supabase' | 'p2p';
