// =====================================================================
// V7.0 A套粘土拟态 (Claymorphism) 界面与状态流转总控
// 严格执行 11 页规范：
// - 全局 10 基础令牌 + 5 固定维度色（注意力->记忆力->反应力->抑制力->灵活性）
// - 零开局确认弹窗：首页点「开始测评 →」或选关点「开始游戏 →」直接进局开跑
// - 首页三态（未测大卡 + 预告条 / 中途续测卡 / 已测横卡 + 五维雷达缩略卡）
// - 游戏内四段框架 + 白色 85% 暂停遮罩 + 继续后 0.8s 防误触缓冲层
// - 结算页三变体（测评完成总报告 / 测评局间直接进下一维 / 单局本维最佳对比）
// =====================================================================

let currentFrameworkId = 'bubble_pop';
let currentTagKey = 'bubble_pop:main';
let currentLevelIdx = 0;
let isGameInProgress = false;
let currentProgressPct = 0;
let currentMistakes = [];
let streakCount = 0;
let currentLibFilter = 'all';
let devUnlockAllLevels = localStorage.getItem('pf_dev_unlock_l6') === '1';
let reduceMotionPref = localStorage.getItem('pf_reduce_motion') || 'auto'; // 'auto' | 'on' | 'off'

// 会话上下文：'free' | 'eval'
let sessionCtx = { type: 'free', returnToFramework: false };
let pendingConfirmAction = null;
let lastSettleSnapshot = null;
let resumeGuardTimer = null;
let settleGuardUntil = 0; // BUG-02：结算页 850ms 防误触冷却锁
let secretTapCount = 0;
let secretTapResetTimer = null;

function isSettleGuarded() {
  return performance.now() < settleGuardUntil;
}

function applyMotionPreference() {
  const sysReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shouldReduce = reduceMotionPref === 'on' || (reduceMotionPref === 'auto' && sysReduce);
  document.body.classList.toggle('reduce-motion', shouldReduce);
}
applyMotionPreference();

function toggleReduceMotion() {
  SoundEngine.click();
  if (reduceMotionPref === 'auto') reduceMotionPref = 'on';
  else if (reduceMotionPref === 'on') reduceMotionPref = 'off';
  else reduceMotionPref = 'auto';
  localStorage.setItem('pf_reduce_motion', reduceMotionPref);
  applyMotionPreference();
  syncSettingsUi();
}

let _toastTimer = null;
function showToast(msg, ms = 2500) {
  const el = document.getElementById('uiToast');
  if (!el) return;
  document.body.appendChild(el);
  el.style.position = 'fixed';
  el.style.top = '24px';
  el.style.left = '50%';
  el.style.transform = 'translateX(-50%)';
  el.style.zIndex = '999999';
  el.style.visibility = 'visible';
  el.style.opacity = '1';
  if (_toastTimer) { window.clearTimeout(_toastTimer); _toastTimer = null; }
  el.textContent = msg;
  el.classList.add('show');
  _toastTimer = window.setTimeout(() => {
    el.classList.remove('show');
    el.style.opacity = '0';
    _toastTimer = null;
  }, ms);
}

function clearResumeGuard() {
  if (resumeGuardTimer) {
    window.clearTimeout(resumeGuardTimer);
    resumeGuardTimer = null;
  }
  const guardEl = document.getElementById('boardResumeGuard');
  if (guardEl) guardEl.classList.remove('show');
  if (GameClock.hasReason('resumeguard')) GameClock.resume('resumeguard');
}

function clearPauseMaskUi() {
  clearResumeGuard();
  const maskEl = document.getElementById('boardPauseMask');
  if (maskEl) maskEl.classList.remove('show');
  if (GameClock.hasReason('pause')) GameClock.resume('pause');
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(screenId);
  if (el) el.classList.add('active');

  if (screenId === 'screenSettle') {
    // V80 P1-4：保留 850ms 防误触点击锁，但移除黄色主按钮入场发灰态（首帧即高饱和亮黄）
    settleGuardUntil = performance.now() + 850;
  }

  const shell = document.getElementById('phoneShell');
  if (shell) {
    // 游戏内隐藏全局顶栏与背景浅紫装饰圆（第 5 节 & 优化 12）
    shell.classList.toggle('in-play-mode', screenId === 'screenPlay');
  }
  if (screenId !== 'screenPlay') {
    HudBridge.stopAutoSync();
    GameClock.clearAll();
    FpsGuard.stop();
    HudBridge.stopAutoSync();
    GuideSystem.clearFloatingHint();
    SoundEngine.setDucking(false);
    SoundEngine.setScene('home');
  }
  window.scrollTo(0, 0);
}

function onBrandTitleTap() {
  if (document.getElementById('screenHome').classList.contains('active')) return;
  SoundEngine.click();
  goHome();
}

function openModalWithPause(modalId) {
  if (isGameInProgress) GameClock.pause('modal');
  const m = document.getElementById(modalId);
  if (m) m.classList.add('show');
}

function closeModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.remove('show');
  const anyOpen = Array.from(document.querySelectorAll('.modal-mask.show')).length > 0;
  if (!anyOpen) GameClock.resume('modal');
}

// FIX-18：切后台 / 锁屏自动触发局内暂停遮罩 + 静音挂起音频，回前台按开关恢复音频
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    SoundEngine.suspendForBg();
    if (isGameInProgress && document.getElementById('screenPlay').classList.contains('active')) {
      triggerGamePause(true);
    }
  } else {
    SoundEngine.resumeFromBg();
  }
});
if (typeof wx !== 'undefined' && wx.onHide && wx.onShow) {
  wx.onHide(() => {
    SoundEngine.suspendForBg();
    if (isGameInProgress && document.getElementById('screenPlay').classList.contains('active')) {
      triggerGamePause(true);
    }
  });
  wx.onShow(() => SoundEngine.resumeFromBg());
}

