/* Scan: OCR-Zeilen bzw. eingefügten Text in Vokabel-Zeilen zerlegen (Spalten Wort | Beispielsatz | Übersetzung). */
// @ts-nocheck
const med=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
function cleanCell(t){return(t||'').replace(/[’`´]/g,"'").replace(/\[[^\]]*\]/g,' ').replace(/(^|\s)\/[^/\s][^/]*\/(?=\s|$)/g,' ')
 .replace(/^[\s\d.,;:•·*>|_\-–—]+(?=\p{L})/u,'').replace(/[|_]+/g,' ').replace(/\s+/g,' ').trim()}
const hasLetters=t=>/\p{L}{2,}/u.test(t||'');
/* lines: [{bbox?, words:[{text,bbox:{x0,y0,x1,y1}}]}] wie von Tesseract.js */
function parseOCR(lines){
 const rows=[];let W=0;
 for(const ln of lines||[]){const ws=(ln.words||[]).filter(w=>w.text&&w.text.trim()&&w.bbox);if(!ws.length)continue;
  ws.sort((a,b)=>a.bbox.x0-b.bbox.x0);const hgt=med(ws.map(w=>w.bbox.y1-w.bbox.y0))||12,gapT=Math.max(hgt*1.6,14);
  const parts=[];let cur=[ws[0]];
  for(let i=1;i<ws.length;i++){if(ws[i].bbox.x0-ws[i-1].bbox.x1>gapT){parts.push(cur);cur=[ws[i]]}else cur.push(ws[i])}parts.push(cur);
  for(const w of ws)W=Math.max(W,w.bbox.x1);
  rows.push({y:Math.min(...ws.map(w=>w.bbox.y0)),h:hgt,parts:parts.map(p=>({x:p[0].bbox.x0,t:p.map(w=>w.text).join(' ')}))})}
 if(!rows.length)return[];
 /* Spaltenanfänge: x-Positionen der Abschnitte bündeln */
 const xs=rows.flatMap(r=>r.parts.map(p=>p.x)).sort((a,b)=>a-b),gap=Math.max(W*.06,30),cl=[];
 for(const x of xs){const c=cl[cl.length-1];if(c&&x-c.max<=gap){c.n++;c.max=x;c.sum+=x}else cl.push({min:x,max:x,sum:x,n:1})}
 const minN=Math.max(2,Math.round(rows.length*.15));
 let cols=cl.filter(c=>c.n>=minN).sort((a,b)=>b.n-a.n).slice(0,3).map(c=>c.min).sort((a,b)=>a-b);
 if(!cols.length)cols=[xs[0]];
 const colOf=x=>{let best=0;for(let i=1;i<cols.length;i++)if(Math.abs(x-cols[i])<Math.abs(x-cols[best]))best=i;
  /* Abschnitt beginnt links vom nächsten Spaltenanfang → zur linken Spalte zählen */
  while(best>0&&x<cols[best]-gap)best--;return best};
 const out=[];
 for(const r of rows){const cells=cols.map(()=>[]);for(const p of r.parts)cells[colOf(p.x)].push(p.t);
  const c=cells.map(a=>cleanCell(a.join(' ')));
  let e;if(cols.length>=3)e={term:c[0],ex:c[1],tr:c[2]};else if(cols.length===2)e={term:c[0],ex:'',tr:c[1]};else e=splitLine(c[0]);
  const prev=out[out.length-1];
  /* Fortsetzungszeile (z. B. umgebrochener Beispielsatz oder Übersetzung) an die vorige Zeile hängen */
  if(prev&&!e.term&&(e.ex||e.tr)&&r.y-prev._y<r.h*2.6){if(e.ex)prev.ex=(prev.ex+' '+e.ex).trim();if(e.tr)prev.tr=(prev.tr+' '+e.tr).trim();prev._y=r.y;continue}
  e._y=r.y;out.push(e)}
 return out.filter(e=>hasLetters(e.term)||hasLetters(e.tr)).map(({_y,...e})=>e)}
/* eine Textzeile: Wort und Übersetzung durch Tab, „ - “, „ – “, „=“, „:“ oder mehrere Leerzeichen getrennt */
function splitLine(line){const t=(line||'').trim();
 let m=(t.match(/;/g)||[]).length>=2?t.split(/ ?; ?/):t.split(/\t+| {2,}| [–—-] | ?= ?/);
 if(m.length<2)m=t.split(/ ?; ?/);
 if(m.length<2)m=t.split(/ ?: /);
 /* no separator: split before a German article ("the pencil der Bleistift") */
 if(m.length<2){const g=t.match(/^(.+?)\s+((?:der|die|das|ein|eine)\s+\S.*)$/);if(g&&!/^(der|die|das|ein|eine)\s/i.test(t))m=[g[1],g[2]]}
 if(m.length>=3)return{term:cleanCell(m[0]),ex:cleanCell(m.slice(1,-1).join(' ')),tr:cleanCell(m[m.length-1])};
 if(m.length===2)return{term:cleanCell(m[0]),ex:'',tr:cleanCell(m[1])};
 return{term:cleanCell(t),ex:'',tr:''}}
function parseText(txt){return(txt||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(splitLine).filter(e=>hasLetters(e.term))}
export { parseOCR, parseText, splitLine };
