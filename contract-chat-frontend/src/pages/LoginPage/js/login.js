// =============================================================================
// 登录页面交互逻辑
// =============================================================================

document.addEventListener('DOMContentLoaded', () => {
  // 检测是否在弹窗模式
  const isPopupMode = window.opener !== null || new URLSearchParams(window.location.search).get('popup') === 'true';
  
  // 如果是弹窗模式，调整布局
  if (isPopupMode) {
    const leftSection = document.getElementById('loginLeftSection');
    const loginMain = document.getElementById('loginMain');
    const guestLoginBtn = document.getElementById('guestLoginBtn');
    const buttonGroupSecondary = document.getElementById('buttonGroupSecondary');
    
    if (leftSection) {
      leftSection.style.display = 'none';
    }
    
    if (loginMain) {
      loginMain.classList.add('popup-mode');
    }
    
    // 隐藏游客登录按钮
    if (guestLoginBtn) {
      guestLoginBtn.style.display = 'none';
    }
    
    // 调整按钮组布局
    if (buttonGroupSecondary) {
      buttonGroupSecondary.style.justifyContent = 'center';
    }
  }
  
  const form = document.querySelector('form');
  const loginBtn = document.getElementById('loginBtn');
  const registerBtn = form.querySelector('#register');
  const registerModalEl = document.getElementById('registerModal');
  const confirmRegisterBtn = document.getElementById('confirmRegisterBtn');
  const registerErrors = document.getElementById('registerErrors');
  const sendCodeBtn = document.getElementById('sendCodeBtn');
  
  // 注册表单字段
  const regCollegeIdInput = document.getElementById('register-college-id');
  const regUsernameInput = document.getElementById('register-username');
  const regPasswordInput = document.getElementById('register-password');
  const regPasswordConfirmInput = document.getElementById('register-password-confirm');
  const regEmailInput = document.getElementById('register-email');
  const regEmailCodeInput = document.getElementById('register-email-code');
  
  // 验证码相关元素
  const sliderCaptchaWrapper = document.getElementById('sliderCaptchaWrapper');
  const sliderCaptchaSlider = document.getElementById('sliderCaptchaSlider');
  const sliderCaptchaTrack = document.getElementById('sliderCaptchaTrack');
  const sliderCaptchaText = document.getElementById('sliderCaptchaText');
  const sliderCaptchaKey = document.getElementById('sliderCaptchaKey');
  const sliderCaptchaX = document.getElementById('sliderCaptchaX');
  const lockAlert = document.getElementById('lockAlert');
  const lockMessage = document.getElementById('lockMessage');
  
  // 图形验证码相关元素
  const imageCaptchaImage = document.getElementById('imageCaptchaImage');
  const imageCaptchaCode = document.getElementById('imageCaptchaCode');
  const imageCaptchaKey = document.getElementById('imageCaptchaKey');
  
  // 验证码发送倒计时
  let codeCountdown = 0;
  let countdownTimer = null;
  
  // 滑块验证码状态
  let sliderCaptchaData = null;
  let isSliding = false;
  let sliderStartX = 0;
  let sliderCurrentX = 0;
  let isCaptchaVerified = false;
  
  // 登录方式状态（true: 邮箱登录, false: 账户登录）
  let isEmailLogin = false;
  
  // 输入框元素
  const collegeIdInput = document.getElementById('college-id');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const sliderCaptchaContainer = document.getElementById('sliderCaptchaContainer');

  /**
   * HTTP请求工具函数
   */
  async function postJson(url, data) {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const txt = await resp.text();
    let json;
    try { 
      json = JSON.parse(txt); 
    } catch (e) { 
      json = { error: txt || '请求失败' }; 
    }
    if (!resp.ok) {
      throw new Error(json?.error || '请求失败');
    }
    return json;
  }

  /**
   * 读取注册表单字段
   */
  function readRegisterFields() {
    return {
      'college-id': regCollegeIdInput?.value?.trim() || '',
      username: regUsernameInput?.value?.trim() || '',
      password: regPasswordInput?.value?.trim() || '',
      'password-confirm': regPasswordConfirmInput?.value?.trim() || '',
      email: regEmailInput?.value?.trim() || '',
      'email-code': regEmailCodeInput?.value?.trim() || '',
      'captcha-key': imageCaptchaKey?.value || '',
      'captcha-code': imageCaptchaCode?.value?.trim() || ''
    };
  }

  /**
   * 切换登录方式
   */
  function toggleLoginType() {
    isEmailLogin = !isEmailLogin;
    const usernameInput = document.getElementById('username');
    const usernameLabel = document.getElementById('username-label');
    const usernameIcon = document.getElementById('username-icon');
    const usernameHint = document.getElementById('username-hint');
    const toggleIcon = document.getElementById('toggle-icon');
    
    if (isEmailLogin) {
      // 切换到邮箱登录
      usernameInput.type = 'email';
      usernameInput.placeholder = '请输入邮箱地址';
      usernameLabel.textContent = '邮箱';
      usernameIcon.className = 'bi bi-envelope';
      usernameHint.textContent = '使用邮箱登录';
      toggleIcon.style.transform = 'rotate(180deg)';
    } else {
      // 切换到账户登录
      usernameInput.type = 'text';
      usernameInput.placeholder = '请输入帐号';
      usernameLabel.textContent = '帐号';
      usernameIcon.className = 'bi bi-person';
      usernameHint.textContent = '使用用户名登录';
      toggleIcon.style.transform = 'rotate(0deg)';
    }
    
    // 添加切换动画
    toggleIcon.style.transition = 'transform 0.3s ease';
  }

  /**
   * 切换密码显示/隐藏
   */
  function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const passwordEyeIcon = document.getElementById('password-eye-icon');
    
    if (passwordInput.type === 'password') {
      passwordInput.type = 'text';
      passwordEyeIcon.className = 'bi bi-eye-slash';
    } else {
      passwordInput.type = 'password';
      passwordEyeIcon.className = 'bi bi-eye';
    }
  }

  /**
   * 读取登录表单字段
   */
  function readLoginFields() {
    const collegeId = document.getElementById('college-id')?.value?.trim() || '';
    const username = document.getElementById('username')?.value?.trim() || '';
    const password = document.getElementById('password')?.value?.trim() || '';
    return { 'college-id': collegeId, username, password };
  }

  /**
   * 验证注册表单
   */
  function validateRegister(data) {
    const errs = [];
    
    // 学号验证
    if (!/^\d{10}$/.test(data['college-id'])) {
      errs.push('学号必须是10位数字');
    }
    
    // 用户名验证
    if (!data.username) {
      errs.push('请输入用户名');
    } else if (!/^[A-Za-z0-9_]{1,16}$/.test(data.username)) {
      errs.push('用户名仅允许字母、数字、下划线，最长16位');
    }
    
    // 密码验证
    if (!data.password) {
      errs.push('请输入密码');
    } else {
      if (!/^[A-Za-z0-9]{1,16}$/.test(data.password)) {
        errs.push('密码只能包含字母和数字，最长16位');
      } else if (!/[0-9]/.test(data.password)) {
        errs.push('密码必须包含至少一个数字');
      } else if (!/[a-z]/.test(data.password)) {
        errs.push('密码必须包含至少一个小写字母');
      } else if (!/[A-Z]/.test(data.password)) {
        errs.push('密码必须包含至少一个大写字母');
      }
    }
    
    // 确认密码验证
    if (data.password !== data['password-confirm']) {
      errs.push('两次输入的密码不一致');
    }
    
    // 邮箱验证
    if (!data.email) {
      errs.push('请输入邮箱');
    } else {
      // 支持QQ邮箱和网易邮箱
      const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
      if (!emailPattern.test(data.email)) {
        errs.push('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)');
      }
    }
    
    // 图形验证码验证
    if (!data['captcha-key'] || !data['captcha-code']) {
      errs.push('请先完成图形验证码验证');
    }
    
    // 验证码验证
    if (!data['email-code']) {
      errs.push('请输入邮箱验证码');
    } else if (!/^\d{6}$/.test(data['email-code'])) {
      errs.push('验证码必须是6位数字');
    }
    
    return errs;
  }

  /**
   * 显示错误信息
   */
  function showRegisterErrors(errs) {
    if (!registerErrors) return;
    
    if (errs.length === 0) {
      registerErrors.innerHTML = '<div class="alert alert-success py-2 mb-0">所有信息填写正确，可以提交注册。</div>';
      return;
    }
    
    const errorList = errs.map(e => `<li>${e}</li>`).join('');
    registerErrors.innerHTML = `
      <div class="alert alert-danger py-2 mb-2">
        <strong>请修正以下问题：</strong>
      </div>
      <ul class="text-danger small mb-0">${errorList}</ul>
    `;
  }

  /**
   * 显示成功/信息提示
   */
  function showRegisterMessage(message, type = 'success') {
    if (!registerErrors) return;
    const alertClass = type === 'success' ? 'alert-success' : type === 'warning' ? 'alert-warning' : 'alert-danger';
    registerErrors.innerHTML = `<div class="alert ${alertClass} py-2 mb-0">${message}</div>`;
  }

  /**
   * 开始验证码倒计时
   */
  function startCodeCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    codeCountdown = 60;
    
    if (sendCodeBtn) {
      sendCodeBtn.disabled = true;
      sendCodeBtn.textContent = `${codeCountdown}秒后重发`;
    }
    
    countdownTimer = setInterval(() => {
      codeCountdown--;
      if (sendCodeBtn) {
        if (codeCountdown > 0) {
          sendCodeBtn.textContent = `${codeCountdown}秒后重发`;
        } else {
          sendCodeBtn.disabled = false;
          sendCodeBtn.textContent = '发送验证码';
          clearInterval(countdownTimer);
          countdownTimer = null;
        }
      }
    }, 1000);
  }

  // =============================================================================
  // 滑块验证码功能
  // =============================================================================

  /**
   * 加载滑块验证码
   */
  async function loadSliderCaptcha() {
    try {
      const response = await fetch('/api/auth/captcha/slider');
      if (!response.ok) {
        throw new Error('加载验证码失败');
      }
      const data = await response.json();
      sliderCaptchaData = data;
      sliderCaptchaKey.value = data.key;
      sliderCaptchaX.value = '';
      
      // 重置滑块位置
      resetSliderCaptcha();
    } catch (error) {
      console.error('加载滑块验证码失败:', error);
      alert('加载验证码失败，请刷新页面重试');
    }
  }

  /**
   * 检查是否所有输入框都已填写（学号、账户、密码）
   */
  function checkInputsFilled() {
    const collegeId = collegeIdInput?.value?.trim() || '';
    const username = usernameInput?.value?.trim() || '';
    const password = passwordInput?.value?.trim() || '';
    
    // 检查三个输入框是否都已填写
    return collegeId.length > 0 && username.length > 0 && password.length > 0;
  }

  /**
   * 显示滑块验证码（动态显示）
   */
  async function showSliderCaptcha() {
    if (!sliderCaptchaContainer) return;
    
    // 如果已经显示，不重复显示
    if (sliderCaptchaContainer.style.display !== 'none' && sliderCaptchaContainer.style.opacity === '1') return;
    
    // 如果验证码未加载，先加载
    if (!sliderCaptchaData) {
      await loadSliderCaptcha();
    }
    
    // 显示滑块验证码
    sliderCaptchaContainer.style.display = 'block';
    sliderCaptchaContainer.style.opacity = '0';
    sliderCaptchaContainer.style.transform = 'translateY(-10px)';
    sliderCaptchaContainer.style.maxHeight = '0';
    sliderCaptchaContainer.style.overflow = 'hidden';
    sliderCaptchaContainer.style.margin = '0';
    sliderCaptchaContainer.style.padding = '0 1rem';
    
    // 强制重排，确保动画生效
    void sliderCaptchaContainer.offsetHeight;
    
    // 动画显示
    setTimeout(() => {
      sliderCaptchaContainer.style.transition = 'all 0.4s ease';
      sliderCaptchaContainer.style.opacity = '1';
      sliderCaptchaContainer.style.transform = 'translateY(0)';
      sliderCaptchaContainer.style.maxHeight = '200px';
      sliderCaptchaContainer.style.overflow = 'visible';
      sliderCaptchaContainer.style.margin = '1rem 0';
      sliderCaptchaContainer.style.padding = '1rem';
    }, 10);
  }

  /**
   * 隐藏滑块验证码
   */
  function hideSliderCaptcha() {
    if (!sliderCaptchaContainer) return;
    
    if (sliderCaptchaContainer.style.display !== 'none') {
      sliderCaptchaContainer.style.transition = 'all 0.3s ease';
      sliderCaptchaContainer.style.opacity = '0';
      sliderCaptchaContainer.style.transform = 'translateY(-10px)';
      const currentHeight = sliderCaptchaContainer.scrollHeight;
      sliderCaptchaContainer.style.maxHeight = currentHeight + 'px';
      
      // 强制重排
      void sliderCaptchaContainer.offsetHeight;
      
      setTimeout(() => {
        sliderCaptchaContainer.style.maxHeight = '0';
        sliderCaptchaContainer.style.overflow = 'hidden';
        sliderCaptchaContainer.style.margin = '0';
        sliderCaptchaContainer.style.padding = '0 1rem';
      }, 10);
      
      setTimeout(() => {
        sliderCaptchaContainer.style.display = 'none';
        sliderCaptchaContainer.style.maxHeight = '';
        sliderCaptchaContainer.style.overflow = '';
        sliderCaptchaContainer.style.margin = '';
        sliderCaptchaContainer.style.padding = '';
        isCaptchaVerified = false;
        if (loginBtn) {
          loginBtn.disabled = true;
        }
        // 重置验证码状态
        resetSliderCaptcha();
      }, 300);
    }
  }

  /**
   * 显示验证成功状态
   */
  function showCaptchaSuccess() {
    if (!sliderCaptchaWrapper || !sliderCaptchaText) return;
    
    isCaptchaVerified = true;
    sliderCaptchaWrapper.classList.add('slider-captcha-verified');
    sliderCaptchaText.textContent = '验证成功！';
    sliderCaptchaText.style.color = '#fff';
    sliderCaptchaText.style.fontWeight = 'bold';
    
    // 启用登录按钮
    if (loginBtn) {
      loginBtn.disabled = false;
    }
    
    // 添加成功动画
    sliderCaptchaContainer.style.animation = 'captchaSuccess 0.5s ease';
  }

  /**
   * 重置滑块验证码
   */
  function resetSliderCaptcha() {
    if (sliderCaptchaSlider && sliderCaptchaWrapper) {
      // 禁用过渡动画，立即重置
      sliderCaptchaSlider.style.transition = 'none';
      sliderCaptchaTrack.style.transition = 'none';
      
      sliderCaptchaSlider.style.transform = 'translateX(0)';
      sliderCurrentX = 0;
      sliderCaptchaX.value = '';
      
      // 重置进度条宽度和位置
      const sliderWidth = sliderCaptchaSlider.offsetWidth || 40;
      const wrapperWidth = sliderCaptchaWrapper.offsetWidth;
      const progressPercent = (sliderWidth / wrapperWidth) * 100;
      sliderCaptchaTrack.style.width = `${progressPercent}%`;
      sliderCaptchaTrack.style.transform = 'translateX(0)';
      
      sliderCaptchaText.textContent = '拖动到右侧完成验证';
      sliderCaptchaText.style.color = '';
      sliderCaptchaText.style.fontWeight = '';
      sliderCaptchaWrapper.classList.remove('slider-captcha-verified');
      isCaptchaVerified = false;
      
      // 禁用登录按钮
      if (loginBtn) {
        loginBtn.disabled = true;
      }
      
      // 重新启用过渡动画
      setTimeout(() => {
        sliderCaptchaSlider.style.transition = '';
        sliderCaptchaTrack.style.transition = '';
      }, 50);
    }
  }

  /**
   * 初始化滑块验证码事件
   */
  function initSliderCaptcha() {
    if (!sliderCaptchaWrapper || !sliderCaptchaSlider) return;
    
    // 初始化时禁用过渡，避免刷新时的动画
    sliderCaptchaSlider.style.transition = 'none';
    sliderCaptchaTrack.style.transition = 'none';
    resetSliderCaptcha();
    
    // 延迟启用过渡动画
    setTimeout(() => {
      sliderCaptchaSlider.style.transition = 'transform 0.1s ease';
      sliderCaptchaTrack.style.transition = 'transform 0.1s ease';
    }, 100);
    
    let isMouseDown = false;
    let startX = 0;
    let initialSliderX = 0;
    
    // 鼠标按下
    sliderCaptchaSlider.addEventListener('mousedown', (e) => {
      isMouseDown = true;
      isSliding = true;
      
      const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
      const sliderRect = sliderCaptchaSlider.getBoundingClientRect();
      
      // 记录鼠标点击位置相对于wrapper的偏移
      startX = e.clientX - wrapperRect.left;
      // 记录滑块当前的位置
      initialSliderX = sliderCurrentX;
      
      // 禁用过渡，实现即时响应
      sliderCaptchaSlider.style.transition = 'none';
      sliderCaptchaTrack.style.transition = 'none';
      
      e.preventDefault();
      e.stopPropagation();
    });
    
    // 鼠标移动
    const handleMouseMove = (e) => {
      if (!isMouseDown || !isSliding) return;
      
      const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
      const sliderWidth = sliderCaptchaSlider.offsetWidth || 40;
      const wrapperWidth = wrapperRect.width;
      
      // 计算鼠标相对于wrapper的位置
      const mouseX = e.clientX - wrapperRect.left;
      // 计算滑块应该移动到的位置（滑块中心跟随鼠标）
      const newX = mouseX - (sliderWidth / 2);
      // 确保滑块完全贴合边界：最小值为0，最大值为wrapper宽度减去滑块宽度
      const maxX = wrapperWidth - sliderWidth;
      const clampedX = Math.max(0, Math.min(newX, maxX));
      
      sliderCurrentX = clampedX;
      sliderCaptchaSlider.style.transform = `translateX(${clampedX}px)`;
      
      // 进度条计算：进度条应该从左侧开始，宽度等于滑块当前位置+滑块宽度
      // 使用width而不是transform，更精确
      const progressWidth = clampedX + sliderWidth;
      const progressPercent = (progressWidth / wrapperWidth) * 100;
      sliderCaptchaTrack.style.width = `${progressPercent}%`;
      sliderCaptchaTrack.style.transform = 'translateX(0)';
      
      // 检查是否到达终点（允许3px误差）
      if (clampedX >= maxX - 3) {
        sliderCaptchaX.value = clampedX;
        isMouseDown = false;
        isSliding = false;
        
        // 重新启用过渡
        sliderCaptchaSlider.style.transition = 'transform 0.1s ease';
        sliderCaptchaTrack.style.transition = 'width 0.1s ease';
        
        // 显示验证成功
        showCaptchaSuccess();
      }
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    
    // 鼠标释放
    const handleMouseUp = () => {
      if (isMouseDown) {
        isMouseDown = false;
        isSliding = false;
        
        // 重新启用过渡
        sliderCaptchaSlider.style.transition = 'transform 0.1s ease';
        sliderCaptchaTrack.style.transition = 'transform 0.1s ease';
        
        const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
        const sliderWidth = sliderCaptchaSlider.offsetWidth || 40;
        const maxX = wrapperRect.width - sliderWidth;
        
        // 如果未完成验证，重置
        if (sliderCurrentX < maxX - 3) {
          resetSliderCaptcha();
        }
      }
    };
    
    document.addEventListener('mouseup', handleMouseUp);
    
    // 触摸事件支持
    sliderCaptchaSlider.addEventListener('touchstart', (e) => {
      isMouseDown = true;
      isSliding = true;
      
      const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
      startX = e.touches[0].clientX - wrapperRect.left;
      initialSliderX = sliderCurrentX;
      
      // 禁用过渡
      sliderCaptchaSlider.style.transition = 'none';
      sliderCaptchaTrack.style.transition = 'none';
      
      e.preventDefault();
    });
    
    const handleTouchMove = (e) => {
      if (!isMouseDown || !isSliding) return;
      
      const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
      const sliderWidth = sliderCaptchaSlider.offsetWidth || 40;
      const wrapperWidth = wrapperRect.width;
      
      const mouseX = e.touches[0].clientX - wrapperRect.left;
      const newX = mouseX - (sliderWidth / 2);
      const maxX = wrapperWidth - sliderWidth;
      const clampedX = Math.max(0, Math.min(newX, maxX));
      
      sliderCurrentX = clampedX;
      sliderCaptchaSlider.style.transform = `translateX(${clampedX}px)`;
      
      // 进度条计算：使用width而不是transform
      const progressWidth = clampedX + sliderWidth;
      const progressPercent = (progressWidth / wrapperWidth) * 100;
      sliderCaptchaTrack.style.width = `${progressPercent}%`;
      sliderCaptchaTrack.style.transform = 'translateX(0)';
      
      if (clampedX >= maxX - 3) {
        sliderCaptchaX.value = clampedX;
        isMouseDown = false;
        isSliding = false;
        
        // 重新启用过渡
        sliderCaptchaSlider.style.transition = 'transform 0.1s ease';
        sliderCaptchaTrack.style.transition = 'width 0.1s ease';
        
        // 显示验证成功
        showCaptchaSuccess();
      }
      
      e.preventDefault();
    };
    
    document.addEventListener('touchmove', handleTouchMove);
    
    const handleTouchEnd = () => {
      if (isMouseDown) {
        isMouseDown = false;
        isSliding = false;
        
        // 重新启用过渡
        sliderCaptchaSlider.style.transition = 'transform 0.1s ease';
        sliderCaptchaTrack.style.transition = 'transform 0.1s ease';
        
        const wrapperRect = sliderCaptchaWrapper.getBoundingClientRect();
        const sliderWidth = sliderCaptchaSlider.offsetWidth || 40;
        const maxX = wrapperRect.width - sliderWidth;
        
        if (sliderCurrentX < maxX - 3) {
          resetSliderCaptcha();
        }
      }
    };
    
    document.addEventListener('touchend', handleTouchEnd);
  }

  // =============================================================================
  // 图形验证码功能
  // =============================================================================

  /**
   * 加载图形验证码
   */
  async function loadImageCaptcha() {
    try {
      const response = await fetch('/api/auth/captcha/image');
      if (!response.ok) {
        throw new Error('加载验证码失败');
      }
      const data = await response.json();
      imageCaptchaKey.value = data.key;
      
      if (imageCaptchaImage) {
        imageCaptchaImage.innerHTML = data.svg;
      }
      
      // 清空输入
      if (imageCaptchaCode) {
        imageCaptchaCode.value = '';
      }
    } catch (error) {
      console.error('加载图形验证码失败:', error);
      if (imageCaptchaImage) {
        imageCaptchaImage.innerHTML = '<span class="text-danger">加载失败，请点击刷新</span>';
      }
    }
  }

  /**
   * 刷新图形验证码（全局函数）
   */
  window.refreshImageCaptcha = loadImageCaptcha;

  // =============================================================================
  // 登录功能
  // =============================================================================

  // 监听输入框变化，动态显示/隐藏滑块验证码
  function setupInputListeners() {
    const inputs = [collegeIdInput, usernameInput, passwordInput];
    
    inputs.forEach(input => {
      if (input) {
        input.addEventListener('input', () => {
          if (checkInputsFilled()) {
            // 所有必填字段已填写，显示滑块验证码
            if (!isCaptchaVerified) {
              showSliderCaptcha();
            }
          } else {
            // 字段未填写完整，隐藏滑块验证码
            if (!isCaptchaVerified) {
              hideSliderCaptcha();
            }
          }
        });
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // 检查是否完成验证
    if (!isCaptchaVerified || !sliderCaptchaKey.value || !sliderCaptchaX.value) {
      alert('请完成滑块验证');
      if (sliderCaptchaContainer && sliderCaptchaContainer.style.display === 'none') {
        // 如果滑块未显示，先检查输入框是否填写完整
        if (checkInputsFilled()) {
          await showSliderCaptcha();
        } else {
          alert('请先填写完整登录信息（学号、账户、密码）');
        }
      } else if (!isCaptchaVerified) {
        // 滑块已显示但未验证，重置
        resetSliderCaptcha();
        await loadSliderCaptcha();
      }
      return;
    }
    
    const data = readLoginFields();
    if (!data.username || !data.password) {
      alert('请输入用户名和密码');
      return;
    }
    
    // 隐藏锁定提示
    if (lockAlert) {
      lockAlert.classList.add('d-none');
    }
    
    // 调试信息
    const captchaXValue = parseInt(sliderCaptchaX.value);
    console.log('[登录请求] 验证码信息:', {
      captchaKey: sliderCaptchaKey.value,
      captchaX: captchaXValue,
      captchaXRaw: sliderCaptchaX.value
    });
    
    if (!sliderCaptchaKey.value || !captchaXValue || isNaN(captchaXValue)) {
      alert('请完成滑块验证');
      isCaptchaVerified = false;
      if (loginBtn) {
        loginBtn.disabled = true;
      }
      resetSliderCaptcha();
      if (sliderCaptchaContainer && sliderCaptchaContainer.style.display !== 'none') {
        await loadSliderCaptcha();
      }
      return;
    }
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          usernameOrEmail: data.username, 
          password: data.password, 
          'college-id': data['college-id'],
          captchaKey: sliderCaptchaKey.value,
          captchaX: captchaXValue
        })
      });
      
      const txt = await response.text();
      let json;
      try {
        json = JSON.parse(txt);
      } catch (e) {
        json = { error: txt || '请求失败' };
      }
      
      if (!response.ok) {
        // 检查是否是锁定错误（423状态码）
        if (response.status === 423) {
          const lockInfo = json;
          if (lockAlert && lockMessage) {
            lockMessage.textContent = lockInfo.error || '账户已被锁定';
            lockAlert.classList.remove('d-none');
            
            // 如果是永久锁定，显示特殊提示
            if (lockInfo.permanent) {
              // 可以添加额外的样式或提示
            }
          }
        } else {
          alert(json.error || '登录失败');
        }
        
        // 重置验证码状态
        isCaptchaVerified = false;
        if (loginBtn) {
          loginBtn.disabled = true;
        }
        resetSliderCaptcha();
        // 如果滑块已显示，重新加载验证码
        if (sliderCaptchaContainer && sliderCaptchaContainer.style.display !== 'none') {
          await loadSliderCaptcha();
        }
        return;
      }
      
      // 登录成功，清除游客标识
      localStorage.removeItem('guest_user');
      localStorage.removeItem('is_guest');
      
      // 检查是否在弹窗中，如果是则通知父窗口
      if (window.opener && !window.opener.closed) {
        // 在弹窗中，通知父窗口登录成功
        window.opener.postMessage({ type: 'login_success' }, '*');
        window.close();
      } else {
        // 正常页面，跳转到首页
        location.href = '/';
      }
    } catch (err) {
      alert(err.message || '登录失败');
      
      // 重置验证码
      isCaptchaVerified = false;
      if (loginBtn) {
        loginBtn.disabled = true;
      }
      resetSliderCaptcha();
      // 如果滑块已显示，重新加载验证码
      if (sliderCaptchaContainer && sliderCaptchaContainer.style.display !== 'none') {
        await loadSliderCaptcha();
      }
    }
  });

  if (loginBtn) {
    loginBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      form.dispatchEvent(new Event('submit'));
    });
  }

  // =============================================================================
  // 注册功能
  // =============================================================================

  if (registerBtn && registerModalEl) {
    const modal = new bootstrap.Modal(registerModalEl);
    
    // 打开注册模态框
    registerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      // 清空错误信息
      if (registerErrors) registerErrors.innerHTML = '';
      // 重置表单
      if (document.getElementById('registerForm')) {
        document.getElementById('registerForm').reset();
      }
      // 重置验证码按钮
      if (sendCodeBtn) {
        sendCodeBtn.disabled = false;
        sendCodeBtn.textContent = '发送验证码';
      }
      if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
      codeCountdown = 0;
      
      // 加载图形验证码
      loadImageCaptcha();
      
      modal.show();
    });

    // 提交注册
    confirmRegisterBtn?.addEventListener('click', async () => {
      const data = readRegisterFields();
      const errs = validateRegister(data);
      showRegisterErrors(errs);
      
      if (errs.length > 0) {
          return;
      }
      
      // 禁用提交按钮，防止重复提交
      confirmRegisterBtn.disabled = true;
      confirmRegisterBtn.textContent = '注册中...';
      
      try {
        // 提交注册
        await postJson('/api/auth/register', {
          'college-id': data['college-id'],
          username: data.username,
          password: data.password,
          email: data.email,
          'email-code': data['email-code']
        });
        
        showRegisterMessage('注册成功！请关闭此窗口并完成登录验证', 'success');
        confirmRegisterBtn.disabled = false;
        confirmRegisterBtn.textContent = '提交注册';
        setTimeout(() => {
          modal.hide();
        }, 2000);
      } catch (err) {
        showRegisterErrors([err.message || '注册失败']);
        confirmRegisterBtn.disabled = false;
        confirmRegisterBtn.textContent = '提交注册';
      }
    });
  }

  // =============================================================================
  // 邮箱验证码功能
  // =============================================================================

  /**
   * 发送邮箱验证码（全局函数，供HTML调用）
   */
  window.sendEmailVerificationCode = async function() {
    const email = regEmailInput?.value?.trim() || '';
    const captchaKey = imageCaptchaKey?.value || '';
    const captchaCode = imageCaptchaCode?.value?.trim() || '';
    
    if (!email) {
      showRegisterMessage('请输入邮箱地址', 'danger');
      return;
    }
    
    if (!captchaKey || !captchaCode) {
      showRegisterMessage('请先完成图形验证码验证', 'danger');
      return;
    }
    
    // 验证邮箱格式（QQ或网易邮箱）
    const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
    if (!emailPattern.test(email)) {
      showRegisterMessage('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)', 'danger');
        return;
      }
    
    if (sendCodeBtn) {
      sendCodeBtn.disabled = true;
      sendCodeBtn.textContent = '发送中...';
    }
    
    try {
      await postJson('/api/auth/send-email-code', { 
        email,
        captchaKey,
        captchaCode
      });
      showRegisterMessage(`验证码已发送到 ${email}，请查收（6位数字）`, 'success');
      startCodeCountdown();
      
      // 刷新图形验证码
      await loadImageCaptcha();
    } catch (err) {
      showRegisterMessage(err.message || '发送验证码失败', 'danger');
      if (sendCodeBtn) {
        sendCodeBtn.disabled = false;
        sendCodeBtn.textContent = '发送验证码';
      }
      
      // 刷新图形验证码
      await loadImageCaptcha();
    }
  };

  // =============================================================================
  // 游客登录功能
  // =============================================================================

  const guestLoginBtn = document.getElementById('guestLoginBtn');
  
  if (guestLoginBtn) {
    guestLoginBtn.addEventListener('click', () => {
      // 创建游客标识
      const guestId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const guestData = {
        id: guestId,
        username: '游客',
        isGuest: true,
        loginTime: Date.now(),
        expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7天有效期
      };
      
      // 保存到localStorage
      localStorage.setItem('guest_user', JSON.stringify(guestData));
      localStorage.setItem('is_guest', 'true');
      
      // 跳转到首页
      window.location.href = '/';
    });
  }

  // =============================================================================
  // 忘记密码功能
  // =============================================================================

  const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
  const forgotPasswordModalEl = document.getElementById('forgotPasswordModal');
  const confirmForgotPasswordBtn = document.getElementById('confirmForgotPasswordBtn');
  const forgotPasswordErrors = document.getElementById('forgotPasswordErrors');
  
  // 忘记密码相关元素
  const forgotUsernameInput = document.getElementById('forgot-username');
  const forgotEmailInput = document.getElementById('forgot-email');
  const forgotEmailCodeInput = document.getElementById('forgot-email-code');
  const forgotNewPasswordInput = document.getElementById('forgot-new-password');
  const forgotConfirmPasswordInput = document.getElementById('forgot-confirm-password');
  const forgotImageCaptchaImage = document.getElementById('forgotImageCaptchaImage');
  const forgotImageCaptchaCode = document.getElementById('forgotImageCaptchaCode');
  const forgotImageCaptchaKey = document.getElementById('forgotImageCaptchaKey');
  const forgotSendCodeBtn = document.getElementById('forgotSendCodeBtn');
  
  let forgotCodeCountdown = 0;
  let forgotCountdownTimer = null;

  /**
   * 加载忘记密码图形验证码
   */
  async function loadForgotImageCaptcha() {
    try {
      const response = await fetch('/api/auth/captcha/image');
      if (!response.ok) {
        throw new Error('加载验证码失败');
      }
      const data = await response.json();
      forgotImageCaptchaKey.value = data.key;
      
      if (forgotImageCaptchaImage) {
        forgotImageCaptchaImage.innerHTML = data.svg;
      }
      
      if (forgotImageCaptchaCode) {
        forgotImageCaptchaCode.value = '';
      }
    } catch (error) {
      console.error('加载图形验证码失败:', error);
      if (forgotImageCaptchaImage) {
        forgotImageCaptchaImage.innerHTML = '<span class="text-danger">加载失败，请点击刷新</span>';
      }
    }
  }

  /**
   * 刷新忘记密码图形验证码（全局函数）
   */
  window.refreshForgotImageCaptcha = loadForgotImageCaptcha;

  /**
   * 开始忘记密码验证码倒计时
   */
  function startForgotCodeCountdown() {
    if (forgotCountdownTimer) clearInterval(forgotCountdownTimer);
    forgotCodeCountdown = 60;
    
    if (forgotSendCodeBtn) {
      forgotSendCodeBtn.disabled = true;
      forgotSendCodeBtn.textContent = `${forgotCodeCountdown}秒后重发`;
    }
    
    forgotCountdownTimer = setInterval(() => {
      forgotCodeCountdown--;
      if (forgotSendCodeBtn) {
        if (forgotCodeCountdown > 0) {
          forgotSendCodeBtn.textContent = `${forgotCodeCountdown}秒后重发`;
        } else {
          forgotSendCodeBtn.disabled = false;
          forgotSendCodeBtn.textContent = '发送验证码';
          clearInterval(forgotCountdownTimer);
          forgotCountdownTimer = null;
        }
      }
    }, 1000);
  }

  /**
   * 显示忘记密码错误信息
   */
  function showForgotPasswordErrors(errs) {
    if (!forgotPasswordErrors) return;
    
    if (errs.length === 0) {
      forgotPasswordErrors.innerHTML = '';
      return;
    }
    
    const errorList = errs.map(e => `<li>${e}</li>`).join('');
    forgotPasswordErrors.innerHTML = `
      <div class="alert alert-danger py-2 mb-2">
        <strong>请修正以下问题：</strong>
      </div>
      <ul class="text-danger small mb-0">${errorList}</ul>
    `;
  }

  /**
   * 显示忘记密码成功/信息提示
   */
  function showForgotPasswordMessage(message, type = 'success') {
    if (!forgotPasswordErrors) return;
    const alertClass = type === 'success' ? 'alert-success' : type === 'warning' ? 'alert-warning' : 'alert-danger';
    forgotPasswordErrors.innerHTML = `<div class="alert ${alertClass} py-2 mb-0">${message}</div>`;
  }

  /**
   * 发送忘记密码验证码（全局函数）
   */
  window.sendForgotPasswordCode = async function() {
    const email = forgotEmailInput?.value?.trim() || '';
    const captchaKey = forgotImageCaptchaKey?.value || '';
    const captchaCode = forgotImageCaptchaCode?.value?.trim() || '';
    
    if (!email) {
      showForgotPasswordMessage('请输入邮箱地址', 'danger');
      return;
    }
    
    if (!captchaKey || !captchaCode) {
      showForgotPasswordMessage('请先完成图形验证码验证', 'danger');
      return;
    }
    
    const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
    if (!emailPattern.test(email)) {
      showForgotPasswordMessage('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)', 'danger');
      return;
    }
    
    if (forgotSendCodeBtn) {
      forgotSendCodeBtn.disabled = true;
      forgotSendCodeBtn.textContent = '发送中...';
    }
    
    try {
      await postJson('/api/auth/send-email-code', { 
        email,
        captchaKey,
        captchaCode
      });
      showForgotPasswordMessage(`验证码已发送到 ${email}，请查收（6位数字）`, 'success');
      startForgotCodeCountdown();
      
      await loadForgotImageCaptcha();
    } catch (err) {
      showForgotPasswordMessage(err.message || '发送验证码失败', 'danger');
      if (forgotSendCodeBtn) {
        forgotSendCodeBtn.disabled = false;
        forgotSendCodeBtn.textContent = '发送验证码';
      }
      
      await loadForgotImageCaptcha();
    }
  };

  // 打开忘记密码模态框
  if (forgotPasswordBtn && forgotPasswordModalEl) {
    const forgotPasswordModal = new bootstrap.Modal(forgotPasswordModalEl);
    
    forgotPasswordBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (forgotPasswordErrors) forgotPasswordErrors.innerHTML = '';
      if (document.getElementById('forgotPasswordForm')) {
        document.getElementById('forgotPasswordForm').reset();
      }
      if (forgotSendCodeBtn) {
        forgotSendCodeBtn.disabled = false;
        forgotSendCodeBtn.textContent = '发送验证码';
      }
      if (forgotCountdownTimer) {
        clearInterval(forgotCountdownTimer);
        forgotCountdownTimer = null;
      }
      forgotCodeCountdown = 0;
      
      loadForgotImageCaptcha();
      forgotPasswordModal.show();
    });

    // 提交忘记密码
    if (confirmForgotPasswordBtn) {
      confirmForgotPasswordBtn.addEventListener('click', async () => {
        const username = forgotUsernameInput?.value?.trim() || '';
        const email = forgotEmailInput?.value?.trim() || '';
        const emailCode = forgotEmailCodeInput?.value?.trim() || '';
        const newPassword = forgotNewPasswordInput?.value?.trim() || '';
        const confirmPassword = forgotConfirmPasswordInput?.value?.trim() || '';
        
        const errs = [];
        
        if (!username) {
          errs.push('请输入用户名或邮箱');
        }
        
        if (!email) {
          errs.push('请输入邮箱');
        } else {
          const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
          if (!emailPattern.test(email)) {
            errs.push('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)');
          }
        }
        
        if (!emailCode || !/^\d{6}$/.test(emailCode)) {
          errs.push('验证码必须是6位数字');
        }
        
        const pwd = String(newPassword || '');
        if (!/^[A-Za-z0-9]{1,16}$/.test(pwd) || !/[0-9]/.test(pwd) || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd)) {
          errs.push('密码需为数字与字母组合且包含大小写，最长16位');
        }
        
        if (newPassword !== confirmPassword) {
          errs.push('两次输入的密码不一致');
        }
        
        showForgotPasswordErrors(errs);
        
        if (errs.length > 0) {
          return;
        }
        
        confirmForgotPasswordBtn.disabled = true;
        confirmForgotPasswordBtn.textContent = '重置中...';
        
        try {
          await postJson('/api/auth/reset-password', {
            usernameOrEmail: username,
            email: email,
            emailCode: emailCode,
            newPassword: newPassword
          });
          
          showForgotPasswordMessage('密码重置成功！请使用新密码登录', 'success');
          confirmForgotPasswordBtn.disabled = false;
          confirmForgotPasswordBtn.textContent = '重置密码';
          setTimeout(() => {
            forgotPasswordModal.hide();
            // 清空表单
            if (document.getElementById('forgotPasswordForm')) {
              document.getElementById('forgotPasswordForm').reset();
            }
          }, 2000);
        } catch (err) {
          showForgotPasswordErrors([err.message || '重置密码失败']);
          confirmForgotPasswordBtn.disabled = false;
          confirmForgotPasswordBtn.textContent = '重置密码';
        }
      });
    }
  }

  // =============================================================================
  // 切换登录方式和密码显示
  // =============================================================================

  const toggleLoginTypeBtn = document.getElementById('toggleLoginType');
  const togglePasswordBtn = document.getElementById('togglePassword');
  
  if (toggleLoginTypeBtn) {
    toggleLoginTypeBtn.addEventListener('click', toggleLoginType);
  }

  if (togglePasswordBtn) {
    togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
  }

  // =============================================================================
  // 初始化
  // =============================================================================

  // 设置输入框监听器
  setupInputListeners();
  
  // 初始化滑块验证码（但不显示，等输入框填写完后再显示）
  // 不在页面加载时显示滑块验证码
  // loadSliderCaptcha();
  initSliderCaptcha();
  
  // 初始状态禁用登录按钮
  if (loginBtn) {
    loginBtn.disabled = true;
  }
});