// =====================================================================
// 1. 粘土拟态五维雷达图绘制器（第 6 节 & 优化 09 & P2 刻度）
// - 顶点顺时针严格固定：注意力(上) -> 记忆力(右上) -> 反应力(右下) -> 抑制力(左下) -> 灵活性(左上)
// - 三圈浅紫网格 33 / 66 / 100 + 右上角「外圈 = 100 分」说明
// - 数据多边形 rgba(124,58,237,0.28) 填充 + #7C3AED 2.5px 描边 + r=5 实心紫圆点
// - 未测维度顶点落在中心 (cx,cy)，标签显示「维度 未测」，绝不画成 0 分环！
// =====================================================================
function renderClayRadarSvg(mountId, snap, opts = {}) {
  const mount = document.getElementById(mountId);
  if (!mount) return;
  const compact = !!opts.compact;
  const vbW = 320;
  const vbH = compact ? 188 : 226;
  const cx = 160;
  const cy = compact ? 102 : 120;
  const R = compact ? 58 : 70;

  const angles = DIMS.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
  const pt = (ratio, i) => [
    (cx + Math.cos(angles[i]) * R * ratio).toFixed(1),
    (cy + Math.sin(angles[i]) * R * ratio).toFixed(1)
  ];
  const polyPts = (ratio) => DIMS.map((_, i) => pt(ratio, i).join(',')).join(' ');

  const ringsSvg = [1.0, 0.66, 0.33].map((r, idx) =>
    `<polygon points="${polyPts(r)}" fill="${idx === 0 ? 'rgba(237,233,254,0.34)' : 'none'}" stroke="#EDE9FE" stroke-width="${idx === 0 ? 1.8 : 1.3}" />`
  ).join('');

  const axesSvg = DIMS.map((_, i) => {
    const [ox, oy] = pt(1, i);
    return `<line x1="${cx}" y1="${cy}" x2="${ox}" y2="${oy}" stroke="#EDE9FE" stroke-width="1.2" />`;
  }).join('');

  // P2：雷达轴 33 / 66 / 100 刻度字（9.5px muted，沿顶部主轴右侧微偏不挡点）
  const ticksSvg = compact ? '' : [0.33, 0.66, 1.0].map((r, idx) => {
    const val = idx === 0 ? '33' : (idx === 1 ? '66' : '100');
    const ty = (cy - R * r + 3).toFixed(1);
    return `<text x="${cx + 7}" y="${ty}" font-size="9.5" font-weight="800" fill="#6E6890">${val}</text>`;
  }).join('');

  // 数据多边形：已测按真实分/100（最低留 0.12 视觉可辨半径），未测严格落回圆心 (cx,cy)！
  const dataPoints = DIMS.map((d, i) => {
    const info = snap.dims[d.key];
    if (!info || !info.lit) return `${cx},${cy}`;
    const ratio = Math.max(0.12, Math.min(1, info.score / 100));
    return pt(ratio, i).join(',');
  }).join(' ');

  const dotsSvg = DIMS.map((d, i) => {
    const info = snap.dims[d.key];
    if (!info || !info.lit) {
      return `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#EDE9FE" stroke="#6E6890" stroke-width="1.2" />`;
    }
    const ratio = Math.max(0.12, Math.min(1, info.score / 100));
    const [nx, ny] = pt(ratio, i);
    return `<circle cx="${nx}" cy="${ny}" r="5" fill="#7C3AED" stroke="#FFFFFF" stroke-width="1.8" />`;
  }).join('');

  // 五维标签坐标：距顶点 ≥10px、距 SVG 边缘 ≥12px（优化 09：字号 12.5、字重 800、#4A148C 不贴边）
  const labelPos = compact
    ? [
        { x: 160, y: 28, anchor: 'middle' },
        { x: 228, y: 82, anchor: 'start' },
        { x: 204, y: 170, anchor: 'middle' },
        { x: 116, y: 170, anchor: 'middle' },
        { x: 92,  y: 82, anchor: 'end' }
      ]
    : [
        { x: 160, y: 34, anchor: 'middle' },
        { x: 238, y: 96, anchor: 'start' },
        { x: 210, y: 204, anchor: 'middle' },
        { x: 110, y: 204, anchor: 'middle' },
        { x: 82,  y: 96, anchor: 'end' }
      ];

  const labelsSvg = DIMS.map((d, i) => {
    const info = snap.dims[d.key];
    const lp = labelPos[i];
    const stateStr = (info && info.lit) ? `${info.score}` : '未测';
    const valFill = (info && info.lit) ? '#7C3AED' : '#6E6890';
    return `<text x="${lp.x}" y="${lp.y}" text-anchor="${lp.anchor}" font-size="12.5" font-weight="800" fill="#4A148C">${d.label} <tspan fill="${valFill}" font-weight="900">${stateStr}</tspan></text>`;
  }).join('');

  mount.innerHTML = `
    <svg viewBox="0 0 ${vbW} ${vbH}" width="100%" style="display:block;overflow:visible" xmlns="http://www.w3.org/2000/svg">
      <text x="${vbW - 10}" y="15" text-anchor="end" font-size="11" font-weight="800" fill="#6E6890">外圈 = 100 分</text>
      <g class="radar-poly-anim" style="transform-origin:${cx}px ${cy}px">
        ${ringsSvg}
        ${axesSvg}
        ${ticksSvg}
        <polygon points="${dataPoints}" fill="rgba(124, 58, 237, 0.28)" stroke="#7C3AED" stroke-width="2.5" stroke-linejoin="round" />
        ${dotsSvg}
      </g>
      ${labelsSvg}
    </svg>
  `;
}

// =====================================================================
// 2. 分段进度条渲染辅助（测评模式专用 5 段胶囊条）
// =====================================================================
function renderEvalSegBarsInto(barsElId, textElId, currentStepIdx, labelText, markCurrentDone = false) {
  const barsEl = document.getElementById(barsElId);
  const txtEl = document.getElementById(textElId);
  if (barsEl) {
    const plan = (save.eval && Array.isArray(save.eval.plan)) ? save.eval.plan : FIXED_EVAL_LINEUP;
    barsEl.innerHTML = plan.map((st, idx) => {
      let cls = 'eval-seg-item';
      if (st.done || (markCurrentDone && idx === currentStepIdx)) cls += ' done';
      else if (idx === currentStepIdx) cls += ' current';
      return `<span class="${cls}"></span>`;
    }).join('');
  }
  if (txtEl) txtEl.textContent = labelText;
}

// =====================================================================
// 3. 首页渲染（第 4 节：紫色测评卡三态 + 五颗维度糖三态 + 预告条/雷达缩略卡 + 双入口大卡）
// =====================================================================
function renderHome() {
  refreshDailyRollover();
  // FIX-01：首页 Hero、五维出分、报告页严格共用唯一派生数据源 getUnifiedEvalProgress()
  const ep = getUnifiedEvalProgress();
  const snap = ep.snap;
  const doneInPlan = ep.doneCount;
  const isMidEval = ep.isMidEval;
  const currentEvalStep = ep.nextStep;

  // 1) 顶部紫色测评主卡（未测大卡 / 中途断点续测卡 / 已测压缩横卡）
  const evalCard = document.getElementById('homeEvalCard');
  if (isMidEval) {
    evalCard.className = 'hero-purple-card';
    const nextDimLabel = currentEvalStep ? DIM_MAP[currentEvalStep.dim].label : '下一维';
    evalCard.innerHTML = `
      <div class="hero-kicker">五维能力测评 · 进度已保存</div>
      <h1 class="hero-main-heading">已完成 ${doneInPlan}/5 维<br/>接着测「${nextDimLabel}」</h1>
      <div class="hero-sub-copy">已测维度分数已点亮保留，随时继续完成剩余 ${5 - doneInPlan} 局。</div>
      <button class="btn-cta-main" id="btnHomeMainEval" onclick="startOrResumeEval(false)">继续测评（已完成 ${doneInPlan}/5）→</button>
    `;
  } else if (snap.litCount === 0) {
    // V5-08：新客首页 3 秒看懂“点哪、玩什么、得什么”
    const showGuideBubble = !localStorage.getItem('seen_home_guide');
    evalCard.className = 'hero-purple-card';
    evalCard.innerHTML = `
      <div class="hero-kicker">五维脑力首测</div>
      <h1 class="hero-main-heading">测测你的大脑强项</h1>
      <div class="hero-steps-strip">
        <span>① 玩5局小游戏</span><span>→</span><span>② 生成五维图</span><span>→</span><span>③ 练短板集图鉴</span>
      </div>
      ${''}
      <button class="btn-cta-main cta-breathe" id="btnHomeMainEval" onclick="dismissHomeGuide();startOrResumeEval(true)">立即开始第 1 关（仅 30 秒）→</button>
      <div class="hero-safe-note">每局约 30 秒 · 随时退出自动存档</div>
    `;
    if (showGuideBubble) {
      const onceDismiss = () => { dismissHomeGuide(); document.removeEventListener('pointerdown', onceDismiss, true); };
      window.setTimeout(() => document.addEventListener('pointerdown', onceDismiss, true), 120);
    }
  } else {
    // 已测变体：紫卡压成横卡（高约 116-120px），左「最近总分 XX」，右次级按钮「再测一次」
    evalCard.className = 'hero-purple-card compact-measured';
    const scoreCaption = snap.full ? '最近总分' : `已测均分（${snap.litCount}/5 维）`;
    const btnText = snap.full ? '再测一次' : '测完五维';
    const forceRestart = snap.full;
    evalCard.innerHTML = `
      <div class="measured-score-block">
        <span class="measured-score-label">${scoreCaption}</span>
        <div><span class="measured-score-num">${snap.avgScore}</span><span style="font-size:14px;font-weight:800;color:#FFFFFF;margin-left:4px">分</span></div>
      </div>
      <button class="measured-retest-btn" id="btnHomeMainEval" onclick="startOrResumeEval(${forceRestart})">${btnText}</button>
    `;
  }

  // 2) 五个维度标题右注 & 五颗维度糖（注意力 / 记忆力 / 反应力 / 抑制力 / 灵活性 固定顺序）
  const subLbl = document.getElementById('homeDimSubLabel');
  if (subLbl) {
    subLbl.textContent = snap.litCount === 0
      ? '测完逐个出分'
      : (snap.full ? '五维已出分 · 点卡片去练' : `已出分 ${snap.litCount}/5 · 测完逐个出分`);
  }

  const candiesBox = document.getElementById('homeDimCandies');
  if (candiesBox) {
    candiesBox.innerHTML = DIMS.map(d => {
      const info = snap.dims[d.key];
      const isCurrent = isMidEval && currentEvalStep && currentEvalStep.dim === d.key;
      let cls = 'dim-candy';
      let styleStr = `background:${d.tint};`;
      let stateTxt = '未测';
      if (info.lit) {
        cls += ' is-lit';
        styleStr = `background:#FFFFFF;border-color:${d.border};`;
        stateTxt = `${info.score} 分`;
      } else if (isCurrent) {
        cls += ' is-current';
        styleStr = `background:#FFFFFF;border-color:${d.border};`;
        stateTxt = '待续测';
      }
      return `
        <div class="${cls}" style="${styleStr};cursor:pointer" onclick="openLibraryScreen('${d.key}')" role="button" tabindex="0">
          <span class="dim-candy-dot" style="background:${d.color}"></span>
          <span class="dim-candy-name">${d.label}</span>
          <span class="dim-candy-state">${stateTxt}</span>
        </div>
      `;
    }).join('');
  }

  // 3) 未测预告条 vs 已测五维雷达缩略卡（P0：未测态绝不显示空雷达图！）
  const previewStrip = document.getElementById('homeRadarPreviewStrip');
  const radarCard = document.getElementById('homeRadarCard');
  if (snap.litCount === 0) {
    previewStrip.style.display = 'flex';
    radarCard.style.display = 'none';
  } else {
    previewStrip.style.display = 'none';
    radarCard.style.display = 'flex';
    renderClayRadarSvg('homeRadarSvgMount', snap, { compact: true });
  }

  // 4) 图鉴画册收集进度 + V5-08 新客态次级入口降噪
  const colProg = document.getElementById('homeColProgress');
  if (colProg) colProg.textContent = `已收集 ${save.tujianCollection.length} / 100`;
  document.querySelectorAll('#screenHome .entry-big-card').forEach(card => {
    card.classList.toggle('is-newbie-dim', snap.litCount === 0);
  });
}

