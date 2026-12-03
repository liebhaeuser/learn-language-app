/* Vokabel-Elfmeter: a German word is shown at the top, foreign words hang in the goal.
   Swipe (or tap a board) to shoot the ball into the right corner. */
import type { Item } from '../state';
import { rnd, shuffle } from '../lib/text';
import { floatText, hudMiss, makeStage, pick, reducedMotion, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

type V3 = import('three').Vector3;
type Mesh = import('three').Mesh;

export function runPenalty(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el), words = ctx.words, E = ctx.ease;
  el.classList.add('pitch');
  // LRS: fewer shots, only two answers per shot, no shot clock
  const SHOTS = E.easier ? 6 : 10, NCH = E.easier ? 2 : Math.min(3, words.length), SHOT_TIME = 8;
  const FLY = reducedMotion() ? 0.35 : 0.6, PER_GOAL = Math.round(40 / SHOTS), BONUS_AT = Math.ceil(SHOTS * 0.8);
  const COLS = ['#3a86ff', '#ff5a4e', '#9b5de5'];

  /* static scene */
  const grassTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#5cb85c' : '#4cae4c'; x.fillRect(0, i * 32, 64, 32); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const grass = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: grassTex }));
  grass.position.z = -0.08; st.scene.add(grass);
  const goal = new T.Group(); st.scene.add(goal);
  const spot = new T.Mesh(new T.CircleGeometry(0.13, 20), new T.MeshBasicMaterial({ color: 0xffffff })); spot.position.z = -0.04; st.scene.add(spot);

  // ball with a simple patch texture
  const ballTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!;
    x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#2b2f4a';
    for (let i = 0; i < 10; i++) { x.beginPath(); x.arc((i * 53) % 256, 20 + (i * 37) % 90, 13, 0, Math.PI * 2); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const ball = new T.Mesh(new T.SphereGeometry(0.42, 28, 20), new T.MeshStandardMaterial({ map: ballTex, roughness: 0.5 }));
  ball.position.z = 0.4; st.scene.add(ball);

  // goalkeeper, origin at the feet
  const shirt = new T.MeshStandardMaterial({ color: 0xffb627, roughness: 0.6 }), skin = new T.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
  const glove = new T.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.5 }), dark = new T.MeshStandardMaterial({ color: 0x2b2f4a, roughness: 0.7 });
  const keeper = new T.Group();
  const add = (m: Mesh, x: number, y: number, p: import('three').Object3D = keeper) => { m.position.set(x, y, 0); p.add(m); return m; };
  add(new T.Mesh(new T.BoxGeometry(0.9, 1.0, 0.4), shirt), 0, 1.15);
  add(new T.Mesh(new T.SphereGeometry(0.3, 20, 16), skin), 0, 1.92);
  add(new T.Mesh(new T.BoxGeometry(0.3, 0.7, 0.3), dark), -0.22, 0.35);
  add(new T.Mesh(new T.BoxGeometry(0.3, 0.7, 0.3), dark), 0.22, 0.35);
  const arms = [-1, 1].map(s => {
    const a = new T.Group(); a.position.set(s * 0.5, 1.55, 0); keeper.add(a);
    add(new T.Mesh(new T.BoxGeometry(0.22, 0.75, 0.22), shirt), 0, -0.37, a);
    add(new T.Mesh(new T.SphereGeometry(0.17, 14, 10), glove), 0, -0.8, a);
    return a;
  });
  keeper.position.z = 0.15; st.scene.add(keeper);
  const KH = 2.1; // keeper height in model units

  // answer boards hanging in the net
  const boardGeo = new T.PlaneGeometry(1, 0.5);
  const boards: Mesh[] = Array.from({ length: NCH }, () => {
    const m = new T.Mesh(boardGeo, new T.MeshBasicMaterial({ transparent: true })); m.position.z = 0.02; st.scene.add(m); return m;
  });

  /* layout (recomputed on resize) */
  let gw = 1, gh = 1, gy0 = 0, kh = 1, bw = 1, bsy = 1;
  const slots: V3[] = boards.map(() => new T.Vector3());
  const ballStart = new T.Vector3();
  function clearGoal() {
    for (const o of goal.children.slice()) {
      goal.remove(o); const m = o as Mesh; m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach(mt => mt?.dispose());
    }
  }
  function layout() {
    const portrait = st.vw < st.vh;
    gw = Math.min(st.vw - 0.3, 10); gh = Math.min(gw * (portrait ? 0.55 : 0.42), st.vh * 0.42);
    const top = st.vh / 2 - (portrait ? 1.7 : 1.4); gy0 = top - gh;
    const horizon = gy0 + gh * 0.2;
    grass.scale.set(st.vw + 2, horizon + st.vh / 2 + 1, 1); grass.position.y = (horizon - st.vh / 2 - 1) / 2;
    clearGoal();
    const white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), p = 0.14;
    const post = (w: number, h: number, x: number, y: number) => { const m = new T.Mesh(new T.BoxGeometry(w, h, p), white); m.position.set(x, y, 0.05); goal.add(m); };
    post(p, gh + p, -gw / 2, gy0 + gh / 2); post(p, gh + p, gw / 2, gy0 + gh / 2); post(gw + p, p, 0, gy0 + gh);
    const pts: number[] = [], step = 0.35;
    for (let x = -gw / 2; x <= gw / 2 + 1e-6; x += step) pts.push(x, gy0, -0.03, x, gy0 + gh, -0.03);
    for (let y = gy0; y <= gy0 + gh + 1e-6; y += step) pts.push(-gw / 2, y, -0.03, gw / 2, y, -0.03);
    const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    goal.add(new T.LineSegments(ng, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })));
    // boards in the upper part of the goal, the keeper stays below them
    bw = (gw - 0.3) / NCH - 0.15;
    const bh = Math.min(bw * 0.5, gh * 0.4);
    slots.forEach((s, i) => {
      s.set(-gw / 2 + 0.15 + (i + 0.5) * ((gw - 0.3) / NCH), gy0 + gh * 0.72, 0.02);
      bsy = bh / 0.5; boards[i].position.copy(s); boards[i].scale.set(bw, bsy, 1);
    });
    kh = gh * 0.5; keeper.scale.setScalar(kh / KH);
    keeper.position.y = gy0;
    ballStart.set(0, -st.vh / 2 + (portrait ? 1.5 : 1.1), 0.4);
    spot.position.set(0, ballStart.y - 0.42, -0.04);
    if (phase === 'aim') resetBall();
  }

  /* game state */
  type Phase = 'aim' | 'fly' | 'after';
  let phase: Phase = 'aim', done = false, raf = 0, last = performance.now(), tt = 0;
  let target: Item = words[0], choices: Item[] = [], taken = 0, goals = 0, shotT = 0, flyT = 0, afterT = 0;
  let shotSlot = 0, shotOk = false, diveSlot = -1, k0x = 0, resolved = false;
  const errs: { tap: Item; want: Item }[] = [], pulse = boards.map(() => 0);
  let queue: Item[] = [];

  ctx.hud.innerHTML = '<div>Schieß auf: <b class="gT"></b></div><div>Tore <span class="gS">0</span> · Schuss <span class="gN">1</span>/' + SHOTS + (E.noTimer ? '' : ' · <span class="gTime">' + SHOT_TIME + '</span> s') + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;

  function resetBall() { ball.position.copy(ballStart); ball.scale.setScalar(1); ball.visible = true; }
  function nextShot() {
    if (!queue.length) { queue = shuffle(words); if (queue[0] === target && queue.length > 1) queue.push(queue.shift()!); }
    target = queue.shift()!;
    choices = shuffle([target, ...shuffle(words.filter(w => w !== target)).slice(0, NCH - 1)]);
    boards.forEach((b, i) => {
      const mt = b.material as import('three').MeshBasicMaterial;
      mt.map?.dispose(); mt.map = textTexture(T, choices[i].term, { w: 384, h: 192, bg: COLS[i], fg: '#ffffff', radius: 28 }); mt.needsUpdate = true;
    });
    phase = 'aim'; shotT = 0; diveSlot = -1; resolved = false;
    keeper.rotation.z = 0; keeper.position.y = gy0; arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 0.5; });
    resetBall();
    $('.gT').textContent = target.tr; $('.gN').textContent = String(taken + 1);
    ctx.sayDe(target.tr);
  }
  function shoot(slot: number) {
    if (phase !== 'aim' || done) return;
    phase = 'fly'; flyT = 0; taken++;
    shotSlot = slot; shotOk = choices[slot] === target;
    // on a wrong answer the keeper dives to the shot and saves it, otherwise he guesses another corner
    const others = slots.map((_, i) => i).filter(i => i !== slot);
    diveSlot = shotOk ? others[rnd(others.length)] : slot; k0x = keeper.position.x;
  }
  function timeout() {
    taken++; phase = 'after'; afterT = 0; ball.visible = false;
    const p = scr(ballStart); floatText(el, p.x, p.y - 40, 'Zeit um!', 'no');
    hudMiss($('.gT').parentElement!);
  }
  function resolve() {
    resolved = true;
    const p = scr(slots[shotSlot]);
    if (shotOk) {
      goals++; $('.gS').textContent = String(goals); pulse[shotSlot] = 1;
      floatText(el, p.x, p.y, 'Tor!', 'ok'); vibrate(30); ctx.say(target.term);
    } else {
      errs.push({ tap: choices[shotSlot], want: target });
      floatText(el, p.x, p.y, choices[shotSlot].term + ' = ' + choices[shotSlot].tr, 'no'); vibrate([70, 50, 70]);
      hudMiss($('.gT').parentElement!);
    }
    phase = 'after'; afterT = 0;
  }

  /* input: swipe upwards, or tap a board directly */
  const tmp = new T.Vector3();
  function scr(v: V3) { tmp.copy(v).project(st.cam); return { x: (tmp.x + 1) / 2 * st.W, y: (1 - tmp.y) / 2 * st.H }; }
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: PointerEvent) => {
    if (!down || phase !== 'aim' || done) { down = null; return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.hypot(dx, dy) < 14) {
      const hit = pick(T, st, e, boards);
      if (hit) shoot(boards.indexOf(hit.object as Mesh));
      return;
    }
    if (dy > -25) return; // only upward swipes shoot
    const b = scr(ballStart), sw = Math.atan2(dx, -dy);
    let best = 0, bestA = Infinity;
    slots.forEach((s, i) => { const q = scr(s), a = Math.abs(Math.atan2(q.x - b.x, b.y - q.y) - sw); if (a < bestA) { bestA = a; best = i; } });
    shoot(best);
  };
  st.ren.domElement.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);

  function end() {
    if (done) return; done = true;
    const bonus = goals >= BONUS_AT ? 10 : 0, got = goals * PER_GOAL + bonus, seen = new Set<string>();
    ctx.finish({
      title: 'Abpfiff', points: got, stats: [['Tore', goals], ['Schüsse', taken], ['Punkte', '+' + got]],
      text: !taken ? 'Kein Schuss abgegeben.'
        : (E.calm ? goals + (goals === 1 ? ' Tor!' : ' Tore!') : goals + ' von ' + taken + ' Schüssen waren Tore.')
          + (bonus ? ' Inklusive 10 Bonuspunkte.' : ' Ab ' + BONUS_AT + ' Toren gibt es 10 Bonuspunkte.'),
      list: errs.filter(x => { const k = x.tap.id + '|' + x.want.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6)
        .map(x => ({ a: x.tap.term + ' heißt „' + x.tap.tr + '“', b: 'gesucht war ' + x.want.term + ' („' + x.want.tr + '“)', say: x.want.term }))
    });
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; tt += dt;
    if (!done) {
      if (phase === 'aim') {
        shotT += dt;
        keeper.position.x = Math.sin(tt * 1.7) * gw * 0.12;
        if (!E.noTimer) { $('.gTime').textContent = String(Math.max(0, Math.ceil(SHOT_TIME - shotT))); if (shotT >= SHOT_TIME) timeout(); }
      } else if (phase === 'fly') {
        flyT += dt;
        const p = Math.min(1, flyT / FLY), e = 1 - (1 - p) ** 2, s = slots[shotSlot];
        ball.position.lerpVectors(ballStart, s, e); ball.position.y += Math.sin(Math.PI * p) * 0.7; ball.position.z = 0.4;
        ball.scale.setScalar(1 - 0.45 * e); ball.rotation.x -= dt * 14; ball.rotation.y += dt * 5;
        if (p >= 1 && !resolved) resolve();
      } else {
        afterT += dt;
        if (shotOk && ball.visible) { ball.position.y -= dt * 0.6; ball.position.y = Math.max(ball.position.y, gy0 + 0.25); }
        if (afterT >= 1.3) { if (taken >= SHOTS) end(); else nextShot(); }
      }
      // keeper dive
      if (diveSlot >= 0 && phase !== 'aim') {
        const p = Math.min(1, flyT / (FLY * 0.85)), e = 1 - (1 - p) ** 2, s = slots[diveSlot], dir = Math.sign(s.x - k0x) || 1, side = Math.abs(s.x - k0x) > bw * 0.4;
        const tx = side ? s.x - dir * kh * 0.75 : s.x, lift = Math.max(0, s.y - gy0 - (side ? kh * 0.5 : kh * 1.05));
        keeper.position.x = k0x + (tx - k0x) * e;
        keeper.position.y = gy0 + Math.sin(p * Math.PI / 2) * lift;
        keeper.rotation.z = side ? -dir * 1.2 * e : 0;
        arms.forEach((a, i) => { const sg = i ? 1 : -1; a.rotation.z = sg * (0.5 + 2.4 * e); });
      }
    }
    boards.forEach((b, i) => { if (pulse[i] > 0) { pulse[i] = Math.max(0, pulse[i] - dt * 2); const k = 1 + Math.sin(pulse[i] * Math.PI) * 0.15; b.scale.set(bw * k, bsy * k, 1); } });
    st.ren.render(st.scene, st.cam);
  }

  st.onResize = layout; layout(); nextShot(); raf = requestAnimationFrame(loop);
  return {
    end,
    dispose() {
      done = true; cancelAnimationFrame(raf);
      st.ren.domElement.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp);
      clearGoal(); st.dispose(); grassTex.dispose(); ballTex.dispose(); el.classList.remove('pitch');
    }
  };
}
