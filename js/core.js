// =====================================================================
// V6 核心公共层：埋点、WebAudio、P0-4全局暂停时钟、14框架×26标签注册表、P0-1/P0-2统一计分点亮、P1-1限时反馈组件
// =====================================================================

const PALETTE = ['#E5484D', '#1C7ED6', '#1A9E4B', '#7950F2', '#F08C00'];

const DIMS = [
  { key: 'speed', label: '处理速度', short: '速度', icon: '⚡', color: '#F76707', tint: '#FFF4E6', border: '#FFC078' },
  { key: 'attention', label: '注意力', short: '注意', icon: '🎯', color: '#1C7ED6', tint: '#E7F5FF', border: '#74C0FC' },
  { key: 'inhibition', label: '抑制', short: '抑制', icon: '🛡️', color: '#0CA678', tint: '#E6FCF5', border: '#63E6BE' },
  { key: 'memory', label: '工作记忆', short: '记忆', icon: '🧠', color: '#7950F2', tint: '#F3F0FF', border: '#B197FC' },
  { key: 'flexibility', label: '灵活性', short: '灵活', icon: '🔀', color: '#E64980', tint: '#FFF0F6', border: '#FAA2C1' }
];
const DIM_MAP = Object.fromEntries(DIMS.map(d => [d.key, d]));

// 1. 行为埋点
const Tracker = (() => {
  const KEY = 'pf_v6_events';
  const UID_KEY = 'pf_anon_uid';
  let events = [];
  let uid = 'u_guest';
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) events = JSON.parse(raw);
    uid = localStorage.getItem(UID_KEY) || ('u_' + Math.random().toString(36).slice(2, 10));
    localStorage.setItem(UID_KEY, uid);
  } catch {}
  const sessionStartAt = Date.now();
  const sessionId = 's_' + sessionStartAt.toString(36);
  let seqIndex = 0;

  function track(event, props = {}) {
    if (event === 'game_start') seqIndex += 1;
    events.push({ event, uid, sid: sessionId, seq: seqIndex, ver: '6.0-r1', props, ts: Date.now() });
    if (events.length > 240) events = events.slice(-240);
    try { localStorage.setItem(KEY, JSON.stringify(events)); } catch {}
  }
  return {
    track,
    getSummary() {
      const c = {};
      events.forEach(e => { c[e.event] = (c[e.event] || 0) + 1; });
      const parts = Object.entries(c).slice(-5).map(([k, v]) => `${k}:${v}`);
      return `本会话第 ${seqIndex} 局 · 共 ${events.length} 条（${parts.join(' / ') || '暂无'}）`;
    }
  };
})();

