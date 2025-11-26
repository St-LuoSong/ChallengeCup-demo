// =============================================================================
// MorePage 页面逻辑
// 完善各个组件逻辑，层次清晰，便于维护
// 确保用户数据独立性，所有数据操作通过 API
// =============================================================================

/**
 * MorePage 主对象
 * 采用模块化设计，功能清晰分层
 */
const MorePage = {
    // =============================================================================
    // 初始化
    // =============================================================================
    
    /**
     * 初始化页面（支持游客模式）
     */
    async init() {
        try {
            this.showLoading();
            
            // 检查用户登录状态（支持游客模式）
            const user = await this.checkAuth();
            const isGuest = this.isGuestMode();
            
            // 游客模式也允许访问，不重定向
            // if (!user && !isGuest) {
            //     window.location.href = '/Page/LoginPage/login.html';
            //     return;
            // }

            // 加载用户统计数据（游客模式显示默认值）
            await this.loadQuickStats();
            
            // 绑定事件
            this.bindEvents();
            
            this.hideLoading();
        } catch (error) {
            console.error('页面初始化失败:', error);
            this.showError('页面加载失败，请刷新重试');
            this.hideLoading();
        }
    },

    // =============================================================================
    // 认证和用户信息
    // =============================================================================

    /**
     * 检查用户认证状态（支持游客模式）
     * @returns {Promise<Object|null>} 用户信息或 null
     */
    async checkAuth() {
        try {
            const user = await api.auth.me();
            return user;
        } catch (error) {
            // 401是正常的（游客模式），返回null
            if (error.status === 401) {
                return null;
            }
            // 其他错误也返回null，不抛出异常
            return null;
        }
    },

    /**
     * 检查是否是游客模式
     */
    isGuestMode() {
        try {
            return localStorage.getItem('is_guest') === 'true';
        } catch (e) {
            return false;
        }
    },

    // =============================================================================
    // 数据加载（确保用户数据独立性）
    // =============================================================================

    /**
     * 加载快速统计数据
     * 所有数据通过 API 获取，确保用户数据独立性
     */
    async loadQuickStats() {
        try {
            // 并行加载多个数据源
            const [historyData, favoritesData, gameData, checkinData] = await Promise.allSettled([
                api.user.history.list().catch(() => ({ list: [] })),
                api.user.favorites.list().catch(() => []),
                api.game.data.get().catch(() => ({ currentGold: 0 })),
                api.game.checkin.get().catch(() => ({ streakDays: 0 }))
            ]);

            // 更新对话记录数
            const history = historyData.status === 'fulfilled' ? historyData.value : { list: [] };
            const chatCount = Array.isArray(history.list) ? history.list.length : 0;
            this.updateStatCard('stat-chat-count', chatCount);

            // 更新收藏数量
            const favorites = favoritesData.status === 'fulfilled' ? favoritesData.value : [];
            const favoriteCount = Array.isArray(favorites) ? favorites.length : 0;
            this.updateStatCard('stat-favorite-count', favoriteCount);

            // 更新金币数量
            const game = gameData.status === 'fulfilled' ? gameData.value : { currentGold: 0 };
            const goldCount = game.currentGold || 0;
            this.updateStatCard('stat-gold-count', goldCount);

            // 更新连续签到天数
            const checkin = checkinData.status === 'fulfilled' ? checkinData.value : { streakDays: 0 };
            const streakDays = checkin.streakDays || 0;
            this.updateStatCard('stat-checkin-days', streakDays);
        } catch (error) {
            console.error('加载统计数据失败:', error);
            // 失败时显示默认值
            this.updateStatCard('stat-chat-count', '-');
            this.updateStatCard('stat-favorite-count', '-');
            this.updateStatCard('stat-gold-count', '-');
            this.updateStatCard('stat-checkin-days', '-');
        }
    },

    /**
     * 更新统计卡片
     * @param {string} elementId - 元素ID
     * @param {number|string} value - 值
     */
    updateStatCard(elementId, value) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = value;
        }
    },

    // =============================================================================
    // 功能模块
    // =============================================================================

    /**
     * 显示数据统计
     */
    async showStats() {
        const modal = new bootstrap.Modal(document.getElementById('statsModal'));
        const modalBody = document.getElementById('statsModalBody');
        
        // 显示加载状态
        modalBody.innerHTML = `
            <div class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">加载中...</span>
                </div>
                <p class="mt-3">正在加载统计数据...</p>
            </div>
        `;
        
        modal.show();

        try {
            // 加载详细统计数据
            const [historyData, favoritesData, gameData, checkinData] = await Promise.allSettled([
                api.user.history.list().catch(() => ({ list: [] })),
                api.user.favorites.list().catch(() => []),
                api.game.data.get().catch(() => ({ currentGold: 0, totalGold: 0 })),
                api.game.checkin.get().catch(() => ({ streakDays: 0 }))
            ]);

            const history = historyData.status === 'fulfilled' ? historyData.value : { list: [] };
            const favorites = favoritesData.status === 'fulfilled' ? favoritesData.value : [];
            const game = gameData.status === 'fulfilled' ? gameData.value : { currentGold: 0, totalGold: 0 };
            const checkin = checkinData.status === 'fulfilled' ? checkinData.value : { streakDays: 0 };

            // 计算统计数据
            const stats = {
                chatCount: Array.isArray(history.list) ? history.list.length : 0,
                favoriteCount: Array.isArray(favorites) ? favorites.length : 0,
                currentGold: game.currentGold || 0,
                totalGold: game.totalGold || 0,
                streakDays: checkin.streakDays || 0
            };

            // 渲染统计内容
            modalBody.innerHTML = `
                <div class="stats-detail">
                    <div class="stats-detail-item">
                        <div class="label">对话记录总数</div>
                        <div class="value">${stats.chatCount}</div>
                    </div>
                    <div class="stats-detail-item">
                        <div class="label">收藏数量</div>
                        <div class="value">${stats.favoriteCount}</div>
                    </div>
                    <div class="stats-detail-item">
                        <div class="label">当前金币</div>
                        <div class="value">${stats.currentGold}</div>
                    </div>
                    <div class="stats-detail-item">
                        <div class="label">累计金币</div>
                        <div class="value">${stats.totalGold}</div>
                    </div>
                    <div class="stats-detail-item">
                        <div class="label">连续签到</div>
                        <div class="value">${stats.streakDays} 天</div>
                    </div>
                </div>
                <div class="mt-4">
                    <h5><i class="fas fa-info-circle"></i> 使用提示</h5>
                    <ul class="list-unstyled mt-3">
                        <li><i class="fas fa-check text-success"></i> 定期查看统计数据，了解您的使用情况</li>
                        <li><i class="fas fa-check text-success"></i> 通过签到可以获得更多金币奖励</li>
                        <li><i class="fas fa-check text-success"></i> 收藏重要内容，方便随时查看</li>
                    </ul>
                </div>
            `;
        } catch (error) {
            console.error('加载统计数据失败:', error);
            modalBody.innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-triangle"></i> 加载统计数据失败，请稍后重试
                </div>
            `;
        }
    },

    /**
     * 显示个性化设置
     */
    showSettings() {
        // 跳转到用户中心设置页面
        window.location.href = '/Page/UserCenterPage/user.html#settings';
    },

    /**
     * 显示法律资料库
     */
    showLibrary() {
        this.showInfo('法律资料库', '法律资料库功能正在开发中，敬请期待！我们将为您提供丰富的法律条文、案例分析和法律知识。');
    },

    /**
     * 显示学习计划
     */
    showLearningPlan() {
        this.showInfo('学习计划', '学习计划功能正在开发中，敬请期待！您可以制定个人法律学习计划，跟踪学习进度。');
    },

    /**
     * 显示专家咨询
     */
    showConsultation() {
        this.showInfo('专家咨询', '专家咨询功能正在开发中，敬请期待！您可以预约专业律师进行一对一法律咨询。');
    },

    /**
     * 显示移动应用
     */
    showApp() {
        this.showInfo('移动应用', '移动应用正在开发中，敬请期待！下载手机APP，随时随地进行法律咨询。');
    },

    /**
     * 显示更新日志
     */
    async showChangelog() {
        const modal = new bootstrap.Modal(document.getElementById('changelogModal'));
        const modalBody = document.getElementById('changelogModalBody');
        
        // 显示加载状态
        modalBody.innerHTML = `
            <div class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">加载中...</span>
                </div>
                <p class="mt-3">正在加载更新日志...</p>
            </div>
        `;
        
        modal.show();

        try {
            // 尝试从服务器加载更新日志
            const response = await fetch('/CHANGELOG.md');
            let changelogContent = '';
            
            if (response.ok) {
                changelogContent = await response.text();
            } else {
                // 如果文件不存在，使用默认内容
                changelogContent = this.getDefaultChangelog();
            }

            // 解析并渲染更新日志
            const html = this.parseChangelog(changelogContent);
            modalBody.innerHTML = html;
        } catch (error) {
            console.error('加载更新日志失败:', error);
            // 使用默认内容
            const html = this.parseChangelog(this.getDefaultChangelog());
            modalBody.innerHTML = html;
        }
    },

    /**
     * 解析更新日志内容为 HTML
     * @param {string} content - Markdown 格式的更新日志
     * @returns {string} HTML 内容
     */
    parseChangelog(content) {
        // 简单的 Markdown 解析（可以后续优化为完整的 Markdown 解析器）
        const lines = content.split('\n');
        let html = '';
        let currentEntry = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            
            // 版本号标题 (## 或 #)
            if (line.startsWith('## ')) {
                if (currentEntry) {
                    html += '</div>';
                }
                currentEntry = {
                    version: line.replace('## ', ''),
                    date: '',
                    items: []
                };
                html += `<div class="changelog-entry">`;
                html += `<h4><i class="fas fa-tag"></i> ${currentEntry.version}</h4>`;
            }
            // 日期
            else if (line.startsWith('**日期:**') || line.startsWith('**Date:**')) {
                const date = line.replace(/\*\*.*?:\*\*/, '').trim();
                if (currentEntry) {
                    currentEntry.date = date;
                    html += `<div class="version-date"><i class="fas fa-calendar"></i> ${date}</div>`;
                }
            }
            // 列表项
            else if (line.startsWith('- ') || line.startsWith('* ')) {
                const item = line.replace(/^[-*] /, '').trim();
                let className = '';
                if (item.includes('新增') || item.includes('Added') || item.includes('添加')) {
                    className = 'added';
                } else if (item.includes('修复') || item.includes('Fixed') || item.includes('修复')) {
                    className = 'fixed';
                } else if (item.includes('改进') || item.includes('Changed') || item.includes('更新')) {
                    className = 'changed';
                }
                html += `<li class="${className}">${item}</li>`;
            }
            // 其他内容
            else if (line && currentEntry) {
                html += `<p>${line}</p>`;
            }
        }

        if (currentEntry) {
            html += '</div>';
        }

        // 如果没有解析到内容，使用默认格式
        if (!html) {
            html = this.getDefaultChangelogHTML();
        }

        return html || '<p>暂无更新日志</p>';
    },

    /**
     * 获取默认更新日志内容
     * @returns {string} 默认更新日志
     */
    getDefaultChangelog() {
        return `## v1.0.0
**日期:** 2024-01-01

- 新增：MorePage 页面功能完善
- 新增：用户数据统计功能
- 新增：更新日志查看功能
- 改进：优化 UI 界面设计
- 改进：提升用户体验
- 修复：用户数据独立性问题
`;
    },

    /**
     * 获取默认更新日志 HTML
     * @returns {string} HTML 内容
     */
    getDefaultChangelogHTML() {
        return `
            <div class="changelog-entry">
                <h4><i class="fas fa-tag"></i> v1.0.0</h4>
                <div class="version-date"><i class="fas fa-calendar"></i> 2024-01-01</div>
                <ul>
                    <li class="added">新增：MorePage 页面功能完善</li>
                    <li class="added">新增：用户数据统计功能</li>
                    <li class="added">新增：更新日志查看功能</li>
                    <li class="changed">改进：优化 UI 界面设计</li>
                    <li class="changed">改进：提升用户体验</li>
                    <li class="fixed">修复：用户数据独立性问题</li>
                </ul>
            </div>
        `;
    },

    // =============================================================================
    // 导航功能
    // =============================================================================

    /**
     * 跳转到用户中心
     */
    goToUserCenter() {
        window.location.href = '/Page/UserCenterPage/user.html';
    },

    /**
     * 跳转到聊天页面
     */
    goToChat() {
        window.location.href = '/';
    },

    /**
     * 跳转到游戏页面
     */
    goToGame() {
        window.location.href = '/Page/GAME_Demo1_Page/game.html';
    },

    /**
     * 跳转到历史记录
     */
    goToHistory() {
        window.location.href = '/Page/UserCenterPage/user.html#history';
    },

    /**
     * 跳转到收藏
     */
    goToFavorites() {
        window.location.href = '/Page/FavoritePage/favorite.html';
    },

    // =============================================================================
    // 工具函数
    // =============================================================================

    /**
     * 显示信息提示
     * @param {string} title - 标题
     * @param {string} message - 消息
     */
    showInfo(title, message) {
        alert(`${title}\n\n${message}`);
    },

    /**
     * 显示加载状态
     */
    showLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.classList.add('show');
        }
    },

    /**
     * 隐藏加载状态
     */
    hideLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.classList.remove('show');
        }
    },

    /**
     * 显示错误提示
     * @param {string} message - 错误消息
     */
    showError(message) {
        const container = document.getElementById('alert-container');
        if (container) {
            container.innerHTML = `
                <div class="alert alert-danger alert-dismissible fade show" role="alert">
                    <i class="fas fa-exclamation-triangle"></i> ${message}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
            // 5秒后自动关闭
            setTimeout(() => {
                container.innerHTML = '';
            }, 5000);
        } else {
            alert(message);
        }
    },

    /**
     * 绑定事件
     */
    bindEvents() {
        // 卡片点击效果
        const cards = document.querySelectorAll('.feature-card');
        cards.forEach(card => {
            card.addEventListener('click', function(e) {
                if (!e.target.closest('.feature-btn')) {
                    const btn = this.querySelector('.feature-btn');
                    if (btn) {
                        btn.click();
                    }
                }
            });
        });

        // 模态框关闭时清理内容
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            modal.addEventListener('hidden.bs.modal', function() {
                const body = this.querySelector('.modal-body');
                if (body) {
                    body.innerHTML = '';
                }
            });
        });
    }
};

// =============================================================================
// 页面加载完成后初始化
// =============================================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => MorePage.init());
} else {
    MorePage.init();
}

// 导出到全局（兼容性）
window.MorePage = MorePage;
