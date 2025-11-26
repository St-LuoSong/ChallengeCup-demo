// =============================================================================
// 通用导航栏注入与登录校验
// 优化UI交互体验，确保在所有页面下正常工作
// =============================================================================

(function() {
  'use strict';

  // =============================================================================
  // 配置常量
  // =============================================================================

  const LOGIN_PATHS = ['/login', '/src/pages/LoginPage/login.html'];
  const INDEX_PATHS = ['/', '/index', '/src/pages/MainPage/index.html'];
  const USER_CENTER_PATH = '/src/pages/UserCenterPage/user.html';

  // =============================================================================
  // CSS 注入
  // =============================================================================

  function injectCss() {
    // 检查是否已注入，避免重复注入
    if (document.getElementById('cc-navbar-style')) {
      return;
    }

    const link = document.createElement('link');
    link.id = 'cc-navbar-style';
    link.rel = 'stylesheet';
    link.href = '/src/pages/common/navbar.css';
    document.head.appendChild(link);
  }

  // =============================================================================
  // 用户菜单交互管理
  // =============================================================================

  // 全局事件监听器标志，避免重复绑定
  let globalClickHandler = null;
  let globalKeydownHandler = null;

  class UserMenuManager {
    constructor(avatarId, dropdownId, logoutId) {
      this.avatarId = avatarId;
      this.dropdownId = dropdownId;
      this.logoutId = logoutId;
      this.avatar = null;
      this.dropdown = null;
      this.logoutBtn = null;
      this.isOpen = false;
      this.avatarErrorCount = 0; // 头像加载错误计数，防止循环
      this.init();
    }

    init() {
      // 等待 DOM 完全加载
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this.bindEvents());
        return;
      }
      this.bindEvents();
    }

    bindEvents() {
      // 重新获取元素引用（确保元素已存在）
      this.avatar = document.getElementById(this.avatarId);
      this.dropdown = document.getElementById(this.dropdownId);
      this.logoutBtn = document.getElementById(this.logoutId);

      if (!this.avatar || !this.dropdown) {
        console.warn('用户菜单元素未找到:', { avatarId: this.avatarId, dropdownId: this.dropdownId });
        return;
      }

      // 头像点击事件（只绑定一次）
      if (!this.avatar.dataset.bound) {
        this.avatar.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggle();
        });
        this.avatar.dataset.bound = 'true';
      }

      // 头像加载错误处理（防止循环）
      if (!this.avatar.dataset.errorBound) {
        this.avatar.addEventListener('error', (e) => {
          if (this.avatarErrorCount < 1) {
            this.avatarErrorCount++;
            const defaultAvatar = '/src/assets/Imgs/Index.png';
            const currentSrc = this.avatar.src || '';
            
            // 如果当前不是默认头像，尝试使用默认头像
            if (!currentSrc.includes('Index.png') && !currentSrc.startsWith('data:image/')) {
              console.warn('导航栏头像加载失败，尝试使用默认头像:', currentSrc);
              this.avatar.src = defaultAvatar;
            } else {
              // 如果默认头像也加载失败，使用占位符
              console.warn('默认头像也加载失败，使用占位符');
              this.avatar.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTk5IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+5aSx6LSlPC90ZXh0Pjwvc3ZnPg==';
            }
          }
        });
        this.avatar.dataset.errorBound = 'true';
      }

      // 全局点击外部关闭（只绑定一次）
      if (!globalClickHandler) {
        globalClickHandler = (e) => {
          const allManagers = UserMenuManager.instances || [];
          allManagers.forEach(manager => {
            if (manager.isOpen && manager.dropdown && manager.avatar) {
              if (!manager.dropdown.contains(e.target) && e.target !== manager.avatar) {
                manager.close();
              }
            }
          });
        };
        document.addEventListener('click', globalClickHandler, true);
      }

      // 全局 ESC 键关闭（只绑定一次）
      if (!globalKeydownHandler) {
        globalKeydownHandler = (e) => {
          if (e.key === 'Escape') {
            const allManagers = UserMenuManager.instances || [];
            allManagers.forEach(manager => {
              if (manager.isOpen) {
                manager.close();
              }
            });
          }
        };
        document.addEventListener('keydown', globalKeydownHandler);
      }

      // 退出登录
      if (this.logoutBtn && !this.logoutBtn.dataset.bound) {
        this.logoutBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          e.preventDefault();
          await this.handleLogout();
        });
        this.logoutBtn.dataset.bound = 'true';
      }

      // 注册实例
      if (!UserMenuManager.instances) {
        UserMenuManager.instances = [];
      }
      if (!UserMenuManager.instances.includes(this)) {
        UserMenuManager.instances.push(this);
      }
    }

    toggle() {
      if (this.isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    open() {
      if (!this.dropdown) return;
      this.isOpen = true;
      this.dropdown.classList.add('show');
      // 添加打开动画
      requestAnimationFrame(() => {
        this.dropdown.style.display = 'block';
      });
    }

    close() {
      if (!this.dropdown) return;
      this.isOpen = false;
      this.dropdown.classList.remove('show');
      // 延迟隐藏，等待动画完成
      setTimeout(() => {
        if (!this.isOpen) {
          this.dropdown.style.display = 'none';
        }
      }, 300);
    }

    async handleLogout() {
      if (!confirm('确定要退出登录吗？')) {
        return;
      }

      // 显示加载状态
      if (this.logoutBtn) {
        const originalText = this.logoutBtn.textContent;
        this.logoutBtn.disabled = true;
        this.logoutBtn.textContent = '退出中...';
        
        try {
          await fetch('/api/auth/logout', {
            method: 'GET',
            credentials: 'include'
          });
        } catch (e) {
          console.warn('退出登录请求失败:', e);
        } finally {
          // 跳转到登录页
          window.location.href = '/src/pages/LoginPage/login.html';
        }
      } else {
        try {
          await fetch('/api/auth/logout', {
            method: 'GET',
            credentials: 'include'
          });
        } catch (e) {
          console.warn('退出登录请求失败:', e);
        }
        window.location.href = '/src/pages/LoginPage/login.html';
      }
    }
  }

  // =============================================================================
  // 创建导航栏
  // =============================================================================

  // 检查是否是游客模式
  function isGuestMode() {
    try {
      return localStorage.getItem('is_guest') === 'true';
    } catch (e) {
      return false;
    }
  }

  // 获取游客用户信息
  function getGuestUser() {
    try {
      const guestData = localStorage.getItem('guest_user');
      if (guestData) {
        const data = JSON.parse(guestData);
        // 检查是否过期
        if (data.expiresAt && data.expiresAt > Date.now()) {
          return data;
        } else {
          // 过期，清除游客数据
          localStorage.removeItem('guest_user');
          localStorage.removeItem('is_guest');
          return null;
        }
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  async function createNavbar(user) {
    // 检查是否是游客模式
    const isGuest = isGuestMode();
    const guestUser = isGuest ? getGuestUser() : null;
    
    // 如果是游客但数据已过期，清除游客标识
    if (isGuest && !guestUser) {
      localStorage.removeItem('is_guest');
    }
    
    // 检查是否已存在，避免重复创建
    if (document.querySelector('.cc-navbar')) {
      console.log('导航栏已存在，跳过创建');
      return;
    }

    // 确保 body 已存在
    if (!document.body) {
      console.warn('body 元素未找到，延迟创建导航栏');
      setTimeout(() => createNavbar(user), 100);
      return;
    }

    // 获取用户设置（包括头像数据）
    let userSettings = null;
    if (user) {
      try {
        userSettings = await fetchUserSettings();
      } catch (e) {
        console.warn('获取用户设置失败:', e);
      }
    }

    const nav = document.createElement('div');
    nav.className = 'cc-navbar';
    
    // 构建头像 URL（优先使用设置中的 Base64 数据，其次使用用户表中的 URL）
    let avatarUrl = '/src/assets/Imgs/Index.png'; // 默认头像
    if (user) {
      if (userSettings && userSettings.avatarDataurl) {
        avatarUrl = userSettings.avatarDataurl; // Base64 数据
      } else if (user.avatar_url) {
        avatarUrl = escapeHtml(user.avatar_url); // URL 地址
      }
    }
    
    nav.innerHTML = `
      <div class="left">
        <a class="brand" href="/">
          <span>Contract Chat</span>
        </a>
        <div class="nav-links">
          <a href="/">首页</a>
          <a href="/game1">Justice Go!</a>
          <a href="/favorite">收藏</a>
          <a href="/help">帮助</a>
          <a href="/more">更多</a>
        </div>
      </div>
      <div class="right">
        ${user ? `
          <div class="user-menu">
            <img class="avatar" id="cc-avatar" 
                 src="${avatarUrl}" 
                 alt="avatar" />
            <div class="dropdown" id="cc-dropdown">
              <a href="${USER_CENTER_PATH}">
                <span>👤 用户中心</span>
              </a>
              <div class="dropdown-divider"></div>
              <a href="/">
                <span>🏠 首页</span>
              </a>
              <a href="/game1">
                <span>🎮 Justice Go!</span>
              </a>
              <a href="/favorite">
                <span>⭐ 收藏</span>
              </a>
              <a href="/help">
                <span>❓ 帮助</span>
              </a>
              <a href="/more">
                <span>📋 更多</span>
              </a>
              <div class="dropdown-divider"></div>
              <button id="cc-logout" type="button">
                <span>🚪 退出登录</span>
              </button>
            </div>
          </div>
        ` : isGuest ? `
          <button class="login-btn" id="cc-guest-login-btn" type="button" style="cursor: pointer; border: none; background: transparent;">
            请登录
          </button>
        ` : `
          <a class="login-btn" href="/login">登录</a>
        `}
      </div>
    `;
    
    document.body.prepend(nav);
    console.log('导航栏已创建');

    // 等待 DOM 更新后初始化用户菜单交互
    if (user) {
      // 使用 setTimeout 确保元素已插入 DOM
      setTimeout(() => {
        const avatar = document.getElementById('cc-avatar');
        const dropdown = document.getElementById('cc-dropdown');
        if (avatar && dropdown) {
          new UserMenuManager('cc-avatar', 'cc-dropdown', 'cc-logout');
        } else {
          console.warn('导航栏用户菜单元素未找到');
        }
      }, 50);
    } else if (isGuest) {
      // 游客模式：点击"请登录"按钮打开登录窗口
      setTimeout(() => {
        const guestLoginBtn = document.getElementById('cc-guest-login-btn');
        if (guestLoginBtn) {
          guestLoginBtn.addEventListener('click', () => {
            // 打开新窗口显示登录页面
            const loginWindow = window.open('/login?popup=true', 'login', 'width=600,height=700,scrollbars=yes,resizable=yes');
            if (loginWindow) {
              // 监听来自登录窗口的消息
              window.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'login_success') {
                  // 登录成功，刷新页面
                  window.location.reload();
                }
              });
              
              // 监听登录窗口关闭事件，刷新当前页面
              const checkClosed = setInterval(() => {
                if (loginWindow.closed) {
                  clearInterval(checkClosed);
                  // 检查是否已登录（通过检查localStorage）
                  if (localStorage.getItem('is_guest') !== 'true') {
                    // 已登录，刷新页面
                    window.location.reload();
                  }
                }
              }, 500);
            }
          });
        }
      }, 50);
    }
  }

  // =============================================================================
  // 创建首页浮动用户按钮
  // =============================================================================

  async function createIndexUserButton(user) {
    // 检查是否已存在，避免重复创建
    if (document.querySelector('.cc-user-fab')) {
      console.log('浮动按钮已存在，跳过创建');
      return;
    }

    // 确保 body 已存在
    if (!document.body) {
      console.warn('body 元素未找到，延迟创建浮动按钮');
      setTimeout(() => createIndexUserButton(user), 100);
      return;
    }

    // 检查是否是游客模式
    const isGuest = isGuestMode();
    const guestUser = isGuest ? getGuestUser() : null;
    
    // 如果是游客但数据已过期，清除游客标识
    if (isGuest && !guestUser) {
      localStorage.removeItem('is_guest');
    }

    // 获取用户设置（包括头像数据）
    let userSettings = null;
    if (user) {
      try {
        userSettings = await fetchUserSettings();
      } catch (e) {
        console.warn('获取用户设置失败:', e);
      }
    }

    // 首页仅显示右上角用户中心/登录按钮，不注入整条导航栏，避免影响页面高度
    const fab = document.createElement('div');
    fab.className = 'cc-user-fab';
    
    // 构建头像 URL（优先使用设置中的 Base64 数据，其次使用用户表中的 URL）
    let avatarUrl = '/src/assets/Imgs/Index.png'; // 默认头像
    if (user) {
      if (userSettings && userSettings.avatarDataurl) {
        avatarUrl = userSettings.avatarDataurl; // Base64 数据
      } else if (user.avatar_url) {
        avatarUrl = escapeHtml(user.avatar_url); // URL 地址
      }
    }
    
    fab.innerHTML = `
      ${user ? `
        <div class="user-menu">
          <img class="avatar" id="cc-fab-avatar" 
               src="${avatarUrl}" 
               alt="avatar" />
          <div class="dropdown" id="cc-fab-dropdown">
            <a href="${USER_CENTER_PATH}">
              <span>👤 用户中心</span>
            </a>
            <div class="dropdown-divider"></div>
            <a href="/">
              <span>🏠 首页</span>
            </a>
            <a href="/game1">
              <span>🎮 Justice Go!</span>
            </a>
            <a href="/favorite">
              <span>⭐ 收藏</span>
            </a>
            <a href="/help">
              <span>❓ 帮助</span>
            </a>
            <a href="/more">
              <span>📋 更多</span>
            </a>
            <div class="dropdown-divider"></div>
            <button id="cc-fab-logout" type="button">
              <span>🚪 退出登录</span>
            </button>
          </div>
        </div>
      ` : isGuest ? `
        <button class="login-btn" id="cc-fab-guest-login-btn" type="button" style="cursor: pointer; border: none; background: transparent;">
          请登录
        </button>
      ` : `
        <a class="login-btn" href="/login">登录</a>
      `}
    `;
    
    document.body.appendChild(fab);
    console.log('浮动按钮已创建');

    // 等待 DOM 更新后初始化用户菜单交互
    if (user) {
      // 使用 setTimeout 确保元素已插入 DOM
      setTimeout(() => {
        const avatar = document.getElementById('cc-fab-avatar');
        const dropdown = document.getElementById('cc-fab-dropdown');
        if (avatar && dropdown) {
          new UserMenuManager('cc-fab-avatar', 'cc-fab-dropdown', 'cc-fab-logout');
        } else {
          console.warn('浮动按钮用户菜单元素未找到');
        }
      }, 50);
    } else if (isGuest) {
      // 游客模式：点击"请登录"按钮打开登录窗口
      setTimeout(() => {
        const guestLoginBtn = document.getElementById('cc-fab-guest-login-btn');
        if (guestLoginBtn) {
          guestLoginBtn.addEventListener('click', () => {
            // 打开新窗口显示登录页面
            const loginWindow = window.open('/login?popup=true', 'login', 'width=600,height=700,scrollbars=yes,resizable=yes');
            if (loginWindow) {
              // 监听来自登录窗口的消息
              window.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'login_success') {
                  // 登录成功，刷新页面
                  window.location.reload();
                }
              });
              
              // 监听登录窗口关闭事件，刷新当前页面
              const checkClosed = setInterval(() => {
                if (loginWindow.closed) {
                  clearInterval(checkClosed);
                  // 检查是否已登录（通过检查localStorage）
                  if (localStorage.getItem('is_guest') !== 'true') {
                    // 已登录，刷新页面
                    window.location.reload();
                  }
                }
              }, 500);
            }
          });
        }
      }, 50);
    }
  }

  // =============================================================================
  // 工具函数
  // =============================================================================

  /**
   * HTML 转义，防止 XSS
   */
  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * 获取当前用户信息
   */
  async function fetchMe() {
    try {
      const resp = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include'
      });
      
      // 401是正常的（游客模式），直接返回null，不尝试解析
      if (resp.status === 401) {
        return null;
      }
      
      if (!resp.ok) {
        return null;
      }
      
      // 检查响应内容类型
      const contentType = resp.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        // 如果不是JSON，可能是HTML（被重定向），返回null
        return null;
      }
      
      // 尝试解析JSON
      try {
        return await resp.json();
      } catch (parseError) {
        // JSON解析失败，返回null
        return null;
      }
    } catch (e) {
      // 静默处理所有错误（游客模式是正常的）
      return null;
    }
  }

  /**
   * 获取用户设置（包括头像数据）
   */
  async function fetchUserSettings() {
    try {
      const resp = await fetch('/api/user/settings', {
        method: 'GET',
        credentials: 'include'
      });
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      // 未登录或其他错误，返回 null
      return null;
    }
  }

  /**
   * 确保用户已登录（某些页面需要）
   * 注意：导航栏应该始终显示，即使未登录也显示登录按钮
   */
  async function ensureAuth() {
    const path = location.pathname;
    const onLogin = LOGIN_PATHS.some(loginPath => path.includes(loginPath));
    const user = await fetchMe();
    
    // 导航栏始终显示，未登录时显示登录按钮
    // 只有在特定需要登录的页面才跳转
    // if (!user && !onLogin) {
    //   location.href = '/Page/LoginPage/login.html';
    //   return null;
    // }
    return user; // 返回用户信息或 null，导航栏会根据这个显示不同内容
  }

  // =============================================================================
  // 初始化
  // =============================================================================

  /**
   * 页面加载完成后初始化
   */
  async function init() {
    // 确保 body 元素存在
    if (!document.body) {
      // 如果 body 还不存在，等待一下再试
      setTimeout(init, 50);
      return;
    }

    try {
      // 注入 CSS（只注入一次）
      injectCss();

      // 简单等待一下，确保 CSS 开始加载
      await new Promise(resolve => setTimeout(resolve, 50));

      // 获取用户信息（即使未登录也返回 null，导航栏会显示登录按钮）
      const user = await ensureAuth();
      console.log('导航栏初始化 - 用户信息:', user ? '已登录' : '未登录');

      // 根据路径决定创建导航栏还是浮动按钮
      const path = location.pathname;
      console.log('当前路径:', path);
      
      const isIndexPage = INDEX_PATHS.some(indexPath => {
        const normalizedPath = path.replace(/\/$/, ''); // 移除尾部斜杠
        const normalizedIndexPath = indexPath.replace(/\/$/, '');
        const matches = normalizedPath === normalizedIndexPath || normalizedPath === '' || normalizedPath.includes(normalizedIndexPath);
        if (matches) {
          console.log('匹配到首页路径:', indexPath);
        }
        return matches;
      });

      console.log('是否为首页:', isIndexPage);

      if (isIndexPage) {
        // 首页使用浮动按钮
        console.log('创建浮动按钮...');
        await createIndexUserButton(user);
      } else {
        // 其他页面使用导航栏（无论是否登录都显示）
        console.log('创建导航栏...');
        await createNavbar(user);
      }
      
      console.log('导航栏初始化完成');
    } catch (error) {
      console.error('导航栏初始化失败:', error);
      console.error('错误堆栈:', error.stack);
    }
  }

  // 确保在 DOM 完全加载后执行
  function startInit() {
    console.log('导航栏脚本开始执行, readyState:', document.readyState, 'body存在:', !!document.body);
    
    // 检查 DOM 是否完全就绪
    if (document.readyState === 'loading') {
      console.log('DOM 正在加载，等待 DOMContentLoaded 事件');
      document.addEventListener('DOMContentLoaded', () => {
        console.log('DOMContentLoaded 事件触发，开始初始化');
        init();
      });
    } else if (document.readyState === 'interactive') {
      // DOM 已解析但可能资源还在加载，等待一下
      console.log('DOM 已解析，延迟 100ms 后初始化');
      setTimeout(() => {
        console.log('延迟初始化开始');
        init();
      }, 100);
    } else {
      // DOM 完全加载完成
      console.log('DOM 完全加载，立即初始化');
      // 稍微延迟一下，确保所有脚本都加载完成
      setTimeout(() => {
        init();
      }, 10);
    }
  }

  // 立即开始初始化流程
  startInit();
})();
