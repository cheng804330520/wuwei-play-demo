// =====================================================================
// V7.0 A套粘土拟态 · 首局 1.2 秒非阻断手势浮层指引（第 8 节：可点穿、零弹窗、不阻断计时）
// =====================================================================

const GuideSystem = (() => {
  let hideTimer = null;

  function clearFloatingHint() {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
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
    // 强制重触发 1.2s 动画
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';

    const durMs = document.body.classList.contains('reduce-motion') ? 650 : 1220;
    hideTimer = window.setTimeout(() => {
      if (el) el.style.display = 'none';
      hideTimer = null;
    }, durMs);
  }

  return {
    clearFloatingHint,
    showFirstTimeGesture,
    // 兼容旧接口名称：始终走非阻断轻浮层，绝不弹出任何开局确认弹窗
    shouldShowFirstTime(tagKey) {
      return !ensureTagSave(tagKey).guideDone;
    },
    open(tagKey, opts = {}) {
      showFirstTimeGesture(tagKey, true);
      if (typeof opts.onFinish === 'function') opts.onFinish();
    }
  };
})();
