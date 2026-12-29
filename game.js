(() => {
  "use strict";

  // Logical coordinate space (scaled cleanly to any responsive viewport)
  const COLS = 24;
  const ROWS = 15;
  const TILE = 40;
  const WORLD_W = COLS * TILE; // 960
  const WORLD_H = ROWS * TILE; // 600

  const TILE_EMPTY = 0;
  const TILE_WALL = 1;
  const TILE_EXIT = 2;
  const TILE_BARRIER = 3;
  const TILE_DAMAGED = 4;
  const TILE_RESTRICTED = 5;

  const ROUTE_COLORS = [
    "#38bdf8", // cyan
    "#fbbf24", // amber
    "#a78bfa", // violet
    "#f472b6", // pink
    "#2dd4bf", // teal
    "#fb923c"  // orange
  ];

  const TOOL_HINTS = {
    beacon: "<strong>Guide:</strong> Click or drag to place directional beacons that pull civilians along a safe route.",
    barrier: "<strong>Barrier:</strong> Place temporary fire doors to slow spreading flames and redirect crowds.",
    extinguisher: "<strong>Spray:</strong> Click near flames to extinguish fires inside a 1.6-tile radius.",
    erase: "<strong>Erase:</strong> Remove your placed guide beacons or barriers."
  };

  const BARRIER_COST = 15;
  const SPRAY_COST = 20;

  // Floorplan definitions
  const LEVELS = [
    {
      name: "1. Office Wing",
      timeLimit: 90,
      lives: 3,
      requiredEvac: 4,
      barriers: 4,
      extinguishers: 3,
      budget: 100,
      fireSpreadInterval: 8.5,
      briefing: "Beginner Sector: Click civilians to select them, then click along the open roads to guide everyone to the green SAFE zones.",
      map: [
        "########################",
        "#......................#",
        "#..###..........###....E",
        "#..###..........###....E",
        "#......................#",
        "#......................#",
        "#......####..####......#",
        "#......####..####......#",
        "#......................#",
        "#......................#",
        "#..###..........###....#",
        "#..###..........###....#",
        "#......................#",
        "#......................#",
        "##########EEEE##########"
      ],
      fires: [{ c: 11, r: 2 }],
      spawns: [
        { c: 2, r: 5, n: 2 },
        { c: 2, r: 9, n: 2 },
        { c: 11, r: 11, n: 2 }
      ]
    },
    {
      name: "2. Atrium Hall",
      timeLimit: 75,
      lives: 3,
      requiredEvac: 18,
      barriers: 3,
      extinguishers: 2,
      budget: 45,
      fireSpreadInterval: 4.0,
      briefing: "Stricter $45 budget! Toggle Gates A, B & C to open safe detours around blocked roads and fires.",
      map: [
        "######EE########EE######",
        "#......................#",
        "#..####..######..####..#",
        "#..#..#..#....#..#..#..#",
        "#..#.....#....#.....#..#",
        "#..####..##..##..####..#",
        "#..X....X......R....X..#",
        "#..###...######...###..#",
        "#..#................#..#",
        "#..#..####....####..#..#",
        "#..#..#...R..X...#..#..#",
        "#.....#..######..#.....#",
        "#..####..........####..#",
        "#......................#",
        "###########EE###########"
      ],
      fires: [{ c: 11, r: 6 }, { c: 12, r: 6 }],
      switches: [
        {
          id: "A",
          c: 7,
          r: 1,
          open: false,
          label: "Gate A",
          gates: [{ c: 11, r: 5 }, { c: 12, r: 5 }]
        },
        {
          id: "B",
          c: 16,
          r: 13,
          open: true,
          label: "Gate B",
          gates: [{ c: 11, r: 13 }, { c: 12, r: 13 }]
        },
        {
          id: "C",
          c: 5,
          r: 8,
          open: false,
          label: "Gate C",
          gates: [{ c: 10, r: 9 }, { c: 13, r: 9 }]
        }
      ],
      spawns: [
        { c: 2, r: 12, n: 4 },
        { c: 21, r: 12, n: 4 },
        { c: 11, r: 10, n: 4 },
        { c: 4, r: 6, n: 4 },
        { c: 19, r: 6, n: 4 },
        { c: 11, r: 3, n: 4 }
      ]
    },
    {
      name: "3. Research Lab",
      timeLimit: 90,
      barriers: 6,
      extinguishers: 5,
      budget: 80,
      fireSpreadInterval: 3.6,
      briefing: "Dual chemical fires are spreading rapidly through the lab corridors. Extinguish bottlenecks and guide teams fast.",
      map: [
        "####EE############EE####",
        "#......#........#......#",
        "#..##..#..####..#..##..#",
        "#......#..#..#..#......#",
        "#..#####..#..#..#####..#",
        "#......................#",
        "###..#####.##.#####..###",
        "#....#...X....R...#....#",
        "#.##.#..###..###..#.##.#",
        "#....#..#......#..#....#",
        "#..###..#..##..#..###..#",
        "#......................#",
        "#..#####..####..#####..#",
        "#.........R..X.........#",
        "#########EE##EE#########"
      ],
      fires: [{ c: 11, r: 5 }, { c: 4, r: 11 }, { c: 19, r: 11 }],
      spawns: [
        { c: 2, r: 2, n: 4 },
        { c: 21, r: 2, n: 4 },
        { c: 11, r: 2, n: 3 },
        { c: 1, r: 8, n: 4 },
        { c: 22, r: 8, n: 4 },
        { c: 11, r: 9, n: 4 },
        { c: 11, r: 13, n: 4 }
      ]
    }
  ];

  // DOM references
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hudLevel = document.getElementById("hudLevel");
  const hudEvacuated = document.getElementById("hudEvacuated");
  const hudRemaining = document.getElementById("hudRemaining");
  const hudLost = document.getElementById("hudLost");
  const hudTime = document.getElementById("hudTime");
  const hudScore = document.getElementById("hudScore");
  const countBarrier = document.getElementById("countBarrier");
  const countExtinguisher = document.getElementById("countExtinguisher");
  const hudBarrier = document.getElementById("hudBarrier");
  const hudSpray = document.getElementById("hudSpray");
  const hudBudget = document.getElementById("hudBudget");
  const hudLives = document.getElementById("hudLives");
  const evacProgress = document.getElementById("evacProgress");
  const toolHint = document.getElementById("toolHint");
  const briefingText = document.getElementById("briefingText");
  const statusText = document.getElementById("statusText");
  const selectionStatus = document.getElementById("selectionStatus");
  const btnStartPause = document.getElementById("btnStartPause");
  const btnReset = document.getElementById("btnReset");
  const btnSpeed = document.getElementById("btnSpeed");
  const levelSelect = document.getElementById("levelSelect");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayMessage = document.getElementById("overlayMessage");
  const overlayStats = document.getElementById("overlayStats");
  const btnOverlayPrimary = document.getElementById("btnOverlayPrimary");
  const btnOverlaySecondary = document.getElementById("btnOverlaySecondary");
  const mainMenu = document.getElementById("mainMenu");
  const btnMenuPlay = document.getElementById("btnMenuPlay");
  const btnMenuHowTo = document.getElementById("btnMenuHowTo");
  const btnMenuSound = document.getElementById("btnMenuSound");
  const howToPlayModal = document.getElementById("howToPlayModal");
  const btnCloseHowTo = document.getElementById("btnCloseHowTo");
  const soundModal = document.getElementById("soundModal");
  const btnCloseSound = document.getElementById("btnCloseSound");
  const btnTestSound = document.getElementById("btnTestSound");
  const chkSfxEnabled = document.getElementById("chkSfxEnabled");
  const rngVolume = document.getElementById("rngVolume");
  const volValue = document.getElementById("volValue");
  const pauseMenu = document.getElementById("pauseMenu");
  const btnPauseResume = document.getElementById("btnPauseResume");
  const btnPauseRestart = document.getElementById("btnPauseRestart");
  const btnPauseMainMenu = document.getElementById("btnPauseMainMenu");
  const btnMuteToggle = document.getElementById("btnMuteToggle");
  const toolButtons = Array.from(document.querySelectorAll(".tool-btn"));

  // Web Audio API sound effects & subtle ambient music helper
  const audio = {
    enabled: true,
    volume: 0.6,
    ctx: null,
    musicTimer: null,
    musicStep: 0,
    ensureCtx() {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    play(freq = 520, duration = 0.08, type = "sine", gainScale = 0.14) {
      if (!this.enabled || this.volume <= 0) return;
      try {
        const ctx = this.ensureCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = this.volume * gainScale;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.stop(ctx.currentTime + duration);
      } catch (_) {
        // Ignore audio context errors on restricted browsers
      }
    },
    select() {
      this.play(560, 0.07, "sine", 0.12);
    },
    route() {
      this.play(440, 0.06, "triangle", 0.1);
      setTimeout(() => this.play(620, 0.07, "triangle", 0.1), 50);
    },
    evac() {
      this.play(523.25, 0.09, "sine", 0.14);
      setTimeout(() => this.play(659.25, 0.1, "sine", 0.14), 70);
      setTimeout(() => this.play(783.99, 0.16, "sine", 0.14), 140);
    },
    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => this.play(n, 0.22, "triangle", 0.16), i * 110);
      });
    },
    startMusic() {
      if (this.musicTimer || !this.enabled) return;
      const bass = [130.81, 130.81, 146.83, 164.81, 130.81, 196.0, 164.81, 146.83];
      this.musicTimer = setInterval(() => {
        if (!this.enabled || this.volume <= 0) return;
        const note = bass[this.musicStep % bass.length];
        this.musicStep++;
        this.play(note, 0.42, "sine", 0.035);
      }, 650);
    },
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    },
    syncMuteUI() {
      if (btnMuteToggle) {
        btnMuteToggle.textContent = this.enabled ? "🔊" : "🔇";
        btnMuteToggle.title = this.enabled ? "Mute Audio" : "Unmute Audio";
      }
      if (chkSfxEnabled) chkSfxEnabled.checked = this.enabled;
    }
  };

  // Game state
  const state = {
    levelIndex: 0,
    mode: "ready", // ready | running | paused | won | lost
    speed: 1,
    tool: "beacon",
    timeLeft: 70,
    score: 0,
    evacuated: 0,
    lost: 0,
    lives: 3,
    requiredEvac: 4,
    totalCivilians: 0,
    barriersLeft: 4,
    extinguishersLeft: 3,
    budget: 100,
    fireTimer: 0,
    elapsed: 0,
    grid: [],
    exits: [],
    fires: new Map(), // key "c,r" -> { c, r, hp, pulse }
    switches: [], // environmental switches that toggle gates
    beacons: [], // { x, y, dx, dy }
    civilians: [],
    particles: [],
    popups: [],
    rings: [], // expanding safe-zone evacuation shockwave rings
    distField: [], // BFS distance to nearest exit
    dragging: false,
    lastDragPoint: null,
    hoverTile: null,
    selectedIds: new Set()
  };

  let lastFrame = 0;

  function key(c, r) {
    return `${c},${r}`;
  }

  function inBounds(c, r) {
    return c >= 0 && r >= 0 && c < COLS && r < ROWS;
  }

  function tileCenter(c, r) {
    return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
  }

  function worldToTile(x, y) {
    return { c: Math.floor(x / TILE), r: Math.floor(y / TILE) };
  }

  function isSolid(c, r) {
    if (!inBounds(c, r)) return true;
    const t = state.grid[r][c];
    return (
      t === TILE_WALL ||
      t === TILE_BARRIER ||
      t === TILE_DAMAGED ||
      t === TILE_RESTRICTED
    );
  }

  function loadLevel(idx) {
    state.levelIndex = idx;
    const lvl = LEVELS[idx];
    state.mode = "ready";
    state.timeLeft = lvl.timeLimit;
    state.score = 0;
    state.evacuated = 0;
    state.lost = 0;
    state.lives = lvl.lives ?? 3;
    state.requiredEvac = lvl.requiredEvac ?? 0;
    state.barriersLeft = lvl.barriers;
    state.extinguishersLeft = lvl.extinguishers;
    state.budget = lvl.budget;
    state.fireTimer = 0;
    state.elapsed = 0;
    state.beacons = [];
    state.particles = [];
    state.popups = [];
    state.rings = [];
    state.fires = new Map();
    state.switches = [];
    state.exits = [];
    state.grid = [];
    state.civilians = [];

    for (let r = 0; r < ROWS; r++) {
      const row = [];
      const line = lvl.map[r];
      for (let c = 0; c < COLS; c++) {
        const ch = line[c] || "#";
        if (ch === "#") {
          row.push(TILE_WALL);
        } else if (ch === "E") {
          row.push(TILE_EXIT);
          state.exits.push({ c, r, count: 0, capacity: 8 });
        } else if (ch === "X") {
          row.push(TILE_DAMAGED);
        } else if (ch === "R") {
          row.push(TILE_RESTRICTED);
        } else {
          row.push(TILE_EMPTY);
        }
      }
      state.grid.push(row);
    }

    for (const f of lvl.fires) {
      state.fires.set(key(f.c, f.r), {
        c: f.c,
        r: f.r,
        intensity: 1,
        phase: Math.random() * Math.PI * 2
      });
    }

    if (lvl.switches) {
      for (const sw of lvl.switches) {
        const clone = {
          id: sw.id,
          c: sw.c,
          r: sw.r,
          open: sw.open,
          label: sw.label,
          gates: sw.gates.map((g) => ({ c: g.c, r: g.r }))
        };
        state.switches.push(clone);
        for (const g of clone.gates) {
          if (inBounds(g.c, g.r)) {
            state.grid[g.r][g.c] = clone.open ? TILE_EMPTY : TILE_BARRIER;
          }
        }
      }
    }

    let id = 1;
    for (const sp of lvl.spawns) {
      for (let i = 0; i < sp.n; i++) {
        const angle = (Math.PI * 2 * i) / sp.n;
        const radius = sp.n > 1 ? 8 : 0;
        const center = tileCenter(sp.c, sp.r);
        state.civilians.push({
          id: id++,
          x: center.x + Math.cos(angle) * radius,
          y: center.y + Math.sin(angle) * radius,
          vx: 0,
          vy: 0,
          angle: 0,
          speed: 48 + Math.random() * 18,
          hp: 100,
          panic: 0,
          status: "waiting", // waiting | moving | evacuated
          evacuated: false,
          bob: Math.random() * Math.PI * 2,
          path: [], // custom clicked destination waypoints [{x, y}]
          routeColor: ROUTE_COLORS[(id - 2) % ROUTE_COLORS.length]
        });
      }
    }

    state.totalCivilians = state.civilians.length;
    state.selectedIds.clear();
    levelSelect.value = String(idx);
    briefingText.textContent = lvl.briefing;

    // Show pre-level instructions overlay
    const req = lvl.requiredEvac > 0 ? lvl.requiredEvac : Math.ceil(state.totalCivilians * 0.7);
    overlay.hidden = false;
    overlayTitle.textContent = lvl.name;
    overlayMessage.textContent = lvl.briefing;
    overlayStats.innerHTML = `
      <div class="overlay-stat"><span class="k">Timer</span><span class="v">${lvl.timeLimit}s</span></div>
      <div class="overlay-stat"><span class="k">Target</span><span class="v">${req} / ${state.totalCivilians}</span></div>
      <div class="overlay-stat"><span class="k">Budget</span><span class="v">$${lvl.budget}</span></div>
    `;
    btnOverlayPrimary.textContent = idx === 0 ? "Start Level 1" : `Start Level ${idx + 1}`;
    btnOverlaySecondary.style.display = "none";

    recomputeDistanceField();
    updateUI();
  }

  // Check if a civilian's planned route is clear of solid obstacles and fires
  function isPathValid(civ) {
    if (!civ.path || civ.path.length === 0) return true;
    let prevX = civ.x;
    let prevY = civ.y;
    for (const wp of civ.path) {
      const dist = Math.hypot(wp.x - prevX, wp.y - prevY);
      const steps = Math.max(1, Math.ceil(dist / 10));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = prevX + (wp.x - prevX) * t;
        const sy = prevY + (wp.y - prevY) * t;
        const { c, r } = worldToTile(sx, sy);
        if (isSolid(c, r) || state.fires.has(key(c, r))) {
          return false;
        }
      }
      prevX = wp.x;
      prevY = wp.y;
    }
    return true;
  }

  // BFS distance map from all exits, respecting walls/barriers and adding soft cost to fires
  function recomputeDistanceField() {
    const dist = Array.from({ length: ROWS }, () => Array(COLS).fill(Infinity));
    const queue = [];

    for (const ex of state.exits) {
      dist[ex.r][ex.c] = 0;
      queue.push({ c: ex.c, r: ex.r });
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const base = dist[cur.r][cur.c];
      for (const [dc, dr] of dirs) {
        const nc = cur.c + dc;
        const nr = cur.r + dr;
        if (!inBounds(nc, nr) || isSolid(nc, nr)) continue;
        const firePenalty = state.fires.has(key(nc, nr)) ? 14 : 1;
        const nextDist = base + firePenalty;
        if (nextDist < dist[nr][nc]) {
          dist[nr][nc] = nextDist;
          queue.push({ c: nc, r: nr });
        }
      }
    }

    state.distField = dist;
  }

  function updateUI() {
    hudLevel.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
    hudEvacuated.textContent = `${state.evacuated} / ${state.totalCivilians}`;
    const remaining = Math.max(0, state.totalCivilians - state.evacuated - state.lost);
    if (hudRemaining) hudRemaining.textContent = String(remaining);
    hudLost.textContent = String(state.lost);
    hudScore.textContent = String(Math.round(state.score));

    const t = Math.max(0, Math.ceil(state.timeLeft));
    const mm = String(Math.floor(t / 60)).padStart(2, "0");
    const ss = String(t % 60).padStart(2, "0");
    hudTime.textContent = `${mm}:${ss}`;

    countBarrier.textContent = String(state.barriersLeft);
    countExtinguisher.textContent = String(state.extinguishersLeft);
    if (hudBarrier) hudBarrier.textContent = String(state.barriersLeft);
    if (hudSpray) hudSpray.textContent = String(state.extinguishersLeft);
    if (hudBudget) hudBudget.textContent = String(state.budget);
    if (hudLives) hudLives.textContent = String(state.lives);
    if (evacProgress) {
      const pct = state.totalCivilians > 0 ? Math.round((state.evacuated / state.totalCivilians) * 100) : 0;
      evacProgress.style.width = `${pct}%`;
    }

    updateSelectionUI();

    if (state.mode === "ready") {
      btnStartPause.textContent = "Start Evacuation";
      statusText.textContent = "Plan your route or click Start Evacuation. Space pauses/resumes.";
    } else if (state.mode === "running") {
      btnStartPause.textContent = "Pause";
      statusText.textContent = "Evacuation active! Guide civilians and contain spreading flames.";
    } else if (state.mode === "paused") {
      btnStartPause.textContent = "Resume";
      statusText.textContent = "Paused. Place guides, barriers, or spray charges before resuming.";
    }

    btnSpeed.textContent = `${state.speed}x Speed`;
  }

  function updateSelectionUI() {
    if (!selectionStatus) return;
    // Prune evacuated or lost IDs
    for (const id of Array.from(state.selectedIds)) {
      const civ = state.civilians.find((c) => c.id === id && !c.evacuated);
      if (!civ) state.selectedIds.delete(id);
    }
    const count = state.selectedIds.size;
    if (count === 0) {
      selectionStatus.textContent = "Selected: None";
      selectionStatus.classList.remove("has-selection");
    } else if (count === 1) {
      const [id] = state.selectedIds;
      selectionStatus.textContent = `Selected: Civilian #${id}`;
      selectionStatus.classList.add("has-selection");
    } else {
      const ids = Array.from(state.selectedIds).slice(0, 4).map((id) => `#${id}`).join(", ");
      const extra = count > 4 ? ` +${count - 4}` : "";
      selectionStatus.textContent = `Selected: ${count} (${ids}${extra})`;
      selectionStatus.classList.add("has-selection");
    }
  }

  function setTool(tool) {
    state.tool = tool;
    for (const btn of toolButtons) {
      btn.classList.toggle("active", btn.dataset.tool === tool);
    }
    toolHint.innerHTML = TOOL_HINTS[tool] || "";
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.0 });
  }

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 85;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 3.5,
        color
      });
    }
  }

  function applyToolAt(x, y, isDrag = false) {
    const { c, r } = worldToTile(x, y);
    if (!inBounds(c, r)) return;

    if (state.tool === "beacon") {
      if (isSolid(c, r)) return;
      if (state.lastDragPoint) {
        const dx = x - state.lastDragPoint.x;
        const dy = y - state.lastDragPoint.y;
        const len = Math.hypot(dx, dy);
        if (len < 24 && isDrag) return;
        const nx = len > 1 ? dx / len : 1;
        const ny = len > 1 ? dy / len : 0;
        if (state.beacons.length > 0 && isDrag) {
          const prev = state.beacons[state.beacons.length - 1];
          prev.dx = nx;
          prev.dy = ny;
        }
        state.beacons.push({ x, y, dx: nx, dy: ny });
        if (state.beacons.length > 24) state.beacons.shift();
        state.lastDragPoint = { x, y };
      } else {
        // Point toward nearest exit by default
        let dx = 1;
        let dy = 0;
        if (state.exits.length > 0) {
          let best = Infinity;
          for (const ex of state.exits) {
            const p = tileCenter(ex.c, ex.r);
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < best) {
              best = d;
              dx = (p.x - x) / (d || 1);
              dy = (p.y - y) / (d || 1);
            }
          }
        }
        state.beacons.push({ x, y, dx, dy });
        if (state.beacons.length > 24) state.beacons.shift();
        state.lastDragPoint = { x, y };
      }
      spawnBurst(x, y, "#38bdf8", 5);
    } else if (state.tool === "barrier" && !isDrag) {
      if (state.grid[r][c] === TILE_EMPTY && !state.fires.has(key(c, r))) {
        if (state.barriersLeft <= 0 || state.budget < BARRIER_COST) {
          addPopup(x, y - 6, state.budget < BARRIER_COST ? `NEED $${BARRIER_COST}` : "NO BARRIERS", "#f43f5e");
          return;
        }
        state.grid[r][c] = TILE_BARRIER;
        state.barriersLeft--;
        state.budget -= BARRIER_COST;
        recomputeDistanceField();
        const p = tileCenter(c, r);
        spawnBurst(p.x, p.y, "#f59e0b", 8);
        addPopup(p.x, p.y - 8, `-$${BARRIER_COST}`, "#fbbf24");
        updateUI();
      }
    } else if (state.tool === "extinguisher" && !isDrag) {
      if (state.extinguishersLeft <= 0 || state.budget < SPRAY_COST) {
        addPopup(x, y - 6, state.budget < SPRAY_COST ? `NEED $${SPRAY_COST}` : "NO SPRAY", "#f43f5e");
        return;
      }
      let removed = 0;
      const radius = TILE * 1.65;
      for (const [k, f] of Array.from(state.fires.entries())) {
        const p = tileCenter(f.c, f.r);
        if (Math.hypot(p.x - x, p.y - y) <= radius) {
          state.fires.delete(k);
          removed++;
          spawnBurst(p.x, p.y, "#7dd3fc", 12);
        }
      }
      state.extinguishersLeft--;
      state.budget -= SPRAY_COST;
      if (removed > 0) {
        state.score += removed * 35;
        addPopup(x, y, `-${removed} fire`, "#7dd3fc");
        recomputeDistanceField();
      } else {
        spawnBurst(x, y, "#bae6fd", 8);
      }
      updateUI();
    } else if (state.tool === "erase") {
      // Remove nearest beacon
      const idx = state.beacons.findIndex((b) => Math.hypot(b.x - x, b.y - y) < 22);
      if (idx !== -1) {
        state.beacons.splice(idx, 1);
      }
      if (state.grid[r][c] === TILE_BARRIER) {
        state.grid[r][c] = TILE_EMPTY;
        state.barriersLeft++;
        recomputeDistanceField();
        updateUI();
      }
    }
  }

  function spreadFire() {
    if (state.fires.size === 0 || state.fires.size >= 42) return;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    const candidates = [];
    for (const f of state.fires.values()) {
      for (const [dc, dr] of dirs) {
        const nc = f.c + dc;
        const nr = f.r + dr;
        if (!inBounds(nc, nr)) continue;
        if (state.grid[nr][nc] === TILE_EMPTY && !state.fires.has(key(nc, nr))) {
          candidates.push({ c: nc, r: nr });
        }
      }
    }
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.fires.set(key(pick.c, pick.r), {
      c: pick.c,
      r: pick.r,
      intensity: 1,
      phase: Math.random() * Math.PI * 2
    });
    const p = tileCenter(pick.c, pick.r);
    spawnBurst(p.x, p.y, "#f97316", 8);
    recomputeDistanceField();
  }

  function updateSimulation(dt) {
    state.elapsed += dt;

    // Particles and popups always animate smoothly
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 28 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    for (let i = state.rings.length - 1; i >= 0; i--) {
      const ring = state.rings[i];
      ring.r += 58 * dt;
      ring.life -= dt;
      if (ring.life <= 0) state.rings.splice(i, 1);
    }

    // Keep idle/evacuated sprite animations alive even when not running
    for (const civ of state.civilians) {
      if (civ.evacuated) {
        civ.status = "evacuated";
        civ.bob += dt * 3.5;
      } else if (state.mode !== "running") {
        civ.status = "waiting";
        civ.bob += dt * 2.8;
      }
    }

    if (state.mode !== "running") return;

    const scaledDt = dt * state.speed;
    state.timeLeft -= scaledDt;

    // Fire spread timer
    state.fireTimer += scaledDt;
    const lvl = LEVELS[state.levelIndex];
    if (state.fireTimer >= lvl.fireSpreadInterval) {
      state.fireTimer = 0;
      spreadFire();
    }

    // Update civilians
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    for (let i = state.civilians.length - 1; i >= 0; i--) {
      const civ = state.civilians[i];
      if (civ.evacuated) continue;
      civ.bob += scaledDt * 9;

      const { c, r } = worldToTile(civ.x, civ.y);
      if (!inBounds(c, r)) continue;

      // Reached safe zone?
      if (state.grid[r][c] === TILE_EXIT) {
        civ.evacuated = true;
        civ.status = "evacuated";
        civ.vx = 0;
        civ.vy = 0;
        const exitObj = state.exits.find((ex) => ex.c === c && ex.r === r);
        if (exitObj) exitObj.count++;
        state.evacuated++;
        state.score += 100 + Math.round(civ.hp * 0.5);
        addPopup(civ.x, civ.y - 8, "+SAFE!", "#4ade80");
        spawnBurst(civ.x, civ.y, "#4ade80", 14);
        state.rings.push({ x: civ.x, y: civ.y, r: 8, life: 0.6, maxLife: 0.6, color: "#4ade80" });
        audio.evac();
        updateUI();
        continue;
      }

      // Compute steering vector: follow custom clicked route first, else distance field
      let gx = 0;
      let gy = 0;
      const hasCustomPath = civ.path && civ.path.length > 0;
      if (hasCustomPath) {
        const wp = civ.path[0];
        const dw = Math.hypot(wp.x - civ.x, wp.y - civ.y);
        if (dw < 12) {
          civ.path.shift();
        } else {
          gx = ((wp.x - civ.x) / dw) * 1.8;
          gy = ((wp.y - civ.y) / dw) * 1.8;
        }
      }

      if (!hasCustomPath || civ.path.length === 0) {
        let bestDist = state.distField[r][c];
        let targetTile = null;

        for (const [dc, dr] of dirs) {
          const nc = c + dc;
          const nr = r + dr;
          if (!inBounds(nc, nr) || isSolid(nc, nr)) continue;
          if (state.distField[nr][nc] < bestDist) {
            bestDist = state.distField[nr][nc];
            targetTile = { c: nc, r: nr };
          }
        }

        if (targetTile) {
          const tp = tileCenter(targetTile.c, targetTile.r);
          const d = Math.hypot(tp.x - civ.x, tp.y - civ.y) || 1;
          gx = (tp.x - civ.x) / d;
          gy = (tp.y - civ.y) / d;
        }
      }

      // Influence from nearby guide beacons (only when not following an explicit custom route)
      let bx = 0;
      let by = 0;
      if (!hasCustomPath) {
        for (const b of state.beacons) {
          const d = Math.hypot(b.x - civ.x, b.y - civ.y);
          if (d < TILE * 2.8) {
            const w = (1 - d / (TILE * 2.8)) * 1.45;
            bx += b.dx * w;
            by += b.dy * w;
          }
        }
      }

      // Repulsion from fire
      let fx = 0;
      let fy = 0;
      let nearFire = false;
      for (const f of state.fires.values()) {
        const fp = tileCenter(f.c, f.r);
        const d = Math.hypot(civ.x - fp.x, civ.y - fp.y);
        if (d < TILE * 0.95) {
          civ.hp -= scaledDt * 42;
          nearFire = true;
        }
        if (d < TILE * 2.1 && d > 1) {
          const push = (1 - d / (TILE * 2.1)) * 2.2;
          fx += ((civ.x - fp.x) / d) * push;
          fy += ((civ.y - fp.y) / d) * push;
          nearFire = true;
        }
      }
      civ.panic = Math.max(0, Math.min(1, civ.panic + (nearFire ? 2 : -1) * scaledDt));

      // Gentle crowd separation
      let sx = 0;
      let sy = 0;
      for (let j = 0; j < state.civilians.length; j++) {
        if (i === j) continue;
        const other = state.civilians[j];
        const dx = civ.x - other.x;
        const dy = civ.y - other.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 18) {
          const push = (18 - d) / 18;
          sx += (dx / d) * push * 0.9;
          sy += (dy / d) * push * 0.9;
        }
      }

      let dirX = gx + bx + fx + sx;
      let dirY = gy + by + fy + sy;
      const len = Math.hypot(dirX, dirY);
      if (len > 0.01) {
        dirX /= len;
        dirY /= len;
      }

      const speed = civ.speed * (1 + civ.panic * 0.25);
      const targetVx = dirX * speed;
      const targetVy = dirY * speed;
      const accel = Math.min(1, scaledDt * 10);
      civ.vx += (targetVx - civ.vx) * accel;
      civ.vy += (targetVy - civ.vy) * accel;

      const nextX = civ.x + civ.vx * scaledDt;
      const nextY = civ.y + civ.vy * scaledDt;
      const prevX = civ.x;
      const prevY = civ.y;

      // 4-corner bounding-circle collision check against buildings and blocked pathways
      const radius = 7;
      const canOccupy = (px, py) =>
        !isSolid(Math.floor((px - radius) / TILE), Math.floor((py - radius) / TILE)) &&
        !isSolid(Math.floor((px + radius) / TILE), Math.floor((py - radius) / TILE)) &&
        !isSolid(Math.floor((px - radius) / TILE), Math.floor((py + radius) / TILE)) &&
        !isSolid(Math.floor((px + radius) / TILE), Math.floor((py + radius) / TILE));

      if (canOccupy(nextX, civ.y)) {
        civ.x = nextX;
      } else {
        civ.vx = 0;
      }
      if (canOccupy(civ.x, nextY)) {
        civ.y = nextY;
      } else {
        civ.vy = 0;
      }

      const moved = Math.hypot(civ.x - prevX, civ.y - prevY);
      if (moved > 0.08) {
        civ.status = "moving";
        civ.angle = Math.atan2(civ.y - prevY, civ.x - prevX);
        civ.vx = dirX * speed;
        civ.vy = dirY * speed;
      } else {
        civ.status = "waiting";
        civ.vx = 0;
        civ.vy = 0;
      }

      if (civ.hp <= 0) {
        state.lost++;
        state.lives = Math.max(0, state.lives - 1);
        addPopup(civ.x, civ.y, "Lost!", "#f43f5e");
        spawnBurst(civ.x, civ.y, "#f43f5e", 10);
        state.civilians.splice(i, 1);
        updateUI();
      }
    }

    // Win / Lose checks
    const req = state.requiredEvac > 0 ? state.requiredEvac : Math.ceil(state.totalCivilians * 0.7);
    const remainingActive = state.civilians.filter((civ) => !civ.evacuated).length;

    if (state.lives <= 0) {
      endGame("lost");
    } else if (state.evacuated >= req && (remainingActive === 0 || state.levelIndex === 0)) {
      state.score += Math.max(0, Math.round(state.timeLeft * 5));
      endGame("won");
    } else if (remainingActive === 0) {
      if (state.evacuated >= req) {
        state.score += Math.max(0, Math.round(state.timeLeft * 5));
        endGame("won");
      } else {
        endGame("lost");
      }
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame(state.evacuated >= req ? "won" : "lost");
    }

    updateUI();
  }

  function endGame(result) {
    state.mode = result;
    overlay.hidden = false;
    btnOverlaySecondary.style.display = "";
    const isLast = state.levelIndex >= LEVELS.length - 1;

    if (result === "won") {
      audio.victory();
      overlayTitle.textContent =
        state.levelIndex === 0
          ? "Level 1 Victory!"
          : state.levelIndex === 1
            ? "Level 2 Complete — Victory!"
            : "Mission Accomplished!";
      overlayMessage.textContent = `You evacuated ${state.evacuated} of ${state.totalCivilians} civilians safely.`;
      btnOverlayPrimary.textContent = isLast ? "Play Again" : "Continue";
    } else {
      overlayTitle.textContent = "Evacuation Failed";
      overlayMessage.textContent = `Only ${state.evacuated} of ${state.totalCivilians} civilians made it out in time.`;
      btnOverlayPrimary.textContent = "Retry Level";
    }

    overlayStats.innerHTML = `
      <div class="overlay-stat"><span class="k">Evacuated</span><span class="v">${state.evacuated}</span></div>
      <div class="overlay-stat"><span class="k">Lost</span><span class="v">${state.lost}</span></div>
      <div class="overlay-stat"><span class="k">Score</span><span class="v">${Math.round(state.score)}</span></div>
    `;
    updateUI();
  }

  function draw() {
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Base city ground (park/sidewalk stone tone)
    ctx.fillStyle = "#162436";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 4.2);

    // Pass 1: Roads & pathways (walkable tiles)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = state.grid[r][c];
        if (t === TILE_WALL) continue;

        const x = c * TILE;
        const y = r * TILE;

        // Check if adjacent to a wall (sidewalk/pathway border) vs open road
        const openN = r > 0 && state.grid[r - 1][c] !== TILE_WALL;
        const openS = r < ROWS - 1 && state.grid[r + 1][c] !== TILE_WALL;
        const openW = c > 0 && state.grid[r][c - 1] !== TILE_WALL;
        const openE = c < COLS - 1 && state.grid[r][c + 1] !== TILE_WALL;
        const isRoad = (openN && openS) || (openW && openE);

        if (isRoad) {
          // Asphalt road surface
          ctx.fillStyle = "#1c2635";
          ctx.fillRect(x, y, TILE, TILE);

          // Subtle asphalt curb highlight
          ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);

          // Dashed road lane markings
          ctx.strokeStyle = "rgba(226, 232, 240, 0.22)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          if (openW && openE && (!openN || !openS)) {
            ctx.beginPath();
            ctx.moveTo(x, y + TILE / 2);
            ctx.lineTo(x + TILE, y + TILE / 2);
            ctx.stroke();
          } else if (openN && openS && (!openW || !openE)) {
            ctx.beginPath();
            ctx.moveTo(x + TILE / 2, y);
            ctx.lineTo(x + TILE / 2, y + TILE);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          // Lighter pedestrian pathway / plaza tile
          ctx.fillStyle = "#243447";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "rgba(203, 213, 225, 0.12)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        }
      }
    }

    // Pass 2: Building shadows
    ctx.fillStyle = "rgba(2, 6, 14, 0.42)";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r][c] === TILE_WALL) {
          ctx.fillRect(c * TILE + 5, r * TILE + 6, TILE, TILE);
        }
      }
    }

    // Pass 3: Buildings, Safe Zones, and Blocked Barriers
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = state.grid[r][c];
        const x = c * TILE;
        const y = r * TILE;

        if (t === TILE_WALL) {
          // City building rooftop with varied slate/indigo tones
          const hash = (c * 17 + r * 31) % 3;
          ctx.fillStyle = hash === 0 ? "#2c3d59" : hash === 1 ? "#334766" : "#273750";
          ctx.fillRect(x, y, TILE, TILE);

          // Roof parapet bevel
          ctx.strokeStyle = "#486084";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);

          // Inner recessed roof panel
          ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
          ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);

          // Subtle rooftop detail (AC unit / skylight / rooftop greenery) on deterministic tiles
          if ((c + r * 3) % 5 === 0) {
            ctx.fillStyle = "#4b6285";
            ctx.fillRect(x + 11, y + 11, 10, 8);
            ctx.fillStyle = "rgba(56, 189, 248, 0.26)";
            ctx.fillRect(x + 23, y + 18, 7, 10);
          } else if ((c * 2 + r) % 7 === 0) {
            ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
            ctx.fillRect(x + 10, y + 12, 20, 14);
          } else if ((c * 3 + r * 5) % 9 === 0) {
            // Rooftop garden / tree planter
            ctx.fillStyle = "#166534";
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#22c55e";
            ctx.beginPath();
            ctx.arc(x + TILE / 2 - 2, y + TILE / 2 - 2, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (t === TILE_EXIT) {
          // Clearly marked Safe Zone with glowing border and capacity indicator
          const exitObj = state.exits.find((ex) => ex.c === c && ex.r === r);
          const count = exitObj ? exitObj.count : 0;
          const cap = exitObj ? exitObj.capacity : 8;
          const ratio = Math.min(1, count / cap);

          ctx.save();
          ctx.fillStyle = `rgba(22, 163, 74, ${0.34 + pulse * 0.24})`;
          ctx.fillRect(x, y, TILE, TILE);

          ctx.shadowColor = "#4ade80";
          ctx.shadowBlur = 10 + pulse * 6;
          ctx.strokeStyle = "#4ade80";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
          ctx.restore();

          // Capacity bar at bottom of safe zone tile
          ctx.fillStyle = "rgba(5, 46, 22, 0.85)";
          ctx.fillRect(x + 5, y + TILE - 9, TILE - 10, 4);
          ctx.fillStyle = ratio >= 1 ? "#fbbf24" : "#4ade80";
          ctx.fillRect(x + 5, y + TILE - 9, (TILE - 10) * ratio, 4);

          ctx.fillStyle = "#f0fdf4";
          ctx.font = "800 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("SAFE", x + TILE / 2, y + 12);

          ctx.fillStyle = "#bbf7d0";
          ctx.font = "bold 8px system-ui, sans-serif";
          ctx.fillText(`${count}/${cap}`, x + TILE / 2, y + 23);
        } else if (t === TILE_BARRIER) {
          // Blocked Area / Hazard-striped Roadblock
          ctx.fillStyle = "#451a03";
          ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 3, y + 3, TILE - 6, TILE - 6);
          ctx.clip();
          ctx.fillStyle = "#f59e0b";
          for (let i = -TILE; i < TILE * 2; i += 10) {
            ctx.beginPath();
            ctx.moveTo(x + i, y + TILE);
            ctx.lineTo(x + i + 5, y + TILE);
            ctx.lineTo(x + i + 17, y);
            ctx.lineTo(x + i + 12, y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
        } else if (t === TILE_DAMAGED) {
          // Damaged Pathway / Rubble
          ctx.fillStyle = "#292524";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "#78716c";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);

          // Cracks
          ctx.strokeStyle = "#a8a29e";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + 7, y + 8);
          ctx.lineTo(x + 17, y + 18);
          ctx.lineTo(x + 14, y + 27);
          ctx.lineTo(x + 28, y + 32);
          ctx.moveTo(x + 17, y + 18);
          ctx.lineTo(x + 31, y + 12);
          ctx.stroke();

          // Rubble stones
          ctx.fillStyle = "#57534e";
          ctx.fillRect(x + 8, y + 26, 6, 5);
          ctx.fillRect(x + 24, y + 22, 7, 5);
          ctx.fillRect(x + 20, y + 8, 5, 5);
        } else if (t === TILE_RESTRICTED) {
          // Restricted Area (crimson diagonal stripes)
          ctx.fillStyle = "#3b0a17";
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 2, y + 2, TILE - 4, TILE - 4);
          ctx.clip();
          ctx.fillStyle = "rgba(244, 63, 94, 0.55)";
          for (let i = -TILE; i < TILE * 2; i += 12) {
            ctx.beginPath();
            ctx.moveTo(x + i, y + TILE);
            ctx.lineTo(x + i + 5, y + TILE);
            ctx.lineTo(x + i + 17, y);
            ctx.lineTo(x + i + 12, y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);

          ctx.fillStyle = "#ffe4e6";
          ctx.font = "800 8px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("LOCK", x + TILE / 2, y + TILE / 2);
        }
      }
    }

    // Environmental switches & gate links (Level 2+) with animated energy pulse
    for (const sw of state.switches) {
      const sp = tileCenter(sw.c, sw.r);
      const col = sw.open ? "#22c55e" : "#f59e0b";

      // Animated dashed link line to each controlled gate
      ctx.save();
      ctx.strokeStyle = sw.open ? "rgba(34, 197, 94, 0.55)" : "rgba(245, 158, 11, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = sw.open ? -state.elapsed * 22 : state.elapsed * 12;
      for (const g of sw.gates) {
        const gp = tileCenter(g.c, g.r);
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(gp.x, gp.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Soft pulsing halo behind switch
      ctx.fillStyle = sw.open ? `rgba(34, 197, 94, ${0.14 + pulse * 0.14})` : `rgba(245, 158, 11, ${0.12 + pulse * 0.1})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 19 + pulse * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Switch pad with glow
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.fillStyle = sw.open ? "rgba(22, 163, 74, 0.34)" : "rgba(180, 83, 9, 0.4)";
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Switch label & state
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.id, sp.x, sp.y - 3);
      ctx.fillStyle = col;
      ctx.font = "bold 7px system-ui, sans-serif";
      ctx.fillText(sw.open ? "OPEN" : "SHUT", sp.x, sp.y + 6);
      ctx.restore();
    }

    // Hover tile preview
    if (state.hoverTile && inBounds(state.hoverTile.c, state.hoverTile.r)) {
      const { c, r } = state.hoverTile;
      const hx = c * TILE;
      const hy = r * TILE;
      if (state.tool === "extinguisher") {
        const p = tileCenter(c, r);
        ctx.save();
        ctx.strokeStyle = "rgba(125, 211, 252, 0.8)";
        ctx.fillStyle = "rgba(125, 211, 252, 0.14)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, TILE * 1.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
        ctx.fillRect(hx, hy, TILE, TILE);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hx + 1, hy + 1, TILE - 2, TILE - 2);
      }
    }

    // Guide beacons (high-contrast cyan evacuation route markers)
    for (const b of state.beacons) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const angle = Math.atan2(b.dy, b.dx);
      ctx.rotate(angle);

      ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(125, 211, 252, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.lineTo(2, -5);
      ctx.moveTo(7, 0);
      ctx.lineTo(2, 5);
      ctx.stroke();
      ctx.restore();
    }

    // Fires / Dangerous Areas with pulsing hazard ring
    for (const f of state.fires.values()) {
      const p = tileCenter(f.c, f.r);
      const flick = Math.sin(state.elapsed * 9 + f.phase) * 3;
      const r = 13 + flick * 0.4;

      // Danger zone perimeter
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + pulse * 0.08})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, TILE * 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(248, 113, 113, ${0.45 + pulse * 0.3})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, TILE * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r + 9);
      grad.addColorStop(0, "rgba(254, 240, 138, 0.96)");
      grad.addColorStop(0.45, "rgba(249, 115, 22, 0.92)");
      grad.addColorStop(1, "rgba(239, 68, 68, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(p.x, p.y - 1, 5 + flick * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw planned evacuation paths for all civilians (green = valid, red = blocked/invalid)
    for (const civ of state.civilians) {
      if (civ.evacuated || !civ.path || civ.path.length === 0) continue;
      const isSelected = state.selectedIds.has(civ.id);
      const valid = isPathValid(civ);
      const color = valid ? "#22c55e" : "#f43f5e";

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(civ.x, civ.y);
      for (const wp of civ.path) {
        ctx.lineTo(wp.x, wp.y);
      }

      // Soft outer glow for selected or blocked routes
      if (isSelected || !valid) {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = color;
        ctx.lineWidth = isSelected ? 7 : 5;
        ctx.stroke();
      }

      ctx.globalAlpha = isSelected || !valid ? 1 : 0.65;
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 3.2 : 2.2;
      ctx.setLineDash(valid ? [7, 5] : [4, 4]);
      ctx.lineDashOffset = -state.elapsed * (valid ? 26 : 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Waypoint markers
      civ.path.forEach((wp, idx) => {
        ctx.globalAlpha = isSelected || !valid ? 1 : 0.78;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, isSelected ? 8 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (isSelected) {
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#061325";
          ctx.font = "bold 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(valid ? String(idx + 1) : "!", wp.x, wp.y);
        }
      });
      ctx.restore();
    }

    // Animated Civilian Sprites (waiting | moving | evacuated)
    for (const civ of state.civilians) {
      ctx.save();
      const isSelected = state.selectedIds.has(civ.id);
      const isEvac = civ.evacuated || civ.status === "evacuated";
      const isMoving = !isEvac && civ.status === "moving";
      const bob = isMoving ? Math.sin(civ.bob) * 1.6 : Math.sin(civ.bob) * 0.6;
      const breathe = isEvac ? 1 + Math.sin(civ.bob) * 0.06 : 1;

      ctx.translate(civ.x, civ.y + bob);

      // Selection highlight ring
      if (isSelected && !isEvac) {
        const sRing = 12.5 + Math.sin(state.elapsed * 6) * 1.8;
        ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
        ctx.beginPath();
        ctx.arc(0, 0, sRing, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.beginPath();
      ctx.ellipse(0, 5, isMoving ? 6.5 : 6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isEvac) {
        // Safely evacuated sprite: calm emerald glow + checkmark badge
        ctx.scale(breathe, breathe);
        ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#dcfce7";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Checkmark
        ctx.strokeStyle = "#052e16";
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-2.6, 0.2);
        ctx.lineTo(-0.7, 2.2);
        ctx.lineTo(2.9, -2);
        ctx.stroke();
      } else if (isMoving) {
        // Moving sprite: rotated torso/head + animated stride swing
        ctx.rotate(civ.angle);
        const swing = Math.sin(civ.bob) * 2.8;

        // Animated feet/arms
        ctx.fillStyle = civ.panic > 0.35 ? "#facc15" : "#7dd3fc";
        ctx.beginPath();
        ctx.arc(swing, -5.8, 2.2, 0, Math.PI * 2);
        ctx.arc(-swing, 5.8, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Shoulders/torso
        ctx.fillStyle = civ.hp < 50 ? "#fb7185" : civ.panic > 0.35 ? "#fde047" : "#38bdf8";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.8, 7.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Head
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(2.6, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Waiting sprite: stationary circle with pulsing amber ring
        const ring = 8.5 + Math.sin(civ.bob) * 1.4;
        ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, ring, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = civ.hp < 50 ? "#fda4af" : "#f1f5f9";
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Small center head dot
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Health bar (always upright above injured active civilians)
      if (!isEvac && civ.hp < 99) {
        const w = 14;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(civ.x - w / 2, civ.y - 13, w, 3);
        ctx.fillStyle = civ.hp > 50 ? "#22c55e" : "#f43f5e";
        ctx.fillRect(civ.x - w / 2, civ.y - 13, w * Math.max(0, civ.hp / 100), 3);
      }
    }

    // Expanding evacuation success rings
    for (const ring of state.rings) {
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating popups
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!lastFrame) lastFrame = ts;
    const dt = Math.min(0.05, (ts - lastFrame) / 1000);
    lastFrame = ts;

    updateSimulation(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function getCanvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((evt.clientY - rect.top) / rect.height) * WORLD_H
    };
  }

  // Helper to find a civilian under the cursor
  function findCivilianAt(x, y) {
    let best = null;
    let bestDist = 16;
    for (const civ of state.civilians) {
      if (civ.evacuated) continue;
      const d = Math.hypot(civ.x - x, civ.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = civ;
      }
    }
    return best;
  }

  // Event listeners
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 2) return; // handled by contextmenu
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasCoords(e);

    // Clicking an environmental switch toggles its linked gates immediately
    for (const sw of state.switches) {
      const sp = tileCenter(sw.c, sw.r);
      if (Math.hypot(pt.x - sp.x, pt.y - sp.y) <= 19) {
        sw.open = !sw.open;
        for (const g of sw.gates) {
          if (inBounds(g.c, g.r)) {
            state.grid[g.r][g.c] = sw.open ? TILE_EMPTY : TILE_BARRIER;
            const gp = tileCenter(g.c, g.r);
            spawnBurst(gp.x, gp.y, sw.open ? "#22c55e" : "#f59e0b", 7);
          }
        }
        recomputeDistanceField();
        const swColor = sw.open ? "#4ade80" : "#fbbf24";
        spawnBurst(sp.x, sp.y, swColor, 12);
        state.rings.push({ x: sp.x, y: sp.y, r: 10, life: 0.55, maxLife: 0.55, color: swColor });
        audio.play(sw.open ? 680 : 360, 0.1, "triangle");
        addPopup(sp.x, sp.y - 12, `${sw.label}: ${sw.open ? "OPEN" : "CLOSED"}`, swColor);
        statusText.textContent = `${sw.label} switched ${sw.open ? "OPEN" : "CLOSED"} — routes updated.`;
        return;
      }
    }

    // Clicking on a civilian selects them (Shift/Ctrl/Meta toggles multi-select)
    const clickedCiv = findCivilianAt(pt.x, pt.y);
    if (clickedCiv && state.tool === "beacon") {
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (state.selectedIds.has(clickedCiv.id)) {
          state.selectedIds.delete(clickedCiv.id);
        } else {
          state.selectedIds.add(clickedCiv.id);
        }
      } else {
        state.selectedIds.clear();
        state.selectedIds.add(clickedCiv.id);
      }
      updateSelectionUI();
      const count = state.selectedIds.size;
      statusText.textContent =
        count > 0
          ? `${count} civilian${count > 1 ? "s" : ""} selected — click map destinations to plot a route (Shift+Click to add/remove, right-click to clear).`
          : "Selection cleared. Click any civilian to plan their route.";
      spawnBurst(clickedCiv.x, clickedCiv.y, "#38bdf8", 6);
      audio.select();
      return;
    }

    // If civilians are selected and Guide tool is active, click adds a route waypoint for all selected
    if (state.selectedIds.size > 0 && state.tool === "beacon") {
      const { c, r } = worldToTile(pt.x, pt.y);
      if (inBounds(c, r) && isSolid(c, r)) {
        const dest = tileCenter(c, r);
        addPopup(dest.x, dest.y - 6, "BLOCKED", "#f43f5e");
        spawnBurst(dest.x, dest.y, "#f43f5e", 5);
        return;
      }
      if (inBounds(c, r) && !isSolid(c, r)) {
        const dest = tileCenter(c, r);
        let maxWp = 0;
        for (const id of state.selectedIds) {
          const sel = state.civilians.find((civ) => civ.id === id && !civ.evacuated);
          if (sel) {
            // If their existing route is blocked, replace it with the new alternative destination
            if (!isPathValid(sel)) {
              sel.path = [{ x: dest.x, y: dest.y }];
            } else {
              sel.path.push({ x: dest.x, y: dest.y });
            }
            if (sel.path.length > maxWp) maxWp = sel.path.length;
          }
        }
        const isSafeZone = state.grid[r][c] === TILE_EXIT;
        spawnBurst(dest.x, dest.y, isSafeZone ? "#22c55e" : "#38bdf8", isSafeZone ? 9 : 6);
        addPopup(dest.x, dest.y - 8, isSafeZone ? "→ SAFE" : `WP ${maxWp}`, isSafeZone ? "#4ade80" : "#7dd3fc");
        audio.route();
        return;
      }
    }

    state.dragging = true;
    state.lastDragPoint = null;
    applyToolAt(pt.x, pt.y, false);
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (state.selectedIds.size > 0) {
      let cleared = 0;
      for (const id of state.selectedIds) {
        const sel = state.civilians.find((c) => c.id === id);
        if (sel) {
          sel.path = [];
          cleared++;
        }
      }
      statusText.textContent = `Cleared route${cleared > 1 ? "s" : ""} for ${cleared} selected civilian${cleared > 1 ? "s" : ""}.`;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasCoords(e);
    state.hoverTile = worldToTile(pt.x, pt.y);
    if (state.dragging && (state.tool === "beacon" || state.tool === "erase")) {
      applyToolAt(pt.x, pt.y, true);
    }
  });

  canvas.addEventListener("pointerup", () => {
    state.dragging = false;
    state.lastDragPoint = null;
  });

  canvas.addEventListener("pointerleave", () => {
    state.dragging = false;
    state.hoverTile = null;
  });

  for (const btn of toolButtons) {
    btn.addEventListener("click", () => setTool(btn.dataset.tool));
  }

  btnStartPause.addEventListener("click", () => {
    audio.play(520, 0.07);
    if (state.mode === "ready") {
      overlay.hidden = true;
      state.mode = "running";
    } else if (state.mode === "running") {
      pauseGame();
      return;
    } else if (state.mode === "paused") {
      resumeGame();
      return;
    }
    updateUI();
  });

  function pauseGame() {
    if (state.mode !== "running") return;
    state.mode = "paused";
    if (pauseMenu) pauseMenu.hidden = false;
    updateUI();
  }

  function resumeGame() {
    if (state.mode !== "paused") return;
    state.mode = "running";
    if (pauseMenu) pauseMenu.hidden = true;
    lastFrame = 0; // prevent dt jump after resume
    updateUI();
  }

  function openMainMenu() {
    state.mode = "paused";
    if (pauseMenu) pauseMenu.hidden = true;
    if (mainMenu) mainMenu.hidden = false;
    updateUI();
  }

  // Main Menu buttons
  if (btnMenuPlay) {
    btnMenuPlay.addEventListener("click", () => {
      audio.play(660, 0.1);
      audio.startMusic();
      if (mainMenu) mainMenu.hidden = true;
      loadLevel(state.levelIndex);
    });
  }
  if (btnMuteToggle) {
    btnMuteToggle.addEventListener("click", () => {
      audio.enabled = !audio.enabled;
      if (audio.enabled) {
        audio.startMusic();
        audio.play(580, 0.08);
      } else {
        audio.stopMusic();
      }
      audio.syncMuteUI();
    });
  }
  if (btnMenuHowTo) {
    btnMenuHowTo.addEventListener("click", () => {
      audio.play(480, 0.06);
      if (howToPlayModal) howToPlayModal.hidden = false;
    });
  }
  if (btnCloseHowTo) {
    btnCloseHowTo.addEventListener("click", () => {
      audio.play(440, 0.06);
      if (howToPlayModal) howToPlayModal.hidden = true;
    });
  }
  if (btnMenuSound) {
    btnMenuSound.addEventListener("click", () => {
      audio.play(480, 0.06);
      if (soundModal) soundModal.hidden = false;
    });
  }
  if (btnCloseSound) {
    btnCloseSound.addEventListener("click", () => {
      audio.play(440, 0.06);
      if (soundModal) soundModal.hidden = true;
    });
  }
  if (chkSfxEnabled) {
    chkSfxEnabled.addEventListener("change", (e) => {
      audio.enabled = e.target.checked;
      if (audio.enabled) {
        audio.startMusic();
        audio.play(580, 0.08);
      } else {
        audio.stopMusic();
      }
      audio.syncMuteUI();
    });
  }
  if (rngVolume) {
    rngVolume.addEventListener("input", (e) => {
      const pct = Number(e.target.value);
      audio.volume = pct / 100;
      if (volValue) volValue.textContent = `${pct}%`;
    });
  }
  if (btnTestSound) {
    btnTestSound.addEventListener("click", () => audio.play(720, 0.12, "triangle"));
  }

  // Pause Menu buttons
  if (btnPauseResume) {
    btnPauseResume.addEventListener("click", () => {
      audio.play(600, 0.07);
      resumeGame();
    });
  }
  if (btnPauseRestart) {
    btnPauseRestart.addEventListener("click", () => {
      audio.play(420, 0.08);
      if (pauseMenu) pauseMenu.hidden = true;
      loadLevel(state.levelIndex);
    });
  }
  if (btnPauseMainMenu) {
    btnPauseMainMenu.addEventListener("click", () => {
      audio.play(380, 0.08);
      openMainMenu();
    });
  }

  btnReset.addEventListener("click", () => loadLevel(state.levelIndex));

  btnSpeed.addEventListener("click", () => {
    state.speed = state.speed === 1 ? 2 : 1;
    updateUI();
  });

  levelSelect.addEventListener("change", (e) => {
    loadLevel(Number(e.target.value));
  });

  btnOverlayPrimary.addEventListener("click", () => {
    audio.play(640, 0.09);
    if (state.mode === "ready") {
      overlay.hidden = true;
      state.mode = "running";
      updateUI();
    } else if (state.mode === "won") {
      const next = (state.levelIndex + 1) % LEVELS.length;
      loadLevel(next);
    } else {
      loadLevel(state.levelIndex);
    }
  });

  btnOverlaySecondary.addEventListener("click", () => loadLevel(state.levelIndex));

  window.addEventListener("keydown", (e) => {
    if (mainMenu && !mainMenu.hidden) return;
    if (e.code === "Space" || e.key.toLowerCase() === "p") {
      e.preventDefault();
      if (state.mode === "ready") {
        overlay.hidden = true;
        state.mode = "running";
        updateUI();
      } else if (state.mode === "paused") {
        resumeGame();
      } else if (state.mode === "running") {
        pauseGame();
      }
    } else if (e.key === "Escape") {
      state.selectedIds.clear();
      updateSelectionUI();
      statusText.textContent = "Selection cleared. Click any civilian to plan their route.";
    } else if (e.key === "1") setTool("beacon");
    else if (e.key === "2") setTool("barrier");
    else if (e.key === "3") setTool("extinguisher");
    else if (e.key === "4") setTool("erase");
    else if (e.key.toLowerCase() === "r") {
      if (pauseMenu) pauseMenu.hidden = true;
      loadLevel(state.levelIndex);
    }
  });

  // Boot
  loadLevel(0);
  setTool("beacon");
  requestAnimationFrame(loop);
})();
