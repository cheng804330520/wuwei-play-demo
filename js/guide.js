// =====================================================================
// V7.4 · 全站公共首操冻时与流式引导条（V4-03 + V4-04）
// - 引导条位于主白卡顶部独立流式占位，绝不压住状态栏或棋盘
// - 进局默认冻结计时，直到玩家首次触碰棋盘即刻解冻并淡出引导条
// =====================================================================

const GuideSystem = (() => {
  let boundBoardEl = null;
  let onFirstInteract = null;

  function clearFloatingHint() {
    if (boundBoardEl && onFirstInteract) {
      boundBoardEl.removeEventListener('pointerdown', onFirstInteract, true);
      boundBoardEl = null;
      onFirstInteract = null;
    }
    if (GameClock.hasReason('firstguide')) {
      GameClock.resume('firstguide');
    }
    const el = document.getElementById('firstPlayGesture');
    if (el) {
      el.style.display = 'none';
      el.textContent = '';
    }
  }

  function showFirstTimeGesture(tagKey) {
    clearFloatingHint();
    const meta = TAG_MAP[tagKey];
    if (!meta) return;

    const el = document.getElementById('firstPlayGesture');
    // 纯演示开场类游戏（警察抓小偷/抓地鼠/定位骰子/倒序复述/图鉴问答）自带看图/演示阶段，不阻塞演示
    const autoDemoFrameworks = new Set(['memory_grid', 'shell_game', 'reverse_span', 'tujian_quiz']);
    if (autoDemoFrameworks.has(meta.frameworkId)) {
      if (el) {
        el.textContent = meta.gestureText || '👆 看清演示后在盘面作答';
        el.style.display = 'inline-flex';
      }
      return;
    }

    // V4-04：全站交互类玩法进局默认冻结计时，首次有效点击棋盘瞬间解除并开始走表
    if (el) {
      el.textContent = `${meta.gestureText || '👆 点击盘面开始'} · 首次点击开始计时`;
      el.style.display = 'inline-flex';
    }
    GameClock.pause('firstguide');
    const board = document.getElementById('playBoardShell');
    if (board) {
      boundBoardEl = board;
      onFirstInteract = () => {
        clearFloatingHint();
      };
      board.addEventListener('pointerdown', onFirstInteract, true);
    }
  }

  return {
    clearFloatingHint,
    showFirstTimeGesture,
    shouldShowFirstTime() { return false; },
    open(tagKey, opts = {}) {
      showFirstTimeGesture(tagKey);
      if (typeof opts.onFinish === 'function') opts.onFinish();
    }
  };
})();