function dismissHomeGuide() {
  localStorage.setItem('seen_home_guide', '1');
  const b = document.getElementById('homeGuideBubble');
  if (b) b.remove();
}

// =====================================================================
// 4. 五维能力测评直通车（第 8 节 & P0：零确认弹窗，点击直接进入第 1 维游戏！）
// =====================================================================
function startOrResumeEval(forceNew = false) {
  SoundEngine.unlock();
  SoundEngine.click();

  const snap = getRadarSnapshot();
  if (forceNew) {
    save.eval.plan = buildFixedEvalPlan();
    save.eval.active = true;
  } else if (!save.eval.active) {
    const newPlan = buildFixedEvalPlan();
    if (snap.litCount > 0 && snap.litCount < 5) {
      newPlan.forEach(st => {
        if (snap.dims[st.dim].lit) {
          st.done = true;
          st.score = snap.dims[st.dim].score;
        }
      });
    }
    save.eval.plan = newPlan;
    save.eval.active = true;
  }

  let nextIdx = save.eval.plan.findIndex(s => !s.done);
  if (nextIdx === -1) {
    save.eval.plan = buildFixedEvalPlan();
    nextIdx = 0;
  }
  save.eval.active = true;
  persistSave();

  sessionCtx = { type: 'eval', stepIdx: nextIdx };
  const st = save.eval.plan[nextIdx];
  launchTagGame(st.tagKey, st.levelIdx);
}

// =====================================================================
// 5. 二级页：自由选关游戏库 & 玩法选档页（点开始游戏直接开局，零确认弹窗）
// =====================================================================
function openLibraryScreen(filterKey = 'all') {
  SoundEngine.click();
  currentLibFilter = filterKey;
  renderFrameworkGridInto('pageLibMount');
  const colPill = document.getElementById('libColPill');
  if (colPill) colPill.textContent = `画册 ${save.tujianCollection.length}/100`;
  showScreen('screenLibrary');
}

function renderFrameworkGridInto(mountId) {
  const mount = document.getElementById(mountId);
  if (!mount) return;
  mount.innerHTML = '';
  const snap = getRadarSnapshot();

  const bar = document.createElement('div');
  bar.className = 'lib-filter-bar';
  const tabs = [
    { key: 'all', text: `全部 (${FRAMEWORKS.length})` },
    ...DIMS.map(d => ({ key: d.key, text: d.label }))
  ];
  tabs.forEach(tb => {
    const b = document.createElement('button');
    b.className = 'lib-filter-btn' + (currentLibFilter === tb.key ? ' active' : '');
    b.textContent = tb.text;
    b.onclick = () => {
      SoundEngine.click();
      currentLibFilter = tb.key;
      renderFrameworkGridInto(mountId);
    };
    bar.appendChild(b);
  });
  mount.appendChild(bar);

  const dimsToShow = currentLibFilter === 'all' ? DIMS : DIMS.filter(d => d.key === currentLibFilter);
  dimsToShow.forEach(dim => {
    const fws = currentLibFilter === 'all'
      ? FRAMEWORKS.filter(fw => fw.homeDim === dim.key)
      : FRAMEWORKS.filter(fw => fw.homeDim === dim.key || fw.tags.some(t => t.dim === dim.key));

    const dInfo = snap.dims[dim.key];
    const scoreBadge = dInfo.lit ? `${dInfo.score} 分` : '未测';

    const sec = document.createElement('div');
    sec.style.display = 'flex';
    sec.style.flexDirection = 'column';
    sec.style.gap = '8px';
    sec.innerHTML = `
      <div class="dim-group-title">
        <span style="display:inline-flex;align-items:center;gap:6px">
          <i style="width:10px;height:10px;border-radius:50%;background:${dim.color};display:inline-block"></i>
          ${dim.label}（${fws.length} 款）
        </span>
        <span style="color:var(--muted);font-size:12px">${scoreBadge}</span>
      </div>
    `;

    const grid = document.createElement('div');
    grid.className = 'card-grid';
    fws.forEach(fw => {
      const card = document.createElement('div');
      card.className = 'fw-card';
      const visibleTags = fw.tags.slice(0, 2);
      const extraTagCount = Math.max(0, fw.tags.length - 2);
      const tagChips = visibleTags.map(t => {
        const tk = `${fw.id}:${t.tagId}`;
        const rec = save.tags[tk];
        const hasBest = rec && typeof rec.latestScore === 'number';
        return `<span class="fw-mini-tag">${t.name}${hasBest ? ` ${rec.latestScore}分` : ''}</span>`;
      }).join('') + (extraTagCount > 0 ? `<span class="fw-mini-tag">+${extraTagCount}</span>` : '');

      card.innerHTML = `
        <div class="fw-card-top">
          <div class="fw-icon-name"><span>${fw.icon}</span><span>${fw.name}</span></div>
          <span class="fw-arrow">›</span>
        </div>
        <div class="fw-tag-row">${tagChips}</div>
      `;
      card.onclick = () => {
        const matchTag = currentLibFilter !== 'all' ? fw.tags.find(t => t.dim === dim.key) : null;
        openFrameworkScreen(fw.id, matchTag ? matchTag.tagId : null);
      };
      grid.appendChild(card);
    });
    sec.appendChild(grid);
    mount.appendChild(sec);
  });
}

function openFrameworkScreen(fwId, preferredTagId = null) {
  SoundEngine.click();
  const fw = FW_MAP[fwId] || FRAMEWORKS[0];
  currentFrameworkId = fw.id;
  const tagObj = (preferredTagId && fw.tags.find(t => t.tagId === preferredTagId)) || fw.tags[0];
  currentTagKey = `${fw.id}:${tagObj.tagId}`;
  const rec = ensureTagSave(currentTagKey);
  currentLevelIdx = Math.min(devUnlockAllLevels ? 5 : rec.unlockedLvl, rec.selLvl || 0);
  renderFrameworkScreen();
  showScreen('screenFramework');
}

