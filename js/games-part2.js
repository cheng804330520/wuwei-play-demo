// =====================================================================
// 第1轮游戏实现（下）：框架 8 ~ 14 + 100卡图鉴收集画册
// 8. 反向口令 (reverse_cmd:main)
// 9. 记忆格 (memory_grid: instant | path，独立换算表 + 位置错/顺序错分离)
// 10. 倒序复述 (reverse_span:main，记忆阶段即写明倒序)
// 11. 翻牌配对 (card_match:main)
// 12. 图鉴问答 (tujian_quiz: animal|nature|life|science|sport + 100卡画册)
// 13. 序列点格 (seq_grid: schulte | alt | reverse 方格倒序连点)
// 14. 规则变脸 (rule_shift:main，零歧义反馈文案)
// =====================================================================

// =====================================================================
// Q版趣味角色矢量精灵（蒙面小偷 / 追捕警察 / 偷吃小地鼠）
// =====================================================================
function makeThiefRoleSvg() {
  return `<svg viewBox="0 0 48 48" width="100%" height="100%">
    <circle cx="24" cy="22" r="14" fill="#FDE68A" stroke="#1E293B" stroke-width="2.2"/>
    <path d="M10,19 Q24,7 38,19 Z" fill="#EF4444" stroke="#1E293B" stroke-width="2"/>
    <rect x="11" y="18" width="26" height="8" rx="4" fill="#0F172A"/>
    <circle cx="19" cy="22" r="2.1" fill="#FFFFFF"/>
    <circle cx="29" cy="22" r="2.1" fill="#FFFFFF"/>
    <path d="M20,29 Q24,32 28,29" stroke="#1E293B" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="36" cy="33" r="7" fill="#F59E0B" stroke="#1E293B" stroke-width="1.8"/>
    <text x="36" y="36" text-anchor="middle" font-size="9" font-weight="900" fill="#78350F">¥</text>
  </svg>`;
}

