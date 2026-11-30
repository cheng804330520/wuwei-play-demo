// =====================================================================
// V6 界面与主流程控制器：
// - 新用户态 / 已测态双主页重排（PDF 第6-7页）
// - 游戏库二级页（P1-2 自动换行筛选条）+ 框架详情页（第10页独立标签存档与L1~L6进度）
// - P0-4 弹窗与切后台统一暂停保护
// - 五维随机抽标签测评、补短/扬长包、挑战包与种子PK、3×高清海报分享卡
// =====================================================================

let currentFrameworkId = 'seq_grid';
let currentTagKey = 'seq_grid:schulte';
let currentLevelIdx = 0;
let isGameInProgress = false;
let currentProgressPct = 0;
let currentMistakes = [];
let streakCount = 0;
let currentLibFilter = 'all';
let devUnlockAllLevels = localStorage.getItem('pf_dev_unlock_l6') === '1';

// 会话上下文：'free' | 'eval' | 'weakness' | 'strength' | 'challenge' | 'pk'
let sessionCtx = { type: 'free' };
let modalGuardUntil = 0;
let pendingConfirmAction = null;
let pendingNextStepAction = null;
let lastSettleSnapshot = null;
let lastGeneratedPk = null;
let pendingPkData = null;
let quickCdTimers = [];
let secretTapCount = 0;
let secretTapResetTimer = null;

function clearQuickCountdown() {
  quickCdTimers.forEach(id => window.clearTimeout(id));
  quickCdTimers = [];
  document.getElementById('quickCdOverlay')?.remove();
  if (GameClock.hasReason('quickcd')) GameClock.resume('quickcd');
}

function showToast(msg, ms = 2100) {
  const el = document.getElementById('uiToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), ms);
}

function lockModalButtons(ms = 650) {
  modalGuardUntil = performance.now() + ms;
}
function isModalGuarded() {
  return performance.now() < modalGuardUntil;
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(screenId);
  if (el) el.classList.add('active');
  // 合并双层顶栏：非首页隐藏外层 top-bar，纵向有效空间提升 15%
  const shell = document.querySelector('.phone-shell');
  if (shell) shell.classList.toggle('in-subscreen', screenId !== 'screenHome');
  if (screenId !== 'screenPlay') {
    SoundEngine.setDucking(false);
    SoundEngine.setScene('home');
  }
}

function openModalWithPause(modalId) {
  if (isGameInProgress) GameClock.pause('modal');
  document.getElementById(modalId).classList.add('show');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('show');
  // 若没有任何其他遮罩层开启，恢复 modal 暂停锁
  const anyOpen = Array.from(document.querySelectorAll('.modal-mask.show')).length > 0;
  if (!anyOpen) GameClock.resume('modal');
}

// P0-4 切后台 / 来电中断自动硬暂停
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (isGameInProgress && document.getElementById('screenPlay').classList.contains('active')) {
      GameClock.pause('bg');
      document.getElementById('modalBgPause').classList.add('show');
    }
  }
});

function resumeFromBgPause() {
  SoundEngine.click();
  document.getElementById('modalBgPause').classList.remove('show');
  GameClock.resume('bg');
  const anyOpen = Array.from(document.querySelectorAll('.modal-mask.show')).length > 0;
  if (!anyOpen) GameClock.resume('modal');
}

// =====================================================================
// 1. 矢量 SVG 五维星盘绘制器（支持单标签星号注记、报告态可选常模说明）
// =====================================================================
function renderRadarSvg(mountId, snap, showNormLegend = false) {
  const mount = document.getElementById(mountId);
  if (!mount) return;
  const uid = mountId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cx = 170, cy = 114, R = 64;
  const angles = DIMS.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
  const pt = (rRatio, i) => [
    (cx + Math.cos(angles[i]) * R * rRatio).toFixed(1),
    (cy + Math.sin(angles[i]) * R * rRatio).toFixed(1)
  ];
  const polyPts = (rRatio) => DIMS.map((_, i) => pt(rRatio, i).join(',')).join(' ');

  const litDims = DIMS.filter(d => snap.dims[d.key].lit);
  let bestKey = null;
  if (litDims.length >= 2) {
    bestKey = litDims.slice().sort((a, b) => snap.map[b.key] - snap.map[a.key])[0].key;
  }

  const pillCenters = [
    { x: 170, y: 20, w: 104, h: 24 },
    { x: 286, y: 90, w: 98,  h: 24 },
    { x: 234, y: 192, w: 100, h: 24 },
    { x: 106, y: 192, w: 100, h: 24 },
    { x: 54,  y: 90, w: 98,  h: 24 }
  ];

  const axesSvg = DIMS.map((_, i) => {
    const [ox, oy] = pt(1, i);
    return `<line x1="${cx}" y1="${cy}" x2="${ox}" y2="${oy}" stroke="#CBD8E6" stroke-width="1.15" />`;
  }).join('');

  const userPts = DIMS.map((d, i) => {
    const info = snap.dims[d.key];
    const val = info.lit ? info.score : 20;
    const ratio = Math.max(0.18, Math.min(1, val / 100));
    return pt(ratio, i).join(',');
  }).join(' ');

  const nodes = DIMS.map((d, i) => {
    const info = snap.dims[d.key];
    const val = info.lit ? info.score : 20;
    const [nx, ny] = pt(Math.max(0.18, Math.min(1, val / 100)), i);
    if (!info.lit) {
      return `<circle cx="${nx}" cy="${ny}" r="4" fill="#FFF" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="2 1.5" />`;
    }
    const isBest = d.key === bestKey;
    return `<g>
      <circle cx="${nx}" cy="${ny}" r="${isBest ? 8 : 6.5}" fill="${d.color}" opacity="0.22" />
      <circle cx="${nx}" cy="${ny}" r="${isBest ? 4.6 : 4}" fill="${d.color}" stroke="#FFFFFF" stroke-width="1.8" />
    </g>`;
  }).join('');

  const centerBadge = snap.litCount > 0
    ? `<circle cx="${cx}" cy="${cy}" r="14" fill="#FFFFFF" stroke="#228BE6" stroke-width="1.6" />
       <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#1A365D" font-size="11.5" font-weight="900">${snap.avgScore}</text>`
    : '';

  const pillsSvg = DIMS.map((d, i) => {
    const c = pillCenters[i];
    const info = snap.dims[d.key];
    const x0 = (c.x - c.w / 2).toFixed(1);
    const y0 = (c.y - c.h / 2).toFixed(1);
    const scoreTxt = info.lit ? `${info.score}${info.singleTagOnly ? '*' : ''}` : '待亮';
    const scoreCol = info.lit ? d.color : '#64748B';
    return `<g>
      <rect x="${x0}" y="${y0}" width="${c.w}" height="${c.h}" rx="12" fill="${info.lit ? '#FFFFFF' : '#F8FAFC'}" stroke="${info.lit ? d.color : '#CBD5E1'}" stroke-width="${info.lit ? 1.5 : 1.1}" ${info.lit ? '' : 'stroke-dasharray="3 2"'} />
      <text x="${c.x}" y="${c.y + 4.2}" text-anchor="middle" font-size="11" font-weight="900" fill="#1A365D">${d.icon}${d.short} <tspan fill="${scoreCol}">${scoreTxt}</tspan></text>
    </g>`;
  }).join('');

  const legendH = showNormLegend ? 228 : 212;
  const normLegendSvg = showNormLegend
    ? `<text x="170" y="221" text-anchor="middle" font-size="9.5" font-weight="800" fill="#475569">--- 虚线环为 65 分常模参考 · 带 * 维度仅测过 1 个标签 ---</text>`
    : '';

  mount.innerHTML = `
    <svg class="star-svg-el" viewBox="0 0 340 ${legendH}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="poly_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#228BE6" stop-opacity="0.45" />
          <stop offset="52%" stop-color="#12B886" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#7950F2" stop-opacity="0.40" />
        </linearGradient>
      </defs>
      <polygon points="${polyPts(1)}" fill="#F4F9FF" stroke="#B8CCE0" stroke-width="1.4" />
      <polygon points="${polyPts(0.65)}" fill="none" stroke="#5A8DEE" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8" />
      <polygon points="${polyPts(0.35)}" fill="none" stroke="#D5E2EF" stroke-width="1" />
      ${axesSvg}
      <polygon points="${userPts}" fill="url(#poly_${uid})" stroke="#1971C2" stroke-width="2.3" stroke-linejoin="round" />
      ${nodes}
      ${centerBadge}
      ${pillsSvg}
      ${normLegendSvg}
    </svg>
  `;
}

