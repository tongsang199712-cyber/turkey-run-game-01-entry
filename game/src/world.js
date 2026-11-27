// The world: stages, obstacle + pickup generation, movement and collision.
// The turkey stays at a fixed screen x; the world scrolls past it.
import { STAGES, GROUND_Y, PX_PER_M, GAME } from './config.js';
import { mulberry32, pick, range, chance } from './random.js';

// Obstacle shapes: {kind, w, h, y (top offset from ground), slide (must slide under), fly (in the air)}
const SHAPES = {
  fence: { w: 46, h: 64, ground: true },
  hay: { w: 78, h: 58, ground: true },
  mud: { w: 110, h: 16, ground: true, slow: true },
  scarecrow: { w: 54, h: 96, ground: true },
  crate: { w: 66, h: 62, ground: true },
  pitchfork: { w: 34, h: 74, ground: true },
  lantern: { w: 40, h: 30, hang: true }, // hangs low: slide under it
  oven: { w: 96, h: 84, ground: true },
  knife: { w: 30, h: 120, swing: true }, // swings from the ceiling
  pot: { w: 70, h: 52, ground: true },
  rollingpin: { w: 84, h: 26, ground: true, roll: true },
};

export class World {
  constructor() {
    this.reset(1234);
  }

  reset(seed) {
    this.rng = mulberry32(seed);
    this.stageIndex = 0;
    this.distanceM = 0; // metres run inside the current stage
    this.totalM = 0;
    this.obstacles = [];
    this.pickups = [];
    this.particles = [];
    this.nextSpawnX = 1500;
    this.stageFlash = 0;
    this.speed = STAGES[0].speed;
    this.finished = false;
  }

  get stage() { return STAGES[this.stageIndex]; }
  get stageProgress() { return Math.min(1, this.distanceM / this.stage.lengthM); }

  spawnAhead() {
    const st = this.stage;
    const x = this.nextSpawnX;
    const roll = this.rng();
    if (roll < st.pickupRate) {
      const kind = chance(this.rng, 0.12) ? 'feather' : chance(this.rng, 0.1) ? 'pie' : 'corn';
      const yOff = kind === 'corn' && chance(this.rng, 0.35) ? -150 : -70;
      this.pickups.push({ kind, x, y: GROUND_Y + yOff, taken: false, bob: this.rng() * 6 });
      this.nextSpawnX = x + range(this.rng, 180, 320);
      return;
    }
    const kind = pick(this.rng, st.obstacles);
    const shape = SHAPES[kind];
    const ob = { kind, x, w: shape.w, h: shape.h, shape, passed: false, phase: this.rng() * Math.PI * 2 };
    this.obstacles.push(ob);
    // sometimes a corn arc over a jumpable obstacle, to reward the jump
    if (shape.ground && chance(this.rng, 0.45)) {
      for (let i = -1; i <= 1; i++) {
        this.pickups.push({ kind: 'corn', x: x + shape.w / 2 + i * 44, y: GROUND_Y - 190, taken: false, bob: 0 });
      }
    }
    this.nextSpawnX = x + shape.w + range(this.rng, GAME.minGapBetweenObstacles, GAME.maxGapBetweenObstacles);
  }

  update(dt, speed, turkey, onEvent) {
    this.speed = speed;
    const dx = speed * dt;
    this.distanceM += dx / PX_PER_M;
    this.totalM += dx / PX_PER_M;

    while (this.nextSpawnX < 1280 + 900) this.spawnAhead();

    // move + cull
    for (const ob of this.obstacles) ob.x -= dx;
    for (const p of this.pickups) p.x -= dx;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -80);
    this.pickups = this.pickups.filter((p) => p.x > -60 && !p.taken);
    this.nextSpawnX -= dx;

    // swinging knives animate
    for (const ob of this.obstacles) if (ob.shape.swing) ob.phase += dt * 2.6;

    // particles
    for (const pt of this.particles) {
      pt.x -= dx * 0.4 + pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 900 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    // stage end?
    if (this.distanceM >= this.stage.lengthM && !this.finished) {
      if (this.stageIndex < STAGES.length - 1) {
        this.stageIndex++;
        this.distanceM = 0;
        this.stageFlash = 1.4;
        this.obstacles = [];
        this.pickups = [];
        this.nextSpawnX = 1500;
        onEvent({ type: 'stage', stage: this.stage });
      } else {
        this.finished = true;
        onEvent({ type: 'escaped' });
      }
    }
    if (this.stageFlash > 0) this.stageFlash -= dt;
  }

