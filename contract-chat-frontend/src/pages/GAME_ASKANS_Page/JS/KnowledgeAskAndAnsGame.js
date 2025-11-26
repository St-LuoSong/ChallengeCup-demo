/* =============================================================================
   知识问答页面脚本
   负责加载题库、处理答题流程、同步用户数据以及错题集管理
   ============================================================================= */

// =============================================================================
// 用户数据管理模块（实现数据独立性）
// =============================================================================

// 当前用户ID（从服务器获取）
// 使用 window 对象存储，避免与其他文件重复声明冲突
if (typeof window.currentUserId === 'undefined') {
    window.currentUserId = null;
}
if (typeof window.isUserLoggedIn === 'undefined') {
    window.isUserLoggedIn = false;
}

// 创建局部引用，方便在函数中使用（但实际值存储在 window 对象上）
let currentUserId = window.currentUserId;
let isUserLoggedIn = window.isUserLoggedIn;

/**
 * 获取当前用户信息
 */
async function getCurrentUser() {
    try {
        const resp = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include'
        });
        if (!resp.ok) return null;
        const user = await resp.json();
        window.currentUserId = user.id;
        window.isUserLoggedIn = true;
        currentUserId = window.currentUserId;
        isUserLoggedIn = window.isUserLoggedIn;
        return user;
    } catch (e) {
        console.warn('获取用户信息失败:', e);
        window.isUserLoggedIn = false;
        window.currentUserId = null;
        isUserLoggedIn = false;
        currentUserId = null;
        return null;
    }
}

/**
 * 获取用户游戏数据（从数据库）
 */
/**
 * 获取用户游戏数据键（用于知识问答每日金币）
 */
function getQuizDailyGoldDataKey() {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_quizDailyGold`;
    }
    // 游客模式：使用临时session存储
    return `guest_quizDailyGold`;
}

async function fetchUserGameData() {
    if (!isUserLoggedIn) {
        // 未登录时使用localStorage作为fallback
        const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        const quizDailyGoldKey = getQuizDailyGoldDataKey();
        // 游客模式：知识问答每日金币初始状态
        const quizDailyGold = localStorage.getItem(quizDailyGoldKey);
        return {
            currentGold: localData.goldCount || 0,
            stamina: localData.stamina !== undefined ? localData.stamina : 220,
            levelProgress: (() => {
                // 关卡进度数据在MainLeagle.js中已实现数据独立性
                // 这里保持兼容性，但实际应该通过fetchUserGameData获取
                return JSON.parse(localStorage.getItem('gameLevelProgress') || '{}');
            })(),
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
                // 关卡进度数据在MainLeagle.js中已实现数据独立性
                // 这里保持兼容性，但实际应该通过fetchUserGameData获取
                return JSON.parse(localStorage.getItem('gameLevelProgress') || '{}');
            })(),
            quizDailyGold: JSON.parse(localStorage.getItem('quizDailyGold') || '{}')
        };
    }
}

/**
 * 保存用户游戏数据（同步到数据库）
 */
async function saveUserGameDataToServer(data) {
    if (!isUserLoggedIn) {
        // 未登录时保存到localStorage
        if (data.goldCount !== undefined) {
            const localData = JSON.parse(localStorage.getItem('userGameData') || '{}');
            localData.goldCount = data.goldCount;
            localData.stamina = data.stamina !== undefined ? data.stamina : localData.stamina;
            localStorage.setItem('userGameData', JSON.stringify(localData));
        }
        if (data.levelProgress !== undefined) {
            // 关卡进度数据在MainLeagle.js中已实现数据独立性
            // 这里保持兼容性，但实际应该通过saveUserGameDataToServer保存
            localStorage.setItem('gameLevelProgress', JSON.stringify(data.levelProgress));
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
            // 关卡进度数据在MainLeagle.js中已实现数据独立性
            // 这里保持兼容性，但实际应该通过saveUserGameDataToServer保存
            localStorage.setItem('gameLevelProgress', JSON.stringify(data.levelProgress));
        }
        if (data.quizDailyGold !== undefined) {
            const quizDailyGoldKey = getQuizDailyGoldDataKey();
            localStorage.setItem(quizDailyGoldKey, JSON.stringify(data.quizDailyGold));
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
            // 关卡进度数据在MainLeagle.js中已实现数据独立性
            // 这里保持兼容性，但实际应该通过saveUserGameDataToServer保存
            localStorage.setItem('gameLevelProgress', JSON.stringify(data.levelProgress));
        }
        if (data.quizDailyGold !== undefined) {
            const quizDailyGoldKey = getQuizDailyGoldDataKey();
            if (!window.isUserLoggedIn) {
                // 游客模式：不保存知识问答每日金币（保持初始状态）
            } else {
                localStorage.setItem(quizDailyGoldKey, JSON.stringify(data.quizDailyGold));
            }
        }
    }
}

// =============================================================================
// 游戏逻辑模块
// =============================================================================

const QUIZ_MODE = 'quiz';

let currentQuestionIndex = 0;
let score = 0;
let totalQuestions = 0;
let gameQuestions = [];
let answered = false;
let gameHistory = [];
let userId = generateUserId();
let userAnswers = [];
let questionResults = [];
let wrongSet = [];
let gameEnded = false;
let wrongDetailModalInstance = null;
let questionBankCache = null;

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('welcomeScreen')) return;
    initializeKnowledgeGame().catch(err => {
        console.error('初始化知识问答失败:', err);
    });
});

async function initializeKnowledgeGame() {
    try {
        await getCurrentUser();
    } catch (err) {
        console.warn('获取当前用户信息失败，使用本地数据:', err);
    }

    loadGameHistory();
    await updateDailyGoldDisplay();

    try {
        questionBankCache = await loadQuestionBank();
    } catch (error) {
        console.error('加载远程题库失败，使用默认题库:', error);
        questionBankCache = defaultQuestionBank;
    }

    if (!questionBankCache || !Array.isArray(questionBankCache[QUIZ_MODE])) {
        questionBankCache = { [QUIZ_MODE]: [...defaultQuestionBank[QUIZ_MODE]] };
    }

    window.questionBank = questionBankCache;

    updateScoreDisplay();
    showWelcomeScreen();
    showGameHistorySummary();
    loadWrongSet();
    updateLearningStats();
}

/**
 * 获取用户游戏历史数据键
 */
function getGameHistoryDataKey() {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_legalGameHistory`;
    }
    // 游客模式：使用临时session存储
    return `guest_legalGameHistory`;
}

