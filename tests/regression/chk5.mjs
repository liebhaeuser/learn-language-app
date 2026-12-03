// Node >= 22.18 strips TypeScript types natively.
const t = await import(new URL("../../src/lib/text.ts", import.meta.url));
const show=(a,b)=>{const r=t.markDiff(a,b);console.log(a.padEnd(48),'|',r?r.segs.map(s=>s.bad?'['+s.t+']':s.t).join('')+(r.hint?'  ← '+r.hint:''):'null');};
show('She has benn training for the race all year.','She has been training for the race all year.');
show('Our flight was late by two hours.','Our flight was delayed by two hours.');
show('We stayed at a small hotel by the see.','We stayed at a small hotel by the sea.');
show('Wir wohnen in einem kleinen Hotel am Meer.','Wir wohnten in einem kleinen Hotel am Meer.');
show('Our team won the match in the last minute.','Our team won the match in the last minute.');
show('banana','coach'); show('frend','friend'); show('dad','bad'); show('der Fn','der Fan');
show('Das ist ganz anderes Zeug hier heute','Wir wohnten in einem kleinen Hotel am Meer.');
