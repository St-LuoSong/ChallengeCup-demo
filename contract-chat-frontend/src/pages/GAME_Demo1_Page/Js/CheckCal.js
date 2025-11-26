// 当前显示的日历月份（用于切换）
let currentDisplayMonth = new Date().getMonth();
let currentDisplayYear = new Date().getFullYear();

/**
 * 初始化签到功能
 */
function initCheckIn() {
    // 注意：checkinBtn 现在用于好友列表功能，在 bindBottomMenuEvents() 中绑定
    // 不再在此处绑定，避免冲突
    const checkinSubmitBtn = document.getElementById('checkinSubmitBtn');

    if (checkinSubmitBtn) {
        checkinSubmitBtn.addEventListener('click', () => {
            performCheckIn();
        });
    }

    // 绑定月份切换按钮（移除旧的事件监听器，避免重复绑定）
    const prevMonthBtn = document.getElementById('prevMonthBtn');
    const nextMonthBtn = document.getElementById('nextMonthBtn');
    
    // 移除旧的事件监听器（通过克隆节点）
    if (prevMonthBtn) {
        const newPrevBtn = prevMonthBtn.cloneNode(true);
        prevMonthBtn.parentNode.replaceChild(newPrevBtn, prevMonthBtn);
    }
    if (nextMonthBtn) {
        const newNextBtn = nextMonthBtn.cloneNode(true);
        nextMonthBtn.parentNode.replaceChild(newNextBtn, nextMonthBtn);
    }
    
    // 重新获取按钮元素
    const freshPrevBtn = document.getElementById('prevMonthBtn');
    const freshNextBtn = document.getElementById('nextMonthBtn');
    
    if (freshPrevBtn) {
        freshPrevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            // 上一个月（月份数值减小）
            currentDisplayMonth = currentDisplayMonth - 1;
            if (currentDisplayMonth < 0) {
                currentDisplayMonth = 11;
                currentDisplayYear = currentDisplayYear - 1;
            }
            console.log('切换到上一个月:', currentDisplayYear, currentDisplayMonth + 1);
            renderCheckInCalendar();
        });
    }
    
    if (freshNextBtn) {
        freshNextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            // 下一个月（月份数值增加）
            currentDisplayMonth = currentDisplayMonth + 1;
            if (currentDisplayMonth > 11) {
                currentDisplayMonth = 0;
                currentDisplayYear = currentDisplayYear + 1;
            }
            console.log('切换到下一个月:', currentDisplayYear, currentDisplayMonth + 1);
            renderCheckInCalendar();
        });
    }

    // 初始化显示当前月份
    const today = new Date();
    currentDisplayMonth = today.getMonth();
    currentDisplayYear = today.getFullYear();
    
    renderCheckInCalendar();
}

/**
 * 显示签到模态框
 */
function showCheckInModal() {
    const modalEl = document.getElementById('checkInModal');
    if (!modalEl) return;

    // 先移除可能残留的backdrop
    const existingBackdrop = document.querySelector('.modal-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }

    const modal = new bootstrap.Modal(modalEl, {
        backdrop: true,
        keyboard: true
    });

    // 监听关闭事件，确保正确清理
    modalEl.addEventListener('hidden.bs.modal', function cleanup() {
        const backdrop = document.querySelector('.modal-backdrop');
        if (backdrop) {
            backdrop.remove();
        }
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
        modalEl.removeEventListener('hidden.bs.modal', cleanup);
    }, { once: true });

    // 重置显示月份为当前月份
    const todayDate = new Date();
    currentDisplayMonth = todayDate.getMonth();
    currentDisplayYear = todayDate.getFullYear();
    
    modal.show();
    renderCheckInCalendar();
}

/**
 * 判断是否为闰年
 */
function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * 获取某年某月的天数
 */
function getDaysInMonth(year, month) {
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month === 1 && isLeapYear(year)) {
        return 29; // 闰年2月
    }
    return daysInMonth[month];
}

/**
 * 获取农历日期（简化版，使用数字表示）
 * 这里使用简化版本，实际可以使用农历转换库
 */
function getLunarDate(year, month, day) {
    // 简化版本：使用简单的数字表示（实际应该使用农历转换）
    // 这里返回一个占位符，可以根据需要接入真实的农历转换API
    const lunarDays = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
                       '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
                       '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
    
    // 简化处理：返回一个简单的占位符
    // 实际项目中应该使用农历转换库，如 lunar-javascript
    const dayIndex = (day - 1) % 30;
    return lunarDays[dayIndex] || '';
}

/**
 * 获取节气或节日（简化版）
 */
