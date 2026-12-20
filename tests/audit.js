// Data audit (no browser needed). Run: node tests/audit.js
// Checks the built-in exam and syllabus data: dates, sources, topic tags, demand strings, Drive links.
const fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('audit: cannot find '+a);return html.slice(i,j);};
const code=cut('const MODS={','const LKEY')+'\n'+cut('const EXS=','function cmRows')+'\n;({MODS,EXAMS,GUIDE,TD,TEX,TNT,DRV,EXS,CIVIL,AREAS,examMods,topicExams})';
const D=vm.runInNewContext(code,{});
D.EXQ=vm.runInNewContext('('+cut('const EXQ=',';\n').slice(10)+')',{});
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
{const all=D.AREAS.flatMap(a=>a[2]),nm=D.AREAS.map(a=>a[1]);
 ok(D.CIVIL.every(m=>all.filter(x=>x===m).length===1)&&all.length===D.CIVIL.length,'areas: every civil subject is in exactly one area');
 ok(all.every(m=>D.MODS[m]&&D.MODS[m].g==='civil'),'areas: only civil subjects');
 ok(new Set(D.AREAS.map(a=>a[0])).size===D.AREAS.length&&!D.AREAS.some(a=>a[0]==='gen')&&nm.every((x,i)=>!i||nm[i-1].localeCompare(x)<0),'areas: unique ids, names A–Z');}
// PYQ bank (pyq.js): every question well formed and tagged to a real subject/topic
{const w={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','pyq.js'),'utf8'),{window:w});const Q=(w.PYQ_DATA||{}).q;
 ok(Array.isArray(Q),'pyq.js defines PYQ_DATA.q');const ids=new Set();let bad=[];
 (Q||[]).forEach(q=>{const M=D.MODS[q.m];const e=[];if(!/^[a-z0-9][a-z0-9._-]{0,60}$/.test(q.id)||ids.has(q.id))e.push('id');ids.add(q.id);
  if(!D.EXQ[q.ex]||q.ex==='dpp')e.push('exam');if(!(q.y>=2015&&q.y<=2030))e.push('year');if(!M)e.push('subject');else if(q.k!=null&&!(q.k>=0&&q.k<M.t.length))e.push('topic');
  if(!q.q||q.q.length<8)e.push('question');
  if(q.t!=null&&!['msq','nat'].includes(q.t))e.push('type');if(q.mk!=null&&![1,2].includes(q.mk))e.push('marks');if((q.t||q.mk!=null)&&q.ex!=='gate')e.push('gate-only');
  if(q.t==='nat'){if(!(Array.isArray(q.o)&&!q.o.length))e.push('options');if(!(Array.isArray(q.a)&&q.a.length===2&&q.a.every(Number.isFinite)&&q.a[0]<=q.a[1]))e.push('answer');}
  else{if(!Array.isArray(q.o)||q.o.length!==4||q.o.some(o=>!o||/Q\.\d+ Ans/.test(o))||new Set(q.o).size!==4)e.push('options');
   if(q.t==='msq'){if(!(Array.isArray(q.a)&&q.a.length>=1&&q.a.length<=4&&q.a.every(i=>Number.isInteger(i)&&i>=0&&i<=3)&&new Set(q.a).size===q.a.length))e.push('answer');}
   else if(!(Number.isInteger(q.a)&&q.a>=0&&q.a<=3))e.push('answer');}
  if(!['official','solved'].includes(q.key))e.push('key');if(q.ex==='gate'&&(q.key!=='official'||![1,2].includes(q.mk)))e.push('gate-key');if(/(cid:|\uFFFD)/.test(q.q+(q.o||[]).join('')))e.push('garbled');if(e.length)bad.push(q.id+':'+e.join('/'));});
 ok(!bad.length,'PYQ bank: '+(Q||[]).length+' questions well formed'+(bad.length?' — bad: '+bad.slice(0,8).join(', '):''));
 {const empty=Object.keys(D.EXQ).filter(k=>k!=='dpp'&&!(Q||[]).some(q=>q.ex===k));ok(!empty.length,'PYQ bank: every exam in the filter has questions'+(empty.length?' — empty: '+empty.join(', '):''));}
 {const untagged=(Q||[]).filter(q=>/^(rrbje19|nhpcje|csphclje|dsssbae)/.test(q.id)&&q.k==null).length;ok(!untagged,'PYQ bank: Dec 2026 papers are all topic-tagged'+(untagged?' — '+untagged+' untagged':''));}
 // answer keys fixed after the Dec 2026 full check (were wrong)
 {const fixed={'sscje23-1010s1-98':'Heating','sscje23-1010s3-29':'Wedging','sscje24-0606s1-84':'Continue to move towards your left','sscje23-1010s3-69':'both the deflection angle and the radius of curvature are small'};
  const off=Object.keys(fixed).filter(id=>{const q=(Q||[]).find(x=>x.id===id);return !q||q.o[q.a]!==fixed[id];});
  ok(!off.length,'PYQ bank: corrected answer keys stay correct'+(off.length?' — off: '+off.join(', '):''));}
 // GATE CE 2022–2026: both sets each year from 2023, ~50 per set; doubtful-key question removed after the Dec 2026 check
 {const G=(Q||[]).filter(q=>q.ex==='gate'),ys=[...new Set(G.map(q=>q.y))].sort();
  ok(G.length>=400&&ys.join()==='2022,2023,2024,2025,2026','PYQ bank: GATE CE 2022–2026 present ('+G.length+' Qs, years '+ys.join(' ')+')');
  ok(G.some(q=>q.t==='msq')&&G.some(q=>q.t==='nat')&&G.some(q=>q.m==='emath'),'PYQ bank: GATE has MSQ, NAT and Engineering Maths questions');
  ok(!(Q||[]).some(q=>q.id==='rrbje19-1909s1-34'),'PYQ bank: doubtful sleeper question removed');}}
console.log(fails?fails+' FAILED':'ALL DATA CHECKS PASSED');process.exit(fails?1:0);
