// =============================================================================
// 主菜单逻辑文件
// =============================================================================

// =============================================================================
// 一、用户数据管理模块（实现数据独立性）
// =============================================================================

// 当前用户ID和登录状态（避免重复声明，检查是否已存在）
// 如果 MainLeagle.js 已经声明了，就使用已有的；否则创建新的
if (typeof window.currentUserId === 'undefined') {
    window.currentUserId = null;
}
if (typeof window.isUserLoggedIn === 'undefined') {
    window.isUserLoggedIn = false;
}

// 创建局部引用，方便在函数中使用（但实际值存储在 window 对象上）
// 注意：这些变量会通过 window 对象同步，所以直接使用 window.currentUserId 和 window.isUserLoggedIn

/**
 * 获取当前用户信息
 */
async function getCurrentUser() {
    try {
        const resp = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include'
        });
        if (!resp.ok) {
            window.isUserLoggedIn = false;
            window.currentUserId = null;
            return null;
        }
        const user = await resp.json();
        window.currentUserId = user.id;
        window.isUserLoggedIn = true;
        return user;
    } catch (e) {
        console.warn('获取用户信息失败:', e);
        window.isUserLoggedIn = false;
        window.currentUserId = null;
        return null;
    }
}

/**
 * 获取用户数据存储键（基于用户ID）
 */