  // AABB collision of the turkey box against obstacles; returns the obstacle hit.
  collide(box) {
    for (const ob of this.obstacles) {
      let oy = GROUND_Y - ob.h;
      let oh = ob.h;
      if (ob.shape.hang) { oy = GROUND_Y - 90; oh = ob.h; } // hangs at head height: slide under
      if (ob.shape.swing) {
        // swinging knife: its danger zone sweeps; hitbox is the blade near the ground
        const swing = Math.sin(ob.phase) * 46;
        const bx = ob.x + ob.w / 2 + swing - 12;
        if (box.x + box.w > bx && box.x < bx + 24 && box.y + box.h > GROUND_Y - 118 && box.y < GROUND_Y) return ob;
        continue;
      }
      if (ob.shape.roll) {
        // rolling pin rolls toward the turkey a little faster than the world
        ob.x -= 60 * 0.016;
      }
      if (box.x + box.w - 8 > ob.x + 6 && box.x + 8 < ob.x + ob.w - 6 && box.y + box.h - 4 > oy && box.y + 4 < oy + oh) {
        return ob;
      }
    }
    return null;
  }

  collect(box) {
    const got = [];
    for (const p of this.pickups) {
      if (p.taken) continue;
      const px = p.x, py = p.y + Math.sin(p.bob + this.totalM) * 4;
      if (box.x + box.w > px - 20 && box.x < px + 20 && box.y + box.h > py - 20 && box.y < py + 20) {
        p.taken = true;
        got.push(p.kind);
      }
    }
    return got;
  }

