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
  // Offscreen Procedural Side-View Kiln Chamber Backdrop
  // =========================================================================
  function createKilnBackdrop() {
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const octx = off.getContext("2d");

    // 1. Deep kiln chamber base gradient (side-view interior)
    const bgGrad = octx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#120907");
    bgGrad.addColorStop(0.45, "#24110b");
    bgGrad.addColorStop(0.82, "#34170d");
    bgGrad.addColorStop(1, "#190b07");
    octx.fillStyle = bgGrad;
    octx.fillRect(0, 0, W, H);

    // 2. Ceramic refractory brick walls with mortar & subtle ceramic speckle
    const brickW = 68;
    const brickH = 30;
    for (let row = 0; row < Math.ceil(H / brickH); row++) {
      const y = row * brickH;
      const offset = (row % 2) * (brickW * 0.5);
      for (let col = -1; col < Math.ceil(W / brickW) + 1; col++) {
        const x = col * brickW + offset;
        const dist = Math.hypot(x + brickW * 0.5 - CX, y + brickH * 0.5 - CY);
        const heat = Math.max(0, 1 - dist / 640);
        const variation = ((row * 17 + col * 11) % 14) - 7;
        const r = Math.min(255, Math.max(18, 34 + Math.floor(heat * 42) + variation));
        const g = Math.min(255, Math.max(10, 16 + Math.floor(heat * 20) + Math.floor(variation * 0.5)));
        const b = Math.min(255, Math.max(8, 12 + Math.floor(heat * 10)));

        octx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        octx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);

        // Top bevel highlight & bottom shadow on each ceramic brick
        octx.fillStyle = `rgba(255, 165, 95, ${0.04 + heat * 0.08})`;
        octx.fillRect(x + 3, y + 3, brickW - 6, 3);
        octx.fillStyle = "rgba(0, 0, 0, 0.35)";
        octx.fillRect(x + 3, y + brickH - 5, brickW - 6, 2);

        // Subtle ceramic speckle texture
        if ((row + col) % 3 === 0) {
          octx.fillStyle = `rgba(255, 200, 140, ${0.03 + heat * 0.04})`;
          octx.fillRect(x + 12, y + 10, 4, 2);
          octx.fillRect(x + 38, y + 18, 3, 2);
        }
      }
    }

    // 3. Glowing orange kiln furnace arches (left, right, and rear-center)
    const furnaces = [
      { x: 155, y: H - 110, w: 150, h: 175 },
      { x: W - 155, y: H - 110, w: 150, h: 175 },
      { x: CX, y: H - 95, w: 230, h: 155 },
    ];

    for (const f of furnaces) {
      octx.save();
      octx.translate(f.x, f.y);

      // Stone arch surround
      octx.fillStyle = "#2a1711";
      octx.beginPath();
      octx.arc(0, -f.h * 0.25, f.w * 0.56, Math.PI, 0);
      octx.lineTo(f.w * 0.56, f.h * 0.45);
      octx.lineTo(-f.w * 0.56, f.h * 0.45);
      octx.closePath();
      octx.fill();
      octx.lineWidth = 4;
      octx.strokeStyle = "#563426";
      octx.stroke();

      // Glowing orange kiln interior
      const fireGrad = octx.createRadialGradient(0, 10, 8, 0, 0, f.w * 0.52);
      fireGrad.addColorStop(0, "#fff3b0");
      fireGrad.addColorStop(0.32, "#ff9e00");
      fireGrad.addColorStop(0.7, "#e85d04");
      fireGrad.addColorStop(1, "#370617");
      octx.fillStyle = fireGrad;
      octx.beginPath();
      octx.arc(0, -f.h * 0.22, f.w * 0.44, Math.PI, 0);
      octx.lineTo(f.w * 0.44, f.h * 0.4);
      octx.lineTo(-f.w * 0.44, f.h * 0.4);
      octx.closePath();
      octx.fill();

      // Cast-iron furnace grate bars
      octx.strokeStyle = "rgba(22, 10, 8, 0.78)";
      octx.lineWidth = 4;
      for (let gx = -f.w * 0.3; gx <= f.w * 0.3; gx += 22) {
        octx.beginPath();
        octx.moveTo(gx, -f.h * 0.32);
        octx.lineTo(gx, f.h * 0.38);
        octx.stroke();
      }
      octx.restore();
    }

    // 4. Side-view stone platforms (floor plinth & side ledges)
    function drawStonePlatform(px, py, pw, ph) {
      // Drop shadow
      octx.fillStyle = "rgba(0, 0, 0, 0.55)";
      octx.fillRect(px + 6, py + 8, pw, ph);

      const stoneGrad = octx.createLinearGradient(px, py, px, py + ph);
      stoneGrad.addColorStop(0, "#5c473e");
      stoneGrad.addColorStop(0.2, "#42312b");
      stoneGrad.addColorStop(1, "#241915");
      octx.fillStyle = stoneGrad;
      octx.fillRect(px, py, pw, ph);

      // Top rim highlight
      octx.fillStyle = "rgba(255, 190, 120, 0.22)";
      octx.fillRect(px, py, pw, 4);
      octx.strokeStyle = "#1b110e";
      octx.lineWidth = 2;
      octx.strokeRect(px, py, pw, ph);

      // Chiseled stone joints
      octx.strokeStyle = "rgba(20, 12, 10, 0.5)";
      for (let sx = px + 60; sx < px + pw - 20; sx += 64) {
        octx.beginPath();
        octx.moveTo(sx, py + 4);
        octx.lineTo(sx, py + ph - 2);
        octx.stroke();
      }
    }

    // Main kiln floor stone platform & side work ledges
    drawStonePlatform(24, H - 62, W - 48, 38);
    drawStonePlatform(32, H - 220, 175, 22);
    drawStonePlatform(W - 207, H - 220, 175, 22);

    // 5. Metal supports (vertical stanchions, overhead gantry & diagonal braces)
    octx.strokeStyle = "#3a2822";
    octx.lineWidth = 10;
    // Vertical side stanchions
    const stanchions = [56, 235, W - 235, W - 56];
    for (const sx of stanchions) {
      octx.beginPath();
      octx.moveTo(sx, 26);
      octx.lineTo(sx, H - 62);
      octx.stroke();

      octx.strokeStyle = "#6b4738";
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(sx - 3, 26);
      octx.lineTo(sx - 3, H - 62);
      octx.stroke();
      octx.strokeStyle = "#3a2822";
      octx.lineWidth = 10;
    }

    // Overhead gantry beam
    octx.fillStyle = "#2b1c17";
    octx.fillRect(24, 86, W - 48, 18);
    octx.strokeStyle = "#5c3b2e";
    octx.lineWidth = 2;
    octx.strokeRect(24, 86, W - 48, 18);

    // Diagonal truss braces
    octx.strokeStyle = "#482e25";
    octx.lineWidth = 6;
    octx.beginPath();
    octx.moveTo(56, 104);
    octx.lineTo(235, 195);
    octx.moveTo(W - 56, 104);
    octx.lineTo(W - 235, 195);
    octx.stroke();

    // Industrial outer frame & corner rivets
    octx.strokeStyle = "#3c2922";
    octx.lineWidth = 14;
    octx.strokeRect(18, 18, W - 36, H - 36);
    octx.strokeStyle = "#623d2d";
    octx.lineWidth = 3;
    octx.strokeRect(24, 24, W - 48, H - 48);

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

    // Atmospheric vignette
    const vig = octx.createRadialGradient(CX, CY, 250, CX, CY, 710);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.65)");
    octx.fillStyle = vig;
    octx.fillRect(0, 0, W, H);

    return off;
  }

  // =========================================================================
  // Offscreen Procedural Single-Screen Geothermal Basin Backdrop
  // =========================================================================
  function createGeothermalBackdrop() {
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const octx = off.getContext("2d");

    // 1. Volcanic sky & atmospheric haze
    const skyGrad = octx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#120d16");
    skyGrad.addColorStop(0.38, "#26161d");
    skyGrad.addColorStop(0.7, "#3d1c16");
    skyGrad.addColorStop(1, "#190c0a");
    octx.fillStyle = skyGrad;
    octx.fillRect(0, 0, W, H);

    // 2. Distant volcanic mountain silhouettes & glowing caldera
    octx.fillStyle = "#1c1114";
    octx.beginPath();
    octx.moveTo(0, H * 0.62);
    octx.lineTo(140, H * 0.36);
    octx.lineTo(290, H * 0.5);
    octx.lineTo(470, H * 0.24);
    octx.lineTo(540, H * 0.24); // volcanic crater rim
    octx.lineTo(690, H * 0.48);
    octx.lineTo(880, H * 0.29);
    octx.lineTo(1060, H * 0.46);
    octx.lineTo(W, H * 0.34);
    octx.lineTo(W, H);
    octx.lineTo(0, H);
    octx.closePath();
    octx.fill();

    // Glowing magma crater & lava veins on the main volcano
    const calderaGlow = octx.createRadialGradient(505, H * 0.24, 6, 505, H * 0.24, 150);
    calderaGlow.addColorStop(0, "rgba(255, 190, 70, 0.75)");
    calderaGlow.addColorStop(0.45, "rgba(255, 90, 20, 0.35)");
    calderaGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    octx.fillStyle = calderaGlow;
    octx.beginPath();
    octx.arc(505, H * 0.24, 150, 0, Math.PI * 2);
    octx.fill();

    // 3. Midground volcanic ridge
    octx.fillStyle = "#241614";
    octx.beginPath();
    octx.moveTo(0, H * 0.72);
    octx.lineTo(210, H * 0.56);
    octx.lineTo(410, H * 0.66);
    octx.lineTo(790, H * 0.64);
    octx.lineTo(990, H * 0.54);
    octx.lineTo(W, H * 0.68);
    octx.lineTo(W, H);
    octx.lineTo(0, H);
    octx.closePath();
    octx.fill();

    // 4. Geothermal mineral pool at the basin floor
    const poolGrad = octx.createLinearGradient(0, H - 92, 0, H);
    poolGrad.addColorStop(0, "#1d4e56");
    poolGrad.addColorStop(0.45, "#153840");
    poolGrad.addColorStop(1, "#0b1e24");
    octx.fillStyle = poolGrad;
    octx.fillRect(0, H - 84, W, 84);

    // 5. Rocky basalt platforms (basin floor & side ledges)
    function drawRockyPlatform(px, py, pw, ph) {
      // Drop shadow
      octx.fillStyle = "rgba(0, 0, 0, 0.55)";
      octx.fillRect(px + 6, py + 8, pw, ph);

      const rockGrad = octx.createLinearGradient(px, py, px, py + ph);
      rockGrad.addColorStop(0, "#4e413b");
      rockGrad.addColorStop(0.3, "#362b27");
      rockGrad.addColorStop(1, "#1d1614");
      octx.fillStyle = rockGrad;
      octx.beginPath();
      octx.moveTo(px + 8, py);
      octx.lineTo(px + pw - 8, py);
      octx.lineTo(px + pw, py + 10);
      octx.lineTo(px + pw - 4, py + ph);
      octx.lineTo(px + 4, py + ph);
      octx.lineTo(px, py + 10);
      octx.closePath();
      octx.fill();

      // Mineral/warm rim highlight
      octx.fillStyle = "rgba(255, 175, 110, 0.18)";
      octx.fillRect(px + 8, py, pw - 16, 3);

      // Rock fissures
      octx.strokeStyle = "rgba(15, 10, 8, 0.65)";
      octx.lineWidth = 2;
      for (let rx = px + 45; rx < px + pw - 25; rx += 58) {
        octx.beginPath();
        octx.moveTo(rx, py + 4);
        octx.lineTo(rx - 8, py + ph * 0.55);
        octx.lineTo(rx + 4, py + ph - 3);
        octx.stroke();
      }
    }

    // Main basin rocky platforms
    drawRockyPlatform(24, H - 62, W - 48, 38);
    drawRockyPlatform(36, H - 215, 185, 26);
    drawRockyPlatform(W - 221, H - 215, 185, 26);
    drawRockyPlatform(150, H - 135, 130, 20);
    drawRockyPlatform(W - 280, H - 135, 130, 20);

    // Vignette
    const vig = octx.createRadialGradient(CX, CY, 250, CX, CY, 710);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.6)");
    octx.fillStyle = vig;
    octx.fillRect(0, 0, W, H);

    return off;
  }

  const kilnBackdrop = createGeothermalBackdrop();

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

  // Geothermal Geysers & Steam Vents
  const geysers = [
    { x: 115, y: H - 62, phase: 0.2, period: 4.5, maxH: 135 },
    { x: W - 115, y: H - 62, phase: 2.4, period: 5.2, maxH: 145 },
    { x: 265, y: H - 62, phase: 1.1, period: 6.0, maxH: 110 },
    { x: W - 265, y: H - 62, phase: 3.7, period: 5.6, maxH: 115 },
  ];

  const steamVents = [
    { x: 95, y: H - 215 },
    { x: W - 95, y: H - 215 },
    { x: 215, y: H - 135 },
    { x: W - 215, y: H - 135 },
  ];

  const steamPuffs = [];
  function updateGeothermalEffects(dt) {
    for (const v of steamVents) {
      if (Math.random() < dt * 7.5) {
        steamPuffs.push({
          x: v.x + (Math.random() - 0.5) * 14,
          y: v.y - 4,
          vx: (Math.random() - 0.5) * 18,
          vy: -28 - Math.random() * 26,
          r: 6 + Math.random() * 8,
          life: 1.4 + Math.random() * 0.8,
          maxLife: 2.2,
        });
      }
    }
    for (let i = steamPuffs.length - 1; i >= 0; i--) {
      const s = steamPuffs[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 10 * dt;
      s.life -= dt;
      if (s.life <= 0) steamPuffs.splice(i, 1);
    }
  }

  function drawGeothermalEffects() {
    // Draw steam vent plumes
    for (const s of steamPuffs) {
      const a = Math.max(0, (s.life / s.maxLife) * 0.26);
      ctx.fillStyle = `rgba(220, 238, 245, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw erupting geysers
    for (const g of geysers) {
      const cycle = ((game.time + g.phase) % g.period) / g.period;
      // Erupt during first 35% of cycle
      const strength = cycle < 0.35 ? Math.sin((cycle / 0.35) * Math.PI) : 0;
      if (strength > 0.02) {
        const h = g.maxH * strength;
        const gGrad = ctx.createLinearGradient(g.x, g.y, g.x, g.y - h);
        gGrad.addColorStop(0, "rgba(120, 225, 245, 0.72)");
        gGrad.addColorStop(0.6, "rgba(210, 248, 255, 0.45)");
        gGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.moveTo(g.x - 10, g.y);
        ctx.lineTo(g.x - 4 - strength * 10, g.y - h);
        ctx.lineTo(g.x + 4 + strength * 10, g.y - h);
        ctx.lineTo(g.x + 10, g.y);
        ctx.closePath();
        ctx.fill();
      }

      // Geyser mineral rim
      ctx.fillStyle = "#5c4d45";
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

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
    wiper: 0.5, // 0..1 sliding potentiometer position
    draggingWiper: false,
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

    // Update embers & geothermal effects regardless of state
    updateGeothermalEffects(dt);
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
      game.wiper = Math.max(0, game.wiper - 0.55 * dt);
    }
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) {
      game.wiper = Math.min(1, game.wiper + 0.55 * dt);
      if (Math.random() < 0.15) sfx.vent();
    }
    updatePotentiometer(dt);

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

    // 1. Geothermal basin backdrop
    ctx.drawImage(kilnBackdrop, 0, 0);

    // 1b. Geysers & steam vents
    drawGeothermalEffects();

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

    // 5. Central Ceramic Centrifuge Rotor & Vent-Steam Potentiometer
    drawCentrifuge();
    drawPotentiometerMachine();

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

  // =========================================================================
  // Vent-Steam Potentiometer Machine
  // =========================================================================
  const POT = {
    x: 42,
    y: 120,
    w: 170,
    h: 340,
    trackX: 98,
    trackTop: 172,
    trackBottom: 378,
  };

  function updatePotentiometer(dt) {
    const trackLen = POT.trackBottom - POT.trackTop;
    // Mouse drag on the sliding wiper track
    if (input.mouse.down) {
      const nearX = Math.abs(input.mouse.x - POT.trackX) < 38;
      const inY = input.mouse.y >= POT.trackTop - 16 && input.mouse.y <= POT.trackBottom + 16;
      if (game.draggingWiper || (nearX && inY)) {
        game.draggingWiper = true;
        const norm = (input.mouse.y - POT.trackTop) / trackLen;
        game.wiper = Math.max(0, Math.min(1, norm));
      }
    } else {
      game.draggingWiper = false;
    }

    // Sync kilnTemp smoothly with wiper position (higher wiper = more steam/heat)
    const targetTemp = 520 + (1 - game.wiper) * 680;
    game.kilnTemp += (targetTemp - game.kilnTemp) * Math.min(1, dt * 6);
  }

  function drawPotentiometerMachine() {
    const { x, y, w, h, trackX, trackTop, trackBottom } = POT;
    const trackLen = trackBottom - trackTop;
    const wiperY = trackTop + game.wiper * trackLen;
    const outA = Math.round((1 - game.wiper) * 100);
    const outB = 100 - outA;

    ctx.save();

    // Machine housing shadow & ceramic-clad steel body
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(x + 6, y + 8, w, h);

    ctx.fillStyle = "#221512";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#6b4433";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    // Header plate
    ctx.fillStyle = "#331e18";
    ctx.fillRect(x + 6, y + 6, w - 12, 28);
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb703";
    ctx.fillText("STEAM POTENTIOMETER", x + w / 2, y + 24);

    // Resistive ceramic-copper track
    ctx.fillStyle = "#140b09";
    ctx.fillRect(trackX - 8, trackTop - 6, 16, trackLen + 12);
    const trackGrad = ctx.createLinearGradient(0, trackTop, 0, trackBottom);
    trackGrad.addColorStop(0, "#ff7b00");
    trackGrad.addColorStop(0.5, "#b86b35");
    trackGrad.addColorStop(1, "#4cc9f0");
    ctx.fillStyle = trackGrad;
    ctx.fillRect(trackX - 3, trackTop, 6, trackLen);

    // Scale tick marks
    ctx.strokeStyle = "rgba(246, 234, 220, 0.35)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const ty = trackTop + (i / 10) * trackLen;
      ctx.beginPath();
      ctx.moveTo(trackX - 16, ty);
      ctx.lineTo(trackX - 10, ty);
      ctx.stroke();
    }

    // Electrical Terminals (+V IN at top, GND at bottom)
    const terminals = [
      { tx: trackX, ty: trackTop - 16, label: "+V IN", color: "#ff9e00" },
      { tx: trackX, ty: trackBottom + 18, label: "GND", color: "#8ecae6" },
    ];
    for (const t of terminals) {
      // Ceramic insulator collar
      ctx.fillStyle = "#d4a373";
      ctx.beginPath();
      ctx.arc(t.tx, t.ty, 9, 0, Math.PI * 2);
      ctx.fill();
      // Brass binding post
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(t.tx, t.ty, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#f6eadc";
      ctx.fillText(t.label, t.tx - 14, t.ty + 4);
    }

    // Sliding Wiper Assembly
    ctx.fillStyle = "#5c392b";
    ctx.fillRect(trackX - 24, wiperY - 10, 48, 20);
    ctx.strokeStyle = "#ffb703";
    ctx.lineWidth = 2;
    ctx.strokeRect(trackX - 24, wiperY - 10, 48, 20);

    // Glowing contact brush
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(trackX, wiperY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Two Output Connections (OUT A: Kiln Heat, OUT B: Condenser)
    const outputs = [
      { ox: x + w - 22, oy: y + 115, label: "OUT A", val: `${outA}%`, color: "#ff7b00" },
      { ox: x + w - 22, oy: y + 245, label: "OUT B", val: `${outB}%`, color: "#4cc9f0" },
    ];
    for (const out of outputs) {
      // Insulated conduit from wiper to output terminal
      ctx.strokeStyle = out.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(trackX + 24, wiperY);
      ctx.bezierCurveTo(trackX + 46, wiperY, out.ox - 24, out.oy, out.ox, out.oy);
      ctx.stroke();

      // Output jack
      ctx.fillStyle = "#140b09";
      ctx.beginPath();
      ctx.arc(out.ox, out.oy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = out.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = "bold 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f6eadc";
      ctx.fillText(out.label, out.ox, out.oy - 14);
      ctx.fillStyle = out.color;
      ctx.fillText(out.val, out.ox, out.oy + 22);
    }

    ctx.restore();
  }

  function drawCentrifuge() {
    ctx.save();
    ctx.translate(CX, CY);

    // Ambient drop shadow behind the centrifuge housing
    ctx.beginPath();
    ctx.arc(6, 10, 312, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fill();

    // Outer segmented ceramic collector ring
    const collectorR = 304;
    ctx.beginPath();
    ctx.arc(0, 0, collectorR, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(22, 12, 9, 0.78)";
    ctx.fill();
    ctx.lineWidth = 16;
    ctx.strokeStyle = "#3f261c";
    ctx.stroke();

    // Segmented ceramic collector tiles & brass clamps
    const segments = 16;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2 + 0.03;
      const a1 = ((i + 1) / segments) * Math.PI * 2 - 0.03;
      ctx.beginPath();
      ctx.arc(0, 0, collectorR, a0, a1);
      ctx.strokeStyle = i % 2 === 0 ? "#8a5239" : "#6c3f2c";
      ctx.lineWidth = 8;
      ctx.stroke();

      // Brass/copper collector clamp
      const ca = (i / segments) * Math.PI * 2;
      ctx.fillStyle = "#d49b4b";
      ctx.beginPath();
      ctx.arc(Math.cos(ca) * collectorR, Math.sin(ca) * collectorR, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner-rim furnace glow on the collector ring
    ctx.beginPath();
    ctx.arc(0, 0, 290, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 145, 50, 0.32)";
    ctx.lineWidth = 3;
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
