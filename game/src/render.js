// Emberwood — every pixel the player sees: terrain, creatures, fire
// light, night darkness, and the HUD. Reads world state, draws nothing
// it does not own.
import { VIEW_W, VIEW_H, COLORS, FIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS } from './config.js';
import { phaseAt, daylightAt } from './world.js';
import { clamp } from './random.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function camera(world) {
    const p = world.player;
    return {
      x: clamp(p.x - VIEW_W / 2, 0, Math.max(0, 1760 - VIEW_W)),
      y: clamp(p.y - VIEW_H / 2, 0, Math.max(0, 1000 - VIEW_H)),
    };
  }

  function drawGround(world, cam) {
    ctx.fillStyle = COLORS.grassA;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Soft patches so the grass is not a flat sheet.
    ctx.fillStyle = COLORS.grassB;
    for (const tuft of world.grassTufts) {
      const sx = tuft.x - cam.x;
      const sy = tuft.y - cam.y;
      if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
      ctx.fillRect(sx, sy, tuft.s, 2);
    }
    // Dirt path.
    ctx.strokeStyle = COLORS.dirt;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    world.path.forEach((pt, i) => {
      const sx = pt.x - cam.x;
      const sy = pt.y - cam.y;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
    // Pond.
    const pond = world.pond;
    ctx.fillStyle = COLORS.pondEdge;
    ctx.beginPath();
    ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx + 8, pond.ry + 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.pond;
    ctx.beginPath();
    ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx * 0.6, pond.ry * 0.55, 0, 0.4, 2.2);
    ctx.stroke();
  }

  function drawNode(world, cam, node) {
    const sx = node.x - cam.x;
    const sy = node.y - cam.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
    const s = node.size;
    if (node.kind === 'tree') {
      ctx.fillStyle = COLORS.trunk;
      ctx.fillRect(sx - 4 * s, sy - 6 * s, 8 * s, 20 * s);
      ctx.fillStyle = node.yields > 0 ? COLORS.leaf : '#4a5a33';
      ctx.beginPath();
      ctx.arc(sx, sy - 26 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.leafLight;
      ctx.beginPath();
      ctx.arc(sx - 7 * s, sy - 32 * s, 11 * s, 0, Math.PI * 2);
      ctx.fill();
      if (node.yields <= 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(sx, sy - 26 * s, 22 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (node.kind === 'rock') {
      ctx.fillStyle = COLORS.rockDark;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 20 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.rock;
      ctx.beginPath();
      ctx.ellipse(sx - 3 * s, sy - 4 * s, 15 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      if (node.yields <= 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 20 * s, 14 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = COLORS.berryBush;
      ctx.beginPath();
      ctx.arc(sx, sy - 4 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + 10 * s, sy + 2 * s, 11 * s, 0, Math.PI * 2);
      ctx.fill();
      if (node.yields > 0) {
        ctx.fillStyle = COLORS.berry;
        for (let i = 0; i < 5; i += 1) {
          const a = i * 1.35;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * 10 * s, sy - 4 * s + Math.sin(a) * 8 * s, 3.2 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Gather progress ring.
    if (world.gather && world.gather.node === node) {
      const prog = world.gather.progress;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy - 26 * s, 30, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(sx, sy - 26 * s, 30, -Math.PI / 2 + prog * Math.PI * 2, -Math.PI / 2 + Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawCampfire(world, cam) {
    const fire = world.campfire;
    if (!fire) return;
    const sx = fire.x - cam.x;
    const sy = fire.y - cam.y;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = COLORS.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 24, sy + Math.sin(a) * 9, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = COLORS.trunk;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy + 2);
    ctx.lineTo(sx + 14, sy - 6);
    ctx.moveTo(sx + 14, sy + 2);
    ctx.lineTo(sx - 14, sy - 6);
    ctx.stroke();
    if (fire.lit) {
      const flick = 1 + Math.sin(world.elapsed * 9) * 0.08 + Math.sin(world.elapsed * 23) * 0.05;
      ctx.fillStyle = COLORS.fireEdge;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 34 * flick);
      ctx.quadraticCurveTo(sx + 13, sy - 10, sx, sy + 2);
      ctx.quadraticCurveTo(sx - 13, sy - 10, sx, sy - 34 * flick);
      ctx.fill();
      ctx.fillStyle = COLORS.fireMid;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 24 * flick);
      ctx.quadraticCurveTo(sx + 8, sy - 8, sx, sy + 2);
      ctx.quadraticCurveTo(sx - 8, sy - 8, sx, sy - 24 * flick);
      ctx.fill();
      ctx.fillStyle = COLORS.fireCore;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 6, 5, 8 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDeer(world, cam, deer) {
    const sx = deer.x - cam.x;
    const sy = deer.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
    ctx.fillStyle = COLORS.deer;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    const hx = sx + Math.cos(deer.dir) * 16;
    const hy = sy + Math.sin(deer.dir) * 9 - 6;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    // Antlers.
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx - 3, hy - 6);
    ctx.lineTo(hx - 8, hy - 14);
    ctx.moveTo(hx + 3, hy - 6);
    ctx.lineTo(hx + 8, hy - 14);
    ctx.stroke();
  }

  function drawWolf(world, cam, wolf) {
    const sx = wolf.x - cam.x;
    const sy = wolf.y - cam.y;
    if (sx < -50 || sx > VIEW_W + 50 || sy < -50 || sy > VIEW_H + 50) return;
    const facingLeft = wolf.x < world.player.x;
    ctx.fillStyle = COLORS.wolf;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const hx = sx + (facingLeft ? -20 : 20);
    ctx.beginPath();
    ctx.arc(hx, sy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.fillStyle = COLORS.wolfDark;
    ctx.beginPath();
    ctx.moveTo(hx - 6, sy - 10);
    ctx.lineTo(hx - 3, sy - 18);
    ctx.lineTo(hx, sy - 10);
    ctx.moveTo(hx + 2, sy - 10);
    ctx.lineTo(hx + 5, sy - 18);
    ctx.lineTo(hx + 8, sy - 10);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = COLORS.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx + (facingLeft ? 18 : -18), sy - 2);
    ctx.quadraticCurveTo(sx + (facingLeft ? 30 : -30), sy - 8, sx + (facingLeft ? 34 : -34), sy + 2);
    ctx.stroke();
    // Eyes — big and bright so the threat reads at a glance.
    const eyeColor = wolf.state === 'flee' ? '#ffd23e' : '#ff5a3c';
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(hx + (facingLeft ? -4 : 4), sy - 6, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(world, cam) {
    const p = world.player;
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = COLORS.playerShirt;
    ctx.beginPath();
    ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = COLORS.playerSkin;
    ctx.beginPath();
    ctx.arc(sx, sy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    // Hat.
    ctx.fillStyle = COLORS.playerHat;
    ctx.beginPath();
    ctx.arc(sx, sy - 7, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(sx - 11, sy - 8, 22, 3);
    // Facing tick.
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(p.facing) * 18, sy + Math.sin(p.facing) * 18);
    ctx.stroke();
    // Torch glow marker on the player.
    if (p.torchTime > 0) {
      ctx.fillStyle = COLORS.fireCore;
      ctx.beginPath();
      ctx.arc(sx + 12, sy - 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Direction ring so the player reads at any zoom.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticles(world, cam) {
    for (const pt of world.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWeather(world, cam) {
    const phase = phaseAt(world.time);
    // Clouds drift over everything, faint.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (const cloud of world.clouds) {
      const sx = cloud.x - cam.x * 0.6;
      const sy = cloud.y - cam.y * 0.6;
      if (sx < -220 || sx > VIEW_W + 220) continue;
      ctx.beginPath();
      ctx.ellipse(sx, sy, cloud.s, cloud.s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fireflies at night.
    if (phase === 'night' || phase === 'dusk') {
      for (const fly of world.fireflies) {
        const sx = fly.x - cam.x;
        const sy = fly.y - cam.y;
        if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(fly.p * 2));
        ctx.fillStyle = `rgba(220, 255, 140, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Rain.
    if (world.raining) {
      ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 60; i += 1) {
        const rx = (i * 173 + world.elapsed * 340) % (VIEW_W + 40) - 20;
        const ry = (i * 97 + world.elapsed * 520) % (VIEW_H + 40) - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 12);
        ctx.stroke();
      }
    }
  }

  // The darkness lives on its own offscreen canvas, so punching light
  // holes in it never erases the game art underneath.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const light = lightCanvas.getContext('2d');

  function drawLighting(world, cam) {
    const daylight = daylightAt(world.time);
    const darkness = clamp(1 - daylight, 0, 1);
    if (darkness <= 0.02) return;
    light.clearRect(0, 0, VIEW_W, VIEW_H);
    light.fillStyle = `rgba(8, 12, 34, ${(darkness * 0.72).toFixed(3)})`;
    light.fillRect(0, 0, VIEW_W, VIEW_H);
    const holes = [];
    if (world.campfire && world.campfire.lit) {
      holes.push({ x: world.campfire.x - cam.x, y: world.campfire.y - cam.y, r: FIRE_LIGHT_RADIUS });
    }
    if (world.player.torchTime > 0) {
      holes.push({ x: world.player.x - cam.x, y: world.player.y - cam.y, r: TORCH_LIGHT_RADIUS });
    }
    // Poke warm holes in the dark.
    light.globalCompositeOperation = 'destination-out';
    for (const hole of holes) {
      const grad = light.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      light.fillStyle = grad;
      light.beginPath();
      light.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      light.fill();
    }
    light.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm tint inside the light, drawn on the main canvas.
    ctx.globalCompositeOperation = 'lighter';
    for (const hole of holes) {
      const grad = ctx.createRadialGradient(hole.x, hole.y, 8, hole.x, hole.y, hole.r);
      grad.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
      grad.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Moon, once the night is truly in.
    if (phaseAt(world.time) === 'night') {
      ctx.fillStyle = 'rgba(240, 240, 220, 0.9)';
      ctx.beginPath();
      ctx.arc(VIEW_W - 110, 84, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200, 200, 180, 0.8)';
      ctx.beginPath();
      ctx.arc(VIEW_W - 118, 78, 6, 0, Math.PI * 2);
      ctx.arc(VIEW_W - 102, 92, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(world) {
    const p = world.player;
    const phase = phaseAt(world.time);
    // Top-left panel: health, hunger, day and time.
    ctx.fillStyle = COLORS.hudPanel;
    roundRect(14, 12, 300, 92, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${world.day}  •  ${phase}`, 26, 34);
    bar(26, 44, 200, 12, p.health / 100, '#c94a4a');
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '13px sans-serif';
    ctx.fillText(`Health ${Math.round(p.health)}`, 232, 55);
    bar(26, 62, 200, 12, p.hunger / 100, '#d8a03c');
    ctx.fillText(`Hunger ${Math.round(p.hunger)}`, 232, 73);
    ctx.fillStyle = '#cbbd97';
    ctx.font = '12px sans-serif';
    const clock = ['dawn', 'day', 'dusk', 'night'];
    ctx.fillText(clock.map((n) => (n === phase ? `▶ ${n}` : n)).join('   '), 26, 94);

    // Top-right: inventory, two rows of two, with colour chips instead of
    // emoji (headless fonts have no colour emoji).
    const invX = VIEW_W - 384;
    ctx.fillStyle = COLORS.hudPanel;
    roundRect(invX, 12, 370, 76, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Inventory', invX + 14, 32);
    ctx.font = '14px sans-serif';
    const items = [
      ['#8a5a2e', `Wood ${world.inv.wood}`],
      ['#8d8d94', `Stone ${world.inv.stone}`],
      ['#d84a6a', `Berry ${world.inv.berry}`],
      ['#d8a03c', `Meal ${world.inv.meal}`],
    ];
    items.forEach(([color, label], i) => {
      const ix = invX + 14 + (i % 2) * 180;
      const iy = 48 + Math.floor(i / 2) * 20;
      ctx.fillStyle = color;
      ctx.fillRect(ix, iy - 11, 12, 12);
      ctx.fillStyle = COLORS.hudText;
      ctx.fillText(label, ix + 18, iy);
    });
    ctx.fillStyle = '#cbbd97';
    ctx.font = '12px sans-serif';
    ctx.fillText('E gather   1 campfire   2 torch   3 roast   Q eat', invX + 14, 82);

    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(24, 18, 10, 0.6)';
    roundRect(14, VIEW_H - 40, 430, 26, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move   •   hold E to gather   •   1 / 2 / 3 craft   •   Q eat', 24, VIEW_H - 22);

    // Toasts, bottom-center.
    ctx.textAlign = 'center';
    world.toasts.forEach((toast, i) => {
      const y = VIEW_H - 84 - i * 30;
      const w = ctx.measureText(toast.text).width + 28;
      ctx.fillStyle = 'rgba(24, 18, 10, 0.75)';
      roundRect(VIEW_W / 2 - w / 2, y - 18, w, 26, 8);
      ctx.fill();
      ctx.fillStyle = COLORS.hudText;
      ctx.font = '14px sans-serif';
      ctx.fillText(toast.text, VIEW_W / 2, y);
    });
    ctx.textAlign = 'left';
  }

  function bar(x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTitle(world) {
    ctx.fillStyle = '#1d2b18';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // A painted backdrop: layered hills and trees.
    ctx.fillStyle = '#2c4a26';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.quadraticCurveTo(320, 380, 640, 500);
    ctx.quadraticCurveTo(960, 600, 1280, 470);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
    ctx.fillStyle = '#223d1e';
    for (let i = 0; i < 14; i += 1) {
      const tx = 40 + i * 92;
      ctx.beginPath();
      ctx.moveTo(tx, 560);
      ctx.lineTo(tx + 26, 460);
      ctx.lineTo(tx + 52, 560);
      ctx.fill();
    }
    // Ember glow at the bottom.
    const glow = ctx.createRadialGradient(640, 700, 20, 640, 700, 420);
    glow.addColorStop(0, 'rgba(255, 140, 46, 0.5)');
    glow.addColorStop(1, 'rgba(255, 140, 46, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 300, VIEW_W, 420);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERWOOD', VIEW_W / 2, 210);
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillStyle = '#e8b98a';
    ctx.fillText('Survive the Long Night', VIEW_W / 2, 252);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d8cba8';
    ctx.fillText('Gather by day. Build a fire before dark. The wolves fear the light.', VIEW_W / 2, 300);
    ctx.fillText('Hold E to gather wood, stone and berries.  1 campfire · 2 torch · 3 roast · Q eat.', VIEW_W / 2, 328);
    const pulse = 0.6 + 0.4 * Math.sin(world.elapsed * 3);
    ctx.fillStyle = `rgba(255, 210, 62, ${pulse.toFixed(2)})`;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press SPACE to begin', VIEW_W / 2, 400);
    ctx.fillStyle = '#b8ab8a';
    ctx.font = '13px sans-serif';
    ctx.fillText('Survive until the dawn of day 3. A top-down survival game — offline, no downloads.', VIEW_W / 2, 660);
    ctx.textAlign = 'left';
  }

  function drawGameOver(world) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = world.won ? '#ffd23e' : '#e86a5a';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(world.won ? 'You Survived!' : 'The Night Took You', VIEW_W / 2, 320);
    ctx.fillStyle = '#f2e6c8';
    ctx.font = '18px sans-serif';
    const nights = world.stats.nights;
    ctx.fillText(
      world.won
        ? `Three dawns in Emberwood. Gathered ${world.stats.gathered}, crafted ${world.stats.crafted}, ate ${world.stats.eaten}.`
        : `You lasted ${nights} night${nights === 1 ? '' : 's'} in Emberwood. Gathered ${world.stats.gathered}, crafted ${world.stats.crafted}.`,
      VIEW_W / 2,
      370,
    );
    ctx.fillText('Press R to try again', VIEW_W / 2, 420);
    ctx.textAlign = 'left';
  }

  return {
    draw(world) {
      if (!world.started) {
        drawTitle(world);
        return;
      }
      const cam = camera(world);
      drawGround(world, cam);
      const sorted = [...world.nodes].sort((a, b) => a.y - b.y);
      for (const node of sorted) drawNode(world, cam, node);
      drawCampfire(world, cam);
      for (const deer of world.deer) drawDeer(world, cam, deer);
      for (const wolf of world.wolves) drawWolf(world, cam, wolf);
      drawPlayer(world, cam);
      drawParticles(world, cam);
      drawWeather(world, cam);
      drawLighting(world, cam);
      drawHud(world);
      if (world.over) drawGameOver(world);
    },
  };
}
