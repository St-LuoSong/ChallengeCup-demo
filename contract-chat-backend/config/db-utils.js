// =============================================================================
// 数据库查询工具函数 - 统一封装，减少代码重复
// =============================================================================
import { pool } from './db.js';
import logger from '../middlewares/logger.js';

/**
 * 执行查询，统一错误处理
 * @param {string} sql - SQL查询语句
 * @param {Array} params - 查询参数
 * @param {string} operation - 操作名称（用于日志）
 * @returns {Promise<Array>} 查询结果
 */
export async function query(sql, params = [], operation = '查询') {
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch (error) {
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
 * @param {string} sql - SQL查询语句
 * @param {Array} params - 查询参数
 * @param {string} operation - 操作名称
 * @returns {Promise<Object|null>} 查询结果或null
 */
export async function queryOne(sql, params = [], operation = '查询') {
  const rows = await query(sql, params, operation);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * 执行插入操作
 * @param {string} sql - SQL插入语句
 * @param {Array} params - 插入参数
 * @param {string} operation - 操作名称
 * @returns {Promise<Object>} 插入结果（包含insertId）
 */
export async function insert(sql, params = [], operation = '插入') {
  try {
    const [result] = await pool.query(sql, params);
    logger.debug(`数据库${operation}成功`, { insertId: result.insertId });
    return result;
  } catch (error) {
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
 * @param {string} sql - SQL更新语句
 * @param {Array} params - 更新参数
 * @param {string} operation - 操作名称
 * @returns {Promise<Object>} 更新结果（包含affectedRows）
 */
export async function update(sql, params = [], operation = '更新') {
  try {
    const [result] = await pool.query(sql, params);
    logger.debug(`数据库${operation}成功`, { affectedRows: result.affectedRows });
    return result;
  } catch (error) {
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
 * @param {string} sql - SQL删除语句
 * @param {Array} params - 删除参数
 * @param {string} operation - 操作名称
 * @returns {Promise<Object>} 删除结果（包含affectedRows）
 */
export async function remove(sql, params = [], operation = '删除') {
  return await update(sql, params, operation);
}

/**
 * 执行事务
 * @param {Function} callback - 事务回调函数，接收connection参数
 * @returns {Promise<any>} 事务结果
 */
export async function transaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    logger.error('事务执行失败，已回滚', { error: error.message });
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * 按用户ID查询（通用方法）
 * @param {string} tableName - 表名
 * @param {number} userId - 用户ID
 * @param {Object} options - 查询选项
 * @param {Array} options.fields - 要查询的字段（默认*）
 * @param {string} options.orderBy - 排序字段（默认created_at DESC）
 * @param {number} options.limit - 限制数量
 * @returns {Promise<Array>} 查询结果
 */
export async function queryByUserId(tableName, userId, options = {}) {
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
  
  return await query(sql, [userId], `查询用户${tableName}`);
}

