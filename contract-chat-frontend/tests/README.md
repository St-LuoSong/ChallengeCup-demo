# 测试指南

## 安装依赖

```bash
cd contract-chat-frontend
npm install
```

## 运行测试

```bash
# 运行所有测试
npm test

# 监听模式（自动运行）
npm run test:watch

# 生成覆盖率报告
npm run test:coverage
```

## 测试结构

```
tests/
├── setup.js              # 测试环境配置
├── unit/                 # 单元测试
│   └── MainMenu.test.js  # 主菜单功能测试
└── integration/          # 集成测试
    ├── Store.test.js     # 商店功能测试
    └── UserData.test.js  # 用户数据测试
```

## 编写测试

### 单元测试示例

```javascript
describe('功能模块', () => {
  beforeEach(() => {
    // 每个测试前的设置
  });

  test('测试用例描述', () => {
    // 测试代码
    expect(actual).toBe(expected);
  });
});
```

### Mock 使用

```javascript
// Mock localStorage
localStorage.getItem.mockReturnValue('value');

// Mock fetch
fetch.mockResolvedValue({ json: () => ({ data: 'value' }) });

// Mock 函数
window.someFunction = jest.fn();
```

## 注意事项

1. **函数暴露**：需要将被测试的函数暴露到 `window` 对象，或使用模块系统
2. **DOM 模拟**：使用 jsdom 环境模拟 DOM 操作
3. **异步测试**：使用 `async/await` 或 `Promise` 处理异步操作
4. **Mock 清理**：每个测试后清理 mock，避免测试间相互影响

## 覆盖率目标

- 语句覆盖率：> 80%
- 分支覆盖率：> 75%
- 函数覆盖率：> 80%