function getUserDataKey(key) {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_${key}`;
    }
    // 游客模式：使用临时session存储，不持久化金币
    return `guest_${key}`;
}

/**
 * 获取用户金币数量
 */
function getUserGold() {
    if (!window.isUserLoggedIn) {
        // 游客模式：固定100金币，可消耗，用完即止
        const key = getUserDataKey('goldCoins');
        const saved = localStorage.getItem(key);
        if (saved === null) {
            // 首次访问，初始化为100金币
            localStorage.setItem(key, '100');
            return 100;
        }
        return parseInt(saved || '100');
    }
    const key = getUserDataKey('goldCoins');
    return parseInt(localStorage.getItem(key) || '0');
}

/**
 * 设置用户金币数量
 */
function setUserGold(amount) {
    const key = getUserDataKey('goldCoins');
    if (!window.isUserLoggedIn) {
        // 游客模式：可消耗，用完即止（最小值为0）
        localStorage.setItem(key, Math.max(0, amount).toString());
        return;
    }
    localStorage.setItem(key, amount.toString());
}

/**
 * 增加用户金币
 */
function addUserGold(amount) {
    const current = getUserGold();
    setUserGold(current + amount);
}

/**
 * 减少用户金币
 */
function subtractUserGold(amount) {
    const current = getUserGold();
    setUserGold(Math.max(0, current - amount));
}

/**
 * 获取用户体力值
 */
function getUserStamina() {
    const key = getUserDataKey('stamina');
    if (!window.isUserLoggedIn) {
        // 游客模式：固定100体力，可消耗，用完即止
        const saved = localStorage.getItem(key);
        if (saved === null) {
            // 首次访问，初始化为100体力
            localStorage.setItem(key, '100');
            return 100;
        }
        return parseInt(saved || '100');
    }
    return parseInt(localStorage.getItem(key) || '220');
}

/**
 * 设置用户体力值
 */
function setUserStamina(amount) {
    const key = getUserDataKey('stamina');
    if (!window.isUserLoggedIn) {
        // 游客模式：可消耗，用完即止（最小值为0）
        localStorage.setItem(key, Math.max(0, amount).toString());
        return;
    }
    localStorage.setItem(key, amount.toString());
}

/**
 * 获取用户签到数据
 */
function getUserCheckInData() {
    const key = getUserDataKey('gameCheckIn');
    if (!window.isUserLoggedIn) {
        // 游客模式：初始状态（空对象）
        const saved = localStorage.getItem(key);
        if (saved === null) {
            // 首次访问，初始化为空对象
            localStorage.setItem(key, JSON.stringify({}));
            return {};
        }
        return JSON.parse(saved || '{}');
    }
    return JSON.parse(localStorage.getItem(key) || '{}');
}

/**
 * 设置用户签到数据
 */
function setUserCheckInData(data) {
    const key = getUserDataKey('gameCheckIn');
    if (!window.isUserLoggedIn) {
        // 游客模式：不保存签到数据（保持初始状态）
        return;
    }
    localStorage.setItem(key, JSON.stringify(data));
}

/**
 * 获取用户商店数据
 */
function getUserStoreData() {
    const key = getUserDataKey('storeData');
    return JSON.parse(localStorage.getItem(key) || 'null');
}

/**
 * 设置用户商店数据
 */
function setUserStoreData(data) {
    const key = getUserDataKey('storeData');
    localStorage.setItem(key, JSON.stringify(data));
}

/**
 * 获取用户商店刷新时间
 */
function getUserStoreLastResetTime() {
    const key = getUserDataKey('storeLastResetTime');
    return localStorage.getItem(key);
}

/**
 * 设置用户商店刷新时间
 */
function setUserStoreLastResetTime(time) {
    const key = getUserDataKey('storeLastResetTime');
    localStorage.setItem(key, time.toString());
}

/**
 * 获取用户道具列表
 */
function getUserItems() {
    if (!window.isUserLoggedIn) {
        return [];
    }
    const key = getUserDataKey('userItems');
    return JSON.parse(localStorage.getItem(key) || '[]');
}

/**
 * 设置用户道具列表
 */
function setUserItems(items) {
    if (!window.isUserLoggedIn) {
        return;
    }
    const key = getUserDataKey('userItems');
    localStorage.setItem(key, JSON.stringify(items));
}

// =============================================================================
// 二、全局变量声明
// =============================================================================

// 全局变量初始化（避免重复声明）
window.currentQuestion = (typeof window.currentQuestion !== 'undefined') ? window.currentQuestion : 0;
window.score = (typeof window.score !== 'undefined') ? window.score : 0;
window.questions = (typeof window.questions !== 'undefined') ? window.questions : [];
window.currentGameMode = (typeof window.currentGameMode !== 'undefined') ? window.currentGameMode : 'game-main-menu';
window.questionBankData = (typeof window.questionBankData !== 'undefined') ? window.questionBankData : null;
window.investigationProgress = (typeof window.investigationProgress !== 'undefined') ? window.investigationProgress : 0;
window.selectedLaws = (typeof window.selectedLaws !== 'undefined') ? window.selectedLaws : [];



// =============================================================================
// 二、页面初始化模块
// =============================================================================

/**
 * 页面加载完成后初始化
 */
document.addEventListener('DOMContentLoaded', async function () {
    console.log('DOM loaded');
    
    // 初始化用户信息
    await getCurrentUser();
    
    initGameModeSelector();

    // 初始化显示游戏主菜单模式
    currentGameMode = 'game-main-menu';
    switchGameMode(currentGameMode);
});


// =============================================================================
// 三、游戏模式切换模块
// =============================================================================

/**
 * 初始化游戏模式选择器
 */
function initGameModeSelector() {
    const modeButtons = document.querySelectorAll('.mode-btn');
    console.log('initGameModeSelector found', modeButtons.length, 'buttons');

    // 移除旧的事件监听器（避免重复绑定）
    modeButtons.forEach(button => {
        button.replaceWith(button.cloneNode(true));
    });

    // 重新查询获取新的节点（确保没有重复监听器）
    const freshButtons = document.querySelectorAll('.mode-btn');

    // 绑定模式切换事件
    freshButtons.forEach(button => {
        button.addEventListener('click', function (e) {
            e.preventDefault();
            console.log('mode button clicked ->', this.dataset.mode);
            freshButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            switchGameMode(this.getAttribute('data-mode'));
        });
    });

    // 检查URL参数，如果有mode参数，自动切换到对应模式
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    if (mode) {
        // 找到对应的按钮并激活
        const targetButton = Array.from(freshButtons).find(btn => btn.getAttribute('data-mode') === mode);
        if (targetButton) {
            freshButtons.forEach(btn => btn.classList.remove('active'));
            targetButton.classList.add('active');
            switchGameMode(mode);
        }
    }
}

/**
 * 切换游戏模式
 */
function switchGameMode(mode) {
    console.log('switchGameMode called with', mode);
    currentGameMode = mode;

    // 隐藏所有 mode 内容区和其他屏
    document.querySelectorAll('.game-mode-content').forEach(el => el.style.display = 'none');
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.style.display = 'none';
    const questionArea = document.getElementById('questionArea');
    if (questionArea) questionArea.style.display = 'none';
    const gameOver = document.getElementById('gameOverScreen');
    if (gameOver) gameOver.style.display = 'none';

    // 模式ID映射
    const idMap = {
        'game-main-menu': 'gameMainMenuMode',
        'game-store': 'gameStoreMode'
    };

    const targetId = idMap[mode];
    if (!targetId) {
        console.warn('unknown mode:', mode);
        return;
    }

    const targetEl = document.getElementById(targetId);
    if (!targetEl) {
        console.warn('target element not found for id:', targetId);
    } else {
        targetEl.style.display = 'block';
        // 滚动到顶部，方便查看
        window.scrollTo({ top: 0, behavior: 'smooth' });

        // 切换game-card的class以移除padding和背景
        const gameContent = document.getElementById('gameContent');
        if (gameContent) {
            if (mode === 'game-main-menu') {
                gameContent.classList.add('game-main-menu-active');
            } else {
                gameContent.classList.remove('game-main-menu-active');
            }
        }

        // 切换game-container的padding
        const gameContainer = document.querySelector('.game-container');
        if (gameContainer) {
            if (mode === 'game-main-menu') {
                gameContainer.classList.add('game-main-menu-active');
            } else {
                gameContainer.classList.remove('game-main-menu-active');
            }
        }
        
        // 切换时隐藏/显示主菜单相关元素
        const backBtnContainer = document.querySelector('.back-btn-container');
        const gameTitle = document.querySelector('.game-title');
        const containerFluid = document.querySelector('.container-fluid');
        
        if (mode === 'game-store') {
            // 切换到商店时隐藏主菜单元素
            document.body.classList.add('store-mode-active');
            if (backBtnContainer) backBtnContainer.style.display = 'none';
            if (gameTitle) gameTitle.style.display = 'none';
            if (containerFluid) containerFluid.style.display = 'none';
        } else {
            // 切换回主菜单时显示
            document.body.classList.remove('store-mode-active');
            if (backBtnContainer) backBtnContainer.style.display = 'block';
            if (gameTitle) gameTitle.style.display = 'block';
            if (containerFluid) containerFluid.style.display = 'block';
        }

        // 如果是游戏主菜单模式，初始化关卡和用户数据
        if (mode === 'game-main-menu') {
            if (typeof initializeGameMainMenu === 'function') {
                // 延迟一下确保DOM已渲染
                setTimeout(() => {
                    initializeGameMainMenu();
                }, 100);
            }
        }
        
        // 如果是商店模式，初始化商店
        if (mode === 'game-store') {
            if (typeof initializeStore === 'function') {
                setTimeout(() => {
                    initializeStore();
                }, 100);
            }
        }
    }

    // 根据模式初始化或重置状态
    resetGameState(mode);
}

/**
 * 重置游戏状态
 */
function resetGameState(mode) {
    console.log('resetGameState for', mode);
    currentQuestion = 0;
    score = 0;

    const csEl = document.getElementById('currentScore');
    if (csEl) csEl.textContent = '0';
    const accEl = document.getElementById('accuracy');
    if (accEl) accEl.textContent = '0%';
}

// =============================================================================
// 统一数据管理模块（以游戏主菜单为唯一数据源）
// =============================================================================

/**
 * 获取主菜单当前金币数量（从主菜单元素读取）
 */
function getMainMenuGold() {
    const goldElement = document.getElementById('goldCoinCountValue');
    if (goldElement) {
        return parseInt(goldElement.textContent) || 0;
    }
    return 0;
}

/**
 * 更新主菜单金币数量（主菜单是唯一数据源）
 */
function updateMainMenuGold(newGold) {
    const goldElement = document.getElementById('goldCoinCountValue');
    if (goldElement) {
        goldElement.textContent = newGold;
        
        // 同步到用户数据存储（如果已登录）
        if (window.isUserLoggedIn) {
            setUserGold(newGold);
            
            // 同步到数据库（如果saveUserGameData函数存在）
            // 注意：不调用loadUserGameData，避免循环更新，因为主菜单已经是数据源
            if (typeof saveUserGameDataToServer === 'function') {
                const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
                const stamina = staminaElement ? parseInt(staminaElement.textContent) || 220 : 220;
                
                // 更新localStorage
                const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
                userData.goldCount = newGold;
                userData.stamina = stamina;
                localStorage.setItem('userGameData', JSON.stringify(userData));
                
                // 同步到数据库（异步，不阻塞）
                saveUserGameDataToServer({
                    goldCount: newGold,
                    stamina: stamina
                }).catch(err => {
                    console.error('同步金币到数据库失败:', err);
                });
            }
        }
    }
}

/**
 * 增加主菜单金币数量
 */
function addMainMenuGold(amount) {
    const currentGold = getMainMenuGold();
    updateMainMenuGold(currentGold + amount);
}

/**
 * 减少主菜单金币数量
 */
function subtractMainMenuGold(amount) {
    const currentGold = getMainMenuGold();
    updateMainMenuGold(Math.max(0, currentGold - amount));
}

/**
 * 获取主菜单当前体力值（从主菜单元素读取）
 */
function getMainMenuStamina() {
    const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
    if (staminaElement) {
        return parseInt(staminaElement.textContent) || 220;
    }
    return 220;
}

/**
 * 更新主菜单体力值（主菜单是唯一数据源）
 */
function updateMainMenuStamina(newStamina) {
    const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
    if (staminaElement) {
        staminaElement.textContent = newStamina;
        
        // 同步到用户数据存储（如果已登录）
        if (window.isUserLoggedIn && typeof saveUserGameDataToServer === 'function') {
            const gold = getMainMenuGold();
            
            // 更新localStorage
            const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            userData.goldCount = gold;
            userData.stamina = newStamina;
            localStorage.setItem('userGameData', JSON.stringify(userData));
            
            // 同步到数据库（异步，不阻塞）
            saveUserGameDataToServer({
                goldCount: gold,
                stamina: newStamina
            }).catch(err => {
                console.error('同步体力到数据库失败:', err);
            });
        }
    }
}

// =============================================================================
// 商店功能模块
// =============================================================================

/**
 * 初始化商店
 */
function initializeStore() {
    // 更新金币显示（从主菜单读取）
    updateStoreGoldDisplay();
    
    // 初始化商品数据（折扣、剩余数量等）
    initializeStoreItems();
    
    // 绑定返回按钮
    const storeBackBtn = document.getElementById('storeBackBtn');
    if (storeBackBtn) {
        // 移除旧的事件监听器
        const newBtn = storeBackBtn.cloneNode(true);
        storeBackBtn.parentNode.replaceChild(newBtn, storeBackBtn);
        
        newBtn.addEventListener('click', () => {
            switchGameMode('game-main-menu');
            // 更新底部导航按钮状态
            updateBottomNavButtons('homeBtn');
        });
    }
    
    // 绑定商店物品点击事件
    const storeItems = document.querySelectorAll('.store-item');
    storeItems.forEach(item => {
        // 移除旧的事件监听器
        const newItem = item.cloneNode(true);
        item.parentNode.replaceChild(newItem, item);
        
        // 绑定购买事件
        newItem.addEventListener('click', (e) => {
            e.stopPropagation();
            handleStoreItemClick(newItem);
        });
        
        // 绑定查看功能事件
        const functionBtn = newItem.querySelector('.item-function');
        if (functionBtn) {
            functionBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const itemId = newItem.getAttribute('data-item-id');
                showItemFunction(itemId);
            });
        }
    });
    
    // 初始化商店倒计时
    startStoreTimer();
}

/**
 * 更新商店金币显示
 * 以游戏主菜单的金币数量为准，确保同步
 */
function updateStoreGoldDisplay() {
    const storeGoldElement = document.getElementById('storeGoldCount');
    
    // 从主菜单读取当前金币数量（主菜单是唯一数据源）
    const currentGold = getMainMenuGold();
    
    // 更新商店金币显示
    if (storeGoldElement) {
        storeGoldElement.textContent = `当前金币数量：${currentGold}`;
    }
}

/**
 * 初始化商店商品数据
 */
function initializeStoreItems() {
    // 检查是否需要刷新商店（倒计时结束）
    const lastResetTime = getUserStoreLastResetTime();
    const storeData = getUserStoreData();
    
    // 检查倒计时是否已结束（12小时）
    const needRefresh = !storeData || !lastResetTime;
    if (!needRefresh && lastResetTime) {
        const now = new Date().getTime();
        const lastReset = parseInt(lastResetTime);
        const elapsed = Math.floor((now - lastReset) / 1000);
        if (elapsed >= 12 * 60 * 60) {
            // 倒计时已结束，需要刷新
            refreshStoreItems();
            return;
        }
    }
    
    if (needRefresh) {
        // 首次初始化
        refreshStoreItems();
    } else {
        // 加载已有数据
        loadStoreItems(storeData);
    }
}

/**
 * 刷新商店商品（随机折扣和重置数量）
 */
function refreshStoreItems() {
    const storeItems = document.querySelectorAll('.store-item');
    const discounts = [0.3, 0.5, 0.7, 0.9]; // 3折、5折、7折、9折
    const discountWeights = [0.1, 0.2, 0.3, 0.4]; // 折扣越高概率越低
    
    const storeData = {
        items: {},
        refreshTime: new Date().getTime()
    };
    
    // 随机选择几个商品打折（3-6个）
    const numDiscounts = Math.floor(Math.random() * 4) + 3;
    const itemIds = Array.from(storeItems).map(item => item.getAttribute('data-item-id'));
    const shuffledIds = itemIds.sort(() => Math.random() - 0.5);
    const discountedIds = shuffledIds.slice(0, numDiscounts);
    
    storeItems.forEach(item => {
        const itemId = item.getAttribute('data-item-id');
        const originalPrice = parseInt(item.getAttribute('data-original-price'));
        
        let discount = null;
        let finalPrice = originalPrice;
        
        if (discountedIds.includes(itemId) && originalPrice > 0) {
            // 随机选择折扣（根据权重）
            const rand = Math.random();
            let cumulative = 0;
            for (let i = 0; i < discounts.length; i++) {
                cumulative += discountWeights[i];
                if (rand <= cumulative) {
                    discount = discounts[i];
                    break;
                }
            }
            if (!discount) discount = discounts[discounts.length - 1];
            
            finalPrice = Math.floor(originalPrice * discount);
        }
        
        // 更新商品数据
        item.setAttribute('data-price', finalPrice);
        if (discount) {
            item.setAttribute('data-discount', Math.round((1 - discount) * 100));
        } else {
            item.removeAttribute('data-discount');
        }
        
        // 更新显示
        updateItemDisplay(item, originalPrice, finalPrice, discount);
        
        // 重置剩余数量
        const remainingCount = 10;
        item.setAttribute('data-remaining', remainingCount);
        
        // 保存数据
        storeData.items[itemId] = {
            originalPrice: originalPrice,
            price: finalPrice,
            discount: discount ? Math.round((1 - discount) * 100) : null,
            remaining: remainingCount
        };
    });
    
    setUserStoreData(storeData);
    setUserStoreLastResetTime(new Date().getTime());
}

/**
 * 加载商店商品数据
 */
function loadStoreItems(storeData) {
    const storeItems = document.querySelectorAll('.store-item');
    
    storeItems.forEach(item => {
        const itemId = item.getAttribute('data-item-id');
        const itemData = storeData.items[itemId];
        
        if (itemData) {
            item.setAttribute('data-price', itemData.price);
            item.setAttribute('data-remaining', itemData.remaining);
            if (itemData.discount) {
                item.setAttribute('data-discount', itemData.discount);
            } else {
                item.removeAttribute('data-discount');
            }
            
            updateItemDisplay(item, itemData.originalPrice, itemData.price, 
                            itemData.discount ? (1 - itemData.discount / 100) : null);
        }
    });
}

/**
 * 更新商品显示
 */
function updateItemDisplay(item, originalPrice, finalPrice, discount) {
    // 更新价格显示
    const priceElement = item.querySelector('.item-price');
    if (priceElement) {
        priceElement.textContent = `${finalPrice}金币`;
    }
    
    // 更新折扣标签
    const saleBadge = item.querySelector('.sale-badge');
    if (discount) {
        const discountPercent = Math.round((1 - discount) * 100);
        if (!saleBadge) {
            const badge = document.createElement('div');
            badge.className = 'sale-badge';
            item.appendChild(badge);
        }
        item.querySelector('.sale-badge').textContent = `${discountPercent}% SALE`;
    } else if (saleBadge) {
        saleBadge.remove();
    }
    
    // 更新剩余数量显示
    const remainingElement = item.querySelector('.item-remaining-count');
    const remaining = parseInt(item.getAttribute('data-remaining') || '0');
    if (remainingElement) {
        remainingElement.textContent = `剩余数量：${remaining}`;
        if (remaining === 0) {
            item.style.opacity = '0.5';
            item.style.cursor = 'not-allowed';
        } else {
            item.style.opacity = '1';
            item.style.cursor = 'pointer';
        }
    }
}

/**
 * 处理商店物品点击
 */
function handleStoreItemClick(item) {
    const itemId = item.getAttribute('data-item-id');
    const price = parseInt(item.getAttribute('data-price'));
    const remaining = parseInt(item.getAttribute('data-remaining') || '0');
    
    // 检查是否还有库存
    if (remaining <= 0) {
        showModal('提示', '该商品已售罄！', 'warning');
        return;
    }
    
    // 检查用户是否登录
    if (!window.isUserLoggedIn) {
        showModal('提示', '请先登录后再购买道具！', 'warning');
        return;
    }
    
    // 从主菜单获取当前金币数量（主菜单是唯一数据源）
    const currentGold = getMainMenuGold();
    
    // 检查金币是否足够
    if (currentGold < price) {
        showModal('提示', `金币不足！当前金币：${currentGold}，需要：${price}`, 'error');
        return;
    }
    
    // 确认购买
    showConfirmModal('确认购买', `确定要花费 ${price} 金币购买此道具吗？`, () => {
        // 再次从主菜单获取当前金币数量（确保是最新值）
        const currentGoldValue = getMainMenuGold();
        
        // 再次检查金币是否足够（防止在确认过程中金币被其他操作修改）
        if (currentGoldValue < price) {
            showModal('提示', `金币不足！当前金币：${currentGoldValue}，需要：${price}`, 'error');
            return;
        }
        
        // 扣除金币（通过统一函数更新主菜单，会自动同步到数据库）
        subtractMainMenuGold(price);
        
        // 更新商店金币显示（从主菜单读取）
        updateStoreGoldDisplay();
        
        // 减少剩余数量
        const newRemaining = remaining - 1;
        item.setAttribute('data-remaining', newRemaining);
        
        // 更新商店数据
        const storeData = getUserStoreData() || { items: {} };
        if (storeData.items && storeData.items[itemId]) {
            storeData.items[itemId].remaining = newRemaining;
            setUserStoreData(storeData);
        }
        
        // 更新显示
        updateItemDisplay(item, parseInt(item.getAttribute('data-original-price')), price, 
                         item.getAttribute('data-discount') ? (1 - parseInt(item.getAttribute('data-discount')) / 100) : null);
        
        // 获取用户道具列表
        let userItems = getUserItems();
        userItems.push({
            id: itemId,
            name: getItemName(itemId),
            purchaseTime: new Date().toISOString()
        });
        setUserItems(userItems);
        
        // 显示购买成功提示
        showModal('购买成功', `获得：${getItemName(itemId)}`, 'success');
        
        // 添加购买动画效果
        item.style.transform = 'scale(0.9)';
        setTimeout(() => {
            item.style.transform = 'scale(1)';
        }, 200);
    });
}

/**
 * 显示道具功能
 */
function showItemFunction(itemId) {
    const itemFunctions = {
        'heart': '爱心：恢复10点体力值',
        'lightning': '闪电：增加答题速度，减少答题时间',
        'gift': '礼物盒：随机获得金币奖励',
        'gem': '宝石：增加关卡通关奖励',
        'meat': '肉：恢复5点体力值',
        'gold': '金条：直接获得50金币',
        'wood': '木材：用于合成高级道具',
        'book': '书籍：增加答题正确率',
        'ore': '矿石：用于合成高级道具',
        'potion-red': '红色药水：恢复20点体力值',
        'logs': '原木：用于合成高级道具',
        'cotton': '棉花：用于合成高级道具',
        'rope': '绳子：用于合成高级道具',
        'potion-blue': '蓝色药水：恢复15点体力值',
        'battery': '能量电池：增加答题时间限制'
    };
    
    const functionText = itemFunctions[itemId] || '该道具功能待开发';
    showModal(getItemName(itemId), `功能：${functionText}`, 'info');
}

/**
 * 获取道具名称
 */
function getItemName(itemId) {
    const itemNames = {
        'heart': '爱心',
        'lightning': '闪电',
        'gift': '礼物盒',
        'gem': '宝石',
        'meat': '肉',
        'gold': '金条',
        'wood': '木材',
        'book': '书籍',
        'ore': '矿石',
        'potion-red': '红色药水',
        'logs': '原木',
        'cotton': '棉花',
        'rope': '绳子',
        'potion-blue': '蓝色药水',
        'battery': '能量电池'
    };
    return itemNames[itemId] || itemId;
}

/**
 * 启动商店倒计时
 */
function startStoreTimer() {
    const timerElement = document.getElementById('storeTimer');
    if (!timerElement) return;
    
    // 设置倒计时（12小时）
    let totalSeconds = 12 * 60 * 60;
    
    // 从localStorage获取上次保存的时间
    const lastResetTime = getUserStoreLastResetTime();
    if (lastResetTime) {
        const now = new Date().getTime();
        const lastReset = parseInt(lastResetTime);
        const elapsed = Math.floor((now - lastReset) / 1000);
        totalSeconds = Math.max(0, 12 * 60 * 60 - elapsed);
    } else {
        setUserStoreLastResetTime(new Date().getTime());
    }
    
    function updateTimer() {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        
        timerElement.textContent = 
            `距离下一次刷新：${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        if (totalSeconds <= 0) {
            // 重置商店
            refreshStoreItems();
            setUserStoreLastResetTime(new Date().getTime());
            totalSeconds = 12 * 60 * 60;
            // 重新初始化商店显示
            if (typeof initializeStore === 'function') {
                initializeStore();
            }
        } else {
            totalSeconds--;
        }
    }
    
    updateTimer();
    setInterval(updateTimer, 1000);
}

