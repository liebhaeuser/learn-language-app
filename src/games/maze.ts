/* Kugel-Labyrinth: Handy kippen (Bewegungssensor) und die Kugel zur richtigen Übersetzung rollen.
   Ohne Sensor: Pfeiltasten oder mit dem Finger ziehen. */
import type { Item } from '../state';
import { rnd, shuffle } from '../lib/text';
import { hudMiss, keepAwake, makeStage, pick, reducedMotion, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

const LEVELS = 5;
type Cell = { n: boolean; e: boolean; s: boolean; w: boolean; seen?: boolean };

function makeMaze(cols: number, rows: number): Cell[][] {
  const g: Cell[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ n: true, e: true, s: true, w: true })));
  const stack: [number, number][] = [[0, rows - 1]]; g[rows - 1][0].seen = true;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const nb = ([[0, -1, 'n', 's'], [1, 0, 'e', 'w'], [0, 1, 's', 'n'], [-1, 0, 'w', 'e']] as [number, number, keyof Cell, keyof Cell][])
      .filter(([dc, dr]) => g[r + dr]?.[c + dc] && !g[r + dr][c + dc].seen);
    if (!nb.length) { stack.pop(); continue; }
    const [dc, dr, a, b] = nb[rnd(nb.length)];
    (g[r][c][a] as boolean) = false; (g[r + dr][c + dc][b] as boolean) = false; g[r + dr][c + dc].seen = true;
    stack.push([c + dc, r + dr]);
  }
  return g;
}
function distances(g: Cell[][], sc: number, sr: number) {
  const rows = g.length, cols = g[0].length, d = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const q: [number, number][] = [[sc, sr]]; d[sr][sc] = 0;
  while (q.length) {
    const [c, r] = q.shift()!; const cell = g[r][c];
    const go = (ok: boolean, nc: number, nr: number) => { if (ok && d[nr][nc] < 0) { d[nr][nc] = d[r][c] + 1; q.push([nc, nr]); } };
    go(!cell.n, c, r - 1); go(!cell.e, c + 1, r); go(!cell.s, c, r + 1); go(!cell.w, c - 1, r);
  }
  return d;
}

/* Pick goal cells only in dead ends. The maze is a tree (exactly one path between two cells),
   so a dead end never lies on the way to another cell: the ball can always reach the right
   answer without rolling over a wrong one. Prefer far-away, well-spread dead ends. */
function pickGoals(g: Cell[][], n: number): [number, number][] {
  const rows = g.length, cols = g[0].length, d = distances(g, 0, rows - 1), ends: [number, number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cell = g[r][c], open = +!cell.n + +!cell.e + +!cell.s + +!cell.w;
    if (open === 1 && !(c === 0 && r === rows - 1)) ends.push([c, r, d[r][c]]);
  }
  ends.sort((a, b) => b[2] - a[2]);
  for (const [gap, minDist] of [[3, 3], [2, 3], [1, 1]]) {
    const picks: [number, number][] = [];
    for (const [c, r, dist] of ends) {
      if (dist < minDist) continue; // not right next to the start
      if (picks.every(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r) >= gap)) picks.push([c, r]);
      if (picks.length === n) return picks;
    }
  }
  return [];
}
function mazeWithGoals(cols: number, rows: number, n: number) {
  for (let i = 0; ; i++) {
    const g = makeMaze(cols, rows), picks = pickGoals(g, n);
    if (picks.length === n || i > 200) return { g, picks };
  }
}

