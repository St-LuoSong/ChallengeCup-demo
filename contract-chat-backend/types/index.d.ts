// =============================================================================
// 类型定义文件
// =============================================================================

import { Pool } from 'mysql2/promise';
import { Request, Response, NextFunction } from 'express';

// =============================================================================
// 数据库相关类型
// =============================================================================

export interface User {
  id: number;
  username: string;
  email: string;
  password?: string;
  avatar_url?: string | null;
  college_id?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

export interface Friendship {
  id: number;
  user_id: number;
  friend_id: number;
  status: 'pending' | 'accepted' | 'blocked';
  created_at?: Date;
  updated_at?: Date;
}

export interface FriendInvitation {
  id: number;
  inviter_id: number;
  invitee_id: number;
  message?: string | null;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  created_at?: Date;
  updated_at?: Date;
}

export interface GameData {
  user_id: number;
  current_gold: number;
  total_gold: number;
  stamina: number;
  stamina_recovery_time?: number;
  level_progress_json?: string;
  quiz_daily_gold_json?: string;
  abilities_json?: string;
  created_at?: Date;
  updated_at?: Date;
}

export interface LevelProgress {
  [levelId: string]: {
    completed: boolean;
    stars?: number;
    bestTime?: number;
    unlocked?: boolean;
  };
}

export interface QuizDailyGold {
  [date: string]: {
    completed: boolean;
    goldEarned: number;
  };
}

export interface Abilities {
  [abilityId: string]: {
    level: number;
    unlocked: boolean;
  };
}

// =============================================================================
// Express 请求扩展
// =============================================================================

export interface AuthRequest extends Request {
  user?: {
    id: number;
    username: string;
    email?: string; // email 是可选的，因为 JWT token 中可能不包含
  };
}

// =============================================================================
// API 响应类型
// =============================================================================

export interface ApiResponse<T = any> {
  ok?: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export interface PaginationResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

// =============================================================================
// 好友相关类型
// =============================================================================

export interface FriendSearchResult {
  id: number;
  username: string;
  avatarUrl?: string | null;
  collegeId?: string | null;
  relationshipStatus: 'friend' | 'invited' | 'none';
}

export interface FriendInvitationResponse {
  id: number;
  inviterId: number;
  inviterUsername: string;
  inviterAvatarUrl?: string | null;
  inviterCollegeId?: string | null;
  message?: string | null;
  status: string;
  createdAt: Date;
}

// =============================================================================
// 游戏相关类型
// =============================================================================

export interface GameDataResponse {
  currentGold: number;
  totalGold?: number;
  stamina: number;
  staminaRecoveryTime?: number;
  levelProgress: LevelProgress;
  quizDailyGold: QuizDailyGold;
  abilities?: Abilities;
}

// =============================================================================
// 工具类型
// =============================================================================

export type DatabasePool = Pool;

export type RequestHandler = (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> | void;

