/* Buchstabensalat: Buchstabenwürfel in die richtige Reihenfolge bringen. */
import type { Item } from '../state';
import { shuffle, stripArticle } from '../lib/text';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeStage, pick, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

/* Toy-block look: coloured rounded cube, crisp white front face (unlit) with a letter in the block colour. */
const BLOCKS: [number, string][] = [[0xff6b5e, '#d63a2e'], [0xffb627, '#b26f00'], [0x2ec4b6, '#12857b'], [0x4f7cff, '#2a35c9'], [0x9b5de5, '#6a2fb3'], [0xff70a6, '#c2306d']];
// BoxGeometry face order: +x, -x, +y, -y, +z (front), -z
const FRONT = 4;

const ROUNDS = 5;
export function runScramble(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el);
  // keep the real spelling: Monday, English and I are written with capitals
  const base = (it: Item) => stripArticle(it.term, ctx.lang);
  let cand = ctx.words.filter(it => { const w = base(it); return /^[\p{L}'-]{3,10}$/u.test(w); });
  if (cand.length < ROUNDS) cand = ctx.words.filter(it => !/\s/.test(base(it)) && base(it).replace(/['-]/g, '').length >= 3 && base(it).length <= 12);
  const rounds = shuffle(cand).slice(0, ROUNDS);
  type Cube = { m: import('three').Mesh; ch: string; home: import('three').Vector3; slot: number; shake: number; keep?: boolean; col: number };
  type Look = 'base' | 'keep' | 'wrong' | 'ok';
  const mats = (c: Cube) => c.m.material as (import('three').MeshStandardMaterial | import('three').MeshBasicMaterial)[];
  function paint(c: Cube, look: Look) {
    const side = look === 'base' ? c.col : look === 'wrong' ? 0xff8a80 : 0x3ddc97;
    const front = look === 'base' ? 0xffffff : look === 'wrong' ? 0xffd6d1 : look === 'keep' ? 0xd2f7e3 : 0xc9f3dd;
    mats(c).forEach((m, i) => m.color.set(i === FRONT ? front : side));
  }
  let cubes: Cube[] = [], slots: import('three').Mesh[] = [], word = '', round = -1, mist = 0, busy = false, done = false, raf = 0, last = performance.now();
  let pts = 0, solved = 0;
  const log: { a: string; b: string; say: string }[] = [];
  ctx.hud.innerHTML = '<div>Auf ' + (ctx.lang === 'fr' ? 'Französisch' : 'Englisch') + ': <b class="sW"></b><small class="sH" style="display:block;font-weight:500;color:#5b6290"></small></div>' + (rounds.length ? '<div>Wort <span class="sR">1</span> / ' + rounds.length + '</div>' : '');
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:0;right:0;bottom:14px;display:flex;justify-content:center;gap:10px;z-index:2';
  const listen = document.createElement('button'); listen.className = 'btn ghost'; listen.textContent = 'Anhören';
  const reveal = document.createElement('button'); reveal.className = 'btn ghost'; reveal.textContent = 'Lösung zeigen';
  bar.append(listen, reveal); el.appendChild(bar);
  listen.onclick = () => { if (!done && round < rounds.length && rounds[round]) ctx.say(rounds[round].term); };

  const cubeGeo = new RoundedBoxGeometry(1, 1, 1, 3, 0.16), slotGeo = new T.PlaneGeometry(1, 1);
  function clearRound() { [...cubes.map(c => c.m), ...slots].forEach(m => { st.scene.remove(m); const mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach(mt => { (mt as import('three').MeshStandardMaterial).map?.dispose(); mt.dispose(); }); }); cubes = []; slots = []; }
  // at most 6 letters per row so cubes stay big enough to tap (about 44 px on a phone); longer words use two rows
  const perRowOf = (n: number) => (n <= 6 ? n : Math.ceil(n / 2));
  function size() { return Math.min(1.05, (st.vw - 0.8) / Math.max(6, perRowOf(word.length)) - 0.12); }
  function place() {
    const s = size(), n = word.length, perRow = perRowOf(n), slotRows = Math.ceil(n / perRow);
    slots.forEach((sl, i) => {
      const row = Math.floor(i / perRow), col = i % perRow, inRow = Math.min(perRow, n - row * perRow);
      sl.scale.set(s * 0.95, s * 0.95, 1);
      sl.position.set((col - (inRow - 1) / 2) * (s + 0.12), 1.4 + ((slotRows - 1) / 2 - row) * (s + 0.12), -0.4);
    });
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
    ctx.sayDe(it.tr);
    const letters = [...word];
    let order = shuffle(letters.map((ch, i) => ({ ch, i }))), k = 0;
    while (k++ < 8 && order.every((x, j) => x.ch === letters[j])) order = shuffle(order);
    letters.forEach(() => { const sl = new T.Mesh(slotGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); slots.push(sl); st.scene.add(sl); });
    order.forEach(({ ch }, n) => {
      const [col, ink] = BLOCKS[(n + round) % BLOCKS.length];
      const tex = textTexture(T, ch, { w: 128, h: 128, bg: '#ffffff', fg: ink, font: 84, radius: 26 });
      const side = () => new T.MeshStandardMaterial({ color: col, roughness: 0.45 });
      const m = new T.Mesh(cubeGeo, [side(), side(), side(), side(), new T.MeshBasicMaterial({ map: tex }), side()]);
      m.rotation.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0);
      const c: Cube = { m, ch, home: new T.Vector3(), slot: -1, shake: 0, col }; m.userData.c = c; cubes.push(c); st.scene.add(m);
    });
    // LRS: the first letter is already in place as a head start
    if (ctx.ease.easier && word.length > 3) { const c = cubes.find(x => x.ch === letters[0])!; c.slot = 0; c.keep = true; paint(c, 'keep'); }
    place();
    cubes.forEach(c => c.m.position.copy(c.home).add(new T.Vector3(0, -3, 0)));
  }
  const filled = () => cubes.filter(c => c.slot >= 0).length;
  function check() {
    if (filled() !== word.length) { busy = false; return; }
    const got = slots.map((_, i) => cubes.find(c => c.slot === i)?.ch || '').join('');
    const it = rounds[round];
    if (got === word) {
      busy = true; vibrate(30); ctx.say(it.term);
      const p = mist === 0 ? 5 : 2; pts += p; solved++;
      cubes.forEach(c => paint(c, 'ok'));
      log.push({ a: it.term, b: it.tr + (mist ? ' – mit ' + mist + ' Fehlversuch' + (mist > 1 ? 'en' : '') : ''), say: it.term });
      setTimeout(() => { if (!done) nextRound(); }, 1300);
    } else {
      mist++; busy = true; vibrate([60, 40, 60]);
      const want = [...word];
      cubes.forEach(c => { if (c.slot >= 0 && want[c.slot] === c.ch) return; c.shake = 0.5; paint(c, 'wrong'); });
      // letters already in the right place stay (green), only the wrong ones go back
      const letters = [...word];
      setTimeout(() => {
        cubes.forEach(c => {
          if (c.slot >= 0 && letters[c.slot] === c.ch) { c.keep = true; paint(c, 'keep'); } else { c.slot = -1; c.keep = false; paint(c, 'base'); }
        });
        busy = false;
      }, 700);
    }
  }
  reveal.onclick = () => {
    if (done || busy || round >= rounds.length) return;
    busy = true; const it = rounds[round];
    const used = new Set<Cube>();
    [...word].forEach((ch, i) => { const c = cubes.find(x => x.ch === ch && !used.has(x))!; used.add(c); c.slot = i; });
    log.push({ a: it.term, b: it.tr + ' – Lösung angezeigt', say: it.term }); ctx.say(it.term);
    setTimeout(() => { if (!done) nextRound(); }, 1800);
  };
  function onDown(e: PointerEvent) {
    if (done || busy) return;
    const hit = pick(T, st, e, cubes.map(c => c.m));
    if (!hit) return;
    const c = hit.object.userData.c as Cube;
    if (c.slot >= 0) { c.slot = -1; c.keep = false; paint(c, 'base'); }
    else { const free = slots.findIndex((_, i) => !cubes.some(x => x.slot === i)); if (free >= 0) c.slot = free; }
    // lock input while the full word is checked, so a quick extra tap can't schedule a second check
    if (filled() === word.length) { busy = true; setTimeout(() => { if (!done) check(); }, 250); }
  }
  st.ren.domElement.addEventListener('pointerdown', onDown);
  function end() {
    if (done) return; done = true;
    ctx.finish({
      title: !rounds.length ? 'Keine passenden Wörter' : round >= rounds.length ? 'Alle Wörter geschafft!' : 'Spiel beendet', points: pts,
      stats: rounds.length ? [['Gelöst', solved + ' / ' + rounds.length], ['Punkte', '+' + pts]] : [],
      text: !rounds.length ? 'Dieses Spiel braucht einzelne Wörter (3 bis 10 Buchstaben, ohne Leerzeichen). In diesem Buch gibt es fast nur Wendungen und Sätze. Probier ein anderes Spiel.' : '5 Punkte für jedes Wort ohne Fehlversuch, 2 Punkte mit Fehlversuchen, keine Punkte bei angezeigter Lösung.',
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
  return { end, dispose() { done = true; cancelAnimationFrame(raf); st.ren.domElement.removeEventListener('pointerdown', onDown); bar.remove(); clearRound(); cubeGeo.dispose(); slotGeo.dispose(); st.dispose(); } };
}
