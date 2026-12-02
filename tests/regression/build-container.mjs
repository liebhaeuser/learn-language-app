import * as esbuild from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
const stub = { name:'stubs', setup(b){
  b.onResolve({filter:/^(three|tesseract\.js|@mintplex-labs\/piper-tts-web|virtual:pwa-register)$/},a=>({path:'/tmp/appbuild/stubs/throw.js'}));
  b.onResolve({filter:/^@fontsource/},a=>({path:'/tmp/appbuild/stubs/empty.js'}));
  b.onResolve({filter:/^react(-dom)?(\/.*)?$/},a=>({path:require.resolve(a.path,{paths:['/opt/npm-tools/node_modules']})}));
}};
import { createRequire } from 'module'; const require=createRequire(import.meta.url);
const r = await esbuild.build({entryPoints:['/home/claude/repo/src/main.tsx'],bundle:true,outdir:'/tmp/appbuild/out',format:'esm',splitting:true,
  jsx:'automatic',loader:{'.css':'css'},plugins:[stub],define:{'process.env.NODE_ENV':'"development"'},logLevel:'warning',sourcemap:'inline',target:'es2020'});
console.log('built', r.errors.length, 'errors', r.warnings.length, 'warnings');
