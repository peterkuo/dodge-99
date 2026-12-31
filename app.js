'use strict';

(() => {
  const el = id => document.getElementById(id);

  // Global error escape hatch (prevents blank screen on unexpected failure)
  function showFatal(msg) {
    const bar = el('fatalError');
    const txt = el('fatalMsg');
    if (bar && txt) {
      txt.textContent = String(msg || 'Unexpected error');
      bar.hidden = false;
    }
  }
  window.addEventListener('error', e => {
    if (e && e.message) showFatal(e.message);
  });
  window.addEventListener('unhandledrejection', e => {
    const reason = e && e.reason ? (e.reason.message || e.reason) : 'Unhandled error';
    showFatal(reason);
  });
  const fatalReload = el('fatalReload');
  if (fatalReload) {
    fatalReload.onclick = () => {
      try { localStorage.removeItem(STATE_KEY); } catch {}
      const bar = el('fatalError');
      if (bar) bar.hidden = true;
      if (typeof resetEntities === 'function') {
        gameState = 'ready';
        resetEntities();
        setOverlays();
        updateHud();
      }
    };
  }

  // Storage (schema-versioned, try/catch guarded)
  const LANG_KEY = 'dodge-99.language';
  const STATE_KEY = 'dodge-99.state';
  const SCHEMA_VERSION = 1;

  function loadSavedState() {
    const fallback = {
      schemaVersion: SCHEMA_VERSION,
      theme: 'dark',
      sensitivity: 1.25,
      sound: true,
      haptics: true,
      mouseFollow: false,
      bestFree: 0,
      bestDailyMap: {},
      cleared99: false
    };
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      return {
        schemaVersion: SCHEMA_VERSION,
        theme: ['dark', 'light', 'system'].includes(parsed.theme) ? parsed.theme : 'dark',
        sensitivity: [1, 1.25, 1.5].includes(Number(parsed.sensitivity)) ? Number(parsed.sensitivity) : 1.25,
        sound: typeof parsed.sound === 'boolean' ? parsed.sound : true,
        haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : true,
        mouseFollow: typeof parsed.mouseFollow === 'boolean' ? parsed.mouseFollow : false,
        bestFree: Number.isFinite(parsed.bestFree) && parsed.bestFree >= 0 ? parsed.bestFree : 0,
        bestDailyMap: parsed.bestDailyMap && typeof parsed.bestDailyMap === 'object' ? parsed.bestDailyMap : {},
        cleared99: Boolean(parsed.cleared99)
      };
    } catch {
      return fallback;
    }
  }

  const saved = loadSavedState();

  function persistState() {
    try {
      // Trim daily map to recent 14 keys to avoid quota growth
      const keys = Object.keys(saved.bestDailyMap).sort();
      while (keys.length > 14) {
        delete saved.bestDailyMap[keys.shift()];
      }
      localStorage.setItem(STATE_KEY, JSON.stringify(saved));
    } catch {}
  }

  // Language setup
  const language = el('language');
  const dialog = document.querySelector('dialog');
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
  el('version').textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function tr(key) {
    const t = messages[currentLang()] || messages.en;
    return t[key] || messages.en[key] || key;
  }

  // Helper: render R034 bold-highlighted instruction safely via DOM nodes
  function renderBoldParagraph(node, text) {
    if (!node) return;
    node.textContent = '';
    const parts = String(text || '').split('**');
    parts.forEach((part, idx) => {
      if (!part) return;
      if (idx % 2 === 1) {
        const strong = document.createElement('strong');
        strong.textContent = part;
        node.appendChild(strong);
      } else {
        node.appendChild(document.createTextNode(part));
      }
    });
  }

  // Theme handling
  const themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function effectiveTheme() {
    if (saved.theme === 'light') return 'light';
    if (saved.theme === 'dark') return 'dark';
    return themeMedia && themeMedia.matches ? 'light' : 'dark';
  }
  function applyTheme() {
    const mode = effectiveTheme();
    document.documentElement.dataset.theme = mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#f4f3ef' : '#111418');
  }
  if (themeMedia && themeMedia.addEventListener) {
    themeMedia.addEventListener('change', () => {
      if (saved.theme === 'system') applyTheme();
    });
  }

  // Toast helper (Top Layer popover when supported, non-layout-shifting, auto-hide 1.8s)
  let toastTimer = null;
  function showToast(msg) {
    const node = el('toast');
    if (!node) return;
    node.textContent = msg;
    node.hidden = false;
    if (typeof node.showPopover === 'function') {
      try { node.showPopover(); } catch {}
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (typeof node.hidePopover === 'function') {
        try { node.hidePopover(); } catch {}
      }
      node.hidden = true;
    }, 1800);
  }

  // Deterministic PRNG (Mulberry32 + FNV-1a string hash)
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    let t = a >>> 0;
    return () => {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function todaySeed() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }
  function randomSeedCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }
  function sanitizeSeed(raw) {
    const cleaned = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
    return cleaned || null;
  }

  // Parse URL hash parameters (#seed=..., #mode=daily|free, #target=XX.XX)
  function parseHashParams() {
    const raw = location.hash ? location.hash.slice(1) : '';
    if (!raw) return {};
    const params = new URLSearchParams(raw);
    const seed = sanitizeSeed(params.get('seed'));
    const mode = params.get('mode') === 'free' ? 'free' : params.get('mode') === 'daily' ? 'daily' : null;
    const rawTarget = Number(params.get('target'));
    const target = Number.isFinite(rawTarget) && rawTarget > 0 && rawTarget <= 9999
      ? Math.round(rawTarget * 100) / 100
      : null;
    return { seed, mode, target };
  }

  // Web Audio synthesizer (strictly on-demand short tones, zero silent keep-alive audio)
  let audioCtx = null;
  function ensureAudio() {
    if (!saved.sound) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) {
      try { audioCtx = new AC(); } catch { return null; }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function playTone(freq, duration, type = 'sine', gainVal = 0.08, endFreq = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {}
  }
  function sfxStart() { playTone(520, 0.08, 'triangle', 0.06, 780); }
  function sfxGraze() { playTone(1240, 0.04, 'sine', 0.045, 1680); }
  function sfxPhase() { playTone(380, 0.14, 'triangle', 0.06, 560); }
  function sfxHit() { playTone(180, 0.2, 'sawtooth', 0.09, 62); }
  function sfxClear99() {
    playTone(523.25, 0.16, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.16, 'triangle', 0.08), 80);
    setTimeout(() => playTone(783.99, 0.24, 'triangle', 0.09), 160);
  }

  // Logical Arena Constants (identical across desktop & mobile for strict fairness)
  const W = 400;
  const H = 500;
  const PLAYER_VISUAL_R = 11.5;
  const PLAYER_HIT_R = 3.6;
  const PLAYER_GRAZE_R = 20;
  const MAX_SPEED = 315; // Logical units per second (shared cap across keyboard, mouse & touch)
  const DEATH_COOLDOWN = 0.35; // Seconds before retry accepts input to prevent accidental restart
  const TRAIL_WINDOW = 2.0; // Real-time 2.0s window for death replay across all refresh rates

  const canvas = el('arena');
  const ctx = canvas.getContext('2d');
  const arenaWrap = el('arenaWrap');
  const touchPad = el('touchPad');

  // Game State
  let mode = 'daily'; // 'daily' | 'free' | 'custom'
  let activeSeed = todaySeed();
  let gameState = 'ready'; // 'ready' | 'playing' | 'paused' | 'over'
  let elapsed = 0;
  let grazeCount = 0;
  let phaseLevel = 1;
  let reached99 = false;
  let deathTimer = 0;
  let challengeTarget = null;
  let beatTarget = false;
  let rng = mulberry32(hashSeed(activeSeed));

  const player = { x: W / 2, y: H * 0.62 };
  let trail = [];
  let bullets = [];
  let telegraphs = [];
  let sparks = [];
  let lethalInfo = null;

  // Spawner timers
  let basicAcc = 0;
  let sniperAcc = 0;
  let splitAcc = 0;
  let wallAcc = 0;

  // Input state
  const keys = { up: false, down: false, left: false, right: false };
  let activePointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragPendingX = 0;
  let dragPendingY = 0;
  let mouseTarget = null;

  // Expose busy guard for site.js update check
  window.isGameBusy = () => gameState === 'playing';
  window.count = 0;

  // Initialize seed from URL hash if provided
  const hashInit = parseHashParams();
  if (hashInit.seed) {
    activeSeed = hashInit.seed;
    mode = hashInit.seed === todaySeed() ? 'daily' : (hashInit.mode || 'custom');
  } else if (hashInit.mode === 'free') {
    mode = 'free';
    activeSeed = randomSeedCode();
  }
  if (hashInit.target) {
    challengeTarget = hashInit.target;
  }

  function currentBest() {
    if (mode === 'daily') return saved.bestDailyMap[todaySeed()] || 0;
    if (mode === 'custom') return saved.bestDailyMap['S:' + activeSeed] || 0;
    return saved.bestFree || 0;
  }
  function saveBestIfHigher(val) {
    const prev = currentBest();
    if (val > prev) {
      if (mode === 'daily') saved.bestDailyMap[todaySeed()] = val;
      else if (mode === 'custom') saved.bestDailyMap['S:' + activeSeed] = val;
      else saved.bestFree = val;
      if (val >= 99) saved.cleared99 = true;
      persistState();
      return true;
    }
    if (val >= 99 && !saved.cleared99) {
      saved.cleared99 = true;
      persistState();
    }
    return false;
  }

  function formatSec(sec) {
    return sec.toFixed(2).padStart(5, '0') + 's';
  }

  function rankFor(sec) {
    if (sec >= 99) return tr('rank99');
    if (sec >= 80) return tr('rankSPlus');
    if (sec >= 55) return tr('rankS');
    if (sec >= 35) return tr('rankA');
    if (sec >= 20) return tr('rankB');
    if (sec >= 10) return tr('rankC');
    return tr('rankD');
  }

  function phaseFor(sec) {
    if (sec >= 99) return 6;
    if (sec >= 70) return 5;
    if (sec >= 48) return 4;
    if (sec >= 30) return 3;
    if (sec >= 15) return 2;
    return 1;
  }

  function phaseLabel(lvl) {
    const map = [
      'phase1', 'phase2', 'phase3', 'phase4', 'phase5', 'phase6'
    ];
    return tr(map[Math.min(Math.max(lvl - 1, 0), 5)]);
  }

  function updateHud() {
    const timeStr = formatSec(elapsed);
    el('timeValue').textContent = timeStr;
    const bestStr = formatSec(Math.max(currentBest(), gameState === 'playing' ? elapsed : 0));
    el('bestValue').textContent = bestStr;
    el('bestSide').textContent = bestStr;

    const shortSeed = mode === 'daily' ? '#' + activeSeed.slice(4) : '#' + activeSeed;
    el('seedBadge').textContent = shortSeed;
    el('seedDisplaySide').textContent = '#' + activeSeed;

    const modeName = mode === 'daily' ? tr('modeDaily') : mode === 'custom' ? tr('modeSeed') : tr('modeFree');
    el('modeBadgeText').textContent = modeName;
    el('readyModeInfo').textContent = challengeTarget !== null
      ? `${modeName} · #${activeSeed} · ${tr('targetLabel')} ${formatSec(challengeTarget)}`
      : `${modeName} · #${activeSeed}`;

    el('modeDailySide').classList.toggle('active', mode === 'daily');
    el('modeFreeSide').classList.toggle('active', mode !== 'daily');

    const modeLocked = gameState === 'playing';
    el('modeToggleMobile').disabled = modeLocked;
    el('modeDailySide').disabled = modeLocked;
    el('modeFreeSide').disabled = modeLocked;

    const pText = phaseLabel(phaseLevel);
    el('waveSide').textContent = pText;
    el('waveMobile').textContent = 'Lv.' + phaseLevel;
    el('grazeSide').textContent = String(grazeCount);
    el('grazeMobile').textContent = String(grazeCount);

    const pct = Math.min(100, Math.floor((elapsed / 99) * 100));
    el('goalFill').style.width = pct + '%';
    const goalBase = elapsed >= 99 ? '99s+' : pct + '%';
    el('goalSide').textContent = challengeTarget !== null
      ? `${goalBase} · ${tr('targetLabel')} ${formatSec(challengeTarget)}`
      : goalBase;

    el('pauseBtn').hidden = gameState !== 'playing';
  }

  function setOverlays() {
    el('overlayReady').hidden = gameState !== 'ready';
    el('overlayPaused').hidden = gameState !== 'paused';
    el('overlayOver').hidden = gameState !== 'over';
  }

  function resetEntities() {
    elapsed = 0;
    grazeCount = 0;
    phaseLevel = 1;
    reached99 = false;
    beatTarget = false;
    deathTimer = 0;
    player.x = W / 2;
    player.y = H * 0.62;
    trail = [{ x: player.x, y: player.y, t: 0 }];
    bullets = [];
    telegraphs = [];
    sparks = [];
    lethalInfo = null;
    basicAcc = 0;
    sniperAcc = 0;
    splitAcc = 0;
    wallAcc = 0;
    dragPendingX = 0;
    dragPendingY = 0;
    mouseTarget = null;
    rng = mulberry32(hashSeed(activeSeed));
  }

  function startGame(keepSeed = false) {
    if (mode === 'free' && gameState === 'over' && !keepSeed) {
      activeSeed = randomSeedCode();
      challengeTarget = null;
    }
    resetEntities();
    gameState = 'playing';
    window.count = 1;
    setOverlays();
    updateHud();
    sfxStart();
  }

  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    keys.up = keys.down = keys.left = keys.right = false;
    activePointerId = null;
    dragPendingX = dragPendingY = 0;
    touchPad.classList.remove('active');
    setOverlays();
    updateHud();
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    setOverlays();
    updateHud();
  }

  function switchMode(targetMode) {
    if (gameState === 'playing') return;
    challengeTarget = null;
    if (targetMode === 'daily') {
      mode = 'daily';
      activeSeed = todaySeed();
    } else {
      mode = 'free';
      activeSeed = randomSeedCode();
    }
    if (gameState === 'paused' || gameState === 'over') {
      gameState = 'ready';
      window.count = 0;
    }
    resetEntities();
    setOverlays();
    updateHud();
  }

  function triggerGameOver(bullet, hitX, hitY) {
    gameState = 'over';
    window.count = 0;
    deathTimer = DEATH_COOLDOWN;
    activePointerId = null;
    dragPendingX = dragPendingY = 0;
    touchPad.classList.remove('active');
    lethalInfo = {
      bx: bullet.x,
      by: bullet.y,
      vx: bullet.vx,
      vy: bullet.vy,
      r: bullet.r,
      px: hitX,
      py: hitY
    };
    const isNew = saveBestIfHigher(elapsed);
    sfxHit();
    if (saved.haptics && navigator.vibrate) {
      try { navigator.vibrate(35); } catch {}
    }

    const statusNode = el('overStatus');
    statusNode.textContent = elapsed >= 99 ? tr('clearedLabel') : tr('hitLabel');
    statusNode.classList.toggle('cleared', elapsed >= 99);
    el('overNewBest').hidden = !isNew;
    el('overTime').textContent = formatSec(elapsed);
    el('overRank').textContent = rankFor(elapsed);
    el('overGraze').textContent = String(grazeCount);
    el('sameSeedBtn').hidden = mode !== 'free';
    el('switchModeOverBtn').textContent = mode === 'daily' ? tr('switchToFree') : tr('switchToDaily');
    el('retryBtn').disabled = true;

    setOverlays();
    updateHud();
  }

  // Bullet Spawners (Deterministic via rng)
  function spawnEdgePoint() {
    const side = Math.floor(rng() * 4);
    const margin = 12;
    if (side === 0) return { x: rng() * W, y: -margin };
    if (side === 1) return { x: W + margin, y: rng() * H };
    if (side === 2) return { x: rng() * W, y: H + margin };
    return { x: -margin, y: rng() * H };
  }

  function spawnBasicBullet() {
    const p = spawnEdgePoint();
    // Aim near player with controlled angular spread so field fills fairly
    const aimPlayer = rng() < 0.35;
    const tx = aimPlayer ? player.x + (rng() - 0.5) * 90 : W * (0.15 + rng() * 0.7);
    const ty = aimPlayer ? player.y + (rng() - 0.5) * 90 : H * (0.15 + rng() * 0.7);
    const angle = Math.atan2(ty - p.y, tx - p.x);
    const speed = 115 + Math.min(elapsed * 2.0, 145) + rng() * 35;
    bullets.push({
      kind: 'dot',
      x: p.x,
      y: p.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 4.5,
      grazed: false
    });
  }

  function spawnSniperTelegraph() {
    const p = spawnEdgePoint();
    const angle = Math.atan2(player.y - p.y, player.x - p.x);
    telegraphs.push({
      x: p.x,
      y: p.y,
      angle,
      timer: 0.72,
      maxTimer: 0.72
    });
  }

  function spawnSplitterBullet() {
    const p = spawnEdgePoint();
    const tx = W * (0.25 + rng() * 0.5);
    const ty = H * (0.25 + rng() * 0.5);
    const angle = Math.atan2(ty - p.y, tx - p.x);
    const speed = 125 + Math.min(elapsed * 1.1, 70);
    bullets.push({
      kind: 'split',
      x: p.x,
      y: p.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 6.5,
      fuse: 1.05 + rng() * 0.45,
      grazed: false
    });
  }

  function spawnGapWall() {
    const horizontal = rng() < 0.5;
    const fromStart = rng() < 0.5;
    const speed = 120 + Math.min(elapsed * 0.9, 65);
    const count = horizontal ? 9 : 11;
    const gapIdx = 1 + Math.floor(rng() * (count - 3));
    for (let i = 0; i < count; i++) {
      if (i === gapIdx || i === gapIdx + 1) continue; // Guaranteed passable gap
      if (horizontal) {
        const x = (W / (count + 1)) * (i + 1);
        bullets.push({
          kind: 'wall',
          x,
          y: fromStart ? -10 : H + 10,
          vx: 0,
          vy: fromStart ? speed : -speed,
          r: 5.5,
          grazed: false
        });
      } else {
        const y = (H / (count + 1)) * (i + 1);
        bullets.push({
          kind: 'wall',
          x: fromStart ? -10 : W + 10,
          y,
          vx: fromStart ? speed : -speed,
          vy: 0,
          r: 5.5,
          grazed: false
        });
      }
    }
  }

  // Swept collision check for a single sub-step
  function checkCollisionsAt(px, py) {
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      const dx = px - b.x;
      const dy = py - b.y;
      const distSq = dx * dx + dy * dy;
      const hitDist = PLAYER_HIT_R + b.r;
      if (distSq <= hitDist * hitDist) {
        return b;
      }
      if (!b.grazed) {
        const grazeDist = PLAYER_GRAZE_R + b.r;
        if (distSq <= grazeDist * grazeDist) {
          b.grazed = true;
          grazeCount++;
          sfxGraze();
          sparks.push({
            x: (px + b.x) * 0.5,
            y: (py + b.y) * 0.5,
            life: 0.22,
            maxLife: 0.22
          });
        }
      }
    }
    return null;
  }

  function updateSimulation(dt) {
    if (gameState === 'over') {
      if (deathTimer > 0) {
        deathTimer = Math.max(0, deathTimer - dt);
        if (deathTimer === 0) el('retryBtn').disabled = false;
      }
      return;
    }
    if (gameState !== 'playing') return;

    elapsed += dt;
    if (challengeTarget !== null && !beatTarget && elapsed >= challengeTarget) {
      beatTarget = true;
      sfxClear99();
      showToast(tr('targetBeatenToast').replace('{time}', formatSec(challengeTarget)));
    }
    const newPhase = phaseFor(elapsed);
    if (newPhase !== phaseLevel) {
      phaseLevel = newPhase;
      if (phaseLevel === 6 && !reached99) {
        reached99 = true;
        sfxClear99();
        showToast(tr('cleared99Toast'));
      } else {
        sfxPhase();
      }
    }

    // Periodic 2.2s breather every 15s cycle (after 15s) to create rhythmic flow
    const cycleMod = elapsed % 15;
    const inBreather = elapsed > 14 && cycleMod < 2.1;

    // Spawn waves
    if (!inBreather) {
      const basicInterval = Math.max(0.11, 0.38 - elapsed * 0.0032);
      basicAcc += dt;
      while (basicAcc >= basicInterval) {
        basicAcc -= basicInterval;
        spawnBasicBullet();
      }

      if (elapsed >= 15) {
        const sniperInterval = Math.max(1.15, 2.5 - (elapsed - 15) * 0.018);
        sniperAcc += dt;
        if (sniperAcc >= sniperInterval) {
          sniperAcc -= sniperInterval;
          spawnSniperTelegraph();
        }
      }

      if (elapsed >= 30) {
        const splitInterval = Math.max(1.8, 3.6 - (elapsed - 30) * 0.025);
        splitAcc += dt;
        if (splitAcc >= splitInterval) {
          splitAcc -= splitInterval;
          spawnSplitterBullet();
        }
      }

      if (elapsed >= 48) {
        const wallInterval = Math.max(3.2, 5.4 - (elapsed - 48) * 0.035);
        wallAcc += dt;
        if (wallAcc >= wallInterval) {
          wallAcc -= wallInterval;
          spawnGapWall();
        }
      }
    }

    // Update telegraphs -> fire sniper darts
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const tg = telegraphs[i];
      tg.timer -= dt;
      if (tg.timer <= 0) {
        const speed = 290 + Math.min(elapsed * 1.4, 110);
        bullets.push({
          kind: 'sniper',
          x: tg.x,
          y: tg.y,
          vx: Math.cos(tg.angle) * speed,
          vy: Math.sin(tg.angle) * speed,
          r: 4.2,
          angle: tg.angle,
          grazed: false
        });
        telegraphs.splice(i, 1);
      }
    }

    // Update bullets
    const nextBullets = [];
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === 'split') {
        b.fuse -= dt;
        if (b.fuse <= 0) {
          const base = rng() * Math.PI * 0.5;
          const spd = 165 + Math.min(elapsed * 1.0, 60);
          for (let k = 0; k < 4; k++) {
            const a = base + (k * Math.PI) / 2;
            nextBullets.push({
              kind: 'shard',
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              r: 3.8,
              grazed: false
            });
          }
          continue;
        }
      }
      if (b.x > -36 && b.x < W + 36 && b.y > -36 && b.y < H + 36) {
        nextBullets.push(b);
      }
    }
    bullets = nextBullets;

    // Update graze sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      sparks[i].life -= dt;
      if (sparks[i].life <= 0) sparks.splice(i, 1);
    }

    // Compute desired player displacement (Unified maxSpeed cap across all inputs)
    const maxStep = MAX_SPEED * dt;
    let moveX = 0;
    let moveY = 0;

    let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      moveX = (kx / len) * maxStep;
      moveY = (ky / len) * maxStep;
      dragPendingX = 0;
      dragPendingY = 0;
      mouseTarget = null;
    } else if (dragPendingX !== 0 || dragPendingY !== 0) {
      const dist = Math.hypot(dragPendingX, dragPendingY);
      if (dist <= maxStep) {
        moveX = dragPendingX;
        moveY = dragPendingY;
        dragPendingX = 0;
        dragPendingY = 0;
      } else {
        const ratio = maxStep / dist;
        moveX = dragPendingX * ratio;
        moveY = dragPendingY * ratio;
        dragPendingX -= moveX;
        dragPendingY -= moveY;
      }
    } else if (saved.mouseFollow && mouseTarget) {
      const dx = mouseTarget.x - player.x;
      const dy = mouseTarget.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        const step = Math.min(dist, maxStep);
        moveX = (dx / dist) * step;
        moveY = (dy / dist) * step;
      }
    }

    // Sub-stepped swept movement & collision check (prevents tunneling)
    const totalMove = Math.hypot(moveX, moveY);
    const steps = Math.max(1, Math.ceil(totalMove / 3));
    const sx = moveX / steps;
    const sy = moveY / steps;
    const pad = PLAYER_VISUAL_R;

    for (let s = 0; s < steps; s++) {
      player.x = Math.min(W - pad, Math.max(pad, player.x + sx));
      player.y = Math.min(H - pad, Math.max(pad, player.y + sy));
      const hit = checkCollisionsAt(player.x, player.y);
      if (hit) {
        trail.push({ x: player.x, y: player.y, t: elapsed });
        triggerGameOver(hit, player.x, player.y);
        return;
      }
    }

    trail.push({ x: player.x, y: player.y, t: elapsed });
    while (trail.length > 1 && elapsed - trail[0].t > TRAIL_WINDOW) {
      trail.shift();
    }

    updateHud();
  }

  // Rendering (Crisp DPR canvas, geometric radar aesthetics)
  function palette() {
    const light = effectiveTheme() === 'light';
    return light ? {
      bg: '#faf9f5',
      grid: 'rgba(30, 37, 34, 0.08)',
      ring: 'rgba(30, 37, 34, 0.11)',
      borderOverclock: '#0f766e',
      playerShell: '#1e2522',
      playerFill: '#faf9f5',
      playerCore: '#0f766e',
      grazeRing: 'rgba(15, 118, 110, 0.22)',
      dot: '#d9383a',
      sniper: '#b91c1c',
      sniperLine: 'rgba(217, 56, 58, 0.45)',
      split: '#d97706',
      shard: '#ea580c',
      wall: '#4f46e5',
      spark: '#0f766e',
      trail: 'rgba(15, 118, 110, 0.72)'
    } : {
      bg: '#14181e',
      grid: 'rgba(237, 241, 245, 0.055)',
      ring: 'rgba(237, 241, 245, 0.085)',
      borderOverclock: '#2dd4bf',
      playerShell: '#edf1f5',
      playerFill: '#14181e',
      playerCore: '#38bdf8',
      grazeRing: 'rgba(56, 189, 248, 0.22)',
      dot: '#f43f5e',
      sniper: '#fb7185',
      sniperLine: 'rgba(244, 63, 94, 0.5)',
      split: '#f59e0b',
      shard: '#fbbf24',
      wall: '#a78bfa',
      spark: '#e0f2fe',
      trail: 'rgba(56, 189, 248, 0.78)'
    };
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(W * dpr);
    const targetH = Math.round(H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render() {
    resizeCanvas();
    const p = palette();

    // Background
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // Minimalist radar crosshair & concentric range rings
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
    ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
    ctx.stroke();

    ctx.strokeStyle = p.ring;
    for (const r of [75, 150, 225]) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Overclock 99s+ inner frame highlight
    if (reached99) {
      ctx.strokeStyle = p.borderOverclock;
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }

    // Sniper telegraphs (dashed warning lines)
    for (let i = 0; i < telegraphs.length; i++) {
      const tg = telegraphs[i];
      const progress = 1 - tg.timer / tg.maxTimer;
      ctx.save();
      ctx.strokeStyle = p.sniperLine;
      ctx.lineWidth = 1 + progress * 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(tg.x, tg.y);
      ctx.lineTo(tg.x + Math.cos(tg.angle) * 650, tg.y + Math.sin(tg.angle) * 650);
      ctx.stroke();
      ctx.restore();
    }

    // Last-2s death replay trail (only shown on game over)
    if (gameState === 'over' && trail.length > 1) {
      ctx.save();
      ctx.lineWidth = 2;
      for (let i = 1; i < trail.length; i++) {
        const age = Math.max(0, elapsed - trail[i].t);
        const alpha = Math.max(0.08, (1 - age / TRAIL_WINDOW) * 0.85);
        ctx.strokeStyle = effectiveTheme() === 'light'
          ? `rgba(15, 118, 110, ${alpha.toFixed(2)})`
          : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bullets
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.kind === 'dot' || b.kind === 'shard') {
        ctx.fillStyle = b.kind === 'dot' ? p.dot : p.shard;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'sniper') {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = p.sniper;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-7, 4.5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (b.kind === 'split') {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.strokeStyle = p.split;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -b.r - 1);
        ctx.lineTo(b.r + 1, 0);
        ctx.lineTo(0, b.r + 1);
        ctx.lineTo(-b.r - 1, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      } else if (b.kind === 'wall') {
        ctx.fillStyle = p.wall;
        ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
    }

    // Graze sparks
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const a = sp.life / sp.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.spark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4 + (1 - a) * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player craft (diamond shell + crisp central hitbox core)
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.strokeStyle = p.grazeRing;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_GRAZE_R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.playerFill;
    ctx.strokeStyle = p.playerShell;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -PLAYER_VISUAL_R);
    ctx.lineTo(PLAYER_VISUAL_R * 0.88, 0);
    ctx.lineTo(0, PLAYER_VISUAL_R);
    ctx.lineTo(-PLAYER_VISUAL_R * 0.88, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gameState === 'over' ? p.dot : p.playerCore;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_HIT_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Lethal bullet trajectory highlight on game over
    if (gameState === 'over' && lethalInfo) {
      ctx.save();
      const speed = Math.hypot(lethalInfo.vx, lethalInfo.vy) || 1;
      const ux = lethalInfo.vx / speed;
      const uy = lethalInfo.vy / speed;
      ctx.strokeStyle = p.dot;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(lethalInfo.bx - ux * 110, lethalInfo.by - uy * 110);
      ctx.lineTo(lethalInfo.bx + ux * 55, lethalInfo.by + uy * 55);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lethalInfo.px, lethalInfo.py, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Main 60fps loop with dt clamp (prevents tab-switch tunneling)
  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;
    updateSimulation(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Pointer Controls: Unified Relative Drag (Touch + Mouse Left-Click)
  function beginDrag(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (gameState === 'ready' && e.currentTarget === touchPad) {
      startGame();
    }
    if (gameState !== 'playing') return;
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    touchPad.classList.add('active');
    if (e.cancelable) e.preventDefault();
  }

  arenaWrap.addEventListener('pointerdown', beginDrag);
  touchPad.addEventListener('pointerdown', beginDrag);

  window.addEventListener('pointermove', e => {
    if (gameState !== 'playing') return;
    if (activePointerId === e.pointerId) {
      const rect = arenaWrap.getBoundingClientRect();
      const scale = rect.width > 0 ? W / rect.width : 1;
      const dx = (e.clientX - lastPointerX) * scale * saved.sensitivity;
      const dy = (e.clientY - lastPointerY) * scale * saved.sensitivity;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragPendingX += dx;
      dragPendingY += dy;
    } else if (e.pointerType === 'mouse' && saved.mouseFollow) {
      const rect = arenaWrap.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const lx = Math.min(W, Math.max(0, ((e.clientX - rect.left) / rect.width) * W));
        const ly = Math.min(H, Math.max(0, ((e.clientY - rect.top) / rect.height) * H));
        mouseTarget = { x: lx, y: ly };
      }
    }
  }, { passive: true });

  function endDrag(e) {
    if (activePointerId === e.pointerId) {
      activePointerId = null;
      dragPendingX = 0;
      dragPendingY = 0;
      touchPad.classList.remove('active');
    }
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // Prevent iOS Safari scroll/zoom interference inside play/touch zones
  for (const zone of [arenaWrap, touchPad]) {
    zone.addEventListener('touchstart', e => {
      if (gameState === 'playing' && e.cancelable) e.preventDefault();
    }, { passive: false });
  }

  // Keyboard Controls
  window.addEventListener('keydown', e => {
    if (dialog.open) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = true; mouseTarget = null; if (gameState === 'playing') e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = true; mouseTarget = null; if (gameState === 'playing') e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; mouseTarget = null; if (gameState === 'playing') e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; mouseTarget = null; if (gameState === 'playing') e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') {
      if (gameState === 'ready') { e.preventDefault(); startGame(); }
      else if (gameState === 'over' && deathTimer <= 0) { e.preventDefault(); startGame(); }
      else if (gameState === 'paused') { e.preventDefault(); resumeGame(); }
    } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (gameState === 'playing' || gameState === 'paused' || (gameState === 'over' && deathTimer <= 0)) {
        e.preventDefault();
        startGame();
      }
    } else if (e.key === 'p' || e.key === 'P') {
      if (gameState === 'playing') pauseGame();
      else if (gameState === 'paused') resumeGame();
    } else if (e.key === 'Escape') {
      if (gameState === 'playing') pauseGame();
    } else if (e.key === '?') {
      pauseGame();
      dialog.showModal();
    }
  });

  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  // Auto-pause on tab switch or window blur
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameState === 'playing') pauseGame();
  });
  window.addEventListener('blur', () => {
    if (gameState === 'playing') pauseGame();
  });

  // Share (R053: high-motivation home challenge & result report)
  function buildShareUrl(includeScore = false) {
    const base = location.protocol === 'file:'
      ? 'https://peterkuo.github.io/dodge-99/'
      : location.origin + location.pathname;
    const seedPart = `seed=${encodeURIComponent(activeSeed)}`;
    if (includeScore && elapsed > 0) {
      return `${base}#${seedPart}&target=${elapsed.toFixed(2)}`;
    }
    return `${base}#${seedPart}`;
  }

  async function sharePayload(includeScore) {
    const url = buildShareUrl(includeScore);
    const title = tr('appTitle');
    const text = includeScore
      ? tr('shareResultText')
          .replace('{time}', formatSec(elapsed))
          .replace('{rank}', rankFor(elapsed))
          .replace('{graze}', String(grazeCount))
          .replace('{seed}', activeSeed)
      : tr('shareChallengeText').replace('{seed}', activeSeed);

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const combined = `${text}\n${url}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(combined);
        showToast(tr('copiedToast'));
        return;
      }
    } catch {}
    // Fallback textarea copy
    try {
      const ta = document.createElement('textarea');
      ta.value = combined;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(tr('copiedToast'));
    } catch {
      showToast(url);
    }
  }

  // Sound toggle UI
  function syncSoundButton() {
    const btn = el('soundToggle');
    btn.setAttribute('aria-pressed', String(saved.sound));
    btn.querySelector('.icon-sound-on').hidden = !saved.sound;
    btn.querySelector('.icon-sound-off').hidden = saved.sound;
  }

  // Translate all UI strings
  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle || 'Dodge 99';
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';

    for (const id of ['language', 'help', 'close']) {
      el(id).setAttribute('aria-label', t[id]);
    }
    el('soundToggle').setAttribute('aria-label', t.soundLabel);
    el('pauseBtn').setAttribute('aria-label', t.pauseLabel);
    el('modeToggleMobile').setAttribute('aria-label', t.modeLabel);

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }

    renderBoldParagraph(el('howToControls'), t.howToControls);
    renderBoldParagraph(el('howToHitbox'), t.howToHitbox);
    renderBoldParagraph(el('howToWaves'), t.howToWaves);
    renderBoldParagraph(el('howToSeed'), t.howToSeed);

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'dodge-99', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }

    updateHud();
    if (gameState === 'over') {
      el('overStatus').textContent = elapsed >= 99 ? tr('clearedLabel') : tr('hitLabel');
      el('overRank').textContent = rankFor(elapsed);
      el('switchModeOverBtn').textContent = mode === 'daily' ? tr('switchToFree') : tr('switchToDaily');
    }
  }

  // Wire controls
  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  el('help').onclick = () => {
    pauseGame();
    dialog.showModal();
  };
  el('soundToggle').onclick = () => {
    saved.sound = !saved.sound;
    persistState();
    syncSoundButton();
    if (saved.sound) sfxGraze();
  };

  el('startBtn').onclick = () => startGame();
  el('retryBtn').onclick = () => { if (deathTimer <= 0) startGame(); };
  el('sameSeedBtn').onclick = () => { if (deathTimer <= 0) startGame(true); };
  el('pauseBtn').onclick = pauseGame;
  el('resumeBtn').onclick = resumeGame;
  el('restartPausedBtn').onclick = () => startGame();

  el('modeDailySide').onclick = () => switchMode('daily');
  el('modeFreeSide').onclick = () => switchMode('free');
  el('modeToggleMobile').onclick = () => switchMode(mode === 'daily' ? 'free' : 'daily');
  el('switchModeOverBtn').onclick = () => switchMode(mode === 'daily' ? 'free' : 'daily');

  el('shareHomeBtn').onclick = () => sharePayload(false);
  el('shareResultBtn').onclick = () => sharePayload(true);

  // Preferences inside Help dialog
  const themeSelect = el('themeSelect');
  const sensSelect = el('sensSelect');
  const hapticsToggle = el('hapticsToggle');
  const mouseFollowToggle = el('mouseFollowToggle');

  themeSelect.value = saved.theme;
  sensSelect.value = String(saved.sensitivity);
  hapticsToggle.checked = saved.haptics;
  mouseFollowToggle.checked = saved.mouseFollow;

  themeSelect.onchange = () => {
    saved.theme = themeSelect.value;
    persistState();
    applyTheme();
  };
  sensSelect.onchange = () => {
    saved.sensitivity = Number(sensSelect.value) || 1.25;
    persistState();
  };
  hapticsToggle.onchange = () => {
    saved.haptics = hapticsToggle.checked;
    persistState();
  };
  mouseFollowToggle.onchange = () => {
    saved.mouseFollow = mouseFollowToggle.checked;
    persistState();
  };

  // Boot
  applyTheme();
  syncSoundButton();
  translate();
  setOverlays();
  requestAnimationFrame(loop);
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
