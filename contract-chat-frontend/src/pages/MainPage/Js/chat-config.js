// 聊天界面配置文件
// 您可以通过修改这些配置来自定义聊天界面的外观和行为

const ChatConfig = {
    // 聊天区域高度设置
    // 可以使用以下格式：
    // - 固定像素值：'500px'
    // - 视口高度百分比：'60vh'
    // - 计算值：'calc(100vh - 200px)'
    chatHeight: 'calc(100vh - 180px)', // 默认高度
    
    // 预设高度选项（可选择使用）
    heightPresets: {
        small: 'calc(100vh - 250px)',    // 小尺寸
        medium: 'calc(100vh - 180px)',   // 中等尺寸（默认）
        large: 'calc(100vh - 120px)',    // 大尺寸
        fullscreen: 'calc(100vh - 80px)' // 接近全屏
    },
    
    // 其他可配置选项
    options: {
        // 滚动条触发区域宽度（像素）
        scrollbarTriggerWidth: 20,
        
        // 消息最大宽度百分比
        messageMaxWidth: 70,
        
        // 头像尺寸（像素）
        avatarSize: 40,
        
        // 消息间距（像素）
        messageSpacing: 15
    },

    // 头像配置（可自定义为任意可访问的图片URL）
    avatars: {
        user: '/src/pages/MainPage/Utilities/Images/user.png',
        ai: '/src/pages/MainPage/Utilities/Images/AI.png'
    },

    // 提示词增强：司法场景模板与默认参数
    promptEnhance: {
        templates: {
            consult: `你是一名专业法律顾问，请基于中国现行法律进行解答。
- 输出要求：
  1) 直接结论在前；
  2) 关键法律依据（标注法条名称与条号）；
  3) 注意事项与风险点；
  4) 如需，给出后续行动建议。
用户问题：{{question}}`,
            case_analysis: `你是一名资深法律分析师，请对下述事实进行法律分析。
- 输出结构：
  I. 争议焦点
  II. 适用法条（名称+条号）
  III. 论证过程（逐步推理）
  IV. 结论与风险
事实材料：{{question}}`,
            drafting: `你是一名法律文书写作专家，请按给定类型撰写规范法律文书草稿。
- 要求：格式规范、引用法条准确、措辞严谨。
- 文书类型：{{docType}}
- 关键信息：{{question}}`
        },
        defaults: {
            scenario: 'consult',
            answerStyle: '正式/严谨',
            citeLaws: true,
            reasoning: '充分',
            docType: '起诉状'
        }
    }
};

// 应用聊天高度设置
function applyChatHeight(height = ChatConfig.chatHeight) {
    document.documentElement.style.setProperty('--chat-height', height);
    console.log(`聊天区域高度已设置为: ${height}`);
}

// 应用预设高度
function applyHeightPreset(presetName) {
    if (ChatConfig.heightPresets[presetName]) {
        applyChatHeight(ChatConfig.heightPresets[presetName]);
        console.log(`已应用预设高度: ${presetName}`);
    } else {
        console.error(`预设高度 "${presetName}" 不存在`);
    }
}

// 页面加载时应用默认配置
document.addEventListener('DOMContentLoaded', function() {
    applyChatHeight();
});

// 导出配置对象和函数，供其他脚本使用
window.ChatConfig = ChatConfig;
window.applyChatHeight = applyChatHeight;
window.applyHeightPreset = applyHeightPreset;

// 对外暴露设置头像的方法（可在控制台或其他脚本中调用）
window.setUserAvatar = function(url) {
    if (typeof url === 'string' && url.trim()) {
        ChatConfig.avatars.user = url.trim();
        console.log('用户头像已更新为:', ChatConfig.avatars.user);
    }
}
window.setAiAvatar = function(url) {
    if (typeof url === 'string' && url.trim()) {
        ChatConfig.avatars.ai = url.trim();
        console.log('AI头像已更新为:', ChatConfig.avatars.ai);
    }
}

// 使用示例：
// 1. 设置自定义高度：applyChatHeight('500px');
// 2. 使用预设高度：applyHeightPreset('large');
// 3. 在控制台中实时调整：applyChatHeight('calc(100vh - 100px)');
applyChatHeight('calc(100vh - 80px)');