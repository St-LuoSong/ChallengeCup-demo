// ------------ 全局引用（确保这些 id/class 在 DOM 中存在） ------------
// 延迟初始化，确保DOM已加载
let mainArea, mainTitle, chat, inputBox, input, sendBtn, newChatBtn;

function initGlobalElements() {
    if (!mainArea) mainArea = document.getElementById('mainArea');
    if (!mainTitle) mainTitle = document.querySelector('.main-title');
    if (!chat) chat = document.getElementById('chat');
    if (!inputBox) inputBox = document.querySelector('.input-box');
    if (!input) input = document.getElementById('input');
    if (!sendBtn) sendBtn = document.getElementById('sendBtn');
    if (!newChatBtn) newChatBtn = document.querySelector('.menu-item:first-of-type');
}

// 页面加载时初始化全局元素
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalElements);
} else {
    initGlobalElements();
}

// 初始化标题动画
function initializeTitleAnimation() {
    if (!mainTitle) return;
    
    // 获取标题文本
    const text = mainTitle.textContent;
    // 清空标题
    mainTitle.textContent = '';
    
    // 为每个字符创建span元素
    [...text].forEach(char => {
        const span = document.createElement('span');
        span.className = 'char';
        span.textContent = char;
        mainTitle.appendChild(span);
    });
}

// 页面加载时初始化标题动画
document.addEventListener('DOMContentLoaded', () => {
    initGlobalElements(); // 确保全局元素已初始化
    initializeTitleAnimation();
});

let chatActivated = false;
let resizeHandlerAttached = false;
let currentChatId = null; // 当前对话的数据库ID（null表示新对话）
let chatHistory = []; // 存储历史对话（从服务器加载）
let currentChatMessages = []; // 当前对话的消息缓存
let isLoadingHistory = false; // 防止重复加载
let currentAbortController = null; // 当前请求的AbortController
let currentUserMessageElement = null; // 当前用户消息元素
let currentUserMessageTimestamp = null; // 当前用户消息时间戳
const RETRACT_TIMEOUT = 30000; // 撤回有效时间：30秒

// 工具：让聊天区滚到底部（最新消息在底部）
function scrollChatToBottom() {
    initGlobalElements(); // 确保全局元素已初始化
    if (chat) {
        requestAnimationFrame(() => {
            if (chat) {
                chat.scrollTop = chat.scrollHeight;
            }
        });
    }
}

/* 将 main-title 在右侧主区域内垂直居中（只在未激活聊天时生效） */
function positionMainTitleCenter() {
    initGlobalElements(); // 确保全局元素已初始化
    if (!mainTitle || !mainArea) return;
    if (chatActivated) return; // 激活后隐藏标题，不需要居中

    // 计算主区域高度与标题高度，设置 margin-top 使其近似垂直中间
    const areaH = mainArea.clientHeight;
    const titleH = mainTitle.offsetHeight;
    // 这里用 0.5 center，但留出输入框与下方建议按钮空间（约 160px）
    const reservedBelow = 160;
    const targetTop = Math.max(20, Math.floor((areaH - reservedBelow - titleH) / 2));
    mainTitle.style.marginTop = targetTop + 'px';
}

// 注意：fixInputBoxToBottom函数已废弃，输入框位置由CSS控制

/* 计算聊天区高度并展开（保持输入框位置不变） */
function expandChatArea() {
    initGlobalElements(); // 确保全局元素已初始化
    if (!chat || !mainArea) return;
    
    // 只设置聊天区域的显示属性，不影响输入框位置
    chat.style.maxHeight = 'calc(100vh - 220px)'; // 动态计算高度，留出输入框和提示区域空间
    chat.style.width = '100%'; // 使用100%宽度，响应式设计
    chat.style.opacity = '1';
    chat.style.overflowY = 'auto';
    chat.style.paddingBottom = '20px';
}

/* 绑定一次的 resize 处理，确保 input 固定后在窗口大小变化时继续居中和调整高度 */
function attachResizeHandler() {
    if (resizeHandlerAttached) return;
    resizeHandlerAttached = true;

    window.addEventListener('resize', () => {
        if (!chatActivated) {
            // 在未激活时，让标题保持居中
            positionMainTitleCenter();
        } else {
            // 激活后重新计算聊天区高度
            expandChatArea();
        }
    });
}

/* 激活聊天布局（保持输入框位置不变） */
function activateChatMode() {
    if (chatActivated) return;
    chatActivated = true;
    
    // 隐藏提示词增强面板和书签区域
    const promptSidebar = document.querySelector('.prompt-enhance-sidebar');
    const bookmarksContainer = document.querySelector('.bookmarks-container');
    
    if (promptSidebar) {
        promptSidebar.style.display = 'none';
    }
    if (bookmarksContainer) {
        bookmarksContainer.style.display = 'none';
    }

    // 1) 添加 class 触发可能的 css 过渡（保留）
    mainArea.classList.add('chat-active');

    // 2) 隐藏标题（淡出）
    if (mainTitle) {
        mainTitle.style.transition = 'opacity 0.35s ease';
        mainTitle.style.opacity = '0';
        setTimeout(() => {
            mainTitle.style.display = 'none';
        }, 360);
    }

    // 3) 动态展开聊天区高度，使其位于输入框上方并可滚动
    expandChatArea();

    // 4) 绑定 resize 以保持在后续窗口变化时正确定位
    attachResizeHandler();

    // 保证渲染后滚到底部
    setTimeout(scrollChatToBottom, 80);
}

/* 显示消息（sender: 'user' or 'ai'，不自动添加到缓存） */
function displayMessage(sender, text, skipCache = false) {
    initGlobalElements(); // 确保全局元素已初始化
    if (!chat) {
        console.error('chat元素未找到');
        return null;
    }
    
    const row = document.createElement('div');
    row.className = sender === 'user' ? 'user-message' : 'ai-message';
    
    // 创建头像容器
    const avatarContainer = document.createElement('div');
    avatarContainer.className = 'avatar-container';
    
    // 创建头像
    const avatar = document.createElement('img');
    avatar.className = 'message-avatar';
    // 根据配置选择头像（优先使用 ChatConfig 中的自定义路径）
    const userAvatar = (window.ChatConfig && window.ChatConfig.avatars && window.ChatConfig.avatars.user) || '/src/pages/MainPage/Utilities/Images/user.png';
    const aiAvatar = (window.ChatConfig && window.ChatConfig.avatars && window.ChatConfig.avatars.ai) || '/src/pages/MainPage/Utilities/Images/AI.png';
    avatar.src = sender === 'user' ? userAvatar : aiAvatar;
    avatar.alt = sender === 'user' ? '用户' : 'AI';
    avatar.onerror = function() {
        // 如果图片加载失败，显示默认文字
        this.style.display = 'none';
        const textAvatar = document.createElement('div');
        textAvatar.className = 'text-avatar';
        textAvatar.textContent = sender === 'user' ? '用' : 'AI';
        avatarContainer.appendChild(textAvatar);
    };
    avatarContainer.appendChild(avatar);
    
    // 创建消息内容容器
    const messageContent = document.createElement('div');
    messageContent.className = 'message-content';
    
    // 如果是AI消息，使用Markdown渲染
    if (sender === 'ai') {
        try {
            // 检查marked库是否加载
            if (typeof marked !== 'undefined' && marked.parse) {
            // 使用marked库渲染Markdown
            const htmlContent = marked.parse(text);
            messageContent.innerHTML = htmlContent;
            
                // 对代码块进行语法高亮（检查hljs是否加载）
                if (typeof hljs !== 'undefined' && hljs.highlightElement) {
            messageContent.querySelectorAll('pre code').forEach((block) => {
                        try {
                hljs.highlightElement(block);
                        } catch (e) {
                            console.warn('代码高亮失败:', e);
                        }
                    });
                }
                
                // 为代码块添加工具栏
                enhanceCodeBlocks(messageContent);
            } else {
                // 如果marked未加载，使用纯文本
                console.warn('marked库未加载，使用纯文本显示');
                messageContent.textContent = text;
            }
        } catch (error) {
            console.error('Markdown渲染错误:', error);
            messageContent.textContent = text;
        }
    } else {
        messageContent.textContent = text;
    }
    
    // 创建消息容器包装器（统一为所有消息类型）
        const messageWrapper = document.createElement('div');
        messageWrapper.className = 'message-wrapper';
        
        // 创建操作按钮容器
        const actionButtons = document.createElement('div');
        actionButtons.className = 'message-actions';
        
    if (sender === 'user') {
        // 用户消息的操作按钮：撤回/删除、复制、重新提交
        // 复制按钮
        const copyBtn = document.createElement('button');
        copyBtn.className = 'action-btn copy-btn';
        copyBtn.innerHTML = '📋 复制';
        copyBtn.title = '复制消息内容';
        copyBtn.onclick = () => copyMessage(text);
        
        // 撤回/删除按钮（根据时间动态显示）
        const retractBtn = document.createElement('button');
        retractBtn.className = 'action-btn retract-btn';
        const messageTimestamp = row.dataset.timestamp ? parseInt(row.dataset.timestamp) : Date.now();
        const now = Date.now();
        const isWithinRetractTime = (now - messageTimestamp) <= RETRACT_TIMEOUT;
        
        if (isWithinRetractTime) {
        retractBtn.innerHTML = '↶ 撤回';
            retractBtn.title = '撤回此消息（可终止正在进行的AI回复）';
        } else {
            retractBtn.innerHTML = '🗑️ 删除';
            retractBtn.title = '删除此消息';
        }
        retractBtn.onclick = () => retractUserMessage(row);
        
        // 重新提交按钮
        const resubmitBtn = document.createElement('button');
        resubmitBtn.className = 'action-btn resubmit-btn';
        resubmitBtn.innerHTML = '🔄 重新提交';
        resubmitBtn.title = '重新提交此消息';
        resubmitBtn.onclick = () => resubmitUserMessage(text, row);
        
        actionButtons.appendChild(copyBtn);
        actionButtons.appendChild(retractBtn);
        actionButtons.appendChild(resubmitBtn);
        
        // 定期检查并更新按钮文本（如果超出撤回时间）
        if (isWithinRetractTime) {
            const checkInterval = setInterval(() => {
                const currentTime = Date.now();
                if (currentTime - messageTimestamp > RETRACT_TIMEOUT) {
                    retractBtn.innerHTML = '🗑️ 删除';
                    retractBtn.title = '删除此消息';
                    clearInterval(checkInterval);
                }
            }, 1000);
        }
    } else {
        // AI消息的操作按钮：复制、分享对话
        // 复制按钮
        const copyBtn = document.createElement('button');
        copyBtn.className = 'action-btn copy-btn';
        copyBtn.innerHTML = '📋 复制';
        copyBtn.title = '复制消息内容';
        copyBtn.onclick = () => copyMessage(text);
        
        // 分享对话按钮
        const shareBtn = document.createElement('button');
        shareBtn.className = 'action-btn share-btn';
        shareBtn.innerHTML = '🔗 分享对话';
        shareBtn.title = '分享此对话';
        shareBtn.onclick = () => shareConversation();
        
        actionButtons.appendChild(copyBtn);
        actionButtons.appendChild(shareBtn);
    }
        
        // 将消息内容和按钮放入包装器
        messageWrapper.appendChild(messageContent);
        messageWrapper.appendChild(actionButtons);
        
    // 组装消息结构（统一结构）
        row.appendChild(avatarContainer);
        row.appendChild(messageWrapper);
    
    chat.appendChild(row);

    // 如果不跳过缓存，添加到当前对话缓存
    if (!skipCache) {
    currentChatMessages.push({
        sender: sender,
        text: text,
        timestamp: Date.now()
    });
    }

    // 等 DOM 渲染后滚动到底部
    scrollChatToBottom();
}

