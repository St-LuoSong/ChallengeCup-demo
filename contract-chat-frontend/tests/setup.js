// Jest 测试环境配置
require('@testing-library/jest-dom');

// Mock localStorage - 使用实际的存储对�?
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: jest.fn((key) => store[key] || null),
    setItem: jest.fn((key, value) => {
      store[key] = value.toString();
    }),
    removeItem: jest.fn((key) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    // 添加辅助方法用于测试
    _getStore: () => store,
    _clearStore: () => { store = {}; }
  };
})();

global.localStorage = localStorageMock;

// Mock fetch - 默认返回成功响应
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  status: 200,
  json: jest.fn().mockResolvedValue({ success: true })
});

// 设置测试模式
window.__TEST_MODE__ = true;

// 加载被测试的模块
try {
  require('./loadModules');
} catch (error) {
  console.warn('无法加载模块，某些测试可能无法运�?', error.message);
}

// 在每个测试前重置 mock
beforeEach(() => {
  // 清空 localStorage 存储
  localStorageMock._clearStore();
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  localStorageMock.removeItem.mockClear();
  localStorageMock.clear.mockClear();
  
  // 重置 fetch mock
  if (fetch && fetch.mockClear) {
    fetch.mockClear();
  }
  
  // 重置 DOM
  document.body.innerHTML = '';
  
  // 重置 window 对象
  window.currentUserId = null;
  window.isUserLoggedIn = false;
  window.__TEST_MODE__ = true;
});

