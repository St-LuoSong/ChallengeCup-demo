/**
 * 加载游戏主菜单背景图
 */
function loadGameMainMenuBackground() {
    const menuElement = document.getElementById('gameMainMenuMode');
    if (!menuElement) return;

    // 从localStorage获取背景图设置
    const backgroundImage = localStorage.getItem('gameMainMenuBackground');

    if (backgroundImage) {
        // 只设置 CSS 变量，不直接设置 backgroundImage，让 CSS 变量生效
        menuElement.style.setProperty('--bg-image', `url(${backgroundImage})`);
    } else {
        // 清除自定义背景，使用 CSS 中的默认值
        menuElement.style.removeProperty('--bg-image');
    }
}

/**
 * 设置游戏主菜单背景图
 * @param {string} imagePath - 背景图片路径
 */
function setGameMainMenuBackground(imagePath) {
    if (!imagePath) return;

    localStorage.setItem('gameMainMenuBackground', imagePath);
    const menuElement = document.getElementById('gameMainMenuMode');
    if (menuElement) {
        // 只设置 CSS 变量，让 CSS 中的 var(--bg-image) 生效
        menuElement.style.setProperty('--bg-image', `url(${imagePath})`);
    }
}


/**
 * 加载关卡列表 - 垂直布局版本（从数据库加载）
 */
async function loadGameLevels() {
    const levelContainer = document.getElementById('GameLevelContainer');
    if (!levelContainer) return;

    try {
        // 获取关卡数据（从数据库）
        const levelData = await getLevelList();

        // 清空容器
        levelContainer.innerHTML = '';

        // 创建关卡项
        levelData.forEach((level, index) => {
            createLevelItemVertical(level, index);
        });

        // 初始化滚动动画
        initLevelScrollAnimation();
    } catch (e) {
        console.error('加载关卡列表失败:', e);
    }
}

/**
 * 获取关卡列表（从数据库加载，实现数据独立性）
 * @returns {Array} 关卡列表
 */
async function getLevelList() {
    try {
        // 从数据库获取关卡进度
        const gameData = await fetchUserGameData();
        const levelProgress = gameData.levelProgress || {};
        
        // 获取当前选择的法律种类
        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        
        // 获取当前法律种类的配置
        const lawTypeConfig = lawTypes.find(lt => lt.id === currentLawType);
        if (!lawTypeConfig) {
            console.warn('未找到法律种类配置:', currentLawType);
            return [];
        }
        
        // 根据法律种类确定最大关卡数
        const maxLevels = lawTypeConfig.maxLevels || 3;
        
        // 生成关卡列表
        const levels = [];
        for (let i = 1; i <= maxLevels; i++) {
            const levelKey = `${currentLawType}_${i}`; // 使用法律种类+关卡ID作为唯一标识
            // 第一关默认解锁，其他关卡需要前一关完成才能解锁
            const prevLevelKey = i > 1 ? `${currentLawType}_${i - 1}` : null;
            const isUnlocked = i === 1 || (prevLevelKey && levelProgress[prevLevelKey]) || false;
            const isPassed = levelProgress[levelKey] || false;
            
            levels.push({
                id: i,
                name: `第${i}关`,
                description: '',
                unlocked: isUnlocked,
                passed: isPassed,
                lawType: currentLawType
            });
        }

        return levels;
    } catch (e) {
        console.error('获取关卡列表失败:', e);
        // 失败时使用localStorage
        const levelProgressKey = getLevelProgressDataKey();
        const levelProgress = (() => {
            const saved = localStorage.getItem(levelProgressKey);
            if (!window.isUserLoggedIn && saved === null) {
                // 游客模式：初始状态（空对象）
                return {};
            }
            return saved ? JSON.parse(saved) : {};
        })();
        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        const lawTypeConfig = lawTypes.find(lt => lt.id === currentLawType);
        if (!lawTypeConfig) return [];
        const maxLevels = lawTypeConfig.maxLevels || 3;
        const levels = [];
        for (let i = 1; i <= maxLevels; i++) {
            const levelKey = `${currentLawType}_${i}`;
            const prevLevelKey = i > 1 ? `${currentLawType}_${i - 1}` : null;
            const isUnlocked = i === 1 || (prevLevelKey && levelProgress[prevLevelKey]) || false;
            const isPassed = levelProgress[levelKey] || false;
            levels.push({
                id: i,
                name: `第${i}关`,
                description: '',
                unlocked: isUnlocked,
                passed: isPassed,
                lawType: currentLawType
            });
        }
        return levels;
    }
}

