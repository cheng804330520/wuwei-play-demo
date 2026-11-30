// =====================================================================
// P1-3 统一三步动态引导引擎（覆盖第1轮全部 14 框架 × 26 标签）
// 第1步：一句话目标（严格照 PDF 第 9 页表，#243447 深色大字）
// 第2步：5~6秒循环真实组件动态手指演示（首次必看一轮，问号重看可随时跳过，不计对局/测评耗时）
// 第3步：1道不计分最低档示例真题（答错不罚并高亮提示，答对解锁「开始挑战」）
// =====================================================================

const GuideSystem = (() => {
  let demoLoopTimer = null;
  let demoSubTimers = [];
  let unlockTimer = null;
  let onGuideFinishCb = null;
  let activeTagKey = null;
  let isReplayMode = false;

  function addDemoTimer(fn, ms) {
    const id = window.setTimeout(fn, ms);
    demoSubTimers.push(id);
    return id;
  }

  function clearDemoTimers() {
    if (demoLoopTimer) { window.clearInterval(demoLoopTimer); demoLoopTimer = null; }
    if (unlockTimer) { window.clearTimeout(unlockTimer); unlockTimer = null; }
    demoSubTimers.forEach(id => window.clearTimeout(id));
    demoSubTimers = [];
  }

  function shouldShowFirstTime(tagKey) {
    const rec = ensureTagSave(tagKey);
    return !rec.guideDone;
  }

  function open(tagKey, { replay = false, onFinish = null } = {}) {
    clearDemoTimers();
    GameClock.pause('guide');
    activeTagKey = tagKey;
    isReplayMode = replay;
    onGuideFinishCb = onFinish;

    const meta = TAG_MAP[tagKey];
    const modal = document.getElementById('modalGuide');
    document.getElementById('guideTagBadge').textContent = `${meta.icon} ${meta.fullTitle}`;
    // 第1步：一句话目标（严格逐字对齐 PDF 第 9 页）
    document.getElementById('guideGoalSentence').textContent = meta.goalText;

    // 初始展示第2步动态演示区，隐藏第3步试手区
    document.getElementById('guideDemoSection').style.display = 'flex';
    document.getElementById('guidePracticeSection').style.display = 'none';

    const stepBtn = document.getElementById('guideToPracticeBtn');
    const skipReplayBtn = document.getElementById('guideReplayCloseBtn');

    if (replay) {
      stepBtn.disabled = false;
      stepBtn.textContent = '去试做 1 道示例题 →';
      skipReplayBtn.style.display = 'inline-block';
    } else {
      skipReplayBtn.style.display = 'none';
      stepBtn.disabled = true;
      let left = 3;
      stepBtn.textContent = `请先看一遍示范 (${left}s)…`;
      const tickUnlock = () => {
        left--;
        if (left > 0) {
          stepBtn.textContent = `请先看一遍示范 (${left}s)…`;
          unlockTimer = window.setTimeout(tickUnlock, 920);
        } else {
          stepBtn.disabled = false;
          stepBtn.textContent = '看懂示范，试做 1 道示例题 →';
        }
      };
      unlockTimer = window.setTimeout(tickUnlock, 920);
    }

    startDemoAnimation(tagKey);
    modal.classList.add('show');
  }

  function moveHand(hand, xPct, yPct, tapAfterMs = 460, onTap = null) {
    if (!hand) return;
    hand.style.left = xPct + '%';
    hand.style.top = yPct + '%';
    if (tapAfterMs >= 0) {
      addDemoTimer(() => {
        hand.classList.add('tapping');
        addDemoTimer(() => hand.classList.remove('tapping'), 180);
        if (onTap) onTap();
      }, tapAfterMs);
    }
  }

  // 第2步：真实微缩组件循环动态手指演示
  function startDemoAnimation(tagKey) {
    const box = document.getElementById('guideDemoStage');
    const meta = TAG_MAP[tagKey];

    const runCycle = () => {
      demoSubTimers.forEach(id => window.clearTimeout(id));
      demoSubTimers = [];
      if (!box) return;

      const [fwId, tId] = tagKey.split(':');
      box.innerHTML = `<div class="demo-hand" id="gDemoHand" style="left:78%;top:76%">👆</div>`;
      const hand = () => document.getElementById('gDemoHand');

      if (fwId === 'seq_grid') {
        const items = tId === 'schulte' ? ['1', '3', '2', '4']
          : tId === 'alt' ? ['1', 'B', '2', 'A']
          : ['4', '2', '3', '1'];
        const orderIdx = tId === 'schulte' ? [0, 2, 1] : tId === 'alt' ? [0, 3, 2] : [0, 2, 1];
        const bgStyle = tId === 'reverse' ? 'background:#0F172A;padding:5px;border-radius:10px;border:2px solid #F59F00;' : '';
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:800;color:#243447">${tId === 'reverse' ? '倒序方向：4 → 3 → 2 → 1' : (tId === 'alt' ? '数字字母交替：1 → A → 2 → B' : '从小到大：1 → 2 → 3 → 4')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;width:108px;height:102px;${bgStyle}">
            ${items.map((v, i) => `<div id="gdCell${i}" class="grid-cell" style="font-size:19px;${tId==='reverse'?'background:#1E293B;color:#FDE68A;border-color:#475569':(isNaN(Number(v))?'color:#7950F2':'color:#1C7ED6')}">${v}</div>`).join('')}
          </div>
        `);
        const coords = [[41, 44], [59, 44], [41, 74], [59, 74]];
        orderIdx.forEach((ci, step) => {
          addDemoTimer(() => {
            moveHand(hand(), coords[ci][0], coords[ci][1], 420, () => {
              const el = document.getElementById(`gdCell${ci}`);
              if (el) el.classList.add('done');
            });
          }, 300 + step * 1150);
        });
      } else if (fwId === 'memory_grid') {
        const isPath = tId === 'path';
        if (!isPath) {
          box.insertAdjacentHTML('afterbegin', `
            <div id="gdMemTip" style="font-size:12px;font-weight:800;color:#0F172A">🐹 先看哪几个洞口探出小地鼠</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;width:108px;height:98px">
              <div id="gdM0" class="grid-cell" style="background:#DCFCE7;font-size:20px">🐹</div>
              <div id="gdM1" class="grid-cell" style="background:#DCFCE7"></div>
              <div id="gdM2" class="grid-cell" style="background:#DCFCE7"></div>
              <div id="gdM3" class="grid-cell" style="background:#DCFCE7;font-size:20px">🐹</div>
            </div>
          `);
          addDemoTimer(() => {
            ['gdM0', 'gdM3'].forEach(k => { const el = document.getElementById(k); if (el) el.textContent = ''; });
            const t = document.getElementById('gdMemTip'); if (t) t.textContent = '缩回洞后把它们全揪出来！';
            moveHand(hand(), 41, 45, 380, () => { const e = document.getElementById('gdM0'); if (e) { e.classList.add('done'); e.textContent = '🐹'; } });
          }, 1200);
          addDemoTimer(() => {
            moveHand(hand(), 59, 75, 380, () => { const e = document.getElementById('gdM3'); if (e) { e.classList.add('done'); e.textContent = '🐹'; } });
          }, 2300);
        } else {
          // 警察抓小偷（无连线、无数字，复刻视频追逃）
          box.insertAdjacentHTML('afterbegin', `
            <div id="gdMemTip" style="font-size:12px;font-weight:800;color:#0F172A">🦹 盯紧小偷从「开始」跑到「结束」</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;width:112px;height:100px;background:#fff;padding:4px;border-radius:10px">
              <div id="gdP0" class="chase-cell" style="font-size:11px"></div>
              <div id="gdP1" class="chase-cell" style="font-size:11px"></div>
              <div id="gdP2" class="chase-cell thief-lit" style="font-size:11px">开始🦹</div>
              <div id="gdP3" class="chase-cell" style="font-size:11px"></div>
            </div>
          `);
          addDemoTimer(() => {
            const p2 = document.getElementById('gdP2'), p0 = document.getElementById('gdP0');
            if (p2) p2.textContent = '开始';
            if (p0) { p0.classList.add('thief-lit'); p0.textContent = '🦹'; }
          }, 550);
          addDemoTimer(() => {
            const p0 = document.getElementById('gdP0'), p1 = document.getElementById('gdP1');
            if (p0) p0.textContent = '';
            if (p1) { p1.classList.add('thief-lit'); p1.textContent = '结束🦹'; }
          }, 1100);
          addDemoTimer(() => {
            ['gdP2', 'gdP0', 'gdP1'].forEach(k => document.getElementById(k)?.classList.remove('thief-lit'));
            const p1 = document.getElementById('gdP1'); if (p1) p1.textContent = '结束';
            const t = document.getElementById('gdMemTip'); if (t) t.textContent = '👮 痕迹消失！警察沿原路追过去';
            moveHand(hand(), 41, 44, 340, () => {
              document.getElementById('gdP2')?.classList.add('police-step');
              const p0 = document.getElementById('gdP0'); if (p0) { p0.classList.add('police-step'); p0.textContent = '👮'; }
            });
          }, 1750);
          addDemoTimer(() => {
            moveHand(hand(), 59, 44, 340, () => {
              ['gdP2', 'gdP0', 'gdP1'].forEach(k => document.getElementById(k)?.classList.add('route-complete'));
              const p1 = document.getElementById('gdP1'); if (p1) p1.textContent = '抓获✓';
            });
          }, 2700);
        }
      } else if (fwId === 'disc_tap') {
        const isHold = tId === 'hold_back';
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdDiscTip" style="font-size:12px;font-weight:800;color:#0F172A">${isHold ? '💣 红炸弹收手别碰 · 🎁 绿空投马上抢' : '🌌 流星变绿前别按，变绿瞬间抓拍'}</div>
          <div id="gdDisc" style="width:92px;height:92px;border-radius:50%;background:#1E3A5F;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900">静候…</div>
        `);
        if (isHold) {
          addDemoTimer(() => {
            const d = document.getElementById('gdDisc');
            if (d) { d.style.background = '#E11D48'; d.style.borderRadius = '20px'; d.textContent = '💣 别碰'; }
            moveHand(hand(), 66, 56, -1);
            const t = document.getElementById('gdDiscTip'); if (t) t.textContent = '✋ 炸弹出现，立刻收手！';
          }, 800);
          addDemoTimer(() => {
            const d = document.getElementById('gdDisc');
            if (d) { d.style.background = '#10B981'; d.style.borderRadius = '50%'; d.textContent = '🎁 抢！'; }
            const t = document.getElementById('gdDiscTip'); if (t) t.textContent = '✓ 绿空投出现，马上点击！';
            moveHand(hand(), 50, 58, 380, () => { const d2 = document.getElementById('gdDisc'); if (d2) d2.textContent = '✓ 抢到'; });
          }, 2350);
        } else {
          addDemoTimer(() => {
            const d = document.getElementById('gdDisc');
            if (d) { d.style.background = '#10B981'; d.textContent = '🌠 抓拍'; }
            moveHand(hand(), 50, 58, 360, () => { const d2 = document.getElementById('gdDisc'); if (d2) d2.textContent = '186ms ✓'; });
          }, 1450);
        }
      } else if (fwId === 'binary_judge') {
        if (tId === 'compare') {
          box.insertAdjacentHTML('afterbegin', `
            <div style="font-size:12px;font-weight:800;color:#243447">直接点数值更大的那张卡（不是勾叉）</div>
            <div style="display:flex;gap:12px">
              <div id="gdCmpL" class="choice-btn" style="padding:14px 20px;font-size:22px">37</div>
              <div id="gdCmpR" class="choice-btn" style="padding:14px 20px;font-size:22px">62</div>
            </div>
          `);
          addDemoTimer(() => moveHand(hand(), 63, 58, 450, () => document.getElementById('gdCmpR')?.classList.add('fb-ok')), 900);
        } else if (tId === 'stroop') {
          box.insertAdjacentHTML('afterbegin', `
            <div style="font-size:38px;font-weight:900;color:#1C7ED6">红</div>
            <div style="display:flex;gap:12px">
              <div id="gdStL" class="choice-btn" style="padding:10px 18px;background:#E5484D;color:#fff;border-color:#B91C1C">红色</div>
              <div id="gdStR" class="choice-btn" style="padding:10px 18px;background:#1C7ED6;color:#fff;border-color:#184E8C">蓝色</div>
            </div>
          `);
          addDemoTimer(() => moveHand(hand(), 64, 68, 450, () => {
            const b = document.getElementById('gdStR');
            if (b) b.textContent = '蓝色 ✓';
          }), 950);
        } else if (tId === 'odd_even') {
          box.insertAdjacentHTML('afterbegin', `
            <div id="gdOeBanner" style="background:#2563EB;color:#fff;padding:3px 12px;border-radius:99px;font-size:12px;font-weight:900">🔵 当前提问：它是【奇数】吗？</div>
            <div id="gdOeNum" style="font-size:30px;font-weight:900;color:#0F172A">17</div>
            <div style="display:flex;gap:12px">
              <div id="gdOeL" class="choice-btn btn-neg-idle" style="padding:8px 18px;font-size:15px">✕ 否</div>
              <div id="gdOeR" class="choice-btn btn-pos-idle" style="padding:8px 18px;font-size:15px">✓ 是</div>
            </div>
          `);
          addDemoTimer(() => moveHand(hand(), 63, 74, 380, () => document.getElementById('gdOeR')?.classList.add('fb-ok')), 650);
          addDemoTimer(() => {
            document.getElementById('gdOeR')?.classList.remove('fb-ok');
            const bn = document.getElementById('gdOeBanner');
            const nm = document.getElementById('gdOeNum');
            if (bn) { bn.style.background = '#EA580C'; bn.textContent = '🟠 规则已换：它是【偶数】吗？'; bn.classList.add('rule-flip-anim'); }
            if (nm) nm.textContent = '19';
            moveHand(hand(), 37, 74, 420, () => document.getElementById('gdOeL')?.classList.add('fb-ok'));
          }, 1900);
        } else {
          box.insertAdjacentHTML('afterbegin', `
            <div style="font-size:26px;font-weight:900;color:#0F172A">6 × 7 = 42 <span style="font-size:12px;color:#F59E0B">⏱2.4s</span></div>
            <div style="display:flex;gap:12px">
              <div class="choice-btn btn-neg-idle" style="padding:9px 18px;font-size:15px">✕ 错</div>
              <div id="gdMathOk" class="choice-btn btn-pos-idle" style="padding:9px 18px;font-size:15px">✓ 对</div>
            </div>
          `);
          addDemoTimer(() => moveHand(hand(), 63, 66, 450, () => document.getElementById('gdMathOk')?.classList.add('fb-ok')), 900);
        }
      } else if (fwId === 'shell_game') {
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdShTxt" style="font-size:12px;font-weight:800;color:#243447">盯紧藏着红骰子的杯子（可重看一次洗牌）</div>
          <div style="display:flex;gap:18px;align-items:center;margin-top:4px">
            <div id="gdCup0" style="font-size:32px;transition:transform 0.35s">🥤</div>
            <div id="gdCup1" style="font-size:32px;transition:transform 0.35s">🎲</div>
            <div id="gdCup2" style="font-size:32px;transition:transform 0.35s">🥤</div>
          </div>
          <div id="gdReplayChip" style="font-size:11px;padding:3px 9px;border-radius:99px;background:#EEF6FF;border:1px solid #90C2F9;color:#184E8C;font-weight:800">🔄 重看一次洗牌</div>
        `);
        addDemoTimer(() => {
          const c1 = document.getElementById('gdCup1'), c2 = document.getElementById('gdCup2');
          if (c1) c1.textContent = '🥤';
          if (c1 && c2) { c1.style.transform = 'translateX(50px)'; c2.style.transform = 'translateX(-50px)'; }
        }, 1000);
        addDemoTimer(() => {
          moveHand(hand(), 50, 80, 360, () => {
            const t = document.getElementById('gdShTxt'); if (t) t.textContent = '没看清？可点一次重看，再指出骰子杯！';
          });
        }, 1900);
        addDemoTimer(() => {
          moveHand(hand(), 67, 50, 420, () => {
            const c1 = document.getElementById('gdCup1'); if (c1) c1.textContent = '🎲✓';
          });
        }, 3100);
      } else if (fwId === 'reverse_span') {
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdRsTip" style="font-size:12px;font-weight:900;color:#243447">记忆阶段就按倒序记：看到 3 8 5 → 等下输 5 8 3</div>
          <div id="gdRsSeq" style="font-size:28px;font-weight:900;letter-spacing:6px;color:#1C7ED6">3 8 5</div>
          <div style="display:flex;gap:8px">
            <div id="gdKey5" class="choice-btn" style="min-height:36px;padding:4px 12px;font-size:15px">5</div>
            <div id="gdKey8" class="choice-btn" style="min-height:36px;padding:4px 12px;font-size:15px">8</div>
            <div id="gdKey3" class="choice-btn" style="min-height:36px;padding:4px 12px;font-size:15px">3</div>
          </div>
        `);
        addDemoTimer(() => {
          const s = document.getElementById('gdRsSeq'); if (s) s.textContent = '_ _ _';
          moveHand(hand(), 34, 74, 340, () => { const s2 = document.getElementById('gdRsSeq'); if (s2) s2.textContent = '5 _ _'; document.getElementById('gdKey5')?.classList.add('fb-ok'); });
        }, 1300);
        addDemoTimer(() => {
          moveHand(hand(), 50, 74, 340, () => { const s2 = document.getElementById('gdRsSeq'); if (s2) s2.textContent = '5 8 _'; document.getElementById('gdKey8')?.classList.add('fb-ok'); });
        }, 2200);
        addDemoTimer(() => {
          moveHand(hand(), 66, 74, 340, () => { const s2 = document.getElementById('gdRsSeq'); if (s2) s2.textContent = '5 8 3 ✓'; document.getElementById('gdKey3')?.classList.add('fb-ok'); });
        }, 3100);
      } else if (fwId === 'rule_shift') {
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdWcstTip" style="font-size:12px;font-weight:900;color:#243447">示例轮明示：当前按【颜色】配对（规则之后会悄悄变）</div>
          <div style="padding:4px 12px;border:2px solid #2E7CD6;border-radius:10px;font-size:20px">🔴 目标牌</div>
          <div style="display:flex;gap:12px">
            <div id="gdWcstA" class="choice-btn" style="min-height:42px;padding:6px 14px;font-size:18px">🟥 红方</div>
            <div id="gdWcstB" class="choice-btn" style="min-height:42px;padding:6px 14px;font-size:18px">🔵 蓝圆</div>
          </div>
        `);
        addDemoTimer(() => moveHand(hand(), 37, 72, 420, () => document.getElementById('gdWcstA')?.classList.add('fb-ok')), 1100);
      } else if (fwId === 'reverse_cmd') {
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:900;color:#243447">箭头指左 ⬅️ → 你往右滑或点右 ➡️</div>
          <div style="font-size:36px">⬅️</div>
          <div style="display:flex;gap:12px">
            <div class="choice-btn" style="min-height:40px;padding:6px 14px;font-size:15px">⬅️ 左</div>
            <div id="gdRevRight" class="choice-btn" style="min-height:40px;padding:6px 14px;font-size:15px">➡️ 右</div>
          </div>
        `);
        addDemoTimer(() => moveHand(hand(), 62, 74, 430, () => document.getElementById('gdRevRight')?.classList.add('fb-ok')), 950);
      } else if (fwId === 'quick_sort') {
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdDropItem" style="font-size:22px;font-weight:900;transition:transform 0.45s">🍎 苹果</div>
          <div style="display:flex;gap:14px;margin-top:12px">
            <div id="gdBskL" class="choice-btn" style="min-height:42px;padding:6px 14px;font-size:14px;background:#2E7CD6;color:#fff">🍎 水果左筐</div>
            <div class="choice-btn" style="min-height:42px;padding:6px 14px;font-size:14px;background:#EA8C00;color:#fff">🥦 蔬菜右筐</div>
          </div>
        `);
        addDemoTimer(() => {
          moveHand(hand(), 35, 68, 420, () => {
            const it = document.getElementById('gdDropItem');
            if (it) it.style.transform = 'translate(-52px, 28px) scale(0.8)';
            document.getElementById('gdBskL')?.classList.add('fb-ok');
          });
        }, 950);
      } else if (fwId === 'symbol_scan') {
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:900;color:#243447">目标：把所有的 ⭐ 都点掉（不止一个！）</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:132px;height:68px">
            <div id="gdSc0" class="grid-cell" style="font-size:20px">⭐</div>
            <div class="grid-cell" style="font-size:20px">🌙</div>
            <div id="gdSc2" class="grid-cell" style="font-size:20px">⭐</div>
          </div>
        `);
        addDemoTimer(() => moveHand(hand(), 34, 60, 380, () => document.getElementById('gdSc0')?.classList.add('done')), 800);
        addDemoTimer(() => moveHand(hand(), 66, 60, 380, () => document.getElementById('gdSc2')?.classList.add('done')), 2050);
      } else if (fwId === 'pin_needle') {
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:900;color:#243447">对准转盘空隙发射，碰针即失败</div>
          <div id="gdPinWheel" style="width:62px;height:62px;border-radius:50%;background:#2E7CD6;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;box-shadow:0 18px 0 -26px #E5484D">1</div>
          <div id="gdPinShot" style="width:14px;height:14px;border-radius:50%;background:#22B573;transition:transform 0.25s"></div>
        `);
        addDemoTimer(() => {
          moveHand(hand(), 50, 74, 380, () => {
            const p = document.getElementById('gdPinShot'); if (p) p.style.transform = 'translateY(-18px)';
            const w = document.getElementById('gdPinWheel'); if (w) { w.style.background = '#22B573'; w.textContent = '✓'; }
          });
        }, 1100);
      } else if (fwId === 'card_match') {
        const demoFaces = ['🍎', '🚀', '⭐', '🍎', '⭐', '🚀'];
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:900;color:#0F172A">至少 3 对 6 张牌：先预看记住位置，再翻两张配对</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:150px">
            ${demoFaces.map((ic, idx) => `<div id="gdCm${idx}" class="flip-card open" style="height:40px;font-size:18px">${ic}</div>`).join('')}
          </div>
        `);
        addDemoTimer(() => {
          demoFaces.forEach((_, idx) => { const e = document.getElementById(`gdCm${idx}`); if (e) { e.classList.remove('open'); e.textContent = '✦'; } });
        }, 850);
        addDemoTimer(() => moveHand(hand(), 36, 48, 320, () => { const e = document.getElementById('gdCm0'); if (e) { e.classList.add('open'); e.textContent = '🍎'; } }), 1350);
        addDemoTimer(() => moveHand(hand(), 36, 76, 320, () => {
          ['gdCm0', 'gdCm3'].forEach(k => { const e = document.getElementById(k); if (e) { e.classList.add('open', 'matched'); e.textContent = '🍎'; } });
        }), 2250);
      } else if (fwId === 'tujian_quiz') {
        box.insertAdjacentHTML('afterbegin', `
          <div id="gdTjCard" style="background:#FFFFFF;border-radius:14px;padding:8px 14px;width:248px;text-align:center;box-shadow:0 4px 12px rgba(15,23,42,0.06)">
            <div style="font-size:24px">🐒 🍌🍌 🌸</div>
            <div style="font-size:12px;font-weight:800;color:#0F172A">先看图记细节（软计时不扣分）</div>
          </div>
        `);
        addDemoTimer(() => {
          const c = document.getElementById('gdTjCard');
          if (c) {
            c.innerHTML = `
              <div style="font-size:12.5px;font-weight:900;color:#0F172A;margin-bottom:6px">刚才图里有几根香蕉？</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <span class="choice-btn" style="min-height:30px;padding:3px 8px;font-size:12px">A. 1根</span>
                <span id="gdTjRight" class="choice-btn" style="min-height:30px;padding:3px 8px;font-size:12px">B. 2根</span>
                <span class="choice-btn" style="min-height:30px;padding:3px 8px;font-size:12px">C. 3根</span>
                <span class="choice-btn" style="min-height:30px;padding:3px 8px;font-size:12px">D. 4根</span>
              </div>
            `;
          }
          moveHand(hand(), 62, 56, 380, () => document.getElementById('gdTjRight')?.classList.add('fb-ok'));
        }, 1500);
      } else {
        // find_diff 五标签
        const oddSample = tId === 'text' ? ['己', '已'] : tId === 'emoji' ? ['😀', '😃'] : ['●', '◆'];
        box.insertAdjacentHTML('afterbegin', `
          <div style="font-size:12px;font-weight:900;color:#243447">找出唯一不同的那一项（点错会计次提醒）</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:132px;height:68px">
            <div class="grid-cell" style="font-size:22px;color:#1C7ED6">${oddSample[0]}</div>
            <div id="gdFdOdd" class="grid-cell" style="font-size:22px;color:${tId==='color'?'#54A0FF':'#1C7ED6'}">${tId==='color'?'●':oddSample[1]}</div>
            <div class="grid-cell" style="font-size:22px;color:#1C7ED6">${oddSample[0]}</div>
          </div>
        `);
        addDemoTimer(() => moveHand(hand(), 50, 62, 420, () => document.getElementById('gdFdOdd')?.classList.add('done')), 950);
      }
    };

    runCycle();
    demoLoopTimer = window.setInterval(runCycle, 3900);
  }

  // 进入第3步：一道不计分的最低档互动示例真题
  function enterPracticeStep() {
    SoundEngine.click();
    clearDemoTimers();
    document.getElementById('guideDemoSection').style.display = 'none';
    const pracSec = document.getElementById('guidePracticeSection');
    pracSec.style.display = 'flex';
    const startBtn = document.getElementById('guideStartChallengeBtn');
    startBtn.disabled = true;
    startBtn.textContent = '请先答对上方示例题';
    renderPracticeTrial(activeTagKey);
  }

  function unlockChallengeBtn(msg = '✓ 答对了！点下方按钮正式开始') {
    SoundEngine.roundClear();
    const rec = ensureTagSave(activeTagKey);
    rec.guideDone = true;
    persistSave();
    const hint = document.getElementById('guidePracticeHint');
    if (hint) { hint.style.color = '#15803D'; hint.textContent = msg; }
    const startBtn = document.getElementById('guideStartChallengeBtn');
    startBtn.disabled = false;
    startBtn.textContent = isReplayMode ? '✓ 继续对局' : '✓ 开始挑战 →';
  }

  function markPracticeWrong(rightEl, tip = '答错不扣分，请点绿框高亮的正确项再试一次') {
    SoundEngine.err();
    const hint = document.getElementById('guidePracticeHint');
    if (hint) { hint.style.color = '#B91C1C'; hint.textContent = tip; }
    if (rightEl) rightEl.classList.add('fb-correct-outline');
  }

  function renderPracticeTrial(tagKey) {
    const mount = document.getElementById('guidePracticeMount');
    const hint = document.getElementById('guidePracticeHint');
    hint.style.color = '#243447';
    hint.textContent = '试手题（不计分）：答对即可开始挑战';
    const [fwId, tId] = tagKey.split(':');

    if (fwId === 'seq_grid') {
      const seq = tId === 'schulte' ? ['1', '2', '3', '4']
        : tId === 'alt' ? ['1', 'A', '2', 'B']
        : ['4', '3', '2', '1'];
      const display = [seq[2], seq[0], seq[3], seq[1]];
      let step = 0;
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">请依次点：${seq.join(' → ')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:128px;height:120px">
          ${display.map((v, i) => `<button id="gpCell${i}" class="choice-btn" style="min-height:52px;font-size:20px">${v}</button>`).join('')}
        </div>
      `;
      display.forEach((v, i) => {
        document.getElementById(`gpCell${i}`).onclick = (e) => {
          if (step >= seq.length) return;
          if (v === seq[step]) {
            SoundEngine.ok(step + 1);
            e.currentTarget.classList.remove('fb-correct-outline');
            e.currentTarget.classList.add('fb-ok');
            step++;
            if (step >= seq.length) unlockChallengeBtn();
          } else {
            const rightIdx = display.indexOf(seq[step]);
            markPracticeWrong(document.getElementById(`gpCell${rightIdx}`), `现在应点「${seq[step]}」，看绿框提示`);
          }
        };
      });
    } else if (fwId === 'memory_grid') {
      const isPath = tId === 'path';
      if (!isPath) {
        const targets = [1, 2];
        let picked = [], recall = false;
        mount.innerHTML = `
          <div id="gpMemLabel" style="font-size:13px;font-weight:900;color:#0F172A">🐹 记住探头的 2 只小地鼠…</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:128px;height:118px">
            ${[0,1,2,3].map(i => `<button id="gpM${i}" class="choice-btn" style="min-height:52px;font-size:20px;background:#DCFCE7"></button>`).join('')}
          </div>
        `;
        targets.forEach(idx => { const b = document.getElementById(`gpM${idx}`); if (b) b.textContent = '🐹'; });
        addDemoTimer(() => {
          targets.forEach(idx => { const b = document.getElementById(`gpM${idx}`); if (b) b.textContent = ''; });
          recall = true;
          const lb = document.getElementById('gpMemLabel'); if (lb) lb.textContent = '请把刚才探头的 2 只小地鼠揪出来！';
        }, 1100);
        [0,1,2,3].forEach(i => {
          document.getElementById(`gpM${i}`).onclick = (e) => {
            if (!recall || picked.includes(i)) return;
            if (targets.includes(i)) {
              picked.push(i);
              SoundEngine.gopherPop(true);
              e.currentTarget.classList.remove('fb-correct-outline');
              e.currentTarget.classList.add('fb-ok');
              e.currentTarget.textContent = '🐹';
              if (picked.length >= targets.length) unlockChallengeBtn();
            } else {
              const need = targets.find(t => !picked.includes(t));
              markPracticeWrong(document.getElementById(`gpM${need}`));
            }
          };
        });
      } else {
        // 警察抓小偷试手题：小偷从左下[开始](2) -> 左上(0) -> 右上[结束](1)
        const targets = [2, 0, 1];
        let picked = [], recall = false;
        mount.innerHTML = `
          <div id="gpMemLabel" style="font-size:12.5px;font-weight:900;color:#0F172A">🦹 盯紧小偷逃跑路线…</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;width:136px;height:122px;background:#fff;padding:5px;border-radius:12px">
            ${[0,1,2,3].map(i => `<div id="gpM${i}" class="chase-cell" style="font-size:12px">${i === 2 ? '开始' : ''}</div>`).join('')}
          </div>
        `;
        const c2 = document.getElementById('gpM2'), c0 = document.getElementById('gpM0'), c1 = document.getElementById('gpM1');
        if (c2) { c2.classList.add('thief-lit'); c2.textContent = '开始🦹'; }
        addDemoTimer(() => {
          if (c2) c2.textContent = '开始';
          if (c0) { c0.classList.add('thief-lit'); c0.textContent = '🦹'; }
          SoundEngine.stepRun(0);
        }, 480);
        addDemoTimer(() => {
          if (c0) c0.textContent = '';
          if (c1) { c1.classList.add('thief-lit'); c1.textContent = '结束🦹'; }
          SoundEngine.stepRun(1);
        }, 960);
        addDemoTimer(() => {
          [c2, c0, c1].forEach(el => el?.classList.remove('thief-lit'));
          if (c1) c1.textContent = '结束';
          recall = true;
          const lb = document.getElementById('gpMemLabel');
          if (lb) lb.textContent = '👮 从「开始」沿刚才路线点到「结束」！';
        }, 1500);

        [0,1,2,3].forEach(i => {
          document.getElementById(`gpM${i}`).onclick = (e) => {
            if (!recall || picked.includes(i)) return;
            let matched = null;
            if (picked.length === 0 && i === targets[0]) matched = [targets[0]];
            else if (picked.length === 0 && i === targets[1]) matched = [targets[0], targets[1]];
            else if (targets[picked.length] === i) matched = [i];

            if (matched) {
              matched.forEach(m => {
                picked.push(m);
                document.getElementById(`gpM${m}`)?.classList.add('police-step');
              });
              SoundEngine.policeStep(picked.length - 1);
              e.currentTarget.classList.remove('fb-correct-outline');
              if (picked.length >= targets.length) {
                targets.forEach(m => document.getElementById(`gpM${m}`)?.classList.add('route-complete'));
                unlockChallengeBtn('👮 咔嚓！抓捕成功！点下方正式出警');
              }
            } else {
              const need = picked.length === 0 ? targets[0] : targets[picked.length];
              markPracticeWrong(document.getElementById(`gpM${need}`), '走偏啦！请按小偷刚才走过的路线追捕');
            }
          };
        });
      }
    } else if (fwId === 'disc_tap') {
      const isHold = tId === 'hold_back';
      let st = 'wait';
      mount.innerHTML = `
        <div id="gpRtBtn" class="reaction-pad" style="width:118px;height:118px;font-size:16px;font-weight:900">等待信号…</div>
      `;
      const pad = document.getElementById('gpRtBtn');
      const arm = () => {
        st = 'wait';
        pad.className = 'reaction-pad';
        pad.textContent = isHold ? '等空投…' : '候流星…';
        if (isHold) {
          addDemoTimer(() => {
            st = 'nogo';
            pad.className = 'reaction-pad nogo-red';
            pad.textContent = '💣 别碰！';
            SoundEngine.holdStopTone();
            addDemoTimer(() => {
              if (st === 'nogo') {
                st = 'go';
                pad.className = 'reaction-pad go-green';
                pad.textContent = '🎁 抢空投！';
              }
            }, 950);
          }, 700);
        } else {
          addDemoTimer(() => {
            st = 'go';
            pad.className = 'reaction-pad go-green';
            pad.textContent = '🌠 抓拍！';
          }, 900);
        }
      };
      arm();
      pad.onclick = () => {
        if (st === 'go') {
          st = 'done';
          pad.textContent = '✓ 成功';
          unlockChallengeBtn();
        } else if (st !== 'done') {
          clearDemoTimers();
          markPracticeWrong(null, st === 'nogo' ? '红炸弹千万别碰！重新发一次空投' : '流星还没出现！重新观星一次');
          addDemoTimer(arm, 800);
        }
      };
    } else if (fwId === 'binary_judge') {
      if (tId === 'compare') {
        mount.innerHTML = `
          <div style="font-size:13px;font-weight:900;color:#243447">点更大的那个数</div>
          <div style="display:flex;gap:12px">
            <button id="gpL" class="choice-btn" style="padding:12px 24px;font-size:22px">49</button>
            <button id="gpR" class="choice-btn" style="padding:12px 24px;font-size:22px">53</button>
          </div>
        `;
        document.getElementById('gpL').onclick = () => markPracticeWrong(document.getElementById('gpR'), '53 比 49 大，请点右边的 53');
        document.getElementById('gpR').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
      } else if (tId === 'stroop') {
        mount.innerHTML = `
          <div style="font-size:38px;font-weight:900;color:#1A9E4B">蓝</div>
          <div style="display:flex;gap:12px">
            <button id="gpStW" class="choice-btn" style="padding:10px 20px;background:#1C7ED6;color:#fff">蓝色</button>
            <button id="gpStR" class="choice-btn" style="padding:10px 20px;background:#1A9E4B;color:#fff">绿色</button>
          </div>
        `;
        document.getElementById('gpStW').onclick = () => markPracticeWrong(document.getElementById('gpStR'), '看字的颜色（绿色），不看字的意思！请点绿色');
        document.getElementById('gpStR').onclick = () => unlockChallengeBtn();
      } else if (tId === 'odd_even') {
        mount.innerHTML = `
          <div style="background:#2563EB;color:#fff;padding:4px 12px;border-radius:99px;font-size:12.5px;font-weight:900">🔵 当前提问：它是【偶数】吗？（左右键位置永远固定）</div>
          <div style="font-size:32px;font-weight:900;color:#0F172A">14</div>
          <div style="display:flex;gap:12px">
            <button id="gpOdd" class="choice-btn btn-neg-idle" style="padding:10px 22px">✕ 否</button>
            <button id="gpEven" class="choice-btn btn-pos-idle" style="padding:10px 22px">✓ 是</button>
          </div>
        `;
        document.getElementById('gpOdd').onclick = () => markPracticeWrong(document.getElementById('gpEven'), '14 是偶数，请点右侧固定的「✓ 是」');
        document.getElementById('gpEven').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
      } else {
        mount.innerHTML = `
          <div style="font-size:26px;font-weight:900;color:#0F172A">8 + 5 = 14</div>
          <div style="display:flex;gap:12px">
            <button id="gpNo" class="choice-btn btn-neg-idle" style="padding:10px 22px">✕ 错</button>
            <button id="gpYes" class="choice-btn btn-pos-idle" style="padding:10px 22px">✓ 对</button>
          </div>
        `;
        document.getElementById('gpYes').onclick = () => markPracticeWrong(document.getElementById('gpNo'), '8 + 5 等于 13，这道算式是错的，请点左侧「✕ 错」');
        document.getElementById('gpNo').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
      }
    } else if (fwId === 'reverse_span') {
      let step = 0;
      mount.innerHTML = `
        <div id="gpRsPrompt" style="font-size:13px;font-weight:900;color:#243447">记住数字，等下倒着输入：<b style="font-size:20px;color:#1C7ED6">2  9</b></div>
        <div style="display:flex;gap:10px">
          <button id="gpK2" class="choice-btn" style="padding:10px 20px;font-size:18px">2</button>
          <button id="gpK9" class="choice-btn" style="padding:10px 20px;font-size:18px">9</button>
        </div>
      `;
      document.getElementById('gpK9').onclick = (e) => {
        if (step === 0) { step = 1; SoundEngine.ok(1); e.currentTarget.classList.add('fb-ok'); document.getElementById('gpRsPrompt').textContent = '已输 9，再点 2 完成倒序！'; }
      };
      document.getElementById('gpK2').onclick = (e) => {
        if (step === 0) markPracticeWrong(document.getElementById('gpK9'), '要倒着输入哦！2 9 倒过来先点 9');
        else if (step === 1) { step = 2; e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); }
      };
    } else if (fwId === 'reverse_cmd') {
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">箭头指右 ➡️，请点相反方向</div>
        <div style="display:flex;gap:12px">
          <button id="gpRcL" class="choice-btn" style="padding:10px 20px">⬅️ 左</button>
          <button id="gpRcR" class="choice-btn" style="padding:10px 20px">➡️ 右</button>
        </div>
      `;
      document.getElementById('gpRcR').onclick = () => markPracticeWrong(document.getElementById('gpRcL'), '要反着来！箭头指右，你点「⬅️ 左」');
      document.getElementById('gpRcL').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
    } else if (fwId === 'rule_shift') {
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">示例轮（已知规则）：当前按【颜色】与 🔵 蓝圆配对</div>
        <div style="display:flex;gap:12px">
          <button id="gpRs1" class="choice-btn" style="padding:10px 16px">🟦 蓝方</button>
          <button id="gpRs2" class="choice-btn" style="padding:10px 16px">🔴 红圆</button>
        </div>
      `;
      document.getElementById('gpRs2').onclick = () => markPracticeWrong(document.getElementById('gpRs1'), '这张不对。当前是按颜色配对，请选同为蓝色的「🟦 蓝方」');
      document.getElementById('gpRs1').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
    } else if (fwId === 'symbol_scan') {
      let left = 2;
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">把图里的 2 个 🐱 全部点掉</div>
        <div style="display:flex;gap:8px">
          <button id="gpSs0" class="choice-btn" style="padding:10px 16px;font-size:20px">🐱</button>
          <button id="gpSs1" class="choice-btn" style="padding:10px 16px;font-size:20px">🐶</button>
          <button id="gpSs2" class="choice-btn" style="padding:10px 16px;font-size:20px">🐱</button>
        </div>
      `;
      ['gpSs0', 'gpSs2'].forEach(id => {
        document.getElementById(id).onclick = (e) => {
          if (e.currentTarget.dataset.hit) return;
          e.currentTarget.dataset.hit = '1';
          e.currentTarget.classList.add('fb-ok');
          SoundEngine.ok(1);
          left--;
          if (left <= 0) unlockChallengeBtn();
        };
      });
      document.getElementById('gpSs1').onclick = () => markPracticeWrong(document.getElementById('gpSs0'), '🐶 是干扰项，只点 🐱');
    } else if (fwId === 'quick_sort') {
      mount.innerHTML = `
        <div style="font-size:20px;font-weight:900;color:#1A365D">掉落物：🥕 胡萝卜</div>
        <div style="display:flex;gap:12px">
          <button id="gpQsL" class="choice-btn" style="padding:10px 16px;font-size:14px">🍎 水果左筐</button>
          <button id="gpQsR" class="choice-btn" style="padding:10px 16px;font-size:14px">🥦 蔬菜右筐</button>
        </div>
      `;
      document.getElementById('gpQsL').onclick = () => markPracticeWrong(document.getElementById('gpQsR'), '胡萝卜属于蔬菜，请点右边的蔬菜筐');
      document.getElementById('gpQsR').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
    } else if (fwId === 'shell_game') {
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">骰子从中间换到了最右边，请点右杯</div>
        <div style="display:flex;gap:12px">
          <button id="gpCup0" class="choice-btn" style="padding:10px 16px;font-size:20px">🥤</button>
          <button id="gpCup1" class="choice-btn" style="padding:10px 16px;font-size:20px">🥤</button>
          <button id="gpCup2" class="choice-btn" style="padding:10px 16px;font-size:20px">🥤</button>
        </div>
      `;
      document.getElementById('gpCup0').onclick = () => markPracticeWrong(document.getElementById('gpCup2'));
      document.getElementById('gpCup1').onclick = () => markPracticeWrong(document.getElementById('gpCup2'));
      document.getElementById('gpCup2').onclick = (e) => { e.currentTarget.textContent = '🎲✓'; e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
    } else if (fwId === 'pin_needle') {
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">底部空隙已对准，点按钮发射飞针</div>
        <button id="gpShootBtn" class="choice-btn" style="padding:12px 26px;background:#EEF6FF;border-color:#2E7CD6">🎯 点击发射 1 针</button>
      `;
      document.getElementById('gpShootBtn').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); e.currentTarget.textContent = '✓ 稳稳命中空隙'; unlockChallengeBtn(); };
    } else if (fwId === 'card_match') {
      const pracCards = ['🍎', '🚀', '⭐', '🍎', '⭐', '🚀'];
      let openIdx = [];
      let matchedSet = new Set();
      let locked = true;
      mount.innerHTML = `
        <div id="gpCmMsg" style="font-size:12.5px;font-weight:900;color:#0F172A">先预看记住 3 对牌位置，等盖回后配对任意 1 对即可</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:168px">
          ${pracCards.map((ic, idx) => `<button id="gpCm${idx}" class="choice-btn" style="min-height:44px;padding:6px;font-size:20px">${ic}</button>`).join('')}
        </div>
      `;
      addDemoTimer(() => {
        locked = false;
        pracCards.forEach((_, idx) => { const b = document.getElementById(`gpCm${idx}`); if (b) b.textContent = '✦'; });
        const m = document.getElementById('gpCmMsg');
        if (m) m.textContent = '请翻开任意相同的一对牌（例如左上与左下 🍎）';
      }, 1100);
      pracCards.forEach((ic, idx) => {
        document.getElementById(`gpCm${idx}`).onclick = (e) => {
          if (locked || matchedSet.has(idx) || openIdx.includes(idx)) return;
          SoundEngine.cardFlip();
          e.currentTarget.textContent = ic;
          openIdx.push(idx);
          if (openIdx.length === 2) {
            const [a, b] = openIdx;
            if (pracCards[a] === pracCards[b]) {
              matchedSet.add(a); matchedSet.add(b);
              document.getElementById(`gpCm${a}`)?.classList.add('fb-ok');
              document.getElementById(`gpCm${b}`)?.classList.add('fb-ok');
              openIdx = [];
              unlockChallengeBtn('✓ 配对成功！正式关卡起手至少 3 对 6 张牌');
            } else {
              locked = true;
              markPracticeWrong(null, '这两张图案不同，记住位置再试一次');
              addDemoTimer(() => {
                [a, b].forEach(k => { const el = document.getElementById(`gpCm${k}`); if (el) el.textContent = '✦'; });
                openIdx = [];
                locked = false;
              }, 650);
            }
          }
        };
      });
    } else if (fwId === 'tujian_quiz') {
      mount.innerHTML = `
        <div id="gpTjBox" style="text-align:center">
          <div style="font-size:26px;margin-bottom:4px">🦆 🦆 🦆 🐸</div>
          <div style="font-size:12.5px;font-weight:800;color:#0F172A;margin-bottom:8px">看清图里有几只小黄鸭，点下方翻面</div>
          <button id="gpTjFlip" class="btn btn-primary" style="font-size:13px;padding:7px 18px">记好了，翻面四选一</button>
        </div>
      `;
      document.getElementById('gpTjFlip').onclick = () => {
        SoundEngine.cardFlip();
        document.getElementById('gpTjBox').innerHTML = `
          <div style="font-size:13.5px;font-weight:900;color:#0F172A;margin-bottom:8px">刚才画面里有几只小黄鸭？</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:210px;margin:0 auto">
            <button id="gpTjA" class="choice-btn" style="padding:8px 12px;font-size:13.5px">A. 1只</button>
            <button id="gpTjB" class="choice-btn" style="padding:8px 12px;font-size:13.5px">B. 2只</button>
            <button id="gpTjC" class="choice-btn" style="padding:8px 12px;font-size:13.5px">C. 3只</button>
            <button id="gpTjD" class="choice-btn" style="padding:8px 12px;font-size:13.5px">D. 4只</button>
          </div>
        `;
        ['gpTjA', 'gpTjB', 'gpTjD'].forEach(id => {
          document.getElementById(id).onclick = () => markPracticeWrong(document.getElementById('gpTjC'), '刚才有 3 只小黄鸭和 1 只青蛙，请选 C. 3只');
        });
        document.getElementById('gpTjC').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
      };
    } else {
      // find_diff
      const pair = tId === 'text' ? ['木', '本'] : tId === 'emoji' ? ['🍎', '🍅'] : ['▲', '▼'];
      mount.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:#243447">点出下面唯一不同的那一个</div>
        <div style="display:flex;gap:10px">
          <button id="gpFd0" class="choice-btn" style="padding:10px 18px;font-size:22px">${pair[0]}</button>
          <button id="gpFd1" class="choice-btn" style="padding:10px 18px;font-size:22px">${pair[0]}</button>
          <button id="gpFd2" class="choice-btn" style="padding:10px 18px;font-size:22px;${tId==='color'?'color:#38BDF8':''}">${tId==='color'?'▲':pair[1]}</button>
        </div>
      `;
      document.getElementById('gpFd0').onclick = () => markPracticeWrong(document.getElementById('gpFd2'));
      document.getElementById('gpFd1').onclick = () => markPracticeWrong(document.getElementById('gpFd2'));
      document.getElementById('gpFd2').onclick = (e) => { e.currentTarget.classList.add('fb-ok'); unlockChallengeBtn(); };
    }
  }

  function completeAndClose() {
    SoundEngine.click();
    clearDemoTimers();
    document.getElementById('modalGuide').classList.remove('show');
    GameClock.resume('guide');
    const cb = onGuideFinishCb;
    onGuideFinishCb = null;
    if (cb) cb();
  }

  function closeReplayDirectly() {
    if (!isReplayMode) return;
    completeAndClose();
  }

  return {
    shouldShowFirstTime,
    open,
    enterPracticeStep,
    completeAndClose,
    closeReplayDirectly
  };
})();
