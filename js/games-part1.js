// =====================================================================
// 第1轮游戏实现（上）：框架 1 ~ 7
// 1. 圆盘点按 (classic / hold_back)
// 2. 二选一快判 (math / compare / stroop / odd_even) — 共用 TimedTrialHelper
// 3. 快手分拣 (main)
// 4. 找不同 (geo / man / emoji / text / color)
// 5. 定位骰子 (main，含每局1次「重看洗牌」)
// 6. 火眼划消 (main，45s顶栏计时)
// 7. 见缝插针 (main)
// =====================================================================

// =====================================================================
// 扁平化矢量图标库 + 微粒子爆破动效（替代原生系统Emoji，保证跨iOS/安卓视觉100%统一清爽）
// =====================================================================
function makeFlatIconSvg(key, sizePx = 28) {
  const s = sizePx;
  const icons = {
    cat: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M7,15 L9,6 L15,11 L21,11 L27,6 L29,15 A11,10 0 1,1 7,15 Z" fill="#FB923C"/><circle cx="14" cy="18" r="1.8" fill="#0F172A"/><circle cx="22" cy="18" r="1.8" fill="#0F172A"/><polygon points="18,20 16,22.5 20,22.5" fill="#F43F5E"/></svg>`,
    dog: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><ellipse cx="8" cy="16" rx="4" ry="7" fill="#92400E"/><ellipse cx="28" cy="16" rx="4" ry="7" fill="#92400E"/><circle cx="18" cy="19" r="10" fill="#D97706"/><circle cx="14.5" cy="17.5" r="1.8" fill="#0F172A"/><circle cx="21.5" cy="17.5" r="1.8" fill="#0F172A"/><ellipse cx="18" cy="21.5" rx="2.6" ry="1.9" fill="#0F172A"/></svg>`,
    fox: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><polygon points="6,7 14,13 9,22" fill="#EA580C"/><polygon points="30,7 22,13 27,22" fill="#EA580C"/><polygon points="7,15 29,15 18,30" fill="#F97316"/><polygon points="13,22 18,30 23,22" fill="#FFF7ED"/><circle cx="14.5" cy="18.5" r="1.6" fill="#0F172A"/><circle cx="21.5" cy="18.5" r="1.6" fill="#0F172A"/><circle cx="18" cy="28.5" r="1.8" fill="#0F172A"/></svg>`,
    bear: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="10" cy="10" r="4.2" fill="#78350F"/><circle cx="26" cy="10" r="4.2" fill="#78350F"/><circle cx="18" cy="19" r="10.5" fill="#92400E"/><ellipse cx="18" cy="22" rx="4.5" ry="3.5" fill="#FDE68A"/><circle cx="14.5" cy="17" r="1.7" fill="#0F172A"/><circle cx="21.5" cy="17" r="1.7" fill="#0F172A"/><circle cx="18" cy="21" r="1.8" fill="#0F172A"/></svg>`,
    panda: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="10" cy="10" r="4.2" fill="#1E293B"/><circle cx="26" cy="10" r="4.2" fill="#1E293B"/><circle cx="18" cy="19" r="10.5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/><ellipse cx="13.8" cy="18" rx="3" ry="2.4" fill="#1E293B"/><ellipse cx="22.2" cy="18" rx="3" ry="2.4" fill="#1E293B"/><circle cx="14" cy="18" r="1.1" fill="#FFF"/><circle cx="22" cy="18" r="1.1" fill="#FFF"/><ellipse cx="18" cy="22.5" rx="2.2" ry="1.5" fill="#1E293B"/></svg>`,
    rabbit: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><ellipse cx="13.5" cy="10" rx="3" ry="7" fill="#F472B6"/><ellipse cx="22.5" cy="10" rx="3" ry="7" fill="#F472B6"/><circle cx="18" cy="21" r="9.5" fill="#FBCFE8"/><circle cx="14.5" cy="19.5" r="1.6" fill="#0F172A"/><circle cx="21.5" cy="19.5" r="1.6" fill="#0F172A"/><polygon points="18,22 16.3,24 19.7,24" fill="#EC4899"/></svg>`,
    frog: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="12" cy="12" r="4.2" fill="#22C55E"/><circle cx="24" cy="12" r="4.2" fill="#22C55E"/><ellipse cx="18" cy="21" rx="11" ry="8.5" fill="#22C55E"/><circle cx="12" cy="12" r="1.8" fill="#0F172A"/><circle cx="24" cy="12" r="1.8" fill="#0F172A"/><path d="M13,23 Q18,26.5 23,23" stroke="#14532D" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
    lion: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="12.5" fill="#D97706"/><circle cx="18" cy="19" r="8.8" fill="#FBBF24"/><circle cx="15" cy="17.5" r="1.6" fill="#0F172A"/><circle cx="21" cy="17.5" r="1.6" fill="#0F172A"/><polygon points="18,20 16,22.2 20,22.2" fill="#92400E"/></svg>`,
    bolt: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><polygon points="20,4 9,20 17,20 15,32 27,15 19,15" fill="#F59E0B"/></svg>`,
    star: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><polygon points="18,4 22,13 32,14 24.5,20.8 26.5,31 18,26 9.5,31 11.5,20.8 4,14 14,13" fill="#EAB308"/></svg>`,
    moon: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M23,6 A12,12 0 1,0 30,24 A9.5,9.5 0 1,1 23,6 Z" fill="#6366F1"/></svg>`,
    sun: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="7.5" fill="#F97316"/><g stroke="#F97316" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="4" x2="18" y2="7.5"/><line x1="18" y1="28.5" x2="18" y2="32"/><line x1="4" y1="18" x2="7.5" y2="18"/><line x1="28.5" y1="18" x2="32" y2="18"/><line x1="8" y1="8" x2="10.5" y2="10.5"/><line x1="25.5" y1="25.5" x2="28" y2="28"/><line x1="28" y1="8" x2="25.5" y2="10.5"/><line x1="10.5" y1="25.5" x2="8" y2="28"/></g></svg>`,
    flame: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M18,4 C24,11 28,16 28,22 A10,10 0 1,1 8,22 C8,16 12,12 18,4 Z" fill="#EF4444"/><path d="M18,14 C21,18 23,20 23,23.5 A5,5 0 1,1 13,23.5 C13,20 15,18 18,14 Z" fill="#FDE047"/></svg>`,
    gem: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><polygon points="11,6 25,6 32,14 18,31 4,14" fill="#06B6D4"/><polygon points="11,6 25,6 22,14 14,14" fill="#67E8F9"/></svg>`,
    leaf: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M28,7 C14,7 8,15 8,26 C19,26 28,20 28,7 Z" fill="#10B981"/><path d="M9,27 L23,13" stroke="#ECFDF5" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    heart: `<svg width="${s}" height="${s}" viewBox="0 0 36 36"><path d="M18,30 C18,30 6,22 6,13.5 A6,6 0 0,1 18,11 A6,6 0 0,1 30,13.5 C30,22 18,30 18,30 Z" fill="#EC4899"/></svg>`
  };
  return icons[key] || `<span style="font-weight:900">${key}</span>`;
}

function makeExprFaceSvg(variant, isOdd, color) {
  const eyeL = (variant === 0 && isOdd) ? `<path d="M13,18 Q15.5,15.5 18,18" stroke="#0F172A" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : `<circle cx="15.5" cy="17.5" r="2.1" fill="#0F172A"/>`;
  const eyeR = (variant === 1 && isOdd) ? `<line x1="22.5" y1="17.5" x2="27" y2="17.5" stroke="#0F172A" stroke-width="2.4" stroke-linecap="round"/>` : `<circle cx="24.5" cy="17.5" r="2.1" fill="#0F172A"/>`;
  let mouth = `<path d="M14.5,24.5 Q20,29 25.5,24.5" stroke="#0F172A" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  if (variant === 2) {
    mouth = isOdd
      ? `<circle cx="20" cy="26" r="2.8" fill="#0F172A"/>`
      : `<path d="M15,25.5 Q20,28.5 25,25.5" stroke="#0F172A" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  } else if (variant === 3) {
    mouth = isOdd
      ? `<path d="M15,27 Q20,23.5 25,27" stroke="#0F172A" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
      : `<line x1="15" y1="26" x2="25" y2="26" stroke="#0F172A" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (variant === 4) {
    mouth = `<path d="M14.5,24.5 Q20,29 25.5,24.5" stroke="#0F172A" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }
  const brow = (variant === 4 && isOdd)
    ? `<line x1="13" y1="13" x2="18" y2="14.5" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/><line x1="27" y1="13" x2="22" y2="14.5" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>`
    : '';
  return `<svg viewBox="0 0 40 40" width="78%" height="78%"><circle cx="20" cy="20" r="15" fill="#FDE047" stroke="${color}" stroke-width="2.2"/>${brow}${eyeL}${eyeR}${mouth}</svg>`;
}

function spawnPopParticles(cellEl, color = '#10B981') {
  if (!cellEl) return;
  const dirs = [[-22, -20], [22, -20], [-26, 4], [26, 4], [-14, 22], [14, 22]];
  dirs.forEach(([dx, dy]) => {
    const p = document.createElement('span');
    p.className = 'pop-particle';
    p.style.background = color;
    p.style.left = '50%';
    p.style.top = '50%';
    p.style.setProperty('--dx', dx + 'px');
    p.style.setProperty('--dy', dy + 'px');
    cellEl.appendChild(p);
    addTimeout(() => p.remove(), 340);
  });
}

// ---------------------------------------------------------------------
// 框架 0：气泡快戳 · 反应力 (bubble_pop:main) — A套粘土拟态首推范例游戏
// 规格：三档视觉圆径 56 / 44 / 36（统一套 ≥44×44 触控外盒），同屏 5~7 颗且边缘间距 ≥8px；
// 粉泡带 3px 实线白描边 + 左上径向高光；戳对 scale(0.92) 150ms 啵一声消失 +10 升连击，戳错左右抖 ±4px 240ms 不消失不扣分只清零连击！
// ---------------------------------------------------------------------
function runBubblePop(stage, levelIdx) {
  const tagKey = 'bubble_pop:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const cfgs = [
    { durSec: 20, count: 5, targetHits: 18, colors: ['blue'] },
    { durSec: 24, count: 6, targetHits: 24, colors: ['blue'] },
    { durSec: 25, count: 6, targetHits: 28, colors: ['blue'] },
    { durSec: 26, count: 6, targetHits: 30, colors: ['blue', 'yellow'] },
    { durSec: 28, count: 7, targetHits: 35, colors: ['blue', 'yellow', 'green'] },
    { durSec: 30, count: 7, targetHits: 40, colors: ['blue', 'yellow', 'green'] }
  ];
  const cfg = cfgs[lvl];
  const SIZES = [56, 44, 36];

  stage.innerHTML = `<div class="bubble-arena" id="bpArena"></div>`;
  const arena = document.getElementById('bpArena');

  let hits = 0, wrongTaps = 0, spawnSeq = 0, ended = false;
  const activeBubbles = new Map(); // id -> { id, x, y, size, hitRadius, isPink, wrapEl, bubbleEl }
  isGameInProgress = true;
  const startedAtV = GameClock.now();
  HudBridge.setTimerDisplay(cfg.durSec, true);
  HudBridge.setProgressPct(0);

  const getArenaRect = () => {
    const w = arena.clientWidth || 308;
    const h = arena.clientHeight || 276;
    return { w, h };
  };

  const findSafePosition = (size, rng) => {
    const { w, h } = getArenaRect();
    const hitBox = Math.max(44, size);
    const pad = Math.ceil(hitBox / 2) + 8;
    const minX = pad, maxX = Math.max(pad + 10, w - pad);
    const minY = pad, maxY = Math.max(pad + 10, h - pad);

    for (let attempt = 0; attempt < 90; attempt++) {
      const x = Math.round(minX + rng() * (maxX - minX));
      const y = Math.round(minY + rng() * (maxY - minY));
      let ok = true;
      for (const b of activeBubbles.values()) {
        const minCenterDist = (size / 2) + (b.size / 2) + 10; // 保证视觉边缘间距 ≥ 10px (>8px)
        const minHitDist = 46; // 保证 44pt 触控中心不互相重叠抢点
        const reqDist = Math.max(minCenterDist, minHitDist);
        const dx = x - b.x, dy = y - b.y;
        if (dx * dx + dy * dy < reqDist * reqDist) {
          ok = false;
          break;
        }
      }
      if (ok) return { x, y };
    }
    // 兜底网格空位扫描，严格保证 ≥8px 间距
    const cols = 4, rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const gx = Math.round(pad + ((c + 0.5) / cols) * (w - pad * 2));
        const gy = Math.round(pad + ((r + 0.5) / rows) * (h - pad * 2));
        let ok = true;
        for (const b of activeBubbles.values()) {
          const req = (size / 2) + (b.size / 2) + 9;
          if (Math.hypot(gx - b.x, gy - b.y) < req) { ok = false; break; }
        }
        if (ok) return { x: gx, y: gy };
      }
    }
    return { x: Math.round(w / 2), y: Math.round(h / 2) };
  };

  const countPinkOnBoard = () => {
    let c = 0;
    for (const b of activeBubbles.values()) if (b.isPink && !b.popping) c++;
    return c;
  };

  const spawnOneBubble = (forcePink = null) => {
    if (ended || activeBubbles.size >= cfg.count) return;
    const id = ++spawnSeq;
    const rng = makeRoundRng(id * 17 + hits * 3);
    const size = SIZES[id % SIZES.length];
    const pinkNow = countPinkOnBoard();
    const isPink = forcePink !== null ? forcePink : (pinkNow < 2 ? true : (pinkNow >= cfg.count - 2 ? false : rng() < 0.52));
    const colorCls = isPink
      ? 'b-pink'
      : ('b-' + cfg.colors[Math.floor(rng() * cfg.colors.length)]);
    const pos = findSafePosition(size, rng);

    const wrap = document.createElement('div');
    wrap.className = 'bubble-hit-wrap';
    wrap.style.left = `${pos.x}px`;
    wrap.style.top = `${pos.y}px`;
    wrap.style.width = `${Math.max(44, size)}px`;
    wrap.style.height = `${Math.max(44, size)}px`;
    wrap.dataset.kind = isPink ? 'pink' : 'distractor';

    const bub = document.createElement('div');
    bub.className = `clay-bubble ${colorCls}`;
    bub.style.width = `${size}px`;
    bub.style.height = `${size}px`;
    wrap.appendChild(bub);

    const record = { id, x: pos.x, y: pos.y, size, isPink, popping: false, wrapEl: wrap, bubbleEl: bub };
    activeBubbles.set(id, record);

    wrap.onpointerdown = (e) => {
      e.preventDefault();
      if (ended || GameClock.isPaused() || record.popping) return;
      if (record.isPink) {
        record.popping = true;
        hits++;
        streakCount++;
        HudBridge.addScore(10, streakCount);
        SoundEngine.gopherPop(true);
        const reduce = document.body.classList.contains('reduce-motion');
        bub.classList.add('popping');
        if (!reduce) spawnPopParticles(wrap, '#F06292');
        addTimeout(() => {
          wrap.remove();
          activeBubbles.delete(id);
          if (!ended) {
            // 维持盘面 5~7 颗，且至少有 2 颗粉泡可点，偶尔刷新一颗干扰泡位置保持鲜活
            if (!isPink || countPinkOnBoard() < 2) {
              spawnOneBubble(true);
            } else {
              spawnOneBubble(null);
            }
            if (hits % 3 === 0) recycleOldestDistractor();
          }
        }, reduce ? 45 : 145);
      } else {
        // 第 8 节铁律：戳错原位左右抖 ±4pt 两次 240ms，不消失、不扣已得分，连击清零，零弹窗！
        wrongTaps++;
        streakCount = 0;
        HudBridge.resetCombo();
        SoundEngine.err();
        if (currentMistakes.length < 8) {
          currentMistakes.push(`第 ${hits + wrongTaps} 次点击误触了非粉色干扰气泡（连击重置）`);
        }
        bub.classList.remove('wrong-shake');
        void bub.offsetWidth;
        bub.classList.add('wrong-shake');
        addTimeout(() => bub.classList.remove('wrong-shake'), 250);
      }
    };

    arena.appendChild(wrap);
  };

  const recycleOldestDistractor = () => {
    for (const [id, b] of activeBubbles.entries()) {
      if (!b.isPink && !b.popping) {
        b.popping = true;
        b.bubbleEl.style.opacity = '0';
        addTimeout(() => {
          b.wrapEl.remove();
          activeBubbles.delete(id);
          if (!ended) spawnOneBubble(false);
        }, 130);
        break;
      }
    }
  };

  const populateInitialBoard = () => {
    // 保证首屏即有至少 3 颗粉泡 + 其余蓝/彩干扰泡，涵盖 56/44/36 三档尺寸
    for (let i = 0; i < cfg.count; i++) {
      const forcePink = i < 3 ? true : (i === cfg.count - 1 ? false : null);
      spawnOneBubble(forcePink);
    }
  };

  const finishBubblePop = () => {
    if (ended) return;
    ended = true;
    isGameInProgress = false;
    if (hits <= 0) {
      settleTagGame({
        tagKey, levelIdx: lvl, score: 6,
        metricText: `戳中 0 颗`,
        numericVal: 0, smallerBetter: false, unitText: '颗',
        ruleText: '气泡快戳：限时戳中粉色目标气泡计分，戳错不扣已得分',
        extraBadges: [`粉色命中 0颗`, `误戳干扰 ${wrongTaps}次`],
        rawRecord: { hits: 0, wrongTaps, pts: 0 }
      });
      return;
    }
    const hitRatio = hits / cfg.targetHits;
    const accBonus = hits / Math.max(1, hits + wrongTaps * 0.5);
    const rawBase = Math.min(99, 28 + Math.min(1.18, hitRatio) * 56 + accBonus * 14);
    const finalScore = finalizeTagScore(tagKey, rawBase, hits, hits + wrongTaps);
    settleTagGame({
      tagKey, levelIdx: lvl, score: finalScore,
      metricText: `戳破 ${hits} 颗 (${hits * 10}分)`,
      numericVal: hits, smallerBetter: false, unitText: '颗',
      ruleText: '气泡快戳：戳破粉色气泡 +10 分，戳错不扣已得分仅重数连击',
      extraBadges: [`戳破粉泡 ${hits}颗`, `局内得分 ${hits * 10}`, `误触重数 ${wrongTaps}次`],
      rawRecord: { hits, wrongTaps, pts: hits * 10 }
    });
  };

  populateInitialBoard();

  addInterval(() => {
    if (ended) return;
    const elapsedSec = (GameClock.now() - startedAtV) / 1000;
    const remainSec = Math.max(0, cfg.durSec - elapsedSec);
    HudBridge.setTimerDisplay(remainSec, true);
    HudBridge.setProgressPct((elapsedSec / cfg.durSec) * 100);
    if (remainSec <= 0) {
      finishBubblePop();
    }
  }, 80);
}

// ---------------------------------------------------------------------
// 框架 1：圆盘点按 (disc_tap:classic | disc_tap:hold_back)
// ---------------------------------------------------------------------
function runDiscTap(stage, tagId, levelIdx) {
  const tagKey = `disc_tap:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));

  if (tagId === 'classic') {
    const cfgs = [
      { rounds: 5, decoyProb: 0.00, dual: false, sMs: 215, bMs: 350 },
      { rounds: 6, decoyProb: 0.00, dual: false, sMs: 210, bMs: 340 },
      { rounds: 6, decoyProb: 0.28, dual: false, sMs: 222, bMs: 355 },
      { rounds: 7, decoyProb: 0.34, dual: true,  sMs: 230, bMs: 365 },
      { rounds: 8, decoyProb: 0.42, dual: true,  sMs: 225, bMs: 355 },
      { rounds: 10, decoyProb: 0.48, dual: true, sMs: 218, bMs: 345 }
    ];
    const cfg = cfgs[lvl];
    let samples = [], falseStarts = 0, state = 'idle', signalAt = 0, attempt = 0;

    stage.innerHTML = `
      <div class="rule-banner">${cfg.decoyProb > 0 ? (cfg.dual ? '📸 流星变绿或变蓝瞬间按快门 · 紫色星云别按' : '📸 流星变绿瞬间按快门抓拍 · 紫色星云别按') : '📸 极光流星变绿闪现，瞬间按快门抓拍（提前按算废片）'}</div>
      <div class="hud-bar">
        <div class="hud-target">成功抓拍 <span class="hud-badge" id="dtProg">0/${cfg.rounds}</span></div>
        <div class="hud-timer" id="dtErrTxt">废片/误拍 0</div>
      </div>
      <div class="reaction-pad" id="dtPad">
        <div style="font-size:36px" id="dtIco">🔭</div>
        <div style="font-size:21px;font-weight:900" id="dtMain">开启取景器</div>
        <div style="font-size:12px;opacity:0.9" id="dtSub">抓拍 ${cfg.rounds} 颗流星取中位数</div>
      </div>
      <div class="stat-pills-row" id="dtSlots"></div>
    `;

    const pad = document.getElementById('dtPad');
    const setVisual = (cls, ico, m, s) => {
      pad.className = 'reaction-pad ' + cls;
      document.getElementById('dtIco').textContent = ico;
      document.getElementById('dtMain').textContent = m;
      document.getElementById('dtSub').textContent = s;
    };
    const renderSamples = () => {
      const box = document.getElementById('dtSlots');
      if (!box) return;
      box.innerHTML = samples.map((ms, i) => `<span class="stat-chip">📸#${i + 1} ${ms}ms</span>`).join('');
    };

    const startRound = () => {
      isGameInProgress = true;
      state = 'waiting';
      setVisual('', '🌌', '静候流星…', '流星未出现前别按快门');
      const rng = makeRoundRng(samples.length * 19 + (attempt++));
      addTimeout(() => {
        if (state !== 'waiting') return;
        if (cfg.decoyProb > 0 && rng() < cfg.decoyProb) {
          state = 'decoy';
          setVisual('', '☁️', '星云伪影别拍', '稍等自动散去');
          pad.style.background = '#6D28D9';
          addTimeout(() => {
            if (state === 'decoy') { pad.style.background = ''; startRound(); }
          }, 860);
        } else {
          pad.style.background = '';
          state = 'go';
          signalAt = GameClock.now();
          SoundEngine.signal();
          const blue = cfg.dual && rng() < 0.5;
          setVisual(blue ? 'go-blue' : 'go-green', blue ? '💎' : '🌠', '咔嚓抓拍！', '立即按下快门');
        }
      }, 900 + Math.floor(rng() * 1750));
    };

    pad.onclick = () => {
      if (state === 'idle' || state === 'between') {
        SoundEngine.click();
        pad.style.background = '';
        startRound();
        return;
      }
      if (state === 'waiting' || state === 'decoy') {
        const wasDecoy = state === 'decoy';
        pad.style.background = '';
        state = 'between';
        falseStarts++;
        streakCount = 0;
        SoundEngine.err();
        document.getElementById('dtErrTxt').textContent = `废片/误拍 ${falseStarts}`;
        currentMistakes.push(`第 ${samples.length + 1} 拍${wasDecoy ? '误拍紫色星云' : '流星未出提前按快门'}（重拍）`);
        setVisual('early-warn', '⚠️', wasDecoy ? '拍到星云伪影！' : '提前按废片！', '轻点取景器重拍本轮');
        return;
      }
      if (state === 'go') {
        const rt = Math.round(GameClock.now() - signalAt);
        if (rt < 75) {
          falseStarts++;
          SoundEngine.err();
          state = 'between';
          document.getElementById('dtErrTxt').textContent = `废片/误拍 ${falseStarts}`;
          setVisual('early-warn', '⚠️', '提前盲按废片', '看清流星再抓拍');
          return;
        }
        streakCount++;
        SoundEngine.shutterSnap();
        samples.push(rt);
        currentProgressPct = Math.round((samples.length / cfg.rounds) * 100);
        document.getElementById('dtProg').textContent = `${samples.length}/${cfg.rounds}`;
        renderSamples();

        if (samples.length >= cfg.rounds) {
          isGameInProgress = false;
          const sorted = samples.slice().sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          const avg = Math.round(samples.reduce((s, x) => s + x, 0) / samples.length);
          const spd = ratio01((cfg.bMs + 90 - median) / (cfg.bMs + 90 - (cfg.sMs - 20)));
          const rawBase = Math.max(12, 38 + spd * 62 - falseStarts * 7);
          const finalScore = finalizeTagScore(tagKey, rawBase, samples.length, samples.length + falseStarts);
          settleTagGame({
            tagKey, levelIdx: lvl,
            score: finalScore,
            metricText: `中位 ${median}ms`,
            numericVal: median,
            smallerBetter: true,
            unitText: 'ms',
            ruleText: `经典圆盘：取 ${cfg.rounds} 轮中位数反应时（平均 ${avg}ms），抢跑作废并扣分`,
            extraBadges: [`平均 ${avg}ms`, `抢跑/误点 ${falseStarts}次`],
            rawRecord: { median, avg, ok: samples.length, err: falseStarts }
          });
        } else {
          state = 'between';
          setVisual('', '⚡', `${rt} ms`, '准备抓拍下一颗流星…');
          addTimeout(() => {
            if (state === 'between') { pad.style.background = ''; startRound(); }
          }, 520);
        }
      }
    };
    // 第 8 节：进入页面直接开始，不设开局确认按钮
    startRound();
  } else {
    // 忍住标签（抑制）：带红绿信号灯边框 + 红叉短促停顿音 + 误点红叉一次扣 8 分，反应快仅小幅加分封顶
    const cfgs = [
      { beats: 18, showMs: 960, nogoRatio: 0.22, targetRt: 360 },
      { beats: 20, showMs: 850, nogoRatio: 0.24, targetRt: 340 },
      { beats: 24, showMs: 740, nogoRatio: 0.25, targetRt: 325 },
      { beats: 26, showMs: 650, nogoRatio: 0.27, targetRt: 310 },
      { beats: 28, showMs: 570, nogoRatio: 0.29, targetRt: 295 },
      { beats: 32, showMs: 500, nogoRatio: 0.31, targetRt: 285 }
    ];
    const cfg = cfgs[lvl];
    const rng0 = makeRoundRng(0);
    const nogoTarget = Math.max(3, Math.round(cfg.beats * cfg.nogoRatio));
    const seq = Array(cfg.beats).fill('go');
    let placed = 0, guard = 0;
    while (placed < nogoTarget && guard++ < 250) {
      const p = 1 + Math.floor(rng0() * (cfg.beats - 1));
      if (seq[p] === 'nogo') continue;
      if (p >= 2 && seq[p - 1] === 'nogo' && seq[p - 2] === 'nogo') continue;
      seq[p] = 'nogo';
      placed++;
    }
    const goTotal = seq.filter(x => x === 'go').length;
    const nogoTotal = cfg.beats - goTotal;
    let beatIdx = 0, goHits = 0, goMisses = 0, falseAlarms = 0, rtSum = 0;
    let phase = 'idle', curType = 'go', shownAt = 0, acted = false, bTimer = null;

    stage.innerHTML = `
      <div class="rule-banner">🎁 掉绿空投秒抢 · 💣 出红炸弹千万收手别碰（碰炸弹扣8分）</div>
      <div class="hud-bar">
        <div class="hud-target">空投波次 <span class="hud-badge" id="hbProg">0/${cfg.beats}</span></div>
        <div class="hud-timer" id="hbErr">误碰炸弹 0 次</div>
      </div>
      <div class="signal-frame">
        <div class="reaction-pad" id="hbPad" style="width:190px;height:190px">
          <div style="font-size:44px;line-height:1" id="hbIco">🪂</div>
          <div style="font-size:20px;font-weight:900" id="hbTxt">点击接空投</div>
          <div style="font-size:12px;opacity:0.9" id="hbSub">空投舱已就绪</div>
        </div>
      </div>
    `;

    const pad = document.getElementById('hbPad');
    const ico = document.getElementById('hbIco');
    const txt = document.getElementById('hbTxt');
    const sub = document.getElementById('hbSub');

    const finishHoldBack = () => {
      phase = 'done';
      isGameInProgress = false;
      const avgRt = goHits > 0 ? Math.round(rtSum / goHits) : 600;
      if (goHits === 0) {
        // 挂机一概不点：0有效命中 -> <=10分落D级
        settleTagGame({
          tagKey, levelIdx: lvl, score: 6,
          metricText: `漏点全部绿圆`,
          numericVal: 6, smallerBetter: false, unitText: '分',
          ruleText: '忍住标签：全程未点绿圆不给参与分（≤10分落D级）',
          extraBadges: [`误点红叉 ${falseAlarms}次`, `漏点绿圆 ${goMisses}次`],
          rawRecord: { goHits, goMisses, falseAlarms, avgRt }
        });
        return;
      }
      const goRate = goHits / Math.max(1, goTotal);
      // 稳为主（占88分），速度仅加最多12分封顶；误点红叉每次硬扣 8 分
      const steadyBase = goRate * 86 - falseAlarms * 8 - goMisses * 3;
      const speedBonus = Math.min(12, Math.round(ratio01((520 - avgRt) / 240) * 12));
      const rawBase = Math.max(8, steadyBase + speedBonus);
      const finalScore = finalizeTagScore(tagKey, rawBase, goHits, cfg.beats);
      // PDF 第13页：忍住显示误点次数在前、反应毫秒在后
      const metricText = `误点${falseAlarms}次 · ${avgRt}ms`;
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText,
        numericVal: finalScore, smallerBetter: false, unitText: '分',
        ruleText: `忍住标签：比稳为主，误点红叉一次扣 8 分，反应快小幅加分封顶（绿圆命中 ${goHits}/${goTotal}）`,
        extraBadges: [`误点红叉 ${falseAlarms}次`, `反应 ${avgRt}ms`, `超时漏点 ${goMisses}次`],
        rawRecord: { goHits, goMisses, falseAlarms, avgRt }
      });
    };

    const runBeat = () => {
      if (beatIdx >= cfg.beats) { finishHoldBack(); return; }
      phase = 'gap';
      acted = false;
      pad.className = 'reaction-pad';
      ico.textContent = '·';
      txt.textContent = '凝视…';
      sub.textContent = `第 ${beatIdx + 1}/${cfg.beats} 拍`;
      document.getElementById('hbProg').textContent = `${beatIdx + 1}/${cfg.beats}`;
      currentProgressPct = Math.round((beatIdx / cfg.beats) * 100);

      const rng = makeRoundRng(beatIdx + 77);
      bTimer = addTimeout(() => {
        curType = seq[beatIdx];
        phase = 'active';
        shownAt = GameClock.now();
        if (curType === 'go') {
          pad.className = 'reaction-pad go-green';
          ico.textContent = '🎁';
          txt.textContent = '抢空投！';
          sub.textContent = '安全补给箱';
        } else {
          pad.className = 'reaction-pad nogo-red';
          ico.textContent = '💣';
          txt.textContent = '别碰炸弹！';
          sub.textContent = '立刻收手';
          SoundEngine.holdStopTone();
        }
        bTimer = addTimeout(() => {
          if (!acted) {
            if (curType === 'go') {
              goMisses++;
              streakCount = 0;
              SoundEngine.err();
              currentMistakes.push(`第 ${beatIdx + 1} 拍绿圆超时未点`);
            } else {
              streakCount++;
              SoundEngine.ok(streakCount);
            }
          }
          beatIdx++;
          runBeat();
        }, cfg.showMs);
      }, 240 + Math.floor(rng() * 170));
    };

    pad.onpointerdown = (e) => {
      e.preventDefault();
      if (phase === 'idle') {
        SoundEngine.click();
        isGameInProgress = true;
        runBeat();
        return;
      }
      if (phase === 'gap') {
        falseAlarms++;
        streakCount = 0;
        SoundEngine.err();
        document.getElementById('hbErr').textContent = `误点 ${falseAlarms} 次`;
        currentMistakes.push(`第 ${beatIdx + 1} 拍信号未出提前抢点`);
        return;
      }
      if (phase === 'active' && !acted) {
        acted = true;
        clearClockTimer(bTimer);
        const rt = Math.max(80, Math.round(GameClock.now() - shownAt));
        if (curType === 'go') {
          goHits++;
          rtSum += rt;
          streakCount++;
          SoundEngine.ok(streakCount);
          txt.textContent = `${rt}ms ✓`;
          beatIdx++;
          addTimeout(runBeat, 150);
        } else {
          falseAlarms++;
          streakCount = 0;
          SoundEngine.err();
          txt.textContent = '误点红叉 -8分';
          document.getElementById('hbErr').textContent = `误点 ${falseAlarms} 次`;
          currentMistakes.push(`第 ${beatIdx + 1} 拍红叉未能忍住误点`);
          beatIdx++;
          addTimeout(runBeat, 270);
        }
      }
    };
    // 第 8 节：进入页面直接开始，不设开局确认按钮
    isGameInProgress = true;
    runBeat();
  }
}

