// =============================================================================
// 关卡游戏 - 主逻辑文件
// =============================================================================

// =============================================================================
// 一、全局变量声明
// =============================================================================

let levelId = null;                          // 当前关卡ID
let levelData = null;                        // 关卡数据（从JSON加载）
let currentQuestionIndex = 0;                // 当前题目索引
let userAnswers = [];                        // 用户答案数组
let levelCompleted = false;                  // 关卡是否完成
let score = 0;                               // 当前积分
let isAnswering = false;                     // 防止重复点击标志
let abilities = {};                          // 动态能力对象，支持所有关卡的能力类型
let questionOptionMapping = [];              // 存储每个题目的选项随机排列映射


// =============================================================================
// 二、工具函数（通用辅助函数）
// =============================================================================

/**
 * 从URL参数获取关卡ID
 */
function getLevelIdFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const level = urlParams.get('level');
    return level ? parseInt(level) : (localStorage.getItem('currentLevelId') ? parseInt(localStorage.getItem('currentLevelId')) : 1);
}

/**
 * 从URL参数或localStorage获取法律种类
 */
function getLawTypeFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const lawType = urlParams.get('lawType');
    return lawType || localStorage.getItem('currentLawType') || 'all';
}

/**
 * 打乱数组副本（不修改原数组）
 */
function shuffleArrayCopy(array) {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
}

/**
 * 保存用户游戏数据
 */
function saveUserGameData(goldCount, stamina) {
    const userData = {
        goldCount: goldCount || 0,
        stamina: stamina !== undefined ? stamina : 100,
        lastUpdate: new Date().toISOString()
    };
    localStorage.setItem('userGameData', JSON.stringify(userData));
}

/**
 * 返回主菜单
 */
function returnToMainMenu() {
    const returnPath = localStorage.getItem('levelReturnPath') || '/src/pages/GAME_Demo1_Page/GameMainMenu.html';
    localStorage.removeItem('currentLevelId');
    window.location.href = `${returnPath}?mode=game-main-menu`;
}


// =============================================================================
// 三、关卡初始化模块
// =============================================================================

/**
 * 初始化关卡
 */
async function initLevel() {
    // 获取当前关卡ID
    const newLevelId = getLevelIdFromURL();
    
    // 如果关卡ID变化了，或者关卡数据不存在，需要重新初始化
    if (levelData && levelId === newLevelId) {
        console.log('关卡已经初始化，跳过重复初始化');
        return;
    }
    
    // 重置游戏状态
    levelId = newLevelId;
    levelData = null; // 清除旧关卡数据
    currentQuestionIndex = 0;
    userAnswers = [];
    score = 0;
    abilities = {}; // 重置能力对象
    questionOptionMapping = []; // 重置选项映射
    levelCompleted = false;
    isAnswering = false;
    
    console.log('当前关卡ID:', levelId);
    
    // 显示加载提示
    const questionView = document.getElementById('questionView');
    const evidenceList = document.getElementById('evidenceList');
    const abilityList = document.getElementById('abilityList');
    
    if (questionView) {
        questionView.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">正在加载关卡数据...</div>';
    }
    if (evidenceList) {
        evidenceList.innerHTML = '<div style="text-align: center; padding: 20px; color: #666;">加载中...</div>';
    }
    if (abilityList) {
        abilityList.innerHTML = '<div style="text-align: center; padding: 20px; color: #666;">加载中...</div>';
    }
    
    try {
        // 获取法律种类
        const lawType = getLawTypeFromURL();
        console.log('当前法律种类:', lawType);
        
        // 法律种类配置（与主菜单保持一致）
        const lawTypes = {
            'all': { folder: null, name: '全部' },
            'civil': { folder: 'civil_law', name: '民法' },
            'criminal': { folder: 'penal_law', name: '刑法' },
            'administrative': { folder: 'executive_law', name: '行政法' },
            'economic': { folder: 'economic_law', name: '经济法' },
            'constitutional': { folder: 'constitution', name: '宪法' },
            'professional': { folder: 'LegalPorfessionalQualificationExam', name: '法律职业资格考试' },
            'international': { folder: 'International_law', name: '国际法' }
        };
        
        const lawTypeConfig = lawTypes[lawType];
        if (!lawTypeConfig) {
            throw new Error(`未知的法律种类: ${lawType}`);
        }
        
        let levelDataLoaded = false;
        let lastError = null;
        
        // 如果是"全部"，需要加载所有法律种类的题目并混合
        if (lawType === 'all') {
            console.log('加载全部法律种类的题目...');
            const allQuestions = [];
            const allEvidences = [];
            
            // 遍历所有法律种类（排除"全部"）
            for (const [typeId, config] of Object.entries(lawTypes)) {
                if (typeId === 'all' || !config.folder) continue;
                
                try {
                    const jsonPath = `/src/pages/GAME_LEVEL_Page/Utilities/Level_QuestionFolder/${config.folder}/level${levelId}-question.json`;
                    console.log('正在加载:', jsonPath);
                    const response = await fetch(jsonPath);
                    
                    if (response.ok) {
                        const data = await response.json();
                        if (data.questions && Array.isArray(data.questions)) {
                            // 为每个题目添加法律种类标识
                            const questionsWithType = data.questions.map(q => ({
                                ...q,
                                lawType: typeId,
                                lawTypeName: config.name
                            }));
                            allQuestions.push(...questionsWithType);
                        }
                        if (data.evidences && Array.isArray(data.evidences)) {
                            allEvidences.push(...data.evidences);
                        }
                        console.log(`成功加载 ${config.name} 的题目:`, data.questions?.length || 0, '题');
                    } else {
                        console.warn(`${config.name} 的关卡 ${levelId} 不存在`);
                    }
                } catch (error) {
                    console.warn(`加载 ${config.name} 失败:`, error.message);
                }
            }
            
            if (allQuestions.length > 0) {
                // 打乱题目顺序
                for (let i = allQuestions.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [allQuestions[i], allQuestions[j]] = [allQuestions[j], allQuestions[i]];
                }
                
                // 构建混合的关卡数据
                levelData = {
                    levelId: levelId,
                    levelTitle: '综合法律知识挑战',
                    levelDescription: '包含所有法律种类的综合题目',
                    background: '这是一道综合法律知识挑战，涵盖了多个法律领域的知识点。',
                    questions: allQuestions,
                    evidences: allEvidences.length > 0 ? allEvidences : []
                };
                
                levelDataLoaded = true;
                console.log('全部法律种类题目加载完成，共', allQuestions.length, '题');
            } else {
                throw new Error('无法加载任何法律种类的题目');
            }
        } else {
            // 加载指定法律种类的题目
            if (!lawTypeConfig.folder) {
                throw new Error(`法律种类 ${lawType} 没有对应的文件夹`);
            }
            
            const jsonPath = `/src/pages/GAME_LEVEL_Page/Utilities/Level_QuestionFolder/${lawTypeConfig.folder}/level${levelId}-question.json`;
            console.log('正在加载JSON文件:', jsonPath);
            
            const response = await fetch(jsonPath);
            
            if (response.ok) {
                levelData = await response.json();
                console.log('关卡数据加载成功:', jsonPath);
                levelDataLoaded = true;
            } else {
                throw new Error(`无法加载关卡 ${levelId} 的数据。文件不存在: ${jsonPath}`);
            }
        }
        
        // 如果加载失败，抛出错误
        if (!levelDataLoaded || !levelData) {
            throw new Error(`无法加载关卡数据。最后错误：${lastError ? lastError.message : '未知错误'}`);
        }
        
        console.log('关卡数据加载成功:', levelData);
        
        if (!levelData || !levelData.questions) {
            throw new Error('关卡数据格式错误：缺少questions字段');
        }
        
        if (!levelData.evidences) {
            console.warn('关卡数据缺少evidences字段');
        }
        
        // 设置关卡标题
        setLevelTitle();
        
        // 初始化答题状态
        userAnswers = new Array(levelData.questions.length).fill(null);
        currentQuestionIndex = 0;
        
        // 为每个题目创建选项随机排列映射
        questionOptionMapping = [];
        levelData.questions.forEach((question, qIndex) => {
            // 创建选项索引数组 [0, 1, 2, 3]
            const originalIndices = question.options.map((_, index) => index);
            // 打乱选项顺序
            const shuffledIndices = shuffleArrayCopy(originalIndices);
            
            // 创建映射：原始索引 -> 打乱后索引
            const mapping = {
                originalToShuffled: {}, // 原始索引 -> 打乱后索引
                shuffledToOriginal: {} // 打乱后索引 -> 原始索引
            };
            
            originalIndices.forEach((originalIndex, position) => {
                const shuffledIndex = shuffledIndices[position];
                mapping.originalToShuffled[originalIndex] = shuffledIndex;
                mapping.shuffledToOriginal[shuffledIndex] = originalIndex;
            });
            
            // 保存原始正确答案索引（用于后续判断）
            mapping.originalCorrectIndex = question.correct;
            // 计算打乱后的正确答案位置
            mapping.shuffledCorrectIndex = mapping.originalToShuffled[question.correct];
            
            questionOptionMapping.push(mapping);
            
            // 创建打乱后的选项数组（用于显示）
            question.shuffledOptions = shuffledIndices.map(idx => question.options[idx]);
        });
        
        // 渲染证据列表
        renderEvidenceList();
        
        // 初始化能力对象（从题目中提取所有能力类型）
        initializeAbilities();
        
        // 渲染能力加点列表
        renderAbilityList();
        
        // 渲染答题卡
        renderAnswerCard();
        
        // 渲染第一题
        renderQuestion();
        
        // 更新进度
        updateProgress();
        
        console.log('关卡初始化完成');
        
    } catch (error) {
        console.error('加载关卡数据失败:', error);
        console.error('错误详情:', error.message, error.stack);
        
        // 显示详细的错误信息
        const errorHTML = `
            <div style="text-align: center; padding: 40px; color: #E53935;">
                <h3>❌ 加载失败</h3>
                <p>${error.message}</p>
                <p style="font-size: 12px; color: #999;">请检查浏览器控制台获取更多信息</p>
                <button onclick="location.reload()" style="margin-top: 20px; padding: 10px 20px; background: #4A6FF3; color: white; border: none; border-radius: 6px; cursor: pointer;">刷新页面</button>
            </div>
        `;
        
        if (questionView) {
            questionView.innerHTML = errorHTML;
        }
        if (evidenceList) {
            evidenceList.innerHTML = '<div style="text-align: center; padding: 20px; color: #E53935;">加载失败</div>';
        }
        if (abilityList) {
            abilityList.innerHTML = '<div style="text-align: center; padding: 20px; color: #E53935;">加载失败</div>';
        }
    }
}