  burst(x, y, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 0.5 + Math.random() * 0.5, color, r: 3 + Math.random() * 4 });
    }
  }

  // --- drawing of obstacles & pickups (world-space) ---
  drawObstacle(ctx, ob) {
    const s = ob.shape;
    const x = ob.x;
    const gy = GROUND_Y;
    switch (ob.kind) {
      case 'fence': {
        ctx.fillStyle = '#7a4a22';
        ctx.fillRect(x, gy - 64, 8, 64); ctx.fillRect(x + 38, gy - 64, 8, 64);
        ctx.fillStyle = '#9c6228';
        ctx.fillRect(x - 4, gy - 58, 54, 9); ctx.fillRect(x - 4, gy - 34, 54, 9);
        ctx.fillStyle = '#c98d4b';
        ctx.beginPath(); ctx.moveTo(x + 4, gy - 64); ctx.lineTo(x + 4, gy - 74); ctx.lineTo(x + 12, gy - 64); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 42, gy - 64); ctx.lineTo(x + 42, gy - 74); ctx.lineTo(x + 50, gy - 64); ctx.closePath(); ctx.fill();
        break;
      }
      case 'hay': {
        ctx.fillStyle = '#d9a441';
        ctx.beginPath(); ctx.ellipse(x + 39, gy - 28, 40, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a87c1e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x + 39, gy - 28, 30, 19, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 12, gy - 40); ctx.lineTo(x + 66, gy - 16); ctx.moveTo(x + 66, gy - 40); ctx.lineTo(x + 12, gy - 16); ctx.stroke();
        break;
      }
      case 'mud': {
        ctx.fillStyle = '#5d3a1e';
        ctx.beginPath(); ctx.ellipse(x + 55, gy - 6, 56, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7a4f28';
        ctx.beginPath(); ctx.ellipse(x + 40, gy - 7, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('MUD!', x + 38, gy - 22);
        break;
      }
      case 'scarecrow': {
        ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x + 27, gy); ctx.lineTo(x + 27, gy - 96); ctx.moveTo(x + 6, gy - 78); ctx.lineTo(x + 48, gy - 78); ctx.stroke();
        ctx.fillStyle = '#4a7c59';
        ctx.beginPath(); ctx.moveTo(x + 27, gy - 96); ctx.lineTo(x + 44, gy - 62); ctx.lineTo(x + 10, gy - 62); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8c85a';
        ctx.beginPath(); ctx.arc(x + 27, gy - 88, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c9a227';
        ctx.beginPath(); ctx.ellipse(x + 27, gy - 96, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(x + 23, gy - 90, 2, 0, Math.PI * 2); ctx.arc(x + 31, gy - 90, 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'crate': {
        ctx.fillStyle = '#a9713a';
        ctx.fillRect(x, gy - 62, 66, 62);
        ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 4;
        ctx.strokeRect(x + 3, gy - 59, 60, 56);
        ctx.beginPath(); ctx.moveTo(x + 3, gy - 59); ctx.lineTo(x + 63, gy - 3); ctx.moveTo(x + 63, gy - 59); ctx.lineTo(x + 3, gy - 3); ctx.stroke();
        break;
      }
      case 'pitchfork': {
        ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 17, gy); ctx.lineTo(x + 17, gy - 66); ctx.stroke();
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(x + 17 + i * 11, gy - 66); ctx.lineTo(x + 17 + i * 11, gy - 78); ctx.stroke();
        }
        ctx.fillStyle = '#7a4a22'; ctx.fillRect(x + 11, gy - 66, 12, 10);
        break;
      }
      case 'lantern': {
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 20, 0); ctx.lineTo(x + 20, gy - 90); ctx.stroke();
        ctx.fillStyle = '#2b2b2b';
        ctx.beginPath(); ctx.roundRect(x, gy - 90, 40, 34, 6); ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath(); ctx.arc(x + 20, gy - 73, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,215,106,0.25)';
        ctx.beginPath(); ctx.arc(x + 20, gy - 73, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('DUCK!', x + 2, gy - 98);
        break;
      }
      case 'oven': {
        ctx.fillStyle = '#3f3f46';
        ctx.beginPath(); ctx.roundRect(x, gy - 84, 96, 84, 8); ctx.fill();
        ctx.fillStyle = '#e2583e';
        ctx.beginPath(); ctx.roundRect(x + 12, gy - 68, 72, 44, 6); ctx.fill();
        ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.moveTo(x + 22, gy - 28); ctx.quadraticCurveTo(x + 30, gy - 58, x + 40, gy - 28);
        ctx.quadraticCurveTo(x + 52, gy - 56, x + 62, gy - 28); ctx.quadraticCurveTo(x + 72, gy - 52, x + 76, gy - 28);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('HOT!', x + 34, gy - 92);
        break;
      }
      case 'knife': {
        const swing = Math.sin(ob.phase) * 46;
        const px = x + 15 + swing;
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 15, 0); ctx.lineTo(px, gy - 118); ctx.stroke();
        ctx.save();
        ctx.translate(px, gy - 112);
        ctx.rotate(Math.sin(ob.phase) * 0.5);
        ctx.fillStyle = '#c0c8d0';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, 0); ctx.lineTo(6, 108); ctx.lineTo(-6, 108); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(-7, -14, 14, 16);
        ctx.restore();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('KNIFE!', x - 6, gy - 132);
        break;
      }
      case 'pot': {
        ctx.fillStyle = '#4a4a55';
        ctx.beginPath(); ctx.ellipse(x + 35, gy - 26, 36, 26, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6e6e7a';
        ctx.beginPath(); ctx.ellipse(x + 35, gy - 48, 36, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d97b2f';
        ctx.beginPath(); ctx.arc(x + 28, gy - 50, 5, 0, Math.PI * 2); ctx.arc(x + 42, gy - 54, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'rollingpin': {
        ctx.fillStyle = '#c9a227';
        ctx.beginPath(); ctx.roundRect(x, gy - 26, 84, 18, 9); ctx.fill();
        ctx.fillStyle = '#8a6d1e';
        ctx.fillRect(x - 8, gy - 22, 10, 10); ctx.fillRect(x + 82, gy - 22, 10, 10);
        break;
      }
      default: break;
    }
  }

  drawPickup(ctx, p) {
    const y = p.y + Math.sin(p.bob + this.totalM) * 4;
    if (p.kind === 'corn') {
      ctx.fillStyle = '#f6c453';
      ctx.save(); ctx.translate(p.x, y); ctx.rotate(0.5);
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9a441';
      for (let i = -1; i <= 1; i++) { ctx.fillRect(i * 5 - 1, -10, 2, 20); }
      ctx.fillStyle = '#7fae4c';
      ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(-12, -26); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'feather') {
      ctx.save(); ctx.translate(p.x, y); ctx.rotate(Math.sin(this.totalM * 2) * 0.3);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.ellipse(-2, -4, 3, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -16); ctx.stroke();
      ctx.restore();
    } else { // pie: a heart, an extra life
      ctx.save(); ctx.translate(p.x, y);
      ctx.fillStyle = '#e2583e';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-16, -4, -10, -16, 0, -8);
      ctx.bezierCurveTo(10, -16, 16, -4, 0, 12);
      ctx.fill();
      ctx.restore();
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
