/* Memory: Paare aus Wort und Übersetzung finden – 3D-Karten, die sich umdrehen. */
import type { Item } from '../state';
import { addPoints } from '../ui';
import { shuffle } from '../lib/text';
import { makeStage, pick, textTexture, vibrate, type GameApi, type GameCtx, type T3 } from './kit';

export function runMemory(T: T3, el: HTMLElement, ctx: GameCtx): GameApi {
  const st = makeStage(T, el);
  const pairs = Math.min(6, ctx.words.length);
  const chosen = shuffle(ctx.words).slice(0, pairs);
  type C = { g: import('three').Group; it: Item; side: 'term' | 'tr'; open: boolean; matched: boolean; target: number; face: import('three').Mesh; bounce: number };
  const cards: C[] = [];
  const back = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 340; const x = c.getContext('2d')!;
    x.fillStyle = '#4353ff'; x.fillRect(0, 0, 256, 340); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 10;
    for (let i = -340; i < 600; i += 46) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 340, 340); x.stroke(); }
    x.fillStyle = '#fff'; x.font = '600 120px Outfit, Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('V', 128, 176);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const backMat = new T.MeshBasicMaterial({ map: back });
  let open: C[] = [], moves = 0, mistakes = 0, found = 0, busy = false, done = false, raf = 0, last = performance.now();
  const t0 = performance.now();
  ctx.hud.innerHTML = '<div>Paare: <b class="mP">0</b> / ' + pairs + '</div><div>Züge: <span class="mZ">0</span> · Fehlversuche: <span class="mF">0</span></div>';
  const $ = (s: string) => ctx.hud.querySelector(s) as HTMLElement;

  const list = shuffle(chosen.flatMap(it => [{ it, side: 'term' as const }, { it, side: 'tr' as const }]));
  for (const { it, side } of list) {
    const g = new T.Group();
    const geo = new T.PlaneGeometry(1, 1.3);
    const front = new T.Mesh(geo, backMat); front.position.z = 0.01; g.add(front);
    const tex = textTexture(T, side === 'term' ? it.term : it.tr, { w: 400, h: 520, bg: side === 'term' ? '#ffffff' : '#eef0ff', fg: side === 'term' ? '#2a35c9' : '#11142a', font: 64, radius: 40 });
    const face = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex })); face.rotation.y = Math.PI; face.position.z = -0.01; g.add(face);
    const c: C = { g, it, side, open: false, matched: false, target: 0, face, bounce: 0 };
    front.userData.c = c; face.userData.c = c; cards.push(c); st.scene.add(g);
  }
  function layout() {
    const portrait = st.vw < st.vh, cols = portrait ? 3 : 4, rows = Math.ceil(cards.length / cols);
    const cw = Math.min((st.vw - 0.8) / cols - 0.25, ((st.vh - 1.8) / rows - 0.25) / 1.3);
    cards.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      c.g.scale.set(cw, cw, 1);
      c.g.position.set((col - (cols - 1) / 2) * (cw + 0.25), ((rows - 1) / 2 - row) * (cw * 1.3 + 0.25) - 0.35, 0);
    });
  }
  st.onResize = layout; layout();

  function onDown(e: PointerEvent) {
    if (done || busy) return;
    const hit = pick(T, st, e, cards.flatMap(c => c.g.children));
    if (!hit) return;
    const c = hit.object.userData.c as C;
    if (c.open || c.matched) return;
    c.open = true; c.target = Math.PI; open.push(c);
    if (c.side === 'term') ctx.say(c.it.term);
    if (open.length === 2) {
      moves++; $('.mZ').textContent = String(moves);
      const [a, b] = open;
      if (a.it === b.it) {
        a.matched = b.matched = true; found++; open = []; vibrate(30);
        [a, b].forEach(x => { (x.face.material as import('three').MeshBasicMaterial).color.set(0xc9f3dd); x.bounce = 1; });
        $('.mP').textContent = String(found);
        if (found === pairs) setTimeout(end, 700);
      } else {
        mistakes++; $('.mF').textContent = String(mistakes); busy = true; vibrate([60, 40, 60]);
        setTimeout(() => { [a, b].forEach(x => { x.open = false; x.target = 0; }); open = []; busy = false; }, 1000);
      }
    }
  }
  st.ren.domElement.addEventListener('pointerdown', onDown);
  function end() {
    if (done) return; done = true;
    const pts = found === pairs ? Math.max(0, pairs * 5 - mistakes * 2) : 0;
    if (pts) addPoints(pts);
    const secs = Math.round((performance.now() - t0) / 1000);
    ctx.finish({
      title: found === pairs ? 'Alle Paare gefunden!' : 'Spiel beendet', points: pts,
      stats: [['Paare', found + ' / ' + pairs], ['Fehlversuche', mistakes], ['Punkte', '+' + pts]],
      text: found === pairs ? 'Geschafft in ' + moves + ' Zügen und ' + secs + ' Sekunden. Je weniger Fehlversuche, desto mehr Punkte.' : 'Punkte gibt es, wenn alle Paare gefunden sind.',
      list: chosen.map(it => ({ a: it.term, b: it.tr, say: it.term }))
    });
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const c of cards) {
      c.g.rotation.y += (c.target - c.g.rotation.y) * Math.min(1, dt * 10);
      if (c.bounce > 0) { c.bounce = Math.max(0, c.bounce - dt * 2); c.g.position.z = Math.sin(c.bounce * Math.PI) * 0.4; }
    }
    st.ren.render(st.scene, st.cam);
  }
  raf = requestAnimationFrame(loop);
  return { end, dispose() { done = true; cancelAnimationFrame(raf); st.ren.domElement.removeEventListener('pointerdown', onDown); back.dispose(); backMat.dispose(); st.dispose(); } };
}