export function runMaze(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el);
  st.cam.position.set(0, -2.2, 10); st.cam.lookAt(0, 0, 0);
  const levels = shuffle(ctx.words).slice(0, LEVELS);
  const board = new T.Group(); st.scene.add(board);
  const wallMat = new T.MeshStandardMaterial({ color: 0x4353ff, roughness: 0.6 }), floorMat = new T.MeshStandardMaterial({ color: 0xf4f5ff, roughness: 0.9 });
  const ballMat = new T.MeshStandardMaterial({ color: 0xff5a4e, roughness: 0.25, metalness: 0.2 });
  let walls: { x0: number; y0: number; x1: number; y1: number }[] = [];
  let goals: { x: number; y: number; it: Item; ok: boolean; ring: import('three').Mesh; lb: import('three').Mesh; back: { x: number; y: number }; off?: boolean }[] = [];
  let ball: import('three').Mesh | null = null, cs = 1, br = 0.2, startPos = { x: 0, y: 0 };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 }, tilt = { x: 0, y: 0 }, sm = { x: 0, y: 0 }, keys = { x: 0, y: 0 };
  let level = -1, mistakes = 0, levelMist = 0, pts = 0, done = false, running = false, raf = 0, last = performance.now(), cooldown = 0;
  const log: { a: string; b: string; say: string }[] = [];
  const still = reducedMotion();
  let wake: () => void = () => {};
  ctx.hud.innerHTML = '<div>Rolle zu: <b class="zW"></b></div><div>Level <span class="zL">1</span> / ' + levels.length + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;

  function build() {
    while (board.children.length) { const o = board.children[0] as import('three').Mesh; board.remove(o); if (o.geometry) o.geometry.dispose(); const mm = o.material as import('three').MeshBasicMaterial; const mt = mm as import('three').Material; if (mm && mt !== wallMat && mt !== floorMat && mt !== ballMat) { mm.map?.dispose(); mm.dispose(); } }
    walls = []; goals = []; lastSize = { w: st.vw, h: st.vh };
    const portrait = st.vw < st.vh, cols = portrait ? 5 : 7, rows = portrait ? 7 : 5;
    cs = Math.min((st.vw - 0.6) / cols, (st.vh - 2.2) / rows); br = cs * 0.2;
    const { g, picks } = mazeWithGoals(cols, rows, 3), W = cols * cs, H = rows * cs, t = cs * 0.12, oy = -0.4;
    const cx = (c: number) => (c - (cols - 1) / 2) * cs, cy = (r: number) => ((rows - 1) / 2 - r) * cs + oy;
    const floor = new T.Mesh(new T.BoxGeometry(W + t, H + t, 0.2), floorMat); floor.position.set(0, oy, -0.1); board.add(floor);
    const addWall = (x0: number, y0: number, x1: number, y1: number) => {
      walls.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) });
      const m = new T.Mesh(new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), cs * 0.45), wallMat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, cs * 0.22); board.add(m);
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const L = cx(c) - cs / 2, R = cx(c) + cs / 2, Tp = cy(r) + cs / 2, B = cy(r) - cs / 2, cell = g[r][c];
      if (cell.n) addWall(L - t / 2, Tp - t / 2, R + t / 2, Tp + t / 2);
      if (cell.w) addWall(L - t / 2, B - t / 2, L + t / 2, Tp + t / 2);
      if (r === rows - 1 && cell.s) addWall(L - t / 2, B - t / 2, R + t / 2, B + t / 2);
      if (c === cols - 1 && cell.e) addWall(R - t / 2, B - t / 2, R + t / 2, Tp + t / 2);
    }
    const it = levels[level];
    const opts = shuffle([it, ...shuffle(ctx.words.filter(w => w !== it && w.term !== it.term)).slice(0, picks.length - 1)]);
    picks.forEach(([c, r], i) => {
      const o = opts[i]; if (!o) return;
      const ring = new T.Mesh(new T.CircleGeometry(cs * 0.4, 32), new T.MeshBasicMaterial({ color: 0xffd166 }));
      ring.position.set(cx(c), cy(r), 0.01); board.add(ring);
      // bigger sign, set above the ring so the ball stays visible when it rolls in
      const lb = new T.Mesh(new T.PlaneGeometry(cs * 1.5, cs * 0.62), new T.MeshBasicMaterial({ map: textTexture(T, o.term, { bg: 'rgba(255,255,255,.95)', w: 512, h: 212 }), transparent: true }));
      lb.position.set(cx(c), cy(r) + cs * 0.5, cs * 0.55); board.add(lb);
      // the one open neighbour of the dead end: after a wrong answer the ball goes back there, not to the start
      const cell = g[r][c], [bc, br2] = !cell.n ? [c, r - 1] : !cell.e ? [c + 1, r] : !cell.s ? [c, r + 1] : [c - 1, r];
      goals.push({ x: cx(c), y: cy(r), it: o, ok: o === it, ring, lb, back: { x: cx(bc), y: cy(br2) } });
    });
    ball = new T.Mesh(new T.SphereGeometry(br, 24, 16), ballMat);
    startPos = { x: cx(0), y: cy(rows - 1) }; resetBall(); board.add(ball);
  }
  function resetBall() { pos.x = startPos.x; pos.y = startPos.y; vel.x = vel.y = 0; ball?.position.set(pos.x, pos.y, br); }
  function nextLevel() {
    level++; levelMist = 0;
    if (level >= levels.length) return end();
    const it = levels[level]; $('.zW').textContent = it.tr; $('.zL').textContent = String(level + 1); ctx.sayDe(it.tr);
    build();
  }
  let lastSize = { w: 0, h: 0 };
  st.onResize = () => {
    if (level < 0 || level >= levels.length) return;
    // nur neu aufbauen, wenn sich die Größe deutlich ändert (nicht bei ein-/ausblendender Adressleiste)
    if (Math.abs(st.vw - lastSize.w) / st.vw > 0.15 || Math.abs(st.vh - lastSize.h) / st.vh > 0.15) build();
  };

  /* Steuerung */
  /* Tilt input: deviceorientation (Firefox, most browsers) or, if that delivers nothing,
     the accelerometer via devicemotion (e.g. Vanadium). Zero-only data means the sensors are blocked. */
  let base: { b: number; g: number } | null = null, mBase: { x: number; y: number } | null = null;
  let gotOrient = false, gotMotion = false, sawSignal = false;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  /** dead zone: small hand tremor does nothing, the rest is rescaled to 0..1 */
  const dead = (v: number) => (Math.abs(v) < 0.1 ? 0 : Math.sign(v) * (Math.abs(v) - 0.1) / 0.9);
  const onOrient = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    if (e.beta !== 0 || e.gamma !== 0) sawSignal = true;
    gotOrient = true;
    if (!base) base = { b: e.beta, g: e.gamma };
    tilt.x = dead(clamp((e.gamma - base.g) / 25));
    tilt.y = dead(clamp(-(e.beta - base.b) / 25));
  };
  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (gotOrient || !a || a.x == null || a.y == null) return;
    if (a.x !== 0 || a.y !== 0 || (a.z ?? 0) !== 0) sawSignal = true;
    gotMotion = true;
    if (!mBase) mBase = { x: a.x, y: a.y };
    tilt.x = dead(clamp(-(a.x - mBase.x) / 4));
    tilt.y = dead(clamp(-(a.y - mBase.y) / 4));
  };
  const onKey = (e: KeyboardEvent) => {
    const v = e.type === 'keydown' ? 1 : 0;
    if (e.key === 'ArrowLeft') keys.x = -v; else if (e.key === 'ArrowRight') keys.x = v;
    else if (e.key === 'ArrowUp') keys.y = v; else if (e.key === 'ArrowDown') keys.y = -v; else return;
    e.preventDefault();
  };
  let drag: { x: number; y: number } | null = null, tapMode = false, lastTap = 0;
  const onPD = (e: PointerEvent) => {
    if (tapMode) {
      // no tilting: tapping a sign sends the ball straight to that field (the usual right/wrong check follows)
      if (!running || done) return;
      const hit = pick(T, st, e, goals.flatMap(g => [g.lb, g.ring])), g = hit && goals.find(x => x.lb === hit.object || x.ring === hit.object);
      if (g && !g.off) { pos.x = g.x; pos.y = g.y; vel.x = vel.y = 0; }
      return;
    }
    // double tap: new zero position for the tilt (hold the phone the way you like, then tap twice)
    const now = performance.now();
    if (now - lastTap < 350) { base = null; mBase = null; tilt.x = tilt.y = 0; const n = document.createElement('div'); n.className = 'flt'; n.textContent = 'Neu ausgerichtet'; n.style.left = '50%'; n.style.top = '30%'; el.appendChild(n); setTimeout(() => n.remove(), 1200); }
    lastTap = now;
    drag = { x: e.clientX, y: e.clientY };
  };
  const onPM = (e: PointerEvent) => { if (!drag) return; keys.x = Math.max(-1, Math.min(1, (e.clientX - drag.x) / 70)); keys.y = Math.max(-1, Math.min(1, -(e.clientY - drag.y) / 70)); };
  const onPU = () => { drag = null; keys.x = keys.y = 0; };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  st.ren.domElement.addEventListener('pointerdown', onPD); window.addEventListener('pointermove', onPM); window.addEventListener('pointerup', onPU);

  // Startfenster (nötig für die Sensor-Freigabe auf dem iPhone und zum Kalibrieren)
  const sb = document.createElement('div'); sb.className = 'startbox';
  sb.innerHTML = '<div class="card"><h3>Kugel-Labyrinth</h3><p>Halte das Handy so, wie du spielen willst, und tippe auf Start. Dann kippen, damit die Kugel zur richtigen Übersetzung rollt.</p><p class="note">Am Computer: Pfeiltasten oder mit der Maus ziehen. Zweimal tippen richtet das Handy neu aus.</p><button class="btn big">Start</button><button class="btn ghost" id="mzTap">Ohne Kippen spielen (Antippen)</button></div>';
  el.appendChild(sb);
  (sb.querySelector('#mzTap') as HTMLButtonElement).onclick = () => {
    tapMode = true; if (!done) { wake(); wake = keepAwake(); }
    sb.remove(); running = true; last = performance.now();
    const n = document.createElement('div'); n.className = 'sensorhint'; n.innerHTML = 'Tippe auf das Schild mit der richtigen Übersetzung.'; el.appendChild(n); setTimeout(() => n.remove(), 4000);
  };
  (sb.querySelector('.btn.big') as HTMLButtonElement).onclick = async () => {
    try {
      const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') await DOE.requestPermission();
    } catch { /* abgelehnt – dann eben Ziehen/Pfeiltasten */ }
    window.addEventListener('deviceorientation', onOrient);
    window.addEventListener('devicemotion', onMotion);
    setTimeout(() => {
      if (done || sawSignal || !('ontouchstart' in window)) return;
      const n = document.createElement('div'); n.className = 'sensorhint';
      n.innerHTML = (gotOrient || gotMotion)
        ? '<b>Der Bewegungssensor liefert keine Werte.</b> Unter GrapheneOS: Browser-App lange drücken → App-Info → Berechtigungen → <i>Sensoren</i> erlauben. Bis dahin: auf dem Spielfeld ziehen.'
        : '<b>Kein Bewegungssensor gefunden.</b> Erlaube in den Website-Einstellungen des Browsers „Bewegungssensoren“. Bis dahin: auf dem Spielfeld ziehen.';
      el.appendChild(n); setTimeout(() => n.remove(), 9000);
    }, 2500);
    try { await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('portrait'); } catch { /* nicht überall möglich */ }
    if (!done) { wake(); wake = keepAwake(); } // keep the screen on while tilting
    base = null; mBase = null; sb.remove(); running = true; last = performance.now();
  };

  function collide() {
    for (const w of walls) {
      const qx = Math.max(w.x0, Math.min(pos.x, w.x1)), qy = Math.max(w.y0, Math.min(pos.y, w.y1));
      let dx = pos.x - qx, dy = pos.y - qy; const d2 = dx * dx + dy * dy;
      if (d2 >= br * br) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = 1; d = 1e-6; } // Mittelpunkt in der Wand: nach oben schieben
      const nx = dx / (d || 1), ny = dy / (d || 1);
      pos.x = qx + nx * br; pos.y = qy + ny * br;
      const vn = vel.x * nx + vel.y * ny;
      if (vn < 0) { vel.x -= 1.4 * vn * nx; vel.y -= 1.4 * vn * ny; }
    }
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (running && !done && ball) {
      const k = Math.min(1, dt * 10); sm.x += (tilt.x - sm.x) * k; sm.y += (tilt.y - sm.y) * k;
      const ax = keys.x || sm.x, ay = keys.y || sm.y, acc = 9 * cs;
      vel.x += ax * acc * dt; vel.y += ay * acc * dt;
      const f = Math.max(0, 1 - 1.6 * dt); vel.x *= f; vel.y *= f;
      const sp = Math.hypot(vel.x, vel.y), max = 6 * cs; if (sp > max) { vel.x *= max / sp; vel.y *= max / sp; }
      for (let i = 0; i < 4; i++) { pos.x += vel.x * dt / 4; pos.y += vel.y * dt / 4; collide(); }
      ball.position.set(pos.x, pos.y, br);
      ball.rotation.x -= vel.y * dt / br; ball.rotation.y += vel.x * dt / br;
      if (!still) { board.rotation.x = -ay * 0.12; board.rotation.y = ax * 0.12; }
      cooldown = Math.max(0, cooldown - dt);
      for (const g of goals) {
        if (g.off || cooldown > 0 || Math.hypot(pos.x - g.x, pos.y - g.y) > cs * 0.3) continue;
        const it = levels[level];
        if (g.ok) {
          const p = levelMist > 1 ? 1 : levelMist ? 2 : 5; pts += p; vibrate(40); ctx.say(it.term);
          log.push({ a: it.term, b: it.tr + (levelMist ? ' – mit ' + levelMist + ' Fehlversuch' + (levelMist > 1 ? 'en' : '') : ''), say: it.term });
          (g.ring.material as import('three').MeshBasicMaterial).color.set(0x3ddc97);
          running = false; setTimeout(() => { if (done) return; running = true; nextLevel(); }, 900);
        } else {
          // a wrong field counts once per level; rolling in again after that does nothing
          mistakes++; levelMist++; vibrate([70, 50, 70]); cooldown = 1; g.off = true;
          (g.ring.material as import('three').MeshBasicMaterial).color.set(0xff8a80);
          hudMiss($('.zW').parentElement!);
          const n = document.createElement('div'); n.className = 'flt no'; n.textContent = g.it.term + ' = ' + g.it.tr; n.style.left = '50%'; n.style.top = '45%'; el.appendChild(n); setTimeout(() => n.remove(), 1900);
          ctx.say(g.it.term);
          pos.x = g.back.x; pos.y = g.back.y; vel.x = vel.y = 0; ball.position.set(pos.x, pos.y, br);
        }
        break;
      }
    }
    st.ren.render(st.scene, st.cam);
  }
  function end() {
    if (done) return; done = true; wake();
    const solved = log.length;
    ctx.finish({
      title: level >= levels.length ? 'Alle Level geschafft!' : 'Spiel beendet', points: pts,
      stats: [['Level', solved + ' / ' + levels.length], ['Fehlversuche', mistakes], ['Punkte', '+' + pts]],
      text: '5 Punkte pro Level ohne Fehlversuch, 2 Punkte mit einem, 1 Punkt mit mehreren Fehlversuchen.',
      list: log
    });
  }
  nextLevel(); raf = requestAnimationFrame(loop);
  return {
    end,
    dispose() {
      done = true; cancelAnimationFrame(raf); wake();
      window.removeEventListener('deviceorientation', onOrient); window.removeEventListener('devicemotion', onMotion); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
      st.ren.domElement.removeEventListener('pointerdown', onPD); window.removeEventListener('pointermove', onPM); window.removeEventListener('pointerup', onPU);
      try { (screen.orientation as unknown as { unlock?: () => void }).unlock?.(); } catch { /* egal */ }
      sb.remove(); wallMat.dispose(); floorMat.dispose(); ballMat.dispose(); st.dispose();
    }
  };
}
