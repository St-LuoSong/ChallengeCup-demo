// =============================================================================
// FavoritePage 页面逻辑
// 完善各个组件逻辑，层次清晰，便于维护
// 确保用户数据独立性，所有数据操作通过 API
// 支持 Markdown、LaTeX、代码高亮等多种格式
// =============================================================================

// 配置 Markdown 解析器
marked.setOptions({
    highlight: function (code, lang) {
        if (typeof hljs === 'undefined' || !hljs) {
            return code;
        }
        try {
            if (lang && hljs.getLanguage(lang)) {
                return hljs.highlight(code, { language: lang }).value;
            }
            return hljs.highlightAuto(code).value;
        } catch (err) {
            console.warn('hljs highlight error:', err);
            return code;
        }
    },
    breaks: true,
    gfm: true
});

/**
 * FavoritePage 主对象
 * 采用模块化设计，功能清晰分层
 */
const FavoritePage = {
    // =============================================================================
    // 数据状态
    // =============================================================================
    
    allFavorites: [],           // 所有收藏数据
    filteredFavorites: [],      // 筛选后的收藏数据
    currentFilter: 'all',       // 当前筛选条件
    searchQuery: '',            // 当前搜索关键词

    // =============================================================================
    // 初始化
    // =============================================================================
    
    /**
     * 初始化页面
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

            // 绑定事件
            this.bindEvents();
            
            // 加载收藏数据（支持游客模式）
            await this.loadFavorites();
            
            this.hideLoading();
        } catch (error) {
            console.error('页面初始化失败:', error);
            this.showError('页面加载失败，请刷新重试');
            this.hideLoading();
        }
    },

    // =============================================================================
    // 认证检查
    // =============================================================================

    /**
     * 检查用户登录状态（支持游客模式）
     */
    async checkAuth() {
        try {
            const response = await fetch('/api/auth/me', {
                method: 'GET',
                credentials: 'include'
            });
            if (!response.ok || response.status === 401) {
                return null;
            }
            // 检查响应内容类型
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                return null;
            }
            return await response.json();
        } catch (error) {
            // 静默处理错误（游客模式是正常的）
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

    /**
     * 从localStorage加载游客收藏数据
     */
    loadGuestFavorites() {
        try {
            const guestData = localStorage.getItem('guest_favorites');
            if (guestData) {
                const data = JSON.parse(guestData);
                // 检查是否过期
                if (data.expiresAt && data.expiresAt > Date.now()) {
                    return data.favorites || [];
                } else {
                    // 过期，清除数据
                    localStorage.removeItem('guest_favorites');
                    return [];
                }
            }
            return [];
        } catch (e) {
            return [];
        }
    },

    /**
     * 保存游客收藏数据到localStorage
     */
    saveGuestFavorites(favorites) {
        try {
            const guestData = {
                favorites: favorites,
                expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7天有效期
            };
            localStorage.setItem('guest_favorites', JSON.stringify(guestData));
        } catch (e) {
            console.error('保存游客收藏失败:', e);
        }
    },

    // =============================================================================
    // 事件绑定
    // =============================================================================

    /**
     * 绑定所有事件监听器
     */
    bindEvents() {
        // 搜索框回车事件
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.search();
                }
            });
            
            // 实时搜索（可选）
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.trim();
                if (query.length === 0) {
                    this.clearSearch();
                }
            });
        }
    },

    // =============================================================================
    // 数据加载（确保用户数据独立性）
    // =============================================================================

    /**
     * 加载收藏列表
     * 支持游客模式（从localStorage加载）和登录用户（从API加载）
     */
    async loadFavorites() {
        const favoriteList = document.getElementById('favoriteList');
        const emptyState = document.getElementById('emptyState');

        // 显示加载状态
        if (favoriteList) {
            favoriteList.innerHTML = '<div class="text-center p-4"><div class="spinner-border text-primary" role="status"></div><p class="mt-2 text-muted">正在加载收藏...</p></div>';
            favoriteList.style.display = 'block';
        }
        if (emptyState) {
            emptyState.style.display = 'none';
        }

        const isGuest = this.isGuestMode();

        try {
            let favorites = [];

            if (isGuest) {
                // 游客模式：从localStorage加载
                favorites = this.loadGuestFavorites();
            } else {
                // 登录用户：从API加载
                const response = await fetch('/api/user/favorites', {
                    method: 'GET',
                    credentials: 'include'
                });

                if (!response.ok) {
                    // 401错误是正常的（游客模式），返回空数组
                    if (response.status === 401) {
                        favorites = [];
                    } else {
                        // 检查响应内容类型
                        const contentType = response.headers.get('content-type');
                        if (contentType && contentType.includes('application/json')) {
                            const errorData = await response.json();
                            throw new Error(`加载失败: ${response.status} - ${errorData.error || ''}`);
                        } else {
                            // 非JSON响应，可能是HTML（被重定向），返回空数组
                            favorites = [];
                        }
                    }
                } else {
                    // 检查响应内容类型
                    const contentType = response.headers.get('content-type');
                    if (contentType && contentType.includes('application/json')) {
                        favorites = await response.json();
                    } else {
                        // 非JSON响应，返回空数组
                        favorites = [];
                    }
                }
            }

            // 确保 favorites 是数组
            if (!Array.isArray(favorites)) {
                console.error('收藏数据格式错误:', favorites);
                favorites = [];
            }

            // 保存所有收藏数据
            this.allFavorites = favorites;
            this.filteredFavorites = [...favorites];

            // 更新统计信息
            this.updateStats();

            // 应用当前筛选和搜索
            this.applyFilters();

        } catch (error) {
            console.error('加载收藏错误:', error);
            // 出错时显示空状态，不显示错误（游客模式是正常的）
            this.showEmptyState();
        }
    },

    /**
     * 更新统计信息
     */
    updateStats() {
        const total = this.allFavorites.length;
        document.getElementById('total-favorites').textContent = total;

        // 计算今日收藏
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayCount = this.allFavorites.filter(item => {
            const itemDate = new Date(item.timestamp || item.created_at);
            itemDate.setHours(0, 0, 0, 0);
            return itemDate.getTime() === today.getTime();
        }).length;
        document.getElementById('today-favorites').textContent = todayCount;

        // 计算最近7天收藏
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekCount = this.allFavorites.filter(item => {
            const itemDate = new Date(item.timestamp || item.created_at);
            return itemDate >= weekAgo;
        }).length;
        document.getElementById('recent-favorites').textContent = weekCount;
    },

    // =============================================================================
    // 搜索和筛选
    // =============================================================================

    /**
     * 搜索收藏
     */
    search() {
        const searchInput = document.getElementById('search-input');
        const query = searchInput ? searchInput.value.trim() : '';
        this.searchQuery = query;
        this.applyFilters();
    },

    /**
     * 清除搜索
     */
    clearSearch() {
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.value = '';
        }
        this.searchQuery = '';
        this.applyFilters();
    },

    /**
     * 筛选收藏
     * @param {string} filter - 筛选类型 (all, today, week, month)
     */
    filter(filter) {
        this.currentFilter = filter;
        
        // 更新筛选按钮状态
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.filter === filter) {
                btn.classList.add('active');
            }
        });
        
        this.applyFilters();
    },

    /**
     * 应用筛选和搜索
     */
    applyFilters() {
        let filtered = [...this.allFavorites];

        // 应用时间筛选
        if (this.currentFilter !== 'all') {
            const now = new Date();
            filtered = filtered.filter(item => {
                const itemDate = new Date(item.timestamp || item.created_at);
                
                switch (this.currentFilter) {
                    case 'today':
                        return itemDate.toDateString() === now.toDateString();
                    case 'week':
                        const weekAgo = new Date();
                        weekAgo.setDate(weekAgo.getDate() - 7);
                        return itemDate >= weekAgo;
                    case 'month':
                        const monthAgo = new Date();
                        monthAgo.setMonth(monthAgo.getMonth() - 1);
                        return itemDate >= monthAgo;
                    default:
                        return true;
                }
            });
        }

        // 应用搜索
        if (this.searchQuery) {
            const query = this.searchQuery.toLowerCase();
            filtered = filtered.filter(item => {
                const title = (item.title || '').toLowerCase();
                const content = (item.content || '').toLowerCase();
                return title.includes(query) || content.includes(query);
            });
        }

        this.filteredFavorites = filtered;
        this.renderFavorites();
    },

    // =============================================================================
    // 渲染
    // =============================================================================

    /**
     * 渲染收藏列表
     */
    renderFavorites() {
        const favoriteList = document.getElementById('favoriteList');
        const emptyState = document.getElementById('emptyState');
        const noResults = document.getElementById('noResults');

        if (!favoriteList) return;

        if (this.filteredFavorites.length === 0) {
            favoriteList.style.display = 'none';
            if (this.searchQuery || this.currentFilter !== 'all') {
                // 显示无搜索结果
                if (emptyState) emptyState.style.display = 'none';
                if (noResults) noResults.style.display = 'block';
            } else {
                // 显示空状态
                if (emptyState) emptyState.style.display = 'block';
                if (noResults) noResults.style.display = 'none';
            }
            return;
        }

        favoriteList.style.display = 'block';
        if (emptyState) emptyState.style.display = 'none';
        if (noResults) noResults.style.display = 'none';

        // 转义 HTML 以防止 XSS
        const escapeHtml = (text) => {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        };

        favoriteList.innerHTML = this.filteredFavorites.map((item) => {
            const safeTitle = escapeHtml(item.title || '（无标题）');
            const content = item.content || '';
            const summary = content.length > 150
                ? content.substring(0, 150) + '...'
                : content;
            const safeSummary = escapeHtml(summary);
            
            const favoriteId = item.favoriteId || item.id;
            const itemId = String(favoriteId || '');
            
            // 格式化时间
            let timeStr = '';
            if (item.timestamp || item.created_at) {
                try {
                    const date = new Date(item.timestamp || item.created_at);
                    timeStr = date.toLocaleString('zh-CN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                } catch (e) {
                    timeStr = String(item.timestamp || item.created_at);
                }
            }

            return `
                <div class="favorite-item" data-id="${itemId}">
                    <div class="favorite-header" onclick="FavoritePage.toggleContent('${itemId}')">
                        <div class="favorite-title">
                            <i class="fas fa-bookmark"></i> ${safeTitle}
                        </div>
                        <div class="favorite-summary">${safeSummary}</div>
                        <div class="expand-icon">
                            <i class="fas fa-chevron-down"></i>
                        </div>
                    </div>
                    <div class="favorite-content" id="content-${itemId}" style="display: none;">
                        <div class="markdown-content">${this.renderContent(content)}</div>
                    </div>
                    <div class="favorite-meta">
                        <span class="favorite-time">
                            <i class="fas fa-clock"></i> ${timeStr}
                        </span>
                        <div class="action-buttons">
                            <button class="btn btn-sm btn-outline-primary" onclick="FavoritePage.toggleContent('${itemId}', event)">
                                <i class="fas fa-eye"></i> 查看详情
                            </button>
                            <button class="btn btn-sm btn-outline-success" onclick="FavoritePage.copyContent('${itemId}', event)">
                                <i class="fas fa-copy"></i> 复制
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="FavoritePage.removeFavorite('${itemId}', event)">
                                <i class="fas fa-trash"></i> 删除
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // 渲染 Markdown、代码高亮和 LaTeX
        this.renderMarkdownAndLatex();
    },

    /**
     * 渲染内容（支持 Markdown）
     * @param {string} content - 原始内容
     * @returns {string} 渲染后的 HTML
     */
    renderContent(content) {
        if (!content) return '';
        
        try {
            // 使用 marked 渲染 Markdown
            if (typeof marked !== 'undefined' && marked.parse) {
                return marked.parse(content);
            } else {
                // 如果 marked 未加载，转义 HTML 后返回
                const div = document.createElement('div');
                div.textContent = content;
                return div.innerHTML.replace(/\n/g, '<br>');
            }
        } catch (error) {
            console.error('Markdown 渲染错误:', error);
            const div = document.createElement('div');
            div.textContent = content;
            return div.innerHTML.replace(/\n/g, '<br>');
        }
    },

    /**
     * 渲染 Markdown、代码高亮和 LaTeX
     */
    renderMarkdownAndLatex() {
        // 代码高亮
        if (typeof hljs !== 'undefined' && hljs) {
            document.querySelectorAll('.markdown-content pre code').forEach((block) => {
                if (block.classList.contains('hljs')) {
                    return; // 已经高亮过
                }
                
                try {
                    if (typeof hljs.highlightElement === 'function') {
                        hljs.highlightElement(block);
                    } else if (typeof hljs.highlightBlock === 'function') {
                        hljs.highlightBlock(block);
                    }
                } catch (err) {
                    console.warn('代码高亮失败:', err);
                }
            });
        }

        // LaTeX 公式渲染
        if (typeof renderMathInElement !== 'undefined') {
            document.querySelectorAll('.markdown-content').forEach(element => {
                try {
                    renderMathInElement(element, {
                        delimiters: [
                            {left: '$$', right: '$$', display: true},
                            {left: '$', right: '$', display: false},
                            {left: '\\[', right: '\\]', display: true},
                            {left: '\\(', right: '\\)', display: false}
                        ],
                        throwOnError: false
                    });
                } catch (err) {
                    console.warn('LaTeX 渲染失败:', err);
                }
            });
        } else if (typeof katex !== 'undefined') {
            // 手动处理 LaTeX
            document.querySelectorAll('.markdown-content').forEach(element => {
                this.renderLatexFormulas(element);
            });
        }
    },

    /**
     * 手动渲染 LaTeX 公式（当 auto-render 不可用时）
     * @param {HTMLElement} container - 容器元素
     */
    renderLatexFormulas(container) {
        // 处理块级公式 $$...$$
        const blockPattern = /\$\$([^$]+?)\$\$/g;
        container.innerHTML = container.innerHTML.replace(blockPattern, (match, formula) => {
            try {
                return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false });
            } catch (e) {
                return match;
            }
        });

        // 处理行内公式 $...$
        const inlinePattern = /\$([^$\n]+?)\$/g;
        container.innerHTML = container.innerHTML.replace(inlinePattern, (match, formula) => {
            try {
                return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false });
            } catch (e) {
                return match;
            }
        });
    },

    // =============================================================================
    // 交互功能
    // =============================================================================

    /**
     * 切换内容展开/折叠
     * @param {string} id - 收藏项 ID
     * @param {Event} event - 事件对象
     */
    toggleContent(id, event) {
        if (event) {
            event.stopPropagation();
        }

        const contentElement = document.getElementById(`content-${id}`);
        const itemElement = document.querySelector(`.favorite-item[data-id="${id}"]`);
        if (!contentElement || !itemElement) return;

        const expandIcon = itemElement.querySelector('.expand-icon i');
        const isExpanded = contentElement.style.display !== 'none';

        if (isExpanded) {
            contentElement.style.display = 'none';
            if (expandIcon) {
                expandIcon.className = 'fas fa-chevron-down';
            }
        } else {
            contentElement.style.display = 'block';
            if (expandIcon) {
                expandIcon.className = 'fas fa-chevron-up';
            }
            
            // 如果内容还未渲染，重新渲染
            setTimeout(() => {
                this.renderMarkdownAndLatex();
            }, 100);
        }
    },

    /**
     * 复制内容
     * @param {string} id - 收藏项 ID
     * @param {Event} event - 事件对象
     */
    async copyContent(id, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }

        const item = this.filteredFavorites.find(f => String(f.favoriteId || f.id) === id);
        if (!item) return;

        const content = item.content || item.title || '';
        
        try {
            await navigator.clipboard.writeText(content);
            this.showSuccess('内容已复制到剪贴板');
        } catch (error) {
            console.error('复制失败:', error);
            // 降级方案
            const textarea = document.createElement('textarea');
            textarea.value = content;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                this.showSuccess('内容已复制到剪贴板');
            } catch (e) {
                this.showError('复制失败，请手动复制');
            }
            document.body.removeChild(textarea);
        }
    },

    /**
     * 删除收藏
     * @param {string} id - 收藏项 ID
     * @param {Event} event - 事件对象
     */
    async removeFavorite(id, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }

        if (!confirm('确定要删除这个收藏吗？删除后无法恢复。')) {
            return;
        }

        const itemElement = document.querySelector(`.favorite-item[data-id="${id}"]`);
        if (itemElement) {
            const deleteBtn = itemElement.querySelector('.btn-outline-danger');
            if (deleteBtn) {
                deleteBtn.disabled = true;
                deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 删除中...';
            }
        }

        try {
            const response = await fetch(`/api/user/favorites/${id}`, {
                method: 'DELETE',
                credentials: 'include'
            });

            if (!response.ok) {
                if (response.status === 401) {
                    window.location.href = '/Page/LoginPage/login.html';
                    return;
                }
                
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || '删除失败');
            }

            // 删除成功
            this.showSuccess('收藏已删除');
            
            // 从数据中移除
            this.allFavorites = this.allFavorites.filter(item => 
                String(item.favoriteId || item.id) !== id
            );
            
            // 重新应用筛选
            this.applyFilters();
            
        } catch (error) {
            console.error('删除收藏错误:', error);
            this.showError(error.message || '删除失败，请稍后重试');
            
            // 恢复按钮状态
            if (itemElement) {
                const deleteBtn = itemElement.querySelector('.btn-outline-danger');
                if (deleteBtn) {
                    deleteBtn.disabled = false;
                    deleteBtn.innerHTML = '<i class="fas fa-trash"></i> 删除';
                }
            }
        }
    },

    // =============================================================================
    // UI 反馈
    // =============================================================================

    /**
     * 显示加载状态
     */
    showLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.style.display = 'flex';
        }
    },

    /**
     * 隐藏加载状态
     */
    hideLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    },

    /**
     * 显示空状态
     */
    showEmptyState() {
        const favoriteList = document.getElementById('favoriteList');
        const emptyState = document.getElementById('emptyState');
        if (favoriteList) favoriteList.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
    },

    /**
     * 显示错误消息
     */
    showError(message) {
        this.showAlert(message, 'danger');
    },

    /**
     * 显示成功消息
     */
    showSuccess(message) {
        this.showAlert(message, 'success');
    },

    /**
     * 显示提示消息
     */
    showAlert(message, type = 'info') {
        const container = document.getElementById('alert-container');
        if (!container) return;

        const alert = document.createElement('div');
        alert.className = `alert alert-${type} alert-dismissible fade show`;
        alert.setAttribute('role', 'alert');
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        `;

        container.appendChild(alert);

        // 3秒后自动消失
        setTimeout(() => {
            if (alert.parentNode) {
                alert.remove();
            }
        }, 3000);
    }
};

// =============================================================================
// 页面加载完成后初始化
// =============================================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        FavoritePage.init();
    });
} else {
    FavoritePage.init();
}