/**
 * 更新底部导航按钮状态
 */
function updateBottomNavButtons(activeId) {
    const navButtons = document.querySelectorAll('.game-nav-btn');
    navButtons.forEach(btn => {
        btn.classList.remove('game-nav-btn-active');
    });
    const activeBtn = document.getElementById(activeId);
    if (activeBtn) {
        activeBtn.classList.add('game-nav-btn-active');
    }
}

// =============================================================================
// 模态窗口组件模块
// =============================================================================

/**
 * 显示模态窗口
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {string} type - 类型: 'success', 'error', 'warning', 'info'
 */
function showModal(title, message, type = 'info') {
    // 移除已存在的模态窗口
    const existingModal = document.getElementById('customModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // 创建模态窗口
    const modal = document.createElement('div');
    modal.id = 'customModal';
    modal.className = 'custom-modal-overlay';
    modal.innerHTML = `
        <div class="custom-modal-content">
            <div class="custom-modal-header custom-modal-${type}">
                <h5 class="custom-modal-title">${title}</h5>
                <button type="button" class="custom-modal-close" onclick="closeCustomModal()">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
            <div class="custom-modal-body">
                <div class="custom-modal-icon custom-modal-icon-${type}">
                    ${getModalIcon(type)}
                </div>
                <p class="custom-modal-message">${message}</p>
            </div>
            <div class="custom-modal-footer">
                <button type="button" class="btn btn-primary custom-modal-btn" onclick="closeCustomModal()">确定</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 添加动画
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
    
    // 点击背景关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeCustomModal();
        }
    });
}

/**
 * 显示确认模态窗口
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {function} onConfirm - 确认回调函数
 */
function showConfirmModal(title, message, onConfirm) {
    // 移除已存在的模态窗口
    const existingModal = document.getElementById('customModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // 创建模态窗口
    const modal = document.createElement('div');
    modal.id = 'customModal';
    modal.className = 'custom-modal-overlay';
    modal.innerHTML = `
        <div class="custom-modal-content">
            <div class="custom-modal-header custom-modal-info">
                <h5 class="custom-modal-title">${title}</h5>
                <button type="button" class="custom-modal-close" onclick="closeCustomModal()">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
            <div class="custom-modal-body">
                <div class="custom-modal-icon custom-modal-icon-info">
                    ${getModalIcon('info')}
                </div>
                <p class="custom-modal-message">${message}</p>
            </div>
            <div class="custom-modal-footer">
                <button type="button" class="btn btn-secondary custom-modal-btn" onclick="closeCustomModal()">取消</button>
                <button type="button" class="btn btn-primary custom-modal-btn" onclick="confirmCustomModal()">确定</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 保存确认回调
    window._customModalConfirm = onConfirm;
    
    // 添加动画
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
    
    // 点击背景关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeCustomModal();
        }
    });
}

