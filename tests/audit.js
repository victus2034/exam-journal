// Data audit (no browser needed). Run: node tests/audit.js
// Checks the built-in exam and syllabus data: dates, sources, topic tags, demand strings, Drive links.
const fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('audit: cannot find '+a);return html.slice(i,j);};
const code=cut('const MODS={','const LKEY')+'\n'+cut('const EXS=','function cmRows')+'\n;({MODS,EXAMS,GUIDE,TD,TEX,TNT,DRV,EXS,CIVIL,examMods,topicExams})';
const D=vm.runInNewContext(code,{});
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(new Date(v+'T00:00:00'))&&new Date(v+'T00:00:00').toISOString().slice(0,10)===v;
const today=new Date().toISOString().slice(0,10);
for(const e of D.EXAMS){const d=e.def;
 ok(d.date===''||validDate(d.date),e.id+': date is empty or a real date ('+d.date+')');
 ok(!d.confirmed||!!d.date,e.id+': confirmed only with a date');
 ok(typeof d.label==='string'&&d.label.length>5,e.id+': has a label');
 ok(typeof d.src==='string'&&d.src.length>5,e.id+': names its source');
 ok(!d.date||d.date>=today||/held|done/i.test(d.label),e.id+': date is not in the past ('+d.date+')');
 ok(!!D.EXS[e.id],e.id+': has a short name');
 ok(D.examMods(e).every(m=>D.MODS[m]),e.id+': every stage subject exists');}
for(const m in D.MODS){const M=D.MODS[m];
 ok(M.ids.length===M.t.length&&new Set(M.ids).size===M.ids.length,m+': topic ids unique');
 ok((D.TD[m]||'').length===M.t.length&&/^[HML]+$/.test(D.TD[m]),m+': one demand letter per topic ('+(D.TD[m]||'').length+'/'+M.t.length+')');
 if(M.g==='civil')ok(M.src.every(x=>'=-+'.includes(x)&&x),m+': every civil topic has a material tag');
 for(const k in (D.TEX[m]||{}))ok(+k<M.t.length&&D.topicExams(m,+k).length>0,m+' topic '+k+': exam filter points at a real topic and leaves an exam');
 for(const k in (D.TNT[m]||{}))ok(+k<M.t.length,m+' note '+k+': points at a real topic');
 if(D.DRV[m])ok(D.DRV[m].ch.length<=M.t.length,m+': Drive chapter links fit the topic list');}
for(const m of D.CIVIL)ok(D.GUIDE[m]&&typeof D.GUIDE[m].wt==='number',m+': has a Guide weight');
console.log(fails?fails+' FAILED':'ALL DATA CHECKS PASSED');process.exit(fails?1:0);