/* 复制消息内容 */
function copyMessage(text) {
    // 移除Markdown格式，只复制纯文本
    const plainText = text.replace(/[#*`_~\[\]()]/g, '').replace(/\n+/g, '\n').trim();
    
    if (navigator.clipboard && window.isSecureContext) {
        // 使用现代API
        navigator.clipboard.writeText(plainText).then(() => {
            showToast('消息已复制到剪贴板', 'success');
        }).catch(err => {
            console.error('复制失败:', err);
            fallbackCopyTextToClipboard(plainText);
        });
    } else {
        // 降级方案
        fallbackCopyTextToClipboard(plainText);
    }
}

/* 降级复制方案 */
function fallbackCopyTextToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
        const successful = document.execCommand('copy');
        if (successful) {
            showToast('消息已复制到剪贴板', 'success');
        } else {
            showToast('复制失败，请手动复制', 'error');
        }
    } catch (err) {
        console.error('复制失败:', err);
        showToast('复制失败，请手动复制', 'error');
    }
    
    document.body.removeChild(textArea);
}

/* 撤回用户消息 */
function retractUserMessage(messageElement) {
    // 获取用户消息的文本内容
    const messageContent = messageElement.querySelector('.message-content');
    const messageText = messageContent ? (messageContent.textContent || messageContent.innerText).trim() : '';
    
    // 检查是否为当前正在处理的消息
    const isCurrentMessage = messageElement === currentUserMessageElement;
    const messageTimestamp = messageElement.dataset.timestamp ? parseInt(messageElement.dataset.timestamp) : null;
    const now = Date.now();
    const isWithinRetractTime = messageTimestamp && (now - messageTimestamp) <= RETRACT_TIMEOUT;
    
    // 如果超出撤回时间，改为删除
    if (!isWithinRetractTime && !isCurrentMessage) {
        if (confirm('确定要删除这条消息吗？删除后将同时删除对应的AI回复。')) {
            deleteUserMessage(messageElement, messageText);
        }
        return;
    }
    
    // 在有效时间内撤回
    if (confirm('确定要撤回这条消息吗？撤回后将同时删除对应的AI回复。' + (isCurrentMessage ? '\n正在进行的AI回复将被终止。' : ''))) {
        // 如果是当前正在处理的消息，取消API请求
        if (isCurrentMessage && currentAbortController) {
            currentAbortController.abort();
            currentAbortController = null;
        }
        
        // 添加淡出动画
        messageElement.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        messageElement.style.opacity = '0';
        messageElement.style.transform = 'translateX(-20px)';
        
        setTimeout(() => {
            // 移除用户消息
            messageElement.remove();
            
            // 找到并移除对应的AI回复（如果存在，应该是下一个AI消息）
            const allMessages = Array.from(chat.querySelectorAll('.user-message, .ai-message'));
            const userIndex = allMessages.indexOf(messageElement);
            if (userIndex !== -1 && userIndex + 1 < allMessages.length) {
                const nextMessage = allMessages[userIndex + 1];
                if (nextMessage.classList.contains('ai-message')) {
                    nextMessage.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                    nextMessage.style.opacity = '0';
                    nextMessage.style.transform = 'translateX(20px)';
                    setTimeout(() => nextMessage.remove(), 300);
                }
            }
            
            // 从当前对话缓存中移除对应的用户消息和AI回复
            if (messageText) {
                const userMsgIndex = currentChatMessages.findIndex(msg => 
                    msg.sender === 'user' && msg.text.trim() === messageText
                );
                if (userMsgIndex !== -1) {
                    // 移除用户消息
                    currentChatMessages.splice(userMsgIndex, 1);
                    // 如果用户消息后面有AI回复，也移除
                    if (userMsgIndex < currentChatMessages.length && currentChatMessages[userMsgIndex].sender === 'ai') {
                        currentChatMessages.splice(userMsgIndex, 1);
                    }
                }
            }
            
            // 保存更新后的对话
            saveCurrentChatToHistory().catch(err => {
                console.error('保存对话失败:', err);
            });
            
            showToast('消息已撤回', 'info');
        }, 300);
    }
}

/* 删除用户消息（超出撤回时间后使用） */
function deleteUserMessage(messageElement, messageText) {
    // 添加淡出动画
    messageElement.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    messageElement.style.opacity = '0';
    messageElement.style.transform = 'translateX(-20px)';
    
    setTimeout(() => {
        // 移除用户消息
        messageElement.remove();
        
        // 找到并移除对应的AI回复
        const allMessages = Array.from(chat.querySelectorAll('.user-message, .ai-message'));
        const userIndex = allMessages.indexOf(messageElement);
        if (userIndex !== -1 && userIndex + 1 < allMessages.length) {
            const nextMessage = allMessages[userIndex + 1];
            if (nextMessage.classList.contains('ai-message')) {
                nextMessage.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                nextMessage.style.opacity = '0';
                nextMessage.style.transform = 'translateX(20px)';
                setTimeout(() => nextMessage.remove(), 300);
            }
        }
        
        // 从缓存中移除
        if (messageText) {
            const userMsgIndex = currentChatMessages.findIndex(msg => 
                msg.sender === 'user' && msg.text.trim() === messageText
            );
            if (userMsgIndex !== -1) {
                currentChatMessages.splice(userMsgIndex, 1);
                if (userMsgIndex < currentChatMessages.length && currentChatMessages[userMsgIndex].sender === 'ai') {
                    currentChatMessages.splice(userMsgIndex, 1);
                }
            }
        }
        
        // 保存更新后的对话
        saveCurrentChatToHistory().catch(err => {
            console.error('保存对话失败:', err);
        });
        
        showToast('消息已删除', 'info');
    }, 300);
}

/* 重新提交用户消息 */
function resubmitUserMessage(messageText, messageElement) {
    // 找到对应的AI回复并移除
    const allMessages = Array.from(chat.querySelectorAll('.user-message, .ai-message'));
    const userIndex = allMessages.indexOf(messageElement);
    if (userIndex !== -1 && userIndex + 1 < allMessages.length) {
        const nextMessage = allMessages[userIndex + 1];
        if (nextMessage.classList.contains('ai-message')) {
            nextMessage.remove();
            // 从缓存中移除AI回复
            const userMsgIndex = currentChatMessages.findIndex(msg => 
                msg.sender === 'user' && msg.text.trim() === messageText.trim()
            );
            if (userMsgIndex !== -1 && userMsgIndex + 1 < currentChatMessages.length) {
                if (currentChatMessages[userMsgIndex + 1].sender === 'ai') {
                    currentChatMessages.splice(userMsgIndex + 1, 1);
                }
            }
        }
    }
    
    // 重新发送用户消息
    showToast('正在重新生成回答...', 'info');
    
    // 构建提示词增强后的文本
    const enhanced = (typeof window.buildEnhancedPrompt === 'function') ? window.buildEnhancedPrompt(messageText) : messageText;
    
    // 调用handleChat重新生成AI回复
    handleChat(enhanced).then(aiResponse => {
        // 显示AI回复
        displayMessage('ai', aiResponse, true);
        // 保存对话
        saveCurrentChatToHistory().catch(err => {
            console.error('保存对话失败:', err);
        });
    }).catch(error => {
        console.error('重新提交失败:', error);
        showToast('重新提交失败，请稍后重试', 'error');
    });
}

/* 分享对话 */
function shareConversation() {
    // 获取当前对话的所有消息
    if (currentChatMessages.length === 0) {
        showToast('当前没有可分享的对话', 'warning');
        return;
    }
    
    // 构建分享文本
    let shareText = 'AI法律顾问对话记录\n\n';
    currentChatMessages.forEach((msg, index) => {
        const senderName = msg.sender === 'user' ? '用户' : 'AI';
        shareText += `${senderName}：${msg.text}\n\n`;
    });
    
    // 复制到剪贴板
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(shareText).then(() => {
            showToast('对话已复制到剪贴板，可以分享给他人', 'success');
        }).catch(err => {
            console.error('复制失败:', err);
            fallbackCopyTextToClipboard(shareText);
        });
    } else {
        fallbackCopyTextToClipboard(shareText);
    }
}

// 注意：resubmitLastMessage函数已被resubmitUserMessage替代，保留此函数以兼容旧代码
/* 重新提交最后一个用户消息（已废弃，使用resubmitUserMessage） */
function resubmitLastMessage() {
    // 找到最后一个用户消息
    const lastUserMessage = currentChatMessages.slice().reverse().find(msg => msg.sender === 'user');
    
    if (lastUserMessage) {
        // 移除最后一个AI回复（如果存在）
        const aiMessages = chat.querySelectorAll('.ai-message');
        if (aiMessages.length > 0) {
            const lastAiMessage = aiMessages[aiMessages.length - 1];
            lastAiMessage.remove();
            
            // 从缓存中移除最后一个AI消息
            for (let i = currentChatMessages.length - 1; i >= 0; i--) {
                if (currentChatMessages[i].sender === 'ai') {
                    currentChatMessages.splice(i, 1);
                    break;
                }
            }
        }
        
        // 重新发送用户消息
        showToast('正在重新生成回答...', 'info');
        const enhanced = (typeof window.buildEnhancedPrompt === 'function') ? window.buildEnhancedPrompt(lastUserMessage.text) : lastUserMessage.text;
        handleChat(enhanced).then(aiResponse => {
            displayMessage('ai', aiResponse, true);
            saveCurrentChatToHistory().catch(err => {
                console.error('保存对话失败:', err);
            });
        }).catch(error => {
            console.error('重新提交失败:', error);
            showToast('重新提交失败，请稍后重试', 'error');
        });
    } else {
        showToast('没有找到可重新提交的消息', 'warning');
    }
}

