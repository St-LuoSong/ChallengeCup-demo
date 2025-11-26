
/**
 * 体力恢复逻辑（同步到数据库）
 */
function initStaminaRecovery() {
    // 每10分钟恢复30点体力
    const recoveryInterval = 10 * 60 * 1000; // 10分钟
    const recoveryAmount = 30;
    const maxStamina = 220;

    setInterval(async () => {
        try {
            // 从数据库获取当前体力值
            const gameData = await fetchUserGameData();
            let stamina = gameData.stamina !== undefined ? gameData.stamina : maxStamina;

            if (stamina < maxStamina) {
                stamina = Math.min(stamina + recoveryAmount, maxStamina);
                // 更新恢复时间戳并同步到数据库
                await saveUserGameDataToServer({
                    stamina: stamina,
                    staminaRecoveryTime: Date.now()
                });
                
                // 更新localStorage作为缓存
                const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
                userData.stamina = stamina;
                userData.lastStaminaRecovery = Date.now();
                localStorage.setItem('userGameData', JSON.stringify(userData));
                
                // 更新显示
                const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
                if (staminaElement) staminaElement.textContent = stamina;
            }
        } catch (e) {
            console.error('体力恢复失败:', e);
            // 失败时使用localStorage
            const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            let stamina = userData.stamina !== undefined ? userData.stamina : maxStamina;
            if (stamina < maxStamina) {
                stamina = Math.min(stamina + recoveryAmount, maxStamina);
                userData.lastStaminaRecovery = Date.now();
                userData.stamina = stamina;
                localStorage.setItem('userGameData', JSON.stringify(userData));
                const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
                if (staminaElement) staminaElement.textContent = stamina;
            }
        }
    }, recoveryInterval);
}

/**
 * 检查体力恢复（页面加载时，同步到数据库）
 */
async function checkStaminaRecovery(userData) {
    const now = Date.now();
    const recoveryInterval = 10 * 60 * 1000; // 10分钟
    const recoveryAmount = 30;
    const maxStamina = 220;

    // 如果没有恢复时间戳，初始化一个
    if (!userData.lastStaminaRecovery) {
        userData.lastStaminaRecovery = now;
        localStorage.setItem('userGameData', JSON.stringify(userData));
        // 同步到数据库
        if (window.isUserLoggedIn) {
            try {
                await saveUserGameDataToServer({
                    stamina: userData.stamina || maxStamina,
                    staminaRecoveryTime: now
                });
            } catch (e) {
                console.error('同步体力恢复时间失败:', e);
            }
        }
        return;
    }

    const lastRecovery = userData.lastStaminaRecovery;
    const timePassed = now - lastRecovery;
    const recoveryTimes = Math.floor(timePassed / recoveryInterval);

    if (recoveryTimes > 0) {
        let stamina = userData.stamina !== undefined ? userData.stamina : maxStamina;
        stamina = Math.min(stamina + (recoveryAmount * recoveryTimes), maxStamina);

        userData.stamina = stamina;
        userData.lastStaminaRecovery = now - (timePassed % recoveryInterval);
        localStorage.setItem('userGameData', JSON.stringify(userData));
        
        // 同步到数据库
        if (window.isUserLoggedIn) {
            try {
                await saveUserGameDataToServer({
                    stamina: stamina,
                    staminaRecoveryTime: userData.lastStaminaRecovery
                });
            } catch (e) {
                console.error('同步体力恢复失败:', e);
            }
        }
    }
}

/**
 * 初始化购买体力功能
 */
function initBuyStamina() {
    const buyBtn = document.getElementById('buyStaminaBtn');
    if (buyBtn) {
        buyBtn.addEventListener('click', () => {
            showBuyStaminaModal();
        });
    }
}

/**
 * 显示购买体力弹窗（从数据库加载数据）
 */
