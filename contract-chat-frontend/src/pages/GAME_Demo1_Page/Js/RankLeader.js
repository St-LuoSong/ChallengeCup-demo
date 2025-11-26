
/**
 * 初始化排行榜
 */
function initLeaderboard() {
    const rankingBtn = document.getElementById('rankingBtn');

    if (rankingBtn) {
        rankingBtn.addEventListener('click', () => {
            showLeaderboardModal();
        });
    }
}

/**
 * 显示排行榜模态框
 */
function showLeaderboardModal() {
    const modalEl = document.getElementById('leaderboardModal');
    if (!modalEl) return;

    // 先移除可能残留的backdrop
    const existingBackdrop = document.querySelector('.modal-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }

    // TODO: 从服务器加载排行榜数据
    renderLeaderboard();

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

    modal.show();
}

/**
 * 渲染排行榜
 */
function renderLeaderboard() {
    // TODO: 实际数据从服务器获取
    const scoreList = document.getElementById('scoreLeaderboard');
    const levelList = document.getElementById('levelLeaderboard');

    if (scoreList) {
        scoreList.innerHTML = '<div class="text-center text-muted py-5">暂无排行榜数据，待多端测试后完善</div>';
    }

    if (levelList) {
        levelList.innerHTML = '<div class="text-center text-muted py-5">暂无排行榜数据，待多端测试后完善</div>';
    }
}
/**
 * 初始化排行榜
 */
function initLeaderboard() {
    const rankingBtn = document.getElementById('rankingBtn');

    if (rankingBtn) {
        rankingBtn.addEventListener('click', () => {
            showLeaderboardModal();
        });
    }
}

/**
 * 显示排行榜模态框
 */
function showLeaderboardModal() {
    const modalEl = document.getElementById('leaderboardModal');
    if (!modalEl) return;

    // 先移除可能残留的backdrop
    const existingBackdrop = document.querySelector('.modal-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }

    // TODO: 从服务器加载排行榜数据
    renderLeaderboard();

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

    modal.show();
}

/**
 * 渲染排行榜
 */
function renderLeaderboard() {
    // TODO: 实际数据从服务器获取
    const scoreList = document.getElementById('scoreLeaderboard');
    const levelList = document.getElementById('levelLeaderboard');

    if (scoreList) {
        scoreList.innerHTML = '<div class="text-center text-muted py-5">暂无排行榜数据，待多端测试后完善</div>';
    }

    if (levelList) {
        levelList.innerHTML = '<div class="text-center text-muted py-5">暂无排行榜数据，待多端测试后完善</div>';
    }
}