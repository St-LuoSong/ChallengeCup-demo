// =============================================================================
// 好友功能模块
// =============================================================================

// 好友列表分页相关变量
let currentFriendsPage = 1;
const FRIENDS_PER_PAGE = 10;

// 好友请求频率限制
const FRIEND_REQUEST_LIMIT = 5; // 1分钟内最多5次
const FRIEND_REQUEST_WINDOW = 60 * 1000; // 1分钟（毫秒）
let friendRequestHistory = []; // 存储请求时间戳

/**
 * 显示好友列表模态窗口（带左侧边栏）
 */
async function showFriendsListModal() {
    // 检查登录状态
    if (!window.isUserLoggedIn) {
        showCustomConfirmModal('提示', '请先登录后再查看好友列表', () => {});
        return;
    }
    
    // 创建弹窗HTML（带左侧边栏）
    const modalHtml = `
        <div id="friendsListModal" class="friends-modal-overlay">
            <div class="friends-modal">
                <div class="friends-modal-header">
                    <h4 class="mb-0">
                        <i class="bi bi-people-fill me-2"></i>好友管理
                    </h4>
                    <button type="button" class="btn-close" id="closeFriendsModalBtn" aria-label="Close">
                        <i class="bi bi-x-lg"></i>
                    </button>
                </div>
                <div class="friends-modal-content-wrapper">
                    <div class="friends-sidebar">
                        <div class="sidebar-menu">
                            <button class="sidebar-menu-item active" data-tab="my-friends">
                                <i class="bi bi-people-fill"></i>
                                <span>我的好友</span>
                            </button>
                            <button class="sidebar-menu-item" data-tab="invitations">
                                <i class="bi bi-envelope-fill"></i>
                                <span>申请列表</span>
                                <span class="badge-count" id="invitationBadge" style="display: none;">0</span>
                            </button>
                            <button class="sidebar-menu-item" data-tab="add-friend">
                                <i class="bi bi-person-plus-fill"></i>
                                <span>添加好友</span>
                            </button>
                            <button class="sidebar-menu-item" data-tab="blocked">
                                <i class="bi bi-person-x-fill"></i>
                                <span>黑名单</span>
                            </button>
                        </div>
                    </div>
                    <div class="friends-main-content">
                        <div class="friends-modal-body" id="friendsModalBody">
                            <div class="loading-state">
                                <i class="bi bi-arrow-repeat spin"></i>
                                <p>加载中...</p>
                            </div>
                        </div>
                        <div class="friends-modal-footer" id="friendsModalFooter">
                            <!-- 分页栏将在这里动态生成 -->
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // 移除旧的弹窗（如果存在）
    const oldModal = document.getElementById('friendsListModal');
    if (oldModal) {
        oldModal.remove();
    }
    
    // 添加新弹窗到body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 绑定关闭按钮
    const closeBtn = document.getElementById('closeFriendsModalBtn');
    const overlay = document.getElementById('friendsListModal');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            // 停止自动刷新
            stopFriendsListAutoRefresh();
            if (overlay) overlay.remove();
        });
    }
    
    // 点击遮罩层关闭
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                // 停止自动刷新
                stopFriendsListAutoRefresh();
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
    
    // 绑定侧边栏菜单项
    const sidebarItems = overlay.querySelectorAll('.sidebar-menu-item');
    sidebarItems.forEach(item => {
        item.addEventListener('click', () => {
            // 移除所有活动状态
            sidebarItems.forEach(i => i.classList.remove('active'));
            // 添加当前活动状态
            item.classList.add('active');
            // 切换标签页
            const tab = item.getAttribute('data-tab');
            switchFriendsTab(tab);
        });
    });
    
    // 加载默认标签页（我的好友）
    await switchFriendsTab('my-friends');
    
    // 检查并更新申请数量徽章
    await updateInvitationBadge();
}

/**
 * 更新申请数量徽章
 */
async function updateInvitationBadge() {
    try {
        const resp = await fetch('/api/friends/invitations/received', {
            method: 'GET',
            credentials: 'include'
        });
        
        if (resp.ok) {
            const data = await resp.json();
            const { invitations } = data;
            const invitationBadge = document.getElementById('invitationBadge');
            
            if (invitationBadge) {
                if (invitations && invitations.length > 0) {
                    invitationBadge.textContent = invitations.length;
                    invitationBadge.style.display = 'inline-block';
                } else {
                    invitationBadge.style.display = 'none';
                }
            }
        }
    } catch (e) {
        // 静默失败，不影响主功能
        console.debug('更新申请徽章失败:', e);
    }
}

// 当前活动的好友标签页
let currentFriendsTab = 'my-friends';

// 好友列表自动刷新定时器
let friendsListRefreshTimer = null;

/**
 * 启动好友列表自动刷新（仅在好友列表标签页时）
 */
function startFriendsListAutoRefresh() {
    // 清除现有定时器
    if (friendsListRefreshTimer) {
        clearInterval(friendsListRefreshTimer);
        friendsListRefreshTimer = null;
    }
    
    // 如果当前在好友列表标签页，每30秒自动刷新一次
    if (currentFriendsTab === 'my-friends') {
        friendsListRefreshTimer = setInterval(async () => {
            if (currentFriendsTab === 'my-friends') {
                const currentPage = currentFriendsPage || 1;
                await loadFriendsList(currentPage);
            }
        }, 30000); // 30秒刷新一次
    }
}

/**
 * 停止好友列表自动刷新
 */
function stopFriendsListAutoRefresh() {
    if (friendsListRefreshTimer) {
        clearInterval(friendsListRefreshTimer);
        friendsListRefreshTimer = null;
    }
}

/**
 * 切换好友标签页
 */
async function switchFriendsTab(tab) {
    currentFriendsTab = tab;
    const modalBody = document.getElementById('friendsModalBody');
    const modalFooter = document.getElementById('friendsModalFooter');
    
    if (!modalBody || !modalFooter) return;
    
    // 停止自动刷新
    stopFriendsListAutoRefresh();
    
    // 清空内容
    modalBody.innerHTML = '<div class="loading-state"><i class="bi bi-arrow-repeat spin"></i><p>加载中...</p></div>';
    modalFooter.innerHTML = '';
    
    switch (tab) {
        case 'my-friends':
            await loadFriendsList(1);
            // 启动自动刷新
            startFriendsListAutoRefresh();
            break;
        case 'invitations':
            await loadFriendInvitations();
            break;
        case 'add-friend':
            showAddFriendTab();
            break;
        case 'blocked':
            await loadBlockedUsers();
            break;
        default:
            await loadFriendsList(1);
            startFriendsListAutoRefresh();
    }
}

/**
 * 显示添加好友标签页
 */
function showAddFriendTab() {
    const modalBody = document.getElementById('friendsModalBody');
    const modalFooter = document.getElementById('friendsModalFooter');
    
    if (!modalBody || !modalFooter) return;
    
    modalBody.innerHTML = `
        <div class="add-friend-tab">
            <div class="search-section">
                <div class="search-box">
                    <i class="bi bi-search"></i>
                    <input type="text" id="friendSearchInputInTab" placeholder="搜索用户名或学号..." autocomplete="off">
                    <button class="btn-search" id="friendSearchBtnInTab">搜索</button>
                </div>
            </div>
            <div class="friends-search-results" id="friendsSearchResultsInTab">
                <div class="empty-search-state">
                    <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                    <p class="text-muted">输入用户名或学号搜索用户</p>
                </div>
            </div>
        </div>
    `;
    modalFooter.innerHTML = '';
    
    // 绑定搜索功能
    const searchInput = document.getElementById('friendSearchInputInTab');
    const searchBtn = document.getElementById('friendSearchBtnInTab');
    
    let searchTimeout;
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            const keyword = e.target.value.trim();
            if (keyword.length >= 2) {
                searchTimeout = setTimeout(() => {
                    searchUsersInTab(keyword);
                }, 500);
            } else if (keyword.length === 0) {
                const resultsDiv = document.getElementById('friendsSearchResultsInTab');
                if (resultsDiv) {
                    resultsDiv.innerHTML = `
                        <div class="empty-search-state">
                            <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                            <p class="text-muted">输入用户名或学号搜索用户</p>
                        </div>
                    `;
                }
            }
        });
        
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const keyword = searchInput.value.trim();
                if (keyword.length >= 2) {
                    searchUsersInTab(keyword);
                }
            }
        });
    }
    
    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            const keyword = searchInput?.value.trim();
            if (keyword && keyword.length >= 2) {
                searchUsersInTab(keyword);
            }
        });
    }
}

/**
 * 在标签页中搜索用户
 */
async function searchUsersInTab(keyword) {
    const resultsDiv = document.getElementById('friendsSearchResultsInTab');
    if (!resultsDiv) return;
    
    // 保存搜索关键词
    if (keyword && keyword.trim()) {
        sessionStorage.setItem('lastFriendSearch', keyword.trim());
    }
    
    resultsDiv.innerHTML = `
        <div class="loading-state">
            <i class="bi bi-arrow-repeat spin"></i>
            <p>搜索中...</p>
        </div>
    `;
    
    try {
        const resp = await fetch(`/api/friends/search?keyword=${encodeURIComponent(keyword)}&limit=20`, {
            method: 'GET',
            credentials: 'include'
        });
        
        if (!resp.ok) {
            throw new Error('搜索失败');
        }
        
        const data = await resp.json();
        const { users } = data;
        
        if (!users || users.length === 0) {
            resultsDiv.innerHTML = `
                <div class="empty-search-state">
                    <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                    <p class="text-muted">未找到相关用户</p>
                </div>
            `;
            return;
        }
        
        // 渲染搜索结果
        let html = '<div class="users-list">';
        
        users.forEach(user => {
            let statusBadge = '';
            let actionBtn = '';
            
            if (user.relationshipStatus === 'friend') {
                statusBadge = '<span class="status-badge badge-friend">已经互为好友</span>';
                actionBtn = '<button class="btn-invite" disabled>已经互为好友</button>';
            } else if (user.relationshipStatus === 'invited') {
                statusBadge = '<span class="status-badge badge-invited">已邀请</span>';
                actionBtn = '<button class="btn-invite" disabled>已邀请</button>';
            } else {
                actionBtn = `<button class="btn-invite" data-user-id="${user.id}" data-username="${escapeHtml(user.username)}">发送邀请</button>`;
            }
            
            html += `
                <div class="user-item">
                    <div class="user-avatar">
                        <img src="${user.avatarUrl || '/src/assets/Imgs/logo.jpg'}" alt="${user.username}" onerror="this.src='/src/assets/Imgs/logo.jpg'">
                    </div>
                    <div class="user-info">
                        <div class="user-name">${escapeHtml(user.username)}</div>
                        <div class="user-meta">
                            ${user.collegeId ? `<span class="user-college">学号: ${escapeHtml(user.collegeId)}</span>` : ''}
                        </div>
                    </div>
                    <div class="user-actions">
                        ${statusBadge}
                        ${actionBtn}
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        resultsDiv.innerHTML = html;
        
        // 绑定发送邀请按钮
        resultsDiv.querySelectorAll('.btn-invite:not(:disabled)').forEach(btn => {
            btn.addEventListener('click', async () => {
                const userId = btn.getAttribute('data-user-id');
                const username = btn.getAttribute('data-username');
                // 传递按钮元素，以便在发送时禁用按钮
                await sendFriendInvitation(userId, username, btn);
                // 注意：不需要在这里再次调用 searchUsersInTab，因为 sendFriendInvitation 内部已经处理了
            });
        });
    } catch (e) {
        console.error('搜索用户失败:', e);
        resultsDiv.innerHTML = `
            <div class="error-state">
                <i class="bi bi-exclamation-triangle" style="font-size: 3rem; color: #dc3545; margin-bottom: 1rem;"></i>
                <p class="text-danger">搜索失败，请稍后重试</p>
            </div>
        `;
    }
}

