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
 * 获取用户关卡进度数据键
 */
function getLevelProgressDataKey() {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_gameLevelProgress`;
    }
    // 游客模式：使用临时session存储
    return `guest_gameLevelProgress`;
}



/**
 * 获取用户设置（头像等）
 */
async function fetchUserSettings() {
    if (!window.isUserLoggedIn) {
        return {
            avatarDataurl: localStorage.getItem('cc_avatar_dataurl') || null,
            username: localStorage.getItem('cc_username') || '玩家',
            theme: localStorage.getItem('cc_theme') || 'light'
        };
    }
    
    try {
        const resp = await fetch('/api/user/settings', {
            method: 'GET',
            credentials: 'include'
        });
        if (!resp.ok) throw new Error('获取用户设置失败');
        const data = await resp.json();
        return {
            avatarDataurl: data.avatarDataurl || null,
            username: null, // 用户名从 /api/auth/me 获取
            theme: data.theme || 'light',
            language: data.language || 'zh-CN'
        };
    } catch (e) {
        console.error('获取用户设置失败:', e);
        return {
            avatarDataurl: localStorage.getItem('cc_avatar_dataurl') || null,
            username: localStorage.getItem('cc_username') || '玩家',
            theme: localStorage.getItem('cc_theme') || 'light'
        };
    }
}

// ====== 错题集：持久化与展示（供游戏主菜单使用） ======
let wrongSet = []; // 持久化的错题集合

/**
 * 获取用户错题数据键
 */
function getWrongSetDataKey() {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_legalGameWrongSet`;
    }
    // 游客模式：使用临时session存储
    return `guest_legalGameWrongSet`;
}

function loadWrongSet() {
    try {
        const key = getWrongSetDataKey();
        const raw = localStorage.getItem(key);
        if (!window.isUserLoggedIn && raw === null) {
            // 游客模式：初始状态（空数组）
            wrongSet = [];
            return;
        }
        wrongSet = raw ? JSON.parse(raw) : [];
    } catch (e) {
        wrongSet = [];
    }
    // 加载后进行一次去重清洗
    dedupWrongSet();
}

function saveWrongSet() {
    dedupWrongSet();
    const key = getWrongSetDataKey();
    if (!window.isUserLoggedIn) {
        // 游客模式：不保存错题数据（保持初始状态）
        return;
    }
    localStorage.setItem(key, JSON.stringify(wrongSet));
}

function normalizeQuestion(s) {
    return (s || '').replace(/\s+/g, ' ').trim();
}

function dedupWrongSet() {
    const seen = new Set();
    wrongSet = wrongSet.filter(item => {
        const key = item.mode + '|' + normalizeQuestion(item.question);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

/**
 * 加载用户头像和名称（从数据库加载）
 */
async function loadUserAvatarAndName() {
    try {
        // 获取用户信息
        const user = await getCurrentUser();
        const settings = await fetchUserSettings();
        
        const avatarElement = document.getElementById('gameUserAvatar');
        const nameElement = document.getElementById('gameUserName');
        
        // 加载头像
        if (avatarElement) {
            if (settings.avatarDataurl) {
                avatarElement.src = settings.avatarDataurl;
            } else if (user && user.avatar_url) {
                avatarElement.src = user.avatar_url;
            } else {
                avatarElement.src = '/src/assets/Imgs/default-avatar.png';
            }
            
            // 同步到localStorage作为缓存
            if (settings.avatarDataurl) {
                localStorage.setItem('cc_avatar_dataurl', settings.avatarDataurl);
            }
        }
        
        // 加载用户名
        if (nameElement) {
            const username = (user && user.username) || settings.username || '玩家';
            nameElement.textContent = username;
            if (user && user.username) {
                localStorage.setItem('cc_username', user.username);
            }
        }
        
        // 加载头像框（从localStorage，这个暂时不存数据库）
        const frame = localStorage.getItem('gameAvatarFrame') || 'none';
        if (avatarElement) {
            avatarElement.className = avatarElement.className.replace(/frame-\w+/g, '');
            if (frame !== 'none') {
                avatarElement.classList.add(`frame-${frame}`);
            }
        }
    } catch (e) {
        console.error('加载用户头像和名称失败:', e);
        // 失败时使用localStorage
        const savedAvatar = localStorage.getItem('cc_avatar_dataurl');
        const avatarElement = document.getElementById('gameUserAvatar');
        if (avatarElement) {
            if (savedAvatar) {
                avatarElement.src = savedAvatar;
            } else {
                avatarElement.src = '/src/assets/Imgs/default-avatar.png';
            }
        }
        const savedUsername = localStorage.getItem('cc_username');
        const nameElement = document.getElementById('gameUserName');
        if (nameElement) {
            nameElement.textContent = savedUsername || '玩家';
        }
    }
}

/**
 * 加载用户游戏数据（金币、体力）- 从数据库加载
 */
async function loadUserGameData() {
    try {
        const gameData = await fetchUserGameData();
        
        // 检查体力恢复（从数据库获取时间戳）
        const userData = {
            goldCount: gameData.currentGold,
            stamina: gameData.stamina || 220,
            lastStaminaRecovery: gameData.staminaRecoveryTime || Date.now()
        };
        checkStaminaRecovery(userData);

        const goldCount = gameData.currentGold || 0;
        const stamina = userData.stamina !== undefined ? userData.stamina : 220;

        // 更新显示
        const goldElement = document.getElementById('goldCoinCountValue');
        const staminaElement = document.getElementById('userPhysicalStaminaValueValue');

        if (goldElement) goldElement.textContent = goldCount;
        if (staminaElement) staminaElement.textContent = stamina;
        
        // 更新关卡进度（从数据库加载）
        if (gameData.levelProgress) {
            const levelProgressKey = getLevelProgressDataKey();
            if (!window.isUserLoggedIn) {
                // 游客模式：不保存关卡进度（保持初始状态）
            } else {
                localStorage.setItem(levelProgressKey, JSON.stringify(gameData.levelProgress));
            }
        }
    } catch (e) {
        console.error('加载用户游戏数据失败:', e);
        // 失败时使用localStorage
        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        checkStaminaRecovery(userData);
        const goldCount = userData.goldCount || 0;
        const stamina = userData.stamina !== undefined ? userData.stamina : 220;
        const goldElement = document.getElementById('goldCoinCountValue');
        const staminaElement = document.getElementById('userPhysicalStaminaValueValue');
        if (goldElement) goldElement.textContent = goldCount;
        if (staminaElement) staminaElement.textContent = stamina;
    }
}

/**
 * 保存用户游戏数据（同步到数据库）
 */
async function saveUserGameData(goldCount, stamina) {
    const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
    userData.goldCount = goldCount || 0;
    userData.stamina = stamina !== undefined ? stamina : 220;
    userData.lastUpdate = new Date().toISOString();
    // 如果体力恢复，更新恢复时间戳
    if (!userData.lastStaminaRecovery) {
        userData.lastStaminaRecovery = Date.now();
    }
    
    // 同步到数据库
    await saveUserGameDataToServer({
        goldCount: userData.goldCount,
        stamina: userData.stamina,
        staminaRecoveryTime: userData.lastStaminaRecovery
    });
    
    localStorage.setItem('userGameData', JSON.stringify(userData));
    await loadUserGameData(); // 更新显示
    // 更新恢复时间显示
    updateStaminaRecoveryTime();
}
