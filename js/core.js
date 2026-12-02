// =====================================================================
// V7.0 A套粘土拟态核心层：设计令牌色板、录音棚WebAudio、P0暂停时钟、15框架注册表、30条短评库、HudBridge、低端机帧率降级
// =====================================================================

const PALETTE = ['#7C3AED', '#DB2777', '#F59E0B', '#10B981', '#4A90D9'];

// 第 1 & 7 节铁律：五维固定顺序与五维色（自顶部顺时针：注意力 -> 记忆力 -> 反应力 -> 抑制力 -> 灵活性，全产品不得换序！）
const DIMS = [
  { key: 'attention',   label: '注意力', short: '注意力', icon: '🎯', color: '#7C3AED', tint: 'rgba(124, 58, 237, 0.15)', border: '#7C3AED' },
  { key: 'memory',      label: '记忆力', short: '记忆力', icon: '🧠', color: '#DB2777', tint: 'rgba(219, 39, 119, 0.15)', border: '#DB2777' },
  { key: 'speed',       label: '反应力', short: '反应力', icon: '⚡', color: '#F59E0B', tint: 'rgba(245, 158, 11, 0.15)', border: '#F59E0B' },
  { key: 'inhibition',  label: '抑制力', short: '抑制力', icon: '🛡️', color: '#10B981', tint: 'rgba(16, 185, 129, 0.15)', border: '#10B981' },
  { key: 'flexibility', label: '灵活性', short: '灵活性', icon: '🔀', color: '#4A90D9', tint: 'rgba(74, 144, 217, 0.15)', border: '#4A90D9' }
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

// 2. 录音棚级 WebAudio 声学与震动引擎
// （V6.2：零抖动前瞻音序器 + 立体声厅堂混响 Convolver + 物理泛音木琴/毛毡钢琴合成 + 趣味情境专属音效库）
const SoundEngine = (() => {
  let ctx = null, masterOut = null, dryBus = null, wetBus = null, bgmBus = null, noiseBuf = null;
  let lookaheadTimer = null, nextNoteTime = 0, bgmStep = 0;
  let bgmEnabled = localStorage.getItem('pf_bgm') !== '0';
  let sfxEnabled = localStorage.getItem('pf_sfx') !== '0';
  let vibEnabled = localStorage.getItem('pf_vib') !== '0';
  let currentScene = 'home'; // 'home' | 'fast' | 'calm'
  let ducked = false;
  const REF_AMP = 0.26;
  const dbToAmp = (db) => REF_AMP * Math.pow(10, db / 20);
  const activeVoices = {};
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];
  const XYLO_MAJOR = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50, 1174.66, 1318.51, 1396.91, 1567.98];

  function buildImpulseAndNoise(c) {
    try {
      const sr = c.sampleRate || 44100;
      // 1.15s 温暖立体声房间脉冲混响（消除干涩电子味，赋予真实木琴/钢琴空气感）
      const irLen = Math.floor(sr * 1.15);
      const ir = c.createBuffer(2, irLen, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          const env = Math.pow(1 - t, 2.8);
          const white = Math.random() * 2 - 1;
          lp = lp * 0.68 + white * 0.32;
          data[i] = lp * env * 0.55;
        }
      }
      const conv = c.createConvolver();
      conv.buffer = ir;

      // 0.28s 物理瞬态噪声源（用于木槌敲击、快门咔嚓、拳风闪避、沙锤律动）
      const nLen = Math.floor(sr * 0.28);
      noiseBuf = c.createBuffer(1, nLen, sr);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
      return conv;
    } catch {
      return null;
    }
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -15; comp.knee.value = 14; comp.ratio.value = 3.5;
      comp.connect(ctx.destination);

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 4600;
      warmFilter.Q.value = 0.5;
      warmFilter.connect(comp);

      dryBus = ctx.createGain();
      dryBus.gain.value = 0.80;
      dryBus.connect(warmFilter);

      masterOut = ctx.createGain();
      masterOut.gain.value = 1.0;
      masterOut.connect(dryBus);

      const conv = buildImpulseAndNoise(ctx);
      if (conv) {
        wetBus = ctx.createGain();
        wetBus.gain.value = 0.26;
        masterOut.connect(conv);
        conv.connect(wetBus);
        wetBus.connect(warmFilter);
      }

      bgmBus = ctx.createGain();
      bgmBus.gain.value = ducked ? 0.45 : 1.0;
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

  // 支持精确绝对时间戳 atTime 调度的多泛音物理乐器发声器
  function playInstrument({ dest, freq, dur, db, atTime, timbre = 'marimba', slideTo = null, tag = 'sfx' }) {
    const c = ensureCtx();
    if (!c || !masterOut || !freq || freq <= 0) return;
    if (tag !== 'bgm') {
      const cur = activeVoices[tag] || 0;
      if (cur >= 6) return;
      activeVoices[tag] = cur + 1;
      setTimeout(() => { activeVoices[tag] = Math.max(0, (activeVoices[tag] || 1) - 1); }, dur * 1000 + 60);
    }
    const t0 = Math.max(c.currentTime, atTime || c.currentTime);
    const amp = dbToAmp(db);
    const out = dest || masterOut;

    // 基频振荡器
    const osc1 = c.createOscillator();
    const g1 = c.createGain();
    osc1.type = timbre === 'pad' || timbre === 'piano' || timbre === 'bass' ? 'sine' : 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc1.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);

    const attack = timbre === 'pad' ? Math.min(0.24, dur * 0.35)
      : timbre === 'piano' ? 0.010
      : timbre === 'bass' ? 0.014
      : 0.005;

    g1.gain.setValueAtTime(0.0001, t0);
    g1.gain.linearRampToValueAtTime(amp, t0 + attack);
    g1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc1.connect(g1);
    g1.connect(out);
    osc1.start(t0);
    osc1.stop(t0 + dur + 0.02);

    // 真实乐器泛音层：马林巴 4倍频瞬态木腔共鸣 / 毛毡钢琴 2倍频+3倍频温暖泛音 / 钢片琴清亮泛音
    if (timbre === 'marimba' || timbre === 'xylo') {
      const osc2 = c.createOscillator();
      const g2 = c.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * (timbre === 'xylo' ? 3 : 4), t0);
      const hDur = Math.min(dur * 0.38, 0.065);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(amp * (timbre === 'xylo' ? 0.32 : 0.24), t0 + 0.003);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + hDur);
      osc2.connect(g2);
      g2.connect(out);
      osc2.start(t0);
      osc2.stop(t0 + hDur + 0.015);
    } else if (timbre === 'piano' || timbre === 'celesta') {
      const osc2 = c.createOscillator();
      const g2 = c.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t0);
      const hDur = dur * (timbre === 'celesta' ? 0.65 : 0.45);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(amp * (timbre === 'celesta' ? 0.26 : 0.16), t0 + 0.006);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + hDur);
      osc2.connect(g2);
      g2.connect(out);
      osc2.start(t0);
      osc2.stop(t0 + hDur + 0.02);
    }
  }

  // 物理噪声瞬态（沙锤、快门、翻牌纸张声、拳风闪避）
  function playNoiseBurst({ dest, atTime, dur = 0.045, filterType = 'bandpass', freq = 2400, q = 1.8, db = -14 }) {
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const t0 = Math.max(c.currentTime, atTime || c.currentTime);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const flt = c.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t0);
    flt.Q.value = q;
    const g = c.createGain();
    const amp = dbToAmp(db);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest || masterOut);
    src.start(t0);
    src.stop(t0 + dur + 0.01);
  }

  // ===================================================================
  // 三套高品质长乐句编曲（彻底告别单调滴滴声，带呼吸留白、和声铺底与轻打击乐）
  // ===================================================================
  // 1) 主页/大厅：温暖咖啡馆毛毡钢琴 + 八音盒清亮泛音（Cmaj9 -> Am9 -> Fmaj7 -> G13，32拍循环）
  const HOME_CHORDS = [
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 261.63, 349.23, 440.00], // Fmaj7
    [196.00, 293.66, 349.23, 493.88]  // G7
  ];
  const HOME_MEL = [
    659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
    523.25, 0, 659.25, 523.25, 493.88, 0, 440.00, 0,
    523.25, 587.33, 659.25, 0, 783.99, 0, 880.00, 659.25,
    783.99, 0, 659.25, 587.33, 523.25, 0, 0, 0
  ];

  // 2) 闯关/动作（警察抓小偷、分拣、快判等）：任天堂风轻快玫瑰木马林巴 + 拨弦贝斯 + 轻沙锤（32拍丰富旋律）
  const FAST_MEL = [
    523.25, 659.25, 783.99, 0, 880.00, 783.99, 659.25, 523.25,
    587.33, 0, 659.25, 783.99, 587.33, 0, 493.88, 0,
    523.25, 659.25, 783.99, 1046.50, 880.00, 0, 783.99, 659.25,
    587.33, 659.25, 783.99, 587.33, 523.25, 0, 392.00, 0
  ];
  const FAST_BASS = [
    130.81, 0, 196.00, 0, 164.81, 0, 196.00, 0,
    146.83, 0, 220.00, 0, 196.00, 0, 246.94, 0,
    130.81, 0, 196.00, 0, 174.61, 0, 220.00, 0,
    146.83, 0, 196.00, 0, 130.81, 0, 196.00, 0
  ];

  // 3) 侦探看图/深度记忆：空灵温暖电钢和声垫 + 偶发水晶泛音（绝不干扰记忆编码）
  const CALM_CHORDS = [
    [293.66, 440.00, 523.25], // Dm7
    [196.00, 392.00, 493.88], // Gmaj
    [261.63, 392.00, 493.88], // Cmaj7
    [220.00, 329.63, 493.88]  // Am9
  ];
  const CALM_BELLS = [0, 783.99, 0, 659.25, 0, 880.00, 0, 587.33];

  function getStepSec() {
    if (currentScene === 'fast') return 0.22; // ~136 BPM 轻快8分音符
    if (currentScene === 'calm') return 0.85; // 舒缓深呼吸节拍
    return 0.29; // ~103 BPM 咖啡馆惬意律动
  }

  function scheduleBgmStep(step, time) {
    if (!bgmBus) return;
    if (currentScene === 'home') {
      const idx = step % 32;
      if (idx % 8 === 0) {
        const chord = HOME_CHORDS[(idx >> 3) % HOME_CHORDS.length];
        playInstrument({ dest: bgmBus, freq: chord[0] * 0.5, dur: 1.5, db: -16.5, atTime: time, timbre: 'bass', tag: 'bgm' });
        chord.forEach((f, ci) => {
          playInstrument({ dest: bgmBus, freq: f, dur: 1.35, db: -19.5, atTime: time + ci * 0.025, timbre: 'piano', tag: 'bgm' });
        });
      }
      const mel = HOME_MEL[idx];
      if (mel > 0) {
        playInstrument({ dest: bgmBus, freq: mel, dur: 0.46, db: -14.8, atTime: time, timbre: 'celesta', tag: 'bgm' });
      }
    } else if (currentScene === 'fast') {
      const idx = step % 32;
      const mel = FAST_MEL[idx];
      const bass = FAST_BASS[idx];
      if (mel > 0) {
        playInstrument({ dest: bgmBus, freq: mel, dur: 0.26, db: -13.8, atTime: time, timbre: 'marimba', tag: 'bgm' });
      }
      if (bass > 0) {
        playInstrument({ dest: bgmBus, freq: bass, dur: 0.28, db: -15.2, atTime: time, timbre: 'bass', tag: 'bgm' });
      }
      // 极轻柔木质沙锤律动
      if (idx % 2 === 1) {
        playNoiseBurst({ dest: bgmBus, atTime: time, dur: 0.032, filterType: 'highpass', freq: 5200, q: 0.8, db: -25 });
      }
    } else {
      const idx = step % 8;
      if (idx % 2 === 0) {
        const chord = CALM_CHORDS[(idx >> 1) % CALM_CHORDS.length];
        chord.forEach(f => {
          playInstrument({ dest: bgmBus, freq: f, dur: 1.65, db: -20.5, atTime: time, timbre: 'pad', tag: 'bgm' });
        });
      }
      const bell = CALM_BELLS[idx];
      if (bell > 0) {
        playInstrument({ dest: bgmBus, freq: bell, dur: 0.95, db: -19.0, atTime: time + 0.12, timbre: 'celesta', tag: 'bgm' });
      }
    }
  }

  function startBgmLoop() {
    stopBgmLoop();
    if (!bgmEnabled) return;
    const c = ensureCtx();
    if (!c) return;
    nextNoteTime = c.currentTime + 0.05;
    lookaheadTimer = setInterval(() => {
      if (!bgmEnabled || !ctx || ctx.state !== 'running') return;
      if (GameClock.isPaused()) {
        nextNoteTime = ctx.currentTime + 0.08;
        return;
      }
      const stepSec = getStepSec();
      while (nextNoteTime < ctx.currentTime + 0.22) {
        scheduleBgmStep(bgmStep++, nextNoteTime);
        nextNoteTime += stepSec;
      }
    }, 70);
  }

  function stopBgmLoop() {
    if (lookaheadTimer) { clearInterval(lookaheadTimer); lookaheadTimer = null; }
  }

  return {
    unlock() { const c = ensureCtx(); if (c && bgmEnabled && !lookaheadTimer) startBgmLoop(); },
    // FIX-18：切后台/锁屏彻底静音挂起 AudioContext，回前台按开关恢复
    suspendForBg() {
      if (ctx && ctx.state === 'running') {
        try { ctx.suspend(); } catch {}
      }
    },
    resumeFromBg() {
      if (ctx && ctx.state === 'suspended' && (bgmEnabled || sfxEnabled)) {
        try { ctx.resume(); } catch {}
      }
    },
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
        bgmBus.gain.linearRampToValueAtTime(ducked ? 0.45 : 1.0, now + 0.30);
      }
    },
    toggleBgm() { bgmEnabled = !bgmEnabled; localStorage.setItem('pf_bgm', bgmEnabled ? '1' : '0'); if (bgmEnabled) { ensureCtx(); startBgmLoop(); } else stopBgmLoop(); return bgmEnabled; },
    toggleSfx() { sfxEnabled = !sfxEnabled; localStorage.setItem('pf_sfx', sfxEnabled ? '1' : '0'); if (sfxEnabled) this.click(); return sfxEnabled; },
    toggleVib() { vibEnabled = !vibEnabled; localStorage.setItem('pf_vib', vibEnabled ? '1' : '0'); if (vibEnabled) vibrate(18); return vibEnabled; },

    // 清脆圆润木质点击声
    click() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 680, dur: 0.065, db: -5.5, atTime: c.currentTime, timbre: 'marimba', slideTo: 860, tag: 'click' });
    },
    // 纸质盲盒/图鉴翻面声
    cardFlip() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playNoiseBurst({ atTime: c.currentTime, dur: 0.05, filterType: 'bandpass', freq: 1900, q: 1.4, db: -11 });
      playInstrument({ freq: 480, dur: 0.07, db: -5.5, atTime: c.currentTime, timbre: 'marimba', slideTo: 740, tag: 'flip' });
    },
    // 传送带分拣滑入声
    itemSlide() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playNoiseBurst({ atTime: c.currentTime, dur: 0.045, filterType: 'bandpass', freq: 1400, q: 1.2, db: -13 });
      playInstrument({ freq: 390, dur: 0.075, db: -4.8, atTime: c.currentTime, timbre: 'marimba', slideTo: 620, tag: 'slide' });
    },
    // 《警察抓小偷》小偷潜行跑动木琴音（参考视频同款俏皮木琴递进）
    stepRun(stepIdx = 0) {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const sneakScale = [392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 987.77, 1046.50, 1174.66];
      const f = sneakScale[stepIdx % sneakScale.length];
      playInstrument({ freq: f, dur: 0.16, db: -1.5, atTime: c.currentTime, timbre: 'marimba', tag: 'stepRun' });
    },
    // 《警察抓小偷》警察追捕大调木琴爬升音阶（完全复刻参考视频连点爬音爽感！）
    policeStep(stepIdx = 0) {
      vibrate(10);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const f = XYLO_MAJOR[Math.min(XYLO_MAJOR.length - 1, Math.max(0, stepIdx))];
      playInstrument({ freq: f, dur: 0.19, db: 1.0, atTime: c.currentTime, timbre: 'xylo', tag: 'policeStep' });
    },
    // 《警察抓小偷》终点抓捕归案欢呼音效
    arrestSuccess() {
      vibrate([18, 30, 26]);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const t = c.currentTime;
      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
        playInstrument({ freq: f, dur: i === 4 ? 0.52 : 0.16, db: 2.0, atTime: t + i * 0.065, timbre: 'xylo', tag: 'arrest' });
      });
    },
    // 地鼠探头/揪出啵啵声
    gopherPop(isCatch = false) {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({
        freq: isCatch ? 480 : 310,
        slideTo: isCatch ? 880 : 540,
        dur: 0.11,
        db: isCatch ? 0.8 : -3.0,
        atTime: c.currentTime,
        timbre: 'marimba',
        tag: 'gopher'
      });
    },
    // 流星快门咔嚓声
    shutterSnap() {
      vibrate(14);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playNoiseBurst({ atTime: c.currentTime, dur: 0.038, filterType: 'highpass', freq: 2800, q: 1.2, db: -7 });
      playInstrument({ freq: 1046.5, dur: 0.16, db: 1.0, atTime: c.currentTime + 0.015, timbre: 'celesta', tag: 'shutter' });
    },
    // 星球插旗/飞镖钉入声
    knifeHit() {
      vibrate(14);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playNoiseBurst({ atTime: c.currentTime, dur: 0.03, filterType: 'bandpass', freq: 1600, q: 2.0, db: -8 });
      playInstrument({ freq: 240, slideTo: 110, dur: 0.09, db: 0.5, atTime: c.currentTime, timbre: 'marimba', tag: 'knife' });
      playInstrument({ freq: 783.99, dur: 0.12, db: -2.0, atTime: c.currentTime + 0.01, timbre: 'xylo', tag: 'knife' });
    },
    // 拳台反闪破空声
    punchDodge() {
      vibrate(12);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playNoiseBurst({ atTime: c.currentTime, dur: 0.075, filterType: 'bandpass', freq: 950, q: 1.1, db: -8 });
      playInstrument({ freq: 587.33, slideTo: 880, dur: 0.11, db: 0.5, atTime: c.currentTime + 0.02, timbre: 'xylo', tag: 'dodge' });
    },
    // 特工密码盘金属拨号声
    safeDial() {
      vibrate(8);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 1180, dur: 0.045, db: -3.5, atTime: c.currentTime, timbre: 'xylo', tag: 'dial' });
    },
    starPop(idx = 0) {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const notes = [659.25, 783.99, 1046.50];
      const f = notes[Math.max(0, Math.min(2, idx))];
      playInstrument({ freq: f, dur: 0.34, db: 1.5, atTime: c.currentTime, timbre: 'celesta', tag: 'star' });
    },
    // V7.9：大调音阶连击逐级升调（Do→Re→Mi→Fa→Sol→La→Si→High Do）+ Fever 暴走泛音
    ok(streak = 1) {
      vibrate(streak >= 5 ? 14 : 11);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const idx = Math.min(XYLO_MAJOR.length - 1, Math.max(0, streak - 1));
      const base = XYLO_MAJOR[idx];
      const boostDb = streak >= 10 ? 1.8 : (streak >= 5 ? 1.3 : 0.8);
      playInstrument({ freq: base, dur: 0.16, db: boostDb, atTime: c.currentTime, timbre: 'xylo', tag: 'ok' });
      if (streak >= 5) {
        playInstrument({ freq: base * 1.5, dur: 0.20, db: -3.2, atTime: c.currentTime + 0.03, timbre: 'celesta', tag: 'ok' });
      } else if (streak >= 3) {
        playInstrument({ freq: base * 1.5, dur: 0.16, db: -5.0, atTime: c.currentTime + 0.035, timbre: 'celesta', tag: 'ok' });
      }
      if (streak === 5 || streak === 10 || (streak > 10 && streak % 5 === 0)) this.combo(streak);
    },
    combo(streak = 3) {
      if (streak >= 5) vibrate(20);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const t = c.currentTime;
      const root = streak >= 8 ? 659.25 : streak >= 5 ? 587.33 : 523.25;
      [1, 1.25, 1.5].forEach((mul, i) => {
        playInstrument({ freq: root * mul, dur: 0.15, db: 1.4, atTime: t + i * 0.045, timbre: 'celesta', tag: 'combo' });
      });
    },
    // 柔和低频木鼓轻顿声（不刺耳）
    err() {
      vibrate(18);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 185, slideTo: 108, dur: 0.15, db: -2.5, atTime: c.currentTime, timbre: 'marimba', tag: 'err' });
      playInstrument({ freq: 130, slideTo: 82, dur: 0.14, db: -4.5, atTime: c.currentTime, timbre: 'bass', tag: 'err' });
    },
    holdStopTone() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 310, slideTo: 220, dur: 0.10, db: -4.5, atTime: c.currentTime, timbre: 'marimba', tag: 'hold' });
    },
    countdownFinal(secLeft) {
      this.setDucking(secLeft <= 5 && secLeft > 0);
      if (!sfxEnabled || secLeft <= 0) return;
      const c = ensureCtx(); if (!c) return;
      if (secLeft <= 3) {
        const pitch = secLeft === 1 ? 987.77 : (secLeft % 2 === 0 ? 783.99 : 659.25);
        const db = secLeft === 1 ? 1.6 : (secLeft === 2 ? 0.2 : -1.2);
        playInstrument({ freq: pitch, dur: 0.075, db, atTime: c.currentTime, timbre: 'xylo', tag: 'cdFinal' });
      } else {
        playInstrument({ freq: 587.33, dur: 0.06, db: -4.5, atTime: c.currentTime, timbre: 'marimba', tag: 'cdFinal' });
      }
    },
    countdownStart(num) {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: num <= 1 ? 880 : 587.33, dur: 0.12, db: -0.5, atTime: c.currentTime, timbre: 'celesta', tag: 'cdStart' });
    },
    roundClear() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const t = c.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        playInstrument({ freq: f, dur: i === 2 ? 0.28 : 0.14, db: 1.2, atTime: t + i * 0.09, timbre: 'celesta', tag: 'round' });
      });
    },
    gameClear(grade = 'A') {
      this.setDucking(false);
      vibrate([20, 40, 26]);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const t = c.currentTime;
      const notes = (grade === 'S' || grade === 'A')
        ? [523.25, 659.25, 783.99, 987.77, 1046.50]
        : [440.00, 523.25, 659.25, 783.99];
      notes.forEach((f, i) => {
        playInstrument({ freq: f, dur: i === notes.length - 1 ? 0.85 : 0.22, db: 2.2, atTime: t + i * 0.11, timbre: 'celesta', tag: 'win' });
      });
    },
    rankUp() {
      vibrate([28, 45, 28, 45, 40]);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      const t = c.currentTime;
      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
        playInstrument({ freq: f, dur: i === 4 ? 1.15 : 0.24, db: 2.5, atTime: t + i * 0.13, timbre: 'celesta', tag: 'rank' });
      });
    },
    signal() {
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 880, slideTo: 1046.5, dur: 0.13, db: 0, atTime: c.currentTime, timbre: 'celesta', tag: 'sig' });
    },
    swap() {
      vibrate(12);
      if (!sfxEnabled) return;
      const c = ensureCtx(); if (!c) return;
      playInstrument({ freq: 330, slideTo: 495, dur: 0.085, db: -4.5, atTime: c.currentTime, timbre: 'marimba', tag: 'swap' });
    }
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
    'bubble_pop:main': 1.00,
    'disc_tap:hold_back': 1.05,
    'color_stroop:main': 1.08,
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
    'tujian_quiz:main': 1.05,
    'seq_grid:schulte': 1.00,
    'seq_grid:alt': 1.05,
    'seq_grid:reverse': 1.10,
    'rule_shift:main': 1.10,
    'card_24:main': 1.10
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
  // 主场：反应力（含规范范例首推《气泡快戳》）
  {
    id: 'bubble_pop', name: '气泡快戳', icon: '🫧', homeDim: 'speed',
    desc: '只戳带白边的粉气泡 · 戳错不扣分连击重数',
    tags: [
      {
        tagId: 'main', name: '快戳', shortTitle: '气泡快戳', singleFramework: true, dim: 'speed', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '只戳粉色气泡，别碰蓝色！',
        ruleMainHtml: '只戳 <span class="kw-pink">粉色<i class="kw-shape-dot pink"></i></span> 气泡，别碰 <span class="kw-blue">蓝色<i class="kw-shape-dot blue"></i></span>！',
        ruleSubText: '戳错不扣分，连击重新数',
        gestureText: '👆 轻戳白色描边的粉气泡',
        demoDesc: '三档粘土气泡满44热区，粉气泡带白描边与高光',
        levels: ['L1 轻快20秒', 'L2 标准24秒', 'L3 进阶25秒', 'L4 彩泡26秒', 'L5 疾速28秒', 'L6 满屏30秒']
      }
    ]
  },
  {
    id: 'quick_sort', name: '极速分拣', icon: '📦', homeDim: 'speed',
    desc: '传送带物资滑落 · 左右拨入对应货箱',
    tags: [
      {
        tagId: 'main', name: '分拣', shortTitle: '极速分拣', singleFramework: true, dim: 'speed', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '物资滑落，左拨进左箱、右拨进右箱！',
        ruleMainHtml: '物资滑落，左拨左箱、右拨右箱！',
        ruleSubText: '滑动或点货箱均可快速归类',
        gestureText: '👆 左右滑动或轻点下方货箱',
        demoDesc: '看清左右货箱标识，滑动或点击高速归类',
        levels: ['L1 果蔬分流', 'L2 陆空萌兽', 'L3 冰热美食', 'L4 换箱挑战', 'L5 极速换箱', 'L6 双换王牌']
      }
    ]
  },
  // V77 提审定版：下线《圆盘点按/躲炸弹》（已归档至 archive/retired-games-v77.md），保留《颜色字大作战》主力抑制力
  {
    id: 'color_stroop', name: '别看错颜色', icon: '🎨', homeDim: 'inhibition',
    desc: '高对比四原色 Stroop 升级版 · 抗阅读惯性干扰',
    tags: [
      {
        tagId: 'main', name: '别看错颜色', shortTitle: '别看错颜色', singleFramework: true, dim: 'inhibition', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '按指令选【字的颜色】或【字的含义】！',
        ruleMainHtml: '按指令选【字的颜色】，别被字义带偏！',
        ruleSubText: '左右双大键极速二选一，连对4题升倍率',
        gestureText: '👆 看清顶部指令，点下方对应颜色',
        demoDesc: '红蓝绿黄高对比四原色，L4+解锁双指令切换',
        levels: ['L1 35秒 · 2选1', 'L2 40秒 · 2选1', 'L3 40秒 · 2选1', 'L4 45秒 · 2选1切义', 'L5 45秒 · 2选1快切', 'L6 45秒 · 2选1超频']
      }
    ]
  },
  {
    id: 'binary_judge', name: '左右秒判', icon: '🕹️', homeDim: 'speed',
    desc: '收银验算 / 挑大宝石 / 调色验色 / 门牌分流',
    tags: [
      {
        tagId: 'math', name: '口算', shortTitle: '闪电口算', dim: 'speed', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '算式对就点勾，算错就点叉！',
        ruleMainHtml: '算式对就点勾，算错就点叉！',
        ruleSubText: '左右键位固定，看准秒判',
        gestureText: '👆 左点错、右点对',
        demoDesc: '每单限时 3 秒，左右键固定不乱跳',
        levels: ['L1 加减15单', 'L2 乘除18单', 'L3 混合20单', 'L4 两步22单', 'L5 括号24单', 'L6 极速26单']
      },
      {
        tagId: 'compare', name: '比大小', shortTitle: '比大小', dim: 'speed', metricUnit: 'ms', smallerBetter: true, evalLevel: 2,
        goalText: '直接点数值更大的那张卡！',
        ruleMainHtml: '直接点数值更大的那张卡！',
        ruleSubText: '点错不扣已得分，连对加分',
        gestureText: '👆 直接点击更大的数字卡',
        demoDesc: '左右两张数字卡，直接点更大的那张',
        levels: ['L1 整数16颗', 'L2 近距18颗', 'L3 小数20颗', 'L4 算式20颗', 'L5 混合22颗', 'L6 字号陷阱']
      },
      {
        tagId: 'stroop', name: '颜色', shortTitle: '调色验色', dim: 'speed', metricUnit: 'ms', smallerBetter: true, evalLevel: 2,
        goalText: '看墨水真实颜色，别看字义！',
        ruleMainHtml: '看墨水真实颜色，别看字义！',
        ruleSubText: '选错不扣已得分，稳中求快',
        gestureText: '👆 按字本身的颜色点色块',
        demoDesc: '“红”字染成蓝色时点蓝色色块',
        levels: ['L1 入门15题', 'L2 标准18题', 'L3 快判20题', 'L4 底色干扰', 'L5 7色极速', 'L6 大师28题']
      },
      {
        tagId: 'odd_even', name: '奇偶', shortTitle: '门牌奇偶', dim: 'speed', metricUnit: 'ms', smallerBetter: true, evalLevel: 2,
        goalText: '看上方提问，底部选否或是！',
        ruleMainHtml: '看上方提问，底部选否或是！',
        ruleSubText: '左右否/是固定，留意换题',
        gestureText: '👆 左固定否、右固定是',
        demoDesc: '顶部提问中途翻转，底部永久固定为左否右是',
        levels: ['L1 慢切16号', 'L2 标准20号', 'L3 快切22号', 'L4 三位数24', 'L5 高频切换', 'L6 极速28号']
      }
    ]
  },

  // 主场：注意力
  {
    id: 'find_diff', name: '找不同', icon: '🕵️', homeDim: 'attention',
    desc: '侦探放大镜：一眼揪出队列里的伪装卧底',
    tags: [
      { tagId: 'emoji', name: '表情', shortTitle: '找不同', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2, goalText: '揪出队列里唯一不同的表情！', ruleMainHtml: '揪出队列里唯一不同的表情！', ruleSubText: '找对立即换屏，越稳分越高', gestureText: '👆 点击唯一不同的表情', demoDesc: '眉眼嘴角微差分辨（系数 1.08）', levels: DEFAULT_L6 },
      { tagId: 'geo', name: '几何', shortTitle: '找不同', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2, goalText: '揪出阵列里唯一不同的图形！', ruleMainHtml: '揪出阵列里唯一不同的图形！', ruleSubText: '找对立即换屏，越稳分越高', gestureText: '👆 点击唯一不同的图形', demoDesc: '几何纹章差异最直观（系数 1.00）', levels: DEFAULT_L6 },
      { tagId: 'man', name: '小人', shortTitle: '找不同', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2, goalText: '揪出动作唯一不同的小人！', ruleMainHtml: '揪出动作唯一不同的小人！', ruleSubText: '找对立即换屏，越稳分越高', gestureText: '👆 点击动作不同的小人', demoDesc: '体操手脚差一处（系数 1.05）', levels: DEFAULT_L6 },
      { tagId: 'text', name: '汉字', shortTitle: '找不同', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2, goalText: '揪出矩阵里唯一差一笔的字！', ruleMainHtml: '揪出矩阵里唯一差一笔的字！', ruleSubText: '找对立即换屏，越稳分越高', gestureText: '👆 点击唯一不同的汉字', demoDesc: '形近字差一笔（系数 1.12）', levels: DEFAULT_L6 },
      { tagId: 'color', name: '色差', shortTitle: '找不同', dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2, goalText: '揪出唯一深浅不同的色块！', ruleMainHtml: '揪出唯一深浅不同的色块！', ruleSubText: '找对立即换屏，越稳分越高', gestureText: '👆 点击深浅不同的色块', demoDesc: '同色系微弱色阶差（系数 1.18）', levels: DEFAULT_L6 }
    ]
  },
  {
    id: 'shell_game', name: '秒找骰子', icon: '🎩', homeDim: 'attention',
    desc: '街头魔术杯高速换位 · 可慢放重看一次',
    tags: [
      {
        tagId: 'main', name: '追踪', shortTitle: '秒找骰子', singleFramework: true, dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '盯紧藏红骰的杯子，停稳点它！',
        ruleMainHtml: '盯紧藏红骰的杯子，停稳点它！',
        ruleSubText: '每局可免费慢放重看一次',
        gestureText: '👆 眼神盯紧藏红骰的杯子',
        demoDesc: '每局送 1 次慢放重看机会',
        levels: ['L1 3杯热身', 'L2 3杯快手', 'L3 4杯进阶', 'L4 4杯幻影', 'L5 5杯追踪', 'L6 5杯魔术王']
      }
    ]
  },
  {
    id: 'symbol_scan', name: '一秒找同款', icon: '🛒', homeDim: 'attention',
    desc: '45秒寻宝货架扫空全部指定目标宝贝',
    tags: [
      {
        tagId: 'main', name: '寻宝', shortTitle: '一秒找同款', singleFramework: true, dim: 'attention', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '把本屏指定目标宝贝全点光！',
        ruleMainHtml: '把本屏指定目标宝贝全点光！',
        ruleSubText: '点全本屏目标自动换下一屏',
        gestureText: '👆 找出并点掉所有目标图案',
        demoDesc: '每屏目标不止一个，扫空自动换下一屏',
        levels: ['L1 4×4萌宠', 'L2 5×4路标', 'L3 5×5字牌', 'L4 5×5徽章', 'L5 5×5双宝', 'L6 轮换双宝']
      }
    ]
  },

  // 主场：抑制力（下线《反向口令》，已归档至 archive/retired-games-v77.md）
  {
    id: 'pin_needle', name: '见缝插针', icon: '🌍', homeDim: 'inhibition',
    desc: '旋转小行星看准空隙发射信号旗',
    tags: [
      {
        tagId: 'main', name: '插旗', shortTitle: '见缝插针', singleFramework: true, dim: 'inhibition', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '对准星球空隙，轻点发射信号旗！',
        ruleMainHtml: '对准星球空隙，轻点发射信号旗！',
        ruleSubText: '插进空隙即得分，别碰旧旗',
        gestureText: '👆 看准空隙轻点盘面发射',
        demoDesc: '对准底部发射轨道稳稳出手',
        levels: ['L1 8旗匀速', 'L2 11旗标准', 'L3 13旗变速', 'L4 15旗反转', 'L5 17旗混变', 'L6 20旗星主']
      }
    ]
  },

  // 主场：记忆力
  {
    id: 'tujian_quiz', name: '图鉴问答', icon: '🖼️', homeDim: 'memory',
    desc: '100张插画纯随机现场探案 · 答对点亮画册',
    tags: [
      {
        tagId: 'main', name: '探案', shortTitle: '图鉴问答', singleFramework: true, dim: 'memory', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '看图翻面四选一',
        ruleMainHtml: '观察插画细节，翻面四选一作答！',
        ruleSubText: '看图软计时不扣分，随时翻面',
        gestureText: '👆 记住细节后点按钮翻面',
        demoDesc: '100张全图库纯随机不重复出图，答错红圈核对',
        levels: ['L1 22秒/4卡', 'L2 18秒/5卡', 'L3 15秒/5卡', 'L4 12秒/5卡', 'L5 10秒/5卡', 'L6 8秒/6卡']
      }
    ]
  },
  {
    id: 'memory_grid', name: '闪光记格子', icon: '🚓', homeDim: 'memory',
    desc: '警察抓小偷路线追缉 + 偷吃地鼠瞬间抓捕',
    tags: [
      {
        tagId: 'path', name: '警察抓小偷', shortTitle: '抓小偷', dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 2,
        goalText: '记牢小偷路线，从开始追到结束！',
        ruleMainHtml: '记牢小偷路线，从开始追到结束！',
        ruleSubText: '走偏不中断，沿原路抓获他',
        gestureText: '👆 等小偷跑完，沿原路点击',
        demoDesc: '小偷连贯跑过街区后隐去踪迹，警察沿原路追捕（系数 1.15）',
        levels: ['L1 3×3街区', 'L2 4×4巷战', 'L3 4×4夜巡', 'L4 5×5迷城', 'L5 5×5神探', 'L6 6×6天网']
      },
      {
        tagId: 'instant', name: '抓地鼠', shortTitle: '抓地鼠', dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 2,
        goalText: '记住探头地鼠洞口，缩回后全点出！',
        ruleMainHtml: '记住探头地鼠洞口，缩回后全点出！',
        ruleSubText: '不限点击先后，找齐即过关',
        gestureText: '👆 记住探头洞口再逐个点击',
        demoDesc: '多只地鼠同时探头再缩回，不限点击先后（系数 1.00）',
        levels: ['L1 3×3草坪', 'L2 4×4果园', 'L3 4×4多鼠', 'L4 5×5菜地', 'L5 5×5四轮', 'L6 6×6鼠王']
      }
    ]
  },
  {
    id: 'reverse_span', name: '数字倒着点', icon: '🔐', homeDim: 'memory',
    desc: '特工电报闪现 · 从后往前倒拨金库密码',
    tags: [
      {
        tagId: 'main', name: '破译', shortTitle: '数字倒着点', singleFramework: true, dim: 'memory', metricUnit: 'pass', smallerBetter: false, evalLevel: 2,
        goalText: '记住闪过的密码，从后往前倒输！',
        ruleMainHtml: '记住闪过的密码，从后往前倒输！',
        ruleSubText: '单轮失误不中断，倒着拨号',
        gestureText: '👆 看完数字后从右往左倒输',
        demoDesc: '记忆阶段自动压低背景音，从右往左倒拨密码盘',
        levels: ['L1 3位密码', 'L2 4位密码', 'L3 5位密码', 'L4 6位密码', 'L5 7位金库', 'L6 8位绝密']
      }
    ]
  },
  {
    id: 'card_match', name: '翻牌配对', icon: '🎁', homeDim: 'memory',
    desc: '开局透视惊喜盲盒 · 两两掀开配成对',
    tags: [
      {
        tagId: 'main', name: '盲盒', shortTitle: '翻牌配对', singleFramework: true, dim: 'memory', metricUnit: 'count', smallerBetter: true, evalLevel: 2,
        goalText: '掀开两个盲盒，记住位置配成对！',
        ruleMainHtml: '掀开两个盲盒，记住位置配成对！',
        ruleSubText: '翻错自动盖回，步数少分高',
        gestureText: '👆 记住预看图案，两两掀开',
        demoDesc: '起手至少 3 对 6 只盲盒，翻开次数越少星级越高',
        levels: ['L1 3对六盒', 'L2 4对八盒', 'L3 6对十二盒', 'L4 8对萌宠盒', 'L5 10对礼盒', 'L6 10对暗移']
      }
    ]
  },

  // 主场：灵活性（24点合成置顶作为首选推荐；《规则变脸》已归档至 archive/retired-games-v77.md）
  {
    id: 'card_24', name: '24点合成', icon: '🃏', homeDim: 'flexibility',
    desc: '2×2卡片3步合成24 · 答案自动选中连算',
    tags: [
      {
        tagId: 'main', name: '24点', shortTitle: '24点合成', singleFramework: true, dim: 'flexibility', metricUnit: 'count', smallerBetter: false, evalLevel: 2,
        goalText: '点两张数字卡和运算符，合成 24！',
        ruleMainHtml: '点两张数字卡和运算符，合成 24！',
        ruleSubText: '合并后答案自动选中，直接点下个符号',
        gestureText: '👆 先点数字，再点运算符与另一张卡',
        demoDesc: '固定2×2卡位 + 有理数精确运算 + 撤回/提示一步',
        levels: ['L1 入门60秒', 'L2 熟练60秒', 'L3 进阶60秒', 'L4 挑战60秒', 'L5 专家60秒', 'L6 大师60秒']
      }
    ]
  },
  {
    id: 'seq_grid', name: '极速点数字', icon: '🚨', homeDim: 'flexibility',
    desc: '按序剪线拆弹 / 双频密码锁 / 火箭倒数点火',
    tags: [
      {
        tagId: 'schulte', name: '舒尔特', shortTitle: '舒尔特', dim: 'flexibility', metricUnit: 'time', smallerBetter: true, evalLevel: 2,
        goalText: '从 1 开始，按顺序一路点完！',
        ruleMainHtml: '从 1 开始，按顺序一路点完！',
        ruleSubText: '点错不中断进度，稳步连点',
        gestureText: '👆 从 1 开始按数字顺序点击',
        demoDesc: '点错不中断只记一次失误，5×5 在 25 秒内约 80 分',
        levels: ['L1 3×3引线', 'L2 4×4标准', 'L3 5×5经典', 'L4 彩键5×5', 'L5 6×6高密', 'L6 移位5×5']
      },
      {
        tagId: 'alt', name: '交替', shortTitle: '双频交替', dim: 'flexibility', metricUnit: 'time', smallerBetter: true, evalLevel: 2,
        goalText: '按 1、A、2、B 交替顺序点击！',
        ruleMainHtml: '按 1、A、2、B 交替顺序点击！',
        ruleSubText: '点错不中断进度，数母交替',
        gestureText: '👆 按 1 → A → 2 → B 交替点',
        demoDesc: '数字与字母双轨切换',
        levels: ['L1 3×3八键', 'L2 4×4十六键', 'L3 5×4二十键', 'L4 5×5廿四键', 'L5 混色24键', 'L6 6×6卅六键']
      },
      {
        tagId: 'reverse', name: '正反', shortTitle: '倒序点火', dim: 'flexibility', metricUnit: 'time', smallerBetter: true, evalLevel: 2,
        goalText: '从最大的数开始，倒着点回 1！',
        ruleMainHtml: '从最大的数开始，倒着点回 1！',
        ruleSubText: '点错不中断进度，倒数连点',
        gestureText: '👆 从最大数字倒着点回 1',
        demoDesc: '从最大数一路倒着点回 1',
        levels: ['L1 3×3倒数', 'L2 4×4倒数', 'L3 5×5倒数', 'L4 彩星5×5', 'L5 6×6倒数', 'L6 盲倒数5×5']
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

// V7.9 偏科反差人设 + 8 档防撞车文案库（wuwei_report_persona_copy_v1）
const REPORT_PERSONA_COPY_V1 = {
  balanceThreshold: 12,
  scoreTiers: [
    { id: 'T1', range: [0, 29], badge: '节能休眠态', comments: [
      '大脑正在深度省电模式，建议先喝口冰美式开机',
      '别慌，这不是实力不行，是你的大脑拒绝在休息日加班',
      '主打一个松弛感，胜负什么的完全不放在眼里',
      '你的反应速度和网速一样，正在努力重连中……'
    ]},
    { id: 'T2', range: [30, 44], badge: '开机预热中', comments: [
      '脑子刚开机加载到 40%，再来一把直接起飞',
      '刚才那局不算，绝对是手指还没跟上大脑的节奏',
      '属于慢热型选手，热身完毕马上就要开始发力了',
      '这分数说明你最近太累了，急需摸鱼三分钟回血',
      '低开高走才是主角剧本，下一把准备惊艳所有人'
    ]},
    { id: 'T3', range: [45, 54], badge: '随缘佛系流', comments: [
      '一半靠实力，一半靠蒙，主打一个顺其自然',
      '大脑运行平稳，偶尔卡顿，重启一下还能再战',
      '及格线就在前面招手，就差那么一点点手速',
      '你这表现像极了周一上午九点的我，灵魂还在路上',
      '说差不差，说强还得练，属于潜力股天花板',
      '主打一个重在参与，但稍微认真点就能碾压一半人',
      '手和脑子偶尔各干各的，磨合一下就能起飞'
    ]},
    { id: 'T4', range: [55, 64], badge: '人间清醒派', comments: [
      '稳稳守住人类平均线，但偏科偏得很有个性',
      '该出手时就出手，偶尔手滑纯属给对手留面子',
      '大脑 CPU 占用率仅 50%，明显还有隐藏实力没掏出来',
      '日常够用、打榜还差口气，再练两天就能群里称王',
      '刚好卡在“好像很厉害”和“也就那样”的微妙边界',
      '不卷不躺，刚刚好够在朋友面前吹一波的水平',
      '实力在线但容易分心，收起手机认真打能飙 80+'
    ]},
    { id: 'T5', range: [65, 74], badge: '实力进阶者', comments: [
      '大脑转得挺溜，已经甩开一大半还在缓冲的路人',
      '这波操作有点东西，放在微信群里妥妥的中上战力',
      '脑子够用、手速也稳，离真正的大神只差临门一脚',
      '属于平时低调、一上场就能把朋友按在地上摩擦的类型',
      '逻辑和手感双双在线，唯一缺点是还没冲进前 10%',
      '大脑散热良好，已经具备去群里发起 PK 挑衅的资格',
      '稳中带秀，建议截图发群里看看谁能打破你的纪录'
    ]},
    { id: 'T6', range: [75, 84], badge: '高能脑力怪', comments: [
      '脑子转得比电风扇还快，普通题已经拦不住你了',
      '这分数发到群里，基本可以直接开启“独孤求败”模式',
      '手眼脑三线同步，你平时是不是偷偷在练特工技能？',
      '高能预警！你的大脑配置明显高于出厂默认版本',
      '大部分人还在读题，你都已经点完下一关了',
      '强得有点不讲道理，建议把短板补一下直接冲 90+',
      '这水平不去好友榜踢馆，简直是对脑力的浪费'
    ]},
    { id: 'T7', range: [85, 94], badge: 'SSR 脑力战神', comments: [
      '确认过分数，你是全群最不好惹的大脑天花板',
      '别人靠蒙你靠碾压，这五边形简直是降维打击',
      '手速与智商双双爆表，建议立刻发群接受仰望',
      '大脑超频运行中，系统怀疑你偷偷开了 2 倍速',
      '这成绩已经够格当朋友圈里的脑力课代表了'
    ]},
    { id: 'T8', range: [95, 100], badge: '人形外挂级', comments: [
      '请停止你的外挂行为，系统已经快算不过你了',
      '全服凤毛麟角的满配大脑，建议直接截图立碑',
      '人类大脑的终极形态，群里应该没人敢接你的 PK 了',
      '无敌是多么寂寞，这五维图已经接近完美正五边形'
    ]}
  ],
  personas: {
    balanced_high: { title: '满配五边形战神', roast: '五项全能无短板，主打一个让朋友无从下嘴吐槽', pkHook: '我这五维图够工整吧，敢来同题比一比吗？' },
    balanced_mid: { title: '端水大师型大脑', roast: '哪项都不算拉胯，哪项也不想太卷，主打极致平衡', pkHook: '标准端水五边形已出炉，来看看你的长啥样？' },
    balanced_low: { title: '全员省电摸鱼脑', roast: '五个脑区整齐划一地选择了躺平，主打一个松弛', pkHook: '我的大脑正在省电模式，谁来帮我唤醒一下？' },
    attention_memory: { title: '一眼看穿但转头就忘', roast: '当下细节一个不漏，三秒之后全还给系统', pkHook: '我眼神贼尖就是记性差，敢来测测你偏科吗？' },
    attention_reaction: { title: '慢工出细活鹰眼侠', roast: '看得比谁都准，就是手指永远慢半拍才按下去', pkHook: '眼力拉满手速佛系，来测测你是快手还是鹰眼？' },
    attention_inhibition: { title: '看清了但管不住手', roast: '眼睛早就发现是坑了，手指还是诚实地踩了上去', pkHook: '大脑喊停手指偏点，群里有人比我更手痒吗？' },
    attention_flexibility: { title: '一根筋神探', roast: '盯准目标绝不走神，但规则一换当场陷入沉思', pkHook: '专注力拉满但转弯偏慢，你测出来是什么人设？' },
    memory_attention: { title: '脑内自带硬盘的迷糊蛋', roast: '记性好到能背菜单，但东西放眼前硬是看不见', pkHook: '记性拉满但经常灯下黑，来比比谁的脑子更奇葩！' },
    memory_reaction: { title: '人形图书馆慢半拍', roast: '脑子里存货满满，但调取数据需要缓冲两秒', pkHook: '脑内缓存超大但读取略慢，敢来同题 PK 吗？' },
    memory_inhibition: { title: '记性超好但爱上头', roast: '题目全记住了，就是一到干扰题就容易激情乱点', pkHook: '记性拉满抗干扰随缘，测测你的偏科有多离谱！' },
    memory_flexibility: { title: '死记硬背学霸脑', roast: '背诵题降维打击，遇到 24 点巧算开始疯狂烧 CPU', pkHook: '记忆力封神、巧算略卡壳，来晒晒你的五维图！' },
    reaction_memory: { title: '七秒光速战神', roast: '手速快到能空手接子弹，但转头就忘子弹放哪了', pkHook: '手速封神记性七秒，敢来测测你是不是同款偏科？' },
    reaction_attention: { title: '盲狙闪电侠', roast: '不管看没看清，先以光速点下去再说', pkHook: '天下武功唯快不破，就是偶尔瞎点，敢来 PK 吗？' },
    reaction_inhibition: { title: '手比脑子快半秒', roast: '大脑还在思考要不要点，手指已经替你做完决定了', pkHook: '手速拉满刹车失灵，群里谁能管得住自己的手？' },
    reaction_flexibility: { title: '直球极速狂魔', roast: '直线冲刺无人能敌，但一到急转弯就容易飘移', pkHook: '反应拉满转弯略飘，来测测你的大脑出厂配置！' },
    inhibition_attention: { title: '淡定防骗大师', roast: '假动作根本骗不到你，就是找细节时略微佛系', pkHook: '稳如老狗绝不上套，敢来挑战我的抑制力吗？' },
    inhibition_memory: { title: '稳重健忘老干部', roast: '出手极稳绝不手滑，就是刚看过的图转头就模糊', pkHook: '抗干扰拉满、记性随缘，来看看你的五维反差！' },
    inhibition_reaction: { title: '三思而后点先生', roast: '宁可慢一秒也不点错一次，主打一个极致稳健', pkHook: '绝不手滑但手速随缘，敢来比比谁更稳吗？' },
    inhibition_flexibility: { title: '原则拉满倔强派', roast: '定力强到可怕，但碰到花式变通题需要缓缓神', pkHook: '定力封神、变通慢热，测测你是不是同款大脑？' },
    flexibility_attention: { title: '脑洞鬼才粗心王', roast: '24 点一眼看穿神解法，找不同却容易看漏眼皮底下的', pkHook: '难题秒解、细节随缘，来比比谁的脑洞更大！' },
    flexibility_memory: { title: '即兴发挥鬼才', roast: '现场应变能力拉满，但别问我刚才那张图画了啥', pkHook: '现挂能力封神、记性靠边站，敢来同题 PK 吗？' },
    flexibility_reaction: { title: '谋定后动军师脑', roast: '脑子转弯极快、巧算封神，就是拼纯手速略佛系', pkHook: '智商在线手速随缘，群里有纯手速怪来踢馆吗？' },
    flexibility_inhibition: { title: '戏精变通大王', roast: '脑回路千变万化，就是偶尔太机灵反而自己绕进坑里', pkHook: '脑筋转太快偶尔刹不住车，来晒晒你的脑力人设！' }
  }
};

let _lastReportCommentCache = { sig: '', comment: '' };

function getReportPersonaBundle(dimScores, avgScoreOverride = null) {
  const toPersonaDim = (k) => (k === 'speed' ? 'reaction' : k);
  const entries = DIMS
    .map((d, idx) => ({ key: d.key, pKey: toPersonaDim(d.key), label: d.label, idx, score: dimScores[d.key] }))
    .filter(x => typeof x.score === 'number');

  const avg = typeof avgScoreOverride === 'number'
    ? Math.max(0, Math.min(100, Math.round(avgScoreOverride)))
    : (entries.length ? Math.round(entries.reduce((s, x) => s + x.score, 0) / entries.length) : 0);

  const tier = REPORT_PERSONA_COPY_V1.scoreTiers.find(t => avg >= t.range[0] && avg <= t.range[1])
    || REPORT_PERSONA_COPY_V1.scoreTiers[3];

  const sig = `${tier.id}:${avg}:${entries.map(e => `${e.key}${e.score}`).join(',')}`;
  let comment = _lastReportCommentCache.comment;
  if (_lastReportCommentCache.sig !== sig || !comment) {
    const pool = tier.comments;
    const pickIdx = Math.floor(Math.random() * pool.length);
    comment = pool[pickIdx] || pool[0];
    _lastReportCommentCache = { sig, comment };
  }

  if (entries.length < 2) {
    return {
      avg,
      tierId: tier.id,
      badge: tier.badge,
      comment,
      spread: 0,
      isBalanced: true,
      isPreview: true,
      personaKey: 'preview',
      title: entries.length === 0 ? '潜能探索者' : '星芒初绽',
      roast: entries.length === 0 ? '点亮五维脑力星盘，揭晓你的偏科反差人设' : `已点亮${entries[0].label}，测完五维解锁专属人设海报`,
      pkHook: '我刚开启五维脑力测评，敢来同题比一比吗？',
      skewTag: '测评解锁中'
    };
  }

  const byDesc = entries.slice().sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  const byAsc = entries.slice().sort((a, b) => (a.score - b.score) || (a.idx - b.idx));
  const maxItem = byDesc[0];
  const minItem = byAsc[0];
  const spread = Math.max(0, maxItem.score - minItem.score);
  const isBalanced = spread < REPORT_PERSONA_COPY_V1.balanceThreshold;

  let personaKey = 'balanced_mid';
  if (isBalanced) {
    personaKey = avg >= 75 ? 'balanced_high' : (avg >= 50 ? 'balanced_mid' : 'balanced_low');
  } else {
    personaKey = `${maxItem.pKey}_${minItem.pKey}`;
  }
  const p = REPORT_PERSONA_COPY_V1.personas[personaKey] || REPORT_PERSONA_COPY_V1.personas.balanced_mid;
  const skewTag = isBalanced
    ? (avg >= 75 ? '均衡五边形' : '端水均衡型')
    : (spread >= 35 ? `极度偏科 · 极差 ${spread}%` : `偏科指数 ${spread}%`);

  return {
    avg,
    tierId: tier.id,
    badge: tier.badge,
    comment,
    spread,
    isBalanced,
    isPreview: entries.length < 5,
    personaKey,
    title: p.title,
    roast: p.roast,
    pkHook: p.pkHook,
    skewTag,
    maxItem,
    minItem
  };
}

function getBrainPersona(dimScores) {
  const b = getReportPersonaBundle(dimScores);
  return {
    icon: b.isBalanced ? '💎' : '🔥',
    title: b.title,
    fullTitle: `${b.isBalanced ? '💎' : '🔥'} ${b.title}`,
    desc: b.roast,
    badge: b.badge,
    comment: b.comment,
    pkHook: b.pkHook,
    spread: b.spread,
    skewTag: b.skewTag,
    isPreview: b.isPreview
  };
}

// =====================================================================
// 7. 全新 V6 统一存档 + P0-1 点亮口径 + P0-2 / 第24页标签近期均值口径
// =====================================================================
const SAVE_KEY = 'prefrontal_v6_zhenggai';

function getTodayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// V77 提审定版：5 维首发测评阵容（每维代表作 L3）
const FIXED_EVAL_LINEUP = [
  { dim: 'attention',   tagKey: 'find_diff:emoji',  levelIdx: 2 }, // 第1局 注意力：找不同·表情 L3
  { dim: 'memory',      tagKey: 'tujian_quiz:main', levelIdx: 2 }, // 第2局 记忆力：图鉴问答 L3
  { dim: 'speed',       tagKey: 'quick_sort:main',  levelIdx: 2 }, // 第3局 反应力：快手分拣 L3
  { dim: 'inhibition',  tagKey: 'color_stroop:main', levelIdx: 2 }, // 第4局 抑制力：颜色字大作战 L3
  { dim: 'flexibility', tagKey: 'card_24:main',     levelIdx: 2 }  // 第5局 灵活性：24点合成 L3
];

function buildFixedEvalPlan() {
  return FIXED_EVAL_LINEUP.map(item => ({
    dim: item.dim,
    tagKey: item.tagKey,
    levelIdx: item.levelIdx,
    done: false,
    score: null
  }));
}
// 保留同名别名兼容调用
function buildRandomEvalPlan() {
  return buildFixedEvalPlan();
}

const SAVE_SCHEMA_VERSION = 4;

function createFreshSave() {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    version: 77,
    totalGames: 0,
    peakRankIdx: 0,
    tags: {}, // tagKey -> { latestScore, latestMetric, latestRaw, latestSource, latestAt, bestNum, bestLabel, unlockedLvl, selLvl, guideDone, playCount }
    history: [],
    tujianCollection: [], // 已点亮的 100 卡 id 列表 ['01', ...]
    tujianRecentIds: [], // 最近出过的卡片队列（LRU 严格防重复抽题）
    tujianUsedQuestions: {},
    eval: {
      active: false,
      plan: buildFixedEvalPlan(),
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
      // 平滑迁移旧版分类图鉴记录到统一无分类 tujian_quiz:main
      const legacyTjKeys = ['tujian_quiz:animal', 'tujian_quiz:nature', 'tujian_quiz:life', 'tujian_quiz:science', 'tujian_quiz:sport'];
      legacyTjKeys.forEach(oldKey => {
        const oldRec = s.tags[oldKey];
        if (oldRec) {
          const curMain = s.tags['tujian_quiz:main'];
          if (!curMain || (typeof oldRec.latestScore === 'number' && (curMain.latestScore === null || oldRec.latestScore > curMain.latestScore))) {
            s.tags['tujian_quiz:main'] = { ...oldRec };
          }
          delete s.tags[oldKey];
        }
      });
      if (!Array.isArray(s.tujianCollection)) s.tujianCollection = [];
      if (!Array.isArray(s.tujianRecentIds)) s.tujianRecentIds = [];
      if (!s.tujianUsedQuestions) s.tujianUsedQuestions = {};
      const planValid = s.eval
        && Array.isArray(s.eval.plan)
        && s.eval.plan.length === 5
        && s.eval.plan.every((st, idx) => TAG_MAP[st.tagKey] && st.tagKey === FIXED_EVAL_LINEUP[idx].tagKey && st.levelIdx === 2);
      if (!planValid) {
        s.eval = { active: false, plan: buildFixedEvalPlan(), lastTagByDim: {}, completedAt: s.eval?.completedAt || null };
      }
      // FIX-19 / V77：schemaVersion 迁移与脏数据清洗
      s.schemaVersion = SAVE_SCHEMA_VERSION;
      s.version = 77;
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

// FIX-01：首页 Hero、五维出分、报告页与局内测评进度统一唯一派生数据源（彻底消除三处计数冲突）
function getUnifiedEvalProgress() {
  const snap = getRadarSnapshot();
  if (!save.eval || !Array.isArray(save.eval.plan) || save.eval.plan.length !== 5) {
    save.eval = { active: false, plan: buildFixedEvalPlan(), lastTagByDim: {}, completedAt: null };
  }
  // 将自由选关已点亮的维度与测评 plan 严格同步（非重新测评期间）
  if (!save.eval.active) {
    save.eval.plan.forEach(st => {
      const dInfo = snap.dims[st.dim];
      if (dInfo && dInfo.lit) {
        st.done = true;
        st.score = dInfo.score;
      } else {
        st.done = false;
        st.score = null;
      }
    });
  } else {
    // 测评进行中：已测完的维度与 snap 保持同源一致
    save.eval.plan.forEach(st => {
      const dInfo = snap.dims[st.dim];
      if (dInfo && dInfo.lit && !st.done) {
        st.done = true;
        st.score = dInfo.score;
      }
    });
  }
  const doneCount = save.eval.plan.filter(s => s.done).length;
  const remainCount = 5 - doneCount;
  const nextStepIdx = save.eval.plan.findIndex(s => !s.done);
  const nextStep = nextStepIdx >= 0 ? save.eval.plan[nextStepIdx] : null;
  const isMidEval = doneCount > 0 && doneCount < 5;
  return {
    snap,
    plan: save.eval.plan,
    doneCount,
    remainCount,
    nextStepIdx,
    nextStep,
    isMidEval,
    isFull: doneCount === 5
  };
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

// =====================================================================
// 10. P2 结算结论句 30 条短评库（每维高分 3 条 + 低分 3 条，共 30 条）
// =====================================================================
const CONCLUSION_BANK = {
  attention: {
    high: ['眼神准得像鹰眼雷达', '细节捕捉稳准狠', '专注锁定滴水不漏'],
    low:  ['注意力再聚拢一点', '眼神索敌还能更稳', '抗走神可以多练练']
  },
  memory: {
    high: ['脑内缓存堪比高清相机', '过目不忘记忆超稳', '线索收纳井井有条'],
    low:  ['记忆力再唤醒一下', '瞬时记忆还能扩容', '多翻几局记忆更牢']
  },
  speed: {
    high: ['反应快得像小火箭', '出手利落快如闪电', '指尖反射弧超敏锐'],
    low:  ['反应力再提提速', '热身几局手速更快', '出手节奏还能更果断']
  },
  inhibition: {
    high: ['急刹控场稳如泰山', '假动作面前零误触', '克制冲动定力十足'],
    low:  ['抑制力再练练', '遇到诱饵慢半拍更稳', '急停收手可以多磨练']
  },
  flexibility: {
    high: ['换挡转弯丝滑无缝', '多线程切换游刃有余', '规则变幻一秒跟上'],
    low:  ['灵活性再松快一点', '换规则时深呼吸换挡', '多练切换思维更轻巧']
  }
};

function buildEvalConclusionSentence(dimScores, seedIdx = 0) {
  const valid = DIMS.filter(d => typeof dimScores[d.key] === 'number')
    .map((d, orderIdx) => ({ key: d.key, label: d.label, score: dimScores[d.key], orderIdx }));
  if (valid.length === 0) return '测完五维，看看哪项最强、哪项最弱';
  if (valid.length === 1) {
    const only = valid[0];
    const pool = only.score >= 75 ? CONCLUSION_BANK[only.key].high : CONCLUSION_BANK[only.key].low;
    return `${pool[0]}，继续测完其余维度吧`;
  }
  const byHigh = valid.slice().sort((a, b) => (b.score - a.score) || (a.orderIdx - b.orderIdx));
  const byLow  = valid.slice().sort((a, b) => (a.score - b.score) || (a.orderIdx - b.orderIdx));
  const best = byHigh[0];
  const worst = byLow[0];
  const pickIdx = Math.abs(seedIdx) % 3;
  const firstHalf = CONCLUSION_BANK[best.key].high[pickIdx];
  const secondHalf = CONCLUSION_BANK[worst.key].low[pickIdx];
  return `${firstHalf}，${secondHalf}`;
}

function getSingleGameShortComment(score, isNewBest = false) {
  if (isNewBest && score >= 80) return '刷新纪录，手感正烫！';
  if (score >= 95) return '近乎满分的超神发挥！';
  if (score >= 85) return '节奏稳健，干脆利落！';
  if (score >= 70) return '发挥不错，再冲一档！';
  if (score >= 55) return '顺利过关，稳扎稳打！';
  return '热身完毕，再来一局找手感！';
}

// 维度历史最高分查询（P2 单局结算「本维最佳 vs 本次」）
function getDimensionHistoricalBest(dimKey, fallbackScore = 0) {
  let maxS = fallbackScore;
  ALL_TAGS.filter(t => t.dim === dimKey).forEach(t => {
    const rec = save.tags[t.tagKey];
    if (rec && typeof rec.latestScore === 'number' && rec.latestScore > maxS) maxS = rec.latestScore;
  });
  (save.history || []).forEach(h => {
    const meta = TAG_MAP[h.tagKey];
    if (meta && meta.dim === dimKey && typeof h.score === 'number' && h.score > maxS) {
      maxS = h.score;
    }
  });
  return maxS;
}

// =====================================================================
// 11. 局内统一状态桥接器 HudBridge（固定 M:SS 计时器 + 得分跳动 + 连击显隐 + 进度条）
// =====================================================================
function formatMMSS(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

const HudBridge = (() => {
  let liveScore = 0;
  let liveCombo = 0;
  let syncIv = null;
  let startedAtV = 0;
  let customManaged = false; // bubble_pop / card_24 等自行精细管理计时与进度
  let manualTimerMode = false;

  function spawnFeverFloat(pts, comboVal) {
    const shell = document.getElementById('playBoardShell');
    if (!shell) return;
    const pop = document.createElement('div');
    pop.className = 'fever-float-pop' + (comboVal >= 10 ? ' is-super' : (comboVal >= 5 ? ' is-fever' : ''));
    pop.textContent = comboVal >= 10 ? `+${pts} ⚡` : (comboVal >= 5 ? `+${pts} 🔥` : `+${pts}`);
    shell.appendChild(pop);
    setTimeout(() => { if (pop.parentNode) pop.remove(); }, 620);
  }

  function syncFeverVisuals() {
    const shell = document.getElementById('playBoardShell');
    if (!shell) return;
    shell.classList.toggle('fever-mode', liveCombo >= 5 && liveCombo < 10);
    shell.classList.toggle('super-fever-mode', liveCombo >= 10);
  }

  function renderScoreAndCombo(bump = false, gainedPts = 0) {
    const sEl = document.getElementById('igScoreText');
    const cEl = document.getElementById('igComboText');
    if (sEl) {
      sEl.textContent = `得分 ${liveScore}`;
      if (bump) {
        sEl.classList.remove('bump');
        void sEl.offsetWidth;
        sEl.classList.add('bump');
      }
    }
    if (cEl) {
      if (liveCombo <= 0) {
        cEl.style.display = 'none';
        cEl.classList.remove('is-fever', 'high-combo', 'combo-pop');
      } else {
        cEl.style.display = 'inline-block';
        cEl.classList.toggle('is-fever', liveCombo >= 5 && liveCombo < 10);
        cEl.classList.toggle('high-combo', liveCombo >= 10);
        if (bump) {
          cEl.classList.remove('combo-pop');
          void cEl.offsetWidth;
          cEl.classList.add('combo-pop');
        }
        // V7.9 Fever 连击暴走态：>=5 暴走中，>=10 超频暴走
        cEl.textContent = liveCombo >= 10
          ? `⚡ ×${liveCombo} 超频暴走`
          : (liveCombo >= 5 ? `🔥 ×${liveCombo} 暴走中` : `连击 ×${liveCombo}`);
      }
    }
    syncFeverVisuals();
    if (bump && gainedPts > 0 && liveCombo >= 5) {
      spawnFeverFloat(gainedPts, liveCombo);
    }
  }

  function setTimerDisplay(seconds, isCountdown = true, fromAuto = false) {
    if (!fromAuto) manualTimerMode = true;
    const pill = document.getElementById('playTimerPill');
    const dig = document.getElementById('playTimerDigits');
    if (dig) dig.textContent = formatMMSS(seconds);
    if (pill) {
      const urgent = isCountdown && seconds <= 5 && seconds > 0;
      pill.classList.toggle('is-urgent', urgent);
    }
  }

  function setProgressPct(pct) {
    const fill = document.getElementById('igProgressFill');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
  }

  function startAutoSync(isCustom = false) {
    stopAutoSync();
    liveScore = 0;
    liveCombo = 0;
    customManaged = isCustom;
    manualTimerMode = isCustom;
    startedAtV = GameClock.now();
    renderScoreAndCombo(false, 0);
    setProgressPct(0);
    setTimerDisplay(0, false, true);

    if (!isCustom) {
      syncIv = GameClock.setInterval(() => {
        // 同步连击与进度（V7.9：Fever 态下局内爽感分 ×1.5 / Super Fever ×2.0）
        if (typeof streakCount === 'number' && streakCount !== liveCombo) {
          const increased = streakCount > liveCombo;
          liveCombo = streakCount;
          let pts = 0;
          if (increased) {
            pts = liveCombo >= 10 ? 20 : (liveCombo >= 5 ? 15 : 10);
            liveScore += pts;
          }
          renderScoreAndCombo(increased, pts);
        }
        // V80 P0-1：底部得分条严格绑定得分/完成进度，0分时静止在0%绝不抽动
        if (typeof currentProgressPct === 'number') {
          setProgressPct(liveScore <= 0 && currentProgressPct <= 0 ? 0 : currentProgressPct);
        }
        if (manualTimerMode) return;
        // 自动探测盘内倒计时或正计时并转为标准 M:SS
        const cdIds = ['qsTime', 'fdTimer', 'ssTimer'];
        for (const id of cdIds) {
          const el = document.getElementById(id);
          if (el) {
            const v = parseFloat(el.textContent);
            if (!isNaN(v)) { setTimerDisplay(v, true, true); return; }
          }
        }
        const tjEl = document.getElementById('tjSecLeft');
        if (tjEl) {
          const m = tjEl.textContent.match(/(\d+)/);
          if (m) { setTimerDisplay(Number(m[1]), true, true); return; }
        }
        const ringIds = ['bjRingSec', 'rcRingSec'];
        for (const id of ringIds) {
          const el = document.getElementById(id);
          if (el && el.offsetParent !== null) {
            const v = parseFloat(el.textContent);
            if (!isNaN(v)) { setTimerDisplay(v, true, true); return; }
          }
        }
        const elapsed = Math.floor((GameClock.now() - startedAtV) / 1000);
        setTimerDisplay(elapsed, false, true);
      }, 90);
    }
  }

  function stopAutoSync() {
    if (syncIv !== null) {
      GameClock.clear(syncIv);
      syncIv = null;
    }
    const shell = document.getElementById('playBoardShell');
    if (shell) shell.classList.remove('fever-mode', 'super-fever-mode');
  }

  return {
    startAutoSync,
    stopAutoSync,
    addScore(delta = 10, nextCombo = 1) {
      liveCombo = Math.max(0, nextCombo);
      const mult = liveCombo >= 10 ? 2 : (liveCombo >= 5 ? 1.5 : 1);
      const scaled = delta > 0 ? Math.round(delta * mult) : delta;
      liveScore = Math.max(0, liveScore + scaled);
      renderScoreAndCombo(delta > 0, scaled > 0 ? scaled : 0);
    },
    resetCombo() {
      liveCombo = 0;
      renderScoreAndCombo(false, 0);
    },
    getScore: () => liveScore,
    getCombo: () => liveCombo,
    setTimerDisplay,
    setProgressPct
  };
})();

// =====================================================================
// 12. 第 9 节：低端机帧率监测自动降级（连续 1 秒 < 40fps 锁定单层柔影，本局内不来回闪烁）
// =====================================================================
const FpsGuard = (() => {
  let active = false;
  let rafId = null;
  let frames = 0;
  let windowStart = 0;
  let degradedThisGame = false;

  function tick(ts) {
    if (!active || degradedThisGame) return;
    if (!windowStart) windowStart = ts;
    frames++;
    const elapsed = ts - windowStart;
    if (elapsed >= 1000) {
      const fps = (frames * 1000) / elapsed;
      if (fps < 40 && !GameClock.isPaused() && document.visibilityState === 'visible') {
        degradedThisGame = true;
        document.body.classList.add('low-fps-mode');
        return;
      }
      frames = 0;
      windowStart = ts;
    }
    rafId = window.requestAnimationFrame(tick);
  }

  return {
    startForGame() {
      degradedThisGame = false;
      document.body.classList.remove('low-fps-mode');
      frames = 0;
      windowStart = 0;
      active = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tick);
    },
    stop() {
      active = false;
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
    },
    forceDegradeForTest() {
      degradedThisGame = true;
      document.body.classList.add('low-fps-mode');
    }
  };
})();


// =====================================================================
// 13. V80 提审标准：15 个 wx.reportEvent 埋点封装 + 6 个 adUnitId 槽位远程配置壳子
// =====================================================================
const V80_REMOTE_AD_CONFIG = {
  appVersion: '8.0.0',
  abGroup: 'v80_default',
  // 6 个独立 adUnitId 槽位（提审前在微信流量主后台申请后替换为真实 ID）
  adUnits: {
    ad_rv_ingame:     'adunit-placeholder-rv-ingame',
    ad_rv_tier:       'adunit-placeholder-rv-tier',
    ad_rv_meta:       'adunit-placeholder-rv-meta',
    ad_int_idle:      'adunit-placeholder-int-idle',
    ad_int_return:    'adunit-placeholder-int-return',
    ad_banner_static: 'adunit-placeholder-banner-static'
  },
  // 提审安全红线：无操作插屏与静态 Banner 默认关闭，过审后由远程配置灰度放量
  switches: {
    interstitial_idle:   { enabled: false, idleSec: 45, cooldownSec: 180, dailyCap: 3 },
    interstitial_return: { enabled: false, minRounds: 3, cooldownSec: 180, dailyCap: 3 },
    banner_static:       { enabled: false }
  },
  rvLimits: { softDailyCap: 8, hardDailyCap: 12, loadTimeoutMs: 3000 }
};

const AdManager = (() => {
  const AD_STATE_KEY = 'pf_v80_ad_state';
  function getState() {
    const today = typeof getTodayKey === 'function' ? getTodayKey() : new Date().toISOString().slice(0, 10);
    try {
      const raw = JSON.parse(localStorage.getItem(AD_STATE_KEY) || 'null');
      if (raw && raw.date === today) return raw;
    } catch {}
    return { date: today, todayRv: 0, todayInt: 0, buffTier: 0, buffExpireAt: 0, passTier: 0, passExpireAt: 0 };
  }
  function saveState(st) {
    try { localStorage.setItem(AD_STATE_KEY, JSON.stringify(st)); } catch {}
  }
  function getActiveBuffTier() {
    const st = getState();
    return (st.buffTier > 0 && st.buffExpireAt > Date.now()) ? st.buffTier : 0;
  }
  function isInFirstEval() {
    return typeof sessionCtx === 'object' && sessionCtx && sessionCtx.type === 'eval';
  }
  return {
    config: V80_REMOTE_AD_CONFIG,
    getState,
    getActiveBuffTier,
    isInFirstEval,
    canShowAd(placementId) {
      if (isInFirstEval()) return false; // 红线：五维首测 5 局全程屏蔽广告
      if (placementId === 'interstitial_idle') return !!V80_REMOTE_AD_CONFIG.switches.interstitial_idle.enabled;
      if (placementId === 'interstitial_return') return !!V80_REMOTE_AD_CONFIG.switches.interstitial_return.enabled;
      if (placementId === 'banner_static') return !!V80_REMOTE_AD_CONFIG.switches.banner_static.enabled;
      return getState().todayRv < V80_REMOTE_AD_CONFIG.rvLimits.hardDailyCap;
    },
    recordRvComplete(tierLine = null) {
      const st = getState();
      st.todayRv += 1;
      if (tierLine === 'buff') {
        const from = st.buffTier;
        st.buffTier = Math.min(3, st.buffTier + 1);
        const mins = st.buffTier === 1 ? 15 : (st.buffTier === 2 ? 60 : 1440);
        st.buffExpireAt = Date.now() + mins * 60000;
        if (typeof Tracker !== 'undefined' && Tracker.report) {
          Tracker.report('ad_tier_upgrade', { tier_line: 'buff', from_tier: from, to_tier: st.buffTier, expire_min: mins });
        }
      }
      saveState(st);
      return st;
    }
  };
})();

// 扩展全局 Tracker.report(eventId, params)，自动注入 8 个公共属性并透传 wx.reportEvent
if (typeof Tracker === 'object' && Tracker) {
  const FIRST_SEEN_KEY = 'pf_v80_first_seen_ts';
  let firstSeenTs = Number(localStorage.getItem(FIRST_SEEN_KEY) || '0');
  if (!firstSeenTs) {
    firstSeenTs = Date.now();
    try { localStorage.setItem(FIRST_SEEN_KEY, String(firstSeenTs)); } catch {}
  }
  const v80Sid = 's_' + Math.floor(Date.now() / 1000).toString(36) + '_' + Math.random().toString(36).slice(2, 6);

  Tracker.report = function (eventId, params = {}) {
    const adSt = AdManager.getState();
    const dayAge = Math.max(0, Math.floor((Date.now() - firstSeenTs) / 86400000));
    const payload = {
      app_version: V80_REMOTE_AD_CONFIG.appVersion,
      is_new_user: dayAge === 0 ? 1 : 0,
      user_day_age: dayAge,
      session_id: v80Sid,
      ab_group: V80_REMOTE_AD_CONFIG.abGroup,
      today_rv_count: adSt.todayRv,
      today_int_count: adSt.todayInt,
      active_buff_tier: AdManager.getActiveBuffTier(),
      ...params
    };
    try {
      if (window.wx && typeof window.wx.reportEvent === 'function') {
        window.wx.reportEvent(eventId, payload);
      }
    } catch {}
    if (typeof Tracker.track === 'function') {
      Tracker.track(eventId, payload);
    }
    return payload;
  };
  Tracker.report('app_launch', { scene: 1001, from_share: window.location.search.includes('pk=') ? 1 : 0, share_code: '' });
}
