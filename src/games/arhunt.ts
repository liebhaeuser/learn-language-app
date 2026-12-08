/* Vokabel-Jagd ("AR light"): the camera picture is the background, word bubbles float all around the
   player. Turn with the phone (gyro) and tap the bubble that matches the German word.
   No real room tracking: direction comes from deviceorientation, or from the gyroscope via
   devicemotion (Vanadium), or from dragging on the screen. Without a camera the sky stays painted. */
import type { Item } from '../state';
import { rnd, shuffle } from '../lib/text';
import { floatText, hudMiss, makeStage, pick, reducedMotion, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

type Obj = import('three').Object3D;

export function runArHunt(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el), words = ctx.words, E = ctx.ease;
  el.classList.add('arsky');
  st.cam.fov = 65; st.cam.position.set(0, 0, 0); st.cam.updateProjectionMatrix();
  // LRS: no countdown (round ends after GOAL finds), fewer bubbles, the direction hint comes sooner
  const ROUND = 75, GOAL = 12, N = Math.min(words.length, E.easier ? 4 : 6), HINT_AFTER = E.easier ? 4 : 8, R = 6;
  const COLS = [0xff5a4e, 0xffb627, 0x2ec4b6, 0x3a86ff, 0x9b5de5, 0xff70a6];

  const world = new T.Group(); st.scene.add(world);
  const geo = new T.SphereGeometry(0.5, 32, 24), pgeo = new T.SphereGeometry(0.07, 8, 6);
  const shineGeo = new T.SphereGeometry(0.11, 12, 8), shineMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const ringGeo = new T.TorusGeometry(0.62, 0.035, 8, 40);

  /* painted world for play without camera: sky with clouds, hills on the horizon, a meadow below.
     It turns with the bubbles, so the player sees that turning works. Hidden as soon as the camera runs. */
  const skyTex = (() => {
    const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3d7bf0'); g.addColorStop(0.42, '#a9d4ff'); g.addColorStop(0.5, '#e9f5ff'); g.addColorStop(0.5, '#7cc86f'); g.addColorStop(1, '#3f8f45');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // clouds (wrap around horizontally)
    x.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 26; i++) {
      const cx = (i * 389) % W, cy = 90 + ((i * 137) % 300), r = 26 + (i * 53) % 34;
      for (const dx of [-W, 0, W]) for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(cx + dx + k * r * 0.8, cy - (k % 2) * r * 0.35, r * 1.1, r * 0.7, 0, 0, Math.PI * 2); x.fill(); }
    }
    // hills
    for (const [col, amp, off, base] of [['#8fcf86', 38, 0, 0.5], ['#6dbb66', 26, 2.1, 0.5]] as [string, number, number, number][]) {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, H * base);
      for (let px = 0; px <= W; px += 8) x.lineTo(px, H * base - Math.abs(Math.sin(px / W * Math.PI * 7 + off)) * amp - Math.sin(px / W * Math.PI * 3 + off) * amp * 0.4 - 6);
      x.lineTo(W, H * base + 2); x.lineTo(0, H * base + 2); x.fill();
    }
    // a few trees and flowers on the meadow as reference points
    for (let i = 0; i < 18; i++) {
      const tx = (i * 233) % W, ty = H * 0.5 + 6 + (i % 3) * 4;
      x.fillStyle = '#5b3a1e'; x.fillRect(tx - 2, ty - 18, 4, 18);
      x.fillStyle = '#2f7d3a'; x.beginPath(); x.arc(tx, ty - 24, 11, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = ['#ffffff', '#ffd23f', '#ff70a6'][i % 3]; x.globalAlpha = 0.7; x.fillRect((i * 467) % W, H * 0.52 + ((i * 89) % (H * 0.45)), 3, 3); }
    x.globalAlpha = 1;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const sky = new T.Mesh(new T.SphereGeometry(40, 48, 24), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false }));
  sky.renderOrder = -1; world.add(sky);
  type Orb = { g: import('three').Group; it: Item; hits: import('three').Object3D[]; lb: import('three').Sprite; col: import('three').Color; ground: boolean; spin: boolean; az: number; el: number; ph: number; wob: number; born: number };
  const orbs: Orb[] = [], parts: import('three').Mesh[] = [], errs: { tap: Item; want: Item }[] = [];

  /* ---------- orientation ---------- */
  const qSensor = new T.Quaternion(), qGoal = new T.Quaternion(), qYaw = new T.Quaternion(), qPitch = new T.Quaternion();
  const zee = new T.Vector3(0, 0, 1), yAx = new T.Vector3(0, 1, 0), xAx = new T.Vector3(1, 0, 0), eu = new T.Euler();
  const qBack = new T.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), q0 = new T.Quaternion();
  let mode: 'none' | 'orient' | 'gyro' = 'none', aligned = false, gYaw = 0, gPitch = 0, dragYaw = 0, dragPitch = 0, sawSignal = false;
  const screenAngle = () => T.MathUtils.degToRad((screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation) || 0);
  const onOrient = (e: DeviceOrientationEvent) => {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    if (e.alpha === 0 && e.beta === 0 && e.gamma === 0) return;
    sawSignal = true; mode = 'orient';
    // same maths as three's former DeviceOrientationControls: device frame -> camera looking out of the back
    eu.set(T.MathUtils.degToRad(e.beta), T.MathUtils.degToRad(e.alpha), -T.MathUtils.degToRad(e.gamma), 'YXZ');
    qGoal.setFromEuler(eu).multiply(qBack).multiply(q0.setFromAxisAngle(zee, -screenAngle()));
    if (!aligned) {
      // turn the world so the first bubbles appear in front of the player
      qSensor.copy(qGoal);
      const f = new T.Vector3(0, 0, -1).applyQuaternion(qGoal);
      world.rotation.y = Math.atan2(-f.x, -f.z); aligned = true;
    }
  };
  const onMotion = (e: DeviceMotionEvent) => {
    if (mode === 'orient') return;
    const r = e.rotationRate, dt = (e.interval || 16) > 1 ? (e.interval || 16) / 1000 : (e.interval || 0.016);
    if (!r || r.beta == null || r.gamma == null) return;
    if (r.beta === 0 && r.gamma === 0 && (r.alpha ?? 0) === 0) return;
    // gyroscope fallback (no absolute direction): integrate the turning speed, portrait only
    sawSignal = true; mode = 'gyro'; aligned = true;
    gYaw += T.MathUtils.degToRad(r.gamma) * dt;
    gPitch = Math.max(-1.2, Math.min(1.2, gPitch + T.MathUtils.degToRad(r.beta) * dt));
    eu.set(gPitch, gYaw, 0, 'YXZ'); qGoal.setFromEuler(eu);
  };

  /* ---------- camera picture ---------- */
  let video: HTMLVideoElement | null = null, stream: MediaStream | null = null;
  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (done) { stream.getTracks().forEach(t => t.stop()); return; }
      video = document.createElement('video'); video.className = 'camfeed';
      video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = stream;
      el.prepend(video); await video.play(); el.classList.add('cam'); sky.visible = false;
    } catch { /* no camera or not allowed: play in front of the painted sky */ }
  }

  /* ---------- bubbles ---------- */
  /* Bubbles hang in two vertical columns (front and behind the player), so a portrait screen always
     shows a whole column and the player has to choose, not just tap the only bubble in sight. */
  const PER = Math.ceil(N / 2), ELS = PER === 3 ? [-30, -6, 17] : PER === 2 ? [-24, 10] : [0];
  const centers = [0, Math.PI + (Math.random() - 0.5) * 1.2];
  const slots = Array.from({ length: N }, (_, i) => ({ az: centers[i < PER ? 0 : 1] + (Math.random() - 0.5) * 0.16, el: T.MathUtils.degToRad(ELS[i % PER]), col: i < PER ? 0 : 1 }));
  const slotOf = new Map<Orb, number>();
  /* Things to find: the lowest bubble of each column lies on the ground (gift, treasure chest, mushroom),
     the others float (balloon, soap bubble, star). Geometries are shared, materials belong to each thing. */
  const G = {
    sphere: geo, knot: new T.ConeGeometry(0.09, 0.14, 10), box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 20),
    half: new T.CylinderGeometry(0.3, 0.3, 0.92, 20, 1, false, 0, Math.PI), cap: new T.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    dot: new T.SphereGeometry(0.07, 8, 6), bow: new T.TorusGeometry(0.11, 0.04, 8, 16), disc: new T.CircleGeometry(0.6, 24),
    star: (() => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.24 : 0.56, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
      const g = new T.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 }); g.center(); return g; })()
  };
  const AIR = ['balloon', 'bubble', 'star'] as const, GROUND = ['gift', 'chest', 'mushroom'] as const;
  function build(kind: string, col: import('three').Color) {
    const g = new T.Group(), hits: import('three').Object3D[] = [];
    const mat = (c: import('three').ColorRepresentation, o: { r?: number; m?: number; e?: number; op?: number } = {}) => {
      const cc = new T.Color(c);
      return new T.MeshStandardMaterial({ color: cc, roughness: o.r ?? 0.4, metalness: o.m ?? 0, emissive: cc.clone().multiplyScalar(o.e ?? 0.15), transparent: o.op !== undefined, opacity: o.op ?? 1 });
    };
    const part = (geom: import('three').BufferGeometry, m: import('three').Material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
      const me = new T.Mesh(geom, m); me.position.set(x, y, z); me.scale.set(sx, sy, sz); g.add(me); hits.push(me); return me;
    };
    const shine = (x: number, y: number, z: number, k = 1) => { const m = new T.Mesh(shineGeo, shineMat); m.position.set(x, y, z); m.scale.set(k, 0.7 * k, 0.5 * k); g.add(m); };
    let top = 0.5; // height of the thing above its origin, for the label
    if (kind === 'balloon') {
      const m = mat(col, { r: 0.25, e: 0.3 }); part(G.sphere, m, 0, 0.1, 0, 1, 1.22, 1); part(G.knot, m, 0, -0.55, 0).rotation.x = Math.PI;
      g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, -0.62, 0), new T.Vector3(0.1, -1.0, 0), new T.Vector3(-0.05, -1.4, 0)]), new T.LineBasicMaterial({ color: 0x667099 })));
      shine(-0.17, 0.35, 0.4);
    } else if (kind === 'bubble') {
      part(G.sphere, mat(col, { r: 0.05, e: 0.45, op: 0.55 }), 0, 0, 0, 1.05); shine(-0.18, 0.22, 0.45, 1.1); shine(0.2, -0.2, 0.45, 0.45);
    } else if (kind === 'star') {
      part(G.star, mat(0xffd23f, { r: 0.25, m: 0.3, e: 0.45 }));
    } else if (kind === 'gift') {
      part(G.box, mat(col, { r: 0.5 }), 0, 0.35, 0, 0.7);
      const rib = mat(0xffffff, { r: 0.4, e: 0.2 });
      part(G.box, rib, 0, 0.35, 0, 0.72, 0.72, 0.13); part(G.box, rib, 0, 0.35, 0, 0.13, 0.72, 0.72);
      part(G.bow, rib, -0.1, 0.78, 0).rotation.y = 0.5; part(G.bow, rib, 0.1, 0.78, 0).rotation.y = -0.5; top = 0.9;
    } else if (kind === 'chest') {
      const wood = mat(0x9c5b2e, { r: 0.7, e: 0.08 }), gold = mat(0xffc93c, { r: 0.3, m: 0.5, e: 0.25 });
      part(G.box, wood, 0, 0.25, 0, 0.92, 0.5, 0.6);
      const lid = part(G.half, wood, 0, 0.5, 0); lid.rotation.z = Math.PI / 2; lid.scale.set(1, 1, 1);
      for (const x of [-0.32, 0.32]) part(G.box, gold, x, 0.42, 0, 0.08, 0.86, 0.64);
      part(G.box, gold, 0, 0.5, 0.31, 0.16, 0.2, 0.05); top = 0.85;
    } else {
      // mushroom: cream stem, red cap with white dots
      part(G.cyl, mat(0xfff1d6, { r: 0.7 }), 0, 0.28, 0, 0.16, 0.56, 0.16);
      part(G.cap, mat(0xe63946, { r: 0.35, e: 0.2 }), 0, 0.5, 0, 1, 0.85, 1);
      const w = mat(0xffffff, { r: 0.5, e: 0.3 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = i % 2 ? 0.25 : 0.33; part(G.dot, w, Math.cos(a) * r, 0.5 + Math.sqrt(Math.max(0, 0.46 ** 2 - r * r)) * 0.85 + 0.01, Math.sin(a) * r); }
      top = 0.95;
    }
    return { g, hits, top };
  }
  function spawn(it: Item, slot: number) {
    const s = slots[slot], ground = slot % PER === 0 && PER > 1, col = new T.Color(COLS[rnd(COLS.length)]);
    const kind = ground ? GROUND[rnd(GROUND.length)] : AIR[rnd(AIR.length)];
    const { g, hits, top } = build(kind, col);
    if (ground) { const sh = new T.Mesh(G.disc, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.01; g.add(sh); }
    const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); ring.name = 'ring'; ring.position.y = ground ? top / 2 : 0; g.add(ring);
    const lb = new T.Sprite(new T.SpriteMaterial({ map: textTexture(T, it.term, { bg: 'rgba(255,255,255,.95)' }), depthTest: false }));
    // labels: above things on the ground, below things in the air
    lb.scale.set(2.2, 0.55, 1); lb.position.set(0, ground ? top + 0.3 : -0.85, 0); lb.renderOrder = 2; g.add(lb);
    g.position.set(Math.sin(s.az) * Math.cos(s.el) * -R, Math.sin(s.el) * R, Math.cos(s.az) * Math.cos(s.el) * -R);
    const o: Orb = { g, it, hits, lb, col, ground, spin: kind === 'star', az: s.az, el: s.el, ph: Math.random() * 6, wob: 0, born: 0 };
    hits.forEach(h => { h.userData.o = o; }); lb.userData.o = o; orbs.push(o); slotOf.set(o, slot); world.add(g);
    return o;
  }
  function remove(o: Orb) {
    world.remove(o.g);
    const mats = new Set<import('three').Material>();
    o.g.traverse(c => { const m = (c as import('three').Mesh).material as import('three').Material | undefined; if (m && m !== shineMat) mats.add(m); if (c.type === 'Line') (c as import('three').Line).geometry.dispose(); });
    const sm = o.lb.material as import('three').SpriteMaterial; sm.map?.dispose();
    mats.forEach(m => m.dispose());
    orbs.splice(orbs.indexOf(o), 1); slotOf.delete(o);
  }
  function burst(o: Orb) {
    const p0 = o.g.getWorldPosition(new T.Vector3()), col = o.col;
    if (!reducedMotion()) for (let i = 0; i < 14; i++) {
      const p = new T.Mesh(pgeo, new T.MeshBasicMaterial({ color: col, transparent: true }));
      p.position.copy(p0); p.userData = { v: new T.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 2), life: 0.6 };
      st.scene.add(p); parts.push(p);
    }
  }

  /* ---------- game state ---------- */
  let target: Item = words[0], found = 0, misses = 0, done = false, running = false, raf = 0, last = performance.now(), elp = 0, since = 0;
  ctx.hud.innerHTML = '<div>Finde: <b class="gT"></b></div><div><span class="nw"><span class="gS">0</span> gefunden' + (E.noTimer ? ' von ' + GOAL : '') + '</span>' + (E.calm ? '' : ' · <span class="nw"><span class="gM">0</span> Fehler</span>') + (E.noTimer ? '' : ' · <span class="nw"><span class="gTime">' + ROUND + '</span> s</span>') + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;
  const hint = document.createElement('div'); hint.className = 'arhint'; hint.textContent = '➜'; hint.hidden = true; el.appendChild(hint);

  function inView(o: Orb) {
    const p = o.g.getWorldPosition(new T.Vector3()).project(st.cam);
    return p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
  }
  function newTarget() {
    // prefer a bubble in the column the player can't see right now, so they have to turn around
    const seen = new Set(orbs.filter(inView).map(o => slots[slotOf.get(o)!].col));
    const pool = orbs.filter(o => o.it !== target), hidden = pool.filter(o => !seen.has(slots[slotOf.get(o)!].col));
    const pickFrom = hidden.length ? hidden : pool.length ? pool : orbs;
    target = pickFrom[rnd(pickFrom.length)].it; since = 0;
    $('.gT').textContent = target.tr; ctx.sayDe(target.tr);
  }
  function refill() {
    const onField = new Set(orbs.map(o => o.it));
    const free = shuffle(words.filter(w => !onField.has(w) && w !== target));
    const used = new Set(slotOf.values());
    for (let i = 0; i < N; i++) if (!used.has(i)) spawn(free.shift() || words.find(w => !orbs.some(o => o.it === w)) || words[rnd(words.length)], i);
  }

  /* ---------- input: tap = choose, drag = look around ---------- */
  let down: { x: number; y: number; moved: boolean } | null = null;
  const onPD = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, moved: false }; };
  const onPM = (e: PointerEvent) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 10) return;
    down.moved = true; down.x = e.clientX; down.y = e.clientY;
    const k = T.MathUtils.degToRad(st.cam.fov) / st.H;
    dragYaw += dx * k; dragPitch = Math.max(-1.2, Math.min(1.2, dragPitch + dy * k));
  };
  const onPU = (e: PointerEvent) => {
    const d = down; down = null;
    if (!d || d.moved || !running || done) return;
    const hit = pick(T, st, e, orbs.flatMap(o => [...o.hits, o.lb]));
    if (!hit) return;
    const o = (hit.object as Obj).userData.o as Orb, r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (o.it === target) {
      found++; $('.gS').textContent = String(found); vibrate(30); ctx.say(o.it.term); floatText(el, x, y, 'Gefunden!', 'ok');
      burst(o); remove(o); refill(); newTarget();
      if (E.noTimer && found >= GOAL) end();
    } else {
      misses++; errs.push({ tap: o.it, want: target }); if (!E.calm) $('.gM').textContent = String(misses);
      vibrate([70, 50, 70]); o.wob = 1; floatText(el, x, y, o.it.term + ' = ' + o.it.tr, 'no'); hudMiss($('.gT').parentElement!);
    }
  };
  st.ren.domElement.addEventListener('pointerdown', onPD); window.addEventListener('pointermove', onPM); window.addEventListener('pointerup', onPU);

  /* ---------- start box (needed for camera/sensor permission) ---------- */
  const sb = document.createElement('div'); sb.className = 'startbox';
  sb.innerHTML = '<div class="card"><h3>Vokabel-Jagd</h3><p>Um dich herum schweben Wörter. Dreh dich mit dem Handy, such die Übersetzung und tippe sie an.</p><p class="note">Die Kamera zeigt nur dein Zimmer als Hintergrund, es wird nichts gespeichert. Ohne Kamera geht es auch. Am Computer: mit der Maus ziehen.</p><button class="btn big">Start</button></div>';
  el.appendChild(sb);
  (sb.querySelector('button') as HTMLButtonElement).onclick = async () => {
    try {
      const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') await DOE.requestPermission();
    } catch { /* declined: dragging still works */ }
    window.addEventListener('deviceorientation', onOrient); window.addEventListener('devicemotion', onMotion);
    try { await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('portrait'); } catch { /* not everywhere */ }
    sb.remove(); void startCamera();
    refill(); newTarget(); running = true; last = performance.now();
    setTimeout(() => {
      if (done || sawSignal || !('ontouchstart' in window)) return;
      const n = document.createElement('div'); n.className = 'sensorhint';
      n.innerHTML = '<b>Kein Bewegungssensor.</b> Unter GrapheneOS: Browser-App lange drücken → App-Info → Berechtigungen → <i>Sensoren</i> erlauben. Bis dahin: auf dem Bild ziehen, um dich umzusehen.';
      el.appendChild(n); setTimeout(() => n.remove(), 9000);
    }, 2500);
  };

  function end() {
    if (done) return; done = true; running = false;
    // careful tapping pays most, tapping everything pays little
    const tot = found + misses, q = tot ? found / tot : 0, full = q >= 0.6, bonus = full && found >= 10 ? 10 : 0;
    const got = (full ? found * 4 : found * 2) + bonus, seen = new Set<string>();
    ctx.finish({
      title: 'Jagd beendet', points: got, stats: [['Gefunden', found], ['Fehler', misses], ['Punkte', '+' + got]],
      text: !tot ? 'Keine Blase angetippt.'
        : E.calm ? (full ? 'Gut gesucht!' : 'Genau hinschauen lohnt sich: Wer weniger daneben tippt, bekommt mehr Punkte.')
          : Math.round(q * 100) + '% deiner Tipps waren richtig.' + (full ? (bonus ? ' Inklusive 10 Bonuspunkte ab 10 Funden.' : '') : ' Ab 60 % gibt es 4 statt 2 Punkte pro Fund.'),
      list: errs.filter(x => { const k = x.tap.id + '|' + x.want.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6)
        .map(x => ({ a: x.tap.term + ' heißt „' + x.tap.tr + '“', b: 'gesucht war ' + x.want.term + ' („' + x.want.tr + '“)', say: x.want.term }))
    });
  }

  const v = new T.Vector3();
  function updateHint() {
    const o = orbs.find(x => x.it === target);
    if (!o || since < HINT_AFTER || inView(o)) { hint.hidden = true; return; }
    o.g.getWorldPosition(v).applyMatrix4(st.cam.matrixWorldInverse);
    const a = Math.atan2(v.y, v.x || 1e-6);
    hint.hidden = false;
    // ellipse between the HUD and the bottom edge, so the arrow never covers the word to find
    const top = ctx.hud.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 34, bottom = st.H - 34, cy = (top + bottom) / 2, ry = (bottom - top) / 2;
    hint.style.left = (st.W / 2 + Math.cos(a) * (st.W / 2 - 34)) + 'px';
    hint.style.top = (cy - Math.sin(a) * ry) + 'px';
    hint.style.transform = 'translate(-50%,-50%) rotate(' + (-a) + 'rad)';
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (running && !done) {
      elp += dt; since += dt;
      if (!E.noTimer) { const left = Math.max(0, ROUND - elp); $('.gTime').textContent = String(Math.ceil(left)); if (left <= 0) end(); }
    }
    // camera: sensor (smoothed) plus drag offsets
    if (mode !== 'none') qSensor.slerp(qGoal, 0.35);
    qYaw.setFromAxisAngle(yAx, dragYaw); qPitch.setFromAxisAngle(xAx, dragPitch);
    st.cam.quaternion.copy(qYaw).multiply(qSensor).multiply(qPitch);
    st.cam.updateMatrixWorld();
    for (const o of orbs) {
      o.born = Math.min(1, o.born + dt * 2.5);
      // floating things bob, things on the ground stay put
      const bob = o.ground ? 0 : Math.sin(elp * 1.5 + o.ph) * 0.12;
      o.g.position.y = Math.sin(o.el) * R + bob;
      const help = o.it === target && since > HINT_AFTER, pulseT = help ? 1 + Math.sin(elp * 6) * 0.08 : 1;
      o.g.scale.setScalar(o.born * pulseT * 0.88);
      // turn the front towards the player (upright, only around the vertical axis); stars spin slowly
      o.g.rotation.set(0, Math.atan2(-o.g.position.x, -o.g.position.z) + (o.spin ? Math.sin(elp * 1.2 + o.ph) * 0.6 : 0), 0);
      const ring = o.g.getObjectByName('ring') as import('three').Mesh;
      (ring.material as import('three').MeshBasicMaterial).opacity = help ? 0.5 + Math.sin(elp * 6) * 0.4 : 0;
      if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 2); o.g.rotateZ(Math.sin(o.wob * 20) * 0.25 * o.wob); }
    }
    for (const p of parts.slice()) {
      p.userData.life -= dt; p.position.addScaledVector(p.userData.v, dt);
      (p.material as import('three').MeshBasicMaterial).opacity = Math.max(0, p.userData.life / 0.6);
      if (p.userData.life <= 0) { st.scene.remove(p); (p.material as import('three').Material).dispose(); parts.splice(parts.indexOf(p), 1); }
    }
    if (running) updateHint();
    st.ren.render(st.scene, st.cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    end,
    dispose() {
      done = true; running = false; cancelAnimationFrame(raf);
      window.removeEventListener('deviceorientation', onOrient); window.removeEventListener('devicemotion', onMotion);
      st.ren.domElement.removeEventListener('pointerdown', onPD); window.removeEventListener('pointermove', onPM); window.removeEventListener('pointerup', onPU);
      stream?.getTracks().forEach(t => t.stop()); video?.remove(); hint.remove(); sb.remove();
      try { (screen.orientation as unknown as { unlock?: () => void }).unlock?.(); } catch { /* egal */ }
      geo.dispose(); pgeo.dispose(); Object.values(G).forEach(g => { if (g !== geo) g.dispose(); }); shineGeo.dispose(); shineMat.dispose(); ringGeo.dispose(); skyTex.dispose(); st.dispose(); el.classList.remove('arsky', 'cam');
    }
  };
}