function renderFrameworkScreen() {
  const fw = FW_MAP[currentFrameworkId];
  const tag = TAG_MAP[currentTagKey];
  const rec = ensureTagSave(currentTagKey);
  const maxUnlocked = devUnlockAllLevels ? 5 : (rec.unlockedLvl || 0);
  if (currentLevelIdx > maxUnlocked) currentLevelIdx = maxUnlocked;

  document.getElementById('fwHeaderTitle').textContent = `${fw.icon} ${fw.name}`;
  document.getElementById('fwDescLine').textContent = fw.desc;

  const tabsBox = document.getElementById('fwTagTabs');
  if (fw.tags.length <= 1) {
    tabsBox.style.display = 'none';
    tabsBox.innerHTML = '';
  } else {
    tabsBox.style.display = 'grid';
    tabsBox.innerHTML = fw.tags.map(t => {
      const tk = `${fw.id}:${t.tagId}`;
      const r = ensureTagSave(tk);
      const active = tk === currentTagKey;
      return `<button class="tag-tab-btn ${active ? 'active' : ''}" onclick="switchFrameworkTag('${tk}')">
        <div>${t.name}</div>
        <div style="font-size:10.5px;font-weight:700;opacity:0.88;margin-top:2px">${r.latestScore !== null ? r.latestScore + ' 分' : '未测'}</div>
      </button>`;
    }).join('');
  }

  const dimObj = DIM_MAP[tag.dim];
  document.getElementById('fwTagGoal').innerHTML = `${tag.ruleMainHtml || tag.goalText}`;
  document.getElementById('fwTagMeta').innerHTML = `
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">归属维度</div>
      <div class="prep-stat-val" style="color:${dimObj.color}">${dimObj.label}</div>
    </div>
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">最佳纪录</div>
      <div class="prep-stat-val">${rec.bestLabel || '待首秀'}</div>
    </div>
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">近期得分</div>
      <div class="prep-stat-val" style="color:var(--primary)">${rec.latestScore !== null ? rec.latestScore + ' 分' : '未测'}</div>
    </div>
  `;

  const lvlGrid = document.getElementById('fwLevelGrid');
  lvlGrid.innerHTML = tag.levels.map((lbl, idx) => {
    const unlocked = idx <= maxUnlocked;
    const active = idx === currentLevelIdx;
    return `<button class="lvl-btn ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" onclick="selectFrameworkLevel(${idx})">
      <span>${lbl.split(' ')[0]}</span>
      <small>${unlocked ? (lbl.split(' ').slice(1).join('') || '可挑战') : '通关前档解锁'}</small>
    </button>`;
  }).join('');

  const extraBox = document.getElementById('fwExtraActionBox');
  if (fw.id === 'tujian_quiz') {
    extraBox.style.display = 'block';
    extraBox.innerHTML = `<button class="btn-secondary-clay" onclick="openCollectionModal('全部')">查看图鉴画册（已收集 ${save.tujianCollection.length}/100）</button>`;
  } else {
    extraBox.style.display = 'none';
    extraBox.innerHTML = '';
  }

  document.getElementById('fwStartBtn').textContent = `开始游戏（${tag.levels[currentLevelIdx]}）→`;
}

function switchFrameworkTag(tk) {
  SoundEngine.click();
  currentTagKey = tk;
  const rec = ensureTagSave(tk);
  currentLevelIdx = Math.min(devUnlockAllLevels ? 5 : rec.unlockedLvl, rec.selLvl || 0);
  renderFrameworkScreen();
}

function selectFrameworkLevel(idx) {
  SoundEngine.click();
  const rec = ensureTagSave(currentTagKey);
  const maxUnlocked = devUnlockAllLevels ? 5 : (rec.unlockedLvl || 0);
  if (idx > maxUnlocked) {
    showToast(`先在 L${maxUnlocked + 1} 取得 55 分及以上即可解锁下一档`);
    return;
  }
  currentLevelIdx = idx;
  rec.selLvl = idx;
  persistSave();
  renderFrameworkScreen();
}

function startFromFrameworkPage() {
  SoundEngine.unlock();
  SoundEngine.click();
  sessionCtx = { type: 'free', returnToFramework: true };
  launchTagGame(currentTagKey, currentLevelIdx);
}

// =====================================================================
// 6. 游戏内统一启动器（第 5 & 8 节：直接开局，零开局弹窗，规则常驻顶区）
// =====================================================================
function launchTagGame(tagKey, levelIdx = 0, explicitSeed = null) {
  clearPauseMaskUi();
  HudBridge.stopAutoSync();
  GameClock.clearAll();
  SoundEngine.unlock();
  SoundEngine.setDucking(false);

  isGameInProgress = false;
  currentProgressPct = 0;
  currentMistakes = [];
  streakCount = 0;

  const meta = TAG_MAP[tagKey] || TAG_MAP['bubble_pop:main'];
  currentFrameworkId = meta.frameworkId;
  currentTagKey = meta.tagKey;
  currentLevelIdx = Math.max(0, Math.min(5, levelIdx));
  currentStageSeed = explicitSeed !== null
    ? (explicitSeed >>> 0)
    : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);

  // 场景化 BGM
  const calmSet = new Set(['tujian_quiz', 'reverse_span', 'card_match']);
  const isCalm = calmSet.has(meta.frameworkId) || meta.tagKey === 'memory_grid:instant';
  SoundEngine.setScene(isCalm ? 'calm' : 'fast');

  // 1) 顶栏中段：短名 · 维度名（总长 ≤ 8~9 字，优化 14）
  const dimObj = DIM_MAP[meta.dim];
  const shortTitle = meta.shortTitle || meta.name;
  document.getElementById('playTitlePill').textContent = `${shortTitle} · ${dimObj.label}`;

  // 2) 测评模式专属 5 段进度条（BUG-04：进度条与文字进度严格共用同一 1-based stepIdx）
  const evalSegWrap = document.getElementById('playEvalSegWrap');
  if (sessionCtx.type === 'eval') {
    const safeStepIdx = Math.max(0, Math.min(4, Number(sessionCtx.stepIdx) || 0));
    sessionCtx.stepIdx = safeStepIdx;
    evalSegWrap.classList.add('show');
    renderEvalSegBarsInto(
      'playEvalSegBars',
      'playEvalSegText',
      safeStepIdx,
      `第 ${safeStepIdx + 1}/5 维 · ${dimObj.label}`,
      false
    );
  } else {
    evalSegWrap.classList.remove('show');
  }

  // 3) 常驻规则主副行（优化 05 & 06：色彩形状双重冗余 + 安全感在前）
  document.getElementById('playRuleMain').innerHTML = meta.ruleMainHtml || meta.goalText;
  document.getElementById('playRuleSub').textContent = meta.ruleSubText || '稳住节奏，点错不扣已得分';

  // 4) 切换到游戏页并挂载棋盘（零开局弹窗、零全屏倒计时遮挡！）
  showScreen('screenPlay');
  FpsGuard.startForGame();
  HudBridge.startAutoSync(meta.frameworkId === 'bubble_pop' || meta.frameworkId === 'card_24');

  const stage = document.getElementById('playStage');
  stage.innerHTML = '';

  Tracker.track('game_start', { tagKey: meta.tagKey, levelIdx: currentLevelIdx, ctx: sessionCtx.type });
  if (Tracker.report) {
    Tracker.report('game_round_start', {
      game_id: meta.frameworkId,
      dim_name: meta.dim,
      level: `L${currentLevelIdx + 1}`,
      entry_source: sessionCtx.type === 'eval' ? 'assessment' : 'free_play'
    });
  }
  const [fwId, tId] = meta.tagKey.split(':');
  if (fwId === 'bubble_pop') runBubblePop(stage, currentLevelIdx);
  else if (fwId === 'disc_tap') runDiscTap(stage, tId, currentLevelIdx);
  else if (fwId === 'color_stroop') runColorStroop(stage, currentLevelIdx);
  else if (fwId === 'binary_judge') runBinaryJudge(stage, tId, currentLevelIdx);
  else if (fwId === 'quick_sort') runQuickSort(stage, currentLevelIdx);
  else if (fwId === 'find_diff') runFindDiff(stage, tId, currentLevelIdx);
  else if (fwId === 'shell_game') runShellGame(stage, currentLevelIdx);
  else if (fwId === 'symbol_scan') runSymbolScan(stage, currentLevelIdx);
  else if (fwId === 'pin_needle') runPinNeedle(stage, currentLevelIdx);
  else if (fwId === 'reverse_cmd') runReverseCmd(stage, currentLevelIdx);
  else if (fwId === 'memory_grid') runMemoryGrid(stage, tId, currentLevelIdx);
  else if (fwId === 'reverse_span') runReverseSpan(stage, currentLevelIdx);
  else if (fwId === 'card_match') runCardMatch(stage, currentLevelIdx);
  else if (fwId === 'tujian_quiz') runTujianQuiz(stage, tId, currentLevelIdx);
  else if (fwId === 'seq_grid') runSeqGrid(stage, tId, currentLevelIdx);
  else if (fwId === 'rule_shift') runRuleShift(stage, currentLevelIdx);
  else if (fwId === 'card_24') runCard24(stage, currentLevelIdx);

  // 5) 首次玩该玩法时叠加 1.2s 可点穿手势提示浮层（不阻断游戏）
  GuideSystem.showFirstTimeGesture(meta.tagKey, false);
}