// ---------------------------------------------------------------------
// 框架 2：二选一快判 (binary_judge: math | compare | stroop | odd_even)
// 共用 TimedTrialHelper 倒计时圆环 + 对绿(+1)/错红描正解/超时变灰分开统计
// ---------------------------------------------------------------------
function runBinaryJudge(stage, tagId, levelIdx) {
  const tagKey = `binary_judge:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const goal = TAG_MAP[tagKey].goalText;

  let totalQ = 18, limitMs = 3000;
  if (tagId === 'math') {
    totalQ = [15, 18, 20, 22, 24, 26][lvl];
    limitMs = [3200, 3000, 2900, 2800, 2700, 2500][lvl];
  } else if (tagId === 'compare') {
    totalQ = [16, 18, 20, 20, 22, 24][lvl];
    limitMs = [2400, 2200, 2000, 2000, 1850, 1700][lvl];
  } else if (tagId === 'stroop') {
    totalQ = [15, 18, 20, 22, 25, 28][lvl];
    limitMs = [2600, 2200, 1900, 1700, 1500, 1300][lvl];
  } else {
    totalQ = [16, 20, 22, 24, 26, 28][lvl];
    limitMs = [2800, 2400, 2150, 2000, 1850, 1700][lvl];
  }

  let qIdx = 0, okCount = 0, wrongCount = 0, timeoutCount = 0, rtSum = 0;
  let weightedEarned = 0, weightedMax = 0;
  let switchTotal = 0, switchOk = 0, postSwitchLeft = 0;
  let curRuleMode = 'ask_odd'; // 奇偶标签：顶部提问切换('ask_odd' vs 'ask_even')，底部左右按钮100%固定为 左[✕ 否] / 右[✓ 是]！
  let ruleRunLeft = Math.max(3, 6 - Math.floor(lvl / 2));
  let timerCtrl = null, locked = true;

  const roleBadgeTxt = tagId === 'math' ? '🧾 收银闪电验算'
    : tagId === 'compare' ? '💎 宝石能量挑大颗'
    : tagId === 'stroop' ? '🎨 调色大师验墨色'
    : '🚪 检票口门牌分流';

  stage.innerHTML = `
    <div class="rule-banner" id="bjRuleBanner">${goal}</div>
    <div class="hud-bar">
      <div class="hud-target">关卡 <span class="hud-badge" id="bjProg">1/${totalQ}</span></div>
      <div style="font-size:13px;font-weight:900;color:#0F172A" id="bjStat">对 0 · 错 0 · 超时 0</div>
    </div>
    <div class="timed-q-shell" id="bjShell">
      <div class="combo-badge" id="bjCombo" style="display:none">COMBO ×2</div>
      ${TimedTrialHelper.ringHtml('bj')}
      <div class="scene-role-bar" style="margin-bottom:4px">${roleBadgeTxt}</div>
      <div id="bjQuestionBody" style="min-height:90px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px"></div>
    </div>
    <div id="bjChoicesWrap" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;max-width:336px"></div>
  `;

  const shellEl = document.getElementById('bjShell');
  const comboEl = document.getElementById('bjCombo');
  const qBody = document.getElementById('bjQuestionBody');
  const choicesWrap = document.getElementById('bjChoicesWrap');
  const ruleBanner = document.getElementById('bjRuleBanner');

  const updateHud = () => {
    const p = document.getElementById('bjProg');
    const s = document.getElementById('bjStat');
    if (p) p.textContent = `${Math.min(totalQ, qIdx + 1)}/${totalQ}`;
    if (s) s.textContent = `对 ${okCount} · 错 ${wrongCount} · 超时 ${timeoutCount}`;
    if (comboEl) {
      if (streakCount >= 2) {
        comboEl.style.display = 'inline-flex';
        comboEl.textContent = `🔥 COMBO ×${streakCount}`;
      } else {
        comboEl.style.display = 'none';
      }
    }
  };

  const finishBinary = () => {
    isGameInProgress = false;
    const avgRt = okCount > 0 ? Math.round(rtSum / okCount) : limitMs;
    if (okCount <= 0) {
      settleTagGame({
        tagKey, levelIdx: lvl, score: 5,
        metricText: `答对 0/${totalQ}`,
        numericVal: 0, smallerBetter: false, unitText: '题',
        ruleText: '正确率为 0 时单局得分不高于 10 分（超时未答按错误计）',
        extraBadges: [`答对 0`, `答错 ${wrongCount}`, `超时 ${timeoutCount}`],
        rawRecord: { okCount, wrongCount, timeoutCount, avgRt }
      });
      return;
    }

    const weightedAcc = weightedMax > 0 ? (weightedEarned / weightedMax) : (okCount / totalQ);
    const spdRatio = ratio01((limitMs * 0.92 - avgRt) / (limitMs * 0.58));
    // 正确率为主(占80)，速度做小幅加权(占20)
    const rawBase = weightedAcc * 80 + spdRatio * 20 * weightedAcc;
    const finalScore = finalizeTagScore(tagKey, rawBase, okCount, totalQ);

    const metricText = tagId === 'math'
      ? `答对 ${okCount}/${totalQ}`
      : `均 ${avgRt}ms (${okCount}/${totalQ})`;
    const badges = [`答对 ${okCount}`, `答错 ${wrongCount}`, `超时 ${timeoutCount}`];
    if (tagId === 'odd_even' && switchTotal > 0) {
      badges.push(`切换题 ${switchOk}/${switchTotal}`);
    }

    settleTagGame({
      tagKey, levelIdx: lvl, score: finalScore,
      metricText,
      numericVal: tagId === 'math' ? okCount : avgRt,
      smallerBetter: TAG_MAP[tagKey].smallerBetter,
      unitText: tagId === 'math' ? '题' : 'ms',
      ruleText: `${TAG_MAP[tagKey].fullTitle}：正确率权重为主 + 平均用时小幅加权；超时与答错分开统计`,
      extraBadges: badges,
      rawRecord: { okCount, wrongCount, timeoutCount, avgRt, switchOk, switchTotal }
    });
  };

  const nextTrial = () => {
    if (qIdx >= totalQ) { finishBinary(); return; }
    isGameInProgress = true;
    currentProgressPct = Math.round((qIdx / totalQ) * 100);
    // V4-10 & V5-02：切入下一题时失焦并彻底清空题干卡状态与按钮残红/绿框
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    shellEl.className = 'timed-q-shell';
    shellEl.style.background = '';
    choicesWrap.innerHTML = '';
    updateHud();
    const rng = makeRoundRng(qIdx + 11);

    let correctIdx = 0; // 0 = left, 1 = right
    let weight = 1.0;
    let mistakeLabel = '';

    if (tagId === 'math') {
      const isTrue = rng() < 0.5;
      let a, b, c, real, eqTxt;
      if (lvl === 0) {
        a = 8 + Math.floor(rng() * 32); b = 5 + Math.floor(rng() * 24);
        const sub = rng() < 0.45;
        if (sub && a < b) [a, b] = [b, a];
        real = sub ? a - b : a + b;
        eqTxt = `${a} ${sub ? '−' : '+'} ${b} = ${isTrue ? real : real + (rng() < 0.5 ? 2 : -2)}`;
      } else if (lvl <= 2) {
        if (rng() < 0.55) {
          a = 4 + Math.floor(rng() * 9); b = 3 + Math.floor(rng() * 9); real = a * b;
          eqTxt = `${a} × ${b} = ${isTrue ? real : real + (rng() < 0.5 ? 2 : -3)}`;
        } else {
          b = 3 + Math.floor(rng() * 8); real = 4 + Math.floor(rng() * 11); a = b * real;
          eqTxt = `${a} ÷ ${b} = ${isTrue ? real : real + (rng() < 0.5 ? 1 : -1)}`;
        }
      } else if (lvl <= 4) {
        a = 4 + Math.floor(rng() * 8); b = 3 + Math.floor(rng() * 8); c = 4 + Math.floor(rng() * 15);
        const sub = rng() < 0.5;
        real = sub ? a * b - c : a * b + c;
        eqTxt = `${a} × ${b} ${sub ? '−' : '+'} ${c} = ${isTrue ? real : real + (rng() < 0.5 ? 2 : -2)}`;
      } else {
        a = 5 + Math.floor(rng() * 11); b = 3 + Math.floor(rng() * 9); c = 3 + Math.floor(rng() * 6);
        real = (a + b) * c;
        eqTxt = `(${a} + ${b}) × ${c} = ${isTrue ? real : real + (rng() < 0.5 ? c : -2)}`;
      }
      correctIdx = isTrue ? 1 : 0;
      mistakeLabel = `${eqTxt}（实为${isTrue ? '对' : '错'}）`;
      qBody.innerHTML = `<div style="font-size:${lvl >= 3 ? '30px' : '38px'};font-weight:900;color:#0F172A">${eqTxt}</div>`;
      choicesWrap.innerHTML = `
        <button class="choice-btn" id="bjBtn0">✕ 错</button>
        <button class="choice-btn" id="bjBtn1">✓ 对</button>
      `;
    } else if (tagId === 'compare') {
      // 比大小：直接点两个数字卡片本身！不显示底部勾叉
      let vA, vB, tA, tB, isClose = false;
      if (lvl === 0) {
        vA = 14 + Math.floor(rng() * 75);
        vB = vA + (rng() < 0.5 ? 1 : -1) * (4 + Math.floor(rng() * 18));
        tA = String(vA); tB = String(vB);
      } else if (lvl === 1) {
        const h = (1 + Math.floor(rng() * 8)) * 100;
        vA = h + 12 + Math.floor(rng() * 75);
        const diff = 1 + Math.floor(rng() * 7);
        isClose = diff <= 3;
        vB = vA + (rng() < 0.5 ? diff : -diff);
        tA = String(vA); tB = String(vB);
      } else if (lvl === 2) {
        vA = +(1.2 + Math.floor(rng() * 85) / 10).toFixed(1);
        const diff = (1 + Math.floor(rng() * 4)) / 10;
        isClose = diff <= 0.2;
        vB = +(vA + (rng() < 0.5 ? diff : -diff)).toFixed(1);
        tA = vA.toFixed(1); tB = vB.toFixed(1);
      } else {
        const x = 5 + Math.floor(rng() * 8), y = 4 + Math.floor(rng() * 9);
        vA = x * y;
        const diff = 1 + Math.floor(rng() * 4);
        isClose = diff <= 2;
        vB = vA + (rng() < 0.5 ? diff : -diff);
        tA = `${x}×${y}`; tB = String(vB);
        if (rng() < 0.5) { [vA, vB] = [vB, vA]; [tA, tB] = [tB, tA]; }
      }
      weight = isClose ? 1.25 : 1.0;
      correctIdx = vA > vB ? 0 : 1;
      const trap = lvl === 5;
      const f0 = trap ? (correctIdx === 0 ? '21px' : '34px') : '28px';
      const f1 = trap ? (correctIdx === 1 ? '21px' : '34px') : '28px';
      mistakeLabel = `${tA} vs ${tB}（更大的是 ${correctIdx === 0 ? tA : tB}）`;
      qBody.innerHTML = `<div style="font-size:14px;font-weight:900;color:#243447">直接点击下方更大的数</div>`;
      choicesWrap.innerHTML = `
        <button class="choice-btn" id="bjBtn0" style="min-height:112px;font-size:${f0}">${tA}</button>
        <button class="choice-btn" id="bjBtn1" style="min-height:112px;font-size:${f1}">${tB}</button>
      `;
    } else if (tagId === 'stroop') {
      // 颜色标签：整屏一个大字 + 下方两个色块选项（看字的颜色，不看字的意思）
      const baseCols = [
        { name: '红', label: '红色', hex: '#E5484D' },
        { name: '蓝', label: '蓝色', hex: '#1C7ED6' },
        { name: '绿', label: '绿色', hex: '#16A34A' },
        { name: '紫', label: '紫色', hex: '#7950F2' },
        { name: '橙', label: '橙色', hex: '#EA580C' }
      ];
      const pool = lvl >= 4
        ? [...baseCols, { name: '粉', label: '粉色', hex: '#DB2777' }, { name: '青', label: '青色', hex: '#0D9488' }]
        : baseCols;
      const incongRatio = [0.65, 0.72, 0.78, 0.82, 0.85, 0.88][lvl];
      const isIncong = rng() < incongRatio;
      const wordObj = pool[Math.floor(rng() * pool.length)];
      const others = pool.filter(c => c.name !== wordObj.name);
      const inkObj = isIncong ? others[Math.floor(rng() * others.length)] : wordObj;
      const distractorObj = isIncong ? wordObj : others[Math.floor(rng() * others.length)];
      weight = isIncong ? 1.45 : 0.75; // 不一致题权重更高，一致题只作热身

      const inkOnLeft = rng() < 0.5;
      correctIdx = inkOnLeft ? 0 : 1;
      const leftCol = inkOnLeft ? inkObj : distractorObj;
      const rightCol = inkOnLeft ? distractorObj : inkObj;
      const bgTint = lvl >= 3 ? pool[Math.floor(rng() * pool.length)].hex + '1E' : '#FFFFFF';
      shellEl.style.background = bgTint;

      mistakeLabel = `「${wordObj.name}」字写成${inkObj.label}（应选${inkObj.label}）`;
      qBody.innerHTML = `<div style="font-size:66px;font-weight:900;line-height:1.1;color:${inkObj.hex}">${wordObj.name}</div>`;
      choicesWrap.innerHTML = `
        <button class="choice-btn" id="bjBtn0" style="min-height:60px;background:${leftCol.hex};color:#fff;border-color:rgba(0,0,0,0.18)">${leftCol.label}</button>
        <button class="choice-btn" id="bjBtn1" style="min-height:60px;background:${rightCol.hex};color:#fff;border-color:rgba(0,0,0,0.18)">${rightCol.label}</button>
      `;
    } else {
      // 奇偶标签：顶部提问横幅中途切换，底部按键100%永久固定为 左「✕ 否」 / 右「✓ 是」，绝不互换键位！
      if (qIdx > 0 && ruleRunLeft <= 0) {
        curRuleMode = curRuleMode === 'ask_odd' ? 'ask_even' : 'ask_odd';
        ruleRunLeft = Math.max(3, (lvl >= 4 ? 3 : 4) + Math.floor(rng() * 2));
        postSwitchLeft = 3; // 换规则后前3题为切换题
        SoundEngine.swap();
        ruleBanner.classList.remove('rule-flip-anim');
        void ruleBanner.offsetWidth;
        ruleBanner.classList.add('rule-flip-anim');
      }
      ruleRunLeft--;

      const maxNum = [39, 79, 99, 199, 299, 499][lvl];
      const num = 3 + Math.floor(rng() * maxNum);
      const isOdd = num % 2 === 1;
      if (curRuleMode === 'ask_odd') {
        ruleBanner.style.background = '#EFF6FF';
        ruleBanner.style.color = '#1D4ED8';
        ruleBanner.textContent = '🔵 当前提问：它是【奇数】吗？';
        correctIdx = isOdd ? 1 : 0;
      } else {
        ruleBanner.style.background = '#FFF7ED';
        ruleBanner.style.color = '#C2410C';
        ruleBanner.textContent = '🟠 规则已换：它是【偶数】吗？';
        correctIdx = !isOdd ? 1 : 0;
      }
      const isSwitchTrial = postSwitchLeft > 0;
      weight = isSwitchTrial ? 1.65 : 1.0;
      mistakeLabel = `${num} 是${isOdd ? '奇数' : '偶数'}（提问：${curRuleMode === 'ask_odd' ? '是奇数吗' : '是偶数吗'} → 应点${correctIdx === 1 ? '是' : '否'}）`;

      qBody.innerHTML = `<div style="font-size:52px;font-weight:900;color:#0F172A">${num}</div>`;
      choicesWrap.innerHTML = `
        <button class="choice-btn btn-neg-idle" id="bjBtn0">✕ 否</button>
        <button class="choice-btn btn-pos-idle" id="bjBtn1">✓ 是</button>
      `;
    }

    const btn0 = document.getElementById('bjBtn0');
    const btn1 = document.getElementById('bjBtn1');
    const rightBtn = correctIdx === 0 ? btn0 : btn1;
    locked = false;

    const submitChoice = (pickedIdx, isTimeout) => {
      if (locked) return;
      locked = true;
      if (timerCtrl) timerCtrl.stop();
      const rt = timerCtrl ? timerCtrl.getElapsedMs() : 500;
      const isOk = !isTimeout && pickedIdx === correctIdx;

      weightedMax += weight;
      if (tagId === 'odd_even' && postSwitchLeft > 0) {
        postSwitchLeft--;
        switchTotal++;
        if (isOk) switchOk++;
      }

      if (isOk) {
        okCount++;
        rtSum += rt;
        weightedEarned += weight;
        streakCount++;
        SoundEngine.ok(streakCount);
      } else if (isTimeout) {
        timeoutCount++;
        streakCount = 0;
        currentMistakes.push(`第 ${qIdx + 1} 题超时：${mistakeLabel}`);
      } else {
        wrongCount++;
        streakCount = 0;
        SoundEngine.err();
        currentMistakes.push(`第 ${qIdx + 1} 题答错：${mistakeLabel}`);
      }

      const chosenBtn = pickedIdx === 0 ? btn0 : (pickedIdx === 1 ? btn1 : null);
      qIdx++;
      updateHud();
      TimedTrialHelper.showFeedback({
        shellEl,
        chosenBtn,
        correctBtn: rightBtn,
        isCorrect: isOk,
        isTimeout,
        onAfter: () => {
          shellEl.style.background = '#FFFFFF';
          nextTrial();
        }
      });
    };

    btn0.onclick = () => submitChoice(0, false);
    btn1.onclick = () => submitChoice(1, false);
    timerCtrl = TimedTrialHelper.startCountdown('bj', limitMs, () => submitChoice(-1, true));
  };

  nextTrial();
}

// ---------------------------------------------------------------------
// 框架 3：快手分拣 (quick_sort:main) — 扩容双倍词池 + N=6 滑动窗口去重队列
// ---------------------------------------------------------------------
function runQuickSort(stage, levelIdx) {
  const tagKey = 'quick_sort:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const THEMES = [
    {
      l: '🍎 水果筐', lSub: '水果归左',
      lPool: ['🍎苹果','🍌香蕉','🍇葡萄','🍓草莓','🍑蜜桃','🍉西瓜','🍍菠萝','🍒樱桃','🥝猕猴桃','🍊柑橘','🍐雪梨','🥭芒果'],
      r: '🥦 蔬菜筐', rSub: '蔬菜归右',
      rPool: ['🥦西蓝花','🥕胡萝卜','🌽玉米','🍆茄子','🥬青菜','🍄香菇','🥒黄瓜','🍅番茄','🥔土豆','🧅洋葱','🌶️辣椒','🎃南瓜']
    },
    {
      l: '🐾 陆地兽', lSub: '地上跑的',
      lPool: ['🐶小狗','🐱猫咪','🐼熊猫','🦊狐狸','🐯老虎','🐰兔子','🦁狮子','🐻棕熊','🐨考拉','🦌梅花鹿','🐘大象','🦒长颈鹿'],
      r: '🪽 空中鸟', rSub: '天上飞的',
      rPool: ['🦅雄鹰','🦉猫头鹰','🦋蝴蝶','🐝蜜蜂','🦜鹦鹉','🕊️白鸽','🦢天鹅','🦩火烈鸟','🐦燕子','蜻蜓','🦇蝙蝠','🦚孔雀']
    },
    {
      l: '🧊 冰爽饮', lSub: '清凉冷食',
      lPool: ['🍦甜筒','🍧刨冰','🧋冰奶茶','🥤冰可乐','🍨冰淇淋','🧊冰块','🍉冰镇瓜','🍋冰柠水','🥥冰椰汁','🍮冰布丁','🍹冰果茶','🫐冻蓝莓'],
      r: '🍲 热腾食', rSub: '热乎出锅',
      rPool: ['🍲热火锅','🍜热汤面','🥟热煎饺','☕热咖啡','🍠烤红薯','🍕烤披萨','包子','🥣热米粥','🍢关东煮','🍗炸鸡腿','🍵热绿茶','🥘煲仔饭']
    }
  ];
  const cfgs = [
    { durSec: 30, themeIdx: 0, fallMs: 2600, spawnMs: 950, swaps: [], targetNet: 24 },
    { durSec: 32, themeIdx: 1, fallMs: 2350, spawnMs: 840, swaps: [], targetNet: 27 },
    { durSec: 34, themeIdx: 2, fallMs: 2200, spawnMs: 800, swaps: [], targetNet: 29 },
    { durSec: 34, themeIdx: 0, fallMs: 2150, spawnMs: 780, swaps: [17], targetNet: 29 },
    { durSec: 36, themeIdx: 1, fallMs: 1980, spawnMs: 720, swaps: [15], targetNet: 31 },
    { durSec: 38, themeIdx: 2, fallMs: 1850, spawnMs: 680, swaps: [13, 26], targetNet: 33 }
  ];
  const cfg = cfgs[lvl];
  const th = THEMES[cfg.themeIdx];

  let swapped = false, items = [], seq = 0, ok = 0, wrong = 0, missed = 0;
  const recentLabels = []; // 滑动窗口去重队列 (N = 6)
  const DEDUP_WINDOW = 6;
  let lastCat = -1, sameCatStreak = 0;
  let playing = true, startAt = GameClock.now(), nextSpawn = startAt + 300;
  const triggered = new Set();
  let lastCd = -1;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner" id="qsRule">📦 王牌分拣流水线：物资滑落，左拨进左箱，右拨进右箱！</div>
    <div class="hud-bar">
      <div class="hud-target">正确分拣 <span class="hud-badge" id="qsNet">0</span> <span style="font-size:12px" id="qsErr">错0·漏0</span></div>
      <div class="hud-timer" id="qsTime">${cfg.durSec}s</div>
    </div>
    <div class="sort-stage" id="qsStage"><div class="conveyor-top-rail"></div></div>
    <div class="sort-baskets">
      <button class="sort-basket" id="qsLeft"></button>
      <button class="sort-basket alt" id="qsRight"></button>
    </div>
  `;

  const stg = document.getElementById('qsStage');
  const bL = document.getElementById('qsLeft');
  const bR = document.getElementById('qsRight');

  const renderBaskets = () => {
    bL.className = 'sort-basket' + (swapped ? ' alt' : '');
    bR.className = 'sort-basket' + (swapped ? '' : ' alt');
    bL.innerHTML = `<span>${swapped ? th.r : th.l}</span><span style="font-size:10.5px;opacity:0.9">${swapped ? '已换到左筐' : th.lSub}</span>`;
    bR.innerHTML = `<span>${swapped ? th.l : th.r}</span><span style="font-size:10.5px;opacity:0.9">${swapped ? '已换到右筐' : th.rSub}</span>`;
  };
  renderBaskets();

  const updateHud = () => {
    // FIX-11：直接显示正确分拣数，避免漏多时恒显 0 造成未计分错觉
    const nEl = document.getElementById('qsNet');
    const eEl = document.getElementById('qsErr');
    if (nEl) nEl.textContent = ok;
    if (eEl) eEl.textContent = `错${wrong}·漏${missed}`;
  };

  const spawnOne = (vNow) => {
    const rng = makeRoundRng(seq);
    let cat = rng() < 0.5 ? 0 : 1;
    if (cat === lastCat && sameCatStreak >= 2) cat = 1 - cat;
    sameCatStreak = (cat === lastCat) ? (sameCatStreak + 1) : 1;
    lastCat = cat;

    const pool = cat === 0 ? th.lPool : th.rPool;
    const avail = pool.filter(lbl => !recentLabels.includes(lbl));
    const pickFrom = avail.length > 0 ? avail : pool;
    const label = pickFrom[Math.floor(rng() * pickFrom.length)];
    recentLabels.push(label);
    if (recentLabels.length > DEDUP_WINDOW) recentLabels.shift();

    const el = document.createElement('div');
    el.className = 'sort-item';
    el.style.marginLeft = `${-48 + Math.round((rng() - 0.5) * 44)}px`;
    el.textContent = label;
    el.style.top = '16px';
    el.style.opacity = '0.2';
    el.style.transition = 'opacity 0.16s ease';
    stg.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; });
    // BUG-03：L1 前 4 个物资降低初速平滑起步
    const speedFactor = (lvl === 0 && seq < 4) ? 1.25 : 1.0;
    items.push({ id: seq++, cat, label, spawnedAt: vNow, fallDur: Math.round(cfg.fallMs * speedFactor), el });
  };

  const finishSort = () => {
    if (!playing) return;
    playing = false;
    isGameInProgress = false;
    GameClock.cancelRaf();
    items.forEach(it => it.el.remove());
    items = [];
    const total = ok + wrong + missed;
    const net = Math.max(0, ok - wrong - missed);
    const acc = total > 0 ? (ok / total) : 0;
    const rawBase = ok === 0 ? 5 : (ratio01(net / cfg.targetNet) * 76 + acc * 24);
    const finalScore = finalizeTagScore(tagKey, rawBase, ok, Math.max(1, total));
    settleTagGame({
      tagKey, levelIdx: lvl, score: finalScore,
      metricText: `净拣 ${net} 个`,
      numericVal: net, smallerBetter: false, unitText: '个',
      ruleText: '快手分拣：按净分拣数与准确率计分；弹窗暂停期间掉落物完全冻结不扣分',
      extraBadges: [`分对 ${ok}`, `分错 ${wrong}`, `漏接 ${missed}`],
      rawRecord: { ok, wrong, missed, net }
    });
  };

  const sortOne = (side) => {
    if (!playing || items.length === 0) return;
    SoundEngine.itemSlide();
    const item = items.shift();
    item.el.classList.add('sorting-out');
    const basketCat = side === 0 ? (swapped ? 1 : 0) : (swapped ? 0 : 1);
    const isOk = item.cat === basketCat;
    item.el.style.transition = 'transform 0.14s ease, opacity 0.14s';
    item.el.style.transform = `translate(${side === 0 ? -90 : 90}px, 24px) scale(0.8)`;
    item.el.style.opacity = '0';
    addTimeout(() => item.el.remove(), 150);

    if (isOk) {
      ok++; streakCount++; SoundEngine.ok(streakCount);
    } else {
      wrong++; streakCount = 0; SoundEngine.err();
      currentMistakes.push(`「${item.label}」误分到${side === 0 ? '左' : '右'}筐`);
    }
    updateHud();
    if (items.length === 0 && playing) {
      const vNow = GameClock.now();
      spawnOne(vNow);
      nextSpawn = vNow + cfg.spawnMs;
    }
  };

  const frame = (vNow) => {
    if (!playing) return;
    const elapsedSec = (vNow - startAt) / 1000;
    const left = Math.max(0, cfg.durSec - elapsedSec);
    const secCeil = Math.ceil(left);
    const tm = document.getElementById('qsTime');
    if (tm) {
      tm.textContent = secCeil + 's';
      tm.classList.toggle('urgent', secCeil <= 5);
    }
    currentProgressPct = Math.min(99, Math.round((elapsedSec / cfg.durSec) * 100));
    if (secCeil <= 5 && secCeil >= 1 && secCeil !== lastCd) {
      lastCd = secCeil;
      SoundEngine.countdownFinal(secCeil);
    }

    cfg.swaps.forEach((swSec, idx) => {
      if (elapsedSec >= swSec && !triggered.has(idx)) {
        triggered.add(idx);
        swapped = !swapped;
        SoundEngine.swap();
        renderBaskets();
        const rl = document.getElementById('qsRule');
        if (rl) rl.textContent = '🔀 注意：左右篮筐已互换位置！';
        nextSpawn = Math.max(nextSpawn, vNow + 600);
      }
    });

    if (left <= 0) { finishSort(); return; }

    if (vNow >= nextSpawn && items.length < (lvl >= 4 ? 3 : 2)) {
      spawnOne(vNow);
      nextSpawn = vNow + cfg.spawnMs;
    }

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const prog = (vNow - it.spawnedAt) / it.fallDur;
      if (prog >= 1) {
        items.splice(i, 1);
        it.el.remove();
        missed++;
        streakCount = 0;
        SoundEngine.err();
        currentMistakes.push(`漏接了「${it.label}」`);
        updateHud();
      } else {
        // V5-05：从掉落区内部 14px 淡入出生并匀速滑落，彻底不碰顶边硬裁切
        it.el.style.top = (14 + prog * 166).toFixed(1) + 'px';
      }
    }
    addRaf(frame);
  };

  bL.onclick = () => sortOne(0);
  bR.onclick = () => sortOne(1);
  let sx = null;
  stg.onpointerdown = (e) => { sx = e.clientX; };
  stg.onpointerup = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) >= 24) sortOne(dx < 0 ? 0 : 1);
  };
  addRaf(frame);
}

