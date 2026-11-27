// The turkey: physics, states and its hand-drawn vector art.
import { PLAYER, GROUND_Y } from './config.js';

export class Turkey {
  constructor() {
    this.reset();
    this.runPhase = 0; // leg cycle
    this.featherBurst = 0; // particles timer after a stumble
  }

  reset() {
    this.x = PLAYER.x;
    this.y = GROUND_Y - PLAYER.h;
    this.vy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invincible = 0;
    this.dead = false;
  }

  get w() { return this.sliding ? PLAYER.slideW : PLAYER.w; }
  get h() { return this.sliding ? PLAYER.slideH : PLAYER.h; }

  // AABB in world-view space.
  box() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  tryJump(sound) {
    if (this.dead) return;
    if (this.grounded && !this.sliding) {
      this.vy = PLAYER.jumpV;
      this.grounded = false;
      sound.jump();
    }
  }

  trySlide(sound) {
    if (this.dead || !this.grounded) return;
    if (this.slideTimer <= 0) {
      this.sliding = true;
      this.slideTimer = PLAYER.slideTime;
      this.y = GROUND_Y - PLAYER.slideH;
      sound.slide();
    }
  }

  tryDash(sound) {
    if (this.dead || this.dashCooldown > 0) return;
    this.dashTimer = PLAYER.dashTime;
    this.dashCooldown = PLAYER.dashCooldown;
    this.invincible = Math.max(this.invincible, PLAYER.dashTime);
    sound.dash();
  }

  update(dt, speed) {
    this.runPhase += dt * (this.grounded ? speed / 34 : 4);
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.dashTimer > 0) this.dashTimer -= dt;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.featherBurst > 0) this.featherBurst -= dt;
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.sliding = false;
        this.y = GROUND_Y - PLAYER.h;
      }
    }
    if (!this.grounded) {
      this.vy += PLAYER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y - this.h) {
        this.y = GROUND_Y - this.h;
        this.vy = 0;
        this.grounded = true;
      }
    }
  }

  draw(ctx) {
    if (this.invincible > 0 && Math.floor(this.invincible * 12) % 2 === 0 && !this.dead) return; // blink
    const x = this.x, y = this.y;
    const legSwing = this.grounded ? Math.sin(this.runPhase) * 10 : 6;
    ctx.save();
    ctx.translate(x, y);

    if (this.sliding) {
      // low slide: body stretched forward, tail up
      ctx.fillStyle = '#8d5a2b';
      ctx.beginPath(); ctx.ellipse(42, 26, 42, 15, -0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a06a35';
      ctx.beginPath(); ctx.ellipse(40, 20, 30, 12, -0.12, 0, Math.PI * 2); ctx.fill();
      // tail feathers fanned up behind
      ctx.fillStyle = '#7c4a21';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(6, 14); ctx.rotate(-0.7 - i * 0.35);
        ctx.beginPath(); ctx.ellipse(-16, 0, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // head low and forward
      ctx.fillStyle = '#8d5a2b';
      ctx.beginPath(); ctx.arc(82, 14, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2583e';
      ctx.beginPath(); ctx.arc(84, 24, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f6c453';
      ctx.beginPath(); ctx.moveTo(94, 10); ctx.lineTo(104, 14); ctx.lineTo(94, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(86, 10, 2.5, 0, Math.PI * 2); ctx.fill();
      // legs tucked
      ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(30, 38); ctx.lineTo(20, 40); ctx.moveTo(52, 38); ctx.lineTo(44, 40); ctx.stroke();
      ctx.restore();
      return;
    }

    const bob = this.grounded ? Math.abs(Math.sin(this.runPhase)) * 3 : 0;
    ctx.translate(0, -bob);
    // tail feathers: a fan of brown ovals behind the body
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(8, 34);
      ctx.rotate(-0.9 + (i + 2) * 0.42);
      ctx.fillStyle = i % 2 === 0 ? '#7c4a21' : '#935f2f';
      ctx.beginPath(); ctx.ellipse(-26, 0, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8b04b';
      ctx.beginPath(); ctx.ellipse(-40, 0, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // body
    ctx.fillStyle = '#8d5a2b';
    ctx.beginPath(); ctx.ellipse(32, 40, 30, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a06a35';
    ctx.beginPath(); ctx.ellipse(34, 34, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
    // wing
    ctx.fillStyle = '#6e4520';
    ctx.beginPath(); ctx.ellipse(30, 42, 18, 11, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8b04b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(30, 42, 13, 0.3, 2.4); ctx.stroke();
    // legs (animated)
    ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const hipY = 62;
    ctx.beginPath();
    ctx.moveTo(24, hipY); ctx.lineTo(24 + legSwing, 74);
    ctx.moveTo(40, hipY); ctx.lineTo(40 - legSwing, 74);
    ctx.stroke();
    // feet
    ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24 + legSwing, 74); ctx.lineTo(18 + legSwing, 74); ctx.moveTo(24 + legSwing, 74); ctx.lineTo(30 + legSwing, 74);
    ctx.moveTo(40 - legSwing, 74); ctx.lineTo(34 - legSwing, 74); ctx.moveTo(40 - legSwing, 74); ctx.lineTo(46 - legSwing, 74);
    ctx.stroke();
    // neck + head
    ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(52, 30); ctx.quadraticCurveTo(58, 8, 62, 2); ctx.stroke();
    ctx.fillStyle = '#8d5a2b';
    ctx.beginPath(); ctx.arc(63, 0, 13, 0, Math.PI * 2); ctx.fill();
    // wattle + snood
    ctx.fillStyle = '#e2583e';
    ctx.beginPath(); ctx.ellipse(66, 12, 4, 7, 0.2, 0, Math.PI * 2); ctx.fill();
    // beak
    ctx.fillStyle = '#f6c453';
    ctx.beginPath(); ctx.moveTo(74, -4); ctx.lineTo(86, 0); ctx.lineTo(74, 4); ctx.closePath(); ctx.fill();
    // eye (wide, panicked — it is running for its life)
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(66, -4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(68, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
