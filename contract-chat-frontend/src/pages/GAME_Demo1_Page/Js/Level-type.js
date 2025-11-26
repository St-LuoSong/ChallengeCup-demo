
// =============================================================================
// 关卡种类切换功能
// =============================================================================

// 当前选择的法律种类（存储在localStorage中）
let currentLawType = localStorage.getItem('currentLawType') || 'all';

// 法律种类配置（ID 对应文件夹名称）
const lawTypes = [
    { id: 'all', name: '全部', title: '天梯', folder: 'Total_law', maxLevels: 5 },
    { id: 'civil', name: '民法', title: '民法', folder: 'civil_law', maxLevels: 5 },
    { id: 'criminal', name: '刑法', title: '刑法', folder: 'penal_law', maxLevels: 3 },
    { id: 'administrative', name: '行政法', title: '行政法', folder: 'executive_law', maxLevels: 3 },
    { id: 'economic', name: '经济法', title: '经济法', folder: 'economic_law', maxLevels: 3 },
    { id: 'constitutional', name: '宪法', title: '宪法', folder: 'constitution', maxLevels: 3 },
    { id: 'professional', name: '法律职业资格考试', title: '法律职业资格', folder: 'LegalPorfessionalQualificationExam', maxLevels: 3 },
    { id: 'international', name: '国际法', title: '国际法', folder: 'International_law', maxLevels: 3 }
];

/**
 * 初始化关卡种类选择器
 */
function initLevelTypeSelector() {
    // 绑定"查看关卡种类"按钮 - 先移除旧的事件监听器
    const showLevelTypeBtn = document.getElementById('showLevelTypeBtn');
    if (showLevelTypeBtn) {
        // 克隆节点以移除旧的事件监听器
        const newBtn = showLevelTypeBtn.cloneNode(true);
        showLevelTypeBtn.parentNode.replaceChild(newBtn, showLevelTypeBtn);
        
        // 重新绑定事件
        newBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('关卡种类按钮被点击');
            showLevelTypeModal();
        });
    } else {
        console.warn('showLevelTypeBtn not found');
    }

    // 绑定关闭按钮
    const closeLevelTypeModal = document.getElementById('closeLevelTypeModal');
    if (closeLevelTypeModal) {
        closeLevelTypeModal.addEventListener('click', () => {
            hideLevelTypeModal();
        });
    }

    // 点击遮罩层关闭
    const modal = document.getElementById('levelTypeModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                hideLevelTypeModal();
            }
        });
    }

    // 初始化显示当前选择的法律种类
    updateLevelChallengeTitle();
}

/**
 * 显示关卡种类弹出层
 */
function showLevelTypeModal() {
    const modal = document.getElementById('levelTypeModal');
    const modalBody = document.getElementById('levelTypeModalBody');
    
    if (!modal || !modalBody) return;

    // 生成法律种类按钮
    modalBody.innerHTML = '';
    lawTypes.forEach(lawType => {
        const btn = document.createElement('button');
        btn.className = `level-type-btn ${currentLawType === lawType.id ? 'active' : ''}`;
        btn.textContent = lawType.name;
        btn.setAttribute('data-law-type', lawType.id);
        btn.addEventListener('click', () => {
            selectLawType(lawType.id);
        });
        modalBody.appendChild(btn);
    });

    // 显示弹出层
    modal.style.display = 'flex';
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
}

/**
 * 隐藏关卡种类弹出层
 */
function hideLevelTypeModal() {
    const modal = document.getElementById('levelTypeModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.style.display = 'none';
        }, 300);
    }
}

/**
 * 选择法律种类
 * @param {string} lawTypeId - 法律种类ID
 */
function selectLawType(lawTypeId) {
    currentLawType = lawTypeId;
    localStorage.setItem('currentLawType', lawTypeId);
    
    // 更新标题
    updateLevelChallengeTitle();
    
    // 重新加载关卡列表（根据法律种类过滤）
    loadGameLevels();
    
    // 关闭弹出层
    hideLevelTypeModal();
}

/**
 * 更新关卡挑战标题
 */
function updateLevelChallengeTitle() {
    const titleElement = document.getElementById('levelChallengeTitle');
    if (!titleElement) return;

    const selectedLawType = lawTypes.find(lt => lt.id === currentLawType);
    let title = selectedLawType ? selectedLawType.title : '挑战';
    
    // 将文本字符包裹在span标签中以实现动画效果
    const wrappedTitle = title.split('').map(char => `<span>${char}</span>`).join('');
    titleElement.innerHTML = wrappedTitle;
}

