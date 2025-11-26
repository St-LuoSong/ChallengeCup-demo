/**
 * 加载被测试的模块
 * 在测试环境中加载 MainMenu.js �?MainLeagle.js
 */

const fs = require('fs');
const path = require('path');

// 加载 MainMenu.js
const mainMenuPath = path.join(__dirname, '../Page/GAME_Demo1_Page/Js/MainMenu.js');
if (fs.existsSync(mainMenuPath)) {
  // 设置测试模式
  global.window = global.window || {};
  global.window.__TEST_MODE__ = true;
  
  // 读取并执行文�?
  const mainMenuCode = fs.readFileSync(mainMenuPath, 'utf8');
  // 在全局作用域执行（模拟浏览器环境）
  eval(mainMenuCode);
}

// 加载 MainLeagle.js（如果需要）
const mainLeaglePath = path.join(__dirname, '../Page/GAME_Demo1_Page/Js/MainLeagle.js');
if (fs.existsSync(mainLeaglePath)) {
  const mainLeagleCode = fs.readFileSync(mainLeaglePath, 'utf8');
  eval(mainLeagleCode);
}