// =====================================================================
// 2. 双态主页渲染（PDF 第 6-7 页：新用户态 vs 已测态）
// =====================================================================
function getSortedLitDims(snap) {
  return DIMS
    .filter(d => snap.dims[d.key].lit)
    .map(d => ({ key: d.key, label: d.label, score: snap.map[d.key], singleTagOnly: snap.dims[d.key].singleTagOnly }))
    .sort((a, b) => a.score - b.score); // 升序：最弱在前，最强在后
}

function renderHome() {
  refreshDailyRollover();
  const snap = getRadarSnapshot();
  const rank = getRankState();

  // 顶栏左侧状态，右侧仅留「设置」
  const rankDot = document.getElementById('uiRankDot');
  const rankTxt = document.getElementById('uiRankText');
  if (snap.litCount === 0) {
    rankDot.style.background = '#FFC53D';
    rankTxt.textContent = '五维脑力训练';
  } else if (!snap.full) {
    rankDot.style.background = '#38BDF8';
    rankTxt.textContent = `已点亮 ${snap.litCount}/5 维 · 已测平均 ${snap.avgScore}分`;
  } else {
    rankDot.style.background = rank.tier.color;
    rankTxt.textContent = `${rank.tier.icon} ${rank.tier.name} · 五维综合 ${snap.avgScore}分`;
  }

  const newbieBox = document.getElementById('homeNewbieView');
  const measuredBox = document.getElementById('homeMeasuredView');

  // 状态 A：新用户态（0 维点亮）——首屏可见模块不超过 3 个，无空雷达、无 0 打卡、无死锁卡、无 65 分常模字样
  if (snap.litCount === 0) {
    newbieBox.style.display = 'flex';
    measuredBox.style.display = 'none';
    document.getElementById('newbieColCount').textContent = `📖 图鉴画册 (${save.tujianCollection.length}/100)`;
    return;
  }

  // 状态 B：已测态（至少点亮 1 维）——雷达当主角
  newbieBox.style.display = 'none';
  measuredBox.style.display = 'flex';

  // 1) 雷达顶栏：未测满 5 维严格显示「已测平均 · 还差 X 维」，测满才显示「五维综合」
  const avgPill = document.getElementById('homeAvgPill');
  avgPill.textContent = snap.full
    ? `✨ 五维综合 ${snap.avgScore} 分`
    : `✨ 已测平均 ${snap.avgScore} 分 · 还差 ${snap.remainCount} 维`;

  renderRadarSvg('homeRadarMount', snap, false);

  const sorted = getSortedLitDims(snap);
  const conclEl = document.getElementById('homeConclusion');
  if (sorted.length >= 2) {
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];
    const singleNote = sorted.some(x => x.singleTagOnly) ? ' <span style="font-size:11px;color:#526273;font-weight:700">(*含仅测1标签维度)</span>' : '';
    conclEl.innerHTML = `🌟 最强：<b>${best.label} ${best.score}分</b> ｜ 🎯 最弱：<b>${worst.label} ${worst.score}分</b>${singleNote}`;
  } else {
    const only = sorted[0];
    conclEl.innerHTML = `已点亮 <b>${only.label} ${only.score}分</b>${only.singleTagOnly ? '（该维度仅测过 1 个标签）' : ''} · 再测 1 维解锁强弱对比`;
  }

  // 2) 未测满 5 维时保留断点续测次级条
  const resumeBar = document.getElementById('homeResumeEvalBar');
  if (!snap.full) {
    resumeBar.style.display = 'flex';
    document.getElementById('homeResumeEvalText').textContent = `继续点亮星盘（剩 ${snap.remainCount} 项）`;
  } else {
    resumeBar.style.display = 'none';
  }

  // 3) 今天先练这一款：按最弱维度单推 1 个框架（一屏只推一款，不给列表）
  const worstDim = sorted[0];
  const recFw = FRAMEWORKS.find(fw => fw.homeDim === worstDim.key) || FRAMEWORKS[0];
  document.getElementById('recKicker').textContent = `🎯 今天先练这一款 · 针对最弱项「${worstDim.label}」`;
  document.getElementById('recFwName').textContent = `${recFw.icon} ${recFw.name}`;
  document.getElementById('recFwDesc').textContent = recFw.desc;
  document.getElementById('recGoBtn').onclick = () => openFrameworkScreen(recFw.id);

  // 4) 今日训练 X/3 · 累计打卡 X 天：有真实非零数字才展示
  const realStatsEl = document.getElementById('homeRealStatsLine');
  const days = (save.daily.checkinDates || []).length;
  if (save.daily.playedCount > 0 || days > 0) {
    realStatsEl.style.display = 'block';
    realStatsEl.textContent = `今日训练 ${save.daily.playedCount}/3 局 · 累计打卡 ${days} 天`;
  } else {
    realStatsEl.style.display = 'none';
  }

  // 5) 补短 / 扬长：未满 2 维只展示一行状态条，满 2 维才展开成两张活卡
  const stripEl = document.getElementById('homeTrackLockedStrip');
  const dualEl = document.getElementById('homeTrackDualRow');
  if (snap.litCount < 2) {
    stripEl.style.display = 'block';
    dualEl.style.display = 'none';
  } else {
    stripEl.style.display = 'none';
    dualEl.style.display = 'grid';
    const worst = sorted[0], best = sorted[sorted.length - 1];
    document.getElementById('dimWeakness').textContent = `${worst.label} · ${worst.score}分`;
    document.getElementById('pillWeakness').textContent = save.daily.weaknessDone ? '✓ 已练' : '去练3局 ›';
    document.getElementById('dimStrength').textContent = `${best.label} · ${best.score}分`;
    document.getElementById('pillStrength').textContent = save.daily.strengthDone ? '✓ 已练' : '冲高档 ›';
  }

  // 6) 二级折叠区：挑战包（没有五维综合分之前隐藏门槛数字！）+ 游戏库 + 图鉴册
  document.getElementById('homeFoldLibTitle').textContent = `🎲 全部游戏库（14 框架） & 图鉴 (${save.tujianCollection.length}/100)`;
  renderChallengeTierBtns('homeChallengeTiers', snap);
  renderFrameworkGridInto('homeLibMount');
}

