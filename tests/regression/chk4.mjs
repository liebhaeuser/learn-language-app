import * as esbuild from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
await esbuild.build({entryPoints:['/home/claude/repo/src/lib/text.ts'],outdir:'/tmp/chk',format:'esm',bundle:false,logLevel:'error'});
const t = await import('/tmp/chk/text.js');
for (const [typed, ans] of [['dad','bad'],['bed','bad'],['quit','puit'],['pone','qone'],['freind','friend'],['frend','friend'],['sumer','summer'],['mame','name'],['xyz','friend'],['friend','friend'],['der Fn','der Fan']]) {
  const r = t.markDiff(typed, ans);
  console.log(typed.padEnd(8), ans.padEnd(8), r ? r.segs.map(s => s.bad ? '[' + s.t + ']' : s.t).join('') + (r.hint ? '  ← ' + r.hint : '') : 'null');
}
