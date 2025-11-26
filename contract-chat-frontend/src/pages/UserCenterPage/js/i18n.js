// =============================================================================
// 国际化翻译系统
// =============================================================================

const translations = {
  'zh-CN': {
    // 侧边栏
    'userCenter': '用户中心',
    'home': '返回主页',
    'profile': '个人资料',
    'settings': '账户设置',
    'security': '账号安全',
    'sharing': '分享链接',
    'ipManagement': 'IP管理',
    
    // 个人资料
    'profileTitle': '个人资料',
    'username': '用户名',
    'email': '邮箱',
    'collegeId': '学号',
    'registerTime': '注册时间',
    'qqNumber': 'QQ号',
    
    // 账户设置
    'settingsTitle': '账户设置',
    'languagePreference': '语言偏好',
    'languageDesc': '选择界面显示语言',
    'themeSettings': '主题设置',
    'themeDesc': '选择界面主题',
    'avatarSettings': '头像设置',
    'avatarDesc': '上传个人头像（最大2MB）',
    'selectAvatar': '选择头像',
    
    // 账号安全
    'securityTitle': '账号安全',
    'bindEmail': '绑定邮箱',
    'bindEmailDesc': '绑定邮箱用于找回密码和接收通知',
    'currentPassword': '当前密码',
    'newEmail': '新邮箱',
    'bind': '绑定',
    'bindQQ': '绑定QQ',
    'bindQQDesc': '绑定QQ号用于快速登录',
    'newQQ': 'QQ号',
    'logout': '退出登录',
    'logoutConfirm': '确定要退出登录吗？',
    
    // 分享链接
    'sharingTitle': '分享链接',
    'createShareLink': '创建分享链接',
    'shareLinkTitle': '分享标题',
    'shareLinkUrl': '分享链接',
    'shareLinkDesc': '分享描述（可选）',
    'expiresDays': '有效期（天）',
    'permanent': '永久有效',
    'create': '创建',
    'cancel': '取消',
    'copy': '复制',
    'delete': '删除',
    'title': '标题',
    'link': '链接',
    'accessCount': '访问次数',
    'createTime': '创建时间',
    'expiresTime': '过期时间',
    'status': '状态',
    'valid': '有效',
    'expired': '已过期',
    'noShareLinks': '暂无分享链接，点击"创建分享链接"按钮创建',
    
    // IP管理
    'ipManagementTitle': 'IP管理',
    'ipAddress': 'IP地址',
    'listType': '列表类型',
    'reason': '原因',
    'addTime': '添加时间',
    'actions': '操作',
    'addIP': '添加IP',
    'whitelist': '白名单',
    'blacklist': '黑名单',
    'all': '全部',
    'noIpRecords': '暂无IP记录',
    
    // 消息提示
    'languageSaved': '语言偏好已保存',
    'themeSwitched': '主题已切换',
    'saveFailed': '保存失败，请稍后重试',
    'avatarUpdated': '头像已更新',
    'emailBindSuccess': '邮箱绑定成功',
    'qqBindSuccess': 'QQ绑定成功',
    'bindFailed': '绑定失败',
    'shareLinkCreated': '分享链接创建成功！',
    'shareLinkCopied': '分享链接已复制到剪贴板',
    'shareLinkDeleted': '分享链接删除成功',
    'ipAdded': 'IP添加成功',
    'ipDeleted': 'IP删除成功',
    'deleteConfirm': '确定要删除吗？',
    'pleaseEnterPassword': '请先输入当前密码用于身份验证',
    'pleaseEnterEmail': '请输入要绑定的新邮箱',
    'pleaseEnterQQ': '请输入要绑定的QQ号',
    'pleaseEnterTitle': '请输入分享标题',
    'pleaseEnterUrl': '请输入分享链接',
    'invalidUrl': '链接格式不正确，请输入完整的URL（如：https://example.com）',
    'invalidEmail': '邮箱格式不正确，仅支持QQ邮箱或网易邮箱',
    'invalidQQ': 'QQ号需为5-12位数字',
    'invalidIP': 'IP地址格式不正确',
    'fileTooLarge': '头像文件大小不能超过2MB'
  },
  
  'zh-TW': {
    // 側邊欄
    'userCenter': '用戶中心',
    'home': '返回主頁',
    'profile': '個人資料',
    'settings': '帳戶設置',
    'security': '帳號安全',
    'sharing': '分享連結',
    'ipManagement': 'IP管理',
    
    // 個人資料
    'profileTitle': '個人資料',
    'username': '用戶名',
    'email': '郵箱',
    'collegeId': '學號',
    'registerTime': '註冊時間',
    'qqNumber': 'QQ號',
    
    // 帳戶設置
    'settingsTitle': '帳戶設置',
    'languagePreference': '語言偏好',
    'languageDesc': '選擇介面顯示語言',
    'themeSettings': '主題設置',
    'themeDesc': '選擇介面主題',
    'avatarSettings': '頭像設置',
    'avatarDesc': '上傳個人頭像（最大2MB）',
    'selectAvatar': '選擇頭像',
    
    // 帳號安全
    'securityTitle': '帳號安全',
    'bindEmail': '綁定郵箱',
    'bindEmailDesc': '綁定郵箱用於找回密碼和接收通知',
    'currentPassword': '當前密碼',
    'newEmail': '新郵箱',
    'bind': '綁定',
    'bindQQ': '綁定QQ',
    'bindQQDesc': '綁定QQ號用於快速登錄',
    'newQQ': 'QQ號',
    'logout': '退出登錄',
    'logoutConfirm': '確定要退出登錄嗎？',
    
    // 分享連結
    'sharingTitle': '分享連結',
    'createShareLink': '創建分享連結',
    'shareLinkTitle': '分享標題',
    'shareLinkUrl': '分享連結',
    'shareLinkDesc': '分享描述（可選）',
    'expiresDays': '有效期（天）',
    'permanent': '永久有效',
    'create': '創建',
    'cancel': '取消',
    'copy': '複製',
    'delete': '刪除',
    'title': '標題',
    'link': '連結',
    'accessCount': '訪問次數',
    'createTime': '創建時間',
    'expiresTime': '過期時間',
    'status': '狀態',
    'valid': '有效',
    'expired': '已過期',
    'noShareLinks': '暫無分享連結，點擊"創建分享連結"按鈕創建',
    
    // IP管理
    'ipManagementTitle': 'IP管理',
    'ipAddress': 'IP地址',
    'listType': '列表類型',
    'reason': '原因',
    'addTime': '添加時間',
    'actions': '操作',
    'addIP': '添加IP',
    'whitelist': '白名單',
    'blacklist': '黑名單',
    'all': '全部',
    'noIpRecords': '暫無IP記錄',
    
    // 消息提示
    'languageSaved': '語言偏好已保存',
    'themeSwitched': '主題已切換',
    'saveFailed': '保存失敗，請稍後重試',
    'avatarUpdated': '頭像已更新',
    'emailBindSuccess': '郵箱綁定成功',
    'qqBindSuccess': 'QQ綁定成功',
    'bindFailed': '綁定失敗',
    'shareLinkCreated': '分享連結創建成功！',
    'shareLinkCopied': '分享連結已複製到剪貼板',
    'shareLinkDeleted': '分享連結刪除成功',
    'ipAdded': 'IP添加成功',
    'ipDeleted': 'IP刪除成功',
    'deleteConfirm': '確定要刪除嗎？',
    'pleaseEnterPassword': '請先輸入當前密碼用於身份驗證',
    'pleaseEnterEmail': '請輸入要綁定的新郵箱',
    'pleaseEnterQQ': '請輸入要綁定的QQ號',
    'pleaseEnterTitle': '請輸入分享標題',
    'pleaseEnterUrl': '請輸入分享連結',
    'invalidUrl': '連結格式不正確，請輸入完整的URL（如：https://example.com）',
    'invalidEmail': '郵箱格式不正確，僅支持QQ郵箱或網易郵箱',
    'invalidQQ': 'QQ號需為5-12位數字',
    'invalidIP': 'IP地址格式不正確',
    'fileTooLarge': '頭像文件大小不能超過2MB'
  },
  
  'en-US': {
    // Sidebar
    'userCenter': 'User Center',
    'home': 'Back to Home',
    'profile': 'Profile',
    'settings': 'Settings',
    'security': 'Security',
    'sharing': 'Share Links',
    'ipManagement': 'IP Management',
    
    // Profile
    'profileTitle': 'Profile',
    'username': 'Username',
    'email': 'Email',
    'collegeId': 'College ID',
    'registerTime': 'Register Time',
    'qqNumber': 'QQ Number',
    
    // Settings
    'settingsTitle': 'Settings',
    'languagePreference': 'Language Preference',
    'languageDesc': 'Select interface display language',
    'themeSettings': 'Theme Settings',
    'themeDesc': 'Select interface theme',
    'avatarSettings': 'Avatar Settings',
    'avatarDesc': 'Upload avatar (max 2MB)',
    'selectAvatar': 'Select Avatar',
    
    // Security
    'securityTitle': 'Security',
    'bindEmail': 'Bind Email',
    'bindEmailDesc': 'Bind email for password recovery and notifications',
    'currentPassword': 'Current Password',
    'newEmail': 'New Email',
    'bind': 'Bind',
    'bindQQ': 'Bind QQ',
    'bindQQDesc': 'Bind QQ number for quick login',
    'newQQ': 'QQ Number',
    'logout': 'Logout',
    'logoutConfirm': 'Are you sure you want to logout?',
    
    // Share Links
    'sharingTitle': 'Share Links',
    'createShareLink': 'Create Share Link',
    'shareLinkTitle': 'Share Title',
    'shareLinkUrl': 'Share URL',
    'shareLinkDesc': 'Share Description (Optional)',
    'expiresDays': 'Expires (Days)',
    'permanent': 'Permanent',
    'create': 'Create',
    'cancel': 'Cancel',
    'copy': 'Copy',
    'delete': 'Delete',
    'title': 'Title',
    'link': 'Link',
    'accessCount': 'Access Count',
    'createTime': 'Create Time',
    'expiresTime': 'Expires Time',
    'status': 'Status',
    'valid': 'Valid',
    'expired': 'Expired',
    'noShareLinks': 'No share links, click "Create Share Link" to create',
    
    // IP Management
    'ipManagementTitle': 'IP Management',
    'ipAddress': 'IP Address',
    'listType': 'List Type',
    'reason': 'Reason',
    'addTime': 'Add Time',
    'actions': 'Actions',
    'addIP': 'Add IP',
    'whitelist': 'Whitelist',
    'blacklist': 'Blacklist',
    'all': 'All',
    'noIpRecords': 'No IP records',
    
    // Messages
    'languageSaved': 'Language preference saved',
    'themeSwitched': 'Theme switched',
    'saveFailed': 'Save failed, please try again',
    'avatarUpdated': 'Avatar updated',
    'emailBindSuccess': 'Email bound successfully',
    'qqBindSuccess': 'QQ bound successfully',
    'bindFailed': 'Bind failed',
    'shareLinkCreated': 'Share link created successfully!',
    'shareLinkCopied': 'Share link copied to clipboard',
    'shareLinkDeleted': 'Share link deleted successfully',
    'ipAdded': 'IP added successfully',
    'ipDeleted': 'IP deleted successfully',
    'deleteConfirm': 'Are you sure you want to delete?',
    'pleaseEnterPassword': 'Please enter current password for authentication',
    'pleaseEnterEmail': 'Please enter new email to bind',
    'pleaseEnterQQ': 'Please enter QQ number to bind',
    'pleaseEnterTitle': 'Please enter share title',
    'pleaseEnterUrl': 'Please enter share URL',
    'invalidUrl': 'Invalid URL format, please enter full URL (e.g., https://example.com)',
    'invalidEmail': 'Invalid email format, only QQ or NetEase email supported',
    'invalidQQ': 'QQ number must be 5-12 digits',
    'invalidIP': 'Invalid IP address format',
    'fileTooLarge': 'Avatar file size cannot exceed 2MB'
  }
};

// 翻译函数
function t(key, lang = 'zh-CN') {
  return translations[lang]?.[key] || translations['zh-CN'][key] || key;
}

// 应用翻译到页面
function applyTranslations(lang) {
  // 更新所有带data-i18n属性的元素
  $('[data-i18n]').each(function() {
    const key = $(this).data('i18n');
    const text = t(key, lang);
    
    // 如果是placeholder属性
    if ($(this).attr('placeholder-i18n')) {
      $(this).attr('placeholder', text);
    } else if ($(this).is('input, textarea, select')) {
      // 如果是表单元素，更新placeholder或value
      if ($(this).attr('placeholder')) {
        $(this).attr('placeholder', text);
      }
    } else {
      // 普通文本内容
      $(this).text(text);
    }
  });
  
  // 更新HTML lang属性
  $('html').attr('lang', lang);
  document.documentElement.lang = lang;
}

// 导出供其他文件使用
if (typeof window !== 'undefined') {
  window.i18n = { t, applyTranslations, translations };
}