function renderChallengeTierBtns(mountId, snap) {
  const box = document.getElementById(mountId);
  if (!box) return;
  box.innerHTML = '';
  CHALLENGE_PACK_TIERS.forEach(t => {
    const unlocked = t.reqScore === 0 || (snap.full && snap.avgScore >= t.reqScore);
    const btn = document.createElement('button');
    btn.className = 'ch-btn' + (unlocked ? '' : ' locked');
    // PDF 第 7 页规则：连闯的分数门槛在用户有综合分之前不展示数字！
    const subLabel = unlocked
      ? '开闯'
      : (snap.full ? `需${t.reqScore}分` : '测满解锁');
    btn.innerHTML = `<span>${t.count}关</span><small>${subLabel}</small>`;
    btn.onclick = () => {
      SoundEngine.click();
      if (!unlocked) {
        showToast(snap.full ? `五维综合达到 ${t.reqScore} 分即可开启 ${t.count} 关挑战` : '先测满 5 个维度获得五维综合分后开启');
        return;
      }
      startChallengePack(t.count);
    };
    box.appendChild(btn);
  });
}

function toggleFold(bodyId, arrowId) {
  SoundEngine.click();
  const body = document.getElementById(bodyId);
  const open = body.classList.toggle('open');
  const arr = document.getElementById(arrowId);
  if (arr) arr.textContent = open ? '收起 ▴' : '展开 ▾';
}

// =====================================================================
// 3. 游戏库二级页 & 框架卡片组（P1-2 自动换行六维筛选条 + 点亮分数严格同源）
// =====================================================================
function openLibraryScreen(filterKey = 'all') {
  SoundEngine.click();
  currentLibFilter = filterKey;
  renderFrameworkGridInto('pageLibMount');
  document.getElementById('libColBtn').textContent = `📖 我的 100 卡图鉴（已点亮 ${save.tujianCollection.length}/100）`;
  showScreen('screenLibrary');
}