/**
 * 加载好友申请列表
 */
async function loadFriendInvitations() {
    const modalBody = document.getElementById('friendsModalBody');
    const modalFooter = document.getElementById('friendsModalFooter');
    
    if (!modalBody || !modalFooter) return;
    
    try {
        const resp = await fetch('/api/friends/invitations/received', {
            method: 'GET',
            credentials: 'include'
        });
        
        if (!resp.ok) {
            throw new Error('获取申请列表失败');
        }
        
        const data = await resp.json();
        const { invitations } = data;
        
        // 更新申请数量徽章
        const invitationBadge = document.getElementById('invitationBadge');
        if (invitationBadge) {
            if (invitations && invitations.length > 0) {
                invitationBadge.textContent = invitations.length;
                invitationBadge.style.display = 'inline-block';
            } else {
                invitationBadge.style.display = 'none';
            }
        }
        
        if (!invitations || invitations.length === 0) {
            modalBody.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-envelope" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                    <p class="text-muted">暂无好友申请</p>
                </div>
            `;
            modalFooter.innerHTML = '';
            return;
        }
        
        // 渲染申请列表
        let html = '<div class="invitations-list">';
        
        invitations.forEach(inv => {
            html += `
                <div class="invitation-item" data-invitation-id="${inv.id}">
                    <div class="invitation-avatar">
                        <img src="${inv.inviterAvatarUrl || '/src/assets/Imgs/logo.jpg'}" alt="${inv.inviterUsername}" onerror="this.src='/src/assets/Imgs/logo.jpg'">
                    </div>
                    <div class="invitation-info">
                        <div class="invitation-name">${escapeHtml(inv.inviterUsername)}</div>
                        <div class="invitation-meta">
                            ${inv.inviterCollegeId ? `<span class="invitation-college">学号: ${escapeHtml(inv.inviterCollegeId)}</span>` : ''}
                            ${inv.message ? `<div class="invitation-message">${escapeHtml(inv.message)}</div>` : ''}
                        </div>
                    </div>
                    <div class="invitation-actions">
                        <button class="btn-accept" data-invitation-id="${inv.id}">
                            <i class="bi bi-check-circle"></i> 接受
                        </button>
                        <button class="btn-reject" data-invitation-id="${inv.id}">
                            <i class="bi bi-x-circle"></i> 拒绝
                        </button>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        modalBody.innerHTML = html;
        modalFooter.innerHTML = '';
        
        // 绑定接受/拒绝按钮
        modalBody.querySelectorAll('.btn-accept').forEach(btn => {
            btn.addEventListener('click', async () => {
                const invitationId = btn.getAttribute('data-invitation-id');
                await respondToInvitation(invitationId, 'accept');
            });
        });
        
        modalBody.querySelectorAll('.btn-reject').forEach(btn => {
            btn.addEventListener('click', async () => {
                const invitationId = btn.getAttribute('data-invitation-id');
                await respondToInvitation(invitationId, 'reject');
            });
        });
    } catch (e) {
        console.error('加载申请列表失败:', e);
        modalBody.innerHTML = `
            <div class="error-state">
                <i class="bi bi-exclamation-triangle" style="font-size: 3rem; color: #dc3545; margin-bottom: 1rem;"></i>
                <p class="text-danger">加载失败，请稍后重试</p>
            </div>
        `;
    }
}

/**
 * 处理好友申请（接受/拒绝）
 */
async function respondToInvitation(invitationId, action) {
    try {
        // 获取申请项元素，用于动画效果
        const invitationItem = document.querySelector(`.invitation-item[data-invitation-id="${invitationId}"]`);
        
        // 禁用按钮，防止重复点击
        const acceptBtn = document.querySelector(`.btn-accept[data-invitation-id="${invitationId}"]`);
        const rejectBtn = document.querySelector(`.btn-reject[data-invitation-id="${invitationId}"]`);
        if (acceptBtn) {
            acceptBtn.disabled = true;
            acceptBtn.innerHTML = '<i class="bi bi-arrow-repeat spin"></i> 处理中...';
        }
        if (rejectBtn) {
            rejectBtn.disabled = true;
            rejectBtn.innerHTML = '<i class="bi bi-arrow-repeat spin"></i> 处理中...';
        }
        
        const resp = await fetch(`/api/friends/invitations/${invitationId}/respond`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ action })
        });
        
        if (!resp.ok) {
            const data = await resp.json();
            throw new Error(data.error || '操作失败');
        }
        
        const data = await resp.json();
        
        // 添加删除动画效果
        if (invitationItem) {
            invitationItem.style.transition = 'all 0.3s ease-out';
            invitationItem.style.opacity = '0';
            invitationItem.style.transform = 'translateX(-100%)';
            invitationItem.style.maxHeight = invitationItem.offsetHeight + 'px';
            
            setTimeout(() => {
                invitationItem.style.maxHeight = '0';
                invitationItem.style.margin = '0';
                invitationItem.style.padding = '0';
            }, 300);
        }
        
        // 显示成功提示
        if (action === 'accept') {
            showModal('成功', '已接受好友申请，双方已建立好友关系！', 'success');
        } else {
            showModal('成功', '已拒绝好友申请', 'success');
        }
        
        // 延迟后重新加载申请列表，让动画完成
        setTimeout(async () => {
            await loadFriendInvitations();
            
            // 更新申请数量徽章
            await updateInvitationBadge();
            
            // 如果接受了申请，无论当前在哪个标签页，都刷新好友列表
            if (action === 'accept') {
                // 如果当前在好友列表标签页，直接刷新
                if (currentFriendsTab === 'my-friends') {
                    await loadFriendsList(1);
                } else {
                    // 如果不在好友列表标签页，切换到好友列表标签页并刷新
                    await switchFriendsTab('my-friends');
                }
                
                // 如果当前在添加好友标签页，重新搜索以更新状态
                if (currentFriendsTab === 'add-friend') {
                    const searchInput = document.getElementById('friendSearchInputInTab');
                    if (searchInput && searchInput.value.trim()) {
                        await searchUsersInTab(searchInput.value.trim());
                    }
                }
            }
        }, 400);
    } catch (e) {
        console.error('处理申请失败:', e);
        showModal('错误', e.message || '操作失败', 'error');
        
        // 恢复按钮状态
        const acceptBtn = document.querySelector(`.btn-accept[data-invitation-id="${invitationId}"]`);
        const rejectBtn = document.querySelector(`.btn-reject[data-invitation-id="${invitationId}"]`);
        if (acceptBtn) {
            acceptBtn.disabled = false;
            acceptBtn.innerHTML = '<i class="bi bi-check-circle"></i> 接受';
        }
        if (rejectBtn) {
            rejectBtn.disabled = false;
            rejectBtn.innerHTML = '<i class="bi bi-x-circle"></i> 拒绝';
        }
    }
}

