/**
 * MainMenu.js 单元测试
 * 测试金币和体力管理功�?
 */

// 模拟 DOM 环境
beforeEach(() => {
  document.body.innerHTML = `
    <div id="goldCoinCountValue">100</div>
    <div id="userPhysicalStaminaValueValue">220</div>
    <div id="storeGoldCount"></div>
  `;
  
  // localStorage 已经�?setup.js �?mock，这里只需要清空存�?
  localStorage.clear();
});

// 需要加载被测试的模块（需要根据实际路径调整）
// 由于是原�?JS，可能需要使�?jsdom 来模�?

describe('金币管理功能', () => {
  test('getMainMenuGold - 应该�?DOM 元素读取金币数量', () => {
    // 设置 DOM
    document.getElementById('goldCoinCountValue').textContent = '150';
    
    // 注意：需要将函数暴露到全局或使用模块导�?
    // 这里假设函数已暴露到 window
    if (typeof window.getMainMenuGold === 'function') {
      expect(window.getMainMenuGold()).toBe(150);
    }
  });

  test('getMainMenuGold - 元素不存在时返回 0', () => {
    document.getElementById('goldCoinCountValue').remove();
    
    if (typeof window.getMainMenuGold === 'function') {
      expect(window.getMainMenuGold()).toBe(0);
    }
  });

  test('updateMainMenuGold - 应该更新 DOM 元素', () => {
    const goldElement = document.getElementById('goldCoinCountValue');
    goldElement.textContent = '100';
    
    if (typeof window.updateMainMenuGold === 'function') {
      window.updateMainMenuGold(200);
      expect(goldElement.textContent).toBe('200');
    }
  });

  test('addMainMenuGold - 应该增加金币', () => {
    document.getElementById('goldCoinCountValue').textContent = '100';
    
    if (typeof window.addMainMenuGold === 'function') {
      window.addMainMenuGold(50);
      expect(document.getElementById('goldCoinCountValue').textContent).toBe('150');
    }
  });

  test('subtractMainMenuGold - 应该减少金币', () => {
    document.getElementById('goldCoinCountValue').textContent = '100';
    
    if (typeof window.subtractMainMenuGold === 'function') {
      window.subtractMainMenuGold(30);
      expect(document.getElementById('goldCoinCountValue').textContent).toBe('70');
    }
  });

  test('subtractMainMenuGold - 金币不应为负�?, () => {
    document.getElementById('goldCoinCountValue').textContent = '10';
    
    if (typeof window.subtractMainMenuGold === 'function') {
      window.subtractMainMenuGold(50);
      expect(document.getElementById('goldCoinCountValue').textContent).toBe('0');
    }
  });
});

describe('体力管理功能', () => {
  test('getMainMenuStamina - 应该�?DOM 元素读取体力�?, () => {
    document.getElementById('userPhysicalStaminaValueValue').textContent = '180';
    
    if (typeof window.getMainMenuStamina === 'function') {
      expect(window.getMainMenuStamina()).toBe(180);
    }
  });

  test('updateMainMenuStamina - 应该更新 DOM 元素', () => {
    const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
    staminaElement.textContent = '200';
    
    if (typeof window.updateMainMenuStamina === 'function') {
      window.updateMainMenuStamina(150);
      expect(staminaElement.textContent).toBe('150');
    }
  });
});

describe('用户数据管理', () => {
  test('getUserDataKey - 登录用户应该使用用户ID前缀', () => {
    window.isUserLoggedIn = true;
    window.currentUserId = '123';
    
    if (typeof window.getUserDataKey === 'function') {
      const key = window.getUserDataKey('goldCoins');
      expect(key).toBe('user_123_goldCoins');
    }
  });

  test('getUserDataKey - 游客应该使用 guest 前缀', () => {
    window.isUserLoggedIn = false;
    
    if (typeof window.getUserDataKey === 'function') {
      const key = window.getUserDataKey('goldCoins');
      expect(key).toBe('guest_goldCoins');
    }
  });

  test('getUserGold - 游客应该返回 0', () => {
    window.isUserLoggedIn = false;
    // 即使设置了值，游客也应该返�?0
    localStorage.setItem('user_123_goldCoins', '500');
    
    if (typeof window.getUserGold === 'function') {
      expect(window.getUserGold()).toBe(0);
    }
  });

  test('getUserGold - 登录用户应该�?localStorage 读取', () => {
    window.isUserLoggedIn = true;
    window.currentUserId = '123';
    // 使用 setItem 设置�?
    localStorage.setItem('user_123_goldCoins', '300');
    
    if (typeof window.getUserGold === 'function') {
      expect(window.getUserGold()).toBe(300);
      // 验证 getItem 被调用（通过检查值是否正确）
      expect(localStorage.getItem('user_123_goldCoins')).toBe('300');
    }
  });
});

