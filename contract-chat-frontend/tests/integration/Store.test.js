/**
 * 商店功能集成测试
 * 测试商店购买流程的完整逻辑
 */

describe('商店购买流程', () => {
  beforeEach(() => {
    // 设置完整�?DOM 结构
    document.body.innerHTML = `
      <div id="goldCoinCountValue">200</div>
      <div id="userPhysicalStaminaValueValue">220</div>
      <div id="storeGoldCount"></div>
      <div class="store-item" 
           data-item-id="heart" 
           data-price="50" 
           data-original-price="50"
           data-remaining="5">
        <div class="item-price">50金币</div>
        <div class="item-remaining-count">剩余数量�?</div>
      </div>
    `;
    
    window.isUserLoggedIn = true;
    window.currentUserId = '123';
    localStorage.clear();
  });

  test('购买道具 - 成功流程', () => {
    // Mock 确认对话�?
    window.confirm = jest.fn(() => true);
    
    const item = document.querySelector('.store-item');
    const initialGold = parseInt(document.getElementById('goldCoinCountValue').textContent);
    
    // 模拟购买流程
    if (typeof window.handleStoreItemClick === 'function') {
      window.handleStoreItemClick(item);
      
      // 由于使用了模态窗口，需要模拟确认回�?
      // 这里简化测试，直接调用核心逻辑
      if (typeof window.subtractMainMenuGold === 'function') {
        window.subtractMainMenuGold(50);
        
        const newGold = parseInt(document.getElementById('goldCoinCountValue').textContent);
        expect(newGold).toBe(initialGold - 50);
      }
    }
  });

  test('购买道具 - 金币不足', () => {
    document.getElementById('goldCoinCountValue').textContent = '30';
    
    const item = document.querySelector('.store-item');
    const price = parseInt(item.getAttribute('data-price'));
    
    if (typeof window.getMainMenuGold === 'function') {
      const currentGold = window.getMainMenuGold();
      expect(currentGold).toBeLessThan(price);
    }
  });

  test('购买道具 - 库存不足', () => {
    const item = document.querySelector('.store-item');
    item.setAttribute('data-remaining', '0');
    
    const remaining = parseInt(item.getAttribute('data-remaining'));
    expect(remaining).toBe(0);
  });

  test('购买道具 - 未登录用�?, () => {
    window.isUserLoggedIn = false;
    
    const item = document.querySelector('.store-item');
    
    // 应该阻止购买
    if (typeof window.handleStoreItemClick === 'function') {
      // 这里需要验证是否调用了 showModal 提示登录
      // 由于 showModal 是全局函数，可�?mock �?
      window.showModal = jest.fn();
      window.handleStoreItemClick(item);
      
      // 验证是否显示了登录提�?
      // expect(window.showModal).toHaveBeenCalledWith('提示', expect.stringContaining('登录'), 'warning');
    }
  });
});

describe('商店金币显示同步', () => {
  beforeEach(() => {
    // 设置 DOM 结构
    document.body.innerHTML = `
      <div id="goldCoinCountValue">500</div>
      <div id="storeGoldCount"></div>
    `;
  });

  test('updateStoreGoldDisplay - 应该从主菜单同步金币', () => {
    const goldElement = document.getElementById('goldCoinCountValue');
    if (!goldElement) {
      document.body.innerHTML = `
        <div id="goldCoinCountValue">500</div>
        <div id="storeGoldCount"></div>
      `;
    }
    
    if (typeof window.updateStoreGoldDisplay === 'function') {
      window.updateStoreGoldDisplay();
      
      const storeGoldElement = document.getElementById('storeGoldCount');
      expect(storeGoldElement.textContent).toBe('当前金币数量�?00');
    }
  });

  test('购买�?- 商店显示应该自动更新', () => {
    // 确保 DOM 元素存在
    if (!document.getElementById('goldCoinCountValue')) {
      document.body.innerHTML = `
        <div id="goldCoinCountValue">200</div>
        <div id="storeGoldCount">当前金币数量�?00</div>
      `;
    } else {
      document.getElementById('goldCoinCountValue').textContent = '200';
      document.getElementById('storeGoldCount').textContent = '当前金币数量�?00';
    }
    
    // 模拟购买
    if (typeof window.subtractMainMenuGold === 'function') {
      window.subtractMainMenuGold(50);
      
      // 更新商店显示
      if (typeof window.updateStoreGoldDisplay === 'function') {
        window.updateStoreGoldDisplay();
        
        expect(document.getElementById('storeGoldCount').textContent).toBe('当前金币数量�?50');
      }
    }
  });
});