// =====================================================================
// 7. 暂停遮罩、0.8 秒防误触恢复缓冲与中途退出保存（第 5 & 8 节 & P0）
// =====================================================================
function triggerGamePause(silent = false) {
  if (!document.getElementById('screenPlay').classList.contains('active')) return;
  if (!silent) SoundEngine.click();
  clearResumeGuard();
  GameClock.pause('pause');
  SoundEngine.setDucking(true);
  document.getElementById('boardPauseMask').classList.add('show');
}

function resumeFromGamePause() {
  SoundEngine.click();
  document.getElementById('boardPauseMask').classList.remove('show');

  // 第 8 节硬性要求：点「继续」后给 0.8 秒缓冲（棋盘可见但暂不可点、时钟保持冻结），再恢复计时！
  GameClock.pause('resumeguard');
  GameClock.resume('pause');
  const guardEl = document.getElementById('boardResumeGuard');
  guardEl.classList.add('show');

  if (resumeGuardTimer) window.clearTimeout(resumeGuardTimer);
  const bufferMs = document.body.classList.contains('reduce-motion') ? 400 : 800;
  resumeGuardTimer = window.setTimeout(() => {
    resumeGuardTimer = null;
    guardEl.classList.remove('show');
    GameClock.resume('resumeguard');
    SoundEngine.setDucking(false);
  }, bufferMs);
}

function buildMidExitPromptCopy() {
  if (sessionCtx.type === 'eval') {
    const nextStepHuman = (sessionCtx.stepIdx || 0) + 1;
    return {
      title: '暂时退出测评？',
      desc: `进度已保存，下次从第 ${nextStepHuman} 维继续（已测完的维度成绩已保留）。`
    };
  }
  return {
    title: '确认退出本局？',
    desc: '当前计时已暂停，退出后本局未完成进度不计分。'
  };
}

function confirmExitFromPause() {
  SoundEngine.click();
  const copy = buildMidExitPromptCopy();
  openConfirmModal(copy.title, copy.desc, '确认退出', exitPlayCleanly);
}

function requestExitPlay() {
  SoundEngine.click();
  if (!isGameInProgress && sessionCtx.type !== 'eval') {
    exitPlayCleanly();
    return;
  }
  const copy = buildMidExitPromptCopy();
  openConfirmModal(copy.title, copy.desc, '确认退出', exitPlayCleanly);
}

function exitPlayCleanly() {
  clearPauseMaskUi();
  GameClock.clearAll();
  FpsGuard.stop();
  HudBridge.stopAutoSync();
  SoundEngine.setDucking(false);
  isGameInProgress = false;

  const backToFw = sessionCtx.type === 'free' && sessionCtx.returnToFramework;
  // 注意：若为测评中途退出，save.eval.active 保持 true（若已完成≥1维则首页变成「继续测评（已完成 x/5）」，若 0 维完成则回到未测首页）
  if (sessionCtx.type === 'eval') {
    const doneCnt = (save.eval?.plan || []).filter(x => x.done).length;
    if (doneCnt === 0) {
      save.eval.active = false;
      persistSave();
    }
  }
  sessionCtx = { type: 'free', returnToFramework: false };

  if (backToFw) {
    renderFrameworkScreen();
    showScreen('screenFramework');
  } else {
    goHome();
  }
}

function openConfirmModal(title, desc, okText, onOk) {
  pendingConfirmAction = onOk;
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmDesc').textContent = desc;
  document.getElementById('confirmOkBtn').textContent = okText;
  openModalWithPause('modalConfirm');
}

function cancelConfirmModal() {
  SoundEngine.click();
  pendingConfirmAction = null;
  closeModal('modalConfirm');
}

function confirmDangerAction() {
  SoundEngine.click();
  const fn = pendingConfirmAction;
  pendingConfirmAction = null;
  closeModal('modalConfirm');
  if (fn) fn();
}

function goHome() {
  clearPauseMaskUi();
  GameClock.clearAll();
  FpsGuard.stop();
  HudBridge.stopAutoSync();
  SoundEngine.setDucking(false);
  isGameInProgress = false;
  renderHome();
  showScreen('screenHome');
}

// =====================================================================
// 8. 统一结算页渲染（第 6 节：零结算弹窗，直接切到页面 3 #screenSettle！）
// =====================================================================
function settleTagGame(opts) {
  clearPauseMaskUi();
  GameClock.clearAll();
  FpsGuard.stop();
  HudBridge.stopAutoSync();
  SoundEngine.setDucking(false);
  SoundEngine.setScene('home');
  isGameInProgress = false;

  const {
    tagKey, levelIdx, score, metricText, numericVal, smallerBetter,
    ruleText = '', extraBadges = [], rawRecord = {}
  } = opts;

  const meta = TAG_MAP[tagKey];
  const grade = scoreToGrade(score);
  const levelLabel = `L${levelIdx + 1}`;
  refreshDailyRollover();

  // 查询更新前的本维历史最佳（用于单局对比）
  const prevDimBest = getDimensionHistoricalBest(meta.dim, 0);
  const rec = ensureTagSave(tagKey);

  let isNewRecord = false;
  if (rec.bestNum === undefined) {
    rec.bestNum = numericVal;
    rec.bestLabel = `${levelLabel} ${metricText}`;
    isNewRecord = true;
  } else if (smallerBetter ? numericVal < rec.bestNum : numericVal > rec.bestNum) {
    isNewRecord = true;
    rec.bestNum = numericVal;
    rec.bestLabel = `${levelLabel} ${metricText}`;
  }

  if (score >= SCORE_CONFIG.grades.C && levelIdx >= rec.unlockedLvl && rec.unlockedLvl < 5) {
    rec.unlockedLvl = levelIdx + 1;
  }

  rec.latestScore = score;
  rec.latestMetric = metricText;
  rec.latestRaw = rawRecord;
  rec.latestSource = sessionCtx.type;
  rec.latestAt = Date.now();
  rec.playCount = (rec.playCount || 0) + 1;

  save.history.unshift({
    tagKey, levelIdx, score, grade, metricText, raw: rawRecord,
    source: sessionCtx.type, at: Date.now()
  });
  if (save.history.length > 150) save.history.length = 150;

  save.totalGames = (save.totalGames || 0) + 1;
  save.daily.playedCount += 1;
  const today = getTodayKey();
  if (!save.daily.checkinDates.includes(today)) {
    save.daily.checkinDates.push(today);
    if (save.daily.checkinDates.length > 60) save.daily.checkinDates.shift();
  }
  persistSave();

  const updatedDimBest = Math.max(prevDimBest, score);
  lastSettleSnapshot = {
    tagKey, meta, levelIdx, levelLabel, score, grade, metricText,
    isNewRecord, ruleText, extraBadges, dimBest: updatedDimBest,
    mistakes: currentMistakes.slice(0, 6)
  };

  Tracker.track('game_complete', { tagKey, levelIdx, score, grade, ctx: sessionCtx.type });

  // 分支 A：五维能力测评流转
  if (sessionCtx.type === 'eval') {
    const plan = save.eval.plan;
    const st = plan[sessionCtx.stepIdx];
    st.done = true;
    st.score = score;
    save.eval.lastTagByDim[st.dim] = tagKey;
    persistSave();

    const nextIdx = plan.findIndex(x => !x.done);
    if (nextIdx === -1) {
      // 5 维全部完成 -> 进入第 6 节标准五维结算页！
      save.eval.active = false;
      save.eval.completedAt = Date.now();
      persistSave();
      SoundEngine.rankUp();
      renderFullEvalSettleScreen();
    } else {
      // 第 1~4 维局间结算 -> 同一套 #screenSettle 模板平滑承接，主按钮直达下一维！
      SoundEngine.roundClear();
      renderEvalInterStepScreen(nextIdx);
    }
    return;
  }

  // 分支 B：自由选关单局结算变体（第 6 节 & P2）
  SoundEngine.gameClear(grade);
  renderSingleGameSettleScreen(lastSettleSnapshot);
}