// 2. WebAudio 声学与震动引擎（V6.1：三态场景BGM + 300ms动态闪避Ducking + 五声音阶连击 + 柔和木鱼错音 + Tick-Tock紧迫秒表）
const SoundEngine = (() => {
  let ctx = null, masterOut = null, bgmBus = null, bgmTimer = null, bgmStep = 0;
  let bgmEnabled = localStorage.getItem('pf_bgm') !== '0';
  let sfxEnabled = localStorage.getItem('pf_sfx') !== '0';
  let vibEnabled = localStorage.getItem('pf_vib') !== '0';
  let currentScene = 'home'; // 'home' | 'fast' | 'calm'
  let ducked = false;
  const REF_AMP = 0.28;
  const dbToAmp = (db) => REF_AMP * Math.pow(10, db / 20);
  const activeVoices = {};
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5 D5 E5 G5 A5 C6

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
      comp.connect(ctx.destination);
      masterOut = comp;
      bgmBus = ctx.createGain();
      bgmBus.gain.value = ducked ? 0.5 : 1.0;
      bgmBus.connect(masterOut);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function vibrate(pattern) {
    if (!vibEnabled) return;
    try {
      if (window.wx && typeof window.wx.vibrateShort === 'function') window.wx.vibrateShort({ type: 'light' });
      else if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
  }

  function playVoice(tag, freq, durSec, type, dbOffset, delaySec = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c || !masterOut) return;
    if (tag !== 'bgm') {
      const cur = activeVoices[tag] || 0;
      if (cur >= 4) return;
      activeVoices[tag] = cur + 1;
      setTimeout(() => { activeVoices[tag] = Math.max(0, (activeVoices[tag] || 1) - 1); }, (delaySec + durSec) * 1000 + 25);
    }
    const amp = dbToAmp(dbOffset);
    const now = c.currentTime + delaySec;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + durSec);
    const attack = tag === 'bgm' && currentScene === 'calm' ? Math.min(0.18, durSec * 0.35) : Math.min(0.012, durSec * 0.2);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.connect(gain);
    gain.connect(tag === 'bgm' && bgmBus ? bgmBus : masterOut);
    osc.start(now); osc.stop(now + durSec + 0.018);
  }

  // 主页/休息区：76 BPM 温暖 Rhodes 电钢琴分解和弦
  const HOME_NOTES = [261.63, 329.63, 392.00, 493.88, 349.23, 440.00, 523.25, 440.00, 293.66, 349.23, 440.00, 523.25, 392.00, 329.63, 293.66, 246.94];
  const HOME_BASS  = [130.81, 130.81, 174.61, 174.61, 146.83, 146.83, 196.00, 196.00];
  // 高频快判/分拣/划消：84 BPM 轻快马林巴木琴律动
  const FAST_MARIMBA = [392.00, 523.25, 587.33, 659.25, 523.25, 783.99, 659.25, 523.25, 440.00, 523.25, 659.25, 783.99, 587.33, 523.25, 440.00, 392.00];
  const FAST_BASS    = [196.00, 261.63, 220.00, 196.00];
  // 深度记忆/图鉴看图：极简空灵呼吸音垫（零旋律干扰）
  const CALM_PADS    = [[261.63, 392.00], [293.66, 440.00], [329.63, 493.88], [349.23, 523.25]];

  function getSceneIntervalMs() {
    if (currentScene === 'fast') return 357; // ~84 BPM 8th
    if (currentScene === 'calm') return 920; // 慢呼吸环境音垫
    return 395; // ~76 BPM 8th
  }

  function startBgmLoop() {
    stopBgmLoop();
    if (!bgmEnabled) return;
    bgmTimer = setInterval(() => {
      if (!bgmEnabled || !ctx || ctx.state !== 'running' || GameClock.isPaused()) return;
      if (currentScene === 'fast') {
        const note = FAST_MARIMBA[bgmStep % FAST_MARIMBA.length];
        playVoice('bgm', note, 0.16, 'triangle', -13.0);
        if (bgmStep % 4 === 0) playVoice('bgm', FAST_BASS[(bgmStep >> 2) % FAST_BASS.length], 0.22, 'sine', -14.5);
      } else if (currentScene === 'calm') {
        const pair = CALM_PADS[bgmStep % CALM_PADS.length];
        playVoice('bgm', pair[0], 0.82, 'sine', -17.5);
        playVoice('bgm', pair[1], 0.78, 'sine', -19.0, 0.08);
      } else {
        const note = HOME_NOTES[bgmStep % HOME_NOTES.length];
        playVoice('bgm', note, 0.34, 'sine', -13.0);
        playVoice('bgm', note * 2, 0.18, 'triangle', -21.0);
        if (bgmStep % 2 === 0) playVoice('bgm', HOME_BASS[(bgmStep >> 1) % HOME_BASS.length], 0.38, 'sine', -14.8);
      }
      bgmStep++;
    }, getSceneIntervalMs());
  }
  function stopBgmLoop() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }

  return {
    unlock() { const c = ensureCtx(); if (c && bgmEnabled && !bgmTimer) startBgmLoop(); },
    isBgmOn: () => bgmEnabled,
    isSfxOn: () => sfxEnabled,
    isVibOn: () => vibEnabled,
    getScene: () => currentScene,
    isDucked: () => ducked,
    setScene(scene = 'home') {
      const next = (scene === 'fast' || scene === 'calm') ? scene : 'home';
      if (currentScene === next) return;
      currentScene = next;
      bgmStep = 0;
      if (bgmEnabled && ctx) startBgmLoop();
    },
    setDucking(active) {
      const flag = !!active;
      if (ducked === flag && bgmBus) return;
      ducked = flag;
      if (ctx && bgmBus) {
        const now = ctx.currentTime;
        bgmBus.gain.cancelScheduledValues(now);
        bgmBus.gain.setValueAtTime(bgmBus.gain.value, now);
        bgmBus.gain.linearRampToValueAtTime(ducked ? 0.5 : 1.0, now + 0.30);
      }
    },
    toggleBgm() { bgmEnabled = !bgmEnabled; localStorage.setItem('pf_bgm', bgmEnabled ? '1' : '0'); if (bgmEnabled) { ensureCtx(); startBgmLoop(); } else stopBgmLoop(); return bgmEnabled; },
    toggleSfx() { sfxEnabled = !sfxEnabled; localStorage.setItem('pf_sfx', sfxEnabled ? '1' : '0'); if (sfxEnabled) this.click(); return sfxEnabled; },
    toggleVib() { vibEnabled = !vibEnabled; localStorage.setItem('pf_vib', vibEnabled ? '1' : '0'); if (vibEnabled) vibrate(18); return vibEnabled; },
    // 清脆水滴/轻木质点击声（无延迟短包络）
    click() { if (sfxEnabled) playVoice('click', 660, 0.052, 'sine', -6.5, 0, 820); },
    cardFlip() { if (sfxEnabled) playVoice('flip', 440, 0.058, 'triangle', -5.5, 0, 700); },
    itemSlide() { if (sfxEnabled) playVoice('slide', 360, 0.068, 'sine', -4.5, 0, 580); },
    starPop(idx = 0) {
      if (!sfxEnabled) return;
      const notes = [659.25, 783.99, 1046.50];
      const f = notes[Math.max(0, Math.min(2, idx))];
      playVoice('star', f, 0.22, 'triangle', 1.5, 0);
      playVoice('star', f * 1.5, 0.14, 'sine', -4.0, 0.03);
    },
    // 五声音阶连击递进（Do -> Re -> Mi -> Sol -> La -> High Do）+ 轻触觉震动
    ok(streak = 1) {
      vibrate(12);
      if (!sfxEnabled) return;
      const idx = Math.min(PENTATONIC.length - 1, Math.max(0, streak - 1));
      const base = PENTATONIC[idx];
      playVoice('ok', base, 0.10, 'triangle', 0.5, 0, base * 1.03);
      if (streak >= 3) {
        playVoice('ok', base * 1.5, 0.085, 'sine', -4.0, 0.035);
      }
      if (streak >= 6 && streak % 3 === 0) {
        this.combo(streak);
      }
    },
    combo(streak = 3) {
      if (streak >= 5) vibrate(22);
      if (!sfxEnabled) return;
      const root = streak >= 8 ? 659.25 : streak >= 5 ? 587.33 : 523.25;
      playVoice('combo', root, 0.085, 'triangle', 1.5, 0);
      playVoice('combo', root * 1.25, 0.085, 'triangle', 1.5, 0.042);
      playVoice('combo', root * 1.5, 0.095, 'triangle', 1.8, 0.084);
    },
    // 废除刺耳蜂鸣锯齿波：改为低频柔和木鱼/弹簧轻顿声（克制负挫败感）
    err() {
      vibrate(18);
      if (!sfxEnabled) return;
      playVoice('err', 195, 0.12, 'triangle', -3.5, 0, 118);
      playVoice('err', 142, 0.11, 'sine', -5.0, 0, 92);
    },
    holdStopTone() { if (sfxEnabled) playVoice('hold', 320, 0.08, 'triangle', -5, 0, 240); },
    // 倒计时最后5秒自动BGM闪避；最后3秒清脆机械秒表 Tick-Tock 且音量小幅递进
    countdownFinal(secLeft) {
      this.setDucking(secLeft <= 5 && secLeft > 0);
      if (!sfxEnabled || secLeft <= 0) return;
      if (secLeft <= 3) {
        const pitch = secLeft === 1 ? 880 : (secLeft % 2 === 0 ? 740 : 620);
        const db = secLeft === 1 ? 1.8 : (secLeft === 2 ? 0.2 : -1.5);
        playVoice('cdFinal', pitch, 0.058, 'triangle', db);
      } else {
        playVoice('cdFinal', 587.33, 0.05, 'sine', -4.5);
      }
    },
    countdownStart(num) { if (sfxEnabled) playVoice('cdStart', num <= 1 ? 880 : 587.33, 0.085, 'triangle', -1); },
    roundClear() {
      if (!sfxEnabled) return;
      playVoice('round', 523.25, 0.11, 'triangle', 1.2, 0);
      playVoice('round', 659.25, 0.11, 'triangle', 1.2, 0.10);
      playVoice('round', 783.99, 0.16, 'triangle', 1.6, 0.20);
    },
    gameClear(grade = 'A') {
      this.setDucking(false);
      vibrate([20, 40, 26]);
      if (!sfxEnabled) return;
      const notes = (grade === 'S' || grade === 'A') ? [523.25, 659.25, 783.99, 1046.50] : [440.00, 523.25, 659.25];
      notes.forEach((f, i) => playVoice('win', f, i === notes.length - 1 ? 0.78 : 0.22, 'triangle', 2.4, i * 0.13));
    },
    rankUp() {
      vibrate([28, 45, 28, 45, 40]);
      if (!sfxEnabled) return;
      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => playVoice('rank', f, i === 4 ? 1.1 : 0.24, 'triangle', 2.6, i * 0.15));
    },
    signal() { if (sfxEnabled) playVoice('sig', 880, 0.09, 'sine', -0.5, 0, 1046.5); },
    swap() { vibrate(12); if (sfxEnabled) playVoice('swap', 300, 0.068, 'sine', -5.5, 0, 390); }
  };
})();
document.addEventListener('pointerdown', () => SoundEngine.unlock(), { once: false, passive: true });

