/**
 * 获取用户游戏数据（从数据库）
 */
async function fetchUserGameData() {
    if (!window.isUserLoggedIn) {
        // 未登录时使用localStorage作为fallback
        const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        const levelProgressKey = getLevelProgressDataKey();
        // 游客模式：关卡进度初始状态（空对象）
        const levelProgress = localStorage.getItem(levelProgressKey);
        const quizDailyGoldKey = typeof getQuizDailyGoldDataKey === 'function' ? getQuizDailyGoldDataKey() : 'quizDailyGold';
        const quizDailyGold = localStorage.getItem(quizDailyGoldKey);
        return {
            currentGold: localData.goldCount || 0,
            stamina: localData.stamina !== undefined ? localData.stamina : 220,
            levelProgress: levelProgress ? JSON.parse(levelProgress) : {},
            quizDailyGold: quizDailyGold ? JSON.parse(quizDailyGold) : {}
        };
    }
    
    try {
        const resp = await fetch('/api/game/data', {
            method: 'GET',
            credentials: 'include'
        });
        if (!resp.ok) throw new Error('获取游戏数据失败');
        const data = await resp.json();
        return {
            currentGold: data.currentGold || 0,
            totalGold: data.totalGold || 0,
            stamina: data.stamina !== undefined ? data.stamina : 220,
            staminaRecoveryTime: data.staminaRecoveryTime || Date.now(),
            levelProgress: data.levelProgress || {},
            quizDailyGold: data.quizDailyGold || {},
            abilities: data.abilities || {}
        };
    } catch (e) {
        console.error('获取游戏数据失败:', e);
        // 失败时使用localStorage作为fallback
        const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        return {
            currentGold: localData.goldCount || 0,
            stamina: localData.stamina !== undefined ? localData.stamina : 220,
            levelProgress: (() => {
                const levelProgressKey = getLevelProgressDataKey();
                const saved = localStorage.getItem(levelProgressKey);
                if (!window.isUserLoggedIn && saved === null) {
                    // 游客模式：初始状态（空对象）
                    return {};
                }
                return saved ? JSON.parse(saved) : {};
            })(),
            quizDailyGold: JSON.parse(localStorage.getItem('quizDailyGold') || '{}')
        };
    }
}

/**
 * 保存用户游戏数据（同步到数据库）
 */
async function saveUserGameDataToServer(data) {
    if (!window.isUserLoggedIn) {
        // 未登录时保存到localStorage
        if (data.goldCount !== undefined) {
            const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            localData.goldCount = data.goldCount;
            localData.stamina = data.stamina !== undefined ? data.stamina : localData.stamina;
            localStorage.setItem('userGameData', JSON.stringify(localData));
        }
        if (data.levelProgress !== undefined) {
            const levelProgressKey = getLevelProgressDataKey();
            if (!window.isUserLoggedIn) {
                // 游客模式：不保存关卡进度（保持初始状态）
            } else {
                localStorage.setItem(levelProgressKey, JSON.stringify(data.levelProgress));
            }
        }
        if (data.quizDailyGold !== undefined) {
            localStorage.setItem('quizDailyGold', JSON.stringify(data.quizDailyGold));
        }
        return;
    }
    
    try {
        const updateData = {};
        if (data.goldCount !== undefined) {
            updateData.currentGold = data.goldCount;
        }
        if (data.stamina !== undefined) {
            updateData.stamina = data.stamina;
        }
        if (data.staminaRecoveryTime !== undefined) {
            updateData.staminaRecoveryTime = data.staminaRecoveryTime;
        }
        if (data.levelProgress !== undefined) {
            updateData.levelProgress = data.levelProgress;
        }
        if (data.quizDailyGold !== undefined) {
            updateData.quizDailyGold = data.quizDailyGold;
        }
        
        const resp = await fetch('/api/game/data', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(updateData)
        });
        
        if (!resp.ok) {
            throw new Error('保存游戏数据失败');
        }
        
        // 同时更新localStorage作为缓存
        if (data.goldCount !== undefined) {
            const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            localData.goldCount = data.goldCount;
            localData.stamina = data.stamina !== undefined ? data.stamina : localData.stamina;
            localStorage.setItem('userGameData', JSON.stringify(localData));
        }
        if (data.levelProgress !== undefined) {
            const levelProgressKey = getLevelProgressDataKey();
            if (!window.isUserLoggedIn) {
                // 游客模式：不保存关卡进度（保持初始状态）
            } else {
                localStorage.setItem(levelProgressKey, JSON.stringify(data.levelProgress));
            }
        }
        if (data.quizDailyGold !== undefined) {
            localStorage.setItem('quizDailyGold', JSON.stringify(data.quizDailyGold));
        }
    } catch (e) {
        console.error('保存游戏数据失败:', e);
        // 失败时也保存到localStorage作为备份
        if (data.goldCount !== undefined) {
            const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            localData.goldCount = data.goldCount;
            localData.stamina = data.stamina !== undefined ? data.stamina : localData.stamina;
            localStorage.setItem('userGameData', JSON.stringify(localData));
        }
        if (data.levelProgress !== undefined) {
            const levelProgressKey = getLevelProgressDataKey();
            if (!window.isUserLoggedIn) {
                // 游客模式：不保存关卡进度（保持初始状态）
            } else {
                localStorage.setItem(levelProgressKey, JSON.stringify(data.levelProgress));
            }
        }
        if (data.quizDailyGold !== undefined) {
            localStorage.setItem('quizDailyGold', JSON.stringify(data.quizDailyGold));
        }
    }
}