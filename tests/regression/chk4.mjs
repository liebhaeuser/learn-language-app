// Node >= 22.18 strips TypeScript types natively.
const t = await import(new URL("../../src/lib/text.ts", import.meta.url));
for (const [typed, ans] of [['dad','bad'],['bed','bad'],['quit','puit'],['pone','qone'],['freind','friend'],['frend','friend'],['sumer','summer'],['mame','name'],['xyz','friend'],['friend','friend'],['der Fn','der Fan']]) {
  const r = t.markDiff(typed, ans);
  console.log(typed.padEnd(8), ans.padEnd(8), r ? r.segs.map(s => s.bad ? '[' + s.t + ']' : s.t).join('') + (r.hint ? '  ← ' + r.hint : '') : 'null');
}