// =====================================================================
// 3. P0-4 公共层统一可暂停游戏时钟（GameClock：弹窗/切后台即刻冻结全部计时器与RAF）
// =====================================================================
const GameClock = (() => {
  let nextId = 1;
  let pausedReasons = new Set();
  let pauseStartedReal = 0;
  let totalPausedMs = 0;
  const timers = new Map(); // id -> { kind:'t'|'i', fn, interval, dueVirtual, nativeId }
  let rafCallback = null;
  let nativeRafId = null;

  function now() {
    const cur = performance.now();
    const activePause = pausedReasons.size > 0 ? (cur - pauseStartedReal) : 0;
    return cur - totalPausedMs - activePause;
  }

  function armEntry(id, entry) {
    if (pausedReasons.size > 0) return;
    const delay = Math.max(0, entry.dueVirtual - now());
    entry.nativeId = window.setTimeout(() => {
      if (!timers.has(id) || pausedReasons.size > 0) return;
      if (entry.kind === 't') {
        timers.delete(id);
        entry.fn();
      } else {
        entry.dueVirtual = now() + entry.interval;
        armEntry(id, entry);
        entry.fn();
      }
    }, delay);
  }

  function setTimeoutClock(fn, ms) {
    const id = nextId++;
    const entry = { kind: 't', fn, interval: ms, dueVirtual: now() + Math.max(0, ms), nativeId: null };
    timers.set(id, entry);
    armEntry(id, entry);
    return id;
  }

  function setIntervalClock(fn, ms) {
    const id = nextId++;
    const iv = Math.max(16, ms);
    const entry = { kind: 'i', fn, interval: iv, dueVirtual: now() + iv, nativeId: null };
    timers.set(id, entry);
    armEntry(id, entry);
    return id;
  }

  function clearTimer(id) {
    const e = timers.get(id);
    if (e) {
      if (e.nativeId !== null) window.clearTimeout(e.nativeId);
      timers.delete(id);
    }
  }

  function scheduleRaf(fn) {
    if (nativeRafId !== null) window.cancelAnimationFrame(nativeRafId);
    rafCallback = fn;
    if (pausedReasons.size === 0 && rafCallback) {
      nativeRafId = window.requestAnimationFrame(() => {
        nativeRafId = null;
        const cb = rafCallback;
        if (cb && pausedReasons.size === 0) cb(now());
      });
    }
  }

  function pause(reason = 'modal') {
    const wasRunning = pausedReasons.size === 0;
    pausedReasons.add(reason);
    if (wasRunning) {
      pauseStartedReal = performance.now();
      timers.forEach(e => {
        if (e.nativeId !== null) {
          window.clearTimeout(e.nativeId);
          e.nativeId = null;
        }
      });
      if (nativeRafId !== null) {
        window.cancelAnimationFrame(nativeRafId);
        nativeRafId = null;
      }
    }
  }

  function resume(reason = 'modal') {
    if (!pausedReasons.has(reason)) return;
    pausedReasons.delete(reason);
    if (pausedReasons.size === 0) {
      totalPausedMs += (performance.now() - pauseStartedReal);
      pauseStartedReal = 0;
      timers.forEach((e, id) => armEntry(id, e));
      if (rafCallback) {
        const cb = rafCallback;
        scheduleRaf(cb);
      }
    }
  }

  function clearAll() {
    timers.forEach(e => { if (e.nativeId !== null) window.clearTimeout(e.nativeId); });
    timers.clear();
    if (nativeRafId !== null) { window.cancelAnimationFrame(nativeRafId); nativeRafId = null; }
    rafCallback = null;
    pausedReasons.clear();
    pauseStartedReal = 0;
    totalPausedMs = 0;
  }

  return {
    now,
    setTimeout: setTimeoutClock,
    setInterval: setIntervalClock,
    clear: clearTimer,
    raf: scheduleRaf,
    cancelRaf() { if (nativeRafId !== null) window.cancelAnimationFrame(nativeRafId); nativeRafId = null; rafCallback = null; },
    pause,
    resume,
    clearAll,
    isPaused: () => pausedReasons.size > 0,
    hasReason: (r) => pausedReasons.has(r)
  };
})();

// 兼容便捷包装器
function addTimeout(fn, ms) { return GameClock.setTimeout(fn, ms); }
function addInterval(fn, ms) { return GameClock.setInterval(fn, ms); }
function clearClockTimer(id) { GameClock.clear(id); }
function addRaf(fn) { GameClock.raf(fn); }

// =====================================================================
// 4. 可配置评分系数与评级门槛（全部初始值集中配置，不写死在游戏代码里）
// =====================================================================
const SCORE_CONFIG = {
  // S为近满分超神档(95~100)，A/B/C/D严格对齐PDF第3页(85 / 70 / 55 / <55，0正确率<=10分必落D级)
  grades: { S: 95, A: 85, B: 70, C: 55 },
  zeroAccuracyCap: 10,
  // 记忆格独立换算表（PDF 第 11 页初始值）
  memoryTables: {
    instant: [[1.0, 100], [0.9, 88], [0.8, 74], [0.7, 60], [0.6, 46], [0.5, 34], [0.3, 20], [0.0, 6]],
    path:    [[1.0, 100], [0.9, 94], [0.8, 85], [0.7, 74], [0.6, 62], [0.5, 44], [0.3, 24], [0.0, 6]]
  },
  // 各标签难度系数（计入标签自身换算分，封顶100；汇总到维度时只取均值不再二次相乘）
  tagCoefficients: {
    'disc_tap:classic': 1.00,
    'disc_tap:hold_back': 1.05,
    'binary_judge:math': 1.00,
    'binary_judge:compare': 1.00,
    'binary_judge:stroop': 1.08,
    'binary_judge:odd_even': 1.08,
    'quick_sort:main': 1.00,
    'find_diff:geo': 1.00,
    'find_diff:man': 1.05,
    'find_diff:emoji': 1.08,
    'find_diff:text': 1.12,
    'find_diff:color': 1.18,
    'shell_game:main': 1.02,
    'symbol_scan:main': 1.02,
    'pin_needle:main': 1.05,
    'reverse_cmd:main': 1.05,
    'memory_grid:instant': 1.00,
    'memory_grid:path': 1.15,
    'reverse_span:main': 1.08,
    'card_match:main': 1.00,
    'tujian_quiz:animal': 1.05,
    'tujian_quiz:nature': 1.05,
    'tujian_quiz:life': 1.05,
    'tujian_quiz:science': 1.05,
    'tujian_quiz:sport': 1.05,
    'seq_grid:schulte': 1.00,
    'seq_grid:alt': 1.05,
    'seq_grid:reverse': 1.10,
    'rule_shift:main': 1.10
  }
};

