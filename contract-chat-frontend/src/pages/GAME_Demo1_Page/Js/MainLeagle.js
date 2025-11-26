// 法律科普小游戏 JavaScript

// =============================================================================
// 用户数据管理模块（实现数据独立性）
// =============================================================================

// 当前用户ID（从服务器获取）
// 使用 window 对象存储，避免与 MainMenu.js 重复声明冲突
if (typeof window.currentUserId === 'undefined') {
    window.currentUserId = null;
}
if (typeof window.isUserLoggedIn === 'undefined') {
    window.isUserLoggedIn = false;
}

// =============================================================================
// 游戏主菜单相关函数
// =============================================================================

/**
 * 初始化游戏主菜单
 * 加载用户数据（金币、体力）和关卡列表
 */
function initializeGameMainMenu() {
    console.log('初始化游戏主菜单');

    // 加载背景图
    loadGameMainMenuBackground();

    // 加载用户头像和名称
    loadUserAvatarAndName();

    // 加载用户数据
    loadUserGameData();

    // 初始化体力恢复逻辑
    initStaminaRecovery();

    // 初始化购买体力功能
    initBuyStamina();

    // 初始化体力恢复时间显示
    initStaminaRecoveryTime();

    // 加载关卡列表
    loadGameLevels();

    // 绑定底部导航按钮事件
    bindBottomMenuEvents();

    // 初始化签到功能
    initCheckIn();

    // 初始化设置功能
    initSettings();

    // 初始化排行榜
    initLeaderboard();
    
    // 绑定重置关卡按钮（仅测试用）
    const resetLevelsBtn = document.getElementById('resetLevelsBtn');
    if (resetLevelsBtn) {
        resetLevelsBtn.addEventListener('click', async () => {
            if (confirm('确定要重置所有关卡进度吗？此操作仅用于测试。')) {
                try {
                    // 重置数据库中的关卡进度
                    if (window.isUserLoggedIn) {
                        await fetch('/api/game/data', {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ levelProgress: {} })
                        });
                    }
                    // 重置localStorage
                    const levelProgressKey = getLevelProgressDataKey();
                    localStorage.removeItem(levelProgressKey);
                    await loadGameLevels(); // 重新加载关卡列表
                } catch (e) {
                    console.error('重置关卡进度失败:', e);
                    localStorage.removeItem('gameLevelProgress');
                    await loadGameLevels();
                }
            }
        });
    }
    
    // 绑定错题收集按钮
    const errorListBtn = document.querySelector('#errorList .game-activity-btn');
    if (errorListBtn) {
        errorListBtn.addEventListener('click', () => {
            showWrongQuestionsModal();
        });
    }
    
    // 绑定热门活动中的每日签到按钮
    const activityBtn1 = document.getElementById('activityBtn-1');
    if (activityBtn1) {
        activityBtn1.addEventListener('click', () => {
            showCheckInModal();
        });
    }
    
    const activityBtnQuiz = document.getElementById('activityBtn-2');
    if (activityBtnQuiz) {
        activityBtnQuiz.addEventListener('click', () => {
            window.location.href = '/src/pages/GAME_ASKANS_Page/KnowledgeAskAndAnsGame.html';
        });
    }
    
    // 加载错题集（统一存储）
    loadWrongSet();
    
    // 初始化关卡种类切换功能 - 延迟确保DOM已渲染
    setTimeout(() => {
        initLevelTypeSelector();
    }, 100);
}

/**
 * 显示自定义确认弹窗（居中显示，美化UI）
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {function} onConfirm - 确认回调函数
 */