function loadGameHistory() {
    const key = getGameHistoryDataKey();
    const savedHistory = localStorage.getItem(key);
    if (!window.isUserLoggedIn && savedHistory === null) {
        // 游客模式：初始状态（空数组）
        gameHistory = [];
        return;
    }
    if (savedHistory) {
        try {
            gameHistory = JSON.parse(savedHistory);
        } catch (error) {
            console.warn('解析历史记录失败，重置为空:', error);
            gameHistory = [];
        }
    }
}

function showHistoryDetails() {
    const historyDetails = document.getElementById('historyDetails');
    const historyList = document.getElementById('historyList');

    if (!historyDetails || !historyList) return;

    const shouldShow = historyDetails.style.display === 'none';
    historyDetails.style.display = shouldShow ? 'block' : 'none';
    if (!shouldShow) return;

    historyList.innerHTML = '';
    if (gameHistory.length === 0) {
        historyList.innerHTML = '<p class="text-center">暂无游戏记录</p>';
        return;
    }

    const table = document.createElement('table');
    table.className = 'table table-striped table-hover';

    const thead = document.createElement('thead');
    thead.innerHTML = `
        <tr>
            <th>游戏模式</th>
            <th>得分</th>
            <th>总题数</th>
            <th>正确率</th>
            <th>日期</th>
            <th>操作</th>
        </tr>
    `;
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const sortedHistory = [...gameHistory].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const displayHistory = sortedHistory.slice(0, 10);

    displayHistory.forEach(record => {
        const row = document.createElement('tr');
        const modeNames = { quiz: '知识问答' };
        
        // 安全处理日期
        let formattedDate = '未知';
        try {
            if (record.timestamp) {
                const date = new Date(record.timestamp);
                if (!isNaN(date.getTime())) {
                    formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
                }
            }
        } catch (e) {
            console.warn('日期格式化失败:', e);
        }

        row.innerHTML = `
            <td>${modeNames[record.mode] || record.mode || '未知'}</td>
            <td>${record.score !== undefined ? record.score : 0}</td>
            <td>${record.totalQuestions !== undefined ? record.totalQuestions : 0}</td>
            <td>${record.accuracy !== undefined ? record.accuracy : 0}%</td>
            <td>${formattedDate}</td>
            <td><button class="btn btn-sm btn-outline-danger" data-id="${record.id || record.timestamp || ''}">删除</button></td>
        `;

        const delBtn = row.querySelector('button[data-id]');
        if (delBtn) {
            delBtn.addEventListener('click', () => deleteHistoryRecord(delBtn.getAttribute('data-id')));
        }

        tbody.appendChild(row);
    });

    table.appendChild(tbody);
    historyList.appendChild(table);

    const clearButton = document.createElement('button');
    clearButton.className = 'btn btn-sm btn-outline-danger mt-2';
    clearButton.textContent = '清除历史记录';
    clearButton.onclick = clearGameHistory;
    historyList.appendChild(clearButton);
}

function deleteHistoryRecord(id) {
    gameHistory = gameHistory.filter(record => (record.id || record.timestamp) !== id);
    saveGameHistory();
    showHistoryDetails();
    showGameHistorySummary();
}

function clearGameHistory() {
    if (!confirm('确定要清除所有游戏历史记录吗？此操作不可恢复。')) return;
    gameHistory = [];
    const key = getGameHistoryDataKey();
    localStorage.removeItem(key);
    showHistoryDetails();
    showGameHistorySummary();
}

function saveGameHistory() {
    const key = getGameHistoryDataKey();
    if (!window.isUserLoggedIn) {
        // 游客模式：不保存历史记录（保持初始状态）
        return;
    }
    localStorage.setItem(key, JSON.stringify(gameHistory));
}

/**
 * 获取用户ID数据键
 */