function renderFrameworkGridInto(mountId) {
  const mount = document.getElementById(mountId);
  if (!mount) return;
  mount.innerHTML = '';
  const snap = getRadarSnapshot();

  // P1-2：自动换行筛选条，全部、速度、注意、抑制、记忆、灵活 六项一至两行完整显示
  const bar = document.createElement('div');
  bar.className = 'lib-filter-bar';
  const tabs = [
    { key: 'all', text: `全部 (${FRAMEWORKS.length})` },
    ...DIMS.map(d => ({ key: d.key, text: `${d.icon}${d.short}` }))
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
    // 若筛选单维度：同时展示主场在该维度的框架 + 含有归属该维度跨界标签的框架！
    const fws = currentLibFilter === 'all'
      ? FRAMEWORKS.filter(fw => fw.homeDim === dim.key)
      : FRAMEWORKS.filter(fw => fw.homeDim === dim.key || fw.tags.some(t => t.dim === dim.key));

    const dInfo = snap.dims[dim.key];
    const scoreBadge = dInfo.lit
      ? `${dInfo.score} 分${dInfo.singleTagOnly ? '（仅测1个标签）' : ''}`
      : '待点亮';

    const sec = document.createElement('div');
    sec.innerHTML = `<div class="dim-group-title"><span>${dim.icon} ${dim.label}（${fws.length} 框架）</span><span>${scoreBadge}</span></div>`;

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
        const hasBest = rec && rec.bestLabel;
        return `<span class="fw-mini-tag">${t.name}${hasBest ? ' ✓' : ''}</span>`;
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

// =====================================================================
// 4. 框架详情页（PDF 第 10 页：点框架先进入框架页，顶部切标签，独立最佳与独立 L1~L6 进度）
// =====================================================================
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

  // 顶部标签切换栏（多标签并排展示；单标签玩法自动收起冗余标签栏，界面一步到位！）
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
        <div style="font-size:10px;font-weight:700;opacity:0.86;margin-top:2px">${r.bestLabel ? r.bestLabel : '未挑战'}</div>
      </button>`;
    }).join('');
  }

  const dimObj = DIM_MAP[tag.dim];
  document.getElementById('fwTagGoal').textContent = `🎯 ${tag.goalText}`;
  document.getElementById('fwTagMeta').innerHTML = `
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">归属维度</div>
      <div class="prep-stat-val" style="color:${dimObj.color}">${dimObj.icon} ${dimObj.short}</div>
    </div>
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">最佳纪录</div>
      <div class="prep-stat-val">${rec.bestLabel || '待首秀'}</div>
    </div>
    <div class="prep-stat-cell">
      <div class="prep-stat-lbl">近期得分</div>
      <div class="prep-stat-val" style="color:#059669">${rec.latestScore !== null ? rec.latestScore + ' 分' : '未测'}</div>
    </div>
  `;

  // L1 ~ L6 等级进度（按标签独立记录）
  const lvlGrid = document.getElementById('fwLevelGrid');
  lvlGrid.innerHTML = tag.levels.map((lbl, idx) => {
    const unlocked = idx <= maxUnlocked;
    const active = idx === currentLevelIdx;
    return `<button class="lvl-btn ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" onclick="selectFrameworkLevel(${idx})">
      <span>${lbl.split(' ')[0]}</span>
      <small>${unlocked ? (lbl.split(' ').slice(1).join('') || '可挑战') : '🔒通关前档'}</small>
    </button>`;
  }).join('');

  // 图鉴问答专属：展示 100 卡图鉴收集册按钮
  const extraBox = document.getElementById('fwExtraActionBox');
  if (fw.id === 'tujian_quiz') {
    extraBox.style.display = 'block';
    extraBox.innerHTML = `<button class="btn btn-secondary" style="width:100%;padding:10px" onclick="openCollectionModal('全部')">📖 查看我的 100 卡图鉴（已点亮 ${save.tujianCollection.length}/100）</button>`;
  } else {
    extraBox.style.display = 'none';
    extraBox.innerHTML = '';
  }

  document.getElementById('fwStartBtn').textContent = `开始训练（${tag.levels[currentLevelIdx]}）→`;
}

function showTagRuleToast() {
  const tag = TAG_MAP[currentTagKey];
  if (!tag) return;
  SoundEngine.click();
  showToast(`难度系数 ×${tag.coef.toFixed(2)} · ${tag.demoDesc}`, 2800);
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
    showToast(`先在 L${maxUnlocked + 1} 取得 C 级(55分)及以上即可解锁下一档（也可在右上角设置里全开测试）`);
    return;
  }
  currentLevelIdx = idx;
  rec.selLvl = idx;
  persistSave();
  renderFrameworkScreen();
}

function startFromFrameworkPage() {
  SoundEngine.click();
  sessionCtx = { type: 'free', returnToFramework: true };
  launchTagGame(currentTagKey, currentLevelIdx);
}

// =====================================================================
// 5. 统一对局启动器（自动拦截首次三步引导，右上角常驻问号重看）
// =====================================================================
function launchTagGame(tagKey, levelIdx = 0, explicitSeed = null) {
  clearQuickCountdown();
  GameClock.clearAll();
  SoundEngine.setDucking(false);
  isGameInProgress = false;
  currentProgressPct = 0;
  currentMistakes = [];
  streakCount = 0;

  const meta = TAG_MAP[tagKey];
  currentFrameworkId = meta.frameworkId;
  currentTagKey = tagKey;
  currentLevelIdx = Math.max(0, Math.min(5, levelIdx));
  currentStageSeed = explicitSeed !== null
    ? (explicitSeed >>> 0)
    : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);

  // 动态切换场景化 BGM（警察抓小偷等追逃动作用轻快马林巴律动；静态看图/数字记忆用空灵呼吸音垫）
  const calmSet = new Set(['tujian_quiz', 'reverse_span', 'card_match']);
  const isCalm = calmSet.has(meta.frameworkId) || tagKey === 'memory_grid:instant';
  SoundEngine.setScene(isCalm ? 'calm' : 'fast');

  document.getElementById('playTitle').textContent = meta.fullTitle;
  const subEl = document.getElementById('playModeSub');
  const banner = document.getElementById('packBanner');
  const isPack = sessionCtx.type !== 'free';
  document.getElementById('btnRestart').style.visibility = isPack ? 'hidden' : 'visible';

  if (sessionCtx.type === 'eval') {
    const plan = save.eval.plan;
    const st = plan[sessionCtx.stepIdx];
    subEl.textContent = `五维测评 · 第 ${sessionCtx.stepIdx + 1}/5 局（${DIM_MAP[st.dim].label}）`;
    banner.classList.add('show');
    document.getElementById('packStepText').textContent = `测评进度：${sessionCtx.stepIdx + 1} / 5`;
    document.getElementById('packMetaText').textContent = '退出不丢已完成成绩';
  } else if (sessionCtx.type === 'weakness' || sessionCtx.type === 'strength') {
    subEl.textContent = sessionCtx.title;
    banner.classList.add('show');
    document.getElementById('packStepText').textContent = `${sessionCtx.title}：${sessionCtx.index + 1} / ${sessionCtx.items.length}`;
    document.getElementById('packMetaText').textContent = meta.levels[currentLevelIdx];
  } else if (sessionCtx.type === 'challenge') {
    subEl.textContent = sessionCtx.title;
    banner.classList.add('show');
    document.getElementById('packStepText').textContent = `连闯：第 ${sessionCtx.index + 1} / ${sessionCtx.items.length} 关`;
    document.getElementById('packMetaText').textContent = `${'❤️'.repeat(sessionCtx.lives)}${'🖤'.repeat(3 - sessionCtx.lives)} · C级过关`;
  } else if (sessionCtx.type === 'pk') {
    subEl.textContent = `⚔️ 好友同题 PK · ${sessionCtx.pkData.shortId}`;
    banner.classList.add('show');
    document.getElementById('packStepText').textContent = `PK进度：${sessionCtx.index + 1} / ${sessionCtx.items.length}`;
    document.getElementById('packMetaText').textContent = '同一种子同套题';
  } else {
    subEl.textContent = `${meta.levels[currentLevelIdx]} · 归属${DIM_MAP[meta.dim].label}`;
    banner.classList.remove('show');
  }

  showScreen('screenPlay');
  const stage = document.getElementById('playStage');
  stage.innerHTML = '';

  const startActualBoard = () => {
    Tracker.track('game_start', { tagKey, levelIdx: currentLevelIdx, ctx: sessionCtx.type });
    const [fwId, tId] = tagKey.split(':');
    if (fwId === 'disc_tap') runDiscTap(stage, tId, currentLevelIdx);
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
  };

  // PDF 第 8 页规则：每个标签第一次进入时走三步引导；复玩时采用 1.2s 快速 3-2-1 视觉倒计时秒开对局（轻触遮罩可立即跳过）
  if (GuideSystem.shouldShowFirstTime(tagKey)) {
    stage.innerHTML = `<div class="rule-banner">首次进入「${meta.fullTitle}」，请先完成简短三步引导</div>`;
    GuideSystem.open(tagKey, { replay: false, onFinish: startActualBoard });
  } else {
    startActualBoard();
    const skipQuick = window.__pfSkipQuickCd || meta.frameworkId === 'disc_tap';
    if (!skipQuick) {
      GameClock.pause('quickcd');
      const mask = document.createElement('div');
      mask.className = 'quick-cd-mask';
      mask.id = 'quickCdOverlay';
      mask.innerHTML = `<div class="quick-cd-num" id="quickCdNum">3</div><div style="font-size:12px;font-weight:800;color:#64748B;margin-top:8px">轻触立即开始</div>`;
      stage.appendChild(mask);
      const finishQuick = () => {
        clearQuickCountdown();
        const sgBtn = document.getElementById('sgStartBtn');
        if (sgBtn && document.getElementById('sgOverlay')?.style.display !== 'none') {
          sgBtn.click();
        }
      };
      mask.onclick = () => { SoundEngine.click(); finishQuick(); };
      SoundEngine.countdownStart(3);
      quickCdTimers.push(window.setTimeout(() => {
        const n = document.getElementById('quickCdNum');
        if (n) { n.textContent = '2'; SoundEngine.countdownStart(2); }
      }, 380));
      quickCdTimers.push(window.setTimeout(() => {
        const n = document.getElementById('quickCdNum');
        if (n) { n.textContent = '1'; SoundEngine.countdownStart(1); }
      }, 760));
      quickCdTimers.push(window.setTimeout(finishQuick, 1140));
    }
  }
}

// 对局顶栏右上角常驻「？」重看演示（自动触发 GameClock 暂停保护）
function openInGameGuideReplay() {
  SoundEngine.click();
  GuideSystem.open(currentTagKey, { replay: true });
}

function requestExitPlay() {
  SoundEngine.click();
  if (!isGameInProgress) {
    exitPlayCleanly();
    return;
  }
  openConfirmModal(
    sessionCtx.type === 'eval' ? '暂停退出五维测评？' : '确认退出当前对局？',
    sessionCtx.type === 'eval'
      ? '已完成局的成绩与点亮维度已保留；当前未打完的这一局不计分。'
      : '计时与画面已暂停。退出后本局未完成进度不计分。',
    '确认退出',
    exitPlayCleanly
  );
}

function exitPlayCleanly() {
  clearQuickCountdown();
  GameClock.clearAll();
  SoundEngine.setDucking(false);
  isGameInProgress = false;
  const backToFw = sessionCtx.type === 'free' && sessionCtx.returnToFramework;
  sessionCtx = { type: 'free' };
  if (backToFw) {
    renderFrameworkScreen();
    showScreen('screenFramework');
  } else {
    goHome();
  }
}

function requestRestartGame() {
  SoundEngine.click();
  if (!isGameInProgress) {
    launchTagGame(currentTagKey, currentLevelIdx);
    return;
  }
  openConfirmModal(
    '确认重新开始本局？',
    '当前对局已暂停。重开将放弃当前进度并重新发题。',
    '重新开始',
    () => launchTagGame(currentTagKey, currentLevelIdx)
  );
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
  clearQuickCountdown();
  GameClock.clearAll();
  SoundEngine.setDucking(false);
  isGameInProgress = false;
  renderHome();
  showScreen('screenHome');
}

// =====================================================================
// 6. 统一结算入口（标签独立存档 + 维度均值更新 + 测评/PK/挑战包分流）
// =====================================================================
function settleTagGame(opts) {
  clearQuickCountdown();
  GameClock.clearAll();
  SoundEngine.setDucking(false);
  SoundEngine.setScene('home');
  isGameInProgress = false;

  const {
    tagKey, levelIdx, score, metricText, numericVal, smallerBetter,
    unitText, ruleText = '', extraBadges = [], rawRecord = {}
  } = opts;

  const meta = TAG_MAP[tagKey];
  const grade = scoreToGrade(score);
  const levelLabel = `L${levelIdx + 1}`;
  refreshDailyRollover();

  const prevRank = getRankState();
  const prevDimInfo = getDimensionInfo(meta.dim);
  const rec = ensureTagSave(tagKey);

  // 1) 更新该标签独立最佳记录 & L1~L6 独立解锁进度
  let diffText = '已记为本标签最佳成绩';
  let isNewRecord = false;
  if (rec.bestNum === undefined) {
    rec.bestNum = numericVal;
    rec.bestLabel = `${levelLabel} ${metricText}`;
  } else if (smallerBetter ? numericVal < rec.bestNum : numericVal > rec.bestNum) {
    isNewRecord = true;
    diffText = `🔥 刷新「${meta.fullTitle}」最佳纪录！`;
    rec.bestNum = numericVal;
    rec.bestLabel = `${levelLabel} ${metricText}`;
  } else {
    diffText = `本标签最佳：${rec.bestLabel}`;
  }

  if (score >= SCORE_CONFIG.grades.C && levelIdx >= rec.unlockedLvl && rec.unlockedLvl < 5) {
    rec.unlockedLvl = levelIdx + 1;
  }

  // 2) 写入本标签近期有效成绩（测评或自由选关一视同仁更新标签分并点亮维度！）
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

  const newDimInfo = getDimensionInfo(meta.dim);
  const newRank = getRankState();
  const didRankUp = prevRank.unlocked && newRank.unlocked && newRank.tier.idx > prevRank.tier.idx;

  Tracker.track('game_complete', { tagKey, levelIdx, score, grade, ctx: sessionCtx.type });

  // 分支 A：五维能力测评
  if (sessionCtx.type === 'eval') {
    const plan = save.eval.plan;
    const st = plan[sessionCtx.stepIdx];
    st.done = true;
    st.score = score;
    save.eval.lastTagByDim[st.dim] = tagKey;
    persistSave();

    const nextIdx = plan.findIndex(x => !x.done);
    if (nextIdx === -1) {
      save.eval.active = false;
      save.eval.completedAt = Date.now();
      persistSave();
      SoundEngine.rankUp();
      openEvalResultModal();
    } else {
      SoundEngine.roundClear();
      openStepSummaryModal({
        progressLabel: `✨ 五维测评 · 已完成 ${plan.filter(x => x.done).length} / 5 局`,
        gameInfoLabel: `${meta.fullTitle} · ${metricText}`,
        mainScoreLabel: `${DIM_MAP[meta.dim].label} · 本局 ${score} 分`,
        grade,
        nextPreviewHtml: `<b>下一项测评：${TAG_MAP[plan[nextIdx].tagKey].fullTitle}（L${plan[nextIdx].levelIdx + 1}）</b><br/><span style="color:#475569">目标：${TAG_MAP[plan[nextIdx].tagKey].goalText}（查看期间不计时）</span>`,
        btnText: `开始下一局（${nextIdx + 1}/5）→`,
        onNext: () => {
          sessionCtx.stepIdx = nextIdx;
          launchTagGame(plan[nextIdx].tagKey, plan[nextIdx].levelIdx);
        }
      });
    }
    return;
  }

  // 分支 B：好友同题种子 PK
  if (sessionCtx.type === 'pk') {
    sessionCtx.results.push({ tagKey, dim: meta.dim, name: meta.fullTitle, levelLabel, grade, score, metricText });
    sessionCtx.index += 1;
    if (sessionCtx.index >= sessionCtx.items.length) {
      SoundEngine.gameClear('S');
      openPkCompareModal();
    } else {
      SoundEngine.roundClear();
      const nxt = sessionCtx.items[sessionCtx.index];
      openStepSummaryModal({
        progressLabel: `⚔️ 同题 PK · 已完成 ${sessionCtx.index} / ${sessionCtx.items.length} 关`,
        gameInfoLabel: `${meta.fullTitle} · ${metricText}`,
        mainScoreLabel: `本关换算 ${score} 分`,
        grade,
        nextPreviewHtml: `<b>下一关：${TAG_MAP[nxt.tagKey].fullTitle}（${nxt.lvlLabel}）</b>`,
        btnText: `进入第 ${sessionCtx.index + 1} 关 →`,
        onNext: () => launchTagGame(nxt.tagKey, nxt.levelIdx, nxt.stageSeed)
      });
    }
    return;
  }

  // 分支 C：补短 / 扬长 / 连闯挑战包推进
  if (sessionCtx.type === 'weakness' || sessionCtx.type === 'strength') {
    sessionCtx.results.push({ name: meta.fullTitle, levelLabel, grade, score, metricText });
    sessionCtx.index += 1;
    if (sessionCtx.index >= sessionCtx.items.length) {
      if (sessionCtx.type === 'weakness') save.daily.weaknessDone = true;
      else save.daily.strengthDone = true;
      persistSave();
    }
  } else if (sessionCtx.type === 'challenge') {
    const passed = score >= SCORE_CONFIG.grades.C;
    if (!passed) sessionCtx.lives -= 1;
    sessionCtx.results.push({ tagKey, name: meta.fullTitle, levelLabel, grade, score, metricText });
    sessionCtx.index += 1;
  }

  if (didRankUp) SoundEngine.rankUp();
  else {
    SoundEngine.gameClear(grade);
    const starCount = grade === 'S' ? 3 : (grade === 'A' ? 3 : (grade === 'B' ? 2 : 1));
    for (let s = 0; s < starCount; s++) {
      window.setTimeout(() => SoundEngine.starPop(s), 180 + s * 160);
    }
  }

  renderResultModal({
    tagKey, meta, levelIdx, levelLabel, score, grade, metricText,
    diffText, isNewRecord, ruleText, extraBadges, prevDimInfo, newDimInfo
  });
}

function renderResultModal(info) {
  lastSettleSnapshot = info;
  const badge = document.getElementById('resGrade');
  badge.textContent = info.grade;
  badge.style.background = gradeColor(info.grade);

  document.getElementById('resTitle').textContent = `${info.meta.fullTitle} · ${info.levelLabel}（归属${DIM_MAP[info.meta.dim].label}）`;
  document.getElementById('resMetric').textContent = `${info.score} 分 · ${info.metricText}`;

  const ruleBox = document.getElementById('resRuleBox');
  ruleBox.style.display = 'none';
  ruleBox.textContent = `${info.ruleText} ｜ 评级门槛：S≥95 · A 85~94 · B 70~84 · C 55~69 · D<55（0正确率≤10分）`;

  // 分项统计徽章（分开展示答错与超时、位置错与顺序错、细节题与知识题等）
  const chipsEl = document.getElementById('resStatChips');
  chipsEl.innerHTML = info.extraBadges.map(t => `<span class="stat-chip">${t}</span>`).join('');

  const packList = document.getElementById('resPackList');
  packList.style.display = 'none';
  packList.innerHTML = '';

  const isPackDone =
    ((sessionCtx.type === 'weakness' || sessionCtx.type === 'strength') && sessionCtx.index >= sessionCtx.items.length) ||
    (sessionCtx.type === 'challenge' && (sessionCtx.lives <= 0 || sessionCtx.index >= sessionCtx.items.length));

  if (isPackDone) {
    packList.style.display = 'flex';
    packList.innerHTML = sessionCtx.results.map((r, i) =>
      `<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800"><span>${i + 1}. ${r.name}</span><span>${r.score}分 (${r.grade})</span></div>`
    ).join('');
  }

  document.getElementById('resDiffBar').textContent = info.diffText;
  const dimName = DIM_MAP[info.meta.dim].label;
  const singleNote = info.newDimInfo.singleTagOnly ? '（该维度仅测过 1 个标签）' : '';
  document.getElementById('resDimLine').textContent = info.prevDimInfo.lit
    ? `${dimName}维度分：${info.prevDimInfo.score} → ${info.newDimInfo.score} 分${singleNote}`
    : `✨ 已点亮「${dimName}」维度：${info.newDimInfo.score} 分${singleNote}`;

  // 挑战包通关生成 PK 种子按钮
  const genPkBtn = document.getElementById('resBtnGenPk');
  const chCleared = sessionCtx.type === 'challenge' && sessionCtx.lives > 0 && sessionCtx.index >= sessionCtx.items.length;
  if (chCleared) {
    const totalDeciSec = Math.max(10, Math.round((performance.now() - sessionCtx.startMs) / 100));
    const encoded = PkCodec.encode({
      count: sessionCtx.count,
      masterSeed: sessionCtx.masterSeed,
      totalDeciSec,
      stages: sessionCtx.results
    });
    const avgScore = Math.round(sessionCtx.results.reduce((s, r) => s + r.score, 0) / sessionCtx.results.length);
    lastGeneratedPk = { ...encoded, count: sessionCtx.count, avgScore, totalSec: (totalDeciSec / 10).toFixed(1), results: sessionCtx.results.slice() };
    genPkBtn.style.display = 'block';
  } else {
    genPkBtn.style.display = 'none';
  }

  // 主行动按钮
  const mainBtn = document.getElementById('resMainCta');
  const snap = getRadarSnapshot();
  if ((sessionCtx.type === 'weakness' || sessionCtx.type === 'strength') && sessionCtx.index < sessionCtx.items.length) {
    mainBtn.textContent = `继续下一局（${sessionCtx.index + 1}/${sessionCtx.items.length}）→`;
    mainBtn.onclick = () => {
      closeModal('modalResult');
      const it = sessionCtx.items[sessionCtx.index];
      launchTagGame(it.tagKey, it.levelIdx);
    };
  } else if (sessionCtx.type === 'challenge' && sessionCtx.lives > 0 && sessionCtx.index < sessionCtx.items.length) {
    mainBtn.textContent = `进入下一关（${sessionCtx.index + 1}/${sessionCtx.items.length} · 剩${sessionCtx.lives}命）→`;
    mainBtn.onclick = () => {
      closeModal('modalResult');
      const it = sessionCtx.items[sessionCtx.index];
      launchTagGame(it.tagKey, it.levelIdx, it.stageSeed);
    };
  } else if (!snap.full) {
    mainBtn.textContent = `继续点亮五维星盘（还差 ${snap.remainCount} 维）→`;
    mainBtn.onclick = () => {
      closeModal('modalResult');
      sessionCtx = { type: 'free' };
      openEvalIntro(false);
    };
  } else {
    mainBtn.textContent = '返回框架选签页 ›';
    mainBtn.onclick = () => {
      closeModal('modalResult');
      sessionCtx = { type: 'free' };
      openFrameworkScreen(info.meta.frameworkId, info.meta.tagId);
    };
  }

  // 下一档按钮
  const nxtBtn = document.getElementById('resBtnNextLvl');
  const rec = ensureTagSave(info.tagKey);
  const maxUnlocked = devUnlockAllLevels ? 5 : rec.unlockedLvl;
  if (info.levelIdx < 5 && info.levelIdx + 1 <= maxUnlocked) {
    nxtBtn.disabled = false;
    nxtBtn.textContent = `挑战 L${info.levelIdx + 2}`;
  } else {
    nxtBtn.disabled = true;
    nxtBtn.textContent = info.levelIdx >= 5 ? '已是 L6' : '需≥55分解锁';
  }

  // 错题复盘
  const revTitle = document.getElementById('reviewTitleText');
  const revList = document.getElementById('reviewList');
  revList.style.display = 'none';
  if (currentMistakes.length === 0) {
    revTitle.textContent = '✓ 本局零失误，无需复盘';
    revList.innerHTML = '';
  } else {
    revTitle.textContent = `查看失误复盘（共 ${currentMistakes.length} 处）▾`;
    revList.innerHTML = currentMistakes.slice(0, 8).map(m => `<li>${m}</li>`).join('');
  }

  lockModalButtons(600);
  document.getElementById('modalResult').classList.add('show');
}