function interpolateTable(acc, table) {
  if (acc <= 0) return 6;
  if (acc >= 1) return table[0][1];
  for (let i = 0; i < table.length - 1; i++) {
    const [x1, y1] = table[i];
    const [x2, y2] = table[i + 1];
    if (acc <= x1 && acc >= x2) {
      const t = (acc - x2) / Math.max(0.0001, x1 - x2);
      return Math.round(y2 + t * (y1 - y2));
    }
  }
  return 6;
}

function finalizeTagScore(tagKey, rawBaseScore, okCount, totalCount) {
  if (totalCount > 0 && okCount <= 0) {
    return Math.min(SCORE_CONFIG.zeroAccuracyCap, Math.max(0, Math.round(rawBaseScore * 0.12)));
  }
  const coef = SCORE_CONFIG.tagCoefficients[tagKey] || 1.00;
  return Math.max(0, Math.min(100, Math.round(rawBaseScore * coef)));
}

function scoreToGrade(score) {
  if (score >= SCORE_CONFIG.grades.S) return 'S';
  if (score >= SCORE_CONFIG.grades.A) return 'A';
  if (score >= SCORE_CONFIG.grades.B) return 'B';
  if (score >= SCORE_CONFIG.grades.C) return 'C';
  return 'D';
}

function gradeColor(g) {
  return g === 'S' ? '#F08C00' : g === 'A' ? '#1FA968' : g === 'B' ? '#1C7ED6' : g === 'C' ? '#6366F1' : '#64748B';
}

function ratio01(v) { return Math.max(0, Math.min(1, v)); }

// =====================================================================
// 5. 第1轮 14 个框架 × 26 个标签完整注册表（目标句严格逐字采用 PDF 第 9 页）
// =====================================================================
const DEFAULT_L6 = ['L1 入门', 'L2 标准', 'L3 进阶', 'L4 挑战', 'L5 高阶', 'L6 大师'];

