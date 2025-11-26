// =============================================================================
// 用户中心逻辑 - 重写版本
// =============================================================================

$(async function() {
  // =============================================================================
  // 工具函数
  // =============================================================================

  function formatDate(iso) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    } catch {
      return iso;
    }
  }

  async function fetchMe() {
    try {
      const data = await $.get('/api/auth/me');
      return data || null;
    } catch(e) {
      return null;
    }
  }

  function showAlert(target, type, msg) {
    const html = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${msg}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>`;
    $(target).html(html);
    setTimeout(() => { $(target).empty(); }, 5000);
  }

  // =============================================================================
  // 初始化
  // =============================================================================

  const user = await fetchMe();
  if (!user) { 
    location.href = '/login'; 
    return; 
  }

  const isAdmin = user.role === 'admin';
  
  // 显示管理员功能
  if (isAdmin) {
    $('#adminDivider').show();
    $('#adminIpItem').show();
  }

  // 加载用户设置（确保数据独立性）
  let userSettings = { language: 'zh-CN', theme: 'light', avatarDataurl: null };
  try {
    const settingsResp = await $.ajax({
      url: '/api/user/settings',
      method: 'GET',
      credentials: 'include'
    });
    if (settingsResp) {
      userSettings = settingsResp;
    }
  } catch (e) {
    console.warn('加载用户设置失败，使用默认值:', e);
  }

  // 显示用户信息（确保数据独立性，只显示当前用户数据）
  // 获取头像 URL（优先使用设置中的 Base64 数据，其次使用用户表中的 URL）
  const getAvatarUrl = () => {
    if (userSettings && userSettings.avatarDataurl) {
      return userSettings.avatarDataurl; // Base64 数据
    }
    if (user && user.avatar_url) {
      return user.avatar_url; // URL 地址
    }
    return '/src/assets/Imgs/Index.png'; // 默认头像（使用存在的图片）
  };

  const avatarUrl = getAvatarUrl();
  
  // 设置头像，添加错误处理（防止循环）
  const avatarErrorHandlers = new Map(); // 为每个图片元素单独记录错误次数
  
  const setAvatar = ($img, url) => {
    if (!$img.length) return;
    
    const imgId = $img.attr('id') || 'unknown';
    
    // 移除之前的错误处理，避免重复绑定
    $img.off('error.avatar');
    
    // 如果是 Base64 数据，直接设置（不会触发错误）
    if (url && url.startsWith('data:image/')) {
      $img.attr('src', url);
      avatarErrorHandlers.set(imgId, 0); // 重置错误计数
      return;
    }
    
    // 如果是 URL，设置并添加错误处理
    const defaultUrl = '/src/assets/Imgs/Index.png';
    
    // 初始化错误计数
    if (!avatarErrorHandlers.has(imgId)) {
      avatarErrorHandlers.set(imgId, 0);
    }
    
    $img.attr('src', url || defaultUrl);
    
    // 添加错误处理（使用命名空间，避免冲突）
    $img.on('error.avatar', function() {
      const errorCount = avatarErrorHandlers.get(imgId) || 0;
      
      if (errorCount < 1) {
        // 只尝试一次默认头像
        avatarErrorHandlers.set(imgId, errorCount + 1);
        
        if (url && url !== defaultUrl) {
          // 尝试使用默认头像
          $(this).attr('src', defaultUrl);
        } else {
          // 如果默认头像也失败，使用占位符
          console.warn('头像加载失败，使用占位符:', imgId, url);
          // 使用 SVG 占位符（Base64 编码的灰色占位图）
          $(this).attr('src', 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTk5IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+5aSx6LSlPC90ZXh0Pjwvc3ZnPg==');
        }
      }
      // 如果错误次数超过1次，不再处理，避免循环
    });
  };

  setAvatar($('#uc-avatar'), avatarUrl);
  setAvatar($('#uc-avatar-preview'), avatarUrl);
  $('#uc-username').text(user.username || '-');
  $('#uc-email').text(user.email || '-');
  $('#uc-college').text(user.college_id || '-');
  $('#uc-created').text(formatDate(user.created_at));
  
  if (user.qq_id) {
    $('#uc-qq-row').show();
    $('#uc-qq').text(user.qq_id);
  }

  // 应用主题
  if (userSettings.theme) {
    $('body').attr('data-bs-theme', userSettings.theme);
  }

  // =============================================================================
  // 侧边栏切换功能
  // =============================================================================

  window.switchSection = function(section) {
    // 更新侧边栏激活状态
    $('.uc-sidebar-item').removeClass('active');
    $(`.uc-sidebar-item[data-section="${section}"]`).addClass('active');
    
    // 隐藏所有section
    $('.uc-section').addClass('d-none');
    
    // 显示目标section
    const sectionMap = {
      'profile': '#profileSection',
      'settings': '#settingsSection',
      'security': '#securitySection',
      'sharing': '#sharingSection',
      'history': '#historySection',
      'admin-ip': '#adminIpSection'
    };
    
    if (sectionMap[section]) {
      $(sectionMap[section]).removeClass('d-none');
      
      // 特殊处理：加载分享链接
      if (section === 'sharing') {
        loadShareLinks();
      }
      // 特殊处理：加载历史记录
      if (section === 'history') {
        loadHistory();
      }
      // 特殊处理：加载IP列表
      if (section === 'admin-ip' && isAdmin) {
        loadIpList();
      }
    }
  };

  // 侧边栏点击事件
  $('.uc-sidebar-item').on('click', function() {
    const section = $(this).data('section');
    const action = $(this).data('action');
    
    if (action === 'home') {
      // 返回主页
      location.href = '/';
      return;
    }
    
    if (section) {
      switchSection(section);
    }
  });

  // =============================================================================
  // 个人资料功能
  // =============================================================================

  // 头像点击上传
  $('.uc-avatar-overlay').on('click', function() {
    $('#uc-avatar-input').click();
  });

  // =============================================================================
  // 账户设置功能
  // =============================================================================

  // 语言配置（确保数据独立性，只更新当前用户设置）
  const currentLang = userSettings.language || 'zh-CN';
  $('#uc-language-select').val(currentLang);
  
  // 初始化时应用语言
  if (window.i18n) {
    window.i18n.applyTranslations(currentLang);
  }
  
  $('#uc-language-select').on('change', async function(){
    const lang = $(this).val();
    try {
      await $.ajax({
        url: '/api/user/settings',
        method: 'PUT',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({ language: lang })
      });
      
      // 应用新的语言翻译
      if (window.i18n) {
        window.i18n.applyTranslations(lang);
      }
      
      showAlert('#uc-language-msg', 'success', window.i18n ? window.i18n.t('languageSaved', lang) : '语言偏好已保存');
    } catch (e) {
      showAlert('#uc-language-msg', 'danger', window.i18n ? window.i18n.t('saveFailed', currentLang) : '保存失败，请稍后重试');
    }
  });

  // 主题配置（确保数据独立性，只更新当前用户设置）
  const currentTheme = userSettings.theme || 'light';
  $('#uc-theme-select').val(currentTheme);
  
  // 应用主题
  function applyTheme(theme) {
    $('body').attr('data-theme', theme);
    $('body').attr('data-bs-theme', theme === 'dark' ? 'dark' : 'light');
    
    // 更新主题选择框的选项文本（根据当前语言）
    const lang = currentLang;
    const themeOptions = {
      'zh-CN': {
        'light': '浅色主题',
        'dark': '深色主题',
        'blue': '蓝色主题',
        'green': '绿色主题',
        'purple': '紫色主题',
        'orange': '橙色主题'
      },
      'zh-TW': {
        'light': '淺色主題',
        'dark': '深色主題',
        'blue': '藍色主題',
        'green': '綠色主題',
        'purple': '紫色主題',
        'orange': '橙色主題'
      },
      'en-US': {
        'light': 'Light Theme',
        'dark': 'Dark Theme',
        'blue': 'Blue Theme',
        'green': 'Green Theme',
        'purple': 'Purple Theme',
        'orange': 'Orange Theme'
      }
    };
    
    const options = themeOptions[lang] || themeOptions['zh-CN'];
    $('#uc-theme-select option').each(function() {
      const value = $(this).val();
      if (options[value]) {
        $(this).text(options[value]);
      }
    });
  }
  
  // 初始化时应用主题
  applyTheme(currentTheme);
  
  $('#uc-theme-select').on('change', async function(){
    const theme = $(this).val();
    try {
      await $.ajax({
        url: '/api/user/settings',
        method: 'PUT',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({ theme: theme })
      });
      
      // 应用新主题
      applyTheme(theme);
      
      showAlert('#uc-theme-msg', 'success', window.i18n ? window.i18n.t('themeSwitched', currentLang) : '主题已切换');
    } catch (e) {
      showAlert('#uc-theme-msg', 'danger', window.i18n ? window.i18n.t('saveFailed', currentLang) : '保存失败，请稍后重试');
    }
  });

  // =============================================================================
  // 头像配置（确保数据独立性，只更新当前用户设置）
  // =============================================================================

  let pendingAvatarDataUrl = null; // 待保存的头像数据

  // 文件选择处理
  $('#uc-avatar-input').on('change', function(){
    const file = this.files && this.files[0];
    if (!file) {
      resetAvatarUpload();
      return;
    }
    
    // 验证文件类型
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      showAlert('#uc-avatar-msg', 'danger', '不支持的文件格式，请选择 JPG、PNG、GIF 或 WebP 格式的图片');
      resetAvatarUpload();
      return;
    }
    
    // 验证文件大小（最大2MB）
    if (file.size > 2 * 1024 * 1024) {
      showAlert('#uc-avatar-msg', 'danger', '头像文件大小不能超过2MB');
      resetAvatarUpload();
      return;
    }
    
    // 读取文件
    const reader = new FileReader();
    reader.onload = function(e) {
      const dataUrl = e.target.result;
      pendingAvatarDataUrl = dataUrl;
      
      // 预览头像
      $('#uc-avatar').attr('src', dataUrl).show();
      $('#uc-avatar-preview').attr('src', dataUrl);
      
      // 显示保存和取消按钮
      $('#uc-avatar-save-btn').show();
      $('#uc-avatar-cancel-btn').show();
      
      showAlert('#uc-avatar-msg', 'info', '头像已选择，请点击"保存头像"按钮确认保存');
    };
    
    reader.onerror = function() {
      showAlert('#uc-avatar-msg', 'danger', '读取文件失败，请重试');
      resetAvatarUpload();
    };
    
    reader.readAsDataURL(file);
  });

  // 保存头像
  $('#uc-avatar-save-btn').on('click', async function(){
    if (!pendingAvatarDataUrl) {
      showAlert('#uc-avatar-msg', 'warning', '请先选择头像文件');
      return;
    }

    const $btn = $(this);
    const originalText = $btn.html();
    $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm" role="status"></span> 保存中...');

    try {
      // Base64 数据可能很长，只保存到 user_settings 表的 avatar_dataurl 字段（TEXT 类型）
      // 不保存到 users 表的 avatar_url 字段（VARCHAR(255) 太小）
      const response = await $.ajax({
        url: '/api/user/settings',
        method: 'PUT',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({ avatarDataurl: pendingAvatarDataUrl })
      });

      if (response && response.ok !== false) {
        showAlert('#uc-avatar-msg', 'success', '头像已成功保存');
        
        // 更新本地用户设置
        if (userSettings) {
          userSettings.avatarDataurl = pendingAvatarDataUrl;
        }
        
        // 清除待保存数据
        pendingAvatarDataUrl = null;
        
        // 隐藏保存和取消按钮
        $('#uc-avatar-save-btn').hide();
        $('#uc-avatar-cancel-btn').hide();
        
        // 清空文件输入
        $('#uc-avatar-input').val('');
        
        // 刷新页面导航栏中的头像（如果存在）
        const navbarAvatar = document.getElementById('cc-avatar') || document.getElementById('cc-fab-avatar');
        if (navbarAvatar) {
          const newAvatarSrc = $('#uc-avatar-preview').attr('src');
          navbarAvatar.src = newAvatarSrc;
          // 触发头像更新事件，通知其他组件
          navbarAvatar.dispatchEvent(new Event('avatar-updated'));
        }
        
        // 更新所有可能的头像显示位置
        document.querySelectorAll('.avatar[id^="cc-"]').forEach(img => {
          if (img.id !== 'uc-avatar' && img.id !== 'uc-avatar-preview') {
            img.src = $('#uc-avatar-preview').attr('src');
          }
        });
      } else {
        throw new Error('保存失败：服务器返回异常');
      }
    } catch (err) {
      console.error('保存头像失败:', err);
      const errorMsg = err?.responseJSON?.error || err?.message || '保存头像失败，请稍后重试';
      showAlert('#uc-avatar-msg', 'danger', errorMsg);
    } finally {
      $btn.prop('disabled', false).html(originalText);
    }
  });

  // 取消头像上传
  $('#uc-avatar-cancel-btn').on('click', function(){
    resetAvatarUpload();
    showAlert('#uc-avatar-msg', 'info', '已取消头像上传');
  });

  // 重置头像上传状态
  function resetAvatarUpload() {
    pendingAvatarDataUrl = null;
    $('#uc-avatar-input').val('');
    $('#uc-avatar-save-btn').hide();
    $('#uc-avatar-cancel-btn').hide();
    
    // 恢复原始头像（从用户设置中获取）
    const originalAvatarUrl = getAvatarUrl();
    setAvatar($('#uc-avatar'), originalAvatarUrl);
    setAvatar($('#uc-avatar-preview'), originalAvatarUrl);
  }

  // =============================================================================
  // 账号安全功能（需要密码验证）
  // =============================================================================

  // 绑定邮箱（需要密码验证，确保数据独立性）
  $('#uc-sec-email-btn').on('click', async function() {
    const pwd = $('#uc-sec-email-pwd').val().trim();
    const newEmail = $('#uc-sec-email-input').val().trim();
    
    if (!pwd) {
      showAlert('#uc-sec-email-msg', 'warning', '请先输入当前密码用于身份验证');
      return;
    }
    if (!newEmail) {
      showAlert('#uc-sec-email-msg', 'warning', '请输入要绑定的新邮箱');
      return;
    }
    
    const emailReg = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
    if (!emailReg.test(newEmail)) {
      showAlert('#uc-sec-email-msg', 'danger', '邮箱格式不正确，仅支持QQ邮箱或网易邮箱');
      return;
    }

    $(this).prop('disabled', true).text('绑定中...');

    try {
      const resp = await $.ajax({
        url: '/api/auth/bind-email',
        method: 'POST',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({
          usernameOrEmail: (user.username || user.email || ''),
          password: pwd,
          email: newEmail
        })
      });
      
      // 更新显示
      $('#uc-email').text(newEmail);
      $('#uc-sec-email-input').val('');
      $('#uc-sec-email-pwd').val('');
      showAlert('#uc-sec-email-msg', 'success', '邮箱绑定成功');
    } catch (jq) {
      const errText = (jq?.responseJSON && jq.responseJSON.error) || '绑定失败';
      showAlert('#uc-sec-email-msg', 'danger', errText);
    } finally {
      $(this).prop('disabled', false).text('绑定');
    }
  });

  // 绑定QQ（需要密码验证，确保数据独立性）
  $('#uc-sec-qq-btn').on('click', async function() {
    const pwd = $('#uc-sec-qq-pwd').val().trim();
    const newQQ = $('#uc-sec-qq-input').val().trim();
    
    if (!pwd) {
      showAlert('#uc-sec-qq-msg', 'warning', '请先输入当前密码用于身份验证');
      return;
    }
    if (!newQQ) {
      showAlert('#uc-sec-qq-msg', 'warning', '请输入要绑定的QQ号');
      return;
    }
    if (!/^\d{5,12}$/.test(newQQ)) {
      showAlert('#uc-sec-qq-msg', 'danger', 'QQ号需为5-12位数字');
      return;
    }

    $(this).prop('disabled', true).text('绑定中...');

    try {
      const resp = await $.ajax({
        url: '/api/auth/bind-qq',
        method: 'POST',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({
          usernameOrEmail: (user.username || user.email || ''),
          password: pwd,
          qq: newQQ
        })
      });
      
      // 更新显示
      $('#uc-qq').text(newQQ);
      $('#uc-qq-row').show();
      $('#uc-sec-qq-input').val('');
      $('#uc-sec-qq-pwd').val('');
      showAlert('#uc-sec-qq-msg', 'success', 'QQ绑定成功');
    } catch (jq) {
      const errText = (jq?.responseJSON && jq.responseJSON.error) || '绑定失败';
      showAlert('#uc-sec-qq-msg', 'danger', errText);
    } finally {
      $(this).prop('disabled', false).text('绑定');
    }
  });

  // 退出登录
  $('#uc-leave-btn').on('click', async function() {
    if (!confirm('确定要退出登录吗？')) return;
    try { 
      await $.get('/api/auth/logout'); 
    } catch(e) {}
    location.href = '/login';
  });

  // =============================================================================
  // 分享链接功能（确保数据独立性）
  // =============================================================================

  // 加载分享链接列表（只加载当前用户的链接）
  async function loadShareLinks() {
    try {
      const data = await $.ajax({
        url: '/api/user/share-links',
        method: 'GET',
        credentials: 'include'
      });

      const tbody = $('#share-links-tbody');
      if (data.length === 0) {
        tbody.html('<tr><td colspan="7" class="text-center text-muted">暂无分享链接，点击"创建分享链接"按钮创建</td></tr>');
        return;
      }

      tbody.html(data.map(item => {
        const statusBadge = item.isExpired 
          ? '<span class="badge bg-danger">已过期</span>'
          : '<span class="badge bg-success">有效</span>';
        const shareUrl = `${window.location.origin}/share/${item.shareCode}`;
        
        return `
          <tr>
            <td>${item.title}</td>
            <td><a href="${item.url}" target="_blank" class="text-truncate d-inline-block" style="max-width: 200px;">${item.url}</a></td>
            <td>${item.accessCount}</td>
            <td>${formatDate(item.createdAt)}</td>
            <td>${item.expiresAt ? formatDate(item.expiresAt) : '永久有效'}</td>
            <td>${statusBadge}</td>
            <td>
              <button class="btn btn-sm btn-outline-primary me-2" onclick="copyShareLink('${shareUrl}')">
                <i class="bi bi-clipboard"></i> 复制
              </button>
              <button class="btn btn-sm btn-outline-danger" onclick="deleteShareLink(${item.id})">
                <i class="bi bi-trash"></i> 删除
              </button>
            </td>
          </tr>
        `;
      }).join(''));
    } catch (e) {
      console.error('加载分享链接失败:', e);
      $('#share-links-tbody').html('<tr><td colspan="7" class="text-center text-danger">加载失败</td></tr>');
    }
  }

  // 创建分享链接模态框管理
  let shareModalInstance = null;

  // 获取或创建模态框实例（延迟初始化，确保DOM已加载）
  function getShareModalInstance() {
    const modalElement = document.getElementById('createShareModal');
    if (!modalElement) return null;
    
    // 如果实例不存在，创建新实例
    if (!shareModalInstance) {
      try {
        shareModalInstance = new bootstrap.Modal(modalElement, {
          backdrop: true,
          keyboard: true,
          focus: true
        });
      } catch (e) {
        console.error('创建模态框实例失败:', e);
        return null;
      }
    }
    return shareModalInstance;
  }

  // 初始化模态框
  $('#create-share-link-btn').on('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      // 确保模态框元素存在且可见
      const modalElement = document.getElementById('createShareModal');
      if (!modalElement) {
        console.error('模态框元素不存在');
        return;
      }
      
      // 获取或创建模态框实例
      const modal = getShareModalInstance();
      if (!modal) {
        console.error('无法创建模态框实例');
        return;
      }
      
      // 清空之前的错误消息和表单
      $('#share-modal-msg').empty();
      $('#share-title-input').val('');
      $('#share-url-input').val('');
      $('#share-desc-input').val('');
      $('#share-expires-input').val('30');
      
      // 显示模态框
      modal.show();
    } catch (error) {
      console.error('显示模态框失败:', error);
      alert('无法打开创建分享链接窗口，请刷新页面重试');
    }
  });

  // 模态框关闭时清空表单和消息
  $('#createShareModal').on('hidden.bs.modal', function() {
    $('#share-title-input').val('');
    $('#share-url-input').val('');
    $('#share-desc-input').val('');
    $('#share-expires-input').val('30');
    $('#share-modal-msg').empty();
    $('#share-submit-btn').prop('disabled', false).text('创建');
  });

  // 模态框显示前的事件处理
  $('#createShareModal').on('show.bs.modal', function() {
    // 确保模态框能正常显示（如果之前被隐藏）
    $(this).removeClass('d-none');
  });

  // 模态框显示后的事件处理
  $('#createShareModal').on('shown.bs.modal', function() {
    // 聚焦到第一个输入框
    $('#share-title-input').focus();
  });

  // 创建分享链接
  $('#share-submit-btn').on('click', async function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const $btn = $(this);
    const title = $('#share-title-input').val().trim();
    const url = $('#share-url-input').val().trim();
    const description = $('#share-desc-input').val().trim();
    const expiresDays = parseInt($('#share-expires-input').val()) || 30;

    // 清空之前的消息
    $('#share-modal-msg').empty();

    // 验证输入
    if (!title) {
      showAlert('#share-modal-msg', 'warning', '请输入分享标题');
      return;
    }
    if (!url) {
      showAlert('#share-modal-msg', 'warning', '请输入分享链接');
      return;
    }

    // 验证URL格式
    try {
      new URL(url);
    } catch (e) {
      showAlert('#share-modal-msg', 'danger', '链接格式不正确，请输入完整的URL（如：https://example.com）');
      return;
    }

    $btn.prop('disabled', true).text('创建中...');

    try {
      const resp = await $.ajax({
        url: '/api/user/share-links',
        method: 'POST',
        contentType: 'application/json',
        credentials: 'include',
        data: JSON.stringify({
          title,
          url,
          description,
          expiresDays
        })
      });

      // 先关闭模态框
      const modal = getShareModalInstance();
      if (modal) {
        modal.hide();
      }

      // 延迟执行复制和提示，确保模态框已关闭
      setTimeout(async () => {
        try {
          await navigator.clipboard.writeText(resp.shareUrl);
          showAlert('#share-links-list', 'success', `分享链接创建成功！已复制到剪贴板：${resp.shareUrl}`);
        } catch (err) {
          // 降级方案
          const textarea = document.createElement('textarea');
          textarea.value = resp.shareUrl;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          try {
            document.execCommand('copy');
            showAlert('#share-links-list', 'success', `分享链接创建成功！已复制到剪贴板：${resp.shareUrl}`);
          } catch (copyErr) {
            showAlert('#share-links-list', 'success', `分享链接创建成功！分享链接：${resp.shareUrl}`);
          }
          document.body.removeChild(textarea);
        }
      }, 500);

      // 重新加载列表
      setTimeout(async () => {
        await loadShareLinks();
      }, 300);
      
    } catch (jq) {
      const errText = (jq?.responseJSON && jq.responseJSON.error) || '创建失败，请稍后重试';
      showAlert('#share-modal-msg', 'danger', errText);
      $btn.prop('disabled', false).text('创建');
    }
  });

  // 复制分享链接
  window.copyShareLink = async function(url) {
    try {
      await navigator.clipboard.writeText(url);
      alert('分享链接已复制到剪贴板');
    } catch (e) {
      // 降级方案
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      alert('分享链接已复制到剪贴板');
    }
  };

  // 删除分享链接（确保数据独立性，只能删除自己的链接）
  window.deleteShareLink = async function(id) {
    if (!confirm('确定要删除这条分享链接吗？')) return;

    try {
      await $.ajax({
        url: `/api/user/share-links/${id}`,
        method: 'DELETE',
        credentials: 'include'
      });

      alert('分享链接删除成功');
      await loadShareLinks();
    } catch (jq) {
      const errText = (jq?.responseJSON && jq.responseJSON.error) || '删除失败';
      alert(errText);
    }
  };

  // =============================================================================
  // 管理员功能：IP白名单/黑名单管理
  // =============================================================================

  function initAdminFunctions() {
    if (!isAdmin) return;

    // 加载IP列表（只显示管理员创建的或所有IP）
    async function loadIpList(filter = 'all') {
      try {
        const url = filter === 'all' ? '/api/admin/ip-list' : `/api/admin/ip-list?type=${filter}`;
        const data = await $.ajax({
          url: url,
          method: 'GET',
          credentials: 'include'
        });

        const tbody = $('#ip-list-tbody');
        if (data.length === 0) {
          tbody.html('<tr><td colspan="5" class="text-center text-muted">暂无IP记录</td></tr>');
          return;
        }

        tbody.html(data.map(item => {
          const typeBadge = item.list_type === 'whitelist' 
            ? '<span class="badge bg-success">白名单</span>'
            : '<span class="badge bg-danger">黑名单</span>';
          const date = formatDate(item.created_at);
          
          return `
            <tr>
              <td><code>${item.ip_address}</code></td>
              <td>${typeBadge}</td>
              <td>${item.reason || '-'}</td>
              <td>${date}</td>
              <td>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteIp(${item.id})">删除</button>
              </td>
            </tr>
          `;
        }).join(''));
      } catch (e) {
        console.error('加载IP列表失败:', e);
        $('#ip-list-tbody').html('<tr><td colspan="5" class="text-center text-danger">加载失败</td></tr>');
      }
    }

    // 添加IP
    $('#add-ip-btn').on('click', async function() {
      const ipAddress = $('#ip-address-input').val().trim();
      const listType = $('#ip-list-type-select').val();
      const reason = $('#ip-reason-input').val().trim();

      if (!ipAddress) {
        showAlert('#ip-add-msg', 'warning', '请输入IP地址');
        return;
      }

      const ipPattern = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipPattern.test(ipAddress)) {
        showAlert('#ip-add-msg', 'danger', 'IP地址格式不正确');
        return;
      }

      $(this).prop('disabled', true).text('添加中...');

      try {
        await $.ajax({
          url: '/api/admin/ip-list',
          method: 'POST',
          contentType: 'application/json',
          credentials: 'include',
          data: JSON.stringify({
            ipAddress,
            listType,
            reason
          })
        });

        showAlert('#ip-add-msg', 'success', 'IP添加成功');
        $('#ip-address-input').val('');
        $('#ip-reason-input').val('');
        await loadIpList();
      } catch (jq) {
        const errText = (jq?.responseJSON && jq.responseJSON.error) || '添加失败';
        showAlert('#ip-add-msg', 'danger', errText);
      } finally {
        $(this).prop('disabled', false).text('添加');
      }
    });

    // 删除IP
    window.deleteIp = async function(id) {
      if (!confirm('确定要删除这条IP记录吗？')) return;

      try {
        await $.ajax({
          url: `/api/admin/ip-list/${id}`,
          method: 'DELETE',
          credentials: 'include'
        });

        showAlert('#ip-add-msg', 'success', 'IP删除成功');
        await loadIpList();
      } catch (jq) {
        const errText = (jq?.responseJSON && jq.responseJSON.error) || '删除失败';
        showAlert('#ip-add-msg', 'danger', errText);
      }
    };

    // 筛选按钮
    $('[data-filter]').on('click', function() {
      $('[data-filter]').removeClass('active');
      $(this).addClass('active');
      const filter = $(this).data('filter');
      loadIpList(filter);
    });

    // 默认显示全部
    $('[data-filter="all"]').addClass('active');
  }

  // =============================================================================
  // 历史记录功能
  // =============================================================================

  /**
   * 过滤敏感信息，只显示公开数据
   * @param {string} text - 原始文本
   * @returns {string} 过滤后的文本
   */
  function filterSensitiveData(text) {
    if (!text) return '';
    
    let filtered = text;
    
    // 敏感关键词列表（可根据需要扩展）
    const sensitivePatterns = [
      /密码[：:]\s*[\w@#$%^&*()]+/gi,
      /password[：:]\s*[\w@#$%^&*()]+/gi,
      /身份证号[：:]\s*[\dXx]+/gi,
      /身份证[：:]\s*[\dXx]+/gi,
      /手机号[：:]\s*1[3-9]\d{9}/gi,
      /电话[：:]\s*[\d-]+/gi,
      /银行卡[：:]\s*[\d\s]+/gi,
      /卡号[：:]\s*[\d\s]+/gi,
      /邮箱[：:]\s*[\w.]+@[\w.]+/gi,
      /email[：:]\s*[\w.]+@[\w.]+/gi,
      /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, // 银行卡号格式
      /\b1[3-9]\d{9}\b/g, // 手机号
      /\b\d{17}[\dXx]\b/g, // 身份证号
    ];
    
    // 替换敏感信息
    sensitivePatterns.forEach(pattern => {
      filtered = filtered.replace(pattern, '[已过滤敏感信息]');
    });
    
    return filtered;
  }

  /**
   * 截断文本，用于显示摘要
   * @param {string} text - 原始文本
   * @param {number} maxLength - 最大长度
   * @returns {string} 截断后的文本
   */
  function truncateText(text, maxLength = 100) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }

  /**
   * 加载历史记录
   */
  async function loadHistory() {
    const tbody = $('#history-tbody');
    const emptyState = $('#history-empty-state');
    
    tbody.html('<tr><td colspan="5" class="text-center text-muted">加载中...</td></tr>');
    emptyState.hide();

    try {
      const data = await $.ajax({
        url: '/api/user/history',
        method: 'GET',
        credentials: 'include'
      });

      if (!data || data.length === 0) {
        tbody.html('');
        emptyState.show();
        return;
      }

      emptyState.hide();
      tbody.html('');

      // 渲染历史记录列表（仅显示公开数据）
      data.forEach((item, index) => {
        // 过滤敏感信息
        const safeQuestion = filterSensitiveData(item.question_text || '');
        const safeAnswer = filterSensitiveData(item.answer_text || '');
        
        // 生成摘要
        const questionSummary = truncateText(safeQuestion, 50);
        const answerSummary = truncateText(safeAnswer, 80);

        const row = $(`
          <tr>
            <td>${index + 1}</td>
            <td>
              <div class="text-truncate" style="max-width: 200px;" title="${safeQuestion}">
                ${questionSummary || '-'}
              </div>
            </td>
            <td>
              <div class="text-truncate" style="max-width: 300px;" title="${safeAnswer}">
                ${answerSummary || '-'}
              </div>
            </td>
            <td>${formatDate(item.created_at)}</td>
            <td>
              <button class="btn btn-sm btn-outline-danger" onclick="deleteHistory(${item.id})" title="删除">
                <i class="bi bi-trash"></i>
              </button>
            </td>
          </tr>
        `);
        tbody.append(row);
      });
    } catch (error) {
      console.error('加载历史记录失败:', error);
      const errorMsg = (error?.responseJSON && error.responseJSON.error) || '加载失败，请稍后重试';
      tbody.html(`<tr><td colspan="5" class="text-center text-danger">${errorMsg}</td></tr>`);
    }
  }

  /**
   * 删除历史记录
   * @param {number} id - 记录ID
   */
  window.deleteHistory = async function(id) {
    if (!confirm('确定要删除这条历史记录吗？删除后无法恢复。')) {
      return;
    }

    try {
      await $.ajax({
        url: `/api/user/history/${id}`,
        method: 'DELETE',
        credentials: 'include'
      });

      showAlert('#history-list', 'success', '删除成功');
      await loadHistory();
    } catch (error) {
      console.error('删除历史记录失败:', error);
      const errorMsg = (error?.responseJSON && error.responseJSON.error) || '删除失败，请稍后重试';
      showAlert('#history-list', 'danger', errorMsg);
    }
  };

  // =============================================================================
  // URL Hash 路由处理
  // =============================================================================

  // 处理 URL hash 跳转（如：/user.html#history）
  if (location.hash) {
    const hash = location.hash.substring(1); // 去掉 # 号
    if (hash && ['profile', 'settings', 'security', 'sharing', 'history', 'admin-ip'].includes(hash)) {
      // 延迟执行，确保 DOM 已加载
      setTimeout(() => {
        switchSection(hash);
      }, 100);
    }
  }

  // 监听 hash 变化
  window.addEventListener('hashchange', function() {
    const hash = location.hash.substring(1);
    if (hash && ['profile', 'settings', 'security', 'sharing', 'history', 'admin-ip'].includes(hash)) {
      switchSection(hash);
    }
  });

  // 初始化管理员功能
  if (isAdmin) {
    initAdminFunctions();
  }
});