async function showBuyStaminaModal() {
    const existingOverlay = document.getElementById('buyStaminaOverlay');
    if (existingOverlay) {
        existingOverlay.remove();
    }

    const gameData = await fetchUserGameData();
    const goldCount = gameData.currentGold || 0;
    const stamina = gameData.stamina !== undefined ? gameData.stamina : 220;
    const maxStamina = 220;

    // 获取今日购买次数
    const buyData = getBuyStaminaData();
    const todayCount = buyData.todayCount || 0;
    const maxDailyCount = 8;
    const remainingCount = maxDailyCount - todayCount;

    // 检查是否可以购买
    const canBuy = remainingCount > 0 && goldCount >= 50 && stamina < maxStamina;

    // 创建遮罩层
    const overlay = document.createElement('div');
    overlay.className = 'buy-stamina-modal-overlay';
    overlay.id = 'buyStaminaOverlay';

    // 创建弹窗
    const modal = document.createElement('div');
    modal.className = 'buy-stamina-modal';

    const modalHTML = `
        <div class="buy-stamina-modal-header">
            <h5>💰 购买体力</h5>
            <button class="btn-close" id="closeBuyStaminaBtn">×</button>
        </div>
        <div class="buy-stamina-modal-body">
            <div class="buy-stamina-info">
                <div class="buy-stamina-info-item">
                    <img src="/src/pages/GAME_Demo1_Page/Utilities/physical.png" alt="体力">
                    <span>${stamina}</span>
                    <span class="arrow">→</span>
                    <span>${Math.min(stamina + 80, maxStamina)}</span>
                    <img src="/src/pages/GAME_Demo1_Page/Utilities/physical.png" alt="体力">
                </div>
            </div>
            
            <div class="buy-stamina-price">
                <div class="buy-stamina-price-label">消耗金币</div>
                <div class="buy-stamina-price-value">
                    <img src="/src/pages/GAME_Demo1_Page/Utilities/goldcoin.png" alt="金币">
                    <span>50</span>
                </div>
            </div>

            <div class="buy-stamina-count">
                今日剩余购买次数：<strong>${remainingCount}/${maxDailyCount}</strong>
            </div>

            ${!canBuy ? `
                <div class="buy-stamina-warning">
                    ${remainingCount <= 0 ? '⚠️ 今日购买次数已用完，明天再来吧！' : ''}
                    ${goldCount < 50 ? '⚠️ 金币不足，无法购买体力！' : ''}
                    ${stamina >= maxStamina ? '⚠️ 体力已满，无需购买！' : ''}
                </div>
            ` : ''}

            <div class="buy-stamina-actions">
                <button class="buy-stamina-btn buy-stamina-btn-primary" id="confirmBuyStaminaBtn" ${!canBuy ? 'disabled' : ''}>
                    确认购买
                </button>
                <button class="buy-stamina-btn buy-stamina-btn-secondary" id="cancelBuyStaminaBtn">
                    取消
                </button>
            </div>
        </div>
    `;

    modal.innerHTML = modalHTML;
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // 绑定关闭按钮事件（使用事件委托，避免重复绑定）
    const closeBtn = overlay.querySelector('#closeBuyStaminaBtn');
    const cancelBtn = overlay.querySelector('#cancelBuyStaminaBtn');
    const confirmBtn = overlay.querySelector('#confirmBuyStaminaBtn');

    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeBuyStaminaModal();
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeBuyStaminaModal();
        });
    }

    if (confirmBtn) {
        confirmBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            confirmBuyStamina();
        });
    }

    // 点击遮罩层关闭弹窗（阻止事件冒泡到modal）
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            closeBuyStaminaModal();
        }
    });

    // 阻止modal内部点击事件冒泡到overlay
    modal.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    // 添加动画效果
    setTimeout(() => {
        overlay.classList.add('show');
    }, 10);

    // 按ESC键关闭弹窗
    const handleEscKey = (e) => {
        if (e.key === 'Escape') {
            closeBuyStaminaModal();
            document.removeEventListener('keydown', handleEscKey);
        }
    };
    document.addEventListener('keydown', handleEscKey);
}

/**
 * 确认购买体力（同步到数据库）
 */
async function confirmBuyStamina() {
    try {
        const gameData = await fetchUserGameData();
        const goldCount = gameData.currentGold || 0;
        let stamina = gameData.stamina !== undefined ? gameData.stamina : 220;
        const maxStamina = 220;

        // 获取今日购买次数
        const buyData = getBuyStaminaData();
        const todayCount = buyData.todayCount || 0;
        const maxDailyCount = 8;
        const remainingCount = maxDailyCount - todayCount;

        // 检查条件
        if (remainingCount <= 0) {
            alert('今日购买次数已用完，明天再来吧！');
            return;
        }

        if (goldCount < 50) {
            alert('金币不足，无法购买体力！');
            return;
        }

        if (stamina >= maxStamina) {
            alert('体力已满，无需购买！');
            return;
        }

        // 执行购买
        const newGoldCount = goldCount - 50;
        const newStamina = Math.min(stamina + 80, maxStamina);

        // 更新购买次数
        updateBuyStaminaCount();

        // 保存数据（同步到数据库）
        await saveUserGameData(newGoldCount, newStamina);

        // 关闭弹窗（不显示alert提示）
        closeBuyStaminaModal();
    } catch (e) {
        console.error('购买体力失败:', e);
        // 失败时使用localStorage
        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        const goldCount = userData.goldCount || 0;
        let stamina = userData.stamina !== undefined ? userData.stamina : 220;
        const maxStamina = 220;
        const buyData = getBuyStaminaData();
        const todayCount = buyData.todayCount || 0;
        const maxDailyCount = 8;
        const remainingCount = maxDailyCount - todayCount;
        if (remainingCount <= 0 || goldCount < 50 || stamina >= maxStamina) {
            alert('购买失败，请稍后重试');
            return;
        }
        const newGoldCount = goldCount - 50;
        const newStamina = Math.min(stamina + 80, maxStamina);
        updateBuyStaminaCount();
        const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        localData.goldCount = newGoldCount;
        localData.stamina = newStamina;
        localData.lastStaminaRecovery = Date.now();
        localStorage.setItem('userGameData', JSON.stringify(localData));
        closeBuyStaminaModal();
    }
}