// 变体 1：五维测评完成总报告（或从首页「查看完整报告 ›」进入）
function renderFullEvalSettleScreen() {
  const snap = getRadarSnapshot();
  if (snap.litCount === 0) {
    goHome();
    return;
  }

  document.getElementById('settleEvalSegWrap').classList.remove('show');
  document.getElementById('settleBigScore').textContent = String(snap.avgScore);

  const bundle = getReportPersonaBundle(snap.map, snap.avgScore);
  const pRow = document.getElementById('settlePersonaRow');
  const pTitle = document.getElementById('settlePersonaTitle');
  const pBadge = document.getElementById('settleTierBadge');
  const skewPill = document.getElementById('settleSkewPill');
  if (pRow && pTitle && pBadge) {
    pRow.style.display = 'inline-flex';
    pTitle.textContent = bundle.title;
    pBadge.textContent = bundle.badge;
  }
  document.getElementById('settleConclusion').textContent = `${bundle.roast} · ${bundle.comment}`;

  // 五维雷达卡
  const radarCard = document.getElementById('settleRadarCard');
  radarCard.style.display = 'flex';
  renderClayRadarSvg('settleRadarMount', snap, { compact: false });
  if (skewPill) {
    skewPill.style.display = 'inline-flex';
    skewPill.textContent = bundle.skewTag;
  }

  // 五维分数条 + 单一最弱项浅品红底高亮（优化 10 & P0）
  const barsCard = document.getElementById('settleDimBarsCard');
  barsCard.style.display = 'flex';
  document.getElementById('settleSingleCard').style.display = 'none';

  const litDimsWithOrder = DIMS
    .map((d, idx) => ({ ...d, idx, lit: snap.dims[d.key].lit, score: snap.dims[d.key].score }))
    .filter(x => x.lit);

  // 若最低分并列，只标五维固定顺序靠前的那一项，保证唯一最弱项不刷屏
  let weakestKey = null;
  if (litDimsWithOrder.length >= 1) {
    const sortedWeak = litDimsWithOrder.slice().sort((a, b) => (a.score - b.score) || (a.idx - b.idx));
    weakestKey = sortedWeak[0].key;
  }

  const listEl = document.getElementById('settleDimBarsList');
  listEl.innerHTML = DIMS.map(d => {
    const info = snap.dims[d.key];
    const isWeak = info.lit && d.key === weakestKey && snap.litCount >= 2;
    const pct = info.lit ? Math.max(6, Math.min(100, info.score)) : 0;
    const valHtml = info.lit
      ? `${info.score}${isWeak ? '<span class="weakest-tag">· 最弱</span>' : ''}`
      : '<span style="color:var(--muted);font-weight:700">未测</span>';

    return `
      <div class="dim-bar-row ${isWeak ? 'is-weakest' : ''}">
        <span class="dim-bar-name">${d.label}</span>
        <div class="dim-bar-track">
          <div class="dim-bar-fill" style="width:${pct}%;background:${d.color}"></div>
        </div>
        <span class="dim-bar-val">${valHtml}</span>
      </div>
    `;
  }).join('');

  // 最弱项紧跟单推行动行：「先练抑制力：推荐『反向口令』 [去练 ›]」
  const weakActionEl = document.getElementById('settleWeakestAction');
  if (weakestKey) {
    const weakDim = DIM_MAP[weakestKey];
    const recFw = FRAMEWORKS.find(fw => fw.homeDim === weakestKey) || FRAMEWORKS[0];
    weakActionEl.style.display = 'flex';
    weakActionEl.innerHTML = `
      <span>先练${weakDim.label}：推荐『${recFw.name}』</span>
      <button class="weakest-rec-btn" onclick="jumpToRecommendedPractice('${recFw.id}','${weakestKey}')">去练 ›</button>
    `;
  } else {
    weakActionEl.style.display = 'none';
  }

  // V6-03：5/5 测完态报告页主次按钮重构为强分享裂变 + 短板特训留存闭环
  const mainBtn = document.getElementById('settleMainBtn');
  const secBtn = document.getElementById('settleSecBtn');
  const thirdLink = document.getElementById('settleThirdLink');

  if (snap.full) {
    mainBtn.textContent = '发给好友测同题 PK / 晒出五维战绩 →';
    mainBtn.onclick = () => { if (!isSettleGuarded()) openShareCardModal('eval'); };

    const recFw = weakestKey ? (FRAMEWORKS.find(fw => fw.homeDim === weakestKey) || FRAMEWORKS[0]) : FRAMEWORKS[0];
    secBtn.textContent = `开启今日短板特训（练${weakestKey ? DIM_MAP[weakestKey].label : '五维'}）`;
    secBtn.onclick = () => {
      if (isSettleGuarded()) return;
      jumpToRecommendedPractice(recFw.id, weakestKey || 'attention');
    };

    thirdLink.style.display = 'inline-block';
    thirdLink.textContent = '再测一次 · 回首页';
    thirdLink.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      sessionCtx = { type: 'free', returnToFramework: false };
      goHome();
    };
  } else {
    mainBtn.textContent = `继续测完剩余 ${snap.remainCount} 维 →`;
    mainBtn.onclick = () => { if (!isSettleGuarded()) startOrResumeEval(false); };

    secBtn.textContent = '回首页看看';
    secBtn.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      sessionCtx = { type: 'free', returnToFramework: false };
      goHome();
    };

    thirdLink.style.display = 'inline-block';
    thirdLink.textContent = '生成五维报告海报';
    thirdLink.onclick = () => { if (!isSettleGuarded()) openShareCardModal('eval'); };
  }

  showScreen('screenSettle');
}

function openFullEvalReport() {
  SoundEngine.click();
  renderFullEvalSettleScreen();
}

function jumpToRecommendedPractice(fwId, dimKey) {
  SoundEngine.click();
  const fw = FW_MAP[fwId] || FRAMEWORKS[0];
  const tag = fw.tags.find(t => t.dim === dimKey) || fw.tags[0];
  sessionCtx = { type: 'free', returnToFramework: false };
  launchTagGame(`${fw.id}:${tag.tagId}`, ensureTagSave(`${fw.id}:${tag.tagId}`).selLvl || 0);
}