const FRAMEWORKS = [
  // 主场：处理速度（3框架，第2轮再补气泡快戳满4）
  {
    id: 'disc_tap', name: '圆盘点按', icon: '⚡', homeDim: 'speed',
    desc: '经典绿盘极速点按 · 红叉急刹忍住',
    tags: [
      {
        tagId: 'classic', name: '经典', dim: 'speed', metricUnit: 'ms', smallerBetter: true, evalLevel: 1,
        goalText: '圆盘变绿，马上点它',
        demoDesc: '变绿之前点了算抢跑，取多轮反应中位数',
        levels: ['L1 经典5轮', 'L2 经典6轮', 'L3 轻扰6轮', 'L4 双星7轮', 'L5 抗扰8轮', 'L6 极速10轮']
      },
      {
        tagId: 'hold_back', name: '忍住', dim: 'inhibition', metricUnit: 'pass', smallerBetter: false, evalLevel: 1,
        goalText: '绿圆就点，红叉千万别点',
        demoDesc: '八成绿圆、两成红叉，误点红叉一次扣 8 分',
        levels: ['L1 18拍慢速', 'L2 20拍标准', 'L3 24拍急刹', 'L4 26拍诱导', 'L5 28拍快切', 'L6 32拍大师']
      }
    ]
  },
  {
    id: 'binary_judge', name: '二选一快判', icon: '⚖️', homeDim: 'speed',
    desc: '口算 / 比大小 / 字色 / 奇偶 四合一限时快判',
    tags: [
      {
        tagId: 'math', name: '口算', dim: 'speed', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '算式对就点勾，错就点叉',
        demoDesc: '每题限时 3 秒，超时算错，底部勾叉作答',
        levels: ['L1 加减15题', 'L2 乘除18题', 'L3 混合20题', 'L4 两步22题', 'L5 括号24题', 'L6 极速26题']
      },
      {
        tagId: 'compare', name: '比大小', dim: 'speed', metricUnit: 'ms', smallerBetter: true, evalLevel: 1,
        goalText: '点更大的那个数',
        demoDesc: '直接点更大的数字卡片本身，每题限时 2~2.5 秒',
        levels: ['L1 整数16题', 'L2 近距18题', 'L3 小数20题', 'L4 算式20题', 'L5 混合22题', 'L6 字号陷阱']
      },
      {
        tagId: 'stroop', name: '颜色', dim: 'inhibition', metricUnit: 'ms', smallerBetter: true, evalLevel: 1,
        goalText: '看字的颜色，不看字的意思',
        demoDesc: '“红”字写成蓝色时点蓝色色块，不一致题权重更高',
        levels: ['L1 入门15题', 'L2 标准18题', 'L3 快判20题', 'L4 底色干扰', 'L5 7色极速', 'L6 大师28题']
      },
      {
        tagId: 'odd_even', name: '奇偶', dim: 'flexibility', metricUnit: 'ms', smallerBetter: true, evalLevel: 1,
        goalText: '按上方规则，判断数字是奇数还是偶数',
        demoDesc: '顶部规则横幅中途会翻转切换，重点考切换后前 3 题',
        levels: ['L1 慢切16题', 'L2 标准20题', 'L3 快切22题', 'L4 三位数24', 'L5 高频切换', 'L6 极速28题']
      }
    ]
  },
  {
    id: 'quick_sort', name: '快手分拣', icon: '🧺', homeDim: 'speed',
    desc: '掉落物左右滑入对应大筐',
    tags: [
      {
        tagId: 'main', name: '分拣', singleFramework: true, dim: 'speed', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '东西掉下来，左滑进左筐，右滑进右筐',
        demoDesc: '看清左右筐口图标，滑入或点击对应筐口',
        levels: ['L1 果蔬分流', 'L2 陆空动物', 'L3 冷热美食', 'L4 奇偶换筐', 'L5 极速换筐', 'L6 双换大师']
      }
    ]
  },

  // 主场：注意力（3框架，第2轮再补瞬间变色满4）
  {
    id: 'find_diff', name: '找不同', icon: '🔍', homeDim: 'attention',
    desc: '几何 / 小人 / 表情 / 汉字 / 色差 五材独立计分',
    tags: [
      { tagId: 'geo', name: '几何', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '找出一群里唯一不一样的那个', demoDesc: '几何图形差异最直观（系数 1.00）', levels: DEFAULT_L6 },
      { tagId: 'man', name: '小人', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '找出一群里唯一不一样的那个', demoDesc: '姿态手脚差一处（系数 1.05）', levels: DEFAULT_L6 },
      { tagId: 'emoji', name: '表情', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '找出一群里唯一不一样的那个', demoDesc: '五官微差仔细分辨（系数 1.08）', levels: DEFAULT_L6 },
      { tagId: 'text', name: '汉字', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '找出一群里唯一不一样的那个', demoDesc: '形近字差一笔（系数 1.12）', levels: DEFAULT_L6 },
      { tagId: 'color', name: '色差', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '找出一群里唯一不一样的那个', demoDesc: '同色系微弱色阶差（系数 1.18）', levels: DEFAULT_L6 }
    ]
  },
  {
    id: 'shell_game', name: '定位骰子', icon: '🎲', homeDim: 'attention',
    desc: '3~5 杯高速视觉追踪 · 支持重看一次洗牌',
    tags: [
      {
        tagId: 'main', name: '追踪', singleFramework: true, dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '盯住藏着骰子的杯子，洗完牌指出它',
        demoDesc: '每局提供 1 次「重看洗牌」回放机会',
        levels: ['L1 3杯慢速', 'L2 3杯标准', 'L3 4杯标准', 'L4 4杯高速', 'L5 5杯追踪', 'L6 5杯大师']
      }
    ]
  },
  {
    id: 'symbol_scan', name: '火眼划消', icon: '👁️', homeDim: 'attention',
    desc: '45 秒持续扫全全部目标符号',
    tags: [
      {
        tagId: 'main', name: '划消', singleFramework: true, dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '把所有目标符号都点掉，别点错',
        demoDesc: '每屏目标不止一个，全部点完自动换下一屏',
        levels: ['L1 4×4萌宠', 'L2 5×4箭头', 'L3 5×5形近字', 'L4 5×5几何', 'L5 5×5双目标', 'L6 轮换双目标']
      }
    ]
  },

  // 主场：抑制（2框架，第2轮再补侧翼箭头、按住待发满4；另圆盘·忍住与快判·颜色亦计入抑制）
  {
    id: 'pin_needle', name: '见缝插针', icon: '🎯', homeDim: 'inhibition',
    desc: '旋转空隙精准发射飞针',
    tags: [
      {
        tagId: 'main', name: '插针', singleFramework: true, dim: 'inhibition', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '把针插进转盘的空隙，别碰到别的针',
        demoDesc: '看准底部虚线落点，碰针即刻结算',
        levels: ['L1 8针匀速', 'L2 11针标准', 'L3 13针变速', 'L4 15针反转', 'L5 17针混变', 'L6 20针大师']
      }
    ]
  },
  {
    id: 'reverse_cmd', name: '反向口令', icon: '🧭', homeDim: 'inhibition',
    desc: '指东打西压制顺向方向冲动',
    tags: [
      {
        tagId: 'main', name: '反打', singleFramework: true, dim: 'inhibition', metricUnit: 'ms', smallerBetter: true, evalLevel: 1,
        goalText: '箭头指左，你往右滑；永远反着来',
        demoDesc: '支持滑动卡片或点下方方向键，永远反向作答',
        levels: ['L1 左右16题', 'L2 四向18题', 'L3 图文20题', 'L4 快切22题', 'L5 诱骗24题', 'L6 双切26题']
      }
    ]
  },

  // 主场：工作记忆（4框架已满员！图鉴问答直接顶替购物清单）
  {
    id: 'memory_grid', name: '记忆格', icon: '🧠', homeDim: 'memory',
    desc: '瞬间空间位置 + 路径先后轨迹双标签',
    tags: [
      {
        tagId: 'instant', name: '瞬间', dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 1,
        goalText: '记住亮起的格子，消失后点出来',
        demoDesc: '同时亮起整块填充，不限点击先后顺序（系数 1.00）',
        levels: ['L1 3×3轻快', 'L2 4×4标准', 'L3 4×4多格', 'L4 5×5进阶', 'L5 5×5四轮', 'L6 6×6大师']
      },
      {
        tagId: 'path', name: '路径', dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 1,
        goalText: '记住格子亮起的先后顺序，依次点出来',
        demoDesc: '带轨迹线逐个亮起，位置错与顺序错分开统计（系数 1.15）',
        levels: ['L1 3×3轻快', 'L2 4×4标准', 'L3 4×4多步', 'L4 5×5进阶', 'L5 5×5四轮', 'L6 6×6大师']
      }
    ]
  },
  {
    id: 'reverse_span', name: '倒序复述', icon: '🔄', homeDim: 'memory',
    desc: '记住数字串并从右往左倒着输入',
    tags: [
      {
        tagId: 'main', name: '倒背', singleFramework: true, dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 1,
        goalText: '记住数字，等下倒着输入',
        demoDesc: '记忆阶段即按倒序策略准备，单轮失误不中断',
        levels: ['L1 3位起', 'L2 4位起', 'L3 5位起', 'L4 6位起', 'L5 7位起', 'L6 8位起']
      }
    ]
  },
  {
    id: 'card_match', name: '翻牌配对', icon: '🃏', homeDim: 'memory',
    desc: '开局预看瞬记与两两翻牌消除',
    tags: [
      {
        tagId: 'main', name: '配对', singleFramework: true, dim: 'memory', metricUnit: 'count', smallerBetter: true, evalLevel: 1,
        goalText: '翻两张牌，记住位置，配成一对',
        demoDesc: '起手至少 3 对 6 张牌，翻牌次数越少分越高',
        levels: ['L1 3对六张', 'L2 4对八张', 'L3 6对十二张', 'L4 8对十六张', 'L5 10对二十张', 'L6 10对暗移']
      }
    ]
  },
  {
    id: 'tujian_quiz', name: '图鉴问答', icon: '🖼️', homeDim: 'memory',
    desc: '100张手绘场景细节记忆 · 答对点亮图鉴册',
    tags: [
      { tagId: 'animal', name: '动物', dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '看清画面细节，翻面选出答案', demoDesc: '看图软计时不扣分，答错翻回原图画红圈核对', levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡'] },
      { tagId: 'nature', name: '自然', dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '看清画面细节，翻面选出答案', demoDesc: '看图软计时不扣分，答错翻回原图画红圈核对', levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡'] },
      { tagId: 'life', name: '生活', dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '看清画面细节，翻面选出答案', demoDesc: '看图软计时不扣分，答错翻回原图画红圈核对', levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡'] },
      { tagId: 'science', name: '科学', dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '看清画面细节，翻面选出答案', demoDesc: '看图软计时不扣分，答错翻回原图画红圈核对', levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡'] },
      { tagId: 'sport', name: '运动', dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 1, goalText: '看清画面细节，翻面选出答案', demoDesc: '看图软计时不扣分，答错翻回原图画红圈核对', levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡'] }
    ]
  },

  // 主场：灵活性（2框架，第2轮再补图形翻转、规律接龙满4；另快判·奇偶亦计入灵活性）
  {
    id: 'seq_grid', name: '序列点格', icon: '🔢', homeDim: 'flexibility',
    desc: '舒尔特顺点 / 数字字母交替 / 最大数倒序连点',
    tags: [
      {
        tagId: 'schulte', name: '舒尔特', dim: 'attention', metricUnit: 'time', smallerBetter: true, evalLevel: 2,
        goalText: '从 1 开始，按顺序点数字',
        demoDesc: '点错不前进只记一次错，5×5 在 25 秒内约 80 分',
        levels: ['L1 3×3入门', 'L2 4×4标准', 'L3 5×5经典', 'L4 彩底5×5', 'L5 6×6进阶', 'L6 移位5×5']
      },
      {
        tagId: 'alt', name: '交替', dim: 'flexibility', metricUnit: 'time', smallerBetter: true, evalLevel: 1,
        goalText: '按 1、A、2、B 交替点下去',
        demoDesc: '双色数字字母切换，时间门槛较舒尔特放宽约三成',
        levels: ['L1 3×3八格', 'L2 4×4十六格', 'L3 5×4二十格', 'L4 5×5廿四格', 'L5 混色24格', 'L6 6×6卅六格']
      },
      {
        tagId: 'reverse', name: '正反', dim: 'flexibility', metricUnit: 'time', smallerBetter: true, evalLevel: 2,
        goalText: '这一局倒着连：从最大的数开始',
        demoDesc: '星轨底纹方格，从最大数倒着点回 1，门槛最宽容',
        levels: ['L1 3×3倒连', 'L2 4×4倒连', 'L3 5×5倒连', 'L4 彩星5×5', 'L5 6×6倒连', 'L6 盲提示5×5']
      }
    ]
  },
  {
    id: 'rule_shift', name: '规则变脸', icon: '🎭', homeDim: 'flexibility',
    desc: '先看示例再洞察悄悄变化的配对规则',
    tags: [
      {
        tagId: 'main', name: '变脸', singleFramework: true, dim: 'flexibility', metricUnit: 'count', smallerBetter: false, evalLevel: 1,
        goalText: '先看示例：这轮按颜色配对，规则会悄悄变',
        demoDesc: '开局明示当前规则，变脸后凭清晰无歧义提示迅速转向',
        levels: ['L1 双维明示', 'L2 双维微示', 'L3 双维暗切', 'L4 三维洞察', 'L5 三维快切', 'L6 三维盲切']
      }
    ]
  }
];

const FW_MAP = {};
const TAG_MAP = {};
const ALL_TAGS = [];

FRAMEWORKS.forEach(fw => {
  FW_MAP[fw.id] = fw;
  fw.tags.forEach(t => {
    const tagKey = `${fw.id}:${t.tagId}`;
    const fullTitle = t.singleFramework ? fw.name : `${fw.name} · ${t.name}`;
    const enriched = {
      ...t,
      tagKey,
      frameworkId: fw.id,
      frameworkName: fw.name,
      icon: fw.icon,
      fullTitle,
      coef: SCORE_CONFIG.tagCoefficients[tagKey] || 1.00
    };
    TAG_MAP[tagKey] = enriched;
    ALL_TAGS.push(enriched);
  });
});

// =====================================================================
// 6. 脑力觉醒阶梯与五维画像
// =====================================================================
const RANK_TIERS = [
  { idx: 0, icon: '🌱', name: '微光初醒', min: 0, max: 54, color: '#38B26F', bg: '#E9FBF0', unlock: '3/5关挑战 · 全库畅玩' },
  { idx: 1, icon: '🌿', name: '专注渐入', min: 55, max: 64, color: '#12B886', bg: '#E6FCF5', unlock: '解锁 8关挑战' },
  { idx: 2, icon: '⚡', name: '思维敏锐', min: 65, max: 74, color: '#F59F00', bg: '#FFF9DB', unlock: '解锁 12关挑战' },
  { idx: 3, icon: '🔥', name: '高效心流', min: 75, max: 84, color: '#F76707', bg: '#FFF4E6', unlock: '解锁 15关挑战' },
  { idx: 4, icon: '🌟', name: '灵光通明', min: 85, max: 92, color: '#2563EB', bg: '#EFF6FF', unlock: '全档位畅行 · 星辰框' },
  { idx: 5, icon: '👑', name: '超频大脑', min: 93, max: 100, color: '#7C3AED', bg: '#F5F3FF', unlock: '超频冠冕 · 紫金典藏框' }
];

const CHALLENGE_PACK_TIERS = [
  { count: 3, reqScore: 0 },
  { count: 5, reqScore: 0 },
  { count: 8, reqScore: 55 },
  { count: 12, reqScore: 65 },
  { count: 15, reqScore: 75 }
];

function getBrainPersona(dimScores) {
  const entries = DIMS.filter(d => typeof dimScores[d.key] === 'number')
    .map(d => ({ key: d.key, label: d.label, score: dimScores[d.key] }))
    .sort((a, b) => b.score - a.score);
  if (entries.length === 0) return { icon: '✨', title: '潜能探索者', fullTitle: '✨ 潜能探索者', desc: '点亮五维脑力星盘，揭晓专属画像', isPreview: true };
  if (entries.length === 1) return { icon: '🌱', title: '星芒初绽', fullTitle: '🌱 星芒初绽', desc: `已点亮${entries[0].label}，再测 4 维生成完整画像`, isPreview: true };
  const top1 = entries[0], lowest = entries[entries.length - 1];
  const isPreview = entries.length < 5;
  if (!isPreview && lowest.score >= 82 && (top1.score - lowest.score) <= 12) return { icon: '💎', title: '六边形超脑', fullTitle: '💎 六边形超脑', desc: '五维高分均衡拉满的全能型选手', isPreview: false };
  const high = top1.score >= 78;
  const map = {
    speed: high ? { icon: '⚡', title: '闪电反射弧', desc: '神经传导极快，出手总在毫秒之间' } : { icon: '🚀', title: '轻快急先锋', desc: '直觉干脆利落，擅长快节奏迎战' },
    attention: high ? { icon: '🎯', title: '鹰眼锁定官', desc: '视觉索敌精准，蛛丝马迹无所遁形' } : { icon: '🔭', title: '聚光观察员', desc: '目光沉稳聚焦，擅长在杂乱中锁定目标' },
    inhibition: high ? { icon: '🧘', title: '禅定抗扰王', desc: '泰山崩于前而色不变，假动作零误触' } : { icon: '🛡️', title: '稳健守门员', desc: '克制冲动有一套，稳扎稳打少失误' },
    memory: high ? { icon: '📸', title: '人肉照相机', desc: '细节与序列过目不忘，脑内自带高清缓存' } : { icon: '🗂️', title: '记忆收纳师', desc: '条理清晰，擅长在脑海中有序留存信息' },
    flexibility: high ? { icon: '🔀', title: '多线操控师', desc: '规则切换丝滑无缝，大脑自带多线程' } : { icon: '🌊', title: '灵巧应变派', desc: '换挡转弯轻巧顺畅，不钻牛角尖' }
  };
  const c = map[top1.key] || map.attention;
  return { ...c, fullTitle: `${c.icon} ${c.title}`, isPreview };
}

// =====================================================================
// 7. 全新 V6 统一存档 + P0-1 点亮口径 + P0-2 / 第24页标签近期均值口径
// =====================================================================
const SAVE_KEY = 'prefrontal_v6_zhenggai';

function getTodayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildRandomEvalPlan(lastTagByDim = {}) {
  return DIMS.map(d => {
    const candidates = ALL_TAGS.filter(t => t.dim === d.key);
    const filtered = candidates.length > 1 && lastTagByDim[d.key]
      ? candidates.filter(t => t.tagKey !== lastTagByDim[d.key])
      : candidates;
    const picked = filtered[Math.floor(Math.random() * filtered.length)] || candidates[0];
    return {
      dim: d.key,
      tagKey: picked.tagKey,
      levelIdx: picked.evalLevel ?? 1,
      done: false,
      score: null
    };
  });
}

function createFreshSave() {
  return {
    version: 6,
    totalGames: 0,
    peakRankIdx: 0,
    tags: {}, // tagKey -> { latestScore, latestMetric, latestRaw, latestSource, latestAt, bestNum, bestLabel, unlockedLvl, selLvl, guideDone, playCount }
    history: [], // 近期原始记录与换算分（方便校准重算）
    tujianCollection: [], // 已点亮的 100 卡 id 列表 ['01', ...]
    tujianRecentIds: [], // 最近出过的卡片队列（LRU 严格防重复抽题）
    tujianUsedQuestions: {},
    eval: {
      active: false,
      plan: buildRandomEvalPlan({}),
      lastTagByDim: {},
      completedAt: null
    },
    daily: {
      date: getTodayKey(),
      playedCount: 0,
      weaknessDone: false,
      strengthDone: false,
      checkinDates: []
    }
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (!s.tags) s.tags = {};
      if (!Array.isArray(s.tujianCollection)) s.tujianCollection = [];
      if (!Array.isArray(s.tujianRecentIds)) s.tujianRecentIds = [];
      if (!s.tujianUsedQuestions) s.tujianUsedQuestions = {};
      if (!s.eval || !Array.isArray(s.eval.plan) || s.eval.plan.length !== 5) {
        s.eval = { active: false, plan: buildRandomEvalPlan({}), lastTagByDim: {}, completedAt: null };
      }
      return s;
    }
  } catch {}
  const fresh = createFreshSave();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(fresh)); } catch {}
  return fresh;
}

let save = loadSave();
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}

function resetAllSaveForTest() {
  save = createFreshSave();
  persistSave();
}

function refreshDailyRollover() {
  const today = getTodayKey();
  if (save.daily.date !== today) {
    save.daily.date = today;
    save.daily.playedCount = 0;
    save.daily.weaknessDone = false;
    save.daily.strengthDone = false;
    persistSave();
  }
}

function ensureTagSave(tagKey) {
  if (!save.tags[tagKey]) {
    save.tags[tagKey] = {
      latestScore: null,
      latestMetric: '',
      latestRaw: null,
      latestSource: null,
      latestAt: 0,
      bestNum: undefined,
      bestLabel: '',
      unlockedLvl: 0, // L1 默认解锁，打完当前档 >=55分(C级及以上)解锁下一档至 L6(5)
      selLvl: 0,
      guideDone: false,
      playCount: 0
    };
  }
  return save.tags[tagKey];
}

// P0-1 & 第24页唯一定稿口径：某维度任一归属标签产生有效成绩（测评或自由选关均可）即点亮；维度分=已测标签最近一次成绩均值
function getDimensionInfo(dimKey) {
  const dimTags = ALL_TAGS.filter(t => t.dim === dimKey);
  const tested = dimTags.filter(t => {
    const rec = save.tags[t.tagKey];
    return rec && typeof rec.latestScore === 'number';
  });
  if (tested.length === 0) {
    return { key: dimKey, lit: false, score: null, testedTagCount: 0, totalTagCount: dimTags.length, singleTagOnly: false };
  }
  const sum = tested.reduce((s, t) => s + save.tags[t.tagKey].latestScore, 0);
  const avg = Math.round(sum / tested.length);
  return {
    key: dimKey,
    lit: true,
    score: avg,
    testedTagCount: tested.length,
    totalTagCount: dimTags.length,
    singleTagOnly: tested.length === 1
  };
}

function getRadarSnapshot() {
  const dims = {};
  const map = {};
  let sum = 0, litCount = 0;
  DIMS.forEach(d => {
    const info = getDimensionInfo(d.key);
    dims[d.key] = info;
    map[d.key] = info.score;
    if (info.lit) {
      sum += info.score;
      litCount++;
    }
  });
  const full = litCount === 5;
  const remainCount = 5 - litCount;
  const avgScore = litCount > 0 ? Math.round(sum / litCount) : null;
  // P0-2 硬红线：未测满 5 维前绝不出现“综合”二字！
  const headlineLabel = full ? '五维综合' : '已测平均';
  return { dims, map, litCount, remainCount, full, avgScore, headlineLabel };
}

function getRankState() {
  const snap = getRadarSnapshot();
  if (!snap.full) {
    return { unlocked: false, tier: RANK_TIERS[0], overall: snap.avgScore || 0, litCount: snap.litCount };
  }
  let idx = 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (snap.avgScore >= RANK_TIERS[i].min) { idx = i; break; }
  }
  if (idx > (save.peakRankIdx || 0)) {
    save.peakRankIdx = idx;
    persistSave();
  }
  const finalIdx = Math.max(idx, save.peakRankIdx || 0);
  return { unlocked: true, tier: RANK_TIERS[finalIdx], overall: snap.avgScore, litCount: 5 };
}