function toggleGradeRule() {
  const b = document.getElementById('resRuleBox');
  b.style.display = b.style.display === 'none' ? 'block' : 'none';
}
function toggleReviewList() {
  if (currentMistakes.length === 0) return;
  const l = document.getElementById('reviewList');
  l.style.display = l.style.display === 'none' ? 'block' : 'none';
}
function onResultReplay() {
  if (isModalGuarded()) return;
  SoundEngine.click();
  closeModal('modalResult');
  sessionCtx = { type: 'free', returnToFramework: true };
  launchTagGame(currentTagKey, currentLevelIdx);
}
function onResultNextLevel() {
  if (isModalGuarded()) return;
  SoundEngine.click();
  closeModal('modalResult');
  sessionCtx = { type: 'free', returnToFramework: true };
  const nextL = Math.min(5, currentLevelIdx + 1);
  ensureTagSave(currentTagKey).selLvl = nextL;
  persistSave();
  launchTagGame(currentTagKey, nextL);
}
function onResultHome() {
  if (isModalGuarded()) return;
  SoundEngine.click();
  closeModal('modalResult');
  sessionCtx = { type: 'free' };
  goHome();
}

// =====================================================================
// 7. 五维测评确认与推进（首次测评与重新测评统一固定 5 款黄金代表作 L3！）
// =====================================================================
function openEvalIntro(forceNew = false) {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  if (forceNew || !save.eval.active) {
    const newPlan = buildFixedEvalPlan();
    if (!forceNew && snap.litCount > 0 && snap.litCount < 5) {
      // 断点续测：已点亮的维度直接标记 done，只测剩余未点亮的维度！
      newPlan.forEach(st => {
        if (snap.dims[st.dim].lit) {
          st.done = true;
          st.score = snap.dims[st.dim].score;
        }
      });
    }
    save.eval.plan = newPlan;
    save.eval.active = true;
    persistSave();
  }

  const remaining = save.eval.plan.filter(s => !s.done);
  const previewNames = remaining.map(s => `${DIM_MAP[s.dim].icon}${DIM_MAP[s.dim].short}【${TAG_MAP[s.tagKey].fullTitle} L${s.levelIdx + 1}】`).join(' → ');
  document.getElementById('evalIntroTitle').textContent = forceNew
    ? '🎯 重新标准测评五维（全员 L3）'
    : (remaining.length < 5 ? `继续点亮星盘（剩 ${remaining.length} 维）` : '五维脑力标准测评（L3）');
  document.getElementById('evalIntroList').innerHTML = `
    <b>本次固定标准题组（全员 L3 进阶档）：</b><br/>${previewNames}
  `;
  openModalWithPause('modalEvalIntro');
}