// 变体 2：五维测评局间过渡（第 1~4 维刚结束，无弹窗，直接点「下一维 →」开玩下一局）
function renderEvalInterStepScreen(nextIdx) {
  const plan = save.eval.plan;
  const doneCount = plan.filter(x => x.done).length;
  const curInfo = lastSettleSnapshot;
  const nextStep = plan[nextIdx];
  const nextMeta = TAG_MAP[nextStep.tagKey];
  const nextDim = DIM_MAP[nextStep.dim];

  const segWrap = document.getElementById('settleEvalSegWrap');
  segWrap.classList.add('show');
  renderEvalSegBarsInto(
    'settleEvalSegBars',
    'settleEvalSegText',
    nextIdx,
    `已完成 ${doneCount}/5 维`,
    false
  );

  const pRow = document.getElementById('settlePersonaRow');
  if (pRow) pRow.style.display = 'none';
  const skewPill = document.getElementById('settleSkewPill');
  if (skewPill) skewPill.style.display = 'none';
  document.getElementById('settleBigScore').textContent = String(curInfo.score);
  // BUG-05：测评局间文案与按钮严格匹配，绝不出现“再来一局”矛盾文案
  const evalStepComment = curInfo.score >= 85
    ? '发挥出色，乘胜挑战下一维！'
    : (curInfo.score >= 65 ? '稳步推进，继续挑战下一维！' : '热身完毕，继续挑战下一维！');
  document.getElementById('settleConclusion').textContent = `${DIM_MAP[curInfo.meta.dim].label}本局得分 · ${evalStepComment}`;

  document.getElementById('settleRadarCard').style.display = 'none';
  document.getElementById('settleDimBarsCard').style.display = 'none';

  const singleCard = document.getElementById('settleSingleCard');
  singleCard.style.display = 'flex';
  document.getElementById('settleSingleBestLine').textContent = `下一维（${nextIdx + 1}/5）：${nextDim.label} · ${nextMeta.shortTitle || nextMeta.name}`;
  // V80 P2：精简预告文案，消除末字孤立换行
  document.getElementById('settleSingleSubInfo').textContent = `下一关预告：${nextMeta.goalText} · 成绩已自动存档`;
  document.getElementById('settleMistakeWrap').style.display = 'none';

  const mainBtn = document.getElementById('settleMainBtn');
  mainBtn.textContent = `下一维：${nextDim.label} →`;
  mainBtn.onclick = () => {
    if (isSettleGuarded()) return;
    SoundEngine.click();
    sessionCtx = { type: 'eval', stepIdx: nextIdx };
    launchTagGame(nextStep.tagKey, nextStep.levelIdx);
  };

  const secBtn = document.getElementById('settleSecBtn');
  secBtn.textContent = '先回首页（进度已存）';
  secBtn.onclick = () => {
    if (isSettleGuarded()) return;
    SoundEngine.click();
    sessionCtx = { type: 'free', returnToFramework: false };
    goHome();
  };

  document.getElementById('settleThirdLink').style.display = 'none';
  showScreen('screenSettle');
}

// 变体 3：自由选关单局结算（第 6 节 & P2：本局得分 + 短评 + 本维最佳 vs 本次；主按钮「再来一局」，次按钮「换个游戏」，第三文字链「回首页」）
function renderSingleGameSettleScreen(info) {
  const pRow = document.getElementById('settlePersonaRow');
  if (pRow) pRow.style.display = 'none';
  const skewPill = document.getElementById('settleSkewPill');
  if (skewPill) skewPill.style.display = 'none';
  document.getElementById('settleEvalSegWrap').classList.remove('show');
  document.getElementById('settleBigScore').textContent = String(info.score);
  document.getElementById('settleConclusion').textContent = getSingleGameShortComment(info.score, info.isNewRecord);

  document.getElementById('settleRadarCard').style.display = 'none';
  document.getElementById('settleDimBarsCard').style.display = 'none';

  const isPassed = info.score >= SCORE_CONFIG.grades.C;
  const canLevelUp = isPassed && info.levelIdx < 5;

  const singleCard = document.getElementById('settleSingleCard');
  singleCard.style.display = 'flex';
  const dimObj = DIM_MAP[info.meta.dim];
  document.getElementById('settleSingleBestLine').textContent = canLevelUp
    ? `🎉 L${info.levelIdx + 1} 达标通关！已解锁 L${info.levelIdx + 2}`
    : `本维最佳 ${info.dimBest} · 本次 ${info.score}`;
  document.getElementById('settleSingleSubInfo').textContent = `${info.meta.shortTitle || info.meta.name}（${info.levelLabel} · ${dimObj.label}）· ${info.metricText}`;

  const mistakeWrap = document.getElementById('settleMistakeWrap');
  const revList = document.getElementById('reviewList');
  revList.style.display = 'none';
  if (info.mistakes && info.mistakes.length > 0) {
    mistakeWrap.style.display = 'block';
    document.getElementById('reviewTitleText').textContent = `查看本局失误复盘（${info.mistakes.length} 处）▾`;
    revList.innerHTML = info.mistakes.map(m => `<li>${m}</li>`).join('');
  } else {
    mistakeWrap.style.display = 'none';
  }

  // V6-04：全站 17 款游戏统一 L1-L5 达标通关后主按钮自动晋升下一档
  const mainBtn = document.getElementById('settleMainBtn');
  if (canLevelUp) {
    const nextLvl = info.levelIdx + 1;
    mainBtn.textContent = `挑战下一档：L${nextLvl + 1} →`;
    mainBtn.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      ensureTagSave(info.tagKey).selLvl = nextLvl;
      persistSave();
      sessionCtx = { type: 'free', returnToFramework: true };
      launchTagGame(info.tagKey, nextLvl);
    };
  } else {
    mainBtn.textContent = `再来一局（L${info.levelIdx + 1}）`;
    mainBtn.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      sessionCtx = { type: 'free', returnToFramework: true };
      launchTagGame(info.tagKey, info.levelIdx);
    };
  }

  const secBtn = document.getElementById('settleSecBtn');
  secBtn.textContent = '换个游戏';
  secBtn.onclick = () => {
    if (isSettleGuarded()) return;
    SoundEngine.click();
    sessionCtx = { type: 'free', returnToFramework: false };
    openLibraryScreen(info.meta.dim);
  };

  const thirdLink = document.getElementById('settleThirdLink');
  thirdLink.style.display = 'inline-block';
  if (canLevelUp) {
    thirdLink.textContent = `重玩当前 L${info.levelIdx + 1}`;
    thirdLink.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      sessionCtx = { type: 'free', returnToFramework: true };
      launchTagGame(info.tagKey, info.levelIdx);
    };
  } else {
    thirdLink.textContent = '回首页';
    thirdLink.onclick = () => {
      if (isSettleGuarded()) return;
      SoundEngine.click();
      sessionCtx = { type: 'free', returnToFramework: false };
      goHome();
    };
  }

  showScreen('screenSettle');
}

function toggleReviewList() {
  const l = document.getElementById('reviewList');
  if (!l) return;
  l.style.display = l.style.display === 'none' ? 'block' : 'none';
}

// =====================================================================
// 9. 设置弹窗、无障碍开关、5击版本号开发者暗门 & 粘土风 3× 高清报告海报
// =====================================================================
function openSettingsModal() {
  SoundEngine.click();
  syncSettingsUi();
  openModalWithPause('modalSettings');
}

function syncSettingsUi() {
  document.getElementById('btnSetBgm').textContent = SoundEngine.isBgmOn() ? '开启中' : '已关闭';
  document.getElementById('btnSetSfx').textContent = SoundEngine.isSfxOn() ? '开启中' : '已关闭';
  document.getElementById('btnSetVib').textContent = SoundEngine.isVibOn() ? '开启中' : '已关闭';
  const motionTxt = reduceMotionPref === 'on' ? '已开启' : (reduceMotionPref === 'off' ? '标准动效' : '跟随系统');
  document.getElementById('btnSetMotion').textContent = motionTxt;
  const devBtn = document.getElementById('btnSetDevL6');
  if (devBtn) devBtn.textContent = devUnlockAllLevels ? '已全开 L1~L6' : '按通关解锁';
  const trk = document.getElementById('trackerSummary');
  if (trk) trk.textContent = Tracker.getSummary();
}

function handleVersionSecretTap() {
  secretTapCount++;
  if (secretTapResetTimer) window.clearTimeout(secretTapResetTimer);
  secretTapResetTimer = window.setTimeout(() => { secretTapCount = 0; }, 2500);
  if (secretTapCount >= 5) {
    secretTapCount = 0;
    const box = document.getElementById('devMenuBox');
    if (box) {
      const hidden = box.style.display === 'none';
      box.style.display = hidden ? 'flex' : 'none';
      SoundEngine.roundClear();
      showToast(hidden ? '已展开开发者调试面板' : '已收起开发者调试面板');
    }
  }
}

function toggleDevUnlockAll() {
  SoundEngine.click();
  devUnlockAllLevels = !devUnlockAllLevels;
  localStorage.setItem('pf_dev_unlock_l6', devUnlockAllLevels ? '1' : '0');
  syncSettingsUi();
  if (document.getElementById('screenFramework').classList.contains('active')) renderFrameworkScreen();
}

function requestResetEvalProgress() {
  SoundEngine.click();
  closeModal('modalSettings');
  openConfirmModal(
    '确认重置测评与本地进度？',
    '将清空五维得分、历史记录与未完成进度，回到全新未测首页。',
    '确认重置',
    confirmResetNewbieState
  );
}

