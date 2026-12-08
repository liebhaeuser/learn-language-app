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
  const FLY = reducedMotion() ? 0.35 : 0.6, PER_GOAL = Math.floor(40 / SHOTS), BONUS_AT = Math.ceil(SHOTS * 0.8);
  const COLS = ['#3a86ff', '#ff5a4e', '#9b5de5'];

  /* static scene */
  // field (stripes and pitch lines are painted per layout) and the stands behind the goal
  let fieldTex: import('three').CanvasTexture | null = null;
  const grass = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial());
  grass.position.z = -0.08; st.scene.add(grass);
  const crowdTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192; const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#1d2559'); g.addColorStop(1, '#323d86');
    x.fillStyle = g; x.fillRect(0, 0, 512, 192);
    const hues = ['#ff5a4e', '#ffb627', '#2ec4b6', '#ffffff', '#ff70a6', '#3a86ff', '#9b5de5', '#f1c27d'];
    for (let row = 0; row < 7; row++) for (let i = 0; i < 46; i++) {
      x.fillStyle = hues[(i * 7 + row * 3 + ((i * row) % 5)) % hues.length];
      x.beginPath(); x.arc(6 + i * 11 + (row % 2) * 5, 26 + row * 21, 4.2, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#ffffff'; x.fillRect(0, 176, 512, 16); // advertising board
    x.fillStyle = '#3341e6'; x.font = '600 12px Inter Variable, Inter, sans-serif';
    for (let i = 0; i < 4; i++) x.fillText('VOKABEL-CUP', 24 + i * 128, 188);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
  })();
  const stands = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: crowdTex }));
  stands.position.z = -0.12; st.scene.add(stands);
  const shadow = new T.Mesh(new T.CircleGeometry(0.45, 24), new T.MeshBasicMaterial({ color: 0x0a2a10, transparent: true, opacity: 0.3 }));
  shadow.position.z = -0.02; st.scene.add(shadow);
  const goal = new T.Group(); st.scene.add(goal);
  const spot = new T.Mesh(new T.CircleGeometry(0.13, 20), new T.MeshBasicMaterial({ color: 0xffffff })); spot.position.z = -0.04; st.scene.add(spot);

  /* classic football: the 32 panels are the Voronoi cells of the 12 icosahedron vertices (black pentagons)
     and the 20 face centres (white hexagons), painted into an equirectangular texture with seams */
  const ballTex = (() => {
    const ico = new T.IcosahedronGeometry(1, 0), pos = ico.getAttribute('position'), pent: number[][] = [], hex: number[][] = [];
    const key = (v: number[]) => v.map(n => n.toFixed(3)).join(',');
    const seen = new Set<string>();
    for (let i = 0; i < pos.count; i++) { const v = [pos.getX(i), pos.getY(i), pos.getZ(i)]; if (!seen.has(key(v))) { seen.add(key(v)); pent.push(v); } }
    for (let i = 0; i < pos.count; i += 3) {
      const c = [0, 1, 2].map(k => (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) * (k === 0 ? 1 : 0) + (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) * (k === 1 ? 1 : 0) + (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) * (k === 2 ? 1 : 0));
      const l = Math.hypot(c[0], c[1], c[2]); hex.push(c.map(n => n / l));
    }
    ico.dispose();
    // pentagon centres weigh a little more so the pentagons get the right size relative to the hexagons
    const centres = [...pent.map(v => ({ v, p: true })), ...hex.map(v => ({ v, p: false }))];
    const W = 768, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d')!, img = x.createImageData(W, H), d = img.data;
    for (let py = 0; py < H; py++) {
      const th = (py + 0.5) / H * Math.PI, sy = Math.cos(th), r = Math.sin(th);
      for (let px = 0; px < W; px++) {
        const ph = (px + 0.5) / W * Math.PI * 2, vx = -Math.cos(ph) * r, vz = Math.sin(ph) * r;
        let b1 = -2, b2 = -2, isP = false;
        for (const ce of centres) {
          const dot = ce.v[0] * vx + ce.v[1] * sy + ce.v[2] * vz + (ce.p ? -0.035 : 0);
          if (dot > b1) { b2 = b1; b1 = dot; isP = ce.p; } else if (dot > b2) b2 = dot;
        }
        const seam = b1 - b2 < 0.012, i = (py * W + px) * 4;
        // slight shading towards the panel edges makes the panels look stitched and puffy
        const edge = Math.min(1, (b1 - b2) / 0.08), base = isP ? 28 : 248, col = seam ? (isP ? 10 : 150) : base - (1 - edge) * (isP ? 0 : 22);
        d[i] = d[i + 1] = d[i + 2] = col; d[i + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const ball = new T.Mesh(new T.SphereGeometry(0.5, 32, 24), new T.MeshStandardMaterial({ map: ballTex, roughness: 0.35, metalness: 0 }));
  ball.position.z = 0.4; st.scene.add(ball);

  // goalkeeper, origin at the feet
  const M = (c: number, r = 0.6) => new T.MeshStandardMaterial({ color: c, roughness: r });
  const jersey = M(0x8b5cf6, 0.55), skin = M(0xf1c27d, 0.7), glove = M(0xffb627, 0.45), dark = M(0x1d2240, 0.7), sock = M(0xffffff, 0.6), hair = M(0x5a3a22, 0.8), eye = M(0x11142a, 0.3);
  const keeper = new T.Group();
  const add = (m: Mesh, x: number, y: number, p: import('three').Object3D = keeper, z = 0) => { m.position.set(x, y, z); p.add(m); return m; };
  add(new T.Mesh(new T.CapsuleGeometry(0.42, 0.5, 6, 16), jersey), 0, 1.3);
  add(new T.Mesh(new T.CylinderGeometry(0.4, 0.44, 0.34, 18), dark), 0, 0.86);
  for (const sx of [-0.2, 0.2]) { add(new T.Mesh(new T.CapsuleGeometry(0.13, 0.42, 4, 10), sock), sx, 0.42); add(new T.Mesh(new T.SphereGeometry(0.16, 12, 8), dark), sx + 0.03, 0.08); }
  add(new T.Mesh(new T.SphereGeometry(0.32, 22, 16), skin), 0, 2.05);
  const cap = add(new T.Mesh(new T.SphereGeometry(0.33, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.1), hair), 0, 2.08); cap.rotation.x = -0.15;
  for (const sx of [-0.11, 0.11]) add(new T.Mesh(new T.SphereGeometry(0.045, 8, 6), eye), sx, 2.06, keeper, 0.29);
  add(new T.Mesh(new T.BoxGeometry(0.5, 0.08, 0.02), M(0xffffff, 0.5)), 0, 1.45, keeper, 0.43);
  const arms = [-1, 1].map(s => {
    const a = new T.Group(); a.position.set(s * 0.48, 1.62, 0); keeper.add(a);
    add(new T.Mesh(new T.CapsuleGeometry(0.12, 0.5, 4, 10), jersey), 0, -0.36, a);
    add(new T.Mesh(new T.SphereGeometry(0.19, 14, 10), glove), 0, -0.78, a);
    return a;
  });
  keeper.position.z = 0.15; st.scene.add(keeper);
  const KH = 2.4; // keeper height in model units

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
    const horizon = gy0 + gh * 0.16;
    ballStart.set(0, -st.vh / 2 + (portrait ? 1.6 : 1.15), 0.4);
    const fw = st.vw + 2, fh = horizon + st.vh / 2 + 1;
    grass.scale.set(fw, fh, 1); grass.position.y = horizon - fh / 2;
    paintField(fw, fh, horizon, portrait);
    const sh = gh + (portrait ? 1.1 : 0.9);
    stands.scale.set(fw, sh, 1); stands.position.y = horizon + sh / 2 - 0.01;
    crowdTex.repeat.x = fw / (sh * 2.67);
    clearGoal();
    const white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), r = 0.08;
    const post = (len: number, x: number, y: number, rot: number) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 14), white); m.position.set(x, y, 0.05); m.rotation.z = rot; goal.add(m); };
    post(gh + r, -gw / 2, gy0 + gh / 2, 0); post(gh + r, gw / 2, gy0 + gh / 2, 0); post(gw + 2 * r, 0, gy0 + gh, Math.PI / 2);
    // dark backdrop inside the goal, so the net reads as depth
    const back = new T.Mesh(new T.PlaneGeometry(gw, gh), new T.MeshBasicMaterial({ color: 0x0d1430, transparent: true, opacity: 0.25 }));
    back.position.set(0, gy0 + gh / 2, -0.05); goal.add(back);
    const pts: number[] = [], step = 0.3;
    for (let x = -gw / 2; x <= gw / 2 + 1e-6; x += step) pts.push(x, gy0, -0.03, x, gy0 + gh, -0.03);
    for (let y = gy0; y <= gy0 + gh + 1e-6; y += step) pts.push(-gw / 2, y, -0.03, gw / 2, y, -0.03);
    const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    goal.add(new T.LineSegments(ng, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })));
    // boards in the upper part of the goal, the keeper stays below them
    bw = (gw - 0.3) / NCH - 0.15;
    const bh = Math.min(bw * 0.5, gh * 0.4);
    slots.forEach((s, i) => {
      s.set(-gw / 2 + 0.15 + (i + 0.5) * ((gw - 0.3) / NCH), gy0 + gh * 0.72, 0.02);
      bsy = bh / 0.5; boards[i].position.copy(s); boards[i].scale.set(bw, bsy, 1);
    });
    kh = gh * 0.5; keeper.scale.setScalar(kh / KH);
    keeper.position.y = gy0;
    spot.position.set(0, ballStart.y - 0.5, -0.04);
    if (phase === 'aim') resetBall();
  }

  /* game state */
  type Phase = 'aim' | 'fly' | 'after';
  let phase: Phase = 'aim', done = false, raf = 0, last = performance.now(), tt = 0;
  let target: Item = words[0], choices: Item[] = [], taken = 0, goals = 0, shotT = 0, flyT = 0, afterT = 0;
  let shotSlot = 0, shotOk = false, diveSlot = -1, k0x = 0, resolved = false;
  const errs: { tap: Item; want: Item }[] = [], pulse = boards.map(() => 0);
  let queue: Item[] = [];

  ctx.hud.innerHTML = '<div>Schieß auf: <b class="gT"></b></div><div><span class="nw">Tore <span class="gS">0</span></span> · <span class="nw">Schuss <span class="gN">1</span>/' + SHOTS + '</span>' + (E.noTimer ? '' : ' · <span class="nw"><span class="gTime">' + SHOT_TIME + '</span> s</span>') + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;

  function resetBall() {
    ball.position.copy(ballStart); ball.scale.setScalar(1); ball.visible = true;
    shadow.visible = true; shadow.position.set(ballStart.x, ballStart.y - 0.42, -0.02); shadow.scale.set(1, 0.32, 1);
  }
  /* striped lawn in perspective (stripes get wider towards the player) with goal line, boxes and arc */
  function paintField(fw: number, fh: number, top: number, portrait: boolean) {
    const cw = 512, ch = Math.max(64, Math.round(cw * fh / fw)), c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d')!, X = (v: number) => (v + fw / 2) / fw * cw, Y = (v: number) => (top - v) / fh * ch;
    let y = 0, h = ch * 0.035, k = 0;
    while (y < ch) { x.fillStyle = k++ % 2 ? '#4fb34f' : '#5cc15c'; x.fillRect(0, y, cw, h + 1); y += h; h *= 1.28; }
    const sh = x.createLinearGradient(0, 0, 0, ch * 0.25); sh.addColorStop(0, 'rgba(10,40,20,.35)'); sh.addColorStop(1, 'rgba(10,40,20,0)');
    x.fillStyle = sh; x.fillRect(0, 0, cw, ch * 0.25);
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = Math.max(2, cw / 180); x.lineJoin = 'round';
    const gl = gy0, depth = (gl - ballStart.y) * (portrait ? 0.62 : 0.55);
    const line = (pts: [number, number][]) => { x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(X(px), Y(py)) : x.moveTo(X(px), Y(py))); x.stroke(); };
    line([[-fw / 2, gl], [fw / 2, gl]]);
    const bw0 = gw * 1.05, bw1 = gw * 1.45;
    line([[-bw0, gl], [-bw1, gl - depth], [bw1, gl - depth], [bw0, gl]]);
    line([[-gw * 0.62, gl], [-gw * 0.7, gl - depth * 0.38], [gw * 0.7, gl - depth * 0.38], [gw * 0.62, gl]]);
    // penalty arc below the box (flattened circle around the spot)
    const sy = ballStart.y - 0.5, rx = (bw1 - bw0) * 1.6 + gw * 0.25, ry = (gl - depth - sy) * 0.9 + 0.4;
    x.save(); x.beginPath(); x.rect(0, Y(gl - depth) + 1, cw, ch); x.clip();
    x.beginPath(); x.ellipse(X(0), Y(sy), rx / fw * cw, Math.abs(ry) / fh * ch, 0, Math.PI, 2 * Math.PI); x.stroke(); x.restore();
    fieldTex?.dispose();
    fieldTex = new T.CanvasTexture(c); fieldTex.colorSpace = T.SRGBColorSpace; fieldTex.anisotropy = 4;
    const gm = grass.material as import('three').MeshBasicMaterial; gm.map = fieldTex; gm.needsUpdate = true;
  }
  /* confetti after a goal */
  const confGeo = new T.PlaneGeometry(0.12, 0.2), conf: Mesh[] = [];
  function confetti(at: V3) {
    if (reducedMotion()) return;
    const cols = [0xff5a4e, 0xffb627, 0x2ec4b6, 0x3a86ff, 0x9b5de5, 0xffffff];
    for (let i = 0; i < 36; i++) {
      const m = new T.Mesh(confGeo, new T.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, side: T.DoubleSide }));
      m.position.set(at.x, at.y + 0.3, 0.6);
      m.userData = { v: new T.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 3.5, 0), s: (Math.random() - 0.5) * 14, life: 1.4 };
      st.scene.add(m); conf.push(m);
    }
  }
  // "swipe up" hint for the first shot
  const swipeHint = document.createElement('div'); swipeHint.className = 'swipehint'; swipeHint.textContent = 'Nach oben wischen';
  el.appendChild(swipeHint);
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
    phase = 'fly'; flyT = 0; taken++; swipeHint.remove();
    shotSlot = slot; shotOk = choices[slot] === target;
    // on a wrong answer the keeper dives to the shot and saves it, otherwise he guesses another corner
    const others = slots.map((_, i) => i).filter(i => i !== slot);
    diveSlot = shotOk ? others[rnd(others.length)] : slot; k0x = keeper.position.x;
  }
  function timeout() {
    taken++; phase = 'after'; afterT = 0; ball.visible = false; shadow.visible = false; swipeHint.remove();
    const p = scr(ballStart); floatText(el, p.x, p.y - 40, 'Zeit um!', 'no');
    hudMiss($('.gT').parentElement!);
  }
  function resolve() {
    resolved = true;
    const p = scr(slots[shotSlot]);
    if (shotOk) {
      goals++; $('.gS').textContent = String(goals); pulse[shotSlot] = 1;
      floatText(el, p.x, p.y, 'Tor!', 'ok'); vibrate(30); ctx.say(target.term); confetti(slots[shotSlot]);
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
        shadow.position.set(ball.position.x, ballStart.y - 0.42 + (gy0 + 0.05 - ballStart.y + 0.42) * e, -0.02);
        shadow.scale.set(1 - 0.5 * e, 0.32 * (1 - 0.5 * e), 1); (shadow.material as import('three').MeshBasicMaterial).opacity = 0.3 * (1 - 0.6 * Math.sin(Math.PI * p));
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
    if (swipeHint.isConnected) { const b = scr(ballStart); swipeHint.style.left = b.x - st.ren.domElement.getBoundingClientRect().left + 'px'; swipeHint.style.top = b.y - st.ren.domElement.getBoundingClientRect().top - 70 + 'px'; }
    for (const m of conf.slice()) {
      const u = m.userData; u.life -= dt; u.v.y -= 6 * dt; m.position.addScaledVector(u.v, dt); m.rotation.z += u.s * dt; m.rotation.x += u.s * 0.5 * dt;
      (m.material as import('three').MeshBasicMaterial).opacity = Math.min(1, u.life * 2);
      if (u.life <= 0) { st.scene.remove(m); (m.material as import('three').Material).dispose(); conf.splice(conf.indexOf(m), 1); }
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
      clearGoal(); swipeHint.remove(); confGeo.dispose(); st.dispose(); fieldTex?.dispose(); crowdTex.dispose(); ballTex.dispose(); el.classList.remove('pitch');
    }
  };
}