function makePoliceRoleSvg() {
  return `<svg viewBox="0 0 48 48" width="100%" height="100%">
    <circle cx="24" cy="24" r="13.5" fill="#FED7AA" stroke="#1E3A8A" stroke-width="2.2"/>
    <path d="M9,19 L39,19 L35,9 L13,9 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="2"/>
    <rect x="8" y="18" width="32" height="4" rx="2" fill="#1E293B"/>
    <polygon points="24,11 25.5,14 28.8,14.3 26.2,16.4 27,19.5 24,17.8 21,19.5 21.8,16.4 19.2,14.3 22.5,14" fill="#FACC15"/>
    <circle cx="19" cy="25" r="2.1" fill="#0F172A"/>
    <circle cx="29" cy="25" r="2.1" fill="#0F172A"/>
    <path d="M19.5,31 Q24,34.5 28.5,31" stroke="#0F172A" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function makeGopherRoleSvg() {
  return `<svg class="gopher-svg" viewBox="0 0 48 48" width="80%" height="80%">
    <ellipse cx="14" cy="15" rx="4.5" ry="5" fill="#92400E"/>
    <ellipse cx="34" cy="15" rx="4.5" ry="5" fill="#92400E"/>
    <path d="M12,40 L12,22 A12,12 0 0,1 36,22 L36,40 Z" fill="#B45309" stroke="#78350F" stroke-width="2"/>
    <ellipse cx="24" cy="28" rx="7.5" ry="5.5" fill="#FDE68A"/>
    <circle cx="19" cy="21" r="2.1" fill="#0F172A"/>
    <circle cx="29" cy="21" r="2.1" fill="#0F172A"/>
    <ellipse cx="24" cy="25.5" rx="2.8" ry="2" fill="#EF4444"/>
    <rect x="22" y="28" width="4" height="3.8" rx="1" fill="#FFFFFF" stroke="#78350F" stroke-width="1"/>
  </svg>`;
}

// 生成不自交的上下左右连贯小偷逃跑路线（DFS回溯法，毫秒级必成功）
function generateEscapePath(size, targetLen, rng) {
  const total = size * size;
  const maxLen = Math.min(total - 1, targetLen);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  const neighbors = (idx) => {
    const r = Math.floor(idx / size), c = idx % size;
    const list = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) list.push(nr * size + nc);
    }
    return seededShuffle(list, rng);
  };

  const starts = seededShuffle(Array.from({ length: total }, (_, i) => i), rng);
  for (const s of starts) {
    const path = [s];
    const used = new Set([s]);
    let guard = 0;
    const dfs = (cur) => {
      if (path.length >= maxLen) return true;
      if (guard++ > 600) return false;
      for (const nxt of neighbors(cur)) {
        if (used.has(nxt)) continue;
        used.add(nxt);
        path.push(nxt);
        if (dfs(nxt)) return true;
        path.pop();
        used.delete(nxt);
      }
      return false;
    };
    if (dfs(s)) return path;
  }
  return Array.from({ length: maxLen }, (_, i) => i);
}

// ---------------------------------------------------------------------
// 框架 8：反向口令 · 拳台反闪 (reverse_cmd:main)
// ---------------------------------------------------------------------
function runReverseCmd(stage, levelIdx) {
  const tagKey = 'reverse_cmd:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const DIRS = [
    { id: 0, arrow: '⬆️', word: '上晃', opp: 1, name: '上' },
    { id: 1, arrow: '⬇️', word: '下劈', opp: 0, name: '下' },
    { id: 2, arrow: '⬅️', word: '左勾拳', opp: 3, name: '左' },
    { id: 3, arrow: '➡️', word: '右摆拳', opp: 2, name: '右' }
  ];
  const cfgs = [
    { total: 16, limitMs: 2800, mode: 'lr' },
    { total: 18, limitMs: 2400, mode: '4way' },
    { total: 20, limitMs: 2200, mode: 'mix' },
    { total: 22, limitMs: 1950, mode: 'mix' },
    { total: 24, limitMs: 1750, mode: 'bait' },
    { total: 26, limitMs: 1600, mode: 'compound' }
  ];
  const cfg = cfgs[lvl];
  let qIdx = 0, okCount = 0, wrongCount = 0, timeoutCount = 0, rtSum = 0;
  let attend = 'arrow', timerCtrl = null, locked = true, curAns = 3, curDesc = '';

  stage.innerHTML = `
    <div class="rule-banner" id="rcBanner">🥊 拳台反闪：对手往哪边出招，你往【反方向】闪避！</div>
    <div class="hud-bar">
      <div class="hud-target">回合 <span class="hud-badge" id="rcProg">1/${cfg.total}</span></div>
      <div style="font-size:13px;font-weight:900;color:#0F172A" id="rcStat">闪成 0 · 被击 0 · 超时 0</div>
    </div>
    <div class="timed-q-shell" id="rcShell" style="touch-action:none">
      <div class="combo-badge" id="rcCombo" style="display:none">🔥 连闪 ×2</div>
      ${TimedTrialHelper.ringHtml('rc')}
      <div class="scene-role-bar" style="margin-bottom:4px">🥊 对手假动作来袭</div>
      <div id="rcStim" style="font-size:52px;font-weight:900;min-height:72px;display:flex;align-items:center;justify-content:center;gap:8px">--</div>
      <div class="sub-note">直接在拳台卡上反方向滑动，或点下方闪避键</div>
    </div>
    <div class="dir-pad ${cfg.mode === 'lr' ? 'lr-only' : ''}" id="rcPad">
      ${cfg.mode === 'lr'
        ? `<button class="choice-btn" id="rcBtn2" style="min-height:54px;font-size:15px">⬅️ 左闪</button>
           <button class="choice-btn" id="rcBtn3" style="min-height:54px;font-size:15px">➡️ 右闪</button>`
        : `<div></div>
           <button class="choice-btn" id="rcBtn0" style="min-height:48px;font-size:14.5px">⬆️ 上闪</button>
           <div></div>
           <button class="choice-btn" id="rcBtn2" style="min-height:48px;font-size:14.5px">⬅️ 左闪</button>
           <button class="choice-btn" id="rcBtn1" style="min-height:48px;font-size:14.5px">⬇️ 下蹲</button>
           <button class="choice-btn" id="rcBtn3" style="min-height:48px;font-size:14.5px">➡️ 右闪</button>`
      }
    </div>
  `;

  const shellEl = document.getElementById('rcShell');
  const stimEl = document.getElementById('rcStim');
  const banner = document.getElementById('rcBanner');
  const comboEl = document.getElementById('rcCombo');

  const finishRev = () => {
    isGameInProgress = false;
    const avgRt = okCount > 0 ? Math.round(rtSum / okCount) : cfg.limitMs;
    if (okCount <= 0) {
      settleTagGame({
        tagKey, levelIdx: lvl, score: 5,
        metricText: `闪成 0/${cfg.total}`,
        numericVal: cfg.limitMs, smallerBetter: true, unitText: 'ms',
        ruleText: '正确率为 0 时单局分不高于 10 分',
        extraBadges: [`闪成 0`, `失误 ${wrongCount}`, `超时 ${timeoutCount}`],
        rawRecord: { okCount, wrongCount, timeoutCount }
      });
      return;
    }
    const acc = okCount / cfg.total;
    const spd = ratio01((cfg.limitMs * 0.9 - avgRt) / (cfg.limitMs * 0.58));
    const rawBase = acc * 78 + spd * 22 * acc;
    const finalScore = finalizeTagScore(tagKey, rawBase, okCount, cfg.total);
    settleTagGame({
      tagKey, levelIdx: lvl, score: finalScore,
      metricText: `均 ${avgRt}ms (${okCount}/${cfg.total})`,
      numericVal: avgRt, smallerBetter: true, unitText: 'ms',
      ruleText: '反向口令（拳台反闪）：按反向闪避成功率与反应速度计分',
      extraBadges: [`闪成 ${okCount}`, `失误 ${wrongCount}`, `超时 ${timeoutCount}`],
      rawRecord: { okCount, wrongCount, timeoutCount, avgRt }
    });
  };

  const nextQ = () => {
    if (qIdx >= cfg.total) { finishRev(); return; }
    isGameInProgress = true;
    currentProgressPct = Math.round((qIdx / cfg.total) * 100);
    document.getElementById('rcProg').textContent = `${qIdx + 1}/${cfg.total}`;
    document.getElementById('rcStat').textContent = `闪成 ${okCount} · 被击 ${wrongCount} · 超时 ${timeoutCount}`;
    if (comboEl) {
      comboEl.style.display = streakCount >= 2 ? 'inline-flex' : 'none';
      comboEl.textContent = `🔥 连闪 ×${streakCount}`;
    }

    const rng = makeRoundRng(qIdx + 41);
    const pool = cfg.mode === 'lr' ? [2, 3] : [0, 1, 2, 3];
    const d = DIRS[pool[Math.floor(rng() * pool.length)]];
    curAns = d.opp;

    if (cfg.mode === 'lr' || cfg.mode === '4way') {
      stimEl.innerHTML = `<span style="font-size:38px">🥊</span><span>${d.arrow}</span>`;
      curDesc = `对手向${d.name}虚晃（应向${DIRS[curAns].name}反闪）`;
    } else if (cfg.mode === 'mix' || cfg.mode === 'bait') {
      const useWord = rng() < 0.45;
      stimEl.innerHTML = useWord
        ? `<span style="font-size:34px;color:#0F172A">🥊「${d.word}」</span>`
        : `<span style="font-size:38px">🥊</span><span>${d.arrow}</span>`;
      curDesc = `对手${d.word}（应向${DIRS[curAns].name}反闪）`;
    } else {
      if (qIdx > 0 && qIdx % 5 === 0) {
        attend = attend === 'arrow' ? 'word' : 'arrow';
        SoundEngine.swap();
      }
      const others = pool.filter(x => x !== d.id && x !== d.opp);
      const conflict = DIRS[others[Math.floor(rng() * others.length)] || d.opp];
      const active = attend === 'arrow' ? d : conflict;
      curAns = active.opp;
      banner.textContent = attend === 'arrow' ? '🔵 盯【拳套箭头】反方向闪避（忽略喊招）' : '🟠 听【文字喊招】反方向闪避（忽略箭头）';
      stimEl.innerHTML = `<span>${d.arrow}</span><span style="font-size:28px;color:#0F172A">「${conflict.word}」</span>`;
      curDesc = `${d.arrow}+「${conflict.word}」（应向${DIRS[curAns].name}反闪）`;
    }

    locked = false;
    timerCtrl = TimedTrialHelper.startCountdown('rc', cfg.limitMs, () => submit(-1, true));
  };

  const submit = (dirId, isTimeout) => {
    if (locked) return;
    locked = true;
    if (timerCtrl) timerCtrl.stop();
    const rt = timerCtrl ? timerCtrl.getElapsedMs() : 500;
    const isOk = !isTimeout && dirId === curAns;

    if (isOk) {
      okCount++; rtSum += rt; streakCount++;
      SoundEngine.punchDodge();
    } else if (isTimeout) {
      timeoutCount++; streakCount = 0;
      currentMistakes.push(`第 ${qIdx + 1} 招闪避超时：${curDesc}`);
    } else {
      wrongCount++; streakCount = 0; SoundEngine.err();
      currentMistakes.push(`第 ${qIdx + 1} 招误向${DIRS[dirId]?.name || ''}闪：${curDesc}`);
    }

    qIdx++;
    document.getElementById('rcStat').textContent = `闪成 ${okCount} · 被击 ${wrongCount} · 超时 ${timeoutCount}`;
    const chosenBtn = dirId >= 0 ? document.getElementById(`rcBtn${dirId}`) : null;
    const rightBtn = document.getElementById(`rcBtn${curAns}`);
    TimedTrialHelper.showFeedback({
      shellEl, chosenBtn, correctBtn: rightBtn, isCorrect: isOk, isTimeout,
      onAfter: nextQ
    });
  };

  [0, 1, 2, 3].forEach(i => {
    const b = document.getElementById(`rcBtn${i}`);
    if (b) b.onclick = () => submit(i, false);
  });
  let sx = null, sy = null;
  shellEl.onpointerdown = (e) => { sx = e.clientX; sy = e.clientY; };
  shellEl.onpointerup = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null; sy = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) >= Math.abs(dy)) submit(dx < 0 ? 2 : 3, false);
    else if (cfg.mode !== 'lr') submit(dy < 0 ? 0 : 1, false);
  };

  nextQ();
}

// ---------------------------------------------------------------------
// 框架 9：记忆格
// - path: 《👮 警察抓小偷 🦹》（100%还原参考视频：无连线、无数字，小偷从「开始」连贯跑至「结束」后隐去痕迹，警察沿原路追捕归案！）
// - instant: 《🐹 抓地鼠》（多只地鼠同时从草坪洞口探头，缩回后凭瞬间记忆全揪出来）
// ---------------------------------------------------------------------
function runMemoryGrid(stage, tagId, levelIdx) {
  const isPath = tagId === 'path';
  const tagKey = `memory_grid:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));

  if (isPath) {
    // 视频同款《警察抓小偷》关卡梯度
    const pathCfgs = [
      { size: 3, baseLen: 4, rounds: 3, stepMs: 480 },
      { size: 4, baseLen: 5, rounds: 3, stepMs: 420 },
      { size: 4, baseLen: 6, rounds: 3, stepMs: 370 },
      { size: 5, baseLen: 7, rounds: 3, stepMs: 330 },
      { size: 5, baseLen: 8, rounds: 4, stepMs: 300 },
      { size: 6, baseLen: 9, rounds: 4, stepMs: 270 }
    ];
    const cfg = pathCfgs[lvl];
    let round = 0, totalOk = 0, posErr = 0, orderErr = 0;
    isGameInProgress = true;

    stage.innerHTML = `
      <div class="rule-banner" id="mgBanner">🦹 小偷正在逃跑，盯紧他走过的每一格！</div>
      <div class="hud-bar">
        <div class="hud-target" id="mgPrompt">小偷逃窜中…</div>
        <div style="font-size:13px;font-weight:900;color:#2563EB" id="mgRound">追缉 ${round + 1}/${cfg.rounds}</div>
      </div>
      <div class="chase-board-wrap" id="chaseWrap">
        <div class="chase-grid" id="chaseGrid" style="grid-template-columns:repeat(${cfg.size}, 1fr);grid-template-rows:repeat(${cfg.size}, 1fr)"></div>
        <div class="chase-actor" id="chaseActor" style="display:none"></div>
      </div>
    `;

    const wrap = document.getElementById('chaseWrap');
    const grid = document.getElementById('chaseGrid');
    const actor = document.getElementById('chaseActor');

    const moveActorToCell = (idx, roleHtml) => {
      if (!actor) return;
      const r = Math.floor(idx / cfg.size), c = idx % cfg.size;
      const xPct = ((c + 0.5) / cfg.size) * 100;
      const yPct = ((r + 0.5) / cfg.size) * 100;
      if (roleHtml) actor.innerHTML = roleHtml;
      actor.style.display = 'block';
      actor.style.left = xPct + '%';
      actor.style.top = yPct + '%';
    };

    const runChaseRound = () => {
      wrap.querySelectorAll('.chase-arrest-overlay').forEach(n => n.remove());
      document.getElementById('mgRound').textContent = `追缉 ${round + 1}/${cfg.rounds}`;
      const rng = makeRoundRng(round * 37 + 19);
      const pathLen = Math.min(cfg.size * cfg.size - 2, cfg.baseLen + round);
      const targets = generateEscapePath(cfg.size, pathLen, rng);
      const startCellIdx = targets[0];
      const endCellIdx = targets[targets.length - 1];

      let phase = 'present';
      let picked = [];
      let stepMissCount = 0;

      grid.innerHTML = '';
      const cells = [];
      const fontSz = cfg.size >= 6 ? '11px' : (cfg.size === 5 ? '12.5px' : '14px');

      for (let i = 0; i < cfg.size * cfg.size; i++) {
        const cell = document.createElement('div');
        cell.className = 'chase-cell';
        cell.style.fontSize = fontSz;
        cell.dataset.idx = String(i);
        cell.onclick = () => {
          if (phase !== 'recall') return;
          if (picked.includes(i)) return;

          // 兼容玩家第一步点「开始」格，或直接点「开始」相邻的第2格（两种直觉操作都自然顺畅通过！）
          let matchedIndices = null;
          if (picked.length === 0 && i === targets[0]) {
            matchedIndices = [targets[0]];
          } else if (picked.length === 0 && targets.length > 1 && i === targets[1]) {
            matchedIndices = [targets[0], targets[1]];
          } else if (targets[picked.length] === i) {
            matchedIndices = [i];
          }

          if (matchedIndices) {
            stepMissCount = 0;
            cells.forEach(cl => cl.classList.remove('hint-clue'));
            matchedIndices.forEach(mIdx => {
              picked.push(mIdx);
              totalOk++;
              cells[mIdx].classList.add('police-step');
            });
            streakCount++;
            SoundEngine.policeStep(picked.length - 1);
            moveActorToCell(picked[picked.length - 1], makePoliceRoleSvg());

            const rem = targets.length - picked.length;
            if (rem > 0) {
              document.getElementById('mgPrompt').innerHTML = `👮 紧追不舍！还差 <span class="hud-badge">${rem}</span> 步到终点`;
            } else {
              // 抵达「结束」格，全路线亮起庆祝抓获！
              phase = 'caught';
              SoundEngine.arrestSuccess();
              targets.forEach(tIdx => {
                cells[tIdx].classList.remove('police-step');
                cells[tIdx].classList.add('route-complete');
              });

              const ov = document.createElement('div');
              ov.className = 'chase-arrest-overlay';
              ov.innerHTML = `<div style="font-size:38px">👮‍♂️🔗🦹</div><div style="font-size:17px;font-weight:900">咔嚓！抓捕归案！</div>`;
              wrap.appendChild(ov);

              round++;
              currentProgressPct = Math.round((round / cfg.rounds) * 100);
              if (round >= cfg.rounds) {
                isGameInProgress = false;
                addTimeout(() => {
                  const totalErr = posErr + orderErr;
                  const totalClicks = totalOk + totalErr;
                  const acc = totalClicks > 0 ? (totalOk / totalClicks) : 0;
                  const finalScore = totalOk === 0 ? 6 : interpolateTable(acc, SCORE_CONFIG.memoryTables.path);
                  settleTagGame({
                    tagKey, levelIdx: lvl, score: finalScore,
                    metricText: `抓获 ${cfg.rounds} 轮 (错${totalErr})`,
                    numericVal: Math.round(acc * 1000) - totalErr,
                    smallerBetter: false, unitText: '分',
                    ruleText: '记忆格·警察抓小偷：按完整追捕路线准确率计分（系数1.15已计入换算表）',
                    extraBadges: [`准确率 ${Math.round(acc * 100)}%`, `偏离路线 ${posErr}次`, `跳步失误 ${orderErr}次`],
                    rawRecord: { acc, totalOk, posErr, orderErr }
                  });
                }, 680);
              } else {
                document.getElementById('mgPrompt').textContent = '✓ 成功抓获！准备追缉下一个小偷…';
                addTimeout(runChaseRound, 780);
              }
            }
          } else {
            streakCount = 0;
            stepMissCount++;
            SoundEngine.err();
            if (targets.includes(i)) {
              orderErr++;
              currentMistakes.push(`第 ${round + 1} 轮追捕跳步：提前点了后面的落脚点`);
            } else {
              posErr++;
              currentMistakes.push(`第 ${round + 1} 轮追捕走偏：小偷没经过该街区`);
            }
            cell.classList.add('chase-err');
            addTimeout(() => cell.classList.remove('chase-err'), 240);
            // 同一格连续走错2次时闪烁脚印微光线索，防止卡死挫败
            if (stepMissCount >= 2) {
              const needIdx = picked.length === 0 ? targets[0] : targets[picked.length];
              if (cells[needIdx]) cells[needIdx].classList.add('hint-clue');
            }
          }
        };
        grid.appendChild(cell);
        cells.push(cell);
      }

      // FIX-07：支持按住一笔滑动连线追捕（兼容移动端 touch 与鼠标 pointer，保留逐格点击）
      let isDraggingPath = false;
      grid.style.touchAction = 'none';
      grid.onpointerdown = (e) => {
        if (phase !== 'recall') return;
        isDraggingPath = true;
        const tCell = e.target.closest('.chase-cell');
        if (tCell && tCell.dataset.idx !== undefined) {
          const ci = Number(tCell.dataset.idx);
          if (!picked.includes(ci)) cells[ci]?.onclick();
        }
      };
      grid.onpointermove = (e) => {
        if (!isDraggingPath || phase !== 'recall') return;
        const elAt = document.elementFromPoint(e.clientX, e.clientY);
        const tCell = elAt ? elAt.closest('.chase-cell') : null;
        if (tCell && tCell.dataset.idx !== undefined) {
          const ci = Number(tCell.dataset.idx);
          if (!picked.includes(ci)) cells[ci]?.onclick();
        }
      };
      const stopDrag = () => { isDraggingPath = false; };
      grid.onpointerup = stopDrag;
      grid.onpointercancel = stopDrag;

      // 第一幕：小偷从「开始」一格格连贯跑向「结束」（无连线、无数字，完全对齐视频！）
      document.getElementById('mgBanner').textContent = '🦹 小偷正在逃跑，盯紧他踩亮的路线！';
      document.getElementById('mgPrompt').textContent = `记住小偷逃跑的 ${targets.length} 格路线`;
      cells[startCellIdx].textContent = '开始';

      let step = 0;
      const runThiefStep = () => {
        if (step < targets.length) {
          const cIdx = targets[step];
          cells[cIdx].classList.add('thief-lit');
          moveActorToCell(cIdx, makeThiefRoleSvg());
          SoundEngine.stepRun(step);
          step++;
          addTimeout(runThiefStep, cfg.stepMs);
        } else {
          // 逃到终点稍作停留后隐去全部中间红格，仅留黑白高对比「开始」与「结束」
          addTimeout(() => {
            actor.style.display = 'none';
            cells.forEach(c => c.classList.remove('thief-lit'));
            cells[startCellIdx].textContent = '开始';
            cells[endCellIdx].textContent = '结束';
            phase = 'recall';
            document.getElementById('mgBanner').textContent = '👮 轮到警察追捕：从「开始」沿原路点到「结束」！';
            document.getElementById('mgPrompt').innerHTML = `请从 <span class="hud-badge">开始</span> 沿原路线抓到 <span class="hud-badge">结束</span>`;
          }, 420);
        }
      };
      runThiefStep();
    };

    runChaseRound();
    return;
  }

  // 分支 2：《🐹 抓地鼠》(memory_grid:instant)
  const instCfgs = [
    { size: 3, baseCount: 3, rounds: 3, ms: 1650 },
    { size: 4, baseCount: 4, rounds: 3, ms: 1500 },
    { size: 4, baseCount: 5, rounds: 3, ms: 1350 },
    { size: 5, baseCount: 6, rounds: 3, ms: 1180 },
    { size: 5, baseCount: 7, rounds: 4, ms: 1050 },
    { size: 6, baseCount: 8, rounds: 4, ms: 950 }
  ];
  const cfg = instCfgs[lvl];
  let round = 0, totalOk = 0, posErr = 0;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner">🐹 记住同时探头偷吃的小地鼠洞口，缩回后全揪出来！</div>
    <div class="hud-bar">
      <div class="hud-target" id="mgPrompt">小地鼠探头中…</div>
      <div style="font-size:13px;font-weight:900;color:#16A34A" id="mgRound">第 1/${cfg.rounds} 波</div>
    </div>
    <div class="board-wrap" id="mgWrap" style="background:#ECFDF5">
      <div class="grid-board" id="mgBoard" style="grid-template-columns:repeat(${cfg.size}, 1fr)"></div>
    </div>
  `;

  const board = document.getElementById('mgBoard');
  const runGopherRound = () => {
    document.getElementById('mgRound').textContent = `第 ${round + 1}/${cfg.rounds} 波`;
    const rng = makeRoundRng(round + 21);
    const count = Math.min(cfg.size * cfg.size - 2, cfg.baseCount + round);
    const all = seededShuffle(Array.from({ length: cfg.size * cfg.size }, (_, i) => i), rng);
    const targets = all.slice(0, count);
    let phase = 'present', picked = [];

    board.innerHTML = '';
    const cells = [];
    for (let i = 0; i < cfg.size * cfg.size; i++) {
      const c = document.createElement('div');
      c.className = 'burrow-cell';
      c.innerHTML = makeGopherRoleSvg();
      c.onclick = () => {
        if (phase !== 'recall' || picked.includes(i)) return;
        if (targets.includes(i)) {
          picked.push(i);
          totalOk++;
          streakCount++;
          SoundEngine.gopherPop(true);
          c.classList.add('caught');
          if (typeof spawnPopParticles === 'function') spawnPopParticles(c, '#16A34A');
          const rem = targets.length - picked.length;
          if (rem > 0) {
            document.getElementById('mgPrompt').innerHTML = `已揪出 ${picked.length} 只，还藏着 <span class="hud-badge">${rem}</span> 只`;
          } else {
            phase = 'between';
            round++;
            currentProgressPct = Math.round((round / cfg.rounds) * 100);
            if (round >= cfg.rounds) {
              isGameInProgress = false;
              const totalClicks = totalOk + posErr;
              const acc = totalClicks > 0 ? (totalOk / totalClicks) : 0;
              const finalScore = totalOk === 0 ? 6 : interpolateTable(acc, SCORE_CONFIG.memoryTables.instant);
              settleTagGame({
                tagKey, levelIdx: lvl, score: finalScore,
                metricText: `揪出 ${totalOk} 只 (错${posErr})`,
                numericVal: Math.round(acc * 1000) - posErr,
                smallerBetter: false, unitText: '分',
                ruleText: '记忆格·抓地鼠：按瞬间位置记忆准确率计分（系数 1.00）',
                extraBadges: [`准确率 ${Math.round(acc * 100)}%`, `空洞误抓 ${posErr}次`],
                rawRecord: { acc, totalOk, posErr }
              });
            } else {
              SoundEngine.roundClear();
              document.getElementById('mgPrompt').textContent = '✓ 全数揪出！下一波地鼠来袭…';
              addTimeout(runGopherRound, 650);
            }
          }
        } else {
          streakCount = 0;
          posErr++;
          SoundEngine.err();
          currentMistakes.push(`第 ${round + 1} 波误抓了空洞穴`);
          c.classList.add('miss');
          addTimeout(() => c.classList.remove('miss'), 240);
        }
      };
      board.appendChild(c);
      cells.push(c);
    }

    document.getElementById('mgPrompt').innerHTML = `盯紧探头的 <span class="hud-badge">${count}</span> 只小地鼠！`;
    SoundEngine.gopherPop(false);
    targets.forEach(idx => cells[idx].classList.add('peek'));
    addTimeout(() => {
      cells.forEach(c => c.classList.remove('peek'));
      phase = 'recall';
      document.getElementById('mgPrompt').innerHTML = `快把刚才探头的 <span class="hud-badge">${count}</span> 只地鼠揪出来！`;
    }, cfg.ms);
  };

  runGopherRound();
}

// ---------------------------------------------------------------------
// 框架 10：倒序复述 (reverse_span:main) — 记忆阶段即明确提示“等下要倒着输入”
// ---------------------------------------------------------------------
function runReverseSpan(stage, levelIdx) {
  const tagKey = 'reverse_span:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const baseLen = [3, 4, 5, 6, 7, 8][lvl];
  const totalRounds = lvl >= 4 ? 4 : 3;
  const showMs = [2100, 2200, 2400, 2600, 2900, 3200][lvl];

  let round = 0, totalDigits = 0, totalOk = 0, totalErr = 0;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner" id="rsBanner">🔐 记住闪过的特工电报码，等下【倒着拨号】开金库！</div>
    <div class="hud-bar">
      <div class="hud-target" id="rsStatus">截获电报中…</div>
      <div style="font-size:13px;font-weight:900;color:var(--primary);white-space:nowrap;flex-shrink:0" id="rsRound">密码锁 1/${totalRounds}</div>
    </div>
    <div class="digit-slots" id="rsSlots"></div>
    <div class="numpad" id="rsPad">
      ${[1,2,3,4,5,6,7,8,9,0].map(n => `<button data-n="${n}">${n}</button>`).join('')}
    </div>
  `;

  const pad = document.getElementById('rsPad');
  const slots = document.getElementById('rsSlots');

  const renderBoxes = (arr, isRecall, len, expectedArr = null) => {
    if (!isRecall) {
      slots.innerHTML = arr.map(d => `<div class="digit-box">${d}</div>`).join('');
    } else {
      slots.innerHTML = Array.from({ length: len }, (_, i) => {
        if (i < arr.length) {
          // V4-11：按错密码位立刻标红 wrong-slot，绝不再错误标绿！
          const isWrong = expectedArr && arr[i] !== expectedArr[i];
          return `<div class="digit-box ${isWrong ? 'wrong-slot' : 'filled-slot'}">${arr[i]}</div>`;
        }
        if (i === arr.length) return `<div class="digit-box active-slot">?</div>`;
        return `<div class="digit-box">·</div>`;
      }).join('');
    }
  };

  let onDigitTap = null;
  pad.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => { if (onDigitTap) onDigitTap(Number(btn.dataset.n)); };
  });

  const runRound = () => {
    const rng = makeRoundRng(round + 61);
    const len = baseLen + round;
    totalDigits += len;
    const seq = Array.from({ length: len }, () => Math.floor(rng() * 10));
    const expected = seq.slice().reverse();
    let input = [], phase = 'present';

    document.getElementById('rsRound').textContent = `密码锁 ${round + 1}/${totalRounds}`;
    document.getElementById('rsStatus').textContent = `📡 记住 ${len} 位电报码（稍后从右往左倒拨）`;
    SoundEngine.setDucking(true); // 记忆阶段自动压低BGM 50%，消除听觉干扰
    renderBoxes(seq, false, len);
    pad.style.opacity = '0.35';
    pad.style.pointerEvents = 'none';

    onDigitTap = (n) => {
      if (phase !== 'recall') return;
      SoundEngine.safeDial();
      input.push(n);
      const pos = input.length - 1;
      if (n === expected[pos]) { streakCount++; SoundEngine.ok(streakCount); }
      else { streakCount = 0; SoundEngine.err(); }
      renderBoxes(input, true, len, expected);

      if (input.length >= len) {
        phase = 'done';
        let rErr = 0;
        for (let i = 0; i < len; i++) {
          if (input[i] === expected[i]) totalOk++;
          else { totalErr++; rErr++; }
        }
        if (rErr > 0) {
          currentMistakes.push(`第 ${round + 1} 轮原串 ${seq.join('')}，应倒输 ${expected.join('')}，实输 ${input.join('')}`);
          document.getElementById('rsStatus').textContent = `✕ 本轮错 ${rErr} 位（正解 ${expected.join('')}）`;
        } else {
          SoundEngine.roundClear();
          document.getElementById('rsStatus').textContent = '✓ 解锁成功！准备下一把密码锁…';
        }

        round++;
        currentProgressPct = Math.round((round / totalRounds) * 100);
        if (round >= totalRounds) {
          isGameInProgress = false;
          SoundEngine.setDucking(false);
          const acc = totalOk / Math.max(1, totalDigits);
          const rawBase = totalOk === 0 ? 5 : (acc * 92);
          const finalScore = finalizeTagScore(tagKey, rawBase, totalOk, totalDigits);
          settleTagGame({
            tagKey, levelIdx: lvl, score: finalScore,
            metricText: `对 ${totalOk}/${totalDigits} 位`,
            numericVal: Math.round(acc * 1000) - totalErr,
            smallerBetter: false, unitText: '分',
            ruleText: `倒序复述：按全部数字位倒背准确率 × 系数 ${TAG_MAP[tagKey].coef.toFixed(2)} 计分`,
            extraBadges: [`正确 ${totalOk}位`, `错误 ${totalErr}位`, `跨度 ${baseLen}~${baseLen + totalRounds - 1}位`],
            rawRecord: { totalOk, totalErr, totalDigits }
          });
        } else {
          addTimeout(runRound, 620);
        }
      }
    };

    addTimeout(() => {
      phase = 'recall';
      SoundEngine.setDucking(false);
      renderBoxes([], true, len);
      document.getElementById('rsStatus').textContent = '🔐 现在请【从右往左倒序】拨入密码解锁！';
      pad.style.opacity = '1';
      pad.style.pointerEvents = 'auto';
    }, showMs);
  };

  runRound();
}