function startOrResumeEval() {
  SoundEngine.click();
  closeModal('modalEvalIntro');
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

function openStepSummaryModal(cfg) {
  const snap = getRadarSnapshot();
  document.getElementById('evalStepProgress').textContent = cfg.progressLabel;
  document.getElementById('evalStepGameInfo').textContent = cfg.gameInfoLabel;
  document.getElementById('evalStepDimScore').textContent = cfg.mainScoreLabel;
  const badge = document.getElementById('evalStepGradeBadge');
  badge.textContent = cfg.grade;
  badge.style.background = gradeColor(cfg.grade);
  renderRadarSvg('evalStepRadarMount', snap, false);
  document.getElementById('evalStepNext').innerHTML = cfg.nextPreviewHtml;
  document.getElementById('evalStepNextBtn').textContent = cfg.btnText;
  pendingNextStepAction = cfg.onNext;
  lockModalButtons(600);
  document.getElementById('overlayEvalStep').classList.add('show');
}

function proceedNextStep() {
  if (isModalGuarded()) return;
  SoundEngine.click();
  document.getElementById('overlayEvalStep').classList.remove('show');
  const fn = pendingNextStepAction;
  pendingNextStepAction = null;
  if (fn) fn();
}

function pauseStepToHome() {
  if (isModalGuarded()) return;
  SoundEngine.click();
  pendingNextStepAction = null;
  document.getElementById('overlayEvalStep').classList.remove('show');
  sessionCtx = { type: 'free' };
  goHome();
}

function openEvalResultModal() {
  const snap = getRadarSnapshot();
  const rank = getRankState();
  const persona = getBrainPersona(snap.map);
  document.getElementById('evalResPersonaTitle').textContent = persona.fullTitle;
  document.getElementById('evalResPersonaDesc').textContent = persona.desc;
  document.getElementById('evalResHeadline').textContent = `${rank.tier.icon} ${rank.tier.name} · ${snap.headlineLabel} ${snap.avgScore} 分`;
  renderRadarSvg('evalResRadarMount', snap, true);

  // 标注每局抽中的具体「框架名 · 标签名」及单标签注记
  document.getElementById('evalResPlanDetails').innerHTML = save.eval.plan.map(st => {
    const t = TAG_MAP[st.tagKey];
    const info = snap.dims[st.dim];
    return `<div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;color:#243447">
      <span>${DIM_MAP[st.dim].icon}${DIM_MAP[st.dim].label}：${t.fullTitle}</span>
      <span><b>${info.score}分</b>${info.singleTagOnly ? ' <small style="color:#64748B">(仅测1标签)</small>' : ''}</span>
    </div>`;
  }).join('');

  lockModalButtons(650);
  document.getElementById('modalEvalResult').classList.add('show');
}

// =====================================================================
// 8. 补短包 / 扬长包 / 连闯挑战包 / 好友同题 PK
// =====================================================================
function startRecommendPack(mode) {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  const sorted = getSortedLitDims(snap);
  if (sorted.length < 2) { openEvalIntro(false); return; }

  let items = [];
  if (mode === 'weakness') {
    const d1 = sorted[0].key, d2 = sorted[1].key;
    const pool = [...ALL_TAGS.filter(t => t.dim === d1), ...ALL_TAGS.filter(t => t.dim === d2)];
    const sh = seededShuffle(pool, makeRng(Date.now()));
    items = sh.slice(0, 3).map(t => ({ tagKey: t.tagKey, levelIdx: ensureTagSave(t.tagKey).selLvl || 0 }));
  } else {
    const best = sorted[sorted.length - 1].key;
    const pool = seededShuffle(ALL_TAGS.filter(t => t.dim === best), makeRng(Date.now()));
    items = pool.slice(0, 3).map(t => ({
      tagKey: t.tagKey,
      levelIdx: Math.min(5, (ensureTagSave(t.tagKey).unlockedLvl || 0))
    }));
  }

  sessionCtx = {
    type: mode,
    title: mode === 'weakness' ? '🎯 补短训练包' : '🚀 扬长挑战包',
    items, index: 0, results: [], startMs: performance.now()
  };
  launchTagGame(items[0].tagKey, items[0].levelIdx);
}

function startChallengePack(count) {
  const masterSeed = Math.floor(Math.random() * 65536);
  const queue = PkCodec.buildQueueFromSeed(count, masterSeed);
  sessionCtx = {
    type: 'challenge',
    title: `⚡ ${count} 关挑战包`,
    count, masterSeed, items: queue, index: 0, lives: 3, results: [], startMs: performance.now()
  };
  launchTagGame(queue[0].tagKey, queue[0].levelIdx, queue[0].stageSeed);
}

function onResultGenPk() {
  if (!lastGeneratedPk) return;
  SoundEngine.click();
  document.getElementById('pkShareTitle').textContent = `${lastGeneratedPk.count} 关同题挑战 · 均分 ${lastGeneratedPk.avgScore} 分`;
  document.getElementById('pkCodeBox').textContent = lastGeneratedPk.fullCode;
  document.getElementById('modalPkShare').classList.add('show');
}

function copyPkInvite() {
  if (!lastGeneratedPk) return;
  SoundEngine.click();
  const baseUrl = window.location.href.split('?')[0].split('#')[0];
  const link = `${baseUrl}?pk=${encodeURIComponent(lastGeneratedPk.fullCode)}`;
  const text = `同一套题，敢应战吗？种子 ${lastGeneratedPk.fullCode} ，直达链接：${link}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('已复制 PK 口令与直达链接！')).catch(() => showToast('请长按复制上方种子码'));
  } else showToast('请长按复制上方种子码');
}

function openPkInputModal() {
  SoundEngine.click();
  document.getElementById('pkInputText').value = '';
  openModalWithPause('modalPkInput');
}

function submitPkInput() {
  SoundEngine.click();
  const parsed = PkCodec.decode(document.getElementById('pkInputText').value.trim());
  if (!parsed) { showToast('未识别到有效的 V6 同题 PK 种子码'); return; }
  closeModal('modalPkInput');
  openPkLandingModal(parsed);
}

function openPkLandingModal(pkData) {
  pendingPkData = pkData;
  document.getElementById('pkLandTitle').textContent = pkData.expired ? '该挑战种子已超 7 天有效期' : `好友发起 ${pkData.count} 关同题 PK！`;
  document.getElementById('pkLandList').innerHTML = pkData.items.map((it, i) =>
    `<div style="display:flex;justify-content:space-between"><span>${i + 1}. ${TAG_MAP[it.tagKey].fullTitle}</span><span>${it.lvlLabel}</span></div>`
  ).join('');
  const btn = document.getElementById('pkLandStartBtn');
  if (pkData.expired) {
    btn.textContent = '去测我的五维星盘 →';
    btn.onclick = () => { closeModal('modalPkLanding'); openEvalIntro(false); };
  } else {
    btn.textContent = '⚔️ 开始同题应战 →';
    btn.onclick = () => {
      closeModal('modalPkLanding');
      sessionCtx = { type: 'pk', pkData, items: pkData.items, index: 0, results: [], startMs: performance.now() };
      launchTagGame(pkData.items[0].tagKey, pkData.items[0].levelIdx, pkData.items[0].stageSeed);
    };
  }
  document.getElementById('modalPkLanding').classList.add('show');
}

function openPkCompareModal() {
  const pk = sessionCtx.pkData;
  const myAvg = Math.round(sessionCtx.results.reduce((s, r) => s + r.score, 0) / sessionCtx.results.length);
  const diff = myAvg - pk.hostOverall;
  document.getElementById('pkCmpHeadline').textContent = diff > 0 ? `🏆 你赢了 ${diff} 分！` : (diff < 0 ? `⚡ 惜败 ${Math.abs(diff)} 分` : '🤝 双方总分战平！');
  document.getElementById('pkMyTotal').textContent = `${myAvg} 分`;
  document.getElementById('pkHostTotal').textContent = `${pk.hostOverall} 分`;
  document.getElementById('pkStageCompareList').innerHTML = sessionCtx.results.map((m, i) => {
    const h = pk.hostStages[i];
    return `<div style="display:flex;justify-content:space-between"><span>${i + 1}. ${m.name}</span><span>你 <b>${m.score}分</b> vs 友 <b>${h.score}分</b></span></div>`;
  }).join('');
  document.getElementById('modalPkCompare').classList.add('show');
}

// =====================================================================
// 9. 星盘报告弹窗、设置弹窗、3×超清分享海报
// =====================================================================
function openStarReportModal() {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  const rank = getRankState();
  const persona = getBrainPersona(snap.map);

  document.getElementById('reportHeadline').textContent = snap.litCount === 0
    ? '已点亮 0 / 5 维 · 尚未产生记录'
    : `已点亮 ${snap.litCount} / 5 维 · ${snap.headlineLabel} ${snap.avgScore} 分${snap.full ? '' : `（还差 ${snap.remainCount} 维）`}`;

  document.getElementById('reportPersonaLine').textContent = snap.full
    ? `${persona.fullTitle} · ${rank.tier.icon}${rank.tier.name}`
    : `${persona.fullTitle} · ${persona.desc}`;

  renderRadarSvg('reportRadarMount', snap, true);

  document.getElementById('reportDimRows').innerHTML = DIMS.map(d => {
    const info = snap.dims[d.key];
    const rightTxt = !info.lit
      ? '<span style="color:#94A3B8;font-size:11.5px">待点亮</span>'
      : `<b style="color:${d.color}">${info.score}分${info.singleTagOnly ? '*' : ''}</b>`;
    return `<div class="report-dim-pill">
      <span>${d.icon} ${d.short}</span>
      <span>${rightTxt}</span>
    </div>`;
  }).join('');

  openModalWithPause('modalStarReport');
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
      showToast(hidden ? '🛠️ 已解锁开发者调试面板' : '已收起开发者调试面板');
    }
  } else if (secretTapCount >= 3) {
    SoundEngine.click();
  }
}

function openSettingsModal() {
  SoundEngine.click();
  syncSettingsUi();
  openModalWithPause('modalSettings');
}

function syncSettingsUi() {
  document.getElementById('btnSetBgm').textContent = SoundEngine.isBgmOn() ? '🎵 开启中' : '🔇 已关闭';
  document.getElementById('btnSetSfx').textContent = SoundEngine.isSfxOn() ? '🔊 开启中' : '🔈 已关闭';
  document.getElementById('btnSetVib').textContent = SoundEngine.isVibOn() ? '📳 开启中' : '已关闭';
  document.getElementById('btnSetDevL6').textContent = devUnlockAllLevels ? '🔓 已全开 L1~L6' : '🔒 按通关解锁';
  document.getElementById('trackerSummary').textContent = Tracker.getSummary();
}

function toggleDevUnlockAll() {
  SoundEngine.click();
  devUnlockAllLevels = !devUnlockAllLevels;
  localStorage.setItem('pf_dev_unlock_l6', devUnlockAllLevels ? '1' : '0');
  syncSettingsUi();
  if (document.getElementById('screenFramework').classList.contains('active')) renderFrameworkScreen();
}

function confirmResetNewbieState() {
  SoundEngine.click();
  resetAllSaveForTest();
  closeModal('modalSettings');
  sessionCtx = { type: 'free' };
  goHome();
  showToast('已重置为全新用户初始状态！');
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

function openShareCardModal(mode = 'eval') {
  SoundEngine.click();
  const snap = getRadarSnapshot();
  const persona = getBrainPersona(snap.map);
  const canvas = document.getElementById('shareCardCanvas');
  const dpr = 3, W = 330, H = 448;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif';

  // 清爽极简实验室底板
  ctx.fillStyle = '#F3F5F9';
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, 12, 12, W - 24, H - 24, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // 顶部皇家蓝渐变徽标卡
  const headGrad = ctx.createLinearGradient(24, 24, W - 24, 108);
  headGrad.addColorStop(0, '#1D4ED8');
  headGrad.addColorStop(1, '#2563EB');
  drawRoundedRect(ctx, 24, 24, W - 48, 86, 16);
  ctx.fillStyle = headGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#BFDBFE';
  ctx.font = `800 11px ${FONT}`;
  // 严格遵守 P0-2：未测满绝不写“综合”！
  const topLine = snap.litCount === 0
    ? '五维前额叶脑力训练 · 潜能探索中'
    : `五维脑力报告 · ${snap.headlineLabel} ${snap.avgScore} 分${snap.full ? '' : `（还差 ${snap.remainCount} 维）`}`;
  ctx.fillText(topLine, W / 2, 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 18px ${FONT}`;
  const mainHeroTitle = (mode === 'single' && lastSettleSnapshot)
    ? `${lastSettleSnapshot.meta.fullTitle} · ${lastSettleSnapshot.score}分 (${lastSettleSnapshot.grade})`
    : persona.fullTitle;
  ctx.fillText(mainHeroTitle, W / 2, 75);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `700 10.5px ${FONT}`;
  ctx.fillText(persona.desc, W / 2, 96);

  // 核心视觉焦点：大幅五维星盘雷达图（取代干瘪文字表格）
  const cx = W / 2, cy = 228, R = 74;
  const angles = DIMS.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
  const pt = (ratio, i) => [cx + Math.cos(angles[i]) * R * ratio, cy + Math.sin(angles[i]) * R * ratio];

  [1.0, 0.65, 0.35].forEach((ringR, idx) => {
    ctx.beginPath();
    DIMS.forEach((_, i) => {
      const [px, py] = pt(ringR, i);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    if (idx === 0) { ctx.fillStyle = '#F8FAFC'; ctx.fill(); }
    ctx.strokeStyle = idx === 1 ? '#93C5FD' : '#E2E8F0';
    ctx.lineWidth = idx === 1 ? 1.3 : 1;
    if (idx === 1) ctx.setLineDash([4, 3]); else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // 轴线
  DIMS.forEach((_, i) => {
    const [ox, oy] = pt(1, i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ox, oy);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // 玩家五维多边形
  ctx.beginPath();
  DIMS.forEach((d, i) => {
    const info = snap.dims[d.key];
    const ratio = Math.max(0.18, Math.min(1, (info.lit ? info.score : 20) / 100));
    const [ux, uy] = pt(ratio, i);
    if (i === 0) ctx.moveTo(ux, uy); else ctx.lineTo(ux, uy);
  });
  ctx.closePath();
  const polyGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  polyGrad.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
  polyGrad.addColorStop(1, 'rgba(16, 185, 129, 0.32)');
  ctx.fillStyle = polyGrad;
  ctx.fill();
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 五维顶点圆点 + 外部胶囊标签
  const labelOffsets = [
    [0, -96], [100, -28], [66, 92], [-66, 92], [-100, -28]
  ];
  DIMS.forEach((d, i) => {
    const info = snap.dims[d.key];
    const ratio = Math.max(0.18, Math.min(1, (info.lit ? info.score : 20) / 100));
    const [ux, uy] = pt(ratio, i);
    ctx.beginPath();
    ctx.arc(ux, uy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = info.lit ? d.color : '#94A3B8';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const lx = cx + labelOffsets[i][0];
    const ly = cy + labelOffsets[i][1];
    drawRoundedRect(ctx, lx - 44, ly - 12, 88, 24, 12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = info.lit ? d.color : '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = `900 10.5px ${FONT}`;
    const valStr = info.lit ? `${info.score}分${info.singleTagOnly ? '*' : ''}` : '待亮';
    ctx.fillText(`${d.short} ${valStr}`, lx, ly + 4);
  });

  // 中心分数徽章
  if (snap.litCount > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `900 12px ${FONT}`;
    ctx.fillText(`${snap.avgScore}`, cx, cy + 4);
  }

  // 底部简洁数据条与合规声明
  drawRoundedRect(ctx, 24, 350, W - 48, 34, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.font = `800 11px ${FONT}`;
  ctx.fillText(`📖 100卡图鉴已点亮 ${save.tujianCollection.length}/100 · 累计训练 ${save.totalGames || 0} 局`, W / 2, 371);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 9.5px ${FONT}`;
  ctx.fillText('适龄 8+ · 娱乐训练结果，不构成医学评估 · 纯自愿分享零奖励', W / 2, 404);
  ctx.fillText('* 代表该维度当前仅测过 1 个标签', W / 2, 420);

  try {
    document.getElementById('shareCardImg').src = canvas.toDataURL('image/png');
  } catch {}
  openModalWithPause('modalShareCard');
}

function checkPkFromUrl() {
  try {
    const rawPk = new URLSearchParams(window.location.search).get('pk');
    if (rawPk) {
      const parsed = PkCodec.decode(rawPk);
      if (parsed) openPkLandingModal(parsed);
    }
  } catch {}
}

// 启动初始化
Tracker.track('session_start', { ver: '6.0-r1' });
renderHome();
checkPkFromUrl();