// ---------------------------------------------------------------------
// 框架 4：找不同 (find_diff: geo | man | emoji | text | color)
// 5 标签各自乘独立难度系数 1.00 ~ 1.18，各自保存最佳成绩
// ---------------------------------------------------------------------
function makeGeoSvgV6(variant, isOdd, color) {
  if (variant === 0) {
    const line = isOdd ? '<line x1="16" y1="32" x2="32" y2="16" stroke="#fff" stroke-width="3"/>' : '<line x1="16" y1="16" x2="32" y2="32" stroke="#fff" stroke-width="3"/>';
    return `<svg viewBox="0 0 48 48" width="76%" height="76%"><polygon points="24,4 44,24 24,44 4,24" fill="${color}"/>${line}</svg>`;
  } else if (variant === 1) {
    const dot = isOdd ? '<circle cx="24" cy="14" r="3.5" fill="#fff"/>' : '<circle cx="24" cy="34" r="3.5" fill="#fff"/>';
    return `<svg viewBox="0 0 48 48" width="76%" height="76%"><circle cx="24" cy="24" r="18" fill="${color}"/><circle cx="24" cy="24" r="8" fill="none" stroke="#fff" stroke-width="3"/>${dot}</svg>`;
  } else if (variant === 2) {
    const extra = isOdd ? '<rect x="19" y="19" width="10" height="10" fill="#fff"/>' : '<circle cx="24" cy="24" r="5.5" fill="#fff"/>';
    return `<svg viewBox="0 0 48 48" width="76%" height="76%"><rect x="8" y="8" width="32" height="32" rx="6" fill="${color}"/>${extra}</svg>`;
  } else if (variant === 3) {
    const tri = isOdd ? '<polygon points="24,33 14,16 34,16" fill="#fff"/>' : '<polygon points="24,15 34,32 14,32" fill="#fff"/>';
    return `<svg viewBox="0 0 48 48" width="76%" height="76%"><polygon points="24,4 42,14 42,34 24,44 6,34 6,14" fill="${color}"/>${tri}</svg>`;
  } else {
    const notch = isOdd ? '<circle cx="32" cy="16" r="4" fill="#fff"/>' : '<circle cx="16" cy="16" r="4" fill="#fff"/>';
    return `<svg viewBox="0 0 48 48" width="76%" height="76%"><rect x="7" y="11" width="34" height="26" rx="13" fill="${color}"/>${notch}<line x1="16" y1="28" x2="32" y2="28" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
}

function makeStickmanSvgV6(variant, isOdd, color) {
  const headX = (variant === 3 && isOdd) ? 28 : 24;
  const leftArm = (variant === 0 && isOdd) || (variant === 4 && isOdd) ? 'M24,22 L12,14' : 'M24,22 L12,28';
  const rightArm = (variant === 1 && isOdd) || (variant === 4 && isOdd) ? 'M24,22 L36,14' : 'M24,22 L36,28';
  const leg = (variant === 2 && isOdd) ? 'M24,33 L32,44 M24,33 L20,44' : 'M24,33 L16,44 M24,33 L32,44';
  return `<svg viewBox="0 0 48 48" width="78%" height="78%"><circle cx="${headX}" cy="12" r="6" fill="none" stroke="${color}" stroke-width="3.2"/><path d="M24,18 L24,33 ${leftArm} ${rightArm} ${leg}" stroke="${color}" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>`;
}

function runFindDiff(stage, tagId, levelIdx) {
  const tagKey = `find_diff:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const durSec = 32;
  const baseGrid = [3, 4, 4, 5, 5, 6][lvl];
  const targetNet = [10, 11, 12, 12, 13, 13][lvl];

  const textPairs = [
    ['币','巾'],['己','已'],['未','末'],['日','曰'],['土','士'],['大','太'],['木','本'],['王','玉'],
    ['千','干'],['乌','鸟'],['戊','戌'],['人','入'],['买','卖'],['茶','荼'],['盲','育'],['辩','辨'],
    ['折','拆'],['拔','拨'],['免','兔'],['竞','竟'],['候','侯'],['治','冶'],['祟','崇'],['微','徽']
  ];
  const emojiPairs = [
    ['😀','😃'],['🕐','🕑'],['🔒','🔓'],['🌙','🌛'],['🍎','🍅'],['🐱','🐯'],['⭐','🌟'],['❤️','🧡'],
    ['🍀','☘️'],['👀','👁️'],['🔔','🔕'],['📦','📫'],['🎵','🎶'],['🌞','🌝'],['🐻','🐼'],['🍒','🍓']
  ];

  let rounds = 0, errors = 0, startAt = GameClock.now(), lastCd = -1, ended = false;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner">🕵️ 侦探放大镜：一眼揪出队列里唯一露出破绽的伪装卧底！</div>
    <div class="hud-bar">
      <div class="hud-target">揪出卧底 <span class="hud-badge" id="fdOk">0</span> <span style="font-size:12px;color:#B91C1C" id="fdErr">点错 0 次</span></div>
      <div class="hud-timer" id="fdTimer">${durSec}s</div>
    </div>
    <div class="board-wrap"><div class="grid-board" id="fdBoard"></div></div>
  `;

  const renderRound = () => {
    const rng = makeRoundRng(rounds + lvl * 31);
    const size = Math.min(7, baseGrid + Math.floor(rounds / 4));
    const total = size * size;
    const odd = Math.floor(rng() * total);
    const board = document.getElementById('fdBoard');
    if (!board) return;
    board.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    board.innerHTML = '';

    const pair = textPairs[Math.floor(rng() * textPairs.length)];
    const epair = emojiPairs[Math.floor(rng() * emojiPairs.length)];
    const variant = Math.floor(rng() * 5);
    const color = PALETTE[Math.floor(rng() * PALETTE.length)];
    const hue = Math.floor(rng() * 360);
    const deltaL = Math.max(4.8, (16 - lvl * 1.1) - rounds * 0.65);

    for (let i = 0; i < total; i++) {
      const c = document.createElement('div');
      c.className = 'grid-cell';
      const isOdd = i === odd;
      if (tagId === 'text') {
        c.style.fontSize = size >= 6 ? '17px' : size === 5 ? '21px' : '25px';
        c.style.color = color;
        c.textContent = isOdd ? pair[1] : pair[0];
      } else if (tagId === 'emoji') {
        c.innerHTML = makeExprFaceSvg(variant, isOdd, color);
      } else if (tagId === 'geo') {
        c.innerHTML = makeGeoSvgV6(variant, isOdd, color);
      } else if (tagId === 'man') {
        c.innerHTML = makeStickmanSvgV6(variant, isOdd, color);
      } else {
        c.style.border = 'none';
        c.style.background = `hsl(${hue}, 62%, ${isOdd ? 48 + deltaL : 48}%)`;
      }
      c.onclick = () => {
        if (ended) return;
        if (isOdd) {
          rounds++;
          streakCount++;
          SoundEngine.ok(streakCount);
          spawnPopParticles(c, '#10B981');
          document.getElementById('fdOk').textContent = rounds;
          addTimeout(renderRound, 70);
        } else {
          errors++;
          streakCount = 0;
          SoundEngine.err();
          document.getElementById('fdErr').textContent = `点错 ${errors} 次`;
          currentMistakes.push(`第 ${rounds + 1} 轮误点第 ${i + 1} 格`);
          c.classList.add('error');
          addTimeout(() => c.classList.remove('error'), 230);
        }
      };
      board.appendChild(c);
    }
  };

  renderRound();
  addInterval(() => {
    if (ended) return;
    const elapsed = (GameClock.now() - startAt) / 1000;
    const left = Math.max(0, durSec - elapsed);
    const secCeil = Math.ceil(left);
    const tm = document.getElementById('fdTimer');
    if (tm) {
      tm.textContent = secCeil + 's';
      tm.classList.toggle('urgent', secCeil <= 5);
    }
    currentProgressPct = Math.min(99, Math.round((elapsed / durSec) * 100));
    if (secCeil <= 5 && secCeil >= 1 && secCeil !== lastCd) {
      lastCd = secCeil;
      SoundEngine.countdownFinal(secCeil);
    }
    if (left <= 0) {
      ended = true;
      isGameInProgress = false;
      const net = Math.max(0, rounds - errors);
      const acc = (rounds + errors) > 0 ? rounds / (rounds + errors) : 0;
      const rawBase = rounds === 0 ? 5 : (ratio01(net / targetNet) * 74 + acc * 18);
      const finalScore = finalizeTagScore(tagKey, rawBase, rounds, Math.max(1, rounds + errors));
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `净对 ${net} 轮`,
        numericVal: net, smallerBetter: false, unitText: '轮',
        ruleText: `${TAG_MAP[tagKey].fullTitle}：以限时净答对轮数为基础 × 难度系数 ${TAG_MAP[tagKey].coef.toFixed(2)}`,
        extraBadges: [`找对 ${rounds}轮`, `点错 ${errors}次`, `系数 ×${TAG_MAP[tagKey].coef.toFixed(2)}`],
        rawRecord: { rounds, errors, net }
      });
    }
  }, 80);
}

// ---------------------------------------------------------------------
// 框架 5：定位骰子 (shell_game:main) — 支持每局 1 次「重看洗牌」回放
// ---------------------------------------------------------------------
function makeCupSvgV6() {
  return `<svg viewBox="0 0 64 78" width="62" height="76">
    <defs>
      <linearGradient id="cupGradV6" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#1D4ED8"/>
        <stop offset="28%" stop-color="#60A5FA"/>
        <stop offset="56%" stop-color="#3B82F6"/>
        <stop offset="100%" stop-color="#1E3A8A"/>
      </linearGradient>
      <linearGradient id="cupRimV6" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#DBEAFE"/>
        <stop offset="100%" stop-color="#60A5FA"/>
      </linearGradient>
    </defs>
    <path d="M12,13 L52,13 L60,71 Q32,77 4,71 Z" fill="url(#cupGradV6)" stroke="#1E3A8A" stroke-width="1.6"/>
    <path d="M18,18 L14,66" stroke="rgba(255,255,255,0.42)" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="32" cy="13" rx="20" ry="6" fill="url(#cupRimV6)" stroke="#1E3A8A" stroke-width="1.6"/>
    <ellipse cx="32" cy="13" rx="14" ry="3.2" fill="#1E40AF" opacity="0.45"/>
    <path d="M8,68 Q32,73.5 56,68" stroke="rgba(255,255,255,0.45)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function runShellGame(stage, levelIdx) {
  const tagKey = 'shell_game:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const cfgs = [
    { cups: 3, swaps: 5, ms: 460, rounds: 3 },
    { cups: 3, swaps: 7, ms: 380, rounds: 3 },
    { cups: 4, swaps: 8, ms: 350, rounds: 3 },
    { cups: 4, swaps: 10, ms: 290, rounds: 4 },
    { cups: 5, swaps: 10, ms: 270, rounds: 4 },
    { cups: 5, swaps: 12, ms: 235, rounds: 4 }
  ];
  const cfg = cfgs[lvl];
  let round = 0, okCount = 0, errCount = 0, replayUsed = false;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner">🎩 街头魔术秀：盯紧藏着幸运红骰的魔术杯，换完位掀开它！</div>
    <div class="hud-bar">
      <div class="hud-target" id="shPrompt">第 1/${cfg.rounds} 幕 · 盯紧红骰子</div>
      <button class="btn btn-outline" id="shReplayBtn" style="padding:4px 10px;font-size:12px" disabled>🔄 慢放重看 (1)</button>
    </div>
    <div class="shell-stage" id="shStage"><div class="shell-table-line"></div></div>
  `;

  const replayBtn = document.getElementById('shReplayBtn');

  const runRound = () => {
    const rng = makeRoundRng(round + 5);
    const slotPct = cfg.cups === 3 ? [18, 50, 82] : cfg.cups === 4 ? [13, 38, 62, 87] : [10, 30, 50, 70, 90];
    const baseTop = 68;
    const ballCupIdx = Math.floor(rng() * cfg.cups);
    const totalSwaps = cfg.swaps + round * 2;
    const swapPairs = [];
    for (let s = 0; s < totalSwaps; s++) {
      const a = Math.floor(rng() * cfg.cups);
      const b = (a + 1 + Math.floor(rng() * (cfg.cups - 1))) % cfg.cups;
      swapPairs.push([a, b]);
    }

    let cupSlot = Array.from({ length: cfg.cups }, (_, i) => i);
    let canPick = false;
    const box = document.getElementById('shStage');
    box.innerHTML = '<div class="shell-table-line"></div>';

    const cupEls = Array.from({ length: cfg.cups }, (_, id) => {
      const el = document.createElement('div');
      el.className = 'shell-cup';
      el.style.left = slotPct[cupSlot[id]] + '%';
      el.style.top = baseTop + 'px';
      if (cfg.cups >= 5) el.style.transform = 'scale(0.84)';
      el.innerHTML = `<div class="cup-shadow"></div><div class="cup-svg-wrap">${makeCupSvgV6()}</div><div class="shell-dice"><i></i><i></i><i></i><i></i></div>`;
      el.onclick = () => {
        if (!canPick) return;
        canPick = false;
        replayBtn.disabled = true;
        cupEls[ballCupIdx].classList.add('lifted', 'show-dice');
        if (id !== ballCupIdx) el.classList.add('lifted');
        if (id === ballCupIdx) {
          okCount++; streakCount++; SoundEngine.ok(streakCount);
          document.getElementById('shPrompt').textContent = '✓ 找对了！';
        } else {
          errCount++; streakCount = 0; SoundEngine.err();
          document.getElementById('shPrompt').textContent = '✕ 猜错了，红骰子在这里';
          currentMistakes.push(`第 ${round + 1} 轮漏跟了红骰子杯`);
        }
        round++;
        currentProgressPct = Math.round((round / cfg.rounds) * 100);
        addTimeout(() => {
          if (round >= cfg.rounds) {
            isGameInProgress = false;
            const ratio = okCount / cfg.rounds;
            const rawBase = okCount === 0 ? 6 : (34 + ratio * 64);
            const finalScore = finalizeTagScore(tagKey, rawBase, okCount, cfg.rounds);
            settleTagGame({
              tagKey, levelIdx: lvl, score: finalScore,
              metricText: `命中 ${okCount}/${cfg.rounds}`,
              numericVal: okCount, smallerBetter: false, unitText: '轮',
              ruleText: `定位骰子：共 ${cfg.rounds} 轮动态追踪，每局可用 1 次重看洗牌`,
              extraBadges: [`命中 ${okCount}轮`, `失误 ${errCount}轮`],
              rawRecord: { okCount, errCount, replayUsed }
            });
          } else {
            SoundEngine.roundClear();
            runRound();
          }
        }, 820);
      };
      box.appendChild(el);
      return el;
    });

    const animatePair = (cupA, cupB, durMs, doneCb) => {
      SoundEngine.swap();
      cupEls[cupA].classList.add('moving');
      cupEls[cupB].classList.add('moving');
      const sA = slotPct[cupSlot[cupA]], eA = slotPct[cupSlot[cupB]];
      const sB = eA, eB = sA;
      const t0 = GameClock.now();
      const stepFrame = (vNow) => {
        const p = Math.min(1, (vNow - t0) / durMs);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const arc = Math.sin(p * Math.PI) * 32;
        cupEls[cupA].style.left = (sA + (eA - sA) * e) + '%';
        cupEls[cupA].style.top = (baseTop - arc) + 'px'; cupEls[cupA].style.zIndex = 5;
        cupEls[cupB].style.left = (sB + (eB - sB) * e) + '%';
        cupEls[cupB].style.top = (baseTop + arc) + 'px'; cupEls[cupB].style.zIndex = 3;
        if (p < 1) addRaf(stepFrame);
        else {
          cupEls[cupA].classList.remove('moving');
          cupEls[cupB].classList.remove('moving');
          const tmp = cupSlot[cupA]; cupSlot[cupA] = cupSlot[cupB]; cupSlot[cupB] = tmp;
          cupEls[cupA].style.top = baseTop + 'px'; cupEls[cupB].style.top = baseTop + 'px';
          doneCb();
        }
      };
      addRaf(stepFrame);
    };

    const playSequence = () => {
      canPick = false;
      replayBtn.disabled = true;
      cupSlot = Array.from({ length: cfg.cups }, (_, i) => i);
      cupEls.forEach((el, idx) => {
        el.classList.remove('lifted', 'show-dice');
        el.style.left = slotPct[idx] + '%';
        el.style.top = baseTop + 'px';
      });
      document.getElementById('shPrompt').textContent = `第 ${round + 1}/${cfg.rounds} 轮 · 看清骰子位置`;
      cupEls[ballCupIdx].classList.add('lifted', 'show-dice');

      addTimeout(() => {
        cupEls[ballCupIdx].classList.remove('lifted');
        addTimeout(() => {
          cupEls[ballCupIdx].classList.remove('show-dice');
          document.getElementById('shPrompt').textContent = `第 ${round + 1}/${cfg.rounds} 轮 · 洗牌中…`;
          let idx = 0;
          const speed = Math.max(200, cfg.ms - round * 22);
          const nextSwap = () => {
            if (idx >= swapPairs.length) {
              canPick = true;
              document.getElementById('shPrompt').textContent = '洗完啦！请点击藏着骰子的杯子';
              if (!replayUsed) replayBtn.disabled = false;
              return;
            }
            const [a, b] = swapPairs[idx++];
            animatePair(a, b, speed, () => addTimeout(nextSwap, 38));
          };
          nextSwap();
        }, 250);
      }, 900);
    };

    replayBtn.onclick = () => {
      if (!canPick || replayUsed) return;
      SoundEngine.click();
      replayUsed = true;
      replayBtn.textContent = '🔄 已用重看';
      replayBtn.disabled = true;
      playSequence();
    };

    playSequence();
  };

  runRound();
}

// ---------------------------------------------------------------------
// 框架 6：火眼划消 (symbol_scan:main) — 45s 整局顶部倒计时，把所有目标点全
// ---------------------------------------------------------------------
function runSymbolScan(stage, levelIdx) {
  const tagKey = 'symbol_scan:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const durSec = 45;
  const POOLS = [
    // FIX-10：移除易误认成黄色纽扣的 lion 图标，统一高辨识萌宠画风
    [{ t: ['cat'], d: ['dog','fox','bear','panda','rabbit','frog'], svg: true, label: '猫咪' }, { t: ['fox'], d: ['dog','cat','bear','rabbit','panda','frog'], svg: true, label: '狐狸' }],
    [{ t: ['↗'], d: ['↑','↓','←','→','↖','↘','↙'] }, { t: ['↙'], d: ['↑','↓','←','→','↖','↗','↘'] }],
    [{ t: ['午'], d: ['牛','干','千','平','生','升'] }, { t: ['晴'], d: ['睛','请','清','情','精','猜'] }],
    [{ t: ['◆'], d: ['●','▲','■','★','⬟','▼'] }, { t: ['▲'], d: ['●','◆','■','★','▼','◀'] }],
    [{ t: ['bolt','star'], d: ['moon','sun','flame','gem','leaf','heart'], svg: true, label: '闪电/星' }, { t: ['↗','↙'], d: ['↑','↓','←','→','↖','↘'] }]
  ];
  const cfgs = [
    { cols: 4, rows: 4, poolIdx: 0, tNum: 4, rotSec: 0, targetNet: 32 },
    { cols: 5, rows: 4, poolIdx: 1, tNum: 4, rotSec: 0, targetNet: 32 },
    { cols: 5, rows: 5, poolIdx: 2, tNum: 5, rotSec: 0, targetNet: 31 },
    { cols: 5, rows: 5, poolIdx: 3, tNum: 5, rotSec: 0, targetNet: 33 },
    { cols: 5, rows: 5, poolIdx: 4, tNum: 6, rotSec: 0, targetNet: 34 },
    { cols: 5, rows: 5, poolIdx: 4, tNum: 6, rotSec: 15, targetNet: 35 }
  ];
  const cfg = cfgs[lvl];
  let wave = 0, ok = 0, err = 0, rem = 0, ended = false;
  const startAt = GameClock.now();
  let lastRot = startAt, lastCd = -1;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner">🛒 寻宝大扫除：把货架上的指定目标宝贝全扫进篮子，别拿错！</div>
    <div class="hud-bar">
      <div class="hud-target">本屏寻宝 <span class="hud-badge" id="ssBadge" style="font-size:18px">--</span> <span style="font-size:12px" id="ssRem">剩0</span></div>
      <div class="hud-timer" id="ssTimer">${durSec}s</div>
    </div>
    <div class="board-wrap"><div class="grid-board" id="ssBoard" style="grid-template-columns:repeat(${cfg.cols}, 1fr)"></div></div>
  `;

  const board = document.getElementById('ssBoard');

  const buildWave = () => {
    const rng = makeRoundRng(wave + 13);
    const groupList = POOLS[cfg.poolIdx];
    const grp = groupList[wave % groupList.length];
    const total = cfg.cols * cfg.rows;
    rem = cfg.tNum;
    const arr = [];
    for (let i = 0; i < cfg.tNum; i++) arr.push({ sym: grp.t[i % grp.t.length], ok: true });
    while (arr.length < total) arr.push({ sym: grp.d[Math.floor(rng() * grp.d.length)], ok: false });
    const shuf = seededShuffle(arr, rng);

    const badgeEl = document.getElementById('ssBadge');
    if (grp.svg) {
      badgeEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;vertical-align:middle">${grp.t.map(k => makeFlatIconSvg(k, 20)).join('<span style="font-size:12px">/</span>')}</span>`;
    } else {
      badgeEl.textContent = grp.t.join(' / ');
    }
    document.getElementById('ssRem').textContent = `本屏剩 ${rem}`;
    board.innerHTML = '';

    shuf.forEach(item => {
      const c = document.createElement('div');
      c.className = 'grid-cell';
      c.style.fontSize = cfg.cols <= 4 ? '26px' : '22px';
      if (grp.svg) {
        c.innerHTML = makeFlatIconSvg(item.sym, cfg.cols <= 4 ? 30 : 25);
      } else {
        c.textContent = item.sym;
      }
      c.onclick = () => {
        if (ended || c.classList.contains('done') || c.classList.contains('scan-cleared')) return;
        if (item.ok) {
          ok++; rem--; streakCount++; SoundEngine.ok(streakCount);
          c.classList.add('done', 'scan-cleared');
          spawnPopParticles(c, '#10B981');
          document.getElementById('ssRem').textContent = `本屏剩 ${rem}`;
          if (rem <= 0) {
            wave++;
            lastRot = GameClock.now();
            SoundEngine.roundClear();
            addTimeout(() => { if (!ended) buildWave(); }, 180);
          }
        } else {
          err++; streakCount = 0; SoundEngine.err();
          currentMistakes.push(`目标「${grp.label || grp.t.join('/')}」时误点了干扰项`);
          c.classList.add('error');
          addTimeout(() => c.classList.remove('error'), 240);
        }
      };
      board.appendChild(c);
    });
  };

  buildWave();
  addInterval(() => {
    if (ended) return;
    const vNow = GameClock.now();
    const elapsed = (vNow - startAt) / 1000;
    const left = Math.max(0, durSec - elapsed);
    const secCeil = Math.ceil(left);
    const tm = document.getElementById('ssTimer');
    if (tm) {
      tm.textContent = secCeil + 's';
      tm.classList.toggle('urgent', secCeil <= 5);
    }
    currentProgressPct = Math.min(99, Math.round((elapsed / durSec) * 100));
    if (secCeil <= 5 && secCeil >= 1 && secCeil !== lastCd) {
      lastCd = secCeil;
      SoundEngine.countdownFinal(secCeil);
    }
    if (cfg.rotSec > 0 && (vNow - lastRot) >= cfg.rotSec * 1000 && left > 3) {
      wave++;
      lastRot = vNow;
      SoundEngine.swap();
      buildWave();
    }
    if (left <= 0) {
      ended = true;
      isGameInProgress = false;
      const net = Math.max(0, ok - err);
      const acc = (ok + err) > 0 ? ok / (ok + err) : 0;
      const rawBase = ok === 0 ? 5 : (ratio01(net / cfg.targetNet) * 76 + acc * 22);
      const finalScore = finalizeTagScore(tagKey, rawBase, ok, Math.max(1, ok + err));
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `净点对 ${net} 个`,
        numericVal: net, smallerBetter: false, unitText: '个',
        ruleText: '火眼划消（45s）：把每屏全部目标符号点全，按净点对数与准确率计分',
        extraBadges: [`点对 ${ok}`, `误点 ${err}`, `完成 ${wave}屏`],
        rawRecord: { ok, err, net, wave }
      });
    }
  }, 80);
}

