import mysql, { Pool } from 'mysql2/promise';
import dotenv from 'dotenv';
import logger from '../middlewares/logger.js';

// 确保在读取环境变量之前加载 .env
dotenv.config();

export const pool: Pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'contract_chat',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function initDb(): Promise<void> {
  const createDbSql = `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'contract_chat'}\``;
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });
    await conn.query(createDbSql);
    await conn.end();
  } catch (e: any) {
    console.warn('数据库创建失败（可能已存在）:', e?.message);
  }

  const createTableSql = `
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      college_id VARCHAR(64),
      username VARCHAR(100) NOT NULL UNIQUE,
      email VARCHAR(255),
      qq_id VARCHAR(64),
      password_hash VARCHAR(255) NOT NULL,
      avatar_url VARCHAR(255),
      role VARCHAR(20) DEFAULT 'user' COMMENT '用户角色: user普通用户, admin管理员',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createTableSql);
  
  // 添加role字段（如果表已存在但字段不存在）
  try {
    await pool.query('ALTER TABLE users ADD COLUMN role VARCHAR(20) DEFAULT "user" COMMENT "用户角色: user普通用户, admin管理员"');
  } catch (e: any) {
    // 字段已存在，忽略错误
    if (!e.message.includes('Duplicate column name')) {
      console.warn('添加role字段警告:', e.message);
    }
  }

  // 尝试为 email/qq_id 添加唯一索引（若已有或存在重复则忽略错误）
  try { await pool.query('ALTER TABLE users ADD UNIQUE KEY uniq_users_email (email)'); } catch (e: any) {}
  try { await pool.query('ALTER TABLE users ADD UNIQUE KEY uniq_users_qq (qq_id)'); } catch (e: any) {}
  
  // 优化索引：为常用查询字段添加索引
  try {
    // users表：username和email查询优化
    await pool.query('CREATE INDEX idx_users_username ON users(username)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_users_username' });
  }
  
  try {
    // users表：college_id查询优化
    await pool.query('CREATE INDEX idx_users_college ON users(college_id)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_users_college' });
  }
  
  try {
    // user_histories表：按用户和时间查询优化（复合索引）
    await pool.query('CREATE INDEX idx_hist_user_created ON user_histories(user_id, created_at DESC)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_hist_user_created' });
  }
  
  try {
    // user_favorites表：按用户和时间查询优化
    await pool.query('CREATE INDEX idx_fav_user_created ON user_favorites(user_id, created_at DESC)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_fav_user_created' });
  }
  
  try {
    // user_chat_history表：按用户和时间查询优化（已有单列索引，添加复合索引优化）
    await pool.query('CREATE INDEX idx_chat_user_created ON user_chat_history(user_id, created_at DESC)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_chat_user_created' });
  }

  // 补充其他表的索引优化
  try {
    // user_game_data表：user_id已有UNIQUE约束，无需额外索引
    // 但为updated_at添加索引以便按更新时间查询
    await pool.query('CREATE INDEX idx_gamedata_updated ON user_game_data(updated_at DESC)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_gamedata_updated' });
  }

  try {
    // user_checkins表：为user_id和checkin_date的复合查询优化（已有唯一约束，但添加覆盖索引）
    await pool.query('CREATE INDEX idx_checkin_user_date ON user_checkins(user_id, checkin_date DESC)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_checkin_user_date' });
  }

  try {
    // user_wrong_questions表：为user_id和mode的复合查询优化
    await pool.query('CREATE INDEX idx_wrong_user_mode ON user_wrong_questions(user_id, mode)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_wrong_user_mode' });
  }

  try {
    // user_wrong_questions表：为level_id查询优化（关卡挑战模式）
    await pool.query('CREATE INDEX idx_wrong_level ON user_wrong_questions(level_id)');
  } catch (e: any) {
    if (!e.message.includes('Duplicate key name')) logger.debug('索引可能已存在', { index: 'idx_wrong_level' });
  }

  // 用户问答历史表：按用户隔离，支持存储问答文本
  const createHistorySql = `
    CREATE TABLE IF NOT EXISTS user_histories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      question_text TEXT,
      answer_text TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_hist_user (user_id),
      CONSTRAINT fk_hist_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createHistorySql);

  // 用户收藏表：按用户隔离，支持收藏不同类型资源（题目ID、页面、URL等）
  const createFavoriteSql = `
    CREATE TABLE IF NOT EXISTS user_favorites (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      favorite_type VARCHAR(32) NOT NULL,
      ref_id VARCHAR(128),
      ref_title VARCHAR(255),
      ref_payload TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_type_ref (user_id, favorite_type, ref_id),
      INDEX idx_fav_user (user_id),
      CONSTRAINT fk_fav_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createFavoriteSql);

  // 用户游戏错题集表：按用户隔离，存储关卡挑战中的错题
  const createWrongQuestionsSql = `
    CREATE TABLE IF NOT EXISTS user_wrong_questions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      question_id VARCHAR(255) NOT NULL,
      mode VARCHAR(32) NOT NULL COMMENT '模式: quiz知识问答, scenario情景判断, law-match法条匹配, level-challenge关卡挑战',
      level_id INT COMMENT '关卡ID（仅关卡挑战模式）',
      question_index INT COMMENT '题目序号',
      question_text TEXT NOT NULL,
      options_json TEXT NOT NULL COMMENT '选项JSON数组',
      correct_index INT NOT NULL,
      correct_text VARCHAR(255) NOT NULL,
      user_index INT NOT NULL,
      user_text VARCHAR(255) NOT NULL,
      explanation TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_wrong_user (user_id),
      INDEX idx_wrong_mode (mode),
      INDEX idx_wrong_created (created_at),
      INDEX idx_wrong_question (user_id, question_id),
      CONSTRAINT fk_wrong_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createWrongQuestionsSql);

  // 用户签到记录表：按用户隔离，存储每日签到记录
  const createCheckinSql = `
    CREATE TABLE IF NOT EXISTS user_checkins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      checkin_date DATE NOT NULL COMMENT '签到日期',
      gold_reward INT DEFAULT 0 COMMENT '金币奖励',
      streak_days INT DEFAULT 1 COMMENT '连续签到天数',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_date (user_id, checkin_date),
      INDEX idx_checkin_user (user_id),
      INDEX idx_checkin_date (checkin_date),
      CONSTRAINT fk_checkin_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createCheckinSql);

  // 用户游戏数据表：按用户隔离，存储游戏进度、金币、能力点等
  const createGameDataSql = `
    CREATE TABLE IF NOT EXISTS user_game_data (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      total_gold INT DEFAULT 0 COMMENT '总金币',
      current_gold INT DEFAULT 0 COMMENT '当前金币',
      stamina INT DEFAULT 220 COMMENT '体力值',
      stamina_recovery_time BIGINT COMMENT '体力恢复时间戳',
      abilities_json TEXT COMMENT '能力点JSON对象',
      level_progress_json TEXT COMMENT '关卡进度JSON对象',
      quiz_daily_gold_json TEXT COMMENT '每日答题金币记录JSON对象',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_gamedata_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createGameDataSql);
  
  // 添加体力值字段（如果表已存在但字段不存在）
  try {
    await pool.query('ALTER TABLE user_game_data ADD COLUMN stamina INT DEFAULT 220 COMMENT "体力值"');
  } catch (e: any) {
    if (!e.message.includes('Duplicate column name')) {
      console.warn('添加stamina字段警告:', e.message);
    }
  }
  
  try {
    await pool.query('ALTER TABLE user_game_data ADD COLUMN stamina_recovery_time BIGINT COMMENT "体力恢复时间戳"');
  } catch (e: any) {
    if (!e.message.includes('Duplicate column name')) {
      console.warn('添加stamina_recovery_time字段警告:', e.message);
    }
  }

  // 用户聊天记录表：按用户隔离，存储AI对话历史
  const createChatHistorySql = `
    CREATE TABLE IF NOT EXISTS user_chat_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      messages_json TEXT NOT NULL COMMENT '聊天消息JSON数组',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_chat_user (user_id),
      INDEX idx_chat_created (created_at),
      CONSTRAINT fk_chat_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createChatHistorySql);

  // 用户设置表：按用户隔离，存储个人偏好设置（语言、主题、头像等）
  const createUserSettingsSql = `
    CREATE TABLE IF NOT EXISTS user_settings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      language VARCHAR(16) DEFAULT 'zh-CN' COMMENT '语言偏好',
      theme VARCHAR(16) DEFAULT 'light' COMMENT '主题偏好: light/dark',
      avatar_dataurl LONGTEXT COMMENT '头像Base64数据（使用LONGTEXT支持大文件）',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_settings_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createUserSettingsSql);
  
  // 尝试将 avatar_dataurl 字段改为 LONGTEXT（如果表已存在）
  try {
    await pool.query('ALTER TABLE user_settings MODIFY COLUMN avatar_dataurl LONGTEXT COMMENT "头像Base64数据（使用LONGTEXT支持大文件）"');
  } catch (e: any) {
    // 字段可能已经是 LONGTEXT 或不存在，忽略错误
    if (!e.message.includes('Duplicate column name') && !e.message.includes('Unknown column')) {
      console.warn('修改 avatar_dataurl 字段类型警告:', e.message);
    }
  }

  // 登录锁定表：存储账户和IP的登录失败记录和锁定信息
  const createLoginLockSql = `
    CREATE TABLE IF NOT EXISTS login_locks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      lock_type ENUM('username', 'ip') NOT NULL COMMENT '锁定类型: username账户锁定, ip IP锁定',
      lock_key VARCHAR(255) NOT NULL COMMENT '锁定键值: 用户名或IP地址',
      fail_count INT DEFAULT 0 COMMENT '失败次数',
      lock_until TIMESTAMP NULL COMMENT '锁定到期时间',
      lock_duration INT DEFAULT 900 COMMENT '锁定时长（秒），默认15分钟',
      daily_lock_count INT DEFAULT 0 COMMENT '当天锁定次数',
      last_lock_date DATE COMMENT '最后锁定日期',
      is_permanent_lock BOOLEAN DEFAULT FALSE COMMENT '是否永久锁定（当天锁定5次）',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_lock_key (lock_type, lock_key),
      INDEX idx_lock_until (lock_until),
      INDEX idx_lock_date (last_lock_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createLoginLockSql);

  // IP白名单/黑名单表：管理员管理的IP列表
  const createIpListSql = `
    CREATE TABLE IF NOT EXISTS ip_whitelist_blacklist (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ip_address VARCHAR(45) NOT NULL COMMENT 'IP地址',
      list_type ENUM('whitelist', 'blacklist') NOT NULL COMMENT '列表类型: whitelist白名单, blacklist黑名单',
      created_by INT COMMENT '创建者用户ID',
      reason VARCHAR(255) COMMENT '添加原因',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_ip_type (ip_address, list_type),
      INDEX idx_ip (ip_address),
      INDEX idx_type (list_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createIpListSql);

  // 用户分享链接表：按用户隔离，存储分享链接信息
  const createShareLinksSql = `
    CREATE TABLE IF NOT EXISTS user_share_links (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      share_code VARCHAR(64) NOT NULL UNIQUE COMMENT '分享码，用于访问',
      title VARCHAR(255) NOT NULL COMMENT '分享标题',
      url TEXT NOT NULL COMMENT '分享链接',
      description TEXT COMMENT '分享描述',
      access_count INT DEFAULT 0 COMMENT '访问次数',
      expires_at TIMESTAMP NULL COMMENT '过期时间',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_share_user (user_id),
      INDEX idx_share_code (share_code),
      INDEX idx_expires (expires_at),
      CONSTRAINT fk_share_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createShareLinksSql);

  // 好友关系表：存储用户之间的好友关系
  const createFriendshipsSql = `
    CREATE TABLE IF NOT EXISTS friendships (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL COMMENT '用户ID',
      friend_id INT NOT NULL COMMENT '好友ID',
      status ENUM('pending', 'accepted', 'blocked') DEFAULT 'accepted' COMMENT '关系状态: pending待确认, accepted已接受, blocked已屏蔽',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '建立关系时间',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_friendship (user_id, friend_id),
      INDEX idx_friendship_user (user_id),
      INDEX idx_friendship_friend (friend_id),
      INDEX idx_friendship_status (status),
      CONSTRAINT fk_friendship_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_friendship_friend FOREIGN KEY (friend_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createFriendshipsSql);

  // 好友邀请表：存储好友邀请记录
  const createFriendInvitationsSql = `
    CREATE TABLE IF NOT EXISTS friend_invitations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      inviter_id INT NOT NULL COMMENT '邀请者ID',
      invitee_id INT NOT NULL COMMENT '被邀请者ID',
      status ENUM('pending', 'accepted', 'rejected', 'cancelled') DEFAULT 'pending' COMMENT '邀请状态',
      message VARCHAR(255) COMMENT '邀请消息',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_invitation (inviter_id, invitee_id),
      INDEX idx_invitation_inviter (inviter_id),
      INDEX idx_invitation_invitee (invitee_id),
      INDEX idx_invitation_status (status),
      CONSTRAINT fk_invitation_inviter FOREIGN KEY (inviter_id)
        REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_invitation_invitee FOREIGN KEY (invitee_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(createFriendInvitationsSql);
}

