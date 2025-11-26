// 显示错题收集弹窗（参考知识问答页面样式，支持分页）
function showWrongQuestionsModal() {
    // 加载错题集
    loadWrongSet();
    
    // 创建弹窗HTML（参考知识问答页面样式）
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
            showCustomConfirmModal(
                '确认删除',
                '确定要删除所有错题记录吗？此操作不可恢复。',
                () => {
                    wrongSet = [];
                    saveWrongSet();
                    renderWrongQuestionsList(1);
                }
            );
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

// 渲染错题列表（参考知识问答页面样式，支持分页）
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
    
    // 绑定删除按钮事件（使用自定义确认弹窗）
    modalBody.querySelectorAll('button[data-action="delete"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const itemId = btn.getAttribute('data-id');
            showCustomConfirmModal(
                '确认删除',
                '确定要删除这条错题记录吗？',
                () => {
                    wrongSet = wrongSet.filter(x => x.id !== itemId);
                    saveWrongSet();
                    // 重新计算当前页
                    const newTotalPages = Math.ceil(wrongSet.length / WRONG_ITEMS_PER_PAGE);
                    const newPage = currentWrongPage > newTotalPages && newTotalPages > 0 ? newTotalPages : currentWrongPage;
                    renderWrongQuestionsList(newPage);
                }
            );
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