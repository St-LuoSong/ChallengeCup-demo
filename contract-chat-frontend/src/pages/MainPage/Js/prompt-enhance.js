// 提示词增强模块：将用户输入与场景模板、参数进行拼接
function promptEnhance() {
  function getUiState() {
    const scenario = (document.getElementById('pe-scenario') || {}).value || (window.ChatConfig?.promptEnhance?.defaults?.scenario);
    const answerStyle = (document.getElementById('pe-style') || {}).value || (window.ChatConfig?.promptEnhance?.defaults?.answerStyle);
    const citeLaws = (document.getElementById('pe-cite') || {}).checked;
    const reasoning = (document.getElementById('pe-reasoning') || {}).value || (window.ChatConfig?.promptEnhance?.defaults?.reasoning);
    const docType = (document.getElementById('pe-docType') || {}).value || (window.ChatConfig?.promptEnhance?.defaults?.docType);
    return { scenario, answerStyle, citeLaws, reasoning, docType };
  }

  function fillTemplate(tpl, data) {
    return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (data[k] ?? ''));
  }

  function buildEnhancedPrompt(userText, overrides) {
    const cfg = window.ChatConfig?.promptEnhance || {};
    const tplMap = cfg.templates || {};
    const defaults = cfg.defaults || {};
    const ui = getUiState();
    const state = Object.assign({}, defaults, ui, overrides || {});

    const tplKey = state.scenario in tplMap ? state.scenario : 'consult';
    const base = tplMap[tplKey] || '{{question}}';

    const header = `【回答风格】${state.answerStyle}\n【引用法条】${state.citeLaws ? '需要' : '可选'}\n【推理严谨度】${state.reasoning}`;
    const data = { question: userText, docType: state.docType };
    const body = fillTemplate(base, data);

    return header + '\n\n' + body;
  }

  window.buildEnhancedPrompt = buildEnhancedPrompt;
}


