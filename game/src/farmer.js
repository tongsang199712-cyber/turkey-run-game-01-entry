// The farmer: he chases from behind, gains on every stumble, falls back on corn.
// His screen x is derived from the gap behind the turkey; his mood shows in the HUD.
import { FARMER, GROUND_Y } from './config.js';

export class Farmer {
  constructor() {
    this.reset();
    this.runPhase = 0;
    this.lunge = 0; // 0..1, telegraphs a lunge when very close
    this.shoutTimer = 0;
    this.shouts = ['COME BACK HERE!', 'THAT’S MY DINNER!', 'GET BACK HERE, BIRD!', 'THANKSGIVING NEEDS YOU!'];
    this.shout = '';
  }

  reset() {
    this.gap = FARMER.startGap;
    this.runPhase = 0;
    this.lunge = 0;
    this.shoutTimer = 4;
    this.shout = '';
  }

  get x() {
    // turkey's x minus the gap, clamped so he stays on screen while chasing
    return 280 - this.gap;
  }

  update(dt, speed, dashing) {
    this.runPhase += dt * (speed / 30);
    // He never stops gaining: the pressure that makes corn worth grabbing.
    this.gap -= FARMER.creepPerSecond * dt;
    if (dashing) this.gap += 4 * dt; // a dash buys a little air
    if (this.gap > FARMER.maxGap) this.gap = FARMER.maxGap;
    this.lunge = this.gap < 90 ? Math.min(1, this.lunge + dt * 2.2) : Math.max(0, this.lunge - dt * 1.5);
    this.shoutTimer -= dt;
    if (this.shoutTimer <= 0) {
      this.shout = this.shouts[Math.floor(Math.random() * this.shouts.length)];
      this.shoutTimer = 5 + Math.random() * 3;
    }
  }

  onStumble() { this.gap -= FARMER.stumbleClose; }
  onCorn() { this.gap = Math.min(FARMER.maxGap, this.gap + FARMER.cornOpen); }
  onFeather() { this.gap = Math.min(FARMER.maxGap, this.gap + FARMER.featherOpen); }

  get caught() { return this.gap <= FARMER.catchGap; }
  get danger() { return this.gap < 130; }

  draw(ctx) {
    const x = this.x;
    if (x < -160) return; // off screen, still chasing
    const y = GROUND_Y - 96;
    const swing = Math.sin(this.runPhase) * 12;
    const lungeLean = this.lunge * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lungeLean);
    // legs: running, one forward one back
    ctx.strokeStyle = '#3b2f2f'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(34, 62); ctx.lineTo(34 + swing, 96);
    ctx.moveTo(50, 62); ctx.lineTo(50 - swing, 96);
    ctx.stroke();
    // body: plaid shirt + apron
    ctx.fillStyle = '#b3402e';
    ctx.beginPath(); ctx.roundRect(18, 18, 48, 48, 10); ctx.fill();
    ctx.strokeStyle = '#7e2a1e'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 34); ctx.lineTo(66, 34); ctx.moveTo(18, 50); ctx.lineTo(66, 50);
    ctx.moveTo(34, 18); ctx.lineTo(34, 66); ctx.moveTo(50, 18); ctx.lineTo(50, 66);
    ctx.stroke();
    ctx.fillStyle = '#f3ead8';
    ctx.beginPath(); ctx.roundRect(28, 30, 28, 36, 6); ctx.fill();
    // arms reaching forward, grabbing
    ctx.strokeStyle = '#e8b88a'; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(60, 30); ctx.lineTo(86, 22 + Math.sin(this.runPhase * 1.3) * 6);
    ctx.moveTo(60, 44); ctx.lineTo(84, 44 - Math.sin(this.runPhase * 1.3) * 6);
    ctx.stroke();
    // head + straw hat
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath(); ctx.arc(42, 6, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.ellipse(42, -6, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.ellipse(42, -9, 16, 7, 0, Math.PI, Math.PI * 2); ctx.fill();
    // angry eyes + moustache
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(50, 2, 2.4, 0, Math.PI * 2); ctx.arc(58, 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(48, 10); ctx.lineTo(62, 10); ctx.stroke();
    ctx.restore();

    // speech bubble when he shouts
    if (this.shout && x > 40) {
      ctx.save();
      ctx.font = 'bold 17px system-ui, sans-serif';
      const w = ctx.measureText(this.shout).width + 22;
      const bx = Math.min(x + 10, 1280 - w - 12);
      const by = y - 84;
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.strokeStyle = '#7e2a1e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx, by, w, 32, 9); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 18, by + 32); ctx.lineTo(bx + 8, by + 46); ctx.lineTo(bx + 34, by + 32); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7e2a1e';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.shout, bx + 11, by + 17);
      ctx.restore();
    }
  }
}