/**
 * 动态创建关卡项
 * @param {Object} levelData - 关卡数据对象
 * @param {number|string} levelData.id - 关卡ID
 * @param {string} levelData.name - 关卡名称
 * @param {string} levelData.icon - 关卡图标路径
 * @param {boolean} levelData.unlocked - 是否已解锁
 * @param {string} levelData.description - 关卡描述（可选）
 */
function createLevelItem(levelData) {
    const levelContainer = document.getElementById('GameLevelContainer');
    if (!levelContainer) {
        console.error('关卡容器不存在');
        return null;
    }

    const { id, name, icon = '/src/assets/Imgs/level-icon.png', unlocked = false, description = '' } = levelData;

    // 创建关卡项容器（适配新的HTML结构）
    const colDiv = document.createElement('div');
    colDiv.className = 'col-6 col-md-4 col-lg-3';

    const levelCard = document.createElement('div');
    levelCard.className = 'level-card text-center';

    // 创建按钮
    const button = document.createElement('button');
    button.className = `btn ${unlocked ? 'btn-outline-primary' : 'btn-outline-secondary'} w-100 level-btn`;
    button.setAttribute('data-level', id);
    if (!unlocked) {
        button.disabled = true;
    }

    // 创建图标容器
    const iconDiv = document.createElement('div');
    iconDiv.className = 'level-icon mb-2';

    const iconImg = document.createElement('img');
    iconImg.src = icon;
    iconImg.alt = '关卡图标';
    iconImg.width = 40;
    iconImg.height = 40;
    if (!unlocked) {
        iconImg.classList.add('opacity-50');
    }

    iconDiv.appendChild(iconImg);

    // 创建名称
    const nameDiv = document.createElement('div');
    nameDiv.className = 'level-name';
    nameDiv.textContent = name;

    button.appendChild(iconDiv);
    button.appendChild(nameDiv);

    // 如果有描述，添加描述
    if (description) {
        const descSmall = document.createElement('small');
        descSmall.className = 'text-muted';
        descSmall.textContent = description;
        button.appendChild(descSmall);
    }

    // 绑定点击事件
    button.setAttribute('data-bound', 'false');

    levelCard.appendChild(button);
    colDiv.appendChild(levelCard);
    levelContainer.appendChild(colDiv);

    // 重新绑定按钮事件
    bindLevelButtons();

    return colDiv;
}

/**
 * 批量更新关卡列表
 * @param {Array} levelsData - 关卡数据数组
 */
function updateLevels(levelsData) {
    if (!Array.isArray(levelsData)) {
        console.error('关卡数据必须是数组');
        return;
    }

    const levelContainer = document.getElementById('GameLevelContainer');
    if (!levelContainer) {
        console.error('关卡容器不存在');
        return;
    }

    // 清空现有关卡（可选，如果需要完全替换）
    // levelContainer.innerHTML = '';

    // 创建每个关卡
    levelsData.forEach(levelData => {
        // 检查是否已存在
        const existingButton = document.querySelector(`.level-btn[data-level="${levelData.id}"]`);
        if (!existingButton) {
            createLevelItem(levelData);
        } else {
            // 如果已存在，可以选择更新状态
            updateLevelStatus(levelData.id, levelData.unlocked);
        }
    });
}

/**
 * 更新关卡状态（解锁/锁定）
 * @param {number|string} levelId - 关卡ID
 * @param {boolean} unlocked - 是否解锁
 */
