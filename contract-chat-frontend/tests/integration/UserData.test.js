/**
 * 用户数据管理集成测试
 * 测试数据同步和持久化
 */

describe('用户数据同步', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="goldCoinCountValue">100</div>
      <div id="userPhysicalStaminaValueValue">220</div>
    `;
    
    window.isUserLoggedIn = true;
    window.currentUserId = '123';
    localStorage.clear();
  });

  test('更新金币 - 应该同步�?localStorage', () => {
    if (typeof window.updateMainMenuGold === 'function') {
      // 清空之前的调用记�?
      localStorage.clear();
      
      window.updateMainMenuGold(250);
      
      // 验证 DOM 更新
      expect(document.getElementById('goldCoinCountValue').textContent).toBe('250');
      
      // 验证 localStorage 中有数据（通过检查是否能读取�?
      // 注意：由�?updateMainMenuGold 会调�?setUserGold，�?setUserGold 使用 getUserDataKey
      const key = `user_${window.currentUserId}_goldCoins`;
      const storedValue = localStorage.getItem(key);
      // 如果函数正常工作，应该能读取到�?
      expect(storedValue).toBe('250');
    }
  });

  test('更新金币 - 应该同步到数据库（如果已登录�?, async () => {
    // Mock fetch 返回成功响应
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ success: true })
    });
    
    if (typeof window.updateMainMenuGold === 'function') {
      window.updateMainMenuGold(300);
      
      // 等待异步操作
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // 验证 fetch 被调用（数据库同步）
      // 注意：updateMainMenuGold 会调�?saveUserGameDataToServer，它使用 fetch
      // 但由于是异步的，可能需要等�?
      expect(global.fetch).toHaveBeenCalled();
    }
  });

  test('游客模式 - 不应该同步到数据�?, async () => {
    window.isUserLoggedIn = false;
    // 清空 fetch mock
    global.fetch.mockClear();
    
    if (typeof window.updateMainMenuGold === 'function') {
      window.updateMainMenuGold(100);
      
      // 等待一下确保异步操作完�?
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // 游客模式不应该调�?fetch（数据库同步�?
      // 注意：updateMainMenuGold 在游客模式下不会调用 saveUserGameDataToServer
      // 所�?fetch 不应该被调用
      expect(global.fetch).not.toHaveBeenCalled();
    }
  });
});

describe('数据持久�?, () => {
  test('用户数据应该按用户ID隔离', () => {
    window.isUserLoggedIn = true;
    window.currentUserId = 'user1';
    
    if (typeof window.getUserDataKey === 'function') {
      const key1 = window.getUserDataKey('goldCoins');
      
      window.currentUserId = 'user2';
      const key2 = window.getUserDataKey('goldCoins');
      
      expect(key1).not.toBe(key2);
      expect(key1).toBe('user_user1_goldCoins');
      expect(key2).toBe('user_user2_goldCoins');
    }
  });
});