// ---------------------------------------------------------------------
// 框架 7：见缝插针 (pin_needle:main) — GameClock 帧差驱动，暂停即刻静止
// ---------------------------------------------------------------------
function runPinNeedle(stage, levelIdx) {
  const tagKey = 'pin_needle:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const cfgs = [
    { speed: 58, target: 8,  init: 3, vary: false, rev: false },
    { speed: 70, target: 11, init: 4, vary: false, rev: false },
    { speed: 82, target: 13, init: 5, vary: true,  rev: false },
    { speed: 88, target: 15, init: 5, vary: false, rev: true  },
    { speed: 96, target: 17, init: 6, vary: true,  rev: true  },
    { speed: 108, target: 20, init: 7, vary: true, rev: true  }
  ];
  const cfg = cfgs[lvl];

  stage.innerHTML = `
    <div class="rule-banner">🌍 星球插旗挑战：看准小行星旋转空隙发射信号旗，别撞上已有旗帜！</div>
    <div class="hud-bar">
      <div class="hud-target">待插信号旗 <span class="hud-badge" id="pnRem">${cfg.target}</span> 面</div>
      <div style="font-size:12.5px;font-weight:800;color:#0F172A">${cfg.rev ? '⚠️ 星球会反转自转' : '🚀 轻点星盘发射'}</div>
    </div>
    <canvas id="pnCanvas" style="width:268px;height:276px;background:#fff;border-radius:18px;box-shadow:0 4px 14px rgba(15,23,42,0.06);cursor:pointer"></canvas>
  `;

  const canvas = document.getElementById('pnCanvas');
  const dpr = Math.max(2, Math.min(3, Math.ceil(window.devicePixelRatio || 2)));
  canvas.width = 268 * dpr;
  canvas.height = 276 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let angle = 0, attached = Array.from({ length: cfg.init }, (_, i) => (360 / cfg.init) * i);
  let inserted = 0, dead = false;
  let lastVNow = GameClock.now();
  const startVNow = lastVNow;
  isGameInProgress = true;

  const draw = (vNow) => {
    const dt = Math.min(0.06, Math.max(0, (vNow - lastVNow) / 1000));
    lastVNow = vNow;
    const elapsed = (vNow - startVNow) / 1000;

    if (!dead) {
      const dir = (cfg.rev && Math.floor(elapsed / 4.2) % 2 === 1) ? -1 : 1;
      const degPerSec = (cfg.vary ? cfg.speed * (0.72 + 0.45 * Math.sin(elapsed * 2.1)) : cfg.speed) * dir;
      angle = (angle + degPerSec * dt + 360) % 360;
    }

    ctx.clearRect(0, 0, 268, 276);
    const cx = 134, cy = 106, r = 38, len = 66;
    // 外圈星轨虚线环
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r + len, 0, Math.PI * 2); ctx.stroke();

    attached.forEach(a => {
      const rad = ((a + angle) * Math.PI) / 180;
      const x2 = cx + Math.cos(rad) * (r + len), y2 = cy + Math.sin(rad) * (r + len);
      ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(x2, y2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(x2, y2, 2.2, 0, Math.PI * 2); ctx.fill();
    });
    // 蓝色星球本体 + 陨石坑细节
    const pGrad = ctx.createRadialGradient(cx - 10, cy - 10, 6, cx, cy, r);
    pGrad.addColorStop(0, '#60A5FA');
    pGrad.addColorStop(1, '#1D4ED8');
    ctx.fillStyle = pGrad;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(cx - 12, cy - 11, 7, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#fff'; ctx.font = '900 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${cfg.target - inserted}`, cx, cy);

    ctx.strokeStyle = 'rgba(16,185,129,0.42)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(134, 244); ctx.lineTo(134, 210); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.arc(134, 252, 8.5, 0, Math.PI * 2); ctx.fill();

    if (!dead) addRaf(draw);
  };

  canvas.onclick = () => {
    if (dead) return;
    const local = (((90 - angle) % 360) + 360) % 360;
    const hit = attached.some(a => Math.min(Math.abs(local - a), 360 - Math.abs(local - a)) < 11.5);
    if (hit) {
      dead = true;
      isGameInProgress = false;
      GameClock.cancelRaf();
      SoundEngine.err();
      currentMistakes.push(`第 ${inserted + 1} 针碰到了转盘上的已有飞针`);
      const ratio = inserted / cfg.target;
      const rawBase = inserted === 0 ? 6 : (25 + ratio * 62);
      const finalScore = finalizeTagScore(tagKey, rawBase, inserted, cfg.target);
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `插入 ${inserted}/${cfg.target}`,
        numericVal: inserted, smallerBetter: false, unitText: '针',
        ruleText: '见缝插针：满针通关获高分，碰针按已完成比例计分（0针碰撞不高于10分）',
        extraBadges: [`成功 ${inserted}针`, `目标 ${cfg.target}针`],
        rawRecord: { inserted, target: cfg.target, cleared: false }
      });
    } else {
      attached.push(local);
      inserted++;
      streakCount++;
      SoundEngine.knifeHit();
      document.getElementById('pnRem').textContent = cfg.target - inserted;
      currentProgressPct = Math.round((inserted / cfg.target) * 100);
      if (inserted >= cfg.target) {
        dead = true;
        isGameInProgress = false;
        GameClock.cancelRaf();
        draw(GameClock.now());
        const finalScore = finalizeTagScore(tagKey, 94, cfg.target, cfg.target);
        settleTagGame({
          tagKey, levelIdx: lvl, score: finalScore,
          metricText: `满针 ${cfg.target}/${cfg.target}`,
          numericVal: cfg.target, smallerBetter: false, unitText: '针',
          ruleText: '见缝插针：零碰撞满针通关！',
          extraBadges: [`满针通关 ${cfg.target}针`],
          rawRecord: { inserted, target: cfg.target, cleared: true }
        });
      }
    }
  };

  // V4-12：同步绘制首帧，彻底消除进局约 1 秒纯白闪烁
  draw(GameClock.now());
  addRaf(draw);
}