/**
 * 加载黑名单列表
 */
async function loadBlockedUsers() {
    const modalBody = document.getElementById('friendsModalBody');
    const modalFooter = document.getElementById('friendsModalFooter');
    
    if (!modalBody || !modalFooter) return;
    
    // 黑名单功能暂时显示提示信息
    modalBody.innerHTML = `
        <div class="empty-state">
            <i class="bi bi-person-x" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
            <p class="text-muted">黑名单功能开发中</p>
            <small class="text-muted">后续版本将支持屏蔽用户功能</small>
        </div>
    `;
    modalFooter.innerHTML = '';
}

/**
 * 加载好友列表
 */
async function loadFriendsList(page = 1) {
    const modalBody = document.getElementById('friendsModalBody');
    const modalFooter = document.getElementById('friendsModalFooter');
    if (!modalBody || !modalFooter) return;
    
    currentFriendsPage = page;
    
    try {
        const resp = await fetch(`/api/friends/list?page=${page}&pageSize=${FRIENDS_PER_PAGE}`, {
            method: 'GET',
            credentials: 'include'
        });
        
        if (!resp.ok) {
            throw new Error('获取好友列表失败');
        }
        
        const data = await resp.json();
        const { friends, pagination } = data;
        
        if (!friends || friends.length === 0) {
            modalBody.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-people" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                    <p class="text-muted">暂无好友</p>
                    <small class="text-muted">快去邀请好友一起学习吧！</small>
                </div>
            `;
            modalFooter.innerHTML = '';
            return;
        }
        
        // 渲染好友列表
        let html = '<div class="friends-list">';
        
        friends.forEach(friend => {
            const friendSince = new Date(friend.friendSince);
            const lastInteraction = new Date(friend.lastInteraction);
            const now = new Date();
            const daysDiff = Math.floor((now - lastInteraction) / (1000 * 60 * 60 * 24));
            
            // 判断是否为最近添加的好友（7天内）
            const friendSinceDays = Math.floor((now - friendSince) / (1000 * 60 * 60 * 24));
            const isNewFriend = friendSinceDays <= 7;
            
            let lastOnlineText = '今天';
            if (daysDiff === 1) {
                lastOnlineText = '昨天';
            } else if (daysDiff > 1 && daysDiff <= 7) {
                lastOnlineText = `${daysDiff}天前`;
            } else if (daysDiff > 7) {
                lastOnlineText = `${daysDiff}天前`;
            }
            
            // 等级显示
            const levelText = friend.maxLevel > 0 ? `等级 ${friend.maxLevel}` : '新手';
            
            html += `
                <div class="friend-item ${isNewFriend ? 'new-friend' : ''}" data-friend-id="${friend.id}">
                    ${isNewFriend ? '<div class="new-friend-badge"><i class="bi bi-star-fill"></i> 新好友</div>' : ''}
                    <div class="friend-avatar">
                        <img src="${friend.avatarUrl || '/src/assets/Imgs/logo.jpg'}" alt="${friend.username}" onerror="this.src='/src/assets/Imgs/logo.jpg'">
                        <span class="online-indicator"></span>
                    </div>
                    <div class="friend-info">
                        <div class="friend-name">${escapeHtml(friend.username)}</div>
                        <div class="friend-meta">
                            <span class="friend-level">
                                <i class="bi bi-trophy-fill"></i> ${levelText}
                            </span>
                            ${isNewFriend ? `<span class="friend-since-badge">成为好友 ${friendSinceDays} 天</span>` : ''}
                        </div>
                    </div>
                    <div class="friend-actions">
                        <div class="friend-last-online">上次在线: ${lastOnlineText}</div>
                        <div class="friend-action-buttons">
                            <button class="btn-action btn-chat" data-friend-id="${friend.id}" title="聊天">
                                <i class="bi bi-chat-dots"></i>
                            </button>
                            <button class="btn-action btn-gift" data-friend-id="${friend.id}" title="赠送">
                                <i class="bi bi-heart"></i>
                            </button>
                            <button class="btn-action btn-delete" data-friend-id="${friend.id}" title="删除好友">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        modalBody.innerHTML = html;
        
        // 绑定操作按钮事件
        modalBody.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', async () => {
                const friendId = btn.getAttribute('data-friend-id');
                showConfirmModal(
                    '确认删除',
                    '确定要删除这位好友吗？删除后将无法恢复。',
                    async () => {
                        await deleteFriend(friendId);
                    }
                );
            });
        });
        
        // 渲染分页栏
        if (pagination.totalPages > 1) {
            let paginationHtml = '<div class="friends-pagination">';
            
            // 上一页按钮
            if (page > 1) {
                paginationHtml += `<button class="pagination-btn" data-page="${page - 1}">
                    <i class="bi bi-chevron-left"></i> 上一页
                </button>`;
            }
            
            // 页码按钮
            const maxVisiblePages = 7;
            let startPage = Math.max(1, page - Math.floor(maxVisiblePages / 2));
            let endPage = Math.min(pagination.totalPages, startPage + maxVisiblePages - 1);
            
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
            
            if (endPage < pagination.totalPages) {
                if (endPage < pagination.totalPages - 1) {
                    paginationHtml += `<span class="pagination-ellipsis">...</span>`;
                }
                paginationHtml += `<button class="pagination-btn" data-page="${pagination.totalPages}">${pagination.totalPages}</button>`;
            }
            
            // 下一页按钮
            if (page < pagination.totalPages) {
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
                    loadFriendsList(targetPage);
                    modalBody.scrollTop = 0;
                });
            });
        } else {
            modalFooter.innerHTML = '';
        }
    } catch (e) {
        console.error('加载好友列表失败:', e);
        modalBody.innerHTML = `
            <div class="error-state">
                <i class="bi bi-exclamation-triangle" style="font-size: 3rem; color: #dc3545; margin-bottom: 1rem;"></i>
                <p class="text-danger">加载失败，请稍后重试</p>
            </div>
        `;
    }
}

