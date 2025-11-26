// =============================================================================
// 统一API客户端封�?- 减少代码重复，统一错误处理
// =============================================================================

/**
 * 统一API客户�?
 */
class ApiClient {
  constructor(baseURL = '') {
    this.baseURL = baseURL;
    this.defaultHeaders = {
      'Content-Type': 'application/json'
    };
  }

  /**
   * 统一请求方法
   * @param {string} url - 请求URL
   * @param {Object} options - 请求选项
   * @returns {Promise<any>} 响应数据
   */
  async request(url, options = {}) {
    const {
      method = 'GET',
      data = null,
      headers = {},
      credentials = 'include',
      ...otherOptions
    } = options;

    const config = {
      method,
      headers: {
        ...this.defaultHeaders,
        ...headers
      },
      credentials,
      ...otherOptions
    };

    if (data && method !== 'GET') {
      config.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(`${this.baseURL}${url}`, config);
      
      // 处理非JSON响应
      const contentType = response.headers.get('content-type');
      let responseData;
      
      if (contentType && contentType.includes('application/json')) {
        responseData = await response.json();
      } else {
        responseData = await response.text();
      }

      // 处理错误响应
      if (!response.ok) {
        const error = new Error(responseData.error || `HTTP ${response.status}: ${response.statusText}`);
        error.status = response.status;
        error.code = responseData.code || 'HTTP_ERROR';
        error.data = responseData;
        throw error;
      }

      return responseData;
    } catch (error) {
      // 网络错误
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('网络连接失败，请检查网络设�?);
      }
      
      // 重新抛出其他错误
      throw error;
    }
  }

  /**
   * GET请求
   */
  async get(url, options = {}) {
    return this.request(url, { ...options, method: 'GET' });
  }

  /**
   * POST请求
   */
  async post(url, data, options = {}) {
    return this.request(url, { ...options, method: 'POST', data });
  }

  /**
   * PUT请求
   */
  async put(url, data, options = {}) {
    return this.request(url, { ...options, method: 'PUT', data });
  }

  /**
   * DELETE请求
   */
  async delete(url, options = {}) {
    return this.request(url, { ...options, method: 'DELETE' });
  }

  /**
   * PATCH请求
   */
  async patch(url, data, options = {}) {
    return this.request(url, { ...options, method: 'PATCH', data });
  }
}

// 创建默认实例
const apiClient = new ApiClient();

// =============================================================================
// 便捷方法（兼容jQuery风格的API调用�?
// =============================================================================

/**
 * 显示友好的错误提�?
 * @param {Error} error - 错误对象
 * @param {string} defaultMessage - 默认错误消息
 */
function showError(error, defaultMessage = '操作失败') {
  let message = defaultMessage;
  
  if (error.message) {
    message = error.message;
  } else if (error.data && error.data.error) {
    message = error.data.error;
  }

  // 根据错误代码显示不同提示
  switch (error.code) {
    case 'UNAUTHORIZED':
      message = '登录已过期，请重新登�?;
      break;
    case 'NOT_FOUND':
      message = '请求的资源不存在';
      break;
    case 'VALIDATION_ERROR':
      message = '请求参数错误�? + message;
      break;
    case 'NETWORK_ERROR':
      message = '网络连接失败，请稍后重试';
      break;
  }

  // 如果页面有Bootstrap Alert容器，显示错�?
  if (typeof $ !== 'undefined') {
    const alertHtml = `
      <div class="alert alert-danger alert-dismissible fade show" role="alert">
        <strong>错误�?/strong>${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
      </div>
    `;
    // 尝试在常见的位置显示错误
    const $alertContainer = $('#alert-container, .alert-container, .error-container').first();
    if ($alertContainer.length) {
      $alertContainer.html(alertHtml);
      setTimeout(() => $alertContainer.empty(), 5000);
    } else {
      // 如果没有容器，使用Bootstrap的toast或alert
      console.error('API错误:', message, error);
    }
  } else {
    console.error('API错误:', message, error);
    alert(message);
  }
}

// =============================================================================
// API方法封装（按功能模块�?
// =============================================================================

const api = {
  // 认证相关
  auth: {
    me: () => apiClient.get('/api/auth/me'),
    login: (data) => apiClient.post('/api/auth/login', data),
    register: (data) => apiClient.post('/api/auth/register', data),
    logout: () => apiClient.get('/api/auth/logout'),
    bindEmail: (data) => apiClient.post('/api/auth/bind-email', data),
    bindQQ: (data) => apiClient.post('/api/auth/bind-qq', data),
    verifyCaptcha: (data) => apiClient.post('/api/auth/verify-captcha', data)
  },

  // 用户相关
  user: {
    settings: {
      get: () => apiClient.get('/api/user/settings'),
      update: (data) => apiClient.put('/api/user/settings', data)
    },
    shareLinks: {
      list: () => apiClient.get('/api/user/share-links'),
      create: (data) => apiClient.post('/api/user/share-links', data),
      delete: (id) => apiClient.delete(`/api/user/share-links/${id}`)
    },
    history: {
      list: () => apiClient.get('/api/user/history'),
      delete: (id) => apiClient.delete(`/api/user/history/${id}`)
    },
    favorites: {
      list: () => apiClient.get('/api/user/favorites'),
      add: (data) => apiClient.post('/api/user/favorites', data),
      delete: (id) => apiClient.delete(`/api/user/favorites/${id}`)
    }
  },

  // 聊天相关
  chat: {
    send: (data) => apiClient.post('/api/chat', data),
    sessions: {
      list: () => apiClient.get('/api/chat/sessions'),
      get: (id) => apiClient.get(`/api/chat/sessions/${id}`),
      delete: (id) => apiClient.delete(`/api/chat/sessions/${id}`)
    }
  },

  // 游戏相关
  game: {
    wrongQuestions: {
      list: () => apiClient.get('/api/game/wrong-questions'),
      add: (data) => apiClient.post('/api/game/wrong-questions', data),
      delete: (id) => apiClient.delete(`/api/game/wrong-questions/${id}`)
    },
    data: {
      get: () => apiClient.get('/api/game/data'),
      update: (data) => apiClient.put('/api/game/data', data)
    },
    checkin: {
      get: () => apiClient.get('/api/game/checkin'),
      submit: () => apiClient.post('/api/game/checkin')
    }
  },

  // 管理员相�?
  admin: {
    ipList: {
      list: (type) => {
        const url = type ? `/api/admin/ip-list?type=${type}` : '/api/admin/ip-list';
        return apiClient.get(url);
      },
      add: (data) => apiClient.post('/api/admin/ip-list', data),
      delete: (id) => apiClient.delete(`/api/admin/ip-list/${id}`)
    }
  },

  // 工具方法
  showError,
  client: apiClient
};

// 导出（支持多种模块系统）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
if (typeof window !== 'undefined') {
  window.api = api;
  window.ApiClient = ApiClient;
}