function showCustomConfirmModal(title, message, onConfirm) {
    // 移除已存在的确认弹窗
    const existingModal = document.getElementById('customConfirmModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // 创建确认弹窗
    const modal = document.createElement('div');
    modal.id = 'customConfirmModal';
    modal.className = 'custom-confirm-modal-overlay';
    modal.innerHTML = `
        <div class="custom-confirm-modal-content">
            <div class="custom-confirm-modal-header">
                <h5 class="custom-confirm-modal-title">
                    <i class="bi bi-exclamation-triangle-fill me-2"></i>${title}
                </h5>
                <button type="button" class="custom-confirm-modal-close" onclick="closeCustomConfirmModal()">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
            <div class="custom-confirm-modal-body">
                <div class="custom-confirm-modal-icon">
                    <i class="bi bi-question-circle-fill"></i>
                </div>
                <p class="custom-confirm-modal-message">${message}</p>
            </div>
            <div class="custom-confirm-modal-footer">
                <button type="button" class="btn btn-secondary custom-confirm-modal-btn" onclick="closeCustomConfirmModal()">
                    <i class="bi bi-x-circle me-1"></i>取消
                </button>
                <button type="button" class="btn btn-danger custom-confirm-modal-btn" onclick="confirmCustomConfirmModal()">
                    <i class="bi bi-check-circle me-1"></i>确认
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 保存确认回调
    window._customConfirmModalCallback = onConfirm;
    
    // 添加动画
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
    
    // 点击背景关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeCustomConfirmModal();
        }
    });
    
    // 按ESC键关闭
    const handleEscKey = (e) => {
        if (e.key === 'Escape') {
            closeCustomConfirmModal();
            document.removeEventListener('keydown', handleEscKey);
        }
    };
    document.addEventListener('keydown', handleEscKey);
}

/**
 * 关闭自定义确认弹窗
 */
function closeCustomConfirmModal() {
    const modal = document.getElementById('customConfirmModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.remove();
            window._customConfirmModalCallback = null;
        }, 300);
    }
}

/**
 * 确认自定义确认弹窗
 */
function confirmCustomConfirmModal() {
    if (window._customConfirmModalCallback) {
        window._customConfirmModalCallback();
    }
    closeCustomConfirmModal();
}

// 将函数暴露到全局作用域
window.showCustomConfirmModal = showCustomConfirmModal;
window.closeCustomConfirmModal = closeCustomConfirmModal;
window.confirmCustomConfirmModal = confirmCustomConfirmModal;



/**
 * 初始化设置功能
 */
function initSettings() {
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsSaveBtn = document.getElementById('settingsSaveBtn');
    const settingsAvatarInput = document.getElementById('settingsAvatarInput');

    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            showSettingsModal();
        });
    }

    if (settingsSaveBtn) {
        settingsSaveBtn.addEventListener('click', () => {
            saveSettings();
        });
    }

    if (settingsAvatarInput) {
        settingsAvatarInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    document.getElementById('settingsAvatarPreview').src = event.target.result;
                };
                reader.readAsDataURL(file);
            }
        });
    }
}

/**
 * 显示设置模态框
 */
function showSettingsModal() {
    const modalEl = document.getElementById('settingsModal');
    if (!modalEl) return;

    // 先移除可能残留的backdrop
    const existingBackdrop = document.querySelector('.modal-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }

    // 加载当前设置
    const username = localStorage.getItem('cc_username') || '';
    const avatar = localStorage.getItem('cc_avatar_dataurl') || '/src/assets/Imgs/default-avatar.png';
    const frame = localStorage.getItem('gameAvatarFrame') || 'none';
    const theme = localStorage.getItem('cc_theme') || 'light';

    document.getElementById('settingsUserName').value = username;
    document.getElementById('settingsAvatarPreview').src = avatar;
    document.getElementById('settingsAvatarFrame').value = frame;
    document.getElementById('settingsTheme').value = theme;

    // 应用头像框样式
    const preview = document.getElementById('settingsAvatarPreview');
    preview.className = preview.className.replace(/frame-\w+/g, '');
    if (frame !== 'none') {
        preview.classList.add(`frame-${frame}`);
    }

    const modal = new bootstrap.Modal(modalEl, {
        backdrop: true,
        keyboard: true
    });

    // 监听关闭事件，确保正确清理
    modalEl.addEventListener('hidden.bs.modal', function cleanup() {
        const backdrop = document.querySelector('.modal-backdrop');
        if (backdrop) {
            backdrop.remove();
        }
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
        modalEl.removeEventListener('hidden.bs.modal', cleanup);
    }, { once: true });

    modal.show();
}

/**
 * 保存设置
 */
function saveSettings() {
    const username = document.getElementById('settingsUserName').value.trim();
    const avatarPreview = document.getElementById('settingsAvatarPreview').src;
    const frame = document.getElementById('settingsAvatarFrame').value;
    const theme = document.getElementById('settingsTheme').value;

    // 保存用户名
    if (username) {
        localStorage.setItem('cc_username', username);
        const nameElement = document.getElementById('gameUserName');
        if (nameElement) nameElement.textContent = username;
    }

    // 保存头像
    if (avatarPreview && !avatarPreview.includes('default-avatar.png')) {
        localStorage.setItem('cc_avatar_dataurl', avatarPreview);
        const avatarElement = document.getElementById('gameUserAvatar');
        if (avatarElement) {
            avatarElement.src = avatarPreview;
            avatarElement.className = avatarElement.className.replace(/frame-\w+/g, '');
            if (frame !== 'none') {
                avatarElement.classList.add(`frame-${frame}`);
            }
        }
    }

    // 保存头像框
    localStorage.setItem('gameAvatarFrame', frame);

    // 保存主题
    localStorage.setItem('cc_theme', theme);
    document.body.setAttribute('data-bs-theme', theme);

    const modal = bootstrap.Modal.getInstance(document.getElementById('settingsModal'));
    if (modal) modal.hide();
}


/**
 * 绑定底部导航菜单事件
 */
function bindBottomMenuEvents() {
    const storeBtn = document.getElementById('storeBtn');
    const rankingBtn = document.getElementById('rankingBtn');
    const homeBtn = document.getElementById('homeBtn');
    const checkinBtn = document.getElementById('checkinBtn');
    const settingsBtn = document.getElementById('settingsBtn');

    if (storeBtn) {
        storeBtn.addEventListener('click', () => {
            if (typeof switchGameMode === 'function')
                switchGameMode('game-store');
        });
    }

    if (rankingBtn) {
        rankingBtn.addEventListener('click', () => {
            showLeaderboardModal();
        });
    }

    if (homeBtn) {
        homeBtn.addEventListener('click', () => {
            if (typeof switchGameMode === 'function') {
                switchGameMode('game-main-menu');
            }
        });
    }

    if (checkinBtn) {
        checkinBtn.addEventListener('click', () => {
            showFriendsListModal();
        });
    }

    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            showSettingsModal();
        });
    }

    const shareGameBtn = document.getElementById('shareGameBtn');
    if (shareGameBtn) {
        shareGameBtn.addEventListener('click', () => {
            showInviteFriendsModal();
        });
    }
}