/**
 * 获取模态窗口图标
 */
function getModalIcon(type) {
    const icons = {
        'success': '<i class="bi bi-check-circle-fill"></i>',
        'error': '<i class="bi bi-x-circle-fill"></i>',
        'warning': '<i class="bi bi-exclamation-triangle-fill"></i>',
        'info': '<i class="bi bi-info-circle-fill"></i>'
    };
    return icons[type] || icons['info'];
}

/**
 * 关闭模态窗口
 */
function closeCustomModal() {
    const modal = document.getElementById('customModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.remove();
            window._customModalConfirm = null;
        }, 300);
    }
}

/**
 * 确认模态窗口
 */
function confirmCustomModal() {
    if (window._customModalConfirm) {
        window._customModalConfirm();
    }
    closeCustomModal();
}

// 将函数暴露到全局作用域
window.showModal = showModal;
window.showConfirmModal = showConfirmModal;
window.closeCustomModal = closeCustomModal;
window.confirmCustomModal = confirmCustomModal;

// 测试环境暴露函数（用于单元测试）
if (typeof window !== 'undefined' && (process.env.NODE_ENV === 'test' || window.__TEST_MODE__)) {
    window.getMainMenuGold = getMainMenuGold;
    window.updateMainMenuGold = updateMainMenuGold;
    window.addMainMenuGold = addMainMenuGold;
    window.subtractMainMenuGold = subtractMainMenuGold;
    window.getMainMenuStamina = getMainMenuStamina;
    window.updateMainMenuStamina = updateMainMenuStamina;
    window.getUserDataKey = getUserDataKey;
    window.getUserGold = getUserGold;
    window.setUserGold = setUserGold;
    window.updateStoreGoldDisplay = updateStoreGoldDisplay;
    window.handleStoreItemClick = handleStoreItemClick;
}