// ---------------------------------------------------------------------
// 框架 16：《颜色字大作战（Stroop 升级版）》 (color_stroop:main) — 抑制力新玩法（V5-07）
// - 高对比安全四原色（正红/钴蓝/翠绿/明黄，严禁橙色）+ 图形角标色弱友好
// - 200ms 切题弹入动效；答错清空连击并扣 1.5 秒；L1-L3 单指令，L4-L6 双指令切换
// ---------------------------------------------------------------------
function runColorStroop(stage, levelIdx) {
  const tagKey = 'color_stroop:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const COLORS = [
    { id: 'red',    char: '红', label: '红色', hex: '#E53935' },
    { id: 'blue',   char: '蓝', label: '蓝色', hex: '#1E88E5' },
    { id: 'green',  char: '绿', label: '绿色', hex: '#16A34A' },
    { id: 'yellow', char: '黄', label: '黄色', hex: '#D97706' }
  ];
  // V80 重构：Lumosity Color Match 风格左右超大按钮二选一 + 连击倍率条
  const cfgs = [
    { dur: 35, incong: 0.70, switchEvery: 0, maxMult: 5,  target: 20 },
    { dur: 40, incong: 0.72, switchEvery: 0, maxMult: 5,  target: 24 },
    { dur: 40, incong: 0.75, switchEvery: 0, maxMult: 5,  target: 26 },
    { dur: 45, incong: 0.75, switchEvery: 7, maxMult: 10, target: 28 },
    { dur: 45, incong: 0.78, switchEvery: 6, maxMult: 10, target: 30 },
    { dur: 45, incong: 0.80, switchEvery: 5, maxMult: 10, target: 32 }
  ];
  const cfg = cfgs[lvl];

  let ok = 0, wrong = 0, qIdx = 0, ended = false, locked = false;
  let curAsk = 'ink'; // 'ink' | 'word'
  let multStreak = 0, mult = 1;
  const startedAtV = GameClock.now();
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="stroop-v80-wrap">
      <div class="stroop-rule-pill" id="csRulePill">🎨 只看字的颜色！</div>
      <div class="stroop-mult-bar">
        <span id="csMultLabel">倍率 ×1</span>
        <div class="stroop-mult-track"><div class="stroop-mult-fill" id="csMultFill"></div></div>
        <span id="csStat">对 0</span>
      </div>
      <div class="stroop-big-card" id="csBigCard">红</div>
      <div class="stroop-bin-row">
        <button class="stroop-bin-btn" id="csBtnLeft">红色</button>
        <button class="stroop-bin-btn" id="csBtnRight">蓝色</button>
      </div>
    </div>
  `;

  const rulePill = document.getElementById('csRulePill');
  const multLabel = document.getElementById('csMultLabel');
  const multFill = document.getElementById('csMultFill');
  const statEl = document.getElementById('csStat');
  const bigCard = document.getElementById('csBigCard');
  const btnLeft = document.getElementById('csBtnLeft');
  const btnRight = document.getElementById('csBtnRight');

  let curOpts = [COLORS[0], COLORS[1]];
  let curAnswerId = 'red';

  const updateMultUi = () => {
    multLabel.textContent = `倍率 ×${mult}`;
    multFill.style.width = `${((multStreak % 4) / 4) * 100}%`;
    statEl.textContent = `对 ${ok}`;
  };

  const renderNext = () => {
    if (ended) return;
    const rng = makeRoundRng(qIdx * 23 + 11);
    if (cfg.switchEvery > 0 && qIdx > 0 && qIdx % cfg.switchEvery === 0) {
      curAsk = curAsk === 'ink' ? 'word' : 'ink';
      SoundEngine.swap();
    } else if (cfg.switchEvery === 0) {
      curAsk = 'ink';
    }

    rulePill.classList.toggle('meaning-mode', curAsk === 'word');
    rulePill.textContent = curAsk === 'ink' ? '🎨 只看字的颜色！' : '📖 切换：看字的含义！';

    const wordObj = COLORS[Math.floor(rng() * COLORS.length)];
    const isIncong = rng() < cfg.incong;
    const others = COLORS.filter(c => c.id !== wordObj.id);
    const inkObj = isIncong ? others[Math.floor(rng() * others.length)] : wordObj;

    const correctObj = curAsk === 'ink' ? inkObj : wordObj;
    const distractorObj = isIncong
      ? (curAsk === 'ink' ? wordObj : inkObj)
      : others[Math.floor(rng() * others.length)];

    curAnswerId = correctObj.id;
    curOpts = rng() < 0.5 ? [correctObj, distractorObj] : [distractorObj, correctObj];

    bigCard.className = 'stroop-big-card';
    bigCard.textContent = wordObj.char;
    bigCard.style.color = inkObj.hex;

    btnLeft.className = 'stroop-bin-btn';
    btnRight.className = 'stroop-bin-btn';
    btnLeft.textContent = curOpts[0].label;
    btnRight.textContent = curOpts[1].label;
  };

  const onChoose = (sideIdx) => {
    if (ended || locked) return;
    locked = true;
    const picked = curOpts[sideIdx];
    const pickedBtn = sideIdx === 0 ? btnLeft : btnRight;
    const rightBtn = curOpts[0].id === curAnswerId ? btnLeft : btnRight;

    if (picked.id === curAnswerId) {
      ok++;
      streakCount++;
      multStreak++;
      mult = Math.min(cfg.maxMult, 1 + Math.floor(multStreak / 4));
      SoundEngine.ok(streakCount);
      HudBridge.addScore(10 * mult, streakCount);
      bigCard.classList.add('flash-ok');
      pickedBtn.classList.add('hit-ok');
      qIdx++;
      updateMultUi();
      addTimeout(() => { locked = false; renderNext(); }, 110);
    } else {
      wrong++;
      streakCount = 0;
      multStreak = 0;
      mult = 1;
      SoundEngine.err();
      HudBridge.resetCombo();
      bigCard.classList.add('flash-err');
      pickedBtn.classList.add('hit-err');
      rightBtn.classList.add('hit-ok');
      currentMistakes.push(`第 ${qIdx + 1} 题误选「${picked.label}」（应选${curAsk === 'ink' ? '字色' : '字义'}）`);
      qIdx++;
      updateMultUi();
      addTimeout(() => { locked = false; renderNext(); }, 250);
    }
  };

  btnLeft.onclick = () => onChoose(0);
  btnRight.onclick = () => onChoose(1);

  updateMultUi();
  renderNext();

  addInterval(() => {
    if (ended) return;
    const elapsedSec = (GameClock.now() - startedAtV) / 1000;
    const remainSec = Math.max(0, cfg.dur - elapsedSec);
    HudBridge.setTimerDisplay(remainSec, true);
    HudBridge.setProgressPct(Math.min(100, (ok / cfg.target) * 100));
    if (remainSec <= 0) {
      ended = true;
      isGameInProgress = false;
      const total = ok + wrong;
      const acc = total > 0 ? ok / total : 0;
      const rawBase = ok === 0 ? 6 : Math.min(99, ratio01(ok / cfg.target) * 74 + acc * 24);
      const finalScore = finalizeTagScore(tagKey, rawBase, ok, Math.max(1, total));
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `答对 ${ok} 题 (${Math.round(acc * 100)}%)`,
        numericVal: ok, smallerBetter: false, unitText: '题',
        ruleText: '别看错颜色：左右双大键极速二选一 Stroop 抑制，连对4题升倍率',
        extraBadges: [`答对 ${ok}题`, `答错 ${wrong}次`, `正确率 ${Math.round(acc * 100)}%`],
        rawRecord: { ok, wrong, acc }
      });
    }
  }, 80);
}