// =====================================================================
// 8. 可复现伪随机引擎与种子 PK 编解码器（v3 标签池版）
// =====================================================================
let currentStageSeed = 123456789;
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function () {
    let t = (s += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRoundRng(roundIdx = 0) {
  return makeRng((currentStageSeed ^ Math.imul((roundIdx + 1), 0x9E3779B1)) >>> 0);
}
function seededShuffle(arr, rng) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const PK_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const PK_TIER_COUNTS = [3, 5, 8, 12, 15];
const PK_EPOCH_DAY = 20000;

const PkCodec = (() => {
  function buildQueueFromSeed(count, masterSeed) {
    const rng = makeRng(masterSeed);
    const queue = [];
    const dimBump = {};
    let bag = [];
    const tagKeys = ALL_TAGS.map(t => t.tagKey);
    while (queue.length < count) {
      if (bag.length === 0) bag = seededShuffle(tagKeys, rng);
      const tk = bag.pop();
      const meta = TAG_MAP[tk];
      const bump = dimBump[meta.dim] || 0;
      dimBump[meta.dim] = bump + 1;
      const levelIdx = Math.min(5, bump + 1);
      const stageSeed = ((masterSeed * 65537) + (queue.length + 1) * 9973) >>> 0;
      queue.push({ tagKey: tk, levelIdx, stageSeed, lvlLabel: `L${levelIdx + 1}` });
    }
    return queue;
  }

  function encode(payload) {
    const tierIdx = Math.max(0, PK_TIER_COUNTS.indexOf(payload.count));
    const dayNum = Math.max(0, Math.min(4095, Math.floor(Date.now() / 86400000) - PK_EPOCH_DAY));
    const bits = [];
    const push = (val, n) => {
      const v = Math.max(0, Math.floor(val));
      for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
    };
    push(3, 3); // v3 tag-based
    push(tierIdx, 3);
    push(dayNum, 12);
    push(payload.masterSeed & 0xFFFF, 16);
    push(Math.min(4095, payload.totalDeciSec), 12);
    const gMap = { S: 0, A: 1, B: 2, C: 3, D: 3 };
    payload.stages.forEach(st => {
      push(gMap[st.grade] ?? 2, 2);
      push(Math.min(100, Math.max(0, st.score)), 7);
    });
    while (bits.length % 5 !== 0) bits.push(0);
    let csum = 17, body = '';
    for (let i = 0; i < bits.length; i += 5) {
      let chunk = 0;
      for (let b = 0; b < 5; b++) chunk = (chunk << 1) | bits[i + b];
      csum = (csum + chunk) & 31;
      body += PK_ALPHABET[chunk];
    }
    const fullCode = `PK-${body}${PK_ALPHABET[csum]}`;
    const shortId = `PK-${body.slice(0, 6)}${PK_ALPHABET[csum]}`;
    return { fullCode, shortId };
  }

  function decode(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;
    const m = rawText.toUpperCase().match(/PK-([2-9A-HJ-NP-Z]{10,})/);
    if (!m) return null;
    const token = m[1];
    const body = token.slice(0, -1);
    const checkChar = token.slice(-1);
    let csum = 17;
    const bits = [];
    for (let i = 0; i < body.length; i++) {
      const v = PK_ALPHABET.indexOf(body[i]);
      if (v < 0) return null;
      csum = (csum + v) & 31;
      for (let b = 4; b >= 0; b--) bits.push((v >>> b) & 1);
    }
    if (PK_ALPHABET[csum] !== checkChar) return null;
    let ptr = 0;
    const read = (n) => {
      let val = 0;
      for (let i = 0; i < n; i++) val = (val << 1) | (bits[ptr++] || 0);
      return val;
    };
    const ver = read(3);
    if (ver !== 3) return null;
    const tierIdx = read(3);
    const count = PK_TIER_COUNTS[tierIdx] || 3;
    const dayNum = read(12);
    const masterSeed = read(16);
    const totalDeciSec = read(12);
    const items = buildQueueFromSeed(count, masterSeed);
    const gArr = ['S', 'A', 'B', 'C'];
    const hostStages = items.map(() => ({ grade: gArr[read(2)] || 'B', score: read(7) }));
    const nowDay = Math.floor(Date.now() / 86400000) - PK_EPOCH_DAY;
    const expired = (nowDay - dayNum) > 7;
    const hostOverall = Math.round(hostStages.reduce((s, x) => s + x.score, 0) / hostStages.length);
    return {
      shortId: `PK-${body.slice(0, 6)}${checkChar}`,
      fullCode: `PK-${token}`,
      count,
      masterSeed,
      totalSec: (totalDeciSec / 10).toFixed(1),
      items,
      hostStages,
      hostOverall,
      expired
    };
  }
  return { buildQueueFromSeed, encode, decode };
})();

// =====================================================================
// 9. P1-1 限时题公共反馈组件（右上角秒数+缩短圆环，剩1s变橙；对绿+1 / 错红描绿边 / 超时变灰分开统计）
// =====================================================================
const TimedTrialHelper = {
  ringHtml(idPrefix = 'tq') {
    const r = 9, c = (2 * Math.PI * r).toFixed(2);
    return `
      <div class="q-ring-badge" id="${idPrefix}RingWrap">
        <svg width="22" height="22" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="3"/>
          <circle id="${idPrefix}RingArc" cx="12" cy="12" r="${r}" fill="none" stroke="#2563EB" stroke-width="3"
            stroke-dasharray="${c}" stroke-dashoffset="0" stroke-linecap="round" transform="rotate(-90 12 12)"/>
        </svg>
        <span class="q-ring-sec" id="${idPrefix}RingSec">--</span>
      </div>
    `;
  },
  startCountdown(idPrefix, limitMs, onTimeout) {
    const wrap = document.getElementById(`${idPrefix}RingWrap`);
    const arc = document.getElementById(`${idPrefix}RingArc`);
    const secEl = document.getElementById(`${idPrefix}RingSec`);
    if (limitMs <= 0) {
      if (wrap) wrap.style.display = 'none';
      return { stop() {} };
    }
    if (wrap) wrap.style.display = 'inline-flex';
    const r = 9, circum = 2 * Math.PI * r;
    const startVirtual = GameClock.now();
    let ended = false;

    const updateUi = () => {
      if (ended) return;
      const elapsed = GameClock.now() - startVirtual;
      const remain = Math.max(0, limitMs - elapsed);
      const ratio = remain / limitMs;
      const secTxt = (remain / 1000).toFixed(1) + 's';
      if (secEl) secEl.textContent = secTxt;
      if (arc) {
        arc.style.strokeDashoffset = (circum * (1 - ratio)).toFixed(2);
        arc.style.stroke = remain <= 1000 ? '#F59E0B' : '#2563EB';
      }
      if (wrap) wrap.classList.toggle('warn', remain <= 1000);
      if (remain <= 0) {
        ended = true;
        GameClock.clear(ivId);
        onTimeout();
      }
    };
    updateUi();
    const ivId = GameClock.setInterval(updateUi, 45);
    return {
      stop() {
        ended = true;
        GameClock.clear(ivId);
      },
      getElapsedMs() {
        return Math.max(80, Math.round(GameClock.now() - startVirtual));
      }
    };
  },
  showFeedback({ shellEl, chosenBtn, correctBtn, isCorrect, isTimeout, onAfter }) {
    if (isTimeout) {
      SoundEngine.err();
      if (shellEl) {
        shellEl.classList.add('state-timeout', 'shake-err');
        const stamp = document.createElement('div');
        stamp.className = 'timeout-stamp';
        stamp.textContent = '超时';
        shellEl.appendChild(stamp);
      }
      if (correctBtn) correctBtn.classList.add('fb-correct-outline');
      addTimeout(() => {
        if (shellEl) {
          shellEl.classList.remove('state-timeout', 'shake-err');
          shellEl.querySelectorAll('.timeout-stamp').forEach(n => n.remove());
        }
        if (correctBtn) correctBtn.classList.remove('fb-correct-outline');
        onAfter();
      }, 310);
      return;
    }
    if (isCorrect) {
      if (chosenBtn) chosenBtn.classList.add('fb-ok');
      if (shellEl) {
        const p = document.createElement('div');
        p.className = 'float-plus-one';
        p.textContent = '+1';
        shellEl.appendChild(p);
        addTimeout(() => p.remove(), 340);
      }
      addTimeout(() => {
        if (chosenBtn) chosenBtn.classList.remove('fb-ok');
        onAfter();
      }, 190);
    } else {
      if (shellEl) shellEl.classList.add('shake-err');
      if (chosenBtn) chosenBtn.classList.add('fb-err');
      if (correctBtn) correctBtn.classList.add('fb-correct-outline');
      addTimeout(() => {
        if (shellEl) shellEl.classList.remove('shake-err');
        if (chosenBtn) chosenBtn.classList.remove('fb-err');
        if (correctBtn) correctBtn.classList.remove('fb-correct-outline');
        onAfter();
      }, 310);
    }
  }
};