/**
 * 关闭购买体力弹窗
 */
function closeBuyStaminaModal() {
    const overlay = document.getElementById('buyStaminaOverlay');
    if (overlay) {
        // 立即移除事件监听，防止重复点击
        overlay.classList.remove('show');
        // 使用requestAnimationFrame确保动画流畅
        requestAnimationFrame(() => {
            setTimeout(() => {
                if (overlay && overlay.parentNode) {
                    overlay.remove();
                }
            }, 300);
        });
    }
}

/**
 * 获取购买体力数据
 */
function getBuyStaminaData() {
    const buyDataStr = localStorage.getItem('buyStaminaData');
    if (!buyDataStr) {
        return { lastBuyDate: null, todayCount: 0 };
    }

    const buyData = JSON.parse(buyDataStr);
    const today = new Date().toDateString();
    const lastBuyDate = buyData.lastBuyDate;

    // 如果是新的一天，重置购买次数
    if (lastBuyDate !== today) {
        return { lastBuyDate: today, todayCount: 0 };
    }

    return buyData;
}

/**
 * 更新购买体力次数
 */
function updateBuyStaminaCount() {
    const buyData = getBuyStaminaData();
    const today = new Date().toDateString();
    
    if (buyData.lastBuyDate !== today) {
        // 新的一天，重置计数
        localStorage.setItem('buyStaminaData', JSON.stringify({
            lastBuyDate: today,
            todayCount: 1
        }));
    } else {
        // 同一天，增加计数
        localStorage.setItem('buyStaminaData', JSON.stringify({
            lastBuyDate: today,
            todayCount: (buyData.todayCount || 0) + 1
        }));
    }
}

/**
 * 初始化体力恢复时间显示
 */
function initStaminaRecoveryTime() {
    updateStaminaRecoveryTime();
    // 每秒更新一次
    setInterval(updateStaminaRecoveryTime, 1000);
}

/**
 * 更新体力恢复时间显示（从数据库加载）
 */
async function updateStaminaRecoveryTime() {
    try {
        // 从数据库获取体力数据
        const gameData = await fetchUserGameData();
        const lastRecovery = gameData.staminaRecoveryTime || Date.now();
        const now = Date.now();
        const recoveryInterval = 10 * 60 * 1000; // 10分钟
        const maxStamina = 220;
        const currentStamina = gameData.stamina !== undefined ? gameData.stamina : maxStamina;

        const timeElement = document.getElementById('nextStaminaRecoveryTime');
        if (!timeElement) return;

        // 如果体力已满，显示"已满"
        if (currentStamina >= maxStamina) {
            timeElement.textContent = '已满';
            return;
        }

        // 计算距离下次恢复的时间
        const timePassed = now - lastRecovery;
        const timeUntilNext = recoveryInterval - (timePassed % recoveryInterval);

        // 格式化时间显示
        const hours = Math.floor(timeUntilNext / (60 * 60 * 1000));
        const minutes = Math.floor((timeUntilNext % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((timeUntilNext % (60 * 1000)) / 1000);

        // 格式化显示
        if (hours > 0) {
            timeElement.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        } else {
            timeElement.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }
    } catch (e) {
        console.error('更新体力恢复时间显示失败:', e);
        // 失败时使用localStorage
        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        const lastRecovery = userData.lastStaminaRecovery || Date.now();
        const now = Date.now();
        const recoveryInterval = 10 * 60 * 1000;
        const maxStamina = 220;
        const currentStamina = userData.stamina !== undefined ? userData.stamina : maxStamina;
        const timeElement = document.getElementById('nextStaminaRecoveryTime');
        if (!timeElement) return;
        if (currentStamina >= maxStamina) {
            timeElement.textContent = '已满';
            return;
        }
        const timePassed = now - lastRecovery;
        const timeUntilNext = recoveryInterval - (timePassed % recoveryInterval);
        const hours = Math.floor(timeUntilNext / (60 * 60 * 1000));
        const minutes = Math.floor((timeUntilNext % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((timeUntilNext % (60 * 1000)) / 1000);
        if (hours > 0) {
            timeElement.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        } else {
            timeElement.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }
    }
}