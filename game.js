(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;
  const H = canvas.height;
  const CX = W * 0.5;
  const CY = H * 0.53;

  const STATES = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAMEOVER: "GAMEOVER",
  };

  // =========================================================================
  // Web Audio API Arcade Sound Effects (zero external assets)
  // =========================================================================
  class AudioFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freq, endFreq, duration, type = "sine", gainVal = 0.12) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    place() {
      this.playTone(190, 95, 0.11, "triangle", 0.15);
    }

    vitrify(combo = 1) {
      const base = 440 + Math.min(combo, 10) * 35;
      this.playTone(base, base * 1.5, 0.18, "sine", 0.13);
      setTimeout(() => this.playTone(base * 1.25, base * 1.8, 0.16, "triangle", 0.08), 45);
    }

    shatter() {
      this.playTone(160, 42, 0.28, "sawtooth", 0.16);
    }

    vent() {
      this.playTone(320, 120, 0.14, "sine", 0.07);
    }
  }

  const sfx = new AudioFX();

  // =========================================================================
  // Input Manager (Keyboard + Mouse)
  // =========================================================================
  class InputManager {
    constructor(targetCanvas) {
      this.canvas = targetCanvas;
      this.keys = new Set();
      this.justPressed = new Set();
      this.mouse = {
        x: CX,
        y: CY,
        down: false,
        justClicked: false,
      };

      window.addEventListener("keydown", (e) => {
        if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
          e.preventDefault();
        }
        if (!this.keys.has(e.code)) {
          this.justPressed.add(e.code);
        }
        this.keys.add(e.code);
        sfx.unlock();
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      this.canvas.addEventListener("mousemove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * W;
        this.mouse.y = ((e.clientY - rect.top) / rect.height) * H;
      });

      this.canvas.addEventListener("mousedown", (e) => {
        if (e.button === 0) {
          this.mouse.down = true;
          this.mouse.justClicked = true;
          sfx.unlock();
        }
      });

      window.addEventListener("mouseup", (e) => {
        if (e.button === 0) {
          this.mouse.down = false;
        }
      });
    }

    consume(code) {
      if (this.justPressed.has(code)) {
        this.justPressed.delete(code);
        return true;
      }
      return false;
    }

    consumeClick() {
      if (this.mouse.justClicked) {
        this.mouse.justClicked = false;
        return true;
      }
      return false;
    }

    endFrame() {
      this.justPressed.clear();
      this.mouse.justClicked = false;
    }
  }

  const input = new InputManager(canvas);

  // =========================================================================
  // Offscreen Procedural Kiln Chamber Backdrop
  // =========================================================================
  function createKilnBackdrop() {
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const octx = off.getContext("2d");

    // Deep kiln brick chamber base
    const bgGrad = octx.createRadialGradient(CX, CY, 60, CX, CY, 680);
    bgGrad.addColorStop(0, "#3a1b10");
    bgGrad.addColorStop(0.45, "#23110c");
    bgGrad.addColorStop(1, "#0d0605");
    octx.fillStyle = bgGrad;
    octx.fillRect(0, 0, W, H);

    // Refractory brick courses
    const brickW = 64;
    const brickH = 28;
    for (let row = 0; row < Math.ceil(H / brickH); row++) {
      const y = row * brickH;
      const offset = (row % 2) * (brickW * 0.5);
      for (let col = -1; col < Math.ceil(W / brickW) + 1; col++) {
        const x = col * brickW + offset;
        const dist = Math.hypot(x + brickW * 0.5 - CX, y + brickH * 0.5 - CY);
        const heat = Math.max(0, 1 - dist / 620);
        const shade = 20 + Math.floor(heat * 28 + ((row * 13 + col * 7) % 10));
        octx.fillStyle = `rgb(${shade + 16}, ${Math.floor(shade * 0.55)}, ${Math.floor(shade * 0.42)})`;
        octx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);

        // Subtle ceramic glaze highlight on inner bricks
        octx.fillStyle = `rgba(255, 145, 70, ${0.03 + heat * 0.06})`;
        octx.fillRect(x + 3, y + 3, brickW - 6, 3);
      }
    }

    // Industrial steel framing & archways
    octx.strokeStyle = "#3c2922";
    octx.lineWidth = 14;
    octx.strokeRect(18, 18, W - 36, H - 36);

    octx.strokeStyle = "#623d2d";
    octx.lineWidth = 3;
    octx.strokeRect(24, 24, W - 48, H - 48);

    // Corner rivets
    const rivets = [
      [38, 38],
      [W - 38, 38],
      [38, H - 38],
      [W - 38, H - 38],
    ];
    for (const [rx, ry] of rivets) {
      octx.fillStyle = "#8a5a44";
      octx.beginPath();
      octx.arc(rx, ry, 6, 0, Math.PI * 2);
      octx.fill();
      octx.strokeStyle = "#20120d";
      octx.lineWidth = 2;
      octx.stroke();
    }

    // Darken outer vignette
    const vig = octx.createRadialGradient(CX, CY, 230, CX, CY, 700);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.68)");
    octx.fillStyle = vig;
    octx.fillRect(0, 0, W, H);

    return off;
  }

  const kilnBackdrop = createKilnBackdrop();

  // =========================================================================
  // Particle & Floating Text Systems
  // =========================================================================
  const particles = [];
  const popups = [];

  function spawnParticles(x, y, color, count = 14, speed = 160, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        color,
        size: size * (0.6 + Math.random() * 0.8),
      });
    }
  }

  function spawnPopup(x, y, text, color = "#ffd166") {
    popups.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  // =========================================================================
  // Industrial Gear & Ember Helpers
  // =========================================================================
  const gears = [
    { x: 110, y: 120, r: 58, teeth: 12, speed: 0.45 },
    { x: 178, y: 182, r: 36, teeth: 8, speed: -0.72 },
    { x: W - 110, y: 120, r: 58, teeth: 12, speed: -0.45 },
    { x: W - 178, y: 182, r: 36, teeth: 8, speed: 0.72 },
    { x: 115, y: H - 110, r: 48, teeth: 10, speed: -0.5 },
    { x: W - 115, y: H - 110, r: 48, teeth: 10, speed: 0.5 },
  ];

  const embers = Array.from({ length: 42 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    vy: -18 - Math.random() * 34,
    vx: (Math.random() - 0.5) * 16,
    r: 1.2 + Math.random() * 2.4,
    alpha: 0.25 + Math.random() * 0.65,
  }));

  function drawGear(g, angle) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(angle);
    ctx.fillStyle = "#2b1913";
    ctx.strokeStyle = "#5c392b";
    ctx.lineWidth = 2;

    const innerR = g.r * 0.78;
    ctx.beginPath();
    for (let i = 0; i < g.teeth; i++) {
      const a0 = (i / g.teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / g.teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / g.teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / g.teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * g.r, Math.sin(a1) * g.r);
      ctx.lineTo(Math.cos(a2) * g.r, Math.sin(a2) * g.r);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, g.r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = "#160c09";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // Core Game State & Centrifuge Mechanics
  // =========================================================================
  const RINGS = [125, 195, 265];
  const VESSEL_COLORS = [
    { raw: "#b87a56", glaze: "#4cc9f0", name: "Cobalt" },
    { raw: "#c4845a", glaze: "#ffd166", name: "Amber" },
    { raw: "#a86b4c", glaze: "#80ed99", name: "Celadon" },
  ];

  const game = {
    state: STATES.MENU,
    time: 0,
    score: 0,
    highScore: Number(localStorage.getItem("g0711_highscore") || 0),
    combo: 0,
    integrity: 3,
    maxIntegrity: 3,
    rpm: 65, // 30 to 160
    targetRpm: 65,
    kilnTemp: 720, // 500°C to 1200°C
    wheelAngle: 0,
    shake: 0,
    spawnTimer: 1.2,
    vessels: [],
    nextRingIndex: 0,
  };

  function resetGame() {
    game.score = 0;
    game.combo = 0;
    game.integrity = game.maxIntegrity;
    game.rpm = 65;
    game.targetRpm = 65;
    game.kilnTemp = 760;
    game.wheelAngle = 0;
    game.shake = 0;
    game.spawnTimer = 0.6;
    game.vessels = [];
    game.nextRingIndex = 0;
    particles.length = 0;
    popups.length = 0;
    spawnVessel();
    spawnVessel();
  }

  function spawnVessel() {
    if (game.vessels.length >= 6) return;
    const ringIdx = game.nextRingIndex % RINGS.length;
    game.nextRingIndex++;
    const palette = VESSEL_COLORS[Math.floor(Math.random() * VESSEL_COLORS.length)];
    game.vessels.push({
      ringIdx,
      radius: RINGS[ringIdx],
      angle: Math.random() * Math.PI * 2,
      heat: 0.08, // 0..1 (0.62..0.86 is Vitrified sweet spot, >=1.0 cracks)
      heatRate: 0.11 + Math.random() * 0.06 + Math.min(0.08, game.score / 8000),
      palette,
      size: 20 + ringIdx * 2,
      pulse: 0,
    });
  }

  function getVesselPos(v) {
    const a = v.angle + game.wheelAngle * (1 + v.ringIdx * 0.12);
    return {
      x: CX + Math.cos(a) * v.radius,
      y: CY + Math.sin(a) * v.radius,
    };
  }

  function tryExtractAt(x, y, radiusBoost = 0) {
    let bestIdx = -1;
    let bestDist = 42 + radiusBoost;

    for (let i = 0; i < game.vessels.length; i++) {
      const pos = getVesselPos(game.vessels[i]);
      const d = Math.hypot(pos.x - x, pos.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) return false;

    const v = game.vessels[bestIdx];
    const pos = getVesselPos(v);
    game.vessels.splice(bestIdx, 1);

    if (v.heat >= 0.62 && v.heat <= 0.88) {
      // Vitrified!
      game.combo++;
      const pts = 100 * game.combo;
      game.score += pts;
      if (game.score > game.highScore) {
        game.highScore = game.score;
        localStorage.setItem("g0711_highscore", String(game.highScore));
      }
      sfx.vitrify(game.combo);
      spawnParticles(pos.x, pos.y, v.palette.glaze, 22, 220, 4.5);
      spawnPopup(pos.x, pos.y - 16, `+${pts} VITRIFIED!`, v.palette.glaze);
    } else if (v.heat < 0.62) {
      // Under-fired
      game.combo = 0;
      game.score += 20;
      sfx.place();
      spawnParticles(pos.x, pos.y, "#c4845a", 10, 110, 3.5);
      spawnPopup(pos.x, pos.y - 16, "RAW CLAY +20", "#d4a373");
    } else {
      // Over-fired
      game.combo = 0;
      game.integrity--;
      game.shake = 10;
      sfx.shatter();
      spawnParticles(pos.x, pos.y, "#ff595e", 24, 240, 5);
      spawnPopup(pos.x, pos.y - 16, "THERMAL CRACK!", "#ff595e");
      if (game.integrity <= 0) {
        game.state = STATES.GAMEOVER;
      }
    }
    return true;
  }

  // =========================================================================
  // Update Loop
  // =========================================================================
  function update(dt) {
    game.time += dt;

    // Update embers regardless of state for living kiln atmosphere
    for (const e of embers) {
      e.y += e.vy * dt;
      e.x += e.vx * dt + Math.sin(game.time * 2 + e.y * 0.02) * 8 * dt;
      if (e.y < -10) {
        e.y = H + 10;
        e.x = Math.random() * W;
      }
    }

    // Update particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 36 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    if (game.shake > 0) {
      game.shake = Math.max(0, game.shake - 28 * dt);
    }

    // Global state transitions
    if (game.state === STATES.MENU) {
      if (input.consume("Space") || input.consume("Enter") || input.consumeClick()) {
        resetGame();
        game.state = STATES.PLAYING;
        sfx.place();
      }
      return;
    }

    if (game.state === STATES.PAUSED) {
      if (input.consume("KeyP") || input.consume("Escape") || input.consume("Space")) {
        game.state = STATES.PLAYING;
      }
      return;
    }

    if (game.state === STATES.GAMEOVER) {
      if (input.consume("KeyR") || input.consume("Space") || input.consume("Enter") || input.consumeClick()) {
        resetGame();
        game.state = STATES.PLAYING;
        sfx.place();
      }
      return;
    }

    // PLAYING state
    if (input.consume("KeyP") || input.consume("Escape")) {
      game.state = STATES.PAUSED;
      return;
    }

    // Keyboard RPM & Kiln Temp controls
    if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) {
      game.targetRpm = Math.min(160, game.targetRpm + 85 * dt);
    }
    if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) {
      game.targetRpm = Math.max(30, game.targetRpm - 85 * dt);
    }
    if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) {
      game.kilnTemp = Math.min(1200, game.kilnTemp + 240 * dt);
    }
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) {
      game.kilnTemp = Math.max(520, game.kilnTemp - 240 * dt);
      if (Math.random() < 0.15) sfx.vent();
    }

    game.rpm += (game.targetRpm - game.rpm) * Math.min(1, dt * 8);
    const omega = (game.rpm / 60) * Math.PI * 0.65;
    game.wheelAngle += omega * dt;

    // Click or Space to extract vessels
    if (input.consumeClick()) {
      tryExtractAt(input.mouse.x, input.mouse.y, 10);
    } else if (input.consume("Space")) {
      // Space extracts the hottest vessel in or near the sweet spot
      let hottestIdx = -1;
      let maxHeat = -1;
      for (let i = 0; i < game.vessels.length; i++) {
        if (game.vessels[i].heat > maxHeat) {
          maxHeat = game.vessels[i].heat;
          hottestIdx = i;
        }
      }
      if (hottestIdx !== -1) {
        const pos = getVesselPos(game.vessels[hottestIdx]);
        tryExtractAt(pos.x, pos.y, 30);
      }
    }

    // Spawn new clay vessels
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnVessel();
      game.spawnTimer = Math.max(0.95, 2.2 - game.score / 4500);
    }

    // Update vessels
    const tempFactor = (game.kilnTemp - 450) / 550;
    const rpmFactor = 0.7 + (game.rpm / 100) * 0.45;

    for (let i = game.vessels.length - 1; i >= 0; i--) {
      const v = game.vessels[i];
      v.heat += v.heatRate * tempFactor * rpmFactor * dt;
      v.pulse += dt * 6;

      if (v.heat >= 1.0) {
        const pos = getVesselPos(v);
        game.vessels.splice(i, 1);
        game.combo = 0;
        game.integrity--;
        game.shake = 12;
        sfx.shatter();
        spawnParticles(pos.x, pos.y, "#ff595e", 26, 260, 5);
        spawnPopup(pos.x, pos.y - 16, "SHATTERED!", "#ff595e");
        if (game.integrity <= 0) {
          game.state = STATES.GAMEOVER;
          break;
        }
      }
    }
  }

  // =========================================================================
  // Rendering Loop
  // =========================================================================
  function render() {
    ctx.save();
    if (game.shake > 0) {
      const sx = (Math.random() - 0.5) * game.shake;
      const sy = (Math.random() - 0.5) * game.shake;
      ctx.translate(sx, sy);
    }

    // 1. Kiln chamber backdrop
    ctx.drawImage(kilnBackdrop, 0, 0);

    // 2. Industrial gears
    for (const g of gears) {
      drawGear(g, game.time * g.speed);
    }

    // 3. Glowing furnace core aura
    const tempNorm = (game.kilnTemp - 500) / 700;
    const glowR = 320 + Math.sin(game.time * 3.5) * 12;
    const furnaceGlow = ctx.createRadialGradient(CX, CY, 30, CX, CY, glowR);
    furnaceGlow.addColorStop(0, `rgba(255, 136, 36, ${0.22 + tempNorm * 0.22})`);
    furnaceGlow.addColorStop(0.55, `rgba(214, 64, 18, ${0.12 + tempNorm * 0.12})`);
    furnaceGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = furnaceGlow;
    ctx.beginPath();
    ctx.arc(CX, CY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 4. Floating kiln embers
    for (const e of embers) {
      ctx.fillStyle = `rgba(255, 175, 75, ${e.alpha})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Central Ceramic Centrifuge Rotor
    drawCentrifuge();

    // 6. Vessels on the Centrifuge
    for (const v of game.vessels) {
      drawVessel(v);
    }

    // 7. Particles & Floating Popups
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = "bold 17px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    // 8. Arcade HUD
    drawHUD();

    // 9. State Overlays
    if (game.state === STATES.MENU) drawMenuOverlay();
    else if (game.state === STATES.PAUSED) drawPausedOverlay();
    else if (game.state === STATES.GAMEOVER) drawGameOverOverlay();

    ctx.restore();
  }

  function drawCentrifuge() {
    // Outer industrial housing ring
    ctx.save();
    ctx.translate(CX, CY);

    ctx.beginPath();
    ctx.arc(0, 0, 295, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(22, 12, 9, 0.72)";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#4d2f22";
    ctx.stroke();

    // Rotating spokes
    ctx.save();
    ctx.rotate(game.wheelAngle);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.strokeStyle = "rgba(130, 82, 58, 0.42)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 285, Math.sin(a) * 285);
      ctx.stroke();
    }
    ctx.restore();

    // Concentric ceramic tracks
    for (const r of RINGS) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 165, 90, 0.28)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Center spindle hub
    const hubGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 56);
    hubGrad.addColorStop(0, "#ffb703");
    hubGrad.addColorStop(0.45, "#d95d1e");
    hubGrad.addColorStop(1, "#3b1d14");
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#8a5640";
    ctx.stroke();

    ctx.restore();
  }

  function drawVessel(v) {
    const pos = getVesselPos(v);
    const isSweet = v.heat >= 0.62 && v.heat <= 0.88;
    const isDanger = v.heat > 0.88;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Outer heat/vitrification ring
    ctx.beginPath();
    ctx.arc(0, 0, v.size + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, v.heat));
    ctx.strokeStyle = isDanger ? "#ff595e" : isSweet ? v.palette.glaze : "#f4a261";
    ctx.lineWidth = isSweet ? 4.5 : 3;
    ctx.stroke();

    // Ceramic vessel body
    const bodyGrad = ctx.createRadialGradient(-5, -5, 3, 0, 0, v.size);
    if (isSweet) {
      bodyGrad.addColorStop(0, "#ffffff");
      bodyGrad.addColorStop(0.35, v.palette.glaze);
      bodyGrad.addColorStop(1, "#2a4d5c");
    } else if (isDanger) {
      bodyGrad.addColorStop(0, "#ffd166");
      bodyGrad.addColorStop(0.5, "#ff595e");
      bodyGrad.addColorStop(1, "#6b151a");
    } else {
      bodyGrad.addColorStop(0, "#e2a982");
      bodyGrad.addColorStop(0.6, v.palette.raw);
      bodyGrad.addColorStop(1, "#543222");
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, v.size, 0, Math.PI * 2);
    ctx.fill();

    // Inner potter's rim
    ctx.beginPath();
    ctx.arc(0, 0, v.size * 0.52, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(25, 12, 8, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (isSweet) {
      ctx.font = "bold 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("READY", 0, -v.size - 11);
    }

    ctx.restore();
  }

  function drawHUD() {
    // Top bar
    ctx.fillStyle = "rgba(18, 10, 8, 0.78)";
    ctx.fillRect(26, 26, W - 52, 56);
    ctx.strokeStyle = "#5c392b";
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, W - 52, 56);

    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffb703";
    ctx.fillText("G0711: CERAMIC CENTRIFUGE", 44, 61);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f6eadc";
    ctx.fillText(`SCORE ${game.score}`, CX - 80, 61);
    ctx.fillStyle = "#4cc9f0";
    ctx.fillText(`COMBO x${Math.max(1, game.combo)}`, CX + 95, 61);

    // Kiln Integrity shields
    ctx.textAlign = "right";
    ctx.fillStyle = "#d4a373";
    ctx.fillText("KILN INTEGRITY", W - 150, 61);
    for (let i = 0; i < game.maxIntegrity; i++) {
      ctx.fillStyle = i < game.integrity ? "#ff7b00" : "#3a2219";
      ctx.beginPath();
      ctx.arc(W - 120 + i * 28, 54, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Bottom telemetry strip
    ctx.font = "600 14px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#d4a373";
    ctx.fillText(`RPM: ${Math.round(game.rpm)}  [A/D]`, 44, H - 36);
    ctx.fillText(`KILN TEMP: ${Math.round(game.kilnTemp)}°C  [W/S]`, 220, H - 36);

    ctx.textAlign = "right";
    ctx.fillStyle = "#a98467";
    ctx.fillText("CLICK VESSEL or SPACE TO EXTRACT  •  P TO PAUSE", W - 44, H - 36);
  }

  function drawOverlayCard(title, subtitle, lines, promptText) {
    ctx.fillStyle = "rgba(10, 5, 4, 0.72)";
    ctx.fillRect(0, 0, W, H);

    const cardW = 580;
    const cardH = 330;
    const x = CX - cardW / 2;
    const y = CY - cardH / 2 - 15;

    ctx.fillStyle = "#1d100c";
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = "#ff8811";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, cardW, cardH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb703";
    ctx.font = "bold 34px 'Segoe UI', sans-serif";
    ctx.fillText(title, CX, y + 62);

    ctx.fillStyle = "#f6eadc";
    ctx.font = "600 17px 'Segoe UI', sans-serif";
    ctx.fillText(subtitle, CX, y + 96);

    ctx.fillStyle = "#d4a373";
    ctx.font = "15px 'Segoe UI', sans-serif";
    lines.forEach((line, idx) => {
      ctx.fillText(line, CX, y + 142 + idx * 28);
    });

    ctx.fillStyle = "#4cc9f0";
    ctx.font = "bold 18px 'Segoe UI', sans-serif";
    ctx.fillText(promptText, CX, y + cardH - 36);
  }

  function drawMenuOverlay() {
    drawOverlayCard(
      "G0711: CERAMIC CENTRIFUGE",
      "Industrial Pottery Kiln Arcade",
      [
        "Clay vessels spin and heat up inside the kiln chamber.",
        "Click a glowing READY vessel (or press SPACE) to extract it.",
        "Adjust centrifuge RPM [A/D] and Kiln Temp [W/S] to control pace.",
        "Don't let vessels overheat and shatter!",
      ],
      "CLICK OR PRESS SPACE TO START"
    );
  }

  function drawPausedOverlay() {
    drawOverlayCard(
      "KILN PAUSED",
      `Current Score: ${game.score}  •  High Score: ${game.highScore}`,
      ["Take a breather while the furnace idles."],
      "PRESS P OR SPACE TO RESUME"
    );
  }

  function drawGameOverOverlay() {
    drawOverlayCard(
      "KILN OVERLOAD",
      `Final Score: ${game.score}  •  Best: ${game.highScore}`,
      ["Too many vessels shattered inside the centrifuge chamber."],
      "CLICK OR PRESS R / SPACE TO RETRY"
    );
  }

  // =========================================================================
  // Main Loop
  // =========================================================================
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    input.endFrame();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