/**
 * 设置关卡标题
 */
function setLevelTitle() {
    if (!levelData) return;
    
    const titleText = `${levelData.levelTitle} - ${levelData.levelDescription}`;
    const titleElement = document.getElementById('levelTitleHeader');
    if (titleElement) {
        titleElement.textContent = titleText;
    }
    
    // 更新页面标题
    const titleElement2 = document.getElementById('levelTitle');
    if (titleElement2) {
        titleElement2.textContent = titleText;
    }
    
    document.title = titleText;
}


// =============================================================================
// 四、证据功能模块
// =============================================================================

/**
 * 渲染证据列表
 */
function renderEvidenceList() {
    const evidenceList = document.getElementById('evidenceList');
    if (!evidenceList) {
        console.error('找不到evidenceList元素');
        return;
    }
    
    if (!levelData) {
        console.error('levelData未加载');
        evidenceList.innerHTML = '<div style="padding: 20px; color: #999;">数据未加载</div>';
        return;
    }
    
    if (!levelData.evidences || levelData.evidences.length === 0) {
        console.warn('关卡数据中没有证据列表');
        evidenceList.innerHTML = '<div style="padding: 20px; color: #999;">暂无证据</div>';
        return;
    }
    
    evidenceList.innerHTML = '';
    
    levelData.evidences.forEach(evidence => {
        const evidenceItem = document.createElement('div');
        evidenceItem.className = 'evidence-item';
        evidenceItem.setAttribute('data-evidence-id', evidence.id);
        evidenceItem.innerHTML = `
            <button class="evidence-btn">${evidence.name}</button>
        `;
        
        const btn = evidenceItem.querySelector('.evidence-btn');
        if (btn) {
            btn.addEventListener('click', () => {
                showEvidenceDetail(evidence);
            });
        }
        
        evidenceList.appendChild(evidenceItem);
    });
    
    console.log('证据列表渲染完成，共', levelData.evidences.length, '项');
}

/**
 * 显示证据详情
 */
function showEvidenceDetail(evidence) {
    const evidenceDetailView = document.getElementById('evidenceDetailView');
    const evidenceDetailTitle = document.getElementById('evidenceDetailTitle');
    const evidenceDetailContent = document.getElementById('evidenceDetailContent');
    const questionView = document.getElementById('questionView');
    
    if (evidenceDetailView && evidenceDetailTitle && evidenceDetailContent && questionView) {
        evidenceDetailTitle.textContent = evidence.name;
        evidenceDetailContent.innerHTML = `
            <p>${evidence.description}</p>
            <button class="btn-back-to-question" style="margin-top: 15px; padding: 10px 20px; background: #4A6FF3; color: white; border: none; border-radius: 6px; cursor: pointer;">
                返回答题
            </button>
        `;
        
        evidenceDetailView.style.display = 'block';
        questionView.style.display = 'none';
        
        // 绑定返回按钮
        const backBtn = evidenceDetailContent.querySelector('.btn-back-to-question');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                evidenceDetailView.style.display = 'none';
                questionView.style.display = 'block';
            });
        }
    }
}


// =============================================================================
// 五、答题卡功能模块
// =============================================================================

/**
 * 渲染答题卡
 */
