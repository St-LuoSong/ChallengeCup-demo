// =============================================================================
// 数据库查询工具函数 - 统一封装，减少代码重复
// =============================================================================
import { pool } from './db.js';
import logger from '../middlewares/logger.ts';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

/**
 * 执行查询，统一错误处理
 */
export async function query<T extends RowDataPacket[] = RowDataPacket[]>(
  sql: string, 
  params: any[] = [], 
  operation: string = '查询'
): Promise<T> {
  try {
    const [rows] = await pool.query<T>(sql, params);
    return rows;
  } catch (error: any) {
    logger.error(`数据库${operation}失败`, { 
      sql, 
      params, 
      error: error.message,
      stack: error.stack 
    });
    throw error;
  }
}

/**
 * 执行查询并返回单条记录
 */
export async function queryOne<T extends RowDataPacket = RowDataPacket>(
  sql: string, 
  params: any[] = [], 
  operation: string = '查询'
): Promise<T | null> {
  const rows = await query<T[]>(sql, params, operation);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * 执行插入操作
 */
export async function insert(
  sql: string, 
  params: any[] = [], 
  operation: string = '插入'
): Promise<ResultSetHeader> {
  try {
    const [result] = await pool.query<ResultSetHeader>(sql, params);
    logger.debug(`数据库${operation}成功`, { insertId: result.insertId });
    return result;
  } catch (error: any) {
    logger.error(`数据库${operation}失败`, { 
      sql, 
      params, 
      error: error.message 
    });
    throw error;
  }
}

/**
 * 执行更新操作
 */
export async function update(
  sql: string, 
  params: any[] = [], 
  operation: string = '更新'
): Promise<ResultSetHeader> {
  try {
    const [result] = await pool.query<ResultSetHeader>(sql, params);
    logger.debug(`数据库${operation}成功`, { affectedRows: result.affectedRows });
    return result;
  } catch (error: any) {
    logger.error(`数据库${operation}失败`, { 
      sql, 
      params, 
      error: error.message 
    });
    throw error;
  }
}

/**
 * 执行删除操作
 */
export async function remove(
  sql: string, 
  params: any[] = [], 
  operation: string = '删除'
): Promise<ResultSetHeader> {
  return await update(sql, params, operation);
}

/**
 * 执行事务
 */
export async function transaction<T>(
  callback: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error: any) {
    await connection.rollback();
    logger.error('事务执行失败，已回滚', { error: error.message });
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * 按用户ID查询（通用方法）
 */
export interface QueryByUserIdOptions {
  fields?: string;
  orderBy?: string;
  limit?: number;
}

export async function queryByUserId<T extends RowDataPacket[] = RowDataPacket[]>(
  tableName: string, 
  userId: number, 
  options: QueryByUserIdOptions = {}
): Promise<T> {
  const { 
    fields = '*', 
    orderBy = 'created_at DESC',
    limit 
  } = options;
  
  let sql = `SELECT ${fields} FROM ${tableName} WHERE user_id = ?`;
  if (orderBy) {
    sql += ` ORDER BY ${orderBy}`;
  }
  if (limit) {
    sql += ` LIMIT ${limit}`;
  }
  
  return await query<T>(sql, [userId], `查询用户${tableName}`);
}