function getUserIdDataKey() {
    if (window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_legalGameUserId`;
    }
    // 游客模式：使用临时session存储
    return `guest_legalGameUserId`;
}

function generateUserId() {
    if (window.isUserLoggedIn && window.currentUserId) {
        // 已登录用户使用服务器返回的用户ID
        return window.currentUserId;
    }
    // 游客模式：生成临时ID
    const key = getUserIdDataKey();
    const savedUserId = localStorage.getItem(key);
    if (savedUserId) {
        return savedUserId;
    }
    const newUserId = 'guest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem(key, newUserId);
    return newUserId;
}

function recordGameResult(mode, scoreValue, totalCount) {
    const gameResult = {
        userId: userId,
        mode: mode,
        score: scoreValue,
        totalQuestions: totalCount,
        accuracy: totalCount > 0 ? Math.round((scoreValue / totalCount) * 100) : 0,
        timestamp: new Date().toISOString(),
        id: 'rec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6)
    };

    gameHistory.push(gameResult);
    saveGameHistory();
}

function sendResultToServer(result) {
    fetch('/api/game-results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result)
    })
        .then(response => response.json())
        .then(data => console.log('知识问答结果已上传:', data))
        .catch(error => console.error('上传知识问答结果失败:', error));
}

async function loadQuestionBank() {
    try {
        const response = await fetch('/api/question-bank.json');
        if (response.ok) {
            const data = await response.json();
            if (data && Array.isArray(data[QUIZ_MODE])) {
                return data;
            }
        }
        console.log('远程题库无效，使用默认题库');
        return defaultQuestionBank;
    } catch (error) {
        console.log('加载题库出错，使用默认题库', error);
        return defaultQuestionBank;
    }
}

const defaultQuestionBank = {
    quiz: [
        {
            question: '根据《合同法》，下列哪种情况下合同无效？',
            options: [
                '合同当事人为限制民事行为能力人',
                '一方以欺诈手段订立合同',
                '合同标的物价格过高',
                '合同未经公证'
            ],
            correct: 1,
            explanation: '根据《合同法》第52条，一方以欺诈、胁迫的手段订立合同，损害国家利益的，合同无效。'
        },
        {
            question: '劳动合同的试用期最长不得超过多少个月？',
            options: ['3个月', '6个月', '12个月', '24个月'],
            correct: 1,
            explanation: '根据《劳动合同法》第19条，劳动合同期限一年以上不满三年的，试用期不得超过二个月；三年以上固定期限和无固定期限的劳动合同，试用期不得超过六个月。'
        },
        {
            question: '消费者权益保护法规定的"三包"服务是指什么？',
            options: [
                '包修、包换、包退',
                '包装、包运、包销',
                '包质、包量、包时',
                '包教、包会、包用'
            ],
            correct: 0,
            explanation: '消费者权益保护法规定的"三包"是指包修、包换、包退。'
        },
        {
            question: '根据《物权法》，不动产物权的设立、变更、转让和消灭，应当如何处理？',
            options: [
                '口头约定即可',
                '签订书面合同即可',
                '经登记发生效力',
                '经公证发生效力'
            ],
            correct: 2,
            explanation: '根据《物权法》第9条，不动产物权的设立、变更、转让和消灭，经依法登记，发生效力。'
        },
        {
            question: '刑法规定的完全刑事责任年龄是多少岁？',
            options: ['14周岁', '16周岁', '18周岁', '20周岁'],
            correct: 1,
            explanation: '根据《刑法》第17条，已满十六周岁的人犯罪，应当负刑事责任。'
        }
    ]
};

function showGameHistorySummary() {
    if (!gameHistory.length) return;

    const welcomeScreen = document.getElementById('welcomeScreen');
    if (!welcomeScreen) return;

    let totalCorrect = 0;
    let totalQuestionCount = 0;
    gameHistory.forEach(record => {
        totalCorrect += record.score;
        totalQuestionCount += record.totalQuestions;
    });

    const overallAccuracy = totalQuestionCount > 0 ? Math.round((totalCorrect / totalQuestionCount) * 100) : 0;
    const historySummary = document.createElement('div');
    historySummary.className = 'history-summary mt-4';
    historySummary.innerHTML = `
        <h5>您的游戏记录</h5>
        <p>已完成游戏: ${gameHistory.length} 次</p>
        <p>总体正确率: ${overallAccuracy}%</p>
    `;

    const existingSummary = welcomeScreen.querySelector('.history-summary');
    if (existingSummary) existingSummary.remove();
    welcomeScreen.appendChild(historySummary);
}

// 更新学习统计数据
function updateLearningStats() {
    // 计算累计答题数
    let totalQuestions = 0;
    gameHistory.forEach(record => {
        totalQuestions += record.totalQuestions || 0;
    });
    
    // 计算平均正确率
    let totalCorrect = 0;
    let totalAnswered = 0;
    gameHistory.forEach(record => {
        totalCorrect += record.score || 0;
        totalAnswered += record.totalQuestions || 0;
    });
    const averageAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    
    // 计算最佳成绩
    let bestScore = 0;
    gameHistory.forEach(record => {
        const accuracy = record.totalQuestions > 0 ? Math.round((record.score / record.totalQuestions) * 100) : 0;
        if (accuracy > bestScore) {
            bestScore = accuracy;
        }
    });
    
    // 计算连续学习天数
    const consecutiveDays = calculateConsecutiveDays();
    
    // 更新DOM
    const totalQuestionsEl = document.getElementById('totalQuestionsCount');
    const averageAccuracyEl = document.getElementById('averageAccuracy');
    const consecutiveDaysEl = document.getElementById('consecutiveDays');
    const bestScoreEl = document.getElementById('bestScore');
    const motivationalTextEl = document.getElementById('motivationalText');
    
    if (totalQuestionsEl) totalQuestionsEl.textContent = totalQuestions;
    if (averageAccuracyEl) averageAccuracyEl.textContent = `${averageAccuracy}%`;
    if (consecutiveDaysEl) consecutiveDaysEl.textContent = consecutiveDays;
    if (bestScoreEl) bestScoreEl.textContent = `${bestScore}%`;
    
    // 更新激励性文字
    if (motivationalTextEl) {
        const quotes = [
            '每一次练习都是向法律达人迈进的一步！',
            '知识在于积累，坚持就是胜利！',
            '法律学习没有捷径，只有不断练习！',
            '今天的努力，是明天成功的基石！',
            '掌握法律知识，成为更好的自己！',
            '每一道题都是成长的机会！',
            '持续学习，成就法律梦想！'
        ];
        const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
        motivationalTextEl.textContent = randomQuote;
    }
}

// 计算连续学习天数
function calculateConsecutiveDays() {
    if (!gameHistory || gameHistory.length === 0) return 0;
    
    // 按日期排序
    const sortedHistory = [...gameHistory].sort((a, b) => {
        return new Date(b.timestamp) - new Date(a.timestamp);
    });
    
    let consecutiveDays = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // 检查今天是否有记录
    const todayStr = today.toDateString();
    const hasToday = sortedHistory.some(record => {
        const recordDate = new Date(record.timestamp);
        recordDate.setHours(0, 0, 0, 0);
        return recordDate.toDateString() === todayStr;
    });
    
    if (!hasToday) {
        // 如果今天没有记录，检查昨天
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toDateString();
        const hasYesterday = sortedHistory.some(record => {
            const recordDate = new Date(record.timestamp);
            recordDate.setHours(0, 0, 0, 0);
            return recordDate.toDateString() === yesterdayStr;
        });
        if (!hasYesterday) return 0;
        consecutiveDays = 1;
        today.setDate(today.getDate() - 1);
    } else {
        consecutiveDays = 1;
    }
    
    // 继续检查之前的日期
    let checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - 1);
    
    while (true) {
        const checkDateStr = checkDate.toDateString();
        const hasRecord = sortedHistory.some(record => {
            const recordDate = new Date(record.timestamp);
            recordDate.setHours(0, 0, 0, 0);
            return recordDate.toDateString() === checkDateStr;
        });
        
        if (hasRecord) {
            consecutiveDays++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }
    
    return consecutiveDays;
}

function resetGameState() {
    currentQuestionIndex = 0;
    score = 0;
    answered = false;
    gameQuestions = [];
    userAnswers = [];
    questionResults = [];
    gameEnded = false;
}

function showWelcomeScreen() {
    const welcome = document.getElementById('welcomeScreen');
    const questionArea = document.getElementById('questionArea');
    const gameOver = document.getElementById('gameOverScreen');
    const statsCard = document.getElementById('learningStatsCard');
    const mainCard = document.querySelector('.knowledge-main-card');
    const sideCardsColumn = document.getElementById('sideCardsColumn');
    const answerCardColumn = document.getElementById('answerCardColumn');

    if (welcome) {
        welcome.style.display = 'block';
        welcome.classList.remove('hero-hidden');
    }
    if (questionArea) {
        questionArea.style.display = 'none';
        questionArea.classList.remove('active');
    }
    if (gameOver) {
        gameOver.style.display = 'none';
    }
    if (statsCard) {
        statsCard.style.display = 'block';
        updateLearningStats();
    }
    // 隐藏主卡片，避免显示空白区域
    if (mainCard) {
        mainCard.style.display = 'none';
    }
    
    // 显示右侧列（作答小贴士/错题本/学习进度）
    if (sideCardsColumn) sideCardsColumn.style.display = 'block';
    
    // 隐藏答题卡列
    if (answerCardColumn) answerCardColumn.style.display = 'none';
}

async function startGame() {
    // 获取当前模式的题目
    if (!window.questionBank || !window.questionBank[QUIZ_MODE]) {
        console.warn('题库未加载，尝试重新加载...');
        await initializeKnowledgeGame();
        if (!window.questionBank || !window.questionBank[QUIZ_MODE]) {
            alert('题库加载失败，请刷新页面重试。');
            return;
        }
    }
    
    gameQuestions = [...window.questionBank[QUIZ_MODE]];
    totalQuestions = gameQuestions.length;

    // 如果题目太少，显示提示
    if (totalQuestions < 3) {
        alert('当前模式题目太少，请选择其他模式或联系管理员添加更多题目。');
        return;
    }

    // 打乱题目顺序
    shuffleArray(gameQuestions);

    let gameQuantity = 30;

    // 限制题目数量，避免游戏时间过长
    if (gameQuestions.length > gameQuantity) {
        gameQuestions = gameQuestions.slice(0, gameQuantity);
        totalQuestions = gameQuantity;
    }

    // 重置游戏状态
    currentQuestionIndex = 0;
    score = 0;
    answered = false;
    gameEnded = false;

    // 更新显示
    // 初始化答题状态与侧边答题卡
    userAnswers = new Array(totalQuestions).fill(null);
    questionResults = new Array(totalQuestions).fill(false);
    buildAnswerCard();
    // 隐藏统计卡片
    const statsCard = document.getElementById('learningStatsCard');
    if (statsCard) statsCard.style.display = 'none';

    // 隐藏右侧列（作答小贴士/错题本/学习进度）
    const sideCardsColumn = document.getElementById('sideCardsColumn');
    if (sideCardsColumn) sideCardsColumn.style.display = 'none';

    // 显示答题卡列
    const answerCardColumn = document.getElementById('answerCardColumn');
    if (answerCardColumn) answerCardColumn.style.display = 'block';

    // 显示主卡片
    const mainCard = document.querySelector('.knowledge-main-card');
    if (mainCard) {
        mainCard.style.display = 'block';
    }

    // 显示导航按钮
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const viewWrongBtn = document.getElementById('viewWrongBtn');
    if (prevBtn) prevBtn.style.display = 'inline-block';
    if (nextBtn) nextBtn.style.display = 'inline-block';
    if (viewWrongBtn) viewWrongBtn.style.display = 'none';
    showQuestion();
}

function showQuestion() {
    if (!gameQuestions.length) return;

    if (currentQuestionIndex >= gameQuestions.length) {
        currentQuestionIndex = gameQuestions.length - 1;
    }
    if (currentQuestionIndex < 0) {
        currentQuestionIndex = 0;
    }

    const question = gameQuestions[currentQuestionIndex];

    const welcome = document.getElementById('welcomeScreen');
    const questionArea = document.getElementById('questionArea');
    const gameOver = document.getElementById('gameOverScreen');

    if (welcome) {
        welcome.style.display = 'none';
        welcome.classList.add('hero-hidden');
    }
    if (questionArea) {
        questionArea.style.display = 'block';
        questionArea.classList.add('active');
    }
    if (gameOver) {
        gameOver.style.display = 'none';
    }

    const questionText = document.getElementById('questionText');
    if (questionText) {
        questionText.textContent = `第 ${currentQuestionIndex + 1} 题：${question.question}`;
    }

    const optionsArea = document.getElementById('optionsArea');
    if (optionsArea) {
        optionsArea.innerHTML = '';
        question.options.forEach((option, index) => {
            const button = document.createElement('button');
            button.className = 'btn option-btn';
            button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;
            button.onclick = () => selectOption(index);
            optionsArea.appendChild(button);
        });
    }

    answered = false;

    const nextBtn = document.getElementById('nextBtn');
    const prevBtn = document.getElementById('prevBtn');
    if (nextBtn) nextBtn.style.display = 'inline-block';
    if (prevBtn) prevBtn.style.display = 'inline-block';

    highlightAnswerCard(currentQuestionIndex);
    updateFinalSubmitState();
}

function selectOption(selectedIndex) {
    if (gameEnded || answered) return;

    answered = true;
    const question = gameQuestions[currentQuestionIndex];
    const options = document.querySelectorAll('.option-btn');

    options.forEach(btn => {
        btn.disabled = true;
    });

    userAnswers[currentQuestionIndex] = selectedIndex;
    const isCorrect = selectedIndex === question.correct;
    questionResults[currentQuestionIndex] = isCorrect;
    if (isCorrect) score++;

    updateAnswerCardSquare(currentQuestionIndex, selectedIndex);
    updateFinalSubmitState();
}

function nextQuestion() {
    if (!gameQuestions.length) return;
    if (currentQuestionIndex < totalQuestions - 1) {
        currentQuestionIndex++;
    }
    showQuestion();
}

function prevQuestion() {
    if (!gameQuestions.length) return;
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        showQuestion();
    }
}

function showGameOver() {
    const welcome = document.getElementById('welcomeScreen');
    const questionArea = document.getElementById('questionArea');

    if (welcome) welcome.style.display = 'none';
    if (questionArea) questionArea.style.display = 'block';

    gameEnded = true;

    const accuracy = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

    finalizeAnswerCardAndWrongSet();
    recordGameResult(QUIZ_MODE, score, totalQuestions);
    awardQuizGold(accuracy);

    // 显示查看错题按钮
    const viewWrongBtn = document.getElementById('viewWrongBtn');
    if (viewWrongBtn) {
        viewWrongBtn.style.display = 'inline-block';
    }

    // 显示查看总结按钮
    const viewSummaryBtn = document.getElementById('viewSummaryBtn');
    if (viewSummaryBtn) {
        viewSummaryBtn.style.display = 'block';
    }

    // 隐藏提交按钮，显示其他按钮
    const submitBtn = document.getElementById('finalSubmitBtn');
    if (submitBtn) submitBtn.disabled = true;
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    if (prevBtn) prevBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';
    
    // 自动弹出挑战总结弹窗
    setTimeout(() => {
        showGameSummaryModal();
    }, 500);
}

async function awardQuizGold(accuracy) {
    try {
        const gameData = await fetchUserGameData();
        const dailyGoldRecord = gameData.quizDailyGold || {};
        const today = new Date().toDateString();

        if (dailyGoldRecord.date === today && dailyGoldRecord.count >= 5) {
            await updateDailyGoldDisplay();
            return;
        }

        if (dailyGoldRecord.date !== today) {
            dailyGoldRecord.date = today;
            dailyGoldRecord.count = 0;
        }

        const goldAmount = Math.ceil(200 * (accuracy / 100));
        dailyGoldRecord.count++;

        const goldCount = (gameData.currentGold || 0) + goldAmount;

        await saveUserGameDataToServer({
            goldCount: goldCount,
            quizDailyGold: dailyGoldRecord
        });

        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        userData.goldCount = goldCount;
        localStorage.setItem('userGameData', JSON.stringify(userData));
        const quizDailyGoldKey = getQuizDailyGoldDataKey();
        if (!window.isUserLoggedIn) {
            // 游客模式：不保存知识问答每日金币（保持初始状态）
        } else {
            localStorage.setItem(quizDailyGoldKey, JSON.stringify(dailyGoldRecord));
        }

        updateDailyGoldDisplay();
    } catch (error) {
        console.error('奖励金币失败，使用本地存储回退:', error);

        const today = new Date().toDateString();
        const quizDailyGoldKey = getQuizDailyGoldDataKey();
        const dailyGoldRecord = JSON.parse(localStorage.getItem(quizDailyGoldKey) || '{}');
        if (!window.isUserLoggedIn) {
            // 游客模式：不保存知识问答每日金币（保持初始状态）
            return;
        }
        if (dailyGoldRecord.date !== today) {
            dailyGoldRecord.date = today;
            dailyGoldRecord.count = 0;
        }
        if (dailyGoldRecord.count >= 5) return;

        const goldAmount = Math.ceil(200 * (accuracy / 100));
        dailyGoldRecord.count++;

        localStorage.setItem(quizDailyGoldKey, JSON.stringify(dailyGoldRecord));

        const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
        const goldCount = (userData.goldCount || 0) + goldAmount;
        userData.goldCount = goldCount;
        localStorage.setItem('userGameData', JSON.stringify(userData));

        updateDailyGoldDisplay();
    }
}

async function updateDailyGoldDisplay() {
    try {
        const gameData = await fetchUserGameData();
        const dailyGoldRecord = gameData.quizDailyGold || {};
        const today = new Date().toDateString();
        const count = dailyGoldRecord.date === today ? dailyGoldRecord.count : 0;

        const dailyGoldCounts = document.getElementById('dailyGoldCounts');
        if (dailyGoldCounts) {
            dailyGoldCounts.textContent = `${count}/5`;
        }
        return;
    } catch (error) {
        console.error('从服务器获取每日金币失败，回退本地数据:', error);
    }

    const today = new Date().toDateString();
    const quizDailyGoldKey = getQuizDailyGoldDataKey();
    const dailyGoldRecord = JSON.parse(localStorage.getItem(quizDailyGoldKey) || '{}');
    const count = dailyGoldRecord.date === today ? dailyGoldRecord.count : 0;
    const dailyGoldCounts = document.getElementById('dailyGoldCounts');
    if (dailyGoldCounts) {
        dailyGoldCounts.textContent = `${count}/5`;
    }
}

function restartGame() {
    resetGameState();
    showWelcomeScreen();

    const panel = document.getElementById('answerCardPanel');
    if (panel) panel.style.display = 'none';

    // 隐藏侧边答题卡按钮
    const sideToggleBtn = document.getElementById('toggleAnswerCardSideBtn');
    if (sideToggleBtn) sideToggleBtn.style.display = 'none';

    // 隐藏查看错题按钮
    const viewWrongBtn = document.getElementById('viewWrongBtn');
    if (viewWrongBtn) viewWrongBtn.style.display = 'none';

    // 隐藏查看总结按钮
    const viewSummaryBtn = document.getElementById('viewSummaryBtn');
    if (viewSummaryBtn) viewSummaryBtn.style.display = 'none';

    // 重置按钮显示
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    if (prevBtn) prevBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';

    updateFinalSubmitState();
}

function updateScoreDisplay() {
    // 当前版本取消实时分数展示，占位函数保持兼容
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

function buildAnswerCard() {
    const panel = document.getElementById('answerCardPanel');
    const grid = document.getElementById('answerCardGrid');
    const toggleBtn = document.getElementById('toggleAnswerCardBtn');
    const sideToggleBtn = document.getElementById('toggleAnswerCardSideBtn');

    if (!panel || !grid) return;

    panel.style.display = 'block';
    grid.innerHTML = '';

    for (let i = 0; i < totalQuestions; i++) {
        const sq = document.createElement('div');
        sq.className = 'answer-square blank';
        sq.setAttribute('data-index', i);
        sq.textContent = i + 1;
        sq.addEventListener('click', () => {
            currentQuestionIndex = i;
            showQuestion();
        });
        grid.appendChild(sq);
    }

    // 侧边按钮逻辑
    if (sideToggleBtn) {
        sideToggleBtn.onclick = () => {
            const isHidden = panel.style.display === 'none';
            panel.style.display = isHidden ? 'block' : 'none';
            sideToggleBtn.classList.toggle('active', !isHidden);
        };
    }

    if (toggleBtn) {
        toggleBtn.onclick = () => {
            const isHidden = panel.style.display === 'none';
            panel.style.display = isHidden ? 'block' : 'none';
            toggleBtn.textContent = isHidden ? '隐藏' : '显示';
            if (sideToggleBtn) {
                sideToggleBtn.classList.toggle('active', !isHidden);
            }
        };
    }

    const wrongPanel = document.getElementById('wrongQuestionsPanel');
    if (wrongPanel) wrongPanel.innerHTML = '';
}

function highlightAnswerCard(index) {
    const squares = document.querySelectorAll('.answer-square');
    squares.forEach(sq => sq.classList.remove('selected'));
    const current = document.querySelector(`.answer-square[data-index="${index}"]`);
    if (current) current.classList.add('selected');
}

function updateAnswerCardSquare(index, selectedIndex) {
    const sq = document.querySelector(`.answer-square[data-index="${index}"]`);
    if (!sq) return;
    sq.classList.remove('blank');
    sq.textContent = String.fromCharCode(65 + selectedIndex);
    sq.classList.remove('correct', 'incorrect');
}

function finalizeAnswerCardAndWrongSet() {
    const squares = document.querySelectorAll('.answer-square');
    if (!squares.length) return;

    squares.forEach((sq, i) => {
        const question = gameQuestions[i];
        const userIndex = userAnswers[i];
        const isCorrect = userIndex !== null && userIndex === question.correct;

        sq.classList.remove('selected', 'blank');
        if (userIndex === null) {
            sq.classList.add('incorrect');
        } else if (isCorrect) {
            sq.classList.add('correct');
        } else {
            sq.classList.add('incorrect');
        }

        if (userIndex !== null && !isCorrect) {
            const key = QUIZ_MODE + '|' + normalizeQuestion(question.question);
            const exists = wrongSet.some(item => (QUIZ_MODE + '|' + normalizeQuestion(item.question)) === key);
            if (!exists) {
                const wrongItem = {
                    id: 'wrong_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                    mode: QUIZ_MODE,
                    index: i + 1,
                    question: question.question,
                    correctIndex: question.correct,
                    correctText: question.options[question.correct],
                    userIndex: userIndex,
                    userText: question.options[userIndex],
                    timestamp: new Date().toISOString()
                };
                wrongSet.push(wrongItem);
            }
        }
    });

    dedupWrongSet();
    saveWrongSet();
}

// 不再使用左侧解释面板，改为在错题弹窗中查看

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
    } catch (error) {
        console.warn('解析错题集失败，重置为空:', error);
        wrongSet = [];
    }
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

// 显示错题收集弹窗（参考游戏主菜单样式）
function showWrongQuestionsModal() {
    // 加载错题集
    loadWrongSet();
    
    // 创建弹窗HTML
    const modalHtml = `
        <div id="wrongQuestionsModal" class="wrong-questions-modal-overlay">
            <div class="wrong-questions-modal">
                <div class="wrong-questions-modal-header">
                    <h4 class="mb-0">
                        <i class="bi bi-exclamation-triangle-fill me-2"></i>错题收集
                    </h4>
                    <div class="header-actions">
                        <button type="button" class="btn btn-sm btn-danger" id="deleteAllWrongBtn" style="display: none;">
                            <i class="bi bi-trash me-1"></i>删除所有错题
                        </button>
                        <button type="button" class="btn-close" id="closeWrongModalBtn" aria-label="Close">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    </div>
                </div>
                <div class="wrong-questions-modal-body" id="wrongQuestionsModalBody">
                    <!-- 错题列表将在这里动态生成 -->
                </div>
                <div class="wrong-questions-modal-footer" id="wrongQuestionsModalFooter">
                    <!-- 分页栏将在这里动态生成 -->
                </div>
            </div>
        </div>
    `;
    
    // 移除旧的弹窗（如果存在）
    const oldModal = document.getElementById('wrongQuestionsModal');
    if (oldModal) {
        oldModal.remove();
    }
    
    // 添加新弹窗到body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 渲染错题列表（初始显示第一页）
    renderWrongQuestionsList(1);
    
    // 绑定关闭按钮
    const closeBtn = document.getElementById('closeWrongModalBtn');
    const deleteAllBtn = document.getElementById('deleteAllWrongBtn');
    const overlay = document.getElementById('wrongQuestionsModal');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            if (overlay) overlay.remove();
        });
    }
    
    // 绑定删除所有错题按钮
    if (deleteAllBtn) {
        deleteAllBtn.addEventListener('click', () => {
            wrongSet = [];
            saveWrongSet();
            renderWrongQuestionsList(1);
        });
    }
    
    // 点击遮罩层关闭
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.remove();
            }
        });
    }
    
    // 添加动画效果
    setTimeout(() => {
        if (overlay) {
            overlay.classList.add('show');
        }
    }, 10);
}

// 渲染错题列表（参考游戏主菜单样式，支持分页）
let currentWrongPage = 1;
const WRONG_ITEMS_PER_PAGE = 10;

function renderWrongQuestionsList(page = 1) {
    const modalBody = document.getElementById('wrongQuestionsModalBody');
    const modalFooter = document.getElementById('wrongQuestionsModalFooter');
    const deleteAllBtn = document.getElementById('deleteAllWrongBtn');
    if (!modalBody || !modalFooter) return;
    
    currentWrongPage = page;
    
    // 加载错题集
    loadWrongSet();
    
    if (!wrongSet || wrongSet.length === 0) {
        modalBody.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-check-circle-fill" style="font-size: 3rem; color: #28a745; margin-bottom: 1rem;"></i>
                <p class="text-muted">暂无错题记录</p>
                <small class="text-muted">继续学习，答对的题目会越来越多！</small>
            </div>
        `;
        modalFooter.innerHTML = '';
        if (deleteAllBtn) deleteAllBtn.style.display = 'none';
        return;
    }
    
    // 显示删除所有按钮
    if (deleteAllBtn) deleteAllBtn.style.display = 'inline-block';
    
    // 按时间倒序排列
    const sortedWrongSet = [...wrongSet].sort((a, b) => {
        return new Date(b.timestamp) - new Date(a.timestamp);
    });
    
    // 计算分页
    const totalPages = Math.ceil(sortedWrongSet.length / WRONG_ITEMS_PER_PAGE);
    const startIndex = (page - 1) * WRONG_ITEMS_PER_PAGE;
    const endIndex = startIndex + WRONG_ITEMS_PER_PAGE;
    const currentPageItems = sortedWrongSet.slice(startIndex, endIndex);
    
    const modeNames = { 
        quiz: '知识问答', 
        'level-challenge': '关卡挑战'
    };
    
    let html = '<div class="wrong-questions-list">';
    
    currentPageItems.forEach((item, index) => {
        const correctLetter = item.correctIndex != null ? String.fromCharCode(65 + item.correctIndex) : '-';
        const userLetter = item.userIndex != null ? String.fromCharCode(65 + item.userIndex) : '-';
        const date = new Date(item.timestamp);
        const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
        const globalIndex = startIndex + index;
        
        html += `
            <div class="wrong-question-item" data-id="${item.id}">
                <div class="wrong-question-header">
                    <span class="wrong-question-badge">${modeNames[item.mode] || item.mode}${item.levelId ? ` - 第${item.levelId}关` : ''}</span>
                    <span class="wrong-question-date">${formattedDate}</span>
                </div>
                <div class="wrong-question-content">
                    <h6 class="wrong-question-title">题目 ${item.index || globalIndex + 1}</h6>
                    <p class="wrong-question-text">${item.question}</p>
                    <div class="wrong-question-answer">
                        <div class="answer-item correct-answer">
                            <span class="answer-label">正确答案：</span>
                            <span class="answer-text">${correctLetter}. ${item.correctText || '未知'}</span>
                        </div>
                        <div class="answer-item user-answer">
                            <span class="answer-label">你的答案：</span>
                            <span class="answer-text">${userLetter}. ${item.userText || '未作答'}</span>
                        </div>
                    </div>
                </div>
                <div class="wrong-question-actions">
                    <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${item.id}">
                        <i class="bi bi-trash me-1"></i>删除
                    </button>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    modalBody.innerHTML = html;
    
    // 绑定删除按钮事件（移除确认弹窗）
    modalBody.querySelectorAll('button[data-action="delete"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const itemId = btn.getAttribute('data-id');
            wrongSet = wrongSet.filter(x => x.id !== itemId);
            saveWrongSet();
            // 重新计算当前页
            const newTotalPages = Math.ceil(wrongSet.length / WRONG_ITEMS_PER_PAGE);
            const newPage = currentWrongPage > newTotalPages && newTotalPages > 0 ? newTotalPages : currentWrongPage;
            renderWrongQuestionsList(newPage);
        });
    });
    
    // 渲染分页栏
    if (totalPages > 1) {
        let paginationHtml = '<div class="wrong-pagination">';
        
        // 上一页按钮
        if (page > 1) {
            paginationHtml += `<button class="pagination-btn" data-page="${page - 1}">
                <i class="bi bi-chevron-left"></i> 上一页
            </button>`;
        }
        
        // 页码按钮
        const maxVisiblePages = 7;
        let startPage = Math.max(1, page - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
        
        if (endPage - startPage < maxVisiblePages - 1) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }
        
        if (startPage > 1) {
            paginationHtml += `<button class="pagination-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                paginationHtml += `<span class="pagination-ellipsis">...</span>`;
            }
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `<button class="pagination-btn ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationHtml += `<span class="pagination-ellipsis">...</span>`;
            }
            paginationHtml += `<button class="pagination-btn" data-page="${totalPages}">${totalPages}</button>`;
        }
        
        // 下一页按钮
        if (page < totalPages) {
            paginationHtml += `<button class="pagination-btn" data-page="${page + 1}">
                下一页 <i class="bi bi-chevron-right"></i>
            </button>`;
        }
        
        paginationHtml += '</div>';
        modalFooter.innerHTML = paginationHtml;
        
        // 绑定分页按钮事件
        modalFooter.querySelectorAll('.pagination-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetPage = parseInt(btn.getAttribute('data-page'));
                renderWrongQuestionsList(targetPage);
                // 滚动到顶部
                modalBody.scrollTop = 0;
            });
        });
    } else {
        modalFooter.innerHTML = '';
    }
}

function updateFinalSubmitState() {
    const btn = document.getElementById('finalSubmitBtn');
    if (!btn || !Array.isArray(userAnswers) || userAnswers.length === 0) {
        if (btn) btn.disabled = true;
        return;
    }
    const allAnswered = userAnswers.every(answer => answer !== null);
    btn.disabled = !allAnswered;
    // 确保按钮可以点击
    if (allAnswered && btn.hasAttribute('disabled')) {
        btn.removeAttribute('disabled');
    }
}

function submitFinalResults() {
    // 防止重复提交
    if (gameEnded) {
        return;
    }
    
    // 检查是否有题目
    if (!userAnswers || userAnswers.length === 0) {
        alert('请先开始答题');
        return;
    }
    
    // 检查是否全部答完
    const allAnswered = userAnswers.every(answer => answer !== null);
    if (!allAnswered) {
        const firstUnanswered = userAnswers.findIndex(answer => answer === null);
        alert('还有未作答的题目，请完成后再提交');
        if (firstUnanswered !== -1) {
            currentQuestionIndex = firstUnanswered;
            showQuestion();
        }
        return;
    }
    
    // 禁用提交按钮，防止重复点击
    const submitBtn = document.getElementById('finalSubmitBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
    }
    
    showGameOver();
}

function normalizeQuestion(text) {
    return (text || '').replace(/\s+/g, ' ').trim();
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


function openWrongDetailModal(item) {
    const modalEl = document.getElementById('wrongDetailModal');
    const contentEl = document.getElementById('wrongDetailContent');
    const deleteBtn = document.getElementById('wrongDetailDeleteBtn');
    if (!modalEl || !contentEl || !deleteBtn) return;

    const modeNames = { quiz: '知识问答' };
    const correctLetter = item.correctIndex != null ? String.fromCharCode(65 + item.correctIndex) : '-';
    const userLetter = item.userIndex != null ? String.fromCharCode(65 + item.userIndex) : '-';

    contentEl.innerHTML = `
        <div class="mb-2 text-muted">模式：${modeNames[item.mode] || item.mode}｜题目 ${item.index}｜时间：${new Date(item.timestamp).toLocaleString()}</div>
        <h5 class="mb-2">题目描述</h5>
        <p>${item.question}</p>
        <h6 class="mt-3">正确答案</h6>
        <p>${correctLetter}（${item.correctText ?? ''}）</p>
        <h6 class="mt-3">你的答案</h6>
        <p>${userLetter}（${item.userText ?? ''}）</p>
    `;

    deleteBtn.onclick = () => {
        wrongSet = wrongSet.filter(entry => entry.id !== item.id);
        saveWrongSet();
        // 重新计算当前页
        const newTotalPages = Math.ceil(wrongSet.length / WRONG_ITEMS_PER_PAGE);
        const newPage = currentWrongPage > newTotalPages && newTotalPages > 0 ? newTotalPages : currentWrongPage;
        renderWrongQuestionsList(newPage);
        if (wrongDetailModalInstance) wrongDetailModalInstance.hide();
    };

    try {
        wrongDetailModalInstance = new bootstrap.Modal(modalEl);
        wrongDetailModalInstance.show();
    } catch (error) {
        console.warn('Bootstrap Modal 初始化失败，使用 fallback:', error);
        modalEl.style.display = 'block';
    }
}

// 显示挑战总结弹窗
function showGameSummaryModal() {
    const accuracy = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    
    let resultText = '';
    let resultIcon = '🎉';
    let resultClass = 'text-success';
    if (accuracy >= 90) {
        resultText = '优秀！您的法律知识非常扎实！';
        resultIcon = '🏆';
        resultClass = 'text-warning';
    } else if (accuracy >= 70) {
        resultText = '良好！继续加油学习法律知识！';
        resultIcon = '👍';
        resultClass = 'text-success';
    } else if (accuracy >= 50) {
        resultText = '还需努力！建议多学习相关法律条文！';
        resultIcon = '📚';
        resultClass = 'text-info';
    } else {
        resultText = '加油！法律学习是一个持续的过程！';
        resultIcon = '💪';
        resultClass = 'text-primary';
    }
    
    // 创建弹窗HTML
    const modalHtml = `
        <div id="gameSummaryModal" class="game-summary-modal-overlay">
            <div class="game-summary-modal">
                <div class="game-summary-modal-header">
                    <h3 class="mb-0">
                        <i class="bi bi-trophy-fill me-2"></i>挑战总结
                    </h3>
                    <button type="button" class="btn-close" id="closeSummaryModalBtn" aria-label="Close">
                        <i class="bi bi-x-lg"></i>
                    </button>
                </div>
                <div class="game-summary-modal-body">
                    <div class="summary-result-icon text-center mb-4">
                        <div class="result-icon-large ${resultClass}">${resultIcon}</div>
                    </div>
                    <div class="summary-stats text-center mb-4">
                        <div class="stat-item">
                            <div class="stat-label">总成绩</div>
                            <div class="stat-value">${score} / ${totalQuestions}</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-label">正确率</div>
                            <div class="stat-value ${resultClass}">${accuracy}%</div>
                        </div>
                    </div>
                    <div class="summary-message text-center mb-4">
                        <p class="summary-text ${resultClass}">${resultText}</p>
                    </div>
                    <div class="summary-actions text-center">
                        <button class="btn btn-primary btn-lg me-2" onclick="restartGame(); document.getElementById('gameSummaryModal')?.remove();">
                            <i class="bi bi-arrow-clockwise me-1"></i>再玩一次
                        </button>
                        <a href="/src/pages/GAME_ASKANS_Page/KnowledgeAskAndAnsGame.html" class="btn btn-outline-primary btn-lg">
                            <i class="bi bi-house-door me-1"></i>返回知识问答主菜单
                        </a>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // 移除旧的弹窗（如果存在）
    const oldModal = document.getElementById('gameSummaryModal');
    if (oldModal) {
        oldModal.remove();
    }
    
    // 添加新弹窗到body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 绑定关闭按钮
    const closeBtn = document.getElementById('closeSummaryModalBtn');
    const overlay = document.getElementById('gameSummaryModal');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            if (overlay) overlay.remove();
        });
    }
    
    // 点击遮罩层关闭
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.remove();
            }
        });
    }
    
    // 添加动画效果
    setTimeout(() => {
        if (overlay) {
            overlay.classList.add('show');
        }
    }, 10);
}

// 确保 startGame 函数在全局作用域中可访问
window.startGame = startGame;
window.showHistoryDetails = showHistoryDetails;
window.restartGame = restartGame;
window.nextQuestion = nextQuestion;
window.prevQuestion = prevQuestion;
window.submitFinalResults = submitFinalResults;
window.showWrongQuestionsModal = showWrongQuestionsModal;
window.showGameSummaryModal = showGameSummaryModal;