function renderAnswerCard() {
    const answerCard = document.getElementById('answerCard');
    if (!answerCard || !levelData) return;
    
    answerCard.innerHTML = '';
    
    levelData.questions.forEach((question, index) => {
        const cardItem = document.createElement('div');
        cardItem.className = 'answer-card-item';
        cardItem.setAttribute('data-question-index', index);
        
        // 判断题目状态
        const userAnswer = userAnswers[index];
        let statusClass = '';
        let statusText = '';
        
        if (userAnswer === null) {
            // 未答题：显示题号
            statusClass = 'not-answered';
            statusText = (index + 1).toString();
        } else {
            // 已答题
            if (levelCompleted) {
                // 答题结束后：显示对错样式和图标
                const mapping = questionOptionMapping[index];
                const isCorrect = mapping && userAnswer === mapping.shuffledCorrectIndex;
                if (isCorrect) {
                    statusClass = 'answered-correct';
                    statusText = ''; // 使用图标，不需要文本
                } else {
                    statusClass = 'answered-incorrect';
                    statusText = ''; // 使用图标，不需要文本
                }
            } else {
                // 答题过程中：只显示选项字母，不显示对错样式
                statusClass = 'answered'; // 新增样式类，表示已答题但未显示对错
                statusText = String.fromCharCode(65 + userAnswer); // 显示选项字母 A, B, C, D
            }
        }
        
        // 如果是当前题目，添加高亮
        if (index === currentQuestionIndex) {
            cardItem.classList.add('current');
        }
        
        cardItem.classList.add(statusClass);
        
        // 设置内容
        if (userAnswer === null) {
            // 未答题：显示题号
            cardItem.textContent = statusText;
        } else if (levelCompleted) {
            // 答题结束后：显示对错图标
            const iconImg = document.createElement('img');
            const mapping = questionOptionMapping[index];
            const isCorrect = mapping && userAnswer === mapping.shuffledCorrectIndex;
            iconImg.src = isCorrect 
                ? '/src/pages/GAME_LEVEL_Page/Utilities/correct.png'
                : '/src/pages/GAME_LEVEL_Page/Utilities/wrong.png';
            iconImg.alt = isCorrect ? '正确' : '错误';
            iconImg.className = 'answer-icon';
            cardItem.appendChild(iconImg);
        } else {
            // 答题过程中：显示选项字母
            cardItem.textContent = statusText;
        }
        
        // 点击跳转到对应题目
        cardItem.addEventListener('click', () => {
            jumpToQuestion(index);
        });
        
        answerCard.appendChild(cardItem);
    });
    
    console.log('答题卡渲染完成，共', levelData.questions.length, '题');
}

/**
 * 跳转到指定题目
 */
