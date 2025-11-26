// =============================================================================
// HelpPage 页面逻辑
// 完善各个组件逻辑，层次清晰，便于维护
// 确保用户数据独立性，所有数据操作通过 API
// =============================================================================

/**
 * HelpPage 主对象
 * 采用模块化设计，功能清晰分层
 */
const HelpPage = {
    // =============================================================================
    // 初始化
    // =============================================================================
    
    /**
     * 初始化页面
     */
    async init() {
        try {
            this.showLoading();
            
            // 绑定事件
            this.bindEvents();
            
            // 初始化搜索功能
            this.initSearch();
            
            // 初始化折叠面板
            this.initSections();
            
            this.hideLoading();
        } catch (error) {
            console.error('页面初始化失败:', error);
            this.showError('页面加载失败，请刷新重试');
            this.hideLoading();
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
        const searchInput = document.getElementById('help-search');
        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.searchHelp();
                }
            });
        }

        // 窗口大小改变时调整布局
        window.addEventListener('resize', () => {
            this.handleResize();
        });
    },

    /**
     * 初始化搜索功能
     */
    initSearch() {
        const searchInput = document.getElementById('help-search');
        if (searchInput) {
            // 实时搜索提示（可选）
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.trim();
                if (query.length > 0) {
                    // 可以在这里添加实时搜索提示
                }
            });
        }
    },

    /**
     * 初始化折叠面板
     */
    initSections() {
        // 默认展开第一个常见问题部分
        const firstSection = document.querySelector('.help-section-card .section-header');
        if (firstSection) {
            // 可以设置默认展开状态
        }
    },

    // =============================================================================
    // 搜索功能
    // =============================================================================

    /**
     * 搜索帮助内容
     */
    searchHelp() {
        const searchInput = document.getElementById('help-search');
        const query = searchInput ? searchInput.value.trim() : '';

        if (!query) {
            this.showInfo('请输入搜索关键词');
            return;
        }

        // 执行搜索
        this.performSearch(query);
    },

    /**
     * 执行搜索
     * @param {string} query - 搜索关键词
     */
    performSearch(query) {
        // 获取所有可搜索的内容
        const searchableElements = document.querySelectorAll('.faq-question, .faq-answer, .feature-item, .tip-content, .security-content');
        
        let found = false;
        let firstMatch = null;

        // 清除之前的高亮
        this.clearHighlights();

        // 搜索并高亮
        searchableElements.forEach(element => {
            const text = element.textContent.toLowerCase();
            if (text.includes(query.toLowerCase())) {
                found = true;
                if (!firstMatch) {
                    firstMatch = element;
                }
                
                // 高亮匹配的文本
                this.highlightText(element, query);
                
                // 展开包含匹配项的父容器
                this.expandParent(element);
            }
        });

        if (found) {
            // 滚动到第一个匹配项
            if (firstMatch) {
                firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            this.showSuccess(`找到 ${this.countMatches(query)} 个相关结果`);
        } else {
            this.showWarning('未找到相关内容，请尝试其他关键词');
        }
    },

    /**
     * 高亮文本
     * @param {HTMLElement} element - 元素
     * @param {string} query - 搜索关键词
     */
    highlightText(element, query) {
        const text = element.innerHTML;
        const regex = new RegExp(`(${query})`, 'gi');
        element.innerHTML = text.replace(regex, '<mark class="search-highlight">$1</mark>');
    },

    /**
     * 清除高亮
     */
    clearHighlights() {
        const highlights = document.querySelectorAll('.search-highlight');
        highlights.forEach(highlight => {
            const parent = highlight.parentNode;
            parent.replaceChild(document.createTextNode(highlight.textContent), highlight);
            parent.normalize();
        });
    },

    /**
     * 展开父容器
     * @param {HTMLElement} element - 元素
     */
    expandParent(element) {
        // 找到包含该元素的 help-content
        let parent = element.closest('.help-content');
        if (parent) {
            parent.classList.add('active');
            // 更新父容器的 section-header 图标
            const sectionHeader = parent.previousElementSibling;
            if (sectionHeader && sectionHeader.classList.contains('section-header')) {
                const toggleIcon = sectionHeader.querySelector('.toggle-icon i');
                if (toggleIcon) {
                    toggleIcon.className = 'fas fa-chevron-up';
                }
            }
        }
    },

    /**
     * 统计匹配数量
     * @param {string} query - 搜索关键词
     * @returns {number} 匹配数量
     */
    countMatches(query) {
        const searchableElements = document.querySelectorAll('.faq-question, .faq-answer, .feature-item, .tip-content, .security-content');
        let count = 0;
        searchableElements.forEach(element => {
            const text = element.textContent.toLowerCase();
            if (text.includes(query.toLowerCase())) {
                count++;
            }
        });
        return count;
    },

    // =============================================================================
    // 折叠面板控制
    // =============================================================================

    /**
     * 切换章节展开/折叠
     * @param {HTMLElement} header - 章节头部元素
     */
    toggleSection(header) {
        const content = header.nextElementSibling;
        const icon = header.querySelector('.toggle-icon i');
        
        if (!content || !content.classList.contains('help-content')) {
            return;
        }

        if (content.classList.contains('active')) {
            content.classList.remove('active');
            if (icon) {
                icon.className = 'fas fa-chevron-down';
            }
        } else {
            // 可选：关闭其他所有section（手风琴效果）
            // this.closeAllSections();
            
            // 打开当前section
            content.classList.add('active');
            if (icon) {
                icon.className = 'fas fa-chevron-up';
            }
        }
    },

    /**
     * 切换FAQ项展开/折叠
     * @param {HTMLElement} question - 问题元素
     */
    toggleFaq(question) {
        const answer = question.nextElementSibling;
        const toggleIcon = question.querySelector('.faq-toggle');
        
        if (!answer || !answer.classList.contains('faq-answer')) {
            return;
        }

        if (answer.classList.contains('active')) {
            answer.classList.remove('active');
            if (toggleIcon) {
                toggleIcon.className = 'fas fa-chevron-down faq-toggle';
            }
        } else {
            // 打开当前答案
            answer.classList.add('active');
            if (toggleIcon) {
                toggleIcon.className = 'fas fa-chevron-up faq-toggle';
            }
        }
    },

    /**
     * 关闭所有章节（手风琴效果）
     */
    closeAllSections() {
        document.querySelectorAll('.help-content').forEach(content => {
            content.classList.remove('active');
        });
        document.querySelectorAll('.section-header .toggle-icon i').forEach(icon => {
            icon.className = 'fas fa-chevron-down';
        });
    },

    // =============================================================================
    // 响应式处理
    // =============================================================================

    /**
     * 处理窗口大小改变
     */
    handleResize() {
        // 可以在这里添加响应式逻辑
        // 例如：调整卡片布局、隐藏/显示某些元素等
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
     * 显示错误消息
     * @param {string} message - 错误消息
     */
    showError(message) {
        this.showAlert(message, 'danger');
    },

    /**
     * 显示成功消息
     * @param {string} message - 成功消息
     */
    showSuccess(message) {
        this.showAlert(message, 'success');
    },

    /**
     * 显示警告消息
     * @param {string} message - 警告消息
     */
    showWarning(message) {
        this.showAlert(message, 'warning');
    },

    /**
     * 显示信息消息
     * @param {string} message - 信息消息
     */
    showInfo(message) {
        this.showAlert(message, 'info');
    },

    /**
     * 显示提示消息
     * @param {string} message - 消息内容
     * @param {string} type - 消息类型 (success, danger, warning, info)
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
        HelpPage.init();
    });
} else {
    HelpPage.init();
}

