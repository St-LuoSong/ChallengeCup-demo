import type { Application } from 'express';
import fetch from 'node-fetch';
import logger from '../../../middlewares/logger.ts';
import { getUserFromRequest } from '../../../middlewares/auth.ts';

const API_KEY = process.env.DOUBAO_API_KEY;
const API_URL = "https://ark.cn-beijing.volces.com/api/v3/chat/completions";

// 统一注册聊天相关 API（仅 /api/chat，保持原有逻辑不变）
export function registerAiTalksRoutes(app: Application) {
  // 聊天API - 支持游客模式（游客数据不保存到数据库）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/chat', async (req, res) => {
    const payload = getUserFromRequest(req);
    // 游客模式也允许使用聊天功能，但不保存数据
    // if (!payload) return res.status(401).json({ error: '未登录' });

    try {
      const { messages, stream } = req.body;
      if (!messages) return res.status(400).json({ error: '缺少 messages' });

      // 检查是否启用流式响应
      const enableStream = stream === true;

      if (enableStream) {
        // 流式响应模式
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no'); // 禁用Nginx缓冲

        try {
          const resp = await fetch(API_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
              model: "doubao-seed-1-6-251015",
              max_completion_tokens: 2048,
              reasoning_effort: "medium",
              messages: messages,
              stream: true
            })
          }).catch(err => {
            logger.error('fetch请求失败', { error: err.message, userId: payload?.id || 'guest' });
            throw err;
          });

          if (!resp.ok) {
            const errText = await resp.text();
            logger.error('豆包API错误', { userId: payload?.id || 'guest', status: resp.status, response: errText.substring(0, 200) });
            res.write(`data: ${JSON.stringify({ error: errText, done: true })}\n\n`);
            res.end();
            return;
          }

          // 流式转发响应
          // node-fetch v3 返回的响应体通常是 Node.js ReadableStream
          if (!resp.body) {
            throw new Error('响应体不可用');
          }

          // 优先检查是否为 Node.js Stream（node-fetch v3 的常见情况）
          if (resp.body && typeof resp.body.on === 'function') {
            // 使用Node.js Stream API
            let buffer = '';

            // 设置编码为utf8
            if (typeof resp.body.setEncoding === 'function') {
              resp.body.setEncoding('utf8');
            }

            resp.body.on('data', (chunk) => {
              buffer += chunk;
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (!line.trim()) continue;

                if (line.startsWith('data: ')) {
                  const data = line.slice(6).trim();
                  if (data === '[DONE]' || data === '') {
                    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
                    res.end();
                    return;
                  }
                  try {
                    const json = JSON.parse(data);
                    res.write(`data: ${JSON.stringify(json)}\n\n`);
                  } catch (e) {
                    // 忽略解析错误
                    // @ts-expect-error TS(2571): Object is of type 'unknown'.
                    logger.debug('解析流式数据失败', { error: e.message, data: data.substring(0, 100) });
                  }
                }
              }
            });

            resp.body.on('end', () => {
              // 处理剩余buffer
              if (buffer.trim()) {
                const lines = buffer.split('\n');
                for (const line of lines) {
                  if (!line.trim()) continue;
                  if (line.startsWith('data: ')) {
                    const data = line.slice(6).trim();
                    if (data && data !== '[DONE]') {
                      try {
                        const json = JSON.parse(data);
                        res.write(`data: ${JSON.stringify(json)}\n\n`);
                      } catch (e) {
                        // 忽略解析错误
                      }
                    }
                  }
                }
              }
              res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
              res.end();
            });

            resp.body.on('error', (err) => {
              // @ts-expect-error TS(2531): Object is possibly 'null'.
              logger.error('流式响应读取错误', { error: err.message, userId: payload.id });
              res.write(`data: ${JSON.stringify({ error: '流式响应错误', done: true })}\n\n`);
              res.end();
            });

            return; // Node.js Stream模式，直接返回
          }
          // 其次检查是否为 Web Streams API
          // @ts-expect-error TS(2339): Property 'getReader' does not exist on type 'Reada... Remove this comment to see the full error message
          else if (resp.body && typeof resp.body.getReader === 'function') {
            // 使用Web Streams API
            // @ts-expect-error TS(2339): Property 'getReader' does not exist on type 'Reada... Remove this comment to see the full error message
            const reader = resp.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            try {
              while (true) {
                const { done, value } = await reader.read();

                if (done) {
                  // 处理剩余buffer
                  if (buffer.trim()) {
                    const lines = buffer.split('\n');
                    for (const line of lines) {
                      if (!line.trim()) continue;
                      if (line.startsWith('data: ')) {
                        const data = line.slice(6).trim();
                        if (data && data !== '[DONE]') {
                          try {
                            const json = JSON.parse(data);
                            res.write(`data: ${JSON.stringify(json)}\n\n`);
                          } catch (e) {
                            // 忽略解析错误
                          }
                        }
                      }
                    }
                  }
                  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
                  res.end();
                  break;
                }

                if (!value) continue;

                // 解码数据块
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                  if (!line.trim()) continue;

                  if (line.startsWith('data: ')) {
                    const data = line.slice(6).trim();
                    if (data === '[DONE]' || data === '') {
                      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
                      res.end();
                      return;
                    }
                    try {
                      const json = JSON.parse(data);
                      res.write(`data: ${JSON.stringify(json)}\n\n`);
                    } catch (e) {
                      // @ts-expect-error TS(2571): Object is of type 'unknown'.
                      logger.debug('解析流式数据失败', { error: e.message, data: data.substring(0, 100) });
                    }
                  }
                }
              }
            } catch (readErr) {
              // @ts-expect-error TS(2571): Object is of type 'unknown'.
              logger.error('读取流式数据错误', { error: readErr.message, userId: payload?.id || 'guest' });
              res.write(`data: ${JSON.stringify({ error: '读取流式数据错误', done: true })}\n\n`);
              res.end();
            }
            return;
          } else {
            // 记录详细信息以便调试
            logger.error('不支持的响应体类型', {
              bodyType: typeof resp.body,
              bodyConstructor: resp.body?.constructor?.name,
              hasOn: typeof resp.body?.on === 'function',
              // @ts-expect-error TS(2339): Property 'getReader' does not exist on type 'Reada... Remove this comment to see the full error message
              hasGetReader: typeof resp.body?.getReader === 'function',
              hasPipe: typeof resp.body?.pipe === 'function',
              userId: payload?.id || 'guest'
            });
            throw new Error('不支持的响应体类型');
          }

        } catch (err) {
          // @ts-expect-error TS(2571): Object is of type 'unknown'.
          logger.error('流式响应错误', { error: err.message, userId: payload?.id || 'guest' });
          res.write(`data: ${JSON.stringify({ error: '服务器内部错误', done: true })}\n\n`);
          res.end();
        }
      } else {
        // 非流式响应模式（保持向后兼容）
        const resp = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`
          },
          body: JSON.stringify({
            model: "doubao-seed-1-6-251015",
            max_completion_tokens: 2048,
            reasoning_effort: "medium",
            messages: messages
          })
        });

        const txt = await resp.text();
        if (!resp.ok) {
          logger.error('豆包API错误', { userId: payload?.id || 'guest', status: resp.status, response: txt.substring(0, 200) });
          return res.status(resp.status).json({ error: txt });
        }

        const data = JSON.parse(txt);
        res.json(data);
      }
    } catch (err) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('服务器处理失败', { error: err.message, userId: payload?.id || '未知' });
      res.status(500).json({ error: "服务器内部错误" });
    }
  });
}

