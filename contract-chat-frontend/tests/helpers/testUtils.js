/**
 * 测试工具函数
 */

/**
 * 创建模拟�?DOM 元素
 */
function createMockElement(id, textContent = '') {
  const element = document.createElement('div');
  element.id = id;
  element.textContent = textContent;
  document.body.appendChild(element);
  return element;
}

/**
 * 创建模拟的商店物品元�?
 */
function createMockStoreItem(itemId, price, remaining) {
  const item = document.createElement('div');
  item.className = 'store-item';
  item.setAttribute('data-item-id', itemId);
  item.setAttribute('data-price', price);
  item.setAttribute('data-original-price', price);
  item.setAttribute('data-remaining', remaining);
  
  const priceElement = document.createElement('div');
  priceElement.className = 'item-price';
  priceElement.textContent = `${price}金币`;
  item.appendChild(priceElement);
  
  const remainingElement = document.createElement('div');
  remainingElement.className = 'item-remaining-count';
  remainingElement.textContent = `剩余数量�?{remaining}`;
  item.appendChild(remainingElement);
  
  document.body.appendChild(item);
  return item;
}

/**
 * 等待异步操作完成
 */
function waitFor(ms = 0) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 模拟用户登录
 */
function mockUserLogin(userId = '123') {
  window.isUserLoggedIn = true;
  window.currentUserId = userId;
}

/**
 * 模拟用户登出
 */
function mockUserLogout() {
  window.isUserLoggedIn = false;
  window.currentUserId = null;
}

/**
 * 清理所�?mock
 */
function cleanupMocks() {
  document.body.innerHTML = '';
  localStorage.getItem.mockClear();
  localStorage.setItem.mockClear();
  if (fetch.mockClear) fetch.mockClear();
}

// 导出函数（CommonJS�?
module.exports = {
  createMockElement,
  createMockStoreItem,
  waitFor,
  mockUserLogin,
  mockUserLogout,
  cleanupMocks
};

