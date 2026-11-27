// Parallax scenery: sky, sun, clouds, distant silhouettes and the ground per stage.
import { VIEW_W, VIEW_H, GROUND_Y } from './config.js';

export class Scenery {
  constructor() {
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: Math.random() * VIEW_W, y: 60 + Math.random() * 150, s: 0.6 + Math.random() * 0.9, v: 8 + Math.random() * 14 });
    }
    this.birds = [];
    for (let i = 0; i < 4; i++) this.birds.push({ x: Math.random() * VIEW_W, y: 90 + Math.random() * 120, p: Math.random() * 6 });
  }

  draw(ctx, stage, distPx, dt) {
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, stage.skyTop);
    sky.addColorStop(0.55, stage.skyMid);
    sky.addColorStop(1, stage.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 2);

    // sun / moon
    if (stage.id === 'kitchen') {
      ctx.fillStyle = '#f3e6c8';
      ctx.beginPath(); ctx.arc(1080, 110, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0cfa5';
      ctx.beginPath(); ctx.arc(1064, 100, 9, 0, Math.PI * 2); ctx.arc(1096, 122, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(1060, 110, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,243,196,0.35)';
      ctx.beginPath(); ctx.arc(1060, 110, 74, 0, Math.PI * 2); ctx.fill();
    }

    // clouds drift
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      c.x -= c.v * dt;
      if (c.x < -140) { c.x = VIEW_W + 60; c.y = 50 + Math.random() * 160; }
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 36 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // distant silhouettes, parallax 0.25x
    const far = -(distPx * 0.25 % 640);
    ctx.fillStyle = stage.id === 'kitchen' ? 'rgba(40,20,28,0.55)' : 'rgba(90,50,20,0.35)';
    for (let i = 0; i < 3; i++) {
      const bx = far + i * 640;
      ctx.beginPath();
      ctx.moveTo(bx, GROUND_Y);
      ctx.lineTo(bx + 120, GROUND_Y - 130);
      ctx.lineTo(bx + 240, GROUND_Y);
      ctx.closePath(); ctx.fill();
    }
    if (stage.id === 'farmyard') {
      // a red barn on the horizon
      const bx = far + 420;
      ctx.fillStyle = 'rgba(150,50,30,0.5)';
      ctx.fillRect(bx, GROUND_Y - 110, 150, 110);
      ctx.beginPath(); ctx.moveTo(bx - 10, GROUND_Y - 108); ctx.lineTo(bx + 75, GROUND_Y - 160); ctx.lineTo(bx + 160, GROUND_Y - 108); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(bx + 60, GROUND_Y - 60, 30, 60);
    }
    if (stage.id === 'barn') {
      // barn beams and hanging hay
      ctx.fillStyle = 'rgba(40,24,12,0.5)';
      for (let i = 0; i < 4; i++) ctx.fillRect(i * 340 + (far % 340), 0, 26, GROUND_Y);
      ctx.fillStyle = 'rgba(201,162,39,0.4)';
      for (let i = 0; i < 5; i++) {
        const hx = (i * 260 - distPx * 0.4) % (VIEW_W + 200) - 100;
        ctx.beginPath(); ctx.ellipse(hx, 120, 60, 26, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (stage.id === 'kitchen') {
      // kitchen window with night outside + hanging pans
      ctx.fillStyle = 'rgba(20,12,18,0.6)';
      ctx.fillRect(80, 90, 260, 190);
      ctx.fillStyle = '#1c2a44';
      ctx.fillRect(96, 106, 228, 158);
      ctx.fillStyle = '#f3e6c8';
      ctx.beginPath(); ctx.arc(280, 150, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,18,0.8)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(210, 106); ctx.lineTo(210, 264); ctx.moveTo(96, 185); ctx.lineTo(324, 185); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,90,70,0.7)'; ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const px = 480 + i * 130;
        ctx.beginPath(); ctx.arc(px, 150, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, 116); ctx.lineTo(px, 96); ctx.stroke();
      }
    }

    // birds (farmyard only)
    if (stage.id === 'farmyard') {
      ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 3;
      for (const b of this.birds) {
        b.x -= 26 * dt;
        if (b.x < -40) { b.x = VIEW_W + 40; b.y = 80 + Math.random() * 140; }
        b.p += dt * 6;
        const flap = Math.sin(b.p) * 6;
        ctx.beginPath();
        ctx.moveTo(b.x - 12, b.y + flap); ctx.quadraticCurveTo(b.x, b.y - 4, b.x + 12, b.y + flap);
        ctx.stroke();
      }
    }

    // mid-ground strip, parallax 0.5x: fence posts / grass tufts
    const mid = -(distPx * 0.5 % 180);
    ctx.fillStyle = stage.grass;
    for (let i = 0; i < 9; i++) {
      const tx = mid + i * 180;
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y); ctx.lineTo(tx + 8, GROUND_Y - 22); ctx.lineTo(tx + 16, GROUND_Y); ctx.closePath(); ctx.fill();
    }

    // ground
    const g = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    g.addColorStop(0, stage.groundTop);
    g.addColorStop(0.12, stage.ground);
    g.addColorStop(1, '#2b1a10');
    ctx.fillStyle = g;
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.fillStyle = stage.groundTop;
    ctx.fillRect(0, GROUND_Y, VIEW_W, 6);
    // scrolling ground texture: stones / boards
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const gt = -(distPx % 120);
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(gt + i * 120, GROUND_Y + 26, 46, 5);
      ctx.fillRect(gt + i * 120 + 60, GROUND_Y + 58, 30, 4);
    }
  }
}
