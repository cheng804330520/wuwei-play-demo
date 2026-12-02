// =====================================================================
// V7.6 · 局前轻引导确认卡（V6-01：彻底删除局内消失式顶部提示条，保证局内零像素偏移）
// - 每款游戏首次进入时，底层棋盘以最终位置渲染好并冻结计时，正中叠加 Clay 确认卡
// - 点击「我知道了，开始挑战 →」后淡出确认卡并恢复计时，首下点击 100% 有效命中
// - 老玩家直接跳过确认卡开局；随时可点顶栏「?」重新唤出复看（自动暂停计时）
// =====================================================================

const GuideSystem = (() => {
  let active = false;

  function clearFloatingHint() {
    active = false;
    const mask = document.getElementById('boardPreGuideMask');
    if (mask) mask.classList.remove('show');
    if (GameClock.hasReason('preguide')) {
      GameClock.resume('preguide');
    }
  }

  function showPreGuide(tagKey, forceShow = false) {
    const meta = TAG_MAP[tagKey];
    if (!meta) return;
    const rec = ensureTagSave(tagKey);
    if (!forceShow && rec.guideDone) return;

    const mask = document.getElementById('boardPreGuideMask');
    if (!mask) return;
    const fw = FW_MAP[meta.frameworkId];
    const titleEl = document.getElementById('preGuideTitle');
    const descEl = document.getElementById('preGuideDesc');
    const tipEl = document.getElementById('preGuideTip');
    if (titleEl) titleEl.textContent = `${fw ? fw.icon + ' ' : ''}${meta.shortTitle || meta.name}`;
    if (descEl) descEl.textContent = meta.goalText || '看清规则直接作答！';
    if (tipEl) tipEl.textContent = meta.gestureText || '👆 直接点击盘面作答';

    active = true;
    GameClock.pause('preguide');
    mask.classList.add('show');
  }

  function confirmStart() {
    SoundEngine.click();
    if (typeof currentTagKey === 'string' && TAG_MAP[currentTagKey]) {
      const rec = ensureTagSave(currentTagKey);
      rec.guideDone = true;
      persistSave();
    }
    clearFloatingHint();
  }

  return {
    clearFloatingHint,
    showFirstTimeGesture: (tagKey) => showPreGuide(tagKey, false),
    open: (tagKey) => showPreGuide(tagKey, true),
    confirmStart,
    isActive: () => active
  };
})();