function jumpToQuestion(questionIndex) {
    if (!levelData || questionIndex < 0 || questionIndex >= levelData.questions.length) {
        return;
    }
    
    // 如果正在答题，不允许跳转
    if (isAnswering) {
        return;
    }

    currentQuestionIndex = questionIndex;
    renderQuestion();
    renderAnswerCard();
    
    // 更新答题区（如果是答题结束后，显示当前题目的详细信息）
    if (levelCompleted) {
        updateDebateSectionWithAllResults();
    } else {
        updateDebateSection();
    }
    
    // 滚动到题目区域
    const questionView = document.getElementById('questionView');
    if (questionView) {
        questionView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

/**
 * 更新答题卡结果
 */
function updateAnswerCardResult(index, isCorrect) {
    const answerCardItems = document.querySelectorAll('.answer-card-item');
    if (answerCardItems[index]) {
        answerCardItems[index].classList.remove('not-answered', 'answered-correct', 'answered-incorrect');
        if (isCorrect) {
            answerCardItems[index].classList.add('answered-correct');
        } else {
            answerCardItems[index].classList.add('answered-incorrect');
        }
    }
}


// =============================================================================
// 六、答题功能模块
// =============================================================================

/**
 * 渲染题目
 */
function renderQuestion() {
    const questionView = document.getElementById('questionView');
    const debateSection = document.getElementById('debateSection');
    
    if (!questionView) {
        console.error('找不到questionView元素');
        return;
    }
    
    if (!debateSection) {
        console.error('找不到debateSection元素');
        return;
    }

    if (!levelData) {
        console.error('levelData未加载');
        questionView.innerHTML = '<div style="padding: 40px; text-align: center; color: #999;">数据未加载</div>';
        return;
    }

    if (!levelData.questions || levelData.questions.length === 0) {
        console.error('关卡数据中没有题目');
        questionView.innerHTML = '<div style="padding: 40px; text-align: center; color: #999;">暂无题目</div>';
        return;
    }

    if (currentQuestionIndex >= levelData.questions.length) {
        // 所有题目答完，检查是否胜利
        checkLevelCompletion();
        return;
    }

    const question = levelData.questions[currentQuestionIndex];
    if (!question) {
        console.error('当前题目不存在，索引:', currentQuestionIndex);
        return;
    }

    console.log('渲染题目', currentQuestionIndex + 1, ':', question.question);
    
    // 隐藏证据详情，显示答题区
    const evidenceDetailView = document.getElementById('evidenceDetailView');
    if (evidenceDetailView) {
        evidenceDetailView.style.display = 'none';
    }
    questionView.style.display = 'block';
    
    // 生成题目HTML
    questionView.innerHTML = `
        <div class="question-card">
            <div class="question-header">
                <span class="question-number">第 ${currentQuestionIndex + 1} 题 / 共 ${levelData.questions.length} 题</span>
            </div>
            <h3 class="question-text">${question.question}</h3>
        </div>
        <div class="options-container" id="optionsContainer">
            <!-- 选项将动态生成 -->
        </div>
    `;
    
    // 生成选项（使用打乱后的选项）
    const optionsContainer = document.getElementById('optionsContainer');
    if (optionsContainer) {
        optionsContainer.innerHTML = '';
        
        // 获取当前题目的选项映射
        const mapping = questionOptionMapping[currentQuestionIndex];
        const shuffledOptions = question.shuffledOptions || question.options; // 如果有打乱后的选项则使用，否则使用原始选项
        
        shuffledOptions.forEach((option, shuffledIndex) => {
            const optionBtn = document.createElement('button');
            optionBtn.className = 'option-btn';
            optionBtn.textContent = option;
            optionBtn.setAttribute('data-option-index', shuffledIndex);
            
            // 如果已经答过这题，显示已选答案
            if (userAnswers[currentQuestionIndex] !== null) {
                if (userAnswers[currentQuestionIndex] === shuffledIndex) {
                    optionBtn.classList.add('selected');
                }
                // 只有在关卡完成后才显示对错
                if (levelCompleted && mapping) {
                    // 使用打乱后的正确答案索引
                    if (shuffledIndex === mapping.shuffledCorrectIndex) {
                        optionBtn.classList.add('correct');
                    } else if (userAnswers[currentQuestionIndex] === shuffledIndex) {
                        optionBtn.classList.add('incorrect');
                    }
                }
            }
            
            // 如果关卡已完成，禁用选项
            if (levelCompleted) {
                optionBtn.disabled = true;
            }
            
            optionBtn.addEventListener('click', () => {
                selectAnswer(shuffledIndex);
            });
            
            optionsContainer.appendChild(optionBtn);
        });
    }
    
    // 更新底部答题区（首次显示时显示提示）
    if (debateSection && userAnswers[currentQuestionIndex] === null) {
        debateSection.innerHTML = `
            <div class="answer-hint">
                <p>请在上方选择答案</p>
            </div>
        `;
    } else {
        updateDebateSection();
    }
}

/**
 * 选择答案
 */
function selectAnswer(optionIndex) {
    if (levelCompleted || isAnswering) return;
    
    // 如果已经回答过这题，允许修改答案但不自动跳转
    const wasAlreadyAnswered = userAnswers[currentQuestionIndex] !== null;
    
    isAnswering = true;
    userAnswers[currentQuestionIndex] = optionIndex;
    
    // 更新进度
    updateProgress();
    
    // 答题过程中不显示对错，只显示已选择
    updateDebateSectionDuringAnswer();
    
    // 更新答题卡（只显示已选择，不显示对错）
    renderAnswerCard();
    
    // 重新渲染题目以显示选择结果（不显示对错）
    renderQuestion();
    
    // 如果之前没有回答过，自动进入下一题；如果已经回答过，允许修改但不自动跳转
    if (!wasAlreadyAnswered) {
        // 第一次回答，立即判断是否正确并实时增加能力点
        const question = levelData.questions[currentQuestionIndex];
        const mapping = questionOptionMapping[currentQuestionIndex];
        
        // 使用打乱后的正确答案索引来判断
        const isCorrect = mapping && optionIndex === mapping.shuffledCorrectIndex;
        
        if (question && isCorrect) {
            // 答对了，立即增加能力点（动态变化，像流水一样）
            console.log(`题目 ${currentQuestionIndex + 1} 答对了！`);
            addAbility(question.ability, question.abilityPoints);
            updateScore(question.abilityPoints);
        } else {
            console.log(`题目 ${currentQuestionIndex + 1} 答错了。正确答案索引: ${mapping ? mapping.shuffledCorrectIndex : '未知'}, 用户选择: ${optionIndex}`);
        }
        
        // 自动进入下一题（延迟一点以便用户看到选择结果）
        setTimeout(() => {
            isAnswering = false;
            if (currentQuestionIndex < levelData.questions.length - 1) {
                currentQuestionIndex++;
                renderQuestion();
            } else {
                // 最后一题答完，检查完成条件（此时会统一显示对错）
                checkLevelCompletion();
            }
        }, 500);
    } else {
        // 已经回答过，允许修改但不自动跳转
        setTimeout(() => {
            isAnswering = false;
        }, 300);
    }
}

/**
 * 渲染题目，显示答案的对错状态（答题结束后）
 */
function renderQuestionWithResults() {
    const questionView = document.getElementById('questionView');
    if (!questionView || !levelData) return;
    
    const question = levelData.questions[currentQuestionIndex];
    const userAnswer = userAnswers[currentQuestionIndex];
    
    const mapping = questionOptionMapping[currentQuestionIndex];
    const shuffledOptions = question.shuffledOptions || question.options;
    
    let optionsHtml = '';
    shuffledOptions.forEach((option, shuffledIndex) => {
        let classes = 'option-btn';
        if (userAnswer === shuffledIndex) {
            classes += ' selected';
        }
        // 答题结束后显示对错样式
        if (levelCompleted && userAnswer !== null && mapping) {
            if (shuffledIndex === mapping.shuffledCorrectIndex) {
                classes += ' correct';
            } else if (userAnswer === shuffledIndex && userAnswer !== mapping.shuffledCorrectIndex) {
                classes += ' incorrect';
            }
        }
        optionsHtml += `
            <button class="${classes}" onclick="jumpToQuestion(${currentQuestionIndex})" ${levelCompleted ? 'disabled' : ''}>
                ${String.fromCharCode(65 + shuffledIndex)}. ${option}
                ${levelCompleted && mapping && shuffledIndex === mapping.shuffledCorrectIndex ? ' ✓' : ''}
                ${levelCompleted && mapping && userAnswer === shuffledIndex && userAnswer !== mapping.shuffledCorrectIndex ? ' ✗' : ''}
            </button>
        `;
    });
    
    questionView.innerHTML = `
        <div class="question-card">
            <h4>题目 ${currentQuestionIndex + 1}：${question.question}</h4>
            <div class="options-container">
                ${optionsHtml}
            </div>
        </div>
    `;
    
    // 答题结束后，底部答题区会显示详细信息，这里不需要重复显示解释
}

/**
 * 更新答题区（答题过程中，不显示对错）
 */
function updateDebateSectionDuringAnswer() {
    const debateSection = document.getElementById('debateSection');
    if (!debateSection || !levelData) return;
    
    const question = levelData.questions[currentQuestionIndex];
    const userAnswer = userAnswers[currentQuestionIndex];
    
    if (userAnswer !== null && question) {
        // 答题过程中只显示已选择，不显示对错
        const shuffledOptions = question.shuffledOptions || question.options;
        const selectedOption = shuffledOptions[userAnswer];
        const feedbackHTML = `
            <div class="answer-hint">
                <p>已选择：${String.fromCharCode(65 + userAnswer)}. ${selectedOption}</p>
                <p class="text-muted">继续答题，全部答完后将显示结果</p>
            </div>
        `;
        debateSection.innerHTML = feedbackHTML;
    } else {
        debateSection.innerHTML = `
            <div class="answer-hint">
                <p>请在上方选择答案</p>
            </div>
        `;
    }
}

/**
 * 更新答题区（根据关卡状态显示不同内容）
 */
function updateDebateSection() {
    // 如果关卡已完成，显示结果；否则显示答题提示
    if (levelCompleted) {
        updateDebateSectionWithAllResults();
    } else {
        updateDebateSectionDuringAnswer();
    }
}

/**
 * 更新答题区（答题结束后，显示当前题目的答案、选项、解释）
 */
function updateDebateSectionWithAllResults() {
    const debateSection = document.getElementById('debateSection');
    if (!debateSection || !levelData) return;
    
    // 显示当前题目的详细信息
    const question = levelData.questions[currentQuestionIndex];
    const userAnswer = userAnswers[currentQuestionIndex];
    
    if (userAnswer !== null && question) {
        const mapping = questionOptionMapping[currentQuestionIndex];
        const shuffledOptions = question.shuffledOptions || question.options;
        
        // 使用打乱后的映射判断答案
        const isCorrect = mapping && userAnswer === mapping.shuffledCorrectIndex;
        
        // 获取打乱后的正确答案位置和用户选择位置对应的字母
        const correctShuffledIndex = mapping ? mapping.shuffledCorrectIndex : question.correct;
        const correctLetter = String.fromCharCode(65 + correctShuffledIndex);
        const userLetter = String.fromCharCode(65 + userAnswer);
        
        // 获取选项文本（使用打乱后的选项）
        const correctOption = shuffledOptions[correctShuffledIndex];
        const userOption = shuffledOptions[userAnswer];
        
        const feedbackHTML = `
            <div class="answer-feedback ${isCorrect ? 'correct' : 'incorrect'}">
                <p><strong>${isCorrect ? '✅ 回答正确！' : '❌ 回答错误'}</strong></p>
                <div class="answer-details">
                    <div class="answer-item">
                        <span class="answer-label">正确答案：</span>
                        <span class="answer-text correct-text">${correctLetter}. ${correctOption}</span>
                    </div>
                    <div class="answer-item">
                        <span class="answer-label">你的答案：</span>
                        <span class="answer-text ${isCorrect ? 'correct-text' : 'incorrect-text'}">${userLetter}. ${userOption}</span>
                    </div>
                </div>
                <p class="explanation">📌 ${question.explanation}</p>
                ${isCorrect ? `<p class="ability-gain">🧠 能力提升：${question.ability} +${question.abilityPoints}</p>` : ''}
            </div>
        `;
        
        debateSection.innerHTML = feedbackHTML;
    } else {
        debateSection.innerHTML = `
            <div class="answer-hint">
                <p>请在上方选择答案</p>
            </div>
        `;
    }
}


// =============================================================================
// 七、能力系统模块
// =============================================================================

/**
 * 初始化能力对象（从题目中提取所有能力类型）
 */
function initializeAbilities() {
    if (!levelData || !levelData.questions) return;
    
    // 遍历所有题目，提取能力类型
    levelData.questions.forEach(question => {
        if (question.ability && !abilities.hasOwnProperty(question.ability)) {
            abilities[question.ability] = 0;
        }
    });
    
    console.log('已初始化能力类型:', Object.keys(abilities));
}

/**
 * 增加能力点
 */
function addAbility(abilityName, points) {
    // 如果能力类型不存在，动态添加
    if (!abilities.hasOwnProperty(abilityName)) {
        abilities[abilityName] = 0;
        console.log('动态添加能力类型:', abilityName);
    }
    
    abilities[abilityName] += points;
    console.log(`能力 ${abilityName} 增加 ${points} 点，当前: ${abilities[abilityName]}`);
    renderAbilityList();
}

/**
 * 渲染能力列表
 */
function renderAbilityList() {
    const abilityList = document.getElementById('abilityList');
    if (!abilityList) {
        console.error('找不到abilityList元素');
        return;
    }
    
    abilityList.innerHTML = '';
    
    // 计算所有能力点的最大值，用于归一化（确保所有进度条不超过100%）
    const allPoints = Object.values(abilities);
    const maxPoints = Math.max(...allPoints, 1); // 至少1作为基准，防止除零
    
    Object.entries(abilities).forEach(([abilityName, points]) => {
        const abilityItem = document.createElement('div');
        abilityItem.className = 'ability-item';
        
        // 计算归一化百分比（相对于最大能力点，确保不超过100%）
        // 使用最大值作为基准，这样所有能力条都能正确显示，且不会溢出
        const normalizedPercent = Math.min(100, Math.round((points / maxPoints) * 100));
        
        // 根据积分数量选择颜色
        let progressColor = '#4A6FF3'; // 默认蓝色
        if (normalizedPercent >= 80) {
            progressColor = '#10B981'; // 绿色（高）
        } else if (normalizedPercent >= 60) {
            progressColor = '#3B82F6'; // 蓝色（中高）
        } else if (normalizedPercent >= 40) {
            progressColor = '#F59E0B'; // 橙色（中）
        } else if (normalizedPercent >= 20) {
            progressColor = '#EF4444'; // 红色（低）
        } else {
            progressColor = '#9CA3AF'; // 灰色（很低）
        }
        
        abilityItem.innerHTML = `
            <div class="ability-header">
                <div class="ability-name">${abilityName}</div>
                <div class="ability-points-badge">${points} 点</div>
            </div>
            <div class="ability-progress-container">
                <div class="ability-progress-bar" style="width: ${normalizedPercent}%; background: ${progressColor};">
                    <span class="ability-progress-text">${normalizedPercent}%</span>
                </div>
            </div>
        `;
        abilityList.appendChild(abilityItem);
    });
    
    console.log('能力列表渲染完成，共', Object.keys(abilities).length, '项');
}


// =============================================================================
// 八、积分和进度系统模块
// =============================================================================

/**
 * 更新积分
 */
function updateScore(add) {
    score += add;
    const scoreElement = document.getElementById('scoreValue');
    if (scoreElement) {
        scoreElement.textContent = score;
    }
}

/**
 * 更新进度
 */
function updateProgress() {
    if (!levelData) return;
    
    const answeredCount = userAnswers.filter(a => a !== null).length;
    const totalQuestions = levelData.questions.length;
    
    const progressElement = document.getElementById('questionProgress');
    if (progressElement) {
        progressElement.textContent = `${answeredCount}/${totalQuestions}`;
    }
    
    const statusElement = document.getElementById('gameStatus');
    if (statusElement) {
        if (answeredCount === totalQuestions) {
            statusElement.textContent = '已完成';
        } else {
            statusElement.textContent = '答题中';
        }
    }
    
    // 更新答题卡
    renderAnswerCard();
}


// =============================================================================
// 九、关卡完成和结果展示模块
// =============================================================================

/**
 * 检查关卡完成条件
 */
function checkLevelCompletion() {
    if (!levelData) return;
    
    const totalQuestions = levelData.questions.length;
    const answeredCount = userAnswers.filter(a => a !== null).length;
    
    // 计算正确率（使用打乱后的映射）
    let correctCount = 0;
    levelData.questions.forEach((question, index) => {
        const mapping = questionOptionMapping[index];
        const userAnswer = userAnswers[index];
        if (userAnswer !== null && mapping && userAnswer === mapping.shuffledCorrectIndex) {
            correctCount++;
        }
    });
    
    // 如果还有未答的题目，只计算已答题目的正确率
    // 但胜利条件仍然要求全部答完且正确率达到80%
    if (answeredCount < totalQuestions) {
        const accuracy = answeredCount > 0 ? (correctCount / answeredCount) * 100 : 0;
        // 如果未全部答完，判定为失败
        completeLevel(false, accuracy, correctCount, answeredCount, totalQuestions);
        return;
    }
    
    // 全部答完，计算总正确率
    const accuracy = (correctCount / totalQuestions) * 100;
    
    // 判定胜利条件：必须全部答完且正确率达到80%
    const isVictory = accuracy >= 80;
    
    completeLevel(isVictory, accuracy, correctCount, totalQuestions, totalQuestions);
}

/**
 * 完成关卡
 */
async function completeLevel(isVictory, accuracy, correctCount, answeredCount, totalQuestions) {
    // 获取当前法律种类和关卡ID
    const lawType = getLawTypeFromURL();
    const currentLevelId = getLevelIdFromURL();
    
    // 使用法律种类+关卡ID作为唯一标识
    const levelKey = `${lawType}_${currentLevelId}`;
    if (levelCompleted) return;
    
    levelCompleted = true;
    
    if (!levelId) {
        levelId = getLevelIdFromURL();
    }
    
    // 计算积分（能力点已经在答题过程中实时添加，这里只计算总分）
    let totalScore = 0;
    levelData.questions.forEach((question, index) => {
        const userAnswer = userAnswers[index];
        const mapping = questionOptionMapping[index];
        if (userAnswer !== null && mapping && userAnswer === mapping.shuffledCorrectIndex) {
            totalScore += question.abilityPoints;
        }
    });
    score = totalScore; // 更新总分
    updateScore(0); // 更新显示（不增加，只是刷新）
    
    // 答题结束后，重新渲染答题卡以显示对错样式
    renderAnswerCard();
    
    // 保存错题到统一错题集
    saveLevelWrongQuestions();
    
    // 计算金币（总计分数 * 0.15，向下取整）
    const calculatedGold = Math.floor(score * 0.15);
    
    // 检查是否首次通关（使用法律种类+关卡ID作为键）
    // 从数据库获取关卡进度
    let levelProgress = {};
    let isFirstTime = true;
    
    try {
        // 尝试从数据库获取
        const resp = await fetch('/api/game/data', {
            method: 'GET',
            credentials: 'include'
        });
        if (resp.ok) {
            const gameData = await resp.json();
            levelProgress = gameData.levelProgress || {};
            isFirstTime = !levelProgress[levelKey];
        } else {
            // 失败时使用localStorage
            levelProgress = JSON.parse(localStorage.getItem('gameLevelProgress') || '{}');
            isFirstTime = !levelProgress[levelKey];
        }
    } catch (e) {
        // 失败时使用localStorage
        levelProgress = JSON.parse(localStorage.getItem('gameLevelProgress') || '{}');
        isFirstTime = !levelProgress[levelKey];
    }
    
    if (isVictory && answeredCount === totalQuestions) {
        // 只有在全部答完且正确率达到80%才算胜利
        // 保存关卡完成状态（使用法律种类+关卡ID作为键）
        levelProgress[levelKey] = true;
        
        // 解锁下一关（同一法律种类）
        const lawTypes = {
            'all': { maxLevels: 5 },
            'civil': { maxLevels: 5 },
            'criminal': { maxLevels: 3 },
            'administrative': { maxLevels: 3 },
            'economic': { maxLevels: 3 },
            'constitutional': { maxLevels: 3 },
            'professional': { maxLevels: 3 },
            'international': { maxLevels: 3 }
        };
        const maxLevels = lawTypes[lawType]?.maxLevels || 3;
        if (currentLevelId < maxLevels) {
            const nextLevelKey = `${lawType}_${currentLevelId + 1}`;
            levelProgress[nextLevelKey] = true; // 标记下一关为已解锁
        }
        
        // 同步到数据库
        try {
            await fetch('/api/game/data', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ levelProgress: levelProgress })
            });
        } catch (e) {
            console.error('保存关卡进度失败:', e);
        }
        
        // 更新localStorage作为缓存
        localStorage.setItem('gameLevelProgress', JSON.stringify(levelProgress));
        
        // 只有首次通关才增加金币（同步到数据库）
        if (isFirstTime) {
            try {
                // 从数据库获取当前金币
                const resp = await fetch('/api/game/data', {
                    method: 'GET',
                    credentials: 'include'
                });
                let currentGold = 0;
                if (resp.ok) {
                    const gameData = await resp.json();
                    currentGold = gameData.currentGold || 0;
                } else {
                    const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
                    currentGold = userData.goldCount || 0;
                }
                
                const newGoldCount = currentGold + calculatedGold;
                
                // 同步到数据库
                await fetch('/api/game/data', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ currentGold: newGoldCount })
                });
                
                // 更新localStorage作为缓存
                const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
                userData.goldCount = newGoldCount;
                localStorage.setItem('userGameData', JSON.stringify(userData));
            } catch (e) {
                console.error('增加金币失败:', e);
                // 失败时使用localStorage
                const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
                const goldCount = (userData.goldCount || 0) + calculatedGold;
                userData.goldCount = goldCount;
                localStorage.setItem('userGameData', JSON.stringify(userData));
            }
        }
        
        // 显示成功弹窗
        showResultModal(true, {
            levelId: levelId,
            accuracy: accuracy,
            correctCount: correctCount,
            totalQuestions: totalQuestions,
            score: score,
            gold: calculatedGold,
            isFirstTime: isFirstTime
        });
    } else {
        // 失败情况
        showResultModal(false, {
            levelId: levelId,
            accuracy: accuracy,
            correctCount: correctCount,
            answeredCount: answeredCount,
            totalQuestions: totalQuestions,
            score: score
        });
    }
}

