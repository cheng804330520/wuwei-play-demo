// =====================================================================
// V7.0 A套粘土拟态 · 首局非阻断手势浮层指引（BUG-01：锚定顶部安全区 + 首操作前冻结倒计时）
// =====================================================================

const GuideSystem = (() => {
  let hideTimer = null;
  let boundBoardEl = null;
  let onFirstInteract = null;

  function clearFloatingHint() {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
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

  function showFirstTimeGesture(tagKey, forceShow = false) {
    clearFloatingHint();
    const meta = TAG_MAP[tagKey];
    if (!meta) return;
    const rec = ensureTagSave(tagKey);
    if (!forceShow && rec.guideDone) return;

    rec.guideDone = true;
    persistSave();

    const el = document.getElementById('firstPlayGesture');
    if (!el) return;
    el.textContent = meta.gestureText || '👆 直接在盘面点击作答';
    el.style.display = 'inline-flex';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';

    // BUG-01：首局引导态默认冻结倒计时，玩家完成首次有效点击后立即解除并淡出气泡
    const shouldFreeze = !['memory_grid', 'shell_game', 'reverse_span'].includes(meta.frameworkId);
    if (shouldFreeze) {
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

    const durMs = document.body.classList.contains('reduce-motion') ? 1000 : 2200;
    hideTimer = window.setTimeout(() => {
      clearFloatingHint();
    }, durMs);
  }

  return {
    clearFloatingHint,
    showFirstTimeGesture,
    shouldShowFirstTime(tagKey) {
      return !ensureTagSave(tagKey).guideDone;
    },
    open(tagKey, opts = {}) {
      showFirstTimeGesture(tagKey, true);
      if (typeof opts.onFinish === 'function') opts.onFinish();
    }
  };
})();