// ---------------------------------------------------------------------
// 框架 11：翻牌配对 (card_match:main)
// ---------------------------------------------------------------------
function runCardMatch(stage, levelIdx) {
  const tagKey = 'card_match:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const ICONS_A = ['🍎','🚀','🎸','🌈','💎','🐳','⚡','🍀','👑','🏀'];
  const ICONS_B = ['🐶','🐱','🦊','🐻','🐼','🐨','🐯','🦁','🐰','🐹'];
  const cfgs = [
    { cols: 3, pairs: 3, prevMs: 2300, softSec: 25, pool: ICONS_A, swapSec: 0 }, // 至少3对(6张)起跳
    { cols: 4, pairs: 4, prevMs: 2150, softSec: 32, pool: ICONS_A, swapSec: 0 }, // L2 平滑过渡4对(8张)
    { cols: 4, pairs: 6, prevMs: 1950, softSec: 44, pool: ICONS_A, swapSec: 0 }, // L3 6对(12张)
    { cols: 4, pairs: 8, prevMs: 1700, softSec: 56, pool: ICONS_B, swapSec: 0 }, // L4 8对(16张)
    { cols: 5, pairs: 10, prevMs: 1500, softSec: 70, pool: ICONS_A, swapSec: 0 }, // L5 10对(20张)
    { cols: 5, pairs: 10, prevMs: 1300, softSec: 72, pool: ICONS_B, swapSec: 14 } // L6 10对+暗移
  ];
  const cfg = cfgs[lvl];
  const rng = makeRoundRng(3);
  const icons = cfg.pool.slice(0, cfg.pairs);
  const deck = seededShuffle([...icons, ...icons], rng);

  let cards = [], openPair = [], flips = 0, wrongFlips = 0, matched = 0;
  let playing = false, busy = true, startAt = 0, swappedOnce = false;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner" id="cmBanner">🎁 掀开两个惊喜盲盒，记住位置凑成同款一对！</div>
    <div class="hud-bar">
      <div class="hud-target">已凑齐 <span class="hud-badge" id="cmProg">0/${cfg.pairs}</span> <span style="font-size:12px" id="cmFlip">掀0次</span></div>
      <div class="hud-timer" id="cmTimer">透视预看</div>
    </div>
    <div class="flip-board" id="cmBoard" style="grid-template-columns:repeat(${cfg.cols}, 1fr)"></div>
  `;

  const board = document.getElementById('cmBoard');
  const setFace = (c, open) => {
    if (c.matched) { c.el.className = 'flip-card open matched'; c.el.textContent = c.icon; }
    else if (open) { c.el.className = 'flip-card open'; c.el.textContent = c.icon; }
    else { c.el.className = 'flip-card'; c.el.textContent = '🎁'; }
  };

  deck.forEach((icon, idx) => {
    const el = document.createElement('div');
    el.className = 'flip-card open';
    el.style.fontSize = cfg.cols >= 5 ? '21px' : '25px';
    el.textContent = icon;
    const obj = { idx, icon, matched: false, el };
    el.onclick = () => {
      if (!playing || busy || obj.matched || openPair.includes(obj)) return;
      SoundEngine.cardFlip();
      setFace(obj, true);
      openPair.push(obj);
      if (openPair.length === 2) {
        busy = true;
        flips++;
        document.getElementById('cmFlip').textContent = `翻${flips}次`;
        const [a, b] = openPair;
        if (a.icon === b.icon) {
          a.matched = b.matched = true;
          matched++;
          streakCount++;
          SoundEngine.ok(streakCount);
          setFace(a, true); setFace(b, true);
          openPair = [];
          busy = false;
          document.getElementById('cmProg').textContent = `${matched}/${cfg.pairs}`;
          currentProgressPct = Math.round((matched / cfg.pairs) * 100);
          if (matched >= cfg.pairs) {
            playing = false;
            const sec = (GameClock.now() - startAt) / 1000;
            // V5-04：L1 单局连续 3 副牌面递进（第 1/3 -> 2/3 -> 3/3 副），全部清完再统一结算
            const deckTotal = lvl === 0 ? 3 : 1;
            const curDeck = (stage._cmDeckIdx || 0) + 1;
            const accFlips = (stage._cmFlips || 0) + flips;
            const accWrong = (stage._cmWrong || 0) + wrongFlips;
            const accSec = (stage._cmSec || 0) + sec;
            const accPairs = (stage._cmPairs || 0) + cfg.pairs;
            if (curDeck < deckTotal) {
              stage._cmDeckIdx = curDeck;
              stage._cmFlips = accFlips;
              stage._cmWrong = accWrong;
              stage._cmSec = accSec;
              stage._cmPairs = accPairs;
              SoundEngine.roundClear();
              showToast(`✓ 第 ${curDeck}/${deckTotal} 副完成，准备下一副！`, 900);
              addTimeout(() => runCardMatch(stage, curDeck === 2 ? 1 : 0), 650);
              return;
            }
            stage._cmDeckIdx = 0; stage._cmFlips = 0; stage._cmWrong = 0; stage._cmSec = 0; stage._cmPairs = 0;
            isGameInProgress = false;
            const extra = Math.max(0, accFlips - accPairs);
            const eff = ratio01(1 - extra / (accPairs * 1.6));
            const spd = ratio01((cfg.softSec * deckTotal * 1.2 - accSec) / (cfg.softSec * deckTotal * 0.8));
            const rawBase = 32 + eff * 46 + spd * 22;
            const finalScore = finalizeTagScore(tagKey, rawBase, accPairs, accFlips);
            settleTagGame({
              tagKey, levelIdx: lvl, score: finalScore,
              metricText: `${accFlips}次 · ${accSec.toFixed(1)}s`,
              numericVal: accFlips, smallerBetter: true, unitText: '次',
              ruleText: `翻牌配对：翻牌次数越少、用时越短得分越高`,
              extraBadges: [`配对 ${accPairs}对`, `翻错 ${accWrong}次`, `用时 ${accSec.toFixed(1)}s`],
              rawRecord: { flips: accFlips, wrongFlips: accWrong, sec: accSec }
            });
          }
        } else {
          wrongFlips++;
          streakCount = 0;
          SoundEngine.err();
          currentMistakes.push(`第 ${flips} 次翻牌：「${a.icon}」与「${b.icon}」不配对`);
          addTimeout(() => {
            setFace(a, false); setFace(b, false);
            openPair = [];
            busy = false;
          }, 500);
        }
      }
    };
    board.appendChild(el);
    cards.push(obj);
  });

  addTimeout(() => {
    cards.forEach(c => setFace(c, false));
    playing = true;
    busy = false;
    startAt = GameClock.now();
    SoundEngine.signal();
    addInterval(() => {
      if (!playing) return;
      const sec = (GameClock.now() - startAt) / 1000;
      const tm = document.getElementById('cmTimer');
      if (tm) tm.textContent = sec.toFixed(1) + 's';
      if (cfg.swapSec > 0 && !swappedOnce && sec >= cfg.swapSec && openPair.length === 0) {
        swappedOnce = true;
        const cands = cards.filter(c => !c.matched);
        if (cands.length >= 2) {
          const a = cands[0], b = cands[cands.length - 1];
          const tmp = a.icon; a.icon = b.icon; b.icon = tmp;
          SoundEngine.swap();
          document.getElementById('cmBanner').textContent = '⚡ 注意：有两张暗牌刚刚交换了位置！';
        }
      }
    }, 100);
  }, cfg.prevMs);
}

// ---------------------------------------------------------------------
// 框架 12：图鉴问答 (tujian_quiz: animal|nature|life|science|sport) + 100卡收集画册
// 直接顶替购物清单接入工作记忆！支持软计时看图、至少1道可验证知识题、答错翻回原图画红圈核对
// ---------------------------------------------------------------------
const TujianStore = (() => {
  let cards = null;
  let loadingPromise = null;
  const CAT_MAP = {
    animal: '动物',
    nature: '自然',
    life: '生活',
    science: '科学',
    sport: '运动'
  };

  function load() {
    if (cards) return Promise.resolve(cards);
    if (loadingPromise) return loadingPromise;
    loadingPromise = fetch('tujian/cards.json?v=76')
      .then(r => r.json())
      .then(data => {
        cards = (data.cards || []).map(c => ({
          ...c,
          imgUrl: 'tujian/' + c.image
        }));
        return cards;
      });
    return loadingPromise;
  }

  return {
    load,
    getCardsSync: () => cards || [],
    catName: (tagId) => CAT_MAP[tagId] || '动物'
  };
})();

// 预热加载 100 卡 JSON（仅 250KB 文本，瞬间完成）
TujianStore.load().catch(() => {});

function runTujianQuiz(stage, tagId, levelIdx) {
  const tagKey = 'tujian_quiz:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const cfgs = [
    { sec: 22, count: 4 },
    { sec: 18, count: 5 },
    { sec: 15, count: 5 },
    { sec: 12, count: 5 },
    { sec: 10, count: 5 },
    { sec: 8,  count: 6 }
  ];
  const cfg = cfgs[lvl];

  stage.innerHTML = `<div class="rule-banner">🕵️ 正在调取现场插画卷宗…</div>`;

  TujianStore.load().then(allCards => {
    const rng = makeRoundRng(lvl + 7);
    const isPkMode = typeof sessionCtx !== 'undefined' && sessionCtx && sessionCtx.type === 'pk';
    const randFn = isPkMode ? rng : Math.random;

    // 不做分类限制，直接从 100 张全图库纯随机不重复抽取！
    let roundCards = [];
    if (isPkMode) {
      roundCards = seededShuffle(allCards, rng).slice(0, cfg.count);
    } else {
      if (!Array.isArray(save.tujianRecentIds)) save.tujianRecentIds = [];
      let recentSet = new Set(save.tujianRecentIds);
      let unseenAll = allCards.filter(c => !recentSet.has(c.id));
      // 满 100 张全抽完一轮后，仅保留最近 20 张防紧邻撞车，开启新一轮 100 卡洗牌
      if (unseenAll.length < cfg.count) {
        save.tujianRecentIds = save.tujianRecentIds.slice(-20);
        recentSet = new Set(save.tujianRecentIds);
        unseenAll = allCards.filter(c => !recentSet.has(c.id));
      }
      roundCards = seededShuffle(unseenAll, randFn).slice(0, cfg.count);
      const pickedIds = roundCards.map(c => c.id);
      save.tujianRecentIds = save.tujianRecentIds.filter(id => !pickedIds.includes(id)).concat(pickedIds);
      persistSave();
    }

    // 每局保证至少 1 道图中可验证的知识题
    const knowCardIdx = Math.floor(randFn() * roundCards.length);

    let rIdx = 0, curQ = null, results = [], newLitCount = 0;
    let softIv = null;
    isGameInProgress = true;

    const stopSoftTimer = () => {
      if (softIv !== null) { GameClock.clear(softIv); softIv = null; }
    };

    const buildFourOptions = (q) => {
      const correctText = q.correctText || q.options[q.answer];
      const rawPool = Array.isArray(q.distractorPool) && q.distractorPool.length >= 3
        ? q.distractorPool.filter(x => x && x !== correctText)
        : (q.options || []).filter((_, i) => i !== q.answer);
      const pickedDistractors = seededShuffle(rawPool, randFn).slice(0, 3);
      while (pickedDistractors.length < 3) {
        const fallback = ['以上都不是', '画面未出现', '无法判断'][pickedDistractors.length];
        if (fallback !== correctText && !pickedDistractors.includes(fallback)) pickedDistractors.push(fallback);
        else pickedDistractors.push(`选项${pickedDistractors.length + 1}`);
      }
      const FALLBACK_D_SET = new Set(['以上都不是', '画面未出现', '无法判断']);
      const all4 = [correctText, ...pickedDistractors];
      const normalOpts = all4.filter(t => !FALLBACK_D_SET.has(t));
      const fallbackOpts = all4.filter(t => FALLBACK_D_SET.has(t));
      // V77：兜底项（「以上都不是」等）永远锁死在最后一个槽位（D），绝不乱序到 A/B/C
      const options4 = [...seededShuffle(normalOpts, randFn), ...fallbackOpts];
      const answerIdx = options4.indexOf(correctText);
      return { options4, answerIdx, correctText };
    };

    const pickQuestionForCard = (card, idx) => {
      if (!save.tujianUsedQuestions[card.id]) save.tujianUsedQuestions[card.id] = [];
      const used = save.tujianUsedQuestions[card.id];
      let chosen = null;
      if (idx === knowCardIdx) {
        chosen = card.questions.find(q => q.kind === 'knowledge') || card.questions[0];
      } else {
        let cands = card.questions.filter(q => q.kind !== 'knowledge' && !used.includes(q.id));
        if (cands.length === 0) {
          save.tujianUsedQuestions[card.id] = [];
          cands = card.questions.filter(q => q.kind !== 'knowledge');
        }
        chosen = cands[Math.floor(randFn() * cands.length)] || card.questions[0];
      }
      if (!isPkMode) {
        save.tujianUsedQuestions[card.id].push(chosen.id);
        persistSave();
      }
      return chosen;
    };

    const renderViewPhase = () => {
      stopSoftTimer();
      const card = roundCards[rIdx];
      currentProgressPct = Math.round((rIdx / roundCards.length) * 100);
      // FIX-02：并行预加载后续卡片插画，并在当前插画 onload 前冻结软计时
      roundCards.slice(rIdx, rIdx + 3).forEach(c => { const im = new Image(); im.src = c.imgUrl; });

      stage.innerHTML = `
        <div class="hud-bar">
          <div class="hud-target">🕵️ 现场勘察 <span class="hud-badge">${rIdx + 1}/${roundCards.length}</span></div>
          <div style="font-size:13px;font-weight:900;color:#0F172A" id="tjSecLeft">加载插画中…</div>
        </div>
        <div class="tj-card-box">
          <div class="tj-img-wrap">
            <img id="tjMainImg" src="${card.imgUrl}" alt="${card.title}" />
          </div>
          <div style="padding:8px 11px;text-align:left">
            <div style="font-size:15px;font-weight:900;color:#0F172A">${card.id}. ${card.title}</div>
            <div style="font-size:12px;font-weight:700;color:#475569;margin-top:2px;line-height:1.4">💡 线索：${card.knowledge}</div>
          </div>
        </div>
        <div class="tj-soft-bar"><div class="tj-soft-fill" id="tjSoftFill" style="width:100%"></div></div>
        <div class="sub-note">记住画面数量、颜色、位置与细节（软计时走完自动合上卷宗，不扣分）</div>
        <button class="btn btn-primary" style="width:100%;max-width:334px;padding:12px;font-size:15px" id="tjReadyBtn">🕵️ 记好了，合上卷宗破案 →</button>
      `;

      let timerStarted = false;
      const startSoftCountdown = () => {
        if (timerStarted) return;
        timerStarted = true;
        const startV = GameClock.now();
        const totalMs = cfg.sec * 1000;
        const secEl0 = document.getElementById('tjSecLeft');
        if (secEl0) secEl0.textContent = `观察 ${cfg.sec}s`;
        softIv = GameClock.setInterval(() => {
          const rem = Math.max(0, totalMs - (GameClock.now() - startV));
          const fill = document.getElementById('tjSoftFill');
          const secEl = document.getElementById('tjSecLeft');
          if (fill) fill.style.width = ((rem / totalMs) * 100).toFixed(1) + '%';
          if (secEl) secEl.textContent = `观察 ${Math.ceil(rem / 1000)}s`;
          if (rem <= 0) {
            stopSoftTimer();
            renderQuestionPhase();
          }
        }, 80);
      };

      const imgEl = document.getElementById('tjMainImg');
      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        startSoftCountdown();
      } else if (imgEl) {
        imgEl.onload = startSoftCountdown;
        imgEl.onerror = () => {
          imgEl.style.opacity = '0.35';
          startSoftCountdown();
        };
        // 3s 网络兜底，避免弱网永远卡在加载中
        addTimeout(startSoftCountdown, 3000);
      } else {
        startSoftCountdown();
      }

      document.getElementById('tjReadyBtn').onclick = () => {
        SoundEngine.cardFlip();
        stopSoftTimer();
        renderQuestionPhase();
      };
    };

    const renderQuestionPhase = () => {
      const card = roundCards[rIdx];
      curQ = pickQuestionForCard(card, rIdx);
      const { options4, answerIdx, correctText } = buildFourOptions(curQ);
      const isKnow = curQ.kind === 'knowledge';
      const letters = ['A', 'B', 'C', 'D'];
      const hasLongOpt = options4.some(txt => String(txt).length > 8);

      stage.innerHTML = `
        <div class="hud-bar">
          <div class="hud-target">翻面四选一 <span class="hud-badge">${rIdx + 1}/${roundCards.length}</span></div>
          <span style="font-size:11.5px;font-weight:900;padding:3px 9px;border-radius:99px;background:${isKnow ? '#F5F3FF' : '#EFF6FF'};color:${isKnow ? '#6D28D9' : '#2563EB'}">${isKnow ? '趣味冷知识' : '细节题 · 四选一'}</span>
        </div>
        <div class="tj-question-stem">${curQ.stem}</div>
        <div class="tj-opt-list ${hasLongOpt ? 'long-opts' : ''}" id="tjOpts">
          ${options4.map((opt, i) => `<button class="tj-opt-btn" data-idx="${i}">${letters[i]}. ${opt}</button>`).join('')}
        </div>
        <div id="tjExplainBox" style="display:none;width:100%;max-width:336px;background:#FFFFFF;border-radius:14px;padding:10px 13px;font-size:12.5px;font-weight:800;color:#0F172A;text-align:left;line-height:1.45;box-shadow:0 4px 12px rgba(15,23,42,0.06)"></div>
        <button class="btn btn-primary" id="tjNextBtn" style="display:none;width:100%;max-width:336px;padding:12px;font-size:15px"></button>
      `;

      let answered = false;
      const btns = Array.from(stage.querySelectorAll('.tj-opt-btn'));
      btns.forEach(btn => {
        btn.onclick = () => {
          if (answered) return;
          answered = true;
          const pick = Number(btn.dataset.idx);
          const ok = pick === answerIdx;
          results.push({ card, q: curQ, ok });

          if (ok) {
            streakCount++;
            SoundEngine.ok(streakCount);
            btn.classList.add('correct');
            if (!save.tujianCollection.includes(card.id)) {
              save.tujianCollection.push(card.id);
              newLitCount++;
              persistSave();
            }
          } else {
            streakCount = 0;
            SoundEngine.err();
            btn.classList.add('wrong');
            if (btns[answerIdx]) btns[answerIdx].classList.add('correct');
            currentMistakes.push(`《${card.title}》${curQ.stem} 正确答案：${correctText}`);
          }

          const exp = document.getElementById('tjExplainBox');
          exp.style.display = 'block';
          exp.innerHTML = `${ok ? '✅ <b>答对了！图鉴已点亮</b>' : `❌ <b>答错了</b>（正确：${letters[answerIdx]}. ${correctText}）`}<br/>${curQ.explanation}`;

          const nxtBtn = document.getElementById('tjNextBtn');
          nxtBtn.style.display = 'block';
          nxtBtn.textContent = ok
            ? (rIdx + 1 >= roundCards.length ? '查看本局结算 →' : '下一张卡 →')
            : '🔍 翻回原图红圈核对 →';
          nxtBtn.onclick = () => {
            SoundEngine.click();
            if (ok) advanceCard();
            else renderSpotReview(card, curQ);
          };
        };
      });
    };

    const renderSpotReview = (card, q) => {
      const sx = q.spot?.x ?? 50;
      const sy = q.spot?.y ?? 50;
      stage.innerHTML = `
        <div class="rule-banner">🔍 原图红圈核对：答案就在红圈标出的位置</div>
        <div class="tj-card-box">
          <div class="tj-img-wrap">
            <img src="${card.imgUrl}" alt="${card.title}" />
            <div class="tj-red-spot" style="left:${sx}%;top:${sy}%"></div>
          </div>
          <div style="padding:9px 12px;font-size:13px;font-weight:800;color:#243447;text-align:left;line-height:1.45">
            📍 ${q.explanation}
          </div>
        </div>
        <button class="btn btn-primary" style="width:100%;max-width:334px;padding:12px;font-size:15px" id="tjAfterReviewBtn">
          ${rIdx + 1 >= roundCards.length ? '查看本局结算 →' : '记住了，下一张卡 →'}
        </button>
      `;
      document.getElementById('tjAfterReviewBtn').onclick = () => {
        SoundEngine.click();
        advanceCard();
      };
    };

    const advanceCard = () => {
      rIdx++;
      if (rIdx >= roundCards.length) {
        isGameInProgress = false;
        const right = results.filter(r => r.ok).length;
        const det = results.filter(r => r.q.kind !== 'knowledge');
        const know = results.filter(r => r.q.kind === 'knowledge');
        const detOk = det.filter(r => r.ok).length;
        const knowOk = know.filter(r => r.ok).length;
        const acc = right / roundCards.length;
        const rawBase = right === 0 ? 6 : interpolateTable(acc, SCORE_CONFIG.memoryTables.instant);
        const finalScore = finalizeTagScore(tagKey, rawBase, right, roundCards.length);

        settleTagGame({
          tagKey, levelIdx: lvl, score: finalScore,
          metricText: `破案 ${right}/${roundCards.length} 题`,
          numericVal: right, smallerBetter: false, unitText: '题',
          ruleText: `图鉴问答（纯随机100卡库）：凭现场细节与可验证线索四选一破案（系数 ×1.05），答对永久点亮图鉴`,
          extraBadges: [
            `细节题 ${detOk}/${det.length}`,
            `线索题 ${knowOk}/${know.length}`,
            `图鉴已集 ${save.tujianCollection.length}/100`
          ],
          rawRecord: { right, total: roundCards.length, detOk, knowOk, newLitCount }
        });
      } else {
        renderViewPhase();
      }
    };

    renderViewPhase();
  }).catch(() => {
    stage.innerHTML = `<div class="rule-banner">图鉴题库加载失败，请刷新重试</div>`;
  });
}

// 100 卡独立图鉴收集画册弹窗（支持分类筛选与点开看高清大图+冷知识）
let currentColFilter = '全部';
function openCollectionModal(filterCat = null) {
  SoundEngine.click();
  if (filterCat) currentColFilter = filterCat;
  const modal = document.getElementById('modalCollection');
  modal.classList.add('show');
  TujianStore.load().then(cards => {
    renderCollectionGallery(cards);
  });
}

function renderCollectionGallery(cards) {
  // FIX-16：彻底取消分类标签，直接展示全量 100 卡网格
  const got = new Set(save.tujianCollection || []);
  document.getElementById('colCountTitle').textContent = `图鉴画册（已收集 ${got.size} / ${cards.length}）`;
  const list = cards;
  const grid = document.getElementById('colGrid');
  grid.innerHTML = '';
  list.forEach(card => {
    const unlocked = got.has(card.id);
    const d = document.createElement('div');
    d.className = 'col-item' + (unlocked ? '' : ' locked');
    d.innerHTML = unlocked
      ? `<img src="${card.imgUrl}" loading="lazy" alt="${card.title}"/><div class="col-title">${card.id}.${card.title}</div>`
      : `<div class="col-locked-box"><span>🔒</span><span class="col-locked-sub">答对解锁</span></div><div class="col-title">${card.id}.${card.title}</div>`;
    if (unlocked) {
      d.onclick = () => {
        SoundEngine.click();
        const zoom = document.getElementById('colCardZoom');
        zoom.style.display = 'block';
        zoom.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <b style="font-size:14px;color:var(--ink)">${card.id}. ${card.title}（${card.category}）</b>
            <button class="btn-pill-clay" style="min-height:32px;padding:4px 10px;font-size:12px" onclick="document.getElementById('colCardZoom').style.display='none'">收起</button>
          </div>
          <img src="${card.imgUrl}" style="width:100%;border-radius:14px" alt="${card.title}"/>
          <div style="font-size:12.5px;font-weight:700;color:var(--ink-2);margin-top:6px;text-align:left">💡 ${card.knowledge}</div>
        `;
      };
    }
    grid.appendChild(d);
  });
}

