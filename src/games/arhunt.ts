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
  const geo = new T.SphereGeometry(0.5, 28, 20), pgeo = new T.SphereGeometry(0.07, 8, 6);
  type Orb = { g: import('three').Group; it: Item; m: import('three').Mesh; lb: import('three').Sprite; az: number; el: number; ph: number; wob: number; born: number };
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
      el.prepend(video); await video.play(); el.classList.add('cam');
    } catch { /* no camera or not allowed: play in front of the painted sky */ }
  }

  /* ---------- bubbles ---------- */
  function freeSpot() {
    // spread the bubbles around the player, at least ~40° apart
    let best = { az: 0, el: 0 }, bestD = -1;
    for (let i = 0; i < 24; i++) {
      const az = Math.random() * Math.PI * 2, elv = T.MathUtils.degToRad(-12 + Math.random() * 30);
      const d = orbs.length ? Math.min(...orbs.map(o => Math.abs(Math.atan2(Math.sin(o.az - az), Math.cos(o.az - az))))) : Math.PI;
      if (d > bestD) { bestD = d; best = { az, el: elv }; }
      if (d > 0.7) break;
    }
    return best;
  }
  function spawn(it: Item, spot?: { az: number; el: number }) {
    const s = spot || freeSpot(), g = new T.Group();
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: COLS[rnd(COLS.length)], roughness: 0.3, metalness: 0.05, emissive: 0x222244 }));
    g.add(m);
    const lb = new T.Sprite(new T.SpriteMaterial({ map: textTexture(T, it.term, { bg: 'rgba(255,255,255,.95)' }), depthTest: false }));
    lb.scale.set(2.4, 0.6, 1); lb.position.set(0, -0.85, 0); lb.renderOrder = 2; g.add(lb);
    g.position.set(Math.sin(s.az) * Math.cos(s.el) * -R, Math.sin(s.el) * R, Math.cos(s.az) * Math.cos(s.el) * -R);
    const o: Orb = { g, it, m, lb, az: s.az, el: s.el, ph: Math.random() * 6, wob: 0, born: 0 };
    m.userData.o = o; lb.userData.o = o; orbs.push(o); world.add(g);
    return o;
  }
  function remove(o: Orb) {
    world.remove(o.g); (o.m.material as import('three').Material).dispose();
    const sm = o.lb.material as import('three').SpriteMaterial; sm.map?.dispose(); sm.dispose();
    orbs.splice(orbs.indexOf(o), 1);
  }
  function burst(o: Orb) {
    const p0 = o.g.getWorldPosition(new T.Vector3()), col = (o.m.material as import('three').MeshStandardMaterial).color;
    if (!reducedMotion()) for (let i = 0; i < 14; i++) {
      const p = new T.Mesh(pgeo, new T.MeshBasicMaterial({ color: col, transparent: true }));
      p.position.copy(p0); p.userData = { v: new T.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 2), life: 0.6 };
      st.scene.add(p); parts.push(p);
    }
  }

  /* ---------- game state ---------- */
  let target: Item = words[0], found = 0, misses = 0, done = false, running = false, raf = 0, last = performance.now(), elp = 0, since = 0;
  ctx.hud.innerHTML = '<div>Finde: <b class="gT"></b></div><div><span class="gS">0</span> gefunden' + (E.calm ? '' : ' · <span class="gM">0</span> Fehler') + (E.noTimer ? ' von ' + GOAL : ' · <span class="gTime">' + ROUND + '</span> s') + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;
  const hint = document.createElement('div'); hint.className = 'arhint'; hint.textContent = '➜'; hint.hidden = true; el.appendChild(hint);

  function inView(o: Orb) {
    const p = o.g.getWorldPosition(new T.Vector3()).project(st.cam);
    return p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
  }
  function newTarget() {
    // prefer a bubble the player can't see right now, so they have to look around
    const pool = orbs.filter(o => o.it !== target), hidden = pool.filter(o => !inView(o));
    const pickFrom = hidden.length ? hidden : pool.length ? pool : orbs;
    target = pickFrom[rnd(pickFrom.length)].it; since = 0;
    $('.gT').textContent = target.tr; ctx.sayDe(target.tr);
  }
  function refill() {
    const onField = new Set(orbs.map(o => o.it));
    const free = shuffle(words.filter(w => !onField.has(w) && w !== target));
    while (orbs.length < N && free.length) spawn(free.shift()!);
    if (orbs.length < N) spawn(words.filter(w => !orbs.some(o => o.it === w))[0] || words[rnd(words.length)]);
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
    const hit = pick(T, st, e, orbs.flatMap(o => [o.m, o.lb]));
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
    hint.style.left = (st.W / 2 + Math.cos(a) * (st.W / 2 - 34)) + 'px';
    hint.style.top = (st.H / 2 - Math.sin(a) * (st.H / 2 - 34)) + 'px';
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
      const bob = Math.sin(elp * 1.5 + o.ph) * 0.12;
      o.g.position.y = Math.sin(o.el) * R + bob;
      const pulseT = o.it === target && since > HINT_AFTER ? 1 + Math.sin(elp * 6) * 0.08 : 1;
      o.g.scale.setScalar(o.born * pulseT);
      if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 2); o.g.rotation.z = Math.sin(o.wob * 20) * 0.25 * o.wob; }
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
      geo.dispose(); pgeo.dispose(); st.dispose(); el.classList.remove('arsky', 'cam');
    }
  };
}
