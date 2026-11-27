// Turkey Run: state machine, HUD, screens and the main loop.
import { VIEW_W, VIEW_H, GROUND_Y, STAGES, GAME, FARMER } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';
import { World } from './world.js';
import { Scenery } from './render.js';

const BEST_KEY = 'turkey-run-best';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sound = new SoundBank();
    this.turkey = new Turkey();
    this.farmer = new Farmer();
    this.world = new World();
    this.scenery = new Scenery();
    this.state = 'title'; // title | playing | paused | caught | escaped
    this.score = 0;
    this.distM = 0;
    this.lives = GAME.lives;
    this.best = 0;
    try { this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch (e) { /* storage unavailable */ }
    this.time = 0;
    this.distPx = 0;
    this.banner = ''; // stage banner text
    this.bannerT = 0;
    this.buttons = []; // {x,y,w,h,label,action} rebuilt each frame
    this.lastTs = 0;
    this.overStats = null;
    this.seed = (Date.now() % 2147483647) || 7;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.state = 'paused';
    });
  }

  startRun() {
    this.seed = (Date.now() % 2147483647) || 7;
    this.world.reset(this.seed);
    this.turkey.reset();
    this.farmer.reset();
    this.score = 0;
    this.distM = 0;
    this.lives = GAME.lives;
    this.time = 0;
    this.state = 'playing';
    this.banner = STAGES[0].name;
    this.bannerSub = STAGES[0].sub;
    this.bannerT = 2.2;
    this.sound.gobble();
  }

  endRun(escaped) {
    this.state = escaped ? 'escaped' : 'caught';
    const finalScore = Math.floor(this.score);
    const isBest = finalScore > this.best;
    if (isBest) {
      this.best = finalScore;
      try { localStorage.setItem(BEST_KEY, String(finalScore)); } catch (e) { /* ignore */ }
    }
    this.overStats = {
      score: finalScore,
      distance: Math.floor(this.distM),
      stage: this.world.stage.name,
      best: this.best,
      isBest,
    };
    if (escaped) this.sound.fanfare(); else this.sound.caught();
  }

  speedNow() {
    let s = this.world.stage.speed;
    if (this.turkey.dashTimer > 0) s += 620;
    return s;
  }

  update(dt) {
    this.time += dt;
    if (this.state !== 'playing') return;
    const speed = this.speedNow();
    this.distPx += speed * dt;

    // controls
    if (this.input.pressed(' ', 'arrowup', 'w')) this.turkey.tryJump(this.sound);
    if (this.input.pressed('arrowdown', 's')) this.turkey.trySlide(this.sound);
    if (this.input.pressed('shift', 'x')) this.turkey.tryDash(this.sound);
    if (this.input.pressed('p', 'escape')) { this.state = 'paused'; return; }
    if (this.input.pressed('m')) this.sound.toggleMute();
    const click = this.input.click();
    if (click && click.y < GROUND_Y - 260) this.turkey.tryJump(this.sound); // tap upper screen = jump

    this.turkey.update(dt, speed);
    this.farmer.update(dt, speed, this.turkey.dashTimer > 0);

    this.world.update(dt, speed, this.turkey, (ev) => {
      if (ev.type === 'stage') {
        this.banner = ev.stage.name;
        this.bannerSub = ev.stage.sub;
        this.bannerT = 2.4;
        this.sound.stageClear();
      } else if (ev.type === 'escaped') {
        this.endRun(true);
      }
    });

    this.distM = this.world.totalM;
    this.score += speed * dt * 0.02; // distance points

    // collisions
    const box = this.turkey.box();
    const hit = this.world.collide(box);
    if (hit && this.turkey.invincible <= 0) {
      this.lives -= 1;
      this.turkey.invincible = GAME.invincibleAfterHit;
      this.turkey.featherBurst = 0.6;
      this.farmer.onStumble();
      this.sound.stumble();
      this.world.burst(box.x + box.w / 2, box.y + 10, '#e8b04b', 18);
      this.world.burst(box.x + box.w / 2, box.y + 10, '#8d5a2b', 10);
      if (this.lives <= 0) {
        this.turkey.dead = true;
        this.endRun(false);
        return;
      }
    }
    // pickups
    for (const kind of this.world.collect(box)) {
      if (kind === 'corn') {
        this.score += GAME.cornScore;
        this.farmer.onCorn();
        this.sound.corn();
        this.world.burst(box.x + box.w / 2, box.y, '#f6c453', 8);
      } else if (kind === 'feather') {
        this.score += GAME.featherScore;
        this.farmer.onFeather();
        this.turkey.dashCooldown = 0;
        this.sound.feather();
      } else if (kind === 'pie') {
        this.score += GAME.pieScore;
        this.lives = Math.min(5, this.lives + 1);
        this.sound.pie();
      }
    }
    // farmer catches up?
    if (this.farmer.caught) {
      this.turkey.dead = true;
      this.endRun(false);
      return;
    }
    if (this.bannerT > 0) this.bannerT -= dt;
    this.sound.music(dt, this.farmer.danger);
  }

  // --- screens ---
  drawTitle() {
    const ctx = this.ctx;
    this.scenery.draw(ctx, STAGES[0], this.distPx, 0.016);
    // a turkey idling on the ground
    this.turkey.draw(ctx);
    ctx.fillStyle = 'rgba(43,26,16,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.centerPanel(150, 92, 980, 470);
    ctx.fillStyle = '#e2583e';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TURKEY RUN', VIEW_W / 2, 210);
    ctx.fillStyle = '#7a4a22';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('— Thanksgiving Escape —', VIEW_W / 2, 254);
    ctx.fillStyle = '#3b2f2f';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Thanksgiving is coming. The farmer wants you for dinner.', VIEW_W / 2, 300);
    ctx.fillText('Outrun him through the farmyard, the barn and the kitchen —', VIEW_W / 2, 330);
    ctx.fillText('and don’t end up in the oven.', VIEW_W / 2, 360);
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = '#5d3a1a';
    ctx.fillText('SPACE / ↑ / W — jump      ↓ / S — slide      SHIFT / X — dash', VIEW_W / 2, 408);
    ctx.fillText('Grab corn to slow the farmer. Golden feathers refill your dash.', VIEW_W / 2, 436);
    if (this.best > 0) {
      ctx.fillStyle = '#b3402e';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Best score: ' + this.best, VIEW_W / 2, 468);
    }
    this.drawButton(VIEW_W / 2 - 150, 492, 300, 56, '▶  START THE ESCAPE', 'start');
    ctx.textAlign = 'left';
  }

  drawHUD() {
    const ctx = this.ctx;
    // top bar
    ctx.fillStyle = 'rgba(43,26,16,0.62)';
    ctx.beginPath(); ctx.roundRect(0, 0, VIEW_W, 74, [0, 0, 14, 14]); ctx.fill();
    // score
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SCORE ' + Math.floor(this.score), 22, 34);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#f6c453';
    ctx.fillText(Math.floor(this.distM) + ' m  ·  ' + this.world.stage.name, 22, 60);
    // stage progress bar (centre)
    const pw = 420, px = VIEW_W / 2 - pw / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.roundRect(px, 20, pw, 16, 8); ctx.fill();
    ctx.fillStyle = '#7fae4c';
    ctx.beginPath(); ctx.roundRect(px, 20, pw * this.world.stageProgress, 16, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ESCAPE PROGRESS — ' + this.world.stage.name.toUpperCase(), VIEW_W / 2, 58);
    ctx.textAlign = 'left';
    // lives (hearts)
    for (let i = 0; i < Math.max(this.lives, 0); i++) {
      this.drawHeart(VIEW_W - 34 - i * 36, 34, 13, '#e2583e');
    }
    // dash cooldown pips
    const dashReady = this.turkey.dashCooldown <= 0;
    ctx.fillStyle = dashReady ? '#ffd76a' : 'rgba(255,255,255,0.4)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(dashReady ? 'DASH READY [SHIFT]' : 'dash…', VIEW_W - 190, 62);
    // farmer proximity meter (bottom-left)
    const gapFrac = Math.max(0, Math.min(1, this.farmer.gap / FARMER.maxGap));
    const mx = 22, my = VIEW_H - 44, mw = 300;
    ctx.fillStyle = 'rgba(43,26,16,0.62)';
    ctx.beginPath(); ctx.roundRect(mx - 8, my - 8, mw + 16, 34, 9); ctx.fill();
    ctx.fillStyle = '#e2583e';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('FARMER', mx, my + 14);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.roundRect(mx + 78, my, mw - 78, 14, 7); ctx.fill();
    ctx.fillStyle = gapFrac > 0.45 ? '#7fae4c' : gapFrac > 0.2 ? '#f6c453' : '#e2583e';
    ctx.beginPath(); ctx.roundRect(mx + 78, my, (mw - 78) * gapFrac, 14, 7); ctx.fill();
    // danger vignette when he is close
    if (this.farmer.danger) {
      const pulse = 0.10 + 0.06 * Math.sin(this.time * 6);
      const vg = this.ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
      vg.addColorStop(0, 'rgba(226,88,62,0)');
      vg.addColorStop(1, `rgba(226,88,62,${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // stage banner: name big, subtitle smaller beneath, both centred
    if (this.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, this.bannerT);
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.fillText(this.banner, VIEW_W / 2, 180);
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText(this.bannerSub || '', VIEW_W / 2, 222);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  drawPaused() {
    this.drawHUD();
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(43,26,16,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.centerPanel(390, 260, 500, 260);
    ctx.fillStyle = '#e2583e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, 350);
    ctx.fillStyle = '#3b2f2f';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('The farmer waits. He is patient. He has gravy.', VIEW_W / 2, 396);
    this.drawButton(VIEW_W / 2 - 130, 430, 260, 52, '▶  KEEP RUNNING', 'resume');
    ctx.textAlign = 'left';
  }

  drawOver(escaped) {
    const ctx = this.ctx;
    ctx.fillStyle = escaped ? 'rgba(30,60,25,0.55)' : 'rgba(60,16,10,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.centerPanel(290, 130, 700, 470);
    const s = this.overStats;
    ctx.textAlign = 'center';
    if (escaped) {
      ctx.fillStyle = '#4a7c59';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('YOU ESCAPED!', VIEW_W / 2, 220);
      ctx.fillStyle = '#3b2f2f';
      ctx.font = '21px system-ui, sans-serif';
      ctx.fillText('The turkey lives to gobble another day. No dinner. No oven.', VIEW_W / 2, 262);
      ctx.fillText('Just a very confused farmer and an empty roasting pan.', VIEW_W / 2, 292);
    } else {
      ctx.fillStyle = '#b3402e';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('CAUGHT!', VIEW_W / 2, 220);
      ctx.fillStyle = '#3b2f2f';
      ctx.font = '21px system-ui, sans-serif';
      ctx.fillText('The farmer got you. The oven was already preheated.', VIEW_W / 2, 262);
      ctx.fillText('Next time, grab more corn — it slows him down.', VIEW_W / 2, 292);
    }
    ctx.fillStyle = '#5d3a1a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('SCORE  ' + s.score + '     ·     DISTANCE  ' + s.distance + ' m', VIEW_W / 2, 348);
    ctx.fillText('REACHED  ' + s.stage, VIEW_W / 2, 384);
    ctx.fillStyle = s.isBest ? '#b3402e' : '#7a4a22';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(s.isBest ? '★ NEW BEST SCORE! ★' : 'Best score: ' + s.best, VIEW_W / 2, 420);
    this.drawButton(VIEW_W / 2 - 150, 460, 300, 56, '↻  RUN AGAIN  (R)', 'start');
    ctx.fillStyle = '#7a4a22';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Tip: slide (↓) under hanging lanterns, dash (SHIFT) through trouble.', VIEW_W / 2, 556);
    ctx.textAlign = 'left';
  }

  // --- helpers ---
  centerPanel(x, y, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,248,235,0.96)';
    ctx.strokeStyle = '#b3402e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
  }

  drawHeart(x, y, r, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.2, y - r * 0.1, x - r * 0.6, y - r, x, y - r * 0.3);
    ctx.bezierCurveTo(x + r * 0.6, y - r, x + r * 1.2, y - r * 0.1, x, y + r * 0.9);
    ctx.fill();
  }

  drawButton(x, y, w, h, label, action) {
    const ctx = this.ctx;
    ctx.fillStyle = '#b3402e';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 8);
    ctx.textAlign = 'left';
    this.buttons.push({ x, y, w, h, action });
  }

  handleClicks() {
    const c = this.input.click();
    if (!c) return;
    for (const b of this.buttons) {
      if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
        if (b.action === 'start') this.startRun();
        if (b.action === 'resume') this.state = 'playing';
        return;
      }
    }
  }

  frame(ts) {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000 || 0.016);
    this.lastTs = ts;
    this.buttons = [];
    const ctx = this.ctx;

    if (this.state === 'title') {
      if (this.input.pressed(' ', 'enter')) this.startRun();
      this.distPx += 60 * dt; // slow idle scroll behind the title
      this.drawTitle();
      this.handleClicks();
    } else if (this.state === 'playing') {
      this.update(dt);
      this.scenery.draw(ctx, this.world.stage, this.distPx, dt);
      for (const p of this.world.pickups) if (!p.taken) this.world.drawPickup(ctx, p);
      for (const ob of this.world.obstacles) this.world.drawObstacle(ctx, ob);
      this.world.drawParticles(ctx);
      this.farmer.draw(ctx);
      this.turkey.draw(ctx);
      this.drawHUD();
    } else if (this.state === 'paused') {
      this.scenery.draw(ctx, this.world.stage, this.distPx, 0);
      for (const p of this.world.pickups) if (!p.taken) this.world.drawPickup(ctx, p);
      for (const ob of this.world.obstacles) this.world.drawObstacle(ctx, ob);
      this.farmer.draw(ctx);
      this.turkey.draw(ctx);
      this.drawPaused();
      if (this.input.pressed('p', 'escape', ' ', 'enter')) this.state = 'playing';
      this.handleClicks();
    } else { // caught | escaped
      this.scenery.draw(ctx, this.world.stage, this.distPx, 0);
      for (const ob of this.world.obstacles) this.world.drawObstacle(ctx, ob);
      this.farmer.draw(ctx);
      if (!this.turkey.dead) this.turkey.draw(ctx);
      this.drawOver(this.state === 'escaped');
      if (this.input.pressed('r', ' ', 'enter')) this.startRun();
      this.handleClicks();
    }

    // footer hint + mute state (all screens)
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText((this.sound.muted ? '🔇 muted (M)' : '🔊 sound on (M)') + '   ·   Turkey Run — a Thanksgiving escape', VIEW_W - 16, VIEW_H - 14);
    ctx.textAlign = 'left';

    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  run() {
    requestAnimationFrame((t) => { this.lastTs = t; this.frame(t); });
  }
}
