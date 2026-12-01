/* Buchstabensalat: Buchstabenwürfel in die richtige Reihenfolge bringen. */
import type { Item } from '../state';
import { addPoints } from '../ui';
import { shuffle, stripArticle } from '../lib/text';
import { makeStage, pick, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

const ROUNDS = 5;
export function runScramble(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el);
  const base = (it: Item) => stripArticle(it.term, ctx.lang).toLowerCase();
  let cand = ctx.words.filter(it => { const w = base(it); return /^[\p{L}'-]{3,10}$/u.test(w); });
  if (cand.length < ROUNDS) cand = ctx.words.filter(it => base(it).replace(/[\s'-]/g, '').length >= 3 && base(it).length <= 12);
  const rounds = shuffle(cand).slice(0, ROUNDS);
  type Cube = { m: import('three').Mesh; ch: string; home: import('three').Vector3; slot: number; shake: number };
  let cubes: Cube[] = [], slots: import('three').Mesh[] = [], word = '', round = -1, mist = 0, busy = false, done = false, raf = 0, last = performance.now();
  let pts = 0, solved = 0;
  const log: { a: string; b: string; say: string }[] = [];
  ctx.hud.innerHTML = '<div>Auf ' + (ctx.lang === 'fr' ? 'Französisch' : 'Englisch') + ': <b class="sW"></b><small class="sH" style="display:block;font-weight:500;color:#5b6290"></small></div><div>Wort <span class="sR">1</span> / ' + rounds.length + '</div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;
  const reveal = document.createElement('button'); reveal.className = 'btn ghost'; reveal.textContent = 'Lösung zeigen';
  reveal.style.cssText = 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:2';
  el.appendChild(reveal);

  const cubeGeo = new T.BoxGeometry(1, 1, 1), slotGeo = new T.PlaneGeometry(1, 1);
  function clearRound() { [...cubes.map(c => c.m), ...slots].forEach(m => { st.scene.remove(m); const mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach(mt => { (mt as import('three').MeshStandardMaterial).map?.dispose(); mt.dispose(); }); }); cubes = []; slots = []; }
  function size() { return Math.min(1.05, (st.vw - 0.8) / Math.max(6, Math.min(word.length, 8)) - 0.12); }
  function place() {
    const s = size(), n = word.length, perRow = Math.min(n, 7);
    slots.forEach((sl, i) => { sl.scale.set(s * 0.95, s * 0.95, 1); sl.position.set((i - (n - 1) / 2) * (s + 0.12), 1.4, -0.4); });
    cubes.forEach((c, i) => {
      const row = Math.floor(i / perRow), col = i % perRow, inRow = Math.min(perRow, n - row * perRow);
      c.home.set((col - (inRow - 1) / 2) * (s + 0.18), -0.8 - row * (s + 0.3), 0);
      c.m.scale.set(s * 0.9, s * 0.9, s * 0.9);
    });
  }
  st.onResize = () => { if (word) place(); };
  function nextRound() {
    clearRound(); round++; busy = false; mist = 0;
    if (round >= rounds.length) return end();
    const it = rounds[round]; word = base(it);
    $('.sW').textContent = it.tr; $('.sR').textContent = String(round + 1);
    $('.sH').textContent = it.term !== stripArticle(it.term, ctx.lang) ? 'ohne Artikel' : '';
    const letters = [...word];
    let order = shuffle(letters.map((ch, i) => ({ ch, i }))), k = 0;
    while (k++ < 8 && order.every((x, j) => x.ch === letters[j])) order = shuffle(order);
    letters.forEach(() => { const sl = new T.Mesh(slotGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); slots.push(sl); st.scene.add(sl); });
    for (const { ch } of order) {
      const tex = textTexture(T, ch, { w: 128, h: 128, bg: '#ffffff', fg: '#2a35c9', font: 84, radius: 18 });
      const m = new T.Mesh(cubeGeo, new T.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
      m.rotation.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0);
      const c: Cube = { m, ch, home: new T.Vector3(), slot: -1, shake: 0 }; m.userData.c = c; cubes.push(c); st.scene.add(m);
    }
    place();
    cubes.forEach(c => c.m.position.copy(c.home).add(new T.Vector3(0, -3, 0)));
  }
  const filled = () => cubes.filter(c => c.slot >= 0).length;
  function check() {
    const got = slots.map((_, i) => cubes.find(c => c.slot === i)?.ch || '').join('');
    const it = rounds[round];
    if (got === word) {
      busy = true; vibrate(30); ctx.say(it.term);
      const p = mist === 0 ? 5 : 2; pts += p; solved++;
      cubes.forEach(c => (c.m.material as import('three').MeshStandardMaterial).color.set(0xb8f0d2));
      log.push({ a: it.term, b: it.tr + (mist ? ' – mit ' + mist + ' Fehlversuch' + (mist > 1 ? 'en' : '') : ''), say: it.term });
      setTimeout(nextRound, 1300);
    } else {
      mist++; busy = true; vibrate([60, 40, 60]);
      cubes.forEach(c => { c.shake = 0.5; (c.m.material as import('three').MeshStandardMaterial).color.set(0xffc9c2); });
      setTimeout(() => { cubes.forEach(c => { c.slot = -1; (c.m.material as import('three').MeshStandardMaterial).color.set(0xffffff); }); busy = false; }, 700);
    }
  }
  reveal.onclick = () => {
    if (done || busy || round >= rounds.length) return;
    busy = true; const it = rounds[round];
    const used = new Set<Cube>();
    [...word].forEach((ch, i) => { const c = cubes.find(x => x.ch === ch && !used.has(x))!; used.add(c); c.slot = i; });
    log.push({ a: it.term, b: it.tr + ' – Lösung angezeigt', say: it.term }); ctx.say(it.term);
    setTimeout(nextRound, 1800);
  };
  function onDown(e: PointerEvent) {
    if (done || busy) return;
    const hit = pick(T, st, e, cubes.map(c => c.m));
    if (!hit) return;
    const c = hit.object.userData.c as Cube;
    if (c.slot >= 0) c.slot = -1;
    else { const free = slots.findIndex((_, i) => !cubes.some(x => x.slot === i)); if (free >= 0) c.slot = free; }
    if (filled() === word.length) setTimeout(check, 250);
  }
  st.ren.domElement.addEventListener('pointerdown', onDown);
  function end() {
    if (done) return; done = true;
    if (pts) addPoints(pts);
    ctx.finish({
      title: round >= rounds.length ? 'Alle Wörter geschafft!' : 'Spiel beendet', points: pts,
      stats: [['Gelöst', solved + ' / ' + rounds.length], ['Punkte', '+' + pts]],
      text: '5 Punkte für jedes Wort ohne Fehlversuch, 2 Punkte mit Fehlversuchen, keine Punkte bei angezeigter Lösung.',
      list: log
    });
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const c of cubes) {
      const tgt = c.slot >= 0 ? slots[c.slot].position.clone().setZ(0.2) : c.home;
      c.m.position.lerp(tgt, Math.min(1, dt * 12));
      if (c.shake > 0) { c.shake -= dt; c.m.position.x += Math.sin(now / 25) * 0.04; }
      const rt = c.slot >= 0 ? 0 : c.m.rotation.x; c.m.rotation.x += (rt - c.m.rotation.x) * Math.min(1, dt * 8);
      if (c.slot >= 0) c.m.rotation.y += (0 - c.m.rotation.y) * Math.min(1, dt * 8);
    }
    st.ren.render(st.scene, st.cam);
  }
  nextRound(); raf = requestAnimationFrame(loop);
  return { end, dispose() { done = true; cancelAnimationFrame(raf); st.ren.domElement.removeEventListener('pointerdown', onDown); reveal.remove(); clearRound(); cubeGeo.dispose(); slotGeo.dispose(); st.dispose(); } };
}