/**
 * 显示结果弹窗
 */
function showResultModal(isVictory, data) {
    // 创建遮罩层
    const overlay = document.createElement('div');
    overlay.className = 'result-overlay';
    overlay.id = 'resultOverlay';
    
    // 创建弹窗
    const modal = document.createElement('div');
    modal.className = `result-modal ${isVictory ? 'victory' : 'failure'}`;
    
    // 翅膀装饰
    const leftWing = document.createElement('div');
    leftWing.className = `wing wing-left ${isVictory ? 'wing-up' : 'wing-down'}`;
    
    const rightWing = document.createElement('div');
    rightWing.className = `wing wing-right ${isVictory ? 'wing-up' : 'wing-down'}`;
    
    // 星星特效（仅成功时）
    let starsHtml = '';
    if (isVictory) {
        for (let i = 0; i < 8; i++) {
            starsHtml += `<div class="star star-${i + 1}">⭐</div>`;
        }
    }
    
    // 蜘蛛网特效（仅失败时）
    let spiderWebHtml = '';
    if (!isVictory) {
        spiderWebHtml = `
            <div class="spider-web">
                <div class="web-line web-line-1"></div>
                <div class="web-line web-line-2"></div>
                <div class="web-line web-line-3"></div>
                <div class="web-line web-line-4"></div>
                <div class="web-line web-line-5"></div>
                <div class="web-line web-line-6"></div>
            </div>
        `;
    }
    
    // 构建弹窗内容
    let contentHtml = '';
    if (isVictory) {
        contentHtml = `
            <div class="result-header">
                <h2 class="result-title">🎉 恭喜通关！</h2>
                <p class="result-subtitle">第 ${data.levelId} 关挑战成功</p>
            </div>
            <div class="result-content">
                <div class="result-stat">
                    <span class="stat-label">正确率</span>
                    <span class="stat-value">${data.accuracy.toFixed(1)}%</span>
                </div>
                <div class="result-stat">
                    <span class="stat-label">答对题数</span>
                    <span class="stat-value">${data.correctCount}/${data.totalQuestions}</span>
                </div>
                <div class="result-stat">
                    <span class="stat-label">获得积分</span>
                    <span class="stat-value">${data.score}</span>
                </div>
                <div class="result-stat highlight">
                    <span class="stat-label">获得金币</span>
                    <span class="stat-value">${data.gold}</span>
                    ${!data.isFirstTime ? '<span class="stat-note">(已通关过，未增加)</span>' : ''}
                </div>
            </div>
        `;
    } else {
        contentHtml = `
            <div class="result-header">
                <h2 class="result-title">😔 挑战失败</h2>
                <p class="result-subtitle">很遗憾，未能通关</p>
            </div>
            <div class="result-content">
                <div class="result-stat">
                    <span class="stat-label">正确率</span>
                    <span class="stat-value">${data.accuracy.toFixed(1)}%</span>
                </div>
                <div class="result-stat">
                    <span class="stat-label">答对题数</span>
                    <span class="stat-value">${data.correctCount}/${data.answeredCount}</span>
                </div>
                ${data.answeredCount < data.totalQuestions ? `
                <div class="result-stat warning">
                    <span class="stat-label">未完成题目</span>
                    <span class="stat-value">${data.totalQuestions - data.answeredCount} 题</span>
                </div>
                ` : ''}
                <div class="result-stat">
                    <span class="stat-label">获得积分</span>
                    <span class="stat-value">${data.score}</span>
                </div>
                <div class="result-message">
                    <p>需要完成全部题目且正确率达到80%才能通关</p>
                    <p>加油，再试一次吧！</p>
                </div>
            </div>
        `;
    }
    
    modal.innerHTML = `
        ${starsHtml}
        ${spiderWebHtml}
        <div class="modal-content">
            ${contentHtml}
            <button class="result-btn" onclick="closeResultModal()">返回答题界面</button>
        </div>
    `;
    
    overlay.appendChild(leftWing);
    overlay.appendChild(rightWing);
    overlay.appendChild(modal);
    
    document.body.appendChild(overlay);
    
    // 添加动画效果
    setTimeout(() => {
        overlay.classList.add('show');
        modal.classList.add('show');
    }, 10);
}

