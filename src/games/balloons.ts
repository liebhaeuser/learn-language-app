/* Luftballons: Ballons mit Vokabeln steigen auf, den mit der passenden Übersetzung antippen. */
import type { Item } from '../state';
import { rnd } from '../lib/text';
import { floatText, hudMiss, makeStage, pick, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

export function runBalloons(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el), words = ctx.words;
  el.classList.add('sky');
  const geo = new T.SphereGeometry(0.85, 32, 24), knot = new T.ConeGeometry(0.14, 0.22, 12), pgeo = new T.SphereGeometry(0.08, 8, 6);
  const COLS = [0xff5a4e, 0xffb627, 0x2ec4b6, 0x3a86ff, 0x9b5de5, 0xff70a6];
  type B = { g: import('three').Group; it: Item; m: import('three').Mesh; lb: import('three').Sprite; sp: number; ph: number };
  const balloons: B[] = [], parts: import('three').Mesh[] = [], errs: { tap: Item; want: Item }[] = [], recent: number[] = [];
  // LRS: no visible countdown, a longer and calmer round without speed-up; calm mode hides the error counter
  const E = ctx.ease, ROUND = E.noTimer ? 90 : 60, PACE = E.noTimer ? 0.7 : 1, SPEEDUP = E.noTimer ? 0 : 1;
  let target: Item = words[0], score = 0, misses = 0, since = 2, spawnAt = 0, done = false, raf = 0;
  // game time adds up frame by frame, so it pauses while the app is in the background
  let elp = 0, last = performance.now();
  ctx.hud.innerHTML = '<div>Tippe auf: <b class="gT"></b></div><div><span class="nw"><span class="gS">0</span> Treffer</span>' + (E.calm ? '' : ' · <span class="nw"><span class="gM">0</span> Fehler</span>') + (E.noTimer ? '' : ' · <span class="nw"><span class="gTime">60</span> s</span>') + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;

  function newTarget() { let n: Item; do { n = words[rnd(words.length)]; } while (n === target && words.length > 1); target = n; since = 2; $('.gT').textContent = target.tr; ctx.sayDe(target.tr); }
  function spawn() {
    let it: Item;
    const tOn = balloons.some(b => b.it === target && b.g.position.y < st.vh / 2 - 1);
    if (!tOn && (since >= 2 || Math.random() < 0.4)) { it = target; since = 0; } else { let k = 0; do { it = words[rnd(words.length)]; } while ((it === target || balloons.some(b => b.it === it)) && k++ < 20); since++; }   // no word twice on the screen
    const g = new T.Group(), mat = new T.MeshStandardMaterial({ color: COLS[rnd(COLS.length)], roughness: 0.35, metalness: 0.05 });
    const m = new T.Mesh(geo, mat); m.scale.set(1, 1.15, 1); g.add(m);
    const k = new T.Mesh(knot, mat); k.position.y = -1.02; k.rotation.x = Math.PI; g.add(k);
    g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, -1.1, 0), new T.Vector3(0.12, -1.7, 0), new T.Vector3(-0.05, -2.4, 0)]), new T.LineBasicMaterial({ color: 0x667099 })));
    const lb = new T.Sprite(new T.SpriteMaterial({ map: textTexture(T, it.term, { bg: 'rgba(255,255,255,.95)' }), depthTest: false }));
    // narrow (portrait) screens have narrow lanes: shrink the label so neighbouring labels do not overlap
    const nL = Math.max(3, Math.floor((st.vw - 1) / 2.3)), lw = Math.max(1.7, Math.min(2.7, (st.vw - 2.6) / nL * 1.25));
    lb.scale.set(lw, lw / 4, 1); lb.renderOrder = 2; lb.position.set(0, 0, 0.95); g.add(lb);
    const n = Math.max(3, Math.floor((st.vw - 1) / 2.3)); let lane = 0, tries = 0;
    do { lane = rnd(n); } while (recent.some(r => Math.abs(r - lane) < 2) && tries++ < 20);   // not next to a recent lane either
    recent.push(lane); if (recent.length > Math.min(2, n - 1)) recent.shift();
    g.position.set(-st.vw / 2 + 1.3 + (lane + 0.5) * ((st.vw - 2.6) / n) + (Math.random() - 0.5) * 0.4, -st.vh / 2 - 1.6, 0);
    const b: B = { g, it, m, lb, sp: (1.1 + Math.random() * 0.5 + score * 0.05 * SPEEDUP) * PACE, ph: Math.random() * 6 };
    m.userData.b = b; lb.userData.b = b; balloons.push(b); st.scene.add(g);
  }
  function remove(b: B) {
    st.scene.remove(b.g);
    b.g.traverse(o => { const mm = o as import('three').Mesh; if (mm.geometry && mm.geometry !== geo && mm.geometry !== knot) mm.geometry.dispose(); });
    (b.lb.material as import('three').SpriteMaterial).map?.dispose(); (b.lb.material as import('three').SpriteMaterial).dispose();
    balloons.splice(balloons.indexOf(b), 1);
  }
  function pop(b: B, good: boolean) {
    const col = (b.m.material as import('three').MeshStandardMaterial).color;
    for (let i = 0; i < 16; i++) {
      const p = new T.Mesh(pgeo, new T.MeshBasicMaterial({ color: good ? col : new T.Color(i % 2 ? 0x8a8fa8 : 0x3a3f55), transparent: true }));
      p.position.copy(b.g.position); const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 3;
      p.userData = { v: new T.Vector3(Math.cos(a) * v, Math.sin(a) * v, 0), life: 0.6 }; st.scene.add(p); parts.push(p);
    }
    remove(b);
  }
  function onDown(e: PointerEvent) {
    if (done) return;
    const hit = pick(T, st, e, balloons.flatMap(b => [b.m, b.lb]));
    if (!hit) return;
    const b = hit.object.userData.b as B, r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (b.it === target) { score++; $('.gS').textContent = String(score); vibrate(30); ctx.say(b.it.term); pop(b, true); floatText(el, x, y, 'Richtig', 'ok'); newTarget(); }
    else {
      misses++; errs.push({ tap: b.it, want: target }); if (!E.calm) $('.gM').textContent = String(misses); vibrate([70, 50, 70]); pop(b, false); floatText(el, x, y, b.it.tr, 'no');
      hudMiss($('.gT').parentElement!);
    }
  }
  st.ren.domElement.addEventListener('pointerdown', onDown);
  function end() {
    if (done) return; done = true;
    // staged instead of all-or-nothing: careful tapping pays most, wild tapping nothing
    const tot = score + misses, q = tot ? Math.round(score / tot * 100) : 0, earn = q >= 70, half = !earn && q >= 50;
    const bonus = earn && score >= 10 ? 20 : 0, got = earn ? score * 5 + bonus : half ? score * 2 : 0;
    const seen = new Set<string>();
    ctx.finish({
      title: 'Spiel beendet', points: got, stats: [['Treffer', score], ['Fehler', misses], ['Punkte', '+' + got]],
      text: !tot ? 'Kein Ballon angetippt.'
        : (E.calm ? (earn ? 'Gut gezielt!' : 'Genau hinschauen lohnt sich: Wer weniger daneben tippt, bekommt mehr Punkte.')
          : q + '% der angetippten Ballons waren richtig.' + (earn ? (bonus ? ' Inklusive 20 Bonuspunkte ab 10 Treffern.' : '') : half ? ' Ab 70 % gibt es 5 statt 2 Punkte pro Treffer – genau zielen lohnt sich!' : ' Punkte gibt es ab 50 % richtig getippten Ballons – genau zielen lohnt sich!')),
      list: errs.filter(e => { const k = e.tap.id + '|' + e.want.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6)
        .map(e => ({ a: e.tap.term + ' heißt „' + e.tap.tr + '“', b: 'gesucht war ' + e.want.term + ' („' + e.want.tr + '“)', say: e.want.term }))
    });
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!done) elp += dt;
    const left = Math.max(0, ROUND - elp);
    if (!done) { if (!E.noTimer) $('.gTime').textContent = String(Math.ceil(left)); if (left <= 0) end(); else if (elp >= spawnAt) { spawn(); spawnAt = elp + Math.max(0.55, 1.15 - score * 0.03 * SPEEDUP) / PACE; } }
    for (const b of balloons.slice()) {
      b.g.position.y += b.sp * dt; b.g.position.x += Math.sin(elp * 1.3 + b.ph) * 0.15 * dt; b.g.rotation.z = Math.sin(elp * 2 + b.ph) * 0.06;
      if (b.g.position.y > st.vh / 2 + 1.8) remove(b);
    }
    for (const p of parts.slice()) {
      p.userData.life -= dt; p.position.addScaledVector(p.userData.v, dt);
      (p.material as import('three').MeshBasicMaterial).opacity = Math.max(0, p.userData.life / 0.6);
      if (p.userData.life <= 0) { st.scene.remove(p); (p.material as import('three').Material).dispose(); parts.splice(parts.indexOf(p), 1); }
    }
    st.ren.render(st.scene, st.cam);
  }
  newTarget(); raf = requestAnimationFrame(loop);
  return {
    end,
    dispose() { done = true; cancelAnimationFrame(raf); st.ren.domElement.removeEventListener('pointerdown', onDown); geo.dispose(); knot.dispose(); pgeo.dispose(); st.dispose(); el.classList.remove('sky', 'flash'); }
  };
}