// ---------------------------------------------------------------------
// 框架 13：序列点格 (seq_grid: schulte | alt | reverse)
// 横跨注意力(舒尔特)与灵活性(交替/正反)，时限依次放宽；正反采用星轨底纹方格从最大数倒连
// ---------------------------------------------------------------------
function runSeqGrid(stage, tagId, levelIdx) {
  const tagKey = `seq_grid:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));

  // PDF 第12页：5×5下 舒尔特~25s=80分，交替放宽三成~33s=80分，正反最宽容~42s=80分
  let cols = 5, count = 25, colorMode = false, swapMode = false, blindHint = false;
  let t80Ms = 25000;

  if (tagId === 'schulte') {
    const scCfgs = [
      { cols: 3, count: 9,  t80: 6500 },
      { cols: 4, count: 16, t80: 13500 },
      { cols: 5, count: 25, t80: 25000 },
      { cols: 5, count: 25, t80: 27500, color: true },
      { cols: 6, count: 36, t80: 45000 },
      { cols: 5, count: 25, t80: 31000, swap: true }
    ][lvl];
    cols = scCfgs.cols; count = scCfgs.count; t80Ms = scCfgs.t80;
    colorMode = !!scCfgs.color; swapMode = !!scCfgs.swap;
  } else if (tagId === 'alt') {
    const altCfgs = [
      { cols: 3, count: 8,  t80: 8500 },
      { cols: 4, count: 16, t80: 18000 },
      { cols: 5, count: 20, t80: 25500 },
      { cols: 5, count: 24, t80: 33000 },
      { cols: 5, count: 24, t80: 36000, color: true },
      { cols: 6, count: 36, t80: 56000 }
    ][lvl];
    cols = altCfgs.cols; count = altCfgs.count; t80Ms = altCfgs.t80;
    colorMode = !!altCfgs.color;
  } else {
    // 正反：方格从最大数倒着连到 1
    const revCfgs = [
      { cols: 3, count: 9,  t80: 9500 },
      { cols: 4, count: 16, t80: 21000 },
      { cols: 5, count: 25, t80: 42000 },
      { cols: 5, count: 25, t80: 44000, color: true },
      { cols: 6, count: 36, t80: 66000 },
      { cols: 5, count: 25, t80: 46000, blind: true }
    ][lvl];
    cols = revCfgs.cols; count = revCfgs.count; t80Ms = revCfgs.t80;
    colorMode = !!revCfgs.color; blindHint = !!revCfgs.blind;
  }

  const seq = [];
  if (tagId === 'schulte') {
    for (let i = 1; i <= count; i++) seq.push(String(i));
  } else if (tagId === 'alt') {
    for (let i = 1; i <= count / 2; i++) {
      seq.push(String(i));
      seq.push(String.fromCharCode(64 + i));
    }
  } else {
    for (let i = count; i >= 1; i--) seq.push(String(i));
  }

  const gridCellsTotal = cols * Math.ceil(count / cols);
  const rawArr = seq.slice();
  while (rawArr.length < gridCellsTotal) rawArr.push('');
  let boardVals = seededShuffle(rawArr, makeRoundRng(0));

  let stepIdx = 0, errors = 0, switchErrors = 0, playing = false, startAt = 0;
  // BUG-10：按阶数放大字号并加粗高对比，确保 3x3~6x6 饱满醒目
  const fontSz = cols === 3 ? '36px' : cols === 4 ? '28px' : cols === 5 ? '22px' : '17px';
  const isRev = tagId === 'reverse';

  const roleLabel = tagId === 'schulte' ? '🚨 拆弹引线' : (tagId === 'alt' ? '🔑 双频密码' : '🚀 倒数点火');
  stage.innerHTML = `
    <div class="rule-banner">${TAG_MAP[tagKey].goalText}</div>
    <div class="hud-bar">
      <div class="hud-target">${roleLabel} · 请点 <span class="hud-badge" id="sgNext" style="background:${isRev ? '#D97706' : '#2563EB'}">${seq[0]}</span> <span style="font-size:12px" id="sgErr">错 0</span></div>
      <div class="hud-timer" id="sgTimer">0.00s</div>
    </div>
    <div class="board-wrap ${isRev ? 'rev-star-theme' : ''}">
      <div class="grid-board" id="sgBoard" style="grid-template-columns:repeat(${cols}, 1fr)"></div>
      <div class="board-overlay" id="sgOverlay">
        <div style="font-size:16px;font-weight:900;color:#0F172A">${roleLabel} · L${lvl + 1}</div>
        <div style="font-size:13px;font-weight:800;color:#475569">${isRev ? `开始后先金光预演倒数方向 ${count} → ${count - 1} → … → 1` : `共 ${seq.length} 步 · 点错不中断只记一次失误`}</div>
        <button class="btn btn-primary" style="font-size:16px;padding:11px 30px" id="sgStartBtn">开始行动 →</button>
      </div>
    </div>
  `;

  const board = document.getElementById('sgBoard');
  const cells = [];

  const styleCell = (el, val, idx) => {
    el.textContent = val;
    if (!val) {
      el.style.opacity = '0.25';
      el.style.pointerEvents = 'none';
      return;
    }
    if (isRev) {
      el.style.color = colorMode ? PALETTE[idx % PALETTE.length] : '#FDE68A';
    } else if (tagId === 'alt') {
      // 双色格体感区分：数字蓝底蓝字，字母紫底紫字
      const isLetter = isNaN(Number(val));
      el.style.background = colorMode ? (PALETTE[idx % PALETTE.length] + '22') : (isLetter ? '#F5F3FF' : '#EFF6FF');
      el.style.color = isLetter ? '#6741D9' : '#1864AB';
      el.style.borderColor = isLetter ? '#C4B5FD' : '#93C5FD';
    } else {
      // BUG-10：舒尔特改用高对比深炭紫 #3B1470（对比度 ≥ 11:1），彻底消除浅色字看不清问题
      el.style.background = colorMode ? (PALETTE[idx % PALETTE.length] + '22') : '#FFFFFF';
      el.style.color = '#3B1470';
    }
  };

  boardVals.forEach((v, idx) => {
    const c = document.createElement('div');
    c.className = 'grid-cell hidden-num';
    c.style.fontSize = fontSz;
    styleCell(c, v, idx);
    c.onclick = () => {
      if (!playing) return;
      const curVal = boardVals[idx];
      if (!curVal) return;
      if (curVal === seq[stepIdx]) {
        streakCount++;
        SoundEngine.ok(streakCount);
        c.classList.add('flash-ok');
        addTimeout(() => c.classList.remove('flash-ok'), 260);
        // BUG-10 & V4-13：舒尔特与交替统一已点格子置灰并带轻打勾标识，数字与字母视觉强度一致
        if ((tagId === 'schulte' || tagId === 'alt') && !swapMode) {
          c.style.opacity = '0.38';
          c.style.background = '#EDE9FE';
          c.style.borderColor = '#C4B5FD';
          c.innerHTML = `${curVal}<span style="position:absolute;right:4px;top:2px;font-size:10px;color:#10B981">✓</span>`;
        }
        stepIdx++;
        currentProgressPct = Math.round((stepIdx / seq.length) * 100);

        if (swapMode && stepIdx < seq.length && stepIdx % 5 === 0) {
          const remIdx = [], remVal = [];
          boardVals.forEach((bv, bi) => {
            if (seq.slice(stepIdx).includes(bv)) { remIdx.push(bi); remVal.push(bv); }
          });
          const sh = seededShuffle(remVal, makeRoundRng(stepIdx));
          remIdx.forEach((bi, k) => { boardVals[bi] = sh[k]; styleCell(cells[bi], sh[k], bi); });
          SoundEngine.swap();
        }

        if (stepIdx >= seq.length) {
          playing = false;
          isGameInProgress = false;
          const rawMs = GameClock.now() - startAt;
          const effMs = rawMs + errors * 1200;
          // 对照 t80Ms：在 t80Ms 完成得 80 分基准，更快最高至 98，更慢平滑下降
          let rawBase;
          if (effMs <= t80Ms) {
            rawBase = 80 + ratio01((t80Ms - effMs) / (t80Ms * 0.34)) * 18;
          } else {
            rawBase = Math.max(18, 80 - ratio01((effMs - t80Ms) / (t80Ms * 1.15)) * 52);
          }
          const finalScore = finalizeTagScore(tagKey, rawBase, seq.length, seq.length + errors);
          const badges = [`用时 ${(rawMs / 1000).toFixed(2)}s`, `点错 ${errors}次`];
          if (tagId === 'alt') badges.push(`切换处错 ${switchErrors}次`);

          settleTagGame({
            tagKey, levelIdx: lvl, score: finalScore,
            metricText: (rawMs / 1000).toFixed(2) + 's',
            numericVal: Math.round(rawMs), smallerBetter: true, unitText: 's',
            ruleText: `${TAG_MAP[tagKey].fullTitle}：80分基准线约 ${(t80Ms / 1000).toFixed(0)}s，点错一次折算 +1.2s`,
            extraBadges: badges,
            rawRecord: { rawMs: Math.round(rawMs), errors, switchErrors }
          });
        } else {
          const nb = document.getElementById('sgNext');
          nb.textContent = (blindHint && stepIdx > 0) ? '倒数中' : seq[stepIdx];
          if (tagId === 'alt') {
            nb.style.background = isNaN(Number(seq[stepIdx])) ? '#7950F2' : '#2E7CD6';
          }
        }
      } else {
        // 统一规则：点错不前进、不清零，只记一次错误并轻震闪红提示
        errors++;
        if (tagId === 'alt' && stepIdx > 0) switchErrors++;
        streakCount = 0;
        SoundEngine.err();
        document.getElementById('sgErr').textContent = `错 ${errors}`;
        currentMistakes.push(`应点「${seq[stepIdx]}」时误点了「${curVal}」`);
        c.classList.add('error');
        addTimeout(() => c.classList.remove('error'), 260);
      }
    };
    board.appendChild(c);
    cells.push(c);
  });

  const launchPlayClock = () => {
    playing = true;
    isGameInProgress = true;
    startAt = GameClock.now();
    addInterval(() => {
      const tm = document.getElementById('sgTimer');
      if (tm && playing) tm.textContent = ((GameClock.now() - startAt) / 1000).toFixed(2) + 's';
    }, 40);
  };

  // 第 8 节铁律：进入页面直接开局，不设开局确认按钮！
  const overlayEl = document.getElementById('sgOverlay');
  if (overlayEl) overlayEl.style.display = 'none';
  cells.forEach(c => c.classList.remove('hidden-num'));

  if (isRev) {
    // 正反标签：开局快速演示一遍倒序方向（最大3个数依次闪琥珀金光）后自动开始计时
    const previewSteps = [0, 1, 2];
    previewSteps.forEach((si, idx) => {
      addTimeout(() => {
        const targetVal = seq[si];
        const cellIdx = boardVals.indexOf(targetVal);
        if (cellIdx >= 0 && cells[cellIdx]) {
          cells[cellIdx].style.boxShadow = '0 0 0 4px var(--amber)';
          SoundEngine.click();
          addTimeout(() => { if (cells[cellIdx]) cells[cellIdx].style.boxShadow = ''; }, 240);
        }
      }, idx * 240);
    });
    addTimeout(launchPlayClock, 760);
  } else {
    launchPlayClock();
  }
}

// ---------------------------------------------------------------------
// 框架 14：规则变脸 (rule_shift:main)
// 严格落实 PDF 第 9 页无歧义错误提示：“这张不对。当前不是按XX，换个维度试试”
// ---------------------------------------------------------------------
function runRuleShift(stage, levelIdx) {
  const tagKey = 'rule_shift:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  // BUG-16：彻底移除易混淆橙色，改用高对比色弱友好四原色（正红/钴蓝/翠绿/明黄深描边）
  const COLORS = [
    { id: 'red',    name: '颜色', hex: '#E53935', stroke: '#B71C1C' },
    { id: 'blue',   name: '颜色', hex: '#1E88E5', stroke: '#0D47A1' },
    { id: 'green',  name: '颜色', hex: '#2E7D32', stroke: '#1B5E20' },
    { id: 'yellow', name: '颜色', hex: '#F9A825', stroke: '#B45309' }
  ];
  const SHAPES = ['circle', 'square', 'triangle', 'star'];
  const COUNTS = [1, 2, 3, 4];
  const DIM_CN = { color: '颜色', shape: '形状', count: '数量' };

  const cfgs = [
    { total: 14, dims: ['color', 'shape'], streakToShift: 4, explicitFirst: true, blindShift: false },
    { total: 16, dims: ['color', 'shape'], streakToShift: 4, explicitFirst: true, blindShift: false },
    { total: 18, dims: ['color', 'shape'], streakToShift: 4, explicitFirst: false, blindShift: false },
    { total: 20, dims: ['color', 'shape', 'count'], streakToShift: 4, explicitFirst: false, blindShift: false },
    { total: 22, dims: ['color', 'shape', 'count'], streakToShift: 3, explicitFirst: false, blindShift: false },
    { total: 24, dims: ['color', 'shape', 'count'], streakToShift: 4, explicitFirst: false, blindShift: true }
  ];
  const cfg = cfgs[lvl];

  const drawShape = (sh, hex, sz = 22) => {
    if (sh === 'circle') return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="${hex}"/></svg>`;
    if (sh === 'square') return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3.5" fill="${hex}"/></svg>`;
    if (sh === 'triangle') return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><polygon points="12,2.5 22,20.5 2,20.5" fill="${hex}"/></svg>`;
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><polygon points="12,2 15.1,8.4 22.2,9.3 17,14.2 18.3,21.2 12,17.8 5.7,21.2 7,14.2 1.8,9.3 8.9,8.4" fill="${hex}"/></svg>`;
  };
  const renderCardSvg = (obj, sz = 22) => {
    const hex = COLORS.find(c => c.id === obj.color).hex;
    return Array.from({ length: obj.count }, () => drawShape(obj.shape, hex, sz)).join('');
  };

  let curRule = 'color'; // 首轮统一起步为按颜色配对，与目标句“先看示例：这轮按颜色配对，规则会悄悄变”严格呼应！
  let qIdx = 0, ok = 0, probeErr = 0, persevErr = 0, shifts = 0, ruleStreak = 0, consecErr = 0, justShifted = false, locked = false;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner force-show-banner" id="rsMsg">${cfg.explicitFirst ? '🛸 当前规则：按【颜色】配对（连对后会切换规则）' : '🛸 初始按【颜色】配对，之后规则会悄悄变化'}</div>
    <div class="hud-bar">
      <div class="hud-target">波次 <span class="hud-badge" id="rsIdx">1/${cfg.total}</span></div>
      <div style="font-size:13px;font-weight:900;color:#0F172A" id="rsShiftTxt">暗号切换 0 次</div>
    </div>
    <div class="wcst-target" id="rsTargetBox">
      <span class="wcst-target-tag">🛸 外星参照母牌</span>
      <div id="rsTargetSvg" style="display:flex;gap:6px;align-items:center;justify-content:center;min-height:30px"></div>
    </div>
    <div class="wcst-grid" id="rsGrid"></div>
  `;

  const msgEl = document.getElementById('rsMsg');
  const grid = document.getElementById('rsGrid');

  const nextTrial = () => {
    if (qIdx >= cfg.total) {
      isGameInProgress = false;
      const effTotal = Math.max(1, cfg.total - probeErr);
      const adjAcc = Math.min(1, ok / effTotal);
      const rawBase = ok === 0 ? 5 : Math.max(12, adjAcc * 82 + Math.min(14, shifts * 4) - persevErr * 3.5);
      const finalScore = finalizeTagScore(tagKey, rawBase, ok, cfg.total);
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `配对 ${ok}/${cfg.total} (变${shifts}次)`,
        numericVal: ok, smallerBetter: false, unitText: '题',
        ruleText: '规则变脸：考规则变化后的快速试探与转向，变脸后第1次合理试探不扣固着分',
        extraBadges: [`答对 ${ok}`, `固着失误 ${persevErr}`, `合理试探 ${probeErr}`],
        rawRecord: { ok, persevErr, probeErr, shifts }
      });
      return;
    }

    document.getElementById('rsIdx').textContent = `${qIdx + 1}/${cfg.total}`;
    currentProgressPct = Math.round((qIdx / cfg.total) * 100);
    const rng = makeRoundRng(qIdx + 88);
    const tc = COLORS[Math.floor(rng() * COLORS.length)].id;
    const ts = SHAPES[Math.floor(rng() * SHAPES.length)];
    const tn = COUNTS[Math.floor(rng() * COUNTS.length)];
    document.getElementById('rsTargetSvg').innerHTML = renderCardSvg({ color: tc, shape: ts, count: tn }, 25);

    const oCols = seededShuffle(COLORS.map(c => c.id).filter(x => x !== tc), rng);
    const oShps = seededShuffle(SHAPES.filter(x => x !== ts), rng);
    const oCnts = seededShuffle(COUNTS.filter(x => x !== tn), rng);

    const opts = seededShuffle([
      { matchDim: 'color', color: tc, shape: oShps[0], count: oCnts[0] },
      { matchDim: 'shape', color: oCols[0], shape: ts, count: oCnts[1] },
      { matchDim: 'count', color: oCols[1], shape: oShps[1], count: tn },
      { matchDim: 'none',  color: oCols[2], shape: oShps[2], count: oCnts[2] }
    ], rng);

    grid.innerHTML = '';
    locked = false;
    opts.forEach(opt => {
      const btn = document.createElement('div');
      btn.className = 'wcst-card';
      btn.innerHTML = renderCardSvg(opt, 21);
      btn.onclick = () => {
        if (locked) return;
        locked = true;
        qIdx++;
        if (opt.matchDim === curRule) {
          ok++;
          ruleStreak++;
          consecErr = 0;
          justShifted = false;
          streakCount++;
          SoundEngine.ok(streakCount);
          btn.classList.add('wcst-ok');
          msgEl.classList.remove('shift-pulse');
          msgEl.textContent = `✓ 配对正确！继续保持（连对 ${ruleStreak}/${cfg.streakToShift}）`;

          if (ruleStreak >= cfg.streakToShift && qIdx < cfg.total) {
            const nextPool = cfg.dims.filter(d => d !== curRule);
            curRule = nextPool[Math.floor(rng() * nextPool.length)];
            ruleStreak = 0;
            shifts++;
            justShifted = true;
            document.getElementById('rsShiftTxt').textContent = `规则切换 ${shifts} 次`;
            if (!cfg.blindShift) {
              SoundEngine.swap();
              // V5-03：仅在主白卡内部 #rsMsg 流式横幅提示，绝不弹顶部 toast 压住主标题
              if (lvl <= 2) {
                const shiftToast = `⚡ 切换规则：现改为按【${DIM_CN[curRule]}】配对！`;
                msgEl.textContent = shiftToast;
                addTimeout(nextTrial, 900);
                return;
              } else {
                msgEl.textContent = '🔀 规则刚刚悄悄变了！请试探新的配对维度';
              }
            }
          }
          addTimeout(nextTrial, 220);
        } else {
          ruleStreak = 0;
          consecErr++;
          streakCount = 0;
          SoundEngine.err();
          btn.classList.add('wcst-err');

          const gentleHint = consecErr >= 2 ? `（💡 提示：留意目标牌相同的【${DIM_CN[curRule]}】）` : '';
          if (opt.matchDim === 'none') {
            persevErr++;
            msgEl.textContent = `这张不对。它与目标牌没有相同特征${gentleHint || '，请选同颜色、同形状或同数量的牌'}`;
            currentMistakes.push(`第 ${qIdx} 题点了全不匹配牌（当时规则为按${DIM_CN[curRule]}）`);
          } else {
            const pickedCn = DIM_CN[opt.matchDim];
            msgEl.textContent = `这张不对。当前不是按${pickedCn}，换个维度试试${gentleHint}`;
            if (justShifted) {
              probeErr++;
              justShifted = false;
            } else {
              persevErr++;
              currentMistakes.push(`第 ${qIdx} 题误按${pickedCn}配对（当时应按${DIM_CN[curRule]}）`);
            }
          }
          addTimeout(nextTrial, 400);
        }
      };
      grid.appendChild(btn);
    });
  };

  nextTrial();
}

// ---------------------------------------------------------------------
// 框架 15：《24点（卡片合成版）》 (card_24:main) — 灵活性新玩法
// 严格执行独立交互规范：
// - 2×2 固定槽位（先选 A 合并后原位变淡紫虚线空槽，结果落于后选 B 原位）
// - 剩余卡片 ≥ 2 时，新答案自动设为选中态（链式运算零冗余点击）
// - 有理数 { num, den } + gcd 约分精确运算，非整数以竖式分数展示；除 0 拦截；L1-L3 拦截负数，L4-L6 开放负数与分数
// - 底部极简双按钮：左「撤回（每局免费1次，第2次起广告撤回）」+ 右「提示一步（高亮标准解第1步）」
// ---------------------------------------------------------------------
const CARD24_BANKS = [
  // L1 入门：+ - × 直出 24 或 3×8 / 4×6，零负数零分数
  [
    { id: 'L1_001', nums: [3, 8, 1, 1], step0: [3, '×', 8] },
    { id: 'L1_002', nums: [4, 6, 2, 2], step0: [4, '×', 6] },
    { id: 'L1_003', nums: [6, 6, 6, 6], step0: [6, '+', 6] },
    { id: 'L1_004', nums: [2, 3, 4, 6], step0: [4, '×', 6] },
    { id: 'L1_005', nums: [1, 2, 3, 4], step0: [2, '×', 3] },
    { id: 'L1_006', nums: [3, 4, 6, 8], step0: [3, '×', 8] },
    { id: 'L1_007', nums: [2, 2, 6, 6], step0: [2, '×', 6] },
    { id: 'L1_008', nums: [5, 6, 7, 6], step0: [5, '+', 7] }
  ],
  // L2 熟练：允许整除，多解全整数
  [
    { id: 'L2_001', nums: [2, 4, 6, 8], step0: [6, '÷', 2] },
    { id: 'L2_002', nums: [3, 4, 5, 6], step0: [5, '-', 3] },
    { id: 'L2_003', nums: [1, 2, 6, 8], step0: [8, '÷', 2] },
    { id: 'L2_004', nums: [2, 4, 8, 8], step0: [8, '+', 8] },
    { id: 'L2_005', nums: [3, 3, 6, 8], step0: [8, '-', 6] },
    { id: 'L2_006', nums: [4, 5, 6, 6], step0: [5, '-', 4] }
  ],
  // L3 进阶：12×2 / 24×1 / 48÷2 等拐弯整数解
  [
    { id: 'L3_001', nums: [2, 3, 5, 12], step0: [5, '-', 3] },
    { id: 'L3_002', nums: [4, 7, 8, 9], step0: [9, '-', 7] },
    { id: 'L3_003', nums: [3, 5, 7, 9], step0: [9, '-', 5] },
    { id: 'L3_004', nums: [2, 5, 6, 10], step0: [10, '÷', 5] },
    { id: 'L3_005', nums: [3, 6, 7, 10], step0: [10, '-', 7] },
    { id: 'L3_006', nums: [4, 6, 7, 9], step0: [9, '-', 6] }
  ],
  // L4 挑战：两两分组 + 10-13 大数，开放负数
  [
    { id: 'L4_001', nums: [2, 7, 8, 9], step0: [7, '+', 9] },
    { id: 'L4_002', nums: [4, 4, 10, 10], step0: [10, '×', 10] },
    { id: 'L4_003', nums: [3, 7, 9, 13], step0: [13, '-', 7] },
    { id: 'L4_004', nums: [2, 6, 9, 11], step0: [11, '-', 9] },
    { id: 'L4_005', nums: [5, 7, 8, 12], step0: [8, '-', 7] }
  ],
  // L5 专家：唯一解整数 + 简单分数中间值
  [
    { id: 'L5_001', nums: [1, 3, 4, 6], step0: [3, '÷', 4] },
    { id: 'L5_002', nums: [1, 5, 5, 5], step0: [1, '÷', 5] },
    { id: 'L5_003', nums: [2, 7, 7, 10], step0: [10, '+', 2] },
    { id: 'L5_004', nums: [4, 4, 7, 7], step0: [4, '÷', 7] },
    { id: 'L5_005', nums: [2, 3, 5, 12], step0: [12, '÷', 2] }
  ],
  // L6 大师：经典分数巧算
  [
    { id: 'L6_001', nums: [3, 3, 8, 8], step0: [8, '÷', 3] },
    { id: 'L6_002', nums: [3, 3, 7, 7], step0: [3, '÷', 7] },
    { id: 'L6_003', nums: [1, 4, 5, 6], step0: [5, '÷', 4] },
    { id: 'L6_004', nums: [1, 3, 4, 6], step0: [3, '÷', 4] },
    { id: 'L6_005', nums: [1, 5, 5, 5], step0: [1, '÷', 5] }
  ]
];

function runCard24(stage, levelIdx) {
  const tagKey = 'card_24:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const durSec = 60;
  const allowNegative = lvl >= 3;
  const bank = seededShuffle(CARD24_BANKS[lvl], makeRoundRng(lvl * 31 + 7));

  const gcd = (a, b) => {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  };
  const makeFrac = (num, den = 1) => {
    if (den < 0) { num = -num; den = -den; }
    const g = gcd(num, den);
    return { num: num / g, den: den / g };
  };
  const calcFrac = (a, b, op) => {
    if (op === '+') return makeFrac(a.num * b.den + b.num * a.den, a.den * b.den);
    if (op === '-') return makeFrac(a.num * b.den - b.num * a.den, a.den * b.den);
    if (op === '×') return makeFrac(a.num * b.num, a.den * b.den);
    if (op === '÷') {
      if (b.num === 0) return null;
      return makeFrac(a.num * b.den, a.den * b.num);
    }
    return null;
  };
  const fracHtml = (f) => {
    if (f.den === 1) return `<span>${f.num}</span>`;
    return `<span class="c24-frac"><span>${f.num}</span><span class="frac-bar"></span><span>${f.den}</span></span>`;
  };

  let pIdx = 0, solved = 0, ended = false;
  let slots = [null, null, null, null]; // 每槽 { id, frac } 或 null
  let selectedSlot = -1, selectedOp = null, historyStack = [];
  let freeUndoLeft = 1, adUndoUsed = 0, hintUsedThisRound = false;
  let hintSlots = [], hintOp = null;
  let puzzleStartedV = GameClock.now(), startedAtV = GameClock.now();
  let curPuzzle = bank[0];
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="hud-bar">
      <div class="hud-target">已解出 <span class="hud-badge" id="c24Solved">0</span> 题</div>
      <div style="font-size:12.5px;font-weight:800;color:var(--primary)" id="c24HintBanner"></div>
    </div>
    <div class="c24-grid" id="c24Grid"></div>
    <div class="c24-ops" id="c24Ops">
      <button class="c24-op-btn" data-op="+">+</button>
      <button class="c24-op-btn" data-op="-">−</button>
      <button class="c24-op-btn" data-op="×">×</button>
      <button class="c24-op-btn" data-op="÷">÷</button>
    </div>
    <div class="c24-tools">
      <button class="c24-tool-btn" id="c24UndoBtn">↩ 撤回（免费 1 次）</button>
      <button class="c24-tool-btn" id="c24HintBtn">🎬 提示一步</button>
    </div>
  `;

  const gridEl = document.getElementById('c24Grid');
  const opsEl = document.getElementById('c24Ops');
  const undoBtn = document.getElementById('c24UndoBtn');
  const hintBtn = document.getElementById('c24HintBtn');
  const hintBanner = document.getElementById('c24HintBanner');

  const loadPuzzle = (idx) => {
    curPuzzle = bank[idx % bank.length];
    const nums = seededShuffle(curPuzzle.nums, makeRoundRng(idx * 13 + 5));
    slots = nums.map((n, i) => ({ id: i, frac: makeFrac(n, 1) }));
    selectedSlot = -1;
    selectedOp = null;
    historyStack = [];
    hintSlots = [];
    hintOp = null;
    puzzleStartedV = GameClock.now();
    hintBanner.textContent = '';
    hintBtn.classList.remove('idle-pulse');
    renderBoard();
  };

  const renderBoard = (mergedIdx = -1) => {
    gridEl.innerHTML = '';
    slots.forEach((item, i) => {
      const btn = document.createElement('button');
      let cls = 'c24-slot';
      if (!item) cls += ' empty';
      else {
        if (i === selectedSlot) cls += ' selected';
        if (hintSlots.includes(i)) cls += ' hint-glow';
        if (i === mergedIdx) cls += ' merged-pop';
      }
      btn.className = cls;
      btn.innerHTML = item ? fracHtml(item.frac) : '·';
      btn.onclick = () => onSlotTap(i);
      gridEl.appendChild(btn);
    });

    opsEl.querySelectorAll('.c24-op-btn').forEach(b => {
      const op = b.dataset.op;
      b.classList.toggle('active', selectedOp === op);
      b.classList.toggle('hint-glow', hintOp === op);
    });

    undoBtn.disabled = historyStack.length === 0 || (freeUndoLeft <= 0 && adUndoUsed >= 2);
    undoBtn.textContent = freeUndoLeft > 0
      ? `↩ 撤回（免费 ${freeUndoLeft} 次）`
      : (adUndoUsed < 2 ? '🎬 广告撤回' : '↩ 撤回已用完');
    hintBtn.disabled = hintUsedThisRound;
    hintBtn.textContent = hintUsedThisRound ? '💡 本局已提示' : '🎬 提示一步';
  };

  const onSlotTap = (idx) => {
    if (ended || !slots[idx]) return;
    SoundEngine.click();
    if (selectedSlot === -1) {
      selectedSlot = idx;
      renderBoard();
      return;
    }
    if (selectedSlot === idx) {
      selectedSlot = -1;
      selectedOp = null;
      renderBoard();
      return;
    }
    if (!selectedOp) {
      // 未选运算符直接点另一张卡 -> 平滑切换选中焦点
      selectedSlot = idx;
      renderBoard();
      return;
    }
    // 执行合并：A(selectedSlot) op B(idx) -> A原位变虚线空槽，结果落于B原位！
    const a = slots[selectedSlot].frac;
    const b = slots[idx].frac;
    const res = calcFrac(a, b, selectedOp);
    if (!res) {
      SoundEngine.err();
      showToast('不能除以 0');
      selectedOp = null;
      renderBoard();
      return;
    }
    if (!allowNegative && res.num < 0) {
      SoundEngine.err();
      showToast('L1–L3 暂不支持负数结果');
      selectedOp = null;
      renderBoard();
      return;
    }

    historyStack.push(slots.map(s => (s ? { id: s.id, frac: { ...s.frac } } : null)));
    slots[selectedSlot] = null;
    slots[idx] = { id: idx, frac: res };
    selectedOp = null;
    hintSlots = [];
    hintOp = null;

    const aliveCount = slots.filter(Boolean).length;
    if (aliveCount >= 2) {
      // 核心定型规则：合并后剩余 ≥ 2 张时，新答案自动设为选中态！
      selectedSlot = idx;
      renderBoard(idx);
    } else {
      selectedSlot = -1;
      renderBoard(idx);
      if (res.num === 24 && res.den === 1) {
        solved++;
        streakCount++;
        SoundEngine.ok(streakCount);
        HudBridge.addScore(100, streakCount);
        document.getElementById('c24Solved').textContent = solved;
        hintBanner.textContent = '✨ 合成 24 成功！';
        addTimeout(() => {
          if (!ended) { pIdx++; loadPuzzle(pIdx); }
        }, 360);
      } else {
        streakCount = 0;
        HudBridge.resetCombo();
        SoundEngine.err();
        const valStr = res.den === 1 ? String(res.num) : `${res.num}/${res.den}`;
        hintBanner.style.color = '#E11D48';
        hintBanner.textContent = `结果是 ${valStr} ≠ 24，自动重置本题`;
        const wrongEl = gridEl.children[idx];
        if (wrongEl) wrongEl.classList.add('wrong-shake');
        // V80 P0-2：错答≠24自动红闪并在720ms后还原4张原始数字卡，不扣撤回次数、绝不逼看广告
        addTimeout(() => {
          if (ended) return;
          while (historyStack.length > 0) slots = historyStack.pop();
          selectedSlot = -1;
          selectedOp = null;
          hintBanner.style.color = '';
          hintBanner.textContent = '';
          renderBoard();
        }, 720);
      }
    }
  };

  opsEl.querySelectorAll('.c24-op-btn').forEach(b => {
    b.onclick = () => {
      if (ended) return;
      if (selectedSlot === -1) {
        showToast('先点一张数字卡片');
        return;
      }
      SoundEngine.click();
      selectedOp = b.dataset.op;
      renderBoard();
    };
  });

  undoBtn.onclick = () => {
    if (ended || historyStack.length === 0) return;
    SoundEngine.click();
    if (freeUndoLeft > 0) {
      freeUndoLeft--;
    } else if (adUndoUsed < 2) {
      adUndoUsed++;
      showToast('已模拟激励视频撤回一步');
    } else {
      return;
    }
    slots = historyStack.pop();
    selectedSlot = -1;
    selectedOp = null;
    hintBanner.textContent = '';
    renderBoard();
  };

  // V4-01 & V5-06：有理数精确 DFS 求解器（L1-L3 优先返回整数结果步，绝无死路！）
  const solveFirstStepFor24 = (fracs, allowNeg, preferInt = true) => {
    const ops = ['×', '+', '-', '÷'];
    const dfs = (arr, intOnly) => {
      if (arr.length === 1) return arr[0].num === 24 && arr[0].den === 1 ? [] : null;
      for (let i = 0; i < arr.length; i++) {
        for (let j = 0; j < arr.length; j++) {
          if (i === j) continue;
          const rest = arr.filter((_, k) => k !== i && k !== j);
          for (const op of ops) {
            if ((op === '+' || op === '×') && i > j) continue;
            const r = calcFrac(arr[i], arr[j], op);
            if (!r) continue;
            if (!allowNeg && r.num < 0) continue;
            if (intOnly && r.den !== 1) continue;
            const sub = dfs([...rest, r], intOnly);
            if (sub !== null) return [[arr[i], op, arr[j]], ...sub];
          }
        }
      }
      return null;
    };
    const path = (preferInt ? dfs(fracs, true) : null) || dfs(fracs, false);
    return path && path.length > 0 ? path[0] : null;
  };

  hintBtn.onclick = () => {
    if (ended || hintUsedThisRound) return;
    SoundEngine.click();
    hintUsedThisRound = true;
    // 若非 4 卡态自动回退至 4 卡初始态，再通过有理数 DFS 计算 100% 可达 24 的第一步
    while (historyStack.length > 0) slots = historyStack.pop();
    selectedSlot = -1;
    selectedOp = null;
    const initFracs = slots.map(s => s.frac);
    const solvedStep = solveFirstStepFor24(initFracs, allowNegative);
    const [f1, op, f2] = solvedStep || [makeFrac(curPuzzle.step0[0]), curPuzzle.step0[1], makeFrac(curPuzzle.step0[2])];
    const i1 = slots.findIndex(s => s && s.frac.num === f1.num && s.frac.den === f1.den);
    const i2 = slots.findIndex((s, i) => i !== i1 && s && s.frac.num === f2.num && s.frac.den === f2.den);
    hintSlots = [i1, i2].filter(i => i >= 0);
    hintOp = op;
    hintBanner.textContent = `💡 第一步提示：${f1.num} ${op} ${f2.num}`;
    renderBoard();
  };

  loadPuzzle(0);

  const targetClear = [3, 4, 5, 5, 6, 6][lvl];
  addInterval(() => {
    if (ended) return;
    const elapsedSec = (GameClock.now() - startedAtV) / 1000;
    const remainSec = Math.max(0, durSec - elapsedSec);
    HudBridge.setTimerDisplay(remainSec, true);
    // V80 P0-1：底部得分条严格绑定解出题数进度，0分时静止在0%
    HudBridge.setProgressPct(Math.min(100, (solved / Math.max(1, targetClear)) * 100));
    if (!hintUsedThisRound && (GameClock.now() - puzzleStartedV) > 15000) {
      hintBtn.classList.add('idle-pulse');
    }
    if (remainSec <= 0) {
      ended = true;
      isGameInProgress = false;
      const rawBase = solved === 0 ? 8 : Math.min(99, 32 + Math.min(1.2, solved / targetClear) * 64);
      const finalScore = finalizeTagScore(tagKey, rawBase, solved, Math.max(1, targetClear));
      settleTagGame({
        tagKey, levelIdx: lvl, score: finalScore,
        metricText: `解出 ${solved} 题`,
        numericVal: solved, smallerBetter: false, unitText: '题',
        ruleText: '24点（卡片合成版）：60秒内3步卡片合成24，按解出题数与难度系数计分',
        extraBadges: [`解出 ${solved}题`, `目标 ${targetClear}题`],
        rawRecord: { solved, freeUndoLeft, adUndoUsed, hintUsedThisRound }
      });
    }
  }, 80);
}