/**
 * 关闭结果弹窗
 */
function closeResultModal() {
    const overlay = document.getElementById('resultOverlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => {
            overlay.remove();
            // 返回答题界面，显示所有题目的对错结果
            showAllAnswersResults();
        }, 300);
    }
}

/**
 * 显示所有题目的答题结果
 */
function showAllAnswersResults() {
    if (!levelData) return;
    
    // 渲染所有题目，显示对错状态
    levelData.questions.forEach((question, index) => {
        const userAnswer = userAnswers[index];
        if (userAnswer !== null) {
            const mapping = questionOptionMapping[index];
            const isCorrect = mapping && userAnswer === mapping.shuffledCorrectIndex;
            // 更新答题卡显示
            updateAnswerCardResult(index, isCorrect);
        }
    });
    
    // 渲染当前题目，显示结果
    renderQuestionWithResults();
    
    // 更新答题区，显示所有题目的结果汇总
    updateDebateSectionWithAllResults();
}

/**
 * 获取用户错题数据键（实现数据独立性）
 */
function getWrongSetDataKey() {
    // 检查是否已登录（使用window对象，与其他页面保持一致）
    if (typeof window !== 'undefined' && window.isUserLoggedIn && window.currentUserId) {
        return `user_${window.currentUserId}_legalGameWrongSet`;
    }
    // 游客模式：使用临时session存储
    return `guest_legalGameWrongSet`;
}