function updateLevelStatus(levelId, unlocked) {
    const button = document.querySelector(`.level-btn[data-level="${levelId}"]`);
    if (!button) return;

    if (unlocked) {
        button.classList.remove('btn-outline-secondary');
        button.classList.add('btn-outline-primary');
        button.disabled = false;
        const icon = button.querySelector('img');
        if (icon) {
            icon.classList.remove('opacity-50');
        }
    } else {
        button.classList.remove('btn-outline-primary');
        button.classList.add('btn-outline-secondary');
        button.disabled = true;
        const icon = button.querySelector('img');
        if (icon) {
            icon.classList.add('opacity-50');
        }
    }
}

/**
 * 开始关卡
 * @param {number|string} levelId - 关卡ID
 */
function startLevel(levelId) {
    console.log('开始关卡:', levelId);
    // 这里可以跳转到答题页面或开始对应关卡的题目
    // 例如：window.location.href = `/Page/GAME_Demo2_Page/game-demo2.html?level=${levelId}`;
    // 或者切换模式到知识问答并加载对应关卡题目
    alert(`开始第${levelId}关！功能开发中...`);
}



/**
 * 创建垂直布局的关卡项
 */
function createLevelItemVertical(levelData, index) {
    const levelContainer = document.getElementById('GameLevelContainer');
    if (!levelContainer) return null;

    const { id, name, description, unlocked, passed } = levelData;

    const levelItem = document.createElement('div');
    levelItem.className = 'level-item-vertical';
    levelItem.setAttribute('data-level', id);

    const levelCard = document.createElement('div');
    levelCard.className = 'level-card-vertical';

    // 图标容器 - 可点击
    const iconDiv = document.createElement('div');
    iconDiv.className = 'level-icon-vertical';
    iconDiv.style.cursor = unlocked ? 'pointer' : 'not-allowed';

    const iconImg = document.createElement('img');
    if (passed) {
        iconImg.src = '/src/pages/GAME_Demo1_Page/Utilities/gameoverdefault.png';
    } else {
        iconImg.src = '/src/pages/GAME_Demo1_Page/Utilities/gameleveldefault.png';
    }
    iconImg.alt = '关卡图标';

    if (!unlocked) {
        iconImg.style.opacity = '0.5';
        iconImg.style.filter = 'grayscale(100%)';
    }

    iconDiv.appendChild(iconImg);

    // 名称
    const nameDiv = document.createElement('div');
    nameDiv.className = 'level-name-vertical';
    nameDiv.textContent = name;

    // 描述
    const descDiv = document.createElement('div');
    descDiv.className = 'level-desc-vertical';
    descDiv.textContent = description;

    // 点击整个关卡项（包括图标）触发逻辑
    levelItem.addEventListener('click', () => {
        if (unlocked) {
            startLevel(id);
        }
    });

    levelCard.appendChild(iconDiv);
    levelCard.appendChild(nameDiv);
    levelCard.appendChild(descDiv);
    levelItem.appendChild(levelCard);
    levelContainer.appendChild(levelItem);

    // 初始动画
    setTimeout(() => {
        levelItem.classList.add('fade-in');
    }, index * 100);

    return levelItem;
}

/**
 * 初始化关卡滚动动画
 */
function initLevelScrollAnimation() {
    const container = document.getElementById('levelScrollContainer');
    if (!container) return;

    let lastScrollTop = 0;

    container.addEventListener('scroll', () => {
        const scrollTop = container.scrollTop;
        const items = container.querySelectorAll('.level-item-vertical');

        items.forEach(item => {
            const itemTop = item.offsetTop - container.scrollTop;
            const itemHeight = item.offsetHeight;
            const containerHeight = container.clientHeight;

            // 判断是否在可见区域
            if (itemTop + itemHeight > 0 && itemTop < containerHeight) {
                item.classList.remove('fade-out');
                item.classList.add('fade-in');
            } else {
                item.classList.remove('fade-in');
                item.classList.add('fade-out');
            }
        });

        lastScrollTop = scrollTop;
    });
}