/* 显示提示消息 */
function showToast(message, type = 'info') {
    // 移除现有的toast
    const existingToast = document.querySelector('.toast');
    if (existingToast) {
        existingToast.remove();
    }
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    // 添加样式
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 6px;
        color: white;
        font-size: 14px;
        z-index: 10000;
        opacity: 0;
        transform: translateX(100%);
        transition: all 0.3s ease;
    `;
    
    // 根据类型设置颜色
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#007bff'
    };
    toast.style.backgroundColor = colors[type] || colors.info;
    
    document.body.appendChild(toast);
    
    // 显示动画
    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(0)';
    }, 10);
    
    // 自动隐藏
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

/* 保存当前对话到历史记录（支持游客模式） */
async function saveCurrentChatToHistory() {
    // 如果当前对话没有消息，不保存
    if (currentChatMessages.length === 0) return;
    
    const isGuest = isGuestMode();
    
    if (isGuest) {
        // 游客模式：保存到localStorage
        try {
            let history = loadGuestChatHistory();
            
            // 生成对话标题（取第一条用户消息的前20个字符）
            const firstUserMessage = currentChatMessages.find(m => m.sender === 'user');
            const title = firstUserMessage ? (firstUserMessage.text.substring(0, 20) || '未命名对话') : '未命名对话';
            
            // 查找是否已存在（更新）或创建新对话
            const existingIndex = history.findIndex(h => h.id === currentChatId);
            const chatData = {
                id: currentChatId || `guest_${Date.now()}`,
                title: title,
                messages: currentChatMessages,
                timestamp: Date.now()
            };
            
            if (existingIndex >= 0) {
                // 更新现有对话
                history[existingIndex] = chatData;
            } else {
                // 添加新对话
                history.push(chatData);
                if (!currentChatId) {
                    currentChatId = chatData.id;
                }
            }
            
            saveGuestChatHistory(history);
            
            // 更新本地历史记录
            chatHistory = history;
            updateHistoryList();
        } catch (error) {
            // 静默处理错误
        }
        return;
    }
    
    // 登录用户：使用API
    try {
        const response = await fetch('/api/chat/sessions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include', // 包含cookie
            body: JSON.stringify({
                sessionId: currentChatId,
                messages: currentChatMessages
            })
        });
        
        // 先检查响应状态
        if (!response.ok) {
            // 401错误是正常的（游客模式），静默处理
            if (response.status === 401) {
                return;
            }
            // 其他错误，尝试读取错误信息
            try {
                const errText = await response.text();
                // 如果是HTML（被重定向），静默处理
                if (errText.includes('<!DOCTYPE') || errText.includes('<html')) {
                    return;
                }
                console.error('保存聊天会话失败:', errText);
            } catch (e) {
                // 读取错误信息失败，静默处理
            }
            return;
        }
        
        // 检查响应内容类型
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            // 如果不是JSON，可能是HTML（被重定向），静默处理
            return;
        }
        
        // 尝试解析JSON
        try {
            const result = await response.json();
            
            // 更新当前对话ID（如果是新创建的）
            if (!currentChatId && result.sessionId) {
                currentChatId = result.sessionId;
            }
            
            // 重新加载历史记录以确保同步（仅当已登录时）
            if (result.sessionId !== null) {
                await loadChatHistory();
            }
        } catch (parseError) {
            // JSON解析失败，可能是响应不是JSON格式，静默处理
            return;
        }
    } catch (error) {
        // 静默处理所有错误（游客模式是正常的）
        // 不输出任何错误信息，避免控制台污染
    }
}

// 从localStorage加载游客聊天历史
function loadGuestChatHistory() {
    try {
        const guestData = localStorage.getItem('guest_chat_history');
        if (guestData) {
            const data = JSON.parse(guestData);
            // 检查是否过期
            if (data.expiresAt && data.expiresAt > Date.now()) {
                return data.history || [];
            } else {
                // 过期，清除数据
                localStorage.removeItem('guest_chat_history');
                return [];
            }
        }
        return [];
    } catch (e) {
        return [];
    }
}

// 保存游客聊天历史到localStorage
function saveGuestChatHistory(history) {
    try {
        const guestData = {
            history: history,
            expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7天有效期
        };
        localStorage.setItem('guest_chat_history', JSON.stringify(guestData));
    } catch (e) {
        console.error('保存游客聊天历史失败:', e);
    }
}

/* 从服务器或localStorage加载聊天历史（支持游客模式） */
async function loadChatHistory() {
    if (isLoadingHistory) return;
    isLoadingHistory = true;
    
    const isGuest = isGuestMode();
    
    if (isGuest) {
        // 游客模式：从localStorage加载
        chatHistory = loadGuestChatHistory();
        updateHistoryList();
        isLoadingHistory = false;
        return;
    }
    
    // 登录用户：从API加载
    try {
        const response = await fetch('/api/chat/sessions', {
            method: 'GET',
            credentials: 'include' // 包含cookie
        });
        
        if (!response.ok) {
            // 401错误时返回空数组（游客模式）
            if (response.status === 401) {
                chatHistory = [];
                updateHistoryList();
                return;
            }
            console.error('加载聊天历史失败:', response.status);
            return;
        }
        
        // 检查响应内容类型
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            chatHistory = await response.json();
        } else {
            // 如果不是JSON，可能是HTML（被重定向），返回空数组
            chatHistory = [];
        }
    
        // 更新历史对话列表显示
        updateHistoryList();
    } catch (error) {
        console.error('加载聊天历史错误:', error);
        // 出错时返回空数组
        chatHistory = [];
        updateHistoryList();
    } finally {
        isLoadingHistory = false;
    }
}

/* 创建粒子效果等待动画 */
function createParticleLoading() {
    const container = document.createElement('div');
    container.className = 'particle-loading';
    
    const particleContainer = document.createElement('div');
    particleContainer.className = 'particle-container';
    
    // 创建9个粒子
    for (let i = 0; i < 9; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particleContainer.appendChild(particle);
    }
    
    const text = document.createElement('div');
    text.className = 'particle-loading-text';
    text.textContent = '等待中...';
    
    container.appendChild(particleContainer);
    container.appendChild(text);
    
    return container;
}

/* 获取关键词文本 */
function getKeywordsText() {
    const keywordsContainer = document.getElementById('keywordsContainer');
    if (!keywordsContainer) return '';
    
    const keywords = [];
    keywordsContainer.querySelectorAll('.keyword-tag').forEach(tag => {
        const keywordText = tag.querySelector('.keyword-text');
        if (keywordText) {
            keywords.push(keywordText.textContent.trim());
        }
    });
    
    return keywords.length > 0 ? keywords.join(' ') : '';
}

/* 从 contenteditable div 获取纯文本 */
function getInputText() {
    if (!input) return '';
    
    // 如果是 contenteditable div，获取纯文本
    if (input.contentEditable === 'true') {
        return input.textContent || input.innerText || '';
    }
    
    // 如果是 textarea，直接获取值
    return input.value || '';
}

/* 获取完整的输入文本（关键词 + 普通文本） */
function getFullInputText() {
    const keywordsText = getKeywordsText();
    const inputText = getInputText().trim();
    
    if (keywordsText && inputText) {
        return keywordsText + ' ' + inputText;
    } else if (keywordsText) {
        return keywordsText;
    } else {
        return inputText;
    }
}

/* 发送消息并调用豆包API（支持流式响应） */
async function send() {
    initGlobalElements(); // 确保全局元素已初始化
    if (!input || !sendBtn) {
        console.error('输入框或发送按钮未找到');
        return;
    }
    
    const text = getFullInputText().trim();
    if (!text) return;

    // 第一次发送触发布局切换
    if (!chatActivated) activateChatMode();

    // 禁用输入和发送按钮
    if (input.contentEditable === 'true') {
        input.contentEditable = 'false';
        input.style.pointerEvents = 'none';
        input.style.opacity = '0.6';
    } else {
        input.disabled = true;
    }
    sendBtn.disabled = true;

    try {
        // 构建提示词增强后的文本
        const enhanced = (typeof window.buildEnhancedPrompt === 'function') ? window.buildEnhancedPrompt(text) : text;

        // 显示用户消息（展示原始输入更直观）
        const userMessageElement = displayMessage('user', text);
        currentUserMessageElement = userMessageElement;
        currentUserMessageTimestamp = Date.now();
        
        // 清空输入框和关键词
        if (input.contentEditable === 'true') {
            input.innerHTML = '';
        } else {
            input.value = '';
        }
        
        // 清空关键词容器
        const keywordsContainer = document.getElementById('keywordsContainer');
        const inputDivider = document.getElementById('inputDivider');
        if (keywordsContainer) {
            keywordsContainer.innerHTML = '';
        }
        if (inputDivider) {
            inputDivider.style.display = 'none';
        }
        
        // 调整输入框高度
        if (typeof adjustInputHeight === 'function') {
            adjustInputHeight();
        }

        // 创建AI消息容器（用于流式显示）
        const aiMessageRow = document.createElement('div');
        aiMessageRow.className = 'ai-message';
        
        // 创建头像容器
        const avatarContainer = document.createElement('div');
        avatarContainer.className = 'avatar-container';
        
        const avatar = document.createElement('img');
        avatar.className = 'message-avatar';
        const aiAvatar = (window.ChatConfig && window.ChatConfig.avatars && window.ChatConfig.avatars.ai) || '/src/pages/MainPage/Utilities/Images/AI.png';
        avatar.src = aiAvatar;
        avatar.alt = 'AI';
        avatar.onerror = function() {
            this.style.display = 'none';
            const textAvatar = document.createElement('div');
            textAvatar.className = 'text-avatar';
            textAvatar.textContent = 'AI';
            avatarContainer.appendChild(textAvatar);
        };
        avatarContainer.appendChild(avatar);
        
        // 创建消息包装器
        const messageWrapper = document.createElement('div');
        messageWrapper.className = 'message-wrapper';
        
        // 创建消息内容容器（初始显示等待动画）
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        messageContent.appendChild(createParticleLoading());
        
        // 创建操作按钮容器（初始隐藏）
        const actionButtons = document.createElement('div');
        actionButtons.className = 'message-actions';
        
        messageWrapper.appendChild(messageContent);
        messageWrapper.appendChild(actionButtons);
        aiMessageRow.appendChild(avatarContainer);
        aiMessageRow.appendChild(messageWrapper);
        
        chat.appendChild(aiMessageRow);
        scrollChatToBottom();

        // 创建AbortController用于取消请求
        currentAbortController = new AbortController();

        // 调用流式API
        await handleChatStream(enhanced, messageContent, actionButtons, aiMessageRow);

        // 保存当前对话到历史记录（异步，不阻塞）
        saveCurrentChatToHistory().catch(err => {
            console.error('保存聊天会话失败:', err);
        });
    } catch (error) {
        if (error.name === 'AbortError') {
            console.log('请求已取消');
            // 移除AI消息元素
            const aiMessages = chat.querySelectorAll('.ai-message');
            if (aiMessages.length > 0) {
                const lastAi = aiMessages[aiMessages.length - 1];
                lastAi.remove();
            }
            showToast('消息已撤回', 'info');
        } else {
        console.error('发送消息错误:', error);
            const errorMsg = error.message || '抱歉，我遇到了一些问题，请稍后再试。';
            // 移除等待动画，显示错误
            const aiMessages = chat.querySelectorAll('.ai-message');
            if (aiMessages.length > 0) {
                const lastAi = aiMessages[aiMessages.length - 1];
                const messageContent = lastAi.querySelector('.message-content');
                if (messageContent) {
                    messageContent.innerHTML = '<div class="error-message">' + errorMsg + '</div>';
                }
            }
            showToast('发送失败: ' + errorMsg, 'error');
        }
    } finally {
        // 重新启用输入和发送按钮
        if (input.contentEditable === 'false') {
            input.contentEditable = 'true';
            input.style.pointerEvents = 'auto';
            input.style.opacity = '1';
        } else {
            input.disabled = false;
        }
        sendBtn.disabled = false;
        input.focus();
        
        // 清理
        currentAbortController = null;
        currentUserMessageElement = null;
        currentUserMessageTimestamp = null;
    }
}
/* 流式处理AI回复 */
async function handleChatStream(userMessage, messageContentElement, actionButtonsElement, messageRowElement) {
    try {
        // 构建完整的消息历史（包括当前对话的所有消息）
        const allMessages = currentChatMessages.map(msg => {
            if (msg.sender === 'user') {
                return {
                    role: "user",
                    content: [{ type: "text", text: msg.text }]
                };
            } else {
                return {
                    role: "assistant",
                    content: msg.text
                };
            }
        });
        
        // 添加当前用户消息
        allMessages.push({
            role: "user",
            content: [{ type: "text", text: userMessage }]
        });
        
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            signal: currentAbortController?.signal, // 支持取消请求
            body: JSON.stringify({
                messages: allMessages,
                stream: true // 启用流式响应
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            if (response.status === 401) {
                throw new Error('未登录，请重新登录');
            }
            throw new Error(`API调用失败: ${response.status} - ${errText}`);
        }

        // 清空等待动画，准备显示内容
        messageContentElement.innerHTML = '';
        
        // 重置渲染状态
        resetStreamingRender();
        
        // 创建文本容器用于流式显示
        const textContainer = document.createElement('div');
        textContainer.className = 'streaming-text';
        messageContentElement.appendChild(textContainer);
        
        // 检查响应体是否可用
        if (!response.body) {
            throw new Error('响应体不可用，可能不是流式响应');
        }
        
        let fullText = '';
        let buffer = '';
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        // 读取流式数据
        try {
            while (true) {
                const { done, value } = await reader.read();
                
                if (done) break;
                
                if (!value) continue; // 跳过空值
                
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';
                
                for (const line of lines) {
                    if (!line.trim()) continue; // 跳过空行
                    
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6).trim();
                        if (data === '[DONE]' || data === '') {
                            // 流式传输完成，处理最终内容
                            if (fullText) {
                                renderStreamingContent(fullText, textContainer);
                                addAIMessageActions(fullText, actionButtonsElement);
                                
                                // 添加到缓存
                                currentChatMessages.push({
                                    sender: 'ai',
                                    text: fullText,
                                    timestamp: Date.now()
                                });
                            }
                            return;
                        }
                        
                        try {
                            const json = JSON.parse(data);
                            // 处理流式响应格式
                            if (json.choices && json.choices[0]) {
                                const choice = json.choices[0];
                                // 检查delta字段（流式增量）
                                if (choice.delta && choice.delta.content) {
                                    fullText += choice.delta.content;
                                    // 实时更新显示（防抖优化）
                                    renderStreamingContent(fullText, textContainer);
                                    // 定期滚动到底部
                                    requestAnimationFrame(() => {
                                        scrollChatToBottom();
                                    });
                                }
                                // 检查message字段（完整消息，兼容非流式响应）
                                else if (choice.message && choice.message.content) {
                                    fullText = choice.message.content;
                                    renderStreamingContent(fullText, textContainer);
                                    scrollChatToBottom();
                                }
                            }
                        } catch (e) {
                            // 忽略解析错误（可能是数据不完整）
                            console.warn('解析流式数据失败:', e, '数据:', data.substring(0, 100));
                        }
                    }
                }
            }
        } catch (readError) {
            console.error('读取流式数据错误:', readError);
            // 如果读取出错，至少保存已有的文本
            if (fullText) {
                renderStreamingContent(fullText, textContainer);
                addAIMessageActions(fullText, actionButtonsElement);
            }
            throw readError;
        }
        
        // 处理剩余buffer（如果流式传输正常结束，这里通常为空）
        if (buffer.trim()) {
            try {
                const json = JSON.parse(buffer);
                if (json.choices && json.choices[0]) {
                    const choice = json.choices[0];
                    if (choice.delta && choice.delta.content) {
                        fullText += choice.delta.content;
                    } else if (choice.message && choice.message.content) {
                        fullText = choice.message.content;
                    }
                }
            } catch (e) {
                // 忽略解析错误
            }
        }
        
        // 确保最终渲染完成（等待防抖完成）
        // 先立即添加到缓存，确保数据不丢失
        if (fullText) {
            currentChatMessages.push({
                sender: 'ai',
                text: fullText,
                timestamp: Date.now()
            });
        }
        
        // 延迟渲染以确保防抖完成
        setTimeout(() => {
            if (fullText) {
                renderStreamingContent(fullText, textContainer);
                addAIMessageActions(fullText, actionButtonsElement);
                scrollChatToBottom();
            }
        }, 150); // 等待防抖完成
        
    } catch (error) {
        if (error.name === 'AbortError') {
            throw error; // 重新抛出以便上层处理
        }
        console.error('流式API调用错误:', error);
        messageContentElement.innerHTML = '<div class="error-message">❌ 后端或豆包API错误，请检查服务</div>';
        if (error.message.includes('未登录')) {
            messageContentElement.innerHTML = '<div class="error-message">❌ 未登录，请先登录</div>';
        }
    }
}

/* 渲染流式内容（支持Markdown、LaTeX、代码高亮等） */
let lastRenderedText = '';
let renderDebounceTimer = null;

function renderStreamingContent(text, container) {
    // 防抖优化：避免过于频繁的重新渲染
    if (renderDebounceTimer) {
        clearTimeout(renderDebounceTimer);
    }
    
    renderDebounceTimer = setTimeout(() => {
        try {
            // 如果文本没有变化，跳过渲染
            if (text === lastRenderedText) {
                return;
            }
            
            lastRenderedText = text;
            
            // 使用marked库渲染Markdown（检查库是否加载）
            if (typeof marked === 'undefined' || !marked.parse) {
                console.warn('marked库未加载，使用纯文本显示');
                container.textContent = text;
                return;
            }
            
            const htmlContent = marked.parse(text);
            container.innerHTML = htmlContent;
            
            // 对代码块进行语法高亮（检查库是否加载）
            if (typeof hljs !== 'undefined' && hljs.highlightElement) {
                container.querySelectorAll('pre code').forEach((block) => {
                    // 如果已经高亮过，跳过
                    if (block.classList.contains('hljs')) {
                        return;
                    }
                    
                    // 尝试自动检测语言
                    const language = detectCodeLanguage(block.textContent);
                    if (language) {
                        block.className = `language-${language}`;
                    }
                    
                    try {
                        hljs.highlightElement(block);
                    } catch (e) {
                        // 高亮失败时使用默认样式
                        console.warn('代码高亮失败:', e);
                    }
                });
            }
            
            // 处理LaTeX公式（如果存在）
            renderLatexFormulas(container);
            
            // 处理高级缩进和序号
            enhanceFormatting(container);
            
            // 为代码块添加工具栏
            enhanceCodeBlocks(container);
        } catch (error) {
            console.error('内容渲染错误:', error);
            container.textContent = text;
        }
    }, 100); // 100ms防抖，平衡响应速度和性能
}

// 重置渲染状态（用于新消息）
function resetStreamingRender() {
    lastRenderedText = '';
    if (renderDebounceTimer) {
        clearTimeout(renderDebounceTimer);
        renderDebounceTimer = null;
    }
}

/* 检测代码语言 */
function detectCodeLanguage(code) {
    if (!code || typeof code !== 'string') return null;
    
    const codeTrimmed = code.trim();
    if (!codeTrimmed) return null;
    
    const patterns = {
        'javascript': /^(function|const|let|var|=>|import|export)/,
        'python': /^(def|import|from|class|print|if __name__)/,
        'java': /^(public|private|class|import java)/,
        'cpp': /^(#include|using namespace|int main|std::)/,
        'c': /^(#include|int main|printf|scanf)/,
        'html': /^(<!DOCTYPE|<html|<head|<body)/,
        'css': /^(\.|#|@media|@keyframes)/,
        'sql': /^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER)/,
        'json': /^(\s*\{|\s*\[)/,
        'xml': /^(<\?xml|<[A-Z])/,
        'bash': /^(#!\/bin\/|echo|if\s+\[|for\s+|while\s+)/,
        'php': /^(<\?php|<\?=|\$)/,
        'ruby': /^(def |class |require |module )/,
        'go': /^(package |import |func |var |const )/,
        'rust': /^(fn |let |use |pub |struct |impl )/,
        'swift': /^(import |func |class |struct |enum |let |var )/,
        'kotlin': /^(fun |class |import |val |var )/,
        'typescript': /^(export |import |interface |type |class |const )/,
    };
    
    try {
        for (const [lang, pattern] of Object.entries(patterns)) {
            if (pattern && pattern.test && pattern.test(codeTrimmed)) {
                return lang;
            }
        }
    } catch (e) {
        console.warn('代码语言检测错误:', e);
    }
    
    return null;
}

/* 渲染LaTeX公式 */
function renderLatexFormulas(container) {
    // 查找行内公式 $...$ 和块级公式 $$...$$
    const inlinePattern = /\$([^$\n]+?)\$/g;
    const blockPattern = /\$\$([^$]+?)\$\$/g;
    
    container.innerHTML = container.innerHTML
        .replace(blockPattern, (match, formula) => {
            return `<div class="latex-block">$$${formula}$$</div>`;
        })
        .replace(inlinePattern, (match, formula) => {
            return `<span class="latex-inline">$${formula}$</span>`;
        });
    
    // 如果页面加载了MathJax或KaTeX，可以在这里初始化
    if (window.MathJax) {
        MathJax.typesetPromise([container]).catch((err) => {
            console.error('MathJax渲染错误:', err);
        });
    } else if (window.katex) {
        container.querySelectorAll('.latex-inline, .latex-block').forEach(el => {
            try {
                const formula = el.textContent.replace(/\$/g, '').trim();
                katex.render(formula, el, {
                    throwOnError: false,
                    displayMode: el.classList.contains('latex-block')
                });
            } catch (e) {
                console.error('KaTeX渲染错误:', e);
            }
        });
    }
}

/* 增强格式（缩进、序号等） */
function enhanceFormatting(container) {
    // 处理多级缩进列表
    container.querySelectorAll('ul, ol').forEach(list => {
        let depth = 0;
        let parent = list.parentElement;
        while (parent && parent !== container) {
            if (parent.tagName === 'UL' || parent.tagName === 'OL') {
                depth++;
            }
            parent = parent.parentElement;
        }
        if (depth > 0) {
            list.style.paddingLeft = `${20 + depth * 20}px`;
        }
    });
    
    // 处理代码块的序号显示
    container.querySelectorAll('pre').forEach(pre => {
        const code = pre.querySelector('code');
        if (code && code.textContent.split('\n').length > 5) {
            pre.classList.add('code-with-lines');
        }
    });
}

/* 增强代码块 - 添加工具栏（语言标识、复制、主题切换） */
function enhanceCodeBlocks(container) {
    const codeBlocks = container.querySelectorAll('pre code');
    
    codeBlocks.forEach((codeElement) => {
        const preElement = codeElement.parentElement;
        
        // 如果已经添加过工具栏，跳过
        if (preElement.querySelector('.code-block-toolbar')) {
            return;
        }
        
        // 检测语言
        const language = detectCodeLanguageFromElement(codeElement);
        const languageName = language || 'text';
        
        // 创建工具栏
        const toolbar = document.createElement('div');
        toolbar.className = 'code-block-toolbar';
        
        // 左侧：语言标识
        const header = document.createElement('div');
        header.className = 'code-block-header';
        const languageLabel = document.createElement('span');
        languageLabel.className = 'code-block-language';
        languageLabel.textContent = languageName;
        header.appendChild(languageLabel);
        
        // 右侧：操作按钮
        const actions = document.createElement('div');
        actions.className = 'code-block-actions';
        
        // 主题切换按钮
        const themeBtn = document.createElement('button');
        themeBtn.className = 'code-block-btn theme-btn';
        themeBtn.innerHTML = '🎨 主题';
        themeBtn.title = '切换代码主题';
        
        // 主题选择器
        const themeSelector = document.createElement('div');
        themeSelector.className = 'code-theme-selector';
        const themeMenu = document.createElement('div');
        themeMenu.className = 'code-theme-menu';
        
        const themes = [
            { name: '深色', value: 'dark' },
            { name: '浅色', value: 'light' }
        ];
        
        themes.forEach(theme => {
            const item = document.createElement('div');
            item.className = `code-theme-item ${preElement.dataset.theme === theme.value || (!preElement.dataset.theme && theme.value === 'dark') ? 'active' : ''}`;
            item.textContent = theme.name;
            item.onclick = (e) => {
                e.stopPropagation();
                preElement.dataset.theme = theme.value;
                // 更新高亮主题
                updateCodeTheme(preElement, theme.value);
                // 更新活动状态
                themeMenu.querySelectorAll('.code-theme-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                themeMenu.classList.remove('show');
            };
            themeMenu.appendChild(item);
        });
        
        themeSelector.appendChild(themeMenu);
        themeBtn.onclick = (e) => {
            e.stopPropagation();
            themeMenu.classList.toggle('show');
        };
        
        // 复制按钮
        const copyBtn = document.createElement('button');
        copyBtn.className = 'code-block-btn copy-btn';
        copyBtn.innerHTML = '📋 复制';
        copyBtn.title = '复制代码';
        copyBtn.onclick = () => copyCodeBlock(codeElement, preElement);
        
        actions.appendChild(themeBtn);
        actions.appendChild(themeSelector);
        actions.appendChild(copyBtn);
        
        toolbar.appendChild(header);
        toolbar.appendChild(actions);
        
        // 将工具栏插入到pre元素的开头
        preElement.insertBefore(toolbar, codeElement);
        
        // 设置默认主题
        if (!preElement.dataset.theme) {
            preElement.dataset.theme = 'dark';
        }
        
        // 点击外部关闭主题菜单
        document.addEventListener('click', function closeThemeMenu(e) {
            if (!themeMenu.contains(e.target) && e.target !== themeBtn) {
                themeMenu.classList.remove('show');
                document.removeEventListener('click', closeThemeMenu);
            }
        });
    });
}

/* 从代码元素检测语言 */
function detectCodeLanguageFromElement(codeElement) {
    // 从class中提取语言
    const classList = Array.from(codeElement.classList);
    for (const className of classList) {
        if (className.startsWith('language-')) {
            return className.replace('language-', '');
        }
        if (className.startsWith('hljs-language-')) {
            return className.replace('hljs-language-', '');
        }
    }
    
    // 如果没有找到，尝试从文本内容检测
    return detectCodeLanguage(codeElement.textContent);
}

/* 复制代码块 */
function copyCodeBlock(codeElement, preElement) {
    const codeText = codeElement.textContent;
    
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(codeText).then(() => {
            showCodeCopySuccess(preElement);
        }).catch(err => {
            console.error('复制失败:', err);
            fallbackCopyCode(codeText);
        });
    } else {
        fallbackCopyCode(codeText);
    }
}

/* 降级复制方案 */
function fallbackCopyCode(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
        document.execCommand('copy');
        showToast('代码已复制到剪贴板', 'success');
    } catch (err) {
        console.error('复制失败:', err);
        showToast('复制失败，请手动复制', 'error');
    }
    
    document.body.removeChild(textArea);
}

/* 显示复制成功提示 */
function showCodeCopySuccess(preElement) {
    // 移除已存在的提示
    const existing = preElement.querySelector('.code-copy-success');
    if (existing) {
        existing.remove();
    }
    
    const success = document.createElement('div');
    success.className = 'code-copy-success show';
    success.textContent = '已复制！';
    preElement.style.position = 'relative';
    preElement.appendChild(success);
    
    setTimeout(() => {
        success.classList.remove('show');
        setTimeout(() => success.remove(), 300);
    }, 1500);
}

/* 更新代码主题 */
function updateCodeTheme(preElement, theme) {
    // 移除旧的highlight.js主题类
    const codeElement = preElement.querySelector('code');
    if (!codeElement) return;
    
    // 移除所有hljs主题类
    codeElement.classList.forEach(className => {
        if (className.startsWith('hljs-') && className !== 'hljs') {
            codeElement.classList.remove(className);
        }
    });
    
    // 根据主题切换highlight.js样式表
    const currentLink = document.querySelector('link[href*="highlight.js"][href*="styles"]');
    if (currentLink) {
        const themeMap = {
            'dark': 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css',
            'light': 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'
        };
        
        const newTheme = themeMap[theme] || themeMap['dark'];
        if (currentLink.href !== newTheme) {
            const newLink = document.createElement('link');
            newLink.rel = 'stylesheet';
            newLink.href = newTheme;
            newLink.onload = () => {
                // 重新高亮代码
                if (typeof hljs !== 'undefined' && hljs.highlightElement) {
                    try {
                        hljs.highlightElement(codeElement);
                    } catch (e) {
                        console.warn('重新高亮失败:', e);
                    }
                }
                // 移除旧链接
                setTimeout(() => currentLink.remove(), 100);
            };
            document.head.appendChild(newLink);
        }
    }
}

/* 添加AI消息操作按钮 */
function addAIMessageActions(text, actionButtonsElement) {
    actionButtonsElement.innerHTML = '';
    
    // 复制按钮
    const copyBtn = document.createElement('button');
    copyBtn.className = 'action-btn copy-btn';
    copyBtn.innerHTML = '📋 复制';
    copyBtn.title = '复制消息内容';
    copyBtn.onclick = () => copyMessage(text);
    
    // 分享对话按钮
    const shareBtn = document.createElement('button');
    shareBtn.className = 'action-btn share-btn';
    shareBtn.innerHTML = '🔗 分享对话';
    shareBtn.title = '分享此对话';
    shareBtn.onclick = () => shareConversation();
    
    actionButtonsElement.appendChild(copyBtn);
    actionButtonsElement.appendChild(shareBtn);
}

// 保持向后兼容的handleChat函数
async function handleChat(userMessage) {
    // 非流式模式，用于重新提交等场景
    try {
        const allMessages = currentChatMessages.map(msg => {
            if (msg.sender === 'user') {
                return {
                    role: "user",
                    content: [{ type: "text", text: msg.text }]
                };
            } else {
                return {
                    role: "assistant",
                    content: msg.text
                };
            }
        });
        
        allMessages.push({
            role: "user",
            content: [{ type: "text", text: userMessage }]
        });
        
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                messages: allMessages,
                stream: false
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            if (response.status === 401) {
                throw new Error('未登录，请重新登录');
            }
            throw new Error(`API调用失败: ${response.status} - ${errText}`);
        }

        const data = await response.json();
        const aiResponse = data.choices[0].message.content;
        
        currentChatMessages.push({
            sender: 'ai',
            text: aiResponse,
            timestamp: Date.now()
        });
        
        return aiResponse;
    } catch (error) {
        console.error('API调用错误:', error);
        if (error.message.includes('未登录')) {
            return "❌ 未登录，请先登录";
        }
        return "❌ 后端或豆包API错误，请检查服务";
    }
}

/* 绑定事件 */
function bindEvents() {
    initGlobalElements(); // 确保全局元素已初始化
    
    if (sendBtn) {
        sendBtn.addEventListener('click', send);
    }
    
    // 处理键盘事件
    if (input) {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                if (e.shiftKey) {
                    // Shift+Enter 换行，不阻止默认行为
                    return;
                } else {
                    // 普通Enter发送消息
                    e.preventDefault();
                    send();
                }
            }
        });

        // 动态调整输入框高度
        function adjustInputHeight() {
            if (input) {
                input.style.height = 'auto';
                const scrollHeight = input.scrollHeight;
                const maxHeight = 200; // 最大高度（px）
                const minHeight = 60; // 最小高度（px）
                const newHeight = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
                input.style.height = newHeight + 'px';
            }
        }
        
        // 初始化时调整一次
        adjustInputHeight();
        
        // 输入时自动调整高度
        input.addEventListener('input', adjustInputHeight);
        
        // 处理 contenteditable 的粘贴事件，移除格式
        if (input.contentEditable === 'true') {
            input.addEventListener('paste', function(e) {
                e.preventDefault();
                const text = (e.clipboardData || window.clipboardData).getData('text/plain');
                document.execCommand('insertText', false, text);
            });
            
            // 处理退格键删除关键词标记
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Backspace') {
                    const selection = window.getSelection();
                    if (selection.rangeCount > 0) {
                        const range = selection.getRangeAt(0);
                        const startNode = range.startContainer;
                        
                        // 如果光标在关键词标记内，删除整个标记
                        if (startNode.nodeType === Node.TEXT_NODE) {
                            const parent = startNode.parentElement;
                            if (parent && parent.classList.contains('keyword-tag')) {
                                if (range.startOffset === 0) {
                                    e.preventDefault();
                                    parent.remove();
                                    if (typeof cleanupEmptyNodes === 'function') {
                                        cleanupEmptyNodes(input);
                                    }
                                    adjustInputHeight();
                                }
                            }
                        }
                    }
                }
            });
        }
    }
    
    // 创建关键词标记元素
    function createKeywordTag(text) {
        const tag = document.createElement('span');
        tag.className = 'keyword-tag';
        tag.setAttribute('data-keyword', text);
        
        const prefix = document.createElement('span');
        prefix.className = 'keyword-prefix';
        
        const textSpan = document.createElement('span');
        textSpan.className = 'keyword-text';
        textSpan.textContent = text;
        
        tag.appendChild(prefix);
        tag.appendChild(textSpan);
        
        // 点击删除关键词
        tag.addEventListener('click', function(e) {
            e.stopPropagation();
            tag.remove();
            
            // 更新分隔线显示
            updateDividerVisibility();
            
            // 调整高度
            if (typeof adjustInputHeight === 'function') {
                adjustInputHeight();
            }
            
            // 聚焦到输入框
            input.focus();
        });
        
        return tag;
    }
    
    // 更新分隔线显示
    function updateDividerVisibility() {
        const keywordsContainer = document.getElementById('keywordsContainer');
        const inputDivider = document.getElementById('inputDivider');
        const hasKeywords = keywordsContainer && keywordsContainer.children.length > 0;
        const hasText = input && getInputText().trim().length > 0;
        
        // 更新关键词容器显示
        if (keywordsContainer) {
            keywordsContainer.style.display = hasKeywords ? 'flex' : 'none';
        }
        
        // 更新分隔线显示
        if (inputDivider) {
            inputDivider.style.display = (hasKeywords && hasText) ? 'block' : 'none';
        }
    }
    
    // 清理空文本节点
    function cleanupEmptyNodes(element) {
        const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );
        
        const textNodes = [];
        let node;
        while (node = walker.nextNode()) {
            if (node.textContent.trim() === '') {
                textNodes.push(node);
            }
        }
        
        textNodes.forEach(node => {
            if (node.parentNode) {
                node.parentNode.removeChild(node);
            }
        });
    }
    
    // 建议按钮：填充到输入框，允许用户编辑后再发送
    document.querySelectorAll('.suggest-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            // 从data-suggest属性获取建议内容，如果没有则使用按钮文本
            const suggestText = this.getAttribute('data-suggest') || this.textContent.trim().replace(/[📋⚖️📚✍️💡🔍]/g, '').trim();
            
            if (input) {
                const keywordsContainer = document.getElementById('keywordsContainer');
                
                if (keywordsContainer) {
                    // 创建关键词标记并添加到关键词容器
                    const keywordTag = createKeywordTag(suggestText);
                    keywordsContainer.appendChild(keywordTag);
                    
                    // 显示关键词容器（如果有关键词）
                    if (keywordsContainer.children.length > 0) {
                        keywordsContainer.style.display = 'flex';
                    }
                }
                
                // 更新分隔线显示
                updateDividerVisibility();
                
                // 自动调整输入框高度
                if (typeof adjustInputHeight === 'function') {
                    adjustInputHeight();
                }
                
                // 聚焦到输入框，方便用户编辑
                input.focus();
                
                // 将光标移到末尾
                if (input.contentEditable === 'true') {
                    setTimeout(() => {
                        const range = document.createRange();
                        range.selectNodeContents(input);
                        range.collapse(false);
                        const selection = window.getSelection();
                        selection.removeAllRanges();
                        selection.addRange(range);
                    }, 0);
                } else {
                    setTimeout(() => {
                        input.setSelectionRange(input.value.length, input.value.length);
                    }, 0);
                }
                
                // 添加视觉反馈：输入框高亮提示
                input.style.transition = 'box-shadow 0.3s ease';
                input.style.boxShadow = '0 0 0 3px rgba(102, 126, 234, 0.3)';
                setTimeout(() => {
                    input.style.boxShadow = '';
                }, 1000);
                
                // 按钮点击反馈动画
                this.classList.add('suggest-clicked');
                setTimeout(() => {
                    this.classList.remove('suggest-clicked');
                }, 500);
                
                // 显示提示信息
                showToast('关键词已添加，您可以继续输入或编辑', 'info');
            }
        });
    });
    
    // 监听输入框内容变化，更新分隔线显示
    if (input && input.contentEditable === 'true') {
        input.addEventListener('input', function() {
            updateDividerVisibility();
        });
    }
}

// 在DOM加载完成后绑定事件
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
} else {
    bindEvents();
}

// 建议按钮的事件绑定已在bindEvents函数中处理

/* 重置当前对话，开始新对话 */
async function resetChat() {
    // 保存当前对话到历史记录（如果有内容）
    await saveCurrentChatToHistory();
    
    // 清空聊天区域
    chat.innerHTML = '';
    
    // 清空当前对话缓存
    currentChatMessages = [];
    
    // 重置聊天状态
    if (chatActivated) {
        // 恢复标题显示
        if (mainTitle) {
            mainTitle.style.display = '';
            mainTitle.style.opacity = '1';
        }
        
        // 移除聊天激活状态
        mainArea.classList.remove('chat-active');
        
        // 重置聊天区域样式
        chat.style.maxHeight = '0';
        chat.style.opacity = '0';
        
        // 重置标志
        chatActivated = false;
        
        // 重新居中标题
        positionMainTitleCenter();
    }
    
    // 重置对话ID（null表示新对话）
    currentChatId = null;
    
    // 重置后，恢复到初始状态（未开启对话），显示提示词增强面板和书签区域
    // 确保这两个组件在初始状态时正常显示
    const promptSidebar = document.querySelector('.prompt-enhance-sidebar');
    const bookmarksContainer = document.querySelector('.bookmarks-container');
    
    // 重置后一定是初始状态（chatActivated = false），所以显示这两个组件
    // 使用 requestAnimationFrame 确保在 DOM 更新后执行
    requestAnimationFrame(() => {
        // 确保 chatActivated 为 false（初始状态）
        if (!chatActivated) {
            if (promptSidebar) {
                // 移除内联样式，让组件使用 CSS 默认样式显示
                promptSidebar.style.removeProperty('display');
            }
            if (bookmarksContainer) {
                // 移除内联样式，让组件使用 CSS 默认样式显示
                bookmarksContainer.style.removeProperty('display');
            }
        }
    });
}

/* 删除历史对话（使用API） */
// 删除游客聊天历史
function deleteGuestChat(chatId) {
    try {
        const history = loadGuestChatHistory();
        const filtered = history.filter(h => h.id !== chatId);
        saveGuestChatHistory(filtered);
        chatHistory = filtered;
        updateHistoryList();
        return true;
    } catch (e) {
        console.error('删除游客聊天失败:', e);
        return false;
    }
}

async function deleteChat(chatId, event) {
    // 阻止事件冒泡，避免触发点击历史项
    event.stopPropagation();
    
    const isGuest = isGuestMode();
    
    if (isGuest) {
        // 游客模式：从localStorage删除
        deleteGuestChat(chatId);
        
        // 如果删除的是当前对话，重置为新对话
        if (chatId === currentChatId) {
            resetChat();
            // 更新菜单项活动状态
            document.querySelectorAll('.menu-item').forEach(item => {
                item.classList.remove('active');
            });
            if (newChatBtn) newChatBtn.classList.add('active');
        }
        
        showToast('对话已删除', 'success');
        return;
    }
    
    // 登录用户：使用API
    try {
        const response = await fetch(`/api/chat/sessions/${chatId}`, {
            method: 'DELETE',
            credentials: 'include' // 包含cookie
        });
        
        if (!response.ok) {
            const errText = await response.text();
            console.error('删除聊天会话失败:', errText);
            showToast('删除失败，请稍后重试', 'error');
            return;
        }
    
        // 如果删除的是当前对话，重置为新对话
        if (chatId === currentChatId) {
            resetChat();
            // 更新菜单项活动状态
            document.querySelectorAll('.menu-item').forEach(item => {
                item.classList.remove('active');
            });
            if (newChatBtn) newChatBtn.classList.add('active');
        }
    
        // 重新加载历史记录
        await loadChatHistory();
        showToast('对话已删除', 'success');
    } catch (error) {
        console.error('删除聊天会话错误:', error);
        showToast('删除失败，请稍后重试', 'error');
    }
}

/* 收藏工具函数（支持游客模式） */
let cachedFavorites = [];
let favoritesLoaded = false;

// 检查是否是游客模式
function isGuestMode() {
    try {
        return localStorage.getItem('is_guest') === 'true';
    } catch (e) {
        return false;
    }
}

// 从localStorage加载游客收藏数据
function loadGuestFavorites() {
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
}

// 保存游客收藏数据到localStorage
function saveGuestFavorites(favorites) {
    try {
        const guestData = {
            favorites: favorites,
            expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7天有效期
        };
        localStorage.setItem('guest_favorites', JSON.stringify(guestData));
    } catch (e) {
        console.error('保存游客收藏失败:', e);
    }
}

async function loadFavorites() {
    if (favoritesLoaded) return cachedFavorites;
    
    const isGuest = isGuestMode();
    
    if (isGuest) {
        // 游客模式：从localStorage加载
        cachedFavorites = loadGuestFavorites();
        favoritesLoaded = true;
        return cachedFavorites;
    }
    
    // 登录用户：从API加载
    try {
        const response = await fetch('/api/user/favorites', {
            method: 'GET',
            credentials: 'include'
        });
        
        if (!response.ok) {
            // 401错误时返回空数组（游客模式）
            if (response.status === 401) {
                cachedFavorites = [];
                favoritesLoaded = true;
                return [];
            }
            console.error('加载收藏失败:', response.status);
            return [];
        }
        
        // 检查响应内容类型
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            cachedFavorites = await response.json();
        } else {
            // 如果不是JSON，可能是HTML（被重定向），返回空数组
            cachedFavorites = [];
        }
        
        favoritesLoaded = true;
        return cachedFavorites;
    } catch (error) {
        console.error('加载收藏错误:', error);
        // 出错时返回空数组
        cachedFavorites = [];
        favoritesLoaded = true;
        return [];
    }
}

function isChatFavorited(chatId) {
    return cachedFavorites.some(f => f.id === String(chatId));
}

/* 更新历史对话列表显示（编号、右对齐按钮、标题省略、收藏动画/状态） */
function updateHistoryList() {
    const historyList = document.querySelector('.history-list');
    if (!historyList) return;
    
    // 清空当前列表
    historyList.innerHTML = '';
    
    // 按时间倒序排列历史对话
    const sortedHistory = [...chatHistory].sort((a, b) => b.timestamp - a.timestamp);
    
    // 添加历史对话项
    sortedHistory.forEach((chat, index) => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.dataset.chatId = chat.id;
        historyItem.style.display = 'flex';
        historyItem.style.alignItems = 'center';
        historyItem.style.gap = '8px';

        // 左侧：编号+标题（超长省略）
        const titleSpan = document.createElement('span');
        titleSpan.className = 'history-title';
        titleSpan.style.flex = '1';
        titleSpan.style.minWidth = '0';
        titleSpan.style.overflow = 'hidden';
        titleSpan.style.whiteSpace = 'nowrap';
        titleSpan.style.textOverflow = 'ellipsis';
        titleSpan.textContent = `${index + 1}. ${chat.title || '未命名对话'}`;
        historyItem.appendChild(titleSpan);

        // 右侧操作区
        const actions = document.createElement('div');
        actions.style.display = 'flex';
        actions.style.alignItems = 'center';
        actions.style.gap = '8px';
        actions.style.marginLeft = '8px';

        // 收藏按钮（根据状态切换图标，点击动画）
        const favoriteBtn = document.createElement('span');
        favoriteBtn.className = 'favorite-btn';
        favoriteBtn.style.cursor = 'pointer';
        favoriteBtn.style.display = 'inline-flex';
        favoriteBtn.style.transition = 'transform 0.2s ease';
        const setFavIcon = (active) => {
            favoriteBtn.innerHTML = active
                ? '<img src="/src/pages/MainPage/Utilities/Images/favorite_item_active.png" style="width: 20px; height: 20px;">'
                : '<img src="/src/pages/MainPage/Utilities/Images/favorite_item.png" style="width: 20px; height: 20px;">';
            favoriteBtn.title = active ? '已收藏，点击取消收藏' : '收藏此对话';
        };
        // 异步加载收藏状态
        loadFavorites().then(() => {
        setFavIcon(isChatFavorited(chat.id));
        });
        
        favoriteBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            favoriteBtn.style.transform = 'scale(1.2)';
            setTimeout(() => { favoriteBtn.style.transform = 'scale(1)'; }, 150);
            
            await loadFavorites(); // 确保收藏列表已加载
            if (isChatFavorited(chat.id)) {
                await removeChatFromFavorites(chat.id);
                setFavIcon(false);
                showToast('已取消收藏', 'info');
            } else {
                await addChatToFavorites(chat.id);
                setFavIcon(true);
            }
        });
        actions.appendChild(favoriteBtn);

        // 删除按钮
        const deleteBtn = document.createElement('span');
        deleteBtn.className = 'delete-btn';
        deleteBtn.innerHTML = '×';
        deleteBtn.title = '删除此对话';
        deleteBtn.addEventListener('click', (e) => deleteChat(chat.id, e));
        actions.appendChild(deleteBtn);

        historyItem.appendChild(actions);

        // 标记当前对话
        if (chat.id === currentChatId) {
            historyItem.classList.add('active');
        }
        
        // 点击加载历史对话
        historyItem.addEventListener('click', () => loadChat(chat.id));
        
        historyList.appendChild(historyItem);
    });
}

// 将指定对话添加到收藏（支持游客模式）
async function addChatToFavorites(chatId) {
    try {
        const target = chatHistory.find(c => c.id === chatId);
        if (!target) {
            showToast('未找到要收藏的对话', 'warning');
            return;
        }

        const isGuest = isGuestMode();

        if (isGuest) {
            // 游客模式：保存到localStorage
            const favorites = loadGuestFavorites();
            
            // 检查是否已收藏
            if (favorites.some(f => f.id === String(chatId))) {
                showToast('该对话已在收藏中', 'info');
                return;
            }

            // 生成内容预览：取前5条消息，标注发送方
            const preview = (target.messages || []).slice(0, 5).map(m => {
                const name = m.sender === 'user' ? '你' : 'AI';
                return `${name}: ${m.text || ''}`;
            }).join('<br>');

            // 添加到收藏列表
            favorites.push({
                id: String(chatId),
                title: target.title || '未命名对话',
                content: preview,
                timestamp: Date.now(),
                created_at: new Date().toISOString()
            });

            saveGuestFavorites(favorites);
            
            // 刷新缓存
            favoritesLoaded = false;
            await loadFavorites();
            showToast('已加入收藏', 'success');
        } else {
            // 登录用户：使用API
            // 生成内容预览：取前5条消息，标注发送方
            const preview = (target.messages || []).slice(0, 5).map(m => {
                const name = m.sender === 'user' ? '你' : 'AI';
                return `${name}: ${m.text || ''}`;
            }).join('<br>');

            const response = await fetch('/api/user/favorites', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    type: 'chat',
                    refId: String(chatId),
                    refTitle: target.title || '未命名对话',
                    refPayload: preview
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                if (response.status === 409) {
                    showToast('该对话已在收藏中', 'info');
                } else {
                    throw new Error(errText);
                }
                return;
            }

            // 刷新缓存
            favoritesLoaded = false;
            await loadFavorites();
            showToast('已加入收藏', 'success');
        }
    } catch (err) {
        console.error('收藏失败:', err);
        showToast('收藏失败，请稍后重试', 'error');
    }
}

async function removeChatFromFavorites(chatId) {
    try {
        const isGuest = isGuestMode();

        if (isGuest) {
            // 游客模式：从localStorage删除
            const favorites = loadGuestFavorites();
            const filtered = favorites.filter(f => f.id !== String(chatId));
            saveGuestFavorites(filtered);
            
            // 刷新缓存
            favoritesLoaded = false;
            await loadFavorites();
        } else {
            // 登录用户：使用API
            const response = await fetch(`/api/user/favorites/${chatId}`, {
                method: 'DELETE',
                credentials: 'include'
            });

            if (!response.ok) {
                console.error('取消收藏失败:', response.status);
                return;
            }

            // 刷新缓存
            favoritesLoaded = false;
            await loadFavorites();
        }
    } catch (err) {
        console.error('取消收藏失败:', err);
    }
}

// 回到页面时刷新一次，确保状态一致
document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible') {
        favoritesLoaded = false; // 强制重新加载
        await loadFavorites();
        updateHistoryList();
    }
});

/* 关于我们功能 */
function showAboutUs() {
    // 创建模态框
    const modal = document.createElement('div');
    modal.className = 'about-us-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        animation: fadeIn 0.3s ease;
    `;
    
    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
        background: white;
        border-radius: 16px;
        padding: 30px;
        max-width: 600px;
        max-height: 80vh;
        overflow-y: auto;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        animation: slideUp 0.3s ease;
        position: relative;
    `;
    
    modalContent.innerHTML = `
        <button class="close-about-btn" style="position: absolute; top: 15px; right: 15px; background: none; border: none; font-size: 24px; cursor: pointer; color: #666; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 50%; transition: background 0.2s;">&times;</button>
        <div style="text-align: center; margin-bottom: 25px;">
            <img src="/src/assets/Imgs/logo-removebg-preview.png" alt="Logo" style="max-width: 200px; margin-bottom: 15px;">
            <h2 style="color: #333; margin: 10px 0; font-size: 24px;">AI法律顾问系统</h2>
            <p style="color: #666; font-size: 14px;">智能法律咨询服务平台</p>
        </div>
        <div style="border-top: 1px solid #eee; padding-top: 20px;">
            <h3 style="color: #333; font-size: 18px; margin-bottom: 15px;">项目介绍</h3>
            <p style="color: #666; line-height: 1.8; margin-bottom: 20px; text-align: justify;">
                本系统是基于人工智能技术的法律咨询服务平台，旨在为用户提供专业、便捷、高效的法律咨询服务。
                系统采用先进的自然语言处理技术，能够理解用户的法律问题，并提供专业的法律建议和案例分析。
            </p>
            <h3 style="color: #333; font-size: 18px; margin-bottom: 15px;">主要功能</h3>
            <ul style="color: #666; line-height: 2; margin-bottom: 20px; padding-left: 20px;">
                <li>智能法律咨询：24小时在线法律咨询服务</li>
                <li>案例分析：提供相关法律案例分析</li>
                <li>文书起草：协助起草各类法律文书</li>
                <li>法律科普：提供法律知识科普和游戏化学习</li>
                <li>历史记录：保存和管理对话历史</li>
            </ul>
            <h3 style="color: #333; font-size: 18px; margin-bottom: 15px;">联系我们</h3>
            <p style="color: #666; line-height: 1.8; margin-bottom: 10px;">
                <strong>开发团队：</strong>河南大学挑战杯团队
            </p>
            <p style="color: #666; line-height: 1.8; margin-bottom: 10px;">
                <strong>技术支持：</strong>如有问题或建议，请联系我们
            </p>
            <p style="color: #666; line-height: 1.8;">
                <strong>版本信息：</strong>v1.0.0
            </p>
        </div>
        <div style="text-align: center; margin-top: 25px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #999; font-size: 12px;">© 2024 河南大学. All rights reserved.</p>
        </div>
    `;
    
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    
    // 关闭按钮事件
    const closeBtn = modalContent.querySelector('.close-about-btn');
    closeBtn.addEventListener('mouseenter', () => {
        closeBtn.style.background = '#f0f0f0';
    });
    closeBtn.addEventListener('mouseleave', () => {
        closeBtn.style.background = 'none';
    });
    closeBtn.addEventListener('click', () => {
        modal.style.animation = 'fadeOut 0.3s ease';
        modalContent.style.animation = 'slideDown 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(modal);
        }, 300);
    });
    
    // 点击背景关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeBtn.click();
        }
    });
    
    // 添加动画样式
    if (!document.querySelector('#about-us-animations')) {
        const style = document.createElement('style');
        style.id = 'about-us-animations';
        style.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes fadeOut {
                from { opacity: 1; }
                to { opacity: 0; }
            }
            @keyframes slideUp {
                from { transform: translateY(30px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
            @keyframes slideDown {
                from { transform: translateY(0); opacity: 1; }
                to { transform: translateY(30px); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
}

// 绑定"关于我们"按钮事件
document.addEventListener('DOMContentLoaded', () => {
    const aboutUsBtn = document.querySelector('.about-us-btn');
    if (aboutUsBtn) {
        aboutUsBtn.addEventListener('click', showAboutUs);
        aboutUsBtn.addEventListener('mouseenter', () => {
            aboutUsBtn.style.color = '#333';
        });
        aboutUsBtn.addEventListener('mouseleave', () => {
            aboutUsBtn.style.color = '#666';
        });
    }
});

/* 加载指定ID的历史对话 */
async function loadChat(chatId) {
    // 保存当前对话到历史记录（如果有内容且不是同一个对话）
    if (currentChatId !== chatId && currentChatId !== null) {
        await saveCurrentChatToHistory();
    }
    
    // 更新当前对话ID
    currentChatId = chatId;
    
    // 清空聊天区域
    chat.innerHTML = '';
    
    // 查找目标对话
    const targetChat = chatHistory.find(c => c.id === chatId);
    if (!targetChat) {
        console.error('未找到对话:', chatId);
        return;
    }
    
    // 加载对话消息到缓存
    currentChatMessages = [...targetChat.messages]; // 复制消息数组
    
    // 激活聊天模式（如果尚未激活）
    if (!chatActivated) {
        activateChatMode();
    }
    
    // 显示对话消息（skipCache=true因为消息已经在currentChatMessages中）
    currentChatMessages.forEach(msg => {
        displayMessage(msg.sender, msg.text, true); // skipCache=true避免重复添加
    });
    
    // 滚动到底部
    scrollChatToBottom();
    
    // 更新历史列表中的活动状态
    document.querySelectorAll('.history-item').forEach(item => {
        item.classList.toggle('active', item.dataset.chatId === chatId.toString());
    });
    
    // 更新菜单项活动状态
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
}

// 初始化侧边栏功能
function initSidebar() {
    initGlobalElements(); // 确保全局元素已初始化
    
    // 切换历史对话列表显示/隐藏
    const historyToggle = document.querySelector('.history-toggle');
    const historyList = document.querySelector('.history-list');

    if (historyToggle && historyList) {
        historyToggle.addEventListener('click', async () => {
            const isVisible = historyList.style.display !== 'none';
            historyList.style.display = isVisible ? 'none' : 'block';
            
            // 如果显示，则从服务器加载并更新列表
            if (!isVisible) {
                await loadChatHistory();
            }
        });
    }

    // 切换游戏列表显示/隐藏
    const gameToggle = document.querySelector('.game-toggle');
    const gameList = document.querySelector('.game-list');

    if (gameToggle && gameList) {
        gameToggle.addEventListener('click', () => {
            const isVisible = gameList.style.display !== 'none';
            gameList.style.display = isVisible ? 'none' : 'block';
        });
    }

    // 绑定新对话按钮点击事件
    const newConversationBtn = document.querySelector('.new-conversation-btn');
    if (newConversationBtn) {
        newConversationBtn.addEventListener('click', function(e) {
            e.preventDefault(); // 阻止默认链接行为
            resetChat();
            // 更新菜单项活动状态
            document.querySelectorAll('.menu-item').forEach(item => {
                item.classList.remove('active');
            });
            // 找到包含新对话按钮的菜单项并设为活动状态
            const newChatMenuItem = newConversationBtn.closest('.menu-item');
            if (newChatMenuItem) {
                newChatMenuItem.classList.add('active');
            }
        });
    }
}

// 在DOM加载完成后初始化侧边栏
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
} else {
    initSidebar();
}

// 初始化书签功能
function initializeBookmarks() {
    const bookmarkItems = document.querySelectorAll('.bookmark-item');
    
    bookmarkItems.forEach(item => {
        const tab = item.querySelector('.bookmark-tab');
        const shortText = tab.getAttribute('data-short');
        const fullText = tab.getAttribute('data-full');
        let hoverTimeout = null;
        let leaveTimeout = null;
        let isHovered = false; // 跟踪当前悬停状态
        
        // 鼠标进入时切换文本和样式 - 只在bookmark-item上触发
        item.addEventListener('mouseenter', function(e) {
            // 确保事件目标在bookmark-item内部，且不是其他bookmark-item
            if (!item.contains(e.target)) return;
            
            // 检查是否从其他bookmark-item移过来
            const relatedTarget = e.relatedTarget;
            if (relatedTarget) {
                const relatedItem = relatedTarget.closest('.bookmark-item');
                // 如果从其他bookmark-item移过来，先清除其他item的状态
                if (relatedItem && relatedItem !== item) {
                    relatedItem.classList.remove('hovered');
                    const relatedTab = relatedItem.querySelector('.bookmark-tab');
                    if (relatedTab) {
                        const relatedShortText = relatedTab.getAttribute('data-short');
                        if (relatedShortText) {
                            relatedTab.textContent = relatedShortText;
                            relatedTab.style.opacity = '1';
                        }
                    }
                }
            }
            
            isHovered = true;
            // 添加hovered class，触发CSS样式
            item.classList.add('hovered');
            
            // 清除离开时的定时器
            if (leaveTimeout) {
                clearTimeout(leaveTimeout);
                leaveTimeout = null;
            }
            
            if (tab && fullText) {
                // 先淡出当前文本
                tab.style.opacity = '0';
                // 在拉长动画进行到一半时切换文本并淡入
                hoverTimeout = setTimeout(() => {
                    // 再次检查是否仍在悬停状态
                    if (isHovered && item.classList.contains('hovered')) {
                        tab.textContent = fullText;
                        tab.style.opacity = '1';
                    }
                    hoverTimeout = null;
                }, 200);
            }
        });
        
        // 鼠标离开时恢复文本和样式 - 只在真正离开bookmark-item时触发
        item.addEventListener('mouseleave', function(e) {
            // 检查鼠标是否移动到其他bookmark-item上
            const relatedTarget = e.relatedTarget;
            
            // 如果移动到其他bookmark-item，正常处理当前item的离开
            if (relatedTarget) {
                const targetItem = relatedTarget.closest('.bookmark-item');
                // 如果移动到同一个item内部，不处理
                if (targetItem === item || item.contains(relatedTarget)) {
                    return;
                }
            }
            
            isHovered = false;
            // 移除hovered class，恢复原始样式
            item.classList.remove('hovered');
            
            // 清除进入时的定时器
            if (hoverTimeout) {
                clearTimeout(hoverTimeout);
                hoverTimeout = null;
            }
            
            if (tab && shortText) {
                // 先淡出当前文本
                tab.style.opacity = '0';
                // 立即恢复文本并淡入，让收缩动画更自然
                leaveTimeout = setTimeout(() => {
                    // 再次检查是否确实不在悬停状态
                    if (!isHovered && !item.classList.contains('hovered')) {
                        tab.textContent = shortText;
                        tab.style.opacity = '1';
                    }
                    leaveTimeout = null;
                }, 50);
            }
        });
        
        // 点击跳转
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const url = this.getAttribute('data-url');
            const title = this.getAttribute('data-title');
            
            if (url) {
                // 在新标签页中打开链接
                window.open(url, '_blank');
                
                // 显示提示信息
                if (typeof showToast === 'function') {
                    showToast(`正在打开 ${title}`, 'info');
                }
            }
        });
        
        // 添加键盘支持
        item.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.click();
            }
        });
        
        // 设置可访问性属性
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');
        item.setAttribute('aria-label', `打开 ${item.getAttribute('data-title')}`);
    });
}

// 页面加载时把标题居中（未激活聊天时）并加载聊天历史
window.addEventListener('load', async () => {
    initGlobalElements(); // 确保全局元素已初始化
    positionMainTitleCenter();
    attachResizeHandler();
    initializeBookmarks(); // 初始化书签功能
    await loadChatHistory(); // 从服务器加载聊天历史
    await loadFavorites(); // 从服务器加载收藏列表
    
    // 确保初始状态时显示提示词增强面板和书签区域
    // 如果没有激活聊天模式，则显示这两个部分
    if (!chatActivated) {
        const promptSidebar = document.querySelector('.prompt-enhance-sidebar');
        const bookmarksContainer = document.querySelector('.bookmarks-container');
        
        if (promptSidebar) {
            promptSidebar.style.display = '';
        }
        if (bookmarksContainer) {
            bookmarksContainer.style.display = '';
        }
    }
});