/**
 * 保存关卡挑战中的错题到统一错题集（实现数据独立性）
 */
function saveLevelWrongQuestions() {
    if (!levelData) return;
    
    // 游客模式：不保存错题数据（保持初始状态）
    if (typeof window !== 'undefined' && !window.isUserLoggedIn) {
        console.log('游客模式：不保存错题数据');
        return;
    }
    
    // 加载统一错题集（使用用户特定的键）
    let wrongSet = [];
    try {
        const key = getWrongSetDataKey();
        const raw = localStorage.getItem(key);
        if (raw) {
            wrongSet = JSON.parse(raw);
        }
    } catch (e) {
        console.warn('加载错题集失败:', e);
        wrongSet = [];
    }
    
    // 遍历所有题目，找出错题
    levelData.questions.forEach((question, index) => {
        const userAnswer = userAnswers[index];
        if (userAnswer === null) return; // 未作答的题目不收录
        
        const mapping = questionOptionMapping[index];
        const isCorrect = mapping && userAnswer === mapping.shuffledCorrectIndex;
        
        if (!isCorrect) {
            // 答错了，需要保存到错题集
            const shuffledOptions = question.shuffledOptions || question.options;
            const correctShuffledIndex = mapping ? mapping.shuffledCorrectIndex : question.correct;
            
            // 生成唯一ID（基于关卡ID、题目索引和时间戳）
            const wrongId = `level-${levelId}-q${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            
            // 检查是否已存在（基于题目内容和模式，避免重复）
            const questionKey = `level-challenge|${normalizeQuestion(question.question)}`;
            const exists = wrongSet.some(item => {
                const itemKey = `${item.mode}|${normalizeQuestion(item.question)}`;
                return itemKey === questionKey;
            });
            if (exists) {
                console.log('错题已存在，跳过:', question.question);
                return;
            }
            
            // 创建错题记录
            const wrongItem = {
                id: wrongId,
                mode: 'level-challenge', // 标记为关卡挑战模式
                levelId: levelId,
                index: index + 1,
                question: question.question,
                options: shuffledOptions,
                correctIndex: correctShuffledIndex,
                correctText: shuffledOptions[correctShuffledIndex],
                userIndex: userAnswer,
                userText: shuffledOptions[userAnswer],
                explanation: question.explanation || '',
                timestamp: new Date().toISOString()
            };
            
            wrongSet.push(wrongItem);
            console.log('保存错题到错题集:', wrongItem);
        }
    });
    
    // 保存到localStorage（使用用户特定的键）
    try {
        const key = getWrongSetDataKey();
        localStorage.setItem(key, JSON.stringify(wrongSet));
        console.log('错题集保存成功，共', wrongSet.length, '条错题');
    } catch (e) {
        console.error('保存错题集失败:', e);
    }
}

/**
 * 规范化题目文本（用于去重）
 */
function normalizeQuestion(text) {
    return (text || '').replace(/\s+/g, ' ').trim();
}


// =============================================================================
// 十、帮助功能模块
// =============================================================================

/**
 * 显示帮助弹窗
 */
function showHelpModal() {
    // 创建遮罩层
    const overlay = document.createElement('div');
    overlay.className = 'help-overlay';
    overlay.id = 'helpOverlay';
    
    // 创建弹窗
    const modal = document.createElement('div');
    modal.className = 'help-modal';
    
    // 构建弹窗内容
    const modalHTML = `
        <div class="help-modal-header">
            <h2 class="help-modal-title">游戏说明</h2>
            <button class="btn-close-help" onclick="closeHelpModal()">×</button>
        </div>
        <div class="help-modal-content">
            <div class="help-section">
                <h3 class="help-section-title">🎮 如何操作</h3>
                <div class="help-section-content">
                    <ul>
                        <li><span class="help-icon">📋</span>在左侧<strong>证据列表</strong>中点击证据名称，可以查看证据详情</li>
                        <li><span class="help-icon">📝</span>在中间区域<strong>选择题</strong>，点击选项即可选择答案</li>
                        <li><span class="help-icon">📊</span>在<strong>答题卡</strong>中可以看到答题进度，点击可跳转到对应题目</li>
                        <li><span class="help-icon">✅</span>答题过程中，答题卡会显示您选择的选项字母（A、B、C、D）</li>
                        <li><span class="help-icon">🎯</span>答题结束后，答题卡会统一显示对错结果</li>
                        <li><span class="help-icon">💪</span>右侧<strong>能力加点</strong>区域会实时显示您获得的能力点</li>
                    </ul>
                </div>
            </div>
            
            <div class="help-section">
                <h3 class="help-section-title">🏆 通关条件</h3>
                <div class="help-section-content">
                    <div class="help-highlight">
                        <strong>必须同时满足以下两个条件才能通关：</strong>
                        <ul>
                            <li>完成所有题目（不能有未答题）</li>
                            <li>正确率达到 <strong>80%</strong> 或以上</li>
                        </ul>
                    </div>
                    <p>如果未达到通关条件，可以重新挑战关卡来提高正确率。</p>
                </div>
            </div>
            
            <div class="help-section">
                <h3 class="help-section-title">💰 如何获得金币</h3>
                <div class="help-section-content">
                    <p>金币获得规则：</p>
                    <ul>
                        <li>只有<strong>首次通关</strong>关卡时才会获得金币</li>
                        <li>重复通关同一关卡不会增加金币</li>
                        <li>金币数量 = 总积分 × 15%（向下取整）</li>
                    </ul>
                    <div class="help-info-grid">
                        <div class="help-info-item">
                            <div class="help-info-item-label">金币计算公式</div>
                            <div class="help-info-item-value">总积分 × 15%</div>
                        </div>
                        <div class="help-info-item">
                            <div class="help-info-item-label">示例</div>
                            <div class="help-info-item-value">100积分 = 15金币</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="help-section">
                <h3 class="help-section-title">📈 积分系统</h3>
                <div class="help-section-content">
                    <p>积分规则：</p>
                    <ul>
                        <li>每答对一题，根据题目难度获得相应积分</li>
                        <li>答错题目不会扣分，但也不会获得积分</li>
                        <li>积分会实时显示在底部状态栏</li>
                        <li>积分越高，通关时获得的金币越多</li>
                    </ul>
                </div>
            </div>
            
            <div class="help-section">
                <h3 class="help-section-title">🧠 能力点系统</h3>
                <div class="help-section-content">
                    <p>能力点说明：</p>
                    <ul>
                        <li>答对题目时，会根据题目类型获得相应的能力点</li>
                        <li>能力点会实时显示在右侧<strong>能力加点</strong>区域</li>
                        <li>不同题目提升的能力类型不同，如：法条理解、责任认知、证据合理性判断等</li>
                        <li>能力点可以帮助您了解自己在各个法律知识领域的掌握程度</li>
                    </ul>
                </div>
            </div>
            
            <div class="help-section">
                <h3 class="help-section-title">💡 温馨提示</h3>
                <div class="help-section-content">
                    <ul>
                        <li>答题过程中可以随时修改已选择的答案</li>
                        <li>建议先查看所有证据，再开始答题</li>
                        <li>答题结束后，可以查看每道题的详细解释，帮助理解知识点</li>
                        <li>通关后会自动解锁下一关卡</li>
                    </ul>
                </div>
            </div>
        </div>
    `;
    
    modal.innerHTML = modalHTML;
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    
    // 添加动画效果
    setTimeout(() => {
        overlay.classList.add('show');
    }, 10);
    
    // 点击遮罩层关闭弹窗
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            closeHelpModal();
        }
    });
    
    // 按ESC键关闭弹窗
    const handleEscKey = (e) => {
        if (e.key === 'Escape') {
            closeHelpModal();
            document.removeEventListener('keydown', handleEscKey);
        }
    };
    document.addEventListener('keydown', handleEscKey);
}

/**
 * 关闭帮助弹窗
 */
function closeHelpModal() {
    const overlay = document.getElementById('helpOverlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => {
            overlay.remove();
        }, 300);
    }
}


// =============================================================================
// 十一、页面初始化和事件绑定模块
// =============================================================================

/**
 * 获取当前用户信息（实现数据独立性）
 */
async function getCurrentUser() {
    // 初始化用户状态（使用window对象，与其他页面保持一致）
    if (typeof window.isUserLoggedIn === 'undefined') {
        window.isUserLoggedIn = false;
    }
    if (typeof window.currentUserId === 'undefined') {
        window.currentUserId = null;
    }
    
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
        console.log('用户已登录，ID:', window.currentUserId);
        return user;
    } catch (e) {
        console.warn('获取用户信息失败:', e);
        window.isUserLoggedIn = false;
        window.currentUserId = null;
        return null;
    }
}

/**
 * 初始化页面
 */
async function initializePage() {
    console.log('页面初始化开始, DOM状态:', document.readyState);
    
    // 获取当前用户信息（实现数据独立性）
    await getCurrentUser();
    
    // 初始化关卡
    initLevel();
    
    // 绑定主页按钮事件
    const homeBtn = document.querySelector('.btn-home');
    if (homeBtn) {
        homeBtn.addEventListener('click', () => {
            returnToMainMenu();
        });
    }
    
    // 绑定帮助按钮事件
    const helpBtn = document.querySelector('.btn-help');
    if (helpBtn) {
        helpBtn.addEventListener('click', () => {
            showHelpModal();
        });
    }
    
    // 绑定结束答题按钮事件
    const endAnswerBtn = document.querySelector('.btn-end-answer');
    if (endAnswerBtn) {
        endAnswerBtn.addEventListener('click', () => {
            handleEndAnswer();
        });
    }
    
    // 绑定返回主菜单按钮事件
    const returnMainMenuBtn = document.querySelector('.btn-return-main-menu');
    if (returnMainMenuBtn) {
        returnMainMenuBtn.addEventListener('click', () => {
            returnToMainMenu();
        });
    }
}

/**
 * 处理结束答题
 */
function handleEndAnswer() {
    if (!levelData) return;
    
    const totalQuestions = levelData.questions.length;
    const answeredCount = userAnswers.filter(a => a !== null).length;
    const unansweredCount = totalQuestions - answeredCount;
    
    if (unansweredCount > 0) {
        // 有未答题目，询问用户是否确认结束
        const confirmMsg = `还有 ${unansweredCount} 道题目未完成，确定要结束答题吗？\n\n如果结束，将根据当前答题情况判定游戏结果。`;
        if (confirm(confirmMsg)) {
            // 用户确认结束，直接检查完成条件
            checkLevelCompletion();
        }
    } else {
        // 全部答完，直接检查完成条件
        checkLevelCompletion();
    }
}

// =============================================================================
// 十二、全局函数暴露
// =============================================================================

// 将函数暴露到全局作用域
window.closeResultModal = closeResultModal;
window.closeHelpModal = closeHelpModal;

// =============================================================================
// 十三、页面加载完成后自动初始化
// =============================================================================

// 根据DOM状态选择初始化方式
if (document.readyState === 'loading') {
    // DOM还在加载中，等待DOMContentLoaded事件
    document.addEventListener('DOMContentLoaded', initializePage);
} else {
    // DOM已经加载完成，直接初始化
    initializePage();
}