function getSolarTermOrFestival(year, month, day) {
    // 简化版本，返回一些常见的节气
    const dateStr = `${month + 1}-${day}`;
    const festivals = {
        '1-1': '元旦',
        '2-14': '情人节',
        '3-8': '妇女节',
        '4-5': '清明',
        '5-1': '劳动节',
        '6-1': '儿童节',
        '9-10': '教师节',
        '10-1': '国庆',
        '11-7': '立冬',
        '11-22': '小雪',
        '12-7': '大雪',
        '12-22': '冬至'
    };
    
    // 重阳节（农历九月初九，这里简化处理）
    if (month === 9 && day === 29) {
        return '重阳节';
    }
    
    return festivals[dateStr] || '';
}

/**
 * 渲染签到日历（单月显示，类似图片样式）
 */
function renderCheckInCalendar() {
    const calendarContainer = document.getElementById('checkinCalendar');
    const monthTitleEl = document.getElementById('calendarMonthTitle');
    if (!calendarContainer) return;

    // 使用用户数据管理函数获取签到数据（已实现数据独立性）
    const checkInData = typeof getUserCheckInData === 'function' ? getUserCheckInData() : JSON.parse(localStorage.getItem('gameCheckIn') || '{}');
    const today = new Date();
    const currentDate = today.getDate();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    const todayStr = today.toISOString().split('T')[0];

    // 更新月份标题
    // 确保 currentDisplayMonth 是有效的数值（0-11）
    if (isNaN(currentDisplayMonth) || currentDisplayMonth < 0 || currentDisplayMonth > 11) {
        const today = new Date();
        currentDisplayMonth = today.getMonth();
        currentDisplayYear = today.getFullYear();
    }
    
    const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    if (monthTitleEl) {
        monthTitleEl.textContent = `${currentDisplayYear}年${monthNames[currentDisplayMonth]}`;
    }
    
    console.log('渲染日历 - 年份:', currentDisplayYear, '月份索引:', currentDisplayMonth, '月份名称:', monthNames[currentDisplayMonth]);

    // 计算连续签到天数
    let streak = 0;
    let lastCheckInDate = checkInData.lastCheckInDate;
    const isTodayChecked = checkInData.dates && checkInData.dates.includes(todayStr);

    if (lastCheckInDate) {
        const lastDate = new Date(lastCheckInDate);
        const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));

        if (daysDiff === 0) {
            streak = checkInData.streak || 1;
        } else if (daysDiff === 1) {
            streak = checkInData.streak || 0;
        } else {
            streak = 0;
        }
    }

    const streakEl = document.getElementById('checkinStreak');
    if (streakEl) streakEl.textContent = isTodayChecked ? streak : streak;

    // 计算今日奖励
    let todayReward;
    if (isTodayChecked) {
        todayReward = Math.min(10 + ((streak - 1) * 5), 40);
    } else {
        todayReward = Math.min(10 + (streak * 5), 40);
    }
    const rewardEl = document.getElementById('todayReward');
    if (rewardEl) rewardEl.textContent = todayReward;

    // 清空容器
    calendarContainer.innerHTML = '';
    
    // 星期标题（从周一开始）
    const weekHeader = document.createElement('div');
    weekHeader.className = 'checkin-week-header';
    const weekDays = ['一', '二', '三', '四', '五', '六', '日'];
    weekDays.forEach(day => {
        const dayHeader = document.createElement('div');
        dayHeader.className = 'checkin-week-day';
        dayHeader.textContent = day;
        weekHeader.appendChild(dayHeader);
    });
    calendarContainer.appendChild(weekHeader);

    // 日期网格
    const daysGrid = document.createElement('div');
    daysGrid.className = 'checkin-days-grid';
    
    const daysInMonth = getDaysInMonth(currentDisplayYear, currentDisplayMonth);
    // 获取本月第一天是星期几（0=周日，1=周一...）
    const firstDay = new Date(currentDisplayYear, currentDisplayMonth, 1).getDay();
    // 转换为从周一开始的索引（周一=0，周二=1...）
    const firstDayIndex = firstDay === 0 ? 6 : firstDay - 1;

    // 获取上个月的最后几天
    let prevMonth = currentDisplayMonth - 1;
    let prevYear = currentDisplayYear;
    if (prevMonth < 0) {
        prevMonth = 11;
        prevYear--;
    }
    const prevMonthDays = getDaysInMonth(prevYear, prevMonth);
    for (let i = firstDayIndex - 1; i >= 0; i--) {
        const day = prevMonthDays - i;
        const dayElement = document.createElement('div');
        dayElement.className = 'checkin-day other-month';
        const lunarText = getLunarDate(prevYear, prevMonth, day);
        dayElement.innerHTML = `
            <div class="checkin-day-number">${day}</div>
            <div class="checkin-day-lunar">${lunarText}</div>
        `;
        daysGrid.appendChild(dayElement);
    }

    // 生成本月日期
    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'checkin-day';

        const dateStr = `${currentDisplayYear}-${String(currentDisplayMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dateObj = new Date(currentDisplayYear, currentDisplayMonth, day);
        const todayObj = new Date(currentYear, currentMonth, currentDate);

        // 判断是否是今天
        const isToday = currentDisplayYear === currentYear && 
                       currentDisplayMonth === currentMonth && 
                       day === currentDate;

        // 获取农历或节气
        const lunarText = getLunarDate(currentDisplayYear, currentDisplayMonth, day);
        const festivalText = getSolarTermOrFestival(currentDisplayYear, currentDisplayMonth, day);
        const bottomText = festivalText || lunarText;

        if (isToday) {
            dayElement.classList.add('today');
        }

        // 检查是否已签到
        if (checkInData.dates && checkInData.dates.includes(dateStr)) {
            dayElement.classList.add('checked');
        } else if (dateObj < todayObj) {
            dayElement.classList.add('missed');
        } else if (dateObj > todayObj) {
            dayElement.classList.add('future');
        }

        dayElement.innerHTML = `
            <div class="checkin-day-number">${day}</div>
            <div class="checkin-day-lunar">${bottomText}</div>
        `;

        daysGrid.appendChild(dayElement);
    }

    // 获取下个月的前几天（补齐到完整的一周）
    const totalCells = daysGrid.children.length;
    const remainingCells = 42 - totalCells; // 6行 x 7天 = 42格
    let nextMonth = currentDisplayMonth + 1;
    let nextYear = currentDisplayYear;
    if (nextMonth > 11) {
        nextMonth = 0;
        nextYear++;
    }
    for (let day = 1; day <= remainingCells && day <= 7; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'checkin-day other-month';
        const lunarText = getLunarDate(nextYear, nextMonth, day);
        dayElement.innerHTML = `
            <div class="checkin-day-number">${day}</div>
            <div class="checkin-day-lunar">${lunarText}</div>
        `;
        daysGrid.appendChild(dayElement);
    }

    calendarContainer.appendChild(daysGrid);
}

/**
 * 执行签到
 */
function performCheckIn() {
    // 使用用户数据管理函数获取签到数据（已实现数据独立性）
    const checkInData = typeof getUserCheckInData === 'function' ? getUserCheckInData() : JSON.parse(localStorage.getItem('gameCheckIn') || '{}');
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const checkinSubmitBtn = document.getElementById('checkinSubmitBtn');

    // 检查今天是否已签到
    if (checkInData.dates && checkInData.dates.includes(todayStr)) {
        // 重复签到：按钮变红加震动效果
        if (checkinSubmitBtn) {
            checkinSubmitBtn.classList.add('checkin-btn-error');
            checkinSubmitBtn.classList.add('shake-animation');
            checkinSubmitBtn.disabled = true;
            
            // 震动效果
            setTimeout(() => {
                checkinSubmitBtn.classList.remove('shake-animation');
                checkinSubmitBtn.disabled = false;
            }, 1000);
            
            // 2秒后恢复原色
            setTimeout(() => {
                checkinSubmitBtn.classList.remove('checkin-btn-error');
            }, 2000);
        }
        return;
    }

    // 计算连续签到
    let streak = 0;
    if (checkInData.lastCheckInDate) {
        const lastDate = new Date(checkInData.lastCheckInDate);
        const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));

        if (daysDiff === 1) {
            streak = (checkInData.streak || 0) + 1;
        } else {
            streak = 1;
        }
    } else {
        streak = 1;
    }

    // 计算奖励（最多7天递增，之后保持40）
    const reward = Math.min(10 + ((streak - 1) * 5), 40);

    // 保存签到数据（使用用户数据管理函数，已实现数据独立性）
    if (!checkInData.dates) checkInData.dates = [];
    checkInData.dates.push(todayStr);
    checkInData.lastCheckInDate = todayStr;
    checkInData.streak = streak;
    if (typeof setUserCheckInData === 'function') {
        setUserCheckInData(checkInData);
    } else {
        localStorage.setItem('gameCheckIn', JSON.stringify(checkInData));
    }

    // 增加金币
    const userData = JSON.parse(localStorage.getItem('userGameData') || '{}');
    const goldCount = (userData.goldCount || 0) + reward;
    userData.goldCount = goldCount;
    localStorage.setItem('userGameData', JSON.stringify(userData));
    saveUserGameData(goldCount, userData.stamina);

    // 正确签到：按钮变绿
    if (checkinSubmitBtn) {
        checkinSubmitBtn.classList.add('checkin-btn-success');
        checkinSubmitBtn.disabled = true;
        
        // 触发金币流动特效
        createGoldFlowAnimation(reward);
        
        // 1秒后恢复按钮状态
        setTimeout(() => {
            checkinSubmitBtn.classList.remove('checkin-btn-success');
            checkinSubmitBtn.disabled = false;
        }, 1000);
    }

    // 显示签到成功提示（居中弹窗）
    showCheckInSuccessToast(reward, streak);

    // 刷新日历（显示当前月份）
    const todayDate = new Date();
    currentDisplayMonth = todayDate.getMonth();
    currentDisplayYear = todayDate.getFullYear();
    renderCheckInCalendar();
}

/**
 * 创建金币流动特效
 */
function createGoldFlowAnimation(goldAmount) {
    const goldCoinImage = '/src/pages/GAME_Demo1_Page/Utilities/goldcoin.png';
    const container = document.body;
    const animationDuration = 2000; // 动画持续时间（毫秒）
    const goldCount = Math.min(Math.ceil(goldAmount / 5), 20); // 金币数量，最多20个
    
    for (let i = 0; i < goldCount; i++) {
        const gold = document.createElement('img');
        gold.src = goldCoinImage;
        gold.className = 'flowing-gold';
        gold.style.width = '40px';
        gold.style.height = '40px';
        gold.style.position = 'fixed';
        gold.style.zIndex = '10001';
        gold.style.pointerEvents = 'none';
        
        // 随机起始位置（左侧）
        const startY = Math.random() * window.innerHeight;
        const startX = -50;
        
        // 随机结束位置（右侧）
        const endY = Math.random() * window.innerHeight;
        const endX = window.innerWidth + 50;
        
        // 随机动画延迟
        const delay = Math.random() * 300;
        
        // 随机动画曲线
        const curveY = Math.random() * 200 - 100; // -100 到 100 的随机值
        
        gold.style.left = startX + 'px';
        gold.style.top = startY + 'px';
        gold.style.opacity = '0';
        
        container.appendChild(gold);
        
        // 使用 requestAnimationFrame 实现流畅动画
        setTimeout(() => {
            gold.style.transition = 'none';
            gold.style.opacity = '1';
            gold.style.transform = 'rotate(0deg) scale(1)';
            
            // 使用动画帧
            let startTime = null;
            const animate = (currentTime) => {
                if (!startTime) startTime = currentTime;
                const progress = Math.min((currentTime - startTime) / animationDuration, 1);
                
                // 使用缓动函数
                const easeOutCubic = 1 - Math.pow(1 - progress, 3);
                
                // 计算当前位置
                const currentX = startX + (endX - startX) * easeOutCubic;
                const currentY = startY + (endY - startY + curveY * Math.sin(progress * Math.PI)) * easeOutCubic;
                const rotation = progress * 720; // 旋转720度
                const scale = 1 + Math.sin(progress * Math.PI) * 0.3; // 缩放效果
                
                gold.style.left = currentX + 'px';
                gold.style.top = currentY + 'px';
                gold.style.transform = `rotate(${rotation}deg) scale(${scale})`;
                
                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    gold.style.opacity = '0';
                    setTimeout(() => {
                        if (gold.parentNode) {
                            gold.parentNode.removeChild(gold);
                        }
                    }, 300);
                }
            };
            
            requestAnimationFrame(animate);
        }, delay);
    }
}

/**
 * 显示签到成功提示（居中弹窗）
 */
function showCheckInSuccessToast(reward, streak) {
    // 移除旧的提示（如果存在）
    const oldToast = document.getElementById('checkInSuccessToast');
    if (oldToast) {
        oldToast.remove();
    }

    // 创建提示弹窗
    const toast = document.createElement('div');
    toast.id = 'checkInSuccessToast';
    toast.className = 'checkin-success-toast';
    
    toast.innerHTML = `
        <div class="checkin-success-content">
            <div class="checkin-success-icon">✓</div>
            <h4 class="checkin-success-title">签到成功！</h4>
            <p class="checkin-success-text">获得 <span class="reward-highlight">${reward}</span> 金币</p>
            <p class="checkin-success-text">连续签到 <span class="streak-highlight">${streak}</span> 天</p>
            <button class="btn btn-primary mt-3" id="closeCheckInToastBtn">确定</button>
        </div>
    `;

    document.body.appendChild(toast);

    // 添加显示动画
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    // 绑定关闭按钮
    const closeBtn = document.getElementById('closeCheckInToastBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            closeCheckInToast();
        });
    }

    // 点击遮罩层关闭
    toast.addEventListener('click', (e) => {
        if (e.target === toast) {
            closeCheckInToast();
        }
    });

    // 3秒后自动关闭
    setTimeout(() => {
        closeCheckInToast();
    }, 3000);
}

/**
 * 关闭签到成功提示
 */
function closeCheckInToast() {
    const toast = document.getElementById('checkInSuccessToast');
    if (toast) {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove();
        }, 300);
    }
}