/**
 * 删除好友
 */
async function deleteFriend(friendId) {
    try {
        // 获取好友项元素，用于动画效果
        const friendItem = document.querySelector(`.friend-item[data-friend-id="${friendId}"]`);
        
        const resp = await fetch(`/api/friends/${friendId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (!resp.ok) {
            const data = await resp.json();
            throw new Error(data.error || '删除失败');
        }
        
        // 添加删除动画效果
        if (friendItem) {
            friendItem.style.transition = 'all 0.3s ease-out';
            friendItem.style.opacity = '0';
            friendItem.style.transform = 'translateX(-100%)';
            friendItem.style.maxHeight = friendItem.offsetHeight + 'px';
            
            setTimeout(() => {
                friendItem.style.maxHeight = '0';
                friendItem.style.margin = '0';
                friendItem.style.padding = '0';
            }, 300);
        }
        
        showModal('成功', '已删除好友，双方已取消好友关系', 'success');
        
        // 延迟后重新加载好友列表，让动画完成
        setTimeout(async () => {
            await loadFriendsList(currentFriendsPage || 1);
            
            // 如果当前在添加好友标签页，重新搜索以更新状态
            if (currentFriendsTab === 'add-friend') {
                const searchInput = document.getElementById('friendSearchInputInTab');
                if (searchInput && searchInput.value.trim()) {
                    await searchUsersInTab(searchInput.value.trim());
                }
            }
        }, 400);
        
        return true;
    } catch (e) {
        console.error('删除好友失败:', e);
        showModal('错误', e.message || '删除好友失败', 'error');
        return false;
    }
}

/**
 * 显示邀请好友模态窗口
 */
function showInviteFriendsModal() {
    // 检查登录状态
    if (!window.isUserLoggedIn) {
        showCustomConfirmModal('提示', '请先登录后再邀请好友', () => {});
        return;
    }
    
    // 创建弹窗HTML
    const modalHtml = `
        <div id="inviteFriendsModal" class="friends-modal-overlay">
            <div class="friends-modal">
                <div class="friends-modal-header">
                    <h4 class="mb-0">
                        <i class="bi bi-person-plus-fill me-2"></i>邀请好友
                    </h4>
                    <button type="button" class="btn-close" id="closeInviteModalBtn" aria-label="Close">
                        <i class="bi bi-x-lg"></i>
                    </button>
                </div>
                <div class="friends-modal-body">
                    <div class="search-section">
                        <div class="search-box">
                            <i class="bi bi-search"></i>
                            <input type="text" id="friendSearchInput" placeholder="搜索用户名或学号..." autocomplete="off">
                            <button class="btn-search" id="friendSearchBtn">搜索</button>
                        </div>
                    </div>
                    <div class="friends-search-results" id="friendsSearchResults">
                        <div class="empty-search-state">
                            <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                            <p class="text-muted">输入用户名或学号搜索用户</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // 移除旧的弹窗（如果存在）
    const oldModal = document.getElementById('inviteFriendsModal');
    if (oldModal) {
        oldModal.remove();
    }
    
    // 添加新弹窗到body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 绑定关闭按钮
    const closeBtn = document.getElementById('closeInviteModalBtn');
    const overlay = document.getElementById('inviteFriendsModal');
    const searchInput = document.getElementById('friendSearchInput');
    const searchBtn = document.getElementById('friendSearchBtn');
    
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
    
    // 搜索功能
    let searchTimeout;
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            const keyword = e.target.value.trim();
            if (keyword.length >= 2) {
                searchTimeout = setTimeout(() => {
                    searchUsers(keyword);
                }, 500);
            } else if (keyword.length === 0) {
                const resultsDiv = document.getElementById('friendsSearchResults');
                if (resultsDiv) {
                    resultsDiv.innerHTML = `
                        <div class="empty-search-state">
                            <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                            <p class="text-muted">输入用户名或学号搜索用户</p>
                        </div>
                    `;
                }
            }
        });
        
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const keyword = searchInput.value.trim();
                if (keyword.length >= 2) {
                    searchUsers(keyword);
                }
            }
        });
    }
    
    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            const keyword = searchInput?.value.trim();
            if (keyword && keyword.length >= 2) {
                searchUsers(keyword);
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

/**
 * 搜索用户
 */
async function searchUsers(keyword) {
    const resultsDiv = document.getElementById('friendsSearchResults');
    if (!resultsDiv) return;
    
    resultsDiv.innerHTML = `
        <div class="loading-state">
            <i class="bi bi-arrow-repeat spin"></i>
            <p>搜索中...</p>
        </div>
    `;
    
    try {
        const resp = await fetch(`/api/friends/search?keyword=${encodeURIComponent(keyword)}&limit=20`, {
            method: 'GET',
            credentials: 'include'
        });
        
        if (!resp.ok) {
            throw new Error('搜索失败');
        }
        
        const data = await resp.json();
        const { users } = data;
        
        if (!users || users.length === 0) {
            resultsDiv.innerHTML = `
                <div class="empty-search-state">
                    <i class="bi bi-search" style="font-size: 3rem; color: #6c757d; margin-bottom: 1rem;"></i>
                    <p class="text-muted">未找到相关用户</p>
                </div>
            `;
            return;
        }
        
        // 渲染搜索结果
        let html = '<div class="users-list">';
        
        users.forEach(user => {
            let statusBadge = '';
            let actionBtn = '';
            
            if (user.relationshipStatus === 'friend') {
                statusBadge = '<span class="status-badge badge-friend">已经互为好友</span>';
                actionBtn = '<button class="btn-invite" disabled>已经互为好友</button>';
            } else if (user.relationshipStatus === 'invited') {
                statusBadge = '<span class="status-badge badge-invited">已邀请</span>';
                actionBtn = '<button class="btn-invite" disabled>已邀请</button>';
            } else {
                actionBtn = `<button class="btn-invite" data-user-id="${user.id}" data-username="${escapeHtml(user.username)}">发送邀请</button>`;
            }
            
            html += `
                <div class="user-item">
                    <div class="user-avatar">
                        <img src="${user.avatarUrl || '/src/assets/Imgs/logo.jpg'}" alt="${user.username}" onerror="this.src='/src/assets/Imgs/logo.jpg'">
                    </div>
                    <div class="user-info">
                        <div class="user-name">${escapeHtml(user.username)}</div>
                        <div class="user-meta">
                            ${user.collegeId ? `<span class="user-college">学号: ${escapeHtml(user.collegeId)}</span>` : ''}
                        </div>
                    </div>
                    <div class="user-actions">
                        ${statusBadge}
                        ${actionBtn}
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        resultsDiv.innerHTML = html;
        
        // 绑定发送邀请按钮
        resultsDiv.querySelectorAll('.btn-invite:not(:disabled)').forEach(btn => {
            btn.addEventListener('click', async () => {
                const userId = btn.getAttribute('data-user-id');
                const username = btn.getAttribute('data-username');
                // 传递按钮元素，以便在发送时禁用按钮
                await sendFriendInvitation(userId, username, btn);
            });
        });
    } catch (e) {
        console.error('搜索用户失败:', e);
        resultsDiv.innerHTML = `
            <div class="error-state">
                <i class="bi bi-exclamation-triangle" style="font-size: 3rem; color: #dc3545; margin-bottom: 1rem;"></i>
                <p class="text-danger">搜索失败，请稍后重试</p>
            </div>
        `;
    }
}

/**
 * 检查是否超过频率限制
 */
function checkFriendRequestRateLimit() {
    const now = Date.now();
    // 清理过期的请求记录（超过1分钟的）
    friendRequestHistory = friendRequestHistory.filter(timestamp => now - timestamp < FRIEND_REQUEST_WINDOW);
    
    // 检查是否超过限制
    if (friendRequestHistory.length >= FRIEND_REQUEST_LIMIT) {
        const oldestRequest = friendRequestHistory[0];
        const timeRemaining = Math.ceil((FRIEND_REQUEST_WINDOW - (now - oldestRequest)) / 1000);
        return {
            allowed: false,
            timeRemaining: timeRemaining
        };
    }
    
    return { allowed: true };
}

// 正在发送邀请的用户ID集合（防止重复调用）
const sendingInvitations = new Set();

/**
 * 发送好友邀请
 */
async function sendFriendInvitation(userId, username, buttonElement = null) {
    const userIdStr = String(userId);
    
    // 检查是否正在发送
    if (sendingInvitations.has(userIdStr)) {
        console.warn('正在发送邀请，请勿重复操作');
        return;
    }
    
    // 禁用按钮（如果提供了按钮元素）
    let originalButtonText = '';
    let originalButtonDisabled = false;
    if (buttonElement) {
        originalButtonText = buttonElement.textContent;
        originalButtonDisabled = buttonElement.disabled;
        buttonElement.disabled = true;
        buttonElement.textContent = '发送中...';
    }
    
    try {
        // 添加到正在发送的集合
        sendingInvitations.add(userIdStr);
        
        // 检查频率限制
        const rateLimitCheck = checkFriendRequestRateLimit();
        if (!rateLimitCheck.allowed) {
            showModal('提示', `发送请求过于频繁，请等待 ${rateLimitCheck.timeRemaining} 秒后再试`, 'warning');
            // 从正在发送的集合中移除
            sendingInvitations.delete(userIdStr);
            // 恢复按钮状态
            if (buttonElement) {
                buttonElement.disabled = originalButtonDisabled;
                buttonElement.textContent = originalButtonText;
            }
            return;
        }
        
        const resp = await fetch('/api/friends/invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                inviteeId: parseInt(userId),
                message: `我想添加你为好友`
            })
        });
        
        const data = await resp.json();
        
        if (!resp.ok) {
            // 根据不同的错误类型显示不同的提示
            const errorMsg = data.error || '发送邀请失败';
            if (errorMsg.includes('已发送过邀请')) {
                showModal('提示', errorMsg, 'info');
            } else if (errorMsg.includes('对方已向你发送过')) {
                showModal('提示', errorMsg, 'info');
            } else {
                showModal('错误', errorMsg, 'error');
            }
            throw new Error(errorMsg);
        }
        
        // 记录请求时间（只有在成功时才记录）
        friendRequestHistory.push(Date.now());
        
        showModal('成功', `已向 ${username} 发送好友邀请`, 'success');
        
        // 重新搜索以获取服务器返回的最新状态（而不是直接更新UI）
        // 这样可以确保显示的状态是准确的
        const searchInput = document.getElementById('friendSearchInputInTab');
        if (searchInput && searchInput.value.trim()) {
            // 如果在添加好友标签页，重新搜索
            await searchUsersInTab(searchInput.value.trim());
        } else {
            // 如果不在添加好友标签页，尝试更新搜索结果
            const resultsDivInTab = document.getElementById('friendsSearchResultsInTab');
            if (resultsDivInTab && resultsDivInTab.querySelector('.user-item')) {
                // 如果有搜索结果，重新搜索最后一个关键词
                const lastSearch = sessionStorage.getItem('lastFriendSearch');
                if (lastSearch) {
                    await searchUsersInTab(lastSearch);
                }
            }
        }
        
        // 更新邀请好友模态窗口的搜索结果（如果存在）
        const resultsDiv = document.getElementById('friendsSearchResults');
        if (resultsDiv && resultsDiv.querySelector('.user-item')) {
            // 如果有搜索结果，需要重新搜索
            const searchInputModal = document.getElementById('friendSearchInput');
            if (searchInputModal && searchInputModal.value.trim()) {
                // 触发搜索按钮点击事件
                const searchBtn = document.getElementById('friendSearchBtn');
                if (searchBtn) {
                    searchBtn.click();
                }
            }
        }
    } catch (e) {
        console.error('发送好友邀请失败:', e);
        // 错误提示已在上面处理，这里不再重复显示
    } finally {
        // 从正在发送的集合中移除
        sendingInvitations.delete(userIdStr);
        
        // 恢复按钮状态（如果提供了按钮元素）
        if (buttonElement) {
            buttonElement.disabled = originalButtonDisabled;
            buttonElement.textContent = originalButtonText;
        }
    }
}

/**
 * HTML转义函数
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
