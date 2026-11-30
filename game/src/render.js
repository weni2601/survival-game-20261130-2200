// Drawing only: the world's state and the current screen in, pixels out. The camera shows a
// 1280x720 window of the 1760x1000 world and follows the player. Daylight, dusk and night are
// painted as light: a dark overlay whose holes are the campfires' and the torch's warm glow.
// The HUD is drawn in the same art as the world: wooden panels, hand-cut bars, leaf icons.

import { CRAFT, DAY, FONT, PALETTE, PLAYER, VIEW, WOLF, WORLD } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE, PHASE_DAWN, PHASE_DAY, PHASE_DUSK, PHASE_NIGHT } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD = { top: 14, barW: 210, barH: 18 };

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawGround(state) {
    // Grass, with dry patches that repeat wherever the camera looks.
    context.fillStyle = PALETTE.grassDay;
    context.fillRect(0, 0, WORLD.width, WORLD.height);
    for (let gx = 0; gx < WORLD.width; gx += 64) {
      for (let gy = 0; gy < WORLD.height; gy += 64) {
        const h = hash2(gx, gy);
        if (h > 0.8) {
          context.fillStyle = PALETTE.grassDry;
          context.globalAlpha = 0.28;
          context.beginPath();
          context.ellipse(gx + 32, gy + 32, 30, 18, 0, 0, Math.PI * 2);
          context.fill();
          context.globalAlpha = 1;
        } else if (h < 0.05) {
          context.fillStyle = '#527a3f';
          context.globalAlpha = 0.4;
          context.beginPath();
          context.arc(gx + 32, gy + 32, 12, 0, Math.PI * 2);
          context.fill();
          context.globalAlpha = 1;
        }
      }
    }
    // A worn dirt path from the clearing to the pond.
    context.strokeStyle = PALETTE.dirt;
    context.lineWidth = 34;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(WORLD.width / 2, WORLD.height / 2 + 60);
    context.quadraticCurveTo(WORLD.width - 500, WORLD.height - 260, state.pond.x + 60, state.pond.y + state.pond.h - 30);
    context.stroke();
    context.strokeStyle = PALETTE.dirtDark;
    context.lineWidth = 26;
    context.beginPath();
    context.moveTo(WORLD.width / 2, WORLD.height / 2 + 60);
    context.quadraticCurveTo(WORLD.width - 500, WORLD.height - 260, state.pond.x + 60, state.pond.y + state.pond.h - 30);
    context.stroke();

    // The pond: deep water, a pale shore, a slow shimmer.
    const pond = state.pond;
    ellipse(pond.x + pond.w / 2, pond.y + pond.h / 2, pond.w / 2 + 8, pond.h / 2 + 8, '#c9b489');
    ellipse(pond.x + pond.w / 2, pond.y + pond.h / 2, pond.w / 2, pond.h / 2, PALETTE.water);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const yy = pond.y + 40 + i * 52;
      const wob = Math.sin(state.elapsed * 0.9 + i * 2.1) * 8;
      context.beginPath();
      context.ellipse(pond.x + pond.w / 2 + wob, yy, 70 - i * 14, 7, 0, 0, Math.PI * 2);
      context.stroke();
    }

    for (const f of state.flowers) {
      circle(f.x, f.y, 3, f.color);
      circle(f.x + 4, f.y + 2, 2, f.color);
    }
  }

  function drawTree(t, time) {
    const sway = Math.sin(time * 0.8 + t.sway) * 2;
    if (t.kind === 'pine') {
      context.fillStyle = PALETTE.oakTrunk;
      context.fillRect(t.x - 4, t.y - 6, 8, 16);
      context.fillStyle = PALETTE.pineDark;
      context.beginPath();
      context.moveTo(t.x - 22 + sway, t.y - 2);
      context.lineTo(t.x + sway, t.y - 52);
      context.lineTo(t.x + 22 + sway, t.y - 2);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.pine;
      context.beginPath();
      context.moveTo(t.x - 17 + sway, t.y - 18);
      context.lineTo(t.x + sway, t.y - 62);
      context.lineTo(t.x + 17 + sway, t.y - 18);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = PALETTE.oakTrunk;
      context.fillRect(t.x - 5, t.y - 14, 10, 24);
      circle(t.x + sway, t.y - 26, 24, PALETTE.oak);
      circle(t.x - 14 + sway, t.y - 14, 15, PALETTE.oak);
      circle(t.x + 14 + sway, t.y - 14, 15, PALETTE.oak);
      circle(t.x + sway, t.y - 34, 12, '#5d8a44');
    }
    if (!t.alive) {
      context.fillStyle = PALETTE.oakTrunk;
      context.beginPath();
      context.ellipse(t.x, t.y + 4, 12, 6, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#a9805a';
      context.beginPath();
      context.ellipse(t.x, t.y + 2, 8, 4, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawRock(r) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(r.x - 18, r.y + 8);
    context.lineTo(r.x - 12, r.y - 12);
    context.lineTo(r.x + 10, r.y - 16);
    context.lineTo(r.x + 20, r.y + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(r.x - 14, r.y + 6);
    context.lineTo(r.x - 9, r.y - 9);
    context.lineTo(r.x + 8, r.y - 12);
    context.lineTo(r.x + 15, r.y + 4);
    context.closePath();
    context.fill();
    if (!r.alive) {
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.ellipse(r.x, r.y + 6, 12, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBush(b) {
    circle(b.x - 10, b.y, 12, PALETTE.bush);
    circle(b.x + 10, b.y, 12, PALETTE.bush);
    circle(b.x, b.y - 8, 14, '#4a7a35');
    if (b.berries > 0) {
      for (let i = 0; i < b.berries; i += 1) {
        circle(b.x - 10 + i * 10, b.y - 4 - (i % 2) * 8, 4, PALETTE.berry);
      }
    }
  }

  function drawCampfire(f, time, light) {
    // Stone ring and logs.
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 12, 5, PALETTE.rockDark);
    }
    context.strokeStyle = '#5a3a22';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(f.x - 12, f.y + 4);
    context.lineTo(f.x + 12, f.y - 4);
    context.moveTo(f.x + 12, f.y + 4);
    context.lineTo(f.x - 12, f.y - 4);
    context.stroke();
    // The flame: three licks that never repeat the same shape.
    const fl = 1 + Math.sin(time * 9 + f.flicker) * 0.14 + Math.sin(time * 23 + f.flicker * 2) * 0.08;
    const glowR = CRAFT.campfire.lightRadius * (0.9 + 0.1 * Math.sin(time * 5 + f.flicker));
    const g = context.createRadialGradient(f.x, f.y - 8, 4, f.x, f.y - 8, glowR);
    g.addColorStop(0, 'rgba(255, 190, 80, 0.34)');
    g.addColorStop(0.45, 'rgba(255, 120, 40, 0.12)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    context.fillStyle = g;
    context.beginPath();
    context.arc(f.x, f.y - 8, glowR, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(f.x - 13, f.y + 2);
    context.quadraticCurveTo(f.x - 10, f.y - 26 * fl, f.x, f.y - 34 * fl);
    context.quadraticCurveTo(f.x + 10, f.y - 26 * fl, f.x + 13, f.y + 2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(f.x - 8, f.y + 2);
    context.quadraticCurveTo(f.x - 6, f.y - 18 * fl, f.x, f.y - 24 * fl);
    context.quadraticCurveTo(f.x + 6, f.y - 18 * fl, f.x + 8, f.y + 2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(f.x, f.y - 2, 5, 9 * fl, 0, 0, Math.PI * 2);
    context.fill();
    void light;
  }

  function drawPlayer(p, time) {
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return;
    const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
    // A soft ring marks the player, so the eye finds the character at a glance.
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 22, 8, 0, 0, Math.PI * 2);
    context.stroke();
    // Shadow.
    ellipse(p.x, p.y + 12, 16, 6, 'rgba(0,0,0,0.3)');
    // Body: a forager's green cloak, drawn larger than life so the character reads.
    context.fillStyle = '#3f6b3a';
    context.beginPath();
    context.ellipse(p.x, p.y + bob * 0.3, 16, 18, 0, 0, Math.PI * 2);
    context.fill();
    // Hood and face, turned where the player faces.
    const fx = Math.cos(p.facing) * 6;
    const fy = Math.sin(p.facing) * 6;
    circle(p.x + fx, p.y - 10 + bob * 0.3, 12, PALETTE.playerHood);
    circle(p.x + fx * 1.4, p.y - 10 + bob * 0.3, 8, '#e8c39a');
    // Satchel.
    context.fillStyle = '#6b4a2f';
    context.fillRect(p.x - 20, p.y - 2 + bob * 0.3, 8, 11);
    // The hatchet, swinging.
    if (p.swingTimer > 0) {
      const prog = 1 - p.swingTimer / PLAYER.swingCooldown;
      const ang = p.swingAngle - 1.1 + prog * 2.2;
      const hx = p.x + Math.cos(ang) * 24;
      const hy = p.y + Math.sin(ang) * 24;
      context.strokeStyle = 'rgba(255,255,255,0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, 30, p.swingAngle - 1.1, ang);
      context.stroke();
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x + Math.cos(ang) * 10, p.y + Math.sin(ang) * 10);
      context.lineTo(hx, hy);
      context.stroke();
      context.fillStyle = '#cfd6dd';
      context.beginPath();
      context.arc(hx, hy, 6, 0, Math.PI * 2);
      context.fill();
    } else {
      const hx = p.x + Math.cos(p.facing) * 16;
      const hy = p.y + Math.sin(p.facing) * 16;
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(hx, hy);
      context.stroke();
    }
  }

  function drawWolf(w, time) {
    const ang = w.angle || 0;
    const run = w.state === 'chase' ? Math.sin(time * 14) * 3 : Math.sin(time * 3 + w.seed) * 1.5;
    ellipse(w.x, w.y + 10, 20, 7, 'rgba(0,0,0,0.3)');
    context.save();
    context.translate(w.x, w.y + run * 0.2);
    context.rotate(ang);
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
    context.fill();
    // Head, ears, tail.
    context.beginPath();
    context.ellipse(24, 0, 13, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(16, -8);
    context.lineTo(20, -18);
    context.lineTo(25, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-24, -5);
    context.lineTo(-38, -12 + run);
    context.lineTo(-33, 2);
    context.closePath();
    context.fill();
    context.restore();
    // Eyes that catch the dark.
    const ex = w.x + Math.cos(ang) * 29;
    const ey = w.y + Math.sin(ang) * 29;
    circle(ex - 4, ey - 4, 3, PALETTE.wolfEye);
    circle(ex + 4, ey - 4, 3, PALETTE.wolfEye);
    if (w.hp < WOLF.hp) {
      context.fillStyle = '#3c4048';
      context.fillRect(w.x - 16, w.y - 30, 32, 4);
      context.fillStyle = PALETTE.wolfEye;
      context.fillRect(w.x - 16, w.y - 30, 32 * (w.hp / WOLF.hp), 4);
    }
  }

  function drawDeer(d) {
    const bob = Math.sin(d.bob) * 1.5;
    ellipse(d.x, d.y + 10, 16, 6, 'rgba(0,0,0,0.25)');
    context.fillStyle = PALETTE.deer;
    context.beginPath();
    context.ellipse(d.x, d.y + bob * 0.3, 18, 11, 0, 0, Math.PI * 2);
    context.fill();
    const hx = d.x + Math.cos(d.angle) * 18;
    const hy = d.y + Math.sin(d.angle) * 18 + bob * 0.3;
    circle(hx, hy - 4, 8, PALETTE.deer);
    context.strokeStyle = '#6b4a2f';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(hx - 3, hy - 9);
    context.lineTo(hx - 6, hy - 16);
    context.moveTo(hx + 3, hy - 9);
    context.lineTo(hx + 6, hy - 16);
    context.stroke();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      if (!pt.active) continue;
      context.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      context.fillStyle = pt.color;
      context.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    context.globalAlpha = 1;
  }

  function drawWeather(state, cam) {
    // Clouds drift over the world in daylight.
    context.fillStyle = 'rgba(255,255,255,0.5)';
    for (const c of state.clouds) {
      context.beginPath();
      context.ellipse(c.x, c.y, c.size, c.size * 0.32, 0, 0, Math.PI * 2);
      context.ellipse(c.x + c.size * 0.5, c.y + 8, c.size * 0.6, c.size * 0.26, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Fireflies at night.
    if (state.phase === PHASE_NIGHT || state.phase === PHASE_DUSK) {
      for (const f of state.fireflies) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(f.phase * 2));
        context.globalAlpha = a;
        circle(f.x, f.y, 2.5, '#ffe98a');
      }
      context.globalAlpha = 1;
    }
    // Rain.
    if (state.raining) {
      context.strokeStyle = 'rgba(180, 200, 230, 0.5)';
      context.lineWidth = 2;
      context.beginPath();
      for (const d of state.rainDrops) {
        context.moveTo(d.x, d.y);
        context.lineTo(d.x - d.len * 0.18, d.y + d.len);
      }
      context.stroke();
    }
    void cam;
  }

  function drawSky(state) {
    // Sun and moon ride the same arc over the world.
    const t = state.dayTime / DAY.length;
    const ang = Math.PI * (1 - t);
    if (state.phase === PHASE_NIGHT) {
      circle(WORLD.width / 2 + 420, 110, 34, '#f2ead8');
      circle(WORLD.width / 2 + 408, 102, 30, 'rgba(13,15,20,0.25)');
      context.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = hash2(i, 7) * WORLD.width;
        const sy = hash2(i, 13) * 320;
        circle(sx, sy, 1.5, '#ffffff');
      }
    } else {
      const sunY = 120 - Math.sin(ang) * 60;
      const sunX = WORLD.width / 2 + Math.cos(ang) * 620;
      const g = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
      g.addColorStop(0, 'rgba(255, 220, 120, 0.9)');
      g.addColorStop(1, 'rgba(255, 220, 120, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(sunX, sunY, 90, 0, Math.PI * 2);
      context.fill();
      circle(sunX, sunY, 30, '#ffd23f');
    }
  }

  function drawNight(state, light) {
    // Darkness falls as one sheet; the fires and the torch burn holes of warm light in it.
    const dark = Math.max(0, (0.75 - light) / 0.75);
    if (dark <= 0.01) return;
    context.fillStyle = `rgba(7, 10, 28, ${0.72 * dark})`;
    context.fillRect(0, 0, WORLD.width, WORLD.height);
    context.globalCompositeOperation = 'lighter';
    for (const f of state.campfires) {
      const r = CRAFT.campfire.lightRadius * (state.raining ? 0.8 : 1);
      const g = context.createRadialGradient(f.x, f.y - 8, 10, f.x, f.y - 8, r);
      g.addColorStop(0, 'rgba(255, 170, 70, 0.5)');
      g.addColorStop(0.5, 'rgba(255, 120, 40, 0.18)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(f.x, f.y - 8, r, 0, Math.PI * 2);
      context.fill();
    }
    if (state.player.torchLit) {
      const p = state.player;
      const g = context.createRadialGradient(p.x, p.y, 6, p.x, p.y, CRAFT.torch.lightRadius);
      g.addColorStop(0, 'rgba(255, 190, 90, 0.42)');
      g.addColorStop(1, 'rgba(255, 190, 90, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(p.x, p.y, CRAFT.torch.lightRadius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
  }

  function drawHud(state, screen) {
    const inv = state.inventory;
    // Top-left: day and the sun/moon dial.
    context.fillStyle = PALETTE.hudPanel;
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2;
    roundRect(14, HUD.top, 250, 64, 10);
    context.fill();
    context.stroke();
    const phaseName = state.phase === PHASE_DAY ? 'Day' : state.phase === PHASE_NIGHT ? 'Night' : state.phase === PHASE_DAWN ? 'Dawn' : 'Dusk';
    text(`Day ${state.day} — ${phaseName}`, 28, HUD.top + 26, 24, PALETTE.text, 'left');
    // The dial: a small arc with a sun or moon riding it.
    const dialX = 196;
    const dialY = HUD.top + 40;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(dialX, dialY + 6, 26, Math.PI, 0);
    context.stroke();
    const t = state.dayTime / DAY.length;
    const mx = dialX + Math.cos(Math.PI * (1 - t)) * 26;
    const my = dialY + 6 - Math.sin(Math.PI * t) * 26;
    circle(mx, my, state.phase === PHASE_NIGHT ? 7 : 8, state.phase === PHASE_NIGHT ? '#f2ead8' : '#ffd23f');

    // Top-right: health and hunger.
    const panelX = VIEW.width - 14 - 366;
    context.fillStyle = PALETTE.hudPanel;
    context.strokeStyle = PALETTE.hudBorder;
    roundRect(panelX, HUD.top, 366, 64, 10);
    context.fill();
    context.stroke();
    bar(panelX + 36, HUD.top + 12, 300, HUD.barH, state.player.health / PLAYER.maxHealth, PALETTE.health, 'heart', `${Math.ceil(state.player.health)}`);
    bar(panelX + 36, HUD.top + 38, 300, HUD.barH, state.player.hunger / PLAYER.maxHunger, PALETTE.hunger, 'food', `${Math.ceil(state.player.hunger)}`);

    // Bottom: inventory slots with craft hints.
    const slots = [
      { label: 'Wood', count: inv.wood, icon: 'wood', hint: '' },
      { label: 'Stone', count: inv.stone, icon: 'stone', hint: '' },
      { label: 'Berries', count: inv.berries, icon: 'berry', hint: 'Q eat' },
      { label: 'Meals', count: inv.meals, icon: 'meal', hint: 'Q eat' },
      { label: 'Torch', count: state.player.torchLit ? 1 : 0, icon: 'torch', hint: '2 craft' },
    ];
    const slotW = 92;
    const slotH = 62;
    const totalW = slots.length * slotW + (slots.length - 1) * 10;
    const sx = (VIEW.width - totalW) / 2;
    const sy = VIEW.height - slotH - 14;
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      const x = sx + i * (slotW + 10);
      context.fillStyle = PALETTE.hudPanel;
      context.strokeStyle = PALETTE.hudBorder;
      roundRect(x, sy, slotW, slotH, 10);
      context.fill();
      context.stroke();
      drawIcon(s.icon, x + 18, sy + 26);
      text(String(s.count), x + 38, sy + 34, 26, PALETTE.text, 'left');
      text(s.label, x + slotW / 2, sy + 54, 15, PALETTE.muted, 'center');
    }
    // Craft hints, one line under the slots.
    text('1 Campfire  (5 wood + 3 stone)      2 Torch  (2 wood)      3 Roast berries  (3 berries, at a fire)', VIEW.width / 2, sy - 10, 17, PALETTE.muted, 'center');

    // Toasts, above the inventory.
    let ty = sy - 44;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const toast = state.toasts[i];
      context.globalAlpha = Math.min(1, toast.ttl);
      text(toast.text, VIEW.width / 2, ty, 19, PALETTE.text, 'center');
      context.globalAlpha = 1;
      ty -= 26;
    }

    // The gather ring: progress over the thing being worked (world coords, so it
    // follows the camera like everything else on the field).
    const p = state.player;
    if (p.gatherTarget) {
      const target = p.gatherTarget;
      const frac = p.gatherProgress / PLAYER.chopTime;
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(target.x - state.camera.x, target.y - 34 - state.camera.y, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      context.stroke();
    }
    void screen;
  }

  function bar(x, y, w, h, frac, color, icon, value) {
    if (icon === 'heart') {
      context.fillStyle = PALETTE.health;
      context.beginPath();
      const hx = x - 18;
      const hy = y + h / 2;
      context.moveTo(hx, hy + 6);
      context.bezierCurveTo(hx - 10, hy - 4, hx - 4, hy - 10, hx, hy - 4);
      context.bezierCurveTo(hx + 4, hy - 10, hx + 10, hy - 4, hx, hy + 6);
      context.fill();
    } else {
      context.fillStyle = PALETTE.berry;
      circle(x - 20, y + h / 2 - 2, 5, PALETTE.berry);
      circle(x - 12, y + h / 2 + 2, 5, PALETTE.berry);
      context.fillStyle = '#3f7038';
      context.fillRect(x - 17, y + h / 2 - 9, 3, 5);
    }
    context.fillStyle = '#222936';
    roundRect(x, y, w, h, 6);
    context.fill();
    context.fillStyle = color;
    if (frac > 0) {
      roundRect(x, y, Math.max(8, w * frac), h, 6);
      context.fill();
    }
    text(value, x + w - 6, y + h - 3, 15, '#ffffff', 'right');
  }

  function drawIcon(kind, x, y) {
    if (kind === 'wood') {
      context.fillStyle = '#8a6b4a';
      context.fillRect(x - 9, y - 4, 18, 8);
      context.fillStyle = '#a9805a';
      context.beginPath();
      context.arc(x + 9, y, 4, 0, Math.PI * 2);
      context.fill();
    } else if (kind === 'stone') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 9, y + 5);
      context.lineTo(x - 5, y - 7);
      context.lineTo(x + 7, y - 7);
      context.lineTo(x + 10, y + 5);
      context.closePath();
      context.fill();
    } else if (kind === 'berry') {
      circle(x - 4, y + 2, 5, PALETTE.berry);
      circle(x + 5, y - 2, 5, PALETTE.berry);
      circle(x + 1, y - 7, 3, '#3f7038');
    } else if (kind === 'meal') {
      context.fillStyle = '#c94f6d';
      context.beginPath();
      context.ellipse(x, y, 10, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd23f';
      circle(x - 3, y - 2, 2, '#ffd23f');
      circle(x + 3, y - 2, 2, '#ffd23f');
    } else if (kind === 'torch') {
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x, y + 8);
      context.lineTo(x, y - 4);
      context.stroke();
      circle(x, y - 8, 6, '#ffb347');
    }
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 30;
    const height = 190 + lines.length * lineH;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(13, 16, 22, 0.82)';
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.stroke();
    text(title, VIEW.width / 2, y + 72, 46, accent ?? PALETTE.gold, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 118 + i * lineH, 20, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 36, 22, PALETTE.text, 'center');
  }

  /** Paint one frame: the world through the camera, then the HUD or a panel for the screen. */
  function draw(state, screen, best, helpers) {
    const light = helpers.lightLevel();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const cam = state.camera;
    context.setTransform(view.scale, 0, 0, view.scale, view.x - cam.x * view.scale, view.y - cam.y * view.scale);
    drawSky(state);
    drawGround(state);
    // Draw the world back to front: pond-side things, then deer, trees, rocks, bushes, fires,
    // wolves and the player sorted by height so near things overlap far ones.
    const drawables = [];
    for (const t of state.trees) drawables.push({ y: t.y, fn: () => drawTree(t, state.elapsed) });
    for (const r of state.rocks) drawables.push({ y: r.y, fn: () => drawRock(r) });
    for (const b of state.bushes) drawables.push({ y: b.y, fn: () => drawBush(b) });
    for (const d of state.deer) drawables.push({ y: d.y, fn: () => drawDeer(d) });
    for (const f of state.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(f, state.elapsed, light) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(w, state.elapsed) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, state.elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawWeather(state, cam);
    drawNight(state, light);
    // Dusk tints the whole world warm for a few seconds.
    if (state.phase === PHASE_DUSK) {
      context.fillStyle = 'rgba(120, 50, 30, 0.10)';
      context.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
    }
    if (state.phase === PHASE_DAWN) {
      context.fillStyle = 'rgba(255, 190, 110, 0.08)';
      context.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
    }

    // HUD and panels live in screen space.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Gather wood, stone and berries. Build a campfire before dark.',
        'Move with WASD / arrows · gather with E',
        'Swing the hatchet with Space / click',
        '1 campfire · 2 torch · 3 roast berries · Q eat · P pause',
        '',
        best > 0 ? `Best run: survived ${best} ${best === 1 ? 'night' : 'nights'}` : 'The wolves come out at night. The fire keeps them back.',
      ];
      drawPanel('EMBERWOOD', lines, 'Press Space or click to begin', PALETTE.gold);
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wood will wait. The wolves will wait too.'], 'Press P to keep playing');
    } else if (screen === SCREEN_OVER) {
      const nights = Math.max(0, state.day - 1);
      const lines = [
        `You survived ${nights} ${nights === 1 ? 'night' : 'nights'} in Emberwood.`,
        `Gathered ${state.stats.gathered} resources · drove off ${state.stats.wolvesDrivenOff} wolves · cooked ${state.stats.mealsCooked} meals`,
        best > 0 ? `Best run: ${best} ${best === 1 ? 'night' : 'nights'}` : '',
      ];
      drawPanel('The night takes you', lines, 'Press Space or click to try again', PALETTE.health);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
