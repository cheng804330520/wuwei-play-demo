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

// ---------------------------------------------------------------------
// 框架 8：反向口令 (reverse_cmd:main) — 共用 TimedTrialHelper
// ---------------------------------------------------------------------
function runReverseCmd(stage, levelIdx) {
  const tagKey = 'reverse_cmd:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const DIRS = [
    { id: 0, arrow: '⬆️', word: '上', opp: 1, name: '上' },
    { id: 1, arrow: '⬇️', word: '下', opp: 0, name: '下' },
    { id: 2, arrow: '⬅️', word: '左', opp: 3, name: '左' },
    { id: 3, arrow: '➡️', word: '右', opp: 2, name: '右' }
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
    <div class="rule-banner" id="rcBanner">箭头指左，你往右滑；永远反着来</div>
    <div class="hud-bar">
      <div class="hud-target">进度 <span class="hud-badge" id="rcProg">1/${cfg.total}</span></div>
      <div style="font-size:13px;font-weight:900;color:#243447" id="rcStat">对 0 · 错 0 · 超时 0</div>
    </div>
    <div class="timed-q-shell" id="rcShell" style="touch-action:none">
      ${TimedTrialHelper.ringHtml('rc')}
      <div id="rcStim" style="font-size:52px;font-weight:900;min-height:76px;display:flex;align-items:center;justify-content:center;gap:8px">--</div>
      <div class="sub-note">可直接在卡片上反方向滑动，或点击下方按键</div>
    </div>
    <div class="dir-pad" id="rcPad">
      <div></div>
      <button class="choice-btn" id="rcBtn0" style="min-height:48px;font-size:15px;${cfg.mode==='lr'?'opacity:0.25;pointer-events:none':''}">⬆️ 上</button>
      <div></div>
      <button class="choice-btn" id="rcBtn2" style="min-height:48px;font-size:15px">⬅️ 左</button>
      <button class="choice-btn" id="rcBtn1" style="min-height:48px;font-size:15px;${cfg.mode==='lr'?'opacity:0.25;pointer-events:none':''}">⬇️ 下</button>
      <button class="choice-btn" id="rcBtn3" style="min-height:48px;font-size:15px">➡️ 右</button>
    </div>
  `;

  const shellEl = document.getElementById('rcShell');
  const stimEl = document.getElementById('rcStim');
  const banner = document.getElementById('rcBanner');

  const finishRev = () => {
    isGameInProgress = false;
    const avgRt = okCount > 0 ? Math.round(rtSum / okCount) : cfg.limitMs;
    if (okCount <= 0) {
      settleTagGame({
        tagKey, levelIdx: lvl, score: 5,
        metricText: `答对 0/${cfg.total}`,
        numericVal: cfg.limitMs, smallerBetter: true, unitText: 'ms',
        ruleText: '正确率为 0 时单局分不高于 10 分',
        extraBadges: [`答对 0`, `答错 ${wrongCount}`, `超时 ${timeoutCount}`],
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
      ruleText: '反向口令：按反方向作答正确率与反应速度计分；答错与超时分开统计',
      extraBadges: [`答对 ${okCount}`, `答错 ${wrongCount}`, `超时 ${timeoutCount}`],
      rawRecord: { okCount, wrongCount, timeoutCount, avgRt }
    });
  };

  const nextQ = () => {
    if (qIdx >= cfg.total) { finishRev(); return; }
    isGameInProgress = true;
    currentProgressPct = Math.round((qIdx / cfg.total) * 100);
    document.getElementById('rcProg').textContent = `${qIdx + 1}/${cfg.total}`;
    document.getElementById('rcStat').textContent = `对 ${okCount} · 错 ${wrongCount} · 超时 ${timeoutCount}`;

    const rng = makeRoundRng(qIdx + 41);
    const pool = cfg.mode === 'lr' ? [2, 3] : [0, 1, 2, 3];
    const d = DIRS[pool[Math.floor(rng() * pool.length)]];
    curAns = d.opp;

    if (cfg.mode === 'lr' || cfg.mode === '4way') {
      stimEl.textContent = d.arrow;
      curDesc = `箭头${d.name}（应反选${DIRS[curAns].name}）`;
    } else if (cfg.mode === 'mix' || cfg.mode === 'bait') {
      const useWord = rng() < 0.45;
      stimEl.textContent = useWord ? `「${d.word}」` : d.arrow;
      curDesc = `${useWord ? '文字' : '箭头'}${d.name}（应反选${DIRS[curAns].name}）`;
    } else {
      if (qIdx > 0 && qIdx % 5 === 0) {
        attend = attend === 'arrow' ? 'word' : 'arrow';
        SoundEngine.swap();
      }
      const others = pool.filter(x => x !== d.id && x !== d.opp);
      const conflict = DIRS[others[Math.floor(rng() * others.length)] || d.opp];
      const active = attend === 'arrow' ? d : conflict;
      curAns = active.opp;
      banner.textContent = attend === 'arrow' ? '🔵 看【箭头】滑反方向（忽略文字）' : '🟠 看【汉字】滑反方向（忽略箭头）';
      stimEl.innerHTML = `<span>${d.arrow}</span><span style="font-size:32px;color:#1A365D">「${conflict.word}」</span>`;
      curDesc = `${d.arrow}+「${conflict.word}」（应反选${DIRS[curAns].name}）`;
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
      okCount++; rtSum += rt; streakCount++; SoundEngine.ok(streakCount);
    } else if (isTimeout) {
      timeoutCount++; streakCount = 0;
      currentMistakes.push(`第 ${qIdx + 1} 题超时：${curDesc}`);
    } else {
      wrongCount++; streakCount = 0; SoundEngine.err();
      currentMistakes.push(`第 ${qIdx + 1} 题误选${DIRS[dirId]?.name || ''}：${curDesc}`);
    }

    qIdx++;
    document.getElementById('rcStat').textContent = `对 ${okCount} · 错 ${wrongCount} · 超时 ${timeoutCount}`;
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
// 框架 9：记忆格 (memory_grid: instant | path)
// 独立换算表（路径更高）+ 路径轨迹线流动视觉 + 位置错与顺序错分开统计
// ---------------------------------------------------------------------
function runMemoryGrid(stage, tagId, levelIdx) {
  const isPath = tagId === 'path';
  const tagKey = `memory_grid:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const cfgs = [
    { size: 3, baseCount: 3, rounds: 3, ms: isPath ? 780 : 1750 },
    { size: 4, baseCount: 4, rounds: 3, ms: isPath ? 660 : 1550 },
    { size: 4, baseCount: 5, rounds: 3, ms: isPath ? 560 : 1350 },
    { size: 5, baseCount: 6, rounds: 3, ms: isPath ? 480 : 1180 },
    { size: 5, baseCount: 7, rounds: 4, ms: isPath ? 420 : 1050 },
    { size: 6, baseCount: 8, rounds: 4, ms: isPath ? 380 : 950 }
  ];
  const cfg = cfgs[lvl];
  let round = 0, totalOk = 0, posErr = 0, orderErr = 0;
  isGameInProgress = true;

  stage.innerHTML = `
    <div class="rule-banner">${TAG_MAP[tagKey].goalText}</div>
    <div class="hud-bar">
      <div class="hud-target" id="mgPrompt">准备记忆…</div>
      <div style="font-size:13px;font-weight:900;color:#1C7ED6" id="mgRound">第 1/${cfg.rounds} 轮</div>
    </div>
    <div class="board-wrap" id="mgWrap">
      <svg id="mgPathSvg" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4"></svg>
      <div class="grid-board" id="mgBoard" style="grid-template-columns:repeat(${cfg.size}, 1fr)"></div>
    </div>
  `;

  const board = document.getElementById('mgBoard');
  const svg = document.getElementById('mgPathSvg');

  const cellCenterPct = (idx) => {
    const r = Math.floor(idx / cfg.size), c = idx % cfg.size;
    return [((c + 0.5) / cfg.size) * 100, ((r + 0.5) / cfg.size) * 100];
  };

  const drawTrajectory = (indices, countToDraw) => {
    if (!svg || !isPath) return;
    let lines = '';
    for (let k = 1; k < countToDraw; k++) {
      const [x1, y1] = cellCenterPct(indices[k - 1]);
      const [x2, y2] = cellCenterPct(indices[k]);
      lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7950F2" stroke-width="2.2" stroke-dasharray="3 2" stroke-linecap="round" opacity="0.82"/>`;
    }
    svg.innerHTML = lines;
  };

  const runRound = () => {
    svg.innerHTML = '';
    document.getElementById('mgRound').textContent = `第 ${round + 1}/${cfg.rounds} 轮`;
    const rng = makeRoundRng(round + 21);
    const count = Math.min(cfg.size * cfg.size - 2, cfg.baseCount + round);
    const all = seededShuffle(Array.from({ length: cfg.size * cfg.size }, (_, i) => i), rng);
    const targets = all.slice(0, count);
    let phase = 'present', picked = [];

    board.innerHTML = '';
    const cells = [];
    for (let i = 0; i < cfg.size * cfg.size; i++) {
      const c = document.createElement('div');
      c.className = 'grid-cell';
      c.style.fontSize = cfg.size >= 6 ? '15px' : cfg.size === 5 ? '18px' : '22px';
      c.onclick = () => {
        if (phase !== 'recall' || picked.includes(i)) return;
        const ok = isPath ? targets[picked.length] === i : targets.includes(i);
        if (ok) {
          picked.push(i);
          totalOk++;
          streakCount++;
          SoundEngine.ok(streakCount);
          c.classList.add('done');
          if (isPath) {
            c.textContent = picked.length;
            drawTrajectory(picked, picked.length);
          }
          const rem = targets.length - picked.length;
          if (rem > 0) {
            document.getElementById('mgPrompt').innerHTML = isPath
              ? `请点第 <span class="hud-badge">${picked.length + 1}</span> 步`
              : `还差 <span class="hud-badge">${rem}</span> 格`;
          } else {
            phase = 'between';
            round++;
            currentProgressPct = Math.round((round / cfg.rounds) * 100);
            if (round >= cfg.rounds) {
              isGameInProgress = false;
              const totalErr = posErr + orderErr;
              const totalClicks = totalOk + totalErr;
              const acc = totalClicks > 0 ? (totalOk / totalClicks) : 0;
              // 直接查 PDF 第 11 页各自独立换算表（系数差已体现在两张表中，不再二次相乘！）
              const table = isPath ? SCORE_CONFIG.memoryTables.path : SCORE_CONFIG.memoryTables.instant;
              const finalScore = totalOk === 0 ? 6 : interpolateTable(acc, table);
              const badges = isPath
                ? [`正确率 ${Math.round(acc * 100)}%`, `位置错 ${posErr}次`, `顺序错 ${orderErr}次`]
                : [`正确率 ${Math.round(acc * 100)}%`, `点错 ${posErr}次`];
              settleTagGame({
                tagKey, levelIdx: lvl, score: finalScore,
                metricText: `${Math.round(acc * 100)}% (错${totalErr})`,
                numericVal: Math.round(acc * 1000) - totalErr,
                smallerBetter: false, unitText: '分',
                ruleText: isPath
                  ? '记忆格·路径：采用路径独立换算表（系数1.15已计入表内），分开统计位置错与顺序错'
                  : '记忆格·瞬间：采用瞬间换算表（系数1.00），按总点击正确率计分',
                extraBadges: badges,
                rawRecord: { acc, totalOk, posErr, orderErr }
              });
            } else {
              SoundEngine.roundClear();
              document.getElementById('mgPrompt').textContent = '✓ 本轮完成！进入下一轮';
              addTimeout(runRound, 650);
            }
          }
        } else {
          streakCount = 0;
          SoundEngine.err();
          if (isPath && targets.includes(i)) {
            orderErr++;
            currentMistakes.push(`第 ${round + 1} 轮顺序错：第 ${picked.length + 1} 步提前点了后面步骤的格子`);
          } else {
            posErr++;
            currentMistakes.push(`第 ${round + 1} 轮位置错：点到了未亮过的格子`);
          }
          c.classList.add('error');
          addTimeout(() => c.classList.remove('error'), 240);
        }
      };
      board.appendChild(c);
      cells.push(c);
    }

    if (!isPath) {
      document.getElementById('mgPrompt').innerHTML = `记住亮起的 <span class="hud-badge">${count}</span> 个蓝色格子`;
      targets.forEach(idx => cells[idx].classList.add('lit'));
      addTimeout(() => {
        cells.forEach(c => c.classList.remove('lit'));
        phase = 'recall';
        document.getElementById('mgPrompt').innerHTML = `请点出刚才亮过的 <span class="hud-badge">${count}</span> 格`;
      }, cfg.ms);
    } else {
      document.getElementById('mgPrompt').textContent = `看清轨迹先后顺序 1 → ${count}`;
      let step = 0;
      const showStep = () => {
        cells.forEach(c => { c.classList.remove('lit-path'); c.textContent = ''; });
        if (step < targets.length) {
          SoundEngine.click();
          cells[targets[step]].classList.add('lit-path');
          cells[targets[step]].textContent = step + 1;
          drawTrajectory(targets, step + 1);
          step++;
          addTimeout(showStep, cfg.ms);
        } else {
          svg.innerHTML = '';
          phase = 'recall';
          document.getElementById('mgPrompt').innerHTML = `按顺序点第 <span class="hud-badge">1</span> 步`;
        }
      };
      showStep();
    }
  };

  runRound();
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
    <div class="rule-banner" id="rsBanner">记住这串数字，等下要倒着输入</div>
    <div class="hud-bar">
      <div class="hud-target" id="rsStatus">准备记忆…</div>
      <div style="font-size:13px;font-weight:900;color:#1C7ED6" id="rsRound">第 1/${totalRounds} 轮</div>
    </div>
    <div class="digit-slots" id="rsSlots"></div>
    <div class="numpad" id="rsPad">
      ${[1,2,3,4,5,6,7,8,9,0].map(n => `<button data-n="${n}">${n}</button>`).join('')}
    </div>
  `;

  const pad = document.getElementById('rsPad');
  const slots = document.getElementById('rsSlots');

  const renderBoxes = (arr, isRecall, len) => {
    if (!isRecall) {
      slots.innerHTML = arr.map(d => `<div class="digit-box">${d}</div>`).join('');
    } else {
      slots.innerHTML = Array.from({ length: len }, (_, i) => {
        if (i < arr.length) return `<div class="digit-box filled-slot">${arr[i]}</div>`;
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

    document.getElementById('rsRound').textContent = `第 ${round + 1}/${totalRounds} 轮`;
    document.getElementById('rsStatus').textContent = `记住 ${len} 位数字（稍后从右往左倒输）`;
    SoundEngine.setDucking(true); // 记忆阶段自动压低BGM 50%，消除听觉干扰
    renderBoxes(seq, false, len);
    pad.style.opacity = '0.35';
    pad.style.pointerEvents = 'none';

    onDigitTap = (n) => {
      if (phase !== 'recall') return;
      input.push(n);
      const pos = input.length - 1;
      if (n === expected[pos]) { streakCount++; SoundEngine.ok(streakCount); }
      else { streakCount = 0; SoundEngine.err(); }
      renderBoxes(input, true, len);

      if (input.length >= len) {
        phase = 'done';
        let rErr = 0;
        for (let i = 0; i < len; i++) {
          if (input[i] === expected[i]) totalOk++;
          else { totalErr++; rErr++; }
        }
        if (rErr > 0) currentMistakes.push(`第 ${round + 1} 轮原串 ${seq.join('')}，应倒输 ${expected.join('')}，实输 ${input.join('')}`);
        else SoundEngine.roundClear();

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
      document.getElementById('rsStatus').textContent = '⬅️ 现在请按【倒序】依次点击数字';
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
    <div class="rule-banner" id="cmBanner">翻两张牌，记住位置，配成一对</div>
    <div class="hud-bar">
      <div class="hud-target">配对 <span class="hud-badge" id="cmProg">0/${cfg.pairs}</span> <span style="font-size:12px" id="cmFlip">翻0次</span></div>
      <div class="hud-timer" id="cmTimer">预看中</div>
    </div>
    <div class="flip-board" id="cmBoard" style="grid-template-columns:repeat(${cfg.cols}, 1fr)"></div>
  `;

  const board = document.getElementById('cmBoard');
  const setFace = (c, open) => {
    if (c.matched) { c.el.className = 'flip-card open matched'; c.el.textContent = c.icon; }
    else if (open) { c.el.className = 'flip-card open'; c.el.textContent = c.icon; }
    else { c.el.className = 'flip-card'; c.el.textContent = '✦'; }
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
            isGameInProgress = false;
            const sec = (GameClock.now() - startAt) / 1000;
            const extra = Math.max(0, flips - cfg.pairs);
            const eff = ratio01(1 - extra / (cfg.pairs * 1.6));
            const spd = ratio01((cfg.softSec * 1.2 - sec) / (cfg.softSec * 0.8));
            const rawBase = 32 + eff * 46 + spd * 22;
            const finalScore = finalizeTagScore(tagKey, rawBase, cfg.pairs, flips);
            settleTagGame({
              tagKey, levelIdx: lvl, score: finalScore,
              metricText: `${flips}次 · ${sec.toFixed(1)}s`,
              numericVal: flips, smallerBetter: true, unitText: '次',
              ruleText: `翻牌配对：翻牌次数越少、用时越短得分越高（理想最少 ${cfg.pairs} 次）`,
              extraBadges: [`配对 ${cfg.pairs}对`, `翻错 ${wrongFlips}次`, `用时 ${sec.toFixed(1)}s`],
              rawRecord: { flips, wrongFlips, sec }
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
    loadingPromise = fetch('tujian/cards.json')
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
  const tagKey = `tujian_quiz:${tagId}`;
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const catLabel = TujianStore.catName(tagId);
  const cfgs = [
    { sec: 22, count: 4 },
    { sec: 18, count: 5 },
    { sec: 15, count: 5 },
    { sec: 12, count: 5 },
    { sec: 10, count: 5 },
    { sec: 8,  count: 6 }
  ];
  const cfg = cfgs[lvl];

  stage.innerHTML = `<div class="rule-banner">正在加载「${catLabel}」图鉴卡片…</div>`;

  TujianStore.load().then(allCards => {
    const pool = allCards.filter(c => c.category === catLabel);
    const rng = makeRoundRng(lvl + 7);
    const isPkMode = typeof sessionCtx !== 'undefined' && sessionCtx && sessionCtx.type === 'pk';
    const randFn = isPkMode ? rng : Math.random;

    let roundCards = [];
    if (isPkMode) {
      roundCards = seededShuffle(pool.length >= cfg.count ? pool : allCards, rng).slice(0, cfg.count);
    } else {
      if (!Array.isArray(save.tujianRecentIds)) save.tujianRecentIds = [];
      // 若100张全库剩余未出卡不足本局所需，仅保留最近20张防紧邻复现，开启新一轮100卡洗牌池
      let recentSet = new Set(save.tujianRecentIds);
      const totalUnseen = allCards.filter(c => !recentSet.has(c.id));
      if (totalUnseen.length < cfg.count) {
        save.tujianRecentIds = save.tujianRecentIds.slice(-20);
        recentSet = new Set(save.tujianRecentIds);
      }
      // 优先抽当前分类中未出过的卡；若当前分类20张已全抽完，自动从全库未出过的卡中补齐，确保连续20局0重复！
      const unseenInCat = seededShuffle(pool.filter(c => !recentSet.has(c.id)), randFn);
      if (unseenInCat.length >= cfg.count) {
        roundCards = unseenInCat.slice(0, cfg.count);
      } else {
        const unseenOthers = seededShuffle(allCards.filter(c => c.category !== catLabel && !recentSet.has(c.id)), randFn);
        const oldestFallback = allCards.slice().sort((a, b) => save.tujianRecentIds.indexOf(a.id) - save.tujianRecentIds.indexOf(b.id));
        const merged = [...unseenInCat, ...unseenOthers];
        for (const fb of oldestFallback) {
          if (merged.length >= cfg.count) break;
          if (!merged.some(m => m.id === fb.id)) merged.push(fb);
        }
        roundCards = merged.slice(0, cfg.count);
      }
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
      const options4 = seededShuffle([correctText, ...pickedDistractors], randFn);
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

      stage.innerHTML = `
        <div class="hud-bar">
          <div class="hud-target">看图记忆 <span class="hud-badge">${rIdx + 1}/${roundCards.length}</span></div>
          <div style="font-size:13px;font-weight:900;color:#243447" id="tjSecLeft">软计时 ${cfg.sec}s</div>
        </div>
        <div class="tj-card-box">
          <div class="tj-img-wrap">
            <img src="${card.imgUrl}" alt="${card.title}" />
          </div>
          <div style="padding:8px 11px;text-align:left">
            <div style="font-size:15px;font-weight:900;color:#1A365D">${card.id}. ${card.title}</div>
            <div style="font-size:12px;font-weight:700;color:#475569;margin-top:2px;line-height:1.4">💡 ${card.knowledge}</div>
          </div>
        </div>
        <div class="tj-soft-bar"><div class="tj-soft-fill" id="tjSoftFill" style="width:100%"></div></div>
        <div class="sub-note">记住数量、颜色、位置与状态（时间走完自动翻面，不扣分）</div>
        <button class="btn btn-primary" style="width:100%;max-width:334px;padding:12px;font-size:15px" id="tjReadyBtn">记好了，翻面答题 →</button>
      `;

      const startV = GameClock.now();
      const totalMs = cfg.sec * 1000;
      softIv = GameClock.setInterval(() => {
        const rem = Math.max(0, totalMs - (GameClock.now() - startV));
        const fill = document.getElementById('tjSoftFill');
        const secEl = document.getElementById('tjSecLeft');
        if (fill) fill.style.width = ((rem / totalMs) * 100).toFixed(1) + '%';
        if (secEl) secEl.textContent = `软计时 ${Math.ceil(rem / 1000)}s`;
        if (rem <= 0) {
          stopSoftTimer();
          renderQuestionPhase();
        }
      }, 80);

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
          <span style="font-size:11.5px;font-weight:900;padding:3px 9px;border-radius:99px;background:${isKnow ? '#F5F3FF' : '#EFF6FF'};color:${isKnow ? '#6D28D9' : '#2563EB'}">${isKnow ? '知识题 · 图中可验证' : '细节题 · 四选一'}</span>
        </div>
        <div class="rule-banner" style="font-size:16px;padding:12px">${curQ.stem}</div>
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
          metricText: `答对 ${right}/${roundCards.length} 题`,
          numericVal: right, smallerBetter: false, unitText: '题',
          ruleText: `图鉴问答·${catLabel}：纯凭图细节与可验证知识作答（系数 ×1.05），答对卡片自动收入 100 卡图鉴`,
          extraBadges: [
            `细节题 ${detOk}/${det.length}`,
            `知识题 ${knowOk}/${know.length}`,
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
  const got = new Set(save.tujianCollection || []);
  document.getElementById('colCountTitle').textContent = `📖 我的 100 卡图鉴（已点亮 ${got.size} / ${cards.length}）`;
  const cats = ['全部', '动物', '自然', '生活', '科学', '运动'];
  const tabsEl = document.getElementById('colFilterBar');
  tabsEl.innerHTML = cats.map(c =>
    `<button class="lib-filter-btn ${currentColFilter === c ? 'active' : ''}" onclick="currentColFilter='${c}';renderCollectionGallery(TujianStore.getCardsSync())">${c}</button>`
  ).join('');

  const list = currentColFilter === '全部' ? cards : cards.filter(c => c.category === currentColFilter);
  const grid = document.getElementById('colGrid');
  grid.innerHTML = '';
  list.forEach(card => {
    const unlocked = got.has(card.id);
    const d = document.createElement('div');
    d.className = 'col-item' + (unlocked ? '' : ' locked');
    d.innerHTML = unlocked
      ? `<img src="${card.imgUrl}" loading="lazy" alt="${card.title}"/><div class="col-title">${card.id}.${card.title}</div>`
      : `<div class="col-locked-box">？</div><div class="col-title">${card.id}.${card.title}</div>`;
    if (unlocked) {
      d.onclick = () => {
        SoundEngine.click();
        const zoom = document.getElementById('colCardZoom');
        zoom.style.display = 'block';
        zoom.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <b style="font-size:14px;color:#1A365D">${card.id}. ${card.title}（${card.category}）</b>
            <button class="btn btn-outline" style="padding:3px 10px;font-size:11px" onclick="document.getElementById('colCardZoom').style.display='none'">收起</button>
          </div>
          <img src="${card.imgUrl}" style="width:100%;border-radius:10px;border:1.5px solid #E2CEA2" alt="${card.title}"/>
          <div style="font-size:12px;font-weight:700;color:#243447;margin-top:6px;text-align:left">💡 ${card.knowledge}</div>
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
  const fontSz = cols === 3 ? '28px' : cols === 4 ? '24px' : cols === 5 ? '20px' : '16px';
  const isRev = tagId === 'reverse';

  stage.innerHTML = `
    <div class="rule-banner">${TAG_MAP[tagKey].goalText}</div>
    <div class="hud-bar">
      <div class="hud-target">当前请点 <span class="hud-badge" id="sgNext" style="background:${isRev ? '#D97706' : '#2E7CD6'}">${seq[0]}</span> <span style="font-size:12px" id="sgErr">错 0</span></div>
      <div class="hud-timer" id="sgTimer">0.00s</div>
    </div>
    <div class="board-wrap ${isRev ? 'rev-star-theme' : ''}">
      <div class="grid-board" id="sgBoard" style="grid-template-columns:repeat(${cols}, 1fr)"></div>
      <div class="board-overlay" id="sgOverlay">
        <div style="font-size:16px;font-weight:900;color:#243447">${TAG_MAP[tagKey].fullTitle} · L${lvl + 1}</div>
        <div style="font-size:13px;font-weight:800;color:#475569">${isRev ? `点击开始后先演示倒序方向 ${count} → ${count - 1} → … → 1` : `共 ${seq.length} 步 · 点错不前进只记一次错`}</div>
        <button class="btn btn-primary" style="font-size:16px;padding:11px 30px" id="sgStartBtn">开始挑战</button>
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
      el.style.background = colorMode ? (PALETTE[idx % PALETTE.length] + '24') : '#FFFFFF';
      el.style.color = PALETTE[Number(val) % PALETTE.length];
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

  document.getElementById('sgStartBtn').onclick = () => {
    SoundEngine.countdownStart(1);
    document.getElementById('sgOverlay').style.display = 'none';
    cells.forEach(c => c.classList.remove('hidden-num'));

    if (isRev) {
      // PDF 第9页硬性要求：正反标签先快速演示一遍倒序方向（最大3个数依次闪金光）再开始计时！
      const previewSteps = [0, 1, 2];
      previewSteps.forEach((si, idx) => {
        addTimeout(() => {
          const targetVal = seq[si];
          const cellIdx = boardVals.indexOf(targetVal);
          if (cellIdx >= 0 && cells[cellIdx]) {
            cells[cellIdx].style.boxShadow = '0 0 0 4px #F59F00';
            SoundEngine.click();
            addTimeout(() => { if (cells[cellIdx]) cells[cellIdx].style.boxShadow = ''; }, 240);
          }
        }, idx * 250);
      });
      addTimeout(launchPlayClock, 800);
    } else {
      launchPlayClock();
    }
  };
}

// ---------------------------------------------------------------------
// 框架 14：规则变脸 (rule_shift:main)
// 严格落实 PDF 第 9 页无歧义错误提示：“这张不对。当前不是按XX，换个维度试试”
// ---------------------------------------------------------------------
function runRuleShift(stage, levelIdx) {
  const tagKey = 'rule_shift:main';
  const lvl = Math.max(0, Math.min(5, levelIdx));
  const COLORS = [
    { id: 'red', name: '颜色', hex: '#E5484D' },
    { id: 'blue', name: '颜色', hex: '#1C7ED6' },
    { id: 'green', name: '颜色', hex: '#16A34A' },
    { id: 'amber', name: '颜色', hex: '#EA580C' }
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
    <div class="rule-banner" id="rsMsg">${cfg.explicitFirst ? '开局已知规则：当前按【颜色】配对（连对后会悄悄变规则）' : '第1轮起：当前先按【颜色】配对，之后规则会悄悄变'}</div>
    <div class="hud-bar">
      <div class="hud-target">题号 <span class="hud-badge" id="rsIdx">1/${cfg.total}</span></div>
      <div style="font-size:13px;font-weight:900;color:#0F172A" id="rsShiftTxt">规则切换 0 次</div>
    </div>
    <div class="wcst-target" id="rsTargetBox">
      <span class="wcst-target-tag">📌 参照目标牌</span>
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
              msgEl.classList.remove('shift-pulse');
              void msgEl.offsetWidth;
              msgEl.classList.add('shift-pulse');
              msgEl.textContent = cfg.explicitFirst && lvl === 0
                ? `🔀 规则变了！现在改为按【${DIM_CN[curRule]}】配对`
                : '🔀 规则刚刚悄悄变了！请试探新的配对维度';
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