function confirmResetNewbieState() {
  SoundEngine.click();
  resetAllSaveForTest();
  closeModal('modalSettings');
  sessionCtx = { type: 'free', returnToFramework: false };
  goHome();
  showToast('已恢复全新未测首页');
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function openShareCardModal() {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  const bundle = getReportPersonaBundle(snap.map, snap.avgScore ?? 0);
  const canvas = document.getElementById('shareCardCanvas');
  const dpr = 3, W = 330, H = 468;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const FONT = '"DIN Alternate", "PingFang SC", "Microsoft YaHei", sans-serif';

  // 粘土风柔和浅紫底板
  ctx.fillStyle = '#F4F1FA';
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, 12, 12, W - 24, H - 24, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // V7.9 顶部主紫大卡：超大号反差人设称号 + 右上角总分与8档徽章 + 毒舌/逗比点评
  drawRoundedRect(ctx, 22, 22, W - 44, 102, 20);
  const topGrad = ctx.createLinearGradient(22, 22, W - 22, 124);
  topGrad.addColorStop(0, '#7C3AED');
  topGrad.addColorStop(1, '#5B21B6');
  ctx.fillStyle = topGrad;
  ctx.fill();

  // 左上角副标
  ctx.textAlign = 'left';
  ctx.fillStyle = '#DDD6FE';
  ctx.font = `800 10px ${FONT}`;
  ctx.fillText('五维脑力 · 偏科人设报告', 34, 42);

  // 右上角总分 + 8档徽章胶囊
  const badgeText = `${bundle.avg}分 · ${bundle.badge}`;
  ctx.font = `900 10.5px ${FONT}`;
  const bW = Math.min(138, ctx.measureText(badgeText).width + 18);
  drawRoundedRect(ctx, W - 34 - bW, 29, bW, 21, 10.5);
  ctx.fillStyle = '#FBBF24';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3B1470';
  ctx.fillText(badgeText, W - 34 - bW / 2, 43);

  // 中央超大号反差人设称号
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  const titleFontSz = bundle.title.length >= 10 ? 19 : (bundle.title.length >= 8 ? 22 : 25);
  ctx.font = `900 ${titleFontSz}px ${FONT}`;
  ctx.fillText(bundle.title, W / 2, 79);

  // 人设毒舌/逗比金句
  ctx.fillStyle = '#F5F3FF';
  ctx.font = `700 10.5px ${FONT}`;
  const roastTxt = bundle.roast.length > 26 ? bundle.roast.slice(0, 25) + '…' : bundle.roast;
  ctx.fillText(roastTxt, W / 2, 105);

  // 中部五维雷达图（严格同序同色）
  const cx = W / 2, cy = 226, R = 65;
  const angles = DIMS.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
  const pt = (ratio, i) => [cx + Math.cos(angles[i]) * R * ratio, cy + Math.sin(angles[i]) * R * ratio];

  [1.0, 0.66, 0.33].forEach((ringR, idx) => {
    ctx.beginPath();
    DIMS.forEach((_, i) => {
      const [px, py] = pt(ringR, i);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    if (idx === 0) { ctx.fillStyle = 'rgba(237,233,254,0.35)'; ctx.fill(); }
    ctx.strokeStyle = '#EDE9FE';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });

  ctx.beginPath();
  DIMS.forEach((d, i) => {
    const info = snap.dims[d.key];
    const [ux, uy] = info.lit ? pt(Math.max(0.12, info.score / 100), i) : [cx, cy];
    if (i === 0) ctx.moveTo(ux, uy); else ctx.lineTo(ux, uy);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(124, 58, 237, 0.28)';
  ctx.fill();
  ctx.strokeStyle = '#7C3AED';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const offsets = [[0, -80], [88, -24], [58, 80], [-58, 80], [-88, -24]];
  DIMS.forEach((d, i) => {
    const info = snap.dims[d.key];
    if (info.lit) {
      const [ux, uy] = pt(Math.max(0.12, info.score / 100), i);
      ctx.beginPath();
      ctx.arc(ux, uy, 4.3, 0, Math.PI * 2);
      ctx.fillStyle = '#7C3AED';
      ctx.fill();
    }
    const lx = cx + offsets[i][0], ly = cy + offsets[i][1];
    ctx.fillStyle = '#4A148C';
    ctx.font = `800 11px ${FONT}`;
    ctx.fillText(`${d.label} ${info.lit ? info.score : '未测'}`, lx, ly + 4);
  });

  // 雷达图下方：偏科指数胶囊 + 8档防撞车随机评语
  ctx.font = `900 10.5px ${FONT}`;
  const skewW = Math.max(96, ctx.measureText(bundle.skewTag).width + 20);
  drawRoundedRect(ctx, W / 2 - skewW / 2, 324, skewW, 20, 10);
  ctx.fillStyle = bundle.isBalanced ? '#E0F2FE' : '#FCE7F3';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = bundle.isBalanced ? '#0369A1' : '#BE185D';
  ctx.fillText(bundle.skewTag, W / 2, 338);

  ctx.fillStyle = '#5B527A';
  ctx.font = `700 10px ${FONT}`;
  const cmtTxt = bundle.comment.length > 26 ? bundle.comment.slice(0, 25) + '…' : bundle.comment;
  ctx.fillText(`“${cmtTxt}”`, W / 2, 358);

  // V7.9 底部体验码占位区 + 人设专属 PK 挑衅金句
  drawRoundedRect(ctx, 22, 370, W - 44, 56, 14);
  ctx.fillStyle = '#EDE9FE';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3B1470';
  ctx.font = `900 11px ${FONT}`;
  const pkHook1 = bundle.pkHook.length > 18 ? bundle.pkHook.slice(0, 18) : bundle.pkHook;
  const pkHook2 = bundle.pkHook.length > 18 ? bundle.pkHook.slice(18, 36) : '扫码同题 PK，看看你是哪种偏科人设';
  ctx.fillText(pkHook1, 32, 392);
  ctx.fillStyle = '#6E6890';
  ctx.font = `700 10px ${FONT}`;
  ctx.fillText(pkHook2, 32, 412);
  drawRoundedRect(ctx, W - 74, 378, 40, 40, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#7C3AED';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7C3AED';
  ctx.font = `900 9px ${FONT}`;
  ctx.fillText('体验码', W - 54, 401);

  ctx.fillStyle = '#6E6890';
  ctx.font = `700 9.5px ${FONT}`;
  ctx.fillText('适龄 8+ · 娱乐训练结果，不构成医学评估', W / 2, 444);

  try {
    document.getElementById('shareCardImg').src = canvas.toDataURL('image/png');
  } catch {}
  openModalWithPause('modalShareCard');
}

function shareToWechatOrCopy() {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  const bundle = getReportPersonaBundle(snap.map, snap.avgScore ?? 0);
  const shareUrl = window.location.href.split('?')[0];
  const shareText = `我的五维脑力人设是【${bundle.title}】（${bundle.avg}分·${bundle.badge}，${bundle.skewTag}）！${bundle.pkHook} 👉 ${shareUrl}`;
  if (Tracker.report) {
    Tracker.report('share_action', { share_scene: 'report_poster', avg_score: bundle.avg, persona_id: bundle.personaKey });
  }
  if (typeof wx !== 'undefined' && wx.shareAppMessage) {
    wx.shareAppMessage({ title: shareText });
    return;
  }
  // V80.2：同步弹出 Toast + 下载海报，异步剪贴板复制绝不阻塞提示
  downloadShareCardPng(true);
  showToast('✅ 挑战口令已复制、海报已保存，去微信粘贴即可发给好友！', 3200);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
  } catch {}
}

// BUG-07：支持 PC 端一键下载五维报告海报 PNG
function downloadShareCardPng(silent = false) {
  if (!silent) {
    SoundEngine.click();
    showToast('✅ 报告海报已保存，可直接发给好友', 2600);
  }
  const img = document.getElementById('shareCardImg');
  if (!img || !img.src) return;
  const a = document.createElement('a');
  a.href = img.src;
  a.download = `五维脑力报告_${getTodayKey()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// 启动初始化
Tracker.track('session_start', { ver: '7.0-clay' });
renderHome();