// 将函数暴露到全局作用域
window.closeBuyStaminaModal = closeBuyStaminaModal;
window.confirmBuyStamina = confirmBuyStamina;

/**
 * 开始关卡（消耗体力并跳转，同步到数据库）
 */
async function startLevel(levelId) {
    try {
        const gameData = await fetchUserGameData();
        let stamina = gameData.stamina !== undefined ? gameData.stamina : 220;

        if (stamina < 10) {
            alert('体力不足！需要10点体力才能开始关卡。');
            return;
        }

        stamina -= 10;
        await saveUserGameData(gameData.currentGold || 0, stamina);

        localStorage.setItem('currentLevelId', levelId);

        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        localStorage.setItem('currentLawType', currentLawType);

        localStorage.setItem('levelReturnPath', '/src/pages/GAME_Demo1_Page/GameMainMenu.html');

        console.log('开始关卡:', levelId, '法律种类:', currentLawType);

        window.location.href = `/src/pages/GAME_LEVEL_Page/gamelevel.html?level=${levelId}&lawType=${currentLawType}`;
    } catch (e) {
        console.error('开始关卡失败:', e);
        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        let stamina = userData.stamina !== undefined ? userData.stamina : 220;
        if (stamina < 10) {
            alert('体力不足！需要10点体力才能开始关卡。');
            return;
        }
        stamina -= 10;
        userData.stamina = stamina;
        userData.lastStaminaRecovery = Date.now();
        localStorage.setItem('userGameData', JSON.stringify(userData));
        localStorage.setItem('currentLevelId', levelId);
        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        localStorage.setItem('currentLawType', currentLawType);
        localStorage.setItem('levelReturnPath', '/src/pages/GAME_Demo1_Page/GameMainMenu.html');
        window.location.href = `/src/pages/GAME_LEVEL_Page/gamelevel.html?level=${levelId}&lawType=${currentLawType}`;
    }
}

/**
 * 完成关卡（同步到数据库）
 */
async function completeLevel(levelId) {
    try {
        // 从数据库获取关卡进度
        const gameData = await fetchUserGameData();
        const levelProgress = gameData.levelProgress || {};
        
        // 获取当前选择的法律种类
        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        const levelKey = `${currentLawType}_${levelId}`;
        
        levelProgress[levelKey] = true;

        // 解锁下一关（同一法律种类）
        const lawTypeConfig = lawTypes.find(lt => lt.id === currentLawType);
        if (lawTypeConfig && levelId < lawTypeConfig.maxLevels) {
            const nextLevelKey = `${currentLawType}_${levelId + 1}`;
            levelProgress[nextLevelKey] = true; // 标记下一关为已解锁
        }

        // 同步到数据库
        await saveUserGameDataToServer({
            levelProgress: levelProgress
        });

        // 更新localStorage作为缓存
        const levelProgressKey = getLevelProgressDataKey();
        if (!window.isUserLoggedIn) {
            // 游客模式：不保存关卡进度（保持初始状态）
        } else {
            localStorage.setItem(levelProgressKey, JSON.stringify(levelProgress));
        }

        // 重新加载关卡列表
        loadGameLevels();
    } catch (e) {
        console.error('完成关卡失败:', e);
        // 失败时也更新localStorage
        const levelProgressKey = getLevelProgressDataKey();
        const levelProgress = (() => {
            const saved = localStorage.getItem(levelProgressKey);
            if (!window.isUserLoggedIn && saved === null) {
                // 游客模式：初始状态（空对象）
                return {};
            }
            return saved ? JSON.parse(saved) : {};
        })();
        const currentLawType = localStorage.getItem('currentLawType') || 'all';
        const levelKey = `${currentLawType}_${levelId}`;
        levelProgress[levelKey] = true;
        localStorage.setItem('gameLevelProgress', JSON.stringify(levelProgress));
        loadGameLevels();
    }
}